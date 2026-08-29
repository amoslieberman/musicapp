/**
 * JavaScript wrapper for WebAssembly Audio Sequencer
 * Simplified for React integration
 */

export class AudioSequencer {
  constructor(wasmModule) {
    this.wasm = wasmModule;
    this.isInitialized = false;
    this.audioContext = null;
    this.audioProcessor = null;
    this.buffer = null;
    this.bufferSize = 4096;
  }

  async initialize() {
    try {
      console.log('WASM object keys:', Object.keys(this.wasm).slice(0, 20));

      // Use ccall to invoke C functions (Emscripten calling convention)
      if (this.wasm.ccall) {
        console.log('Calling sequencer_create via ccall');
        this.wasm.ccall('sequencer_create', null, [], []);

        console.log('Calling sequencer_initialize via ccall');
        this.wasm.ccall('sequencer_initialize', null, [], []);
      } else {
        throw new Error('WASM ccall not available');
      }

      // Create Web Audio context
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

      // Setup ScriptProcessorNode for audio rendering
      this.audioProcessor = this.audioContext.createScriptProcessor(
        this.bufferSize,
        0,
        2
      );

      this.audioProcessor.onaudioprocess = (event) => {
        const outputBuffer = event.outputBuffer;
        const outputData = outputBuffer.getChannelData(0);

        // Get audio from WASM
        if (this.wasm.ccall) {
          this.wasm.ccall('mixer_fillBuffer', null, ['number', 'number'], [this.buffer, this.bufferSize]);
        }

        // Copy to output (mono → stereo)
        if (this.buffer && this.wasm.HEAPF32) {
          const wasmBuffer = new Float32Array(
            this.wasm.HEAPF32.buffer,
            this.buffer,
            this.bufferSize
          );

          for (let i = 0; i < this.bufferSize; i++) {
            outputData[i] = wasmBuffer[i];
          }

          if (outputBuffer.numberOfChannels > 1) {
            const rightChannel = outputBuffer.getChannelData(1);
            for (let i = 0; i < this.bufferSize; i++) {
              rightChannel[i] = wasmBuffer[i];
            }
          }
        }

        // Tick the sequencer
        const tickMs = (this.bufferSize / this.audioContext.sampleRate) * 1000;
        if (this.wasm.ccall) {
          this.wasm.ccall('sequencer_tick', null, ['number'], [tickMs]);
        }
      };

      // Connect to output
      this.audioProcessor.connect(this.audioContext.destination);

      // Allocate buffer for audio data
      if (this.wasm.ccall) {
        this.buffer = this.wasm.ccall('allocate_buffer', 'number', ['number'], [this.bufferSize]);
        console.log('Allocated buffer:', this.buffer);
      }

      this.isInitialized = true;
      console.log('✅ AudioSequencer initialized');
    } catch (error) {
      console.error('Failed to initialize AudioSequencer:', error);
      throw error;
    }
  }

  triggerNote(noteConfig) {
    if (!this.isInitialized) {
      throw new Error('Sequencer not initialized');
    }

    const { instrument = 'sine', frequencyHz, durationMs, velocity = 0.8 } = noteConfig;

    try {
      console.log('triggerNote called with:', { instrument, frequencyHz, durationMs, velocity });

      // Resume audio context if suspended
      if (this.audioContext.state === 'suspended') {
        this.audioContext.resume();
      }

      // Call WASM function using ccall
      if (this.wasm.ccall) {
        console.log('Calling sequencer_triggerNote via ccall');
        this.wasm.ccall(
          'sequencer_triggerNote',
          null,
          ['string', 'number', 'number', 'number'],
          [instrument, frequencyHz, durationMs, velocity]
        );
      }

      console.log('Note triggered successfully');
    } catch (error) {
      console.error('Failed to trigger note:', error);
      throw error;
    }
  }

  play() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
    this.wasm._sequencer_play?.();
  }

  pause() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    this.wasm._sequencer_pause?.();
  }

  resume() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    if (this.audioContext.state === 'suspended') {
      this.audioContext.resume();
    }
    this.wasm._sequencer_resume?.();
  }

  stop() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    this.wasm._sequencer_stop?.();
  }

  setTempo(bpm) {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    this.wasm._sequencer_setTempo?.(bpm);
  }

  getPosition() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    return this.wasm._sequencer_getPosition?.() || 0;
  }

  isPlaying() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    return (this.wasm._sequencer_isPlaying?.() || 0) !== 0;
  }

  getState() {
    if (!this.isInitialized) throw new Error('Sequencer not initialized');
    return this.wasm._sequencer_getState?.() || 0;
  }

  dispose() {
    try {
      if (this.audioProcessor) {
        this.audioProcessor.disconnect();
      }
      if (this.buffer) {
        this.wasm._free_buffer?.(this.buffer);
      }
      this.wasm._sequencer_delete?.();
      this.isInitialized = false;
    } catch (error) {
      console.error('Error during dispose:', error);
    }
  }
}

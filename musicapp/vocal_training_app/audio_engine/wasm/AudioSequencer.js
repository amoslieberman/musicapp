/**
 * JavaScript wrapper for WebAssembly Audio Sequencer
 * Provides a high-level API for React integration
 */

export class AudioSequencer {
  constructor(wasmModule) {
    this.wasm = wasmModule;
    this.isInitialized = false;
    this.audioContext = null;
    this.audioProcessor = null;
    this.buffer = null;
    this.bufferSize = 4096;
    this.onNoteCallback = null;
  }

  /**
   * Set real-time callback for note events
   * Fires IMMEDIATELY when note is triggered - minimal latency
   * @param {Function} callback - (event: {instrument, frequencyHz, positionSeconds, timestampMs}) => {}
   */
  setOnNoteCallback(callback) {
    this.onNoteCallback = callback;
    if (this.isInitialized) {
      this.setupNoteCallback();
    }
  }

  /**
   * Setup real-time note callback in WASM
   * Callback fires from audio pipeline with microsecond precision
   */
  setupNoteCallback() {
    if (!this.onNoteCallback) return;

    const callback = this.wasm.addFunction(
      (instrumentPtr, frequencyHz, positionSeconds, timestampMs) => {
        const instrument = this.wasm.UTF8ToString(instrumentPtr);

        // Callback fires immediately from audio pipeline
        // No JSON parsing overhead - just raw data
        this.onNoteCallback({
          instrument,
          frequencyHz,
          positionSeconds,
          timestampMs,
        });
      },
      'vdddd'
    );

    this.wasm._sequencer_setEventCallback(callback);
  }

  /**
   * Initialize the sequencer and Web Audio context
   */
  async initialize() {
    // Create global sequencer instance in WASM
    this.wasm._sequencer_create();

    // Set up note callback (before initialize)
    if (this.onNoteCallback) {
      this.setupNoteCallback();
    }

    this.wasm._sequencer_initialize();

    // Create Web Audio context
    this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

    // Create audio worklet for real-time rendering
    if (this.audioContext.audioWorklet) {
      // Modern approach: AudioWorklet
      try {
        // This would require a separate worklet file
        // For now, use ScriptProcessorNode (deprecated but works)
        this.setupScriptProcessorNode();
      } catch (e) {
        console.error("AudioWorklet not available, falling back to ScriptProcessorNode", e);
        this.setupScriptProcessorNode();
      }
    } else {
      this.setupScriptProcessorNode();
    }

    // Allocate buffer for audio data
    this.buffer = this.wasm._allocate_buffer(this.bufferSize);

    this.isInitialized = true;
    console.log("✅ AudioSequencer initialized (WASM)");
  }

  /**
   * Setup ScriptProcessorNode for audio rendering
   * Note: Deprecated but widely supported. Use AudioWorklet for production.
   */
  setupScriptProcessorNode() {
    this.audioProcessor = this.audioContext.createScriptProcessor(
      this.bufferSize,
      0,
      2
    );

    this.audioProcessor.onaudioprocess = (event) => {
      const outputBuffer = event.outputBuffer;
      const outputData = outputBuffer.getChannelData(0);

      // Get audio from WASM
      this.wasm._mixer_fillBuffer(this.buffer, this.bufferSize);

      // Copy to output (mono → stereo)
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

      // Tick the sequencer
      this.wasm._sequencer_tick(this.bufferSize / this.audioContext.sampleRate * 1000);
    };

    // Connect to output
    this.audioProcessor.connect(this.audioContext.destination);
  }

  /**
   * Load a score (JSON format)
   */
  loadScore(scoreJson) {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");

    const scoreStr = JSON.stringify(scoreJson);
    // Note: This is a placeholder - implement score loading in wasm_bindings.cpp
    console.log("Score loaded:", scoreJson);
  }

  /**
   * Start playback
   */
  play() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    if (this.audioContext.state === "suspended") {
      this.audioContext.resume();
    }
    this.wasm._sequencer_play();
  }

  /**
   * Pause playback (preserve position)
   */
  pause() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    this.wasm._sequencer_pause();
  }

  /**
   * Resume from paused position
   */
  resume() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    if (this.audioContext.state === "suspended") {
      this.audioContext.resume();
    }
    this.wasm._sequencer_resume();
  }

  /**
   * Stop playback (reset position to 0)
   */
  stop() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    this.wasm._sequencer_stop();
  }

  /**
   * Set tempo in BPM
   */
  setTempo(bpm) {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    this.wasm._sequencer_setTempo(bpm);
  }

  /**
   * Trigger a live note
   */
  triggerNote(instrument, frequencyHz, durationMs, velocity = 0.8) {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");

    const instrumentPtr = this.wasm.allocateUTF8(instrument);
    this.wasm._sequencer_triggerNote(
      instrumentPtr,
      frequencyHz,
      durationMs,
      velocity
    );
    this.wasm._free(instrumentPtr);
  }

  /**
   * Get current playback position in seconds
   */
  getPosition() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    return this.wasm._sequencer_getPosition();
  }

  /**
   * Check if currently playing
   */
  isPlaying() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    return this.wasm._sequencer_isPlaying() !== 0;
  }

  /**
   * Get current state (0=IDLE, 1=LOADED, 2=PLAYING, 3=PAUSED)
   */
  getState() {
    if (!this.isInitialized) throw new Error("Sequencer not initialized");
    return this.wasm._sequencer_getState();
  }

  /**
   * Clean up resources
   */
  dispose() {
    if (this.audioProcessor) {
      this.audioProcessor.disconnect();
    }
    if (this.buffer) {
      this.wasm._free_buffer(this.buffer);
    }
    this.wasm._sequencer_delete();
    this.isInitialized = false;
  }
}

/**
 * Factory function to create AudioSequencer
 * Loads the WASM module and creates an instance
 */
export async function createAudioSequencer() {
  try {
    // This path will be relative to where the HTML is served
    const wasmModule = await AudioSequencer({
      // Will be set by Emscripten module
    });

    const sequencer = new AudioSequencer(wasmModule);
    await sequencer.initialize();
    return sequencer;
  } catch (error) {
    console.error("Failed to create AudioSequencer:", error);
    throw error;
  }
}

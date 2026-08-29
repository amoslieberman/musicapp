import { useState, useEffect } from 'react';
import { AudioSequencer } from './lib/AudioSequencer';
import './App.css';

function App() {
  const [sequencer, setSequencer] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    const initSequencer = async () => {
      try {
        // Fetch WASM binary directly to bypass MIME type issues
        const wasmBinaryResponse = await fetch('/wasm/audio_sequencer_wasm.js.wasm');
        const wasmBinary = await wasmBinaryResponse.arrayBuffer();

        // Load the JS wrapper
        const script = document.createElement('script');
        script.src = '/wasm/audio_sequencer_wasm.js.js';
        script.onload = async () => {
          // The WASM factory function should be available as a global
          if (typeof window.AudioSequencer === 'function') {
            const wasmModule = await window.AudioSequencer({
              wasmBinary: new Uint8Array(wasmBinary),
            });
            const seq = new AudioSequencer(wasmModule);
            await seq.initialize();

            setSequencer(seq);
            setIsLoading(false);
          } else {
            throw new Error('WASM module did not load properly');
          }
        };
        script.onerror = () => {
          setError('Failed to load WASM module');
          setIsLoading(false);
        };
        document.head.appendChild(script);
      } catch (err) {
        console.error('Failed to initialize sequencer:', err);
        setError(`Failed to load audio engine: ${err.message}`);
        setIsLoading(false);
      }
    };

    initSequencer();
  }, []);

  const triggerCNote = async () => {
    if (!sequencer) return;

    try {
      setIsPlaying(true);

      // Ensure audio context is running
      if (sequencer.audioContext && sequencer.audioContext.state === 'suspended') {
        await sequencer.audioContext.resume();
      }

      // C note: 261.63 Hz
      // Duration: 500ms
      // Velocity: 0.8
      const cNote = {
        instrument: 'sine',
        frequencyHz: 261.63,
        durationMs: 500,
        velocity: 0.8,
      };

      console.log('Triggering C note:', cNote);
      sequencer.triggerNote(cNote);

      // Simulate note duration before re-enabling button
      setTimeout(() => setIsPlaying(false), cNote.durationMs);
    } catch (err) {
      console.error('Failed to trigger note:', err);
      setError(`Failed to trigger note: ${err.message}`);
      setIsPlaying(false);
    }
  };

  return (
    <div className="container">
      <h1>🎵 Audio Sequencer</h1>

      {isLoading && <p className="status">Loading audio engine...</p>}
      {error && <p className="error">{error}</p>}

      {!isLoading && !error && (
        <div className="controls">
          <button
            onClick={triggerCNote}
            disabled={isPlaying}
            className="trigger-button"
          >
            {isPlaying ? 'Playing...' : 'Trigger C Note'}
          </button>
          <p className="note-info">Frequency: 261.63 Hz | Duration: 500ms</p>
        </div>
      )}
    </div>
  );
}

export default App;

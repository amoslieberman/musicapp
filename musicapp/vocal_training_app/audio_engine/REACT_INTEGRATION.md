# React Integration Guide

**Purpose**: Guide for the React-based web application that uses Audio Sequencer WASM  
**Target**: Modern React 18+ with hooks

## Setup

### 1. Copy WASM Files to React App

```bash
# After building with build-wasm.sh:
cp build-wasm/audio_sequencer_wasm.js public/wasm/
cp build-wasm/audio_sequencer_wasm.wasm public/wasm/
cp wasm/AudioSequencer.js public/wasm/
```

### 2. Install in React App

```bash
npm install  # No dependencies needed for WASM
```

## Custom Hook: `useAudioSequencer`

### Basic Usage

```jsx
import { useAudioSequencer } from './hooks/useAudioSequencer';

const MusicPlayer = () => {
  const sequencer = useAudioSequencer();

  return (
    <div>
      <button onClick={() => sequencer?.play()}>Play</button>
      <button onClick={() => sequencer?.pause()}>Pause</button>
      <button onClick={() => sequencer?.stop()}>Stop</button>
      <p>Playing: {sequencer?.isPlaying() ? 'Yes' : 'No'}</p>
    </div>
  );
};
```

### Hook Implementation

```jsx
// hooks/useAudioSequencer.js
import { useEffect, useRef, useState, useCallback } from 'react';
import { createAudioSequencer } from '../wasm/AudioSequencer';

export function useAudioSequencer(onNoteCallback) {
  const sequencerRef = useRef(null);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      try {
        const seq = await createAudioSequencer();

        // Set up note callback if provided
        if (onNoteCallback) {
          seq.setOnNoteCallback(onNoteCallback);
        }

        sequencerRef.current = seq;
        setIsReady(true);
      } catch (error) {
        console.error('Failed to initialize sequencer:', error);
      }
    };

    init();

    return () => {
      if (sequencerRef.current) {
        sequencerRef.current.dispose();
      }
    };
  }, [onNoteCallback]);

  return isReady ? sequencerRef.current : null;
}
```

### Note Callback Format

When a note is triggered, the callback receives an event object:

```javascript
{
  instrument: "piano",           // Which instrument is playing
  frequencyHz: 261.63,           // Note frequency (C4)
  positionSeconds: 0.5,          // Position in score (seconds)
  timestamp: 1693180800000       // JavaScript timestamp (ms)
}
```

## Component Examples

### Score Player Component with Note Display

```jsx
const ScorePlayer = ({ scoreJson }) => {
  const [position, setPosition] = useState(0);
  const [currentNote, setCurrentNote] = useState(null);

  const handleNoteCallback = useCallback((noteEvent) => {
    setCurrentNote(noteEvent);
    console.log(`Playing: ${noteEvent.instrument} - ${noteEvent.frequencyHz}Hz at ${noteEvent.positionSeconds}s`);
  }, []);

  const sequencer = useAudioSequencer(handleNoteCallback);

  useEffect(() => {
    if (!sequencer) return;

    sequencer.loadScore(scoreJson);
    
    const timer = setInterval(() => {
      setPosition(sequencer.getPosition());
    }, 100);

    return () => clearInterval(timer);
  }, [sequencer, scoreJson]);

  return (
    <div className="score-player">
      <div className="controls">
        <button onClick={() => sequencer?.play()}>▶️ Play</button>
        <button onClick={() => sequencer?.pause()}>⏸️ Pause</button>
        <button onClick={() => sequencer?.stop()}>⏹️ Stop</button>
      </div>

      <div className="now-playing">
        <h3>Now Playing</h3>
        {currentNote ? (
          <div>
            <p>Instrument: <strong>{currentNote.instrument}</strong></p>
            <p>Frequency: <strong>{currentNote.frequencyHz.toFixed(2)} Hz</strong></p>
            <p>Position: <strong>{currentNote.positionSeconds.toFixed(2)}s</strong></p>
          </div>
        ) : (
          <p>No note playing</p>
        )}
      </div>

      <div className="timeline">
        Position: {position.toFixed(2)}s / {scoreJson.duration}s
      </div>
    </div>
  );
};
```

### Tempo Control Component

```jsx
const TempoControl = () => {
  const sequencer = useAudioSequencer();
  const [tempo, setTempo] = useState(120);

  const handleTempoChange = (e) => {
    const newTempo = parseInt(e.target.value);
    setTempo(newTempo);
    sequencer?.setTempo(newTempo);
  };

  return (
    <div className="tempo-control">
      <label>
        Tempo (BPM):
        <input
          type="range"
          min="40"
          max="240"
          value={tempo}
          onChange={handleTempoChange}
        />
        <span>{tempo}</span>
      </label>
    </div>
  );
};
```

### Live Note Trigger Component

```jsx
const NoteTrigger = () => {
  const sequencer = useAudioSequencer();

  const playNote = (noteName, frequencyHz) => {
    sequencer?.triggerNote('piano', frequencyHz, 1000, 0.8);
  };

  const notes = [
    { name: 'C4', freq: 261.63 },
    { name: 'D4', freq: 293.66 },
    { name: 'E4', freq: 329.63 },
    { name: 'F4', freq: 349.23 },
    { name: 'G4', freq: 392.00 },
    { name: 'A4', freq: 440.00 },
    { name: 'B4', freq: 493.88 },
    { name: 'C5', freq: 523.25 },
  ];

  return (
    <div className="note-trigger">
      <h3>Note Trigger</h3>
      <div className="note-buttons">
        {notes.map(({ name, freq }) => (
          <button
            key={name}
            onClick={() => playNote(name, freq)}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
};
```

### Full Application

```jsx
import { useState } from 'react';
import { useAudioSequencer } from './hooks/useAudioSequencer';
import { ScorePlayer } from './components/ScorePlayer';
import { TempoControl } from './components/TempoControl';
import { NoteTrigger } from './components/NoteTrigger';

export default function App() {
  const sequencer = useAudioSequencer();

  if (!sequencer) {
    return <div>Loading Audio Engine...</div>;
  }

  return (
    <div className="app">
      <header>
        <h1>🎵 Audio Sequencer</h1>
      </header>

      <main>
        <ScorePlayer scoreJson={exampleScore} />
        <TempoControl />
        <NoteTrigger />
      </main>
    </div>
  );
}
```

## Score Format

Pass scores as JSON objects:

```javascript
const exampleScore = {
  version: "1.0",
  sampleRateHz: 48000,
  duration: 4.0,
  notes: [
    {
      instrument: "piano",
      timeMs: 0,
      durationMs: 500,
      frequencyHz: 261.63,  // C4
      velocity: 0.8,
      fadeOutMs: 100
    },
    {
      instrument: "piano",
      timeMs: 500,
      durationMs: 500,
      frequencyHz: 293.66,  // D4
      velocity: 0.8,
      fadeOutMs: 100
    },
    // ... more notes
  ]
};
```

## State Management (Optional)

For more complex applications, consider Redux or Zustand:

```javascript
// store/audioSlice.js
import { createSlice } from '@reduxjs/toolkit';

export const audioSlice = createSlice({
  name: 'audio',
  initialState: {
    isPlaying: false,
    position: 0,
    tempo: 120,
    currentScore: null,
  },
  reducers: {
    setPlaying: (state, action) => {
      state.isPlaying = action.payload;
    },
    setPosition: (state, action) => {
      state.position = action.payload;
    },
    setTempo: (state, action) => {
      state.tempo = action.payload;
    },
    loadScore: (state, action) => {
      state.currentScore = action.payload;
    },
  },
});
```

## Performance Tips

1. **Memoize components**:
   ```jsx
   const ScorePlayer = memo(({ scoreJson }) => {
     // ...
   });
   ```

2. **Debounce tempo changes**:
   ```jsx
   const debouncedSetTempo = useMemo(
     () => debounce(sequencer?.setTempo, 100),
     [sequencer]
   );
   ```

3. **Lazy load WASM module**:
   ```jsx
   const AudioSequencer = lazy(() => 
     import('../wasm/AudioSequencer')
   );
   ```

## Troubleshooting

### "AudioSequencer is not defined"
- Ensure WASM files are in `public/wasm/`
- Check browser console for loading errors
- Verify MIME types on server

### No audio output
- Check browser Web Audio API permissions
- Verify audio context is not suspended
- Open DevTools → Application → Web Audio Graph

### Performance issues
- Profile with React DevTools Profiler
- Check CPU usage in DevTools Performance tab
- Consider increasing buffer size if latency increases

## Next Phase

1. **Score Editor**: Visual UI for creating scores
2. **Piano Roll**: Drag-and-drop note editor
3. **Real-time Visualization**: Waveform display
4. **Sample Library Manager**: Load different instruments
5. **MIDI Support**: Import MIDI files as scores

---

**Status**: React integration ready. Implement components as needed for your application.

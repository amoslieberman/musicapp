# Audio Sequencer UI

A React app that interfaces with the WebAssembly audio sequencer engine. Provides a simple UI to trigger and control musical notes.

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

The app will open at `http://localhost:3000`

## Build

```bash
npm run build
```

Output will be in the `dist/` directory.

## How It Works

- The app loads the WASM audio engine compiled from C++ source
- Web Audio API (ScriptProcessorNode) handles real-time audio rendering
- AudioSequencer class wraps the WASM module for JavaScript
- React components provide the UI

## Features

- Trigger musical notes with precise frequency and duration
- Real-time audio synthesis using the C++ audio engine
- Simple, responsive UI

## Notes

- The WASM module (`audio_sequencer_wasm.js/.wasm`) must be copied to `public/wasm/` from the audio engine build
- Currently uses the deprecated ScriptProcessorNode; can be upgraded to AudioWorklet for production

#!/bin/bash

# WASM Build Script for Audio Sequencer
# Requires: Emscripten SDK (emcripten-core)

set -e

echo "🔨 Building Audio Sequencer for WebAssembly..."

# Check if Emscripten is available
if ! command -v emcmake &> /dev/null; then
    echo "❌ Error: Emscripten SDK not found."
    echo "Install from: https://emscripten.org/docs/getting_started/downloads.html"
    exit 1
fi

# Create build directory
mkdir -p build-wasm
cd build-wasm

# Configure with Emscripten
emcmake cmake .. -DCMAKE_BUILD_TYPE=Release -f ../CMakeLists-wasm.txt

# Build
emmake make -j4

echo "✅ WASM build complete!"
echo "Output: build-wasm/audio_sequencer_wasm.js"
echo "Output: build-wasm/audio_sequencer_wasm.wasm"

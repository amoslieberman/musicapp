#!/bin/bash
set -e

# Build WASM module using Emscripten
# Prerequisites: Emscripten SDK installed and activated

if ! command -v emcmake &> /dev/null; then
  echo "❌ Emscripten not found. Please install and activate the Emscripten SDK:"
  echo "   cd ~/emsdk && source ./emsdk_env.sh"
  exit 1
fi

echo "🔨 Building WASM module..."

# Create build directory
mkdir -p build_wasm
cd build_wasm

# Configure with Emscripten CMake wrapper
emcmake cmake -DCMAKE_BUILD_TYPE=Release -DCMAKE_CXX_FLAGS="-O3" \
  -DCMAKE_EXE_LINKER_FLAGS="-O3" \
  ../CMakeLists-wasm.txt

# Build
make -j4

echo "✅ WASM build complete!"
echo "📦 Output: build_wasm/audio_sequencer_wasm.js and audio_sequencer_wasm.wasm"
echo ""
echo "To use in Node.js or browser:"
echo "  import AudioSequencer from './audio_sequencer_wasm.js'"
echo "  const AudioModule = await AudioSequencer();"
echo "  AudioModule._sequencer_create();"

#!/bin/bash

# Build Audio Sequencer for macOS and WASM
# Run this script from the audio_engine directory

set -e

echo "🔨 Building Audio Sequencer for macOS and WASM..."

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Build macOS
echo -e "\n${BLUE}=== Building for macOS ===${NC}"
echo "Creating build directory..."
rm -rf build
mkdir -p build
cd build

echo "Configuring with CMake..."
cmake .. -DCMAKE_BUILD_TYPE=Release

echo "Building..."
make -j4

echo -e "${GREEN}✅ macOS build complete!${NC}"
echo "Demo: ./build/piano_demo"

cd ..

# Check if Emscripten is available for WASM build
if command -v emcmake &> /dev/null; then
  echo -e "\n${BLUE}=== Building for WASM ===${NC}"

  # Source Emscripten environment
  if [ -n "$EMSDK" ]; then
    source "$EMSDK/emsdk_env.sh"
  fi

  echo "Creating build-wasm directory..."
  rm -rf build-wasm
  mkdir -p build-wasm
  cd build-wasm

  echo "Configuring with Emscripten..."
  emcmake cmake .. -DCMAKE_BUILD_TYPE=Release -f ../CMakeLists-wasm.txt

  echo "Building..."
  emmake make -j4

  echo -e "${GREEN}✅ WASM build complete!${NC}"
  echo "Output: ./build-wasm/audio_sequencer_wasm.js"
  echo "Output: ./build-wasm/audio_sequencer_wasm.wasm"

  cd ..
else
  echo -e "\n${BLUE}⚠️  Emscripten not found${NC}"
  echo "WASM build skipped. To build for WASM:"
  echo "  1. Install Emscripten: https://emscripten.org/docs/getting_started/downloads.html"
  echo "  2. Run: ./build-wasm.sh"
fi

echo -e "\n${GREEN}✅ Build complete!${NC}"
echo ""
echo "macOS Demo:"
echo "  ./build/piano_demo"
echo ""
echo "This will play a C9 jazz voicing arpeggio and show real-time callbacks:"
echo "  🎶 piano - E4 (329.63 Hz) @ 0.0s"
echo "  🎶 piano - G4 (392.00 Hz) @ 0.0s"
echo "  🎶 piano - B4 (493.88 Hz) @ 0.0s"
echo "  ..."

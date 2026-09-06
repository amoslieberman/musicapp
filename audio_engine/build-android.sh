#!/bin/bash

# Android Audio Sequencer Build Script
# Usage: ./build-android.sh [api-level] [architecture]
# Example: ./build-android.sh 28 arm64-v8a

set -e

API_LEVEL=${1:-28}
ARCHITECTURE=${2:-arm64-v8a}
NDK_PATH=${ANDROID_NDK_HOME:-$HOME/Android/Ndk/27.0.11902837}

if [ ! -d "$NDK_PATH" ]; then
  echo "❌ Android NDK not found at: $NDK_PATH"
  echo "   Set ANDROID_NDK_HOME or adjust the default path"
  exit 1
fi

BUILD_DIR="build-android"
mkdir -p "$BUILD_DIR"

echo "🔨 Building Audio Sequencer for Android"
echo "   API Level: $API_LEVEL"
echo "   Architecture: $ARCHITECTURE"
echo "   NDK: $NDK_PATH"

cd "$BUILD_DIR"

cmake .. \
  -DCMAKE_TOOLCHAIN_FILE="$NDK_PATH/build/cmake/android.cmake" \
  -DCMAKE_BUILD_TYPE=Release \
  -DANDROID_ABI="$ARCHITECTURE" \
  -DANDROID_PLATFORM="android-$API_LEVEL" \
  -DCMAKE_CXX_STANDARD=17

make -j$(nproc)

cd ..

echo ""
echo "✅ Build complete!"
echo "   Library: $BUILD_DIR/libaudio_sequencer.a"
echo ""
echo "Next steps:"
echo "  1. Copy the library to your Android app's jniLibs folder"
echo "  2. Include the headers from the 'include' directory"
echo "  3. Create JNI bindings to expose the C++ API to Java/Kotlin"

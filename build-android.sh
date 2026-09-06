#!/bin/bash
set -e

echo "🔨 Building Audio Sequencer Android App"
echo "========================================"

# Set Android SDK path
if [ -z "$ANDROID_HOME" ]; then
    echo "Setting ANDROID_HOME..."
    export ANDROID_HOME="$HOME/Library/Android/sdk"
fi

echo "Android SDK: $ANDROID_HOME"

# Verify Android SDK exists
if [ ! -d "$ANDROID_HOME" ]; then
    echo "❌ ERROR: Android SDK not found at $ANDROID_HOME"
    echo "Please install Android SDK or set ANDROID_HOME environment variable"
    exit 1
fi

# Navigate to android directory
cd "$(dirname "$0")/android"

# Make gradle wrapper executable
chmod +x gradlew

# Download gradle wrapper if missing
if [ ! -f "gradle/wrapper/gradle-wrapper.jar" ] || [ $(stat -f%z "gradle/wrapper/gradle-wrapper.jar") -lt 1000 ]; then
    echo "📥 Downloading Gradle..."
    mkdir -p gradle/wrapper
    curl -L https://raw.githubusercontent.com/gradle/gradle/master/gradle/wrapper/gradle-wrapper.jar -o gradle/wrapper/gradle-wrapper.jar
fi

# Build APK
echo "🏗️  Building APK..."
./gradlew build --no-daemon

echo ""
echo "✅ Build complete!"
echo ""
echo "APK files:"
ls -lh app/build/outputs/apk/*/app-*.apk
echo ""
echo "To install on emulator/device:"
echo "  ./gradlew installDebug"
echo "  adb shell am start -n com.musicapp.sequencer/com.musicapp.sequencer.MainActivity"

# Android Audio Sequencer App - Build & Run Guide

## Overview
This is a native Android controller app with WebView UI that bridges JavaScript and the C++ audio engine.

**Architecture:**
```
WebView (JavaScript UI)
    ↓ (JavaScript Interface)
MainActivity (Kotlin)
    ↓ (JNI)
SequencerController (Kotlin)
    ↓ (JNI Native)
sequencer_jni.cpp
    ↓ (C API)
sequencer_c.h/cpp
    ↓ (C++ Wrapper)
Sequencer (C++ Core)
    ↓ (Oboe)
Android Audio System
```

## Prerequisites

1. **Android Studio** 2023.2 or later
2. **Android NDK** 25.1 or later (configured in Android Studio)
3. **CMake** 3.22.1+ (included with Android Studio)
4. **Android SDK** API 21+ (for compilation)

## Build Instructions

### Option 1: Using Android Studio (Recommended)

1. **Open Project**
   ```bash
   cd /Users/amoslieberman/development/musicapp_clean/android
   open .  # Opens in Android Studio
   ```

2. **Sync Gradle**
   - Wait for Android Studio to sync gradle files
   - NDK and CMake will download automatically

3. **Connect Emulator or Device**
   - Start Android emulator: Device Manager → Create/Start emulator
   - Or connect physical device via USB

4. **Build & Run**
   - Click "Run" (▶️) in Android Studio
   - App installs on emulator/device
   - Opens automatically

5. **Test**
   - App loads with "Click to Play" button
   - Tap button → C major scale plays
   - Verify no audio crackling

### Option 2: Command Line Build

```bash
cd /Users/amoslieberman/development/musicapp_clean/android

# Build APK (debug)
./gradlew build

# Build APK (release)
./gradlew build --build-type=release

# Install on connected device/emulator
./gradlew installDebug

# Run
./gradlew run
```

## Build Output

After successful build:
- **Debug APK**: `android/app/build/outputs/apk/debug/app-debug.apk`
- **Release APK**: `android/app/build/outputs/apk/release/app-release.apk`

## Key Files

### C++ Audio Engine
- `audio_engine/include/sequencer_c.h` - C API declarations
- `audio_engine/src/sequencer_c.cpp` - C wrapper implementation
- `audio_engine/CMakeLists.txt` - Build config (includes shared library target)

### Android App
- `android/app/src/main/kotlin/MainActivity.kt` - WebView setup + lifecycle
- `android/app/src/main/kotlin/SequencerController.kt` - Sequencer JNI bindings
- `android/app/src/main/cpp/sequencer_jni.cpp` - JNI bridge
- `android/app/src/main/assets/index.html` - UI
- `android/app/src/main/assets/app.js` - JavaScript event handler
- `android/app/CMakeLists.txt` - NDK build config

### Configuration
- `android/app/build.gradle.kts` - App gradle config
- `android/build.gradle.kts` - Project gradle config
- `android/settings.gradle.kts` - Gradle settings

## Troubleshooting

### Build Fails: "jni.h not found"
- Ensure Android NDK is installed
- Check Android Studio SDK Manager → NDK is selected
- Verify `local.properties` has SDK path

### Build Fails: "Oboe not found"
- FetchContent should download Oboe automatically
- If offline, manually download and configure in CMakeLists.txt

### Runtime Error: "Native library not loaded"
- Check APK contains `.so` files: `unzip app-debug.apk | grep .so`
- Verify library names match JNI lookups
- Check Android Studio Logcat for detailed errors

### No Audio Output
- Check device volume is up
- Verify audio app has permission
- Check Logcat for audio backend errors

### Crashing on Launch
- Check Logcat for native crash details
- Verify all JNI function names match exactly
- Ensure CMakeLists.txt paths are correct

## Testing Checklist

- [ ] App installs without errors
- [ ] App launches and shows "Click to Play" button
- [ ] Tapping button changes button appearance
- [ ] Audio plays (C major scale)
- [ ] Audio quality is clean (no crackling/artifacts)
- [ ] Button returns to normal after playback
- [ ] No crashes or ANRs

## Performance

- **Build Time**: ~2-3 minutes (first build with NDK download)
- **APK Size**: ~15-20 MB (includes all native libraries)
- **RAM Usage**: ~50-80 MB at runtime
- **Audio Latency**: <50ms (Oboe low-latency mode)

## Next Steps

Once this demo works, you can:
1. Add score visualization to HTML/JavaScript
2. Implement callback handling (note events → UI)
3. Add more controls (pause, resume, tempo)
4. Integrate React for complex UI
5. Port to iOS

## File Structure

```
musicapp_clean/
├── audio_engine/           # C++ audio library
│   ├── include/
│   │   ├── sequencer.h
│   │   └── sequencer_c.h   ← C API wrapper
│   ├── src/
│   │   ├── sequencer.cpp
│   │   └── sequencer_c.cpp ← C implementation
│   └── CMakeLists.txt      ← Builds .so for Android
├── android/                # Android app
│   ├── app/
│   │   ├── build.gradle.kts
│   │   ├── CMakeLists.txt  ← Links audio_engine
│   │   ├── src/
│   │   │   ├── main/
│   │   │   │   ├── kotlin/
│   │   │   │   │   ├── MainActivity.kt
│   │   │   │   │   └── SequencerController.kt
│   │   │   │   ├── cpp/
│   │   │   │   │   └── sequencer_jni.cpp
│   │   │   │   ├── assets/
│   │   │   │   │   ├── index.html
│   │   │   │   │   ├── app.js
│   │   │   │   │   └── style.css
│   │   │   │   └── AndroidManifest.xml
│   ├── build.gradle.kts
│   └── settings.gradle.kts
```

## Support

Check Logcat for detailed errors:
```bash
adb logcat | grep "AudioSequencer\|audio_sequencer"
```

Check native library loaded:
```bash
adb shell dumpsys package com.musicapp.sequencer | grep Native
```

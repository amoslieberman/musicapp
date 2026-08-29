# Android Build Guide

Build the Audio Sequencer as a native library for Android using Oboe.

## Prerequisites

1. **Android NDK** (required for cross-compilation)
   - Download from: https://developer.android.com/ndk/downloads
   - Set `ANDROID_NDK_HOME` environment variable, or update the path in `build-android.sh`

2. **CMake** (for Android builds)
   - Included with Android Studio, or install separately

## Quick Build

```bash
# Build for Android API 28+ (arm64-v8a)
./build-android.sh 28 arm64-v8a

# Build for older API levels
./build-android.sh 24 armeabi-v7a  # 32-bit ARM
./build-android.sh 21 arm64-v8a    # 64-bit ARM (requires API 21+)
```

## Output

After building:
- **Library**: `build-android/libaudio_sequencer.a` (static library)
- **Headers**: `include/` (all public APIs)

## Integration with Android App

### 1. Copy Library to Your Android Project

```bash
# From your Android app project:
mkdir -p app/src/main/jniLibs/arm64-v8a
cp build-android/libaudio_sequencer.a app/src/main/jniLibs/arm64-v8a/
```

### 2. Update build.gradle

Add to your app's `build.gradle`:

```gradle
android {
  ...
  externalNativeBuild {
    cmake {
      path 'CMakeLists.txt'
      version '3.22.1'
    }
  }
}
```

### 3. Create JNI Bindings

Create `cpp/audio_sequencer_jni.cpp` to expose the C++ API to Java/Kotlin:

```cpp
#include <jni.h>
#include "sequencer.h"
#include <memory>

static std::unique_ptr<Sequencer> sequencer;

extern "C" {
  JNIEXPORT void JNICALL
  Java_com_example_myapp_AudioSequencer_nativeInitialize(JNIEnv* env, jobject obj) {
    sequencer = std::make_unique<Sequencer>();
    sequencer->initialize();
  }

  JNIEXPORT void JNICALL
  Java_com_example_myapp_AudioSequencer_nativePlay(JNIEnv* env, jobject obj) {
    if (sequencer) sequencer->play();
  }

  JNIEXPORT void JNICALL
  Java_com_example_myapp_AudioSequencer_nativePause(JNIEnv* env, jobject obj) {
    if (sequencer) sequencer->pause();
  }

  JNIEXPORT void JNICALL
  Java_com_example_myapp_AudioSequencer_nativeStop(JNIEnv* env, jobject obj) {
    if (sequencer) sequencer->stop();
  }
}
```

### 4. Create Kotlin Wrapper

Create `AudioSequencer.kt`:

```kotlin
class AudioSequencer {
  external fun nativeInitialize()
  external fun nativePlay()
  external fun nativePause()
  external fun nativeStop()

  fun initialize() = nativeInitialize()
  fun play() = nativePlay()
  fun pause() = nativePause()
  fun stop() = nativeStop()

  companion object {
    init {
      System.loadLibrary("audio_sequencer")
    }
  }
}
```

## Architecture

**Android Audio Pipeline:**
```
SequencerScore (JSON/Kotlin object)
    ↓
Sequencer (C++) - schedules notes
    ↓
Mixer (C++) - generates audio samples
    ↓
AndroidAudioBackend (C++) - Oboe
    ↓
Oboe (AAudio/OpenSL ES)
    ↓
Android Audio System → Speaker
```

**Key Features:**
- **Oboe**: Abstracts Android's audio APIs (AAudio on modern devices, OpenSL ES fallback)
- **48kHz Sample Rate**: Cross-platform standard
- **Low Latency**: PerformanceMode::LowLatency in Oboe
- **Mono Output**: Can be extended to stereo

## Supported Architectures

- `arm64-v8a` - 64-bit ARM (recommended for modern devices)
- `armeabi-v7a` - 32-bit ARM (for older devices)
- `x86_64` - 64-bit Intel (for emulator)
- `x86` - 32-bit Intel (for older emulator)

## Testing

After building, test with a demo app:

```kotlin
val sequencer = AudioSequencer()
sequencer.initialize()

val score = SequencerScore(
  version = "1.0",
  sampleRateHz = 48000,
  notes = listOf(
    SequencerNote(
      instrument = "sine",
      timeMs = 0,
      durationMs = 500,
      frequencyHz = 261.63,
      velocity = 0.8
    )
  )
)

sequencer.loadScore(score)
sequencer.play()
```

## Troubleshooting

### NDK Not Found
```bash
export ANDROID_NDK_HOME=$HOME/Android/Ndk/27.0.11902837
./build-android.sh 28 arm64-v8a
```

### Build Fails with Oboe Errors
Ensure CMake can access FetchContent. The build script will download Oboe automatically.

### Library Not Loaded in App
- Verify library is in `jniLibs/arm64-v8a/`
- Check `build.gradle` references correct CMakeLists.txt
- Ensure JNI function names match exactly

## Next Steps

1. Build the library
2. Create an Android app in a separate folder
3. Integrate the library via JNI
4. Add UI to trigger playback (button, score picker, etc.)

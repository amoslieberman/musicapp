#include <jni.h>
#include <android/log.h>
#include "audio_sequencer.h"
#include <memory>
#include <vector>
#include <cstring>

#define LOG_TAG "AudioSequencerJNI"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)

// Global sequencer instance
static std::unique_ptr<AudioSequencer> g_sequencer;
static JavaVM* g_jvm = nullptr;
static jobject g_callback_ref = nullptr;

// Helper to call back to Flutter
void callFlutterCallback(const char* method, const char* pitch, double position) {
    if (!g_jvm || !g_callback_ref) return;

    JNIEnv* env = nullptr;
    g_jvm->AttachCurrentThread(&env, nullptr);

    // Call the callback
    jclass callbackClass = env->GetObjectClass(g_callback_ref);
    if (!callbackClass) {
        g_jvm->DetachCurrentThread();
        return;
    }

    jmethodID methodId = nullptr;
    if (strcmp(method, "onPositionUpdated") == 0) {
        methodId = env->GetMethodID(callbackClass, "onPositionUpdated", "(D)V");
        if (methodId) {
            env->CallVoidMethod(g_callback_ref, methodId, position);
        } else {
            LOGE("Method onPositionUpdated not found");
        }
    } else {
        methodId = env->GetMethodID(callbackClass, "onNoteTriggered", "(Ljava/lang/String;D)V");
        if (methodId) {
            jstring jPitch = env->NewStringUTF(pitch);
            env->CallVoidMethod(g_callback_ref, methodId, jPitch, position);
            env->DeleteLocalRef(jPitch);
        } else {
            LOGE("Method onNoteTriggered not found");
        }
    }

    env->DeleteLocalRef(callbackClass);
    g_jvm->DetachCurrentThread();
}

extern "C" {

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_initializeNative(JNIEnv* env, jobject thiz, jobject callback) {
    LOGI("Initializing native audio sequencer");

    // Store JVM
    env->GetJavaVM(&g_jvm);

    // Store callback reference
    g_callback_ref = env->NewGlobalRef(callback);

    // Create sequencer
    g_sequencer = std::make_unique<AudioSequencer>();

    // Set up callbacks
    g_sequencer->onNoteTriggered = [](const std::string& pitch, double position) {
        callFlutterCallback("onNoteTriggered", pitch.c_str(), position);
    };

    g_sequencer->onPositionUpdated = [](double position) {
        callFlutterCallback("onPositionUpdated", "", position);
    };

    LOGI("Native audio sequencer initialized");
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_setScore(JNIEnv* env, jobject thiz,
                                                              jobjectArray pitches,
                                                              jdoubleArray startTimes,
                                                              jdoubleArray durations,
                                                              jint scoreBpm) {
    if (!g_sequencer) {
        LOGE("Sequencer not initialized");
        return;
    }

    std::vector<AudioNote> notes;

    jint numNotes = env->GetArrayLength(pitches);
    jdouble* pStartTimes = env->GetDoubleArrayElements(startTimes, nullptr);
    jdouble* pDurations = env->GetDoubleArrayElements(durations, nullptr);

    for (int i = 0; i < numNotes; i++) {
        jstring jPitch = (jstring)env->GetObjectArrayElement(pitches, i);
        const char* pitch = env->GetStringUTFChars(jPitch, nullptr);

        AudioNote note;
        note.pitch = std::string(pitch);
        note.startTime = pStartTimes[i];
        note.duration = pDurations[i];
        notes.push_back(note);

        env->ReleaseStringUTFChars(jPitch, pitch);
        env->DeleteLocalRef(jPitch);
    }

    env->ReleaseDoubleArrayElements(startTimes, pStartTimes, JNI_ABORT);
    env->ReleaseDoubleArrayElements(durations, pDurations, JNI_ABORT);

    g_sequencer->setScore(notes, scoreBpm);
    LOGI("Score set with %zu notes", notes.size());
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_setBpmNative(JNIEnv* env, jobject thiz, jint bpm) {
    if (g_sequencer) {
        g_sequencer->setBpm(bpm);
    }
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_playNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        g_sequencer->play();
    }
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_pauseNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        g_sequencer->pause();
    }
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_resumeNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        g_sequencer->resume();
    }
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_stopNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        g_sequencer->stop();
    }
}

JNIEXPORT jdouble JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_getElapsedSecondsNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        return g_sequencer->getElapsedSeconds();
    }
    return 0.0;
}

JNIEXPORT jint JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_getStateNative(JNIEnv* env, jobject thiz) {
    if (g_sequencer) {
        return static_cast<int>(g_sequencer->getState());
    }
    return 0;  // IDLE
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_loadSamplePcmNative(JNIEnv* env, jobject thiz,
                                                                               jstring pitch,
                                                                               jfloatArray pcmData,
                                                                               jint sampleRate,
                                                                               jint channels) {
    if (!g_sequencer) {
        LOGE("Sequencer not initialized");
        return;
    }

    const char* pitchStr = env->GetStringUTFChars(pitch, nullptr);
    jfloat* data = env->GetFloatArrayElements(pcmData, nullptr);
    jsize dataLen = env->GetArrayLength(pcmData);

    std::vector<float> pcmVector(data, data + dataLen);
    g_sequencer->loadSample(pitchStr, pcmVector, sampleRate, channels);

    env->ReleaseFloatArrayElements(pcmData, data, JNI_ABORT);
    env->ReleaseStringUTFChars(pitch, pitchStr);
    LOGI("Loaded PCM sample %s: %d frames", pitchStr, dataLen / channels);
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_playNoteNative(JNIEnv* env, jobject thiz, jstring pitch) {
    if (!g_sequencer) {
        LOGE("Sequencer not initialized");
        return;
    }

    const char* pitchStr = env->GetStringUTFChars(pitch, nullptr);
    g_sequencer->playNote(pitchStr);
    env->ReleaseStringUTFChars(pitch, pitchStr);
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_preRenderBufferNative(JNIEnv* env, jobject thiz) {
    if (!g_sequencer) {
        LOGE("Sequencer not initialized");
        return;
    }
    g_sequencer->preRenderBuffer();
}

JNIEXPORT void JNICALL
Java_com_example_vocal_1training_1app_NativeAudioSequencer_releaseNative(JNIEnv* env, jobject thiz) {
    if (g_callback_ref) {
        env->DeleteGlobalRef(g_callback_ref);
        g_callback_ref = nullptr;
    }
    g_sequencer.reset();
    LOGI("Native audio sequencer released");
}

} // extern "C"

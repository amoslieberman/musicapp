#include <jni.h>
#include "sequencer_c.h"

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeCreateSequencer(JNIEnv* env, jobject obj) {
    return reinterpret_cast<jlong>(Sequencer_create());
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeInitializeSequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_initialize(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeLoadScoreJson(JNIEnv* env, jobject obj, jlong handle, jstring json_score) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    const char* json_str = env->GetStringUTFChars(json_score, nullptr);
    Sequencer_load_score_json(seq, json_str);
    env->ReleaseStringUTFChars(json_score, json_str);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativePlaySequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_play(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativePauseSequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_pause(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeResumeSequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_resume(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeStopSequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_stop(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeReleaseSequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_release(seq);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_SequencerController_nativeDestroySequencer(JNIEnv* env, jobject obj, jlong handle) {
    Sequencer_t* seq = reinterpret_cast<Sequencer_t*>(handle);
    Sequencer_destroy(seq);
}

}  // extern "C"

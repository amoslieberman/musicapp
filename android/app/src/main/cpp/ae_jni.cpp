// JNI bridge between Kotlin (com.musicapp.sequencer.AudioEngine) and the
// pure audio engine. Owns one Oboe output stream that pulls audio from the
// engine on the real-time audio thread.
#include <jni.h>

#include <android/log.h>
#include <oboe/Oboe.h>

#include <memory>
#include <vector>

#include "ae/engine.h"
#include "ae/sequencer.h"

namespace {

constexpr int kSampleRate = 48000;
constexpr const char* kTag = "ae_jni";

class Host : public oboe::AudioStreamDataCallback {
public:
  ae::Engine engine{kSampleRate};
  // Declared after the engine so it is destroyed first.
  std::unique_ptr<ae::Sequencer> sequencer;
  std::vector<ae::SampleInstrument*> samplers;  // owned by engine

  oboe::DataCallbackResult onAudioReady(oboe::AudioStream*, void* audioData,
                                        int32_t numFrames) override {
    engine.render(static_cast<float*>(audioData), numFrames);
    return oboe::DataCallbackResult::Continue;
  }

  oboe::AudioStream* stream = nullptr;
};

Host* asHost(jlong handle) { return reinterpret_cast<Host*>(handle); }

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeCreate(JNIEnv*, jobject) {
  auto* host = new Host();

  oboe::AudioStreamBuilder builder;
  builder.setDirection(oboe::Direction::Output)
      ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
      ->setSharingMode(oboe::SharingMode::Exclusive)
      ->setFormat(oboe::AudioFormat::Float)
      ->setChannelCount(2)
      ->setSampleRate(kSampleRate)
      ->setDataCallback(host);

  oboe::Result result = builder.openStream(&host->stream);
  if (result != oboe::Result::OK || !host->stream) {
    __android_log_print(ANDROID_LOG_ERROR, kTag, "openStream failed: %s",
                        oboe::convertToText(result));
    delete host;
    return 0;
  }
  if (host->stream->getSampleRate() != kSampleRate) {
    __android_log_print(ANDROID_LOG_WARN, kTag, "device runs at %d Hz, not %d",
                        host->stream->getSampleRate(), kSampleRate);
  }
  host->sequencer = std::make_unique<ae::Sequencer>(host->engine, 120.0);
  host->stream->requestStart();
  return reinterpret_cast<jlong>(host);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeDestroy(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (!host) return;
  if (host->stream) {
    host->stream->stop();
    host->stream->close();
  }
  delete host;
}

JNIEXPORT jint JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeAddSynth(JNIEnv*, jobject, jlong handle,
                                                       jint waveform) {
  Host* host = asHost(handle);
  if (!host) return -1;
  auto wave = static_cast<ae::SynthInstrument::Waveform>(waveform);
  return host->engine.addInstrument(std::make_unique<ae::SynthInstrument>(wave));
}

// Creates an empty sampler; add zones with nativeAddSampleZone.
JNIEXPORT jint JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeAddSampler(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (!host) return -1;
  auto sampler = std::make_unique<ae::SampleInstrument>();
  ae::SampleInstrument* raw = sampler.get();
  int id = host->engine.addInstrument(std::move(sampler));
  if (id >= 0) host->samplers.resize(id + 1, nullptr);
  if (id >= 0) host->samplers[id] = raw;
  return id;
}

// pcm: mono signed 16-bit samples recorded at sourceRate.
JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeAddSampleZone(JNIEnv* env, jobject, jlong handle,
                                                            jint instrumentId, jint rootKey,
                                                            jshortArray pcm, jint sourceRate) {
  Host* host = asHost(handle);
  if (!host || instrumentId < 0 ||
      instrumentId >= static_cast<jint>(host->samplers.size()) ||
      !host->samplers[instrumentId]) {
    return JNI_FALSE;
  }
  jsize n = env->GetArrayLength(pcm);
  jshort* data = env->GetShortArrayElements(pcm, nullptr);
  std::vector<int16_t> samples(data, data + n);
  env->ReleaseShortArrayElements(pcm, data, JNI_ABORT);
  // Control thread only, and only before this instrument is assigned to a part.
  host->samplers[instrumentId]->addZone(rootKey, std::move(samples), sourceRate);
  return JNI_TRUE;
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSetPartInstrument(JNIEnv*, jobject, jlong handle,
                                                                jint part, jint instrumentId) {
  Host* host = asHost(handle);
  return host && host->engine.setPartInstrument(part, instrumentId);
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSetPartGain(JNIEnv*, jobject, jlong handle,
                                                          jint part, jfloat gain) {
  Host* host = asHost(handle);
  return host && host->engine.setPartGain(part, gain);
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSetPartPan(JNIEnv*, jobject, jlong handle,
                                                         jint part, jfloat pan) {
  Host* host = asHost(handle);
  return host && host->engine.setPartPan(part, pan);
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeNoteOn(JNIEnv*, jobject, jlong handle, jint part,
                                                     jint key, jfloat velocity) {
  Host* host = asHost(handle);
  return host && host->engine.noteOn(part, key, velocity);
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeNoteOff(JNIEnv*, jobject, jlong handle, jint part,
                                                      jint key) {
  Host* host = asHost(handle);
  return host && host->engine.noteOff(part, key);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeAllNotesOff(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (host) host->engine.allNotesOff();
}

// ---- Sequencer. Call from the control (main) thread only.

// Loads a score: note i is keys[i] starting at beats[i] for lengths[i] beats, at velocities[i].
JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqLoad(JNIEnv* env, jobject, jlong handle,
                                                      jintArray keys, jdoubleArray beats,
                                                      jdoubleArray lengths, jfloatArray velocities,
                                                      jint part) {
  Host* host = asHost(handle);
  if (!host || !host->sequencer) return;
  const jsize n = env->GetArrayLength(keys);
  jint* k = env->GetIntArrayElements(keys, nullptr);
  jdouble* b = env->GetDoubleArrayElements(beats, nullptr);
  jdouble* l = env->GetDoubleArrayElements(lengths, nullptr);
  jfloat* v = env->GetFloatArrayElements(velocities, nullptr);
  ae::Score score;
  for (jsize i = 0; i < n; ++i) {
    score.addNote(ae::ScoreNote{b[i], l[i], static_cast<uint8_t>(part),
                                static_cast<uint8_t>(k[i]), v[i]});
  }
  env->ReleaseIntArrayElements(keys, k, JNI_ABORT);
  env->ReleaseDoubleArrayElements(beats, b, JNI_ABORT);
  env->ReleaseDoubleArrayElements(lengths, l, JNI_ABORT);
  env->ReleaseFloatArrayElements(velocities, v, JNI_ABORT);
  host->sequencer->load(score);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqPlay(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (host && host->sequencer) host->sequencer->play();
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqPause(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (host && host->sequencer) host->sequencer->pause();
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqSetBpm(JNIEnv*, jobject, jlong handle,
                                                        jdouble bpm) {
  Host* host = asHost(handle);
  if (host && host->sequencer) host->sequencer->setBpm(bpm);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqSeek(JNIEnv*, jobject, jlong handle,
                                                      jdouble beat) {
  Host* host = asHost(handle);
  if (host && host->sequencer) host->sequencer->seek(beat);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqTick(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  if (host && host->sequencer) host->sequencer->tick();
}

JNIEXPORT jboolean JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqIsPlaying(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  return host && host->sequencer && host->sequencer->playing();
}

JNIEXPORT jdouble JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqPlayhead(JNIEnv*, jobject, jlong handle) {
  Host* host = asHost(handle);
  return (host && host->sequencer) ? host->sequencer->playheadBeat() : 0.0;
}

// Returns (beat, key) pairs for note-ons on `part` queued since the last call.
// The beat is where the note sounded, mapped through the tempo map.
JNIEXPORT jdoubleArray JNICALL
Java_com_musicapp_sequencer_AudioEngine_nativeSeqDrainNoteOns(JNIEnv* env, jobject,
                                                              jlong handle, jint part) {
  Host* host = asHost(handle);
  std::vector<double> out;
  if (host && host->sequencer) {
    ae::EngineEvent ev;
    while (host->engine.pollEvent(ev)) {
      if (ev.kind == ae::EngineEvent::Kind::NoteOn && ev.part == part) {
        out.push_back(host->sequencer->beatAt(ev.sample));
        out.push_back(static_cast<double>(ev.key));
      }
    }
  }
  jdoubleArray arr = env->NewDoubleArray(static_cast<jsize>(out.size()));
  if (!out.empty()) {
    env->SetDoubleArrayRegion(arr, 0, static_cast<jsize>(out.size()), out.data());
  }
  return arr;
}

}  // extern "C"

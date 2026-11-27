// JNI bridge between Kotlin (com.musicapp.sequencer.AudioEngine) and the
// pure audio engine. Owns one Oboe output stream that pulls audio from the
// engine on the real-time audio thread.
#include <jni.h>

#include <android/log.h>
#include <oboe/Oboe.h>

#include <memory>
#include <vector>

#include "ae/engine.h"

namespace {

constexpr int kSampleRate = 48000;
constexpr const char* kTag = "ae_jni";

class Host : public oboe::AudioStreamDataCallback {
public:
  ae::Engine engine{kSampleRate};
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
  std::vector<float> samples(static_cast<size_t>(n));
  for (jsize i = 0; i < n; ++i) {
    samples[i] = data[i] / 32768.0f;
  }
  env->ReleaseShortArrayElements(pcm, data, JNI_ABORT);
  // Note: only safe before this instrument is assigned to a part.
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

}  // extern "C"

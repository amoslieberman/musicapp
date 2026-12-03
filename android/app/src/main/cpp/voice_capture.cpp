// Live microphone capture and pitch tracking. An Oboe input stream feeds raw
// samples into a lock-free ring. A background thread runs the pitch detector on
// each frame and, when a take is running, keeps the raw samples for a WAV file.
// None of this touches the UI thread except the poll, which just reads the
// latest result.
#include <jni.h>

#include <android/log.h>
#include <oboe/Oboe.h>

#include <algorithm>
#include <atomic>
#include <chrono>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include "ae/pitch.h"
#include "ae/spsc_ring.h"

namespace {

constexpr const char* kTag = "voice_capture";
constexpr int kRequestedRate = 48000;

// Looser than the library defaults (0.8 confidence, YIN 0.15), so a quiet voice, or one
// sung over other sound, still gives readings. The trade-off is more octave errors, which
// the smoother already rejects.
constexpr double kYinThreshold = 0.2;
constexpr double kMinConfidence = 0.6;

ae::SmootherConfig voiceSmootherConfig() {
  ae::SmootherConfig c;
  c.minConfidence = kMinConfidence;
  return c;
}
constexpr int kHop = 512;             // samples between analyses (about 10.7 ms at 48 kHz)
constexpr std::size_t kRingSize = 16384;

// The smoothed result the page displays.
struct Reading {
  uint64_t seq = 0;      // increases with each analysis, so the page can tell new results
  bool voiced = false;
  double midi = 0.0;     // smoothed pitch, fractional MIDI (69 = A4)
  int noteMidi = 0;      // note name to show (stable, with hysteresis)
  double centsOff = 0.0; // how far above (+) or below (-) that note, in cents
  double confidence = 0.0;
  double rms = 0.0;
};

// Writes mono 16-bit PCM WAV.
bool writeWav(const std::string& path, const std::vector<float>& samples, int sampleRate) {
  FILE* f = std::fopen(path.c_str(), "wb");
  if (!f) return false;
  const uint32_t dataBytes = static_cast<uint32_t>(samples.size() * sizeof(int16_t));
  auto w32 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); };
  auto w16 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
  std::fwrite("RIFF", 1, 4, f);
  w32(36 + dataBytes);
  std::fwrite("WAVEfmt ", 1, 8, f);
  w32(16);
  w16(1);                              // PCM
  w16(1);                              // mono
  w32(static_cast<uint32_t>(sampleRate));
  w32(static_cast<uint32_t>(sampleRate) * 2);  // byte rate
  w16(2);                              // block align
  w16(16);                             // bits per sample
  std::fwrite("data", 1, 4, f);
  w32(dataBytes);
  for (float s : samples) {
    const float clamped = std::clamp(s, -1.0f, 1.0f);
    const int16_t pcm = static_cast<int16_t>(clamped * 32767.0f);
    std::fwrite(&pcm, 2, 1, f);
  }
  return std::fclose(f) == 0;
}

class VoiceCapture : public oboe::AudioStreamDataCallback {
public:
  ~VoiceCapture() override { stop(); }

  bool start() {
    // Unprocessed input avoids the automatic gain and noise suppression that
    // distort pitch. Fall back to the voice-recognition preset if the device
    // does not offer it.
    const oboe::InputPreset presets[] = {oboe::InputPreset::Unprocessed,
                                         oboe::InputPreset::VoiceRecognition};
    for (oboe::InputPreset preset : presets) {
      oboe::AudioStreamBuilder builder;
      builder.setDirection(oboe::Direction::Input)
          ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
          ->setSharingMode(oboe::SharingMode::Shared)
          ->setFormat(oboe::AudioFormat::Float)
          ->setChannelCount(1)
          ->setSampleRate(kRequestedRate)
          ->setInputPreset(preset)
          ->setDataCallback(this);
      oboe::Result result = builder.openStream(stream_);
      if (result == oboe::Result::OK && stream_) break;
      __android_log_print(ANDROID_LOG_WARN, kTag, "openStream failed (preset %d): %s",
                          static_cast<int>(preset), oboe::convertToText(result));
      stream_.reset();
    }
    if (!stream_) return false;

    sampleRate_ = stream_->getSampleRate();
    detector_ = std::make_unique<ae::PitchDetector>(sampleRate_, 70.0, 1000.0, kYinThreshold);
    window_.assign(detector_->frameLength(), 0.0f);

    running_ = true;
    thread_ = std::thread([this] { analysisLoop(); });
    stream_->requestStart();
    return true;
  }

  void stop() {
    running_ = false;
    if (stream_) {
      stream_->requestStop();
      stream_->close();
      stream_.reset();
    }
    if (thread_.joinable()) thread_.join();
  }

  // Audio thread: copy the input into the ring. Never blocks.
  oboe::DataCallbackResult onAudioReady(oboe::AudioStream*, void* audioData,
                                        int32_t numFrames) override {
    const float* in = static_cast<const float*>(audioData);
    for (int32_t i = 0; i < numFrames; ++i) {
      samples_.push(in[i]);  // drops samples if the analysis thread falls far behind
    }
    return oboe::DataCallbackResult::Continue;
  }

  // Control thread: the latest analysis.
  Reading latest() {
    std::lock_guard<std::mutex> lock(mutex_);
    return latest_;
  }

  int sampleRate() const { return sampleRate_; }

  void startTake() {
    std::lock_guard<std::mutex> lock(mutex_);
    take_.clear();
    taking_ = true;
  }

  // Ends the take and writes it to a WAV file. Returns the number of samples written.
  int64_t stopTakeToWav(const std::string& path) {
    std::vector<float> samples;
    {
      std::lock_guard<std::mutex> lock(mutex_);
      taking_ = false;
      samples.swap(take_);
    }
    if (!writeWav(path, samples, sampleRate_)) return -1;
    return static_cast<int64_t>(samples.size());
  }

private:
  void analysisLoop() {
    const int frame = detector_->frameLength();
    const int warmHops = (frame + kHop - 1) / kHop;  // hops before the first full frame
    std::vector<float> hop(kHop);
    int have = 0;
    int hopsSeen = 0;
    uint64_t seq = 0;

    while (running_) {
      float v;
      while (have < kHop && samples_.pop(v)) {
        hop[have++] = v;
      }
      if (have < kHop) {
        std::this_thread::sleep_for(std::chrono::milliseconds(2));
        continue;
      }
      have = 0;

      // Slide the analysis window forward by one hop.
      std::memmove(window_.data(), window_.data() + kHop,
                   sizeof(float) * static_cast<size_t>(frame - kHop));
      std::memcpy(window_.data() + frame - kHop, hop.data(), sizeof(float) * kHop);
      ++hopsSeen;

      {
        std::lock_guard<std::mutex> lock(mutex_);
        if (taking_) take_.insert(take_.end(), hop.begin(), hop.end());
      }

      if (hopsSeen >= warmHops) {
        const ae::PitchResult raw = detector_->analyze(window_.data());
        const ae::SmoothedPitch s = smoother_.update(raw);  // median, smoothing, hysteresis
        ++seq;
        std::lock_guard<std::mutex> lock(mutex_);
        latest_.seq = seq;
        latest_.voiced = s.voiced;
        latest_.midi = s.midi;
        latest_.noteMidi = s.noteMidi;
        latest_.centsOff = s.centsOff;
        latest_.confidence = s.confidence;
        latest_.rms = raw.rms;
      }
    }
  }

  std::shared_ptr<oboe::AudioStream> stream_;
  std::unique_ptr<ae::PitchDetector> detector_;
  ae::PitchSmoother smoother_{voiceSmootherConfig()};  // only used by the analysis thread
  ae::SpscRing<float, kRingSize> samples_;
  std::vector<float> window_;
  int sampleRate_ = kRequestedRate;

  std::thread thread_;
  std::atomic<bool> running_{false};

  // Guarded by mutex_.
  std::mutex mutex_;
  Reading latest_;
  bool taking_ = false;
  std::vector<float> take_;
};

VoiceCapture* asCapture(jlong handle) { return reinterpret_cast<VoiceCapture*>(handle); }

}  // namespace

extern "C" {

JNIEXPORT jlong JNICALL
Java_com_musicapp_sequencer_PitchCapture_nativeCreate(JNIEnv*, jobject) {
  auto* capture = new VoiceCapture();
  if (!capture->start()) {
    delete capture;
    return 0;
  }
  return reinterpret_cast<jlong>(capture);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_PitchCapture_nativeDestroy(JNIEnv*, jobject, jlong handle) {
  delete asCapture(handle);
}

JNIEXPORT void JNICALL
Java_com_musicapp_sequencer_PitchCapture_nativeStartTake(JNIEnv*, jobject, jlong handle) {
  if (VoiceCapture* c = asCapture(handle)) c->startTake();
}

JNIEXPORT jlong JNICALL
Java_com_musicapp_sequencer_PitchCapture_nativeStopTake(JNIEnv* env, jobject, jlong handle,
                                                        jstring path) {
  VoiceCapture* c = asCapture(handle);
  if (!c) return -1;
  const char* utf = env->GetStringUTFChars(path, nullptr);
  const std::string p(utf);
  env->ReleaseStringUTFChars(path, utf);
  return static_cast<jlong>(c->stopTakeToWav(p));
}

// Returns [seq, voiced (1 or 0), midi, noteMidi, centsOff, confidence, rms, sampleRate].
JNIEXPORT jdoubleArray JNICALL
Java_com_musicapp_sequencer_PitchCapture_nativePoll(JNIEnv* env, jobject, jlong handle) {
  jdouble values[8] = {0, 0, 0, 0, 0, 0, 0, 0};
  if (VoiceCapture* c = asCapture(handle)) {
    const Reading r = c->latest();
    values[0] = static_cast<double>(r.seq);
    values[1] = r.voiced ? 1.0 : 0.0;
    values[2] = r.midi;
    values[3] = r.noteMidi;
    values[4] = r.centsOff;
    values[5] = r.confidence;
    values[6] = r.rms;
    values[7] = c->sampleRate();
  }
  jdoubleArray arr = env->NewDoubleArray(8);
  env->SetDoubleArrayRegion(arr, 0, 8, values);
  return arr;
}

}  // extern "C"

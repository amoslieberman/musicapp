#include "audio_backend_android.h"
#include <cstring>

AndroidAudioBackend::AndroidAudioBackend() {}

AndroidAudioBackend::~AndroidAudioBackend() {
  stop();
}

void AndroidAudioBackend::initialize(int sampleRateHz) {
  sampleRateHz_ = sampleRateHz;

  oboe::AudioStreamBuilder builder;
  builder.setSampleRate(sampleRateHz_)
      ->setChannelCount(oboe::ChannelCount::Mono)
      ->setFormat(oboe::AudioFormat::Float)
      ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
      ->setUsage(oboe::Usage::Media)
      ->setCallback(this);

  oboe::Result result = builder.openStream(audioStream_);
  if (result != oboe::Result::OK) {
    throw std::runtime_error("Failed to open Oboe audio stream");
  }
}

void AndroidAudioBackend::start() {
  if (audioStream_) {
    audioStream_->requestStart();
    isRunning_ = true;
  }
}

void AndroidAudioBackend::pause() {
  if (audioStream_ && isRunning_) {
    audioStream_->pause();
    isRunning_ = false;
  }
}

void AndroidAudioBackend::resume() {
  if (audioStream_ && !isRunning_) {
    audioStream_->start();
    isRunning_ = true;
  }
}

void AndroidAudioBackend::stop() {
  if (audioStream_) {
    audioStream_->stop();
    audioStream_->close();
    audioStream_ = nullptr;
    isRunning_ = false;
  }
}

void AndroidAudioBackend::setFillBufferCallback(FillBufferFn callback) {
  fillBufferCallback_ = callback;
}

oboe::DataCallbackResult AndroidAudioBackend::onAudioReady(
    oboe::AudioStream* audioStream,
    void* audioData,
    int32_t numFrames) {
  if (!fillBufferCallback_) {
    std::memset(audioData, 0, numFrames * sizeof(float));
    return oboe::DataCallbackResult::Continue;
  }

  float* floatData = static_cast<float*>(audioData);
  fillBufferCallback_(floatData, numFrames);

  return oboe::DataCallbackResult::Continue;
}

void AndroidAudioBackend::onErrorAfterClose(oboe::AudioStream* audioStream,
                                             oboe::Result error) {
  isRunning_ = false;
}

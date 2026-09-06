#include "audio_backend.h"

void MockAudioBackend::initialize(int sampleRateHz) {
  sampleRateHz_ = sampleRateHz;
}

void MockAudioBackend::start() {
}

void MockAudioBackend::pause() {
}

void MockAudioBackend::resume() {
}

void MockAudioBackend::stop() {
}

void MockAudioBackend::setFillBufferCallback(FillBufferFn callback) {
  fillBufferCallback_ = callback;
}

const std::vector<MockAudioBackend::PlaybackEvent>& MockAudioBackend::getEvents() const {
  return events_;
}

void MockAudioBackend::clearEvents() {
  events_.clear();
}

#pragma once

#include "audio_backend.h"

// TODO: Implement iOS backend using AVAudioEngine
// This is a placeholder for future iOS implementation

class iOSAudioBackend : public AudioBackend {
public:
  void initialize(int sampleRateHz) override {
    // TODO: Initialize AVAudioEngine
  }

  void start() override {
    // TODO: Start playback
  }

  void pause() override {
    // TODO: Pause playback
  }

  void resume() override {
    // TODO: Resume playback
  }

  void stop() override {
    // TODO: Stop playback
  }

  void setFillBufferCallback(FillBufferFn callback) override {
    // TODO: Set callback
  }
};

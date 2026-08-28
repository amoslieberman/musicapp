#pragma once

#include "audio_backend.h"

// TODO: Implement Android backend using Oboe
// This is a placeholder for future Android implementation

class AndroidAudioBackend : public AudioBackend {
public:
  void initialize(int sampleRateHz) override {
    // TODO: Initialize Oboe audio stream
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

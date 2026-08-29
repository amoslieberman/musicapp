#pragma once

#include "audio_backend.h"
#include <oboe/Oboe.h>
#include <memory>

class AndroidAudioBackend : public AudioBackend, public oboe::AudioStreamCallback {
public:
  AndroidAudioBackend();
  ~AndroidAudioBackend();

  void initialize(int sampleRateHz) override;
  void start() override;
  void pause() override;
  void resume() override;
  void stop() override;
  void setFillBufferCallback(FillBufferFn callback) override;

  oboe::DataCallbackResult onAudioReady(oboe::AudioStream* audioStream,
                                         void* audioData,
                                         int32_t numFrames) override;
  void onErrorAfterClose(oboe::AudioStream* audioStream, oboe::Result error) override;

private:
  std::shared_ptr<oboe::AudioStream> audioStream_;
  FillBufferFn fillBufferCallback_;
  int sampleRateHz_ = 48000;
  bool isRunning_ = false;
};

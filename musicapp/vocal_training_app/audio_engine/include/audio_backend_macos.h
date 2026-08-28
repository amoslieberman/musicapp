#pragma once

#include "audio_backend.h"
#include <CoreAudio/CoreAudio.h>
#include <AudioToolbox/AudioToolbox.h>
#include <vector>

class MacOSAudioBackend : public AudioBackend {
public:
  MacOSAudioBackend();
  ~MacOSAudioBackend();

  void initialize(int sampleRateHz) override;
  void start() override;
  void pause() override;
  void resume() override;
  void stop() override;
  void setFillBufferCallback(FillBufferFn callback) override;

private:
  int sampleRateHz_ = 48000;
  FillBufferFn fillBufferCallback_;
  AudioUnit audioUnit_ = nullptr;
  bool isRunning_ = false;

  static OSStatus audioRenderCallback(
    void* inRefCon,
    AudioUnitRenderActionFlags* ioActionFlags,
    const AudioTimeStamp* inTimeStamp,
    UInt32 inBusNumber,
    UInt32 inNumberFrames,
    AudioBufferList* ioData
  );
};

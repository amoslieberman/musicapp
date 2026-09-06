#include "audio_backend_macos.h"
#include <iostream>
#include <cstring>

MacOSAudioBackend::MacOSAudioBackend() {
}

MacOSAudioBackend::~MacOSAudioBackend() {
  stop();
  if (audioUnit_) {
    AudioComponentInstanceDispose(audioUnit_);
  }
}

void MacOSAudioBackend::initialize(int sampleRateHz) {
  sampleRateHz_ = sampleRateHz;

  AudioComponentDescription desc;
  desc.componentType = kAudioUnitType_Output;
  desc.componentSubType = kAudioUnitSubType_DefaultOutput;
  desc.componentManufacturer = kAudioUnitManufacturer_Apple;
  desc.componentFlags = 0;
  desc.componentFlagsMask = 0;

  AudioComponent comp = AudioComponentFindNext(nullptr, &desc);
  if (!comp) {
    std::cerr << "❌ Failed to find audio component\n";
    return;
  }

  OSStatus status = AudioComponentInstanceNew(comp, &audioUnit_);
  if (status != noErr) {
    std::cerr << "❌ Failed to create audio unit: " << status << "\n";
    return;
  }

  AURenderCallbackStruct callback;
  callback.inputProc = audioRenderCallback;
  callback.inputProcRefCon = this;

  status = AudioUnitSetProperty(
    audioUnit_,
    kAudioUnitProperty_SetRenderCallback,
    kAudioUnitScope_Input,
    0,
    &callback,
    sizeof(callback)
  );
  if (status != noErr) {
    std::cerr << "❌ Failed to set render callback: " << status << "\n";
    return;
  }

  AudioStreamBasicDescription format;
  format.mSampleRate = sampleRateHz;
  format.mFormatID = kAudioFormatLinearPCM;
  format.mFormatFlags = kAudioFormatFlagsNativeFloatPacked;
  format.mBytesPerPacket = sizeof(float);
  format.mFramesPerPacket = 1;
  format.mBytesPerFrame = sizeof(float);
  format.mChannelsPerFrame = 1;
  format.mBitsPerChannel = 32;

  status = AudioUnitSetProperty(
    audioUnit_,
    kAudioUnitProperty_StreamFormat,
    kAudioUnitScope_Input,
    0,
    &format,
    sizeof(format)
  );
  if (status != noErr) {
    std::cerr << "❌ Failed to set audio format: " << status << "\n";
    return;
  }

  // Request smallest buffer size for ultra-low latency (32 frames = 0.67ms at 48kHz)
  // Note: CoreAudio typically uses 256-512 frames; we request 32 but may not get it
  // Risk: Callback must complete in <0.67ms or audio underruns. Mitigated by pre-synthesized samples.
  UInt32 bufferFrameSize = 32;
  AudioObjectPropertyAddress propertyAddress = {
    kAudioDevicePropertyBufferFrameSize,
    kAudioObjectPropertyScopeOutput,
    kAudioObjectPropertyElementMain
  };

  AudioObjectID deviceID = kAudioObjectSystemObject;
  AudioObjectSetPropertyData(deviceID, &propertyAddress, 0, nullptr, sizeof(bufferFrameSize), &bufferFrameSize);

  status = AudioUnitInitialize(audioUnit_);
  if (status != noErr) {
    std::cerr << "❌ Failed to initialize audio unit: " << status << "\n";
    return;
  }

  std::cout << "✅ macOS audio backend initialized (48kHz, float32)\n";
}

void MacOSAudioBackend::start() {
  if (!audioUnit_ || isRunning_) return;

  OSStatus status = AudioOutputUnitStart(audioUnit_);
  if (status == noErr) {
    isRunning_ = true;
    std::cout << "▶️  Audio playback started\n";
  } else {
    std::cerr << "❌ Failed to start audio: " << status << "\n";
  }
}

void MacOSAudioBackend::pause() {
  if (!audioUnit_ || !isRunning_) return;

  AudioOutputUnitStop(audioUnit_);
  isRunning_ = false;
  std::cout << "⏸ Audio playback paused\n";
}

void MacOSAudioBackend::resume() {
  if (!audioUnit_ || isRunning_) return;

  AudioOutputUnitStart(audioUnit_);
  isRunning_ = true;
  std::cout << "▶️  Audio playback resumed\n";
}

void MacOSAudioBackend::stop() {
  if (!audioUnit_ || !isRunning_) return;

  AudioOutputUnitStop(audioUnit_);
  isRunning_ = false;
  std::cout << "⏹ Audio playback stopped\n";
}

void MacOSAudioBackend::setFillBufferCallback(FillBufferFn callback) {
  fillBufferCallback_ = callback;
}

OSStatus MacOSAudioBackend::audioRenderCallback(
  void* inRefCon,
  AudioUnitRenderActionFlags* ioActionFlags,
  const AudioTimeStamp* inTimeStamp,
  UInt32 inBusNumber,
  UInt32 inNumberFrames,
  AudioBufferList* ioData
) {
  MacOSAudioBackend* self = static_cast<MacOSAudioBackend*>(inRefCon);

  if (!self->fillBufferCallback_) {
    for (UInt32 i = 0; i < ioData->mNumberBuffers; i++) {
      std::memset(ioData->mBuffers[i].mData, 0, ioData->mBuffers[i].mDataByteSize);
    }
    return noErr;
  }

  float* outputBuffer = static_cast<float*>(ioData->mBuffers[0].mData);
  self->fillBufferCallback_(outputBuffer, inNumberFrames);

  return noErr;
}

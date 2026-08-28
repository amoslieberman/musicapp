#pragma once

#include "audio_backend.h"

// WASM backend using Web Audio API via JavaScript
// Compiled with Emscripten: C++ ↔ JavaScript ↔ Web Audio API

class WasmAudioBackend : public AudioBackend {
public:
  void initialize(int sampleRateHz) override;
  void start() override;
  void pause() override;
  void resume() override;
  void stop() override;
  void setFillBufferCallback(FillBufferFn callback) override;

private:
  int sampleRateHz_ = 48000;
  FillBufferFn fillBufferCallback_;
  bool isRunning_ = false;

  // Called from JavaScript when audio buffer needs filling
  static void jsAudioCallback(float* outputBuffer, int numSamples, void* userData);
};

// C interface for JavaScript to call (via Emscripten)
extern "C" {
  void wasm_audio_initialize(int sampleRate);
  void wasm_audio_start();
  void wasm_audio_pause();
  void wasm_audio_resume();
  void wasm_audio_stop();
  void wasm_audio_fill_buffer(float* buffer, int numSamples);
}

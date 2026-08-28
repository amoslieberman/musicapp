#include "audio_backend_wasm.h"
#include <iostream>
#include <cstring>

// Global instance for C interface
static WasmAudioBackend* g_wasmBackend = nullptr;

WasmAudioBackend::WasmAudioBackend() {
}

void WasmAudioBackend::initialize(int sampleRateHz) {
  sampleRateHz_ = sampleRateHz;
  g_wasmBackend = this;

  // Emscripten: Call JavaScript to initialize Web Audio API
  #ifdef __EMSCRIPTEN__
    wasm_audio_initialize(sampleRateHz);
  #endif

  std::cout << "✅ WASM audio backend initialized (Web Audio API, " << sampleRateHz << " Hz)\n";
}

void WasmAudioBackend::start() {
  if (isRunning_) return;
  isRunning_ = true;

  #ifdef __EMSCRIPTEN__
    wasm_audio_start();
  #endif

  std::cout << "▶️  Audio playback started (WASM)\n";
}

void WasmAudioBackend::pause() {
  if (!isRunning_) return;
  isRunning_ = false;

  #ifdef __EMSCRIPTEN__
    wasm_audio_pause();
  #endif

  std::cout << "⏸ Audio playback paused (WASM)\n";
}

void WasmAudioBackend::resume() {
  if (isRunning_) return;
  isRunning_ = true;

  #ifdef __EMSCRIPTEN__
    wasm_audio_resume();
  #endif

  std::cout << "▶️  Audio playback resumed (WASM)\n";
}

void WasmAudioBackend::stop() {
  if (!isRunning_) return;
  isRunning_ = false;

  #ifdef __EMSCRIPTEN__
    wasm_audio_stop();
  #endif

  std::cout << "⏹ Audio playback stopped (WASM)\n";
}

void WasmAudioBackend::setFillBufferCallback(FillBufferFn callback) {
  fillBufferCallback_ = callback;
}

void WasmAudioBackend::jsAudioCallback(float* outputBuffer, int numSamples, void* userData) {
  if (!g_wasmBackend || !g_wasmBackend->fillBufferCallback_) {
    std::memset(outputBuffer, 0, numSamples * sizeof(float));
    return;
  }

  g_wasmBackend->fillBufferCallback_(outputBuffer, numSamples);
}

// C interface for JavaScript to call
extern "C" {
  void wasm_audio_initialize(int sampleRate) {
    // JavaScript will call this via Emscripten
    // Initialize Web Audio API on the JavaScript side
  }

  void wasm_audio_start() {
    // JavaScript will call this via Emscripten
  }

  void wasm_audio_pause() {
    // JavaScript will call this via Emscripten
  }

  void wasm_audio_resume() {
    // JavaScript will call this via Emscripten
  }

  void wasm_audio_stop() {
    // JavaScript will call this via Emscripten
  }

  void wasm_audio_fill_buffer(float* buffer, int numSamples) {
    WasmAudioBackend::jsAudioCallback(buffer, numSamples, nullptr);
  }
}

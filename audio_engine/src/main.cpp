#include "sequencer.h"
#include "audio_backend_macos.h"
#include <iostream>
#include <chrono>
#include <thread>
#include <memory>

int main() {
  std::cout << "🎵 Audio Sequencer - Major Scale Demo (macOS)\n";
  std::cout << "===============================================\n\n";

  // Initialize sequencer
  Sequencer sequencer;
  sequencer.initialize();

  // Create audio backend (macOS Core Audio)
  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  // Create score
  SequencerScore majorScale;
  majorScale.version = "1.0";
  majorScale.sampleRateHz = 48000;

  const double frequencies[] = {
    261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25
  };

  const std::string noteNames[] = {
    "C4", "D4", "E4", "F4", "G4", "A4", "B4", "C5"
  };

  for (int i = 0; i < 8; i++) {
    majorScale.notes.push_back({
      "sine",
      i * 500,
      500,
      frequencies[i],
      0.8
    });
  }

  std::cout << "📋 Score: C Major Scale (120 BPM)\n";
  std::cout << "   Notes: ";
  for (int i = 0; i < 8; i++) {
    std::cout << noteNames[i];
    if (i < 7) std::cout << " → ";
  }
  std::cout << "\n";
  std::cout << "   Duration: 4 seconds (8 notes × 500ms each)\n\n";

  sequencer.loadScore(majorScale);
  std::cout << "✅ Score loaded\n";

  sequencer.setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
    std::cout << "   🎶 Note triggered at " << positionSeconds << "s (" << frequencyHz << " Hz)\n";
  });

  // Connect mixer to audio backend callback
  // This allows Core Audio to pull audio samples from the mixer
  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  std::cout << "\n▶️  Starting playback...\n";
  audioBackend->start();
  sequencer.play();

  const int tickIntervalMs = 50;
  const int totalDurationMs = 4500;
  int elapsedMs = 0;

  while (elapsedMs < totalDurationMs && sequencer.isPlaying()) {
    sequencer.tick(elapsedMs);
    std::this_thread::sleep_for(std::chrono::milliseconds(tickIntervalMs));
    elapsedMs += tickIntervalMs;
  }

  // Stop audio
  audioBackend->stop();

  std::cout << "\n✅ Playback complete!\n";
  std::cout << "Final position: " << sequencer.getPosition() << " seconds\n\n";

  std::cout << "🎵 You should have heard the major scale play!\n";

  return 0;
}

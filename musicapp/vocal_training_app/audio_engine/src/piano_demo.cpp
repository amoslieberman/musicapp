#include "sequencer.h"
#include "audio_backend_macos.h"
#include "piano_instrument.h"
#include <iostream>
#include <chrono>
#include <thread>
#include <memory>

int main() {
  std::cout << "🎹 Piano Arpeggio Demo (macOS)\n";
  std::cout << "===============================================\n\n";

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique< MacOSAudioBackend >();
  audioBackend->initialize(48000);

  PianoInstrument piano("/Users/amoslieberman/programming_projects/music_site/public/samples/piano", 48000);

  std::cout << "🎹 Preloading piano samples...\n";
  piano.preloadNotes({"C4", "E4", "G4", "B4", "D5"});
  std::cout << "✅ Samples loaded\n\n";

  SequencerScore arpeggio;
  arpeggio.version = "1.0";
  arpeggio.sampleRateHz = 48000;

  const char* notes[] = {"C4", "E4", "G4", "B4", "D5"};
  const double frequencies[] = {261.63, 329.63, 392.00, 493.88, 587.33};

  std::cout << "📋 C9 Chord (C E G B D):\n";

  int currentTime = 0;
  const int NOTE_DURATION = 1500;
  const int ARPEGGIO_DELAY = 1700;

  std::cout << "C9 Chord (all notes play together at 0ms):\n";
  for (int i = 0; i < 5; i++) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      NOTE_DURATION,
      frequencies[i],
      0.9
    });
    std::cout << "   " << notes[i] << " (concurrent)\n";
  }

  std::cout << "\nArpeggio up (after chord):\n";
  currentTime = ARPEGGIO_DELAY;
  for (int i = 0; i < 5; i++) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      300,
      frequencies[i],
      0.9
    });
    std::cout << "   " << notes[i] << " at " << currentTime << "ms\n";
    currentTime += 350;
  }

  std::cout << "\nArpeggio down:\n";
  for (int i = 4; i >= 0; i--) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      300,
      frequencies[i],
      0.9
    });
    std::cout << "   " << notes[i] << " at " << currentTime << "ms\n";
    currentTime += 350;
  }

  std::cout << "\n✅ Score created (" << arpeggio.notes.size() << " notes)\n\n";

  sequencer.loadScore(arpeggio);
  std::cout << "✅ Score loaded\n";

  std::cout << "\n🎹 Caching piano samples in mixer...\n";
  const double freqs[] = {261.63, 329.63, 392.00, 493.88, 587.33};
  const char* noteNames[] = {"C4", "E4", "G4", "B4", "D5"};

  for (int i = 0; i < 5; i++) {
    std::vector< float > sample = piano.playNote(noteNames[i]);

    int samples1500 = (1500 * 48000) / 1000;
    int samples300 = (300 * 48000) / 1000;

    std::vector< float > chord_sample = sample;
    if (chord_sample.size() > samples1500) {
      chord_sample.resize(samples1500);
    }

    std::vector< float > arp_sample = sample;
    if (arp_sample.size() > samples300) {
      arp_sample.resize(samples300);
    }

    std::string cacheKey1500 = std::to_string(static_cast<int>(freqs[i] * 100)) + "_1500_90";
    std::string cacheKey300 = std::to_string(static_cast<int>(freqs[i] * 100)) + "_300_90";

    sequencer.cacheSample(cacheKey1500, chord_sample);
    sequencer.cacheSample(cacheKey300, arp_sample);
  }
  std::cout << "✅ Piano samples cached (1500ms for chord, 300ms for arpeggio)\n";

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  std::cout << "\n▶️  Starting playback...\n";
  audioBackend->start();
  sequencer.play();

  const int tickIntervalMs = 50;
  const int totalDurationMs = currentTime + 500;
  int elapsedMs = 0;

  while (elapsedMs < totalDurationMs && sequencer.isPlaying()) {
    sequencer.tick(elapsedMs);
    std::this_thread::sleep_for(std::chrono::milliseconds(tickIntervalMs));
    elapsedMs += tickIntervalMs;
  }

  audioBackend->stop();

  std::cout << "\n✅ Playback complete!\n";
  std::cout << "🎹 You should have heard a C9 arpeggio from piano samples!\n";

  return 0;
}

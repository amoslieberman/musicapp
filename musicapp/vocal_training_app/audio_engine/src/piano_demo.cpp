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

  const char* voicing_notes[] = {"E4", "G4", "B4", "D5"};
  const double voicing_freqs[] = {329.63, 392.00, 493.88, 587.33};

  std::cout << "📋 C9 Jazz Voicing (Shell Voicing: E G B D - no root):\n";

  int currentTime = 0;
  const int NOTE_DURATION = 1500;
  const int ARPEGGIO_DELAY = 1700;

  std::cout << "\nC9 Jazz Chord (shell voicing - 3rd, 5th, 7th, 9th):\n";
  std::cout << "All notes play together at 0ms:\n";
  for (int i = 0; i < 4; i++) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      NOTE_DURATION,
      voicing_freqs[i],
      0.6,
      100
    });
    std::cout << "   " << voicing_notes[i] << " (E=3rd, G=5th, B=7th, D=9th) - 100ms fade\n";
  }

  std::cout << "\nArpeggio up (after chord):\n";
  currentTime = ARPEGGIO_DELAY;
  for (int i = 0; i < 4; i++) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      300,
      voicing_freqs[i],
      0.8,
      50
    });
    std::cout << "   " << voicing_notes[i] << " at " << currentTime << "ms (50ms fade)\n";
    currentTime += 350;
  }

  std::cout << "\nArpeggio down (shell voicing reverse):\n";
  for (int i = 3; i >= 0; i--) {
    arpeggio.notes.push_back({
      "piano",
      currentTime,
      300,
      voicing_freqs[i],
      0.8,
      50
    });
    std::cout << "   " << voicing_notes[i] << " at " << currentTime << "ms (50ms fade)\n";
    currentTime += 350;
  }

  std::cout << "\n✅ Score created (" << arpeggio.notes.size() << " notes)\n\n";

  sequencer.loadScore(arpeggio);
  std::cout << "✅ Score loaded\n";

  std::cout << "\n🎹 Caching piano samples in mixer (jazz voicing)...\n";
  const double freqs[] = {329.63, 392.00, 493.88, 587.33};
  const char* noteNames[] = {"E4", "G4", "B4", "D5"};

  auto applyFadeOut = [](std::vector< float >& sample, int fadeOutMs, int sampleRateHz) {
    int fadeOutSamples = (fadeOutMs * sampleRateHz) / 1000;
    if (fadeOutSamples > sample.size()) fadeOutSamples = sample.size() / 4;

    for (int i = 0; i < fadeOutSamples; i++) {
      int sampleIdx = sample.size() - fadeOutSamples + i;
      double envelope = static_cast<double>(i) / fadeOutSamples;
      envelope = 1.0 - (envelope * envelope);
      sample[sampleIdx] *= envelope;
    }
  };

  for (int i = 0; i < 4; i++) {
    std::vector< float > sample = piano.playNote(noteNames[i]);

    int samples1500 = (1500 * 48000) / 1000;
    int samples300 = (300 * 48000) / 1000;

    std::vector< float > chord_sample = sample;
    if (chord_sample.size() > samples1500) {
      chord_sample.resize(samples1500);
    }
    applyFadeOut(chord_sample, 100, 48000);

    std::vector< float > arp_sample = sample;
    if (arp_sample.size() > samples300) {
      arp_sample.resize(samples300);
    }
    applyFadeOut(arp_sample, 50, 48000);

    std::string cacheKey1500 = std::to_string(static_cast<int>(freqs[i] * 100)) + "_1500_60";
    std::string cacheKey300 = std::to_string(static_cast<int>(freqs[i] * 100)) + "_300_80";

    sequencer.cacheSample(cacheKey1500, chord_sample);
    sequencer.cacheSample(cacheKey300, arp_sample);
  }
  std::cout << "✅ Jazz voicing samples cached (E G B D - 3rd, 5th, 7th, 9th)\n";

  // Real-time callback - fires immediately when note plays
  sequencer.setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
    static const char* noteNames[] = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};

    // Convert frequency to note name
    int octave = static_cast<int>(std::log2(frequencyHz / 16.3516)) - 1;
    int noteIndex = static_cast<int>(std::round(12.0 * std::log2(frequencyHz / 16.3516))) % 12;
    if (noteIndex < 0) noteIndex += 12;

    std::cout << "\r   🎶 " << instrument << " - " << noteNames[noteIndex] << octave
              << " (" << frequencyHz << " Hz) @ " << positionSeconds << "s        " << std::flush;
  });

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

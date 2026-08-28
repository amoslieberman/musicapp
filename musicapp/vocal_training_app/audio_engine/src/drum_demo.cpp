#include "sequencer.h"
#include "audio_backend_macos.h"
#include "drum_synthesizer.h"
#include <iostream>
#include <chrono>
#include <thread>
#include <memory>

int main() {
  std::cout << "🥁 Drum Sequencer Demo (macOS)\n";
  std::cout << "===============================================\n\n";

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique< MacOSAudioBackend >();
  audioBackend->initialize(48000);

  DrumSynthesizer drumSynthesizer(48000);

  SequencerScore drumPattern;
  drumPattern.version = "1.0";
  drumPattern.sampleRateHz = 48000;

  // 4/4 time at 160 BPM
  // Quarter note = 375ms
  // Eighth note = 187.5ms
  // Sixteenth note = 93.75ms

  int beatMs = 375;  // Quarter note at 160 BPM
  int time = 0;

  std::cout << "🥁 808 Drum Pattern (4/4 time, 160 BPM)\n\n";
  std::cout << "Pattern (30 seconds):\n";
  std::cout << "  Kick: Kick-Snare-Kick-Kick-Snare pattern\n";
  std::cout << "  Hi-Hat: Eighth notes throughout\n";
  std::cout << "  Variation: Different kick/snare combinations every 2 bars\n\n";

  // 4 bars = 8 seconds at 120 BPM
  // We'll create 3.75 bars = 30 seconds
  for (int bar = 0; bar < 4; bar++) {
    int barStart = bar * beatMs * 4;

    if (bar % 2 == 0) {
      // Pattern A: Kick on 1, Snare on 2&3, Kick on 4
      drumPattern.notes.push_back({"drums", barStart + beatMs * 0, 200, 100.0, 0.9, 50});  // Kick 1
      drumPattern.notes.push_back({"drums", barStart + beatMs * 1, 200, 200.0, 0.8, 50});  // Snare 2
      drumPattern.notes.push_back({"drums", barStart + beatMs * 2, 200, 200.0, 0.8, 50});  // Snare 3
      drumPattern.notes.push_back({"drums", barStart + beatMs * 3, 200, 100.0, 0.9, 50});  // Kick 4
    } else {
      // Pattern B: Syncopated - Kick on 1&3, Snare on 2&4
      drumPattern.notes.push_back({"drums", barStart + beatMs * 0, 200, 100.0, 0.95, 50});      // Kick 1
      drumPattern.notes.push_back({"drums", barStart + beatMs * 1, 200, 200.0, 0.85, 50});      // Snare 2
      drumPattern.notes.push_back({"drums", barStart + beatMs * 2 + beatMs / 2, 150, 100.0, 0.8, 50});  // Kick 3.5
      drumPattern.notes.push_back({"drums", barStart + beatMs * 3, 200, 200.0, 0.85, 50});      // Snare 4
    }

    // Hi-hat on eighth notes (every 250ms)
    for (int eighth = 0; eighth < 8; eighth++) {
      int hatTime = barStart + (eighth * beatMs / 2);
      double velocity = (eighth % 2 == 0) ? 0.7 : 0.5;  // Vary velocity
      drumPattern.notes.push_back({"drums", hatTime, 100, 300.0, velocity, 30});
    }
  }

  std::cout << "✅ Drum pattern created (" << drumPattern.notes.size() << " hits)\n\n";

  sequencer.loadScore(drumPattern);
  std::cout << "✅ Score loaded\n";

  // Pre-synthesize all drum sounds
  std::cout << "\n🥁 Synthesizing drum sounds...\n";

  auto kick = drumSynthesizer.synthesize808Kick(200, 0.9);
  auto snare = drumSynthesizer.synthesizeSnare(200, 0.8);
  auto hihat = drumSynthesizer.synthesizeHiHat(100, 0.7);

  sequencer.cacheSample("100_200_90", kick);    // Kick
  sequencer.cacheSample("200_200_80", snare);   // Snare
  sequencer.cacheSample("300_100_70", hihat);   // Hi-hat

  std::cout << "✅ Drum sounds cached\n";

  // Real-time callback
  sequencer.setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
    std::string drumType = "?";
    if (frequencyHz < 150) drumType = "🥁 KICK";
    else if (frequencyHz < 250) drumType = "👏 SNARE";
    else drumType = "✨ HI-HAT";

    std::cout << "\r   " << drumType << " @ " << positionSeconds << "s       " << std::flush;
  });

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  std::cout << "\n▶️  Starting playback...\n";
  audioBackend->start();
  sequencer.play();

  const int tickIntervalMs = 50;
  const int totalDurationMs = 30000;  // 30 seconds
  int elapsedMs = 0;

  while (elapsedMs < totalDurationMs && sequencer.isPlaying()) {
    sequencer.tick(elapsedMs);
    std::this_thread::sleep_for(std::chrono::milliseconds(tickIntervalMs));
    elapsedMs += tickIntervalMs;
  }

  audioBackend->stop();

  std::cout << "\n\n✅ Playback complete!\n";
  std::cout << "🥁 You should have heard a 30-second 808 drum pattern!\n";

  return 0;
}

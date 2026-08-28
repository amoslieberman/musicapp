#include "sequencer.h"
#include "audio_backend_macos.h"
#include "drum_synthesizer.h"
#include <iostream>
#include <thread>
#include <memory>
#include <termios.h>
#include <unistd.h>
#include <cstring>

void disableCanonical() {
  termios ttystate;
  tcgetattr(STDIN_FILENO, &ttystate);
  ttystate.c_lflag &= ~ICANON;
  ttystate.c_cc[VMIN] = 0;
  tcsetattr(STDIN_FILENO, TCSANOW, &ttystate);
}

void enableCanonical() {
  termios ttystate;
  tcgetattr(STDIN_FILENO, &ttystate);
  ttystate.c_lflag |= ICANON;
  ttystate.c_cc[VMIN] = 1;
  tcsetattr(STDIN_FILENO, TCSANOW, &ttystate);
}

int main() {
  std::cout << "🎹 Hi-Hat Trigger - Press 'c' to play hi-hat, 'q' to quit\n";
  std::cout << "================================================\n\n";

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  DrumSynthesizer drumSynthesizer(48000);

  // Pre-synthesize hi-hat
  auto hihat = drumSynthesizer.synthesizeHiHat(100, 0.7);
  sequencer.cacheSample("30000_100_70", hihat);

  std::cout << "✅ Hi-hat loaded\n\n";

  // Real-time callback
  sequencer.setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
    std::cout << "✨ HI-HAT triggered!\n" << std::flush;
  });

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  audioBackend->start();

  disableCanonical();
  std::cout << "Press 'c' to play hi-hat (q to quit)...\n";

  int time = 0;
  bool running = true;

  while (running) {
    int ch = getchar();

    if (ch == 'c' || ch == 'C') {
      // Trigger hi-hat at current playback time
      SequencerScore trigger;
      trigger.version = "1.0";
      trigger.sampleRateHz = 48000;
      trigger.notes.push_back({"drums", time, 100, 300.0, 0.7, 30});

      sequencer.loadScore(trigger);
      sequencer.play();

      std::cout << "▶️  Hi-hat!\n" << std::flush;
    } else if (ch == 'q' || ch == 'Q') {
      running = false;
      std::cout << "\n👋 Goodbye!\n";
    }

    time += 50;
    std::this_thread::sleep_for(std::chrono::milliseconds(50));
  }

  enableCanonical();
  audioBackend->stop();

  return 0;
}

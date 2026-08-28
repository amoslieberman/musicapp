#include "sequencer.h"
#include "audio_backend_macos.h"
#include "drum_synthesizer.h"
#include <iostream>
#include <thread>
#include <memory>
#include <termios.h>
#include <unistd.h>
#include <fcntl.h>
#include <cstring>

termios original_settings;

void setupTerminal() {
  tcgetattr(STDIN_FILENO, &original_settings);
  termios new_settings = original_settings;
  new_settings.c_lflag &= ~(ICANON | ECHO);
  new_settings.c_cc[VMIN] = 0;
  new_settings.c_cc[VTIME] = 0;
  tcsetattr(STDIN_FILENO, TCSANOW, &new_settings);
  fcntl(STDIN_FILENO, F_SETFL, O_NONBLOCK);
}

void restoreTerminal() {
  tcsetattr(STDIN_FILENO, TCSANOW, &original_settings);
  fcntl(STDIN_FILENO, F_SETFL, 0);
}

int main() {
  std::cout << "🥁 Drum Trigger - Keys: x=KICK, c=SNARE, v=HI-HAT, q=QUIT\n";
  std::cout << "================================================\n\n";

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  DrumSynthesizer drumSynthesizer(48000);

  // Pre-synthesize all drums
  auto kick = drumSynthesizer.synthesize808Kick(200, 0.9);
  auto snare = drumSynthesizer.synthesizeSnare(200, 0.75);
  auto hihat = drumSynthesizer.synthesizeHiHat(100, 0.7);

  sequencer.cacheSample("10000_200_90", kick);
  sequencer.cacheSample("20000_200_75", snare);
  sequencer.cacheSample("30000_100_70", hihat);

  std::cout << "✅ All drums loaded\n\n";

  // Real-time callback
  sequencer.setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
    std::cout << "✨ HI-HAT triggered!\n" << std::flush;
  });

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  audioBackend->start();

  setupTerminal();
  std::cout << "Press x/c/v for drums (q to quit)...\n" << std::flush;

  int time = 0;
  bool running = true;

  while (running) {
    char ch;
    ssize_t n = read(STDIN_FILENO, &ch, 1);

    if (n > 0) {
      if (ch == 'x' || ch == 'X') {
        // Trigger kick
        SequencerScore trigger;
        trigger.version = "1.0";
        trigger.sampleRateHz = 48000;
        trigger.notes.push_back({"drums", time, 200, 100.0, 0.9, 50});

        sequencer.loadScore(trigger);
        sequencer.play();

        std::cout << "\n🥁 KICK\n" << std::flush;
      } else if (ch == 'c' || ch == 'C') {
        // Trigger snare
        SequencerScore trigger;
        trigger.version = "1.0";
        trigger.sampleRateHz = 48000;
        trigger.notes.push_back({"drums", time, 200, 200.0, 0.75, 50});

        sequencer.loadScore(trigger);
        sequencer.play();

        std::cout << "\n👏 SNARE\n" << std::flush;
      } else if (ch == 'v' || ch == 'V') {
        // Trigger hi-hat
        SequencerScore trigger;
        trigger.version = "1.0";
        trigger.sampleRateHz = 48000;
        trigger.notes.push_back({"drums", time, 100, 300.0, 0.7, 30});

        sequencer.loadScore(trigger);
        sequencer.play();

        std::cout << "\n✨ HI-HAT\n" << std::flush;
      } else if (ch == 'q' || ch == 'Q') {
        running = false;
        std::cout << "\n👋 Goodbye!\n";
      }
    }

    sequencer.tick(time);
    time += 50;
    std::this_thread::sleep_for(std::chrono::milliseconds(50));
  }

  restoreTerminal();
  audioBackend->stop();

  return 0;
}

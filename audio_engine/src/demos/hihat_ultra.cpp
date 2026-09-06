#include "sequencer.h"
#include "audio_backend_macos.h"
#include "drum_synthesizer.h"
#include <iostream>
#include <thread>
#include <memory>
#include <termios.h>
#include <unistd.h>
#include <fcntl.h>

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
  std::cout << "🎚️  Ultra-Low Latency Drum Trigger (1-3ms)\n";
  std::cout << "Press x/c/v for drums (q to quit)...\n" << std::flush;

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  DrumSynthesizer drumSynthesizer(48000);

  auto kick = drumSynthesizer.synthesize808Kick(200, 0.9);
  auto snare = drumSynthesizer.synthesizeSnare(200, 0.75);
  auto hihat = drumSynthesizer.synthesizeHiHat(100, 0.7);

  sequencer.cacheSample("10000_200_90", kick);
  sequencer.cacheSample("20000_200_75", snare);
  sequencer.cacheSample("30000_100_70", hihat);

  std::cout << "✅ All drums loaded\n\n" << std::flush;

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  setupTerminal();
  audioBackend->start();

  int currentTime = 0;
  bool running = true;

  while (running) {
    char ch;
    ssize_t n = read(STDIN_FILENO, &ch, 1);

    if (n > 0) {
      SequencerScore score;
      score.version = "1.0";
      score.sampleRateHz = 48000;

      if (ch == 'x' || ch == 'X') {
        score.notes.push_back({"drums", currentTime, 200, 100.0, 0.9, 50});
        std::cout << "🥁 " << std::flush;
      } else if (ch == 'c' || ch == 'C') {
        score.notes.push_back({"drums", currentTime, 200, 200.0, 0.75, 50});
        std::cout << "👏 " << std::flush;
      } else if (ch == 'v' || ch == 'V') {
        score.notes.push_back({"drums", currentTime, 100, 300.0, 0.7, 30});
        std::cout << "✨ " << std::flush;
      } else if (ch == 'q' || ch == 'Q') {
        running = false;
        std::cout << "\n👋 Goodbye!\n";
      }

      if (ch == 'x' || ch == 'c' || ch == 'v') {
        sequencer.loadScore(score);
        sequencer.play();
      }
    }

    sequencer.tick(currentTime);
    currentTime += 1;
    std::this_thread::sleep_for(std::chrono::microseconds(100));
  }

  restoreTerminal();
  audioBackend->stop();

  return 0;
}

#include "sequencer.h"
#include "audio_backend_macos.h"
#include "piano_instrument.h"
#include <iostream>
#include <thread>
#include <memory>
#include <map>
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

struct NoteInfo {
  double freq;
  const char* name;
  const char* noteName;
};

int main() {
  const int NOTE_DURATION_MS = 500;
  const int REPEAT_THRESHOLD_MS = 400;

  std::cout << "🎹 Piano Samples Trigger (Real Piano Samples)\n";
  std::cout << "============================================\n";
  std::cout << "White keys:  a s d f g h j k    (C D E F G A B C)\n";
  std::cout << "Sharp keys:  w e t y u i o      (C# D# F# G# A#)\n\n";
  std::cout << "Hold a key to sustain\n";
  std::cout << "Press q to quit\n\n" << std::flush;

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  // Path to piano samples
  const std::string PIANO_SAMPLES_PATH = "/Users/amoslieberman/programming_projects/music_site/public/samples/piano";
  PianoInstrument piano(PIANO_SAMPLES_PATH, 48000);

  // Note frequencies and names for caching
  std::map<char, NoteInfo> keyMap = {
    {'a', {261.63, "C4", "C4"}},
    {'w', {277.18, "C#4", "Cs4"}},
    {'s', {293.66, "D4", "D4"}},
    {'e', {311.13, "D#4", "Ds4"}},
    {'d', {329.63, "E4", "E4"}},
    {'f', {349.23, "F4", "F4"}},
    {'t', {369.99, "F#4", "Fs4"}},
    {'g', {392.00, "G4", "G4"}},
    {'y', {415.30, "G#4", "Gs4"}},
    {'h', {440.00, "A4", "A4"}},
    {'u', {466.16, "A#4", "As4"}},
    {'j', {493.88, "B4", "B4"}},
    {'i', {523.25, "C5", "C5"}},
    {'k', {523.25, "C5", "C5"}},
  };

  std::cout << "🎵 Pre-loading piano samples...\n";

  // Pre-load all notes into memory first
  std::vector<std::string> notesToLoad;
  for (auto& pair : keyMap) {
    notesToLoad.push_back(pair.second.noteName);
  }
  piano.preloadNotes(notesToLoad);

  std::cout << "✅ Samples preloaded to memory\n\n";
  std::cout << "🎵 Preparing cache...\n";

  // Pre-load piano samples from memory
  for (auto& pair : keyMap) {
    std::string noteName = pair.second.noteName;

    try {
      auto sampleBuffer = piano.playNote(noteName);

      if (!sampleBuffer.empty()) {
        // Resize to match our duration
        int targetSamples = (NOTE_DURATION_MS * 48000) / 1000;
        if (sampleBuffer.size() > targetSamples) {
          sampleBuffer.resize(targetSamples);
        }

        // Apply soft fade out at the end
        int fadeOutSamples = (50 * 48000) / 1000;
        if (fadeOutSamples > sampleBuffer.size()) fadeOutSamples = sampleBuffer.size() / 4;

        for (int i = 0; i < fadeOutSamples; i++) {
          int sampleIdx = sampleBuffer.size() - fadeOutSamples + i;
          double envelope = static_cast<double>(i) / fadeOutSamples;
          envelope = 1.0 - (envelope * envelope);
          sampleBuffer[sampleIdx] *= envelope;
        }

        std::string cacheKey = std::to_string(static_cast<int>(pair.second.freq * 100)) + "_" +
                              std::to_string(NOTE_DURATION_MS) + "_80";
        sequencer.cacheSample(cacheKey, sampleBuffer);
      }
    } catch (...) {
      std::cout << "⚠️  Could not load sample for " << noteName << "\n";
    }
  }

  std::cout << "✅ Piano samples loaded\n\n" << std::flush;

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  setupTerminal();
  audioBackend->start();
  sequencer.play();

  bool running = true;
  std::map<char, int> keyLastTriggeredMs;

  while (running) {
    char ch;
    ssize_t n = read(STDIN_FILENO, &ch, 1);

    if (n > 0) {
      auto it = keyMap.find(ch);

      if (it != keyMap.end()) {
        double freq = it->second.freq;
        const char* displayName = it->second.name;

        int timeSinceLastTrigger = (keyLastTriggeredMs.find(ch) != keyLastTriggeredMs.end())
                                    ? keyLastTriggeredMs[ch]
                                    : REPEAT_THRESHOLD_MS;

        if (timeSinceLastTrigger >= REPEAT_THRESHOLD_MS) {
          sequencer.triggerNote("piano", freq, NOTE_DURATION_MS, 0.8);
          keyLastTriggeredMs[ch] = 0;
          std::cout << "🎵 " << displayName << " " << std::flush;
        }
      } else if (ch == 'q' || ch == 'Q') {
        running = false;
        std::cout << "\n👋 Goodbye!\n";
      }
    }

    for (auto& pair : keyLastTriggeredMs) {
      pair.second += 10;
    }

    std::this_thread::sleep_for(std::chrono::microseconds(100));
  }

  restoreTerminal();
  audioBackend->stop();

  return 0;
}

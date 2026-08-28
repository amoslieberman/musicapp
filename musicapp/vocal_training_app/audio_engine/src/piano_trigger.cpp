#include "sequencer.h"
#include "audio_backend_macos.h"
#include "sample_synthesizer.h"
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
};

int main() {
  std::cout << "🎹 Piano Trigger (Ultra-Low Latency)\n";
  std::cout << "=====================================\n";
  std::cout << "White keys:  a s d f g h j k    (C D E F G A B C)\n";
  std::cout << "Sharp keys:  w e t y u i o      (C# D# F# G# A#)\n\n";
  std::cout << "Press q to quit\n\n" << std::flush;

  Sequencer sequencer;
  sequencer.initialize();

  auto audioBackend = std::make_unique<MacOSAudioBackend>();
  audioBackend->initialize(48000);

  SampleSynthesizer synth(48000);

  // Piano note frequencies (C4 octave)
  std::map<char, NoteInfo> keyMap = {
    {'a', {261.63, "C4"}},
    {'w', {277.18, "C#4"}},
    {'s', {293.66, "D4"}},
    {'e', {311.13, "D#4"}},
    {'d', {329.63, "E4"}},
    {'f', {349.23, "F4"}},
    {'t', {369.99, "F#4"}},
    {'g', {392.00, "G4"}},
    {'y', {415.30, "G#4"}},
    {'h', {440.00, "A4"}},
    {'u', {466.16, "A#4"}},
    {'j', {493.88, "B4"}},
    {'i', {523.25, "C5"}},
    {'k', {523.25, "C5"}},
  };

  // Pre-synthesize all piano notes
  std::cout << "🎵 Synthesizing piano notes...\n";
  for (auto& pair : keyMap) {
    auto noteBuffer = synth.synthesizeNote(pair.second.freq, 500, 0.8);

    // Apply fade out
    int fadeOutSamples = (100 * 48000) / 1000;
    if (fadeOutSamples > noteBuffer.size()) fadeOutSamples = noteBuffer.size() / 4;

    for (int i = 0; i < fadeOutSamples; i++) {
      int sampleIdx = noteBuffer.size() - fadeOutSamples + i;
      double envelope = static_cast<double>(i) / fadeOutSamples;
      envelope = 1.0 - (envelope * envelope);
      noteBuffer[sampleIdx] *= envelope;
    }

    std::string cacheKey = std::to_string(static_cast<int>(pair.second.freq * 100)) + "_500_80";
    sequencer.cacheSample(cacheKey, noteBuffer);
  }

  std::cout << "✅ All piano notes cached\n\n" << std::flush;

  Mixer& mixer = sequencer.getMixer();
  audioBackend->setFillBufferCallback([&mixer](float* buffer, int numSamples) {
    mixer.fillBuffer(buffer, numSamples);
  });

  setupTerminal();
  audioBackend->start();

  std::map<char, int> chordNotes;  // Collect notes for current chord
  int lastInputTime = 0;
  const int chordTimeoutMs = 100;  // Wait 100ms for more keys before playing
  int currentTime = 0;
  bool running = true;

  while (running) {
    char ch;
    ssize_t n = read(STDIN_FILENO, &ch, 1);

    if (n > 0) {
      auto it = keyMap.find(ch);

      if (it != keyMap.end()) {
        double freq = it->second.freq;
        const char* noteName = it->second.name;

        // Add to chord if it's a new key
        if (chordNotes.find(ch) == chordNotes.end()) {
          chordNotes[ch] = currentTime;
          std::cout << "🎵 " << noteName << " " << std::flush;
        }

        lastInputTime = currentTime;
      } else if (ch == 'q' || ch == 'Q') {
        running = false;
        std::cout << "\n👋 Goodbye!\n";
      }
    }

    // If no input for 100ms, play the chord and clear it
    if (!chordNotes.empty() && (currentTime - lastInputTime) >= chordTimeoutMs) {
      SequencerScore score;
      score.version = "1.0";
      score.sampleRateHz = 48000;

      // Add all notes in the chord
      for (auto& note : chordNotes) {
        auto keyIt = keyMap.find(note.first);
        if (keyIt != keyMap.end()) {
          score.notes.push_back({"piano", note.second, 500, keyIt->second.freq, 0.8, 100});
        }
      }

      sequencer.loadScore(score);
      sequencer.play();
      chordNotes.clear();
    }

    sequencer.tick(currentTime);
    currentTime += 1;
    std::this_thread::sleep_for(std::chrono::microseconds(100));
  }

  restoreTerminal();
  audioBackend->stop();

  return 0;
}

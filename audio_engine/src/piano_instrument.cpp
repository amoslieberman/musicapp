#include "piano_instrument.h"
#include "sample_loader.h"
#include <cmath>
#include <iostream>

PianoInstrument::PianoInstrument(const std::string& sampleDirPath, int sampleRateHz)
  : sampleDirPath_(sampleDirPath), sampleRateHz_(sampleRateHz) {
  loader_ = std::make_unique< SampleLoader >(sampleRateHz);
}

PianoInstrument::~PianoInstrument() {}

std::vector< float > PianoInstrument::playNote(const std::string& noteName) {
  if (loadedNotes_.find(noteName) != loadedNotes_.end()) {
    return loadedNotes_[noteName];
  }

  std::string filePath = sampleDirPath_ + "/" + noteName + ".mp3";
  std::vector< float > samples = loader_->loadMP3(filePath);
  loadedNotes_[noteName] = samples;
  return samples;
}

std::vector< float > PianoInstrument::playNoteByFrequency(double frequencyHz, int durationMs) {
  std::string noteName = frequencyToNoteName(frequencyHz);
  return playNote(noteName);
}

void PianoInstrument::preloadNotes(const std::vector< std::string >& noteNames) {
  for (const auto& noteName : noteNames) {
    auto samples = playNote(noteName);

    // Aggressive silence trimming for snappier perceived attack
    const float SILENCE_THRESHOLD = 0.05f;  // More aggressive: was 0.01f
    size_t trimStart = 0;
    for (size_t i = 0; i < samples.size(); i++) {
      if (std::abs(samples[i]) > SILENCE_THRESHOLD) {
        trimStart = i;
        break;
      }
    }

    // Trim if more than ~1ms of silence found (was ~2ms threshold of 100 samples)
    if (trimStart > 50) {
      std::vector< float > trimmed(samples.begin() + trimStart, samples.end());
      loadedNotes_[noteName] = trimmed;
    }
  }
}

void PianoInstrument::preloadNotesUltraAggressive(const std::vector< std::string >& noteNames) {
  for (const auto& noteName : noteNames) {
    auto samples = playNote(noteName);

    // Ultra-aggressive: find first sample with meaningful energy (0.15f threshold)
    const float SILENCE_THRESHOLD = 0.15f;  // Very aggressive - skips most soft attack
    size_t trimStart = 0;
    for (size_t i = 0; i < samples.size(); i++) {
      if (std::abs(samples[i]) > SILENCE_THRESHOLD) {
        trimStart = i;
        break;
      }
    }

    // Always trim if ANY silence found (even 1 sample = ~20µs)
    if (trimStart > 0) {
      std::vector< float > trimmed(samples.begin() + trimStart, samples.end());

      // Boost first 20ms to enhance transient perception
      int boostSamples = (20 * sampleRateHz_) / 1000;
      for (int i = 0; i < std::min(boostSamples, (int)trimmed.size()); i++) {
        float progress = static_cast<float>(i) / boostSamples;
        float envelope = progress * progress;  // quadratic rise
        trimmed[i] *= (1.0f + envelope * 0.5f);  // +50% boost for first 20ms
      }

      loadedNotes_[noteName] = trimmed;
    }
  }
}

std::string PianoInstrument::frequencyToNoteName(double frequencyHz) const {
  const char* noteNames[] = {
    "C2", "Cs2", "D2", "Ds2", "E2", "F2", "Fs2", "G2", "Gs2", "A2", "As2", "B2",
    "C3", "Cs3", "D3", "Ds3", "E3", "F3", "Fs3", "G3", "Gs3", "A3", "As3", "B3",
    "C4", "Cs4", "D4", "Ds4", "E4", "F4", "Fs4", "G4", "Gs4", "A4", "As4", "B4",
    "C5", "Cs5", "D5", "Ds5", "E5", "F5", "Fs5", "G5", "Gs5", "A5", "As5", "B5",
    "C6", "Cs6", "D6", "Ds6", "E6", "F6", "Fs6", "G6", "Gs6", "A6", "As6", "B6",
    "C7", "Cs7", "D7", "Ds7", "E7", "F7", "Fs7", "G7", "Gs7", "A7", "As7", "B7",
  };

  const double C2_HZ = 65.41;
  const double NOTE_RATIO = std::pow(2.0, 1.0 / 12.0);

  for (int i = 0; i < 72; i++) {
    double noteFreq = C2_HZ * std::pow(NOTE_RATIO, i);
    if (std::abs(frequencyHz - noteFreq) < 5.0) {
      return noteNames[i];
    }
  }

  return "C4";
}

#include "sample_synthesizer.h"
#include <cmath>

constexpr double PI = 3.14159265359;

SampleSynthesizer::SampleSynthesizer(int sampleRateHz)
  : sampleRateHz_(sampleRateHz) {}

std::vector<float> SampleSynthesizer::synthesizeNote(double frequencyHz, int durationMs, double velocity) {
  int durationSamples = (durationMs * sampleRateHz_) / 1000;
  return generateSineWave(frequencyHz, durationSamples, velocity);
}

std::map<std::string, std::vector<float>> SampleSynthesizer::synthesizeInstrumentNotes(
  const std::vector<double>& frequenciesHz,
  int durationMs,
  double velocity
) {
  std::map<std::string, std::vector<float>> samples;
  for (double freq : frequenciesHz) {
    std::string key = std::to_string(static_cast<int>(freq * 100));
    samples[key] = synthesizeNote(freq, durationMs, velocity);
  }
  return samples;
}

std::vector<float> SampleSynthesizer::generateSineWave(double frequencyHz, int durationSamples, double velocity) {
  std::vector<float> buffer(durationSamples);
  double phaseIncrement = 2.0 * PI * frequencyHz / sampleRateHz_;
  double phase = 0.0;

  int attackSamples = sampleRateHz_ / 100;
  if (attackSamples > durationSamples / 8) {
    attackSamples = durationSamples / 8;
  }

  int fadeOutSamples = sampleRateHz_ / 10;
  if (fadeOutSamples > durationSamples / 3) {
    fadeOutSamples = durationSamples / 3;
  }

  for (int i = 0; i < durationSamples; i++) {
    double sample = std::sin(phase);
    double envelope = 1.0;

    if (i < attackSamples) {
      double t = static_cast<double>(i) / attackSamples;
      envelope = 0.5 * (1.0 - std::cos(PI * t));
    } else if (i >= durationSamples - fadeOutSamples) {
      int samplesFromEnd = durationSamples - i;
      double t = static_cast<double>(samplesFromEnd) / fadeOutSamples;
      envelope = 0.5 * (1.0 + std::cos(PI * (1.0 - t)));
    }

    buffer[i] = static_cast<float>(sample * velocity * 0.3 * envelope);
    phase += phaseIncrement;
  }

  return buffer;
}

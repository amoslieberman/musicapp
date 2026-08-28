#include "drum_synthesizer.h"

constexpr double PI = 3.14159265359;

DrumSynthesizer::DrumSynthesizer(int sampleRateHz)
  : sampleRateHz_(sampleRateHz) {}

std::vector< float > DrumSynthesizer::generateEnvelope(int numSamples, double attackMs, double decayMs) {
  std::vector< float > envelope(numSamples);
  int attackSamples = (attackMs * sampleRateHz_) / 1000;
  int decaySamples = (decayMs * sampleRateHz_) / 1000;

  for (int i = 0; i < numSamples; i++) {
    if (i < attackSamples) {
      envelope[i] = static_cast<float>(i) / attackSamples;
    } else if (i < attackSamples + decaySamples) {
      float decayProgress = static_cast<float>(i - attackSamples) / decaySamples;
      envelope[i] = 1.0f - (decayProgress * decayProgress);
    } else {
      envelope[i] = 0.0f;
    }
  }

  return envelope;
}

std::vector< float > DrumSynthesizer::synthesize808Kick(int durationMs, double velocity) {
  int numSamples = (durationMs * sampleRateHz_) / 1000;
  std::vector< float > buffer(numSamples);

  double startFreq = 150.0;
  double endFreq = 40.0;
  double pitchDecayMs = durationMs * 0.3;
  double ampDecayMs = durationMs;

  auto pitchEnvelope = generateEnvelope(numSamples, 0, pitchDecayMs);
  auto ampEnvelope = generateEnvelope(numSamples, 5, ampDecayMs);

  double phase = 0.0;

  for (int i = 0; i < numSamples; i++) {
    double progress = static_cast<double>(i) / numSamples;

    double freq = startFreq + (endFreq - startFreq) * (1.0 - pitchEnvelope[i]);
    double phaseIncrement = 2.0 * PI * freq / sampleRateHz_;

    double sample = std::sin(phase);
    buffer[i] = static_cast<float>(sample * ampEnvelope[i] * velocity * 0.4);

    phase += phaseIncrement;
  }

  return buffer;
}

std::vector< float > DrumSynthesizer::synthesizeHiHat(int durationMs, double velocity) {
  int numSamples = (durationMs * sampleRateHz_) / 1000;
  std::vector< float > buffer(numSamples);

  auto envelope = generateEnvelope(numSamples, 2, durationMs * 0.8);

  for (int i = 0; i < numSamples; i++) {
    double rand = (std::sin(i * 12.9898 + 78.233) * 43758.5453);
    rand = rand - std::floor(rand);
    rand = (rand * 2.0) - 1.0;

    buffer[i] = static_cast<float>(rand * envelope[i] * velocity * 0.3);
  }

  return buffer;
}

std::vector< float > DrumSynthesizer::synthesizeSnare(int durationMs, double velocity) {
  int numSamples = (durationMs * sampleRateHz_) / 1000;
  std::vector< float > buffer(numSamples);

  auto envelope = generateEnvelope(numSamples, 1, durationMs * 0.6);

  double filtered = 0.0;
  double cutoffFreq = 5000.0;
  double cutoff = 2.0 * PI * cutoffFreq / sampleRateHz_;
  cutoff = (cutoff > 1.0) ? 1.0 : cutoff;

  for (int i = 0; i < numSamples; i++) {
    double rand = (std::sin(i * 12.9898 + 78.233) * 43758.5453);
    rand = rand - std::floor(rand);
    rand = (rand * 2.0) - 1.0;

    filtered = filtered * (1.0 - cutoff) + rand * cutoff;

    buffer[i] = static_cast<float>(filtered * envelope[i] * velocity * 0.5);
  }

  return buffer;
}

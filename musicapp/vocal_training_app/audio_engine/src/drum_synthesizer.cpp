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
  double pitchDecayMs = durationMs * 0.25;
  double ampDecayMs = durationMs;

  auto pitchEnvelope = generateEnvelope(numSamples, 0, pitchDecayMs);
  auto ampEnvelope = generateEnvelope(numSamples, 3, ampDecayMs);

  double phase = 0.0;

  for (int i = 0; i < numSamples; i++) {
    double freq = startFreq + (endFreq - startFreq) * (1.0 - pitchEnvelope[i]);
    double phaseIncrement = 2.0 * PI * freq / sampleRateHz_;

    double sample = std::sin(phase);
    buffer[i] = static_cast<float>(sample * ampEnvelope[i] * velocity * 0.5);

    phase += phaseIncrement;
  }

  return buffer;
}

std::vector< float > DrumSynthesizer::synthesizeSnare(int durationMs, double velocity) {
  int numSamples = (durationMs * sampleRateHz_) / 1000;
  std::vector< float > buffer(numSamples);

  int attackSamples = (2 * sampleRateHz_) / 1000;
  int decaySamples = (durationMs * 0.8 * sampleRateHz_) / 1000;

  double filtered = 0.0;

  for (int i = 0; i < numSamples; i++) {
    double env = 0.0;
    if (i < attackSamples) {
      env = static_cast<double>(i) / attackSamples;
    } else if (i < attackSamples + decaySamples) {
      double decay_progress = static_cast<double>(i - attackSamples) / decaySamples;
      env = 1.0 - (decay_progress * decay_progress);
    } else {
      env = 0.0;
    }

    double rand1 = (std::sin(i * 12.9898 + 78.233) * 43758.5453);
    rand1 = rand1 - std::floor(rand1);
    rand1 = (rand1 * 2.0) - 1.0;

    double rand2 = (std::sin(i * 73.294 + 93.849) * 43758.5453);
    rand2 = rand2 - std::floor(rand2);
    rand2 = (rand2 * 2.0) - 1.0;

    double sample = (rand1 * 0.65) + (rand2 * 0.35);
    filtered = filtered * 0.7 + sample * 0.3;

    buffer[i] = static_cast<float>(filtered * env * velocity * 0.55);
  }

  return buffer;
}

std::vector< float > DrumSynthesizer::synthesizeHiHat(int durationMs, double velocity) {
  int numSamples = (durationMs * sampleRateHz_) / 1000;
  std::vector< float > buffer(numSamples);

  int attackSamples = (1 * sampleRateHz_) / 1000;
  int decaySamples = (50 * sampleRateHz_) / 1000;

  for (int i = 0; i < numSamples; i++) {
    double env = 0.0;
    if (i < attackSamples) {
      env = static_cast<double>(i) / attackSamples;
    } else if (i < attackSamples + decaySamples) {
      double decay_progress = static_cast<double>(i - attackSamples) / decaySamples;
      env = 1.0 - (decay_progress * decay_progress * decay_progress);
    } else {
      env = 0.0;
    }

    double rand1 = (std::sin(i * 12.9898 + 78.233) * 43758.5453);
    rand1 = rand1 - std::floor(rand1);
    rand1 = (rand1 * 2.0) - 1.0;

    double rand2 = (std::sin(i * 45.164 + 93.849) * 43758.5453);
    rand2 = rand2 - std::floor(rand2);
    rand2 = (rand2 * 2.0) - 1.0;

    double sample = (rand1 * 0.5) + (rand2 * 0.5);

    buffer[i] = static_cast<float>(sample * env * velocity * 0.45);
  }

  return buffer;
}

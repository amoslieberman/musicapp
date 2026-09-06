#pragma once

#include <vector>
#include <cmath>

class DrumSynthesizer {
public:
  DrumSynthesizer(int sampleRateHz = 48000);

  // Synthesize 808 kick drum
  std::vector< float > synthesize808Kick(int durationMs, double velocity = 0.8);

  // Synthesize hi-hat (closed)
  std::vector< float > synthesizeHiHat(int durationMs, double velocity = 0.6);

  // Synthesize snare drum
  std::vector< float > synthesizeSnare(int durationMs, double velocity = 0.7);

private:
  int sampleRateHz_;

  std::vector< float > generateEnvelope(int numSamples, double attackMs, double decayMs);
};

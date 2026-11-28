#include "ae/pitch.h"

#include <algorithm>
#include <cmath>

namespace ae {

namespace {

// Frames quieter than this (RMS) are treated as silence.
constexpr double kSilenceRms = 0.004;

}  // namespace

NoteReading nearestNote(double frequencyHz) {
  NoteReading r;
  if (frequencyHz <= 0.0) return r;
  const double midi = 69.0 + 12.0 * std::log2(frequencyHz / 440.0);
  r.midiNote = static_cast<int>(std::lround(midi));
  r.centsOff = (midi - r.midiNote) * 100.0;
  return r;
}

PitchDetector::PitchDetector(int sampleRate, double minHz, double maxHz, double threshold)
    : sampleRate_(sampleRate), threshold_(threshold) {
  minTau_ = std::max(2, static_cast<int>(std::floor(sampleRate / maxHz)));
  maxTau_ = static_cast<int>(std::ceil(sampleRate / minHz)) + 1;
  // The integration window needs at least a few periods of the lowest pitch.
  // 2048 samples is about 43 ms at 48 kHz.
  frame_ = std::max(2048, 3 * maxTau_);
  diff_.assign(maxTau_ + 1, 0.0f);
  cmnd_.assign(maxTau_ + 1, 1.0f);
}

PitchResult PitchDetector::analyze(const float* x) {
  PitchResult result;
  const int w = frame_ - maxTau_;  // samples in the integration window

  double energy = 0.0;
  for (int j = 0; j < w; ++j) {
    energy += static_cast<double>(x[j]) * x[j];
  }
  result.rms = std::sqrt(energy / w);
  if (result.rms < kSilenceRms) return result;

  // Difference function: d(tau) = sum_j (x[j] - x[j + tau])^2.
  for (int tau = 1; tau <= maxTau_; ++tau) {
    float sum = 0.0f;
    for (int j = 0; j < w; ++j) {
      const float d = x[j] - x[j + tau];
      sum += d * d;
    }
    diff_[tau] = sum;
  }

  // Cumulative mean normalized difference: divides out the energy bias that
  // makes the raw difference function favor small lags.
  cmnd_[0] = 1.0f;
  float running = 0.0f;
  for (int tau = 1; tau <= maxTau_; ++tau) {
    running += diff_[tau];
    cmnd_[tau] = running > 0.0f ? diff_[tau] * static_cast<float>(tau) / running : 1.0f;
  }

  // First lag that dips below the threshold, followed down to its local minimum.
  int best = -1;
  for (int tau = minTau_; tau < maxTau_; ++tau) {
    if (cmnd_[tau] < threshold_) {
      while (tau + 1 < maxTau_ && cmnd_[tau + 1] < cmnd_[tau]) ++tau;
      best = tau;
      break;
    }
  }
  if (best < 0) return result;  // no clear period in this frame

  // Parabolic interpolation through the three points around the minimum.
  double period = best;
  if (best > minTau_ && best + 1 <= maxTau_) {
    const double s0 = cmnd_[best - 1];
    const double s1 = cmnd_[best];
    const double s2 = cmnd_[best + 1];
    const double denom = s0 - 2.0 * s1 + s2;
    if (denom != 0.0) {
      period += 0.5 * (s0 - s2) / denom;
    }
  }

  result.voiced = true;
  result.frequencyHz = sampleRate_ / period;
  result.confidence = std::clamp(1.0 - static_cast<double>(cmnd_[best]), 0.0, 1.0);
  return result;
}

}  // namespace ae

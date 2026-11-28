// Pitch detector tests. Tones are generated with known frequencies, so the
// error is measured in cents (1200 cents per octave).
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <vector>

#include "ae/pitch.h"

using namespace ae;

namespace {

int failures = 0;

void check(bool ok, const char* what) {
  if (!ok) {
    std::printf("FAIL: %s\n", what);
    ++failures;
  }
}

// Deterministic noise in [-amp, amp], so runs are repeatable.
struct Lcg {
  uint32_t state = 12345u;
  float next(float amp) {
    state = state * 1664525u + 1013904223u;
    const float u = static_cast<float>(state >> 8) / static_cast<float>(1u << 24);
    return amp * (2.0f * u - 1.0f);
  }
};

// A voice-like tone: fundamental plus a weaker second harmonic, with a little noise.
std::vector<float> makeTone(double freq, double sampleRate, int length, int offset,
                            double harmonicLevel, float noise) {
  std::vector<float> x(length);
  Lcg lcg;
  for (int i = 0; i < length; ++i) {
    const double t = static_cast<double>(i + offset) / sampleRate;
    const double s = std::sin(2.0 * M_PI * freq * t) +
                     harmonicLevel * std::sin(2.0 * M_PI * 2.0 * freq * t);
    x[i] = static_cast<float>(0.3 * s) + lcg.next(noise);
  }
  return x;
}

double centsBetween(double measured, double expected) {
  return 1200.0 * std::log2(measured / expected);
}

void testAccuracy(double sampleRate) {
  PitchDetector det(static_cast<int>(sampleRate));
  const int n = det.frameLength();
  const double freqs[] = {82.41, 110.0, 196.0, 220.0, 261.63, 330.0, 440.0, 523.25, 659.25};

  double worst = 0.0;
  for (double f : freqs) {
    // Several frame offsets, so the phase at the start of the frame varies.
    for (int offset : {0, 333, 1789, 5000}) {
      std::vector<float> x = makeTone(f, sampleRate, n, offset, 0.4, 0.004f);
      PitchResult r = det.analyze(x.data());
      if (!r.voiced) {
        std::printf("  %g Hz at offset %d: not voiced\n", f, offset);
        check(false, "tone is voiced");
        continue;
      }
      const double err = std::fabs(centsBetween(r.frequencyHz, f));
      if (err > worst) worst = err;
      if (err > 3.0) {
        std::printf("  %g Hz (sr %g, offset %d): measured %.3f Hz, off by %.2f cents\n",
                    f, sampleRate, offset, r.frequencyHz, err);
      }
      check(err < 3.0, "pitch within 3 cents");
      NoteReading note = nearestNote(r.frequencyHz);
      NoteReading want = nearestNote(f);
      check(note.midiNote == want.midiNote, "nearest note is right");
    }
  }
  std::printf("accuracy at %g Hz sample rate: worst error %.3f cents\n", sampleRate, worst);
}

void testSilenceAndNoise() {
  PitchDetector det(48000);
  const int n = det.frameLength();

  std::vector<float> silence(n, 0.0f);
  check(!det.analyze(silence.data()).voiced, "silence is not voiced");

  Lcg lcg;
  std::vector<float> noise(n);
  for (float& v : noise) v = lcg.next(0.3f);
  check(!det.analyze(noise.data()).voiced, "white noise is not voiced");
}

void testNearestNote() {
  NoteReading a4 = nearestNote(440.0);
  check(a4.midiNote == 69 && std::fabs(a4.centsOff) < 1e-9, "440 Hz is A4 in tune");

  NoteReading sharp = nearestNote(452.0);
  const double expectSharp = 1200.0 * std::log2(452.0 / 440.0);
  check(sharp.midiNote == 69 && std::fabs(sharp.centsOff - expectSharp) < 1e-6, "452 Hz is sharp of A4 by the right amount");

  NoteReading flat = nearestNote(430.0);
  check(flat.midiNote == 69 && flat.centsOff < -35.0, "430 Hz is flat of A4");
}

}  // namespace

int main() {
  testNearestNote();
  testAccuracy(48000.0);
  testAccuracy(44100.0);
  testSilenceAndNoise();

  if (failures == 0) {
    std::printf("All pitch tests passed.\n");
    return 0;
  }
  std::printf("%d pitch check(s) failed.\n", failures);
  return 1;
}

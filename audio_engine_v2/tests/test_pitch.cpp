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

// Steady voice with vibrato (about 5.5 Hz, +/-40 cents) run through the detector
// and the smoother, hop by hop, as the capture thread does.
void testVibratoSmoothing() {
  const double sr = 48000.0;
  PitchDetector det(48000);
  PitchSmoother smoother;
  const int n = det.frameLength();
  const int hop = 512;
  const int total = static_cast<int>(3.0 * sr);
  const double base = 220.0;
  const double baseMidi = 69.0 + 12.0 * std::log2(base / 440.0);  // 57

  std::vector<float> x(total);
  double phase = 0.0;
  for (int i = 0; i < total; ++i) {
    const double t = i / sr;
    const double cents = 40.0 * std::sin(2.0 * M_PI * 5.5 * t);
    const double f = base * std::pow(2.0, cents / 1200.0);
    phase += 2.0 * M_PI * f / sr;
    x[i] = static_cast<float>(0.3 * std::sin(phase));
  }

  double sumErr = 0.0;
  int count = 0;
  bool noteStable = true;
  double maxAbsCents = 0.0;
  for (int start = 0; start + n <= total; start += hop) {
    const double t = start / sr;
    SmoothedPitch s = smoother.update(det.analyze(x.data() + start));
    if (t < 0.5) continue;  // let the smoother settle
    check(s.voiced, "vibrato: held as voiced");
    if (s.noteMidi != 57) noteStable = false;
    sumErr += s.midi - baseMidi;
    ++count;
    maxAbsCents = std::max(maxAbsCents, std::fabs(s.midi - baseMidi) * 100.0);
  }
  const double meanCents = count ? 100.0 * sumErr / count : 999.0;
  std::printf("vibrato: mean pitch error %.2f cents, peak deviation %.1f cents\n",
              meanCents, maxAbsCents);
  check(std::fabs(meanCents) < 5.0, "vibrato: average pitch within 5 cents");
  check(noteStable, "vibrato: note name does not change");
}

// One octave glitch in the middle of a steady note must not move the reading.
void testOctaveGlitchRejected() {
  PitchSmoother smoother;
  PitchResult steady;
  steady.voiced = true;
  steady.confidence = 0.95;
  steady.frequencyHz = 220.0;
  for (int i = 0; i < 20; ++i) smoother.update(steady);

  PitchResult glitch = steady;
  glitch.frequencyHz = 440.0;
  SmoothedPitch g = smoother.update(glitch);
  check(std::fabs(g.midi - 57.0) < 0.01, "octave glitch: single reading ignored");

  SmoothedPitch after = smoother.update(steady);
  check(after.noteMidi == 57, "octave glitch: note name unchanged");
}

// A real move to a new note is accepted after a short run of agreeing readings.
void testRealJumpAccepted() {
  PitchSmoother smoother;
  PitchResult a;
  a.voiced = true;
  a.confidence = 0.95;
  a.frequencyHz = 220.0;
  for (int i = 0; i < 20; ++i) smoother.update(a);

  PitchResult b = a;
  b.frequencyHz = 440.0;
  SmoothedPitch s{};
  for (int i = 0; i < 12; ++i) s = smoother.update(b);
  check(s.noteMidi == 69, "real jump: note moves to A4 after the run");
}

// Short dropouts are held. Long silence drops the note.
void testHoldAndDrop() {
  PitchSmoother smoother;
  PitchResult a;
  a.voiced = true;
  a.confidence = 0.95;
  a.frequencyHz = 220.0;
  for (int i = 0; i < 20; ++i) smoother.update(a);

  PitchResult none;  // unvoiced
  SmoothedPitch s{};
  for (int i = 0; i < 5; ++i) s = smoother.update(none);
  check(s.voiced, "dropout: short gap is held");

  for (int i = 0; i < 30; ++i) s = smoother.update(none);
  check(!s.voiced, "dropout: long silence drops the note");
}

}  // namespace

int main() {
  testNearestNote();
  testAccuracy(48000.0);
  testAccuracy(44100.0);
  testSilenceAndNoise();
  testVibratoSmoothing();
  testOctaveGlitchRejected();
  testRealJumpAccepted();
  testHoldAndDrop();

  if (failures == 0) {
    std::printf("All pitch tests passed.\n");
    return 0;
  }
  std::printf("%d pitch check(s) failed.\n", failures);
  return 1;
}

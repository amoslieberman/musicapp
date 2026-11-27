// Tests for the pure audio engine. Plain asserts, no framework.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <vector>

#include "ae/engine.h"

using namespace ae;

namespace {

int failures = 0;

#define CHECK(cond)                                                       \
  do {                                                                    \
    if (!(cond)) {                                                        \
      std::fprintf(stderr, "FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond); \
      ++failures;                                                         \
    }                                                                     \
  } while (0)

constexpr int kSR = 48000;

// Renders `frames` stereo frames into a fresh vector.
std::vector<float> render(Engine& e, int frames) {
  std::vector<float> buf(static_cast<size_t>(frames) * 2, 0.0f);
  e.render(buf.data(), frames);
  return buf;
}

float peak(const std::vector<float>& buf) {
  float p = 0.0f;
  for (float s : buf) p = std::max(p, std::fabs(s));
  return p;
}

// Frequency estimate from zero crossings of the left channel.
double estimateFrequency(const std::vector<float>& stereo) {
  int crossings = 0;
  int frames = static_cast<int>(stereo.size() / 2);
  for (int i = 1; i < frames; ++i) {
    float a = stereo[2 * (i - 1)];
    float b = stereo[2 * i];
    if ((a < 0.0f && b >= 0.0f) || (a >= 0.0f && b < 0.0f)) ++crossings;
  }
  double seconds = static_cast<double>(frames) / kSR;
  return crossings / (2.0 * seconds);
}

// A sampled instrument whose single zone is a sine at 440 Hz recorded at 48k.
std::unique_ptr<SampleInstrument> makeSineSampler(int rootKey, double freq, double seconds) {
  std::vector<int16_t> data(static_cast<size_t>(seconds * kSR));
  for (size_t i = 0; i < data.size(); ++i) {
    data[i] = static_cast<int16_t>(16384.0 * std::sin(2.0 * M_PI * freq * i / kSR));  // -6 dBFS
  }
  auto inst = std::make_unique<SampleInstrument>();
  inst->addZone(rootKey, std::move(data), kSR);
  return inst;
}

void testSilenceWhenIdle() {
  Engine e(kSR);
  auto out = render(e, 512);
  CHECK(peak(out) == 0.0f);
}

void testScheduledNoteStartsOnExactSample() {
  Engine e(kSR);
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
  e.setPartInstrument(0, id);
  e.noteOn(0, 69, 1.0f, 1000);  // start at sample 1000

  std::vector<float> out = render(e, 2048);
  int firstNonZero = -1;
  for (int i = 0; i < 2048; ++i) {
    if (out[2 * i] != 0.0f || out[2 * i + 1] != 0.0f) {
      firstNonZero = i;
      break;
    }
  }
  // Sine starts at phase 0, so the very first sample is 0; check the next one.
  CHECK(firstNonZero == 1001 || firstNonZero == 1000);
  for (int i = 0; i < 1000; ++i) CHECK(out[2 * i] == 0.0f);
}

void testChordPlaysSeveralVoices() {
  Engine e(kSR);
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
  e.setPartInstrument(0, id);

  // Single note reference.
  e.noteOn(0, 60, 0.5f);
  auto single = render(e, 4096);
  e.allNotesOff();
  render(e, 48000);  // let the release finish

  // Three-note chord.
  e.noteOn(0, 60, 0.5f);
  e.noteOn(0, 64, 0.5f);
  e.noteOn(0, 67, 0.5f);
  auto chord = render(e, 4096);
  CHECK(peak(chord) > peak(single) * 1.2f);
}

void testMultiTimbralPartsSumIndependently() {
  // Part 0: sine. Part 1: square. Two parts at once should equal their sum
  // (soft clipper is near-linear at these low levels).
  Engine a(kSR), b(kSR), both(kSR);
  for (Engine* e : {&a, &b, &both}) {
    e->addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
    e->addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Square));
    e->setPartInstrument(0, 0);
    e->setPartInstrument(1, 1);
  }
  a.noteOn(0, 60, 0.2f);
  b.noteOn(1, 64, 0.2f);
  both.noteOn(0, 60, 0.2f);
  both.noteOn(1, 64, 0.2f);

  auto outA = render(a, 2048);
  auto outB = render(b, 2048);
  auto outBoth = render(both, 2048);
  double maxErr = 0.0;
  for (size_t i = 0; i < outBoth.size(); ++i) {
    maxErr = std::max(maxErr, static_cast<double>(std::fabs(outBoth[i] - (outA[i] + outB[i]))));
  }
  CHECK(maxErr < 1e-3);
  CHECK(peak(outBoth) > 0.0f);
}

void testSamplerPitchesByKey() {
  Engine e(kSR);
  int id = e.addInstrument(makeSineSampler(69, 440.0, 2.0));
  e.setPartInstrument(0, id);

  // Key 81 is one octave above the root (A5 = 880 Hz).
  e.noteOn(0, 81, 1.0f);
  auto out = render(e, kSR / 2);
  double f = estimateFrequency(out);
  CHECK(std::fabs(f - 880.0) < 880.0 * 0.02);
}

void testReleaseSilencesNote() {
  Engine e(kSR);
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Triangle));
  e.setPartInstrument(0, id);
  e.noteOn(0, 60, 1.0f);
  render(e, 4800);
  e.noteOff(0, 60);
  render(e, kSR);  // longer than the release time
  auto tail = render(e, 512);
  CHECK(peak(tail) == 0.0f);
}

void testVoiceStealingDoesNotCrash() {
  Engine e(kSR);
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Saw));
  e.setPartInstrument(0, id);
  for (int k = 0; k < 127; ++k) e.noteOn(0, k, 0.1f);
  auto out = render(e, 2048);
  CHECK(peak(out) > 0.0f);

  EngineEvent ev;
  bool sawSteal = false;
  while (e.pollEvent(ev)) {
    if (ev.kind == EngineEvent::Kind::VoiceStolen) sawSteal = true;
  }
  CHECK(sawSteal);
}

void testNoteEventsReportTheirSampleTime() {
  Engine e(kSR);
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
  e.setPartInstrument(0, id);
  e.noteOn(0, 60, 1.0f, 300);
  render(e, 1024);

  EngineEvent ev;
  bool found = false;
  while (e.pollEvent(ev)) {
    if (ev.kind == EngineEvent::Kind::NoteOn && ev.key == 60) {
      CHECK(ev.sample == 300);
      found = true;
    }
  }
  CHECK(found);
  CHECK(e.clock() == 1024);
}

void testPartGainScalesOutput() {
  Engine full(kSR), half(kSR);
  for (Engine* e : {&full, &half}) {
    int id = e->addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
    e->setPartInstrument(0, id);
  }
  half.setPartGain(0, 0.5f);
  full.noteOn(0, 60, 0.2f);
  half.noteOn(0, 60, 0.2f);
  auto a = render(full, 2048);
  auto b = render(half, 2048);
  CHECK(peak(b) < peak(a) * 0.6f);
  CHECK(peak(b) > peak(a) * 0.4f);
}

}  // namespace

int main() {
  testSilenceWhenIdle();
  testScheduledNoteStartsOnExactSample();
  testChordPlaysSeveralVoices();
  testMultiTimbralPartsSumIndependently();
  testSamplerPitchesByKey();
  testReleaseSilencesNote();
  testVoiceStealingDoesNotCrash();
  testNoteEventsReportTheirSampleTime();
  testPartGainScalesOutput();

  if (failures == 0) {
    std::printf("All engine tests passed.\n");
    return 0;
  }
  std::printf("%d check(s) failed.\n", failures);
  return 1;
}

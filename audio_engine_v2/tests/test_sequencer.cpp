// Sequencer tests. The engine and sequencer run offline in 10 ms blocks, with
// the same tick-then-render order as a real device. Every check is in engine
// samples, so timing is exact rather than approximate.
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <functional>
#include <memory>
#include <vector>

#include "ae/sequencer.h"

using namespace ae;

namespace {

constexpr int kSR = 48000;
constexpr int kBlock = 480;  // 10 ms, the tick interval a device would use
constexpr uint64_t kSamplesPerBeat120 = 24000;  // 120 bpm at 48 kHz

int failures = 0;

void check(bool ok, const char* what) {
  if (!ok) {
    std::printf("FAIL: %s\n", what);
    ++failures;
  }
}

void checkEq(uint64_t got, uint64_t want, const char* what) {
  if (got != want) {
    std::printf("FAIL: %s: got %llu, want %llu\n", what,
                static_cast<unsigned long long>(got), static_cast<unsigned long long>(want));
    ++failures;
  }
}

struct Log {
  std::vector<EngineEvent> events;
  void drain(Engine& e) {
    EngineEvent ev;
    while (e.pollEvent(ev)) events.push_back(ev);
  }
  std::vector<EngineEvent> ofKind(EngineEvent::Kind kind) const {
    std::vector<EngineEvent> out;
    for (const EngineEvent& ev : events) {
      if (ev.kind == kind) out.push_back(ev);
    }
    return out;
  }
};

// Runs the sequencer and engine in blocks until the engine clock reaches
// `until`. `hook` runs before each block with the current clock.
void runUntil(Engine& e, Sequencer& s, Log& log, uint64_t until,
              const std::function<void(uint64_t)>& hook = {}) {
  std::vector<float> buf(2 * kBlock);
  while (e.clock() < until) {
    if (hook) hook(e.clock());
    s.tick();
    e.render(buf.data(), kBlock);
    log.drain(e);
  }
}

// One sine part on part 0. Applies the setup with a single block.
void setupEngine(Engine& e) {
  int id = e.addInstrument(std::make_unique<SynthInstrument>(SynthInstrument::Waveform::Sine));
  e.setPartInstrument(0, id);
  e.setPartGain(0, 0.5f);
  std::vector<float> buf(2 * kBlock);
  e.render(buf.data(), kBlock);
}

// Notes on keys 60, 61, ... at beats 0, 1, ..., each half a beat long.
Score makeScore(int count) {
  Score sc;
  for (int b = 0; b < count; ++b) {
    sc.addNote(ScoreNote{static_cast<double>(b), 0.5, 0, static_cast<uint8_t>(60 + b), 0.8f});
  }
  return sc;
}

// Note-on events for part 0, in the order they took effect.
std::vector<EngineEvent> noteOns(const Log& log) {
  std::vector<EngineEvent> out;
  for (const EngineEvent& ev : log.ofKind(EngineEvent::Kind::NoteOn)) {
    if (ev.part == 0) out.push_back(ev);
  }
  return out;
}

// ------------------------------------------------------------ TempoMap

void testTempoMap() {
  TempoMap m(kSR, 120.0);
  checkEq(m.sampleAt(1.0), 24000, "120 bpm: beat 1 at sample 24000");
  checkEq(static_cast<uint64_t>(std::llround(m.beatAt(24000) * 1000)), 1000,
          "120 bpm: sample 24000 is beat 1");

  m.append(48000, 2.0, 60.0);  // beat 2 at sample 48000, then 60 bpm
  checkEq(m.sampleAt(2.0), 48000, "tempo change: beat 2 at sample 48000");
  checkEq(m.sampleAt(3.0), 96000, "60 bpm after change: one beat is one second");
  checkEq(static_cast<uint64_t>(std::llround(m.beatAt(72000) * 1000)), 2500,
          "60 bpm: sample 72000 is beat 2.5");

  m.restart(0, 0.0, 60.0);
  checkEq(m.sampleAt(1.0), 48000, "restart at 60 bpm: beat 1 at sample 48000");
  checkEq(m.segmentCount(), 1, "restart leaves one segment");
}

// --------------------------------------------------------- exact timing

void testExactTiming() {
  Engine e(kSR);
  Sequencer s(e, 120.0);
  setupEngine(e);
  Log log;

  s.load(makeScore(4));
  const uint64_t c0 = e.clock();
  s.play();
  runUntil(e, s, log, c0 + 5 * kSR);

  const auto ons = noteOns(log);
  check(ons.size() == 4, "exact timing: four note-ons");
  for (size_t i = 0; i < ons.size() && i < 4; ++i) {
    // The first note comes after the start delay (2400 samples), then one beat apart.
    const uint64_t want = c0 + 2400 + i * kSamplesPerBeat120;
    checkEq(ons[i].sample, want, "exact timing: note-on sample");
    checkEq(ons[i].key, 60 + i, "exact timing: key order");
  }

  // Each note is half a beat, so its note-off lands exactly 12000 samples later.
  const auto offs = log.ofKind(EngineEvent::Kind::NoteOff);
  check(offs.size() == 4, "exact timing: four note-offs");
  for (size_t i = 0; i < offs.size() && i < 4; ++i) {
    checkEq(offs[i].sample, ons[i].sample + 12000, "exact timing: note-off sample");
  }

  // The engine event maps back to its beat, for the UI.
  for (size_t i = 0; i < ons.size() && i < 4; ++i) {
    const double beat = s.beatAt(ons[i].sample);
    check(std::fabs(beat - static_cast<double>(i)) < 1e-9, "beatAt maps event sample to beat");
  }
}

// ---------------------------------------------------- live tempo change

void testTempoChangeWhilePlaying() {
  Engine e(kSR);
  Sequencer s(e, 120.0);
  setupEngine(e);
  Log log;

  s.load(makeScore(8));
  const uint64_t c0 = e.clock();
  s.play();

  // Change tempo once the playhead is at beat 1.9. Beat 2 is then already
  // queued in the engine at the old tempo, so the cancel has to move it.
  const uint64_t changeAt = c0 + 2400 + static_cast<uint64_t>(std::llround(1.9 * kSamplesPerBeat120));
  bool changed = false;
  double pb = 0.0;
  uint64_t changeClock = 0;
  runUntil(e, s, log, c0 + 10 * kSR, [&](uint64_t clock) {
    if (!changed && clock >= changeAt) {
      pb = s.playheadBeat();
      changeClock = clock;
      s.setBpm(60.0);
      changed = true;
    }
  });
  check(changed, "tempo change happened");
  check(std::fabs(s.bpm() - 60.0) < 1e-12, "bpm reads back 60");

  const auto ons = noteOns(log);
  check(ons.size() == 8, "tempo change: eight note-ons");
  for (const EngineEvent& ev : ons) {
    const double beat = ev.key - 60;
    uint64_t want;
    if (beat < pb) {
      // Already sent at 120 bpm before the change.
      want = c0 + 2400 + static_cast<uint64_t>(std::llround(beat * kSamplesPerBeat120));
    } else {
      // Resumes at 60 bpm after the 2400-sample start delay. One beat is 48000 samples.
      want = changeClock + 2400 + static_cast<uint64_t>(std::llround((beat - pb) * 48000.0));
    }
    const int64_t diff = static_cast<int64_t>(ev.sample) - static_cast<int64_t>(want);
    if (diff > 1 || diff < -1) {
      std::printf("  beat %.0f: got %llu want %llu\n", beat,
                  static_cast<unsigned long long>(ev.sample), static_cast<unsigned long long>(want));
    }
    check(diff <= 1 && diff >= -1, "tempo change: note-on uses the tempo in force when it plays");
  }

  // The score is paused for the change: nothing plays between the change and the resume.
  for (const EngineEvent& ev : ons) {
    check(ev.sample < changeClock || ev.sample >= changeClock + 2400,
          "tempo change: no note-on during the pause");
  }
}

// ---------------------------------------------------------- pause/resume

void testPauseAndResume() {
  Engine e(kSR);
  Sequencer s(e, 120.0);
  setupEngine(e);
  Log log;

  s.load(makeScore(8));
  const uint64_t c0 = e.clock();
  s.play();

  // Pause at beat 1.25, while the note on key 61 (beat 1, to 1.5) is sounding.
  const uint64_t pauseAt = c0 + 2400 + static_cast<uint64_t>(std::llround(1.25 * kSamplesPerBeat120));
  bool paused = false;
  uint64_t pauseClock = 0;
  runUntil(e, s, log, c0 + 2 * kSR, [&](uint64_t clock) {
    if (!paused && clock >= pauseAt) {
      s.pause();
      pauseClock = clock;
      paused = true;
    }
  });
  check(!s.playing(), "paused: not playing");
  // The hook runs at block boundaries, so the pause lands on the first block after 1.25.
  const double pausedAt = static_cast<double>(pauseClock - (c0 + 2400)) / kSamplesPerBeat120;
  check(pausedAt >= 1.25 && pausedAt < 1.25 + kBlock / 24000.0 + 1e-9, "paused: pause lands within a block of 1.25");
  check(std::fabs(s.playheadBeat() - pausedAt) < 1e-9, "paused: playhead holds where it paused");

  // Nothing new is sent while paused.
  for (const EngineEvent& ev : noteOns(log)) {
    check(ev.sample < pauseClock, "paused: no note-on after the pause");
  }
  // The sounding note is released at the pause, and its queued note-off is cancelled.
  bool released = false;
  for (const EngineEvent& ev : log.ofKind(EngineEvent::Kind::NoteOff)) {
    if (ev.key == 61) {
      checkEq(ev.sample, pauseClock, "paused: sounding note released at the pause");
      released = true;
    }
  }
  check(released, "paused: sounding note was released");
  for (const EngineEvent& ev : log.ofKind(EngineEvent::Kind::NoteOff)) {
    check(ev.sample <= pauseClock + kBlock, "paused: no queued note-off fires after the pause");
  }

  // Resume after a silent gap and check that the score continues from 1.25.
  runUntil(e, s, log, e.clock() + kSR);
  const uint64_t resumeClock = e.clock();
  s.play();
  const size_t onsBefore = noteOns(log).size();
  runUntil(e, s, log, resumeClock + 3 * kSR);

  const auto ons = noteOns(log);
  size_t idx = 0;
  for (size_t i = onsBefore; i < ons.size(); ++i, ++idx) {
    const uint64_t beat = static_cast<uint64_t>(ons[i].key - 60);
    check(beat >= 2, "resume: beat 1 is not played again");
    // Resume starts 2400 samples after play(), from where the pause held.
    const uint64_t want = resumeClock + 2400 +
                          static_cast<uint64_t>(std::llround((static_cast<double>(beat) - pausedAt) * kSamplesPerBeat120));
    const int64_t diff = static_cast<int64_t>(ons[i].sample) - static_cast<int64_t>(want);
    check(diff <= 1 && diff >= -1, "resume: note-on at the right sample");
  }
  check(idx == 6, "resume: beats 2 through 7 played");
}

// ------------------------------------------------------------- end of score

void testEndOfScore() {
  Engine e(kSR);
  Sequencer s(e, 120.0);
  setupEngine(e);
  Log log;

  s.load(makeScore(2));  // notes at beats 0 and 1, each 0.5 long
  checkEq(static_cast<uint64_t>(std::llround(s.lengthBeats() * 1000)), 1500, "length is 1.5 beats");
  s.play();
  runUntil(e, s, log, e.clock() + 3 * kSR);

  check(!s.playing(), "end of score: stops playing");
  check(std::fabs(s.playheadBeat() - 1.5) < 1e-9, "end of score: playhead at the end");
  checkEq(noteOns(log).size(), 2, "end of score: both notes played");
  checkEq(log.ofKind(EngineEvent::Kind::NoteOff).size(), 2, "end of score: both notes released");
}

// ----------------------------------------------------- live notes alongside

void testLiveNoteDuringPlayback() {
  Engine e(kSR);
  Sequencer s(e, 120.0);
  setupEngine(e);
  Log log;

  s.load(makeScore(4));
  s.play();
  uint64_t liveAt = 0;
  bool sent = false;
  runUntil(e, s, log, e.clock() + 3 * kSR, [&](uint64_t clock) {
    if (!sent && clock >= 10 * kSR / 10) {
      e.noteOn(0, 72, 0.8f);  // immediate, not through the score
      liveAt = clock;
      sent = true;
    }
  });
  bool found = false;
  for (const EngineEvent& ev : noteOns(log)) {
    if (ev.key == 72) {
      checkEq(ev.sample, liveAt, "live note: plays at the block it was sent in");
      found = true;
    }
  }
  check(found, "live note: sounded");
  checkEq(noteOns(log).size(), 5, "live note: four score notes plus the live one");
}

// ------------------------------------------------------ engine cancel

void testEngineCancel() {
  Engine e(kSR);
  setupEngine(e);
  Log log;
  std::vector<float> buf(2 * kBlock);

  const uint64_t now = e.clock();
  e.noteOn(0, 60, 0.8f, now + 10000);  // queued, should be cancelled
  e.noteOn(0, 62, 0.8f);               // immediate, submitted before the cancel: kept
  e.cancelScheduled();
  e.noteOn(0, 64, 0.8f, now + 200);    // submitted after the cancel: kept

  while (e.clock() < now + 20000) {
    e.render(buf.data(), kBlock);
    log.drain(e);
  }
  std::vector<int> keys;
  for (const EngineEvent& ev : noteOns(log)) keys.push_back(ev.key);
  check(keys.size() == 2, "cancel: two notes played");
  bool has60 = false, has62 = false, has64 = false;
  for (int k : keys) {
    if (k == 60) has60 = true;
    if (k == 62) has62 = true;
    if (k == 64) has64 = true;
  }
  check(!has60, "cancel: queued note was dropped");
  check(has62, "cancel: immediate note submitted before the cancel is kept");
  check(has64, "cancel: note submitted after the cancel is kept");
}

}  // namespace

int main() {
  testTempoMap();
  testExactTiming();
  testTempoChangeWhilePlaying();
  testPauseAndResume();
  testEndOfScore();
  testLiveNoteDuringPlayback();
  testEngineCancel();

  if (failures == 0) {
    std::printf("All sequencer tests passed.\n");
    return 0;
  }
  std::printf("%d sequencer check(s) failed.\n", failures);
  return 1;
}

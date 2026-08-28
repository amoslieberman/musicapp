#include <gtest/gtest.h>
#include <cmath>
#include "test_helpers.h"

class TimingCalculationsTest : public ::testing::Test {
protected:
  const double TOLERANCE_MS = 1.0;  // 1ms tolerance for timing
};

TEST_F(TimingCalculationsTest, BeatToMillisecondsConversion) {
  // EXPECT: Beat 0.0 at 120 BPM = 0 ms
  // EXPECT: Beat 1.0 at 120 BPM = 500 ms
  // EXPECT: Beat 2.0 at 120 BPM = 1000 ms
  // EXPECT: Beat 0.5 at 120 BPM = 250 ms
  // EXPECT: Beat 2.5 at 120 BPM = 1250 ms

  // Calculation: timeMs = beat * (60000 / bpm)
  // At 120 BPM: timeMs = beat * 500
}

TEST_F(TimingCalculationsTest, BeatToMillisecondsAtDifferentBpms) {
  // EXPECT: Beat 1.0 at 60 BPM = 1000 ms
  // EXPECT: Beat 1.0 at 120 BPM = 500 ms
  // EXPECT: Beat 1.0 at 240 BPM = 250 ms

  // Formula: timeMs = beat * (60000 / bpm)
}

TEST_F(TimingCalculationsTest, NotesTriggeredInTimeOrder) {
  // Create score with notes at different times
  std::vector<SequencerNote> notes = {
    {"sine", 1000, 500, 329.63, 0.8},    // E4 at 1000ms
    {"sine", 0, 500, 261.63, 0.8},       // C4 at 0ms
    {"sine", 500, 500, 293.66, 0.8}      // D4 at 500ms
  };
  SequencerScore score = createTestScore(120, notes);

  // EXPECT: Notes are sorted by timeMs before playback
  // EXPECT: First note (C4 at 0ms) triggers first
  // EXPECT: Second note (D4 at 500ms) triggers next
  // EXPECT: Third note (E4 at 1000ms) triggers last
}

TEST_F(TimingCalculationsTest, PositionAdvancesLinearlyDuringPlayback) {
  // EXPECT: Position starts at 0.0s
  // EXPECT: After 100ms real time, position ≈ 0.1s
  // EXPECT: After 500ms real time, position ≈ 0.5s
  // EXPECT: Advancement is smooth and continuous
}

TEST_F(TimingCalculationsTest, PositionAccuracyWithinTolerance) {
  // Create score with precisely timed notes
  std::vector<SequencerNote> notes = {
    {"sine", 0, 500, 261.63, 0.8},
    {"sine", 100, 500, 293.66, 0.8},
    {"sine", 200, 500, 329.63, 0.8}
  };
  SequencerScore score = createTestScore(120, notes);

  // EXPECT: Each note triggers within TOLERANCE_MS of expected time
  // EXPECT: No timing drift as notes accumulate
}

TEST_F(TimingCalculationsTest, PausePreservesPosition) {
  // EXPECT: Pause at any position freezes the clock
  // EXPECT: Position query returns exact paused position
  // EXPECT: No rounding errors
}

TEST_F(TimingCalculationsTest, FractionalBeatTimings) {
  // EXPECT: Beat 0.25 calculates correctly
  // EXPECT: Beat 0.75 calculates correctly
  // EXPECT: Beat 1.125 calculates correctly
  // EXPECT: No floating point precision loss
}

TEST_F(TimingCalculationsTest, LargeBpmValues) {
  // EXPECT: BPM 240 calculates correctly
  // EXPECT: BPM 320 calculates correctly
  // EXPECT: High tempos maintain timing accuracy
}

TEST_F(TimingCalculationsTest, SmallBpmValues) {
  // EXPECT: BPM 40 calculates correctly
  // EXPECT: BPM 60 calculates correctly
  // EXPECT: Low tempos maintain timing accuracy
}

TEST_F(TimingCalculationsTest, NotesPlayForCorrectDuration) {
  // EXPECT: Note with duration 500ms plays for 500ms
  // EXPECT: Note with duration 1000ms plays for 1000ms
  // EXPECT: Note with duration 100ms plays for 100ms
  // EXPECT: Duration is independent of tempo
}

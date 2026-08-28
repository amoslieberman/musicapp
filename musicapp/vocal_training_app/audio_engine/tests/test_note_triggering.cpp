#include <gtest/gtest.h>
#include "test_helpers.h"

class NotesTriggeringTest : public ::testing::Test {
protected:
  MockAudioBackend backend;
};

TEST_F(NotesTriggeringTest, FirstNoteTriggersAtScoreStart) {
  // Create score: first note at 0ms
  std::vector<SequencerNote> notes = {
    {"sine", 0, 500, 261.63, 0.8}
  };

  // EXPECT: Note triggers at exactly 0ms
  // EXPECT: onNoteTriggered callback called with correct parameters
}

TEST_F(NotesTriggeringTest, SecondNoteTriggersAtCorrectTime) {
  // Create score:
  //   Note 1 at 0ms, duration 500ms
  //   Note 2 at 500ms, duration 500ms
  std::vector<SequencerNote> notes = {
    {"sine", 0, 500, 261.63, 0.8},
    {"sine", 500, 500, 293.66, 0.8}
  };

  // EXPECT: First note triggers at 0ms
  // EXPECT: Second note triggers at 500ms
  // EXPECT: Both triggered in correct order
}

TEST_F(NotesTriggeringTest, ConcurrentNotesTriggered) {
  // Create score with overlapping notes
  std::vector<SequencerNote> notes = {
    {"sine", 0, 1000, 261.63, 0.8},     // Note 1: 0-1000ms
    {"sine", 200, 800, 293.66, 0.8},    // Note 2: 200-1000ms (overlaps)
    {"sine", 400, 800, 329.63, 0.8}     // Note 3: 400-1200ms (overlaps)
  };

  // EXPECT: All three notes trigger at correct times
  // EXPECT: Notes overlap in audio output (concurrent playback)
  // EXPECT: Mixer combines all three simultaneously
}

TEST_F(NotesTriggeringTest, CallbackParametersCorrect) {
  // Create score with specific note
  std::vector<SequencerNote> notes = {
    {"sine", 250, 500, 293.66, 0.75}
  };

  // EXPECT: onNoteTriggered callback receives:
  //   - instrument: "sine"
  //   - frequency: 293.66
  //   - position: 0.25 (250ms as seconds)
}

TEST_F(NotesTriggeringTest, NoNotesTriggeredBeforeStartTime) {
  // Create score: first note at 1000ms
  std::vector<SequencerNote> notes = {
    {"sine", 1000, 500, 261.63, 0.8}
  };

  // EXPECT: At position 0ms, no notes triggered
  // EXPECT: At position 500ms, no notes triggered
  // EXPECT: At position 1000ms, first note finally triggers
}

TEST_F(NotesTriggeringTest, NoNotesMissedDuringPlayback) {
  // Create score with many notes
  std::vector<SequencerNote> notes;
  for (int i = 0; i < 20; i++) {
    notes.push_back({"sine", i * 100, 50, 261.63 + i * 10, 0.8});
  }

  // EXPECT: All 20 notes are triggered
  // EXPECT: No notes skipped or missed
  // EXPECT: Each triggers at exactly the right time
}

TEST_F(NotesTriggeringTest, NotesTriggeredAfterResume) {
  // Create score
  std::vector<SequencerNote> notes = {
    {"sine", 0, 500, 261.63, 0.8},
    {"sine", 500, 500, 293.66, 0.8},
    {"sine", 1000, 500, 329.63, 0.8}
  };

  // Play to position 250ms, then pause
  // EXPECT: Only first note triggered

  // Resume
  // EXPECT: Second note (at 500ms) triggers when position reaches 500ms
  // EXPECT: Third note (at 1000ms) triggers when position reaches 1000ms
}

TEST_F(NotesTriggeringTest, NotesTriggeredAfterTempoChange) {
  // Create score at 120 BPM (0ms, 500ms, 1000ms)
  std::vector<SequencerNote> notes = {
    {"sine", 0, 500, 261.63, 0.8},
    {"sine", 500, 500, 293.66, 0.8},
    {"sine", 1000, 500, 329.63, 0.8}
  };

  // Play to position 250ms at 120 BPM
  // EXPECT: First note triggered

  // Change tempo to 240 BPM (timings become: 0ms, 250ms, 500ms)
  // Resume
  // EXPECT: Second note triggers at new time (250ms)
  // EXPECT: Third note triggers at new time (500ms)
}

TEST_F(NotesTriggeringTest, TriggersWithPrecision) {
  // Create score with notes at specific times
  std::vector<SequencerNote> notes = {
    {"sine", 100, 500, 261.63, 0.8},
    {"sine", 101, 500, 293.66, 0.8},
    {"sine", 102, 500, 329.63, 0.8}
  };

  // EXPECT: Each note triggers within 1ms of target time
  // EXPECT: No skipped triggers due to polling interval
}

TEST_F(NotesTriggeringTest, DurationIndependentOfTriggering) {
  // Create note with different durations
  std::vector<SequencerNote> shortNote = {
    {"sine", 0, 100, 261.63, 0.8}
  };
  std::vector<SequencerNote> longNote = {
    {"sine", 0, 2000, 261.63, 0.8}
  };

  // EXPECT: Both trigger at 0ms
  // EXPECT: Short note stops at 100ms
  // EXPECT: Long note continues until 2000ms
}

#include <gtest/gtest.h>
#include "test_helpers.h"

class StateTransitionsTest : public ::testing::Test {
protected:
  SequencerScore createSimpleScore() {
    return createTestScore(120, {
      {"sine", 0, 500, 261.63, 0.8},      // C4, 500ms, start at 0ms
      {"sine", 500, 500, 293.66, 0.8},    // D4, 500ms, start at 500ms
      {"sine", 1000, 500, 329.63, 0.8}    // E4, 500ms, start at 1000ms
    });
  }
};

TEST_F(StateTransitionsTest, InitialStateIsIdle) {
  // EXPECT: New sequencer starts in IDLE state
  // (Implementation will verify this)
}

TEST_F(StateTransitionsTest, LoadScoreTransitionsToLoaded) {
  // EXPECT: After loading a score, state becomes LOADED
  // EXPECT: Position is 0
  // EXPECT: Score data is stored
}

TEST_F(StateTransitionsTest, PlayTransitionsToPlaying) {
  // EXPECT: Play from IDLE transitions to PLAYING
  // EXPECT: Position starts advancing
  // EXPECT: First note is triggered at correct time
}

TEST_F(StateTransitionsTest, PlayWhenAlreadyPlayingIsNoop) {
  // EXPECT: Calling play() while PLAYING does nothing
  // EXPECT: State remains PLAYING
  // EXPECT: Position continues advancing smoothly
}

TEST_F(StateTransitionsTest, PauseTransitionsToPlayingToPaused) {
  // EXPECT: Pause from PLAYING transitions to PAUSED
  // EXPECT: Position stops advancing
  // EXPECT: Position is preserved
}

TEST_F(StateTransitionsTest, ResumeTransitionsPausedToPlaying) {
  // EXPECT: Resume from PAUSED transitions to PLAYING
  // EXPECT: Position resumes from where it was paused
  // EXPECT: Next notes trigger correctly
}

TEST_F(StateTransitionsTest, PauseResumePreservesPosition) {
  // Setup
  auto score = createSimpleScore();

  // EXPECT: Load score
  // EXPECT: Play
  // EXPECT: After 250ms, pause
  // EXPECT: Position is ~250ms (first note playing)
  // EXPECT: Resume
  // EXPECT: Position continues from ~250ms
  // EXPECT: Next note (D4) still triggers at ~500ms
}

TEST_F(StateTransitionsTest, StopTransitionsToIdle) {
  // EXPECT: Stop from PLAYING transitions to IDLE
  // EXPECT: Position resets to 0
  // EXPECT: Can play() again to restart
}

TEST_F(StateTransitionsTest, StopFromPausedTransitionsToIdle) {
  // EXPECT: Stop from PAUSED transitions to IDLE
  // EXPECT: Position resets to 0
}

TEST_F(StateTransitionsTest, StopFromIdleIsNoop) {
  // EXPECT: Calling stop() in IDLE has no effect
}

TEST_F(StateTransitionsTest, CompletePlaybackAutoStops) {
  // EXPECT: When score finishes (all notes played, last note decayed)
  // EXPECT: State automatically transitions to IDLE
  // EXPECT: Position reflects end of score
}

TEST_F(StateTransitionsTest, StateQueryReflectsCurrentState) {
  // EXPECT: getState() returns correct state after each transition
  // EXPECT: IDLE=0, LOADED=1, PLAYING=2, PAUSED=3
}

TEST_F(StateTransitionsTest, PositionQueryReturnsCorrectValue) {
  // EXPECT: getPosition() returns elapsed seconds as float
  // EXPECT: Starts at 0.0
  // EXPECT: Advances during playback
  // EXPECT: Frozen during pause
  // EXPECT: Resets to 0.0 on stop
}

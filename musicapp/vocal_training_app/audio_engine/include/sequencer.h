#pragma once

#include "types.h"
#include "scheduler.h"
#include "mixer.h"
#include "sample_synthesizer.h"
#include <memory>

class AudioBackend;

class Sequencer {
public:
  Sequencer();
  ~Sequencer();

  void initialize();
  void loadScore(const SequencerScore& score);
  void release();

  void play();      // Start playback from beginning
  void pause();     // Pause playback, preserve position
  void resume();    // Resume from paused position
  void stop();      // Stop playback, reset position to 0
  void setTempo(int bpm);  // Change BPM (pauses, recalculates, resumes)

  void triggerNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity);

  void cacheSample(const std::string& cacheKey, const std::vector< float >& audioData);

  double getPosition() const;
  SequencerState getState() const;
  bool isPlaying() const;

  void setNoteCallback(OnNoteTriggeredFn callback);

  void tick(double elapsedMs);

  Mixer& getMixer() { return mixer_; }

private:
  SequencerState state_ = SequencerState::IDLE;
  double currentPositionMs_ = 0.0;
  SequencerScore currentScore_;
  Scheduler scheduler_;
  Mixer mixer_;
  SampleSynthesizer synthesizer_;
  OnNoteTriggeredFn noteCallback_;
  int currentBpm_ = 120;

  void setScoreWithBpm(const SequencerScore& baseScore, int bpm);
  void handleNoteTriggered(const SequencerNote& note, double positionMs);
  void preSynthesizeScore(const SequencerScore& score);
  void preSynthesizeCommonPianoNotes();
};

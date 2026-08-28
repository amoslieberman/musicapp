#pragma once

#include "types.h"
#include "scheduler.h"
#include "mixer.h"
#include <memory>

class AudioBackend;

class Sequencer {
public:
  Sequencer();
  ~Sequencer();

  void initialize();
  void loadScore(const SequencerScore& score);
  void release();

  void play();
  void pause();
  void resume();
  void stop();
  void setTempo(int bpm);

  void triggerNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity);

  double getPosition() const;
  SequencerState getState() const;
  bool isPlaying() const;

  void setNoteCallback(OnNoteTriggeredFn callback);

  void tick(double elapsedMs);

private:
  SequencerState state_ = SequencerState::IDLE;
  double currentPositionMs_ = 0.0;
  SequencerScore currentScore_;
  Scheduler scheduler_;
  Mixer mixer_;
  OnNoteTriggeredFn noteCallback_;
  int currentBpm_ = 120;

  void setScoreWithBpm(const SequencerScore& baseScore, int bpm);
  void handleNoteTriggered(const SequencerNote& note, double positionMs);
};

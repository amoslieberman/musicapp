#pragma once

#include "types.h"
#include <functional>

class Scheduler {
public:
  using OnNoteTriggeredFn = std::function<void(const SequencerNote& note, double positionMs)>;

  void setScore(const SequencerScore& score);
  void setPosition(double positionMs);
  void start();
  void pause();
  void resume();
  void stop();
  void tick(double elapsedMs);

  void setNoteCallback(OnNoteTriggeredFn callback);

  double getPosition() const;
  bool isPaused() const;

private:
  SequencerScore score_;
  double currentPositionMs_ = 0.0;
  int nextNoteIndex_ = 0;
  bool isPaused_ = false;
  bool isStarted_ = false;
  OnNoteTriggeredFn noteCallback_;

  void triggerPendingNotes(double currentTimeMs);
};

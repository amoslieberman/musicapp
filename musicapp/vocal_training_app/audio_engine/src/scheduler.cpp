#include "scheduler.h"
#include <algorithm>
#include <cmath>

void Scheduler::setScore(const SequencerScore& score) {
  score_ = score;
  nextNoteIndex_ = 0;
  currentPositionMs_ = 0.0;
  isPaused_ = false;
  isStarted_ = false;
}

void Scheduler::setPosition(double positionMs) {
  currentPositionMs_ = positionMs;
  nextNoteIndex_ = 0;

  for (int i = 0; i < score_.notes.size(); i++) {
    if (score_.notes[i].timeMs <= positionMs) {
      nextNoteIndex_ = i + 1;
    } else {
      break;
    }
  }
}

void Scheduler::start() {
  isStarted_ = true;
  isPaused_ = false;
  nextNoteIndex_ = 0;
  currentPositionMs_ = 0.0;
}

void Scheduler::pause() {
  isPaused_ = true;
}

void Scheduler::resume() {
  isPaused_ = false;
}

void Scheduler::stop() {
  isStarted_ = false;
  isPaused_ = false;
  currentPositionMs_ = 0.0;
  nextNoteIndex_ = 0;
}

void Scheduler::tick(double elapsedMs) {
  if (!isStarted_ || isPaused_) return;

  currentPositionMs_ += elapsedMs;
  triggerPendingNotes(currentPositionMs_);
}

void Scheduler::triggerPendingNotes(double currentTimeMs) {
  while (nextNoteIndex_ < score_.notes.size()) {
    const SequencerNote& note = score_.notes[nextNoteIndex_];

    if (note.timeMs <= currentTimeMs) {
      if (noteCallback_) {
        noteCallback_(note, currentTimeMs);
      }
      nextNoteIndex_++;
    } else {
      break;
    }
  }
}

void Scheduler::setNoteCallback(OnNoteTriggeredFn callback) {
  noteCallback_ = callback;
}

double Scheduler::getPosition() const {
  return currentPositionMs_;
}

bool Scheduler::isPaused() const {
  return isPaused_;
}

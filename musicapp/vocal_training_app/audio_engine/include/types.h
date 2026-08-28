#pragma once

#include <vector>
#include <string>
#include <functional>

enum class SequencerState {
  IDLE = 0,
  LOADED = 1,
  PLAYING = 2,
  PAUSED = 3
};

struct SequencerNote {
  std::string instrument;
  int timeMs;
  int durationMs;
  double frequencyHz;
  double velocity;
  int fadeOutMs = 50;
};

struct SequencerScore {
  std::string version;
  int sampleRateHz;
  std::vector<SequencerNote> notes;
};

using OnNoteTriggeredFn = std::function<void(const std::string& instrument, double frequencyHz, double positionSeconds)>;

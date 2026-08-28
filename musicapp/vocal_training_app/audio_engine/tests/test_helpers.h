#pragma once

#include <vector>
#include <string>
#include <cmath>

// Mock structures for testing (before implementation)

struct SequencerNote {
  std::string instrument;
  int timeMs;
  int durationMs;
  double frequencyHz;
  double velocity;
};

struct SequencerScore {
  std::string version;
  int sampleRateHz;
  std::vector<SequencerNote> notes;
};

enum class SequencerState {
  IDLE = 0,
  LOADED = 1,
  PLAYING = 2,
  PAUSED = 3
};

// Test utilities

class MockAudioBackend {
public:
  struct PlaybackEvent {
    int timeMs;
    std::string instrument;
    double frequencyHz;
    double velocity;
    int durationMs;
    std::string type;  // "start" or "stop"
  };

  std::vector<PlaybackEvent> events;

  void recordEvent(
    int timeMs,
    const std::string& instrument,
    double frequencyHz,
    double velocity,
    int durationMs,
    const std::string& type
  ) {
    events.push_back({timeMs, instrument, frequencyHz, velocity, durationMs, type});
  }

  void clear() { events.clear(); }

  const std::vector<PlaybackEvent>& getEvents() const { return events; }
};

// Helper to create a simple test score
// Notes: vector of {instrument, timeMs, durationMs, frequencyHz, velocity}
inline SequencerScore createTestScore(
  int bpm,
  const std::vector<SequencerNote>& notes
) {
  SequencerScore score;
  score.version = "1.0";
  score.sampleRateHz = 48000;
  score.notes = notes;
  return score;
}

// Helper to find events by criteria
inline std::vector<MockAudioBackend::PlaybackEvent> findEvents(
  const std::vector<MockAudioBackend::PlaybackEvent>& events,
  const std::string& instrument = "",
  const std::string& type = ""
) {
  std::vector<MockAudioBackend::PlaybackEvent> result;
  for (const auto& event : events) {
    if (!instrument.empty() && event.instrument != instrument) continue;
    if (!type.empty() && event.type != type) continue;
    result.push_back(event);
  }
  return result;
}

// Helper to check if note was triggered at expected time (with tolerance)
inline bool noteTriggeredAt(
  const std::vector<MockAudioBackend::PlaybackEvent>& events,
  const std::string& instrument,
  int expectedTimeMs,
  int toleranceMs = 5
) {
  for (const auto& event : events) {
    if (event.instrument == instrument && event.type == "start") {
      if (std::abs(event.timeMs - expectedTimeMs) <= toleranceMs) {
        return true;
      }
    }
  }
  return false;
}

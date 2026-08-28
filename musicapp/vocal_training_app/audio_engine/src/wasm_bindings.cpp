#include "sequencer.h"
#include <cstring>
#include <cstdlib>
#include <functional>
#include <chrono>
#include <sstream>

static Sequencer* g_sequencer = nullptr;

// Real-time event callback - fires immediately when note is triggered
// Pass structured data, not JSON, to minimize latency
typedef struct {
  const char* instrument;
  double frequencyHz;
  double positionSeconds;
  long long timestampMs;  // milliseconds since epoch
} NoteEventData;

using EventCallback = std::function<void(const NoteEventData&)>;
static EventCallback g_eventCallback = nullptr;

extern "C" {
  void sequencer_create() {
    if (g_sequencer) delete g_sequencer;
    g_sequencer = new Sequencer();
  }

  void sequencer_delete() {
    if (g_sequencer) {
      delete g_sequencer;
      g_sequencer = nullptr;
    }
  }

  void sequencer_initialize() {
    if (g_sequencer) {
      g_sequencer->initialize();

      // Register real-time callback - fires immediately when note triggers
      if (g_eventCallback) {
        g_sequencer->setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
          if (g_eventCallback) {
            auto now = std::chrono::system_clock::now();
            auto timestamp = std::chrono::duration_cast<std::chrono::milliseconds>(now.time_since_epoch()).count();

            NoteEventData event{
              instrument.c_str(),
              frequencyHz,
              positionSeconds,
              timestamp
            };
            g_eventCallback(event);
          }
        });
      }
    }
  }

  // Register callback for real-time note events
  // Callback receives struct data (not JSON) for minimum latency
  void sequencer_setEventCallback(void (*callback)(NoteEventData event)) {
    if (callback) {
      g_eventCallback = callback;

      if (g_sequencer) {
        g_sequencer->setNoteCallback([](const std::string& instrument, double frequencyHz, double positionSeconds) {
          if (g_eventCallback) {
            auto now = std::chrono::system_clock::now();
            auto timestamp = std::chrono::duration_cast<std::chrono::milliseconds>(now.time_since_epoch()).count();

            NoteEventData event{
              instrument.c_str(),
              frequencyHz,
              positionSeconds,
              timestamp
            };
            g_eventCallback(event);
          }
        });
      }
    } else {
      g_eventCallback = nullptr;
    }
  }

  void sequencer_release() {
    if (g_sequencer) {
      g_sequencer->release();
    }
  }

  void sequencer_loadScore(const char* scoreJson) {
    if (!g_sequencer) return;

    SequencerScore score;
    score.version = "1.0";
    score.sampleRateHz = 48000;

    return;
  }

  void sequencer_play() {
    if (g_sequencer) g_sequencer->play();
  }

  void sequencer_pause() {
    if (g_sequencer) g_sequencer->pause();
  }

  void sequencer_resume() {
    if (g_sequencer) g_sequencer->resume();
  }

  void sequencer_stop() {
    if (g_sequencer) g_sequencer->stop();
  }

  void sequencer_setTempo(int bpm) {
    if (g_sequencer) g_sequencer->setTempo(bpm);
  }

  void sequencer_triggerNote(const char* instrument, double frequencyHz, int durationMs, double velocity) {
    if (g_sequencer) {
      g_sequencer->triggerNote(instrument, frequencyHz, durationMs, velocity);
    }
  }

  double sequencer_getPosition() {
    if (!g_sequencer) return 0.0;
    return g_sequencer->getPosition();
  }

  int sequencer_isPlaying() {
    if (!g_sequencer) return 0;
    return g_sequencer->isPlaying() ? 1 : 0;
  }

  int sequencer_getState() {
    if (!g_sequencer) return 0;
    return static_cast<int>(g_sequencer->getState());
  }

  void sequencer_tick(double elapsedMs) {
    if (g_sequencer) g_sequencer->tick(elapsedMs);
  }

  void mixer_fillBuffer(float* buffer, int numSamples) {
    if (g_sequencer) {
      g_sequencer->getMixer().fillBuffer(buffer, numSamples);
    }
  }

  void mixer_clear() {
    if (g_sequencer) {
      g_sequencer->getMixer().clear();
    }
  }

  float* allocate_buffer(int numSamples) {
    return static_cast<float*>(malloc(numSamples * sizeof(float)));
  }

  void free_buffer(float* buffer) {
    free(buffer);
  }

  // Optional: Convert note event to JSON string for consumers that need it
  // This is NOT in the real-time path - call only when needed
  const char* noteEventToJson(NoteEventData event) {
    static thread_local std::string json_buffer;

    std::ostringstream oss;
    oss << "{"
        << "\"event\":\"note_played\","
        << "\"instrument\":\"" << event.instrument << "\","
        << "\"frequencyHz\":" << event.frequencyHz << ","
        << "\"positionSeconds\":" << event.positionSeconds << ","
        << "\"timestampMs\":" << event.timestampMs
        << "}";

    json_buffer = oss.str();
    return json_buffer.c_str();
  }
}

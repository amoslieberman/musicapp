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

  // Parse a simple JSON score format and load it
  // Expected JSON format:
  // {
  //   "version": "1.0",
  //   "sampleRateHz": 48000,
  //   "notes": [
  //     {"instrument": "drum", "timeMs": 0, "durationMs": 100, "frequencyHz": 80, "velocity": 0.8},
  //     ...
  //   ]
  // }
  void sequencer_loadScore(const char* scoreJson) {
    if (!g_sequencer || !scoreJson) return;

    SequencerScore score;
    score.version = "1.0";
    score.sampleRateHz = 48000;

    std::string json(scoreJson);
    size_t notesStart = json.find("\"notes\"");
    if (notesStart == std::string::npos) {
      return;
    }

    size_t arrayStart = json.find('[', notesStart);
    size_t arrayEnd = json.find(']', arrayStart);
    if (arrayStart == std::string::npos || arrayEnd == std::string::npos) {
      return;
    }

    std::string notesArray = json.substr(arrayStart + 1, arrayEnd - arrayStart - 1);
    size_t pos = 0;

    while (pos < notesArray.length()) {
      size_t objStart = notesArray.find('{', pos);
      if (objStart == std::string::npos) break;

      size_t objEnd = notesArray.find('}', objStart);
      if (objEnd == std::string::npos) break;

      std::string objStr = notesArray.substr(objStart + 1, objEnd - objStart - 1);

      SequencerNote note;
      note.instrument = "default";
      note.timeMs = 0;
      note.durationMs = 100;
      note.frequencyHz = 440.0;
      note.velocity = 0.8;
      note.fadeOutMs = 50;

      // Parse individual fields
      auto extractString = [&objStr](const std::string& key) -> std::string {
        size_t keyPos = objStr.find("\"" + key + "\"");
        if (keyPos == std::string::npos) return "";
        size_t colonPos = objStr.find(':', keyPos);
        size_t quoteStart = objStr.find('"', colonPos);
        if (quoteStart == std::string::npos) return "";
        size_t quoteEnd = objStr.find('"', quoteStart + 1);
        if (quoteEnd == std::string::npos) return "";
        return objStr.substr(quoteStart + 1, quoteEnd - quoteStart - 1);
      };

      auto extractNumber = [&objStr](const std::string& key) -> double {
        size_t keyPos = objStr.find("\"" + key + "\"");
        if (keyPos == std::string::npos) return 0.0;
        size_t colonPos = objStr.find(':', keyPos);
        size_t numStart = colonPos + 1;
        while (numStart < objStr.length() && (objStr[numStart] == ' ' || objStr[numStart] == '\n')) {
          numStart++;
        }
        size_t numEnd = numStart;
        while (numEnd < objStr.length() && (isdigit(objStr[numEnd]) || objStr[numEnd] == '.')) {
          numEnd++;
        }
        if (numStart >= objStr.length()) return 0.0;
        return std::stod(objStr.substr(numStart, numEnd - numStart));
      };

      note.instrument = extractString("instrument");
      if (note.instrument.empty()) note.instrument = "default";

      note.timeMs = static_cast<int>(extractNumber("timeMs"));
      note.durationMs = static_cast<int>(extractNumber("durationMs"));
      note.frequencyHz = extractNumber("frequencyHz");
      note.velocity = extractNumber("velocity");
      note.fadeOutMs = static_cast<int>(extractNumber("fadeOutMs"));
      if (note.fadeOutMs == 0) note.fadeOutMs = 50;

      score.notes.push_back(note);
      pos = objEnd + 1;
    }

    g_sequencer->loadScore(score);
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

  void mixer_cacheSampleFromBuffer(const char* cacheKey, float* buffer, int numSamples) {
    if (!g_sequencer) return;
    std::vector<float> audioData(buffer, buffer + numSamples);
    g_sequencer->cacheSample(cacheKey, audioData);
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

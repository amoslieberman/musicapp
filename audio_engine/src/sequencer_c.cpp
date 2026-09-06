#include "sequencer_c.h"
#include "sequencer.h"
#include <cstring>
#include <vector>
#include <sstream>
#include <cstdlib>

struct Sequencer_t {
  Sequencer* sequencer;
};

// Simple JSON value extractor for strings and numbers
static std::string extract_string(const std::string& json, const std::string& key) {
  std::string search = "\"" + key + "\":\"";
  size_t pos = json.find(search);
  if (pos == std::string::npos) return "";

  pos += search.length();
  size_t end = json.find("\"", pos);
  return json.substr(pos, end - pos);
}

static double extract_number(const std::string& json, const std::string& key) {
  std::string search = "\"" + key + "\":";
  size_t pos = json.find(search);
  if (pos == std::string::npos) return 0.0;

  pos += search.length();
  char* end;
  return std::strtod(json.c_str() + pos, &end);
}

static std::vector<std::string> extract_array_objects(const std::string& json, const std::string& array_key) {
  std::vector<std::string> objects;
  std::string search = "\"" + array_key + "\":[";
  size_t pos = json.find(search);
  if (pos == std::string::npos) return objects;

  pos += search.length();
  int brace_count = 0;
  size_t obj_start = pos;
  bool in_object = false;

  for (size_t i = pos; i < json.length(); i++) {
    if (json[i] == '{') {
      if (!in_object) {
        obj_start = i;
        in_object = true;
      }
      brace_count++;
    } else if (json[i] == '}') {
      brace_count--;
      if (brace_count == 0 && in_object) {
        objects.push_back(json.substr(obj_start, i - obj_start + 1));
        in_object = false;
      }
    }
  }

  return objects;
}

Sequencer_t* Sequencer_create() {
  Sequencer_t* handle = new Sequencer_t();
  handle->sequencer = new Sequencer();
  return handle;
}

void Sequencer_initialize(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->initialize();
  }
}

void Sequencer_load_score_json(Sequencer_t* seq, const char* json_str) {
  if (!seq || !seq->sequencer || !json_str) {
    return;
  }

  try {
    std::string json(json_str);

    std::vector<SequencerNote> notes;
    std::vector<std::string> note_objects = extract_array_objects(json, "notes");

    for (const auto& note_obj : note_objects) {
      SequencerNote note;
      note.instrument = "sine";  // Default
      note.timeMs = (int)extract_number(note_obj, "timeMs");
      note.durationMs = (int)extract_number(note_obj, "durationMs");
      note.frequencyHz = extract_number(note_obj, "frequencyHz");
      note.velocity = extract_number(note_obj, "velocity");
      note.fadeOutMs = (int)extract_number(note_obj, "fadeOutMs");

      if (note.fadeOutMs == 0) note.fadeOutMs = 50;  // Default fade

      notes.push_back(note);
    }

    SequencerScore score;
    score.version = "1.0";
    score.sampleRateHz = (int)extract_number(json, "sampleRateHz");
    if (score.sampleRateHz == 0) score.sampleRateHz = 48000;
    score.notes = notes;

    seq->sequencer->loadScore(score);
  } catch (...) {
    // Silent fail
  }
}

void Sequencer_play(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->play();
  }
}

void Sequencer_pause(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->pause();
  }
}

void Sequencer_resume(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->resume();
  }
}

void Sequencer_stop(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->stop();
  }
}

void Sequencer_release(Sequencer_t* seq) {
  if (seq && seq->sequencer) {
    seq->sequencer->release();
  }
}

void Sequencer_destroy(Sequencer_t* seq) {
  if (seq) {
    if (seq->sequencer) {
      delete seq->sequencer;
    }
    delete seq;
  }
}

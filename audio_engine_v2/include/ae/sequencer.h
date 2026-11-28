#pragma once

#include <cstdint>
#include <vector>

#include "ae/engine.h"

namespace ae {

// ------------------------------------------------------------------ Score

// A note in beats (quarter notes) from the start of the score.
struct ScoreNote {
  double beat = 0.0;
  double lengthBeats = 1.0;
  uint8_t part = 0;
  uint8_t key = 60;
  float velocity = 0.8f;
};

// A list of notes. Plain data: no timing, no tempo. The sequencer converts
// beats to engine samples when it plays the score.
class Score {
public:
  void addNote(const ScoreNote& note) { notes_.push_back(note); }
  void clear() { notes_.clear(); }
  const std::vector<ScoreNote>& notes() const { return notes_; }

  // Beat at which the last note ends.
  double lengthBeats() const;

private:
  std::vector<ScoreNote> notes_;
};

// --------------------------------------------------------------- TempoMap

// Converts between beats and engine samples. The map is a list of segments;
// each tempo change adds a segment that starts at a given sample and beat.
// Segments only move forward in both sample and beat.
class TempoMap {
public:
  TempoMap(double sampleRate, double bpm);

  // Adds a tempo change at (sample, beat). Must not go backwards in time; if
  // `sample` is at or before the last segment, only that segment's tempo changes.
  void append(uint64_t sample, double beat, double bpm);

  // Replaces all segments with a single one. Used when playback starts or
  // jumps to a new position.
  void restart(uint64_t sample, double beat, double bpm);

  // Beat position of an engine sample. Samples before the first segment
  // map to its beat, so the playhead holds at the start while waiting.
  double beatAt(uint64_t sample) const;

  // Engine sample of a beat, rounded to the nearest sample.
  uint64_t sampleAt(double beat) const;

  // Drops segments that are no longer needed for samples at or after `sample`.
  void pruneBefore(uint64_t sample);

  int segmentCount() const { return static_cast<int>(segments_.size()); }

private:
  struct Segment {
    uint64_t sample;
    double beat;
    double bpm;
  };

  double sampleRate_;
  std::vector<Segment> segments_;
};

// -------------------------------------------------------------- Sequencer

// Plays a Score through an Engine, and also accepts live notes.
//
// It sends each note to the engine a short lookahead before it is due, with
// the exact sample time. The engine renders it on that sample, so timing does
// not depend on how often tick() runs. tick() must run at least every few
// tens of milliseconds, and faster than the lookahead.
//
// Tempo changes and pauses cancel the notes already queued in the engine and
// reschedule from the current position. A tempo change or pause therefore
// takes effect within one lookahead period, and notes that were sounding
// when the change happened are released or continued at their new times.
//
// Threading: all methods run on the engine's control thread, the same thread
// that calls Engine::noteOn and friends. Live notes can go straight to the
// engine as well.
struct SequencerConfig {
  double lookaheadSeconds = 0.1;    // how far ahead notes are queued
  double startDelaySeconds = 0.05;  // gap between play() and the first note
};

class Sequencer {
public:
  Sequencer(Engine& engine, double bpm, SequencerConfig config = SequencerConfig{});

  // Replaces the score and stops playback. The position is reset to the start.
  void load(const Score& score);

  void play();
  void pause();
  // Moves the playhead to a beat. Playback continues from there if it was playing.
  void seek(double beat);
  // Changes the tempo now. Takes effect within one lookahead period.
  void setBpm(double bpm);

  // Call often from the control thread: queues notes that are due soon.
  void tick();

  bool playing() const { return playing_; }
  double bpm() const { return bpm_; }
  double lengthBeats() const { return lengthBeats_; }
  // Beat under the playhead right now.
  double playheadBeat() const;
  // Beat at an engine sample, for mapping engine events to the score.
  double beatAt(uint64_t sample) const { return map_.beatAt(sample); }

private:
  struct Event {
    double beat;
    double endBeat;  // for note-ons: where the matching note-off sits
    uint8_t part;
    uint8_t key;
    float velocity;
    bool on;
  };

  // A note the sequencer has started and not yet stopped.
  struct Sounding {
    uint8_t part;
    uint8_t key;
    double onBeat;
    double endBeat;
  };

  // Cancels queued notes at engine time `now`. Notes that have ended are
  // released, and notes whose note-on was cancelled are forgotten. Notes
  // still sounding keep their note-off queued (or are released if releaseAll).
  void stopScheduled(uint64_t now, bool releaseAll);
  // Points cursor_ at the first event at or after `beat` (or strictly after it).
  void reseekCursor(double beat, bool strict);
  void send(const Event& e, uint64_t at);

  Engine& engine_;
  TempoMap map_;
  SequencerConfig config_;
  double bpm_;
  double lengthBeats_ = 0.0;
  double pausedBeat_ = 0.0;
  bool playing_ = false;

  std::vector<Event> events_;   // sorted by beat; note-offs before note-ons at equal beats
  size_t cursor_ = 0;           // next event to send
  std::vector<Sounding> sounding_;
  // True after pause(): events exactly at the paused beat were already sent,
  // so resuming must skip them. False after seek(): they still need to play.
  bool resumeAfterPause_ = false;
};

}  // namespace ae

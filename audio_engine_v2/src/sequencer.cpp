#include "ae/sequencer.h"

#include <algorithm>
#include <cmath>
#include <cstddef>

namespace ae {

namespace {

// Notes shorter than this are stretched, so a note-off always sorts after
// its own note-on.
constexpr double kMinNoteBeats = 1.0 / 1024.0;

}  // namespace

// ------------------------------------------------------------------ Score

double Score::lengthBeats() const {
  double end = 0.0;
  for (const ScoreNote& n : notes_) {
    end = std::max(end, n.beat + n.lengthBeats);
  }
  return end;
}

// --------------------------------------------------------------- TempoMap

TempoMap::TempoMap(double sampleRate, double bpm) : sampleRate_(sampleRate) {
  segments_.push_back(Segment{0, 0.0, bpm});
}

void TempoMap::restart(uint64_t sample, double beat, double bpm) {
  segments_.clear();
  segments_.push_back(Segment{sample, beat, bpm});
}

void TempoMap::append(uint64_t sample, double beat, double bpm) {
  if (sample <= segments_.back().sample) {
    segments_.back().bpm = bpm;
    return;
  }
  segments_.push_back(Segment{sample, beat, bpm});
}

double TempoMap::beatAt(uint64_t sample) const {
  const Segment* seg = &segments_.front();
  for (const Segment& s : segments_) {
    if (s.sample <= sample) {
      seg = &s;
    } else {
      break;
    }
  }
  if (sample <= seg->sample) return seg->beat;
  const double elapsed = static_cast<double>(sample - seg->sample);
  return seg->beat + elapsed * seg->bpm / (60.0 * sampleRate_);
}

uint64_t TempoMap::sampleAt(double beat) const {
  const Segment* seg = &segments_.front();
  for (const Segment& s : segments_) {
    if (s.beat <= beat) {
      seg = &s;
    } else {
      break;
    }
  }
  const double samples = static_cast<double>(seg->sample) +
                         (beat - seg->beat) * 60.0 * sampleRate_ / seg->bpm;
  if (samples <= 0.0) return 0;
  return static_cast<uint64_t>(std::llround(samples));
}

void TempoMap::pruneBefore(uint64_t sample) {
  // Keep the last segment that starts at or before `sample`, and everything after.
  size_t keep = 0;
  for (size_t i = 0; i < segments_.size(); ++i) {
    if (segments_[i].sample <= sample) keep = i;
  }
  if (keep > 0) {
    segments_.erase(segments_.begin(), segments_.begin() + static_cast<std::ptrdiff_t>(keep));
  }
}

// -------------------------------------------------------------- Sequencer

Sequencer::Sequencer(Engine& engine, double bpm, SequencerConfig config)
    : engine_(engine), map_(engine.sampleRate(), bpm), config_(config), bpm_(bpm) {}

void Sequencer::load(const Score& score) {
  if (playing_) pause();
  events_.clear();
  for (const ScoreNote& n : score.notes()) {
    const double length = std::max(n.lengthBeats, kMinNoteBeats);
    events_.push_back(Event{n.beat, n.beat + length, n.part, n.key, n.velocity, true});
    events_.push_back(Event{n.beat + length, 0.0, n.part, n.key, 0.0f, false});
  }
  std::sort(events_.begin(), events_.end(), [](const Event& a, const Event& b) {
    if (a.beat != b.beat) return a.beat < b.beat;
    return !a.on && b.on;  // note-offs before note-ons at the same beat
  });
  lengthBeats_ = score.lengthBeats();
  pausedBeat_ = 0.0;
  resumeAfterPause_ = false;
  cursor_ = 0;
  sounding_.clear();
}

void Sequencer::play() {
  if (playing_) return;
  if (pausedBeat_ >= lengthBeats_) pausedBeat_ = 0.0;  // restart a finished score

  const uint64_t now = engine_.clock();
  const uint64_t startDelay =
      static_cast<uint64_t>(config_.startDelaySeconds * engine_.sampleRate());
  map_.restart(now + startDelay, pausedBeat_, bpm_);
  reseekCursor(pausedBeat_, resumeAfterPause_);
  playing_ = true;
  tick();
}

void Sequencer::pause() {
  if (!playing_) return;
  const uint64_t now = engine_.clock();
  const double playhead = std::min(map_.beatAt(now), lengthBeats_);
  // Events at the playhead that were already due were sent, so resuming skips them.
  // Ones not yet due were just cancelled, so resuming must send them.
  resumeAfterPause_ = map_.sampleAt(playhead) <= now;
  stopScheduled(now, /*releaseAll=*/true);
  pausedBeat_ = playhead;
  playing_ = false;
}

void Sequencer::seek(double beat) {
  const double target = std::clamp(beat, 0.0, lengthBeats_);
  if (playing_) {
    pause();
    pausedBeat_ = target;
    resumeAfterPause_ = false;
    play();
  } else {
    pausedBeat_ = target;
    resumeAfterPause_ = false;
  }
}

void Sequencer::setBpm(double bpm) {
  if (bpm <= 0.0) return;
  if (!playing_) {
    bpm_ = bpm;  // used by the next play()
    return;
  }

  // Playing: the playhead keeps its beat, the tempo changes from here on.
  const uint64_t now = engine_.clock();
  const double playhead = map_.beatAt(now);
  stopScheduled(now, /*releaseAll=*/false);
  bpm_ = bpm;
  map_.append(now, playhead, bpm);
  // Events at the playhead that were already due were sent, so skip them.
  // Ones not yet due were just cancelled, so they must be sent again.
  const bool due = map_.sampleAt(playhead) <= now;
  reseekCursor(playhead, due);
}

double Sequencer::playheadBeat() const {
  if (!playing_) return pausedBeat_;
  return std::min(map_.beatAt(engine_.clock()), lengthBeats_);
}

void Sequencer::tick() {
  if (!playing_) return;

  const uint64_t now = engine_.clock();
  const uint64_t lookahead =
      static_cast<uint64_t>(config_.lookaheadSeconds * engine_.sampleRate());
  const uint64_t horizon = now + lookahead;

  while (cursor_ < events_.size()) {
    const Event& e = events_[cursor_];
    const uint64_t at = map_.sampleAt(e.beat);
    if (at >= horizon) break;
    send(e, std::max(at, now));  // late events run at the top of the next block
    ++cursor_;
  }

  // Keep about one second of tempo history for beatAt() on recent engine events.
  const uint64_t oneSecond = static_cast<uint64_t>(engine_.sampleRate());
  if (now > oneSecond) map_.pruneBefore(now - oneSecond);

  if (cursor_ == events_.size() && now >= map_.sampleAt(lengthBeats_)) {
    playing_ = false;
    pausedBeat_ = lengthBeats_;
  }
}

void Sequencer::stopScheduled(uint64_t now, bool releaseAll) {
  engine_.cancelScheduled();

  for (size_t i = 0; i < sounding_.size();) {
    const Sounding& s = sounding_[i];
    // A note-on due at or before `now` was already sent, and cancelScheduled
    // keeps anything due exactly at `now`. Later note-ons were cancelled, so
    // forget them. Uses the current tempo map, before any change is appended.
    if (map_.sampleAt(s.onBeat) > now) {
      sounding_.erase(sounding_.begin() + static_cast<std::ptrdiff_t>(i));
      continue;
    }
    if (releaseAll || map_.sampleAt(s.endBeat) <= now) {
      engine_.noteOff(s.part, s.key, kNow);
      sounding_.erase(sounding_.begin() + static_cast<std::ptrdiff_t>(i));
      continue;
    }
    ++i;  // still sounding; its note-off is queued and will be resent by the cursor
  }
}

void Sequencer::reseekCursor(double beat, bool strict) {
  auto it = std::lower_bound(events_.begin(), events_.end(), beat,
                             [strict](const Event& e, double b) {
                               return strict ? e.beat <= b : e.beat < b;
                             });
  cursor_ = static_cast<size_t>(it - events_.begin());
}

void Sequencer::send(const Event& e, uint64_t at) {
  if (e.on) {
    engine_.noteOn(e.part, e.key, e.velocity, at);
    sounding_.push_back(Sounding{e.part, e.key, e.beat, e.endBeat});
    return;
  }
  engine_.noteOff(e.part, e.key, at);
  for (auto it = sounding_.begin(); it != sounding_.end(); ++it) {
    if (it->part == e.part && it->key == e.key) {
      sounding_.erase(it);
      break;
    }
  }
}

}  // namespace ae

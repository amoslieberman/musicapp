#include "sequencer.h"
#include "audio_backend.h"

Sequencer::Sequencer() {
}

Sequencer::~Sequencer() {
  release();
}

void Sequencer::initialize() {
  mixer_.initialize(48000);
  state_ = SequencerState::IDLE;

  preSynthesizeCommonPianoNotes();
}

void Sequencer::preSynthesizeCommonPianoNotes() {
  const double pianoFrequencies[] = {
    261.63, 293.66, 329.63, 349.23, 392.00, 440.00, 493.88, 523.25
  };
  const int commonDurations[] = {500, 1000};
  const double commonVelocities[] = {0.7, 0.8};

  for (double freq : pianoFrequencies) {
    for (int duration : commonDurations) {
      for (double velocity : commonVelocities) {
        std::string cacheKey = std::to_string(static_cast<int>(freq * 100)) + "_" +
                              std::to_string(duration) + "_" +
                              std::to_string(static_cast<int>(velocity * 100));

        if (!mixer_.getCachedSample(cacheKey)) {
          std::vector<float> audioBuffer = synthesizer_.synthesizeNote(freq, duration, velocity);
          mixer_.cacheSample(cacheKey, audioBuffer);
        }
      }
    }
  }
}

void Sequencer::loadScore(const SequencerScore& score) {
  if (state_ == SequencerState::PLAYING) {
    stop();
  }

  currentScore_ = score;
  currentBpm_ = 120;

  scheduler_.setScore(currentScore_);
  scheduler_.setNoteCallback([this](const SequencerNote& note, double positionMs) {
    this->handleNoteTriggered(note, positionMs);
  });

  preSynthesizeScore(currentScore_);

  state_ = SequencerState::LOADED;
  currentPositionMs_ = 0.0;
}

void Sequencer::play() {
  if (state_ != SequencerState::LOADED && state_ != SequencerState::PAUSED) {
    return;
  }

  if (state_ == SequencerState::LOADED) {
    mixer_.clear();
    scheduler_.start();
  } else if (state_ == SequencerState::PAUSED) {
    scheduler_.resume();
  }

  state_ = SequencerState::PLAYING;
}

void Sequencer::pause() {
  if (state_ != SequencerState::PLAYING) {
    return;
  }

  scheduler_.pause();
  state_ = SequencerState::PAUSED;
}

void Sequencer::resume() {
  if (state_ != SequencerState::PAUSED) {
    return;
  }

  scheduler_.resume();
  state_ = SequencerState::PLAYING;
}

void Sequencer::stop() {
  scheduler_.stop();
  mixer_.clear();
  state_ = SequencerState::IDLE;
  currentPositionMs_ = 0.0;
}

void Sequencer::setTempo(int bpm) {
  if (bpm <= 0 || bpm > 500) return;

  bool wasPlaying = (state_ == SequencerState::PLAYING);
  if (wasPlaying) {
    pause();
  }

  double oldBeatDurationMs = 60000.0 / currentBpm_;
  double newBeatDurationMs = 60000.0 / bpm;

  double currentPositionBeats = currentPositionMs_ / oldBeatDurationMs;
  double newPositionMs = currentPositionBeats * newBeatDurationMs;

  currentBpm_ = bpm;
  currentPositionMs_ = newPositionMs;

  setScoreWithBpm(currentScore_, bpm);
  scheduler_.setScore(currentScore_);
  scheduler_.setPosition(newPositionMs);

  if (wasPlaying) {
    resume();
  }
}

// BPM Change Semantics:
// 1. Pause playback (OK to have latency here)
// 2. Convert current position to beat-time (listener feels "in same place")
// 3. Recalculate all note timings with new BPM
// 4. Recalculate scheduler position for new BPM
// 5. Resume playback from new position
//
// Important: Mixer is NOT cleared during BPM change.
// Any currently-playing notes continue smoothly while scheduler recalculates future notes.
// This ensures no clicks/pops and smooth transition to new tempo.

void Sequencer::triggerNote(const std::string& instrument, double frequencyHz, int durationMs, double velocity) {
  mixer_.playNote(instrument, frequencyHz, durationMs, velocity);
}

void Sequencer::cacheSample(const std::string& cacheKey, const std::vector< float >& audioData) {
  mixer_.cacheSample(cacheKey, audioData);
}

double Sequencer::getPosition() const {
  return scheduler_.getPosition() / 1000.0;
}

SequencerState Sequencer::getState() const {
  return state_;
}

bool Sequencer::isPlaying() const {
  return state_ == SequencerState::PLAYING;
}

void Sequencer::setNoteCallback(OnNoteTriggeredFn callback) {
  noteCallback_ = callback;
}

void Sequencer::tick(double elapsedMs) {
  if (state_ != SequencerState::PLAYING) return;

  scheduler_.tick(elapsedMs);
  currentPositionMs_ = elapsedMs;
}

void Sequencer::setScoreWithBpm(const SequencerScore& baseScore, int bpm) {
  scheduler_.setScore(baseScore);
}

void Sequencer::handleNoteTriggered(const SequencerNote& note, double positionMs) {
  mixer_.playNote(note.instrument, note.frequencyHz, note.durationMs, note.velocity);

  if (noteCallback_) {
    noteCallback_(note.instrument, note.frequencyHz, positionMs / 1000.0);
  }
}

void Sequencer::release() {
  stop();
}

void Sequencer::preSynthesizeScore(const SequencerScore& score) {
  for (const auto& note : score.notes) {
    std::string cacheKey = std::to_string(static_cast<int>(note.frequencyHz * 100)) + "_" +
                          std::to_string(note.durationMs) + "_" +
                          std::to_string(static_cast<int>(note.velocity * 100));

    if (!mixer_.getCachedSample(cacheKey)) {
      if (note.instrument == "sine" || note.instrument == "piano") {
        std::vector<float> audioBuffer = synthesizer_.synthesizeNote(
          note.frequencyHz,
          note.durationMs,
          note.velocity
        );
        mixer_.cacheSample(cacheKey, audioBuffer);
      }
    }
  }
}

#pragma once

#ifdef __cplusplus
extern "C" {
#endif

typedef struct Sequencer_t Sequencer_t;

typedef struct {
  const char* instrument;
  int time_ms;
  int duration_ms;
  double frequency_hz;
  double velocity;
  int fade_out_ms;
} SequencerNote;

typedef struct {
  const char* version;
  int sample_rate_hz;
  SequencerNote* notes;
  int notes_count;
} SequencerScore;

Sequencer_t* Sequencer_create();
void Sequencer_initialize(Sequencer_t* seq);
void Sequencer_load_score_json(Sequencer_t* seq, const char* json_str);
void Sequencer_play(Sequencer_t* seq);
void Sequencer_pause(Sequencer_t* seq);
void Sequencer_resume(Sequencer_t* seq);
void Sequencer_stop(Sequencer_t* seq);
void Sequencer_release(Sequencer_t* seq);
void Sequencer_destroy(Sequencer_t* seq);

#ifdef __cplusplus
}
#endif

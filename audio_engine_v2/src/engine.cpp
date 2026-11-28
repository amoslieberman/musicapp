#include "ae/engine.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstring>
#include <vector>

#include "ae/spsc_ring.h"

namespace ae {

namespace {

constexpr int kCommandQueueSize = 1024;
constexpr int kEventQueueSize = 1024;
constexpr int kPendingCapacity = 1024;
constexpr int kChunkFrames = 256;  // per-voice processing granularity

// Fast rational soft clipper, close to tanh for |x| < 3, hard-limited beyond.
inline float softClip(float x) {
  if (x > 3.0f) return 1.0f;
  if (x < -3.0f) return -1.0f;
  const float x2 = x * x;
  return x * (27.0f + x2) / (27.0f + 9.0f * x2);
}

}  // namespace

// One sounding note.
struct Voice {
  enum class State : uint8_t { Idle, Held, Released };

  State state = State::Idle;
  uint8_t part = 0;
  uint8_t key = 0;
  uint8_t envStage = 0;  // 0 attack, 1 decay, 2 sustain, 3 release
  float level = 0.0f;
  float attackStep = 0.0f;
  float decayStep = 0.0f;
  float releaseStep = 0.0f;
  float sustain = 1.0f;
  float gainL = 0.0f;
  float gainR = 0.0f;
  uint64_t seq = 0;  // start order, used for stealing
  const Instrument* instrument = nullptr;
  VoiceState state_;  // instrument-private render state
};

// Everything the engine can be told to do. Carried through the command ring.
struct Command {
  enum class Op : uint8_t {
    NoteOn,
    NoteOff,
    AllOff,
    SetPartInstrument,
    SetPartGain,
    SetPartPan,
    CancelScheduled,  // handled at drain time; clears the pending list
  };
  Op op = Op::NoteOn;
  uint8_t part = 0;
  uint8_t key = 0;
  float value = 0.0f;               // velocity, gain or pan depending on op
  uint64_t at = kNow;               // engine sample to apply at
  const Instrument* instrument = nullptr;
};

struct Part {
  const Instrument* instrument = nullptr;
  float gain = 1.0f;
  float pan = 0.0f;
};

struct EngineImpl {
  explicit EngineImpl(int sampleRate) : sampleRate(sampleRate) {}

  // ---- control-thread state ----
  std::vector<std::unique_ptr<Instrument>> owned;
  SpscRing<Command, kCommandQueueSize> commands;
  SpscRing<EngineEvent, kEventQueueSize> events;
  std::atomic<uint64_t> clockMirror{0};

  // ---- audio-thread state ----
  double sampleRateD = 48000.0;
  int sampleRate;
  uint64_t clock = 0;
  uint64_t noteSeq = 0;
  std::array<Part, kNumParts> parts{};
  std::array<Voice, kMaxVoices> voices{};
  std::array<Command, kPendingCapacity> pending{};
  int pendingCount = 0;
};

// ----------------------------------------------------------------- Engine

Engine::Engine(int sampleRate)
    : impl_(std::make_unique<EngineImpl>(sampleRate)), sampleRate_(sampleRate) {
  impl_->sampleRateD = static_cast<double>(sampleRate);
}

Engine::~Engine() = default;

int Engine::addInstrument(std::unique_ptr<Instrument> instrument) {
  if (!instrument || static_cast<int>(impl_->owned.size()) >= kMaxInstruments) {
    return -1;
  }
  impl_->owned.push_back(std::move(instrument));
  return static_cast<int>(impl_->owned.size()) - 1;
}

namespace {
bool validPart(int part) { return part >= 0 && part < kNumParts; }
}  // namespace

bool Engine::setPartInstrument(int part, int instrumentId, uint64_t atSample) {
  if (!validPart(part) || instrumentId < 0 ||
      instrumentId >= static_cast<int>(impl_->owned.size())) {
    return false;
  }
  Command c;
  c.op = Command::Op::SetPartInstrument;
  c.part = static_cast<uint8_t>(part);
  c.instrument = impl_->owned[instrumentId].get();
  c.at = atSample;
  return impl_->commands.push(c);
}

bool Engine::setPartGain(int part, float gain, uint64_t atSample) {
  if (!validPart(part)) return false;
  Command c;
  c.op = Command::Op::SetPartGain;
  c.part = static_cast<uint8_t>(part);
  c.value = std::max(0.0f, gain);
  c.at = atSample;
  return impl_->commands.push(c);
}

bool Engine::setPartPan(int part, float pan, uint64_t atSample) {
  if (!validPart(part)) return false;
  Command c;
  c.op = Command::Op::SetPartPan;
  c.part = static_cast<uint8_t>(part);
  c.value = std::clamp(pan, -1.0f, 1.0f);
  c.at = atSample;
  return impl_->commands.push(c);
}

bool Engine::noteOn(int part, int key, float velocity, uint64_t atSample) {
  if (!validPart(part) || key < 0 || key > 127) return false;
  Command c;
  c.op = Command::Op::NoteOn;
  c.part = static_cast<uint8_t>(part);
  c.key = static_cast<uint8_t>(key);
  c.value = std::clamp(velocity, 0.0f, 1.0f);
  c.at = atSample;
  return impl_->commands.push(c);
}

bool Engine::noteOff(int part, int key, uint64_t atSample) {
  if (!validPart(part) || key < 0 || key > 127) return false;
  Command c;
  c.op = Command::Op::NoteOff;
  c.part = static_cast<uint8_t>(part);
  c.key = static_cast<uint8_t>(key);
  c.at = atSample;
  return impl_->commands.push(c);
}

void Engine::allNotesOff(uint64_t atSample) {
  Command c;
  c.op = Command::Op::AllOff;
  c.at = atSample;
  impl_->commands.push(c);
}

void Engine::cancelScheduled() {
  Command c;
  c.op = Command::Op::CancelScheduled;
  impl_->commands.push(c);
}

bool Engine::pollEvent(EngineEvent& out) {
  return impl_->events.pop(out);
}

uint64_t Engine::clock() const {
  return impl_->clockMirror.load(std::memory_order_acquire);
}

// ---------------------------------------------------------- audio thread

namespace {

void emit(EngineImpl& impl, EngineEvent::Kind kind, uint8_t part, uint8_t key, uint64_t sample) {
  EngineEvent e{kind, part, key, sample};
  impl.events.push(e);
}

// Sorted insert by `at`, after any existing commands with the same time
// so that commands keep their submission order.
void insertPending(EngineImpl& impl, const Command& c) {
  if (impl.pendingCount >= kPendingCapacity) {
    EngineEvent e{EngineEvent::Kind::CommandDropped, 0, 0, impl.clock};
    impl.events.push(e);
    return;
  }
  int pos = impl.pendingCount;
  while (pos > 0 && impl.pending[pos - 1].at > c.at) {
    impl.pending[pos] = impl.pending[pos - 1];
    --pos;
  }
  impl.pending[pos] = c;
  ++impl.pendingCount;
}

void removeFrontPending(EngineImpl& impl) {
  for (int i = 1; i < impl.pendingCount; ++i) {
    impl.pending[i - 1] = impl.pending[i];
  }
  --impl.pendingCount;
}

Voice* allocateVoice(EngineImpl& impl, uint64_t now) {
  for (Voice& v : impl.voices) {
    if (v.state == Voice::State::Idle) return &v;
  }
  // Steal the quietest voice that is already releasing.
  Voice* best = nullptr;
  for (Voice& v : impl.voices) {
    if (v.state == Voice::State::Released && (!best || v.level < best->level)) {
      best = &v;
    }
  }
  // Otherwise steal the oldest held voice.
  if (!best) {
    for (Voice& v : impl.voices) {
      if (!best || v.seq < best->seq) best = &v;
    }
  }
  emit(impl, EngineEvent::Kind::VoiceStolen, best->part, best->key, now);
  best->state = Voice::State::Idle;
  return best;
}

void startNote(EngineImpl& impl, const Command& c, uint64_t now) {
  Part& part = impl.parts[c.part];
  if (!part.instrument) return;  // no instrument assigned to this part

  Voice* v = allocateVoice(impl, now);
  const EnvelopeParams& env = part.instrument->envelope();

  v->instrument = part.instrument;
  v->state_ = VoiceState{};
  part.instrument->start(v->state_, c.key, c.value, impl.sampleRateD);

  v->state = Voice::State::Held;
  v->part = c.part;
  v->key = c.key;
  v->seq = ++impl.noteSeq;
  v->sustain = env.sustainLevel;

  // Constant-power pan, scaled by part gain and note velocity.
  const float angle = (part.pan + 1.0f) * 0.25f * 3.14159265f;
  const float amp = part.gain * c.value;
  v->gainL = amp * std::cos(angle);
  v->gainR = amp * std::sin(angle);

  // Envelope: attack -> decay -> sustain.
  const float sr = static_cast<float>(impl.sampleRateD);
  if (env.attackSeconds > 0.0f) {
    v->level = 0.0f;
    v->attackStep = 1.0f / (env.attackSeconds * sr);
    v->envStage = 0;
  } else {
    v->level = 1.0f;
    v->envStage = 1;
  }
  v->decayStep = env.decaySeconds > 0.0f
                     ? -(1.0f - env.sustainLevel) / (env.decaySeconds * sr)
                     : -1.0f;
  if (v->envStage == 1 && v->level <= v->sustain) {
    v->envStage = 2;
  }

  emit(impl, EngineEvent::Kind::NoteOn, c.part, c.key, now);
}

void releaseVoice(EngineImpl& impl, Voice& v) {
  const float sr = static_cast<float>(impl.sampleRateD);
  const float releaseSeconds = v.instrument ? v.instrument->envelope().releaseSeconds : 0.0f;
  v.state = Voice::State::Released;
  v.envStage = 3;
  if (releaseSeconds > 0.0f && v.level > 0.0f) {
    v.releaseStep = -v.level / (releaseSeconds * sr);
  } else {
    v.releaseStep = -1.0f;  // immediate cut
  }
}

void stopNote(EngineImpl& impl, const Command& c, uint64_t now) {
  for (Voice& v : impl.voices) {
    if (v.state == Voice::State::Held && v.part == c.part && v.key == c.key) {
      releaseVoice(impl, v);
      emit(impl, EngineEvent::Kind::NoteOff, c.part, c.key, now);
    }
  }
}

void applyCommand(EngineImpl& impl, const Command& c, uint64_t now) {
  switch (c.op) {
    case Command::Op::NoteOn:
      startNote(impl, c, now);
      break;
    case Command::Op::NoteOff:
      stopNote(impl, c, now);
      break;
    case Command::Op::AllOff:
      for (Voice& v : impl.voices) {
        if (v.state == Voice::State::Held) releaseVoice(impl, v);
      }
      break;
    case Command::Op::SetPartInstrument:
      impl.parts[c.part].instrument = c.instrument;
      break;
    case Command::Op::SetPartGain:
      impl.parts[c.part].gain = c.value;
      break;
    case Command::Op::SetPartPan:
      impl.parts[c.part].pan = c.value;
      break;
    case Command::Op::CancelScheduled:
      break;  // handled when commands are drained in render()
  }
}

// Advances a voice's envelope by one frame and returns the new level.
inline void stepEnvelope(Voice& v) {
  switch (v.envStage) {
    case 0:
      v.level += v.attackStep;
      if (v.level >= 1.0f) {
        v.level = 1.0f;
        v.envStage = 1;
      }
      break;
    case 1:
      v.level += v.decayStep;
      if (v.level <= v.sustain) {
        v.level = v.sustain;
        v.envStage = 2;
      }
      break;
    case 2:
      break;
    case 3:
      v.level += v.releaseStep;
      if (v.level <= 0.0f) {
        v.level = 0.0f;
      }
      break;
  }
}

// Mixes one voice into out (stereo, interleaved), `frames` frames long.
void renderVoice(Voice& v, float* out, int frames) {
  float mono[kChunkFrames];
  for (int offset = 0; offset < frames; offset += kChunkFrames) {
    const int chunk = std::min(kChunkFrames, frames - offset);
    const int got = v.instrument->render(v.state_, mono, chunk);

    float* dst = out + 2 * offset;
    for (int i = 0; i < got; ++i) {
      stepEnvelope(v);
      const float s = mono[i] * v.level;
      dst[2 * i] += s * v.gainL;
      dst[2 * i + 1] += s * v.gainR;
    }

    const bool releasedOut = v.envStage == 3 && v.level <= 0.0f;
    if (got < chunk || releasedOut) {
      v.state = Voice::State::Idle;
      return;
    }
  }
}

void renderFrames(EngineImpl& impl, float* out, int frames) {
  std::memset(out, 0, sizeof(float) * 2 * static_cast<size_t>(frames));
  for (Voice& v : impl.voices) {
    if (v.state != Voice::State::Idle) {
      renderVoice(v, out, frames);
    }
  }
  const int samples = 2 * frames;
  for (int i = 0; i < samples; ++i) {
    out[i] = softClip(out[i]);
  }
}

}  // namespace

void Engine::render(float* interleavedStereo, int frames) {
  EngineImpl& impl = *impl_;
  const uint64_t blockStart = impl.clock;

  // Move newly submitted commands into the time-ordered pending list.
  Command c;
  while (impl.commands.pop(c)) {
    if (c.op == Command::Op::CancelScheduled) {
      // Drop future commands that were queued before this point. Commands due
      // at blockStart (immediate ones, such as live notes) are kept. Commands
      // still in the ring were submitted after the cancel and are not touched.
      int kept = 0;
      for (int i = 0; i < impl.pendingCount; ++i) {
        if (impl.pending[i].at <= blockStart) {
          impl.pending[kept++] = impl.pending[i];
        }
      }
      impl.pendingCount = kept;
      continue;
    }
    if (c.at == kNow || c.at < blockStart) {
      c.at = blockStart;  // immediate (or late) commands run at the top of this block
    }
    insertPending(impl, c);
  }

  // Render, splitting the block at each scheduled command so it lands on
  // the exact sample it was asked for.
  int pos = 0;
  while (pos < frames) {
    const uint64_t now = blockStart + static_cast<uint64_t>(pos);
    while (impl.pendingCount > 0 && impl.pending[0].at <= now) {
      applyCommand(impl, impl.pending[0], now);
      removeFrontPending(impl);
    }

    int end = frames;
    if (impl.pendingCount > 0) {
      const uint64_t next = impl.pending[0].at;
      if (next < blockStart + static_cast<uint64_t>(frames)) {
        end = static_cast<int>(next - blockStart);
      }
    }

    renderFrames(impl, interleavedStereo + 2 * pos, end - pos);
    pos = end;
  }

  impl.clock = blockStart + static_cast<uint64_t>(frames);
  impl.clockMirror.store(impl.clock, std::memory_order_release);
}

}  // namespace ae

// Demo player. Shows how a sequencer sits outside the engine: it turns beats
// into engine sample times and schedules notes ahead of playback.
//
//   ae_player [samples_dir] [--render out.wav [seconds]] [--export-pcm outDir]
//
// With no --render flag it plays through the default audio device.
#include <cctype>
#include <chrono>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <memory>
#include <string>
#include <thread>
#include <vector>

#include "ae/engine.h"
#include "miniaudio.h"

namespace fs = std::filesystem;
using namespace ae;

namespace {

constexpr int kSampleRate = 48000;
const char* kDefaultPianoDir =
    "/Users/amoslieberman/programming_projects/music_site/public/samples/piano";

// ------------------------------------------------------------- sample loading

// "Cs4.mp3" -> MIDI 61, "Bb3.mp3" -> MIDI 58, "C4.mp3" -> MIDI 60.
// Returns -1 if the name does not parse.
int midiFromNoteName(const std::string& stem) {
  static const int pitchClass[] = {0, 2, 4, 5, 7, 9, 11};  // C D E F G A B
  if (stem.empty()) return -1;
  char letter = static_cast<char>(std::toupper(stem[0]));
  int pc = -1;
  switch (letter) {
    case 'C': pc = 0; break;
    case 'D': pc = 1; break;
    case 'E': pc = 2; break;
    case 'F': pc = 3; break;
    case 'G': pc = 4; break;
    case 'A': pc = 5; break;
    case 'B': pc = 6; break;
    default: return -1;
  }
  size_t i = 1;
  int accidental = 0;
  if (i < stem.size() && stem[i] == 's') { accidental = 1; ++i; }
  else if (i < stem.size() && stem[i] == 'b') { accidental = -1; ++i; }
  if (i >= stem.size()) return -1;
  int octave = std::atoi(stem.c_str() + i);
  return (octave + 1) * 12 + pitchClass[pc] + accidental;
}

// Decodes an MP3/WAV file to mono float at the engine's sample rate.
bool decodeToMono(const std::string& path, std::vector<float>& out) {
  ma_decoder_config cfg = ma_decoder_config_init(ma_format_f32, 1, kSampleRate);
  ma_decoder decoder;
  if (ma_decoder_init_file(path.c_str(), &cfg, &decoder) != MA_SUCCESS) {
    return false;
  }
  float chunk[4096];
  for (;;) {
    ma_uint64 framesRead = 0;
    ma_decoder_read_pcm_frames(&decoder, chunk, 4096, &framesRead);
    if (framesRead == 0) break;
    out.insert(out.end(), chunk, chunk + framesRead);
  }
  ma_decoder_uninit(&decoder);
  return !out.empty();
}

// Float -> signed 16-bit with clamping. The engine stores samples as int16.
std::vector<int16_t> toInt16(const std::vector<float>& in) {
  std::vector<int16_t> out(in.size());
  for (size_t i = 0; i < in.size(); ++i) {
    float v = in[i] * 32767.0f;
    if (v > 32767.0f) v = 32767.0f;
    if (v < -32768.0f) v = -32768.0f;
    out[i] = static_cast<int16_t>(v);
  }
  return out;
}

// Loads every piano sample in a directory into one sampled instrument.
int loadPiano(Engine& engine, const std::string& dir) {
  auto piano = std::make_unique<SampleInstrument>(EnvelopeParams{0.002f, 0.2f, 0.6f, 0.4f});
  int zones = 0;
  for (const auto& entry : fs::directory_iterator(dir)) {
    if (entry.path().extension() != ".mp3") continue;
    int midi = midiFromNoteName(entry.path().stem().string());
    if (midi < 0) continue;
    std::vector<float> samples;
    if (decodeToMono(entry.path().string(), samples)) {
      piano->addZone(midi, toInt16(samples), kSampleRate);
      ++zones;
    }
  }
  std::printf("Loaded %d piano zones from %s\n", zones, dir.c_str());
  return engine.addInstrument(std::move(piano));
}

// ------------------------------------------------------------- sequencing

struct NoteEvent {
  double beat;       // start, in beats from the song start
  double lengthBeats;
  int part;
  int key;
  float velocity;
};

// A tiny sequencer: holds notes in beats and tempo, and converts them to
// engine sample times. The engine knows nothing about beats or tempo.
class Transport {
public:
  Transport(Engine& engine, double bpm) : engine_(engine), bpm_(bpm) {}

  void add(const NoteEvent& e) { notes_.push_back(e); }

  // Schedules all notes starting at engine sample `startSample`.
  void scheduleAll(uint64_t startSample) {
    const double samplesPerBeat = kSampleRate * 60.0 / bpm_;
    for (const NoteEvent& n : notes_) {
      uint64_t on = startSample + static_cast<uint64_t>(n.beat * samplesPerBeat);
      uint64_t off = on + static_cast<uint64_t>(n.lengthBeats * samplesPerBeat);
      engine_.noteOn(n.part, n.key, n.velocity, on);
      engine_.noteOff(n.part, n.key, off);
    }
  }

  double totalBeats() const {
    double end = 0.0;
    for (const NoteEvent& n : notes_) end = std::max(end, n.beat + n.lengthBeats);
    return end;
  }

private:
  Engine& engine_;
  double bpm_;
  std::vector<NoteEvent> notes_;
};

// A short I-V-vi-IV progression: a piano chord on every beat pair, a bass
// line on a square synth, and a soft triangle pad an octave up.
void buildSong(Transport& t) {
  struct Chord { int root; int third; int fifth; };
  const Chord progression[] = {
    {48, 52, 55},  // C  (C3 E3 G3)
    {55, 59, 62},  // G
    {57, 60, 64},  // Am
    {53, 57, 60},  // F
  };
  const int bassRoots[] = {36, 43, 45, 41};  // C2 G2 A2 F2

  for (int bar = 0; bar < 4; ++bar) {
    const Chord& c = progression[bar];
    const double barStart = bar * 4.0;

    // Piano chord, two half-note hits per bar.
    for (int hit = 0; hit < 2; ++hit) {
      double start = barStart + hit * 2.0;
      for (int key : {c.root + 12, c.third + 12, c.fifth + 12}) {
        t.add({start, 1.9, 0, key, 0.8f});
      }
    }

    // Bass: root on each beat.
    for (int beat = 0; beat < 4; ++beat) {
      t.add({barStart + beat, 0.9, 1, bassRoots[bar], 0.7f});
    }

    // Pad: the whole chord for the bar, an octave up.
    for (int key : {c.root + 24, c.third + 24, c.fifth + 24}) {
      t.add({barStart, 3.9, 2, key, 0.25f});
    }
  }
}

void setupParts(Engine& engine, int pianoId) {
  int bassId = engine.addInstrument(std::make_unique<SynthInstrument>(
      SynthInstrument::Waveform::Square, EnvelopeParams{0.005f, 0.1f, 0.5f, 0.1f}));
  int padId = engine.addInstrument(std::make_unique<SynthInstrument>(
      SynthInstrument::Waveform::Triangle, EnvelopeParams{0.3f, 0.2f, 0.8f, 0.6f}));

  engine.setPartInstrument(0, pianoId);
  engine.setPartInstrument(1, bassId);
  engine.setPartInstrument(2, padId);
  engine.setPartGain(0, 0.9f);
  engine.setPartGain(1, 0.5f);
  engine.setPartGain(2, 0.6f);
  engine.setPartPan(1, -0.3f);
  engine.setPartPan(2, 0.4f);
}

// ------------------------------------------------------------- output

void writeWav(const std::string& path, const std::vector<float>& stereo) {
  FILE* f = std::fopen(path.c_str(), "wb");
  if (!f) return;
  const uint32_t dataBytes = static_cast<uint32_t>(stereo.size() * sizeof(int16_t));
  auto w32 = [&](uint32_t v) { std::fwrite(&v, 4, 1, f); };
  auto w16 = [&](uint16_t v) { std::fwrite(&v, 2, 1, f); };
  std::fwrite("RIFF", 1, 4, f);
  w32(36 + dataBytes);
  std::fwrite("WAVEfmt ", 1, 8, f);
  w32(16);
  w16(1);                     // PCM
  w16(2);                     // stereo
  w32(kSampleRate);
  w32(kSampleRate * 2 * 2);   // byte rate
  w16(4);                     // block align
  w16(16);                    // bits per sample
  std::fwrite("data", 1, 4, f);
  w32(dataBytes);
  for (float s : stereo) {
    float clamped = s < -1.0f ? -1.0f : (s > 1.0f ? 1.0f : s);
    int16_t pcm = static_cast<int16_t>(clamped * 32767.0f);
    std::fwrite(&pcm, 2, 1, f);
  }
  std::fclose(f);
}

void printEvents(Engine& engine) {
  EngineEvent ev;
  while (engine.pollEvent(ev)) {
    if (ev.kind == EngineEvent::Kind::NoteOn) {
      std::printf("  t=%.3fs  part %d  key %d on\n",
                  static_cast<double>(ev.sample) / kSampleRate, ev.part, ev.key);
    }
  }
}

// Writes every MP3 in samplesDir to outDir as "<midi>.pcm" (e.g. "60.pcm"):
// headerless little-endian signed 16-bit mono at kSampleRate. Android loads these.
int exportPcm(const std::string& samplesDir, const std::string& outDir) {
  fs::create_directories(outDir);
  size_t totalBytes = 0;
  int files = 0;
  for (const auto& entry : fs::directory_iterator(samplesDir)) {
    if (entry.path().extension() != ".mp3") continue;
    const int midi = midiFromNoteName(entry.path().stem().string());
    if (midi < 0) continue;
    std::vector<float> samples;
    if (!decodeToMono(entry.path().string(), samples)) continue;
    std::vector<int16_t> pcm = toInt16(samples);
    std::string out = outDir + "/" + std::to_string(midi) + ".pcm";
    FILE* f = std::fopen(out.c_str(), "wb");
    if (!f) return 1;
    std::fwrite(pcm.data(), sizeof(int16_t), pcm.size(), f);
    std::fclose(f);
    totalBytes += pcm.size() * sizeof(int16_t);
    ++files;
  }
  std::printf("Exported %d files, %.1f MB total to %s\n", files,
              totalBytes / (1024.0 * 1024.0), outDir.c_str());
  return files > 0 ? 0 : 1;
}

}  // namespace

int main(int argc, char** argv) {
  std::string samplesDir = kDefaultPianoDir;
  std::string renderPath;
  std::string exportDir;
  double renderSeconds = 20.0;
  for (int i = 1; i < argc; ++i) {
    if (std::strcmp(argv[i], "--render") == 0 && i + 1 < argc) {
      renderPath = argv[++i];
      if (i + 1 < argc && argv[i + 1][0] != '-') renderSeconds = std::atof(argv[++i]);
    } else if (std::strcmp(argv[i], "--export-pcm") == 0 && i + 1 < argc) {
      exportDir = argv[++i];
    } else {
      samplesDir = argv[i];
    }
  }
  if (!exportDir.empty()) return exportPcm(samplesDir, exportDir);

  Engine engine(kSampleRate);
  int pianoId = loadPiano(engine, samplesDir);
  setupParts(engine, pianoId);

  Transport transport(engine, 96.0);
  buildSong(transport);

  // Let the setup commands take effect before the song starts.
  std::vector<float> scratch(2 * 512);
  engine.render(scratch.data(), 512);
  transport.scheduleAll(engine.clock() + kSampleRate / 4);

  const double songSeconds = transport.totalBeats() * 60.0 / 96.0 + 0.25;

  if (!renderPath.empty()) {
    const uint64_t total = static_cast<uint64_t>(renderSeconds * kSampleRate);
    std::vector<float> out;
    out.reserve(total * 2);
    std::vector<float> block(2 * 512);
    while (out.size() < total * 2) {
      engine.render(block.data(), 512);
      out.insert(out.end(), block.begin(), block.end());
      printEvents(engine);
    }
    writeWav(renderPath, out);
    std::printf("Rendered %.1fs to %s\n", renderSeconds, renderPath.c_str());
    return 0;
  }

  ma_device_config config = ma_device_config_init(ma_device_type_playback);
  config.playback.format = ma_format_f32;
  config.playback.channels = 2;
  config.sampleRate = kSampleRate;
  config.dataCallback = [](ma_device* device, void* out, const void*, ma_uint32 frames) {
    Engine* e = static_cast<Engine*>(device->pUserData);
    e->render(static_cast<float*>(out), static_cast<int>(frames));
  };
  config.pUserData = &engine;

  ma_device device;
  if (ma_device_init(nullptr, &config, &device) != MA_SUCCESS) {
    std::fprintf(stderr, "Failed to open audio device\n");
    return 1;
  }
  ma_device_start(&device);
  std::printf("Playing %.1f seconds...\n", songSeconds);

  const auto until = std::chrono::steady_clock::now() +
                     std::chrono::milliseconds(static_cast<int>(songSeconds * 1000));
  while (std::chrono::steady_clock::now() < until) {
    printEvents(engine);
    std::this_thread::sleep_for(std::chrono::milliseconds(20));
  }

  ma_device_uninit(&device);
  return 0;
}

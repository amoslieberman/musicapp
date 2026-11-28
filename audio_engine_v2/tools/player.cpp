// Demo player. Plays a score through the sequencer and shows the engine
// as a plain consumer of scheduled notes.
//
//   ae_player [samples_dir] [--bpm N] [--render out.wav [seconds]] [--export-pcm outDir]
//
// Real-time mode (default) reads commands from stdin, one per line:
//   p            pause or resume
//   bpm N        change tempo now (the score keeps its place)
//   seek BEAT    jump to a beat
//   n KEY        play a live note on the piano part for half a second
//   q            quit
#include <atomic>
#include <cctype>
#include <chrono>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstring>
#include <deque>
#include <filesystem>
#include <iostream>
#include <memory>
#include <mutex>
#include <string>
#include <thread>
#include <vector>

#include "ae/engine.h"
#include "ae/sequencer.h"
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

// ------------------------------------------------------------- the song

// A short I-V-vi-IV progression: a piano chord on every beat pair, a bass
// line on a square synth, and a soft triangle pad an octave up. Times are in beats.
void buildSong(Score& score) {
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
        score.addNote(ScoreNote{start, 1.9, 0, static_cast<uint8_t>(key), 0.8f});
      }
    }

    // Bass: root on each beat.
    for (int beat = 0; beat < 4; ++beat) {
      score.addNote(ScoreNote{barStart + beat, 0.9, 1, static_cast<uint8_t>(bassRoots[bar]), 0.7f});
    }

    // Pad: the whole chord for the bar, an octave up.
    for (int key : {c.root + 24, c.third + 24, c.fifth + 24}) {
      score.addNote(ScoreNote{barStart, 3.9, 2, static_cast<uint8_t>(key), 0.25f});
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

// C major scale, one note per beat, C4 up to C5 on the piano part. Used by
// --scale to check tempo changes by ear and by timing.
void buildScale(Score& score) {
  const int keys[] = {60, 62, 64, 65, 67, 69, 71, 72};
  for (int i = 0; i < 8; ++i) {
    score.addNote(ScoreNote{static_cast<double>(i), 0.9, 0, static_cast<uint8_t>(keys[i]), 0.8f});
  }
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

// Prints each note-on the engine reports, with the beat it maps to. This is
// what a UI would use to highlight notes in time with the sound.
void printEvents(Engine& engine, const Sequencer& sequencer) {
  EngineEvent ev;
  while (engine.pollEvent(ev)) {
    if (ev.kind == EngineEvent::Kind::NoteOn) {
      std::printf("  beat %6.3f  (t=%.3fs)  part %d  key %d\n", sequencer.beatAt(ev.sample),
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

// ------------------------------------------------------------- stdin commands

// Reads stdin on its own thread and hands complete lines to the control thread.
class CommandReader {
public:
  CommandReader() {
    std::thread([this] {
      std::string line;
      while (std::getline(std::cin, line)) push(line);
      push("<eof>");
    }).detach();
  }

  bool pop(std::string& out) {
    std::lock_guard<std::mutex> lock(mutex_);
    if (lines_.empty()) return false;
    out = std::move(lines_.front());
    lines_.pop_front();
    return true;
  }

private:
  void push(std::string line) {
    std::lock_guard<std::mutex> lock(mutex_);
    lines_.push_back(std::move(line));
  }

  std::mutex mutex_;
  std::deque<std::string> lines_;
};

// Handles one command on the control thread. Returns true to quit.
bool handleCommand(const std::string& line, Engine& engine, Sequencer& sequencer, bool& stdinClosed) {
  if (line == "<eof>") {
    stdinClosed = true;  // keep playing; exit when the song ends
    return false;
  }
  if (line == "q") return true;
  if (line == "p") {
    if (sequencer.playing()) {
      sequencer.pause();
      std::printf("paused at beat %.3f\n", sequencer.playheadBeat());
    } else {
      sequencer.play();
      std::printf("playing\n");
    }
    return false;
  }
  if (line.rfind("bpm ", 0) == 0) {
    const double bpm = std::atof(line.c_str() + 4);
    if (bpm > 0.0) {
      sequencer.setBpm(bpm);
      std::printf("tempo %.1f bpm\n", bpm);
    }
    return false;
  }
  if (line.rfind("seek ", 0) == 0) {
    sequencer.seek(std::atof(line.c_str() + 5));
    std::printf("seek to beat %.3f\n", sequencer.playheadBeat());
    return false;
  }
  if (line.rfind("n ", 0) == 0) {
    const int key = std::atoi(line.c_str() + 2);
    if (key >= 0 && key <= 127) {
      // Live note on the piano part: on now, off half a second later.
      const uint64_t now = engine.clock();
      engine.noteOn(0, key, 0.8f);
      engine.noteOff(0, key, now + kSampleRate / 2);
    }
    return false;
  }
  if (!line.empty()) std::printf("unknown command: %s\n", line.c_str());
  return false;
}

}  // namespace

int main(int argc, char** argv) {
  std::string samplesDir = kDefaultPianoDir;
  std::string renderPath;
  std::string exportDir;
  double renderSeconds = 20.0;
  double startBpm = 96.0;
  bool scaleMode = false;
  for (int i = 1; i < argc; ++i) {
    if (std::strcmp(argv[i], "--scale") == 0) {
      scaleMode = true;
      startBpm = 120.0;
    } else if (std::strcmp(argv[i], "--render") == 0 && i + 1 < argc) {
      renderPath = argv[++i];
      if (i + 1 < argc && argv[i + 1][0] != '-') renderSeconds = std::atof(argv[++i]);
    } else if (std::strcmp(argv[i], "--export-pcm") == 0 && i + 1 < argc) {
      exportDir = argv[++i];
    } else if (std::strcmp(argv[i], "--bpm") == 0 && i + 1 < argc) {
      startBpm = std::atof(argv[++i]);
    } else {
      samplesDir = argv[i];
    }
  }
  if (!exportDir.empty()) return exportPcm(samplesDir, exportDir);

  Engine engine(kSampleRate);
  int pianoId = loadPiano(engine, samplesDir);
  setupParts(engine, pianoId);

  Score score;
  if (scaleMode) {
    buildScale(score);
  } else {
    buildSong(score);
  }
  Sequencer sequencer(engine, startBpm);
  // Scale mode: drop to 60 bpm once the playhead reaches beat 4.
  bool scaleSlowed = false;
  auto maybeSlowScale = [&] {
    if (scaleMode && !scaleSlowed && sequencer.playheadBeat() >= 4.0) {
      sequencer.setBpm(60.0);
      scaleSlowed = true;
      std::printf("-- tempo changed to 60 bpm at beat %.3f --\n", sequencer.playheadBeat());
    }
  };
  sequencer.load(score);

  // Apply the part setup before the song starts.
  std::vector<float> warm(2 * 512);
  engine.render(warm.data(), 512);
  sequencer.play();

  if (!renderPath.empty()) {
    // Offline: same order as a device, tick then render in 10 ms blocks.
    const uint64_t total = static_cast<uint64_t>(renderSeconds * kSampleRate);
    std::vector<float> out;
    out.reserve(total * 2);
    std::vector<float> block(2 * 480);
    while (out.size() < total * 2) {
      maybeSlowScale();
      sequencer.tick();
      engine.render(block.data(), 480);
      out.insert(out.end(), block.begin(), block.end());
      printEvents(engine, sequencer);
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
    // Audio thread: render only. Everything else runs on the control thread below.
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
  std::printf("Playing at %.1f bpm. Commands: p, bpm N, seek BEAT, n KEY, q\n", startBpm);

  // Control thread: the only caller of the sequencer and engine control methods.
  CommandReader commands;
  bool stdinClosed = false;
  bool quit = false;
  auto lastStatus = std::chrono::steady_clock::now();
  while (!quit) {
    std::string line;
    while (commands.pop(line)) {
      quit = handleCommand(line, engine, sequencer, stdinClosed) || quit;
    }
    maybeSlowScale();
    sequencer.tick();
    printEvents(engine, sequencer);

    const auto now = std::chrono::steady_clock::now();
    if (now - lastStatus >= std::chrono::seconds(1)) {
      lastStatus = now;
      std::printf("[%s] beat %.2f / %.2f  %.1f bpm\n", sequencer.playing() ? "play" : "stop",
                  sequencer.playheadBeat(), sequencer.lengthBeats(), sequencer.bpm());
    }
    if (stdinClosed && !sequencer.playing()) break;
    std::this_thread::sleep_for(std::chrono::milliseconds(10));
  }

  ma_device_uninit(&device);
  return 0;
}

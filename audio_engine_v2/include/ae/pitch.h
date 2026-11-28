#pragma once

#include <vector>

namespace ae {

// Result of analyzing one frame of audio.
struct PitchResult {
  bool voiced = false;      // false for silence or when no clear pitch is found
  double frequencyHz = 0.0;
  double confidence = 0.0;  // 1 minus the YIN dip value: near 1 is a clean tone
  double rms = 0.0;         // level of the frame, 0 to 1
};

// The nearest equal-tempered note to a frequency, and how far off it is.
struct NoteReading {
  int midiNote = 0;         // 69 is A4 = 440 Hz
  double centsOff = 0.0;    // positive: sharp; negative: flat
};

NoteReading nearestNote(double frequencyHz);

// Monophonic pitch detection with the YIN algorithm (de Cheveigne and Kawahara, 2002),
// refined with parabolic interpolation so the period is sub-sample accurate.
//
// Call analyze() on a frame of frameLength() samples. The detector keeps no
// state between frames, so it can be called from any single thread.
class PitchDetector {
public:
  // minHz and maxHz bound the search. The default covers the singing range,
  // roughly E2 to C6. threshold is the YIN dip threshold: lower is stricter.
  explicit PitchDetector(int sampleRate, double minHz = 70.0, double maxHz = 1000.0,
                         double threshold = 0.15);

  int frameLength() const { return frame_; }

  // frame must point to frameLength() samples in the range -1..1.
  PitchResult analyze(const float* frame);

private:
  int sampleRate_;
  double threshold_;
  int minTau_;
  int maxTau_;
  int frame_;
  std::vector<float> diff_;   // difference function, indexed by lag
  std::vector<float> cmnd_;   // cumulative mean normalized difference
};

// Smoothed pitch, for display. The raw detector output jitters frame to frame;
// this gives a steady value and a note name that does not flicker.
struct SmoothedPitch {
  bool voiced = false;      // true while a note is held, including short dropouts
  double midi = 0.0;        // smoothed pitch as a fractional MIDI note (69 = A4)
  int noteMidi = 0;         // note name to show, with hysteresis so it does not flicker
  double centsOff = 0.0;    // midi relative to noteMidi, in cents
  double confidence = 0.0;  // confidence of the most recent accepted raw reading
};

struct SmootherConfig {
  double minConfidence = 0.8;      // raw readings below this count as missing
  int medianLength = 5;            // readings in the median filter
  double alpha = 0.3;              // exponential smoothing weight for each new median
  int holdFrames = 14;             // missing frames held before the note is dropped (about 150 ms)
  double switchSemitones = 0.6;    // the note name changes only past this distance
  double outlierSemitones = 6.0;   // a reading this far from the current pitch is a glitch...
  int outlierRunToAccept = 3;      // ...unless this many in a row agree (a real jump)
};

class PitchSmoother {
public:
  explicit PitchSmoother(SmootherConfig config = SmootherConfig{});

  // Feed one raw detector result per analysis hop.
  SmoothedPitch update(const PitchResult& raw);

  void reset();

private:
  SmootherConfig cfg_;
  std::vector<double> recent_;   // last medianLength accepted readings, in MIDI
  double ema_ = 0.0;
  bool haveEma_ = false;
  int missing_ = 0;              // consecutive frames with no usable reading
  int outliers_ = 0;             // consecutive outlier readings
  int noteMidi_ = 0;
  bool haveNote_ = false;
  double lastConfidence_ = 0.0;
  SmoothedPitch last_;
};

}  // namespace ae

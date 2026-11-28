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

}  // namespace ae

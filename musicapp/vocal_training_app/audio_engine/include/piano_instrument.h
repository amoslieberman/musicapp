#pragma once

#include <string>
#include <vector>
#include <map>
#include <memory>

class SampleLoader;

class PianoInstrument {
public:
  PianoInstrument(const std::string& sampleDirPath, int sampleRateHz = 48000);
  ~PianoInstrument();

  std::vector< float > playNote(const std::string& noteName);
  std::vector< float > playNoteByFrequency(double frequencyHz, int durationMs);

  void preloadNotes(const std::vector< std::string >& noteNames);

  // Ultra-aggressive trimming mode: removes almost all soft attack for maximum responsiveness
  void preloadNotesUltraAggressive(const std::vector< std::string >& noteNames);

private:
  std::unique_ptr< SampleLoader > loader_;
  std::string sampleDirPath_;
  int sampleRateHz_;

  std::map< std::string, std::vector< float > > loadedNotes_;

  std::string frequencyToNoteName(double frequencyHz) const;
};

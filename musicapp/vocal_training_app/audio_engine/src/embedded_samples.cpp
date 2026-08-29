#include "embedded_piano_samples.h"
#include <cstring>

extern "C" {
  const char* get_embedded_sample_base64(const char* noteName) {
    if (EMBEDDED_PIANO_SAMPLES.find(noteName) != EMBEDDED_PIANO_SAMPLES.end()) {
      return EMBEDDED_PIANO_SAMPLES.at(noteName).c_str();
    }
    return nullptr;
  }

  const char* get_embedded_sample_names() {
    static std::string names = "C4,D4,E4,F4,G4,A4,B4,C5";
    return names.c_str();
  }
}

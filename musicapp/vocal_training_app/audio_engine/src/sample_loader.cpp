#include "sample_loader.h"
#include <cstdio>
#include <cstring>
#include <iostream>

SampleLoader::SampleLoader(int sampleRateHz)
  : sampleRateHz_(sampleRateHz) {}

std::vector< float > SampleLoader::loadMP3(const std::string& filePath) {
  if (cache_.find(filePath) != cache_.end()) {
    return cache_[filePath];
  }

  std::vector< float > samples = decodeMP3ToFloat(filePath);
  cache_[filePath] = samples;
  return samples;
}

std::vector< float > SampleLoader::loadWAV(const std::string& filePath) {
  // TODO: Implement WAV loading
  return std::vector< float >();
}

std::vector< float > SampleLoader::decodeMP3ToFloat(const std::string& filePath) {
  std::vector< float > samples;

  char command[1024];
  snprintf(command, sizeof(command),
    "ffmpeg -i \"%s\" -f f32le -acodec pcm_f32le -ar %d -ac 1 - 2>/dev/null",
    filePath.c_str(), sampleRateHz_);

  FILE* pipe = popen(command, "r");
  if (!pipe) {
    std::cerr << "Failed to decode MP3: " << filePath << "\n";
    return samples;
  }

  const int BUFFER_SIZE = 8192;
  float buffer[BUFFER_SIZE];
  size_t bytesRead;

  while ((bytesRead = fread(buffer, sizeof(float), BUFFER_SIZE, pipe)) > 0) {
    for (size_t i = 0; i < bytesRead; i++) {
      samples.push_back(buffer[i]);
    }
  }

  pclose(pipe);

  std::cout << "Loaded " << filePath << ": " << samples.size() << " samples ("
            << (samples.size() / static_cast<float>(sampleRateHz_)) << "s)\n";

  return samples;
}

void SampleLoader::clearCache() {
  cache_.clear();
}

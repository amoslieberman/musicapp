#pragma once

#include <string>
#include <vector>
#include <map>

class HttpSampleLoader {
public:
  HttpSampleLoader(const std::string& baseUrl = "http://localhost:3000");

  std::vector<float> loadSample(const std::string& noteName);
  bool preloadSamples(const std::vector<std::string>& noteNames);

private:
  std::string baseUrl_;
  std::map<std::string, std::vector<float>> cache_;

  std::vector<float> decodeMp3FromMemory(const std::vector<uint8_t>& data);
};

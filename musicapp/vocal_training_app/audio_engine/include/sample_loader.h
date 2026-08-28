#pragma once

#include <string>
#include <vector>
#include <map>

class SampleLoader {
public:
  SampleLoader(int sampleRateHz = 48000);

  std::vector< float > loadMP3(const std::string& filePath);
  std::vector< float > loadWAV(const std::string& filePath);

  void clearCache();

private:
  int sampleRateHz_;
  std::map< std::string, std::vector< float > > cache_;

  std::vector< float > decodeMP3ToFloat(const std::string& filePath);
};

#pragma once

#include <functional>
#include <string>
#include <vector>

class AudioBackend {
public:
  using FillBufferFn = std::function<void(float* buffer, int numSamples)>;

  virtual void initialize(int sampleRateHz) = 0;
  virtual void start() = 0;
  virtual void pause() = 0;
  virtual void resume() = 0;
  virtual void stop() = 0;
  virtual void setFillBufferCallback(FillBufferFn callback) = 0;
  virtual ~AudioBackend() = default;
};

class MockAudioBackend : public AudioBackend {
public:
  struct PlaybackEvent {
    int timeMs;
    std::string instrument;
    double frequencyHz;
    double velocity;
    int durationMs;
    std::string type;
  };

  void initialize(int sampleRateHz) override;
  void start() override;
  void pause() override;
  void resume() override;
  void stop() override;
  void setFillBufferCallback(FillBufferFn callback) override;

  const std::vector<PlaybackEvent>& getEvents() const;
  void clearEvents();

private:
  int sampleRateHz_ = 48000;
  std::vector<PlaybackEvent> events_;
  FillBufferFn fillBufferCallback_;
};

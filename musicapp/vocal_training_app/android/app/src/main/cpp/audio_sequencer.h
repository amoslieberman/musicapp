#pragma once

#include <oboe/Oboe.h>
#include <memory>
#include <vector>
#include <map>
#include <chrono>
#include <atomic>
#include <functional>
#include <mutex>

class OboeAudioCallback;

struct AudioNote {
    std::string pitch;
    double startTime;  // in beats
    double duration;   // in beats
};

struct AudioSample {
    std::vector<float> pcmData;
    int32_t sampleRate;
    int32_t channels;
};

class AudioSequencer {
public:
    AudioSequencer();
    ~AudioSequencer();

    // ========================================================================
    // Score & Sample Management
    // ========================================================================

    void setScore(const std::vector<AudioNote>& notes, int scoreBpm);
    void loadSample(const std::string& pitch, const std::vector<float>& pcmData, int32_t sampleRate, int32_t channels);

    // ========================================================================
    // State Machine
    // ========================================================================

    enum class State {
        IDLE,     // No score loaded
        LOADED,   // Score loaded, buffer ready, not playing
        PLAYING,  // Buffer playing
        PAUSED    // Paused, can resume
    };

    void play();      // IDLE/LOADED → PLAYING (from beat 0)
    void pause();     // PLAYING → PAUSED (saves beat position)
    void resume();    // PAUSED → PLAYING (from saved beat)
    void setBpm(int bpm);  // Change tempo (triggers re-render)
    void stop();      // Any → IDLE

    State getState() const { return state; }

    // ========================================================================
    // Callbacks
    // ========================================================================

    std::function<void(const std::string&, double)> onNoteTriggered;
    std::function<void(double)> onPositionUpdated;

    // ========================================================================
    // Utilities
    // ========================================================================

    double getElapsedSeconds() const;
    std::string getCurrentPitch() const;
    void playNote(const std::string& pitch);
    void preRenderBuffer();  // Pre-calculate all audio samples

    // ========================================================================
    // Real-Time Callback (Audio Thread)
    // ========================================================================

    oboe::DataCallbackResult onAudioReady(oboe::AudioStream* stream, void* audioData, int32_t numFrames);

private:
    // ========================================================================
    // State
    // ========================================================================

    State state = State::IDLE;
    double currentBeatPosition = 0.0;  // Position in beats (frame-independent)
    int64_t playbackFrameIndex = 0;    // Absolute frame position in pre-rendered buffer

    // ========================================================================
    // Pre-Rendered Buffer
    // ========================================================================

    float* preRenderedBuffer = nullptr;
    int preRenderedFrames = 0;
    std::mutex bufferMutex;  // Protect buffer access across threads

    void startAudioStream();

    // ========================================================================
    // Score & Samples
    // ========================================================================

    std::vector<AudioNote> scoreNotes;
    std::map<std::string, AudioSample> sampleCache;

    // ========================================================================
    // Audio Settings
    // ========================================================================

    int currentBpm = 120;
    int outputSampleRate = 44100;

    // ========================================================================
    // Audio Streams
    // ========================================================================

    std::shared_ptr<oboe::AudioStream> stream;              // Score playback
    std::unique_ptr<OboeAudioCallback> callback;

    // Live note playback
    std::shared_ptr<oboe::AudioStream> liveNoteStream;
    class LiveNoteCallback : public oboe::AudioStreamCallback {
    public:
        explicit LiveNoteCallback(AudioSequencer* seq) : sequencer(seq) {}
        oboe::DataCallbackResult onAudioReady(oboe::AudioStream* stream, void* audioData, int32_t numFrames) override;
    private:
        AudioSequencer* sequencer;
    };
    std::unique_ptr<LiveNoteCallback> liveNoteCallback;

    std::vector<float> liveNoteSample;
    int64_t liveNoteIndex = 0;
    std::mutex liveNoteMutex;
};

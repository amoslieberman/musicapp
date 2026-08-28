#include "audio_sequencer.h"
#include <android/log.h>
#include <algorithm>
#include <cmath>

#define LOG_TAG "AudioSequencer"
#define LOGI(...) __android_log_print(ANDROID_LOG_INFO, LOG_TAG, __VA_ARGS__)
#define LOGE(...) __android_log_print(ANDROID_LOG_ERROR, LOG_TAG, __VA_ARGS__)
#define LOGW(...) __android_log_print(ANDROID_LOG_WARN, LOG_TAG, __VA_ARGS__)

class OboeAudioCallback : public oboe::AudioStreamCallback {
public:
    explicit OboeAudioCallback(AudioSequencer* sequencer) : sequencer(sequencer) {}

    oboe::DataCallbackResult onAudioReady(oboe::AudioStream* stream, void* audioData, int32_t numFrames) override {
        return sequencer->onAudioReady(stream, audioData, numFrames);
    }

private:
    AudioSequencer* sequencer;
};

oboe::DataCallbackResult AudioSequencer::LiveNoteCallback::onAudioReady(oboe::AudioStream* stream, void* audioData, int32_t numFrames) {
    float* output = static_cast<float*>(audioData);
    std::fill(output, output + numFrames, 0.0f);

    std::lock_guard<std::mutex> lock(sequencer->liveNoteMutex);

    if (sequencer->liveNoteSample.empty()) {
        return oboe::DataCallbackResult::Continue;
    }

    // Play live note sample
    for (int32_t i = 0; i < numFrames; i++) {
        if (sequencer->liveNoteIndex < (int64_t)sequencer->liveNoteSample.size()) {
            output[i] = sequencer->liveNoteSample[sequencer->liveNoteIndex] * 0.8f;
            sequencer->liveNoteIndex++;
        } else {
            output[i] = 0.0f;
        }
    }

    return oboe::DataCallbackResult::Continue;
}

AudioSequencer::AudioSequencer() {
    LOGI("AudioSequencer created");
}

AudioSequencer::~AudioSequencer() {
    stop();
    if (preRenderedBuffer) {
        delete[] preRenderedBuffer;
    }
    if (stream) {
        stream->close();
    }
    if (liveNoteStream) {
        liveNoteStream->close();
    }
}

// ============================================================================
// SCORE & SAMPLE MANAGEMENT
// ============================================================================

void AudioSequencer::setScore(const std::vector<AudioNote>& notes, int bpm) {
    scoreNotes = notes;
    currentBpm = bpm;
    currentBeatPosition = 0.0;
    LOGI("Score set: %zu notes at %d BPM", notes.size(), bpm);
}

void AudioSequencer::loadSample(const std::string& pitch, const std::vector<float>& pcmData, int32_t sampleRate, int32_t channels) {
    AudioSample sample;
    sample.pcmData = pcmData;
    sample.sampleRate = sampleRate;
    sample.channels = channels;
    sampleCache[pitch] = sample;
    LOGI("Loaded sample: %s (%zu frames)", pitch.c_str(), pcmData.size());
}

// ============================================================================
// PRE-RENDERING
// ============================================================================

void AudioSequencer::preRenderBuffer() {
    std::lock_guard<std::mutex> lock(bufferMutex);

    if (preRenderedBuffer) {
        delete[] preRenderedBuffer;
    }

    if (scoreNotes.empty()) {
        LOGE("Cannot pre-render: no notes in score");
        return;
    }

    // Calculate frames per beat at current BPM
    double framesPerBeat = (60.0 / currentBpm) * outputSampleRate;

    // Calculate total buffer size based on when the last note's DURATION ends
    // (not the full sample decay, so score ends when musical content ends)
    int maxFrameNeeded = 0;
    for (const auto& note : scoreNotes) {
        int noteStartFrame = (int)(note.startTime * framesPerBeat);
        int noteDurationFrames = (int)(note.duration * framesPerBeat);
        int noteEndFrame = noteStartFrame + noteDurationFrames;
        if (noteEndFrame > maxFrameNeeded) maxFrameNeeded = noteEndFrame;
    }

    preRenderedFrames = maxFrameNeeded;
    preRenderedBuffer = new float[preRenderedFrames]{0};

    double lastNoteBeat = maxFrameNeeded / framesPerBeat;
    LOGI("Pre-rendering: %d frames (%.2fs) at %d BPM - last note ends at beat %.2f",
         preRenderedFrames, preRenderedFrames / (double)outputSampleRate, currentBpm, lastNoteBeat);

    // Mix all notes into buffer (limited to note duration)
    const int envelopeFrames = (int)(0.01 * outputSampleRate);  // 10ms fade

    for (const auto& note : scoreNotes) {
        int noteStartFrame = (int)(note.startTime * framesPerBeat);
        int noteDurationFrames = (int)(note.duration * framesPerBeat);

        if (sampleCache.count(note.pitch) == 0) {
            LOGW("Sample not found: %s", note.pitch.c_str());
            continue;
        }

        const auto& sample = sampleCache[note.pitch];

        // Mix sample only for the note duration with envelope shaping
        const float sampleGain = 0.5f;
        for (int sampleFrame = 0; sampleFrame < (int)sample.pcmData.size() && sampleFrame < noteDurationFrames; sampleFrame++) {
            int bufferFrame = noteStartFrame + sampleFrame;
            if (bufferFrame < preRenderedFrames) {
                float envelope = 1.0f;

                // Fade in (first 10ms)
                if (sampleFrame < envelopeFrames) {
                    envelope = (float)sampleFrame / envelopeFrames;
                }
                // Fade out (last 10ms)
                else if (sampleFrame > noteDurationFrames - envelopeFrames) {
                    envelope = (float)(noteDurationFrames - sampleFrame) / envelopeFrames;
                }

                preRenderedBuffer[bufferFrame] += sample.pcmData[sampleFrame] * sampleGain * envelope;
            }
        }
    }

    // Soft normalization: only scale if we're significantly over 1.0
    float maxSample = 0.0f;
    for (int i = 0; i < preRenderedFrames; i++) {
        float absVal = std::abs(preRenderedBuffer[i]);
        if (absVal > maxSample) maxSample = absVal;
    }

    LOGI("Peak level: %.2f", maxSample);
    if (maxSample > 1.5f) {
        float scale = 1.0f / maxSample;
        for (int i = 0; i < preRenderedFrames; i++) {
            preRenderedBuffer[i] *= scale;
        }
        LOGI("Hard clipping prevented: was %.2f", maxSample);
    }

    LOGI("Pre-render complete: %d frames ready", preRenderedFrames);
}

// ============================================================================
// STATE MACHINE
// ============================================================================

void AudioSequencer::play() {
    if (state == State::PLAYING) return;

    LOGI("play(): transitioning to PLAYING");
    currentBeatPosition = 0.0;
    playbackFrameIndex = 0;

    // If transitioning from IDLE or stream doesn't exist, create fresh stream
    if (!stream || state == State::IDLE) {
        if (stream) {
            LOGI("Closing existing stream for fresh start");
            stream->requestStop();
            stream->close();
            stream = nullptr;
        }
        startAudioStream();
    } else {
        // Resume from pause
        auto result = stream->requestStart();
        if (result != oboe::Result::OK) {
            LOGE("Failed to resume stream: %s, recreating", oboe::convertToText(result));
            stream->close();
            stream = nullptr;
            startAudioStream();
        }
    }

    state = State::PLAYING;
}

void AudioSequencer::pause() {
    if (state != State::PLAYING) return;

    LOGI("pause(): transitioning to PAUSED at frame %lld", playbackFrameIndex);

    if (stream) {
        stream->requestPause();
    }

    state = State::PAUSED;
}

void AudioSequencer::resume() {
    if (state != State::PAUSED) return;

    LOGI("resume(): transitioning to PLAYING");

    if (stream) {
        auto result = stream->requestStart();
        if (result != oboe::Result::OK) {
            LOGE("Failed to resume stream: %s", oboe::convertToText(result));
            return;
        }
    }

    state = State::PLAYING;
}

void AudioSequencer::setBpm(int newBpm) {
    if (newBpm == currentBpm) return;

    LOGI("setBpm(): %d → %d", currentBpm, newBpm);

    bool wasPlaying = (state == State::PLAYING);

    if (wasPlaying) {
        pause();  // Saves currentBeatPosition
    }

    currentBpm = newBpm;
    preRenderBuffer();  // Re-render with new BPM

    state = State::LOADED;
    LOGI("setBpm complete: buffer re-rendered, ready to resume or play");
}

void AudioSequencer::stop() {
    LOGI("stop(): transitioning to IDLE");

    if (stream) {
        stream->requestStop();
        stream->close();
        stream = nullptr;
    }

    currentBeatPosition = 0.0;
    playbackFrameIndex = 0;
    state = State::IDLE;
}

// ============================================================================
// AUDIO STREAM MANAGEMENT
// ============================================================================

void AudioSequencer::startAudioStream() {
    if (stream) return;

    oboe::AudioStreamBuilder builder;
    std::shared_ptr<oboe::AudioStream> streamPtr;

    callback = std::make_unique<OboeAudioCallback>(this);

    builder.setChannelCount(oboe::ChannelCount::Mono)
        ->setSampleRate(outputSampleRate)
        ->setFormat(oboe::AudioFormat::Float)
        ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
        ->setSharingMode(oboe::SharingMode::Exclusive)
        ->setCallback(callback.get());

    auto result = builder.openStream(streamPtr);
    if (result != oboe::Result::OK) {
        LOGE("Failed to create audio stream: %s", oboe::convertToText(result));
        return;
    }

    stream = streamPtr;

    result = stream->requestStart();
    if (result != oboe::Result::OK) {
        LOGE("Failed to start stream: %s", oboe::convertToText(result));
        stream->close();
        stream = nullptr;
        return;
    }

    LOGI("Audio stream started");
}

// ============================================================================
// REAL-TIME CALLBACK (Trivial - just memory access)
// ============================================================================

oboe::DataCallbackResult AudioSequencer::onAudioReady(oboe::AudioStream* stream, void* audioData, int32_t numFrames) {
    float* output = static_cast<float*>(audioData);

    if (state != State::PLAYING) {
        std::fill(output, output + numFrames, 0.0f);
        return oboe::DataCallbackResult::Continue;
    }

    std::lock_guard<std::mutex> lock(bufferMutex);

    if (!preRenderedBuffer || preRenderedFrames == 0) {
        std::fill(output, output + numFrames, 0.0f);
        return oboe::DataCallbackResult::Continue;
    }

    // Copy pre-rendered samples sequentially
    bool reachedEnd = false;
    for (int32_t i = 0; i < numFrames; i++) {
        if (playbackFrameIndex < preRenderedFrames) {
            output[i] = preRenderedBuffer[playbackFrameIndex];
            playbackFrameIndex++;
        } else {
            output[i] = 0.0f;  // End of song
            reachedEnd = true;
        }
    }

    // Mark end of playback (can't stop stream from callback)
    if (reachedEnd && state == State::PLAYING) {
        state = State::IDLE;
        playbackFrameIndex = 0;
        LOGI("Score finished");
    }

    return oboe::DataCallbackResult::Continue;
}

// ============================================================================
// UTILITY
// ============================================================================

double AudioSequencer::getElapsedSeconds() const {
    return playbackFrameIndex / (double)outputSampleRate;
}

std::string AudioSequencer::getCurrentPitch() const {
    // This is used by UI for highlighting - not critical for pre-rendered approach
    return "";
}

void AudioSequencer::playNote(const std::string& pitch) {
    if (sampleCache.count(pitch) == 0) {
        LOGE("Sample not found: %s", pitch.c_str());
        return;
    }

    std::lock_guard<std::mutex> lock(liveNoteMutex);

    const auto& sample = sampleCache[pitch];
    liveNoteSample = sample.pcmData;
    liveNoteIndex = 0;

    // Start live note stream if not already running
    if (!liveNoteStream) {
        oboe::AudioStreamBuilder builder;
        std::shared_ptr<oboe::AudioStream> streamPtr;

        liveNoteCallback = std::make_unique<LiveNoteCallback>(this);

        builder.setChannelCount(oboe::ChannelCount::Mono)
            ->setSampleRate(outputSampleRate)
            ->setFormat(oboe::AudioFormat::Float)
            ->setPerformanceMode(oboe::PerformanceMode::LowLatency)
            ->setSharingMode(oboe::SharingMode::Shared)  // Shared to mix with other apps
            ->setCallback(liveNoteCallback.get());

        auto result = builder.openStream(streamPtr);
        if (result != oboe::Result::OK) {
            LOGE("Failed to create live note stream: %s", oboe::convertToText(result));
            return;
        }

        liveNoteStream = streamPtr;

        result = liveNoteStream->requestStart();
        if (result != oboe::Result::OK) {
            LOGE("Failed to start live note stream: %s", oboe::convertToText(result));
            liveNoteStream->close();
            liveNoteStream = nullptr;
            return;
        }

        LOGI("Live note stream started");
    }

    LOGI("Playing note: %s (%zu frames)", pitch.c_str(), sample.pcmData.size());
}

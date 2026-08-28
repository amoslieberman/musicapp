package com.example.vocal_training_app

import android.util.Log

/**
 * JNI wrapper for the native Oboe-based audio sequencer.
 * Provides low-latency, real-time sample playback with precise BPM timing.
 */
class NativeAudioSequencer(private val callback: AudioSequencerCallback? = null) {

    interface AudioSequencerCallback {
        fun onNoteTriggered(pitch: String, positionSeconds: Double)
        fun onPositionUpdated(positionSeconds: Double)
    }

    init {
        // Load native library
        try {
            System.loadLibrary("audio_sequencer")
            Log.d("NativeAudioSequencer", "✅ Native library loaded")
        } catch (e: UnsatisfiedLinkError) {
            Log.e("NativeAudioSequencer", "❌ Failed to load native library: ${e.message}")
        }

        // Initialize native sequencer
        initializeNative(object : AudioSequencerCallback {
            override fun onNoteTriggered(pitch: String, positionSeconds: Double) {
                Log.d("NativeAudioSequencer", "🎹 $pitch @ ${String.format("%.3f", positionSeconds)}s")
                callback?.onNoteTriggered(pitch, positionSeconds)
            }

            override fun onPositionUpdated(positionSeconds: Double) {
                callback?.onPositionUpdated(positionSeconds)
            }
        })
    }

    fun setScore(pitches: List<String>, startTimes: DoubleArray, durations: DoubleArray, scoreBpm: Int) {
        setScore(pitches.toTypedArray(), startTimes, durations, scoreBpm)
    }

    fun setBpm(bpm: Int) {
        setBpmNative(bpm)
    }

    fun play() {
        playNative()
    }

    fun pause() {
        pauseNative()
    }

    fun resume() {
        resumeNative()
    }

    fun stop() {
        stopNative()
    }

    fun getElapsedSeconds(): Double {
        return getElapsedSecondsNative()
    }

    fun getState(): Int {
        return getStateNative()
    }

    fun loadSamplePcm(pitch: String, pcmData: FloatArray, sampleRate: Int, channels: Int) {
        loadSamplePcmNative(pitch, pcmData, sampleRate, channels)
    }

    fun playNote(pitch: String) {
        playNoteNative(pitch)
    }

    fun preRenderBuffer() {
        preRenderBufferNative()
    }

    fun release() {
        releaseNative()
    }

    // JNI methods
    private external fun initializeNative(callback: AudioSequencerCallback)
    private external fun setScore(pitches: Array<String>, startTimes: DoubleArray, durations: DoubleArray, scoreBpm: Int)
    private external fun setBpmNative(bpm: Int)
    private external fun playNative()
    private external fun pauseNative()
    private external fun resumeNative()
    private external fun stopNative()
    private external fun getElapsedSecondsNative(): Double
    private external fun getStateNative(): Int
    private external fun loadSamplePcmNative(pitch: String, pcmData: FloatArray, sampleRate: Int, channels: Int)
    private external fun playNoteNative(pitch: String)
    private external fun preRenderBufferNative()
    private external fun releaseNative()
}

package com.musicapp.sequencer

class SequencerController {
    private var nativeHandle: Long = 0

    external fun nativeCreateSequencer(): Long
    external fun nativeInitializeSequencer(handle: Long)
    external fun nativeLoadScoreJson(handle: Long, jsonScore: String)
    external fun nativePlaySequencer(handle: Long)
    external fun nativePauseSequencer(handle: Long)
    external fun nativeResumeSequencer(handle: Long)
    external fun nativeStopSequencer(handle: Long)
    external fun nativeReleaseSequencer(handle: Long)
    external fun nativeDestroySequencer(handle: Long)

    fun create() {
        nativeHandle = nativeCreateSequencer()
    }

    fun initialize() {
        if (nativeHandle != 0L) {
            nativeInitializeSequencer(nativeHandle)
        }
    }

    fun loadScore(jsonScore: String) {
        if (nativeHandle != 0L) {
            nativeLoadScoreJson(nativeHandle, jsonScore)
        }
    }

    fun play() {
        if (nativeHandle != 0L) {
            nativePlaySequencer(nativeHandle)
        }
    }

    fun pause() {
        if (nativeHandle != 0L) {
            nativePauseSequencer(nativeHandle)
        }
    }

    fun resume() {
        if (nativeHandle != 0L) {
            nativeResumeSequencer(nativeHandle)
        }
    }

    fun stop() {
        if (nativeHandle != 0L) {
            nativeStopSequencer(nativeHandle)
        }
    }

    fun release() {
        if (nativeHandle != 0L) {
            nativeReleaseSequencer(nativeHandle)
        }
    }

    fun destroy() {
        if (nativeHandle != 0L) {
            nativeDestroySequencer(nativeHandle)
            nativeHandle = 0L
        }
    }

    companion object {
        init {
            System.loadLibrary("audio_sequencer")
        }
    }
}

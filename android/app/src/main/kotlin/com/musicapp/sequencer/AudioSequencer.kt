package com.musicapp.sequencer

data class SequencerNote(
    val instrument: String,
    val timeMs: Int,
    val durationMs: Int,
    val frequencyHz: Double,
    val velocity: Double
)

data class SequencerScore(
    val version: String,
    val sampleRateHz: Int,
    val notes: List<SequencerNote>
)

class AudioSequencer {
    external fun nativeInitialize()
    external fun nativeLoadScore(scoreJson: String)
    external fun nativePlay()
    external fun nativePause()
    external fun nativeResume()
    external fun nativeStop()
    external fun nativeRelease()
    external fun nativeIsPlaying(): Boolean

    fun initialize() {
        nativeInitialize()
    }

    fun loadScore(score: SequencerScore) {
        val scoreJson = serializeScore(score)
        nativeLoadScore(scoreJson)
    }

    fun play() {
        nativePlay()
    }

    fun pause() {
        nativePause()
    }

    fun resume() {
        nativeResume()
    }

    fun stop() {
        nativeStop()
    }

    fun release() {
        nativeRelease()
    }

    fun isPlaying(): Boolean {
        return nativeIsPlaying()
    }

    private fun serializeScore(score: SequencerScore): String {
        val notesJson = score.notes.joinToString(",") { note ->
            """{
                "instrument":"${note.instrument}",
                "timeMs":${note.timeMs},
                "durationMs":${note.durationMs},
                "frequencyHz":${note.frequencyHz},
                "velocity":${note.velocity}
            }"""
        }

        return """{
            "version":"${score.version}",
            "sampleRateHz":${score.sampleRateHz},
            "notes":[$notesJson]
        }"""
    }

    companion object {
        init {
            System.loadLibrary("audio_sequencer")
        }
    }
}

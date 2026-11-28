package com.musicapp.sequencer

// Kotlin facade over the native microphone capture and pitch tracker
// (voice_capture.cpp). Call from the main thread.
class PitchCapture private constructor(private var handle: Long) {

    // Latest smoothed analysis. seq increases with each new analysis.
    // midi: smoothed pitch, fractional MIDI (69 = A4). noteMidi: the note name to show.
    // centsOff: how far above (+) or below (-) noteMidi, in cents.
    data class Reading(
        val seq: Long,
        val voiced: Boolean,
        val midi: Double,
        val noteMidi: Int,
        val centsOff: Double,
        val confidence: Double,
        val rms: Double,
        val sampleRate: Int,
    )

    companion object {
        init {
            System.loadLibrary("ae_jni")
        }

        // Returns null if the microphone could not be opened.
        fun create(): PitchCapture? {
            val h = nativeCreate()
            return if (h == 0L) null else PitchCapture(h)
        }

        @JvmStatic private external fun nativeCreate(): Long
        @JvmStatic private external fun nativeDestroy(handle: Long)
        @JvmStatic private external fun nativeStartTake(handle: Long)
        @JvmStatic private external fun nativeStopTake(handle: Long, path: String): Long
        @JvmStatic private external fun nativePoll(handle: Long): DoubleArray
    }

    fun poll(): Reading? {
        if (handle == 0L) return null
        val v = nativePoll(handle)
        return Reading(
            seq = v[0].toLong(),
            voiced = v[1] > 0.5,
            midi = v[2],
            noteMidi = v[3].toInt(),
            centsOff = v[4],
            confidence = v[5],
            rms = v[6],
            sampleRate = v[7].toInt(),
        )
    }

    // Starts keeping the raw samples for a take.
    fun startTake() {
        if (handle != 0L) nativeStartTake(handle)
    }

    // Ends the take and writes it as a WAV file. Returns the sample count, or -1 on failure.
    fun stopTake(path: String): Long =
        if (handle == 0L) -1L else nativeStopTake(handle, path)

    fun close() {
        if (handle != 0L) {
            nativeDestroy(handle)
            handle = 0L
        }
    }
}

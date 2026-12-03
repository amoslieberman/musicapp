package com.musicapp.sequencer

// Kotlin facade over the native audio engine (ae_jni). Methods are called
// from the UI thread; the engine is single-producer.
class AudioEngine private constructor(private var handle: Long) {

    enum class Waveform(val code: Int) { SINE(0), SAW(1), SQUARE(2), TRIANGLE(3) }

    companion object {
        init {
            System.loadLibrary("ae_jni")
        }

        // Returns null if the audio device could not be opened.
        fun create(): AudioEngine? {
            val h = nativeCreate()
            return if (h == 0L) null else AudioEngine(h)
        }

        @JvmStatic private external fun nativeCreate(): Long
        @JvmStatic private external fun nativeDestroy(handle: Long)
        @JvmStatic private external fun nativeAddSynth(handle: Long, waveform: Int): Int
        @JvmStatic private external fun nativeAddSampler(handle: Long): Int
        @JvmStatic private external fun nativeAddSampleZone(
            handle: Long, instrumentId: Int, rootKey: Int, pcm: ShortArray, sourceRate: Int
        ): Boolean
        @JvmStatic private external fun nativeSetPartInstrument(handle: Long, part: Int, instrumentId: Int): Boolean
        @JvmStatic private external fun nativeSetPartGain(handle: Long, part: Int, gain: Float): Boolean
        @JvmStatic private external fun nativeSetPartPan(handle: Long, part: Int, pan: Float): Boolean
        @JvmStatic private external fun nativeNoteOn(handle: Long, part: Int, key: Int, velocity: Float): Boolean
        @JvmStatic private external fun nativeNoteOff(handle: Long, part: Int, key: Int): Boolean
        @JvmStatic private external fun nativeAllNotesOff(handle: Long)
        @JvmStatic private external fun nativeSeqLoad(
            handle: Long, keys: IntArray, beats: DoubleArray, lengths: DoubleArray,
            velocities: FloatArray, part: Int
        )
        @JvmStatic private external fun nativeSeqPlay(handle: Long)
        @JvmStatic private external fun nativeSeqPause(handle: Long)
        @JvmStatic private external fun nativeSeqSetBpm(handle: Long, bpm: Double)
        @JvmStatic private external fun nativeSeqSeek(handle: Long, beat: Double)
        @JvmStatic private external fun nativeSeqTick(handle: Long)
        @JvmStatic private external fun nativeSeqIsPlaying(handle: Long): Boolean
        @JvmStatic private external fun nativeSeqPlayhead(handle: Long): Double
        @JvmStatic private external fun nativeSeqDrainNoteOns(handle: Long, part: Int): DoubleArray
    }

    fun addSynth(waveform: Waveform): Int = nativeAddSynth(handle, waveform.code)

    // Creates an empty sampler, then add zones with addSampleZone.
    fun addSampler(): Int = nativeAddSampler(handle)

    // pcm: mono 16-bit samples recorded at sampleRate.
    fun addSampleZone(instrumentId: Int, rootKey: Int, pcm: ShortArray, sampleRate: Int): Boolean =
        nativeAddSampleZone(handle, instrumentId, rootKey, pcm, sampleRate)

    fun setPartInstrument(part: Int, instrumentId: Int) = nativeSetPartInstrument(handle, part, instrumentId)
    fun setPartGain(part: Int, gain: Float) = nativeSetPartGain(handle, part, gain)
    fun setPartPan(part: Int, pan: Float) = nativeSetPartPan(handle, part, pan)

    fun noteOn(part: Int, key: Int, velocity: Float) = nativeNoteOn(handle, part, key, velocity)
    fun noteOff(part: Int, key: Int) = nativeNoteOff(handle, part, key)
    fun allNotesOff() = nativeAllNotesOff(handle)

    // ---- Sequencer. Control thread only (same thread as the calls above).

    // Replaces the score. Each note is (keys[i], beats[i], lengths[i]) on `part`.
    fun sequencerLoad(
        keys: IntArray, beats: DoubleArray, lengths: DoubleArray, velocities: FloatArray, part: Int
    ) = nativeSeqLoad(handle, keys, beats, lengths, velocities, part)
    fun sequencerPlay() = nativeSeqPlay(handle)
    fun sequencerPause() = nativeSeqPause(handle)
    fun sequencerSetBpm(bpm: Double) = nativeSeqSetBpm(handle, bpm)
    // Moves the playhead. Keeps playing if the score is playing.
    fun sequencerSeek(beat: Double) = nativeSeqSeek(handle, beat)
    fun sequencerTick() = nativeSeqTick(handle)
    fun sequencerIsPlaying(): Boolean = nativeSeqIsPlaying(handle)
    fun sequencerPlayhead(): Double = nativeSeqPlayhead(handle)

    // Returns (beat, key) pairs for note-ons on `part` since the last call.
    fun drainNoteOns(part: Int): DoubleArray = nativeSeqDrainNoteOns(handle, part)

    fun close() {
        if (handle != 0L) {
            nativeDestroy(handle)
            handle = 0L
        }
    }
}

package com.musicapp.sequencer

import android.content.Context
import android.media.MediaPlayer
import android.os.Handler
import android.os.Looper
import java.io.File

// Live pitch tracking plus one saved take. Audio comes from the native capture
// (raw microphone samples, no encoding), so the take is an uncompressed WAV.
// Only one take is kept. Call from the main thread.
class VoiceDemo(private val context: Context) {

    enum class State { NONE, RECORDING, READY, PLAYING }

    var onStateChanged: ((State) -> Unit)? = null
    var onError: ((String) -> Unit)? = null
    var onPitch: ((PitchCapture.Reading) -> Unit)? = null

    private val file = File(context.filesDir, "demo_voice.wav")
    private val handler = Handler(Looper.getMainLooper())
    private var capture: PitchCapture? = null
    private var recording = false
    private var player: MediaPlayer? = null
    private var lastSeq = -1L

    init {
        // Take from the MediaRecorder version of this page.
        File(context.filesDir, "demo_voice.m4a").delete()
    }

    val state: State
        get() = when {
            recording -> State.RECORDING
            player != null -> State.PLAYING
            file.exists() -> State.READY
            else -> State.NONE
        }

    // ---- Live pitch. The microphone is open while the voice page is showing.

    // Opens the microphone and starts pitch reports. The caller checks the permission.
    fun startListening(): Boolean {
        if (capture != null) return true
        val c = PitchCapture.create()
        if (c == null) {
            onError?.invoke("Could not open the microphone.")
            return false
        }
        capture = c
        lastSeq = -1L
        handler.post(pitchPoll)
        return true
    }

    fun stopListening() {
        handler.removeCallbacks(pitchPoll)
        stopRecording()
        capture?.close()
        capture = null
    }

    private val pitchPoll = object : Runnable {
        override fun run() {
            val c = capture ?: return
            val reading = c.poll()
            if (reading != null && reading.seq != lastSeq) {
                lastSeq = reading.seq
                onPitch?.invoke(reading)
            }
            handler.postDelayed(this, POLL_MS)
        }
    }

    // ---- Take

    // Starts a take if idle, or ends it. The caller checks the microphone permission first.
    fun toggleRecord() {
        if (recording) stopRecording() else beginRecording()
    }

    private fun beginRecording() {
        stopPlayback()
        if (!startListening()) return
        capture?.startTake()
        recording = true
        notifyState()
    }

    fun stopRecording() {
        if (!recording) return
        recording = false
        val samples = capture?.stopTake(file.absolutePath) ?: -1L
        when {
            samples < 0 -> {
                file.delete()
                onError?.invoke("Could not save the recording.")
            }
            samples < MIN_SAMPLES -> {
                file.delete()
                onError?.invoke("That was too short. Try again.")
            }
        }
        notifyState()
    }

    fun play() {
        if (state != State.READY) return
        try {
            val p = MediaPlayer()
            p.setDataSource(file.absolutePath)
            p.setOnCompletionListener { stopPlayback() }
            p.prepare()
            p.start()
            player = p
        } catch (e: Exception) {
            onError?.invoke("Could not play the recording.")
        }
        notifyState()
    }

    fun stopPlayback() {
        val p = player ?: return
        player = null
        try {
            p.stop()
        } catch (_: IllegalStateException) {
            // Already stopped.
        }
        p.release()
        notifyState()
    }

    // Stops anything in progress and deletes the take.
    fun delete() {
        stopRecording()
        stopPlayback()
        file.delete()
        notifyState()
    }

    fun release() {
        stopListening()
        player?.release()
        player = null
    }

    private fun notifyState() {
        onStateChanged?.invoke(state)
    }

    companion object {
        private const val POLL_MS = 20L
        // 0.2 seconds at 48 kHz. Shorter takes are discarded.
        private const val MIN_SAMPLES = 9600L
    }
}

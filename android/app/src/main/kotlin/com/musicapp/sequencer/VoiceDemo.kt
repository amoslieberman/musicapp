package com.musicapp.sequencer

import android.content.Context
import android.media.MediaPlayer
import android.media.MediaRecorder
import android.os.Build
import java.io.File

// Records one demo voice take to app-private storage, plays it back, and
// deletes it. Only one take is kept. Call from the main thread.
class VoiceDemo(private val context: Context) {

    enum class State { NONE, RECORDING, READY, PLAYING }

    var onStateChanged: ((State) -> Unit)? = null
    var onError: ((String) -> Unit)? = null

    private val file = File(context.filesDir, "demo_voice.m4a")
    private var recorder: MediaRecorder? = null
    private var player: MediaPlayer? = null

    val state: State
        get() = when {
            recorder != null -> State.RECORDING
            player != null -> State.PLAYING
            file.exists() -> State.READY
            else -> State.NONE
        }

    // Starts recording if idle, or stops it. The caller checks the microphone permission first.
    fun toggleRecord() {
        if (recorder != null) stopRecording() else startRecording()
    }

    private fun startRecording() {
        stopPlayback()
        val r = newRecorder()
        try {
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setAudioSamplingRate(44100)
            r.setAudioEncodingBitRate(128_000)
            r.setOutputFile(file.absolutePath)
            r.prepare()
            r.start()
            recorder = r
        } catch (e: Exception) {
            r.release()
            file.delete()
            onError?.invoke("Could not start recording.")
        }
        notifyState()
    }

    fun stopRecording() {
        val r = recorder ?: return
        recorder = null
        try {
            r.stop()
        } catch (e: RuntimeException) {
            // stop() throws if the recording is too short to contain any audio.
            file.delete()
            onError?.invoke("That was too short. Try again.")
        }
        r.release()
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
        recorder?.release()
        recorder = null
        player?.release()
        player = null
    }

    private fun notifyState() {
        onStateChanged?.invoke(state)
    }

    @Suppress("DEPRECATION")
    private fun newRecorder(): MediaRecorder =
        if (Build.VERSION.SDK_INT >= 31) MediaRecorder(context) else MediaRecorder()
}

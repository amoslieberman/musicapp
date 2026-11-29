package com.musicapp.sequencer

import android.Manifest
import android.content.pm.PackageManager
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import org.json.JSONObject
import java.nio.ByteBuffer
import java.nio.ByteOrder
import java.util.Locale

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private var engine: AudioEngine? = null
    private var synthId = -1
    private var pianoId = -1

    // Set on the main thread, read from the WebView's binder thread.
    @Volatile private var pianoReady = false

    // The engine and sequencer are single-producer, so every call runs on the
    // main thread. WebView calls arrive on a binder thread and are posted here.
    private val handler = Handler(Looper.getMainLooper())

    // Voice recording demo page.
    private lateinit var voiceDemo: VoiceDemo
    private val micPermission = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            voiceDemo.toggleRecord()
        } else {
            reportVoiceError("Microphone permission is needed to record.")
        }
    }

    // The score being played. The part is the piano if its samples are loaded.
    private var scorePart = 0
    private var scoreLength = 0.0
    private var lastState = ""

    // Ticks the sequencer while it plays. Queues notes ahead, and reports
    // note-ons and state changes to the page.
    private var tickerOn = false
    private val ticker = object : Runnable {
        override fun run() {
            val e = engine
            if (e == null) {
                tickerOn = false
                return
            }
            e.sequencerTick()
            drainHighlights(e)
            webView.evaluateJavascript(
                String.format(Locale.US, "window.onPlayhead(%.4f)", e.sequencerPlayhead()), null
            )
            val playing = e.sequencerIsPlaying()
            reportState(e, playing)
            if (playing) {
                handler.postDelayed(this, TICK_MS)
            } else {
                tickerOn = false
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        setupWebView()

        voiceDemo = VoiceDemo(this)
        voiceDemo.onStateChanged = { s ->
            webView.evaluateJavascript("window.onVoiceState('${s.name.lowercase()}')", null)
        }
        voiceDemo.onError = { msg -> reportVoiceError(msg) }
        voiceDemo.onPitch = { r ->
            webView.evaluateJavascript(
                String.format(
                    Locale.US, "window.onPitch(%s,%.3f,%d,%.2f,%.3f)",
                    r.voiced, r.midi, r.noteMidi, r.centsOff, r.confidence
                ), null
            )
        }

        engine = AudioEngine.create()
        engine?.let { e ->
            // Part 0: synthesized triangle wave, used if the piano samples are missing.
            synthId = e.addSynth(AudioEngine.Waveform.TRIANGLE)
            e.setPartInstrument(0, synthId)
            e.setPartGain(0, 0.6f)

            // Part 1: piano samples, assigned once every zone has loaded.
            pianoId = e.addSampler()
            loadPianoSamples(e, pianoId)
        }
    }

    private fun setupWebView() {
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
        }

        webView.webViewClient = WebViewClient()
        webView.webChromeClient = WebChromeClient()

        webView.addJavascriptInterface(JavaScriptInterface(), "Android")

        webView.loadUrl("file:///android_asset/index.html")
    }

    // Reads assets/piano/<midi>.pcm (16-bit mono, 48 kHz) on a background
    // thread. Each zone is handed to the main thread for the engine call.
    // If the folder is missing, the piano stays silent and synth still works.
    private fun loadPianoSamples(e: AudioEngine, samplerId: Int) {
        Thread {
            val names = try {
                assets.list("piano") ?: emptyArray()
            } catch (_: Exception) {
                emptyArray()
            }
            for (name in names) {
                val midi = name.removeSuffix(".pcm").toIntOrNull() ?: continue
                val pcm = try {
                    readPcm16("piano/$name")
                } catch (_: Exception) {
                    continue
                }
                handler.post {
                    if (engine === e) e.addSampleZone(samplerId, midi, pcm, SAMPLE_RATE)
                }
            }
            handler.post {
                if (engine === e && pianoId >= 0) {
                    e.setPartInstrument(1, samplerId)
                    e.setPartGain(1, 0.8f)
                    pianoReady = true
                }
            }
        }.start()
    }

    private fun readPcm16(path: String): ShortArray {
        val bytes = assets.open(path).use { it.readBytes() }
        val samples = ShortArray(bytes.size / 2)
        ByteBuffer.wrap(bytes).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(samples)
        return samples
    }

    // ---- Playback (main thread only)

    // Loads a score, moves to startBeat, and plays it if play is true.
    // json: {"bpm": 120, "notes": [{"key": 60, "beat": 0, "length": 0.9}, ...]}
    private fun loadScore(json: String, startBeat: Double, play: Boolean) {
        val e = engine ?: return
        val obj = JSONObject(json)
        val notes = obj.getJSONArray("notes")
        val n = notes.length()
        val keys = IntArray(n)
        val beats = DoubleArray(n)
        val lengths = DoubleArray(n)
        var end = 0.0
        for (i in 0 until n) {
            val note = notes.getJSONObject(i)
            keys[i] = note.getInt("key")
            beats[i] = note.getDouble("beat")
            lengths[i] = note.getDouble("length")
            end = maxOf(end, beats[i] + lengths[i])
        }

        scorePart = if (pianoReady) 1 else 0
        scoreLength = end
        // Load first: it pauses whatever was playing. Then set the tempo and
        // position (both cheap while stopped), then start if asked.
        e.sequencerLoad(keys, beats, lengths, scorePart)
        e.sequencerSetBpm(obj.getDouble("bpm"))
        e.sequencerSeek(startBeat)
        if (play) e.sequencerPlay()
        lastState = ""
        startTicker()
    }

    // Moves the playhead of the loaded score. Keeps playing if it was playing,
    // or starts it if play is true.
    private fun moveScore(beat: Double, play: Boolean) {
        val e = engine ?: return
        e.sequencerSeek(beat)
        if (play && !e.sequencerIsPlaying()) e.sequencerPlay()
        startTicker()  // reports the new position and state to the page
    }

    private fun togglePlay() {
        val e = engine ?: return
        if (e.sequencerIsPlaying()) {
            e.sequencerPause()
        } else {
            e.sequencerPlay()  // restarts from the beginning if the score had finished
        }
        startTicker()
    }

    private fun pausePlay() {
        engine?.sequencerPause()
    }

    // A tempo change pauses the score. Play resumes from the same beat at the new tempo.
    // The engine's own setBpm would resume by itself, so pause first.
    private fun changeTempo(bpm: Double) {
        val e = engine ?: return
        e.sequencerPause()
        e.sequencerSetBpm(bpm)
        startTicker()  // reports the paused state and playhead to the page
    }

    private fun startTicker() {
        if (!tickerOn) {
            tickerOn = true
            handler.post(ticker)
        }
    }

    // Sends each note-on to the page with the beat it sounded on.
    private fun drainHighlights(e: AudioEngine) {
        val pairs = e.drainNoteOns(scorePart)
        var i = 0
        while (i + 1 < pairs.size) {
            val beat = pairs[i]
            val key = pairs[i + 1].toInt()
            webView.evaluateJavascript(
                String.format(Locale.US, "window.onNoteOn(%.4f,%d)", beat, key), null
            )
            i += 2
        }
    }

    private fun reportState(e: AudioEngine, playing: Boolean) {
        val state = when {
            playing -> "playing"
            scoreLength > 0.0 && e.sequencerPlayhead() >= scoreLength -> "finished"
            else -> "paused"
        }
        if (state != lastState) {
            lastState = state
            webView.evaluateJavascript("window.onPlaybackState('$state')", null)
        }
    }

    // Methods the page calls as window.Android.<name>(...). They run on a
    // binder thread, so they post to the main thread.
    private inner class JavaScriptInterface {
        @JavascriptInterface
        fun playExercise(json: String) {
            handler.post { loadScore(json, 0.0, true) }
        }

        // Loads a score and starts it at beat, or only moves to beat if play is false.
        @JavascriptInterface
        fun playExerciseFrom(json: String, beat: Double, play: Boolean) {
            handler.post { loadScore(json, beat, play) }
        }

        // Moves the loaded score to beat. Plays from there if play is true.
        @JavascriptInterface
        fun seekPlayback(beat: Double, play: Boolean) {
            handler.post { moveScore(beat, play) }
        }

        @JavascriptInterface
        fun togglePlayback() {
            handler.post { togglePlay() }
        }

        @JavascriptInterface
        fun pausePlayback() {
            handler.post { pausePlay() }
        }

        @JavascriptInterface
        fun setTempo(bpm: Double) {
            handler.post { changeTempo(bpm) }
        }

        // Voice demo. Reported back through window.onVoiceState.
        // Called when the voice page opens. Starts live pitch if the microphone is allowed.
        @JavascriptInterface
        fun requestVoiceState() {
            handler.post {
                if (hasMicPermission()) {
                    voiceDemo.startListening()
                }
                voiceDemo.onStateChanged?.invoke(voiceDemo.state)
            }
        }

        @JavascriptInterface
        fun toggleRecording() {
            handler.post {
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.RECORD_AUDIO
                ) == PackageManager.PERMISSION_GRANTED
                when {
                    voiceDemo.state == VoiceDemo.State.RECORDING -> voiceDemo.stopRecording()
                    granted -> voiceDemo.toggleRecord()
                    else -> micPermission.launch(Manifest.permission.RECORD_AUDIO)
                }
            }
        }

        @JavascriptInterface
        fun playVoice() {
            handler.post { voiceDemo.play() }
        }

        @JavascriptInterface
        fun stopVoice() {
            handler.post {
                voiceDemo.stopRecording()
                voiceDemo.stopPlayback()
                voiceDemo.stopListening()
            }
        }

        @JavascriptInterface
        fun deleteVoice() {
            handler.post { voiceDemo.delete() }
        }
    }

    private fun hasMicPermission(): Boolean =
        ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED

    private fun reportVoiceError(message: String) {
        webView.evaluateJavascript("window.onVoiceError(${JSONObject.quote(message)})", null)
    }

    override fun onDestroy() {
        super.onDestroy()
        handler.removeCallbacksAndMessages(null)
        tickerOn = false
        voiceDemo.release()
        pianoReady = false
        engine?.close()
        engine = null
    }

    companion object {
        private const val SAMPLE_RATE = 48000
        private const val TICK_MS = 10L
    }
}

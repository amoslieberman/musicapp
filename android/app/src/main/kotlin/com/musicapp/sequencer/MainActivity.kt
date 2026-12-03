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
    // How many of the drum samples loaded (-1 until the loading has finished).
    @Volatile private var drumsLoaded = -1

    // The engine and sequencer are single-producer, so every call runs on the
    // main thread. WebView calls arrive on a binder thread and are posted here.
    private val handler = Handler(Looper.getMainLooper())

    // Voice recording demo page.
    private lateinit var voiceDemo: VoiceDemo
    // Set when the scale page asked for the microphone, so the answer starts pitch readings.
    private var listenAfterPermission = false

    private val micPermission = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val forPitch = listenAfterPermission
        listenAfterPermission = false
        if (granted && forPitch) {
            voiceDemo.startListening()  // the scale page asked for pitch readings
        } else if (granted) {
            voiceDemo.toggleRecord()
        } else {
            reportVoiceError(if (forPitch) "Microphone permission is needed for pitch."
                             else "Microphone permission is needed to record.")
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
                    Locale.US, "window.onPitch(%s,%.3f,%d,%.2f,%.3f,%.4f)",
                    r.voiced, r.midi, r.noteMidi, r.centsOff, r.confidence, r.rms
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
        // The drum samples download on their own thread, so the piano is not held up by the
        // network. Drums that arrive within DRUM_WAIT_MS are added to the sampler with the
        // piano, on keys below the piano's range, so a score can play both on one clock.
        val drums = java.util.concurrent.ConcurrentHashMap<Int, Wav>()
        val drumThread = Thread {
            for ((key, file) in DRUM_FILES) {
                try {
                    drums[key] = normalizePeak(parseWav(downloadBytes(DRUM_BASE + file)))
                } catch (err: Exception) {
                    android.util.Log.w("Drums", "could not load $file: $err")
                }
            }
        }
        drumThread.start()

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

            // Wait a little for the drums. Zones must be added before the sampler is assigned
            // to a part, so a drum that is later than this is left out.
            drumThread.join(DRUM_WAIT_MS)
            val loaded = drums.entries.toList()
            drumsLoaded = loaded.size
            for ((key, wav) in loaded) {
                handler.post {
                    if (engine === e) e.addSampleZone(samplerId, key, wav.pcm, wav.rate)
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

    private class Wav(val pcm: ShortArray, val rate: Int)

    // The drum recordings are very quiet (peaks at a few percent of full scale), so each one is
    // scaled up to the same peak. The velocity of each hit then sets how loud it is.
    private fun normalizePeak(w: Wav, target: Int = 20000): Wav {
        var peak = 0
        for (s in w.pcm) peak = maxOf(peak, Math.abs(s.toInt()))
        if (peak == 0) return w
        val gain = target.toDouble() / peak
        val out = ShortArray(w.pcm.size) { i ->
            Math.round(w.pcm[i].toDouble() * gain).coerceIn(-32768L, 32767L).toInt().toShort()
        }
        return Wav(out, w.rate)
    }

    // Downloads a file as bytes. Throws if it cannot be fetched.
    private fun downloadBytes(url: String): ByteArray {
        val conn = java.net.URL(url).openConnection() as java.net.HttpURLConnection
        conn.connectTimeout = 5000
        conn.readTimeout = 10000
        try {
            if (conn.responseCode != 200) throw java.io.IOException("HTTP ${conn.responseCode}")
            return conn.inputStream.use { it.readBytes() }
        } finally {
            conn.disconnect()
        }
    }

    // Reads a RIFF/WAVE file as mono 16-bit samples. Handles 16, 24 and 32-bit integer
    // and 32-bit float PCM, and any number of channels (they are averaged).
    private fun parseWav(b: ByteArray): Wav {
        val bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN)
        require(b.size > 12 && String(b, 0, 4, Charsets.US_ASCII) == "RIFF" &&
            String(b, 8, 4, Charsets.US_ASCII) == "WAVE") { "not a WAVE file" }
        var pos = 12
        var format = 1
        var channels = 0
        var rate = 0
        var bits = 0
        var dataStart = -1
        var dataLen = 0
        while (pos + 8 <= b.size) {
            val id = String(b, pos, 4, Charsets.US_ASCII)
            val len = bb.getInt(pos + 4)
            val body = pos + 8
            if (id == "fmt ") {
                format = bb.getShort(body).toInt() and 0xffff
                channels = bb.getShort(body + 2).toInt()
                rate = bb.getInt(body + 4)
                bits = bb.getShort(body + 14).toInt()
            } else if (id == "data") {
                dataStart = body
                dataLen = minOf(len, b.size - body)
                break
            }
            pos = body + len + (len and 1)
        }
        require(dataStart >= 0 && channels > 0 && rate > 0 && bits > 0) { "bad WAVE header" }

        val bytesPerSample = bits / 8
        val frames = dataLen / (bytesPerSample * channels)
        val out = ShortArray(frames)
        for (f in 0 until frames) {
            var sum = 0.0
            for (c in 0 until channels) {
                val off = dataStart + (f * channels + c) * bytesPerSample
                sum += when {
                    format == 3 && bits == 32 -> bb.getFloat(off) * 32767.0
                    bits == 16 -> bb.getShort(off).toDouble()
                    bits == 24 -> ((b[off + 2].toInt() shl 8) or (b[off + 1].toInt() and 0xff)).toDouble()
                    bits == 32 -> (bb.getInt(off) shr 16).toDouble()
                    else -> 0.0
                }
            }
            out[f] = (sum / channels).coerceIn(-32768.0, 32767.0).toInt().toShort()
        }
        return Wav(out, rate)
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
        val velocities = FloatArray(n)
        var end = 0.0
        for (i in 0 until n) {
            val note = notes.getJSONObject(i)
            keys[i] = note.getInt("key")
            beats[i] = note.getDouble("beat")
            lengths[i] = note.getDouble("length")
            velocities[i] = note.optDouble("velocity", 0.8).toFloat()
            end = maxOf(end, beats[i] + lengths[i])
        }

        scorePart = if (pianoReady) 1 else 0
        scoreLength = end
        // Load first: it pauses whatever was playing. Then set the tempo and
        // position (both cheap while stopped), then start if asked.
        e.sequencerLoad(keys, beats, lengths, velocities, scorePart)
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
        // How many of the four drum samples are loaded, or -1 while they are still loading.
        @JavascriptInterface
        fun drumKitLoaded(): Int = drumsLoaded

        // The text of a lesson file in the app's assets (lessons/...). Empty if it is missing.
        @JavascriptInterface
        fun readLesson(path: String): String {
            if (!path.startsWith("lessons/") || path.contains("..")) return ""
            return try {
                assets.open(path).bufferedReader().use { it.readText() }
            } catch (_: Exception) {
                ""
            }
        }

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

        // Opens the microphone for pitch readings during the scale, asking for permission first.
        @JavascriptInterface
        fun listenForPitch() {
            handler.post {
                val granted = ContextCompat.checkSelfPermission(
                    this@MainActivity, Manifest.permission.RECORD_AUDIO
                ) == PackageManager.PERMISSION_GRANTED
                if (granted) {
                    voiceDemo.startListening()
                } else {
                    listenAfterPermission = true
                    micPermission.launch(Manifest.permission.RECORD_AUDIO)
                }
            }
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
        private const val DRUM_WAIT_MS = 8000L

        // The GSCW drum kit used by the lessons and the drum demo. Keep in step with lesson.js (DRUM_KEYS).
        // The key each drum plays on is in the piano sampler, below the piano's range.
        private const val DRUM_BASE =
            "https://raw.githubusercontent.com/gregharvey/drum-samples/master/GSCW%20Drums%20Kit%201%20Samples/"
        private val DRUM_FILES = listOf(
            24 to "Kick-V01-Yamaha-16x16.wav",
            25 to "SNARE-V01-CustomWorks-6x13.wav",
            26 to "HHats-CL-V01-SABIAN-AAX.wav",
            27 to "Ride-V01-ROBMOR-SABIAN-22.wav",
            28 to "TOM13-V01-StarClassic-13x13.wav",
        )
    }
}

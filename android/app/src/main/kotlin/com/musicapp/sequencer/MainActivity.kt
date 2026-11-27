package com.musicapp.sequencer

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import java.nio.ByteBuffer
import java.nio.ByteOrder

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private var engine: AudioEngine? = null
    private var synthId = -1
    private var pianoId = -1

    // Set on the main thread, read from the WebView's binder thread.
    @Volatile private var pianoReady = false

    // The engine is single-producer, so every engine call runs on the main
    // thread. WebView calls arrive on a binder thread and are posted here.
    private val handler = Handler(Looper.getMainLooper())

    // C major triad.
    private val chord = intArrayOf(60, 64, 67)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        setupWebView()

        engine = AudioEngine.create()
        engine?.let { e ->
            // Part 0: synthesized triangle wave.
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

    // Plays the chord on the given part and releases it after 1.5 seconds.
    private fun playChord(part: Int) {
        handler.post {
            val e = engine ?: return@post
            for (key in chord) e.noteOn(part, key, 0.8f)
            handler.postDelayed({
                if (engine === e) for (key in chord) e.noteOff(part, key)
            }, 1500L)
        }
    }

    private inner class JavaScriptInterface {
        // Piano if its samples have loaded, otherwise the synth.
        fun play() = playChord(if (pianoReady) 1 else 0)

        // Always the synth.
        fun playSynth() = playChord(0)
    }

    override fun onDestroy() {
        super.onDestroy()
        pianoReady = false
        engine?.close()
        engine = null
    }

    companion object {
        private const val SAMPLE_RATE = 48000
    }
}

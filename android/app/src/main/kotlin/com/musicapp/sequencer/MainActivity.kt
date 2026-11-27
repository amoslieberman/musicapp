package com.musicapp.sequencer

import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private var engine: AudioEngine? = null
    private var padId = -1
    private val handler = Handler(Looper.getMainLooper())

    // C major triad, played as a chord on part 0.
    private val chord = intArrayOf(60, 64, 67)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        setupWebView()

        engine = AudioEngine.create()
        engine?.let { e ->
            padId = e.addSynth(AudioEngine.Waveform.TRIANGLE)
            e.setPartInstrument(0, padId)
            e.setPartGain(0, 0.6f)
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

    private inner class JavaScriptInterface {
        // Plays the chord and releases it after 1.5 seconds.
        fun play() {
            val e = engine ?: return
            for (key in chord) e.noteOn(0, key, 0.8f)
            handler.postDelayed({
                for (key in chord) e.noteOff(0, key)
            }, 1500L)
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        engine?.close()
        engine = null
    }
}

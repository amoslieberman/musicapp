package com.musicapp.sequencer

import android.os.Bundle
import android.webkit.WebChromeClient
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var sequencer: SequencerController

    private val majorScaleJson = """{
        "version": "1.0",
        "sampleRateHz": 48000,
        "notes": [
            {"timeMs": 0, "durationMs": 500, "frequencyHz": 261.63, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 500, "durationMs": 500, "frequencyHz": 293.66, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 1000, "durationMs": 500, "frequencyHz": 329.63, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 1500, "durationMs": 500, "frequencyHz": 349.23, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 2000, "durationMs": 500, "frequencyHz": 392.0, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 2500, "durationMs": 500, "frequencyHz": 440.0, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 3000, "durationMs": 500, "frequencyHz": 493.88, "velocity": 0.8, "fadeOutMs": 50},
            {"timeMs": 3500, "durationMs": 500, "frequencyHz": 523.25, "velocity": 0.8, "fadeOutMs": 50}
        ]
    }"""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        setupWebView()

        sequencer = SequencerController()
        try {
            sequencer.create()
            sequencer.initialize()
            sequencer.loadScore(majorScaleJson)
        } catch (e: Exception) {
            e.printStackTrace()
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
        fun play() {
            sequencer.play()
        }

        fun pause() {
            sequencer.pause()
        }

        fun resume() {
            sequencer.resume()
        }

        fun stop() {
            sequencer.stop()
        }
    }

    override fun onDestroy() {
        super.onDestroy()
        sequencer.release()
        sequencer.destroy()
    }
}

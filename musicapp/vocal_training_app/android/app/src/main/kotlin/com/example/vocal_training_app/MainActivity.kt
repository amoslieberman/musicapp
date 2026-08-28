package com.example.vocal_training_app

import android.content.Context
import android.media.AudioManager
import android.os.Handler
import android.os.Looper
import androidx.annotation.NonNull
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity: FlutterActivity() {
    private val CHANNEL = "com.example.vocal_training_app/audio"
    private lateinit var sequencer: NativeAudioSequencer
    private lateinit var methodChannel: MethodChannel

    override fun configureFlutterEngine(@NonNull flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)

        try {
            // Request audio focus
            val audioManager = getSystemService(Context.AUDIO_SERVICE) as AudioManager
            audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN)

            methodChannel = MethodChannel(flutterEngine.dartExecutor.binaryMessenger, CHANNEL)

            // Create native sequencer with callbacks
            sequencer = NativeAudioSequencer(object : NativeAudioSequencer.AudioSequencerCallback {
            override fun onNoteTriggered(pitch: String, positionSeconds: Double) {
                // Native Oboe handles sample playback - just update UI
                Handler(Looper.getMainLooper()).post {
                    methodChannel.invokeMethod(
                        "onNoteTriggered",
                        mapOf("pitch" to pitch, "position" to positionSeconds)
                    )
                }
            }

            override fun onPositionUpdated(positionSeconds: Double) {
                Handler(Looper.getMainLooper()).post {
                    methodChannel.invokeMethod(
                        "onPositionUpdated",
                        mapOf("position" to positionSeconds)
                    )
                }
            }
        })

        methodChannel.setMethodCallHandler { call, result ->
            when (call.method) {
                "initialize" -> {
                    result.success(null)
                }

                "setScore" -> {
                    val notes = (call.argument("notes") as? List<*>)?.map { noteMap ->
                        val n = noteMap as Map<*, *>
                        Triple(
                            n["pitch"] as? String ?: "",
                            ((n["startTime"] as? Number)?.toDouble()) ?: 0.0,
                            ((n["duration"] as? Number)?.toDouble()) ?: 0.0
                        )
                    } ?: emptyList()
                    val scoreBpm = (call.argument("scoreBpm") as? Int) ?: 120

                    val pitches = notes.map { it.first }.toTypedArray()
                    val startTimes = notes.map { it.second }.toDoubleArray()
                    val durations = notes.map { it.third }.toDoubleArray()

                    sequencer.setScore(pitches.toList(), startTimes, durations, scoreBpm)
                    result.success(null)
                }

                "setBpm" -> {
                    val bpm = (call.argument("bpm") as? Int) ?: 120
                    sequencer.setBpm(bpm)
                    result.success(null)
                }

                "play" -> {
                    sequencer.play()
                    result.success(null)
                }

                "pause" -> {
                    sequencer.pause()
                    result.success(null)
                }

                "resume" -> {
                    sequencer.resume()
                    result.success(null)
                }

                "stop" -> {
                    sequencer.stop()
                    result.success(null)
                }

                "getElapsedSeconds" -> {
                    result.success(sequencer.getElapsedSeconds())
                }

                "getState" -> {
                    result.success(sequencer.getState())
                }

                "loadSamplePcm" -> {
                    val pitch = call.argument<String>("pitch") ?: ""
                    val pcmData = call.argument<FloatArray>("pcmData")
                    val sampleRate = (call.argument("sampleRate") as? Int) ?: 44100
                    val channels = (call.argument("channels") as? Int) ?: 1

                    if (pcmData != null) {
                        try {
                            sequencer.loadSamplePcm(pitch, pcmData, sampleRate, channels)
                            result.success(null)
                        } catch (e: Exception) {
                            result.error("LOAD_ERROR", "Failed to load PCM sample $pitch: ${e.message}", null)
                        }
                    } else {
                        result.error("LOAD_ERROR", "No PCM data provided for $pitch", null)
                    }
                }

                "playNote" -> {
                    val pitch = call.argument<String>("pitch") ?: ""
                    sequencer.playNote(pitch)
                    result.success(null)
                }

                "preRenderBuffer" -> {
                    sequencer.preRenderBuffer()
                    result.success(null)
                }

                else -> result.notImplemented()
            }
        }
        } catch (e: Exception) {
            e.printStackTrace()
            throw RuntimeException("Failed to initialize audio sequencer: ${e.message}", e)
        }
    }

    override fun onDestroy() {
        try {
            sequencer.release()
        } catch (e: Exception) {
            e.printStackTrace()
        }
        super.onDestroy()
    }
}

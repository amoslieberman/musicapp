import 'package:flutter/services.dart';
import 'dart:typed_data';
import '../../models/score.dart';

typedef NoteTriggeredCallback = void Function(String pitch, double positionSeconds);
typedef PositionUpdatedCallback = void Function(double positionSeconds);

/// High-performance native audio sequencer using Oboe low-latency audio.
/// Provides microsecond-level timing precision with native PCM sample mixing.
class NativeAudioSequencer {
  static const platform = MethodChannel('com.example.vocal_training_app/audio');

  NoteTriggeredCallback? _onNoteTriggered;
  PositionUpdatedCallback? _onPositionUpdated;

  NativeAudioSequencer() {
    platform.setMethodCallHandler(_handleMethodCall);
  }

  Future<void> initialize() async {
    try {
      await platform.invokeMethod('initialize');
      print('✅ Native audio sequencer initialized');
    } catch (e) {
      print('❌ Failed to initialize sequencer: $e');
    }
  }

  void setCallbacks(
    NoteTriggeredCallback onNoteTriggered,
    PositionUpdatedCallback onPositionUpdated,
  ) {
    _onNoteTriggered = onNoteTriggered;
    _onPositionUpdated = onPositionUpdated;
  }

  Future<void> setScore(Score score, int playbackBpm) async {
    try {
      final notes = score.notes.map((note) {
        return {
          'pitch': note.pitch,
          'startTime': note.startTime,
          'duration': note.duration,
        };
      }).toList();

      await platform.invokeMethod('setScore', {
        'notes': notes,
        'scoreBpm': score.tempo,
        'playbackBpm': playbackBpm,
      });

      print('✅ Score loaded: ${score.title}');
    } catch (e) {
      print('❌ Failed to set score: $e');
    }
  }

  Future<void> setBpm(int bpm) async {
    try {
      await platform.invokeMethod('setBpm', {'bpm': bpm});
      print('🎵 BPM changed to $bpm');
    } catch (e) {
      print('❌ Failed to set BPM: $e');
    }
  }

  Future<void> play() async {
    try {
      await platform.invokeMethod('play');
      print('▶️ Playback started');
    } catch (e) {
      print('❌ Failed to start playback: $e');
    }
  }

  Future<void> playCountIn() async {
    try {
      await platform.invokeMethod('playCountIn');
      print('🎵 Count-in started');
    } catch (e) {
      print('❌ Failed to start count-in: $e');
    }
  }

  Future<void> pause() async {
    try {
      await platform.invokeMethod('pause');
      print('⏸️ Playback paused');
    } catch (e) {
      print('❌ Failed to pause playback: $e');
    }
  }

  Future<void> resume() async {
    try {
      await platform.invokeMethod('resume');
      print('▶️ Playback resumed');
    } catch (e) {
      print('❌ Failed to resume playback: $e');
    }
  }

  Future<void> stop() async {
    try {
      await platform.invokeMethod('stop');
      print('⏹️ Playback stopped');
    } catch (e) {
      print('❌ Failed to stop playback: $e');
    }
  }

  Future<void> loadSample(String pitch, String assetPath) async {
    try {
      await platform.invokeMethod('loadSample', {
        'pitch': pitch,
        'assetPath': assetPath,
      });
    } catch (e) {
      print('⚠️ Failed to load sample $pitch: $e');
    }
  }

  Future<void> loadSampleBytes(String pitch, List<int> audioBytes) async {
    try {
      await platform.invokeMethod('loadSampleBytes', {
        'pitch': pitch,
        'bytes': audioBytes,
      });
    } catch (e) {
      print('⚠️ Failed to load sample bytes $pitch: $e');
    }
  }

  Future<void> loadSamplePcm(String pitch, Float32List pcmData, int sampleRate, int channels) async {
    try {
      await platform.invokeMethod('loadSamplePcm', {
        'pitch': pitch,
        'pcmData': pcmData,
        'sampleRate': sampleRate,
        'channels': channels,
      });
    } catch (e) {
      print('⚠️ Failed to load PCM sample $pitch: $e');
    }
  }

  Future<double> getElapsedSeconds() async {
    try {
      final result = await platform.invokeMethod('getElapsedSeconds');
      return (result as num).toDouble();
    } catch (e) {
      print('❌ Failed to get elapsed seconds: $e');
      return 0.0;
    }
  }

  Future<int> getState() async {
    try {
      final result = await platform.invokeMethod('getState');
      return result as int;
    } catch (e) {
      print('❌ Failed to get state: $e');
      return 0;  // IDLE
    }
  }

  Future<void> playNote(String pitch) async {
    try {
      await platform.invokeMethod('playNote', {'pitch': pitch});
    } catch (e) {
      print('❌ Failed to play note $pitch: $e');
    }
  }

  Future<void> preRenderBuffer() async {
    try {
      await platform.invokeMethod('preRenderBuffer');
      print('✅ Buffer pre-rendered');
    } catch (e) {
      print('❌ Failed to pre-render buffer: $e');
    }
  }

  Future<dynamic> _handleMethodCall(MethodCall call) async {
    switch (call.method) {
      case 'onNoteTriggered':
        final pitch = call.arguments['pitch'] as String;
        final position = (call.arguments['position'] as num).toDouble();
        _onNoteTriggered?.call(pitch, position);
        break;

      case 'onPositionUpdated':
        final position = (call.arguments['position'] as num).toDouble();
        _onPositionUpdated?.call(position);
        break;
    }
  }

  void dispose() {
    // Cleanup if needed
  }
}

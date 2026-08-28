import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:typed_data';
import 'dart:math' as Math;
import '../../services/audio/count_in_player.dart';
import '../../services/audio/native_audio_sequencer.dart';

class CountInProvider extends ChangeNotifier {
  final CountInPlayer _player = CountInPlayer(
    onBeatChanged: (beat) {},
    onComplete: () {},
  );
  final NativeAudioSequencer _sequencer = NativeAudioSequencer();

  int _currentBeat = 0;
  bool _isPlaying = false;
  bool _soundLoaded = false;

  int get currentBeat => _currentBeat;
  bool get isPlaying => _isPlaying;

  Future<void> startCountIn(int bpm) async {
    _isPlaying = true;
    _currentBeat = 0;
    notifyListeners();

    // Load click sound if not already loaded
    if (!_soundLoaded) {
      await _loadClickSound();
    }

    _player.onBeatChanged = (beat) {
      _currentBeat = beat;
      if (beat < 4) {
        _playClick();
      }
      notifyListeners();
    };

    _player.onComplete = () {
      _isPlaying = false;
      _currentBeat = 0;
      notifyListeners();
    };

    await _player.start(bpm);
  }

  Future<void> _loadClickSound() async {
    try {
      // Synthesize click (1000 Hz sine wave, 100ms)
      const int sampleRate = 44100;
      const double duration = 0.1;
      final int numSamples = (sampleRate * duration).toInt();
      final pcmData = Float32List(numSamples);

      for (int i = 0; i < numSamples; i++) {
        final double t = i / sampleRate;
        final double phase = 2.0 * 3.14159265359 * 1000.0 * t;
        pcmData[i] = (0.5 * Math.sin(phase)).toDouble();
      }

      await _sequencer.loadSamplePcm('click', pcmData, 44100, 1);
      _soundLoaded = true;
    } catch (e) {
      print('Failed to load click sound: $e');
    }
  }

  void _playClick() {
    try {
      _sequencer.playNote('click');
    } catch (e) {
      print('Failed to play click: $e');
    }
  }

  void stop() {
    _player.stop();
    _isPlaying = false;
    _currentBeat = 0;
    notifyListeners();
  }
}

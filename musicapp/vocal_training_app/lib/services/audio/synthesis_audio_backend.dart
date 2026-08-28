import 'dart:typed_data';
import 'package:audioplayers/audioplayers.dart';
import '../../models/audio_event.dart';
import '../../utils/pitch_utils.dart';
import 'audio_backend.dart';

/// Audio backend that synthesizes sine wave tones
class SynthesisAudioBackend implements AudioBackend {
  final AudioPlayer _audioPlayer = AudioPlayer();
  final Map<String, AudioPlayer> _activePlayers = {};

  @override
  Future<void> initialize() async {
    print('🔊 SynthesisAudioBackend initialized (sine wave synthesis)');
  }

  @override
  Future<void> playNote({
    required String pitch,
    required double velocity,
    required Duration duration,
  }) async {
    try {
      // Get frequency for pitch
      final freq = PitchUtilsSimple.noteToFrequency(pitch);
      final volume = velocity.clamp(0.0, 1.0);

      print('🎵 Play note: $pitch (${freq.toStringAsFixed(2)} Hz) @ vol=${volume.toStringAsFixed(2)} for ${duration.inMilliseconds}ms');

      // Generate sine wave audio
      final audioData = _generateSineWave(
        frequency: freq,
        duration: duration,
        volume: volume,
      );

      // Create player for this note
      final player = AudioPlayer();
      _activePlayers[pitch] = player;

      // Play the audio
      await player.play(BytesSource(audioData));

      // Auto-stop after duration
      await Future.delayed(duration);
      await player.stop();
      _activePlayers.remove(pitch);
    } catch (e) {
      print('❌ Error playing note $pitch: $e');
    }
  }

  @override
  Future<void> stopNote({required String pitch}) async {
    try {
      if (_activePlayers.containsKey(pitch)) {
        await _activePlayers[pitch]!.stop();
        _activePlayers.remove(pitch);
        print('🔇 Stop note: $pitch');
      }
    } catch (e) {
      print('❌ Error stopping note: $e');
    }
  }

  @override
  Future<void> stopAll() async {
    for (final player in _activePlayers.values) {
      await player.stop();
    }
    _activePlayers.clear();
    print('🔇 Stop all notes');
  }

  @override
  Future<void> dispose() async {
    await stopAll();
    await _audioPlayer.dispose();
    print('🔊 SynthesisAudioBackend disposed');
  }

  /// Generate sine wave audio data (PCM format)
  Uint8List _generateSineWave({
    required double frequency,
    required Duration duration,
    required double volume,
  }) {
    const int sampleRate = 44100; // 44.1 kHz
    final int numSamples = (sampleRate * duration.inMilliseconds / 1000).toInt();

    // Create 16-bit PCM audio data
    final data = ByteData(numSamples * 2); // 2 bytes per sample

    final tau = 2 * 3.14159265359; // 2π
    final phaseIncrement = frequency / sampleRate;
    double phase = 0.0;

    for (int i = 0; i < numSamples; i++) {
      // Generate sine wave sample
      final sample = (sin(phase * tau) * volume * 32767).toInt();

      // Write as 16-bit little-endian
      data.setInt16(i * 2, sample, Endian.little);

      // Update phase
      phase += phaseIncrement;
      if (phase >= 1.0) {
        phase -= 1.0;
      }
    }

    return data.buffer.asUint8List();
  }
}

// Simple sine approximation (no math library needed)
double sin(double x) {
  // Normalize to -π to π
  x = x % (2 * 3.14159265359);
  if (x > 3.14159265359) {
    x = 2 * 3.14159265359 - x;
  }

  // Sine approximation using Taylor series
  final x2 = x * x;
  return x * (1.0 - x2 / 6.0 + x2 * x2 / 120.0 - x2 * x2 * x2 / 5040.0);
}

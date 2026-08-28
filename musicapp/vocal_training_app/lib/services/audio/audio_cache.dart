import 'dart:typed_data';
import '../../utils/pitch_utils.dart';
import 'wav_generator.dart';

/// Cache for pre-generated WAV audio data
class AudioCache {
  static final AudioCache _instance = AudioCache._internal();
  final Map<String, Uint8List> _cache = {};

  AudioCache._internal();

  factory AudioCache() {
    return _instance;
  }

  /// Pre-generate and cache all notes from C3 to C5
  Future<void> preGenerateNotes({
    required Duration duration,
    required double volume,
  }) async {
    final notes = [
      'C3', 'C#3', 'D3', 'D#3', 'E3', 'F3', 'F#3', 'G3', 'G#3', 'A3', 'A#3', 'B3',
      'C4', 'C#4', 'D4', 'D#4', 'E4', 'F4', 'F#4', 'G4', 'G#4', 'A4', 'A#4', 'B4',
      'C5',
    ];

    print('🔄 Pre-generating ${notes.length} audio notes...');

    for (final pitch in notes) {
      final freq = PitchUtilsSimple.noteToFrequency(pitch);
      final wavBytes = WavGenerator.generateWavBytes(
        frequency: freq,
        duration: duration,
        volume: volume,
      );
      _cache[pitch] = wavBytes;
    }

    print('✓ Pre-generated ${_cache.length} notes');
  }

  /// Get cached WAV data for a note
  Uint8List? getWavData(String pitch) {
    return _cache[pitch];
  }

  /// Clear cache
  void clear() {
    _cache.clear();
  }

  int get cachedCount => _cache.length;
}

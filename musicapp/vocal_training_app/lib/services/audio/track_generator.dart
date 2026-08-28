import 'dart:typed_data';
import '../../models/score.dart';
import '../../utils/pitch_utils.dart';

/// Generates a complete audio track from a score
class TrackGenerator {
  static const int sampleRate = 44100;

  /// Generate complete WAV track from score
  static Uint8List generateTrack(Score score, double volume) {
    // Use very conservative volume (0.3 = 30%) to avoid clipping
    volume = 0.3;
    final samples = <int>[];
    double currentTime = 0.0;

    // Generate audio for each note
    for (final note in score.notes) {
      // Add silence if there's a gap
      if (note.startTime > currentTime) {
        final gapSamples = ((note.startTime - currentTime) * sampleRate).toInt();
        samples.addAll(List<int>.filled(gapSamples, 0));
        currentTime = note.startTime;
      }

      // Generate note samples
      final freq = PitchUtilsSimple.noteToFrequency(note.pitch);
      final noteSamples = _generateNoteSamples(
        frequency: freq,
        duration: note.duration,
        volume: volume * note.velocity,
      );

      samples.addAll(noteSamples);
      currentTime += note.duration;
    }

    // Convert to bytes
    final audioData = ByteData(samples.length * 2);
    for (int i = 0; i < samples.length; i++) {
      audioData.setInt16(i * 2, samples[i], Endian.little);
    }

    // Create WAV header
    final header = _createWavHeader(audioData.lengthInBytes, sampleRate);
    final wavBytes = ByteData(header.length + audioData.lengthInBytes);

    wavBytes.buffer.asUint8List().setRange(0, header.length, header);
    wavBytes.buffer.asUint8List().setRange(
      header.length,
      header.length + audioData.lengthInBytes,
      audioData.buffer.asUint8List(),
    );

    print('🎵 Generated track: ${(wavBytes.lengthInBytes / 1024).toStringAsFixed(1)} KB');
    return wavBytes.buffer.asUint8List();
  }

  static List<int> _generateNoteSamples({
    required double frequency,
    required double duration,
    required double volume,
  }) {
    final numSamples = (sampleRate * duration).toInt();
    final samples = <int>[];

    final tau = 2.0 * 3.14159265359;
    final phaseIncrement = frequency / sampleRate;
    double phase = 0.0;

    // Add fade-in (10ms)
    final fadeInSamples = (sampleRate * 0.01).toInt();
    for (int i = 0; i < fadeInSamples && i < numSamples; i++) {
      final fadeIn = i / fadeInSamples;
      final sample = (sin(phase * tau) * volume * fadeIn * 32767.0).toInt();
      samples.add(sample.clamp(-32768, 32767));
      phase += phaseIncrement;
    }

    // Stable middle
    for (int i = fadeInSamples; i < numSamples - fadeInSamples; i++) {
      final sample = (sin(phase * tau) * volume * 32767.0).toInt();
      samples.add(sample.clamp(-32768, 32767));
      phase += phaseIncrement;
    }

    // Add fade-out (10ms)
    for (int i = numSamples - fadeInSamples; i < numSamples; i++) {
      final fadeOut = 1.0 - ((i - (numSamples - fadeInSamples)) / fadeInSamples);
      final sample = (sin(phase * tau) * volume * fadeOut * 32767.0).toInt();
      samples.add(sample.clamp(-32768, 32767));
      phase += phaseIncrement;
    }

    return samples;
  }

  static Uint8List _createWavHeader(int audioDataSize, int sampleRate) {
    final header = ByteData(44);
    int offset = 0;

    _writeString(header, offset, 'RIFF');
    offset += 4;
    header.setUint32(offset, audioDataSize + 36, Endian.little);
    offset += 4;
    _writeString(header, offset, 'WAVE');
    offset += 4;

    _writeString(header, offset, 'fmt ');
    offset += 4;
    header.setUint32(offset, 16, Endian.little);
    offset += 4;
    header.setUint16(offset, 1, Endian.little);
    offset += 2;
    header.setUint16(offset, 1, Endian.little);
    offset += 2;
    header.setUint32(offset, sampleRate, Endian.little);
    offset += 4;
    header.setUint32(offset, sampleRate * 2, Endian.little);
    offset += 4;
    header.setUint16(offset, 2, Endian.little);
    offset += 2;
    header.setUint16(offset, 16, Endian.little);
    offset += 2;

    _writeString(header, offset, 'data');
    offset += 4;
    header.setUint32(offset, audioDataSize, Endian.little);

    return header.buffer.asUint8List();
  }

  static void _writeString(ByteData data, int offset, String text) {
    for (int i = 0; i < text.length; i++) {
      data.setUint8(offset + i, text.codeUnitAt(i));
    }
  }

  static double sin(double x) {
    x = x % (2 * 3.14159265359);
    if (x > 3.14159265359) x = 2 * 3.14159265359 - x;
    final x2 = x * x;
    return x * (1.0 - x2 / 6.0 + x2 * x2 / 120.0 - x2 * x2 * x2 / 5040.0);
  }
}

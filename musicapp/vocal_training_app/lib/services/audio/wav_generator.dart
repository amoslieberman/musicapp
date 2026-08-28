import 'dart:typed_data';

/// Generates WAV audio files (as byte data) for sine wave tones
class WavGenerator {
  static const int sampleRate = 44100;

  /// Generate WAV file bytes for a sine wave tone
  static Uint8List generateWavBytes({
    required double frequency,
    required Duration duration,
    required double volume,
  }) {
    final numSamples = (sampleRate * duration.inMilliseconds / 1000).toInt();
    final audioData = ByteData(numSamples * 2); // 16-bit samples

    final tau = 2.0 * 3.14159265359;
    final phaseIncrement = frequency / sampleRate;
    double phase = 0.0;

    for (int i = 0; i < numSamples; i++) {
      final sample = (sin(phase * tau) * volume * 32767.0).toInt();
      audioData.setInt16(i * 2, sample.clamp(-32768, 32767), Endian.little);
      phase += phaseIncrement;
      if (phase >= 1.0) phase -= 1.0;
    }

    // Create WAV header
    final wavHeader = _createWavHeader(numSamples * 2, sampleRate);
    final wavBytes = ByteData(wavHeader.length + audioData.lengthInBytes);

    // Copy header
    wavBytes.buffer.asUint8List().setRange(0, wavHeader.length, wavHeader);

    // Copy audio data
    wavBytes.buffer.asUint8List().setRange(
      wavHeader.length,
      wavHeader.length + audioData.lengthInBytes,
      audioData.buffer.asUint8List(),
    );

    return wavBytes.buffer.asUint8List();
  }

  /// Create WAV file header (44 bytes)
  static Uint8List _createWavHeader(int audioDataSize, int sampleRate) {
    final header = ByteData(44);
    int offset = 0;

    // RIFF chunk descriptor
    _writeString(header, offset, 'RIFF');
    offset += 4;
    header.setUint32(offset, audioDataSize + 36, Endian.little);
    offset += 4;
    _writeString(header, offset, 'WAVE');
    offset += 4;

    // fmt sub-chunk
    _writeString(header, offset, 'fmt ');
    offset += 4;
    header.setUint32(offset, 16, Endian.little); // Subchunk1Size
    offset += 4;
    header.setUint16(offset, 1, Endian.little); // AudioFormat (1 = PCM)
    offset += 2;
    header.setUint16(offset, 1, Endian.little); // NumChannels (1 = mono)
    offset += 2;
    header.setUint32(offset, sampleRate, Endian.little); // SampleRate
    offset += 4;
    header.setUint32(
      offset,
      sampleRate * 2,
      Endian.little,
    ); // ByteRate
    offset += 4;
    header.setUint16(offset, 2, Endian.little); // BlockAlign
    offset += 2;
    header.setUint16(offset, 16, Endian.little); // BitsPerSample
    offset += 2;

    // data sub-chunk
    _writeString(header, offset, 'data');
    offset += 4;
    header.setUint32(offset, audioDataSize, Endian.little); // Subchunk2Size

    return header.buffer.asUint8List();
  }

  static void _writeString(ByteData data, int offset, String text) {
    for (int i = 0; i < text.length; i++) {
      data.setUint8(offset + i, text.codeUnitAt(i));
    }
  }

  static double sin(double x) {
    // Sine approximation
    x = x % (2 * 3.14159265359);
    if (x > 3.14159265359) x = 2 * 3.14159265359 - x;
    final x2 = x * x;
    return x * (1.0 - x2 / 6.0 + x2 * x2 / 120.0 - x2 * x2 * x2 / 5040.0);
  }
}

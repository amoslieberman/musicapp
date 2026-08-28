import 'dart:typed_data';

/// Decodes WAV files to PCM float32 data
class WavDecoder {
  static Future<Float32List> decode(ByteData data) async {
    final bytes = data.buffer.asUint8List();

    // Parse WAV header
    int pos = 0;

    // RIFF header
    if (String.fromCharCodes(bytes.sublist(0, 4)) != 'RIFF') {
      throw Exception('Invalid WAV file: missing RIFF header');
    }
    pos += 8; // Skip RIFF size

    // WAVE format
    if (String.fromCharCodes(bytes.sublist(8, 12)) != 'WAVE') {
      throw Exception('Invalid WAV file: missing WAVE format');
    }
    pos += 4;

    // Find fmt chunk
    int sampleRate = 0;
    int channels = 0;
    int bitsPerSample = 0;

    while (pos < bytes.length) {
      final chunkId = String.fromCharCodes(bytes.sublist(pos, pos + 4));
      pos += 4;
      final chunkSize = ByteData.view(bytes.buffer, pos, 4).getUint32(0, Endian.little);
      pos += 4;

      if (chunkId == 'fmt ') {
        sampleRate = ByteData.view(bytes.buffer, pos + 4, 4).getUint32(0, Endian.little);
        channels = ByteData.view(bytes.buffer, pos + 2, 2).getUint16(0, Endian.little);
        bitsPerSample = ByteData.view(bytes.buffer, pos + 14, 2).getUint16(0, Endian.little);
        pos += chunkSize;
      } else if (chunkId == 'data') {
        // Found audio data
        final audioBytes = bytes.sublist(pos, pos + chunkSize);
        pos += chunkSize;

        // Convert to float32
        if (bitsPerSample == 16) {
          return _int16ToFloat32(audioBytes, channels);
        } else if (bitsPerSample == 24) {
          return _int24ToFloat32(audioBytes, channels);
        } else {
          throw Exception('Unsupported bit depth: $bitsPerSample');
        }
      } else {
        pos += chunkSize;
      }
    }

    throw Exception('No audio data found in WAV file');
  }

  static Float32List _int16ToFloat32(Uint8List bytes, int channels) {
    final float32 = Float32List(bytes.length ~/ 2);
    for (int i = 0; i < float32.length; i++) {
      final int16 = ByteData.view(bytes.buffer, i * 2, 2).getInt16(0, Endian.little);
      float32[i] = int16 / 32768.0; // Convert to -1.0 to 1.0 range
    }
    return float32;
  }

  static Float32List _int24ToFloat32(Uint8List bytes, int channels) {
    final float32 = Float32List((bytes.length ~/ 3));
    for (int i = 0; i < float32.length; i++) {
      final offset = i * 3;
      int int24 = bytes[offset] | (bytes[offset + 1] << 8) | (bytes[offset + 2] << 16);
      if (int24 > 8388607) int24 -= 16777216;
      float32[i] = int24 / 8388608.0;
    }
    return float32;
  }
}

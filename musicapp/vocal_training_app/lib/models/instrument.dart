enum SynthesizerType {
  sineWave,
  piano,
  flute,
  violin,
  voiceHumm,
}

extension SynthesizerTypeExtension on SynthesizerType {
  String get jsonValue {
    switch (this) {
      case SynthesizerType.sineWave:
        return 'sine_wave';
      case SynthesizerType.piano:
        return 'piano';
      case SynthesizerType.flute:
        return 'flute';
      case SynthesizerType.violin:
        return 'violin';
      case SynthesizerType.voiceHumm:
        return 'voice_humm';
    }
  }

  static SynthesizerType fromJson(String value) {
    switch (value) {
      case 'sine_wave':
        return SynthesizerType.sineWave;
      case 'piano':
        return SynthesizerType.piano;
      case 'flute':
        return SynthesizerType.flute;
      case 'violin':
        return SynthesizerType.violin;
      case 'voice_humm':
        return SynthesizerType.voiceHumm;
      default:
        return SynthesizerType.sineWave;
    }
  }
}

class Instrument {
  final String name;
  final String type;
  final String minPitch;
  final String maxPitch;
  final SynthesizerType synthesizer;

  const Instrument({
    required this.name,
    required this.type,
    required this.minPitch,
    required this.maxPitch,
    this.synthesizer = SynthesizerType.sineWave,
  });

  factory Instrument.fromJson(Map<String, dynamic> json) {
    return Instrument(
      name: json['name'] as String,
      type: json['type'] as String,
      minPitch: json['minPitch'] as String,
      maxPitch: json['maxPitch'] as String,
      synthesizer: SynthesizerTypeExtension.fromJson(
        json['synthesizer'] as String? ?? 'sine_wave',
      ),
    );
  }

  Map<String, dynamic> toJson() => {
    'name': name,
    'type': type,
    'minPitch': minPitch,
    'maxPitch': maxPitch,
    'synthesizer': synthesizer.jsonValue,
  };

  @override
  String toString() => 'Instrument($name, $type, $minPitch-$maxPitch)';
}

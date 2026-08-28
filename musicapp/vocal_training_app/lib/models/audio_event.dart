enum AudioEventType {
  noteOn,
  noteOff,
}

class AudioEvent {
  final AudioEventType type;
  final double timeInSeconds;
  final String pitch;
  final double velocity;
  final String? lyrics;

  const AudioEvent({
    required this.type,
    required this.timeInSeconds,
    required this.pitch,
    required this.velocity,
    this.lyrics,
  });

  @override
  String toString() {
    final action = type == AudioEventType.noteOn ? '▶' : '◼';
    return '$action $pitch @ ${timeInSeconds.toStringAsFixed(2)}s (v:${velocity.toStringAsFixed(2)})';
  }
}

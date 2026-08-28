class Note {
  final String pitch;
  final double startTime;
  final double duration;
  final double velocity;
  final String? lyrics;

  const Note({
    required this.pitch,
    required this.startTime,
    required this.duration,
    required this.velocity,
    this.lyrics,
  });

  factory Note.fromJson(Map<String, dynamic> json) {
    return Note(
      pitch: json['pitch'] as String,
      startTime: (json['startTime'] as num).toDouble(),
      duration: (json['duration'] as num).toDouble(),
      velocity: (json['velocity'] as num).toDouble(),
      lyrics: json['lyrics'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
    'pitch': pitch,
    'startTime': startTime,
    'duration': duration,
    'velocity': velocity,
    if (lyrics != null) 'lyrics': lyrics,
  };

  @override
  String toString() => 'Note($pitch@${startTime}s for ${duration}s)';
}

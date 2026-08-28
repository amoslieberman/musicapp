import 'note.dart';
import 'instrument.dart';

class Score {
  final String version;
  final String id;
  final String title;
  final String? description;
  final Map<String, dynamic> metadata;
  final Instrument instrument;
  final List<Note> notes;
  final int tempo;
  final String timeSignature;
  final double duration;
  final String? countInText;

  const Score({
    required this.version,
    required this.id,
    required this.title,
    this.description,
    required this.metadata,
    required this.instrument,
    required this.notes,
    required this.tempo,
    required this.timeSignature,
    required this.duration,
    this.countInText,
  });

  factory Score.fromJson(Map<String, dynamic> json) {
    return Score(
      version: json['version'] as String? ?? '1.0',
      id: json['id'] as String,
      title: json['title'] as String,
      description: json['description'] as String?,
      metadata: (json['metadata'] as Map?)?.cast<String, dynamic>() ?? {},
      instrument: Instrument.fromJson(json['instrument'] as Map<String, dynamic>),
      notes: (json['notes'] as List<dynamic>)
          .cast<Map<String, dynamic>>()
          .map((n) => Note.fromJson(n))
          .toList(),
      tempo: json['tempo'] as int? ?? 120,
      timeSignature: json['timeSignature'] as String? ?? '4/4',
      duration: (json['duration'] as num).toDouble(),
      countInText: json['countInText'] as String?,
    );
  }

  Map<String, dynamic> toJson() => {
    'version': version,
    'id': id,
    'title': title,
    if (description != null) 'description': description,
    'metadata': metadata,
    'instrument': instrument.toJson(),
    'notes': notes.map((n) => n.toJson()).toList(),
    'tempo': tempo,
    'timeSignature': timeSignature,
    'duration': duration,
    if (countInText != null) 'countInText': countInText,
  };

  @override
  String toString() => 'Score($id, $title, ${notes.length} notes, ${duration}s)';
}

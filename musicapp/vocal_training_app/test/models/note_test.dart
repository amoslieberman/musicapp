import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/note.dart';

void main() {
  group('Note', () {
    test('creates note with all fields', () {
      const note = Note(
        pitch: 'C4',
        startTime: 0.0,
        duration: 1.0,
        velocity: 0.8,
        lyrics: 'Do',
      );

      expect(note.pitch, 'C4');
      expect(note.startTime, 0.0);
      expect(note.duration, 1.0);
      expect(note.velocity, 0.8);
      expect(note.lyrics, 'Do');
    });

    test('creates note without lyrics', () {
      const note = Note(
        pitch: 'D4',
        startTime: 1.0,
        duration: 1.0,
        velocity: 0.8,
      );

      expect(note.lyrics, isNull);
    });

    test('fromJson deserializes correctly', () {
      final json = {
        'pitch': 'E4',
        'startTime': 2.0,
        'duration': 1.0,
        'velocity': 0.8,
        'lyrics': 'Mi',
      };

      final note = Note.fromJson(json);

      expect(note.pitch, 'E4');
      expect(note.startTime, 2.0);
      expect(note.duration, 1.0);
      expect(note.velocity, 0.8);
      expect(note.lyrics, 'Mi');
    });

    test('fromJson works without lyrics', () {
      final json = {
        'pitch': 'F4',
        'startTime': 3.0,
        'duration': 1.0,
        'velocity': 0.9,
      };

      final note = Note.fromJson(json);
      expect(note.lyrics, isNull);
    });

    test('toJson serializes correctly', () {
      const note = Note(
        pitch: 'G4',
        startTime: 4.0,
        duration: 1.0,
        velocity: 0.7,
        lyrics: 'Sol',
      );

      final json = note.toJson();

      expect(json['pitch'], 'G4');
      expect(json['startTime'], 4.0);
      expect(json['duration'], 1.0);
      expect(json['velocity'], 0.7);
      expect(json['lyrics'], 'Sol');
    });

    test('toJson omits null lyrics', () {
      const note = Note(
        pitch: 'A4',
        startTime: 5.0,
        duration: 1.0,
        velocity: 0.8,
      );

      final json = note.toJson();
      expect(json.containsKey('lyrics'), false);
    });

    test('round-trip: fromJson -> toJson preserves data', () {
      final original = {
        'pitch': 'B4',
        'startTime': 6.0,
        'duration': 1.0,
        'velocity': 0.85,
        'lyrics': 'Ti',
      };

      final note = Note.fromJson(original);
      final roundTripped = note.toJson();

      expect(roundTripped['pitch'], original['pitch']);
      expect(roundTripped['startTime'], original['startTime']);
      expect(roundTripped['duration'], original['duration']);
      expect(roundTripped['velocity'], original['velocity']);
      expect(roundTripped['lyrics'], original['lyrics']);
    });
  });
}

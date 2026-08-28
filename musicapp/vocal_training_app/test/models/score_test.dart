import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/score.dart';
import 'package:vocal_training_app/models/note.dart';
import 'package:vocal_training_app/models/instrument.dart';

void main() {
  group('Score', () {
    final testInstrument = const Instrument(
      name: 'Soprano Voice',
      type: 'vocal',
      minPitch: 'C3',
      maxPitch: 'C5',
    );

    final testNotes = [
      const Note(
        pitch: 'C4',
        startTime: 0.0,
        duration: 1.0,
        velocity: 0.8,
        lyrics: 'Do',
      ),
      const Note(
        pitch: 'D4',
        startTime: 1.0,
        duration: 1.0,
        velocity: 0.8,
        lyrics: 'Re',
      ),
    ];

    test('creates score with all fields', () {
      final score = Score(
        version: '1.0',
        id: 'test-score',
        title: 'Test Score',
        description: 'A test',
        metadata: {'difficulty': 'beginner'},
        instrument: testInstrument,
        notes: testNotes,
        tempo: 120,
        timeSignature: '4/4',
        duration: 2.0,
      );

      expect(score.version, '1.0');
      expect(score.id, 'test-score');
      expect(score.title, 'Test Score');
      expect(score.description, 'A test');
      expect(score.metadata['difficulty'], 'beginner');
      expect(score.instrument.name, 'Soprano Voice');
      expect(score.notes.length, 2);
      expect(score.tempo, 120);
      expect(score.timeSignature, '4/4');
      expect(score.duration, 2.0);
    });

    test('fromJson deserializes correctly', () {
      final json = {
        'version': '1.0',
        'id': 'hello-world',
        'title': 'Hello World',
        'description': 'Simple exercise',
        'metadata': {'difficulty': 'beginner', 'category': 'warmup'},
        'instrument': {
          'name': 'Soprano Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [
          {
            'pitch': 'C4',
            'startTime': 0.0,
            'duration': 1.0,
            'velocity': 0.8,
            'lyrics': 'Do',
          },
          {
            'pitch': 'D4',
            'startTime': 1.0,
            'duration': 1.0,
            'velocity': 0.8,
            'lyrics': 'Re',
          },
        ],
        'tempo': 120,
        'timeSignature': '4/4',
        'duration': 2.0,
      };

      final score = Score.fromJson(json);

      expect(score.id, 'hello-world');
      expect(score.title, 'Hello World');
      expect(score.notes.length, 2);
      expect(score.notes.first.pitch, 'C4');
      expect(score.notes.last.pitch, 'D4');
      expect(score.metadata['difficulty'], 'beginner');
    });

    test('fromJson defaults tempo to 120 if missing', () {
      final json = {
        'version': '1.0',
        'id': 'no-tempo',
        'title': 'No Tempo',
        'metadata': {},
        'instrument': {
          'name': 'Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [],
        'timeSignature': '4/4',
        'duration': 0.0,
      };

      final score = Score.fromJson(json);
      expect(score.tempo, 120);
    });

    test('fromJson defaults timeSignature to 4/4 if missing', () {
      final json = {
        'version': '1.0',
        'id': 'no-sig',
        'title': 'No Time Sig',
        'metadata': {},
        'instrument': {
          'name': 'Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [],
        'tempo': 140,
        'duration': 0.0,
      };

      final score = Score.fromJson(json);
      expect(score.timeSignature, '4/4');
    });

    test('toJson serializes correctly', () {
      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        description: 'Desc',
        metadata: {'key': 'value'},
        instrument: testInstrument,
        notes: testNotes,
        tempo: 100,
        timeSignature: '3/4',
        duration: 2.0,
      );

      final json = score.toJson();

      expect(json['id'], 'test');
      expect(json['title'], 'Test');
      expect(json['description'], 'Desc');
      expect(json['tempo'], 100);
      expect((json['notes'] as List).length, 2);
    });

    test('round-trip: fromJson -> toJson preserves data', () {
      final original = {
        'version': '1.0',
        'id': 'roundtrip',
        'title': 'Round Trip',
        'description': 'Testing',
        'metadata': {'difficulty': 'intermediate'},
        'instrument': {
          'name': 'Alto Voice',
          'type': 'vocal',
          'minPitch': 'F3',
          'maxPitch': 'F5',
        },
        'notes': [
          {
            'pitch': 'F4',
            'startTime': 0.0,
            'duration': 0.5,
            'velocity': 0.9,
          },
        ],
        'tempo': 90,
        'timeSignature': '6/8',
        'duration': 0.5,
      };

      final score = Score.fromJson(original);
      final roundTripped = score.toJson();

      expect(roundTripped['id'], original['id']);
      expect(roundTripped['title'], original['title']);
      expect(roundTripped['tempo'], original['tempo']);
      expect(roundTripped['timeSignature'], original['timeSignature']);
      expect((roundTripped['notes'] as List).length, 1);
    });
  });
}

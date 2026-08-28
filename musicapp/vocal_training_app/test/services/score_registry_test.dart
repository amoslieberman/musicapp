import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/score.dart';
import 'package:vocal_training_app/models/instrument.dart';
import 'package:vocal_training_app/models/note.dart';
import 'package:vocal_training_app/services/score_registry.dart';

void main() {
  group('ScoreRegistry', () {
    late ScoreRegistry registry;

    final testInstrument = const Instrument(
      name: 'Soprano Voice',
      type: 'vocal',
      minPitch: 'C3',
      maxPitch: 'C5',
    );

    final score1 = Score(
      version: '1.0',
      id: 'test-score-1',
      title: 'Test Score 1',
      metadata: {'difficulty': 'beginner', 'category': 'warmup'},
      instrument: testInstrument,
      notes: const [
        Note(
          pitch: 'C4',
          startTime: 0.0,
          duration: 1.0,
          velocity: 0.8,
        ),
      ],
      tempo: 120,
      timeSignature: '4/4',
      duration: 1.0,
    );

    final score2 = Score(
      version: '1.0',
      id: 'test-score-2',
      title: 'Test Score 2',
      metadata: {'difficulty': 'intermediate', 'category': 'technique'},
      instrument: testInstrument,
      notes: const [],
      tempo: 120,
      timeSignature: '4/4',
      duration: 0.0,
    );

    final score3 = Score(
      version: '1.0',
      id: 'test-score-3',
      title: 'Test Score 3',
      metadata: {'difficulty': 'beginner', 'category': 'technique'},
      instrument: testInstrument,
      notes: const [],
      tempo: 120,
      timeSignature: '4/4',
      duration: 0.0,
    );

    setUp(() {
      registry = ScoreRegistry();
      registry.clear();
    });

    test('registers a score', () {
      registry.register(score1);
      expect(registry.count, 1);
      expect(registry.contains(score1.id), true);
    });

    test('retrieves score by ID', () {
      registry.register(score1);
      final retrieved = registry.getById(score1.id);
      expect(retrieved, isNotNull);
      expect(retrieved!.title, 'Test Score 1');
    });

    test('returns null for non-existent score', () {
      final retrieved = registry.getById('non-existent');
      expect(retrieved, isNull);
    });

    test('registers multiple scores', () {
      registry.register(score1);
      registry.register(score2);
      registry.register(score3);
      expect(registry.count, 3);
    });

    test('returns all scores', () {
      registry.register(score1);
      registry.register(score2);
      final allScores = registry.getAll();
      expect(allScores.length, 2);
    });

    test('filters by category', () {
      registry.register(score1);
      registry.register(score2);
      registry.register(score3);

      final warmupScores = registry.getByCategory('warmup');
      expect(warmupScores.length, 1);
      expect(warmupScores.first.id, 'test-score-1');

      final techniqueScores = registry.getByCategory('technique');
      expect(techniqueScores.length, 2);
    });

    test('filters by difficulty', () {
      registry.register(score1);
      registry.register(score2);
      registry.register(score3);

      final beginnerScores = registry.getByDifficulty('beginner');
      expect(beginnerScores.length, 2);

      final intermediateScores = registry.getByDifficulty('intermediate');
      expect(intermediateScores.length, 1);
    });

    test('searches with multiple filters', () {
      registry.register(score1);
      registry.register(score2);
      registry.register(score3);

      final results = registry.search(category: 'technique', difficulty: 'beginner');
      expect(results.length, 1);
      expect(results.first.id, 'test-score-3');
    });

    test('search with no filters returns all', () {
      registry.register(score1);
      registry.register(score2);
      final results = registry.search();
      expect(results.length, 2);
    });

    test('clears all scores', () {
      registry.register(score1);
      registry.register(score2);
      expect(registry.count, 2);
      registry.clear();
      expect(registry.count, 0);
    });

    test('is a singleton', () {
      final registry1 = ScoreRegistry();
      final registry2 = ScoreRegistry();
      expect(identical(registry1, registry2), true);
    });

    test('persists scores across singleton instances', () {
      registry.register(score1);
      final registry2 = ScoreRegistry();
      expect(registry2.contains(score1.id), true);
    });
  });
}

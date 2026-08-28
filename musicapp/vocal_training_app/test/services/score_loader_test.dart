import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/score.dart';
import 'package:vocal_training_app/services/score_loader.dart';
import 'package:vocal_training_app/services/score_registry.dart';

void main() {
  group('ScoreLoader', () {
    late ScoreRegistry registry;
    late ScoreLoader loader;

    setUp(() {
      registry = ScoreRegistry();
      registry.clear();
      loader = ScoreLoader(registry);
    });

    test('can register a score via registry', () async {
      // Create a test score manually and register it
      final scoreJson = {
        'version': '1.0',
        'id': 'test-score',
        'title': 'Test Score',
        'metadata': {'difficulty': 'beginner'},
        'instrument': {
          'name': 'Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [],
        'tempo': 120,
        'timeSignature': '4/4',
        'duration': 0.0,
      };

      final score = Score.fromJson(scoreJson);
      registry.register(score);

      expect(registry.contains('test-score'), true);
      expect(registry.count, 1);
    });

    test('registry starts empty', () {
      expect(registry.count, 0);
      expect(registry.getAll().isEmpty, true);
    });

    test('multiple scores can be registered', () {
      final score1Json = {
        'version': '1.0',
        'id': 'score-1',
        'title': 'Score 1',
        'metadata': {},
        'instrument': {
          'name': 'Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [],
        'tempo': 120,
        'timeSignature': '4/4',
        'duration': 0.0,
      };

      final score2Json = {
        'version': '1.0',
        'id': 'score-2',
        'title': 'Score 2',
        'metadata': {},
        'instrument': {
          'name': 'Voice',
          'type': 'vocal',
          'minPitch': 'C3',
          'maxPitch': 'C5',
        },
        'notes': [],
        'tempo': 120,
        'timeSignature': '4/4',
        'duration': 0.0,
      };

      registry.register(Score.fromJson(score1Json));
      registry.register(Score.fromJson(score2Json));

      expect(registry.count, 2);
    });

    test('ScoreLoader initializes with empty registry', () {
      expect(registry.count, 0);
    });

    // Note: Testing actual asset loading requires WidgetTester
    // and is done in integration tests, not unit tests
  });
}

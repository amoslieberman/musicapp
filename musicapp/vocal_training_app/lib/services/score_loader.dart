import 'dart:convert';
import 'package:flutter/services.dart';
import '../models/score.dart';
import 'score_registry.dart';

class ScoreLoader {
  static const String _builtinScoresPath = 'assets/scores/';
  final ScoreRegistry _registry;

  ScoreLoader(this._registry);

  /// Load all available scores (built-in + downloaded)
  Future<void> loadAll() async {
    await _loadBuiltinScores();
    // TODO: load downloaded scores from cache (Phase 2)
  }

  /// Load built-in scores bundled with app
  /// Phase 1: Load multiple built-in scores
  /// Phase 2: Implement manifest-based discovery for additional scores
  Future<void> _loadBuiltinScores() async {
    final scoreFiles = [
      'hello-world.json',
      'harmonic-minor.json',
    ];

    try {
      for (final scoreFile in scoreFiles) {
        try {
          final jsonStr = await rootBundle.loadString('${_builtinScoresPath}$scoreFile');
          final scoreJson = json.decode(jsonStr) as Map<String, dynamic>;
          final score = Score.fromJson(scoreJson);
          _registry.register(score);
          print('✓ Loaded built-in score: ${score.id}');
        } catch (e) {
          print('✗ Error loading score $scoreFile: $e');
        }
      }
    } catch (e) {
      print('✗ Error loading built-in scores: $e');
      rethrow;
    }
  }

  /// Load downloaded scores from app cache (Phase 2)
  /// This will be implemented when we add remote downloading
  Future<void> _loadDownloadedScores() async {
    // TODO: Implement in Phase 2
  }
}

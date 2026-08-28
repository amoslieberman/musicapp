import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import '../../services/score_registry.dart';
import '../../services/score_loader.dart';

/// Provides access to the loaded score registry
class ScoreRegistryProvider extends ChangeNotifier {
  final ScoreRegistry _registry = ScoreRegistry();
  final ScoreLoader _loader;
  bool _isLoading = false;
  String? _error;

  ScoreRegistryProvider() : _loader = ScoreLoader(ScoreRegistry());

  bool get isLoading => _isLoading;
  String? get error => _error;
  ScoreRegistry get registry => _registry;

  /// Load all available scores
  Future<void> loadScores() async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    try {
      await _loader.loadAll();
      notifyListeners();
    } catch (e) {
      _error = 'Failed to load scores: $e';
      notifyListeners();
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }
}

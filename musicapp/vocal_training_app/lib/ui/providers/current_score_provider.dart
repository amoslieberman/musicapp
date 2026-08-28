import 'package:flutter/material.dart';
import '../../models/score.dart';

/// Provides access to the currently selected score
class CurrentScoreProvider extends ChangeNotifier {
  Score? _currentScore;

  Score? get currentScore => _currentScore;

  void setCurrentScore(Score score) {
    _currentScore = score;
    notifyListeners();
  }

  void clearCurrentScore() {
    _currentScore = null;
    notifyListeners();
  }
}

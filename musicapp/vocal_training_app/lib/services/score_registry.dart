import '../models/score.dart';

class ScoreRegistry {
  static final ScoreRegistry _instance = ScoreRegistry._internal();

  final Map<String, Score> _scores = {};

  ScoreRegistry._internal();

  factory ScoreRegistry() {
    return _instance;
  }

  /// Register a score in the registry
  void register(Score score) {
    _scores[score.id] = score;
  }

  /// Get a score by ID
  Score? getById(String id) => _scores[id];

  /// Get all registered scores
  List<Score> getAll() => _scores.values.toList();

  /// Get scores filtered by category
  List<Score> getByCategory(String category) {
    return _scores.values
        .where((s) => s.metadata['category'] == category)
        .toList();
  }

  /// Get scores filtered by difficulty
  List<Score> getByDifficulty(String difficulty) {
    return _scores.values
        .where((s) => s.metadata['difficulty'] == difficulty)
        .toList();
  }

  /// Get scores by multiple filters
  List<Score> search({String? category, String? difficulty}) {
    return _scores.values.where((s) {
      if (category != null && s.metadata['category'] != category) return false;
      if (difficulty != null && s.metadata['difficulty'] != difficulty) {
        return false;
      }
      return true;
    }).toList();
  }

  /// Clear all scores (useful for testing)
  void clear() {
    _scores.clear();
  }

  /// Get total number of registered scores
  int get count => _scores.length;

  /// Check if a score is registered
  bool contains(String id) => _scores.containsKey(id);
}

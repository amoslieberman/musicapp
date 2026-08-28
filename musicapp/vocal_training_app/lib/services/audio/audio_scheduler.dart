import 'dart:async';
import '../../models/score.dart';

typedef NoteEventCallback = void Function(String pitch, double durationSeconds);

/// Wall-clock accurate audio scheduler (50ms ticks)
class AudioScheduler {
  static const int _tickMs = 50;
  Timer? _timer;
  bool _isRunning = false;
  double _elapsedSeconds = 0.0;

  NoteEventCallback? _onNoteEvent;
  Score? _currentScore;
  int _nextNoteIndex = 0;
  double _bpmRatio = 1.0;

  /// Start scheduler with BPM-scaled note times
  Future<void> start(
    Score score,
    NoteEventCallback onNoteEvent,
    double bpmRatio,
  ) async {
    if (_isRunning) return;

    _currentScore = score;
    _onNoteEvent = onNoteEvent;
    _nextNoteIndex = 0;
    _elapsedSeconds = 0.0;
    _bpmRatio = bpmRatio;
    _isRunning = true;

    print('⏱️  Scheduler started (wall-clock accurate, BPM ratio: $bpmRatio)');

    _timer = Timer.periodic(Duration(milliseconds: _tickMs), (_) {
      _tick();
    });
  }

  void _tick() {
    if (_currentScore == null || _onNoteEvent == null) return;

    // Check if any notes should fire at this wall-clock time
    while (_nextNoteIndex < _currentScore!.notes.length) {
      final note = _currentScore!.notes[_nextNoteIndex];
      final scaledStartTime = note.startTime * _bpmRatio;
      final scaledDuration = note.duration * _bpmRatio;

      if (_elapsedSeconds >= scaledStartTime) {
        // Fire this note with its scaled duration
        _onNoteEvent!(note.pitch, scaledDuration);
        _nextNoteIndex++;
      } else {
        break; // Not time yet
      }
    }

    // Always advance by real wall-clock time (50ms constant)
    _elapsedSeconds += (_tickMs / 1000.0);
  }

  void stop() {
    if (_timer != null) {
      _timer!.cancel();
      _timer = null;
    }
    _isRunning = false;
    _elapsedSeconds = 0.0;
    _nextNoteIndex = 0;
    print('⏹️  Scheduler stopped');
  }

  bool get isRunning => _isRunning;
  double get elapsedSeconds => _elapsedSeconds;
}

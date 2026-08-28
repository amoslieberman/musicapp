import 'dart:async';

class CountInPlayer {
  static const int beatsCount = 4;
  static const Duration beatDuration = Duration(milliseconds: 500);

  Timer? _timer;
  int _currentBeat = 0;
  Function(int)? onBeatChanged;
  Function()? onComplete;

  CountInPlayer({this.onBeatChanged, this.onComplete});

  Future<void> start(int bpm) async {
    // Calculate beat duration based on BPM
    final beatMs = (60000 ~/ bpm).toInt();
    final beatDurationMs = beatMs;

    _currentBeat = 0;
    onBeatChanged?.call(_currentBeat);

    _timer = Timer.periodic(Duration(milliseconds: beatDurationMs), (timer) {
      _currentBeat++;
      onBeatChanged?.call(_currentBeat);

      if (_currentBeat >= beatsCount) {
        _timer?.cancel();
        _timer = null;
        onComplete?.call();
      }
    });
  }

  void stop() {
    _timer?.cancel();
    _timer = null;
    _currentBeat = 0;
  }

  bool get isPlaying => _timer != null;
  int get currentBeat => _currentBeat;
}

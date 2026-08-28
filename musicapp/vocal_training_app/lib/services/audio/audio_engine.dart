import '../../models/score.dart';
import '../../models/audio_event.dart';
import 'audio_backend.dart';
import 'audio_scheduler.dart';

typedef PlaybackEventListener = void Function(AudioEvent);
typedef PlaybackStateListener = void Function(bool isPlaying);

/// Main audio engine
/// Converts Score → AudioEvents → scheduled playback
class AudioEngine {
  final AudioBackend _backend;
  final AudioScheduler _scheduler;

  List<AudioEvent> _scheduledEvents = [];
  bool _isPlaying = false;
  final List<PlaybackEventListener> _eventListeners = [];
  final List<PlaybackStateListener> _stateListeners = [];

  AudioEngine({required AudioBackend backend})
      : _backend = backend,
        _scheduler = AudioScheduler();

  /// Initialize audio backend
  Future<void> initialize() async {
    await _backend.initialize();
  }

  /// Schedule a score for playback
  Future<void> schedule(Score score) async {
    _scheduledEvents = _scoreToEvents(score);
    // Sort by time (should already be sorted, but ensure it)
    _scheduledEvents.sort((a, b) => a.timeInSeconds.compareTo(b.timeInSeconds));
    print('📅 Scheduled ${_scheduledEvents.length} audio events');
  }

  /// Start playback
  Future<void> play() async {
    if (_isPlaying) return;
    if (_scheduledEvents.isEmpty) {
      print('⚠️  No events scheduled');
      return;
    }

    _isPlaying = true;
    _notifyStateChange(true);

    _scheduler.start(
      events: _scheduledEvents,
      onEventFire: _fireEvent,
      onComplete: _onPlaybackComplete,
    );
  }

  /// Stop playback
  Future<void> stop() async {
    _isPlaying = false;
    _scheduler.stop();
    await _backend.stopAll();
    _notifyStateChange(false);
  }

  /// Subscribe to playback events
  void addEventListener(PlaybackEventListener listener) {
    _eventListeners.add(listener);
  }

  void removeEventListener(PlaybackEventListener listener) {
    _eventListeners.remove(listener);
  }

  /// Subscribe to playback state changes
  void addStateListener(PlaybackStateListener listener) {
    _stateListeners.add(listener);
  }

  void removeStateListener(PlaybackStateListener listener) {
    _stateListeners.remove(listener);
  }

  /// Get current playback state
  bool get isPlaying => _isPlaying;

  /// Convert Score notes to AudioEvents (noteOn/noteOff pairs)
  List<AudioEvent> _scoreToEvents(Score score) {
    final events = <AudioEvent>[];

    for (final note in score.notes) {
      // noteOn event
      events.add(AudioEvent(
        type: AudioEventType.noteOn,
        timeInSeconds: note.startTime,
        pitch: note.pitch,
        velocity: note.velocity,
        lyrics: note.lyrics,
      ));

      // noteOff event
      final noteOffTime = note.startTime + note.duration;
      events.add(AudioEvent(
        type: AudioEventType.noteOff,
        timeInSeconds: noteOffTime,
        pitch: note.pitch,
        velocity: note.velocity,
      ));
    }

    return events;
  }

  /// Fire an audio event
  void _fireEvent(AudioEvent event) async {
    print('🔊 $event');
    _notifyEventListeners(event);

    if (event.type == AudioEventType.noteOn) {
      await _backend.playNote(
        pitch: event.pitch,
        velocity: event.velocity,
        duration: const Duration(seconds: 1), // Placeholder duration
      );
    } else if (event.type == AudioEventType.noteOff) {
      await _backend.stopNote(pitch: event.pitch);
    }
  }

  /// Called when playback completes
  void _onPlaybackComplete() {
    _isPlaying = false;
    _notifyStateChange(false);
    print('✓ Playback complete');
  }

  void _notifyEventListeners(AudioEvent event) {
    for (final listener in _eventListeners) {
      listener(event);
    }
  }

  void _notifyStateChange(bool isPlaying) {
    for (final listener in _stateListeners) {
      listener(isPlaying);
    }
  }

  /// Cleanup
  Future<void> dispose() async {
    await stop();
    await _backend.dispose();
  }
}

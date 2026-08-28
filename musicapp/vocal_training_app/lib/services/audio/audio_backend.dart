import '../../models/audio_event.dart';

/// Abstract interface for audio playback
/// Implementations can use different audio libraries
abstract class AudioBackend {
  /// Initialize the audio backend
  Future<void> initialize();

  /// Play a note
  Future<void> playNote({
    required String pitch,
    required double velocity,
    required Duration duration,
  });

  /// Stop a note
  Future<void> stopNote({required String pitch});

  /// Stop all notes
  Future<void> stopAll();

  /// Dispose resources
  Future<void> dispose();
}

/// Mock backend for testing - just logs events
class MockAudioBackend implements AudioBackend {
  final List<AudioEvent> _playedEvents = [];

  List<AudioEvent> get playedEvents => _playedEvents;

  @override
  Future<void> initialize() async {
    print('🔊 MockAudioBackend initialized');
  }

  @override
  Future<void> playNote({
    required String pitch,
    required double velocity,
    required Duration duration,
  }) async {
    print('🎵 Play note: $pitch @ velocity=$velocity for $duration');
  }

  @override
  Future<void> stopNote({required String pitch}) async {
    print('🔇 Stop note: $pitch');
  }

  @override
  Future<void> stopAll() async {
    print('🔇 Stop all notes');
  }

  @override
  Future<void> dispose() async {
    print('🔊 MockAudioBackend disposed');
  }
}

import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/audio_event.dart';
import 'package:vocal_training_app/services/audio/audio_scheduler.dart';

void main() {
  group('AudioScheduler', () {
    late AudioScheduler scheduler;

    setUp(() {
      scheduler = AudioScheduler();
    });

    test('fires event at time 0', () async {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.0,
          pitch: 'C4',
          velocity: 0.8,
        ),
      ];

      bool fired = false;
      scheduler.start(
        events: events,
        onEventFire: (_) => fired = true,
        onComplete: () {},
      );

      await Future.delayed(const Duration(milliseconds: 100));
      expect(fired, true);
    });

    test('fires event at correct time', () async {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.05,
          pitch: 'C4',
          velocity: 0.8,
        ),
      ];

      final firedEvents = <AudioEvent>[];
      bool completed = false;

      scheduler.start(
        events: events,
        onEventFire: (event) => firedEvents.add(event),
        onComplete: () => completed = true,
      );

      await Future.delayed(const Duration(milliseconds: 150));

      expect(firedEvents.length, 1);
      expect(firedEvents.first.pitch, 'C4');
      expect(completed, true);
    });

    test('fires multiple events in order', () async {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.0,
          pitch: 'C4',
          velocity: 0.8,
        ),
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.1,
          pitch: 'D4',
          velocity: 0.8,
        ),
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.2,
          pitch: 'E4',
          velocity: 0.8,
        ),
      ];

      final firedPitches = <String>[];
      scheduler.start(
        events: events,
        onEventFire: (event) => firedPitches.add(event.pitch),
        onComplete: () {},
      );

      await Future.delayed(const Duration(milliseconds: 300));

      expect(firedPitches, ['C4', 'D4', 'E4']);
    });

    test('calls completion callback when done', () async {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.0,
          pitch: 'C4',
          velocity: 0.8,
        ),
      ];

      bool completed = false;
      scheduler.start(
        events: events,
        onEventFire: (_) {},
        onComplete: () => completed = true,
      );

      await Future.delayed(const Duration(milliseconds: 100));

      expect(completed, true);
    });

    test('stops when requested', () async {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 0.0,
          pitch: 'C4',
          velocity: 0.8,
        ),
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 1.0,
          pitch: 'D4',
          velocity: 0.8,
        ),
      ];

      final firedEvents = <AudioEvent>[];
      scheduler.start(
        events: events,
        onEventFire: (event) => firedEvents.add(event),
        onComplete: () {},
      );

      await Future.delayed(const Duration(milliseconds: 100));
      scheduler.stop();
      await Future.delayed(const Duration(milliseconds: 100));

      expect(firedEvents.length, 1);
      expect(scheduler.isRunning, false);
    });

    test('is running while playing', () {
      final events = [
        const AudioEvent(
          type: AudioEventType.noteOn,
          timeInSeconds: 1.0,
          pitch: 'C4',
          velocity: 0.8,
        ),
      ];

      expect(scheduler.isRunning, false);

      scheduler.start(
        events: events,
        onEventFire: (_) {},
        onComplete: () {},
      );

      expect(scheduler.isRunning, true);

      scheduler.stop();
      expect(scheduler.isRunning, false);
    });

    test('returns null current time when not running', () {
      expect(scheduler.currentTimeInSeconds, isNull);
    });
  });
}

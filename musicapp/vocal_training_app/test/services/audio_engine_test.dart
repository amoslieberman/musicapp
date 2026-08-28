import 'package:flutter_test/flutter_test.dart';
import 'package:vocal_training_app/models/score.dart';
import 'package:vocal_training_app/models/instrument.dart';
import 'package:vocal_training_app/models/note.dart';
import 'package:vocal_training_app/models/audio_event.dart';
import 'package:vocal_training_app/services/audio/audio_engine.dart';
import 'package:vocal_training_app/services/audio/audio_backend.dart';

void main() {
  group('AudioEngine', () {
    late AudioEngine engine;
    late MockAudioBackend backend;

    final testInstrument = const Instrument(
      name: 'Voice',
      type: 'vocal',
      minPitch: 'C3',
      maxPitch: 'C5',
    );

    setUp(() {
      backend = MockAudioBackend();
      engine = AudioEngine(backend: backend);
    });

    tearDown(() async {
      await engine.dispose();
    });

    test('initializes backend', () async {
      await engine.initialize();
    });

    test('schedules score to events', () async {
      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        metadata: {},
        instrument: testInstrument,
        notes: [
          const Note(
            pitch: 'C4',
            startTime: 0.0,
            duration: 1.0,
            velocity: 0.8,
          ),
          const Note(
            pitch: 'D4',
            startTime: 1.0,
            duration: 1.0,
            velocity: 0.8,
          ),
        ],
        tempo: 120,
        timeSignature: '4/4',
        duration: 2.0,
      );

      await engine.schedule(score);
      expect(engine.isPlaying, false);
    });

    test('starts and stops playback', () async {
      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        metadata: {},
        instrument: testInstrument,
        notes: [
          const Note(
            pitch: 'C4',
            startTime: 0.0,
            duration: 0.1,
            velocity: 0.8,
          ),
        ],
        tempo: 120,
        timeSignature: '4/4',
        duration: 0.1,
      );

      await engine.schedule(score);
      expect(engine.isPlaying, false);

      await engine.play();
      expect(engine.isPlaying, true);

      await engine.stop();
      expect(engine.isPlaying, false);
    });

    test('fires events during playback', () async {
      final firedEvents = <AudioEvent>[];
      engine.addEventListener((event) {
        firedEvents.add(event);
      });

      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        metadata: {},
        instrument: testInstrument,
        notes: [
          const Note(
            pitch: 'C4',
            startTime: 0.0,
            duration: 0.05,
            velocity: 0.8,
          ),
        ],
        tempo: 120,
        timeSignature: '4/4',
        duration: 0.05,
      );

      await engine.schedule(score);
      await engine.play();

      await Future.delayed(const Duration(milliseconds: 200));

      expect(firedEvents.isNotEmpty, true);
      expect(
        firedEvents.where((e) => e.type == AudioEventType.noteOn).isNotEmpty,
        true,
      );
    });

    test('notifies state listeners', () async {
      final states = <bool>[];
      engine.addStateListener((isPlaying) {
        states.add(isPlaying);
      });

      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        metadata: {},
        instrument: testInstrument,
        notes: [
          const Note(
            pitch: 'C4',
            startTime: 0.0,
            duration: 0.05,
            velocity: 0.8,
          ),
        ],
        tempo: 120,
        timeSignature: '4/4',
        duration: 0.05,
      );

      await engine.schedule(score);
      await engine.play();

      expect(states.contains(true), true);

      await engine.stop();

      expect(states.contains(false), true);
    });

    test('does not play without scheduled events', () async {
      await engine.play();
      expect(engine.isPlaying, false);
    });

    test('converts notes to noteOn/noteOff events', () async {
      final firedEvents = <AudioEvent>[];
      engine.addEventListener((event) {
        firedEvents.add(event);
      });

      final score = Score(
        version: '1.0',
        id: 'test',
        title: 'Test',
        metadata: {},
        instrument: testInstrument,
        notes: [
          const Note(
            pitch: 'C4',
            startTime: 0.0,
            duration: 0.1,
            velocity: 0.8,
            lyrics: 'Do',
          ),
        ],
        tempo: 120,
        timeSignature: '4/4',
        duration: 0.1,
      );

      await engine.schedule(score);
      await engine.play();

      await Future.delayed(const Duration(milliseconds: 300));

      final noteOnEvents = firedEvents
          .where((e) => e.type == AudioEventType.noteOn)
          .toList();
      final noteOffEvents = firedEvents
          .where((e) => e.type == AudioEventType.noteOff)
          .toList();

      expect(noteOnEvents.isNotEmpty, true);
      expect(noteOnEvents.first.pitch, 'C4');
      expect(noteOnEvents.first.lyrics, 'Do');

      // noteOff should fire after the note duration
      expect(noteOffEvents.isNotEmpty, true);
      expect(noteOffEvents.first.pitch, 'C4');
    });
  });
}

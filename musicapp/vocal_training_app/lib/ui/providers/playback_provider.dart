import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'dart:typed_data';
import 'dart:math' as Math;
import 'dart:async';
import '../../models/score.dart';
import '../../models/note.dart';
import '../../services/audio/native_audio_sequencer.dart';
import '../../services/audio/wav_decoder.dart';

/// Manages playback state with native high-performance audio sequencer
class PlaybackProvider extends ChangeNotifier {
  late final NativeAudioSequencer _sequencer;
  bool _isPlaying = false;
  double _currentPosition = 0.0;
  String? _currentPitch;
  int _playbackBpm = 120;
  Score? _currentScore;
  bool _samplesLoaded = false;
  int? _currentNoteIndex;
  Timer? _positionPoller;

  PlaybackProvider() {
    _sequencer = NativeAudioSequencer();
  }

  bool get isPlaying => _isPlaying;
  double get currentPosition => _currentPosition;
  String? get currentPitch => _currentPitch;
  int get playbackBpm => _playbackBpm;
  bool get samplesLoaded => _samplesLoaded;
  int? get currentNoteIndex => _currentNoteIndex;

  /// Initialize native audio sequencer
  Future<void> initialize() async {
    await _sequencer.initialize();
    _sequencer.setCallbacks(
      _onNoteTriggered,
      _onPositionUpdated,
    );
  }

  /// Set playback BPM (pause, change, resume if needed)
  Future<void> setPlaybackBpm(int bpm) async {
    if (_playbackBpm == bpm) return;

    // If playing, pause during tempo change
    bool wasPlaying = _isPlaying;
    if (wasPlaying) {
      await _sequencer.pause();
      _isPlaying = false;
    }

    // Change BPM
    _playbackBpm = bpm;
    await _sequencer.setBpm(bpm);

    // Resume if we were playing
    if (wasPlaying) {
      await _sequencer.resume();
      _isPlaying = true;
    }

    notifyListeners();
  }

  /// Prepare and load a score for playback
  Future<void> scheduleScore(Score score) async {
    _currentScore = score;
    _samplesLoaded = false;

    // Reset tempo to score's default
    _playbackBpm = score.tempo;

    notifyListeners();

    // Add automatic 4-beat count-in to the score
    final scoreWithCountIn = _addCountInToScore(score);

    // Load all samples for this score
    final pitches = scoreWithCountIn.notes.map((n) => n.pitch).toSet().toList();

    // Load WAV files and decode to PCM
    int loadedCount = 0;
    for (final pitch in pitches) {
      try {
        Float32List pcmData;

        if (pitch == 'click') {
          // Synthesize click sample (1000 Hz sine wave, 100ms)
          const int sampleRate = 44100;
          const double duration = 0.1; // 100ms
          final int numSamples = (sampleRate * duration).toInt();
          pcmData = Float32List(numSamples);

          for (int i = 0; i < numSamples; i++) {
            final double t = i / sampleRate;
            final double phase = 2.0 * 3.14159265359 * 1000.0 * t;
            pcmData[i] = (0.5 * Math.sin(phase)).toDouble();
          }
          print('✅ Generated click (${(pcmData.lengthInBytes / 1024).toStringAsFixed(1)}KB PCM)');
        } else {
          final byteData = await rootBundle.load('assets/audio/piano/$pitch.wav');
          pcmData = await WavDecoder.decode(byteData);
          print('✅ Loaded $pitch (${(byteData.lengthInBytes / 1024).toStringAsFixed(1)}KB → ${(pcmData.lengthInBytes / 1024).toStringAsFixed(1)}KB PCM)');
        }

        await _sequencer.loadSamplePcm(pitch, pcmData, 44100, 1);
        loadedCount++;
      } catch (e) {
        print('⚠️ Failed to load $pitch: $e');
      }
    }

    // Set score in sequencer with proper BPM (now includes count-in)
    await _sequencer.setScore(scoreWithCountIn, _playbackBpm);

    // Only mark samples as loaded if all succeeded
    _samplesLoaded = (loadedCount == pitches.length);
    print(_samplesLoaded ? '✅ All samples loaded to native' : '⚠️ Some samples failed to load');

    // Pre-render buffer (one-time, takes ~500ms-2s)
    if (_samplesLoaded) {
      print('⏳ Pre-rendering audio buffer...');
      await _sequencer.preRenderBuffer();
      print('✅ Audio buffer ready');
    }

    notifyListeners();
  }

  /// Toggle play/pause
  Future<void> togglePlayPause() async {
    if (_currentScore == null) {
      print('❌ No score prepared');
      return;
    }

    if (_isPlaying) {
      await pause();
    } else if (_currentPosition > 0) {
      // Resume from pause (preserve position)
      await resume();
    } else {
      // Start from beginning
      await play();
    }
  }

  /// Start playback from beginning
  Future<void> play() async {
    if (_currentScore == null) {
      print('❌ No score prepared');
      return;
    }

    _isPlaying = true;
    _currentPosition = 0.0;
    _currentPitch = null;
    _currentNoteIndex = null;
    notifyListeners();

    await _sequencer.play();
    _startPositionPoller();
  }

  /// Pause playback (keeps position, can resume)
  Future<void> pause() async {
    if (!_isPlaying) return;

    _isPlaying = false;
    notifyListeners();

    await _sequencer.pause();
  }

  /// Resume from pause
  Future<void> resume() async {
    if (_isPlaying) return;

    _isPlaying = true;
    notifyListeners();

    await _sequencer.resume();
    _startPositionPoller();
  }

  /// Stop playback
  Future<void> stop() async {
    try {
      _positionPoller?.cancel();
      _isPlaying = false;
      _currentPitch = null;
      _currentPosition = 0.0;
      _currentNoteIndex = null;
      await _sequencer.stop();
      notifyListeners();
    } catch (e) {
      print('❌ Error stopping playback: $e');
    }
  }

  /// Play a single note
  Future<void> playNote(String pitch) async {
    if (!_samplesLoaded) {
      print('⚠️ Samples not loaded');
      return;
    }
    await _sequencer.playNote(pitch);
  }

  /// Called when a note is triggered by the sequencer
  void _onNoteTriggered(String pitch, double positionSeconds) {
    try {
      _currentPitch = pitch;
      _currentPosition = positionSeconds;

      // Find the index of the current note being played
      if (_currentScore != null && _currentScore!.notes.isNotEmpty) {
        int matchedIndex = -1;

        // First, try to find exact match by pitch and time
        for (int i = 0; i < _currentScore!.notes.length; i++) {
          final note = _currentScore!.notes[i];
          final timeDiff = (positionSeconds - note.startTime).abs();

          // Match if pitch is exact and position is within 0.15s
          if (note.pitch == pitch && timeDiff < 0.15) {
            matchedIndex = i;
            break;
          }
        }

        // If no match found, find by closest start time with matching pitch
        if (matchedIndex == -1) {
          double minDiff = double.infinity;
          for (int i = 0; i < _currentScore!.notes.length; i++) {
            final note = _currentScore!.notes[i];
            if (note.pitch == pitch) {
              final timeDiff = (positionSeconds - note.startTime).abs();
              if (timeDiff < minDiff) {
                minDiff = timeDiff;
                matchedIndex = i;
              }
            }
          }
        }

        if (matchedIndex >= 0) {
          _currentNoteIndex = matchedIndex;
        }

        print('🎹 $pitch @ ${positionSeconds.toStringAsFixed(3)}s (index: $_currentNoteIndex, notes: ${_currentScore!.notes.length})');
      } else {
        print('⚠️ No score loaded when note triggered');
      }

      notifyListeners();
    } catch (e) {
      print('❌ Error in _onNoteTriggered: $e');
      _currentNoteIndex = null;
    }
  }

  /// Called when position updates
  void _onPositionUpdated(double positionSeconds) {
    try {
      _currentPosition = positionSeconds;

      // Auto-stop when reaching end of score
      if (_currentScore != null && _isPlaying && positionSeconds >= _currentScore!.duration) {
        print('✅ Score finished playing');
        stop();
        return;
      }

      notifyListeners();
    } catch (e) {
      print('❌ Error in _onPositionUpdated: $e');
    }
  }

  void _startPositionPoller() {
    _positionPoller?.cancel();
    _positionPoller = Timer.periodic(Duration(milliseconds: 50), (_) async {
      if (!_isPlaying && _currentPosition == 0) {
        _positionPoller?.cancel();
        return;
      }

      try {
        final position = await _sequencer.getElapsedSeconds();
        final state = await _sequencer.getState();

        // State: 0=IDLE, 1=LOADED, 2=PLAYING, 3=PAUSED
        if (state == 0) {
          // Score finished
          _isPlaying = false;
          _currentPosition = 0.0;
          _positionPoller?.cancel();
          notifyListeners();
        } else if (state == 2) {
          // Still playing
          _currentPosition = position;
          notifyListeners();
        } else if (state == 3) {
          // Paused
          _currentPosition = position;
          _isPlaying = false;
          _positionPoller?.cancel();
          notifyListeners();
        }
      } catch (e) {
        print('⚠️ Polling error: $e');
      }
    });
  }

  /// Add 4-beat count-in to the beginning of a score
  Score _addCountInToScore(Score score) {
    const int countInBeats = 4;

    // Create count-in notes (click sounds) - startTime is in beats
    final countInNotes = <Note>[];
    for (int i = 0; i < countInBeats; i++) {
      countInNotes.add(Note(
        pitch: 'click',
        startTime: i.toDouble(), // beats, not seconds
        duration: 0.1,
        velocity: 1.0,
        lyrics: '',
      ));
    }

    // Shift all original notes by count-in duration (in beats)
    final shiftedNotes = score.notes
        .map((note) => Note(
              pitch: note.pitch,
              startTime: note.startTime + countInBeats,
              duration: note.duration,
              velocity: note.velocity,
              lyrics: note.lyrics ?? '',
            ))
        .toList();

    // Combine count-in + shifted notes
    final allNotes = [...countInNotes, ...shiftedNotes];

    // Return new score with count-in included
    return Score(
      version: score.version,
      id: score.id,
      title: score.title,
      description: score.description,
      metadata: score.metadata,
      instrument: score.instrument,
      notes: allNotes,
      tempo: score.tempo,
      timeSignature: score.timeSignature,
      duration: score.duration + countInBeats, // duration is in beats
      countInText: score.countInText,
    );
  }

  @override
  void dispose() {
    _positionPoller?.cancel();
    _sequencer.dispose();
    super.dispose();
  }
}

# Models Layer

## Purpose
Data structures representing the core domain: Scores, Notes, and Instruments. No business logic—purely data serialization/deserialization and properties.

## Design Principles
- **Pure data**: No logic beyond getters and JSON serialization
- **Immutable**: Use `final` for all fields
- **JSON-first**: Every model has `fromJson()` and `toJson()`
- **Testable**: Data classes are easy to test

## Files

### `note.dart`
Represents a single note in a score.
- `pitch`: Note name (C4, D#5, etc.)
- `startTime`: Absolute time in seconds
- `duration`: Length in seconds
- `velocity`: Volume (0.0-1.0)
- `lyrics`: Optional text/syllables to sing

### `instrument.dart`
Metadata about the instrument/voice being trained.
- `name`: Human-readable name (e.g., "Soprano Voice")
- `type`: Instrument category (e.g., "vocal")
- `minPitch`, `maxPitch`: Range in pitch notation

### `score.dart`
Top-level container for a complete exercise.
- `id`: Unique identifier
- `title`, `description`, `metadata`: Metadata
- `instrument`: Single instrument (Phase 1)
- `notes`: List of notes to play
- `tempo`, `timeSignature`: For UI display
- `duration`: Total length in seconds

## JSON Schema

See example in `assets/scores/hello-world.json`.

## Testing
Unit tests in `test/models/`:
- JSON deserialization
- JSON serialization (round-trip)
- Field validation (where applicable)

## Future Extensions
- Multi-instrument support (add `List<Instrument> instruments`)
- MusicXML parsing (add `ScoreFormat` trait)
- Chord support (add `Chord` model)

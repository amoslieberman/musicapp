# Lesson schema (version 1)

Every exercise in the app is a lesson: one JSON file that the app checks and then builds
the page from. The bundled lessons are in `android/app/src/main/assets/lessons/`, and
`index.json` in that folder lists them in display order.

A lesson is either **notation** (it has `measures`, and the sheet view draws them) or a
**timeline** (it has `events`, with optional `bars`). Each one has `views`, which says what
the page shows, in order.

## Top level

| Field | Required | Meaning |
| --- | --- | --- |
| `schemaVersion` | yes | Must be `1`. |
| `id` | yes | Letters, digits and dashes. Used in the page address: `#/lesson/<id>`. |
| `title` | yes | Name of this page. |
| `section` | yes | Home list section: `Vocals`, `Piano`, `Guitar`, `Drums` or `Backing Tracks`. |
| `level` | no | `Beginner`, `Intermediate` or `Advanced`, shown on the home card. |
| `description` | no | Shown under the title. |
| `series` | no | `{ "id", "name", "order", "level", "description" }`. Pages with the same `id` are linked with Previous and Next, in `order`. Only the page with `order` 1 gets a home card. Its `name`, `level` and `description` are used for that card, and `name` is the title at the top of every page in the series. |
| `tempo` | yes | `{ "bpm", "min", "max" }`. `min` defaults to 40 and `max` to 200. `bpm` must be in that range. |
| `meter` | no | `{ "beats", "beatType", "showTimeSignature" }`. Default is 4/4, with no time signature drawn. `beatType` must be `4`. |
| `key` | no | `{ "tonic", "signature" }`. `tonic` is the note name the pitches are written in (default `C`). `signature` is the key signature the sheet view draws (default `C`). |
| `swing` | no | `true` swings eighth-note pairs: the first is held for two thirds of the beat. Default `false`. |
| `repeat` | no | How many times the bars play through. `0` means keep repeating (the app plays 128 bars). Default `1`. |
| `bars` | no | Timeline lessons: the bars of one cycle, as `[{ "label" }]`. The label is shown as `Bar 2 of 4: label`. |
| `measures` | one of these | Notation lessons (see below). |
| `events` | one of these | Timeline lessons (see below). |
| `views` | yes | What the page shows, in order (see below). |
| `controls` | no | `{ "transpose": true }` adds a Key menu that moves every pitch. `{ "voice": true }` opens the microphone and shows its level meter. |
| `source` | no | Free text about where the notation came from. Not used by the app. |

## Timeline events

```json
{ "part": "melody", "beat": 0, "length": 0.9, "pitch": 60, "target": true }
{ "part": "drums", "beat": 1.5, "length": 0.25, "drum": "snare", "velocity": 0.9, "hand": "L" }
```

- `part`: a name for the instrument part (required, for your own use).
- `beat`: where the note starts, in quarter-note beats from the start of the lesson.
- `length`: how long it lasts, in beats. Must be more than 0.
- `pitch`: a MIDI note number from 21 to 108 (60 is middle C). Use this for melody and chords.
- `drum`: one of `kick`, `snare`, `hat`, `ride` or `tom`. Use this instead of `pitch` for drums.
- `velocity`: loudness from 0 to 1. Default 0.8.
- `hand`: `R` or `L`, for sticking. The drum grid shows it above the drums.
- `target`: `true` marks a note the singer should sing. The roll compares the voice to these notes.

## Notation measures

A measure has `events`, and optionally `label` (drawn above the bar), `caption` (shown
under the page), `repeatStart`, `repeatEnd`, `ending`, `endingStart`, `endingStop`,
`barline` (`"double"`).

Each event:

```json
{ "type": "note", "offsetQuarterNotes": "1/2", "durationQuarterNotes": "1/2",
  "notationType": "eighth", "pitch": "F#5", "accidental": "sharp", "beamGroup": "1a" }
```

- `type`: `note` or `rest`.
- `offsetQuarterNotes`, `durationQuarterNotes`: from the start of the measure, as a number or
  a fraction in quarter notes (`"3/2"`).
- `notationType`: `whole`, `half`, `quarter`, `eighth` or `16th`.
- `dots`: how many dots. `tuplet`: `true` for a triplet note.
- `pitch`: a note name with the octave, such as `C4`, `Bb3` or `F#5`. Required for notes.
- `beamGroup`, `tieStart`, `tieEnd`, `slurStart`, `slurEnd`, `articulation` (`"staccato"`).

The playing notes come from the measures: tied notes sound as one, and swing applies to
eighths when the lesson has `swing`.

## Views

| Type | Needs | Shows |
| --- | --- | --- |
| `roll` | `events` | Notes over time, with solfège (`"solfege": true`) and the singer's pitch line (`"alignment": true`). Drag to move, tap a note to play from it. |
| `sheet` | `measures` | Sheet music, one line per row. Tap a bar to play from it. |
| `barLabel` | `measures` or `bars` | The bar being played. |
| `drumGrid` | drum `events` | One bar as a 16th-note grid, with arrows and "Loop this bar". Options: `rows` (the drums to show, in order, required) and `labels` (names to show instead of the defaults). |
| `drumKit` | drum `events` | Whether the drum samples have loaded. |

A view the app does not know is skipped, and the rest of the lesson still shows.

## Checks

The app checks every lesson before it shows it, and lists any problems on the page
instead. Among other things it checks `schemaVersion`, `id`, `title`, `section`, `tempo`,
that a lesson has exactly one of `measures` or `events`, pitch and drum names, velocity and
note values, and that the views have what they need (a `sheet` needs `measures`, a
`drumGrid` needs drum events).

## Example

A two-bar drum pattern:

```json
{
  "schemaVersion": 1,
  "id": "drum-example",
  "title": "Example Beat",
  "section": "Drums",
  "level": "Beginner",
  "description": "Kick on 1, snare on 2 and 4.",
  "meter": { "beats": 4, "beatType": 4 },
  "tempo": { "bpm": 90 },
  "repeat": 0,
  "bars": [{ "label": "Groove" }, { "label": "Groove" }],
  "events": [
    { "part": "drums", "beat": 0, "length": 0.25, "drum": "kick" },
    { "part": "drums", "beat": 1, "length": 0.25, "drum": "snare" },
    { "part": "drums", "beat": 3, "length": 0.25, "drum": "snare" },
    { "part": "drums", "beat": 4, "length": 0.25, "drum": "kick" },
    { "part": "drums", "beat": 5, "length": 0.25, "drum": "snare" },
    { "part": "drums", "beat": 7, "length": 0.25, "drum": "snare" }
  ],
  "views": [{ "type": "drumGrid", "rows": ["kick", "snare"] }]
}
```

## Not yet

Lessons are read from the app's own files only. Loading a lesson from a web address (the
`vocaltraining://` link and a URL field) needs the app to fetch and check the file, and is
the next step after the bundled lessons.

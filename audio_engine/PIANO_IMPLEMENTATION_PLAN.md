# Piano Instrument Implementation

**Goal**: Add sample-based piano instrument using existing MP3 samples from music_site  
**Scope**: Load piano samples, create C9 arpeggio demo  
**Approach**: Methodical refactoring to support multiple instrument types

## Available Samples

Location: `/Users/amoslieberman/programming_projects/music_site/public/samples/piano`  
Format: MP3 files (one per note)  
Available: C2-B7 range

**For C9 Chord Demo (needed notes)**:
- C4 (261.63 Hz) ✓
- E4 (329.63 Hz) ✓
- G4 (392.00 Hz) ✓
- B4 (493.88 Hz) ✓
- D5 (587.33 Hz) ✓

## Architecture Plan

### Phase 1: Sample Loading Infrastructure
Create classes to load audio samples from disk:
- `SampleLoader` - Load MP3/WAV files
- `AudioBuffer` - Store decoded audio as float samples

### Phase 2: Instrument Registry
Update architecture to support multiple instruments:
- `Instrument` base class interface
- `SineWaveInstrument` - Existing sine synth
- `PianoInstrument` - Plays piano samples

### Phase 3: Piano Instrument
Load piano samples, map note names to files

### Phase 4: Score Schema Update
Support sample-based instruments in score format

### Phase 5: Demo
Create C9 chord + arpeggio demo

## Implementation Steps

### Step 1: Create SampleLoader
- Load MP3 files using ffmpeg/mpg123
- Decode to float PCM audio
- Cache decoded samples in memory

### Step 2: Create Instrument Interface
- Abstract base class for all instruments
- Methods: initialize, playNote, getName

### Step 3: Create PianoInstrument
- Inherits from Instrument
- Loads all piano samples at init
- Maps note names (C4, D4, etc) to audio buffers

### Step 4: Update Mixer/Sequencer
- Support playing from different instruments
- Route to appropriate sample source

### Step 5: Create Arpeggio Demo
- Define C9 chord notes (C4, E4, G4, B4, D5)
- Create arpeggio pattern (up and down)
- Load piano, play sequence

## Technical Decisions

**MP3 Decoding**:
- Use libmpg123 or ffmpeg
- Decode at load time (OK to take 100ms)
- Cache decoded audio (no re-decoding needed)

**Sample Mapping**:
- Note name → file name: "C4" → "C4.mp3"
- Frequency → note name conversion when needed
- Lazy loading per note

**Memory Management**:
- Load samples on-demand or at instrument init
- Cache in memory (piano samples ~5MB for full range)
- Clear on instrument destroy

## Remaining Considerations

**Future**: 
- Support for sample rate conversion if needed
- Pitch shifting for samples (play at different pitches)
- Multiple velocity layers (soft, medium, hard)
- Streaming samples if memory is limited

## Success Criteria

✓ Piano samples load from disk  
✓ C9 arpeggio plays correctly  
✓ Audio quality preserved (no artifacts)  
✓ Timing accurate  
✓ Can add more instruments using same pattern  

---

**Status**: Ready for implementation

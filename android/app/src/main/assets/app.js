const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

// Movable-do solfège: the syllable for each semitone above the tonic.
const SOLFEGE = ['do', 'di', 're', 'ri', 'mi', 'fa', 'fi', 'so', 'si', 'la', 'li', 'ti'];

// The syllable for a MIDI note in a scale with the given tonic (a note name like 'C').
function solfege(midi, tonic) {
    const tonicPc = NOTE_NAMES.indexOf(tonic);
    return SOLFEGE[(((midi - tonicPc) % 12) + 12) % 12];
}

// One note per beat, each lasting 0.9 of a beat so there is a small gap.
// Each note carries its solfège label for the scale it is in.
function notesOnBeats(keys, tonic) {
    return keys.map((key, i) => ({
        key: key, beat: i, length: 0.9, syllable: solfege(key, tonic),
    }));
}

// ---- Major scale exercise
//
// One exercise with three pages (patterns), each playable in any major key.
// A pattern is a list of scale degrees: 1 is the tonic, 8 is the octave above.

const KEY_LABELS = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'];

// Semitones above the tonic for each scale degree of a major scale.
const MAJOR_STEPS = [0, 2, 4, 5, 7, 9, 11];

// The MIDI note for a scale degree, with the tonic at tonicPc in octave 4.
function degreeToMidi(degree, tonicPc) {
    const i = degree - 1;
    return 60 + tonicPc + 12 * Math.floor(i / 7) + MAJOR_STEPS[i % 7];
}

// Thirds: 1-3-5, 2-4-6, 3-5-7, 4-6-8, 5-7-9.
function thirdsDegrees() {
    const degrees = [];
    for (let start = 1; start <= 5; start++) {
        degrees.push(start, start + 2, start + 4);
    }
    return degrees;
}

const PATTERNS = [
    {
        title: 'Scale',
        description: 'Sing the major scale up one octave, one note per beat.',
        degrees: [1, 2, 3, 4, 5, 6, 7, 8],
    },
    {
        title: 'Thirds',
        description: 'Arpeggios in thirds up the scale: 1-3-5, 2-4-6, 3-5-7, and so on.',
        degrees: thirdsDegrees(),
    },
    {
        title: 'Neighbors',
        description: 'Up the scale with 1-2-1, 1-3-1, and so on to the octave, then back down from 8.',
        degrees: [
            // Up: each degree with 1 before and after it.
            1, 2, 1, 1, 3, 1, 1, 4, 1, 1, 5, 1, 1, 6, 1, 1, 7, 1, 1, 8, 1,
            // Down: 8 around each degree.
            8, 7, 8, 8, 6, 8, 8, 5, 8, 8, 4, 8, 8, 3, 8, 8, 2, 8, 8, 1, 8,
        ],
    },
];

// Builds the exercise for one pattern in one key. The id changes with the page or
// the key, so each one is its own score.
function buildExercise(pattern, pc) {
    const tonic = NOTE_NAMES[pc];
    const keys = PATTERNS[pattern].degrees.map((d) => degreeToMidi(d, pc));
    return {
        id: pattern + ':' + pc,
        pattern: pattern,
        pc: pc,
        tonic: tonic,
        notes: notesOnBeats(keys, tonic),
    };
}

// Home list sections, in display order. Each entry names one of them.
const SECTIONS = ['Vocals', 'Piano', 'Guitar', 'Drums'];

const MAJOR_ENTRY = {
    section: 'Vocals',
    title: 'Major Scale',
    level: 'Beginner',
    description: 'Scales, thirds, and neighbor tones in every major key.',
    href: '#/major/0/0',
};

const BEAT_ENTRY = {
    section: 'Drums',
    title: 'Standard Beat',
    level: 'Beginner',
    description: 'Hi-hat on every eighth, bass on beat 1, snare on beats 2 and 4.',
    href: '#/beat',
};

// Demo pages that are not exercises. They show on the home list too.
const DEMOS = [
    {
        id: 'voice',
        section: 'Vocals',
        title: 'Voice Recording',
        level: 'Demo',
        description: 'Record a short take, play it back, then delete it. It stays on this phone.',
        href: '#/voice',
    },
    {
        id: 'drums',
        section: 'Drums',
        title: 'Drum Samples',
        level: 'Demo',
        description: 'Tap drums from the GSCW Drums Kit 1 samples. Streams from the internet.',
        href: '#/drums',
    },
];

const app = document.getElementById('app');
let currentExercise = null;  // the exercise on screen
let loadedId = null;         // id of the exercise whose score is loaded in the engine
let playState = 'stopped';   // playing, paused, finished, or stopped, for the loaded score
let onVoicePage = false;
let voiceState = 'none';

// The tempo is shared by every page of the exercise.
let tempoBpm = 120;
const TEMPO_MIN = 40;
const TEMPO_MAX = 200;

const STATUS_LABELS = {
    playing: 'Playing',
    paused: 'Paused',
    finished: 'Finished. Tap play to go again.',
    stopped: 'Tap play to start',
};

// Note-on times for the highlight, and the playhead from the engine (in beats).
const flashes = new Map();
const FLASH_MS = 350;
let playhead = 0;
let rollToken = 0;  // only the latest exercise page keeps drawing

function esc(text) {
    return String(text).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
}

function androidBridge() {
    return window.Android || null;
}

// ---- Home

function renderHome() {
    currentExercise = null;
    app.innerHTML = `
        <header class="top">
            <h1>Exercises</h1>
        </header>
        <input id="search" class="search" type="search"
               placeholder="Search exercises" aria-label="Search exercises">
        <div id="list"></div>`;

    const search = document.getElementById('search');
    search.addEventListener('input', () => renderList(search.value));
    renderList('');
}

// Shows each section with its exercises. While searching, sections with no
// matches are hidden. Empty sections say so when not searching.
function renderList(query) {
    const q = query.trim().toLowerCase();
    const items = [MAJOR_ENTRY, BEAT_ENTRY, ...DEMOS];
    const matches = (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.level.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);

    const html = SECTIONS.map((section) => {
        const cards = items.filter((item) => item.section === section && matches(item));
        if (cards.length === 0 && q) return '';
        const body = cards.length === 0
            ? '<p class="empty">No exercises yet.</p>'
            : `<ul class="list">${cards.map((item) => `
                <li>
                    <a class="card" href="${esc(item.href)}">
                        <span class="level">${esc(item.level)}</span>
                        <span class="title">${esc(item.title)}</span>
                        <span class="desc">${esc(item.description)}</span>
                    </a>
                </li>`).join('')}</ul>`;
        return `<section class="home-section">
            <h2 class="section-title">${esc(section)}</h2>
            ${body}
        </section>`;
    }).join('');

    const list = document.getElementById('list');
    list.innerHTML = html || '<p class="empty">No exercises match.</p>';
}

// ---- Exercise

function renderExercise(inst) {
    currentExercise = inst;
    const pattern = PATTERNS[inst.pattern];
    const keyOptions = KEY_LABELS.map((label, pc) =>
        `<option value="${pc}"${pc === inst.pc ? ' selected' : ''}>${label}</option>`
    ).join('');

    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <div class="top-row">
            <h1>Major Scale</h1>
            <label class="key-label">Key
                <select id="key" class="key-select">${keyOptions}</select>
            </label>
        </div>
        <p class="desc">${esc(pattern.description)}</p>
        <canvas id="roll" class="roll" aria-label="Notes over time"></canvas>
        <div class="tempo">
            <label for="tempo">Tempo <span id="tempoValue">${tempoBpm}</span> BPM</label>
            <input id="tempo" type="range" min="${TEMPO_MIN}" max="${TEMPO_MAX}" step="1"
                   value="${tempoBpm}">
        </div>
        <button id="play" class="play" type="button" aria-label="Play">
            <span class="play-icon">&#9654;</span>
        </button>
        <p id="status" class="status">Tap play to start</p>
        ${pagerHtml(inst)}`;

    document.getElementById('play').addEventListener('click', onPlayClick);
    document.getElementById('key').addEventListener('change', (e) => {
        location.hash = '#/major/' + inst.pattern + '/' + e.target.value;
    });
    setupRollInput(inst);
    const tempo = document.getElementById('tempo');
    tempo.addEventListener('input', () => {
        document.getElementById('tempoValue').textContent = tempo.value;
    });
    tempo.addEventListener('change', () => onTempoChange(Number(tempo.value)));

    showPlayState();
    rollToken++;
    drawRoll(rollToken, inst);
}

// Shows the play button and status for the score on screen. A score that is
// not the loaded one is stopped.
function showPlayState() {
    const inst = currentExercise;
    const state = inst && inst.id === loadedId ? playState : 'stopped';
    setPlayButton(state);
    setStatus(STATUS_LABELS[state] || '');
}

// Changing the tempo pauses the score. Play continues from the same beat.
function onTempoChange(bpm) {
    tempoBpm = bpm;
    const bridge = androidBridge();
    if (bridge) bridge.setTempo(bpm);
}

// Previous and next pages of the exercise. The key stays the same.
function pagerHtml(inst) {
    const count = PATTERNS.length;
    const prev = inst.pattern > 0 ? inst.pattern - 1 : null;
    const next = inst.pattern < count - 1 ? inst.pattern + 1 : null;
    const link = (p, label) => p === null
        ? `<span class="pill" aria-disabled="true">${label}</span>`
        : `<a class="pill" href="#/major/${p}/${inst.pc}">${label}</a>`;
    return `
        <nav class="pager">
            ${link(prev, '&larr; Previous')}
            <span class="pager-count">${PATTERNS[inst.pattern].title} ${inst.pattern + 1} of ${count}</span>
            ${link(next, 'Next &rarr;')}
        </nav>`;
}

// The score for an exercise, as sent to the engine. It carries the tonic and
// each note's solfège label.
function scoreJson(inst) {
    return JSON.stringify({ bpm: tempoBpm, tonic: inst.tonic, notes: inst.notes });
}

function onPlayClick() {
    const inst = currentExercise;
    const bridge = androidBridge();
    if (!inst) return;
    if (!bridge) {
        setStatus('Playback needs the app.');
        return;
    }
    if (loadedId === inst.id && (playState === 'playing' || playState === 'paused')) {
        // Resume or pause the score already loaded. The engine keeps one tempo for
        // whatever was loaded last, so set the shared tempo before resuming.
        if (playState === 'paused') bridge.setTempo(tempoBpm);
        bridge.togglePlayback();
    } else {
        // Stopped, finished, or a different score: load it and start from the beginning.
        loadedId = inst.id;
        bridge.playExercise(scoreJson(inst));
    }
}

function setStatus(text) {
    const status = document.getElementById('status');
    if (status) status.textContent = text;
}

function setPlayButton(state) {
    const play = document.getElementById('play');
    if (!play) return;
    const icon = play.querySelector('.play-icon');
    if (state === 'playing') {
        icon.innerHTML = '&#10074;&#10074;';
        play.setAttribute('aria-label', 'Pause');
    } else {
        icon.innerHTML = '&#9654;';
        play.setAttribute('aria-label', 'Play');
    }
    play.classList.toggle('playing', state === 'playing');
}

// Called by the app with the playback state: playing, paused, or finished.
window.onPlaybackState = (state) => {
    // Ignore reports about a score that is no longer on screen.
    if (!currentExercise || currentExercise.id !== loadedId) return;
    playState = state;
    setPlayButton(state);
    setStatus(STATUS_LABELS[state] || '');
};

// Called by the app for each note as it sounds. beat is the score position.
function noteId(key, beat) {
    return key + ':' + Math.round(beat * 100);
}

window.onNoteOn = (beat, key) => {
    flashes.set(noteId(key, beat), performance.now());
};

// Called by the app on every tick with the engine's playhead, in beats.
window.onPlayhead = (beat) => {
    playhead = beat;
};

// ---- Note scroll
//
// Time runs left to right and the notes scroll off to the left as the score plays.
// Height is pitch, one semitone per step, so a whole step is two steps and a
// half step is one. Each note is a ring at its pitch, placed at its beat.

const PX_PER_BEAT = 56;      // horizontal scale
const PLAYHEAD_FRAC = 0.3;   // playhead sits this far across the canvas
const PAD_PX = 30;           // room above the highest and below the lowest note

// Layout from the last draw, for taps and drags.
let rollLayout = null;

function drawRoll(token, inst) {
    const canvas = document.getElementById('roll');
    if (token !== rollToken || !canvas || currentExercise !== inst) return;

    // The canvas fills the height the page leaves for it. The vertical scale is
    // set so the whole score, lowest to highest note, fits in that height.
    const keys = inst.notes.map((n) => n.key);
    const lowKey = Math.min(...keys);
    const highKey = Math.max(...keys);
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.font = '600 12px -apple-system, Roboto, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const span = Math.max(highKey - lowKey, 1);
    const pxPerSemitone = Math.max(4, (h - 2 * PAD_PX) / span);
    const head = inst.id === loadedId ? playhead : 0;  // the engine's score is this one
    const headX = w * PLAYHEAD_FRAC;
    const xFor = (beat) => headX + (beat - head) * PX_PER_BEAT;
    const yFor = (key) => PAD_PX + (highKey - key) * pxPerSemitone;
    const radius = PX_PER_BEAT * 0.35;
    rollLayout = { head, headX, highKey, pxPerSemitone, radius };

    // Notes as circles. Once a note is sounding it fills in.
    const now = performance.now();
    ctx.lineWidth = 2.5;
    for (const n of inst.notes) {
        const x = xFor(n.beat);
        if (x > w + radius || x < -radius) continue;
        const y = yFor(n.key);
        const flashed = flashes.has(noteId(n.key, n.beat)) &&
            now - flashes.get(noteId(n.key, n.beat)) < FLASH_MS;
        const sounding = head >= n.beat && head < n.beat + n.length;
        const passed = head >= n.beat + n.length;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        if (sounding || flashed) {
            ctx.fillStyle = '#f093fb';
            ctx.fill();
        } else {
            ctx.strokeStyle = passed ? 'rgba(159,180,255,0.35)' : 'rgba(159,180,255,0.9)';
            ctx.stroke();
        }
        // The solfège label, in the middle of the circle.
        ctx.fillStyle = sounding || flashed ? '#1a1a2e' : passed ? '#8a8fa3' : '#e0e6ff';
        ctx.fillText(n.syllable, x, y);
    }

    // Playhead.
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(headX, 0);
    ctx.lineTo(headX, h);
    ctx.stroke();

    requestAnimationFrame(() => drawRoll(token, inst));
}

// ---- Tap and drag on the timeline
//
// Drag left or right to slide the timeline and move the playhead (dragging
// left moves later in the score into view). Tap a note to play from its beat,
// or tap anywhere else to play from that spot.

let drag = null;        // the gesture in progress
let lastScrubAt = 0;

function scoreBeats(inst) {
    return Math.max(...inst.notes.map((n) => n.beat + n.length));
}

function clampBeat(inst, beat) {
    return Math.min(Math.max(beat, 0), scoreBeats(inst));
}

// The beat the timeline is showing at its playhead.
function currentHead(inst) {
    return inst.id === loadedId ? playhead : 0;
}

function beatAtX(x) {
    if (!rollLayout) return 0;
    return rollLayout.head + (x - rollLayout.headX) / PX_PER_BEAT;
}

// The note circle under a point on the canvas, if any.
function noteAt(inst, x, y) {
    if (!rollLayout) return null;
    let best = null;
    for (const n of inst.notes) {
        const nx = rollLayout.headX + (n.beat - rollLayout.head) * PX_PER_BEAT;
        const ny = PAD_PX + (rollLayout.highKey - n.key) * rollLayout.pxPerSemitone;
        const d = Math.hypot(x - nx, y - ny);
        if (d <= rollLayout.radius + 6 && (!best || d < best.d)) best = { note: n, d: d };
    }
    return best ? best.note : null;
}

// Moves the score for an exercise to beat. Plays from there if play is true.
function seekExercise(inst, beat, play) {
    const bridge = androidBridge();
    if (!bridge) return;
    if (loadedId === inst.id) {
        // Set the shared tempo before starting (the engine keeps one tempo).
        if (play && playState !== 'playing') bridge.setTempo(tempoBpm);
        bridge.seekPlayback(beat, play);
    } else {
        loadedId = inst.id;
        bridge.playExerciseFrom(scoreJson(inst), beat, play);
    }
    playhead = beat;
}

function setupRollInput(inst) {
    const canvas = document.getElementById('roll');
    if (!canvas) return;

    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        const head = currentHead(inst);
        drag = { startX: e.clientX, startHead: head, moved: false, beat: head };
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!drag) return;
        const dx = e.clientX - drag.startX;
        if (!drag.moved && Math.abs(dx) < 6) return;  // small moves are taps
        drag.moved = true;
        // Dragging left moves later in the score into view.
        drag.beat = clampBeat(inst, drag.startHead - dx / PX_PER_BEAT);
        const now = performance.now();
        if (now - lastScrubAt > 40) {  // about 25 updates a second
            lastScrubAt = now;
            seekExercise(inst, drag.beat, false);
        }
    });

    const end = (e) => {
        if (!drag) return;
        const gesture = drag;
        drag = null;
        if (gesture.moved) {
            seekExercise(inst, gesture.beat, false);  // stay where the drag ended
            return;
        }
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const hit = noteAt(inst, x, y);
        const beat = hit ? hit.beat : clampBeat(inst, beatAtX(x));
        seekExercise(inst, beat, true);  // tap: play from there
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', () => { drag = null; });
}

// ---- Voice recording demo

function renderVoice() {
    currentExercise = null;
    onVoicePage = true;
    pitchHistory = [];
    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <h1>Voice Recording</h1>
        <p class="desc">Demo. Record a short take, play it back, then delete it.
            The recording stays on this phone and is not uploaded.</p>
        <div class="pitch">
            <div id="pitchNote" class="pitch-note">&ndash;</div>
            <div id="pitchCents" class="pitch-cents">&nbsp;</div>
            <canvas id="pitchTrace" class="trace"></canvas>
            <div id="pitchHz" class="pitch-hz">Sing or hum into the microphone</div>
        </div>
        <div class="voice-controls">
            <button id="rec" class="play" type="button" aria-label="Record">
                <span class="play-icon">&#9679;</span>
            </button>
            <div class="pill-row">
                <button id="playVoice" class="pill" type="button" disabled>Play</button>
                <button id="deleteVoice" class="pill danger" type="button" disabled>Delete</button>
            </div>
        </div>
        <p id="status" class="status">Checking&hellip;</p>`;

    document.getElementById('rec').addEventListener('click', () => {
        if (androidBridge()) androidBridge().toggleRecording();
    });
    document.getElementById('playVoice').addEventListener('click', () => {
        if (!androidBridge()) return;
        if (voiceState === 'playing') {
            androidBridge().stopVoice();
        } else {
            androidBridge().playVoice();
        }
    });
    document.getElementById('deleteVoice').addEventListener('click', () => {
        if (androidBridge()) androidBridge().deleteVoice();
    });

    if (androidBridge()) {
        androidBridge().requestVoiceState();
    } else {
        setVoiceStatus('Recording needs the app.');
    }
    requestAnimationFrame(drawPitchTrace);
}

function setVoiceStatus(text) {
    const status = document.getElementById('status');
    if (status) status.textContent = text;
}

// Called by the app with the recording state: none, recording, ready, or playing.
window.onVoiceState = (state) => {
    voiceState = state;
    const rec = document.getElementById('rec');
    if (!rec) return;
    const recording = state === 'recording';
    rec.classList.toggle('playing', recording);
    rec.setAttribute('aria-label', recording ? 'Stop recording' : 'Record');
    rec.querySelector('.play-icon').innerHTML = recording ? '&#9632;' : '&#9679;';

    const hasTake = state === 'ready' || state === 'playing';
    const playButton = document.getElementById('playVoice');
    playButton.disabled = !hasTake && state !== 'playing';
    playButton.textContent = state === 'playing' ? 'Stop' : 'Play';
    document.getElementById('deleteVoice').disabled = !hasTake;

    const labels = {
        none: 'No recording yet. Tap the red button to record.',
        recording: 'Recording. Tap the button to stop.',
        ready: 'Saved. Play it back or delete it.',
        playing: 'Playing.',
    };
    setVoiceStatus(labels[state] || '');
};

// Called by the app when a voice action fails. message is plain text.
window.onVoiceError = (message) => setVoiceStatus(message);

// ---- Pitch display

// Called by the app with each smoothed pitch reading from the native side.
// Detection and smoothing run natively. Here we only draw the result.
//   voiced: a note is held. midi: smoothed pitch (69 = A4).
//   noteMidi: the note name to show. cents: offset from that note.
window.onPitch = (voiced, midi, noteMidi, cents, confidence) => {
    if (!document.getElementById('pitchNote')) return;  // not on the voice page

    const now = performance.now();
    pitchHistory.push({ t: now, voiced: voiced, midi: midi });
    while (pitchHistory.length && pitchHistory[0].t < now - TRACE_SECONDS * 1000) {
        pitchHistory.shift();
    }
    if (voiced) pitchCenter = noteMidi;

    const note = document.getElementById('pitchNote');
    const centsEl = document.getElementById('pitchCents');
    const hz = document.getElementById('pitchHz');
    if (!voiced) {
        note.textContent = '–';
        centsEl.innerHTML = '&nbsp;';
        centsEl.classList.remove('in-tune');
        hz.textContent = 'Sing or hum into the microphone';
        return;
    }

    const rounded = Math.round(cents);
    note.textContent = NOTE_NAMES[((noteMidi % 12) + 12) % 12];  // name only, no octave
    centsEl.textContent = (rounded >= 0 ? '+' : '−') + Math.abs(rounded) + ' cents';
    centsEl.classList.toggle('in-tune', Math.abs(rounded) <= 10);
    hz.textContent = (440 * Math.pow(2, (midi - 69) / 12)).toFixed(1) + ' Hz';
};

// The trace is a ruler of note names, one row per semitone. The middle row is
// the current note. The line shows how far above or below it the voice is,
// over the last few seconds.
const TRACE_SECONDS = 4;
const TRACE_ROWS = 5;  // semitones visible at once
let pitchHistory = [];
let pitchCenter = 60;

function drawPitchTrace() {
    const canvas = document.getElementById('pitchTrace');
    if (!canvas) return;  // left the voice page: stop drawing
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const labelWidth = 34;
    const plotLeft = labelWidth;
    const plotWidth = w - labelWidth;
    const pxPerSemitone = h / TRACE_ROWS;
    const yFor = (m) => h / 2 - (m - pitchCenter) * pxPerSemitone;

    // Note-name ruler: one line per semitone.
    ctx.font = '12px -apple-system, Roboto, sans-serif';
    ctx.textBaseline = 'middle';
    const lowest = Math.ceil(pitchCenter - TRACE_ROWS / 2);
    const highest = Math.floor(pitchCenter + TRACE_ROWS / 2);
    for (let m = lowest; m <= highest; m++) {
        const y = yFor(m);
        const isCenter = m === pitchCenter;
        ctx.strokeStyle = isCenter ? 'rgba(159,180,255,0.7)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = isCenter ? 1.5 : 1;
        ctx.beginPath();
        ctx.moveTo(plotLeft, y);
        ctx.lineTo(w, y);
        ctx.stroke();
        ctx.fillStyle = isCenter ? '#9fb4ff' : '#8a8fa3';
        ctx.fillText(NOTE_NAMES[((m % 12) + 12) % 12], 0, y);
    }

    // The pitch line over the last TRACE_SECONDS. Gaps where nothing was voiced.
    const now = performance.now();
    const xFor = (t) => plotLeft + plotWidth * (1 - (now - t) / (TRACE_SECONDS * 1000));
    ctx.strokeStyle = '#f093fb';
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    let drawing = false;
    for (const p of pitchHistory) {
        if (!p.voiced) {
            drawing = false;
            continue;
        }
        const x = xFor(p.t);
        const y = yFor(p.midi);
        if (drawing) {
            ctx.lineTo(x, y);
        } else {
            ctx.moveTo(x, y);
            drawing = true;
        }
    }
    ctx.stroke();

    // Dot at the newest reading.
    const last = pitchHistory[pitchHistory.length - 1];
    if (last && last.voiced) {
        ctx.fillStyle = '#f093fb';
        ctx.beginPath();
        ctx.arc(xFor(last.t), yFor(last.midi), 4, 0, Math.PI * 2);
        ctx.fill();
    }

    requestAnimationFrame(drawPitchTrace);
}

// ---- Routing

// Pages of the major scale exercise are #/major/<pattern>/<key>, where pattern
// is 0 to 2 and key is the pitch class (0 = C, 1 = C#, ...).
function route() {
    const match = location.hash.match(/^#\/major\/(\d+)\/(\d+)$/);
    const pattern = match ? Number(match[1]) : -1;
    const pc = match ? Number(match[2]) : -1;
    const inst = match && pattern < PATTERNS.length && pc < 12
        ? buildExercise(pattern, pc) : null;
    const onVoice = location.hash === '#/voice';
    const onDrums = location.hash === '#/drums';
    const onBeat = location.hash === '#/beat';

    if (!onDrums) stopDrums();  // silences drums and cancels a page still loading
    if (!onBeat) stopBeat();    // stops the beat when leaving its page

    if (androidBridge()) {
        // Leaving this score, or moving to another page or key, pauses it.
        if (currentExercise && (!inst || inst.id !== currentExercise.id) &&
            loadedId === currentExercise.id) {
            androidBridge().pausePlayback();
            playState = 'paused';
        }
        if (onVoicePage && !onVoice) androidBridge().stopVoice();
    }
    onVoicePage = false;

    // The exercise page fills the screen and does not scroll.
    const fullScreen = !!inst || onBeat;
    app.classList.toggle('exercise-page', fullScreen);
    document.body.classList.toggle('exercise-page', fullScreen);

    if (inst) {
        renderExercise(inst);
    } else if (onBeat) {
        renderBeat();
    } else if (onVoice) {
        renderVoice();
    } else if (onDrums) {
        renderDrums();
    } else {
        renderHome();
    }
}

window.addEventListener('hashchange', route);
route();

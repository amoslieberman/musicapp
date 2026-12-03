// Lessons. Every exercise page is built from a lesson file in lessons/ (schema version 1,
// described in docs/lesson-schema.md). This file loads and checks a lesson, builds its page
// from the lesson's views, and runs its playback on the native engine. The views are in
// view-roll.js, view-sheet.js and view-drums.js. Loaded before app.js, which calls
// renderLesson() and stopLesson() from its router, and forwards the microphone pitch to
// lessonOnPitch().

const LESSON_SCHEMA_VERSION = 1;
const LESSON_VIEW_TYPES = ['roll', 'sheet', 'barLabel', 'drumGrid', 'drumKit'];

// Drum names in a lesson, and the key each plays on in the native sampler. Keep in step with
// DRUM_FILES in MainActivity.kt.
const DRUM_KEYS = { kick: 24, snare: 25, hat: 26, ride: 27, tom: 28 };
const DRUM_KIT_SIZE = 5;          // how many drum samples the app loads

const LESSON_TOTAL_BARS = 128;    // "repeat": 0 plays a lesson's bars this many times over
const LESSON_VELOCITY = 0.8;      // a note with no velocity
const LESSON_STATUS = {
    playing: 'Playing',
    paused: 'Paused',
    finished: 'Finished. Tap play to go again.',
    stopped: 'Tap play to start',
};
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const KEY_LABELS = ['C', 'C#/Db', 'D', 'D#/Eb', 'E', 'F', 'F#/Gb', 'G', 'G#/Ab', 'A', 'A#/Bb', 'B'];

// ---- Loading

let lessonIndexPromise = null;   // the ids of every lesson, in display order
const lessonPromises = new Map(); // id -> { lesson, errors }

// Reads a JSON file from the app's assets (in the app) or from the server (in a browser).
async function readLessonFile(path) {
    const bridge = androidBridge();
    if (bridge && typeof bridge.readLesson === 'function') {
        const text = bridge.readLesson(path);
        if (!text) throw new Error(`Missing ${path}`);
        return JSON.parse(text);
    }
    const response = await fetch(path);
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${path}`);
    return response.json();
}

function lessonIndex() {
    if (!lessonIndexPromise) {
        lessonIndexPromise = readLessonFile('lessons/index.json').then((index) => index.lessons);
    }
    return lessonIndexPromise;
}

// Loads one lesson by id, checks it, and returns { lesson, errors }. A lesson with errors is
// not shown; its errors are listed on the page instead.
function loadLesson(id) {
    if (!lessonPromises.has(id)) {
        const promise = readLessonFile(`lessons/${id}.json`)
            .then((data) => {
                const errors = validateLesson(data);
                return { lesson: errors.length ? null : normalizeLesson(data), errors, id, raw: data };
            })
            .catch((err) => ({ lesson: null, errors: [String(err.message || err)], id, raw: null }));
        lessonPromises.set(id, promise);
    }
    return lessonPromises.get(id);
}

// Every lesson in the index, in order.
function loadAllLessons() {
    return lessonIndex().then((ids) => Promise.all(ids.map((id) => loadLesson(id))));
}

// ---- Checking a lesson

// Returns a list of problems. An empty list means the lesson can be shown.
function validateLesson(l) {
    if (!l || typeof l !== 'object' || Array.isArray(l)) return ['The file is not a lesson object.'];
    const errors = [];
    const check = (ok, message) => { if (!ok) errors.push(message); };
    const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);

    check(l.schemaVersion === LESSON_SCHEMA_VERSION, `schemaVersion must be ${LESSON_SCHEMA_VERSION}.`);
    check(typeof l.id === 'string' && l.id.length > 0, 'id is required.');
    check(typeof l.title === 'string' && l.title.length > 0, 'title is required.');
    check(typeof l.section === 'string' && l.section.length > 0, 'section is required.');
    check(l.tempo && isNumber(l.tempo.bpm), 'tempo.bpm is required.');
    if (l.tempo && isNumber(l.tempo.bpm)) {
        const min = isNumber(l.tempo.min) ? l.tempo.min : 40;
        const max = isNumber(l.tempo.max) ? l.tempo.max : 200;
        check(l.tempo.bpm >= min && l.tempo.bpm <= max, 'tempo.bpm is outside tempo.min and tempo.max.');
    }
    if (l.meter) {
        check(Number.isInteger(l.meter.beats) && l.meter.beats > 0, 'meter.beats must be a positive whole number.');
        check(!l.meter.beatType || l.meter.beatType === 4, 'meter.beatType must be 4 (quarter notes).');
    }
    check(!l.repeat || (Number.isInteger(l.repeat) && l.repeat >= 0), 'repeat must be a whole number, 0 or more.');
    check(!l.swing || typeof l.swing === 'boolean', 'swing must be true or false.');
    check((l.measures ? 1 : 0) + (l.events ? 1 : 0) === 1, 'A lesson needs exactly one of measures or events.');
    check(Array.isArray(l.views) && l.views.length > 0, 'views must list at least one view.');
    check(!l.bars || (Array.isArray(l.bars) && l.bars.every((b) => b && typeof b === 'object')),
        'bars must be a list of objects.');

    if (Array.isArray(l.events)) {
        l.events.forEach((ev, i) => {
            const where = `events[${i}]`;
            check(ev && typeof ev.part === 'string', `${where}.part is required.`);
            check(ev && isNumber(ev.beat) && ev.beat >= 0, `${where}.beat must be 0 or more.`);
            check(ev && isNumber(ev.length) && ev.length > 0, `${where}.length must be more than 0.`);
            if (ev && ev.drum !== undefined) {
                check(Object.prototype.hasOwnProperty.call(DRUM_KEYS, ev.drum), `${where}.drum "${ev.drum}" is not a known drum.`);
            } else if (ev) {
                check(Number.isInteger(ev.pitch) && ev.pitch >= 21 && ev.pitch <= 108,
                    `${where}.pitch must be a MIDI note from 21 to 108.`);
            }
            check(!ev || ev.velocity === undefined || (isNumber(ev.velocity) && ev.velocity >= 0 && ev.velocity <= 1),
                `${where}.velocity must be from 0 to 1.`);
            check(!ev || ev.hand === undefined || ev.hand === 'R' || ev.hand === 'L',
                `${where}.hand must be R or L.`);
        });
    }

    if (Array.isArray(l.measures)) {
        l.measures.forEach((m, i) => {
            check(m && Array.isArray(m.events), `measures[${i}].events must be a list.`);
            ((m && m.events) || []).forEach((ev, j) => {
                const where = `measures[${i}].events[${j}]`;
                check(ev && (ev.type === 'note' || ev.type === 'rest'), `${where}.type must be note or rest.`);
                check(ev && /^\d+(\/\d+)?$/.test(String(ev.offsetQuarterNotes)), `${where}.offsetQuarterNotes must be a number or fraction.`);
                check(ev && /^\d+(\/\d+)?$/.test(String(ev.durationQuarterNotes)), `${where}.durationQuarterNotes must be a number or fraction.`);
                check(ev && ev.type === 'rest' || (ev && /^[A-G](#|b)?-?\d+$/.test(ev.pitch || '')),
                    `${where}.pitch must be a note name such as C4 or F#5.`);
            });
        });
    }

    const views = Array.isArray(l.views) ? l.views : [];
    for (const view of views) {
        const type = view && view.type;
        if (!LESSON_VIEW_TYPES.includes(type)) {
            // A view this app does not know is skipped, and the rest of the lesson still shows.
            console.warn(`Lesson ${l.id}: skipping unknown view "${type}"`);
            continue;
        }
        if (type === 'roll') check(Array.isArray(l.events), 'The roll view needs events.');
        if (type === 'sheet') check(Array.isArray(l.measures), 'The sheet view needs measures.');
        if (type === 'drumGrid') {
            check(Array.isArray(l.events) && l.events.some((ev) => ev.drum), 'The drumGrid view needs drum events.');
            check(Array.isArray(view.rows) && view.rows.every((r) => Object.prototype.hasOwnProperty.call(DRUM_KEYS, r)),
                'drumGrid.rows must list known drum names.');
        }
    }
    return errors;
}

// Fills in the defaults, so the rest of the code can rely on every field being there.
function normalizeLesson(l) {
    return {
        ...l,
        meter: { beats: 4, beatType: 4, showTimeSignature: false, ...(l.meter || {}) },
        tempo: { min: 40, max: 200, ...l.tempo },
        key: { tonic: 'C', signature: 'C', ...(l.key || {}) },
        swing: !!l.swing,
        repeat: l.repeat === undefined ? 1 : l.repeat,
        controls: { transpose: false, voice: false, ...(l.controls || {}) },
        series: l.series || null,
        views: l.views.filter((v) => LESSON_VIEW_TYPES.includes(v.type)),
    };
}

// ---- Turning a lesson into a timeline

// The note name of a pitch class, as used for the key and the solfège.
function pitchClassOf(name) {
    return NOTE_NAMES.indexOf(name);
}

// Expands the events of a timeline lesson: repeats the bars, and moves the pitches by shift
// semitones (for the key). Returns each note with its beat, length, key and velocity.
function lessonTimeline(lesson, shift) {
    const per = lesson.meter.beats;
    const events = lesson.events;
    const endBeat = Math.max(...events.map((ev) => ev.beat + ev.length));
    const cycleBars = lesson.bars ? lesson.bars.length : Math.max(1, Math.ceil(endBeat / per));
    const cycleBeats = cycleBars * per;
    const repeats = lesson.repeat === 0 ? Math.ceil(LESSON_TOTAL_BARS / cycleBars) : lesson.repeat;
    const notes = [];
    for (let r = 0; r < repeats; r++) {
        for (const ev of events) {
            notes.push({
                key: ev.drum ? DRUM_KEYS[ev.drum] : ev.pitch + shift,
                beat: ev.beat + r * cycleBeats,
                length: ev.length,
                velocity: ev.velocity === undefined ? LESSON_VELOCITY : ev.velocity,
                drum: ev.drum || null,
                pitch: ev.drum ? null : ev.pitch + shift,
                hand: ev.hand || null,
                target: !!ev.target,
            });
        }
    }
    return notes;
}

// The bars of a lesson as the views see them: one entry per bar in the cycle.
function lessonBarCount(lesson) {
    return lesson.measures ? lesson.measures.length : lesson.bars ? lesson.bars.length : 1;
}

// ---- Page state

let lessonOpen = false;          // a lesson page is on screen
let lessonToken = 0;             // a lesson that was left before it loaded is not drawn
let active = null;               // { lesson, tonic, shift, views: [...] } for the page on screen
let lessonBpm = 120;             // the tempo of the page on screen
let lessonLoaded = false;        // a score is loaded in the engine
let lessonPlayState = 'stopped'; // playing, paused, finished or stopped
let lessonPlayhead = 0;          // the engine's playhead, in beats, for the page on screen
let micOn = false;               // the microphone is open for the meter

function setLessonStatus(text) {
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

// The whole score for the page on screen, as the engine takes it: every note with its beat,
// length, key and velocity, at the page's tempo.
function lessonScoreJson() {
    const { lesson, shift } = active;
    const notes = lesson.measures
        ? sheetPlaybackNotes(lesson)
        : lessonTimeline(lesson, shift).map((n) => ({
            key: n.key, beat: n.beat, length: n.length, velocity: n.velocity,
        }));
    return JSON.stringify({ bpm: lessonBpm, notes });
}

// Starts the score from the beginning (play button), or moves to a beat (tap or drag).
// Plays from there if play is true; the engine keeps one tempo for the loaded score.
function lessonSeek(beat, play) {
    const bridge = androidBridge();
    if (!bridge) {
        setLessonStatus('Playback needs the app.');
        return;
    }
    if (lessonLoaded) {
        if (play && lessonPlayState !== 'playing') bridge.setTempo(lessonBpm);
        bridge.seekPlayback(beat, play);
    } else {
        lessonLoaded = true;
        bridge.playExerciseFrom(lessonScoreJson(), beat, play);
    }
    lessonPlayhead = beat;
}

function onLessonPlayClick() {
    const bridge = androidBridge();
    if (!bridge) {
        setLessonStatus('Playback needs the app.');
        return;
    }
    if (lessonLoaded && (lessonPlayState === 'playing' || lessonPlayState === 'paused')) {
        // Resume or pause the score already loaded.
        if (lessonPlayState === 'paused') bridge.setTempo(lessonBpm);
        bridge.togglePlayback();
    } else {
        lessonLoaded = true;
        lessonPlayhead = 0;
        bridge.playExercise(lessonScoreJson());
    }
}

// Changing the tempo pauses nothing: the score keeps its place at the new speed.
function onLessonTempoChange(bpm) {
    lessonBpm = bpm;
    const label = document.getElementById('tempoValue');
    if (label) label.textContent = bpm;
    const bridge = androidBridge();
    if (bridge) bridge.setTempo(bpm);
}

// Called by app.js when a lesson page is left: pauses the score and closes the microphone.
function stopLesson() {
    lessonToken++;
    if (!lessonOpen) return;
    lessonOpen = false;
    const bridge = androidBridge();
    if (bridge && lessonLoaded) bridge.pausePlayback();
    lessonLoaded = false;
    lessonPlayState = 'stopped';
    lessonPlayhead = 0;
    if (active) active.views.forEach((v) => v.unmount && v.unmount());
    active = null;
    stopMic();
}

// ---- Microphone meter (shown when the lesson's controls ask for it)

function startMic() {
    micOn = true;
    const bridge = androidBridge();
    if (bridge) {
        bridge.listenForPitch();
    } else {
        const info = document.getElementById('micInfo');
        if (info) info.textContent = 'Microphone needs the app';
    }
}

function stopMic() {
    if (!micOn) return;
    micOn = false;
    const bridge = androidBridge();
    if (bridge) bridge.stopVoice();
}

// The meter shows how loud the microphone hears, and which note it hears.
function updateMicMeter(voiced, noteMidi, cents, rms) {
    const level = document.getElementById('micLevel');
    const info = document.getElementById('micInfo');
    if (!level || !info) return;
    level.style.width = Math.round(Math.min(1, rms * 6) * 100) + '%';
    if (voiced) {
        const c = Math.round(cents);
        info.textContent = `Hearing ${NOTE_NAMES[((noteMidi % 12) + 12) % 12]} ` +
            `${c >= 0 ? '+' : '−'}${Math.abs(c)} cents`;
    } else {
        info.textContent = rms > 0.01 ? 'Hearing sound, no clear pitch' : 'Hearing nothing yet';
    }
}

// Called by app.js with each pitch reading from the microphone.
function lessonOnPitch(voiced, midi, noteMidi, cents, rms) {
    if (micOn) updateMicMeter(voiced, noteMidi, cents, rms);
    if (lessonOpen && active) {
        active.views.forEach((v) => v.pitch && v.pitch(voiced, midi));
    }
}

// ---- Page

function esc(text) {
    return String(text).replace(/[&<>"']/g, (c) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
}

// Builds the page for a lesson, and then its views. pc is the key (0 = C, 1 = C#, ...).
async function renderLesson(id, pc) {
    stopLesson();
    lessonOpen = true;
    const token = lessonToken;
    app.innerHTML = '<a class="back" href="#/">&larr; Exercises</a><p class="status">Loading&hellip;</p>';

    const { lesson, errors } = await loadLesson(id);
    if (token !== lessonToken) return;  // left before it loaded
    if (!lesson) {
        app.innerHTML = `
            <a class="back" href="#/">&larr; Exercises</a>
            <h1>This lesson could not be shown</h1>
            <ul class="errors">${errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`;
        return;
    }

    const all = await loadAllLessons();
    if (token !== lessonToken) return;

    const tonic = pc === undefined ? 0 : pc;
    const shift = tonic - pitchClassOf(lesson.key.tonic);
    lessonBpm = lesson.tempo.bpm;
    lessonPlayhead = 0;
    lessonPlayState = 'stopped';
    lessonLoaded = false;
    const sheet = lesson.views.some((v) => v.type === 'sheet');
    app.classList.toggle('piano-page', sheet);
    app.classList.toggle('roll-page', lesson.views.some((v) => v.type === 'roll'));

    const heading = lesson.series ? lesson.series.name : lesson.title;
    const keySelect = lesson.controls.transpose
        ? `<label class="key-label">Key
               <select id="key" class="key-select">${KEY_LABELS.map((label, p) =>
                   `<option value="${p}"${p === tonic ? ' selected' : ''}>${label}</option>`).join('')}</select>
           </label>`
        : '';
    const viewHosts = lesson.views.map((v) => `<div class="lesson-view" data-view="${v.type}"></div>`).join('');
    const mic = lesson.controls.voice
        ? `<div class="mic">
               <div class="mic-bar"><div id="micLevel" class="mic-level"></div></div>
               <p id="micInfo" class="mic-info">Microphone: starting</p>
           </div>`
        : '';

    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <div class="top-row">
            <h1>${esc(heading)}</h1>
            ${keySelect}
        </div>
        <p class="desc">${esc(lesson.description)}</p>
        <div id="lessonViews" class="lesson-views">${viewHosts}</div>
        <div class="${sheet ? 'piano-controls' : 'lesson-controls'}">
            ${mic}
            <div class="tempo">
                <label for="tempo">Tempo <span id="tempoValue">${lessonBpm}</span> BPM</label>
                <input id="tempo" type="range" min="${lesson.tempo.min}" max="${lesson.tempo.max}"
                       step="1" value="${lessonBpm}">
            </div>
            <button id="play" class="play" type="button" aria-label="Play">
                <span class="play-icon">&#9654;</span>
            </button>
            <p id="status" class="status">Tap play to start</p>
        </div>
        ${pagerHtml(lesson, all, tonic)}`;

    document.getElementById('play').addEventListener('click', onLessonPlayClick);
    const tempo = document.getElementById('tempo');
    tempo.addEventListener('input', () => {
        document.getElementById('tempoValue').textContent = tempo.value;
    });
    tempo.addEventListener('change', () => onLessonTempoChange(Number(tempo.value)));
    const keyEl = document.getElementById('key');
    if (keyEl) {
        keyEl.addEventListener('change', (e) => {
            location.hash = '#/lesson/' + lesson.id + '/' + e.target.value;
        });
    }

    // The views are built from the lesson, in the order it lists them.
    const ctx = {
        lesson,
        tonic: NOTE_NAMES[tonic],
        shift,
        bars: lessonBarCount(lesson),
        seek: lessonSeek,
        loaded: () => lessonLoaded,
        playhead: () => lessonPlayhead,
        playState: () => lessonPlayState,
        timeline: () => lessonTimeline(lesson, shift),
    };
    active = { lesson, tonic: ctx.tonic, shift, views: [] };
    lesson.views.forEach((view) => {
        const host = app.querySelector(`.lesson-view[data-view="${view.type}"]`);
        const mount = LESSON_MOUNTS[view.type];
        active.views.push(mount(host, ctx, view));
    });

    showLessonState(lessonPlayState);
    if (lesson.controls.voice) startMic();
}

// Views are mounted by type. Each returns an object with optional playhead(beat),
// state(name), noteOn(beat, key), pitch(voiced, midi) and unmount() methods.
const LESSON_MOUNTS = {
    roll: (host, ctx, view) => mountRoll(host, ctx, view),
    sheet: (host, ctx, view) => mountSheet(host, ctx, view),
    barLabel: (host, ctx, view) => mountBarLabel(host, ctx, view),
    drumGrid: (host, ctx, view) => mountDrumGrid(host, ctx, view),
    drumKit: (host, ctx, view) => mountDrumKit(host, ctx, view),
};

// Shows the play button and status for the state of the score.
function showLessonState(state) {
    setPlayButton(state);
    setLessonStatus(LESSON_STATUS[state] || '');
}

// Previous and next lessons in the same series. The key stays the same.
function pagerHtml(lesson, all, tonic) {
    if (!lesson.series) return '';
    const series = all
        .filter((x) => x.lesson && x.lesson.series && x.lesson.series.id === lesson.series.id)
        .map((x) => x.lesson)
        .sort((a, b) => a.series.order - b.series.order);
    const at = series.findIndex((l) => l.id === lesson.id);
    const keyPart = lesson.controls.transpose ? '/' + tonic : '';
    const link = (l, label) => l
        ? `<a class="pill" href="#/lesson/${l.id}${keyPart}">${label}</a>`
        : `<span class="pill" aria-disabled="true">${label}</span>`;
    return `
        <nav class="pager">
            ${link(series[at - 1], '&larr; Previous')}
            <span class="pager-count">${esc(lesson.title)} ${at + 1} of ${series.length}</span>
            ${link(series[at + 1], 'Next &rarr;')}
        </nav>`;
}

// ---- Playback events from the engine

window.onPlaybackState = (state) => {
    if (!lessonOpen || !active) return;
    lessonPlayState = state;
    showLessonState(state);
    active.views.forEach((v) => v.state && v.state(state));
};

// Called by the app on every tick with the engine's playhead, in beats.
window.onPlayhead = (beat) => {
    if (!lessonOpen || !active) return;
    lessonPlayhead = beat;
    active.views.forEach((v) => v.playhead && v.playhead(beat));
};

// Called by the app for each note as it sounds. beat is the score position, key the MIDI key.
window.onNoteOn = (beat, key) => {
    if (!lessonOpen || !active) return;
    active.views.forEach((v) => v.noteOn && v.noteOn(beat, key));
};

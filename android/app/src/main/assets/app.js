// Exercise data. Each note is { key (MIDI), beat, length (beats) }.
const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

function noteName(midi) {
    return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

// One note per beat, each lasting 0.9 of a beat so there is a small gap.
function notesOnBeats(keys) {
    return keys.map((key, i) => ({ key: key, beat: i, length: 0.9 }));
}

const EXERCISES = [
    {
        id: 'c-major-scale',
        title: 'C Major Scale',
        level: 'Beginner',
        description: 'Sing the C major scale up one octave, one note per beat.',
        bpm: 120,
        notes: notesOnBeats([60, 62, 64, 65, 67, 69, 71, 72]),
    },
];

// Demo pages that are not exercises. They show on the home list too.
const DEMOS = [
    {
        id: 'voice',
        title: 'Voice Recording',
        level: 'Demo',
        description: 'Record a short take, play it back, then delete it. It stays on this phone.',
        href: '#/voice',
    },
];

const app = document.getElementById('app');
let currentExercise = null;
let onVoicePage = false;
let voiceState = 'none';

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
        <ul id="list" class="list"></ul>`;

    const search = document.getElementById('search');
    search.addEventListener('input', () => renderList(search.value));
    renderList('');
}

function renderList(query) {
    const q = query.trim().toLowerCase();
    const items = [
        ...EXERCISES.map((ex) => ({ ...ex, href: '#/exercise/' + ex.id })),
        ...DEMOS,
    ];
    const matches = items.filter((item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.level.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q));

    const list = document.getElementById('list');
    if (matches.length === 0) {
        list.innerHTML = '<li class="empty">No exercises match.</li>';
        return;
    }
    list.innerHTML = matches.map((item) => `
        <li>
            <a class="card" href="${esc(item.href)}">
                <span class="level">${esc(item.level)}</span>
                <span class="title">${esc(item.title)}</span>
                <span class="desc">${esc(item.description)}</span>
            </a>
        </li>`).join('');
}

// ---- Exercise

function renderExercise(ex) {
    currentExercise = ex;
    const noteBoxes = ex.notes.map((n) =>
        `<div class="note" data-key="${n.key}" data-beat="${n.beat}">${noteName(n.key)}</div>`
    ).join('');

    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <h1>${esc(ex.title)}</h1>
        <p class="desc">${esc(ex.description)}</p>
        <div class="notes">${noteBoxes}</div>
        <button id="play" class="play" type="button" aria-label="Play">
            <span class="play-icon">&#9654;</span>
        </button>
        <p id="status" class="status">Tap play to start</p>`;

    document.getElementById('play').addEventListener('click', onPlayClick);
}

function onPlayClick() {
    const ex = currentExercise;
    const bridge = androidBridge();
    if (!ex) return;
    if (!bridge) {
        setStatus('Playback needs the app.');
        return;
    }
    if (ex.state === 'playing' || ex.state === 'paused') {
        bridge.togglePlayback();  // pause or resume
    } else {
        // Ready or finished: load the exercise and start it from the beginning.
        bridge.playExercise(JSON.stringify({ bpm: ex.bpm, notes: ex.notes }));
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
    if (!currentExercise) return;  // not on an exercise page
    currentExercise.state = state;
    setPlayButton(state);
    const labels = {
        playing: 'Playing',
        paused: 'Paused',
        finished: 'Finished. Tap play to go again.',
    };
    setStatus(labels[state] || '');
};

// Called by the app for each note as it sounds. beat is the score position.
window.onNoteOn = (beat, key) => {
    const notes = document.querySelectorAll('.note');
    notes.forEach((el) => {
        const sameKey = Number(el.dataset.key) === key;
        const sameBeat = Math.abs(Number(el.dataset.beat) - beat) < 0.1;
        if (sameKey && sameBeat) {
            el.classList.add('lit');
            setTimeout(() => el.classList.remove('lit'), 350);
        }
    });
};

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

function route() {
    const match = location.hash.match(/^#\/exercise\/(.+)$/);
    const ex = match && EXERCISES.find((e) => e.id === match[1]);
    const onVoice = location.hash === '#/voice';

    if (androidBridge()) {
        if (currentExercise && !ex) androidBridge().pausePlayback();
        if (onVoicePage && !onVoice) androidBridge().stopVoice();
    }
    onVoicePage = false;

    if (ex) {
        renderExercise(ex);
    } else if (onVoice) {
        renderVoice();
    } else {
        renderHome();
    }
}

window.addEventListener('hashchange', route);
route();

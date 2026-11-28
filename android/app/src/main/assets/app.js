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

const app = document.getElementById('app');
let currentExercise = null;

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
    const matches = EXERCISES.filter((ex) =>
        !q ||
        ex.title.toLowerCase().includes(q) ||
        ex.level.toLowerCase().includes(q) ||
        ex.description.toLowerCase().includes(q));

    const list = document.getElementById('list');
    if (matches.length === 0) {
        list.innerHTML = '<li class="empty">No exercises match.</li>';
        return;
    }
    list.innerHTML = matches.map((ex) => `
        <li>
            <a class="card" href="#/exercise/${esc(ex.id)}">
                <span class="level">${esc(ex.level)}</span>
                <span class="title">${esc(ex.title)}</span>
                <span class="desc">${esc(ex.description)}</span>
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
    if (currentExercise) currentExercise.state = state;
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

// ---- Routing

function route() {
    const match = location.hash.match(/^#\/exercise\/(.+)$/);
    const ex = match && EXERCISES.find((e) => e.id === match[1]);
    if (currentExercise && !ex && androidBridge()) {
        // Leaving an exercise: stop its playback.
        androidBridge().pausePlayback();
    }
    if (ex) {
        renderExercise(ex);
    } else {
        renderHome();
    }
}

window.addEventListener('hashchange', route);
route();

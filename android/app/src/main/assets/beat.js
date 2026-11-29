// Standard beat: closed hi-hat on every eighth note, bass drum on beat 1 (a
// whole note per bar), snare on beats 2 and 4. Shown as a 16th-note grid that
// lights up each step as it sounds. Uses the GSCW samples and the Web Audio
// helpers from drums.js. Loaded after drums.js; app.js calls renderBeat() and
// stopBeat() from its router.

const BEAT_BPM_MIN = 40;
const BEAT_BPM_MAX = 200;
const BEAT_LOOKAHEAD_S = 0.12;  // how far ahead hits are queued
const BEAT_TICK_MS = 25;        // how often the scheduler checks the queue
const BEAT_STEPS = 16;          // 16th notes per bar (4/4)
const BEAT_HIGHLIGHT_MS = 120;  // how long a hit cell stays lit

const BEAT_SAMPLE_BASE =
    'https://raw.githubusercontent.com/gregharvey/drum-samples/master/GSCW%20Drums%20Kit%201%20Samples/';

// One row of the grid. steps are the 16th-note positions (0..15) that sound it.
// Beat 1 is step 0, beat 2 is step 4, beat 3 is step 8, beat 4 is step 12.
const BEAT_ROWS = [
    {
        label: 'Hi-hat',
        file: 'HHats-CL-V01-SABIAN-AAX.wav',
        steps: [0, 2, 4, 6, 8, 10, 12, 14],
    },
    { label: 'Bass', file: 'Kick-V01-Yamaha-16x16.wav', steps: [0] },
    { label: 'Snare', file: 'SNARE-V01-CustomWorks-6x13.wav', steps: [4, 12] },
];

let beatBpm = 100;
let beatOn = false;
let beatToken = 0;       // a start that was stopped before its samples loaded is ignored
let beatTimer = null;
let beatFrameId = null;  // requestAnimationFrame id for the grid highlight
let beatNextTime = 0;    // audio time of the next 16th note
let beatIndex = 0;       // 16th notes scheduled so far
let beatBuffers = null;  // decoded sample per row, in BEAT_ROWS order
const beatSources = new Set();
const beatQueue = [];    // {time, step, rows} for steps not yet shown on the grid

function beatStepSeconds() {
    return 60 / beatBpm / 4;
}

// Plays the rows that have a hit on this step, and queues the step for the grid.
function scheduleBeatStep(time, step) {
    const ctx = drumContext();
    const rows = [];
    BEAT_ROWS.forEach((row, r) => {
        if (!row.steps.includes(step)) return;
        rows.push(r);
        const src = ctx.createBufferSource();
        src.buffer = beatBuffers[r];
        src.connect(ctx.destination);
        src.start(time);
        beatSources.add(src);
        src.onended = () => beatSources.delete(src);
    });
    beatQueue.push({ time, step, rows });
}

// Schedules every 16th note that falls inside the lookahead window.
function beatPump() {
    const ctx = drumContext();
    while (beatNextTime < ctx.currentTime + BEAT_LOOKAHEAD_S) {
        scheduleBeatStep(beatNextTime, beatIndex % BEAT_STEPS);
        beatNextTime += beatStepSeconds();
        beatIndex++;
    }
}

// Lights the step's column and flashes the cells that sound on it.
function showBeatStep(event) {
    const grid = document.getElementById('beatGrid');
    if (!grid) return;
    grid.querySelectorAll('.beat-cell.current').forEach((el) => el.classList.remove('current'));
    grid.querySelectorAll(`[data-step="${event.step}"]`).forEach((el) => el.classList.add('current'));
    for (const r of event.rows) {
        const cell = grid.querySelector(`[data-row="${r}"][data-step="${event.step}"]`);
        if (!cell) continue;
        cell.classList.add('hit');
        setTimeout(() => cell.classList.remove('hit'), BEAT_HIGHLIGHT_MS);
    }
}

// Runs every animation frame. Shows each queued step once the audio reaches it.
// The output latency is subtracted so the grid matches what you hear.
function beatFrame() {
    const ctx = drumContext();
    const heard = ctx.currentTime - (ctx.outputLatency || 0);
    while (beatQueue.length && beatQueue[0].time <= heard) {
        showBeatStep(beatQueue.shift());
    }
    if (beatOn) beatFrameId = requestAnimationFrame(beatFrame);
}

function setBeatUi(state) {
    const button = document.getElementById('beatPlay');
    const status = document.getElementById('beatStatus');
    if (!button || !status) return;
    const playing = state === 'playing';
    button.classList.toggle('playing', playing);
    button.innerHTML = playing ? '&#9632;' : '&#9654;';
    button.setAttribute('aria-label', playing ? 'Stop' : 'Play');
    status.textContent = {
        loading: 'Loading samples…',
        playing: 'Playing',
        stopped: 'Tap play to start',
        error: "Couldn't load the samples. Check your internet connection.",
    }[state];
}

function startBeat() {
    const token = ++beatToken;
    beatOn = true;
    drumContext().resume();  // Android can leave the context suspended until a tap
    setBeatUi('loading');

    Promise.all(BEAT_ROWS.map((row) => loadDrumBuffer(BEAT_SAMPLE_BASE + row.file)))
        .then((buffers) => {
            if (token !== beatToken) return;
            beatBuffers = buffers;
            const ctx = drumContext();
            beatIndex = 0;
            beatNextTime = ctx.currentTime + 0.1;  // start a moment after the tap
            beatPump();
            beatTimer = setInterval(beatPump, BEAT_TICK_MS);
            beatFrameId = requestAnimationFrame(beatFrame);
            setBeatUi('playing');
        })
        .catch(() => {
            if (token !== beatToken) return;
            beatOn = false;
            setBeatUi('error');
        });
}

// Stops the beat and anything already scheduled. Safe to call when it is not playing.
function stopBeat() {
    beatToken++;
    beatOn = false;
    if (beatTimer !== null) {
        clearInterval(beatTimer);
        beatTimer = null;
    }
    if (beatFrameId !== null) {
        cancelAnimationFrame(beatFrameId);
        beatFrameId = null;
    }
    for (const src of beatSources) {
        try { src.stop(); } catch (_) { /* already stopped */ }
    }
    beatSources.clear();
    beatQueue.length = 0;
    const grid = document.getElementById('beatGrid');
    if (grid) grid.querySelectorAll('.current, .hit').forEach((el) => el.classList.remove('current', 'hit'));
    if (document.getElementById('beatPlay')) setBeatUi('stopped');
}

// Changing tempo takes effect on the next 16th note, so playback keeps going.
function onBeatTempoChange(bpm) {
    beatBpm = bpm;
    const label = document.getElementById('beatTempoValue');
    if (label) label.textContent = bpm;
}

function beatGridHtml() {
    const head = `<div class="beat-label"></div>` +
        Array.from({ length: BEAT_STEPS }, (_, s) =>
            `<div class="beat-count${s % 4 === 0 ? ' beat-start' : ''}">${s % 4 === 0 ? s / 4 + 1 : ''}</div>`
        ).join('');
    const rows = BEAT_ROWS.map((row, r) =>
        `<div class="beat-label">${esc(row.label)}</div>` +
        Array.from({ length: BEAT_STEPS }, (_, s) => {
            const on = row.steps.includes(s) ? ' on' : '';
            const start = s % 4 === 0 ? ' beat-start' : '';
            return `<div class="beat-cell${on}${start}" data-row="${r}" data-step="${s}"></div>`;
        }).join('')
    ).join('');
    return head + rows;
}

function renderBeat() {
    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <h1>Standard Beat</h1>
        <p class="desc">Hi-hat on every eighth, bass on beat 1, snare on beats 2 and 4.</p>
        <div id="beatGrid" class="beat-grid">${beatGridHtml()}</div>
        <div class="tempo">
            <label for="beatTempo">Tempo <span id="beatTempoValue">${beatBpm}</span> BPM</label>
            <input id="beatTempo" type="range" min="${BEAT_BPM_MIN}" max="${BEAT_BPM_MAX}"
                   step="1" value="${beatBpm}">
        </div>
        <div class="beat-controls">
            <button id="beatPlay" class="play" type="button" aria-label="Play">&#9654;</button>
            <p id="beatStatus" class="status">Tap play to start</p>
        </div>`;

    document.getElementById('beatTempo').addEventListener('input', (e) => {
        onBeatTempoChange(Number(e.target.value));
    });
    document.getElementById('beatPlay').addEventListener('click', () => {
        if (beatOn) stopBeat();
        else startBeat();
    });
}

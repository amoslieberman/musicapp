// The app's pages: the home list, the voice and drum demos, and the router. Exercise pages are
// built from lesson files by lesson.js. Loaded last.

// Home list sections, in display order. Each lesson names one of them.
const SECTIONS = ['Vocals', 'Piano', 'Guitar', 'Drums', 'Backing Tracks'];

// The hummed scale exercise (hum.js). It is not a lesson file: it plays a recording.
const HUM_ENTRY = {
    section: 'Vocals',
    title: 'Hummed Scale',
    level: 'Beginner',
    description: 'Your hum moved onto a major scale that starts on the note you hummed.',
    href: '#/hum',
};

// Demo pages that are not exercises. They show on the home list after the lessons.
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
let onVoicePage = false;
let voiceState = 'none';
let homeItems = null;        // the home list's cards, once the lessons have loaded

function androidBridge() {
    return window.Android || null;
}

// ---- Home

function renderHome() {
    app.innerHTML = `
        <header class="top">
            <h1>Exercises</h1>
        </header>
        <input id="search" class="search" type="search"
               placeholder="Search exercises" aria-label="Search exercises">
        <div id="list"><p class="empty">Loading&hellip;</p></div>`;

    const search = document.getElementById('search');
    search.addEventListener('input', () => renderList(search.value));
    loadHomeItems()
        .then(() => renderList(search.value))
        .catch((err) => {
            console.error('The lessons did not load', err);
            const list = document.getElementById('list');
            if (list) list.innerHTML = '<p class="empty">The exercises could not be loaded.</p>';
        });
}

// One card per lesson, except that a series shows only its first page; the pages are reached
// from there with Next.
async function loadHomeItems() {
    if (homeItems) return;
    const all = await loadAllLessons();
    const lessons = all.filter((x) => {
        if (x.errors.length) console.warn(`Lesson ${x.id} was not shown:`, x.errors);
        return x.lesson && (!x.lesson.series || x.lesson.series.order === 1);
    }).map((x) => {
        const l = x.lesson;
        const s = l.series;
        return {
            section: l.section,
            title: s ? s.name : l.title,
            level: (s && s.level) || l.level,
            description: (s && s.description) || l.description,
            href: `#/lesson/${l.id}`,
        };
    });
    homeItems = lessons.concat(HUM_ENTRY, DEMOS);
}

// Shows each section with its exercises. While searching, sections with no matches are
// hidden. Empty sections say so when not searching.
function renderList(query) {
    const list = document.getElementById('list');
    if (!list || !homeItems) return;
    const q = query.trim().toLowerCase();
    const matches = (item) =>
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.level.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q);

    const html = SECTIONS.map((section) => {
        const cards = homeItems.filter((item) => item.section === section && matches(item));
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

    list.innerHTML = html || '<p class="empty">No exercises match.</p>';
}

// ---- Voice recording demo

function renderVoice() {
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
window.onPitch = (voiced, midi, noteMidi, cents, confidence, rms) => {
    lessonOnPitch(voiced, midi, noteMidi, cents, rms);  // the lesson's meter and alignment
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

// The trace is a ruler of note names, one row per semitone. The middle row is the current
// note. The line shows how far above or below it the voice is, over the last few seconds.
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

// Lesson pages are #/lesson/<id>, or #/lesson/<id>/<key> for a key (0 = C, 1 = C#, ...).
function route() {
    const lessonMatch = location.hash.match(/^#\/lesson\/([a-z0-9-]+)(?:\/(\d+))?$/);
    const onLesson = !!lessonMatch && (lessonMatch[2] === undefined || Number(lessonMatch[2]) < 12);
    const onVoice = location.hash === '#/voice';
    const onDrums = location.hash === '#/drums';
    const onHum = location.hash === '#/hum';

    if (!onDrums) stopDrums();    // silences drums and cancels a page still loading
    if (!onLesson) stopLesson();  // pauses the lesson and closes the microphone
    if (!onHum) stopHum();        // stops the hummed scale

    if (androidBridge() && onVoicePage && !onVoice) androidBridge().stopVoice();
    onVoicePage = false;

    // The lesson pages fill the screen and do not scroll.
    const fullScreen = onLesson || onHum;
    app.classList.toggle('exercise-page', fullScreen);
    app.classList.remove('piano-page', 'roll-page');  // a lesson sets these itself
    document.body.classList.toggle('exercise-page', fullScreen);

    if (onLesson) {
        renderLesson(lessonMatch[1], lessonMatch[2] === undefined ? 0 : Number(lessonMatch[2]));
    } else if (onVoice) {
        renderVoice();
    } else if (onDrums) {
        renderDrums();
    } else if (onHum) {
        renderHum();
    } else {
        renderHome();
    }
}

window.addEventListener('hashchange', route);
route();

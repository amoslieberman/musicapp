// Hummed scale: plays a recorded hum on a major scale. The note hummed is the tonic: the
// recording is moved to each note of the major scale that starts on it, and the scale plays
// up and back down. The recording is hum-sample.js (window.HUM_SAMPLE_B64, a WAV file
// in base64). Loaded after lesson.js; app.js calls renderHum() and stopHum() from its router.

const HUM_TEMPO = 100;                      // quarter notes per minute
const HUM_NOTE_SECONDS = 60 / HUM_TEMPO;    // one scale note per beat
const HUM_STEPS = [0, 2, 4, 5, 7, 9, 11, 12, 11, 9, 7, 5, 4, 2, 0];  // semitones above the tonic
const HUM_DEGREES = [1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1];  // scale degree of each note
const HUM_DEGREE_NAMES = ['do', 're', 'mi', 'fa', 'sol', 'la', 'ti', 'do'];  // shown for 1 to 8
const HUM_DETECT_RATE = 12000;              // the pitch is found on a copy at this rate
const HUM_FRAME = 512;                      // samples per pitch window at that rate
const HUM_HOP_S = 0.01;                     // time between pitch windows
const HUM_VOICED_RMS = 0.01;                // quieter than this is silence
const HUM_CLARITY = 0.7;                    // how periodic a window must be to count as pitched

let humBuffer = null;       // the decoded recording
let humAnalysis = null;     // { midi, loop: [start, end] | null, samples }
let humAudio = null;        // the Web Audio context, made on the first tap
let humPlaying = false;
let humOpen = false;
let humTimers = [];
let humSources = [];
let humPlan = [];           // what the last play sent, for checking: { midi, rate }

function humAudioContext() {
    if (!humAudio) humAudio = new (window.AudioContext || window.webkitAudioContext)();
    return humAudio;
}

// Pitch of one window of samples, in MIDI notes (fractional), or null if it is not pitched.
function humWindowPitch(x, rate) {
    let energy = 0;
    for (let i = 0; i < x.length; i++) energy += x[i] * x[i];
    if (Math.sqrt(energy / x.length) < HUM_VOICED_RMS) return null;
    const minLag = Math.floor(rate / 1000);
    const maxLag = Math.ceil(rate / 80);
    const corr = new Float32Array(maxLag + 2);
    for (let lag = minLag; lag <= maxLag + 1; lag++) {
        let num = 0;
        let e2 = 0;
        for (let i = 0; i + lag < x.length; i++) {
            num += x[i] * x[i + lag];
            e2 += x[i + lag] * x[i + lag];
        }
        corr[lag] = num / Math.sqrt(energy * e2 + 1e-12);
    }
    let bestLag = -1;
    let best = 0;
    for (let lag = minLag; lag <= maxLag; lag++) {
        if (corr[lag] > best) {
            best = corr[lag];
            bestLag = lag;
        }
    }
    if (best < HUM_CLARITY || bestLag < 0) return null;

    // The peak falls between two whole lags. A parabola through it gives the lag more finely;
    // at 12 kHz a whole lag is up to about 45 cents of pitch.
    const a = corr[bestLag - 1];
    const b = corr[bestLag];
    const c = corr[bestLag + 1];
    const denom = a - 2 * b + c;
    const offset = Math.abs(denom) > 1e-9 ? 0.5 * (a - c) / denom : 0;
    const lag = bestLag + Math.max(-0.5, Math.min(0.5, offset));
    const freq = rate / lag;
    return 69 + 12 * Math.log2(freq / 440);
}

// Finds the hummed note and the steady part of the recording (for the loop).
function humAnalyze(buffer) {
    const data = buffer.getChannelData(0);
    const step = Math.max(1, Math.round(buffer.sampleRate / HUM_DETECT_RATE));
    const rate = buffer.sampleRate / step;
    const coarse = new Float32Array(Math.floor(data.length / step));
    for (let i = 0; i < coarse.length; i++) {
        let sum = 0;
        for (let j = 0; j < step; j++) sum += data[i * step + j];
        coarse[i] = sum / step;
    }

    const hop = Math.round(HUM_HOP_S * rate);
    const samples = [];
    for (let start = 0; start + HUM_FRAME <= coarse.length; start += hop) {
        samples.push({ t: start / rate, midi: humWindowPitch(coarse.subarray(start, start + HUM_FRAME), rate) });
    }
    const pitched = samples.filter((s) => s.midi !== null).map((s) => s.midi).sort((a, b) => a - b);
    if (pitched.length < 5) return null;
    const midi = pitched[Math.floor(pitched.length / 2)];

    // The loop is the longest unbroken stretch that stays on the hummed note (within half a
    // semitone). In speech there are pauses and changes of pitch, so the stretch is the vowel
    // that holds longest.
    let loop = null;
    let runStart = -1;
    let runEnd = -1;
    for (const s of samples) {
        const on = s.midi !== null && Math.abs(s.midi - midi) < 0.5;
        if (on) {
            if (runStart < 0) runStart = s.t;
            runEnd = s.t;
        } else if (runStart >= 0) {
            if (!loop || runEnd - runStart > loop[1] - loop[0]) loop = [runStart, runEnd];
            runStart = -1;
        }
    }
    if (runStart >= 0 && (!loop || runEnd - runStart > loop[1] - loop[0])) loop = [runStart, runEnd];
    if (loop && loop[1] - loop[0] > 0.2) {
        loop = [loop[0] + 0.05, loop[1] - 0.05];
    } else {
        loop = null;
    }
    return { midi, loop, samples };
}

// The sample is moved so that the hummed note's tonic lands on each scale note.
function humPlanNotes(analysis) {
    const tonic = Math.round(analysis.midi);
    return HUM_STEPS.map((step) => {
        const target = tonic + step;
        return { midi: target, rate: Math.pow(2, (target - analysis.midi) / 12) };
    });
}

// Sets the recording, from a decoded AudioBuffer, and analyses it.
function humUseBuffer(buffer) {
    humBuffer = buffer;
    humAnalysis = humAnalyze(buffer);
    humPlan = humAnalysis ? humPlanNotes(humAnalysis) : [];
    humShowNote();
}

// Decodes the recording in hum-sample.js, once.
function humLoadSample() {
    const b64 = window.HUM_SAMPLE_B64;
    if (!b64 || humBuffer) return;
    const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    humAudioContext().decodeAudioData(bytes.buffer)
        .then((buffer) => {
            humUseBuffer(buffer);
        })
        .catch((err) => {
            console.error('The hum recording could not be read', err);
            humSetStatus('The recording could not be read.');
        });
}

function humNoteName(midi) {
    const rounded = Math.round(midi);
    const cents = Math.round((midi - rounded) * 100);
    return `${NOTE_NAMES[((rounded % 12) + 12) % 12]}${Math.floor(rounded / 12) - 1}` +
        ` ${cents >= 0 ? '+' : '−'}${Math.abs(cents)} cents`;
}

function humSetStatus(text) {
    const el = document.getElementById('humStatus');
    if (el) el.textContent = text;
}

function humShowNote() {
    const el = document.getElementById('humNote');
    const play = document.getElementById('humPlay');
    if (!el || !play) return;
    if (!humAnalysis) {
        el.textContent = humBuffer ? 'No clear note found in the recording.' : 'No recording yet.';
        play.disabled = true;
        humSetStatus(humBuffer ? 'Try a longer, steadier hum.' : 'Add the recording to hum-sample.js.');
        return;
    }
    el.textContent = `Hummed note: ${humNoteName(humAnalysis.midi)}`;
    play.disabled = false;
    humSetStatus('Tap play to start');
}

// Plays the scale: each note is the recording moved to one scale note, one beat each.
function humPlay() {
    const ctx = humAudioContext();
    ctx.resume();
    const start = ctx.currentTime + 0.1;
    humSources = [];
    humPlaying = true;
    setHumPlayButton(true);
    humSetStatus('Playing');
    humPlan.forEach((note, i) => {
        const t = start + i * HUM_NOTE_SECONDS;
        const src = ctx.createBufferSource();
        const gain = ctx.createGain();
        src.buffer = humBuffer;
        src.playbackRate.value = note.rate;
        if (humAnalysis.loop) {
            src.loop = true;
            src.loopStart = humAnalysis.loop[0];
            src.loopEnd = humAnalysis.loop[1];
        }
        src.connect(gain);
        gain.connect(ctx.destination);
        const end = t + HUM_NOTE_SECONDS * 0.92;
        gain.gain.setValueAtTime(0.9, end - 0.04);
        gain.gain.linearRampToValueAtTime(0, end);
        src.start(t, 0);
        src.stop(end);
        humSources.push(src);
        humTimers.push(setTimeout(() => humShowDegree(i), (t - ctx.currentTime) * 1000));
    });
    const total = humPlan.length * HUM_NOTE_SECONDS;
    humTimers.push(setTimeout(() => humFinish(), (start + total - ctx.currentTime) * 1000 + 50));
}

// Lights the scale degree being played, and says which note it is.
function humShowDegree(i) {
    const degree = HUM_DEGREES[i];
    document.querySelectorAll('.hum-degree').forEach((el, k) => el.classList.toggle('current', k === degree - 1));
    humSetStatus(`Note ${i + 1} of ${HUM_STEPS.length}: ${HUM_DEGREE_NAMES[degree - 1]}`);
}

function humFinish() {
    humPlaying = false;
    setHumPlayButton(false);
    document.querySelectorAll('.hum-degree.current').forEach((el) => el.classList.remove('current'));
    humSetStatus('Finished. Tap play to go again.');
}

// Stops the scale at once.
function humStopPlaying() {
    humTimers.forEach((t) => clearTimeout(t));
    humTimers = [];
    for (const src of humSources) {
        try { src.stop(); } catch (_) { /* already stopped */ }
    }
    humSources = [];
    humPlaying = false;
    setHumPlayButton(false);
    document.querySelectorAll('.hum-degree.current').forEach((el) => el.classList.remove('current'));
}

function setHumPlayButton(playing) {
    const button = document.getElementById('humPlay');
    if (!button) return;
    button.classList.toggle('playing', playing);
    button.querySelector('.play-icon').innerHTML = playing ? '&#10074;&#10074;' : '&#9654;';
    button.setAttribute('aria-label', playing ? 'Stop' : 'Play');
}

function renderHum() {
    stopHum();
    humOpen = true;
    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <h1>Hummed Scale</h1>
        <p class="desc">Your hum, moved onto a major scale that starts on the note you hummed.
            The scale goes up and back down, one note per beat.</p>
        <p id="humNote" class="hum-note">Loading&hellip;</p>
        <div class="hum-scale" aria-hidden="true">
            ${HUM_DEGREE_NAMES.map((name, i) => `<span class="hum-degree" data-degree="${i}">${name}</span>`).join('')}
        </div>
        <div class="piano-controls">
            <button id="humPlay" class="play" type="button" aria-label="Play" disabled>
                <span class="play-icon">&#9654;</span>
            </button>
            <p id="humStatus" class="status"></p>
        </div>`;
    document.getElementById('humPlay').addEventListener('click', () => {
        if (humPlaying) humStopPlaying();
        else humPlay();
    });
    humLoadSample();
    humShowNote();
}

// Called by app.js when the page is left.
function stopHum() {
    if (!humOpen) return;
    humOpen = false;
    humStopPlaying();
}

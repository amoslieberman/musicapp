// The roll view: the lesson's notes over time. Time runs left to right and the notes scroll
// off to the left as the score plays. Height is pitch, one semitone per step. Each note is a
// ring at its pitch, placed at its beat, with its solfège syllable inside it when the view
// asks for it. The singer's pitch is drawn over the notes while the score plays (view
// "alignment"). Drag to move through the score; tap a note to play from it. Loaded after
// lesson.js.

// Movable-do solfège: the syllable for each semitone above the tonic.
const SOLFEGE = ['do', 'di', 're', 'ri', 'mi', 'fa', 'fi', 'so', 'si', 'la', 'li', 'ti'];

// The syllable for a MIDI note in a scale with the given tonic (a note name like 'C').
function solfege(midi, tonic) {
    const tonicPc = NOTE_NAMES.indexOf(tonic);
    return SOLFEGE[(((midi - tonicPc) % 12) + 12) % 12];
}

const ROLL_PX_PER_BEAT = 56;     // horizontal scale
const ROLL_PLAYHEAD_FRAC = 0.3;  // the playhead sits this far across the canvas
const ROLL_PAD_PX = 30;          // room above the highest and below the lowest note
const ROLL_FLASH_MS = 350;       // how long a note stays lit after it sounds

// Green within 25 cents of the note, amber within 50, red beyond.
function alignColor(err) {
    const a = Math.abs(err);
    if (a <= 25) return '#7ee0a0';
    if (a <= 50) return '#ffb36b';
    return '#ff8fa0';
}

function mountRoll(host, ctx, view) {
    host.innerHTML = '<canvas class="roll" aria-label="Notes over time"></canvas>';
    const canvas = host.querySelector('canvas');
    const notes = ctx.timeline().filter((n) => n.pitch !== null);
    const syllable = (n) => (view.solfege ? solfege(n.key, ctx.tonic) : '');
    const endBeat = Math.max(0, ...notes.map((n) => n.beat + n.length));
    const flashes = new Map();
    const samples = [];          // the singer's pitch while the score plays: { beat, midi, key, err }
    let playing = false;
    let alive = true;
    let layout = null;           // from the last draw, for taps and drags
    let drag = null;
    let lastScrubAt = 0;

    const noteId = (key, beat) => key + ':' + Math.round(beat * 100);

    function record(voiced, midi) {
        if (!voiced || !playing || !view.alignment) return;
        const beat = ctx.playhead();
        const note = notes.find((n) => beat >= n.beat && beat < n.beat + n.length);
        if (!note) return;
        const err = (midi - note.key) * 100;
        if (Math.abs(err) > 600) return;  // not the note being sung (an octave away)
        samples.push({ beat, midi, key: note.key, err });
    }

    function drawAlignment(c, xFor, yFor, w) {
        c.lineWidth = 3;
        c.lineCap = 'round';
        let prev = null;
        for (const s of samples) {
            const x = xFor(s.beat);
            const y = yFor(s.midi);
            if (prev && s.beat - prev.beat < 0.3 && x > -20 && prev.x < w + 20) {
                c.strokeStyle = alignColor(s.err);
                c.beginPath();
                c.moveTo(prev.x, prev.y);
                c.lineTo(x, y);
                c.stroke();
            }
            prev = { x, y, beat: s.beat };
        }
    }

    function draw() {
        if (!alive || !canvas.isConnected) return;
        // The canvas fills the height the page leaves for it. The vertical scale is set so the
        // whole score, lowest to highest note, fits in that height.
        const keys = notes.map((n) => n.key);
        const lowKey = Math.min(...keys);
        const highKey = Math.max(...keys);
        const dpr = window.devicePixelRatio || 1;
        const w = canvas.clientWidth;
        const h = canvas.clientHeight;
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr);
            canvas.height = Math.round(h * dpr);
        }
        const c = canvas.getContext('2d');
        c.setTransform(dpr, 0, 0, dpr, 0, 0);
        c.clearRect(0, 0, w, h);
        c.font = '600 12px -apple-system, Roboto, sans-serif';
        c.textAlign = 'center';
        c.textBaseline = 'middle';

        const span = Math.max(highKey - lowKey, 1);
        const pxPerSemitone = Math.max(4, (h - 2 * ROLL_PAD_PX) / span);
        const head = ctx.loaded() ? ctx.playhead() : 0;
        const headX = w * ROLL_PLAYHEAD_FRAC;
        const xFor = (beat) => headX + (beat - head) * ROLL_PX_PER_BEAT;
        const yFor = (key) => ROLL_PAD_PX + (highKey - key) * pxPerSemitone;
        const radius = ROLL_PX_PER_BEAT * 0.35;
        layout = { head, headX, highKey, pxPerSemitone, radius };

        // Notes as circles. Once a note is sounding it fills in.
        const now = performance.now();
        c.lineWidth = 2.5;
        for (const n of notes) {
            const x = xFor(n.beat);
            if (x > w + radius || x < -radius) continue;
            const y = yFor(n.key);
            const flashed = flashes.has(noteId(n.key, n.beat)) &&
                now - flashes.get(noteId(n.key, n.beat)) < ROLL_FLASH_MS;
            const sounding = head >= n.beat && head < n.beat + n.length;
            const passed = head >= n.beat + n.length;
            c.beginPath();
            c.arc(x, y, radius, 0, Math.PI * 2);
            if (sounding || flashed) {
                c.fillStyle = '#f093fb';
                c.fill();
            } else {
                c.strokeStyle = passed ? 'rgba(159,180,255,0.35)' : 'rgba(159,180,255,0.9)';
                c.stroke();
            }
            c.fillStyle = sounding || flashed ? '#1a1a2e' : passed ? '#8a8fa3' : '#e0e6ff';
            c.fillText(syllable(n), x, y);
        }

        drawAlignment(c, xFor, yFor, w);

        // Playhead.
        c.strokeStyle = 'rgba(255,255,255,0.5)';
        c.lineWidth = 1.5;
        c.beginPath();
        c.moveTo(headX, 0);
        c.lineTo(headX, h);
        c.stroke();

        requestAnimationFrame(draw);
    }

    // ---- Tap and drag

    const scoreEnd = () => endBeat;
    const clamp = (beat) => Math.min(Math.max(beat, 0), scoreEnd());
    const beatAtX = (x) => layout.head + (x - layout.headX) / ROLL_PX_PER_BEAT;

    function noteAt(x, y) {
        let best = null;
        for (const n of notes) {
            const nx = layout.headX + (n.beat - layout.head) * ROLL_PX_PER_BEAT;
            const ny = ROLL_PAD_PX + (layout.highKey - n.key) * layout.pxPerSemitone;
            const d = Math.hypot(x - nx, y - ny);
            if (d <= layout.radius + 6 && (!best || d < best.d)) best = { note: n, d };
        }
        return best ? best.note : null;
    }

    canvas.addEventListener('pointerdown', (e) => {
        canvas.setPointerCapture(e.pointerId);
        const head = ctx.loaded() ? ctx.playhead() : 0;
        drag = { startX: e.clientX, startHead: head, moved: false, beat: head };
    });

    canvas.addEventListener('pointermove', (e) => {
        if (!drag || !layout) return;
        const dx = e.clientX - drag.startX;
        if (!drag.moved && Math.abs(dx) < 6) return;  // small moves are taps
        drag.moved = true;
        // Dragging left moves later in the score into view.
        drag.beat = clamp(drag.startHead - dx / ROLL_PX_PER_BEAT);
        const t = performance.now();
        if (t - lastScrubAt > 40) {  // about 25 updates a second
            lastScrubAt = t;
            ctx.seek(drag.beat, false);
        }
    });

    const end = (e) => {
        if (!drag || !layout) {
            drag = null;
            return;
        }
        const gesture = drag;
        drag = null;
        if (gesture.moved) {
            ctx.seek(gesture.beat, false);  // stay where the drag ended
            return;
        }
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const hit = noteAt(x, y);
        ctx.seek(hit ? hit.beat : clamp(beatAtX(x)), true);  // tap: play from there
    };
    canvas.addEventListener('pointerup', end);
    canvas.addEventListener('pointercancel', () => { drag = null; });

    requestAnimationFrame(draw);

    return {
        // The alignment starts over each time the score plays from its beginning.
        state(s) {
            if (s === 'playing') {
                if (ctx.playhead() < 0.5) samples.length = 0;
                playing = true;
            } else {
                playing = false;
            }
        },
        noteOn(beat, key) {
            flashes.set(noteId(key, beat), performance.now());
        },
        pitch(voiced, midi) {
            record(voiced, midi);
        },
        unmount() {
            alive = false;
        },
    };
}

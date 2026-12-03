// The drum grid view: one bar at a time as a 16th-note grid, one row per drum, lit as it
// sounds. Arrows move to another bar; "Loop this bar" plays the bar shown over and over. A
// grid with sticking (events with a hand) shows the hand for each 16th note on a row above
// the drums. Loaded after lesson.js.

const DRUM_LABELS = { hat: 'Hi-hat', ride: 'Ride', tom: 'Tom', kick: 'Bass', snare: 'Snare' };
const DRUM_GRID_STEPS = 16;       // 16th notes per bar (4/4)
const DRUM_HIT_MS = 120;          // how long a hit cell stays lit

function mountDrumGrid(host, ctx, view) {
    const lesson = ctx.lesson;
    const per = lesson.meter.beats;                 // beats per bar
    const bars = ctx.bars;
    const cycleBeats = bars * per;
    const rows = view.rows;
    const labels = { ...DRUM_LABELS, ...(view.labels || {}) };
    const hasHand = lesson.events.some((ev) => ev.hand);
    const keyToDrum = Object.fromEntries(Object.entries(DRUM_KEYS).map(([name, key]) => [key, name]));

    // hits[bar][step] = { drums: { name: velocity }, hand }, from one cycle of the lesson.
    const hits = Array.from({ length: bars }, () =>
        Array.from({ length: DRUM_GRID_STEPS }, () => ({ drums: {}, hand: null })));
    for (const ev of lesson.events) {
        if (!ev.drum) continue;
        const t = ev.beat % cycleBeats;
        const b = Math.floor(t / per);
        const s = Math.round((t - b * per) * 4) % DRUM_GRID_STEPS;
        hits[b][s].drums[ev.drum] = ev.velocity === undefined ? LESSON_VELOCITY : ev.velocity;
        if (ev.hand) hits[b][s].hand = ev.hand;
    }

    let cursor = 0;        // the bar the arrows move from
    let shown = -1;        // the bar on the grid
    let loop = false;
    let playing = false;
    let alive = true;

    host.innerHTML = `
        <div class="bar-nav">
            <button class="pill arrow" type="button" data-move="-1" aria-label="Previous bar">&#9664;</button>
            <p class="beat-bar"></p>
            <button class="pill arrow" type="button" data-move="1" aria-label="Next bar">&#9654;</button>
        </div>
        <div class="loop-row">
            <button class="pill" type="button" data-loop aria-pressed="false">Loop this bar</button>
        </div>
        <div class="beat-grid"></div>`;
    const grid = host.querySelector('.beat-grid');
    const barText = host.querySelector('.beat-bar');
    const loopButton = host.querySelector('[data-loop]');

    function gridHtml(b) {
        const bar = hits[b];
        const head = '<div class="beat-label"></div>' +
            Array.from({ length: DRUM_GRID_STEPS }, (_, s) =>
                `<div class="beat-count${s % 4 === 0 ? ' beat-start' : ''}">${s % 4 === 0 ? s / 4 + 1 : ''}</div>`
            ).join('');
        const hand = hasHand
            ? '<div class="beat-label">Hand</div>' +
              Array.from({ length: DRUM_GRID_STEPS }, (_, s) =>
                  `<div class="beat-cell sticking${s % 4 === 0 ? ' beat-start' : ''}" data-step="${s}">${bar[s].hand || ''}</div>`
              ).join('')
            : '';
        const body = rows.map((row) =>
            `<div class="beat-label">${esc(labels[row] || row)}</div>` +
            Array.from({ length: DRUM_GRID_STEPS }, (_, s) => {
                const velocity = bar[s].drums[row];
                const on = velocity === undefined ? '' : ' on';
                const shade = velocity === undefined ? '' : ` style="opacity:${(0.4 + 0.6 * velocity).toFixed(2)}"`;
                const start = s % 4 === 0 ? ' beat-start' : '';
                return `<div class="beat-cell${on}${start}" data-row="${row}" data-step="${s}"${shade}></div>`;
            }).join('')
        ).join('');
        return head + hand + body;
    }

    function showBar(b) {
        shown = b;
        barText.textContent = bars > 1 ? `Bar ${b + 1} of ${bars}` : '';
        grid.innerHTML = gridHtml(b);
    }

    // Each hit of the lesson sounds on its step; a cell lights as its note sounds.
    function cellFor(beat, drum) {
        const t = beat % cycleBeats;
        const b = Math.floor(t / per);
        const s = Math.round((t - b * per) * 4) % DRUM_GRID_STEPS;
        return { b, s, cell: grid.querySelector(`[data-row="${drum}"][data-step="${s}"]`) };
    }

    function clearLit() {
        grid.querySelectorAll('.current, .hit').forEach((el) => el.classList.remove('current', 'hit'));
    }

    // Move the grid to the bar the arrows point at. While playing, playback jumps to it.
    function move(delta) {
        cursor = (cursor + delta + bars) % bars;
        if (playing) {
            ctx.seek(cursor * per, true);
        } else {
            showBar(cursor);
        }
    }

    host.addEventListener('click', (e) => {
        const move_ = e.target.closest('[data-move]');
        if (move_) {
            move(Number(move_.dataset.move));
            return;
        }
        if (e.target.closest('[data-loop]')) {
            loop = !loop;
            loopButton.setAttribute('aria-pressed', String(loop));
            if (playing && loop) ctx.seek(cursor * per, true);
        }
    });

    showBar(cursor);

    return {
        state(s) {
            playing = s === 'playing';
            if (!playing) {
                clearLit();
                showBar(cursor);
            }
        },
        playhead(beat) {
            if (!playing || !alive) return;
            const t = beat % cycleBeats;
            const b = Math.floor(t / per);
            const start = cursor * per;
            if (loop && (t < start || t >= start + per)) {
                ctx.seek(start, true);  // back to the start of the bar being looped
                return;
            }
            if (b !== shown) showBar(b);
            const s = Math.floor((t - b * per) * 4 + 0.02) % DRUM_GRID_STEPS;
            grid.querySelectorAll('.beat-cell.current').forEach((el) => el.classList.remove('current'));
            grid.querySelectorAll(`[data-step="${s}"]`).forEach((el) => el.classList.add('current'));
        },
        noteOn(beat, key) {
            const drum = keyToDrum[key];
            if (!drum || !playing) return;
            const { b, cell } = cellFor(beat, drum);
            if (b !== shown || !cell) return;
            cell.classList.add('hit');
            setTimeout(() => cell.classList.remove('hit'), DRUM_HIT_MS);
        },
        unmount() {
            alive = false;
        },
    };
}

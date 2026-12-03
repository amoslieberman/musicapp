// Text views. barLabel names the bar being played ("Bar 2 of 4: G7"). drumKit says how many
// drum samples have loaded. Loaded after lesson.js.

// The label of a bar: a measure's caption or label, or a bar's label, when the lesson has one.
function lessonBarLabel(lesson, k) {
    if (lesson.measures) {
        const m = lesson.measures[k];
        return m ? (m.caption || m.label || '') : '';
    }
    return lesson.bars && lesson.bars[k] ? lesson.bars[k].label || '' : '';
}

function mountBarLabel(host, ctx) {
    const lesson = ctx.lesson;
    const bars = ctx.bars;
    const per = lesson.meter.beats;
    host.innerHTML = '<p class="beat-bar"></p>';
    const el = host.querySelector('.beat-bar');
    let shown = -1;

    function show(k) {
        if (k === shown) return;
        shown = k;
        const label = lessonBarLabel(lesson, k);
        el.textContent = `Bar ${k + 1} of ${bars}${label ? ': ' + label : ''}`;
    }
    show(0);

    return {
        playhead(beat) {
            // A lesson that repeats its bars shows the bar in the cycle.
            const cycleBeats = bars * per;
            show(Math.floor((beat % cycleBeats) / per));
        },
    };
}

function mountDrumKit(host) {
    host.innerHTML = '<p class="status drum-kit"></p>';
    const el = host.querySelector('.drum-kit');
    let alive = true;

    function update() {
        if (!alive) return;
        const bridge = androidBridge();
        if (!bridge || typeof bridge.drumKitLoaded !== 'function') {
            el.textContent = '';
            return;
        }
        const n = bridge.drumKitLoaded();
        el.textContent = n < 0 ? 'Drums: loading...'
            : n === DRUM_KIT_SIZE ? 'Drums: loaded'
            : `Drums: ${n} of ${DRUM_KIT_SIZE} loaded. Check the internet connection and restart the app.`;
    }
    update();

    return {
        state() {
            update();  // the samples may have finished loading since the page opened
        },
        unmount() {
            alive = false;
        },
    };
}

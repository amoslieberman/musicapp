// The sheet view: a lesson's measures drawn as music with VexFlow (lib/vexflow.js), one line
// of bars per row. The note being played is highlighted, the bar it is in is shaded, and
// tapping a bar plays the lesson from it. A lesson with measures plays from the same data
// (sheetPlaybackNotes). Loaded after lesson.js.
//
// A measure's events use the notation fields in the schema: type, offsetQuarterNotes,
// durationQuarterNotes (fractions of a quarter note, as strings), notationType, dots, pitch
// (such as "F#5"), accidental, beamGroup, tuplet, tieStart, tieEnd, slurStart, slurEnd and
// articulation. A measure has repeatStart, repeatEnd, ending, endingStart, endingStop,
// barline, and a label (shown above the music).

const SHEET_LINE_HEIGHT = 170;             // px for each line of music
const SHEET_LINE_STEP = SHEET_LINE_HEIGHT + 8;
const SHEET_STAFF_TOP = 75;                // the top line of the staff, px down a line
const SHEET_GAP_MAX = 4.5;                 // the staff spacing is never larger than this, with two bars
const SHEET_GAP_MIN_TWO = 4;               // two bars per line only when the staff spacing is at least this
const SHEET_GAP_MAX_ONE = 4;               // with one bar per line, the staff spacing is at most this
const SHEET_MAX_BARS_PER_LINE = 2;
const SHEET_HEADER_SPACES = 17;            // room for the clef, key, time signature and repeat sign
const SHEET_NOTE_SPACES = 3.4;             // room for each note
const SHEET_NOTATION_SCALE = 24;           // VexFlow's font scale: smaller is smaller notes
const SHEET_LINE_WEIGHT = 0.4;             // every line in the music is thinned by this
const SHEET_BEAM_WIDTH = 2;                // px
const SHEET_NOTE_LENGTH = 0.95;            // a fraction of each note's length: a little gap between notes
const SHEET_SWING_SHARE = 2 / 3;           // in swung eighths the first is held for two thirds of the beat
const SHEET_BAR_FILL = 'rgba(245, 87, 108, 0.22)';

const SHEET_LETTER_SEMITONE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const SHEET_VEX_DURATION = { whole: 'w', half: 'h', quarter: 'q', eighth: '8', '16th': '16' };

// "3/4" to 0.75, "0" to 0.
function parseFraction(text) {
    const [top, bottom] = String(text).split('/');
    return bottom ? Number(top) / Number(bottom) : Number(top);
}

// "F#5" to { midi: 78, key: "f#/5" }.
function parsePitch(pitch) {
    const m = /^([A-G])(#|b)?(-?\d+)$/.exec(pitch);
    if (!m) throw new Error(`Unknown pitch ${pitch}`);
    const octave = Number(m[3]);
    const alter = m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0;
    return {
        midi: 12 * (octave + 1) + SHEET_LETTER_SEMITONE[m[1]] + alter,
        key: `${m[1].toLowerCase()}${m[2] || ''}/${octave}`,
    };
}

// The VexFlow duration for a notation type, with a "d" for each dot.
function vexDuration(notationType, dots) {
    return (SHEET_VEX_DURATION[notationType] || 'q') + 'd'.repeat(dots || 0);
}

function sheetEventFromJson(ev) {
    const base = {
        offset: parseFraction(ev.offsetQuarterNotes),
        dur: parseFraction(ev.durationQuarterNotes),
        vexDur: vexDuration(ev.notationType, ev.dots),
        tuplet: !!ev.tuplet,
        beam: ev.beamGroup || null,
        tieStart: !!ev.tieStart,
        tieEnd: !!ev.tieEnd,
        slurStart: ev.slurStart || null,
        slurEnd: ev.slurEnd || null,
        staccato: ev.articulation === 'staccato',
    };
    if (ev.type === 'rest') return { ...base, rest: true, midi: null, key: 'b/4' };
    const p = parsePitch(ev.pitch);
    return { ...base, rest: false, midi: p.midi, key: p.key };
}

function sheetMeasureFromJson(m) {
    return {
        label: m.label || '',
        events: m.events.map(sheetEventFromJson),
        repeatStart: !!m.repeatStart,
        repeatEnd: !!m.repeatEnd,
        endingStart: m.endingStart ? m.ending : 0,
        endingStop: !!m.endingStop,
        barline: m.barline || null,
    };
}

// When a note starts and how long it plays, in beats from the start of the lesson, including
// swing when the lesson has it. Only eighths swing; tuplets, sixteenths and dotted notes play
// as written.
function sheetTiming(ev, k, beatsPerBar, swing) {
    let beat = k * beatsPerBar + ev.offset;
    let dur = ev.dur;
    if (swing && Math.abs(ev.dur - 0.5) < 1e-6) {
        const frac = ev.offset % 1;
        if (Math.abs(frac) < 1e-6) {
            dur = SHEET_SWING_SHARE;
        } else if (Math.abs(frac - 0.5) < 1e-6) {
            beat = k * beatsPerBar + Math.floor(ev.offset) + SHEET_SWING_SHARE;
            dur = 1 - SHEET_SWING_SHARE;
        }
    }
    return { beat, dur };
}

// The notes to play for a lesson with measures, as { key, beat, length, velocity }. A tie
// joins a note to the next one of the same pitch, so it sounds as one longer note.
function sheetPlaybackNotes(lesson) {
    const beatsPerBar = lesson.meter.beats;
    const notes = [];
    const tieOpen = {};   // MIDI note -> the note a tie is holding open
    lesson.measures.map(sheetMeasureFromJson).forEach((bar, k) => bar.events.forEach((ev) => {
        if (ev.rest) return;
        const timing = sheetTiming(ev, k, beatsPerBar, lesson.swing);
        if (ev.tieEnd && tieOpen[ev.midi]) {
            tieOpen[ev.midi].dur += timing.dur;
            if (!ev.tieStart) delete tieOpen[ev.midi];
            return;
        }
        const note = { key: ev.midi, beat: timing.beat, dur: timing.dur };
        notes.push(note);
        if (ev.tieStart) tieOpen[ev.midi] = note;
    }));
    return notes.map((n) => ({
        key: n.key, beat: n.beat, length: n.dur * SHEET_NOTE_LENGTH, velocity: LESSON_VELOCITY,
    }));
}

function svgNode(tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
    return el;
}

// Draws one bar's staff and notes into the line, and returns its stave and the notes it
// contains, with the event each note came from.
function drawSheetBar(V, ctx, bar, x, width, options, sheet) {
    // Lines a little closer than the default leave more room for the notes in each bar.
    const stave = new V.Stave(x, options.staffTop, width, { spacingBetweenLinesPx: sheet.gap });
    if (options.firstInLine) {
        stave.addClef('treble');
        if (sheet.keySpec !== 'C') stave.addKeySignature(sheet.keySpec);
        if (options.firstLine && sheet.timeSignature) {
            stave.addTimeSignature(sheet.timeSignature);
        }
    }
    if (bar.repeatStart) stave.setBegBarType(V.Barline.type.REPEAT_BEGIN);
    if (bar.repeatEnd) stave.setEndBarType(V.Barline.type.REPEAT_END);
    else if (bar.barline === 'double') stave.setEndBarType(V.Barline.type.DOUBLE);
    if (bar.endingStart) {
        const type = bar.endingStop ? V.Volta.type.BEGIN_END : V.Volta.type.BEGIN;
        stave.setVoltaType(type, `${bar.endingStart}.`, 0);
    } else if (bar.endingStop) {
        stave.setVoltaType(V.Volta.type.END, '', 0);
    }
    stave.setContext(ctx).draw();

    const notes = bar.events.map((ev) => {
        const note = new V.StaveNote({
            keys: [ev.key],
            duration: ev.rest ? `${ev.vexDur}r` : ev.vexDur,
            clef: 'treble',
        });
        if (ev.staccato) note.addModifier(new V.Articulation('a.').setPosition(V.Modifier.Position.ABOVE), 0);
        return note;
    });
    if (bar.label && notes.length) {
        notes[0].addModifier(new V.Annotation(bar.label)
            .setVerticalJustification(V.Annotation.VerticalJustify.TOP), 0);
    }
    // VexFlow can add a dot to notes that are not dotted, so the dots it adds are removed,
    // and only the notes that are dotted in the score get one.
    notes.forEach((note, j) => {
        note.modifiers = note.modifiers.filter((m) => !(m instanceof V.Dot));
        if (bar.events[j].vexDur.includes('d')) V.Dot.buildAndAttach([note], { all: true });
    });

    // Tuplets: each run of consecutive triplet notes gets a bracket and a 3.
    const tuplets = [];
    for (let j = 0; j < notes.length;) {
        if (!bar.events[j].tuplet) { j++; continue; }
        let end = j;
        while (end + 1 < notes.length && bar.events[end + 1].tuplet) end++;
        if (end > j) {
            tuplets.push(new V.Tuplet(notes.slice(j, end + 1), { numNotes: 3, notesOccupied: 2 }));
        }
        j = end + 1;
    }

    const voice = new V.Voice({ num_beats: sheet.beatsPerBar, beat_value: 4 })
        .setMode(V.Voice.Mode.SOFT);
    voice.addTickables(notes);
    V.Accidental.applyAccidentals([voice], sheet.keySpec);
    new V.Formatter().joinVoices([voice]).formatToStave([voice], stave);

    // Beams follow the beam groups in the score data (the eighths in each beat), so beamed
    // notes stay together as they are in the printed music. The beams are made before the
    // notes are drawn, so a beamed note is drawn without its own flags.
    const beams = [];
    let group = null;
    let groupKey = null;
    bar.events.forEach((ev, j) => {
        const beamable = !ev.rest && !!ev.beam && /^(8|16)/.test(ev.vexDur);
        if (beamable && ev.beam === groupKey) {
            group.push(notes[j]);
            return;
        }
        if (group && group.length > 1) beams.push(new V.Beam(group, true));
        group = beamable ? [notes[j]] : null;
        groupKey = beamable ? ev.beam : null;
    });
    if (group && group.length > 1) beams.push(new V.Beam(group, true));
    voice.draw(ctx, stave);
    beams.forEach((beam) => {
        beam.renderOptions.beamWidth = SHEET_BEAM_WIDTH;
        beam.setContext(ctx).draw();
    });
    tuplets.forEach((t) => t.setContext(ctx).draw());

    return {
        stave,
        records: notes.map((note, j) => ({ ev: bar.events[j], note })),
    };
}

// Draws every line of music into the host. Each line is lineHeight px tall, with the top
// line of the staff at staffTop. Records each bar's highlight and each note's play time in
// the sheet state.
function drawSheetLines(host, V, width, lineHeight, staffTop, sheet) {
    host.innerHTML = '';
    sheet.barRects = [];
    sheet.activeBar = -1;
    sheet.noteRecords = [];
    sheet.playingEl = null;
    const bars = sheet.bars;

    for (let start = 0; start < bars.length; start += sheet.barsPerLine) {
        const count = Math.min(sheet.barsPerLine, bars.length - start);
        const lineDiv = document.createElement('div');
        lineDiv.className = 'score-line';
        lineDiv.style.height = `${lineHeight + 8}px`;
        host.appendChild(lineDiv);

        const renderer = new V.Renderer(lineDiv, V.Renderer.Backends.SVG);
        renderer.resize(width, lineHeight);
        const ctx = renderer.getContext();
        // The page is dark, so the music is drawn in white.
        ctx.setFillStyle('#ffffff');
        ctx.setStrokeStyle('#ffffff');
        const svg = lineDiv.querySelector('svg');

        // Every bar on a line is the same length, so the bar lines line up.
        const barWidth = width / sheet.barsPerLine;
        const records = [];
        let barX = 0;
        for (let i = 0; i < count; i++) {
            const k = start + i;
            const drawn = drawSheetBar(V, ctx, bars[k], barX, barWidth, {
                firstInLine: i === 0,
                firstLine: start === 0,
                staffTop,
            }, sheet);
            drawn.records.forEach((r) => {
                const timing = sheetTiming(r.ev, k, sheet.beatsPerBar, sheet.swing);
                r.playBeat = timing.beat;
                r.playDur = timing.dur;
                sheet.noteRecords.push(r);
            });
            records.push(...drawn.records);
            barX += barWidth;

            // The highlight sits behind the staff, from the top line to the bottom line.
            const top = drawn.stave.getYForLine(0);
            const bottom = drawn.stave.getYForLine(4);
            const rect = svgNode('rect', {
                class: 'score-highlight',
                x: drawn.stave.getX() + 2,
                y: top - 14,
                width: drawn.stave.getWidth() - 4,
                height: (bottom - top) + 28,
                rx: 6,
                fill: 'transparent',
            });
            svg.insertBefore(rect, svg.firstChild);
            sheet.barRects[k] = rect;
        }

        // Ties and slurs join notes within the same line.
        records.forEach((r, a) => {
            if (r.ev.tieStart) {
                const end = records.slice(a + 1).find((q) => q.ev.tieEnd && q.ev.midi === r.ev.midi);
                if (end) {
                    new V.StaveTie({
                        firstNote: r.note, lastNote: end.note, firstIndexes: [0], lastIndexes: [0],
                    }).setContext(ctx).draw();
                }
            }
            if (r.ev.slurStart) {
                const end = records.slice(a + 1).find((q) => q.ev.slurEnd === r.ev.slurStart);
                if (end) new V.Curve(r.note, end.note, {}).setContext(ctx).draw();
            }
        });

        // The time signature is drawn again as thinner digits, in the same place: each digit
        // is centred in one half of the staff.
        const staffBox = svg.querySelector('g.vf-stave');
        svg.querySelectorAll('g.vf-timesignature').forEach((g) => {
            const box = g.getBBox();
            g.remove();
            const top = staffBox ? staffBox.getBBox().y : staffTop;
            const [upper, lower] = sheet.timeSignature.split('/');
            const size = sheet.gap * 3.2;
            const x = box.x + box.width / 2;
            [[upper, 1], [lower, 3]].forEach(([digit, space]) => {
                const el = svgNode('text', {
                    x, y: top + space * sheet.gap + size * 0.35,
                    fill: '#ffffff', stroke: 'none', 'font-size': size, 'font-family': 'serif', 'text-anchor': 'middle',
                });
                el.textContent = digit;
                svg.appendChild(el);
            });
        });

        // Everything in the music is white, including the labels.
        svg.querySelectorAll('text').forEach((t) => t.setAttribute('fill', '#ffffff'));

        // VexFlow sets some colours inline, which the page's style cannot override, so they are
        // set to white here.
        svg.querySelectorAll('[style]').forEach((el) => {
            if (el.style.fill) el.style.fill = '#ffffff';
            if (el.style.stroke) el.style.stroke = '#ffffff';
        });

        // Thin every line in the music to match the smaller symbols.
        svg.querySelectorAll('[stroke-width]').forEach((el) => {
            const w = parseFloat(el.getAttribute('stroke-width'));
            if (w > 0) el.setAttribute('stroke-width', (w * SHEET_LINE_WEIGHT).toFixed(2));
        });
    }
}

// Sets how many bars go on a line, and the size of the notation, for a line of the given
// width. Every bar is as long as the most crowded bar needs. Two bars go on a line when the
// staff can be at least SHEET_GAP_MIN_TWO px between its lines with two bars; then the staff is
// as large as the two bars allow, up to SHEET_GAP_MAX. Otherwise one bar fills the line.
function chooseSheetLayout(sheet, width) {
    const widest = Math.max(...sheet.bars.map((bar) => bar.events.length));
    const unit = SHEET_HEADER_SPACES + widest * SHEET_NOTE_SPACES;   // staff spaces per bar
    const twoFit = width / (SHEET_MAX_BARS_PER_LINE * unit);
    if (twoFit >= SHEET_GAP_MIN_TWO) {
        sheet.barsPerLine = SHEET_MAX_BARS_PER_LINE;
        sheet.gap = Math.min(SHEET_GAP_MAX, twoFit);
    } else {
        sheet.barsPerLine = 1;
        sheet.gap = Math.min(SHEET_GAP_MAX_ONE, width / unit);
    }
}

// The height left for the sheet music: from the top of the viewport to the bottom of the
// screen, less everything below the viewport on the page.
function sheetRoomFor(viewport) {
    const screen = window.innerHeight || 812;
    // Margins are left out: a control pushed to the bottom has an automatic margin that takes
    // whatever room is spare, and that is not room the music can use. A small gap is kept for
    // the bottom of the screen.
    let below = 0;
    for (let el = viewport; el && el !== app; el = el.parentElement) {
        for (let sib = el.nextElementSibling; sib; sib = sib.nextElementSibling) {
            below += sib.offsetHeight;
        }
    }
    const slack = 12;
    return screen - viewport.getBoundingClientRect().top - below - slack;
}

function mountSheet(host, ctx, view) {
    const lesson = ctx.lesson;
    const sheet = {
        bars: lesson.measures.map(sheetMeasureFromJson),
        keySpec: lesson.key.signature,
        timeSignature: lesson.meter.showTimeSignature
            ? `${lesson.meter.beats}/${lesson.meter.beatType}` : null,
        beatsPerBar: lesson.meter.beats,
        swing: lesson.swing,
        barsPerLine: SHEET_MAX_BARS_PER_LINE,
        gap: SHEET_GAP_MAX,
        barRects: [],
        activeBar: -1,
        noteRecords: [],
        playingEl: null,
        visibleLines: 3,
        scrollLine: -1,
        currentBar: 0,
    };
    host.innerHTML = `
        <div class="piano-viewport" style="height:0px">
            <div class="piano-score"></div>
        </div>`;
    const viewport = host.querySelector('.piano-viewport');
    const scoreHost = host.querySelector('.piano-score');
    let alive = true;

    // Highlights one bar's rectangle, the one playing now.
    function setActiveBar(k) {
        if (k === sheet.activeBar) return;
        if (sheet.barRects[sheet.activeBar]) sheet.barRects[sheet.activeBar].setAttribute('fill', 'transparent');
        if (sheet.barRects[k]) sheet.barRects[k].setAttribute('fill', SHEET_BAR_FILL);
        sheet.activeBar = k;
    }

    // Moves the window so the given line is near the top, with the line before it showing above
    // it when there is room. The window can also be scrolled by hand, and that is kept until
    // playback reaches the next line.
    function scrollToLine(line) {
        if (line === sheet.scrollLine) return;
        sheet.scrollLine = line;
        const lines = Math.ceil(sheet.bars.length / sheet.barsPerLine);
        const top = Math.min(Math.max(0, line - 1), Math.max(0, lines - sheet.visibleLines));
        viewport.scrollTop = top * SHEET_LINE_STEP;
    }

    // The bar under a point on the screen, or -1 if there is none.
    function barAtPoint(x, y) {
        for (let k = 0; k < sheet.barRects.length; k++) {
            const rect = sheet.barRects[k];
            if (!rect) continue;
            const box = rect.getBoundingClientRect();
            if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return k;
        }
        return -1;
    }

    // Highlights the note being played: the last one that has started, which stays lit until its
    // length is over. Tied notes sound as part of the note they are tied to, so they are not lit.
    function highlightAt(beat) {
        let hit = null;
        for (const r of sheet.noteRecords) {
            if (r.playBeat > beat + 1e-3) break;
            if (!r.ev.tieEnd) hit = r;
        }
        const playing = hit && beat < hit.playBeat + hit.playDur + 0.05 ? hit : null;
        const el = playing ? noteElement(playing) : null;
        if (el === sheet.playingEl) return;
        if (sheet.playingEl) sheet.playingEl.classList.remove('score-playing');
        sheet.playingEl = el;
        if (sheet.playingEl) sheet.playingEl.classList.add('score-playing');
    }

    // The SVG group of a note. VexFlow gives it an id made from the note's own id, with a "vf-"
    // prefix.
    function noteElement(record) {
        const id = record.note.getAttribute('id');
        return document.getElementById(`vf-${id}`) || document.getElementById(id);
    }

    function draw() {
        if (!alive) return;
        const V = window.VexFlow;
        if (!V) {
            scoreHost.textContent = 'The sheet music library did not load.';
            return;
        }
        const width = scoreHost.clientWidth || 343;
        V.NOTATION_FONT_SCALE = SHEET_NOTATION_SCALE;
        drawSheetLines(scoreHost, V, width, SHEET_LINE_HEIGHT, SHEET_STAFF_TOP, sheet);
        setActiveBar(sheet.currentBar);
    }

    // Size the window and its lines to the room on the screen, then draw the music.
    sheet.visibleLines = Math.max(1, Math.floor(sheetRoomFor(viewport) / SHEET_LINE_STEP));
    chooseSheetLayout(sheet, scoreHost.clientWidth || 343);
    const lines = Math.ceil(sheet.bars.length / sheet.barsPerLine);
    viewport.style.height = `${Math.min(sheet.visibleLines, lines) * SHEET_LINE_STEP - 8}px`;
    try {
        draw();
    } catch (err) {
        console.error('Sheet music failed to draw', err);
        scoreHost.textContent = 'The sheet music could not be drawn.';
    }
    sheet.scrollLine = -1;
    scrollToLine(Math.floor(sheet.currentBar / sheet.barsPerLine));

    // Tapping a bar plays the lesson from the start of that bar.
    scoreHost.addEventListener('click', (event) => {
        const k = barAtPoint(event.clientX, event.clientY);
        if (k < 0) return;
        ctx.seek(k * sheet.beatsPerBar, true);
        sheet.currentBar = k;
        setActiveBar(k);
        scrollToLine(Math.floor(k / sheet.barsPerLine));
    });

    return {
        playhead(beat) {
            const last = sheet.bars.length - 1;
            const k = Math.min(last, Math.max(0, Math.floor(beat / sheet.beatsPerBar)));
            sheet.currentBar = k;
            setActiveBar(k);
            highlightAt(beat);
            scrollToLine(Math.floor(k / sheet.barsPerLine));
        },
        unmount() {
            alive = false;
            sheet.barRects = [];
            sheet.noteRecords = [];
            sheet.playingEl = null;
        },
    };
}

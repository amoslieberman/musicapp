// Drum pads that play the GSCW Drums Kit 1 samples from the gregharvey/drum-samples
// repo on GitHub. The samples are streamed when first played, not bundled in the app.
// Loaded before app.js; app.js calls renderDrums() and stopDrums() from its router.

const DRUM_LISTING_URL =
    'https://api.github.com/repos/gregharvey/drum-samples/contents/GSCW%20Drums%20Kit%201%20Samples';

// Drum pads, built once from the folder listing: [{ key, label, urls, next }].
let drumPadsPromise = null;
// Decoded samples by URL. Each value is a promise so a sample is fetched once.
const drumBuffers = new Map();
let drumCtx = null;
const drumSources = new Set();
let drumRenderToken = 0;  // a page that was left never draws its late results

// "14-CrshBELL-V02-SABIAN-14.wav" -> "14-CrshBELL". Variations share a key.
function drumKey(fileName) {
    return fileName.replace(/\.wav$/i, '').replace(/-V\d+.*$/i, '');
}

function drumLabel(key) {
    return key.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
}

function loadDrumPads() {
    if (!drumPadsPromise) {
        drumPadsPromise = fetch(DRUM_LISTING_URL)
            .then((r) => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then((items) => {
                const groups = new Map();
                for (const item of items) {
                    if (item.type !== 'file' || !/\.wav$/i.test(item.name)) continue;
                    const key = drumKey(item.name);
                    if (!groups.has(key)) groups.set(key, []);
                    groups.get(key).push(item.download_url);
                }
                return [...groups.entries()]
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([key, urls]) => ({ key, label: drumLabel(key), urls, next: 0 }));
            })
            .catch((err) => {
                drumPadsPromise = null;  // allow a retry on the next visit
                throw err;
            });
    }
    return drumPadsPromise;
}

function drumContext() {
    if (!drumCtx) {
        drumCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return drumCtx;
}

// The recordings are very quiet (peaks at a few percent of full scale). Each one is scaled to
// the same peak, so the velocity or the tap sets how loud it is.
function normalizeDrumBuffer(buffer) {
    let peak = 0;
    for (let c = 0; c < buffer.numberOfChannels; c++) {
        const d = buffer.getChannelData(c);
        for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
    }
    if (peak > 0) {
        const gain = 0.8 / peak;
        for (let c = 0; c < buffer.numberOfChannels; c++) {
            const d = buffer.getChannelData(c);
            for (let i = 0; i < d.length; i++) d[i] *= gain;
        }
    }
    return buffer;
}

function loadDrumBuffer(url) {
    if (!drumBuffers.has(url)) {
        const p = fetch(url)
            .then((r) => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.arrayBuffer();
            })
            .then((data) => drumContext().decodeAudioData(data))
            .then(normalizeDrumBuffer)
            .catch((err) => {
                drumBuffers.delete(url);  // retry on the next tap
                throw err;
            });
        drumBuffers.set(url, p);
    }
    return drumBuffers.get(url);
}

function setDrumStatus(text) {
    const el = document.getElementById('drumStatus');
    if (el) el.textContent = text;
}

// Plays the next variation of a drum. The pad flashes at once; the sound
// follows when its sample has downloaded.
function hitDrum(pad, button) {
    const ctx = drumContext();
    ctx.resume();  // Android can leave the context suspended until a tap

    const url = pad.urls[pad.next];
    pad.next = (pad.next + 1) % pad.urls.length;

    button.classList.add('hit');
    setTimeout(() => button.classList.remove('hit'), 120);

    loadDrumBuffer(url)
        .then((buffer) => {
            const src = ctx.createBufferSource();
            src.buffer = buffer;
            src.connect(ctx.destination);
            src.onended = () => drumSources.delete(src);
            drumSources.add(src);
            src.start();
        })
        .catch(() => setDrumStatus("Couldn't load that sound. Check your internet connection."));
}

function renderDrums() {
    const token = ++drumRenderToken;
    app.innerHTML = `
        <a class="back" href="#/">&larr; Exercises</a>
        <h1>Drum Samples</h1>
        <p class="desc">GSCW Drums Kit 1, streamed from the drum-samples repo on GitHub.
            Each tap plays the next variation of that drum.</p>
        <p id="drumStatus" class="status">Loading the sample list&hellip;</p>
        <div id="drumPads" class="drum-grid"></div>`;

    const grid = document.getElementById('drumPads');
    let pads = null;

    grid.addEventListener('pointerdown', (e) => {
        const button = e.target.closest('.drum-pad');
        if (!button || !pads) return;
        hitDrum(pads[Number(button.dataset.index)], button);
    });

    loadDrumPads()
        .then((list) => {
            if (token !== drumRenderToken) return;
            pads = list;
            grid.innerHTML = list.map((pad, i) => `
                <button class="drum-pad" type="button" data-index="${i}">
                    <span>${esc(pad.label)}</span>
                    <small>${pad.urls.length} ${pad.urls.length === 1 ? 'sound' : 'sounds'}</small>
                </button>`).join('');
            setDrumStatus(`${list.length} drums. Tap one to hear it.`);
        })
        .catch(() => {
            if (token !== drumRenderToken) return;
            setDrumStatus("Couldn't load the sample list. Check your internet connection.");
        });
}

// Stops every drum that is ringing and cancels a page still loading.
function stopDrums() {
    drumRenderToken++;
    for (const src of drumSources) {
        try { src.stop(); } catch (_) { /* already stopped */ }
    }
    drumSources.clear();
}

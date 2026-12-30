/* audio-lab.js - what the audio lessons of Module 16 share.

   AudioLab.woofer, impedance()   one real woofer as a load, alone or in a closed box
   AudioLab.clip()                an op-amp with diodes that cut the signal off
   AudioLab.harmonics()           the parts of a wave, from one period of it
   AudioLab.sweep()               a chart over the frequencies from 20 Hz to 20 kHz
   AudioLab.waves()               waves over the time, on one fixed scale
   AudioLab.listen()              buttons that make a drawing audible

   The sound is made from the same list of harmonics that the figure draws. It starts
   only after a tap, it has a fixed upper limit, and it stops by itself after ten seconds
   or as soon as the reader leaves the lesson. tools/test-audio-lessons.js checks this. */
(function (root) {
    'use strict';

    const TURN = 2 * Math.PI, art = () => root.GridArt || require('./grid-art.js');

    // ---------- Complex numbers as [real, imaginary] ----------
    const add = (x, y) => [x[0] + y[0], x[1] + y[1]], mul = (x, y) => [x[0] * y[0] - x[1] * y[1], x[0] * y[1] + x[1] * y[0]];
    const div = (x, y) => { const d = y[0] * y[0] + y[1] * y[1]; return [(x[0] * y[0] + x[1] * y[1]) / d, (x[1] * y[0] - x[0] * y[1]) / d]; };
    const abs = x => Math.hypot(x[0], x[1]), beside = (x, y) => div(mul(x, y), add(x, y));

    // ---------- The woofer of lessons 16-15 and 16-16 ----------
    /* Resistance, resonance, the two Q values, the air volume and the force factor come from the table of the maker.
       The coil is fitted to the measured curve in the same data sheet: 4.38 ohms at 1 kHz, growing with the power 0.674
       of the frequency. A plain inductance would grow in proportion and miss the curve in the treble. */
    const woofer = { ohms: 5.9, resonance: 36, qm: 2.43, qe: 0.66, liters: 38, force: 5.4, grams: 13, coil: 4.38, power: 0.674 };
    /* box: the volume of a closed box in liters, or nothing for a woofer without a box. */
    const boxed = box => box ? Math.sqrt(1 + woofer.liters / box) : 1;
    function impedance(f, box) {
        const stiff = boxed(box), f0 = woofer.resonance * stiff, d = woofer.qm * stiff * (f / f0 - f0 / f), m = woofer.ohms * woofer.qm / woofer.qe / (1 + d * d);
        const coil = woofer.coil * Math.pow(f / 1000, woofer.power), turn = woofer.power * Math.PI / 2;
        return [woofer.ohms + m + coil * Math.cos(turn), -m * d + coil * Math.sin(turn)];
    }

    // ---------- Clipping with diodes ----------
    /* The diode follows the curve of a 1N4148 at 25 degrees: 0.605 V at 1 mA, and 0.115 V more for ten times the current. */
    const LEAK = 5.6e-9, STEP = 0.05, RAIL = 8, R1 = 1000;
    const leads = v => v > 0 ? LEAK * (Math.exp(v / STEP) - 1) : 0;
    /* The current through a diode one way and `ahead` diodes in series the other way. */
    const through = (v, ahead) => v >= 0 ? leads(v / ahead) : -leads(-v);
    function solve(f) { let low = -RAIL, high = RAIL; for (let i = 0; i < 48; i++) { const mid = (low + high) / 2; if (f(mid) > 0) high = mid; else low = mid; } return (low + high) / 2; }
    /* The output voltage for one input voltage.
       soft: the diodes lie beside the feedback resistor. hard: they lead from the output to ground, behind 1 kilohm. */
    function clip(input, { gain, soft, ahead = 1 }) {
        if (soft) { const feedback = (gain - 1) * R1; return input + (feedback ? solve(v => v / feedback + through(v, ahead) - input / R1) : 0); }
        const amplified = Math.max(-RAIL, Math.min(RAIL, gain * input));
        return solve(v => through(v, ahead) - (amplified - v) / R1);
    }

    // ---------- Harmonics ----------
    /* samples: one period in equal steps. Returns [n, cosine part, sine part] for n = 1 to count. The mean value is left out, because the capacitor at the output of a pedal keeps it back. */
    function harmonics(samples, count) {
        const total = samples.length, table = Array.from({ length: total }, (_, i) => [Math.cos(TURN * i / total), Math.sin(TURN * i / total)]);
        return Array.from({ length: count }, (_, k) => {
            const n = k + 1; let a = 0, b = 0;
            for (let i = 0; i < total; i++) { const [c, s] = table[n * i % total]; a += samples[i] * c; b += samples[i] * s; }
            return [n, 2 * a / total, 2 * b / total];
        });
    }

    /* The same tone behind a filter. H(f) is the complex output for an input of 1. */
    const filtered = ({ hz, parts }, H) => ({ hz, parts: parts.map(([n, a, b]) => { const [re, im] = mul([a, -b], H(n * hz)); return [n, re, -im]; }) });

    // ---------- Charts ----------
    const LEFT = 44, RIGHT = 326, TOP = 28, NAMES = [[20, '20'], [100, '100'], [1000, '1 k'], [10000, '10 k'], [20000, '']];
    /* The name of the upright axis and one line with its number for each mark of ys. */
    const levels = (A, yName, ys, Y) => A.text(4, 14, yName, { size: 12, anchor: 'start' }) + ys.map(v => A.line(LEFT, Y(v), RIGHT, Y(v), { color: v ? A.INK.faint : A.INK.soft, width: 1 }) + A.text(LEFT - 6, Y(v) + 4, String(v).replace('-', '−'), { size: 12, anchor: 'end', color: A.INK.soft })).join('');
    /* The names of the traces below the chart. */
    const legend = (A, traces, y) => traces.map(({ name, color, dash }, i) => A.line(LEFT, y + 19 * i - 4, LEFT + 28, y + 19 * i - 4, { color, dash, width: 2.4 }) + A.text(LEFT + 36, y + 19 * i, name, { size: 12.5, anchor: 'start', color })).join('');

    /* Waves over the time. f(u) gives the height at the part u of the window, from 0 to 1. ys: the marks of the upright axis. */
    function waves(title, yName, ys, traces, { height = 120, xName = 'time' } = {}) {
        const A = art(), bottom = TOP + height, end = ys[ys.length - 1], Y = v => bottom - height * (v - ys[0]) / (end - ys[0]);
        return A.svg(340, bottom + 26 + 19 * traces.length, title, levels(A, yName, ys, Y), A.text(RIGHT, 14, xName + ' →', { size: 12, anchor: 'end', color: A.INK.soft }),
            traces.map(({ f, color, dash }, i) => A.poly(Array.from({ length: 257 }, (_, j) => [LEFT + (RIGHT - LEFT) * j / 256, Y(f(j / 256))]), { color, dash, width: 2.2, mark: 'wave-' + i })).join(''), legend(A, traces, bottom + 24));
    }
    /* ys: the marks of the upright axis. traces: { name, f, color, dash, level }. A trace that leaves the chart ends at its edge.
       at: the frequency of the slider. It puts a dot on each trace, but not on one that is only a level to compare with.
       names and xName: other marks and another name for the axis below. */
    function sweep(title, yName, ys, traces, { at, height = 140, low = 20, high = 20000, names = NAMES, xName = 'frequency in Hz' } = {}) {
        const A = art(), K = A.INK, bottom = TOP + height, end = ys[ys.length - 1], X = f => LEFT + (RIGHT - LEFT) * Math.log(f / low) / Math.log(high / low), Y = v => bottom - height * (v - ys[0]) / (end - ys[0]);
        const inside = v => v >= Math.min(ys[0], end) - 1e-9 && v <= Math.max(ys[0], end) + 1e-9, marks = [levels(A, yName, ys, Y)];
        for (const [f, name] of names) if (f >= low && f <= high) marks.push(A.line(X(f), TOP, X(f), bottom, { color: K.faint, width: 1 }), name ? A.text(X(f), bottom + 17, name, { size: 12, color: K.soft }) : '');
        marks.push(A.text((LEFT + RIGHT) / 2, bottom + 34, xName, { size: 12, color: K.soft }), legend(A, traces, bottom + 54));

        if (at) marks.push(A.line(X(at), TOP, X(at), bottom, { color: K.text, width: 1.2, dash: '4 3', mark: 'at' }));
        traces.forEach(({ f, color, dash, level }, i) => {
            const runs = [[]];
            for (let j = 0; j <= 240; j++) { const x = low * Math.pow(high / low, j / 240), v = f(x); if (inside(v)) runs[runs.length - 1].push([X(x), Y(v)]); else if (runs[runs.length - 1].length) runs.push([]); }
            runs.filter(run => run.length > 1).forEach(run => marks.push(A.poly(run, { color, dash, width: 2.2, mark: 'trace-' + i })));
            if (at && !level && inside(f(at))) marks.push(A.circle(X(at), Y(f(at)), 4.5, { fill: color, color: K.bg, width: 1.4, mark: 'dot-' + i }));
        });
        return A.svg(340, bottom + 44 + 19 * traces.length, title, marks);
    }

    /* 1000 as 1,000. */
    const thousands = v => String(v).replace(/(\d)(\d{3})$/, '$1,$2');
    /* Room for the longest answer of a lab, so that the controls below it do not move. The numbers are lines on a phone and on a wide screen. */
    const room = (id, narrow, broad) => Object.assign(document.getElementById(id).style, { minHeight: (typeof matchMedia === 'function' && matchMedia('(min-width: 700px)').matches ? broad : narrow) + 'lh', marginTop: '8px' });

    // ---------- Sound ----------
    /* One sample of 1 is the most that the browser can play. LIMIT is the highest sample that ever leaves this file.
       LEVELS are the five positions of the volume control, as the effective value of the wave. */
    const LIMIT = 0.25, LEVELS = [0.01, 0.018, 0.03, 0.05, 0.08], SECONDS = 10, FADE = 0.03, AHEAD = 0.02, HIGHEST = 16000;
    let device = null, now = null;      // the audio device of the page, and the sound that plays
    const strength = parts => Math.sqrt(parts.reduce((sum, [, a, b]) => sum + (a * a + b * b) / 2, 0));
    /* A note with all of its harmonics, each one 1/n as high as the first. Their starting points are spread out, so that they never reach their tops together. Without that, a filter that lifts the treble turns the note into short, high spikes. */
    const note = hz => { const count = Math.floor(HIGHEST / hz); return { hz, parts: Array.from({ length: count }, (_, i) => { const n = i + 1, turn = Math.PI * n * n / count; return [n, Math.sin(turn) / n, Math.cos(turn) / n]; }) }; };
    /* Eight periods of a tone { hz, parts } as samples. They fit together without a click when they repeat. */
    function samples({ hz, parts }, rate) {
        const length = Math.round(8 * rate / hz), wave = new Float32Array(length), heard = parts.filter(([n, a, b]) => n * hz <= Math.min(HIGHEST, 0.45 * rate) && Math.hypot(a, b) > 1e-6);
        const cos = Float64Array.from(wave, (_, i) => Math.cos(TURN * i / length)), sin = Float64Array.from(wave, (_, i) => Math.sin(TURN * i / length));
        for (const [n, a, b] of heard) for (let i = 0; i < length; i++) { const at = 8 * n * i % length; wave[i] += a * cos[at] + b * sin[at]; }
        return wave;
    }
    /* The factor for one position of the volume control. measure is the tone that sets the loudness. */
    function factor(tone, measure, volume, wave) {
        const most = wave.reduce((top, v) => Math.max(top, Math.abs(v)), 0), wanted = LEVELS[volume - 1] / (strength(measure.parts) || 1);
        return most ? Math.min(wanted, LIMIT / most) : 0;
    }
    function silence() {
        if (!now) return;
        /* The sound can still be fading in. Its level then comes from the clock, because the browser reports a gain of 1 for a sound that has just begun.
           The rest of the fade-in is planned again up to t, where the fade-out begins. A change without this notice would crackle under a fast finger. */
        const { source, gain, timer, begin, done } = now, t = Math.max(begin, device.currentTime + AHEAD), level = Math.min(1, (t - begin) / FADE);
        now = null; clearInterval(timer);
        gain.gain.cancelScheduledValues(t); gain.gain.linearRampToValueAtTime(level, t); gain.gain.linearRampToValueAtTime(0, t + FADE);
        source.stop(t + 2 * FADE); done();
    }
    /* host: the id of an empty element. sounds: [{ name, tone }], where tone() returns { hz, parts } for the settings of this moment.
       same: 'loudness' plays every sound equally loud, 'scale' keeps the differences between them, measured on the first one.
       Returns { update } for the sliders of the figure: a sound that plays follows them. */
    function listen(host, sounds, { same = 'loudness', note = '' } = {}) {
        const box = document.getElementById(host), Device = root.AudioContext || root.webkitAudioContext;
        box.className = 'listen'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Sound'); box.setAttribute('data-clear-navigation', '');
        box.innerHTML = '<div class="listen-buttons">' + sounds.map((s, i) => `<button type="button" data-sound="${i}" aria-pressed="false">${s.name}</button>`).join('') + '<button type="button" data-sound="stop" disabled>Stop</button></div>' +
            `<div class="listen-volume"><label for="${host}-volume">Volume</label><output id="${host}-volume-val" for="${host}-volume">1 of 5</output><input type="range" id="${host}-volume" min="1" max="5" step="1" value="1"></div>` +
            `<p class="note">${Device ? `${note} The sound starts quietly and ends after ${SECONDS} seconds. If you wear headphones, turn your device down first.`.trim() : 'This browser cannot make sound. The drawing shows the same thing.'}</p>`;
        const find = name => box.querySelector(`[data-sound="${name}"]`), volume = document.getElementById(host + '-volume'), stop = find('stop');
        let playing = -1;
        const show = () => { sounds.forEach((_, i) => find(i).setAttribute('aria-pressed', String(i === playing))); stop.disabled = playing < 0; };
        function play(i) {
            const Audio = device || (device = new Device()), tone = sounds[i].tone(), wave = samples(tone, Audio.sampleRate), size = factor(tone, same === 'scale' ? sounds[0].tone() : tone, Number(volume.value), wave);
            silence(); if (root.SynthLab) root.SynthLab.stop();
            if (Audio.state === 'suspended') Audio.resume();
            const buffer = Audio.createBuffer(1, wave.length, Audio.sampleRate), source = Audio.createBufferSource(), gain = Audio.createGain(), t = Audio.currentTime + AHEAD;
            buffer.getChannelData(0).set(wave.map(v => v * size));
            source.buffer = buffer; source.loop = true; source.connect(gain); gain.connect(Audio.destination);
            gain.gain.setValueAtTime(0, t); gain.gain.linearRampToValueAtTime(1, t + FADE); source.start(t);
            const until = t + SECONDS, timer = setInterval(() => { if (Audio.currentTime >= until || !box.isConnected || !box.getClientRects().length) silence(); }, 200);
            now = { source, gain, timer, begin: t, done: () => { playing = -1; show(); } };
            playing = i; show();
        }
        if (Device) sounds.forEach((_, i) => find(i).addEventListener('click', () => play(i))); else sounds.forEach((_, i) => { find(i).disabled = true; });
        stop.addEventListener('click', silence);
        volume.disabled = !Device;
        volume.addEventListener('input', () => { document.getElementById(host + '-volume-val').textContent = volume.value + ' of 5'; if (playing >= 0) play(playing); });
        return { update() { if (playing >= 0) play(playing); } };
    }
    if (root.addEventListener) { root.addEventListener('hashchange', silence); root.addEventListener('pagehide', silence); }
    if (root.document && root.document.addEventListener) root.document.addEventListener('visibilitychange', () => { if (root.document.hidden) silence(); });

    const api = { cx: { add, mul, div, abs, beside }, woofer, boxed, impedance, clip, harmonics, filtered, sweep, waves, thousands, room, listen, stop: silence, note, samples, factor, LIMIT, LEVELS, SECONDS };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.AudioLab = api;
})(typeof window !== 'undefined' ? window : globalThis);

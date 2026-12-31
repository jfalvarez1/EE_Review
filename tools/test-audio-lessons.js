'use strict';
// Module 16, lessons 15 to 17, and the figures to operate in lessons 5, 11 and 12.
// 1. The woofer, the crossover and the diodes are calculated a second time in another way. The woofer has to follow the curve that was read from the data sheet, and each diode the curve of the 1N4148.
// 2. Each lab is set to all of its positions. The sentence below it and the drawn heights have to agree with the second calculation. The scales stay fixed.
// 3. Sound: nothing plays before a tap, the first volume is the lowest, no sample is louder than a quarter of the full scale at any setting, and the sound ends after ten seconds, at the Stop button, on another page and in a hidden tab.
// 4. All answers and the numbers in the text are worked out again.
// Planted mistakes have to be refused.
// node tools/test-audio-lessons.js --browser also uses the labs in a real browser at three widths and listens to the audio device of the page.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');

const ROOT = path.join(__dirname, '..'), LESSONS = [5, 11, 12, 15, 16, 17], fileOf = n => `lessons/module-16/lesson-${String(n).padStart(2, '0')}.html`;
const PAGES = Object.fromEntries(LESSONS.map(n => [n, fs.readFileSync(path.join(ROOT, fileOf(n)), 'utf8').replace(/\r/g, '')])), LIBRARY = fs.readFileSync(path.join(ROOT, 'assets/audio-lab.js'), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`), within = (a, b, slack, why) => assert(Math.abs(a - b) <= slack, `${why}: ${a}, not ${b}`);
const TURN = 2 * Math.PI, comma = v => String(v).replace(/\B(?=(\d{3})+$)/g, ','), minus = s => String(s).replace('-', '−'), plain = s => s.replace(/&nbsp;/g, ' ').replace(/<[^>]*>/g, '').replace(/\s+/g, ' ');

// ---------------------------------------------------------------- the second calculation
/* The woofer as a circuit of its own: a resistor, a coil and a capacitor side by side stand for the moving cone. The numbers are typed from the table of the maker. */
const TABLE = { ohms: 5.9, fs: 36, qm: 2.43, qe: 0.66, vas: 38, bl: 5.4, grams: 13 };
/* Points of the measured curve in the data sheet, read from its picture. Below 300 Hz this woofer differs from the table, so only the treble is compared. */
const MEASURED = [[500, 7.28], [1000, 8.92], [2000, 10.96], [3000, 13.2], [5000, 17.2], [10000, 24.4], [20000, 34.9]];
function woofer(f, liters) {
    const fc = TABLE.fs * (liters ? Math.sqrt(1 + TABLE.vas / liters) : 1), qm = TABLE.qm * fc / TABLE.fs, R = TABLE.ohms * TABLE.qm / TABLE.qe, w = TURN * f, w0 = TURN * fc, C = qm / (w0 * R), Lp = 1 / (w0 * w0 * C);
    const G = 1 / R, B = w * C - 1 / (w * Lp), d = G * G + B * B, size = 4.38 * Math.exp(0.674 * Math.log(f / 1000)), slope = Math.tan(0.674 * Math.PI / 2), re = size / Math.sqrt(1 + slope * slope);
    return { re: TABLE.ohms + G / d + re, im: -B / d + re * slope };
}
const size = z => Math.sqrt(z.re * z.re + z.im * z.im), beside = (a, b) => { const x = a.re + b.re, y = a.im + b.im, d = x * x + y * y, p = a.re * b.re - a.im * b.im, q = a.re * b.im + a.im * b.re; return { re: (p * x + q * y) / d, im: (q * x - p * y) / d }; };
/* The part of the voltage at a load behind a reactance. */
const share = (load, x) => size(load) / Math.sqrt(load.re ** 2 + (load.im + x) ** 2);
/* The diodes the other way around: for a chosen output, the input that makes it. */
const diode = v => 5.6e-9 * (Math.exp(Math.abs(v) / 0.05) - 1);
const current = (v, ahead) => v > 0 ? diode(v / ahead) : -diode(v);
const inputOf = { soft: (v, gain, ahead) => 1000 * (v / ((gain - 1) * 1000) + current(v, ahead)), hard: (v, gain, ahead) => (v + 1000 * current(v, ahead)) / gain };
function output(input, gain, soft, ahead) {
    if (gain === 1 && soft) return input;
    const f = soft ? inputOf.soft : inputOf.hard, limit = soft ? input : Math.max(-8 / gain, Math.min(8 / gain, input));
    // Newton steps from the side where the curve is steep, so that they cannot overshoot.
    let v = Math.sign(limit) * 0.05 * (limit > 0 ? ahead : 1) * Math.log(1 + Math.abs(limit) * gain / 5.6e-9 / 1000 + 1);
    for (let i = 0; i < 200; i++) { const g = f(v, gain, ahead) - limit, h = 1e-6, slope = (f(v + h, gain, ahead) - f(v - h, gain, ahead)) / (2 * h), next = v - g / slope; if (Math.abs(next - v) < 1e-13) break; v = next; }
    return soft ? input + v : v;
}
/* The harmonics from the trapezoid rule over an odd number of points. */
function tones(f, count, N = 3001) {
    return Array.from({ length: count }, (_, k) => { let a = 0, b = 0; for (let i = 0; i < N; i++) { const t = TURN * i / N, v = f(t); a += v * Math.cos((k + 1) * t); b += v * Math.sin((k + 1) * t); } return 2 * Math.sqrt(a * a + b * b) / N; });
}
const cache = new Map(), clipped = (gain, soft, ahead) => { const key = [gain, soft, ahead].join(); if (!cache.has(key)) { const h = tones(t => output(0.2 * Math.sin(t), gain, soft, ahead), 12), top = output(0.2, gain, soft, ahead), low = output(-0.2, gain, soft, ahead); cache.set(key, { h, top, low }); } return cache.get(key); };

// ---------------------------------------------------------------- a page without a browser
function open(n, html, library) {
    const { context, document } = createLessonContext(html), host = id => document.getElementById(id), tasks = {}, sounds = {}, room = {};
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const el = host(/ id="([^"]+)"/.exec(tag)[1]); el.value = el.defaultValue = / value="([^"]+)"/.exec(tag)[1]; }
    context.keepTask = (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; }; context.keepSound = (id, list, o = {}) => { sounds[id] = { list, same: o.same || 'loudness', note: o.note || '', updates: 0 }; return { update: () => { sounds[id].updates++; } }; }; context.keepRoom = (id, narrow, broad) => { room[id] = [narrow, broad]; };
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); };', context);
    const lab = vm.runInContext('(() => { const kept = window.AudioLab;' + library + '\nconst made = window.AudioLab; window.AudioLab = kept; return Object.assign({}, made, { listen: keepSound, room: keepRoom }); })()', context);
    for (const script of extractScripts(html)) if (/AudioLab|hum-parts/.test(script)) vm.runInContext('(function (AudioLab) {' + script + '\n})', context)(lab);
    const fire = (id, value) => { const el = host(id); if (typeof value === 'boolean') { el.checked = value; el.dispatchEvent({ type: 'change' }); } else { el.value = String(value); el.dispatchEvent({ type: 'input' }); } };
    return { lab, tasks, sounds, room, host, set: fire, press: id => host(id).dispatchEvent({ type: 'click' }), says: id => host(id).textContent, svg: id => host(id).innerHTML };
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
const marked = (html, name) => [...html.matchAll(new RegExp(`<[a-z]+\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]);
const points = tag => (attr(tag, 'points') || attr(tag, 'd') || '').match(/-?[\d.]+/g).map(Number).reduce((all, v, i) => (i % 2 ? all[all.length - 1].push(v) : all.push([v]), all), []);
const line = (html, name) => marked(html, name).flatMap(points);
/* The axis of a chart: the numbers at the left edge and their heights. */
function axis(html) {
    const marks = [...html.matchAll(/<text\b[^>]*x="38"[^>]*>([^<]+)</g)].map(m => [Number(m[1].replace('−', '-')), Number(attr(m[0], 'y')) - 4]).filter(m => Number.isFinite(m[0]));
    assert(marks.length >= 4, 'an axis without numbers'); const [a, b] = [marks[0], marks[marks.length - 1]];
    return { marks, value: y => a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) };
}
/* A drawn curve over the frequency, compared with f at each of its points. */
function follows(html, name, f, slack, why, low = 20, high = 20000) {
    const scale = axis(html), pts = line(html, name); assert(pts.length > 30, `${why}: the curve has only ${pts.length} points`);
    for (const [x, y] of pts) { const hz = low * Math.pow(high / low, (x - 44) / 282); within(scale.value(y), f(hz), slack, `${why} at ${hz.toFixed(0)}`); }
}

// ---------------------------------------------------------------- the sound without a loudspeaker
function player(library) {
    const listeners = {}, made = { devices: 0, sources: [], gains: [], resumed: 0 }, timers = new Map(); let id = 0, clock = 0;
    /* A gain over the time, as a browser works it out. A gain without a plan is 1, and value still says 1 until the clock has moved on.
       cancelScheduledValues takes back a ramp that is under way, so from that moment the gain follows what is left of the plan.
       The sound runs beside the page and hears of a change a few milliseconds later. */
    const LATE = 0.005;
    const level = (plan, t) => { let last = null; for (const [kind, v, at] of plan) { if (at <= t) last = [v, at]; else return kind === 'ramp' && last ? last[0] + (v - last[0]) * (t - last[1]) / (at - last[1]) : last ? last[0] : 1; } return last ? last[0] : 1; };
    class Param {
        constructor() { this.events = []; this.old = []; this.plan = []; this.born = clock; } get value() { return clock > this.born ? this.at(clock) : 1; } set value(v) { this.plan.push(['set', v, clock]); }
        at(t) { const past = this.old.find(o => t < o.until); return level(past ? past.plan : this.plan, t); }
        setValueAtTime(v, t) { this.events.push(['set', v, t]); this.plan.push(['set', v, t]); } linearRampToValueAtTime(v, t) { this.events.push(['ramp', v, t]); this.plan.push(['ramp', v, t]); }
        cancelScheduledValues(t) { this.events.push(['cancel']); this.old.push({ until: clock + LATE, plan: this.plan }); this.plan = this.plan.filter(e => e[2] < t); }
    }
    class Device {
        constructor() { made.devices++; this.sampleRate = 48000; this.state = 'suspended'; this.destination = { end: true }; } get currentTime() { return clock; }
        resume() { made.resumed++; this.state = 'running'; } createBuffer(ch, length) { const data = new Float32Array(length); return { getChannelData: () => data }; }
        createBufferSource() { const s = { connect(to) { s.to = to; }, start(t) { s.started = t; s.heard = Math.max(t, clock + LATE); }, stop(t) { s.stopped = t; } }; made.sources.push(s); return s; }
        createGain() { const g = { gain: new Param(), connect(to) { g.to = to; } }; made.gains.push(g); return g; }
    }
    const element = () => { const on = {}; return { attrs: {}, on, value: '', textContent: '', disabled: false, setAttribute(k, v) { this.attrs[k] = v; }, addEventListener(k, f) { (on[k] = on[k] || []).push(f); }, tap() { if (!this.disabled) (on.click || []).forEach(f => f()); } }; };
    const ids = {}, host = Object.assign(element(), { isConnected: true, shown: true, getClientRects() { return this.shown ? [1] : []; }, parts: {}, querySelector(q) { const k = /data-sound="(\w+)"/.exec(q)[1]; assert(this.html.includes(`data-sound="${k}"`), 'no button ' + k); return this.parts[k] = this.parts[k] || Object.assign(element(), { disabled: this.html.includes(`data-sound="${k}" disabled`) }); } });
    Object.defineProperty(host, 'innerHTML', { set(v) { this.html = v; const range = / id="([^"]+)" min="(\d)" max="(\d)" step="1" value="(\d)"/.exec(v); ids[range[1]] = Object.assign(element(), { value: range[4], range: range.slice(2).map(Number) }); ids[range[1] + '-val'] = element(); }, get() { return this.html; } });
    ids.box = host; const doc = { getElementById: k => ids[k], hidden: false, addEventListener: (k, f) => { listeners['page ' + k] = f; } };
    const window = { document: doc, GridArt: {}, AudioContext: Device, addEventListener: (k, f) => { listeners[k] = f; } };
    const context = vm.createContext({ window, document: doc, console, Float32Array, setInterval: f => { timers.set(++id, f); return id; }, clearInterval: k => timers.delete(k) });
    vm.runInContext(library, context);
    return { lab: window.AudioLab, host, ids, made, listeners, doc, now: () => clock, wait(seconds) { clock += seconds; [...timers.values()].forEach(f => f()); }, playing: () => made.sources.filter(s => s.started !== undefined && (s.stopped === undefined || s.stopped > clock)).length };
}

// ---------------------------------------------------------------- everything together
function check(library = LIBRARY, pages = PAGES) {
    const count = { settings: 0, drawings: 0, sounds: 0, answers: 0, numbers: 0 };
    const looks = (html, why) => { const all = html.match(/<svg[\s\S]*?<\/svg>/g); assert(all, why + ': no drawing'); for (const one of all) { assert.deepEqual(faults(one), [], why + ': labels'); count.drawings++; } };
    const says = (page, id, want, why) => { assert.equal(page.says(id), want, why); count.settings++; };
    const view = Object.fromEntries(LESSONS.map(n => [n, open(n, pages[n], library)])), L = view[15].lab;
    // The sentence that stands on the page before a script runs is the one that the script writes at the start.
    for (const n of LESSONS) for (const [, id, text] of pages[n].matchAll(/<p class="lab-result"[^>]*id="([^"]+)">([^<]*)</g)) { assert.equal(view[n].says(id), text, `16-${n}: ${id} before the script runs`); assert(view[n].room[id], `16-${n}: ${id} has no fixed room`); }

    // 1. The models.
    for (const liters of [0, 5, 10, 25, 60, 100]) for (let f = 20; f <= 20000; f *= 1.21) { const a = L.impedance(f, liters), b = woofer(f, liters); near(a[0], b.re, `impedance at ${f} Hz in ${liters} liters`, 1e-9); near(a[1], b.im, `impedance at ${f} Hz in ${liters} liters`, 1e-9); }
    for (const [f, ohms] of MEASURED) assert(Math.abs(size(woofer(f)) / ohms - 1) < 0.05, `the woofer at ${f} Hz is more than 5% off the measured curve`);
    // Fig. 2 of the 1N4148 at 25 degrees, read from its picture: volts and milliamperes.
    for (const [v, mA] of [[0.38, 0.01], [0.49, 0.1], [0.605, 1], [0.73, 10]]) assert(Math.abs(Math.log10(diode(v) * 1000 / mA)) < 0.13, `the diode at ${v} V misses the data sheet`);
    for (const gain of [1, 2, 5, 10, 20, 50, 100]) for (const soft of [true, false]) for (const ahead of [1, 2]) for (const v of [-0.2, -0.13, -0.05, -0.004, 0, 0.004, 0.05, 0.13, 0.2]) near(L.clip(v, { gain, soft, ahead }), output(v, gain, soft, ahead), `${soft ? 'soft' : 'hard'} clipping of ${v} V at gain ${gain}`, 1e-6);
    { const square = Array.from({ length: 1000 }, (_, i) => i < 500 ? 1 : -1); L.harmonics(square, 9).forEach(([n, a, b]) => within(Math.hypot(a, b), n % 2 ? 4 / Math.PI / n : 0, 2e-4, 'harmonic ' + n + ' of a square wave')); }

    // 2a. The woofer.
    { const p = view[15], mm = 1000 / ((TURN * TABLE.fs) ** 2 * TABLE.grams / 1000);
        const coil = () => marked(p.svg('cone-view'), 'coil').map(t => Number(attr(t, 'cx'))), rest = coil(); assert.equal(rest.length, 10);
        for (let k = -10; k <= 10; k++) { const amps = k / 20, far = TABLE.bl * amps * mm; p.set('cone-amps', amps); looks(p.svg('cone-view'), `cone at ${amps} A`); coil().forEach((x, i) => within(x - rest[i], 5 * far, 0.02, `the coil at ${amps} A`));
            const three = v => String(Number(Math.abs(v).toPrecision(3))); says(p, 'cone-result', k ? `The coil is pushed ${k > 0 ? 'out' : 'in'} with ${three(TABLE.bl * amps)} N. The cone moves ${three(far)} mm.` : 'No current flows. The cone rests in the middle.', `cone at ${amps} A`); }
        const seen = []; for (let k = 0; k <= 31; k++) { p.set('ohms-rate', k); const f = Number(p.says('ohms-rate-val').replace(/[^\d]/g, '')), z = size(woofer(f)); seen.push(f); looks(p.svg('ohms-view'), `impedance at ${f} Hz`); says(p, 'ohms-result', `At ${comma(f)} Hz, the woofer has ${z.toFixed(1)} Ω and draws ${(2.83 / z).toFixed(2)} A.`, `impedance at ${f} Hz`); within(Number(attr(marked(p.svg('ohms-view'), 'amps')[0], 'width')), 500 * 2.83 / z, 0.06, `the bar at ${f} Hz`); }
        assert(seen.every((f, i) => !i || f > seen[i - 1]) && seen[0] === 20 && seen[31] === 20000, 'the frequencies do not rise from 20 to 20,000 Hz');
        const amps = seen.map(f => 2.83 / size(woofer(f))), low = seen.filter(f => f < 1000); assert.equal(low[low.map(f => size(woofer(f))).indexOf(Math.max(...low.map(f => size(woofer(f)))))], 36, 'the peak is not at 36 Hz'); assert.equal(seen[amps.indexOf(Math.max(...amps))], 200, 'the largest current is not at 200 Hz');
        follows(p.svg('ohms-view'), 'trace-0', f => size(woofer(f)), 0.06, 'impedance curve');
        let before = ''; [0, 100, 60, 40, 20, 15, 10, 5].forEach((liters, k) => { p.set('box-size', k); const fc = Math.round(36 * Math.sqrt(1 + (liters ? 38 / liters : 0))), html = p.svg('box-view'); looks(html, `box of ${liters} liters`); says(p, 'box-result', liters ? `In a box of ${liters} liters, the resonance is at ${fc} Hz.` : 'Without a box, the resonance is at 36 Hz.', `box of ${liters} liters`); follows(html, 'trace-1', f => size(woofer(f, liters)), 0.06, `box of ${liters} liters`, 10, 500); follows(html, 'trace-0', f => size(woofer(f)), 0.06, 'the woofer without a box', 10, 500); assert.notEqual(html, before); before = html; });
        within(36 * Math.sqrt(1 + 38 / 20), 61, 0.5, 'the box of the maker'); }

    // 2b. The crossover.
    { const p = view[16], R = { re: 8, im: 0 }, low = f => 100 * share(R, TURN * f * 0.64e-3), high = f => 100 * share(R, -1e6 / (TURN * f * 10));
        [50, 100, 200, 500, 700, 1000, 1500, 2000, 3000, 5000, 7000, 10000, 20000].forEach((f, k) => { p.set('share-rate', k); looks(p.svg('share-view'), `share at ${f} Hz`); says(p, 'share-result', `At ${comma(f)} Hz, the woofer side gets ${low(f).toFixed(1)}% of the voltage and the tweeter side ${high(f).toFixed(1)}%.`, `share at ${f} Hz`); });
        follows(p.svg('share-view'), 'trace-0', low, 0.15, 'woofer side'); follows(p.svg('share-view'), 'trace-1', high, 0.15, 'tweeter side'); within(low(2000), high(2000), 1, 'both sides at 2,000 Hz');
        const scales = new Set(), load = (f, uF) => uF ? beside(woofer(f), { re: 6.8, im: -1e6 / (TURN * f * uF) }) : woofer(f); let best = [];
        for (const fresh of [false, true]) { p.set('fix-coil', fresh); [0, 1, 2.2, 4.7, 10, 15, 22, 33, 47].forEach((uF, k) => { p.set('fix-cap', k); const all = []; for (let i = 0; i <= 4000; i++) all.push(size(load(200 * Math.pow(100, i / 4000), uF))); const min = Math.min(...all), max = Math.max(...all), got = f => 100 * share(load(f, uF), TURN * f * (fresh ? 0.48e-3 : 0.64e-3));
            looks(p.svg('fix-ohms'), `network with ${uF} µF`); looks(p.svg('fix-share'), `network with ${uF} µF`); says(p, 'fix-result', `From 200 Hz upward, the coil sees ${min.toFixed(1)} to ${max.toFixed(1)} Ω. At 10,000 Hz, ${got(10000).toFixed(1)}% of the voltage reaches the woofer. The plan was ${low(10000).toFixed(1)}%.`, `network with ${uF} µF`);
            follows(p.svg('fix-ohms'), 'trace-1', f => size(load(f, uF)), 0.15, `impedance with ${uF} µF`); follows(p.svg('fix-ohms'), 'trace-0', f => size(woofer(f)), 0.15, 'impedance without the network'); follows(p.svg('fix-share'), 'trace-1', got, 0.5, `share with ${uF} µF`); follows(p.svg('fix-share'), 'trace-0', low, 0.5, 'the plan');
            scales.add(JSON.stringify([axis(p.svg('fix-ohms')).marks, axis(p.svg('fix-share')).marks])); if (!fresh && min >= 5.5 && max <= 7) best.push(uF); }); }
        assert.equal(scales.size, 1, 'the scales of the network lab change'); assert.deepEqual(best, [15], 'more than one capacitor fits, or none');
        // The heat in R2: 20 V, 15 µF and the new coil, as a curve and at 2,000 Hz.
        follows(p.svg('heat-view'), 'trace-0', f => { const x = 1e6 / (TURN * f * 15), u = 20 * share(load(f, 15), TURN * f * 0.48e-3); return 6.8 * u * u / (6.8 ** 2 + x * x); }, 0.06, 'the heat in R2');
        const v = 20 * share(load(2000, 15), TURN * 2000 * 0.48e-3), i = v / Math.hypot(6.8, 1e6 / (TURN * 2000 * 15)); within(v, 15, 0.1, 'volts at the network'); within(i, 1.74, 0.005, 'amperes in R2'); within(i * i * 6.8, 21, 0.5, 'watts in R2');
        within(Math.pow(10, 16.7 / 20), 7, 0.25, 'almost seven times'); within(1200 / 5.9 ** 2, 34, 0.5, 'the textbook value'); within(high(100), 5, 0.05, 'the tweeter at 100 Hz'); }

    // 2c. The pedal.
    { const p = view[17], scales = new Set();
        const top = html => { const s = axis(html), ys = line(html, 'wave-1').map(q => s.value(q[1])); return [Math.min(...ys), Math.max(...ys)]; }, bar = (html, k) => { const tag = marked(html, k)[0], s = axis(html); return s.value(Number(attr(tag, 'y'))); };
        for (const soft of [true, false]) for (const ahead of [1, 2]) { p.set('clip-hard', !soft); p.set('clip-uneven', ahead === 2); [1, 2, 5, 10, 20, 50, 100].forEach((gain, k) => { p.set('clip-gain', k); const w = clipped(gain, soft, ahead), at = `${soft ? 'soft' : 'hard'} clipping, ${ahead} ahead, gain ${gain}`, percent = w.h.map(v => 100 * v / w.h[0]);
            looks(p.svg('clip-wave'), at); looks(p.svg('clip-bars'), at); says(p, 'clip-result', `The output swings between ${minus(w.low.toFixed(2))} and ${w.top.toFixed(2)} V. The second harmonic has ${Math.round(percent[1])}% of the first, and the third has ${Math.round(percent[2])}%.`, at);
            const [a, b] = top(p.svg('clip-wave')); within(a, w.low, 0.004, at + ', drawn bottom'); within(b, w.top, 0.004, at + ', drawn top'); percent.forEach((v, i) => within(bar(p.svg('clip-bars'), 'bar-' + (i + 1)), v, 0.35, `${at}, bar ${i + 1}`)); if (ahead === 1) for (const i of [1, 3, 5]) within(percent[i], 0, 0.01, at + ', even harmonics');
            scales.add(JSON.stringify([axis(p.svg('clip-wave')).marks, axis(p.svg('clip-bars')).marks])); }); }
        assert.equal(scales.size, 1, 'the scales of the clipping lab change');
        const hard = clipped(100, false, 1); [4.7, 10, 22, 47, 100].forEach((kilo, k) => { p.set('tone-ohms', k); const fc = 1 / (TURN * kilo * 1000 * 10e-9), kept = f => 1 / Math.sqrt(1 + (f / fc) ** 2); looks(p.svg('tone-wave'), kilo + ' kΩ'); looks(p.svg('tone-bars'), kilo + ' kΩ'); says(p, 'tone-result', `The corner frequency is ${comma(Math.round(fc))} Hz. The fifth harmonic keeps ${Math.round(100 * kept(1100))}% of its height.`, kilo + ' kΩ');
            for (const i of [1, 3, 5, 7, 9, 11]) { within(bar(p.svg('tone-bars'), 'before-' + i), 100 * hard.h[i - 1] / hard.h[0], 0.35, 'bar before the filter'); within(bar(p.svg('tone-bars'), 'bar-' + i), 100 * hard.h[i - 1] / hard.h[0] * kept(220 * i), 0.35, `bar ${i} behind ${kilo} kΩ`); } });
        for (const third of [false, true]) for (const on of [false, true]) { p.set('pair-third', third); p.set('pair-on', on); const base = third ? 55 : 110, [a, b] = third ? [4, 5] : [2, 3], f = t => { const v = 0.1 * (Math.sin(a * t) + Math.sin(b * t)); return on ? output(v, 50, false, 1) : v; }, h = tones(f, Math.floor(1600 / base)), max = Math.max(...h), html = p.svg('pair-bars'), s = axis(html); looks(html, 'two notes');
            says(p, 'pair-result', on ? `The pedal adds tones at multiples of ${base} Hz. They lie ${base} Hz apart.` : `Without the pedal there are only two tones, 220 and ${b * base} Hz.`, 'two notes');
            h.forEach((v, i) => { const hz = (i + 1) * base, drawn = marked(html, 'tone-' + hz)[0]; if (100 * v / max < 0.2) { if (drawn) within(s.value(Number(attr(drawn, 'y2'))), 0, 0.4, `tone at ${hz} Hz`); return; } assert(drawn, `no tone at ${hz} Hz`); within(s.value(Number(attr(drawn, 'y2'))), 100 * v / max, 0.4, `tone at ${hz} Hz`); within(Number(attr(drawn, 'x1')), 44 + 282 * hz / 1600, 0.02, `place of ${hz} Hz`); });
            if (!on) assert.equal((html.match(/data-mark="tone-/g) || []).length, 2, 'more than two tones without the pedal'); } }

    // 2d. The record player, from the three time constants of the standard.
    { const p = view[5], raw = f => Math.sqrt((1 + (TURN * f * 318e-6) ** 2) / ((1 + (TURN * f * 3180e-6) ** 2) * (1 + (TURN * f * 75e-6) ** 2))), record = f => raw(1000) / raw(f), dB = v => 20 * Math.log10(v), signed = v => Math.abs(v) < 0.05 ? '0 dB' : (v < 0 ? '−' : '+') + Math.abs(v).toFixed(1) + ' dB', scales = new Set();
        for (const on of [false, true]) { p.set('riaa-phono', on); [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000].forEach((f, k) => { p.set('riaa-rate', k); looks(p.svg('riaa-view'), `record at ${f} Hz`); says(p, 'riaa-result', `At ${comma(f)} Hz, the record gives ${Number(record(f).toPrecision(2))} times the level of a 1,000 Hz note (${signed(dB(record(f)))}). ${on ? `The phono input adds ${signed(-dB(record(f)))}, so the note comes out right.` : 'The line input leaves it like that.'}`, `record at ${f} Hz`); scales.add(JSON.stringify(axis(p.svg('riaa-view')).marks)); });
            follows(p.svg('riaa-view'), 'trace-2', f => dB(record(f)), 0.06, 'the record'); follows(p.svg('riaa-view'), 'trace-1', f => on ? -dB(record(f)) : 0, 0.06, 'the input'); follows(p.svg('riaa-view'), 'trace-0', f => on ? 0 : dB(record(f)), 0.06, 'what you hear'); }
        assert.equal(scales.size, 1, 'the scale of the record lab changes'); }

    // 2e. The ground loop.
    { const p = view[11], scales = new Set(); for (const apart of [false, true]) { p.set('loop-apart', apart); for (let m = 1; m <= 10; m++) { p.set('loop-long', m); const micro = apart ? 0 : 30 * m, html = p.svg('loop-wave'), s = axis(html), ys = line(html, 'wave-0').map(q => s.value(q[1])); looks(p.svg('loop-view'), m + ' m'); looks(html, m + ' m'); within(Math.max(...ys), Math.SQRT2 * micro, 1.5, `hum at ${m} m`); scales.add(JSON.stringify(s.marks));
            says(p, 'loop-result', apart ? 'The transformer opens the loop. No current flows in the shield, so it adds no hum.' : `The shield has ${30 * m} mΩ, so 1 mA makes ${micro} µV of hum. That is ${Math.round(20 * Math.log10(316000 / micro))} dB below a line signal of 316 mV.`, m + ' m'); assert.equal(marked(p.svg('loop-view'), 'loop').length, apart ? 0 : 2, 'the arrow of the loop current'); } } assert.equal(scales.size, 1, 'the scale of the hum changes'); }

    // 2f. Two wires, and the mismatch of the output resistors.
    { const p = view[12], short = v => String(Number(v.toFixed(2))), scales = new Set(); for (const still of [false, true]) { p.set('pair-still', still); for (const same of [50, 60, 70, 80, 90, 100]) { p.set('pair-same', same); for (const hum of [0, 0.5, 1, 1.5, 2]) { p.set('pair-hum', hum); const out = still ? 1 : 2, left = hum * (100 - same) / 100, at = `${hum} V of hum, ${same}%`, a = p.svg('pair-wires'), b = p.svg('pair-out'), s = axis(b); looks(a, at); looks(b, at); scales.add(JSON.stringify([axis(a).marks, s.marks]));
            says(p, 'pair-result', hum ? `The wires carry ${short(hum)} V and ${short(hum * same / 100)} V of hum. The receiver gives ${out} V of music and ${short(left)} V of hum.` : `No hum reaches the wires. The receiver gives ${out} V of music.`, at);
            const hot = line(a, 'wave-0'), cold = line(a, 'wave-1'), sa = axis(a); line(b, 'wave-0').forEach(([, y], i) => within(s.value(y), sa.value(hot[i][1]) - sa.value(cold[i][1]), 0.02, at + ': hot minus cold')); within(Math.max(...line(b, 'wave-1').map(q => s.value(q[1]))), left, 0.01, at + ': the hum that is left'); } } } assert.equal(scales.size, 1, 'the scales of the wires change');
        [0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].forEach((ohms, k) => { p.set('match-ohms', k); const link = x => -20 * Math.log10(x / 50000 + 1 / 31622.7766), left = 1e5 * (ohms / 50000 + 1 / 31622.7766); looks(p.svg('match-view'), ohms + ' Ω'); says(p, 'match-result', `With ${ohms} Ω of difference, the link rejects ${link(ohms).toFixed(1)} dB. That leaves ${left < 10 ? left.toFixed(1) : Math.round(left)} µV of hum.`, ohms + ' Ω'); follows(p.svg('match-view'), 'trace-1', link, 0.1, 'the whole link', 0.2, 100); follows(p.svg('match-view'), 'trace-0', x => 20 * Math.log10(50000 / x), 0.1, 'the resistors alone', 0.2, 100); }); }

    // The bars of the worked example: 100 mV over 50 kΩ for 2 Ω, and 90 dB for the chip.
    { const html = view[12].svg('hum-parts'), bar = name => { const tag = marked(html, name)[0]; return [(Number(attr(tag, 'x')) - 112) / 24, Number(attr(tag, 'width')) / 24]; }, one = 1e5 * 2 / 50000, two = 1e5 / Math.pow(10, 4.5); looks(html, 'the bars of the hum');
        [['hum-0', 0, one], ['hum-1', 0, two], ['both-0', 0, one], ['both-1', one, two]].forEach(([name, at, long]) => { within(bar(name)[0], at, 0.04, name + ' begins'); within(bar(name)[1], long, 0.04, name); }); within((1e5 * 100 / 50000 + two) / (one + two), 28, 0.5, 'the unbalanced output'); }

    // Reset leads back to the first sentence.
    for (const n of LESSONS) for (const [, id] of pages[n].matchAll(/<button type="button" id="(\w+)-reset"/g)) { view[n].press(id + '-reset'); const first = new RegExp(`id="${id}-result">([^<]*)<`).exec(pages[n])[1]; assert.equal(view[n].says(id + '-result'), first, `16-${n}: Reset of ${id}`); }

    // 3. The limits hold for every sound at every setting that changes it, and a sound follows the sliders of its lab.
    const loudest = (n, id) => { const { list, same } = view[n].sounds[id]; assert(['loudness', 'scale'].includes(same)); for (const { name, tone } of list) for (const volume of [1, 5]) { const t = tone(), wave = L.samples(t, 48000), k = L.factor(t, same === 'scale' ? list[0].tone() : t, volume, wave); let max = 0, sum = 0; for (const v of wave) { max = Math.max(max, Math.abs(v * k)); sum += (v * k) ** 2; }
        assert(max > 0.001, `16-${n}: ${name} makes no sound`); assert(max <= 0.25 + 1e-6, `16-${n}: ${name} reaches ${max.toFixed(3)} of the full scale`); assert(Math.sqrt(sum / wave.length) <= (volume === 1 ? 0.0101 : 0.0801) * (same === 'scale' ? 1.05 : 1), `16-${n}: ${name} is too loud at volume ${volume}`); if (volume === 1) assert(max <= 0.06, `16-${n}: ${name} starts too loudly`); if (same === 'scale') near(k, L.factor(list[0].tone(), list[0].tone(), volume, L.samples(list[0].tone(), 48000)), `16-${n}: ${name} is not on the scale of the first sound at volume ${volume}`); count.sounds++; } };
    // A wave of narrow spikes is the worst case. It has to end exactly at the limit.
    { const spikes = { hz: 110, parts: Array.from({ length: 145 }, (_, i) => [i + 1, 1, 0]) }, wave = L.samples(spikes, 48000); near(Math.max(...wave.map(Math.abs)) * L.factor(spikes, spikes, 5, wave), 0.25, 'the highest sample of a wave with spikes'); }
    loudest(5, 'riaa-sound'); loudest(16, 'share-sound');
    for (const k of [0, 3, 5, 8]) for (const fresh of [false, true]) { view[16].set('fix-cap', k); view[16].set('fix-coil', fresh); loudest(16, 'fix-sound'); }
    for (const k of [0, 2, 4, 6]) for (const hard of [false, true]) { view[17].set('clip-gain', k); view[17].set('clip-hard', hard); view[17].set('clip-uneven', hard); loudest(17, 'clip-sound'); }
    for (const k of [0, 2, 4]) { view[17].set('tone-ohms', k); loudest(17, 'tone-sound'); } for (const on of [false, true]) for (const third of [false, true]) { view[17].set('pair-on', on); view[17].set('pair-third', third); loudest(17, 'pair-sound'); }
    for (const [n, id, controls] of [[16, 'fix-sound', [['fix-cap', 2], ['fix-coil', true]]], [17, 'clip-sound', [['clip-gain', 2], ['clip-hard', true], ['clip-uneven', true]]], [17, 'tone-sound', [['tone-ohms', 2]]], [17, 'pair-sound', [['pair-on', true], ['pair-third', true]]]]) for (const [control, value] of controls) { const before = view[n].sounds[id].updates; view[n].set(control, value); assert(view[n].sounds[id].updates > before, `16-${n}: ${id} does not follow ${control}`); }
    // The heard harmonics are the drawn ones.
    { view[17].set('clip-gain', 4); view[17].set('clip-hard', true); view[17].set('clip-uneven', true); const t = view[17].sounds['clip-sound'].list[1].tone(), w = clipped(20, false, 2); assert.equal(t.hz, 220); w.h.forEach((v, i) => within(Math.hypot(t.parts[i][1], t.parts[i][2]), v, 1e-4, `the heard harmonic ${i + 1}`));
        const woof = view[16].sounds['share-sound'].list[1].tone(), whole = view[16].sounds['share-sound'].list[0].tone(); whole.parts.slice(0, 60).forEach(([n, a, b], i) => near(Math.hypot(woof.parts[i][1], woof.parts[i][2]) / Math.hypot(a, b), share({ re: 8, im: 0 }, TURN * n * 110 * 0.64e-3), 'the heard woofer part', 1e-6)); }
    { const s = player(library), tone = { hz: 220, parts: [[1, 0, 1], [3, 0.2, 0.1]] }, buttons = s.host.parts; let asked = 0; const lab = s.lab.listen('box', [{ name: 'One', tone: () => { asked++; return tone; } }, { name: 'Two', tone: () => tone }]), volume = s.ids['box-volume'];
        assert.equal(s.made.devices + asked, 0, 'an audio device before the first tap'); lab.update(); assert.equal(s.made.devices, 0, 'a slider starts the sound'); assert.deepEqual([volume.value, ...volume.range], ['1', 1, 5, 1], 'the volume does not start at its lowest position'); assert(buttons.stop.disabled, 'Stop without a sound'); assert(/ends after 10 seconds/.test(s.host.html), 'the page does not say that the sound ends');
        buttons[0].tap(); assert.equal(s.playing(), 1); assert.equal(s.made.resumed, 1); const first = s.made.sources[0], gain = s.made.gains[0]; assert.equal(first.to, gain); assert(gain.to.end); assert.deepEqual(gain.gain.events.slice(0, 2).map(e => e.slice(0, 2)), [['set', 0], ['ramp', 1]], 'the sound does not fade in'); assert(first.loop); assert.equal(buttons[0].attrs['aria-pressed'], 'true'); assert(!buttons.stop.disabled);
        const peak = () => Math.max(...s.made.sources[s.made.sources.length - 1].buffer.getChannelData(0).map(Math.abs)), quiet = peak(); assert(quiet > 0.005 && quiet <= 0.02, `the first sound reaches ${quiet}`);
        s.wait(1); buttons[1].tap(); s.wait(0.1); assert.equal(s.playing(), 1, 'two sounds at once'); assert.equal(s.made.devices, 1, 'a second audio device'); assert.equal(buttons[0].attrs['aria-pressed'], 'false'); volume.value = '5'; volume.on.input.forEach(f => f()); s.wait(0.1); assert.equal(s.playing(), 1); assert(peak() > 5 * quiet && peak() <= 0.25, 'the loudest position'); buttons.stop.tap(); s.wait(0.1); assert.equal(s.playing(), 0, 'Stop does not stop'); assert(buttons.stop.disabled); assert.equal(buttons[1].attrs['aria-pressed'], 'false');
        buttons[0].tap(); s.wait(9.8); assert.equal(s.playing(), 1); s.wait(0.3); s.wait(0.1); assert.equal(s.playing(), 0, 'the sound goes on after ten seconds');
        for (const [name, leave, back] of [['another page', () => s.listeners.hashchange(), () => {}], ['a closed page', () => s.listeners.pagehide(), () => {}], ['a hidden tab', () => { s.doc.hidden = true; s.listeners['page visibilitychange'](); }, () => { s.doc.hidden = false; }], ['a removed lesson', () => { s.host.isConnected = false; s.wait(0.2); }, () => { s.host.isConnected = true; }], ['a hidden figure', () => { s.host.shown = false; s.wait(0.2); }, () => { s.host.shown = true; }]]) { buttons[0].tap(); s.wait(0.5); assert.equal(s.playing(), 1); leave(); s.wait(0.1); assert.equal(s.playing(), 0, name + ' does not end the sound'); back(); }
        assert.equal(s.made.devices, 1);
        // A finger on the slider changes the sound up to 120 times a second. The sounds that fade out must not add up, and none may jump.
        for (const gap of [0, 0.004, 0.008, 0.016, 0.025, 0.033, 0.05]) {
            const from = s.made.sources.length, begin = s.now(), why = `changes every ${1000 * gap} ms: `; buttons[0].tap(); s.wait(0.1);
            for (let i = 0; i < 40; i++) { volume.value = String(1 + i % 5); volume.on.input.forEach(f => f()); s.wait(gap); }
            s.wait(0.1); buttons.stop.tap(); s.wait(0.2); assert.equal(s.playing(), 0);
            const all = s.made.sources.slice(from).map(one => ({ one, was: 0 })); let most = 0, jump = 0;
            for (let t = begin; t < s.now(); t += 0.0005) most = Math.max(most, all.reduce((sum, x) => { const on = t >= x.one.heard && t < x.one.stopped, v = on ? x.one.to.gain.at(t) : 0; jump = Math.max(jump, Math.abs(v - x.was)); x.was = v; return sum + v; }, 0));
            assert(most <= 1.02, why + `the sounds add up to ${most.toFixed(2)} times the limit`); assert(jump < 0.02, why + `a sound jumps by ${(100 * jump).toFixed(0)}% of its level`);
        } }

    // 4. Answers, options and numbers in the text.
    const answers = { 15: { p1: 0.8 * 4, p2: 30 * Math.sqrt(1 + 60 / 20), p3: 6 * (1 + 0.0039 * 100) }, 16: { p1: 1000 * 4 / (TURN * 3000), p2: 1e6 * 0.3e-3 / 36, p3: 0.4 * 0.4 * 10 }, 17: { p1: 3 * 147, p2: 1 / (TURN * 15000 * 22e-9), p3: 0.3 + 0.65 } };
    const right = { 15: 'ab', 16: 'bc', 17: 'cb' };
    for (const n of [15, 16, 17]) {
        const tasks = view[n].tasks, ids = Object.keys(answers[n]).map(k => `study-16-${n}-${k}`); assert.deepEqual(Object.keys(tasks).sort(), ids.sort(), `16-${n}: questions`);
        for (const [k, want] of Object.entries(answers[n])) { const task = tasks[`study-16-${n}-${k}`]; assert(Math.abs(task.expected / want - 1) < 0.005, `16-${n} ${k}: ${task.expected}, not ${want}`); assert(task.hint && task.solution && pages[n].includes(`<div id="study-16-${n}-${k}"></div>`)); count.answers++; }
        assert.equal([...pages[n].matchAll(/data-answer="(\w)"/g)].map(m => m[1]).join(''), right[n], `16-${n}: right options`);
    }
    // Each number in this list stands in the text and comes from the calculation beside it.
    const text = Object.fromEntries(LESSONS.map(n => [n, plain(pages[n])])), z = f => size(woofer(f)), own = 2.83 * (5.9 * 2.43 / 0.66) / z(36);
    const three = [20, false, 1], round = v => Math.round(v);
    for (const [n, value, made] of [
        [15, 'only 0.10 A flows, because the woofer has 27.9 Ω', `only ${(2.83 / z(36)).toFixed(2)} A flows, because the woofer has ${z(36).toFixed(1)} Ω`],
        [15, 'the woofer has 6.8 Ω and draws 0.42 A', `the woofer has ${z(200).toFixed(1)} Ω and draws ${(2.83 / z(200)).toFixed(2)} A`],
        [15, 'the coil makes about 2.2 V', `the coil makes about ${own.toFixed(1)} V`],
        [15, 'at 46 Hz, and in 10 liters at 79 Hz', `at ${round(36 * Math.sqrt(1 + 38 / 60))} Hz, and in 10 liters at ${round(36 * Math.sqrt(4.8))} Hz`],
        [15, 'That is about 0.25% of the power', `That is about ${(100 * TURN * 1e-12 * Math.pow(10, 8.6)).toFixed(2)}% of the power`],
        [15, 'so 10 W already makes about 96 dB', `so 10 W already makes about ${86 + 10} dB`],
        [15, 'At 97 dB, half an hour is left', `At ${85 + 3 * Math.log2(8 / 0.5)} dB, half an hour is left`],
        [15, 'the current is 28% smaller', `the current is ${round(100 * (1 - 1 / 1.39))}% smaller`],
        [16, 'For 8 Ω and 2,000 Hz, that is 0.64 mH and 10 µF', `For 8 Ω and 2,000 Hz, that is ${(8000 / (TURN * 2000)).toFixed(2)} mH and ${round(1e6 / (TURN * 2000 * 8))} µF`],
        [16, 'This woofer has about 24 Ω there', `This woofer has about ${round(z(10000))} Ω there`],
        [16, 'New coil L1 with 0.48 mH', `New coil L1 with ${(6000 / (TURN * 2000)).toFixed(2)} mH`],
        [17, 'the third has 21% with soft clipping and 28% with hard clipping', `the third has ${round(100 * clipped(20, true, 1).h[2] / clipped(20, true, 1).h[0])}% with soft clipping and ${round(100 * clipped(...three).h[2] / clipped(...three).h[0])}% with hard clipping`],
        [17, 'the output reaches about 1.2 to 1.4 V on that side', `the output reaches about ${clipped(100, true, 2).top.toFixed(1)} to ${clipped(100, false, 2).top.toFixed(1)} V on that side`],
        [17, 'by about 0.1 V for ten times as much', `by about ${(0.05 * Math.LN10).toFixed(1)} V for ten times as much`]
    ]) { assert(text[n].includes(value) || pages[n].includes(value), `16-${n}: the text no longer says "${value}"`); assert.equal(value, made, `16-${n}`); count.numbers++; }
    // Warnings that have to stay in the open text, and no brand on a drawing.
    for (const [n, words] of [[15, 'Loud sound harms your hearing'], [15, 'With too much power, the coil burns'], [16, 'R2 can get hot enough to burn a finger'], [16, 'Never connect a tweeter without its capacitor'], [17, 'turn the volume down before its coil burns'], [11, 'Never remove the protective earth']]) assert(plain(pages[n].replace(/<details[\s\S]*?<\/details>/g, '')).includes(words), `16-${n}: the warning "${words}" is not in the open text`);
    // The page reaches the shared file, and the topic and the career path reach the lessons.
    for (const file of ['index.html', 'tools/build-standalone.js', 'tools/validate-schematics.js']) assert(fs.readFileSync(path.join(ROOT, file), 'utf8').includes('audio-lab.js'), file + ' does not load audio-lab.js');
    return count;
}

/* No page and no script of the course makes sound in another way than with the two libraries. */
const { foreign, LIBRARIES } = require('./fixtures/sound-sources.js'), source = (name, text) => assert.equal(foreign(text), '', name + ' has ');
let looked = 0; for (const folder of fs.readdirSync(path.join(ROOT, 'lessons'))) if (fs.statSync(path.join(ROOT, 'lessons', folder)).isDirectory()) for (const f of fs.readdirSync(path.join(ROOT, 'lessons', folder))) if (f.endsWith('.html')) { source(folder + '/' + f, fs.readFileSync(path.join(ROOT, 'lessons', folder, f), 'utf8')); looked++; }
for (const f of fs.readdirSync(path.join(ROOT, 'assets'))) if (f.endsWith('.js') && !LIBRARIES.includes(f)) { source(f, fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8')); looked++; }
assert(looked > 100, 'the lessons were not found'); source('a page with both instruments', "<script>AudioLab.listen('a', []); SynthLab.synth('b', { blocks: ['oscillator'] }); SynthLab.pedals('c');</script>");
for (const bad of ['new AudioContext()', 'new webkitAudioContext()', '<audio src="a.mp3">', "SynthLab.engine.voice(ctx, {})"]) assert.throws(() => source('planted', PAGES[15].replace('<script>', () => '<script>' + bad + ';')), /planted has/, 'not noticed: ' + bad);

const good = check(), planted = [
    ['library', "coil * Math.sin(turn)", "coil * Math.cos(turn)"], ['library', 'Math.sqrt(1 + woofer.liters / box)', '(1 + woofer.liters / box)'], ['library', 'qe: 0.66', 'qe: 0.52'], ['library', 'STEP = 0.05', 'STEP = 0.04'], ['library', '(gain - 1) * R1', 'gain * R1'], ['library', 'v / ahead) : -leads(-v)', 'v) : -leads(-v)'], ['library', '2 * a / total', 'a / total'],
    ['library', 'LIMIT = 0.25', 'LIMIT = 0.9'], ['library', 'linearRampToValueAtTime(level, t)', 'setValueAtTime(gain.gain.value, t)'], ['library', 'linearRampToValueAtTime(level, t)', 'setValueAtTime(level, t)'], ['library', 'AHEAD = 0.02', 'AHEAD = 0'], ['library', 'LEVELS = [0.01,', 'LEVELS = [0.05,'], ['library', 'Audio.currentTime >= until || ', ''], ['library', "root.addEventListener('hashchange', silence);", ''], ['library', "root.addEventListener('pagehide', silence);", ''], ['library', 'if (root.document.hidden) silence();', ''], ['library', '!box.isConnected || ', ''], ['library', ' || !box.getClientRects().length', ''], ['library', "update() { if (playing >= 0) play(playing); }", 'update() { play(0); }'], ['library', 'gain.gain.setValueAtTime(0, t);', 'gain.gain.setValueAtTime(1, t);'], ['library', 'min="1" max="5" step="1" value="1"', 'min="1" max="5" step="1" value="5"'], ['library', "stop.addEventListener('click', silence);", ''],
    [15, 's = 5 * far', 's = 4 * far'], [15, '62 + amps * 500', '62 + amps * 400'], [15, 'expected: 60, tolerance', 'expected: 57, tolerance'], [15, "f => L.cx.abs(L.impedance(f, box))", 'f => size(f)'], [15, 'has 27.9 Ω. The', 'has 29.7 Ω. The'], [15, 'Loud sound harms your hearing for good. ', ''],
    [16, 'checked ? 0.48 : COIL', 'checked ? 0.46 : COIL'], [16, 'coil(f, 0.48)', 'coil(f, 0.64)'], [16, 'OHMS = 6.8', 'OHMS = 8.2'], [16, 'add(load, series)', 'add(load, load)'], [16, 'expected: 8.33', 'expected: 3.33'], [16, "get('fix-cap').addEventListener('input', change)", "get('fix-cap').addEventListener('input', draw)"], [16, 'data-answer="c"', 'data-answer="a"'],
    [17, "soft: !get('clip-hard').checked", "soft: get('clip-hard').checked"], [17, 'third ? [4, 5]', 'third ? [4, 6]'], [17, '[1, f / fc]', '[1, fc / f]'], [17, '148 - 1.12 * v', '148 - 1.3 * v'], [17, 'expected: 482', 'expected: 582'], [17, 'the third has 21% with', 'the third has 12% with'],
    [5, '318e-6', '381e-6'], [5, 'f: x => on ? 0 : dB(', 'f: x => on ? 1 : dB('], [11, 'OHMS = 0.03', 'OHMS = 0.02'], [11, 'Math.SQRT2 * hum', 'hum'], [11, '<p>Never remove the protective earth of a device to stop hum.', '<p>'], [12, 'hum * (1 - same)', 'hum * same'], [12, 'hot(u) - cold(u)', 'hot(u) + cold(u)'], [12, 'ZCM = 50000', 'ZCM = 25000'], [12, 'bar(4, 76, 3.2,', 'bar(3.2, 76, 3.2,']
];
for (const [where, from, to] of planted) {
    const text = where === 'library' ? LIBRARY : PAGES[where]; assert(text.split(from).length >= 2, 'planted mistake not placed: ' + from);
    const bad = text.replace(from, () => to), run = () => where === 'library' ? check(bad) : check(LIBRARY, { ...PAGES, [where]: bad });
    assert.throws(run, undefined, `accepted: "${from}" as "${to}"`);
}

// ---------------------------------------------------------------- a real browser
async function browser() {
    const { chromium } = require('playwright'), http = require('http'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    // The sound of this browser goes nowhere.
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] }); let settings = 0, played = 0, least = Infinity;
    /* The page counts its audio devices and sources, and the loudest sample that it hands over. */
    const spy = () => { const s = window.heard = { devices: 0, running: 0, peak: 0 }, Real = window.AudioContext; window.AudioContext = class extends Real { constructor(...a) { super(...a); s.devices++; } createBufferSource() { const n = super.createBufferSource(); const start = n.start.bind(n); n.start = t => { s.running++; s.peak = Math.max(s.peak, ...n.buffer.getChannelData(0).map(Math.abs)); start(t); }; n.addEventListener('ended', () => { s.running--; }); return n; } }; };
    try {
        for (const width of [390, 1043, 1280]) for (const n of LESSONS) {
            const page = await app.newPage({ viewport: { width, height: width === 390 ? 664 : 844 }, reducedMotion: 'reduce' }), where = `16-${n} at ${width} px`, errors = []; page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(spy);
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-16/lesson-${n}`); await page.waitForSelector(`.lesson-content[data-lesson="${n}"] .response-lab svg`); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(400);
            const labs = page.locator('.lesson-content .response-lab');
            for (let i = 0; i < await labs.count(); i++) {
                const lab = labs.nth(i), name = `${where}, "${await lab.getAttribute('aria-label')}"`;
                /* With the last control at the lower edge of the window, the sentence and the drawings above it have to be in view. */
                const state = () => lab.evaluate(l => { const of = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }, controls = [...l.querySelectorAll('.lab-header button, input:not([id$="-volume"])')], drawn = [...l.querySelectorAll('.lab-drawing svg')].map(s => s.getBoundingClientRect()); return { places: controls.map(of).join(' '), answer: l.querySelector('.lab-result').textContent, pictures: [...l.querySelectorAll('.lab-drawing')].map(d => d.innerHTML).join(''), top: Math.min(...drawn.map(r => r.top)), drawn: drawn.map(r => r.top), result: l.querySelector('.lab-result').getBoundingClientRect().top, small: [...l.querySelectorAll('svg text')].filter(t => t.textContent.trim() && t.getBoundingClientRect().height < 9).length }; });
                await lab.evaluate(l => { const last = [...l.querySelectorAll('input:not([id$="-volume"])')].pop(); last.closest('p, .controls').scrollIntoView({ block: 'end', behavior: 'instant' }); }); await page.waitForTimeout(250);
                const start = await state(); if (width === 390) { assert(start.result > 50, name + ': the answer is above the screen'); least = Math.min(least, start.top); }
                const boxes = await lab.locator('input[type=checkbox]').evaluateAll(all => all.map(b => b.id)), sliders = await lab.locator('input[type=range]:not([id$="-volume"])').evaluateAll(all => all.map(b => b.id)), answers = new Set([start.answer]);
                const see = async what => { const now = await state(); assert.equal(now.places, start.places, `${name}: ${what} moves a control`); assert.equal(now.small, 0, `${name}: ${what} shows letters below 9 pixels`); assert.notEqual(now.pictures, '', name); answers.add(now.answer); settings++; return now; };
                for (const id of sliders) for (const key of ['End', 'ArrowLeft', 'Home', 'ArrowRight']) { await page.evaluate(i => document.getElementById(i).focus({ preventScroll: true }), id); await page.keyboard.press(key); await see(`${id}, ${key}`); }
                for (const id of boxes) { const before = (await state()).pictures; await page.locator(`label[for="${id}"]`).click(); assert.notEqual((await see(id)).pictures, before, `${name}: ${id} changes nothing in the drawing`); }
                assert(answers.size > 2, name + ': the answer hardly ever changes');
                await lab.locator('.lab-header button').click(); assert.equal((await state()).answer, start.answer, name + ': Reset');
            }
            assert.equal(await page.evaluate(() => heard.devices), 0, where + ': an audio device before a sound button was tapped');
            const sound = page.locator('.listen');
            for (let i = 0; i < await sound.count(); i++) {
                const box = sound.nth(i), all = await box.locator('button').count(); await box.locator('[id$="-volume"]').evaluate(v => { v.value = 5; v.dispatchEvent(new Event('input', { bubbles: true })); });
                for (let b = 0; b < all - 1; b++) { await box.locator('button').nth(b).click(); await page.waitForTimeout(200); assert.equal(await page.evaluate(() => heard.running), 1, where + ': not exactly one sound'); assert.equal(await box.locator('button').nth(b).getAttribute('aria-pressed'), 'true'); played++; }
                await box.locator('button').nth(all - 1).click(); await page.waitForTimeout(250); assert.equal(await page.evaluate(() => heard.running), 0, where + ': Stop');
            }
            if (await sound.count()) { assert(await page.evaluate(() => heard.peak) <= 0.2501, where + ': too loud'); await sound.first().locator('button').first().click(); await page.waitForTimeout(150); assert.equal(await page.evaluate(() => heard.running), 1); await page.evaluate(() => { location.hash = '#module-16/lesson-1'; }); await page.waitForTimeout(500); assert.equal(await page.evaluate(() => heard.running), 0, where + ': the sound goes on in the next lesson'); await page.evaluate(k => { location.hash = '#module-16/lesson-' + k; }, n); await page.waitForSelector(`.lesson-content[data-lesson="${n}"] .response-lab svg`); }
            const side = () => page.evaluate(() => { let pane = document.querySelector('.lesson-content'); while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement; pane = pane || document.scrollingElement; return Math.max(pane.scrollWidth - pane.clientWidth, document.documentElement.scrollWidth - innerWidth); });
            await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await page.waitForTimeout(200); assert(await side() <= 0, where + ': the page scrolls sideways'); assert.deepEqual(errors, [], where); await page.close();
        }
        // The career path leads to the topic, and the topic lists all lessons of its modules.
        { const page = await app.newPage({ viewport: { width: 390, height: 664 } }); await page.goto(`http://127.0.0.1:${server.address().port}/index.html#study/role/audio`); await page.getByText('More on Audio and music electronics', { exact: true }).click(); await page.waitForTimeout(400);
            assert.equal(await page.evaluate(() => location.hash), '#study/field/21'); assert.equal((await page.locator('.emain h1').innerText()).trim(), 'Audio and music electronics'); const links = await page.locator('.emain a[href^="#module-"]').evaluateAll(all => all.map(a => a.getAttribute('href')));
            for (const [m, last] of [[16, 17], [28, 7], [39, 10]]) for (let n = 1; n <= last; n++) assert(links.includes(`#module-${m}/lesson-${n}`), `the topic "Audio" does not list ${m}-${n}`); await page.close(); }
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser at 3 widths: ${settings} settings watched, no control moves, ${played} sounds started with a tap, none before it, and each one ended. On a phone, the first drawing of a lab begins at ${Math.round(least)} pixels or lower when its last control is at the lower edge.`);
}

console.log(`PASS - audio lessons: ${good.settings} settings and ${good.drawings} drawings calculated a second time, ${good.sounds} sounds below the limit, ${good.answers} answers and ${good.numbers} numbers in the text worked out again. ${planted.length} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

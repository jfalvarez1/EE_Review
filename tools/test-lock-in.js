#!/usr/bin/env node
'use strict';

// Lesson 38-2: the lock-in amplifier.
//
// The test knows the signal, the noise density and the parts. It works everything else out by itself:
//   noise   the noise bandwidth of an RC stage comes from an integral over the frequency, not from 1/(4T). A run with every single
//           sample (200,000 in a second) has to give the same scatter as the averages of 10 ms that the page uses.
//   answer  the first figure: nothing in the lower chart before the button is pressed. Then the rise and the scatter of the output for
//           each T, over many runs with new noise. The input trace has the noise of the text, and the scales never move.
//   mixer   the four traces: the test reads the input back from the drawing, multiplies and filters it in its own way and compares
//           the product and the output. Phase and offset without noise against the solution of the equation of the filter.
//   stage   the amplifier with the switch, solved node by node from the values in the drawing, at every step of the slider. The mean
//           after the filter comes from an integral. The path in color has to be the one that carries the signal.
//   price   the bars at every T, read back from the logarithmic scale.
//   words   every number of the text that comes from a calculation, and the practice questions. The real answer box says what it accepts.
//   hook    the picture of the connection: each wire ends at its two boxes, the light stops at the cover, and the leak runs from the
//           reference to the signal. The difference of two states has no noise in it, so the fall of the display and the leak are exact.
//   lamp    the interview case in assets/study.js.
//
//   --browser   tools/lab-tour.js uses each lab in two windows. Picture, control and sentence are in view together, and no height jumps.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-38/lesson-02.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');
const CASE = fs.readFileSync(path.join(ROOT, 'assets/study.js'), 'utf8').split(/\r?\n/).filter(l => l.includes('"A signal below the noise","38.2"')).join('\n');

// ---------- What the test knows ----------
const SIGNAL = 10, DENSITY = 5, WIDE = 100e3, F = 10e3, Q = 100;       // nV rms, nV for each root of a hertz, Hz, Hz (SRS, application note 3, page 1)
const PI = Math.PI, sum = list => list.reduce((a, b) => a + b, 0), mean = list => sum(list) / list.length, rms = list => Math.sqrt(mean(list.map(v => v * v)));
/* Integral by Simpson's rule. */
function integral(f, a, b, n = 2000) { const h = (b - a) / n; let s = f(a) + f(b); for (let k = 1; k < n; k++) s += f(a + k * h) * (k % 2 ? 4 : 2); return s * h / 3; }
/* The width of an ideal filter that lets through as much noise power as an RC stage: the integral of 1/(1 + (2 pi f T)^2). With f = tan(x)/(2 pi T), the range from 0 to infinity becomes finite. */
const width = T => integral(x => { const u = Math.tan(x), per = 1 + u * u; return 1 / (1 + u * u) * per / (2 * PI * T); }, 0, PI / 2 - 1e-9), scatter = T => DENSITY * Math.sqrt(width(T));
/* Chance with a fixed beginning. */
function dice(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const bell = chance => { let u, v, s; do { u = 2 * chance() - 1; v = 2 * chance() - 1; s = u * u + v * v; } while (s >= 1 || s === 0); return u * Math.sqrt(-2 * Math.log(s) / s); };

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), value = s => Number(s.replace('−', '-').replace(/,/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side, read = value) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), read(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => v0 + (p - p0) * per;
}
const axis = (svg, name) => marked(svg, name).map(t => t.tag + t.words).join();
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, el, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const starts = (page, ...ids) => { for (const id of ids) { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), plain(m[1]), `#${id}: the page begins with another text`); } };

// ---------- The noise ----------
let BRUTE = null;
/* The product of noise and reference, sample by sample, averaged over 100 periods. The reference is scaled so that a sine gives its rms value. */
function brute() {
    const RATE = 2 * WIDE, N = RATE / 100, chance = dice(2), size = DENSITY * Math.sqrt(WIDE), out = [];
    for (let k = 0; k < 1500; k++) { let s = 0; for (let n = 0; n < N; n++) s += size * bell(chance) * Math.SQRT2 * Math.sin(2 * PI * F * n / RATE); out.push(s / N); }
    return rms(out);
}

// ---------- The first figure ----------
const TIMES = [0.1, 0.2, 0.5, 1, 2, 5, 10], LAST = 60;
function answer(html) {
    const page = open(html), svg = () => page.svg('lock38-view');
    starts(page, 'lock38-say', 'lock38-on', 'lock38-t-val');
    assert.equal(marked(svg(), 'out-trace').length, 0, 'the lock-in shows its answer before anybody turns it on');
    const scales = ['in-volts', 'in-time', 'out-volts', 'out-time'].map(name => axis(svg(), name)).join();
    // The input: 1 ms with the noise of the text. The sine alone, at the same scale, is as good as flat.
    { const Y = scale(svg(), 'in-volts', 'y'), X = scale(svg(), 'in-time', 'x'), all = []; for (let k = 0; k < 20; k++) { all.push(...points(one(svg(), 'in-trace')).map(p => Y(p[1]))); page.press('lock38-new'); }
        near(rms(all), DENSITY * Math.sqrt(WIDE) / 1000, 0.06, 'rms value of the noise in the upper trace, in µV'); near(X(points(one(svg(), 'in-trace')).at(-1)[0]), 1, 0.02, 'length of the upper trace in ms');
        const flat = points(one(svg(), 'in-sine')).map(p => Y(p[1])); assert(Math.max(...flat) - Math.min(...flat) < 0.04 && Math.abs(mean(flat)) < 0.02, 'the sine alone has the wrong height'); }
    assert.equal(marked(svg(), 'out-trace').length, 0, '“New noise” turns the lock-in on');
    page.press('lock38-on'); assert.equal(page.text('lock38-on'), 'Turn off the lock-in'); assert.equal(page.el('lock38-on').getAttribute('aria-pressed'), 'true');
    const X = scale(svg(), 'out-time', 'x'), Y = scale(svg(), 'out-volts', 'y'); near(Y(num(one(svg(), 'truth'), 'y1')), SIGNAL, 0.3, 'line of the true value');
    BRUTE = BRUTE || brute(); near(BRUTE, DENSITY * Math.sqrt(50), 1.6, 'one average over 10 ms, sample by sample');
    const RUNS = 60;
    TIMES.forEach((T, i) => {
        page.set('lock38-t', i); assert.equal(page.text('lock38-t-val'), `${T} s`);
        const off = [], rise = [], end = []; let before = null;
        for (let k = 0; k < RUNS; k++) {
            const all = points(one(svg(), 'out-trace')).map(p => [X(p[0]), Y(p[1])]), now = all.join(); assert.notEqual(now, before, '“New noise” draws the old noise'); before = now;
            near(all[0][0], 0, 0.2, 'start of the output'); near(all[0][1], 0, 0.3, 'the output starts at zero'); near(all.at(-1)[0], LAST, 0.2, 'end of the output'); assert(all.length >= 500);
            const lowest = Math.min(...all.map(p => p[1])), highest = Math.max(...all.map(p => p[1])); assert(lowest > -30 && highest < 50, `the output leaves its chart: ${lowest} to ${highest}`);
            if (T >= 1) rise.push(all.reduce((a, b) => Math.abs(b[0] - T) < Math.abs(a[0] - T) ? b : a)); end.push(all.at(-1)[1]);
            // One value after each 3 T counts, because values closer together know each other.
            const part = 1 - Math.exp(-LAST / T); off.push(...all.filter(p => p[0] > 5 * T || p[0] === all.at(-1)[0]).filter((p, n, list) => n % Math.max(1, Math.round(3 * T / (LAST / (all.length - 1)))) === 0).map(p => p[1] - SIGNAL * part));
            const say = page.text('lock38-say'), told = /settles in about ([\d.]+) s\. After that, its typical error is ([\d.]+) nV\. After 60 s, it shows (−?[\d.]+) nV\./.exec(say); assert(told, say);
            near(value(told[1]), 5 * T, 0.01, 'time to settle'); near(value(told[2]), scatter(T), 0.051, 'typical error in the sentence'); near(value(told[3]), end.at(-1), 0.25, 'reading in the sentence');
            page.press('lock38-new');
        }
        near(mean(off), 0, 4 * scatter(T) / Math.sqrt(off.length) + 0.1, `T = ${T} s: middle of the output`);
        near(rms(off) / scatter(T), 1, 4 / Math.sqrt(2 * off.length) + 0.02, `T = ${T} s: scatter of the output against ${scatter(T)} nV`);
        // After one T, the output has reached 63% of the signal. This tells whether the filter has the T of the slider.
        if (T >= 1) near(mean(rise.map(p => p[1])) - mean(rise.map(p => SIGNAL * (1 - Math.exp(-p[0] / T)))), 0, 4 * scatter(T) / Math.sqrt(RUNS), `T = ${T} s: output after one T`);
        near(X(num(one(svg(), 'wait'), 'x1')), 5 * T, 0.3, 'line at 5 T');
        assert.equal(['in-volts', 'in-time', 'out-volts', 'out-time'].map(name => axis(svg(), name)).join(), scales, 'a scale has moved');
    });
    page.press('lock38-on'); assert.equal(marked(svg(), 'out-trace').length, 0); page.set('lock38-t', 2); assert.equal(marked(svg(), 'out-trace').length, 1, 'the slider does nothing while the lock-in is off');
}

// ---------- The four traces ----------
const MIX = { f: 1000, amp: 2, T: 4e-3, last: 30, noise: 1 };
function mixer(html) {
    const page = open(html), svg = () => page.svg('four38-view'), names = ['mix-in', 'mix-ref', 'mix-product', 'mix-out'];
    starts(page, 'four38-say', 'four38-p-val', 'four38-d-val');
    const scales = [...names.map(n => n + '-axis'), 'mix-time'].map(n => axis(svg(), n)).join(), X = scale(svg(), 'mix-time', 'x'), Y = names.map(n => scale(svg(), n + '-axis', 'y'));
    // The time comes from the number of the point, and each point has to stand at that time.
    const read = i => { const all = points(one(svg(), names[i])); return all.map((p, n) => { const t = MIX.last / 1000 * n / (all.length - 1); near(X(p[0]) / 1000, t, 2e-5, `${names[i]}: time of a point`); return [t, Y[i](p[1])]; }); };
    /* The output without noise, from the equation T dy/dt = x - y. The product has one part at the offset and one near twice the frequency. */
    const exact = (t, phase, d) => { const part = (w, p) => { const h = 1 + (w * MIX.T) ** 2, y = s => (Math.cos(w * s + p) + w * MIX.T * Math.sin(w * s + p)) / h; return y(t) - y(0) * Math.exp(-t / MIX.T); }; return MIX.amp / 2 * (part(2 * PI * d, phase) - part(2 * PI * (2 * MIX.f + d), phase)); };
    const check = (phase, d, noisy) => {
        const where = `phase ${phase}°, offset ${d} Hz`, a = phase * PI / 180, input = read(0), ref = read(1), product = read(2), out = read(3), dt = input[1][0] - input[0][0];
        assert(input.length === product.length && input.length >= 600, `${input.length} points`); 
        input.forEach(([t, v], n) => { const r = Math.sin(2 * PI * (MIX.f + d) * t + a); near(ref[n][1], r, 0.02, `${where}: reference`); near(product[n][1], v * r, 0.06, `${where}: product`); if (!noisy) near(v, MIX.amp * Math.sin(2 * PI * MIX.f * t), 0.04, 'signal without noise'); });
        // The filter, worked out as a weighted sum over all earlier inputs. The page goes from step to step.
        for (let n = 40; n < input.length; n += 40) { let s = 0; for (let k = 1; k <= n; k++) s += input[k][1] * Math.sin(2 * PI * (MIX.f + d) * input[k][0] + a) * Math.exp(-(n - k) * dt / MIX.T); near(out[n][1], s * (1 - Math.exp(-dt / MIX.T)), 0.045, `${where}: output after ${(1000 * input[n][0]).toFixed(1)} ms`); if (!noisy) near(out[n][1], exact(input[n][0], a, d), 0.05, `${where}: output from the equation`); }
        const say = page.text('four38-say');
        if (d === 0) { near(Y[3](num(one(svg(), 'mix-level'), 'y1')), Math.cos(a), 0.02, 'dashed line'); const m = /settles at (−?[\d.]+) mV/.exec(say); assert(m, say); near(value(m[1]), integral(x => MIX.amp * Math.sin(x) * Math.sin(x + a), 0, 2 * PI) / 2 / PI, 0.006, `${where}: mean of the product`); }
        else { assert.equal(marked(svg(), 'mix-level').length, 0); const m = /swings (\d+) times in each second\. The filter leaves ([\d.]+) mV/.exec(say); assert(m, say); assert.equal(Number(m[1]), d); near(Number(m[2]), MIX.amp / 2 / Math.hypot(1, 2 * PI * d * MIX.T), 0.006, `${where}: what is left of the swing`); }
        assert.equal([...names.map(n => n + '-axis'), 'mix-time'].map(n => axis(svg(), n)).join(), scales, 'a scale has moved');
    };
    near(rms(read(0).map(([t, v]) => v - MIX.amp * Math.sin(2 * PI * MIX.f * t))), MIX.noise, 0.12, 'noise in the first trace');
    check(0, 0, true); for (const p of [45, 90, 180]) { page.set('four38-p', p); check(p, 0, true); } page.set('four38-p', 0); page.set('four38-d', 250); check(0, 250, true); page.set('four38-d', 0);
    page.press('four38-noise'); assert.equal(page.el('four38-noise').getAttribute('aria-pressed'), 'false');
    for (let p = 0; p <= 180; p += 15) { page.set('four38-p', p); check(p, 0, false); }
    { page.set('four38-p', 90); const all = names.map(n => points(one(svg(), n)).length); page.press('four38-near'); assert.equal(page.el('four38-near').getAttribute('aria-pressed'), 'true'); const x = scale(svg(), 'mix-time', 'x'); names.forEach((n, i) => { const p = points(one(svg(), n)); assert.equal(p.length, (all[i] - 1) / 10 + 1, `${n}: points in 3 ms`); near(x(p[0][0]), 0, 0.01, 'start of the close view'); near(x(p.at(-1)[0]), 3, 0.01, 'end of the close view'); if (i < 2) p.forEach(([a, b]) => near(Y[i](b), i ? Math.sin(2 * PI * MIX.f * x(a) / 1000 + PI / 2) : MIX.amp * Math.sin(2 * PI * MIX.f * x(a) / 1000), 0.05, `${n} in the close view`)); }); page.press('four38-near'); assert.equal(points(one(svg(), names[0])).length, all[0], 'the way back to 30 ms'); }
    for (const p of [0, 90]) { page.set('four38-p', p); for (const d of [10, 50, 100, 170, 250]) { page.set('four38-d', d); check(p, d, false); } }
}

// ---------- The amplifier with the switch ----------
const STAGE = { R: 10e3, open: 1e12, closed: 1e-3, gain: 1e6, f: 1000, out: 100e3, C: 1e-6 };
/* Two nodes: the - input and the + input. The output is gain x (plus - minus). The input takes no current. */
function solve(v, sw, R = STAGE.R, offset = 0) { const plus = v * sw / (sw + R) + offset, A = STAGE.gain; /* (v - m)/R1 = (m - out)/R2, out = A(plus - m) */ const m = (v / R + A * plus / R) / (2 / R + A / R); return A * (plus - m); }
const isOpen = (t, late) => { const p = ((t * STAGE.f - (late ? 0.25 : 0)) % 1 + 1) % 1; return p < 0.5 - 1e-9 || p > 1 - 1e-9; };
const meanOf = late => 1000 * STAGE.f / 1000 * integral(t => solve(Math.sin(2 * PI * STAGE.f * t), isOpen(t, late) ? STAGE.open : STAGE.closed), 0, 1 / STAGE.f, 20000);
const ARM = [false, true].map(pressed => require('../assets/component-models.js').draw('switch_spst', { x: 140, y: 155, rotate: 90, label: 'S1', labelPos: 'none', pressed }).markup); assert.notEqual(ARM[0], ARM[1]);
function stage(html) {
    const page = open(html), chart = () => page.svg('sign38-chart'), plan = () => page.svg('sign38-view');
    starts(page, 'sign38-say', 'sign38-t-val');
    const volts = s => value(s.replace(/ V$/, '')), means = [false, true].map(meanOf);
    // The chip: both pins of the switch have to stay between its supply pins, at every moment and with both references. TI allows 0.5 V below the lower one, so 0 V would not do.
    const pins = [false, true].map(late => Array.from({ length: 101 }, (_, k) => { const v = Math.sin(2 * PI * k / 100), sw = isOpen(k / 1e5, late) ? STAGE.open : STAGE.closed; return v * sw / (sw + STAGE.R); })), [upper, lower] = told(page, /the pins need \+([\d.]+) V and (−?[\d.]+) V/);
    near(upper - lower, 15, 0, 'the two supplies together, against the 15 V of the data sheet'); assert(Math.min(...pins[1]) < -0.5, 'with a late reference, S1 is open while the input is negative'); for (const v of pins.flat()) assert(v <= upper && v >= lower, `a pin of S1 at ${v} V lies outside the supplies`);
    tells(page, 'the high one closes the switch', 'The supplies of the chip and of the op-amp are not drawn');
    // An offset of the op-amp, with 0 V at the input.
    const [off, held] = told(page, /So (\d+) mV of offset gives (\d+) mV without any signal/); for (const sw of [STAGE.open, STAGE.closed]) near(held, solve(0, sw, STAGE.R, off / 1000) * 1000, 0.01, 'offset behind the amplifier');
    // Noise through a square reference and through a sine that answers the signal equally strongly: the mean squares of the two.
    { const square = x => x < PI ? 1 : -1, first = integral(x => square(x) * Math.sin(x), 0, 2 * PI, 4000) / PI, per = f => integral(x => f(x) ** 2, 0, 2 * PI, 4000) / 2 / PI; near(told(page, /spread evenly, the reading jumps (\d+)% more than with a sine/)[0], 100 * (Math.sqrt(per(square) / per(x => first * Math.sin(x))) - 1), 0.5, 'noise through the harmonics'); }
    [['sign38-late', true], ['sign38-in', false]].forEach(([id, late]) => {
        page.press(id); assert.equal(page.el(id).getAttribute('aria-pressed'), 'true');
        const X = scale(chart(), 'sw-time', 'x'), IN = scale(chart(), 'sw-in-axis', 'y'), OUT = scale(chart(), 'sw-amp-axis', 'y');
        // The upper level of the violet line is the high level at the control pin, and that closes the switch.
        const level = Object.fromEntries(marked(chart(), 'sw-ref-axis').map(t => [t.words, num(t.tag, 'y') - 4])); assert(level.closed < level.open, '“closed” has to stand above “open”');
        for (const [x, y] of points(one(chart(), 'sw-ref'))) { const t = X(x) / 1000; if (Math.abs((t * 4000) % 1 - 0.5) < 0.47) near(y, isOpen(t, late) ? level.open : level.closed, 0.6, `line of the switch at ${1000 * t} ms`); }
        near(OUT(num(one(chart(), 'sw-mean'), 'y1')), means[+late], 0.03, 'line of the mean'); near(volts(marked(plan(), 'now-mean')[0].words), means[+late], 0.006, 'voltage after the filter');
        for (const [name, axisOf, f] of [['sw-in', IN, t => Math.sin(2 * PI * STAGE.f * t)], ['sw-amp', OUT, t => solve(Math.sin(2 * PI * STAGE.f * t), isOpen(t, late) ? STAGE.open : STAGE.closed)]]) for (const [x, y] of points(one(chart(), name))) { const t = X(x) / 1000; if (Math.abs((t * 4000) % 1 - 0.5) < 0.47) near(axisOf(y), f(t), 0.04, `${name} at ${1000 * t} ms`); }
        for (let k = 0; k <= 100; k++) {
            page.set('sign38-t', k / 100); const t = k / 1e5, v = Math.sin(2 * PI * STAGE.f * t), is = isOpen(t, late), out = solve(v, is ? STAGE.open : STAGE.closed), say = page.text('sign38-say'), where = `${k / 100} ms${late ? ', late' : ''}`;
            near(volts(marked(plan(), 'now-in')[0].words), v, 0.0051, `${where}: input`); near(volts(marked(plan(), 'now-amp')[0].words), out, 0.0051, `${where}: output of the amplifier`);
            assert.equal(marked(plan(), 'now-switch')[0].words, is ? 'open' : 'closed', where); assert(say.startsWith(is ? 'S1 is open' : 'S1 is closed') && say.includes(is ? 'gain is +1' : 'gain is −1'), `${where}: ${say}`);
            near(X(num(one(chart(), 'sw-now'), 'x1')), k / 100, 0.012, 'line of the moment');
            // The arm of the switch, and the way of the signal in color.
            assert(plan().includes(ARM[is ? 0 : 1]) && !plan().includes(ARM[is ? 1 : 0]), `${where}: the drawn switch has the wrong position`);
            const lit = [...plan().matchAll(/<path d="M ([\d.]+) ([\d.]+)[^"]*" fill="none" stroke="#fbbf24"/g)].map(m => m.slice(1).map(Number)), low = lit.some(p => p[1] >= 110 && p[1] <= 135), high = lit.some(p => p[1] === 30);
            assert(is ? low && !high : high, `${where}: the colored path belongs to the other position of the switch`);
        }
    });
    // The parts in the drawing give the T of the text, and an odd harmonic comes through a square reference.
    for (const part of ['R1 10 kΩ', 'R2 10 kΩ', 'R3 10 kΩ', 'R4 100 kΩ', 'C1 1 µF']) assert(plan().replace(/&nbsp;/g, ' ').includes('>' + part + '<'), `${part} is not in the drawing`);
    near(told(page, /100 kΩ × 1 µF = ([\d.]+) s/)[0], STAGE.out * STAGE.C, 1e-9, 'T of the drawing'); near(told(page, /lets through noise from a band of ([\d.]+) Hz/)[0], width(STAGE.out * STAGE.C), 0.01, 'its noise bandwidth');
    near(told(page, /The mean of such half waves is 2 ÷ π = ([\d.]+) times/)[0], meanOf(false), 0.0006, 'factor of the switch');
    const share = n => integral(x => Math.sin(n * x) * (x < PI ? 1 : -1), 0, 2 * PI, 4000) / integral(x => Math.abs(Math.sin(x)), 0, 2 * PI, 4000);
    near(share(3), 1 / 3, 1e-3, '3 kHz'); near(share(5), 1 / 5, 1e-3, '5 kHz'); near(share(2), 0, 1e-3, '2 kHz'); tells(page, 'A disturbance at 3 kHz counts one third as much as a signal at 1 kHz, and one at 5 kHz one fifth');
    // A real switch, CD4066B: 125 and 240 ohms.
    const [typ, most, g1, g2] = told(page, /typically (\d+) Ω and at most (\d+) Ω at 25 °C with a supply of 15 V\. With 10 kΩ for R3, the gain is then −([\d.]+) or −([\d.]+) and not −1/);
    assert.deepEqual([typ, most], [125, 240]); near(-g1, solve(1, typ), 0.0006, 'gain with 125 ohms'); near(-g2, solve(1, most), 0.0006, 'gain with 240 ohms');
}

// ---------- What the bandwidth costs ----------
const PRICE = [1e-3, 3e-3, 1e-2, 3e-2, 0.1, 0.3, 1, 3, 10, 25, 100];
function price(html) {
    const page = open(html), svg = () => page.svg('cost38-view');
    { const line = num(marked(svg(), 'signal')[0].tag, 'x1'), bar = one(svg(), 'bar-lock'); assert(num(bar, 'x') + num(bar, 'width') > line + 10, 'the lowest bar ends to the left of the signal before anybody moves T'); }
    starts(page, 'cost38-say', 'cost38-t-val'); assert.equal(page.text('cost38-t-val'), '10 ms'); assert(page.text('cost38-say').endsWith('needs 50 ms to settle.'));
    const power = s => { const m = /^([\d.]+) (nV|µV)$/.exec(s); assert(m, s); return Math.log10(Number(m[1]) * (m[2] === 'µV' ? 1000 : 1)); }, X = scale(svg(), 'cost-nv', 'x', power), labels = axis(svg(), 'cost-nv');
    const end = name => { const r = one(svg(), name); return 10 ** X(num(r, 'x') + num(r, 'width')); }, is = (name, nv, what) => near(end(name) / nv, 1, 0.03, what);
    PRICE.forEach((T, i) => {
        page.set('cost38-t', i); const say = page.text('cost38-say'), noise = scatter(T);
        is('bar-amp', DENSITY * Math.sqrt(WIDE), 'bar of the amplifier'); is('bar-band', DENSITY * Math.sqrt(F / Q), 'bar of the band-pass'); is('bar-lock', noise, `bar at T = ${T} s`); const lines = marked(svg(), 'signal'); assert.equal(lines.length, 3); for (const l of lines) near(10 ** X(num(l.tag, 'x1')), SIGNAL, 0.2, 'line of the signal');
        const m = /^The signal is ([\d.]+) times as large as the noise\. The output needs (.+) to settle\.$/.exec(say); assert(m, say); near(Number(m[1]) / (SIGNAL / noise), 1, 0.045, `ratio at T = ${T} s`);
        const [, n, unit] = /^([\d.]+) (ms|s)$/.exec(m[2]); near(Number(n) * (unit === 'ms' ? 1e-3 : 1), 5 * T, 1e-9, 'time to settle'); assert.equal(axis(svg(), 'cost-nv'), labels, 'the scale has moved');
    });
}

// ---------- The text ----------
function words(html) {
    const page = open(html), all = DENSITY * Math.sqrt(WIDE), T = 25;
    near(told(page, /The noise around it is (\d+) times as large/)[0], all / SIGNAL, 0.5, 'noise against signal'); near(told(page, /amplifier alone.*?= ([\d,]+) nV/)[0], all, 0.6, 'noise of the amplifier');
    near(told(page, /10 kHz ÷ 100 = (\d+) Hz/)[0], F / Q, 0, 'width of the band-pass'); near(told(page, /The noise is 5 × √100 = (\d+) nV/)[0], DENSITY * Math.sqrt(F / Q), 0, 'noise of the band-pass');
    near(told(page, /The noise is 5 × √0\.01 = ([\d.]+) nV/)[0], scatter(T), 0.001, 'noise in 0.01 Hz'); near(told(page, /The signal is now (\d+) times as large as the noise/)[0], SIGNAL / scatter(T), 0.02, 'ratio');
    near(told(page, /1 ÷ \(4 × 0\.01 Hz\) = (\d+) s/)[0], T, 0, 'T for 0.01 Hz'); near(width(T), 0.01, 1e-6, 'an integral gives the same width'); near(told(page, /you wait 5 × 25 s = (\d+) s/)[0], 125, 0, 'wait');
    const [times, root, left] = told(page, /is ([\d,]+) times narrower.*?√10,000,000 = ([\d,]+)\. And 1,581 nV ÷ [\d,]+ = ([\d.]+) nV/); near(times, WIDE / 0.01, 0, 'second way'); near(root, Math.sqrt(WIDE / 0.01), 0.5, 'second way'); near(left, all / Math.sqrt(WIDE / 0.01), 0.001, 'second way');
    // A simple resonator lets through more than its width at -3 dB.
    const Hz = integral(x => { const u = Math.tan(x); return (1 / (1 + u * u)) * (1 + u * u) * F / Q / 2; }, -PI / 2, PI / 2); const [real, more] = told(page, /as much noise as an ideal filter of (\d+) Hz\. That gives (\d+) nV/); near(real, Hz, 0.6, 'noise width of a resonator'); near(more, DENSITY * Math.sqrt(Hz), 0.5, 'its noise');
    const [one, five] = told(page, /After one T, it has reached (\d+)% of its final value, and after five T ([\d.]+)%/); near(one, 100 * (1 - Math.exp(-1)), 0.5, 'after T'); near(five, 100 * (1 - Math.exp(-5)), 0.06, 'after 5 T');
    near(told(page, /With T = 1 s, the filter leaves only (\d+)% of a beat of 1 Hz/)[0], 100 / Math.hypot(1, 2 * PI), 0.5, 'offset of 1 Hz'); near(told(page, /an average over 10 ms scatters by (\d+) nV/)[0], DENSITY * Math.sqrt(50), 0.5, 'average over 10 ms');
    // Copper and constantan: HBM page 2 and TI SBAA274A page 3 (at 0 °C). The rounded value has to suit both.
    const [warm] = told(page, /1 °C gives about ([\d.]+) µV of DC/); for (const v of [42.5, 38.74]) near(warm / v, 1, 0.07, 'copper and constantan'); tells(page, 'when their two joints differ in temperature', 'Page 2 gives 42.5 µV', 'page 3, gives 38.74 µV at 0 °C');
    near(told(page, /Most show the rms value, here 2 mV ÷ √2 = ([\d.]+) mV/)[0], Math.sqrt(integral(x => (MIX.amp * Math.sin(x)) ** 2, 0, 2 * PI) / 2 / PI), 0.005, 'rms value of the second signal');
    { const corner = width(1 / (2 * PI * WIDE)), [kHz, uV] = told(page, /With one RC stage at 100 kHz, it would be (\d+) kHz and about (\d+) µV/); near(kHz, corner / 1000, 0.5, 'noise width of the amplifier with one RC stage'); near(uV, DENSITY * Math.sqrt(corner) / 1000, 0.05, 'its noise'); }
    // Stages in a row, step by step: when is only 1% of a change missing? The manual of the SR830, page 3-21, says 5, 7, 9 and 10 T.
    const settle = n => { const y = Array(n).fill(0), dt = 1e-3; for (let t = 0; ; t += dt) { if (y[n - 1] > 0.99) return t; for (let k = n - 1; k >= 0; k--) y[k] += ((k ? y[k - 1] : 1) - y[k]) * dt; } }, COUNT = { one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7, nine: 9, ten: 10 };
    { const m = /can filter like (\w+) RC stages in a row\. Then you wait (\w+) T/.exec(page.words); assert(m, 'the lesson does not say how long several stages need'); near(COUNT[m[2]], settle(COUNT[m[1]]), 0.5, 'wait with several stages'); near(5, settle(1), 0.5, 'wait with one stage'); }
    // Conditions that a shorter text loses easily.
    tells(page, 'It gets a second input, the reference. This has exactly the frequency of the signal, here 10 kHz, and stays in step with it.', 'This works where the noise is spread evenly over the band, and with a source of low resistance.', 'so it drives the amplifier to its limit first. A narrower band helps, or a frequency with less noise.',
        'a disturbance with exactly the frequency of the reference. But that gives a steady error, not jumps.', 'Now a little of the reference gets from its cable into the signal input.', 'they do not come from light. A longer T does not remove them, because the leak has the frequency of the reference.');
    // The interview case: 1 mV of noise in 1 MHz.
    const d = 1e3 / Math.sqrt(1e6), [per, o1, o2] = told(page, /1 mV ÷ √1,000,000 = (\d+) µV for a bandwidth of 1 Hz.*?T = 1 s leaves ([\d.]+) µV of noise.*?T = 100 s, ([\d.]+) µV/); near(per, d, 0, 'density'); near(o1, d * Math.sqrt(width(1)), 0.001, 'T = 1 s'); near(o2, d * Math.sqrt(width(100)), 0.001, 'T = 100 s');
    // Practice.
    const task = (n, right) => { const s = page.asked.find(t => t.id === `study-38-2-p${n}`); assert(s, `question ${n} is missing`); near(s.expected / right, 1, 0.004, `answer ${n}`); assert(s.tolerance <= 0.05, `question ${n} accepts too much`); assert(s.unit && s.hint && s.solution, `question ${n}`); };
    { const s = page.asked.find(t => t.id === 'study-38-2-p1'), { context } = createLessonContext(html), takes = typed => vm.runInContext(`AD.checkAnswerText(${JSON.stringify(typed)}, 's', ${s.expected}, ExerciseWidget.toleranceFraction(${s.expected}, ${s.tolerance})).ok`, context);
        for (const typed of ['156', '156 s', '155', '160', '160 s']) assert(takes(typed), `the first question refuses ${typed}`); for (const typed of ['150', '170', '39', '625']) assert(!takes(typed), `the first question accepts ${typed}`); }
    let lo = 1, hi = 1e4; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (scatter(m) > 0.2) lo = m; else hi = m; } task(1, lo);
    task(2, 3 / Math.cos(PI / 3)); task(3, 300 * integral(x => Math.sin(3 * x) * (x < PI ? 1 : -1), 0, 2 * PI, 4000) / 2 / PI); assert.equal(page.asked.length, 3);
}

// ---------- How it is connected ----------
const HOOK = { cover: 5, last: 20, leak: 20 };
function hook(html) {
    const page = open(html), svg = () => page.svg('hook38-view'), shapes = () => svg().replace(/<text[\s\S]*?<\/text>/g, '').replace(/aria-label="[^"]*"/, ''), axes = () => ['hook-volts', 'hook-time'].map(n => axis(svg(), n)).join();
    starts(page, 'hook38-say');
    const first = axes(), X = scale(svg(), 'hook-time', 'x'), Y = scale(svg(), 'hook-volts', 'y'), T = value(/^([\d.]+) s$/.exec(page.text('lock38-t-val'))[1]);
    near(told(page, /noise and T = ([\d.]+) s are those of the first figure/)[0], T, 0, 'T of the first figure'); near(told(page, /We assumed a leak of (\d+) nV in step with the light/)[0], HOOK.leak, 0, 'leak in the text');
    const box = name => { const r = one(svg(), name), x = num(r, 'x'), y = num(r, 'y'); return { l: x, t: y, r: x + num(r, 'width'), b: y + num(r, 'height') }; }, ends = tag => ['x1', 'y1', 'x2', 'y2'].map(k => num(tag, k));
    /* Checks the drawing in one state and gives back the curve of the display as [seconds, nV]. */
    const look = (covered, leaking) => {
        const where = `${covered ? 'covered' : 'light'}${leaking ? ', leak' : ''}`; assert.equal(page.el('hook38-cover').getAttribute('aria-pressed'), String(covered), where); assert.equal(page.el('hook38-leak').getAttribute('aria-pressed'), String(leaking), where); assert.equal(axes(), first, 'a scale has moved');
        const [gen, led, diode, lock] = ['hook-gen', 'hook-led', 'hook-diode', 'hook-lock'].map(box), inside = (v, a, b, what) => assert(v > a && v < b, `${where}: ${what}`);
        { const [x1, y1, x2, y2] = ends(one(svg(), 'hook-drive')); assert.deepEqual([x1, y1, x2], [gen.r, y2, led.l], 'the generator has to drive the LED'); inside(y1, gen.t, gen.b, 'wire to the LED'); }
        const ref = ends(one(svg(), 'hook-ref')); assert.deepEqual([ref[0], ref[1], ref[3]], [ref[2], gen.b, lock.t], 'the reference has to run from the generator to the lock-in'); inside(ref[0], gen.l, gen.r, 'wire of the reference');
        const wire = marked(svg(), 'hook-signal').map(t => ends(t.tag)); assert.equal(wire[0][1], diode.b, 'the signal begins at the amplifier'); assert.equal(wire.at(-1)[3], lock.t, 'the signal ends at the lock-in'); wire.forEach((w, i) => { assert.equal(w[0], wire[0][0]); assert.equal(w[2], w[0]); if (i) assert.equal(w[1], wire[i - 1][3], 'the signal wire has a gap'); }); inside(wire[0][0], diode.l, diode.r, 'wire of the signal');
        // The light: from the LED to the photodiode, or only to the cover.
        const rays = marked(svg(), 'hook-ray').map(t => ends(t.tag)); assert(rays.length > 1); if (covered) { const c = box('hook-cover'); assert(c.l > led.r && c.r < diode.l, 'the cover has to stand between the LED and the photodiode'); for (const r of rays) { assert(r[2] <= c.l && r[2] > c.l - 8, `${where}: the light goes through the cover`); inside(r[1], c.t, c.b, 'light beside the cover'); } } else { assert.equal(marked(svg(), 'hook-cover').length, 0, 'a cover without a tap'); for (const r of rays) assert(r[2] <= diode.l && r[2] > diode.l - 8, `${where}: the light does not reach the photodiode`); }
        const leak = marked(svg(), 'hook-leak').map(t => ends(t.tag)); assert.equal(leak.length, leaking ? 1 : 0, `${where}: the drawing of the leak`); if (leaking) { assert.deepEqual([leak[0][0], leak[0][2]], [ref[0], wire[0][0]], 'the leak has to run from the reference to the signal'); assert.equal(leak[0][1], leak[0][3]); inside(leak[0][1], Math.max(gen.b, led.b, diode.b), lock.t, 'height of the leak'); }
        for (const [, size] of svg().matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / Number(/viewBox="0 0 ([\d.]+)/.exec(svg())[1]) >= 9, 'letters below 9 pixels');
        const all = points(one(svg(), 'hook-trace')).map(p => [X(p[0]), Y(p[1])]); assert(all.length >= 200); near(all[0][0], 0, 0.02, 'start'); near(all.at(-1)[0], HOOK.last, 0.02, 'end'); for (const [, v] of all) assert(v > -20 && v < 40, `${where}: the curve leaves its chart`);
        const shown = value(marked(svg(), 'hook-display')[0].words.replace(/ nV$/, '')), say = page.text('hook38-say'), m = /display (?:still )?shows (−?[\d.]+) nV/.exec(say); assert(m, say); near(shown, all.at(-1)[1], 0.08, `${where}: display against the curve`); assert.equal(value(m[1]), shown, 'display against the sentence');
        const alone = points(one(svg(), 'hook-truth')).map(p => [X(p[0]), Y(p[1])]); near(alone[0][1], SIGNAL, 0.05, 'the light alone'); near(alone.at(-1)[1], covered ? 0 : SIGNAL, 0.05, `${where}: the light alone`);
        assert.equal(marked(svg(), 'hook-when').length, covered ? 1 : 0); assert.equal(marked(svg(), 'hook-wait').length, covered ? 1 : 0); if (covered) { near(X(num(one(svg(), 'hook-when'), 'x1')), HOOK.cover, 0.02, 'moment of the cover'); near(X(num(one(svg(), 'hook-wait'), 'x1')), HOOK.cover + 5 * T, 0.02, 'line at five T'); }
        return { all, shown, say, shapes: shapes() };
    };
    const light = look(false, false); page.press('hook38-cover'); const dark = look(true, false); page.press('hook38-leak'); const both = look(true, true); page.press('hook38-cover'); const wet = look(false, true); page.press('hook38-leak'); assert.equal(look(false, false).shapes, light.shapes, 'the way back');
    assert.equal(new Set([light, dark, both, wet].map(s => s.shapes)).size, 4, 'a button changes numbers only');
    // What the light adds after the cover is on, from small steps of the filter.
    const rest = until => { let y = SIGNAL; const dt = 1e-3; for (let t = HOOK.cover; t < until - dt / 2; t += dt) y -= y * dt / T; return y; };
    light.all.forEach(([s, v], n) => { if (n % 5 === 0) near(v - dark.all[n][1], s <= HOOK.cover ? 0 : SIGNAL - rest(s), 0.06, `fall of the display after ${s.toFixed(1)} s`); near(wet.all[n][1] - v, HOOK.leak, 0.04, 'leak with light'); near(both.all[n][1] - dark.all[n][1], HOOK.leak, 0.04, 'leak without light'); });
    const noise = light.all.map(p => p[1] - SIGNAL); near(rms(noise) / scatter(T), 1, 0.3, 'scatter of the display'); near(mean(noise), 0, 1.2, 'middle of the display');
    assert(Math.abs(dark.shown) < 2 * scatter(T), 'a covered LED has to give about 0'); near(told(page, /The ([\d.]+) nV that remain are noise/)[0], dark.shown, 1e-9, 'noise in the text'); for (const s of [light, dark, both, wet]) assert(s.shown.toFixed(1).endsWith('.6'), 'every reading ends in .6'); near(told(page, /so the two add up to (\d+) nV/)[0], SIGNAL + HOOK.leak, 0, 'sum of light and leak'); near(dark.all.find(p => p[0] >= HOOK.cover + 5 * T - 0.01)[1], 0, 1, 'the display at five T'); assert(both.shown > 5 * scatter(T), 'the leak has to stand out from the noise'); assert(/only noise is left/.test(dark.say) && /from the leak, not from light/.test(both.say) && /add up/.test(wet.say) && /reaches the photodiode/.test(light.say), 'sentence of another state');
}

// ---------- The interview case ----------
function lamp(text) {
    const read = (re, what) => { const m = re.exec(text); assert(m, `the interview case does not say: ${what}`); return m.slice(1).map(Number); };
    const [signal, noise, kHz] = read(/a signal of ([\d.]+) µV rms\. The noise at its output is ([\d.]+) mV, spread evenly over (\d+) kHz/, 'signal and noise'), density = noise * 1000 / Math.sqrt(kHz * 1000);
    near(read(/√250,000 = ([\d.]+) µV\/√Hz/, 'density')[0], density, 1e-9, 'density'); const [left, times] = read(/With T = 25 s, ([\d.]+) µV is left, and the signal is about (\d+) times as large/, 'ratio at T = 25 s'); near(left, density * Math.sqrt(width(25)), 1e-4, 'noise at T = 25 s'); near(times, signal / left, 1e-9, 'ratio');
    // Switched light is a square wave. A sine reference sees its first sine only, shown as an rms value. The square wave of ±1 has the rms value 1.
    const seen = integral(x => Math.SQRT2 * Math.sin(x) * (x < PI ? 1 : -1), 0, 2 * PI, 4000) / 2 / PI, [part, fewer] = read(/a sine reference reads only ([\d.]+) of it\. Then the signal is (\d+) times as large/, 'square wave'); near(part, seen, 0.004, 'share of a square wave'); near(fewer, signal * seen / left, 0.5, 'ratio with a sine reference');
    assert(noise * 1000 / signal > 100 && !/oscilloscope/.test(text), 'nobody sees this signal on an oscilloscope'); read(/almost 0, although the light switches as it should/, 'follow-up');
}

const PARTS = { answer, mixer, stage, price, words, hook, lamp }, SOURCE = { lamp: CASE };
const PLANTS = [
    ['answer', 'the bandwidth is 1/T', 'width = T => 1 / (4 * T)', 'width = T => 1 / T'],
    ['answer', 'the bandwidth is the corner frequency of the filter', 'width = T => 1 / (4 * T)', 'width = T => 1 / (2 * Math.PI * T)'],
    ['answer', 'the output shows the right value at once', 'let y = 0; const list = [0]', 'let y = SIGNAL; const list = [0]'],
    ['answer', 'the filter has another T than the slider', 'const share = 1 - Math.exp(-BLOCK / T)', 'const share = 1 - Math.exp(-BLOCK / T / 1.5)'],
    ['answer', 'the output has too little noise', 'DENSITY * Math.sqrt(1 / (2 * BLOCK))', 'DENSITY * Math.sqrt(1 / (4 * BLOCK))'],
    ['answer', 'the output settles beside the signal', 'averages.push(SIGNAL + ', 'averages.push(1.1 * SIGNAL + '],
    ['answer', 'the input has too little noise', 'DENSITY * Math.sqrt(WIDE) * bell(chance) / 1000', '0.8 * DENSITY * Math.sqrt(WIDE) * bell(chance) / 1000'],
    ['answer', '“New noise” keeps the old noise', 'seed++; measure()', 'measure()'],
    ['answer', 'the answer is there before the button is pressed', 'seed = 1, on = false', 'seed = 1, on = true'],
    ['answer', 'the wait is 3 T', 'WAIT = 5', 'WAIT = 3'],
    ['mixer', 'the phase has no effect', 'const ref = Math.sin(2 * Math.PI * (F + offset) * t + phase)', 'const ref = Math.sin(2 * Math.PI * (F + offset) * t)'],
    ['mixer', 'the offset has no effect', 'const ref = Math.sin(2 * Math.PI * (F + offset) * t + phase)', 'const ref = Math.sin(2 * Math.PI * F * t + phase)'],
    ['mixer', 'the filter of the four traces has the wrong T', 'T = 4e-3,', 'T = 3e-3,'],
    ['mixer', 'the product is drawn without its sign', 'const x = v * ref', 'const x = Math.abs(v * ref)'],
    ['mixer', 'the sentence forgets the filter', 'AMP / 2 / Math.hypot(1, 2 * Math.PI * offset * T)', 'AMP / 2'],
    ['mixer', 'the button for the first 3 ms does nothing', 'shown === COUNT ? 60 : COUNT', 'COUNT'],
    ['stage', 'the switch works the wrong way around', 'const gainAt = t => isOpen(t) ? 1 : -1', 'const gainAt = t => isOpen(t) ? -1 : 1'],
    ['stage', 'the drawing shows the other position of the switch', 'const path = free ? ', 'const path = !free ? '],
    ['stage', 'the drawn switch never closes', 'STAGE.replace(arm(false), arm(true))', 'STAGE'],
    ['stage', 'the mean is half of the peak, as for two sines', '2 / Math.PI', '1 / 2'],
    ['stage', 'a late reference changes nothing', 'late ? 0.25 : 0', 'late ? 0 : 0'],
    ['stage', 'another resistor in the drawing', 'R4 100 kΩ', 'R4 10 kΩ'],
    ['price', 'noise grows with the bandwidth and not with its root', 'noiseIn = hz => DENSITY * Math.sqrt(hz)', 'noiseIn = hz => DENSITY * hz'],
    ['price', 'the line of the signal at another place', 'out.push(A.line(X(SIGNAL), y - 1, X(SIGNAL), y + 27', 'out.push(A.line(X(SIGNAL * 3), y - 1, X(SIGNAL * 3), y + 27'],
    ['words', 'a wrong noise for the band-pass', '5 × √100 = 50 nV', '5 × √100 = 500 nV'],
    ['words', 'T for 0.01 Hz from the corner frequency', '= 25 s', '= 16 s'],
    ['words', 'the phase divided the wrong way', 'expected: 6,', 'expected: 1.5,'],
    ['words', 'the harmonic counts as much as the signal', 'expected: 63.66', 'expected: 191'],
    ['stage', 'a chip between 15 V and 0 V', '+7.5 V and −7.5 V', '+15 V and 0 V'],
    ['stage', 'the line of the switch is low while the switch is closed', 'REF(!isOpen(t))', 'REF(isOpen(t))'],
    ['stage', 'the offset arrives only once', 'gives 2 mV without', 'gives 1 mV without'],
    ['stage', 'the noise at the harmonics is forgotten', 'jumps 11% more', 'jumps 1% more'],
    ['price', 'the task is solved before anybody moves T', 'max="10" step="1" value="2"', 'max="10" step="1" value="4"'],
    ['words', 'the mean instead of the rms value', '√2 = 1.41 mV', '√2 = 1.00 mV'],
    ['words', 'five T for four stages', 'Then you wait ten T', 'Then you wait five T'],
    ['words', 'the amplifier with its -3 dB bandwidth', 'it would be 157 kHz', 'it would be 100 kHz'],
    ['words', 'a thermocouple of another pair', 'gives about 40 µV', 'gives about 50 µV'],
    ['words', 'heat at the joint itself', 'when their two joints differ in temperature', 'where they meet'],
    ['words', 'a reference that only knows the frequency', ', and stays in step with it', ''],
    ['words', 'the square root without its conditions', ', and with a source of low resistance', ''],
    ['words', '160 s is refused', 'expected: 156.25, tolerance: 0.03', 'expected: 156.25, tolerance: 0.02'],
    ['words', '150 s is accepted', 'expected: 156.25, tolerance: 0.03', 'expected: 156.25, tolerance: 0.05'],
    ['hook', 'a covered LED still gives its signal', 'covered && s > COVER ? ', 'false && s > COVER ? '],
    ['hook', 'the leak has no effect', '(leaking ? LEAK : 0)', '0'],
    ['hook', 'the display falls at once', 'SIGNAL * Math.exp(-(s - COVER) / T)', '0'],
    ['hook', 'the display has another T than the first figure', 'const T = 1, LEAK', 'const T = 2, LEAK'],
    ['hook', 'the light goes through the cover', 'covered ? 184 : 228', '228'],
    ['hook', 'the leak is not drawn', 'if (leaking) out.push(', 'if (false) out.push('],
    ['hook', 'the reference comes from the photodiode', 'A.line(48, 58, 48, 104', 'A.line(283, 58, 48, 104'],
    ['hook', 'the display has no noise', 'v + light(n / 10)', 'light(n / 10)'],
    ['hook', 'the display shows the first moment', 'list[list.length - 1][1]', 'list[0][1]'],
    ['lamp', 'a signal below the noise that an oscilloscope shows', 'although the light switches as it should', 'although an oscilloscope shows the light switching'],
    ['lamp', 'a square wave counts in full', 'only 0.90 of', 'only 1.00 of'],
];
if (require.main === module) {
    assert(CASE, 'the interview case is not in assets/study.js');
    for (const [name, part] of Object.entries(PARTS)) part(SOURCE[name] || HTML);
    for (const [part, what, from, to] of PLANTS) {
        const text = SOURCE[part] || HTML; assert(text.split(from).length >= 2, `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](text.replaceAll(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 38-2: ${TIMES.length} averaging times with 60 runs each, four traces against a second filter, 202 moments of the switched amplifier, ${PRICE.length} bars, the connection in four states, the numbers of the text and of the interview case. ${PLANTS.length} planted mistakes are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser() { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-38/lesson-2',
    labs: [['lock38', ['view'], ['on', 'new'], [['t', 0], ['t', 6]]], ['hook38', ['view'], ['cover', 'leak', 'cover', 'leak'], []], ['four38', ['view'], ['noise', 'near', 'near'], [['p', 90], ['d', 250]]], ['sign38', ['view', 'chart'], ['late', 'in'], [['t', 0], ['t', 0.7]]], ['cost38', ['view'], [], [['t', 0], ['t', 10]]]],
    plants: [
        ['the name of the cover stands too high for the picture', "A.text(191, 16, 'cover'", "A.text(191, 9, 'cover'", 'the height jumps'],
        ['the sentence below the switch is pushed out of the window', '<div class="ga-step-text lc-say" aria-live="polite" id="sign38-say">', '<div class="ga-step-text lc-say" style="margin-top:40px" aria-live="polite" id="sign38-say">', 'out of view'],
        ['a button is too low for a finger', 'class="ga-step-button" id="hook38-leak"', 'class="ga-step-button" style="min-height:20px;height:20px;padding-block:0" id="hook38-leak"', 'a button is too small']
    ]
}); }

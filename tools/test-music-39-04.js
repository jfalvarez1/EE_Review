#!/usr/bin/env node
'use strict';

// Lesson 39-4: vibrato, tremolo and the slow wave of a synthesizer.
//
// The test knows the note A4 with 440 Hz, twelve equal keys in an octave, 15 V at the output of an op-amp, R1 with 10 kΩ, R2 with 20 kΩ and 1 µF. It works everything else out by itself:
//   two     every zero of the two drawn tones, against a phase that is added up from the drawn slow wave. The heights come from the drawn slow wave too.
//   turn    both outputs at every step of RL, against a run of the circuit in small time steps with both op-amps and all resistors.
//   ends    both outputs for seven values of R1, against the same run of the circuit. The voltages at which A2 switches come from a search for the point between R1 and R2 at 0 V.
//   sway    the rise in cents and in hertz for all 37 notes. The first way adds 25 mV to one volt for each octave, the second one adds the hertz of A4.
//   fast    the tones in the sound at all 20 rates, from a Fourier sum over one second of a tone whose height sways.
//   out     the three voltages of the building part for eleven places of the wiper, against the same run of the circuit. VK decides on which side A2 begins.
//   words   the examples, both formulas for the rate with other resistors, both typed answers and the choice question.
//   sources what the page says about its sources: a range that an introduction quotes is not a result, and C1 takes no ordinary electrolytic capacitor.
//   build   the part for Circuit Toy: the comparator, the letters to type, no comma in a value, and what VK is for.
//   manners what the text says about the buttons, the knobs, the keys and the dashed arrow of the instrument, tapped in the real one. Also what the slow wave moves, and which amplifier is not drawn.
//   marks   every number with data-promise, and what the text says about the ready sounds. The knobs move in steps, so a ready sound does not set the values that were planned for it. The test takes what the instrument really sets, and a change of the instrument is noticed. tools/music-tour.js measures the same numbers in the sound.
//
//   --browser   tools/lab-tour.js uses the six silent figures in two windows. Picture, control and sentence are in view together, and no height jumps.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), promises = require('./fixtures/music-promises.js'), small = require('./fixtures/small-page.js');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-04.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const VO = 15, R1 = 10e3, R2 = 20e3, FARAD = 1e-6, STEP = Math.sqrt(Math.sqrt(Math.cbrt(2))), LETTERS = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
/* The frequency of a key, counted from A4. */
const hertz = key => { let f = 440; for (let k = 0; k > key; k--) f /= STEP; for (let k = 0; k < key; k++) f *= STEP; return f; };
/* One volt for each octave. */
const octaves = volts => Math.exp(volts * Math.log(2)), cents = (a, b) => 1200 * Math.log(b / a) / Math.log(2);
/* The two op-amps in small time steps. A1 holds its minus input at 0 V, so all of the current through RL goes into C. A2 switches when the point between R1 and R2 passes 0 V. What is left of that step already goes the other way. A1 cannot go further than A2. The run begins at the lower end of the triangle, or at another voltage of A1. */
function run(RL, seconds, dt, volts = VO, C = FARAD, r1 = R1, r2 = R2, first = -volts * Math.min(1, r1 / r2)) { let tri = first, out = -volts; const list = [[0, tri, out]]; for (let t = dt; t <= seconds + dt / 2; t += dt) { tri = Math.max(-volts, Math.min(volts, tri - out / RL / C * dt)); const p = tri + (out - tri) * r1 / (r1 + r2); if (p * out < 0) { tri = -2 * out * r1 / r2 - tri; out = -out; } list.push([t, tri, out]); } return list; }
/* Rounds in a second, from the times at which A2 goes high. */
function rate(RL, C = FARAD, volts = VO, r1 = R1, r2 = R2) { const T = RL * C, list = run(RL, 12 * T, T / 2000, volts, C, r1, r2), ups = list.filter((v, i) => i && v[2] > 0 && list[i - 1][2] < 0).map(v => v[0]); return ups.length < 2 ? 0 : (ups.length - 1) / (ups.at(-1) - ups[0]); }
/* A triangle between -1 and 1 that begins at 0 and rises. u counts rounds. */
const swing = u => { const p = ((u % 1) + 1) % 1; return Math.abs(((p + 0.75) % 1) * 4 - 2) - 1; };

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name)), value = s => Number(String(s).replace('−', '-').replace(/,/g, ''));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&minus;/g, '−').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/\s+/g, ' ').replace(/ ([.,?])/g, '$1').trim();
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side, bend = v => v, back = v => v) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), bend(value(t.words))]); assert(all.length > 1, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => back(v0 + (p - p0) * per);
}
const axes = (svg, ...names) => names.map(name => marked(svg, name).map(t => t.tag + t.words).join()).join();
/* The height of a drawn line at one place. At a jump, the later point counts. */
const at = (line, x) => { let i = 1; while (i < line.length - 1 && line[i][0] <= x) i++; const [[a, u], [b, v]] = [line[i - 1], line[i]]; return b - a < 1e-9 ? v : u + (v - u) * (x - a) / (b - a); };
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, el, set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
/* The texts in the HTML have to be those that the script writes at the start. Remembered now and compared at the end of a part, so that a wrong calculation is found by the calculation. */
const starts = (page, ...ids) => { const now = ids.map(id => page.text(id)); return () => ids.forEach((id, i) => assert.equal(now[i], plain(new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html)[1]), `#${id}: the page begins with another text`)); };
const slider = (html, id) => { const tag = new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html)[0]; return ['min', 'max', 'step', 'value'].map(k => num(tag, k)); };
/* Whether a printed number is the right one, rounded to its own digits. */
const printed = (text, right, what) => { const digits = (text.split('.')[1] || '').length; near(value(text), right, 0.5001 * 10 ** -digits + 1e-9, what); };

// ---------- The same tone with vibrato and with tremolo ----------
function two(html) {
    const page = open(html), svg = () => page.svg('m39-4-two-view'), begin = starts(page, 'm39-4-two-d-val', 'm39-4-two-say'), fixed = axes(svg(), 'two-time', 'two-slow', 'two-top'), T = scale(svg(), 'two-time', 'x'), [low, high, step] = slider(html, 'm39-4-two-d');
    assert.deepEqual([low, high], [0, 100]);
    const read = name => points(one(svg(), name)).map(([x, y]) => [T(x), y]), slow = read('two-slow'), top = Math.min(...slow.map(p => p[1])), foot = Math.max(...slow.map(p => p[1])), s = t => 2 * (foot - at(slow, t)) / (foot - top) - 1;
    for (let t = 0.002; t < 0.33; t += 0.004) near(s(t), swing(6 * t), 0.03, `the slow wave after ${t} s`);
    for (const m of marked(svg(), 'two-top')) { near(s(T(num(m.tag, 'x1'))), 1, 0.02, 'a dashed line is not at a top'); assert.equal(attr(m.tag, 'stroke'), '#34d399', 'a line at a top is not green'); } assert.match(plain(svg()), /green: its highest points/); assert.match(page.words, /same low tone of 55 Hz twice[\s\S]*The green lines mark the highest points of the slow wave\./); assert.equal(marked(svg(), 'two-top').length, 2, 'two tops are in the picture');
    const zeros = line => { const out = []; for (let i = 1; i < line.length; i++) { const [[a, u], [b, v]] = [line[i - 1], line[i]]; if (u * v < 0) out.push(a + (b - a) * u / (u - v)); else if (v === 0 && i < line.length - 1) out.push(b); } return out; };
    page.set('m39-4-two-d', 0); const middle = name => { const ys = read(name).map(p => p[1]); return (Math.max(...ys) + Math.min(...ys)) / 2; }, half = { 'two-vibrato': middle('two-vibrato'), 'two-tremolo': middle('two-tremolo') }, full = Math.max(...read('two-vibrato').map(p => p[1])) - half['two-vibrato'];
    // Which row is which. A larger y lies lower.
    { const place = [['two-slow', (top + foot) / 2], ['two-vibrato', half['two-vibrato']], ['two-tremolo', half['two-tremolo']]].sort((a, b) => a[1] - b[1]).map(r => r[0]); assert.deepEqual(place, ['two-slow', 'two-vibrato', 'two-tremolo']); assert.match(page.words, /In the middle row, the slow wave moves the pitch\. In the bottom row, it moves the height of the wave, its amplitude, which you hear as loudness\./, 'the text names other rows than the figure has'); }
    assert.match(page.words, /the waves of the vibrato stand closest together\. Their height is the same everywhere\. The waves of the tremolo always keep the same distance, and they are tallest at the green lines\./);
    for (let d = low; d <= high; d += step) {
        page.set('m39-4-two-d', d); const k = d / 100, where = `depth ${d}%`, line = name => read(name).map(([t, y]) => [t, half[name] - y]), vibrato = line('two-vibrato'), tremolo = line('two-tremolo');
        // The phase of the vibrato, added up in steps of 0.05 ms. A zero has to stand at every half turn.
        const expected = []; let phase = 0; for (let t = 0, dt = 5e-5; t < 1 / 3; t += dt) { const before = Math.floor(2 * phase); phase += 55 * octaves(k * s(t + dt / 2)) * dt; if (Math.floor(2 * phase) > before) expected.push(t + dt / 2); }
        const inside = list => list.filter(t => t > 0.003 && t < 0.330), a = inside(zeros(vibrato)), b = inside(expected); assert.equal(a.length, b.length, `${where}: ${a.length} drawn zeros of the vibrato and not ${b.length}`); a.forEach((t, i) => near(t, b[i], 6e-4, `${where}: zero ${i} of the vibrato`));
        inside(zeros(tremolo)).forEach((t, i, all) => { if (i) near(t - all[i - 1], 1 / 110, 2e-4, `${where}: the tremolo changes its pitch`); });
        // The height of each half wave between two zeros.
        const heights = (l, z) => z.slice(1).map((t, i) => { const part = l.filter(p => p[0] >= z[i] && p[0] <= t), best = part.reduce((m, p) => Math.abs(p[1]) > Math.abs(m[1]) ? p : m); return [best[0], Math.abs(best[1]) / full]; });
        for (const [t, h] of heights(vibrato, a)) near(h, 1, 0.05, `${where}: height of the vibrato after ${t} s`);
        for (const [t, h] of heights(tremolo, inside(zeros(tremolo)))) near(h, 1 - 0.8 * k * (1 - s(t)) / 2, 0.05, `${where}: height of the tremolo after ${t} s`);
        const say = page.text('m39-4-two-say'), m = /^Vibrato: the pitch sways between ([\d.]+) Hz and ([\d.]+) Hz\. Tremolo: the height falls to (\d+)% and comes back to 100%\.$/.exec(say);
        if (d) { assert(m, say); near(value(m[1]), 55 * octaves(-k), 0.0051 * value(m[1]), `${where}: lowest pitch`); near(value(m[2]), 55 * octaves(k), 0.0051 * value(m[2]), `${where}: highest pitch`); near(value(m[3]), 100 - 80 * k, 0.51, `${where}: lowest height`); } else { assert.equal(say, 'At 0%, the slow wave moves nothing. The two lower rows show the same steady tone of 55 Hz.'); vibrato.forEach(([, v], i) => near(v, tremolo[i][1], 0.02, `${where}: the two tones differ`)); }
        assert.equal(page.text('m39-4-two-d-val'), d + '%'); assert.equal(axes(svg(), 'two-time', 'two-slow', 'two-top'), fixed, 'a scale or the slow wave has moved');
    }
    begin();
}

// ---------- The outputs of the two op-amps ----------
function turn(html) {
    const page = open(html), svg = () => page.svg('m39-4-turn-view'), begin = starts(page, 'm39-4-turn-r-val', 'm39-4-turn-say'), still = ['turn-square-volts', 'turn-volts', 'turn-time', 'turn-start', 'turn-end'], fixed = axes(svg(), ...still);
    const T = scale(svg(), 'turn-time', 'x'), SQ = scale(svg(), 'turn-square-volts', 'y'), TRI = scale(svg(), 'turn-volts', 'y'), read = (name, Y) => points(one(svg(), name)).map(([x, y]) => [T(x), Y(y)]), [low, high, step, first] = slider(html, 'm39-4-turn-r'); assert.deepEqual([low, high], [100, 1000]);
    assert.deepEqual(read('turn-tri', TRI), read('turn-start', TRI), 'the named start is not the start'); assert.equal(first, 1000); assert.match(plain(svg()), /dashed: RL = 1 MΩ/); { const [C, mega, ohm] = told(page, /Move RL and watch both outputs\. C is (\d+) µF\. The figure starts with (\d+) MΩ and not with the ([\d.]+) kΩ of the instrument/); assert.equal(C * 1e-6, FARAD); assert.equal(mega * 1000, first); near(rate(ohm * 1000), 6, 0.01, 'RL of the instrument'); }
    const ends = marked(svg(), 'turn-end').map(m => TRI(num(m.tag, 'y1'))).sort((a, b) => b - a); near(ends[0], VO * R1 / R2, 0.02, 'upper line of A2'); near(ends[1], -VO * R1 / R2, 0.02, 'lower line of A2'); assert.match(plain(svg()), /A2 switches at 7\.5 V/); assert.match(plain(svg()), /and at −7\.5 V/);
    for (let kilo = low; kilo <= high; kilo += step) {
        page.set('m39-4-turn-r', kilo); const where = `RL = ${kilo} kΩ`, tri = read('turn-tri', TRI), square = read('turn-square', SQ), way = kilo * 1e3 * FARAD, dt = way / 2000, list = run(kilo * 1e3, 4, dt);
        for (let i = 7; i < list.length; i += 37) { const [t, v, out] = list[i]; near(at(tri, t), v, 0.09, `${where}: triangle after ${t.toFixed(3)} s`); if (list[Math.max(0, i - 25)][2] === out && list[Math.min(list.length - 1, i + 25)][2] === out) near(at(square, t), out, 0.05, `${where}: A2 after ${t.toFixed(3)} s`); }
        near(tri.at(-1)[0], 4, 0.01, `${where}: end of the line`); assert(tri.every(p => Math.abs(p[1]) < 7.52), `${where}: the triangle leaves its range`);
        const m = /^A current of ([\d.]+) µA flows through RL\. The triangle needs ([\d.]+) s from one end to the other, so a round takes ([\d.]+) s\. That is ([\d.]+) Hz\.$/.exec(page.text('m39-4-turn-say')); assert(m, page.text('m39-4-turn-say'));
        const f = rate(kilo * 1e3); near(value(m[1]), 1e6 * VO / (kilo * 1e3), 0.006 * value(m[1]), `${where}: current`); near(value(m[2]), 0.5 / f, 0.006 * value(m[2]), `${where}: one way`); near(value(m[3]), 1 / f, 0.006 * value(m[3]), `${where}: a round`); near(value(m[4]), f, 0.006 * f, `${where}: rate`);
        assert.equal(page.text('m39-4-turn-r-val'), kilo < 1000 ? `${kilo} kΩ` : '1 MΩ'); assert.equal(axes(svg(), ...still), fixed, 'a scale or the start has moved');
    }
    begin();
}

// ---------- Another R1 ----------
/* The voltage of A1 at which the point between R1 and R2 gets to 0 V while A2 is low. Found by halving, without the formula of the lesson. */
function switching(r1, r2 = R2) { let low = 0, high = 100; for (let i = 0; i < 60; i++) { const v = (low + high) / 2; if (v + (-VO - v) * r1 / (r1 + r2) < 0) low = v; else high = v; } return low; }
function ends(html) {
    const page = open(html), svg = () => page.svg('m39-4-ends-view'), begin = starts(page, 'm39-4-ends-r-val', 'm39-4-ends-say'), still = ['ends-square-volts', 'ends-volts', 'ends-time', 'ends-start'], fixed = axes(svg(), ...still);
    const T = scale(svg(), 'ends-time', 'x'), SQ = scale(svg(), 'ends-square-volts', 'y'), TRI = scale(svg(), 'ends-volts', 'y'), read = (name, Y) => points(one(svg(), name)).map(([x, y]) => [T(x), Y(y)]), [low, high, step, first] = slider(html, 'm39-4-ends-r'); assert.deepEqual([low, high, step, first], [4, 22, 3, 10]);
    assert.deepEqual(read('ends-tri', TRI), read('ends-start', TRI), 'the named start is not the start'); assert.match(plain(svg()), /dashed: R1 = 10 kΩ/); let before = Infinity, stuck = 0;
    for (let kilo = low; kilo <= high; kilo += step) {
        page.set('m39-4-ends-r', kilo); const where = `R1 = ${kilo} kΩ`, tri = read('ends-tri', TRI), square = read('ends-square', SQ), list = run(1e6, 4, 5e-4, VO, FARAD, kilo * 1e3, R2, 0), needs = switching(kilo * 1e3), stops = needs > VO, f = rate(1e6, FARAD, VO, kilo * 1e3, R2);
        for (let i = 3; i < list.length; i += 23) { const [t, v, out] = list[i]; near(at(tri, t), v, 0.09, `${where}: output of A1 after ${t.toFixed(3)} s`); if (list[Math.max(0, i - 12)][2] === out && list[Math.min(list.length - 1, i + 12)][2] === out) near(at(square, t), out, 0.05, `${where}: A2 after ${t.toFixed(3)} s`); }
        near(tri.at(-1)[0], 4, 0.01, `${where}: end of the line`); near(square.at(-1)[0], 4, 0.01, `${where}: end of the line of A2`); assert(tri.every(p => Math.abs(p[1]) < VO + 0.02), `${where}: A1 goes further than it can`);
        // Every line is equally steep, as the text says. A line of A1 that has stopped is level.
        for (let i = 1; i < tri.length; i++) if (tri[i][0] - tri[i - 1][0] > 0.05) near(Math.abs(tri[i][1] - tri[i - 1][1]) / (tri[i][0] - tri[i - 1][0]), stops && i > 1 ? 0 : 15, 0.35, `${where}: how steep line ${i} is`);
        const lines = marked(svg(), 'ends-switch').map(m => { near(num(m.tag, 'y1'), num(m.tag, 'y2'), 1e-9, 'a switching line is level'); return TRI(num(m.tag, 'y1')); }).sort((a, b) => b - a); assert.equal(lines.length, 2); near(lines[0], needs, 0.03, `${where}: upper line of A2`); near(lines[1], -needs, 0.03, `${where}: lower line of A2`);
        const name = /^A2 (switches|would switch) at ([\d.]+) V and (−[\d.]+) V$/.exec(marked(svg(), 'ends-name')[0].words.replace(/[\u00a0\u202f]/g, ' ')); assert(name, 'the name of the two lines'); assert.equal(name[1], stops ? 'would switch' : 'switches'); near(value(name[2]), needs, 1e-6, `${where}: the name of the upper line`); near(value(name[3]), -needs, 1e-6, `${where}: the name of the lower line`);
        const say = page.text('m39-4-ends-say'), sum = (stops ? /^To switch A2, ([\d.]+) mA × (\d+) kΩ = ([\d.]+) V has to be across R1\. The output of A1 stops at (15) V, so A2 never switches\. Both outputs stay where they are\.$/ : /^At the moment of switching, ([\d.]+) mA × (\d+) kΩ = ([\d.]+) V is across R1\. So A2 switches at ([\d.]+) V and (−[\d.]+) V\. A round takes ([\d.]+) s, which is ([\d.]+) Hz\.$/).exec(say); assert(sum, `${where}: ${say}`);
        near(value(sum[1]), 1000 * VO / R2, 1e-9, `${where}: current through R2`); assert.equal(value(sum[2]), kilo); near(value(sum[3]), value(sum[1]) * kilo, 1e-9, `${where}: the printed product`); near(value(sum[3]), needs, 1e-6, `${where}: voltage across R1`);
        if (stops) { stuck++; assert.equal(f, 0, `${where}: A2 switches after all`); assert.equal(list.at(-1)[1], VO); assert.equal(list.at(-1)[2], -VO); }
        else { near(value(sum[4]), needs, 1e-6, `${where}: upper switching point`); near(value(sum[5]), -needs, 1e-6, `${where}: lower switching point`); near(value(sum[6]), 1 / f, 0.004 * value(sum[6]), `${where}: a round`); near(value(sum[7]), f, 0.004 * f, `${where}: rate`); assert(f < before, 'a larger R1 makes the slow wave slower'); before = f; }
        assert.equal(page.text('m39-4-ends-r-val'), `${kilo} kΩ`); assert.equal(axes(svg(), ...still), fixed, 'a scale or the start has moved');
    }
    assert.equal(stuck, 1, 'one value of R1 is too large'); assert.match(page.words, /With a smaller R1, A2 switches closer to 0 V\. The triangle gets lower, but its lines stay equally steep, because RL and C are the same\. Each way is shorter, so the slow wave gets faster\./); assert.match(page.words, /Otherwise the output of A1 cannot get far enough to switch A2, as with 22 kΩ in the figure\./);
    { const [r2, RL, C, r1] = told(page, /In the next figure, you change R1\. R2 has (\d+) kΩ, RL has (\d+) MΩ and C has (\d+) µF\. Does the slow wave get faster or slower with a smaller R1\? Make a guess, then move R1 down to (\d+) kΩ/); assert.deepEqual([r2 * 1e3, RL, C * 1e-6, r1], [R2, 1, FARAD, low], 'the parts that stay'); }
    begin();
}

// ---------- The slow wave before and after the converter ----------
function sway(html) {
    const page = open(html), svg = () => page.svg('m39-4-sway-view'), begin = starts(page, 'm39-4-sway-k-val', 'm39-4-sway-say'), lines = ['sway-before-cents', 'sway-after-cents', 'sway-before-hertz', 'sway-after-hertz'], still = ['sway-cents', 'sway-hertz', 'sway-note', 'sway-key', ...lines], fixed = axes(svg(), ...still);
    const F = scale(svg(), 'sway-note', 'x', Math.log, Math.exp), C = scale(svg(), 'sway-cents', 'y'), H = scale(svg(), 'sway-hertz', 'y'), before = f => f * octaves(0.025), after = f => f + before(440) - 440;      // 25 mV on one volt for each octave, and the hertz that this makes at A4
    const wanted = { 'sway-before-cents': f => cents(f, before(f)), 'sway-after-cents': f => cents(f, after(f)), 'sway-before-hertz': f => before(f) - f, 'sway-after-hertz': f => after(f) - f };
    for (const name of lines) { const line = points(one(svg(), name)), Y = /cents/.test(name) ? C : H; near(F(line[0][0]), 110, 0.3, 'start of a line'); near(F(line.at(-1)[0]), 880, 2.5, 'end of a line'); for (const [x, y] of line) near(Y(y), wanted[name](F(x)), /cents/.test(name) ? 0.4 : 0.05, `${name} at ${F(x).toFixed(1)} Hz`); }
    near(C(num(one(svg(), 'sway-key'), 'y1')), 100, 0.05, 'the line of the next key'); near(cents(hertz(0), hertz(1)), 100, 1e-9, 'one key'); assert.match(plain(svg()), /added before the converter/); assert.match(plain(svg()), /added after the converter/); assert.equal(attr(one(svg(), 'sway-now'), 'stroke'), '#fbbf24', 'the line of the note is not yellow'); { const [same, goal] = told(page, /The figure shows how far a note rises at the highest point of the slow wave\. We chose the wave after the converter so that both places give the same rise at (\d+) Hz\. The yellow line is your note\. Move it down to (\d+) Hz\./); near(cents(same, before(same)), cents(same, after(same)), 1e-6, 'both ways at the note of the text'); assert(Math.abs(cents(goal, before(goal)) - cents(goal, after(goal))) > 50, 'both ways agree at the other note too'); near(hertz(slider(html, 'm39-4-sway-k')[0]), goal, 1e-6, 'the lowest note of the slider'); }
    const [low, high, step, first] = slider(html, 'm39-4-sway-k'); assert.deepEqual([low, high, step, first], [-24, 12, 1, 0]);
    for (let k = low; k <= high; k++) {
        page.set('m39-4-sway-k', k); const f = hertz(k), name = LETTERS[(k + 45) % 12] + Math.floor((k + 57) / 12), where = `note ${name}`, mark = one(svg(), 'sway-now'); near(F(num(mark, 'x1')), f, 0.004 * f, `${where}: place of the line`);
        /* The yellow line has two parts, one for each chart, and leaves out the name of the lower chart between them. */
        const low = one(svg(), 'sway-now-hertz'), name2 = num(one(svg(), 'sway-name-hertz'), 'y'); assert.equal(num(low, 'x1'), num(mark, 'x1'), `${where}: the two parts of the yellow line`); assert(num(mark, 'y2') <= name2 - 14 && num(low, 'y1') >= name2 + 4, `${where}: the yellow line runs through the name of the lower chart`);
        /* A letter is at most 7.6 wide at this size. */
        for (const { tag } of marked(svg(), 'sway-violet')) for (const [x, y] of points(one(svg(), 'sway-after-cents'))) if (x > num(tag, 'x') - 4 && x < num(tag, 'x') + 13 * 7.6) assert(y > num(tag, 'y') + 5, `${where}: the violet curve runs through its name`);
        for (const side of ['before', 'after']) { const dots = marked(svg(), 'sway-dot-' + side).map(d => d.tag); assert.equal(dots.length, 2); for (const d of dots) near(F(num(d, 'cx')), f, 0.004 * f, `${where}: place of a dot`); near(C(num(dots[0], 'cy')), wanted[`sway-${side}-cents`](f), 0.05, `${where}: dot in cents, ${side}`); near(H(num(dots[1], 'cy')), wanted[`sway-${side}-hertz`](f), 0.01, `${where}: dot in hertz, ${side}`); }
        const m = /^Before the converter: ([A-G]♯?\d) rises by ([\d.]+) cents, or ([\d.]+) Hz\. After it: by ([\d.]+) cents, or ([\d.]+) Hz\.$/.exec(page.text('m39-4-sway-say')); assert(m, page.text('m39-4-sway-say')); assert.equal(m[1], name, `${where}: name`);
        for (const [i, v] of [[2, cents(f, before(f))], [3, before(f) - f], [4, cents(f, after(f))], [5, after(f) - f]]) near(value(m[i]), v, 0.0051 * v, `${where}: number ${i - 1} of the sentence`);
        const label = /^([A-G]♯?\d), ([\d.]+) Hz$/.exec(page.text('m39-4-sway-k-val')); assert(label && label[1] === name); near(value(label[2]), f, 0.0051 * f, `${where}: its frequency`); assert.equal(axes(svg(), ...still), fixed, 'a scale or a line has moved');
    }
    begin();
}

// ---------- The sidebands of a tremolo ----------
/* The tones between two frequencies in a tone of `tone` hertz whose height sways, in percent of the full height. The sum runs over one second, so all whole numbers of hertz are clean. */
function inside(tone, slow, from, to, height = u => 0.6 + 0.4 * swing(u)) {
    const N = 6000, x = Array.from({ length: N }, (_, i) => height(slow * i / N) * Math.cos(2 * Math.PI * tone * i / N)), out = {};
    for (let f = from; f <= to; f++) { const w = 2 * Math.cos(2 * Math.PI * f / N); let a = 0, b = 0; for (const v of x) { const c = v + w * a - b; b = a; a = c; } out[f] = 200 * Math.sqrt(Math.max(0, a * a + b * b - w * a * b)) / N; } return out;
}
function fast(html) {
    const page = open(html), svg = () => page.svg('m39-4-fast-view'), begin = starts(page, 'm39-4-fast-f-val', 'm39-4-fast-say'), still = ['fast-height', 'fast-time', 'fast-percent', 'fast-hertz', 'fast-start', 'fast-tone'], fixed = axes(svg(), ...still);
    const T = scale(svg(), 'fast-time', 'x'), P = scale(svg(), 'fast-height', 'y'), F = scale(svg(), 'fast-hertz', 'x'), H = scale(svg(), 'fast-percent', 'y'), read = name => points(one(svg(), name)).map(([x, y]) => [T(x), P(y)]), [low, high, step, first] = slider(html, 'm39-4-fast-f'); assert.deepEqual([low, high, first], [6, 120, 6]);
    assert.deepEqual(read('fast-outline'), read('fast-start'), 'the named start is not the start'); const [begins, tone, least] = told(page, /For comparison, the sway of (\d+) Hz stays there as a gray dashed line\. In the lower chart, each line is one tone in the sound, blue for (\d+) Hz and yellow for the new ones\. Tones below (\d+)% are not drawn\./); assert.deepEqual([begins, tone], [first, 440]); assert.equal(attr(one(svg(), 'fast-tone'), 'stroke'), '#6ee7ff'); assert.equal(attr(marked(svg(), 'fast-side-1')[0].tag, 'stroke'), '#fbbf24'); assert.equal(attr(one(svg(), 'fast-start'), 'stroke'), '#9fb0c0');
    for (let slow = low; slow <= high; slow += step) {
        page.set('m39-4-fast-f', slow); const where = `rate ${slow} Hz`, line = read('fast-outline'); near(line.at(-1)[0], 0.25, 1e-3, `${where}: end of the line`);
        for (let t = 0.0003; t < 0.249; t += 0.0011) near(at(line, t), 60 + 40 * swing(slow * t), 0.5 + slow / 40, `${where}: height after ${t.toFixed(4)} s`);
        const sound = inside(440, slow, 306, 574), drawn = {}; for (const { tag } of [...marked(svg(), 'fast-tone'), ...[1, 3, 5, 7, 9].flatMap(n => marked(svg(), 'fast-side-' + n))]) { const f = F(num(tag, 'x1')); near(f, Math.round(f), 0.05, `${where}: place of a tone`); near(num(tag, 'x1'), num(tag, 'x2'), 1e-9, 'a tone stands upright'); near(H(Math.max(num(tag, 'y1'), num(tag, 'y2'))), 0, 0.01, `${where}: foot of a tone`); drawn[Math.round(f)] = H(Math.min(num(tag, 'y1'), num(tag, 'y2'))); }
        for (let f = 306; f <= 574; f++) { assert.equal(drawn[f] !== undefined, sound[f] >= least, `${where}: whether ${f} Hz is drawn`); if (drawn[f] !== undefined) near(drawn[f], sound[f], 0.05, `${where}: tone at ${f} Hz`); }
        const m = /^New tones lie at (\d+) Hz and (\d+) Hz, each with (\d+)% of the full height\. The tone of (\d+) Hz has (\d+)%\.$/.exec(page.text('m39-4-fast-say')); assert(m, page.text('m39-4-fast-say'));
        const best = Object.entries(sound).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([f]) => Number(f)); assert.deepEqual([value(m[4]), ...[value(m[1]), value(m[2])].sort((a, b) => a - b)], [best[0], ...best.slice(1).sort((a, b) => a - b)], `${where}: the strongest tones`); near(value(m[3]), sound[best[1]], 0.51, `${where}: height of the new tones`); near(value(m[5]), sound[440], 0.51, `${where}: height of the tone`);
        assert.equal(page.text('m39-4-fast-f-val'), `${slow} Hz`); assert.equal(axes(svg(), ...still), fixed, 'a scale, the start or the tone has moved');
    }
    begin();
}

// ---------- The numbers of the text ----------
function words(html) {
    const page = open(html);
    { const [left, loss] = told(page, /takes away 80% of the height, so only (\d+)% is left\. That is a loss of (\d+) dB/); near(left, 100 - 80, 1e-9, 'what is left of the height'); near(loss, -20 * Math.log(left / 100) / Math.LN10, 0.05, 'loss in dB'); }
    { const [f, C, back, ohm] = told(page, /We want (\d+) Hz with (\d+) µF\. RL has to be 1 ÷ \(2 × (\d+) Hz × 1 µF\) = ([\d.]+) kΩ/); assert.equal(f, back); near(rate(ohm * 1000, C * 1e-6) / f, 1, 0.002, 'RL of the example makes another rate'); }
    // Where A2 switches, step by step, and why the formula of Lesson 2-4 gives other voltages.
    const triangle = run(1e6, 5, 5e-4).map(v => v[1]), upper = Math.max(...triangle), lower = Math.min(...triangle);
    { const [volts, kilo, milli, again, ohm, across, minus, plus] = told(page, /A2 switches when this point passes 0 V\. Say the output of A2 is at 15 V\. At the moment of switching, all (\d+) V is across R2, and 15 V ÷ (\d+) kΩ = ([\d.]+) mA flows\. The same current flows on through R1 to A1 and makes ([\d.]+) mA × (\d+) kΩ = ([\d.]+) V\. So the output of A1 is at (−[\d.]+) V\. On the way back, it is at ([\d.]+) V/), early = told(page, /A2 switches when the output of A1 reaches (−[\d.]+) V or ([\d.]+) V\. R1 and R2 set these two voltages\. Each time/); assert.deepEqual(early, [minus, plus], 'the two places name other voltages'); near(volts, VO, 1e-9, 'output of A2'); near(kilo * 1000, R2, 1e-9, 'R2'); near(ohm * 1000, R1, 1e-9, 'R1'); near(milli, volts / kilo, 1e-9, 'current through R2'); near(again, milli, 1e-9, 'current through R1'); near(across, again * ohm, 1e-9, 'voltage across R1'); near(upper, plus, 0.02, 'upper end of the triangle'); near(lower, minus, 0.02, 'lower end of the triangle'); }
    { const [plus, minus, other, below] = told(page, /Its formula is for a signal at the minus input\. In A2, the signal comes through R1 to the plus input, so the thresholds are ([\d.]+) V and (−[\d.]+) V and not ([\d.]+) V and (−[\d.]+) V/), wide = 2 * VO * R1 / (R2 + R1); near(plus, upper, 0.02, 'threshold of A2'); near(minus, lower, 0.02, 'lower threshold of A2'); near(other - below, wide, 1e-9, 'the hysteresis of Lesson 2-4'); near(other, -below, 1e-9, 'its middle'); }
    // Both printed formulas for the rate, with the parts of the lesson and with others. The short one stands there with its condition.
    { const product = (text, v) => text.split('\\cdot').map(s => s.trim()).reduce((p, s) => { const x = /^[\d.]+$/.test(s) ? Number(s) : v[s]; assert(x > 0, `the formula has "${s}"`); return p * x; }, 1), read = (sign, what) => { const m = sign.exec(html); assert(m, `there is no ${what}`); return v => product(m[1], v) / product(m[2], v); };
        const short = read(/\\qquad f = \\frac\{([^{}]*)\}\{([^{}]*)\} \\\]/, 'short formula'), long = read(/\\\[ f = \\frac\{([^{}]*)\}\{([^{}]*)\} \\\]/, 'formula for any two resistors');
        for (const [r1, r2, RL] of [[R1, R2, 1e6], [R1, R2, 1e5], [10e3, 30e3, 1e6], [10e3, 12e3, 1e6], [22e3, 33e3, 2e5]]) { const f = rate(RL, FARAD, VO, r1, r2), parts = { R_1: r1, R_2: r2, R_L: RL, C: FARAD }; near(long(parts) / f, 1, 0.004, `the formula for any two resistors, ${r1} and ${r2} Ω`); assert.equal(Math.abs(short(parts) / f - 1) < 0.004, r2 === 2 * r1, `the short formula with ${r1} and ${r2} Ω`); }
        assert.match(page.words, /All three formulas hold only because R2 is twice as large as R1\./, 'the short formula stands there without its condition'); assert.equal((html.slice(html.indexOf('<h3>Which resistor gives which rate?</h3>'), html.indexOf('All three formulas')).match(/(?:\\\[|\\qquad) [tTf] = /g) || []).length, 3, 'there are not three formulas in front of this sentence'); assert.match(page.words, /This formula holds for other values of R1 and R2 too:/); assert.match(page.words, /R1 has to be smaller than R2\./); for (const r1 of [R2, 1.2 * R2]) assert.equal(rate(1e6, FARAD, VO, r1, R2), 0, 'A2 switches although R1 is not smaller than R2'); }
    // The table for Circuit Toy has the resistors of this test, and its steps name the right rates.
    { const cell = part => new RegExp(`<td class="mono">${part}</td><td>[^<]*</td><td>([^<]*)</td>`).exec(html)[1].replace(/&nbsp;/g, ' ').replace('&Omega;', 'Ω').replace('&micro;', 'µ'); assert.deepEqual(['RL', 'C1', 'R1', 'R2'].map(cell), ['1 MΩ', '1 µF', '10 kΩ', '20 kΩ']); const [s, f] = told(page, /needs (\d+) s for one round, which is ([\d.]+) Hz/); near(rate(1e6), f, 1e-3, 'first rate in Circuit Toy'); near(1 / f, s, 1e-9, 'first round'); const [k, g, C, h] = told(page, /Set RL to (\d+) kΩ and wait five seconds\. The wave runs at (\d+) Hz\. Set RL back to 1 MΩ and C1 to ([\d.]+) µF\. It runs at (\d+) Hz/); near(rate(k * 1000), g, 2e-3, 'second rate in Circuit Toy'); near(rate(1e6, C * 1e-6), h, 0.01, 'third rate in Circuit Toy'); }
    // The example in cents, the voltage for it, and what the text says about the figure.
    { const [high, more, low, less] = told(page, /30 cents above 440 Hz has 440 Hz × 2 30\/1200 = ([\d.]+) Hz, which is ([\d.]+) Hz higher\. The tone 30 cents below has ([\d.]+) Hz, which is ([\d.]+) Hz lower/); near(cents(440, high), 30, 0.03, '30 cents above'); near(more, high - 440, 1e-6, 'hertz above'); near(cents(low, 440), 30, 0.03, '30 cents below'); near(less, 440 - low, 1e-6, 'hertz below'); }
    // The way back, from two frequencies to cents, in its fold.
    { assert(html.includes('\\text{cents} = 1200 \\cdot \\log_2 \\frac{f_2}{f_1}'), 'the formula for the cents'); const [from, to, ratio, c] = told(page, /the note of (\d+) Hz rises to ([\d.]+) Hz\. The ratio is ([\d.]+), and this formula makes (\d+) cents of it/), more = 440 * octaves(0.025) - 440; near(to, from + more, 0.0051, 'the low note after the converter'); near(ratio, to / from, 5.1e-5, 'the ratio'); near(c, cents(from, to), 0.5, 'its cents'); }
    { assert.match(page.words, /a key first gives a voltage, and each volt raises the note by an octave\. A circuit called the exponential converter, or converter for short, turns this voltage into the current, which doubles with each volt\./); near(octaves(1), 2, 1e-12, 'one volt'); const [c, volts, milli] = told(page, /For 30 cents, it has to add 1 V × (\d+) ÷ 1200 = ([\d.]+) V, or (\d+) mV/); near(cents(1, octaves(volts)), c, 1e-6, 'voltage for 30 cents'); near(milli, 1000 * volts, 1e-9, 'mV');
        const [share, low, out, same, needs, times] = told(page, /RP passes on (\d+)% of the triangle, so out goes from (−[\d.]+) to ([\d.]+) V\. For (\d+) cents, the converter needs (\d+) mV\. That is (\d+) times less/); assert.deepEqual([same, needs, low], [c, milli, -out]); near(out, share / 100 * upper, 0.02, 'the voltage at out'); near(times, out / volts, 1e-6, 'how much smaller the slow wave has to get'); }
    { const [f, a, g, b] = told(page, /a note of (\d+) Hz rises by (\d+) cents, further than the next key\. A note of (\d+) Hz rises by only (\d+) cents/), more = 440 * octaves(0.025) - 440; near(a, cents(f, f + more), 0.5, 'the low note'); assert(a > 100); near(b, cents(g, g + more), 0.5, 'the high note'); }
    { const [f, a, b, again, n] = told(page, /Take the rate of (\d+) Hz, with new tones at (\d+) and (\d+) Hz\. They get in and out of step with the tone of 440 Hz, (\d+) times a second[\s\S]*There are weaker ones farther out, each with less than (\d+)%\. They add the sharp corners of the triangle\./), all = Object.entries(inside(440, f, 1, 1500)).filter(v => v[1] > 0.1).sort((x, y) => y[1] - x[1]); assert.deepEqual(all.slice(1, 3).map(v => Number(v[0])).sort((x, y) => x - y), [a, b], 'the new tones of the text'); assert.equal(f, again); assert(all.slice(3).every(v => v[1] < n) && all[3][1] > n - 1, 'height of the tones farther out');
        // The three strongest tones alone, and the sum in the text for their 16%.
        const deep = inside(440, f, a, a)[a], [least, most] = told(page, /The height of their sum goes from (\d+)% to (\d+)% and not from 20% to 100%, and it has no sharp corners\./); let small = 1e9, tall = 0; for (let i = 0; i < 2400; i++) { const turn = 2 * Math.PI * i / 2400, h = Math.hypot(60 + 2 * deep * Math.cos(turn), 0); small = Math.min(small, h); tall = Math.max(tall, h); } near(least, small, 0.51, 'lowest height of the three tones'); near(most, tall, 0.51, 'greatest height of the three tones');
        { const [slow, away] = told(page, /At (\d+) Hz, the strongest sidebands lie only (\d+) Hz away from the tone\. The faster the slow wave, the farther away they lie\./), best = rate => Object.entries(inside(440, rate, 306, 574)).sort((x, y) => y[1] - x[1]).slice(1, 3).map(v => Math.abs(v[0] - 440)); assert.deepEqual(best(slow), [away, away], 'the sidebands of a slow tremolo'); assert(best(2 * slow).every(d => d > away), 'a faster slow wave'); }
        const [each, way, mid, part, sway, factor, result, up, down, index, top] = told(page, /Where does the (\d+)% come from\? The height sways by (\d+)% to each side of (\d+)%\. A triangle is a sum of sine waves, and the strongest one has 8 ÷ π² = (\d+)% of its height\. Half of that goes into each sideband, and (\d+)% × ([\d.]+) ÷ 2 = (\d+)%\. Books on radio compare the sway with the middle\. They call this a modulation index of (\d+) ÷ (\d+) = ([\d.]+)\. We count from the top and call the same sway (\d+)%/);
        let sum = 0; for (let i = 0; i < 1e4; i++) sum += swing(i / 1e4) * Math.sin(2 * Math.PI * i / 1e4) / 5e3; near(part, 100 * sum, 0.51, 'the strongest sine wave of a triangle'); near(factor, sum, 0.0051, 'the same as a factor'); near(result, deep, 0.51, 'height of a sideband'); assert.equal(each, result); assert.deepEqual([sway, up, down], [way, way, mid]); near(mid + way, 100, 1e-9, 'greatest height'); near(top, 100 - (mid - way), 1e-9, 'the sway counted from the top'); near(index, way / mid, 0.0051, 'the modulation index');
        // The same depth counted in two ways, among the mistakes.
        { const [name, below, other] = told(page, /“A depth of (\d+)% means the same everywhere\.” Here, the lowest point lies (\d+)% below the full height\. Books on radio compare the sway with the middle height, and they call the same tremolo (\d+)%\./); assert.deepEqual([name, below], [top, top]); near(other, 100 * way / mid, 0.51, 'the depth counted from the middle'); }
        // The same sound again, put together from its steady tones.
        const N = 6000, tones = [[440, 60], ...[1, 3, 5, 7, 9, 11, 13].flatMap(k => [[440 - k * f, 40 * 4 / (Math.PI * k) ** 2], [440 + k * f, 40 * 4 / (Math.PI * k) ** 2]])]; for (let i = 0; i < N; i += 7) { const t = i / N, sum = tones.reduce((v, [hz, p]) => v + p * Math.cos(2 * Math.PI * hz * t), 0), swayed = (60 + 40 * swing(f * t + 0.25)) * Math.cos(2 * Math.PI * 440 * t); near(sum, swayed, 1.3, 'the steady tones do not add up to the tremolo'); } }
    // A weaker supply: the current and the way shrink by the same share.
    { const [low, high] = told(page, /With (\d+) V instead of (\d+) V at the output of A2, the current through RL is a fifth smaller/); near(1 - low / high, 0.2, 1e-9, 'a fifth'); near(rate(1e6, FARAD, low), rate(1e6, FARAD, high), 1e-3, 'the rate with a weaker supply'); near(run(1e6, 5, 5e-4, low).reduce((m, v) => Math.max(m, v[1]), 0) / upper, low / high, 0.003, 'the way of the triangle with a weaker supply'); }
    // The two typed questions. The real answer box says what it accepts.
    const { context } = createLessonContext(html), takes = (s, typed) => vm.runInContext(`AD.checkAnswerText(${JSON.stringify(typed)}, ${JSON.stringify(s.unit)}, ${s.expected}, ExerciseWidget.toleranceFraction(${s.expected}, ${s.tolerance})).ok`, context), task = id => { const s = page.asked.find(t => t.id === id); assert(s, `the question ${id} is missing`); assert(s.hint && s.tolerance <= 0.05); return s; };
    { const s = task('study-39-4-p1'), [kilo, C] = /RL = (\d+) kΩ and C = (\d+) µF/.exec(s.question).slice(1).map(Number), f = rate(kilo * 1000, C * 1e-6), way = kilo * 1000 * C * 1e-6; near(s.expected, f, 0.004 * f, 'answer of the first question'); for (const typed of ['2.27', '2.27 Hz', '2.3', '2.3 Hz']) assert(takes(s, typed), `the first question refuses ${typed}`);
        for (const [slip, v] of [[/If you got ([\d.]+) Hz, you counted only one way/, 1 / way], [/If you got ([\d.]+) Hz, you used 2π/, 1 / (2 * Math.PI * way)], [/If you got ([\d.]+), you stopped at the time of a round/, 2 * way]]) { const m = slip.exec(s.solution); assert(m, `the solution lacks ${slip.source}`); printed(m[1], v, 'a slip in the first solution'); assert(!takes(s, m[1]), `the first question accepts ${m[1]}`); } printed(/× 1 µF = ([\d.]+) s/.exec(s.solution)[1], way, 'one way'); }
    { const s = task('study-39-4-p2'), [f, c] = /a note of (\d+) Hz up by (\d+) cents/.exec(s.question).slice(1).map(Number), right = f * octaves(c / 1200) - f; near(s.expected, right, 0.05, 'answer of the second question'); for (const typed of ['25.8', '25.79 Hz', '26']) assert(takes(s, typed), `the second question refuses ${typed}`);
        for (const [slip, v] of [[/If you got ([\d.]+) Hz, you started from 440 Hz/, right / 2], [/If you got ([\d.]+) Hz, you took 50\/1200/, f * c / 1200]]) { const m = slip.exec(s.solution); assert(m, `the solution lacks ${slip.source}`); printed(m[1], v, 'a slip in the second solution'); assert(!takes(s, m[1]), `the second question accepts ${m[1]}`); } printed(/\) = ([\d.]+) Hz/.exec(s.solution)[1], f + right, 'the higher frequency'); }
    // The choice question: the three strongest tones.
    { const [f, slow] = told(page, /A pure tone has (\d+) Hz\. Its loudness sways (\d+) times a second/), box = html.slice(html.indexOf('Its loudness sways') - 260), right = /data-answer="(\w)"/.exec(box)[1], options = Object.fromEntries([...box.matchAll(/<li data-k="(\w)">([^<]*)</g)].map(m => [m[1], m[2].match(/\d+/g).map(Number)])), strong = Object.entries(inside(f, slow, 1, 1500)).sort((a, b) => b[1] - a[1]).slice(0, 3).map(v => Number(v[0])).sort((a, b) => a - b); assert.deepEqual(options[right], strong, 'the right option'); assert.equal(Object.keys(options).length, 4); }
}

// ---------- The building part ----------
/* On which side A2 begins: both op-amps rest at 0 V, and VK lifts the minus input of A2. */
const begins = kick => Math.sign(0 - kick) * VO;
function out(html) {
    const page = open(html), svg = () => page.svg('m39-4-out-view'), begin = starts(page, 'm39-4-out-w-val', 'm39-4-out-say'), still = ['out-square-volts', 'out-volts', 'out-time', 'out-square', 'out-tri'], fixed = axes(svg(), ...still);
    const T = scale(svg(), 'out-time', 'x'), SQ = scale(svg(), 'out-square-volts', 'y'), TRI = scale(svg(), 'out-volts', 'y'), read = (name, Y) => points(one(svg(), name)).map(([x, y]) => [T(x), Y(y)]), [low, high, step, first] = slider(html, 'm39-4-out-w'); assert.deepEqual([low, high, step, first], [0, 100, 10, 60]);
    assert.equal(begins(0), 0, 'without VK, nothing moves'); assert.equal(begins(1), -VO); const list = run(1e6, 4, 5e-4, VO, FARAD, R1, R2, 0); assert.equal(list[0][2], begins(1), 'A2 begins on the side to which VK sends it');
    assert.deepEqual(['sq', 'tri', 'out'].map(n => plain(svg()).includes(n + ' in V')), [true, true, true], 'the names of the three lines'); assert.deepEqual(['out-square', 'out-tri', 'out-out'].map(n => attr(one(svg(), n), 'stroke')), ['#a78bfa', '#6ee7ff', '#34d399']);
    for (let w = low; w <= high; w += step) {
        page.set('m39-4-out-w', w); const where = `wiper at ${w}%`, tri = read('out-tri', TRI), square = read('out-square', SQ), wiper = read('out-out', TRI), top = Math.max(...list.map(v => v[1])) * w / 100;
        for (let i = 3; i < list.length; i += 23) { const [t, v, o] = list[i]; near(at(tri, t), v, 0.06, `${where}: tri after ${t.toFixed(3)} s`); near(at(wiper, t), v * w / 100, 0.06, `${where}: out after ${t.toFixed(3)} s`); if (list[Math.max(0, i - 12)][2] === o && list[Math.min(list.length - 1, i + 12)][2] === o) near(at(square, t), o, 0.05, `${where}: sq after ${t.toFixed(3)} s`); }
        for (const line of [tri, square, wiper]) near(line.at(-1)[0], 4, 0.01, `${where}: end of a line`);
        const say = page.text('m39-4-out-say'); if (!w) assert.equal(say, 'The wiper is at the grounded end of RP, so out stays at 0 V.');
        else { const m = /^RP passes on (\d+)% of the triangle, so out goes from (−[\d.]+) V to ([\d.]+) V\. A round takes ([\d.]+) s at every place of the wiper\.$/.exec(say); assert(m, say); assert.equal(value(m[1]), w); near(value(m[3]), top, 0.01, `${where}: upper end of out`); near(value(m[2]), -top, 0.01, `${where}: lower end of out`); near(value(m[4]), 1 / rate(1e6), 1e-3, `${where}: a round`); }
        assert.equal(page.text('m39-4-out-w-val'), w + '%'); assert.equal(axes(svg(), ...still), fixed, 'a scale, sq or tri has moved');
    }
    begin();
}
function build(html) {
    const page = open(html), from = html.indexOf('<h3>Build it in Circuit Toy</h3>'), card = html.slice(from, html.indexOf('<h3>Practice</h3>')), table = card.indexOf('<table>'); assert(from > 0 && table > 0);
    assert(card.indexOf('is a free circuit simulator for Windows. You need a PC for this section. On a phone, look at the figure and go on with “Practice”.') > 0 && card.indexOf('is a free circuit simulator') < table, 'the table comes before the word what Circuit Toy is');
    // check-feedback-polarity reads the 400 characters in front of a table.
    assert.match(card.slice(table - 400, table), /A2 works as a comparator\. After the push, its output is always at 15&nbsp;V or &minus;15&nbsp;V\./); assert(run(1e6, 4, 5e-4, VO, FARAD, R1, R2, 0).every(v => Math.abs(v[2]) === VO), 'A2 stops between its two limits'); assert.match(page.words, /15 V and −15 V The output limits of the Op-Amp in Circuit Toy/);
    assert(card.includes('<summary>First time in Circuit Toy? How to begin on Windows</summary>')); assert(card.includes('<strong>W</strong> to wire it to the pin. To see a voltage on the scope, press <strong>P</strong> and click a pin.')); assert(!/<strong>Part<\/strong> row/.test(html)); assert.equal(plain(card).split('with the same n').length, 2, 'the page says twice what a node name does'); assert(card.includes('Points with the same node name are connected.')); { const steps = plain(card.slice(card.indexOf('<ol>'))); assert.match(steps, /Put probes on tri and sq\s?\./); assert.match(steps, /Put a probe on out\s?, too\./); assert.match(steps, /What to watch: V\(out\) while you type other numbers from 0\.1 to 1 for the wiper\. Its height changes, and its rate stays\./); assert(!/V\((?:tri|sq)\)/.test(steps), 'the line repeats the probes of the steps'); }
    // The letters of Circuit Toy: u, m and M. The row of VK and RL need the last two.
    { const m = /Type u for µ, m for milli and M for mega\. So 1 µF is (\S+), 1 ms is (\S+) and 1 MΩ is (\w+)\./.exec(page.words); assert(m, 'the letters to type'); const size = s => Number(s.slice(0, -1)) * { u: 1e-6, m: 1e-3, M: 1e6 }[s.slice(-1)]; assert.deepEqual(m.slice(1).map(size), [FARAD, 1e-3, 1e6]); }
    for (const [cell] of card.slice(table).matchAll(/<(?:td|li)>[\s\S]*?<\/(?:td|li)>/g)) assert.doesNotMatch(plain(cell), /\d,\d/, 'Circuit Toy stops reading a value at the comma: ' + plain(cell));
    assert.match(page.words, /C1 is the capacitor C\. VK is not in the drawing\. It pushes the circuit for 1 ms at the start\. Without VK, both op-amps rest at exactly 0 V and nothing moves\./); assert.match(plain(card), /pulse from 0 to 1 V, width 1 ms/);
    require('../assets/synth-circuits.js'); const shape = global.SynthCircuits.CIRCUITS.lfo, parts = shape.draw(shape.parts({ rate: 0.5, depth: 0.6, lfoC: '1' })).parts, by = id => parts.find(p => p.id === id); for (const id of ['A1', 'A2', 'RL', 'R1', 'R2', 'RP', 'C']) assert(by(id), `the drawing has no ${id}`); assert(!by('VK') && !by('C1'), 'VK or C1 is in the drawing after all');
    // Where the parts lie in the drawing. A larger y lies lower.
    assert.match(page.words, /In the drawing, C lies above A1, R2 above A2, and R1 between them\./); assert(by('C').y < by('A1').y && by('C').x === by('A1').x && by('R2').y < by('A2').y && by('R2').x === by('A2').x && by('R1').x > by('A1').x && by('R1').x < by('A2').x, 'the parts lie elsewhere');
}

// ---------- The buttons of the instrument ----------
/* The two real instruments in a small copy of a page, with the options of the lesson. Every tap that the text names is tapped here. */
function manners(html) {
    const page = open(html), says = (...all) => all.forEach(s => assert(page.words.includes(s), `the lesson does not say: ${s}`)), clean = s => String(s).replace(/[\u00a0\u202f]/g, ' ').trim(), calls = Object.fromEntries([...html.matchAll(/SynthLab\.synth\('(m39-4-\w+)', (\{[^\n]*\})\);/g)].map(m => [m[1], vm.runInNewContext(`(${m[2]})`)]));
    const real = name => { const w = small.start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', calls[name]) }) }), q = s => '#synth ' + s; return { w, v: w.tried.synth, tap: (s, e) => w.click(q(s), e), text: s => clean(w.text(q(s))), there: s => w.$$(q(s)).length, knobs: () => ['rate', 'depth'].map(k => clean(w.$(q(`#synth-${k}`)).closest('.sd-knob').querySelector('output').textContent)), dashes: () => (w.$(q('.sd-links')).innerHTML.match(/V7"/g) || []).length, shut: () => w.$(q('.sd-circuit')).hidden }; };
    const way = '[data-circuit-of="lfo"]', to = goal => `[data-pick="target"][data-value="${goal}"]`, first = real('m39-4-wave'); first.v.set({ rate: 6 });
    // Pitch and Loudness, the dashed line and the picture. Both buttons are there with the circuit open, and no rule of the page hides them there.
    says('While the tune runs, tap “Loudness” and then “Pitch” again.', 'The dashed arrow below the blocks points to what the slow wave moves. It goes away with “Loudness”, because this instrument has no block for the loudness.'); assert.equal(first.shut(), false, 'the circuit is open at the start'); assert.equal(first.v.settings.target, 'pitch'); assert.equal(first.dashes(), 1, 'the dashed line with Pitch'); first.tap(to('loudness')); assert.equal(first.v.settings.target, 'loudness'); assert.equal(first.dashes(), 0, 'the dashed line with Loudness'); first.tap(to('pitch')); assert.equal(first.dashes(), 1); assert.equal((first.w.$('#synth .sd-links').innerHTML.match(/class="sd-tip"/g) || []).length, 1, 'the dashed line has no tip'); assert.equal(first.there('[data-block="envelope"]'), 0, 'the first instrument has a block for the loudness');
    const css = fs.readFileSync(path.join(ROOT, 'assets/styles.css'), 'utf8'); for (const [, rule, body] of css.matchAll(/([^{}]*\[data-circuit\][^{}]*)\{([^{}]*)\}/g)) if (/display:\s*none/.test(body)) for (const one of rule.split(',')) assert.doesNotMatch(one.trim(), /\.sd-pick(?:\s+button)?$/, 'a rule hides the choice while the circuit is open');
    says('Listen, and watch the wave in the picture. With “Loudness”, it gets taller and smaller. With “Pitch”, it keeps its height.'); { const text = fs.readFileSync(path.join(ROOT, 'assets/synth-lab.js'), 'utf8'); for (const [node, goal] of [['toPitch', 'pitch'], ['toLoudness', 'loudness'], ['tremble', 'loudness']]) assert(new RegExp(`aim\\(${node}\\.gain, [^;]*lfo\\('${goal}'\\)\\)`).test(text), `${node} follows something else`); }
    // What the two knobs show with the circuit and with the keyboard, and the button that leads back and forth.
    { const [ohm, share] = first.knobs(); assert.equal(first.text(way), 'Keys'); first.tap(way); assert.deepEqual([first.text(way), first.shut()], ['Circuit', true]); const [hz, sway] = first.knobs(); says(`While it is open, each knob shows the value of its part, ${ohm} for Rate and ${share} for Depth. Otherwise, the knobs show ${hz} and ${sway}.`, 'Then tap “Keys” next to the words Slow wave. The keyboard takes the place of the circuit.', 'The same button is now called “Circuit” and brings the circuit back.'); assert(first.text('[data-panel="lfo"]').startsWith('Slow wave')); first.tap(way); assert.deepEqual([first.text(way), first.shut()], ['Keys', false]); }
    // A key moves the tune while it plays. After Stop it holds a note.
    says('Tap Stop first. While the tune plays, a key only moves the tune up or down.'); { const lit = () => first.w.$$('#synth [data-key]').filter(k => k.hasAttribute('data-down')).map(k => Number(k.dataset.key)); first.tap('[data-do="play"]'); first.tap('[data-key="5"]', { detail: 0 }); assert.equal(first.v.settings.root, 5); assert(lit().length && lit().every(k => k === 5), 'the tune has not moved'); first.tap('[data-do="stop"]'); assert.deepEqual(lit(), []); }
    // C below the drawing. The rates come from the line above it. Rate and Depth keep their places.
    says('Choose 10 µF for the capacitor C.', 'If you see the keyboard, tap “Circuit”. Choose “Loudness” and 0.1 µF, and turn Rate and Depth all the way up.', 'Go back to 1 µF and compare.'); { const place = first.w.$('#synth .sd-circuit').innerHTML; assert(place.indexOf('sd-draw') >= 0 && place.indexOf('sd-draw') < place.indexOf('data-pick="lfoC"'), 'the choice of C stands above the drawing'); const hz = () => Number(/= ([\d.]+) Hz$/.exec(first.text('.sd-sum'))[1]); first.w.$('#synth-rate').focus(); first.tap('[data-pick="lfoC"][data-value="10"]'); near(hz(), 0.6, 0.002, 'the slow wave with 10 µF'); first.tap(to('loudness')); first.tap('[data-pick="lfoC"][data-value="0.1"]'); first.v.set({ rate: 12, depth: 1 }); near(hz(), 120, 0.7, 'the fastest slow wave'); assert.equal(first.shut(), false, 'Loudness and 0.1 µF are there together'); }
    // The complete instrument: a ready sound makes no sound by itself, and the vibrato for Slow pad.
    const all = real('m39-4-all'), sound = name => all.w.$$('#synth [data-preset]').findIndex(b => clean(b.textContent) === name); says('Tap one, then tap Play. To hear one long note, tap Stop, then “Keys”, and hold a key down.', 'Tap it, then tap Slow wave and choose “Pitch”. This also switches the slow wave on. The dashed arrow from Slow wave now ends at Oscillator.', 'tap Oscillator and turn Second voice down to “off”');
    all.tap(`[data-preset="${sound('Slow pad')}"]`); assert.equal(all.w.$('#synth [data-do="stop"]').disabled, true, 'a ready sound plays by itself'); assert.equal(all.w.$$('#synth [data-circuit-of]').filter(b => clean(b.textContent) === 'Keys').length, 1, 'there is more than one button Keys'); assert.equal(all.v.settings.lfo, false); const before = all.dashes(); all.tap('[data-block="lfo"]'); all.tap(to('pitch')); assert.deepEqual([all.v.settings.lfo, all.v.settings.target], [true, 'pitch'], 'Pitch does not switch the slow wave on'); assert.equal(all.dashes(), before + 1, 'the dashed line of the vibrato'); assert.equal(all.knobs()[1], '60%'); assert.match(all.knobs()[0], /Ω$/); all.tap(way); assert.match(all.knobs()[0], /Hz$/); assert.equal(all.knobs()[1], '±30 cents');
    // What the instrument leaves out, and what its own folds say about it.
    says('Each circuit has its own list. Open the circuit and tap “What this circuit leaves out”.', 'The slow wave has only one shape here, the triangle.'); assert(first.w.$('#synth .sd-circuit').innerHTML.includes('<summary>What this circuit leaves out</summary>'), 'the instrument calls its list otherwise');
    // What the slow wave moves. Three gains hang on it, and none of them belongs to the envelope. The loudness has an amplifier of its own, and the drawing of the first amplifier says so too. The arrow points to Envelope all the same.
    says('In both, a slow wave makes a tone sway several times a second.', 'The slow wave moves the pitch, the filter or the loudness.', 'A second amplifier makes the loudness sway, and it is not drawn either. That amplifier gets a steady voltage on top of the slow wave, so the tone never goes silent.', 'With “Loudness”, the dashed arrow ends at Envelope, but the slow wave does not change the envelope.');
    { const text = fs.readFileSync(path.join(ROOT, 'assets/synth-lab.js'), 'utf8'), to = new Set([...text.matchAll(/\bslow\.connect\((\w+)\)/g)].map(m => m[1])); assert.deepEqual([...to].sort(), ['toFilter', 'toLoudness', 'toPitch'], 'the slow wave moves something else'); assert.deepEqual([...text.matchAll(/\btoLoudness\.connect\((\w+)\.gain\)/g)].map(m => m[1]), ['tremble'], 'the loudness sways elsewhere'); assert.match(text, /chain\(sum, vca, load, tremble, out\); level\.connect\(vca\.gain\)/, 'the envelope and the slow wave share an amplifier'); assert.match(text, /\{ pitch: 'oscillator', filter: 'filter', loudness: 'envelope' \}\[set\.target\]/, 'the arrow for the loudness ends elsewhere');
        const least = 1 - Number(/DIP = ([\d.]+);/.exec(text)[1]); assert(least > 0, 'the tone goes silent after all'); const list = all.w.box.SynthCircuits.CIRCUITS.amplifier.leaves; assert(list.includes('The slow wave moves the loudness in a second amplifier that is not drawn. There, a steady voltage keeps the tone from going silent.'), 'the instrument says something else about the second amplifier'); } for (const g of ['oscillator', 'filter', 'envelope', 'lfo']) assert(all.w.box.SynthCircuits.CIRCUITS[g].leaves, `the circuit ${g} does not say what it leaves out`); assert.equal(all.there('[data-panel="lfo"] .sd-knob'), 2, 'the slow wave has more knobs');
}

// ---------- What the sources say ----------
/* Read on 2026-12-29. Timmers and Desain (2000) let five musicians play. The 5.5 to 8 Hz stand in the introduction, which takes them from Seashore, Sundberg and Meyer. TDK allows 1.5 V in the wrong direction for less than a second. */
function sources(html) {
    const page = open(html), [low, high] = told(page, /A paper about vibrato gives ([\d.]+) to ([\d.]+) Hz, quoted from older books and papers\./); assert.deepEqual([low, high], [5.5, 8]); assert.doesNotMatch(page.words, /\breviews?\b/i, 'the experiment is called a review'); assert.doesNotMatch(page.words, /\brough\b/i, 'the lesson says from which rate on the sound gets rough, and no source says that of a tremolo');
    assert.deepEqual(told(page, /The introduction quotes ([\d.]+) to ([\d.]+) Hz from older works/), [low, high]); assert.deepEqual(told(page, /([\d.]+) to ([\d.]+) Hz for vibrato Timmers and Desain, introduction\. They name Seashore \(1938\), Sundberg \(1987\) and Meyer \(1992\) as their sources\. We have not read these three\./), [low, high]); const [ours] = told(page, /We take (\d+) Hz\./); assert(ours >= low && ours <= high, 'our rate lies outside the range');
    // The voltage across C1 is the triangle, because A1 holds the other side at 0 V. It changes its direction twice in a round and is far above what an ordinary electrolytic capacitor takes.
    assert.match(html, /<\/table>\s*<\/div>\s*<p>If you build this with real parts, take a film capacitor or a bipolar electrolytic capacitor for C1\. The voltage across C1 changes its direction twice in every round\./, 'nothing below the table says which capacitor to take for C1');
    const list = run(1e6, 10, 1e-3).map(v => v[1]), turns = list.filter((v, i) => i && v * list[i - 1] < 0).length; assert.equal(turns, 10, 'C1 changes its direction twice in each of five rounds'); const [allowed, gets] = told(page, /Page 8 allows ([\d.]+) V for less than a second, but not repeatedly\. C1 gets ([\d.]+) V/); near(gets, Math.max(...list), 0.02, 'voltage across C1'); assert.equal(allowed, 1.5); assert(gets > allowed);
}

// ---------- The marked numbers, and the instrument ----------
function marks(html) {
    const all = promises.find(html), page = open(html); assert.equal(all.length, (html.match(/\bdata-promise=/g) || []).length, 'a marked number cannot be read'); assert.deepEqual(all.map(p => p.kind).sort(), ['attack', 'depth', 'depth', 'dip', 'rate', 'rate', 'rate', 'release'], 'other numbers are marked');
    require('../assets/synth-circuits.js'); const Circuits = global.SynthCircuits || require('../assets/synth-circuits.js'), { SYNTH, READY, sounds, real, start } = require('../assets/synth-lab.js').engine;
    for (const { kind, at: where, text } of all) {
        const { goal } = promises.read(kind, where, text), set = Object.fromEntries(where.split(',').map(s => s.split(':')).map(([k, v]) => [k, Number(v)]));
        // The knob Rate sets RL for 1 µF. Another capacitor keeps this RL.
        if (kind === 'rate') near(goal, rate(1 / (2 * set.rate * 1e-6), (set.lfoC || 1) * 1e-6), 0.003 * goal, `${text} (${where})`);
        else if (kind === 'depth') near(goal, 50 * set.depth, 1e-9, `${text} (${where})`); else if (kind === 'dip') near(goal, -20 * Math.log(1 - 0.8 * set.depth) / Math.LN10, 0.05, `${text} (${where})`); else near(goal, 1000 * set[kind], 1e-9, `${text} (${where})`);
    }
    // What the text says about the knobs and the ready sounds, against the instrument itself.
    const knobs = SYNTH.lfo.knobs, end = k => k.value(k.steps); near(end(knobs.rate), 12, 1e-9, 'the end of Rate'); near(real({ ...start.synth, rate: 12, lfoC: '0.1' }).rate, 120, 0.7, 'the fastest slow wave'); assert.deepEqual([0.6, 1].map(v => knobs.depth.show(v, { target: 'pitch' })), ['±30 cents', '±50 cents']); assert.equal(knobs.depth.show(1, { target: 'loudness' }), '80%'); assert.deepEqual(SYNTH.lfo.pick.from.map(v => v[1]), ['Pitch', 'Filter', 'Loudness']);
    { const [mark, deep, c] = told(page, /Turn Rate up to about 6 Hz\. With the circuit open, the knob shows this as about (\d+) kΩ\. Depth is at (\d+)% from the start, which is (\d+) cents/), stops = Array.from({ length: knobs.rate.steps + 1 }, (_, p) => 1 / (2 * knobs.rate.value(p) * 1e-6) / 1000); near(rate(mark * 1000), 6, 0.05, 'the rate of the vibrato for Slow pad'); assert(stops.some(k => Math.abs(k - mark) < 3), 'the knob Rate has no stop near this resistance'); near(deep, 100 * start.synth.depth, 1e-9, 'Depth at the start'); near(c, 50 * start.synth.depth, 1e-9, 'its cents'); }
    if (Circuits.CIRCUITS) assert.deepEqual(Circuits.CIRCUITS.lfo.picks.lfoC[1].map(v => v[1].replace(/\s/g, ' ')), ['0.1 µF', '1 µF', '10 µF']);
    assert.deepEqual(sounds('synth', { oscillator: SYNTH.oscillator, lfo: SYNTH.lfo }), [], 'the first instrument offers a ready sound'); assert.deepEqual([...html.matchAll(/<li><strong>([A-Z][a-z ]+)\.<\/strong>/g)].map(m => m[1]), READY.synth.map(s => s.name), 'the ready sounds of the text'); assert.match(page.words, /The instrument has four ready sounds at the top\./); assert.equal(READY.synth.length, 4);
    // What a tap on a ready sound sets: its knobs stand on their steps, and the parts behind them have three digits. The key stays as it was.
    const ready = name => real({ ...start.synth, ...sounds('synth').find(s => s.name === name).set }), siren = ready('Siren'), [, low, high, s] = /between ([\d,]+) and ([\d,]+) Hz\. One round takes ([\d.]+) s/.exec(page.words) || assert.fail('the lesson does not say what the siren does'); printed(low, siren.cutoff * octaves(-2 * siren.depth), 'lowest cutoff of the siren'); printed(high, siren.cutoff * octaves(2 * siren.depth), 'highest cutoff of the siren'); assert.equal(s, String(Number((1 / siren.rate).toPrecision(3))), 'a round of the siren'); assert(siren.lfo && siren.target === 'filter' && siren.resonance / end(SYNTH.filter.knobs.resonance) > 0.95 && siren.resonance < 3.9);
    near(ready('Bass').octave, -1, 1e-3, 'the octave of Bass'); assert(ready('Bass').sweep > 0 && ready('Bass').envelope); assert.match(page.words, /opens the filter at the start of each note and then closes it most of the way\./); assert(ready('Bass').sustain > 0 && ready('Bass').sustain < 0.5, 'how far the filter of Bass closes'); assert.equal(ready('Pluck').sustain, 0); assert.equal(start.synth.wave, 'saw');
    const pad = ready('Slow pad'); for (const kind of ['attack', 'release']) { const { text, at } = all.find(p => p.kind === kind); assert.equal(text, SYNTH.envelope.knobs[kind].show(pad[kind]).replace(/\s/g, ' '), `${kind} of Slow pad: the page and the knob differ`); assert.equal(at, `${kind}:${pad[kind]},on:m39-4-all`, `${kind} of Slow pad: the setting of the mark`); }
    { const [apart] = told(page, /Slow pad has two voices that lie (\d+) cents apart/), voice = SYNTH.oscillator.knobs.detune; near(apart, pad.detune, 0.1, 'the two voices of Slow pad'); assert.deepEqual([voice.label, voice.show(0)], ['Second voice', 'off']); assert(!pad.lfo && pad.depth === start.synth.depth, 'Depth after a tap on Slow pad'); }
    assert.match(html, /SynthLab\.synth\('m39-4-wave', \{ blocks: \['oscillator', 'lfo'\], open: 'lfo', circuit: true, start: \{ lfo: true, target: 'pitch', detune: 0, tempo: 60 \} \}\);\n\s*first\.set\(\{ rate: 6 \}\);/); assert.match(html, /SynthLab\.synth\('m39-4-all', \{ circuit: true \}\);/); assert.equal(start.synth.depth, 0.6, 'the depth at the start');
}

const PARTS = { two, turn, ends, sway, fast, out, words, build, sources, manners, marks };
const PLANTS = [
    ['two', 'the pitch of the vibrato is lowest at the top of the slow wave', 'Math.pow(2, d * triangle(', 'Math.pow(2, -d * triangle('],
    ['two', 'the vibrato sways in height too', 'rows.vibrato - TALL * Math.sin', 'rows.vibrato - TALL * (0.7 + 0.3 * s) * Math.sin'],
    ['two', 'the tremolo goes down to 60% only', 'DIP / 2 * d + DIP / 2 * d * s', 'DIP / 4 * d + DIP / 4 * d * s'],
    ['two', 'the dashed lines stand at the feet of the slow wave', 'of [1 / 24, 5 / 24]', 'of [3 / 24, 7 / 24]'],
    ['turn', 'the triangle is twice as fast', 'way = kilo / 1000 * MICRO', 'way = kilo / 2000 * MICRO'],
    ['turn', 'the triangle rises while A2 is high', 'high = up ? -VO : VO; tri.push([X(t), TRI(from)], [X(end), TRI(from - high *', 'high = up ? VO : -VO; tri.push([X(t), TRI(from)], [X(end), TRI(from + high *'],
    ['turn', 'the time axis follows RL', 'VO = 15, MICRO = 1, SPAN = 4,', "VO = 15, MICRO = 1; let SPAN = 4; slider.addEventListener('input', () => { SPAN = 8; }); const"],
    ['ends', 'R1 and R2 the wrong way around, right only at 10 kΩ', 'end = VO * r1 / R2, stuck', 'end = VO * START * START / r1 / R2, stuck'],
    ['ends', 'the rate stays, as in the formula for R2 = 2 · R1', 'round = 4 * end / VO,', 'round = 2,'],
    ['ends', 'every way takes 1 s, so the lines get steeper', 'Math.abs(goal - v) / VO); v += (up ? VO : -VO) * (stop - t);', 'Math.abs(goal - v) / end / 2); v += (up ? 2 * end : -2 * end) * (stop - t);'],
    ['ends', 'A1 goes on to 16.5 V', 'up ? Math.min(end, VO) : -end', 'up ? end : -end'],
    ['ends', 'the dashed start follows the slider', 'waves(VO * START / R2).tri', 'waves(end).tri'],
    ['ends', 'the lines of A2 stay at 7.5 V', 'for (const v of [end, -end])', 'for (const v of [7.5, -7.5])'],
    ['ends', 'the output of A2 is high while the triangle rises', 'square.push([X(t), SQ(up ? -VO : VO)]);\n                if', 'square.push([X(t), SQ(up ? VO : -VO)]);\n                if'],
    ['ends', 'a smaller R1 makes the slow wave slower', 'so the slow wave gets faster. This formula', 'so the slow wave gets slower. This formula'],
    ['sway', 'after the converter, the cents stay the same', '1200 * Math.log2((f + SAME) / f)', '1200 * Math.log2((f + rise(f)) / f)'],
    ['sway', 'the names of the notes are one octave off', '(4 + Math.floor((k + 9) / 12))', '(5 + Math.floor((k + 9) / 12))'],
    ['sway', 'the dots stand on the wrong line', "[CENTS(cents(f)), K.violet, 'after']", "[CENTS(SWAY), K.violet, 'after']"],
    ['fast', 'the new tones have twice their height', 'Math.pow(Math.PI * n, 2) / 2', 'Math.pow(Math.PI * n, 2)'],
    ['fast', 'only the upper tone is there', 'of [Math.abs(TONE - n * rate), TONE + n * rate]', 'of [TONE + n * rate]'],
    ['fast', 'the height never falls below 40%', '60 + 40 * triangle(u)', '70 + 30 * triangle(u)'],
    ['words', 'the example forgets that a round has two ways', '1 ÷ (2 × 6 Hz × 1 µF) = 83.3 kΩ', '1 ÷ (2 × 6 Hz × 1 µF) = 167 kΩ'],
    ['words', 'the same hertz down as up', 'has 432.44 Hz, which is 7.56 Hz lower', 'has 432.31 Hz, which is 7.69 Hz lower'],
    ['words', 'the first question counts one way', 'expected: 2.27,', 'expected: 4.55,'],
    ['words', 'the second question takes an octave as 1,200 equal steps in hertz', 'expected: 25.8,', 'expected: 36.7,'],
    ['words', 'another option counts as right', 'data-kind="choose" data-answer="b"', 'data-kind="choose" data-answer="a"'],
    ['words', 'a wrong number for the low note', '110 Hz rises by 117 cents', '110 Hz rises by 107 cents'],
    ['words', 'a loss of 14 dB that leaves 80%', 'so only 20% is left', 'so only 80% is left'],
    ['marks', 'ten times the capacitor makes ten times the rate', '>0.6 Hz<', '>60 Hz<'],
    ['marks', 'a wrong depth on the lowest key', 'data-at="depth:0.6,key:0">30 cents<', 'data-at="depth:0.6,key:0">50 cents<'],
    ['words', 'the formula has R1 and R2 the wrong way around', '\\frac{R_2}{4 \\cdot R_1', '\\frac{R_1}{4 \\cdot R_2'],
    ['words', 'the short formula stands there without its condition', 'All three formulas hold only because R2 is twice as large as R1.', ''],
    ['words', 'A2 switches where the trigger of Lesson 2-4 does', 'reaches −7.5 V or 7.5 V', 'reaches −5 V or 5 V'],
    ['words', 'the slow wave goes into the converter as it is', 'That is 180 times less', 'That is 18 times less'],
    ['words', 'three tones make the whole tremolo', 'The height of their sum goes from 28% to 92%', 'The height of their sum goes from 20% to 100%'],
    ['words', 'the sidebands of a sine wave', '40% × 0.81 ÷ 2 = 16%', '40% × 1.00 ÷ 2 = 20%'],
    ['words', 'the index is taken from the top', 'a modulation index of 40 ÷ 60 = 0.67', 'a modulation index of 80 ÷ 100 = 0.80'],
    ['sources', 'a sentence about hearing without a source', 'The faster the slow wave, the farther away they lie.', 'Above about 20 Hz, the sound gets rough.'],
    ['words', 'the sidebands of a slow tremolo lie elsewhere', 'the strongest sidebands lie only 6 Hz away', 'the strongest sidebands lie only 12 Hz away'],
    ['sources', 'an experiment is called a review', 'A paper about vibrato gives 5.5 to 8 Hz, quoted from older books and papers.', 'A review of older studies gives 5.5 to 8 Hz for vibrato.'],
    ['sources', 'the quoted range becomes a result', '5.5 to 8 Hz, quoted from older books and papers.', '5.5 to 8 Hz. All five musicians played in this range.'],
    ['sources', 'an ordinary capacitor for C1', 'take a film capacitor or a bipolar electrolytic capacitor for C1', 'take an electrolytic capacitor for C1'],
    ['marks', 'the siren as it was planned, not as the button sets it', 'between 462 and 1,846 Hz. One round takes 1.96 s', 'between 450 and 1,800 Hz. One round takes 2 s'],
    ['marks', 'the release of Slow pad as it was planned', 'data-at="release:1.93,on:m39-4-all">1.93 s<', 'data-at="release:2,on:m39-4-all">2 s<'],
    ['marks', 'one round of the siren as it was planned', 'One round takes 1.96 s', 'One round takes 2 s'],
    ['marks', 'a siren over one octave', 'between 462 and 1,846 Hz', 'between 600 and 1,200 Hz'],
    ['two', 'the green lines have no name', 'green: its highest points', ''],
    ['turn', 'the text names another start than the figure has', 'The figure starts with 1 MΩ and not', 'The figure starts with 2 MΩ and not'],
    ['sway', 'the lines are named the wrong way around', 'added before the converter', 'added after the current'],
    ['sway', 'the violet curve runs through its name', "A.text(238, 75, 'the converter'", "A.text(148, 75, 'the converter'"],
    ['sway', 'the yellow line runs through the name of the lower chart', 'A.line(X(k), CENTS(120), X(k), CENTS(0) + 6,', 'A.line(X(k), CENTS(120), X(k), HERTZ(16),'],
    ['fast', 'a tone below 1% is drawn', 'if (side(n) >= 1) for', 'if (side(n) >= 0.5) for'],
    ['fast', 'a tone of 1.8% is missing', 'if (side(n) >= 1) for', 'if (side(n) >= 3) for'],
    ['fast', 'the colors of the text are the wrong way around', 'blue for 440 Hz and yellow for the new ones', 'yellow for 440 Hz and blue for the new ones'],
    ['words', 'the ratio of the fold belongs to 30 cents', 'The ratio is 1.0699', 'The ratio is 1.0175'],
    ['words', 'the two places name other switching voltages', 'So the output of A1 is at −7.5 V.', 'So the output of A1 is at −5 V.'],
    ['out', 'A2 begins high, so VK pushes the wrong way', "SQ(i % 2 ? VO : -VO)], [X(t), SQ(i % 2 ? VO : -VO)]", "SQ(i % 2 ? -VO : VO)], [X(t), SQ(i % 2 ? -VO : VO)]"],
    ['out', 'out gets the rest of the triangle', 'share = percent / 100, high', 'share = 1 - percent / 100, high'],
    ['out', 'the wiper changes the rate', '[X(t), TRI(share * v)]', '[X(t * Math.max(0.5, share)), TRI(share * v)]'],
    ['out', 'the wiper changes tri too', 'A.poly(turns.map(([t, v]) => [X(t), TRI(v)])', 'A.poly(turns.map(([t, v]) => [X(t), TRI((0.4 + share) * v)])'],
    ['out', 'the sentence gives the height of tri', 'high = three(END * share)', 'high = three(END)'],
    ['build', 'nobody calls A2 a comparator', 'A2 works as a comparator.', 'A2 works as an amplifier.'],
    ['build', 'a small m for mega', 'is 1M.</p>', 'is 1m.</p>'],
    ['build', 'a comma in a value', '1&nbsp;M&Omega;</td>', '1,000&nbsp;k&Omega;</td>'],
    ['build', 'the reader looks for VK in the drawing', 'VK is not in the drawing.', 'VK is in the drawing.'],
    ['build', 'the parts lie elsewhere', 'C lies above A1, R2 above A2', 'C lies below A1, R2 below A2'],
    ['build', 'nobody says how to get a voltage onto the scope', ' To see a voltage on the scope, press <strong>P</strong> and click a pin.', ''],
    ['manners', 'the units of the two views are mixed up', '83.3 kΩ for Rate and 60% for Depth', '6 Hz for Rate and 30 cents for Depth'],
    ['manners', 'a key holds a note while the tune plays', 'While the tune plays, a key only moves the tune up or down.', 'While the tune plays, a key holds one long note.'],
    ['manners', 'the dashed line goes to the loudness', 'It goes away with “Loudness”, because this instrument has no block for the loudness.', 'With “Loudness”, it leads to the envelope.'],
    ['manners', 'the pitch changes the height of the wave', 'With “Pitch”, it keeps its height', 'With “Pitch”, it changes its height'],
    ['manners', 'the first instrument gets an envelope', "blocks: ['oscillator', 'lfo']", "blocks: ['oscillator', 'envelope', 'lfo']"],
    // From the language review: the old sentences that were wrong, and the new numbers.
    ['manners', 'the slow wave moves the envelope', 'The slow wave moves the pitch, the filter or the loudness.', 'The slow wave moves one of the three.'],
    ['sway', 'both ways agree at another note', 'We chose the wave after the converter so that both places give the same rise at 440 Hz.', 'We chose the wave after the converter so that both places give the same rise at 220 Hz.'],
    ['manners', 'the tone goes up and down in tremolo too', 'a slow wave makes a tone sway several times', 'a slow wave moves a tone up and down several times'],
    ['two', 'the slow wave is the first row, and the text forgets it', 'In the middle row, the slow wave moves the pitch. In the bottom row,', 'In the first row, the slow wave moves the pitch. In the second row,'],
    ['two', 'the two lower rows change their places', 'vibrato: 108, tremolo: 190', 'vibrato: 190, tremolo: 108'],
    ['two', 'at 0%, the tremolo is still lower', 'const percent = Number(slider.value), d = percent / 100, slow', 'const percent = Number(slider.value), d = Math.max(0.04, percent / 100), slow'],
    ['manners', 'the second amplifier sounds as if it were drawn', 'A second amplifier makes the loudness sway, and it is not drawn either.', 'A second amplifier sways the loudness.'],
    ['manners', 'the fold has another name', 'tap “What this circuit leaves out”', 'tap “Simplified”'],
    ['words', 'the depth counted from the middle is the same', 'and they call the same tremolo 67%', 'and they call the same tremolo 80%'],
    ['build', 'the page says twice what a node name does', 'type its node name from the table.', 'type its node name from the table. Pins with the same name are connected.'],
    ['build', 'the line after the steps repeats the probes', '<span class="mono">V(out)</span> while you type', '<span class="mono">V(tri)</span>, <span class="mono">V(sq)</span> and <span class="mono">V(out)</span> while you type'],
    ['build', 'A2 rests at 0 V and is always at 15 V, in two sentences side by side', 'After the push, its output is always at', 'Its output is always at'],
    ['words', 'each volt doubles the voltage', 'turns this voltage into the current, which doubles with each volt', 'turns this voltage into the current, which rises by the same amount with each volt'],
    ['marks', 'a ready sound that is not offered', '<li><strong>Pluck.</strong>', '<li><strong>Organ.</strong>'],
];
/* Changes of the instrument. The text of the lesson is then wrong and has to be noticed. */
const CHANGES = [['Siren', 'cutoff', 600], ['Siren', 'rate', 0.7], ['Slow pad', 'release', 3], ['Slow pad', 'detune', 20], ['Bass', 'sustain', 0.8]];
if (require.main === module) {
    for (const part of Object.values(PARTS)) part(HTML);
    for (const [name, knob, other] of CHANGES) {
        const { set } = require('../assets/synth-lab.js').engine.READY.synth.find(s => s.name === name), was = set[knob]; assert(was !== undefined && was !== other, `${name} has no ${knob} to change`); set[knob] = other;
        try { assert.throws(() => marks(HTML), e => e.code === 'ERR_ASSERTION', `not noticed: ${name} with another ${knob}`); } finally { set[knob] = was; }
    }
    marks(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](HTML.replaceAll(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 39-4: two drawn tones at 21 depths, both op-amps with 19 values of RL and 7 of R1, 37 notes before and after the converter, the tones of 20 rates, three voltages for 11 places of the wiper, the building part, the buttons of the instrument, the examples, three answers and ${promises.find(HTML).length} marked numbers. ${PLANTS.length} planted mistakes and ${CHANGES.length} changes of the instrument are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser(place = {}) { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-4',
    labs: [['m39-4-two', ['view'], [], [['d', 0], ['d', 50], ['d', 100]]], ['m39-4-turn', ['view'], [], [['r', 100], ['r', 350], ['r', 1000]]], ['m39-4-ends', ['view'], [], [['r', 4], ['r', 19], ['r', 22]]], ['m39-4-sway', ['view'], [], [['k', -24], ['k', -23], ['k', 12]]], ['m39-4-fast', ['view'], [], [['f', 60], ['f', 120]]], ['m39-4-out', ['view'], [], [['w', 0], ['w', 10], ['w', 100]]]],
    plants: [
        ['the sentence below the two tones is pushed out of the window', '<div class="ga-step-text lc-say" aria-live="polite" id="m39-4-two-say">', '<div class="ga-step-text lc-say" style="margin-top:400px" aria-live="polite" id="m39-4-two-say">', 'out of view'],
        ['the picture of the op-amps gets higher when RL changes', "el('m39-4-turn-say').textContent = say;", "el('m39-4-turn-say').textContent = say; el('m39-4-turn-view').style.paddingTop = kilo < 1000 ? '30px' : '';", 'the height jumps']
    ], ...place
}); }
module.exports = { browser };

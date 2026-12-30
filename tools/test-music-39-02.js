#!/usr/bin/env node
'use strict';

// Lesson 39-2: the filter of a synthesizer.
//
// The test knows the parts of the circuit and the 19.2/V of the data sheet. It works everything else out in a second way:
//   voice   the options of the instrument in the lesson. Its parts have to give the numbers of the text, and every promise has to be readable.
//   bars    a sawtooth runs through four stages over time, step by step, until it has settled. The drawn wave has to lie on it. A sum over
//           one period gives each harmonic, and each drawn bar has to end there, at every position of the slider.
//   stage   the circuit is read back from the drawing, with its values. The jump is integrated over time. The drawn curve, the current
//           into C and the cutoff have to agree with it. The parts have to be those of the table for Circuit Toy.
//   four    one tone runs through the four stages over time. Height and delay of each row come from the settled waves.
//   peak    four equations with complex numbers for the loop, solved at each drawn point, for all 101 positions of the knob.
//   words   every number of the text that comes from a calculation, the table, and the practice questions.
//   real    what a real OTA changes. Its current follows tanh and not a straight line. The four stages run over time with both curves.
//   bench   what the page says about the instrument: its buttons, its knobs, its drawing and its right chart, read from the instrument itself.
//   back    the row with RQ: the output goes back through RQ to the box that subtracts.
//   build   the drawing beside the building table has the connections of the table, no value to type holds a comma, and the steps give the printed numbers.
//
//   --why       prints with which words each planted mistake is refused.
//   --browser   tools/lab-tour.js uses each lab in two windows. Picture, control and sentence are in view together, and no height jumps.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), { netsOf, partsOf } = require('./drawn-circuit'), promises = require('./fixtures/music-promises'), { start } = require('./fixtures/small-page');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-02.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const PI = Math.PI, SLOPE = 19.2, DIVIDER = 101, C = 1e-9, TONE = 110, CUT = 440;     // LM13700, page 15: gm is 19.2 times the control current at 25 degrees
const dB = v => 20 * Math.log10(v), digits = (v, n = 3) => Number(v.toPrecision(n)), memory = new Map(), once = (key, f) => { if (!memory.has(key)) memory.set(key, f()); return memory.get(key); };
/* Four equal stages after each other, over time. The input is a function of the period. Returns the last period, N + 1 values for each stage, once everything has settled. */
function run(input, hz, cutoff, N) {
    const T = 1 / hz, h = T / N, w = 2 * PI * cutoff, periods = Math.ceil(30 / w / T) + 2; let v = [0, 0, 0, 0], out;
    const slope = (u, v) => [w * (u - v[0]), w * (v[0] - v[1]), w * (v[1] - v[2]), w * (v[2] - v[3])], add = (v, k, s) => v.map((x, i) => x + s * k[i]);
    for (let p = 0; p < periods; p++) {
        out = [v];
        for (let n = 0; n < N; n++) { const a = input(n / N), b = input((n + 0.5) / N), c = input((n + 1) / N), k1 = slope(a, v), k2 = slope(b, add(v, k1, h / 2)), k3 = slope(b, add(v, k2, h / 2)), k4 = slope(c, add(v, k3, h)); v = v.map((x, i) => x + h / 6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i])); out.push(v); }
    }
    return out;
}
const sawtooth = part => 2 * part - 1;
/* The same four stages with feedback. Each OTA puts out I x tanh(19.2/V x v), or gm x v if it is not bent. Returns the last period and the highest voltage at the first OTA in mV. */
function looped(height, r, bent, N = 4000, periods = 200) {
    const w = 2 * PI * CUT, k = DIVIDER / SLOPE, h = 1 / TONE / N, g = e => w * (bent ? k * Math.tanh(e / k) : e), out = []; let a = 0, b = 0, c = 0, d = 0, top = 0;
    for (let n = 0; n < periods * N; n++) {
        const i = n % N, u = height * sawtooth(i / N), m = height * sawtooth((i + 0.5) / N); if (n >= (periods - 1) * N) { out.push(d); top = Math.max(top, Math.abs(u - a - r * d) / DIVIDER * 1000); }
        const A = a + h / 2 * g(u - a - r * d), B = b + h / 2 * g(a - b), C = c + h / 2 * g(b - c), D = d + h / 2 * g(c - d); a += h * g(m - A - r * D); b += h * g(A - B); c += h * g(B - C); d += h * g(C - D);
    }
    return { wave: [...out, out[0]], top };
}
/* The height of harmonic n in one settled period. */
function harmonic(wave, n) { const N = wave.length - 1; let a = 0, b = 0; for (let i = 0; i < N; i++) { const p = 2 * PI * n * i / N; a += wave[i] * Math.cos(p); b += wave[i] * Math.sin(p); } return Math.hypot(a, b) * 2 / N; }
/* Four equations for the four outputs: (1 + jx) v1 + r v4 = 1, and (1 + jx) v2 = v1 and so on. Solved by elimination. Returns the last one. */
function loop(x, r) {
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1]], over = (a, b) => { const n = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / n, (a[1] * b[0] - a[0] * b[1]) / n]; };
    const M = [0, 1, 2, 3].map(i => [0, 1, 2, 3, 4].map(k => k === i ? [1, x] : i === 0 && k === 3 ? [r, 0] : i > 0 && k === i - 1 ? [-1, 0] : i === 0 && k === 4 ? [1, 0] : [0, 0]));
    for (let i = 0; i < 4; i++) for (let row = 0; row < 4; row++) if (row !== i) { const f = over(M[row][i], M[i][i]); M[row] = M[row].map((v, k) => sub(v, mul(f, M[i][k]))); }
    return Math.hypot(...over(M[3][4], M[3][3]));
}
/* The highest point of the loop, by looking closer and closer. */
function summit(r) { let from = 0.02, to = 1.2, best = 0.02; for (let turn = 0; turn < 8; turn++) { const step = (to - from) / 200; let top = -1; for (let i = 0; i <= 200; i++) { const x = from + i * step, v = loop(x, r); if (v > top) { top = v; best = x; } } from = Math.max(0.02, best - 2 * step); to = best + 2 * step; } return best; }

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&micro;/g, 'µ').replace(/&Omega;/g, 'Ω').replace(/&minus;/g, '−').replace(/&deg;/g, '°').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,?])(?= |$)/g, '$1').trim(), value = s => Number(s.replace('−', '-').replace(/[,%]/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0]; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side, read = value) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), read(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => v0 + (p - p0) * per;
}
const log2 = s => Math.log2(value(s)), axis = (svg, name) => marked(svg, name).map(t => t.tag + t.words).join();
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], drawings = [];
    applyControlDefaults(html, document); context.keepTask = spec => asked.push(spec); context.keepDrawing = spec => drawings.push(spec);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { keepDrawing(spec); return draw.call(this, spec); }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    return { html, words: plain(html), asked, drawings, el, set: (id, v) => { el(id).value = String(v); const all = el(id)._listeners.get('input'); assert(all && all.length, `#${id} does not listen`); all.forEach(f => f({ type: 'input', target: el(id) })); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const heard = (page, id, sentence) => { const m = sentence.exec(page.text(id)); assert(m, `#${id} says: ${page.text(id)}`); return m.slice(1).map(s => s === undefined ? s : value(s)); };
const starts = (page, ...ids) => { for (const id of ids) { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), plain(m[1]), `#${id}: the page begins with another text`); } };
const slider = (page, id) => { const tag = new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(page.html)[0]; return Array.from({ length: num(tag, 'max') - num(tag, 'min') + 1 }, (_, i) => num(tag, 'min') + i); };
/* A printed share or loss may be off by half of its last digit, and a hair more. */
const printed = (words, right, what) => { const s = words.replace(/[^\d.]/g, ''), last = 10 ** -((s.split('.')[1] || '').length); near(Number(s), right, 0.52 * last, what); };

// ---------- The instrument ----------
function voice(html) {
    const m = /SynthLab\.synth\('m39-2-voice', (\{[^;]*\})\);/.exec(html); assert(m, 'the lesson mounts no synthesizer'); const options = vm.runInNewContext(`(${m[1]})`), w = start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', options) }) }), mounted = w.box.SynthLab.engine.mounted()[0], filter = w.box.SynthCircuits.CIRCUITS.filter, parts = more => filter.parts({ ...mounted.settings, ...more });
    assert.equal(mounted.settings.detune, 0, 'the second voice is off'); assert.equal(mounted.settings.wave, 'saw'); const page = open(html), begin = parts({});
    const [amps] = told(page, /Cutoff sets the current I in every stage, ([\d.]+) µA at the start/); near(amps, begin.I * 1e6, 1e-6, 'the current at the start'); near(told(page, /cutoff frequency of ([\d.]+) Hz/)[0], begin.f, 1e-6, 'the cutoff at the start');
    const [low, lower] = told(page, /first to ([\d.]+) Hz and then to ([\d.]+) Hz/); near(low, parts({ filterC: '3.3' }).f, 1e-6, '3.3 nF'); near(lower, parts({ filterC: '10' }).f, 1e-6, '10 nF');
    const [rq, r] = told(page, /100 kΩ ÷ ([\d.]+) kΩ = ([\d.]+)\./); near(rq, begin.RQ / 1000, 1e-6, 'RQ at the start'); near(r, begin.r, 1e-6, 'r at the start'); near(100 / rq, r, 0.0051, 'r from RQ');
    near(told(page, /The knob stops just before that, at ([\d.]+)\. /)[0], parts({ resonance: 3.9 }).r, 1e-6, 'the end of the knob');
    const [from, to] = told(page, /The knob goes from ([\d.]+) µA to ([\d.]+) µA, and equal turns move the cutoff by the same number of octaves\./); near(from, parts({ cutoff: 50 }).I * 1e6, 1e-6, 'I at the low end of the knob'); near(to, parts({ cutoff: 10000 }).I * 1e6, 1e-6, 'I at the high end of the knob');
    const turn = w.box.SynthLab.engine.SYNTH.filter.knobs.cutoff, amount = p => parts({ cutoff: turn.value(p) }).I, each = (to / from) ** (1 / turn.steps); for (let p = 0; p < turn.steps; p++) near(amount(p + 1) / amount(p) / each, 1, 0.009, `step ${p} of the knob Cutoff`); /* Ten steps, because I and f are both rounded to three digits. */ for (let p = 0; p + 10 <= turn.steps; p++) near(Math.log2(parts({ cutoff: turn.value(p + 10) }).f / parts({ cutoff: turn.value(p) }).f), 10 * Math.log2(200) / turn.steps, 0.029, `octaves from step ${p} on`);
    const [low2, high2, none] = told(page, /The instrument above starts with ([\d.]+) µA and (\d+) Hz, because its knob moves in steps and has none at ([\d.]+) µA/); near(none, told(page, /The page calculates \d+ Hz for ([\d.]+) µA/)[0], 1e-9, 'the current of the table'); for (let p = 0; p <= turn.steps; p++) assert(Math.abs(amount(p) * 1e6 - none) > 0.05, `the knob has a step at ${none} µA`); near(low2, begin.I * 1e6, 1e-6, 'the current beside the table'); near(high2, begin.f, 1e-6, 'the cutoff beside the table');
    const { ladder } = w.box.SynthLab.engine; near(told(page, /So here the bass loses only ([\d.]+) dB/)[0], dB(ladder(1, begin.f, 0) / ladder(1, begin.f, begin.r)), 0.05, 'the bass in the instrument itself');
    const list = [{ host: 'm39-2-voice', kind: 'synth', blocks: options.blocks, settings: { ...mounted.settings } }], found = promises.find(html); assert(found.length >= 6, `${found.length} promises`);
    for (const p of found) promises.read(p.kind, p.at, p.text, list);
    for (const { kind, at, text } of found) if (kind === 'cutoff') { const set = Object.fromEntries(at.split(',').map(s => s.split(':'))), P = parts({ ...set, ...(set.cutoff ? { cutoff: Number(set.cutoff) } : {}), resonance: 0 }), [v, unit] = promises.number(text); near(v * (unit === 'kHz' ? 1000 : 1) / (SLOPE * P.I / (DIVIDER * 2 * PI * P.C)), 1, 0.006, `promise ${text}`); }
    return found.length;
}

// ---------- The harmonics ----------
function bars(html) {
    const page = open(html), svg = () => page.svg('m39-2-bars-view'), all = slider(page, 'm39-2-bars-f'), N = 4000; starts(page, 'm39-2-bars-f-val', 'm39-2-bars-say'); assert(all.includes(0));
    const X = scale(svg(), 'bar-hz', 'x', log2), Y = scale(svg(), 'bar-level', 'y'), V = scale(svg(), 'wave-volts', 'y'), T = scale(svg(), 'wave-time', 'x', s => value(s.replace(' ms', ''))), axes = () => ['bar-hz', 'bar-level', 'wave-volts', 'wave-time'].map(a => axis(svg(), a)).join(), fixed = axes();
    for (const k of all) {
        page.set('m39-2-bars-f', k); const fc = CUT * 2 ** (k / 3), where = `cutoff ${fc.toFixed(0)} Hz`, wave = once('saw' + k, () => run(sawtooth, TONE, fc, N).map(v => v[3])), level = once('levels' + k, () => Array.from({ length: 90 }, (_, i) => dB(harmonic(wave, i + 1) * PI / 2)));
        assert.equal(axes(), fixed, `${where}: a scale has moved`); near(value(page.text('m39-2-bars-f-val').replace(' Hz', '')) / fc, 1, 0.006, `${where}: number at the slider`);
        const drawn = points(one(svg(), 'wave-after').tag); assert.equal(drawn.length, 361); drawn.forEach(([x, y], i) => { const ms = i / 180 * 1000 / TONE; near(T(x), ms, 0.02, `${where}: time`); near(V(y), wave[Math.round((i % 180) / 180 * N)], 0.02, `${where}: wave at ${ms.toFixed(1)} ms`); });
        const before = points(one(svg(), 'wave-before').tag); assert.deepEqual(before.map(([, y]) => Math.round(V(y))), [-1, 1, -1, 1]); before.forEach(([x], i) => near(T(x), [0, 1, 1, 2][i] * 1000 / TONE, 0.02, 'the sawtooth before the filter'));
        const shown = new Map(marked(svg(), 'bar').map(({ tag }) => { const n = 2 ** X(num(tag, 'x1')) / TONE; near(n, Math.round(n), 0.02 * n, `${where}: place of a bar`); near(Y(num(tag, 'y1')), -60, 0.1, `${where}: foot of a bar`); return [Math.round(n), Y(num(tag, 'y2'))]; }));
        level.forEach((d, i) => { if (d > -59.9) { assert(shown.has(i + 1), `${where}: harmonic ${i + 1} is missing`); near(shown.get(i + 1), d, 0.15, `${where}: harmonic ${i + 1}`); } else if (d < -60.1) assert(!shown.has(i + 1), `${where}: harmonic ${i + 1} is too weak for the chart`); });
        const lines = marked(svg(), 'bar-cutoff'); assert(lines.length > 0); for (const { tag } of lines) near(2 ** X(num(tag, 'x1')) / fc, 1, 0.01, `${where}: line of the cutoff`);
        const [a, b] = [one(svg(), 'bar-before').tag].flatMap(t => [[num(t, 'x1'), num(t, 'y1')], [num(t, 'x2'), num(t, 'y2')]]); for (const [x, y] of [a, b]) near(Y(y), -dB(2 ** X(x) / TONE), 0.15, 'the line before the filter');
        assert.deepEqual(marked(svg(), 'bar-number').map(t => t.words), ['1', '4', '16'], 'the marked harmonics');
        const says = heard(page, 'm39-2-bars-say', /^Harmonic 1 loses ([\d.]+) dB, harmonic 4 loses ([\d.]+) dB and harmonic 16 loses ([\d.]+) dB\.$/); [1, 4, 16].forEach((n, i) => near(says[i], -dB(n) - level[n - 1], 0.06, `${where}: loss of harmonic ${n}`));
    }
    /* The edge is sharp at the right end only: the fall from 90% to 10% of the height, as a part of the period. Below 110 Hz, hardly more than a sine wave is left. On the way to the left, a higher harmonic always loses more. */
    tells(page, 'Harmonics 1, 4 and 16 are marked.', 'Move the slider to the right end and then to the left. The high harmonics shrink first, and the sharp edge of the wave gets round.');
    const fall = k => { const wave = once('saw' + k, () => null), top = Math.max(...wave), low = Math.min(...wave), at = part => { let i = wave.indexOf(top); while (wave[i % N] > low + part * (top - low)) i++; return i; }; return (at(0.1) - at(0.9)) / N; }, losses = k => [1, 4, 16].map(n => -dB(n) - once('levels' + k, () => null)[n - 1]);
    assert(fall(all.at(-1)) < 0.01, 'no sharp edge at the right end'); assert(fall(0) > 0.1, 'the edge is sharp at the start already'); for (let k = all.at(-1); k > -6; k--) assert(fall(k - 1) > fall(k), 'the edge does not get rounder'); for (const k of all) { const [a, b, c] = losses(k); assert(a < b && b < c, 'a low harmonic shrinks first'); }
    return all.length;
}

// ---------- One stage ----------
/* The circuit of the drawing: which part stands between which points, and with which value. */
function drawnStage(page) {
    const spec = page.drawings.find(s => /One stage of the filter/.test(s.title)); assert(spec, 'the stage is not drawn'); const net = netsOf({ spec }), parts = partsOf({ spec }), grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd), touch = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1.5;
    const at = pin => grounds.some(g => touch(g, pin) || (net(g) !== null && net(g) === net(pin))) ? 'ground' : net(pin), sort = type => parts.filter(p => p.type === type), [left, right] = sort('port').map(p => at(p.terminals.a)), [ota] = sort('opamp'), [box] = spec.blocks, names = new Map([[left, 'in'], [right, 'out'], ['ground', 'ground']]);
    names.set(at(ota.terminals.in_pos), 'p').set(at(ota.terminals.in_neg), 'm').set(at(ota.terminals.out), 'c').set(at(ota.terminals.vee), 'bias'); assert.equal(names.size, 7, 'two points of the stage are joined'); assert.equal(sort('port').length, 2);
    assert.equal(box.label, '×1'); assert.equal(names.get(net({ x: box.x - box.w / 2, y: box.y })), 'c', 'input of the buffer'); assert.equal(names.get(net({ x: box.x + box.w / 2, y: box.y })), 'out', 'output of the buffer');
    const tip = ota.x - 10, edge = ota.y + 25 - 15 * 25 / 50, ends = spec.wires.flat().filter(([x, y]) => Math.abs(x - tip) < 1 && Math.abs(y - edge) < 15).map(([, y]) => y); assert(ends.length > 0, 'no wire leads to the control input'); near(Math.min(...ends), edge, 0.6, 'the wire of I ends beside the amplifier');
    const [source] = sort('isource'); assert.deepEqual([names.get(at(source.terminals.out)), names.get(at(source.terminals.in))], ['bias', 'ground'], 'the current source');
    const read = s => { const m = /^([\d.]+) (k?)Ω$|^([\d.]+) nF$/.exec(s); assert(m, `value ${s}`); return m[3] ? m[3] * 1e-9 : m[1] * (m[2] ? 1000 : 1); };
    return Object.fromEntries([...sort('resistor'), ...sort('capacitor')].map(p => [p.label, { ends: [at(p.terminals.a), at(p.terminals.b)].map(n => names.get(n)).sort().join(), value: read(p.value), words: p.value }]));
}
const WIRED = { R1: 'in,p', R2: 'ground,p', R3: 'm,out', R4: 'ground,m', C: 'c,ground' };
function stage(html) {
    const page = open(html), circuit = drawnStage(page), all = slider(page, 'm39-2-stage-i'), svg = () => page.svg('m39-2-stage-chart'); starts(page, 'm39-2-stage-i-val', 'm39-2-stage-say');
    assert.deepEqual(Object.fromEntries(Object.entries(circuit).map(([k, v]) => [k, v.ends])), WIRED, 'the connections of the drawing');
    for (const [name, part] of Object.entries(circuit)) { const row = new RegExp(`<tr><td class="mono">${name === 'C' ? 'C1' : name}</td>(.*?)</tr>`).exec(html); assert(row, `${name} is not in the table for Circuit Toy`); const words = plain(row[1]), ends = /between (\w+) and (\w+)/.exec(words); assert(words.includes(part.words), `${name}: ${part.words} in the drawing, "${words}" in the table`); assert.equal(ends.slice(1).sort().join(), part.ends, `${name}: the table connects other points`); }
    const share = (a, b) => circuit[b].value / (circuit[a].value + circuit[b].value), plus = share('R1', 'R2'), minus = share('R3', 'R4'), Y = scale(svg(), 'jump-volts', 'y'), X = scale(svg(), 'jump-time', 'x'), axes = () => axis(svg(), 'jump-volts') + axis(svg(), 'jump-time'), fixed = axes(); let first;
    for (const k of all) {
        page.set('m39-2-stage-i', k); const amps = value(page.text('m39-2-stage-i-val').replace(' µA', '')) * 1e-6, where = `I = ${(amps * 1e6).toFixed(1)} µA`; near(amps / (13.8e-6 * 2 ** (k / 2)), 1, 0.006, `${where}: step of the slider`); assert.equal(axes(), fixed, `${where}: a scale has moved`);
        const gm = SLOPE * amps, h = 1e-6, wave = [0], into = v => gm * (plus * 1 - minus * v); for (let n = 0; n < 4000; n++) { const v = wave[n], k1 = into(v) / circuit.C.value, k2 = into(v + h / 2 * k1) / circuit.C.value; wave.push(v + h * k2); }
        const drawn = points(one(svg(), 'jump-out').tag); assert(drawn.length > 100); near(X(drawn.at(-1)[0]), 4, 0.02, `${where}: end of the curve`); for (const [x, y] of drawn) { const at = Math.min(4000, Math.max(0, X(x) * 1000)), slope = Math.abs(wave[Math.min(4000, Math.round(at) + 1)] - wave[Math.max(0, Math.round(at) - 1)]) / 2; near(Y(y), wave[Math.round(at)], 0.008 + slope * 3, `${where}: output after ${X(x).toFixed(2)} ms`); }
        const t63 = wave.findIndex(v => v >= 1 - Math.exp(-1)) * h, [g, amp, hz] = heard(page, 'm39-2-stage-say', /^gm is ([\d,]+) µS\. Right after the jump, ([\d.]+) µA flows into C\. The cutoff is ([\d,.]+) Hz\.$/);
        near(g / (gm * 1e6), 1, 0.006, `${where}: gm`); near(amp / (into(0) * 1e6), 1, 0.006, `${where}: current into C`); near(hz * 2 * PI * t63, 1, 0.015, `${where}: cutoff`); assert(page.svg('m39-2-stage-view').includes(`>${amp} µA<`), `${where}: the current at the wire`); assert(page.svg('m39-2-stage-view').includes(`>I ${digits(amps * 1e6)} µA<`), `${where}: the current at its source`);
        const steady = attr(one(svg(), 'jump-start').tag, 'd'); if (first) assert.equal(steady, first, 'the dashed curve moves'); else first = steady; if (k === 0) assert.equal(steady, attr(one(svg(), 'jump-out').tag, 'd'), 'the dashed curve is the one at the start');
        assert.deepEqual(points(one(svg(), 'jump-in').tag).map(([x, y]) => [Math.round(X(x)), Math.round(Y(y))]), [[0, 0], [0, 1], [4, 1]], 'the input');
    }
    return all.length;
}

// ---------- Four stages ----------
const tone = (f, fc = CUT) => once(`tone${f}/${fc}`, () => { const N = 2000, wave = run(p => Math.sin(2 * PI * p), f, fc, N); return [0, 1, 2, 3].map(s => { const row = wave.map(v => v[s]); let a = 0, b = 0; for (let i = 0; i < N; i++) { a += row[i] * Math.sin(2 * PI * i / N); b -= row[i] * Math.cos(2 * PI * i / N); } return { row, N, high: Math.hypot(a, b) * 2 / N, late: (Math.atan2(b, a) * 180 / PI + 360) % 360 }; }); });
function four(html) {
    const page = open(html), svg = () => page.svg('m39-2-four-view'), all = slider(page, 'm39-2-four-f'), X = scale(svg(), 'four-time', 'x'), names = marked(svg(), 'four-name').map(t => num(t.tag, 'y') - 4); starts(page, 'm39-2-four-f-val', 'm39-2-four-say'); assert.equal(names.length, 5); let down = 0;
    const first = points(one(svg(), 'four-0').tag).map(p => p[1]), unit = names[0] - Math.min(...first); near(Math.max(...first) - names[0], unit, 0.3, 'the first row');
    for (const k of all) {
        page.set('m39-2-four-f', k); const f = TONE * 2 ** (k / 2), where = `${f.toFixed(0)} Hz`, rows = [{ high: 1, late: 0 }, ...tone(f)], shares = marked(svg(), 'four-share'), peaks = marked(svg(), 'four-peak'); near(value(page.text('m39-2-four-f-val').replace(' Hz', '')) / f, 1, 0.006, `${where}: number at the slider`);
        rows.forEach((r, i) => {
            const drawn = points(one(svg(), 'four-' + i).tag); assert.equal(drawn.length, 121); drawn.forEach(([x, y], n) => { near(X(x), n / 80, 0.002, `${where}: time`); near((names[i] - y) / unit, i ? r.row[Math.round(n * r.N / 80) % r.N] : Math.sin(2 * PI * n / 80), 0.012, `${where}: stage ${i} after ${(n / 80).toFixed(2)} periods`); });
            printed(shares[i].words, r.high * 100, `${where}: share after stage ${i}`); near(X(num(peaks[i].tag, 'cx')), 0.25 + r.late / 360, 0.004, `${where}: dot of stage ${i}`); near((names[i] - num(peaks[i].tag, 'cy')) / unit, r.high, 0.012, `${where}: height of the dot of stage ${i}`);
        });
        const words = page.text('m39-2-four-say'), m = /^Each stage lets ([\d.]+%) through and delays the tone by ([\d.]+)°\. After stage 4, ([\d.]+%) is left, (\d+)° late\./.exec(words); assert(m, words); const last = value(m[3]), step = 10 ** -((m[3].split('.')[1] || '%').length - 1); near(Math.round((value(m[1]) / 100) ** 4 * 100 / step) * step, last, 1e-9, `${where}: the printed share of one stage, four times`); assert.equal(Math.round(4 * m[2]), Number(m[4]), `${where}: the printed delay of one stage, four times`); printed(m[1], rows[1].high * 100, `${where}: share of one stage`); near(Number(m[2]), rows[1].late, 0.07, `${where}: delay of one stage`); printed(m[3], rows[4].high * 100, `${where}: share of four stages`); near(Number(m[4]), rows[4].late, 0.6, `${where}: delay of four stages`);
        assert.equal(words.includes('too little to see'), rows[4].high * unit < num(one(svg(), 'four-4').tag, 'stroke-width') / 2, `${where}: is the last wave high enough to see?`);
        const flipped = Math.abs(rows[4].late - 180) < 0.6; assert.equal(words.includes('upside down'), flipped, where); if (flipped) { down++; near(f, CUT, 1, 'the frequency that turns the wave upside down'); }
    }
    assert.equal(down, 1, 'one position has to turn the wave upside down'); return all.length;
}

// ---------- The feedback ----------
function peak(html) {
    const page = open(html), svg = () => page.svg('m39-2-peak-view'), all = slider(page, 'm39-2-peak-r'), X = scale(svg(), 'peak-hz', 'x', log2), Y = scale(svg(), 'peak-level', 'y'), axes = () => axis(svg(), 'peak-hz') + axis(svg(), 'peak-level'), fixed = axes(), FC = 418; starts(page, 'm39-2-peak-r-val', 'm39-2-peak-say'); assert.equal(all.length, 101);
    near(2 ** X(num(one(svg(), 'peak-cutoff').tag, 'x1')) / FC, 1, 0.005, 'the line of the cutoff'); let steady, crossed = false;
    /* A drawn point is right when the curve passes it within the width of a hair to the left or right. */
    const lies = (tag, r, where) => { const pts = points(tag); near(Y(pts.at(-1)[1]), -48, 0.1, `${where}: end of the curve`); assert(2 ** X(pts[0][0]) < 53, `${where}: start of the curve`); for (const [x, y] of pts) { const f = 2 ** X(x) / FC, around = [-0.0025, -0.001, 0, 0.001, 0.0025].map(d => dB(loop(f * (1 + d), r))), v = Y(y); assert(v >= Math.min(...around) - 0.12 && v <= Math.max(...around) + 0.12, `${where}: ${(f * FC).toFixed(0)} Hz shows ${v.toFixed(2)} dB and not ${around[2].toFixed(2)}`); } };
    for (const p of all) {
        page.set('m39-2-peak-r', p); const where = `Resonance ${p}%`; assert.equal(page.text('m39-2-peak-r-val'), p + '%'); assert.equal(axes(), fixed, `${where}: a scale has moved`);
        const m = /^RQ is ([\d.]+) ([kM])Ω and r is ([\d.]+)\. The bass loses ([\d.]+) dB\. (?:The peak at ([\d.]+) Hz stands ([\d.]+) dB above the bass|There is no peak)\.$/.exec(page.text('m39-2-peak-say')); assert(m, page.text('m39-2-peak-say')); const RQ = m[1] * (m[2] === 'M' ? 1e6 : 1e3), r = Number(m[3]);
        near(100e3 / Math.max(0.01, 0.039 * p) / RQ, 1, 0.006, `${where}: RQ`); near(100e3 / RQ / r, 1, 0.006, `${where}: r`); const low = dB(loop(1e-4, r)), x = summit(r), above = dB(loop(x, r)) - low; near(Number(m[4]), -low, 0.06, `${where}: loss of the bass`);
        if (m[5]) { near(m[5] / FC / x, 1, 0.006, `${where}: place of the peak`); near(Number(m[6]), above, 0.07, `${where}: height of the peak`); const dot = one(svg(), 'peak-top').tag; near(2 ** X(num(dot, 'cx')) / FC / x, 1, 0.008, `${where}: dot`); near(Y(num(dot, 'cy')), above + low, 0.15, `${where}: height of the dot`); crossed = true; } else assert(above < 0.06 && !crossed, `${where}: there is a peak of ${above.toFixed(2)} dB`);
        lies(one(svg(), 'peak-now').tag, r, where); const dashed = attr(one(svg(), 'peak-before').tag, 'd'); if (steady) assert.equal(dashed, steady, 'the dashed curve moves'); else { steady = dashed; lies(one(svg(), 'peak-before').tag, 0, 'the dashed curve'); }
        const arrow = marked(svg(), 'peak-loss').find(t => /<line/.test(t.tag)); if (arrow) { near(Y(num(arrow.tag, 'y1')), 0, 0.1, `${where}: arrow`); near(Y(num(arrow.tag, 'y2')), low, 0.15, `${where}: arrow`); } else assert(-low < 2.01, `${where}: the arrow is missing`);
    }
    return all.length;
}

// ---------- The numbers of the text ----------
function words(html) {
    const page = open(html), tau = I => DIVIDER * C / (SLOPE * I), hz = (I, c = C) => SLOPE * I / (DIVIDER * 2 * PI * c), left = f => tone(f)[3].high;
    // One stage
    const [mV] = told(page, /1 V ÷ 101 = ([\d.]+) mV/); near(mV, 1000 / DIVIDER, 0.005, 'the voltage at the OTA'); const [I, gm, one, small] = told(page, /With ([\d.]+) µA, gm is (\d+) µS\. A difference of (\d+) mV, a thousandth of a volt, then makes ([\d.]+) µA/), [again, , , into] = told(page, /With gm = (\d+) µS, (\d+) µS × ([\d.]+) mV = ([\d.]+) µA flows into C/); near(gm, SLOPE * I, 0.5, 'gm'); near(small, gm * one / 1000, 0.0005, 'the current for 1 mV'); assert.equal(again, gm); near(into, gm * mV / 1000, 0.006, 'the current into C'); tells(page, 'gm = 19.2/V × I, which is 19.2 siemens for each ampere of I', 'So R1 and R2 pass on 1 kΩ ÷ 101 kΩ = 1/101 of the input', 'have the cutoff f c = 1/(2πRC) ( Lesson 2-3 ). With R = 101/gm', 'A resistor R between the input and C passes the same current if its value is', 'An OTA distorts anything above a few hundredths of a volt between its inputs.');
    const R = /\\frac\{101\}\{265\\ \\mu\\text\{S\}\} = (\d+)\\ \\text\{k\}\\Omega/.exec(html); assert(R, 'the equation for R'); near(Number(R[1]), DIVIDER / 265e-6 / 1000, 0.5, 'R'); assert(html.includes('f_c = \\frac{g_m}{101 \\cdot 2\\pi \\cdot C}'), 'the equation for the cutoff'); near(told(page, /For 265 µS and 1 nF, that is (\d+) Hz/)[0], 1 / (2 * PI * Number(R[1]) * 1000 * C), 1, 'the cutoff of the stage');
    near(Math.log2(hz(2 * I * 1e-6) / hz(I * 1e-6)), 1, 1e-9, 'twice the current'); tells(page, 'the cutoff moves up by one octave');
    const [need, amps] = told(page, /1 kHz × 1 nF = (\d+) µS\. Divide by 19\.2 per volt, because gm = 19\.2\/V × I\. The current is ([\d.]+) µA\./); near(need, DIVIDER * 2 * PI * 1000 * C * 1e6, 0.5, 'gm for 1 kHz'); near(amps, need / SLOPE, 0.05, 'the current for 1 kHz'); near(hz(amps * 1e-6), 1000, 3, 'the example');
    const [toyHz, toy] = told(page, /The page calculates (\d+) Hz for ([\d.]+) µA/); near(toyHz, hz(toy * 1e-6), 0.5, 'the table for Circuit Toy'); tells(page, `${toy} µA DC`, `at ${toyHz} Hz`); assert(tau(I * 1e-6) > 0);
    const shown = told(page, /That is the cutoff of one stage, (\d+) Hz/)[0], VT = 1.380649e-23 / 1.602176634e-19 * 298.15, [much] = told(page, /Circuit Toy shows about (\d+)% more, because its OTA is a little stronger than a typical one/), [above, ideal, more, stage] = told(page, /Circuit Toy, about (\d+)% above the page Its OTA has the ([\d.]+)\/V of an ideal pair of transistors at 25 °C, which is ([\d.]+)% more than 19\.2\/V\. Its output stage adds about (\d+)%/); assert.equal(above, much); near((1 + more / 100) * (1 + stage / 100), shown / toyHz, 0.007, 'the two reasons together'); near(much, (shown / toyHz - 1) * 100, 0.5, 'Circuit Toy against the page'); near(ideal, 1 / 2 / VT, 0.005, 'the ideal pair'); near(more, (ideal / SLOPE - 1) * 100, 0.05, 'the ideal pair against the data sheet');
    // The spread of real chips: LM13700, page 5, at 500 µA
    const LEAST = 6700, TYPICAL = 9600, MOST = 13000, [less30, more35] = told(page, /gm can be (\d+)% lower or (\d+)% higher than typical, and the cutoff moves with it/); near(less30, (1 - LEAST / TYPICAL) * 100, 0.5, 'the weakest chip'); near(more35, (MOST / TYPICAL - 1) * 100, 0.5, 'the strongest chip'); tells(page, 'LM13700, page 5: 6,700 to 13,000 µS at 500 µA, typical 9,600 µS');
    // Four stages
    const [single, all4] = told(page, /One octave above the cutoff, one stage still lets ([\d.]+)% of the voltage through\. Four in a row let only ([\d.]+)% through\./); near(single, tone(2 * CUT)[0].high * 100, 0.05, 'one stage, one octave up'); near(all4, left(2 * CUT) * 100, 0.05, 'four stages, one octave up'); assert.equal((100 * (single / 100) ** 4).toFixed(1), all4.toFixed(1), 'the printed share of one stage, four times'); near(tone(CUT)[0].late, 45, 0.05, 'one stage at the cutoff'); near(tone(CUT)[3].late, 180, 0.2, 'four stages at the cutoff'); tells(page, 'The last wave is upside down at 440 Hz, the cutoff', '4 × 45° = 180° is half a period', 'loses 12 dB. A quarter of its voltage');
    const rows = [...html.matchAll(/<tr><td>(\d+)<\/td><td>([\d,]+) Hz<\/td><td>([\d.]+%)<\/td><td>([\d.]+) dB<\/td><\/tr>/g)]; assert.equal(rows.length, 5, 'rows of the table'); tells(page, `The table shows five harmonics of the ${TONE} Hz sawtooth with the cutoff at ${CUT} Hz`, 'The shares of the four stages multiply'); near(tone(2 * CUT)[0].high ** 4, tone(2 * CUT)[3].high, 1e-4, 'four shares'); for (const [, n, f, share, loss] of rows) { assert.equal(value(f), n * TONE); printed(share, left(n * TONE) * 100, `table, harmonic ${n}`); printed(loss, -dB(left(n * TONE)), `table, loss of harmonic ${n}`); }
    const [part, lost] = told(page, /1 ÷ 25 = ([\d.]+)% of the voltage, a loss of 20 × log\(25\) = ([\d.]+) dB/); near(part, left(880) * 100, 0.05, 'the example at 880 Hz'); near(lost, -dB(left(880)), 0.06, 'the loss at 880 Hz'); near(told(page, /one stage takes (\d+) dB more with each octave, and four stages take 4 × 6 dB = 24 dB/)[0], -dB(tone(64 * CUT)[0].high / tone(32 * CUT)[0].high), 0.05, 'one stage for each octave');
    // The feedback
    near(-dB(loop(1e-4, 2.18)), promises.number(promises.find(html).find(p => p.kind === 'bass').text)[0], 0.06, 'the loss of the bass'); near(loop(1, 0), 0.25, 1e-9, 'a quarter at the cutoff'); assert(loop(1, 3.9999) > 2000, 'the loop makes a tone at r = 4'); assert(loop(1, 3.91) < 12);
    const comb = Array.from({ length: 90 }, (_, i) => dB(loop((i + 1) * TONE / CUT, 3.91) / (i + 1))), best = Math.max(...comb.filter((_, i) => i !== 3)); near(told(page, /By calculation, the fourth harmonic of a small wave is then (\d+) dB stronger than any other/)[0], comb[3] - best, 0.5, 'the fourth harmonic');
    const [moved, name] = (m => { assert(m, 'the lesson does not say which harmonic leads next'); return [Number(m[1]), m[2]]; })(/With the cutoff at (\d+) Hz, the (\w+) harmonic is the strongest\./.exec(page.words)), next = Array.from({ length: 90 }, (_, i) => dB(loop((i + 1) * TONE / moved, 3.91) / (i + 1))), leads = next.indexOf(Math.max(...next)); assert.equal(['first', 'second', 'third', 'fourth', 'fifth', 'sixth'][leads], name, 'the harmonic that leads with another cutoff'); assert(next[leads] - Math.max(...next.filter((_, i) => i !== leads)) > 12, 'it leads by a hair');
    const [over, percent] = told(page, /With r = 2\.18, that is 1 ÷ ([\d.]+) = (\d+)%, a loss of/); near(over, 1 + 2.18, 1e-9, '1 + r'); near(percent, 100 * loop(1e-4, 2.18), 0.5, 'the share of the bass');
    /* What comes back is r times the output. A tone grows where the output is larger than without feedback. That needs more than 90°, and the more the stronger the feedback is, but not 180°. */
    const [atCutoff, least, peakHz, peakLate] = told(page, /At the cutoff, the wave comes back (\d+)° late, so it is upside down\. Subtracting an upside-down wave adds to the input, and this tone grows\. Tones near the cutoff grow too if they come back late enough\. With r = 2\.18, that takes at least (\d+)°, and with stronger feedback it takes more\. The peak in the figure below is at (\d+) Hz, where the delay is (\d+)°\. With more Resonance, it moves closer to the cutoff\./);
    const lateAt = x => tone(CUT * x)[3].late, grows = r => { let a = 0.05, b = 1; for (let i = 0; i < 40; i++) { const x = (a + b) / 2; if (loop(x, r) > loop(x, 0)) b = x; else a = x; } return b; }, strengths = [0.04, 0.2, 0.5, 1, 1.56, 2.18, 3, 3.5, 3.91];
    near(atCutoff, lateAt(1), 0.2, 'the delay at the cutoff'); near(least, lateAt(grows(2.18)), 0.6, 'the delay from which a tone grows'); near(peakHz, 418 * summit(2.18), 0.5, 'the peak of the figure'); near(peakLate, lateAt(summit(2.18)), 0.6, 'the delay at the peak');
    let before = 90, place = 0; for (const r of strengths) { assert(loop(1, r) > loop(1, 0), 'the tone at the cutoff does not grow'); const now = lateAt(grows(r)); assert(now > before, 'stronger feedback does not ask for a longer delay'); before = now; if (r > 0.4) { const x = summit(r); assert(x > place && x < 1, 'the peak does not move toward the cutoff'); place = x; } for (let x = 0.02; lateAt(x) < 90; x += 0.06) assert(loop(x, r) < loop(x, 0), 'a tone grows with a delay below 90°'); }
    /* One stage: (1 + r + jx) times its output is the input. Seen from the difference at its input, that is (1 + jx) / (1 + r + jx). */
    tells(page, 'One stage alone makes no peak. It delays a tone by less than 90°, and a wave that comes back so early only takes away from the input.', 'Where the solid curve is above the dashed one, the feedback makes a tone stronger.'); for (const f of [CUT, 8 * CUT, 64 * CUT]) assert(tone(f)[0].late < 90, 'one stage delays by 90° or more'); for (const r of strengths) for (let x = 0; x < 20; x += 0.1) assert(Math.hypot(1, x) < Math.hypot(1 + r, x) && Math.hypot(1 + r, x) < Math.hypot(1 + r, x + 0.1), 'one stage has a peak');
    const [gain, back, rest] = told(page, /makes the whole sound 1 \+ r\/2 = ([\d.]+) times as large, which gives back ([\d.]+) dB\. So here the bass loses only ([\d.]+) dB/); near(gain, 1 + 2.18 / 2, 1e-9, 'the gain at the start'); near(back, dB(gain), 0.05, 'what the gain gives back'); near(rest, -dB(gain * loop(1e-4, 2.18)), 0.05, 'the bass in the instrument');
    // The equation in the fold, read from the page: a and b as sums of powers of x
    const sum = name => { const m = new RegExp(`\\\\\\[ ${name} = ([^\\\\]*) \\\\\\]`).exec(html); assert(m, `the equation for ${name}`); return (x, r) => m[1].replace(/ - /g, ' + -').split(' + ').reduce((s, t) => { const [, minus, k, xs, p, rs] = /^(-?)([\d.]*)(x?)(?:\^(\d))?(r?)$/.exec(t.trim()); return s + (minus ? -1 : 1) * Number(k || 1) * (xs ? x ** Number(p || 1) : 1) * (rs ? r : 1); }, 0); }, reA = sum('a'), imB = sum('b'); assert(html.includes('\\frac{1}{\\sqrt{a^2 + b^2}}'), 'the share from a and b');
    for (const r of [0, 1, 2.18, 3.91]) for (const x of [0.01, 0.3, 0.842, 1, 1.7, 4]) near(Math.hypot(reA(x, r), imB(x, r)) * loop(x, r), 1, 1e-9, `the equation behind the figure at x = ${x}, r = ${r}`);
    const [atCut, third] = told(page, /that leaves 1 ÷ ([\d.]+) = ([\d.]+)\. To find the peak/); near(atCut, 4 - 2.18, 1e-9, 'a at the cutoff'); near(third, loop(1, 2.18), 0.005, 'the share at the cutoff'); const [xTop, , fTop] = told(page, /the share is largest at x = ([\d.]+), which is ([\d.]+) × 418 Hz = (\d+) Hz/); near(xTop, summit(2.18), 0.0006, 'x of the peak'); near(fTop, 418 * summit(2.18), 0.5, 'the peak in Hz'); tells(page, 'For readers who know complex numbers: a and b are the real and the imaginary part of (1 + jx) 4 + r');
    // Practice
    const [task] = page.asked; assert.equal(page.asked.length, 1); const [, i, c] = /I is (\d+) µA and C is ([\d.]+) nF/.exec(task.question), right = hz(i * 1e-6, c * 1e-9); near(task.expected / right, 1, 0.001, 'the answer of question 1'); assert(task.tolerance <= 0.05); for (const v of [hz(i * 1e-6), right * DIVIDER, right * 2 * PI]) assert(Math.abs(v / task.expected - 1) > 3 * task.tolerance, 'a slip counts as right');
    const [, s, f] = /= (\d+) µS\. The cutoff is .* = (\d+) Hz\. 46,300/.exec(task.solution); near(Number(s), SLOPE * i, 0.5, 'gm in the solution'); near(Number(f), right, 0.5, 'the solution'); const slips = [...task.solution.matchAll(/([\d,]+) Hz(?: means| belongs|, the)/g)].map(m => value(m[1])); assert.equal(slips.length, 3); [right * DIVIDER, right * 2 * PI, hz(i * 1e-6)].forEach((v, n) => near(slips[n] / v, 1, 0.002, 'a slip in the solution'));
    const block = /<div class="checkpoint"[\s\S]*?<\/ol>/.exec(html)[0], key = attr(block, 'data-answer'), options = Object.fromEntries([...block.matchAll(/<li data-k="(\w)">([\d.]+)%/g)].map(m => [m[1], Number(m[2])])); near(options[key], left(CUT) * 100, 0.5, 'question 2'); const others = Object.entries(options).filter(([k]) => k !== key).map(([, v]) => v); near(others[0], tone(CUT)[0].high * 100, 0.5, 'after one stage'); near(others[1], tone(CUT)[1].high * 100, 0.5, 'after two stages'); near(others[2], 100 * 10 ** (-24 / 20), 0.5, '24 dB less');
    const [boost, quarter, bass, less] = told(page, /the bass then has ([\d.]+) × ([\d.]+) = ([\d.]+) of its voltage, which is only (\d+) dB less/); near(boost, 1 + 3 / 2, 1e-9, 'the gain'); near(quarter, loop(1e-4, 3), 1e-3, 'the bass at r = 3'); near(bass, boost * quarter, 1e-9, 'the bass'); near(less, -dB(bass), 0.5, 'the bass in dB');
    // Mistakes, and what is left out
    const [ratio, low] = told(page, /They reach 3 dB at ([\d.]+) times the cutoff, so at (\d+) Hz/); let a = 0.1, b = 1; while (b - a > 1e-9) { const x = (a + b) / 2; if (loop(x, 0) > Math.SQRT1_2) a = x; else b = x; } near(ratio, a, 0.0005, 'the 3 dB point'); near(low, a * CUT, 0.5, 'the 3 dB point in Hz'); near(told(page, /With Resonance at 56%, the loss at the cutoff is only ([\d.]+) dB, before the instrument makes the sound louder\./)[0], -dB(loop(1, 2.18)), 0.05, 'the loss at the cutoff with feedback'); assert(dB(loop(1, 2.18) * (1 + 2.18 / 2)) > 1, 'the instrument has a loss at the cutoff too'); tells(page, 'With Resonance at 0%, four stages take 12 dB there'); near(told(page, /gm × 1 V would be (\d+) times the current I/)[0], SLOPE, 0.5, 'the OTA without its divider'); near(told(page, /own tone above (\d+) dB of feedback, which is r = 4/)[0], dB(4), 0.05, 'r = 4 in dB');
    near(told(page, /At 35 °C and the same current I, gm and the cutoff are about (\d+)% lower than at 25 °C/)[0], (1 - 298.15 / 308.15) * 100, 0.5, 'gm at 35 degrees'); near(told(page, /I ÷ \(2 × ([\d.]+) mV\)/)[0], VT * 1000, 0.05, 'the thermal voltage');
    const load = 1 / (0.01 + 1 + 1 / 25.6) * 1.01; near(told(page, /lowers the cutoff of the first stage by up to (\d+)%/)[0], (1 - load) * 100, 0.5, 'RQ beside R4'); near(told(page, /where I is only ([\d.]+) µA/)[0], digits(50 * DIVIDER * 2 * PI * C / SLOPE * 1e6), 1e-6, 'the smallest I');
}

// ---------- A real OTA ----------
function real(html) {
    const page = open(html), VT = 1.380649e-23 / 1.602176634e-19 * 298.15, below = mV => (1 - Math.tanh(mV / 2000 / VT) / (mV / 2000 / VT)) * 100, lead = w => { const all = Array.from({ length: 12 }, (_, i) => dB(harmonic(w, i + 1))); return all[3] - Math.max(...all.filter((_, i) => i !== 3)); };
    const [mV, few, high, many] = told(page, /The page calculates with an OTA whose current follows the voltage between its inputs in a straight line\. At ([\d.]+) mV, a real one stays about (\d+)% below this line, and at (\d+) mV about (\d+)%/); near(mV, 1000 / DIVIDER, 0.005, 'the voltage at the OTA without feedback'); near(few, below(mV), 0.5, 'a small voltage'); near(many, below(high), 0.5, 'a high voltage');
    const line = once('line', () => looped(1, 3.91, false)), bent = once('bent', () => looped(1, 3.91, true)), small = once('small', () => looped(0.01, 3.91, true));
    near(told(page, /a sawtooth from −1 V to 1 V would bring up to (\d+) mV to the first OTA if its current followed this line\. With such a wave, the peak of a real filter is lower\./)[0], line.top, 1, 'the voltage at the first OTA with Resonance all the way up'); assert(bent.top < line.top / 2, 'a real OTA sees the same voltage'); assert(line.top > high, 'the example is no longer beyond the straight part');
    const [strong, weak] = told(page, /In our simulation of real OTAs, the fourth harmonic leads by (\d+) dB and not by (\d+) dB/); near(strong, lead(bent.wave), 0.5, 'the fourth harmonic with real OTAs'); near(weak, lead(line.wave), 0.5, 'the fourth harmonic without the bend'); near(lead(line.wave), told(page, /harmonic of a small wave is then (\d+) dB stronger/)[0], 0.5, 'the fourth harmonic over time'); near(lead(small.wave), lead(line.wave), 0.1, 'a small wave');
    tells(page, 'With a large wave, this lead is smaller, as the section “What the page leaves out” explains.'); assert(html.includes('<h3>What the page leaves out</h3>'), 'the section has another name'); assert(lead(bent.wave) < lead(line.wave) - 5, 'a large wave has the same lead');
}

// ---------- What the page says about the instrument ----------
function bench(html) {
    const page = open(html), circuits = require('../assets/synth-circuits.js'), { engine } = require('../assets/synth-lab.js'), read = f => fs.readFileSync(path.join(ROOT, 'assets', f), 'utf8'), code = read('synth-lab.js'), panel = read('synth-circuits.js'), css = read('styles.css');
    const F = circuits.CIRCUITS.filter, knobs = engine.SYNTH.filter.knobs, at = (name, v) => knobs[name].value(engine.position(knobs[name], v)), set = { ...engine.start.synth, detune: 0, envelope: false, lfo: false }; for (const name of ['cutoff', 'resonance']) set[name] = at(name, set[name]); const shown = (name, more) => F.knobs[name].shows(F.parts({ ...set, ...more })).replace(/\u00a0/g, ' ');
    // The keyboard is hidden while the circuit is open. The button reads Keys then. While the tune plays, a key moves the tune.
    assert.match(css, /\.sd\[data-circuit\] \.sd-keys \{ display: none; \}/); assert.match(code, /b\.textContent = on \? parts\.back : 'Circuit'/); assert.match(code, /kind: 'sd-synth'[^\n]*back: 'Keys'/); assert.match(code, /if \(tune\) me\.change\(\{ root: key \}\)/);
    tells(page, 'Tap Play, and a short tune repeats.', 'To play notes yourself, stop the tune and tap “Keys” next to the word Filter. A keyboard takes the place of the drawing below the knobs. The same button is now called “Circuit” and brings the drawing back.');
    /* The instrument of the lesson itself. It has two blocks with a circuit, so two buttons can read Circuit. */
    const at39 = /SynthLab\.synth\('m39-2-voice', (\{[^;]*\})\);/.exec(html)[1], w = start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', vm.runInNewContext(`(${at39})`)) }) }), read1 = q => w.text(q).trim(), button = name => read1(`#synth [data-circuit-of="${name}"]`), stands = name => read1(`#synth [data-knob="${name}"] output`), sum = () => read1('#synth .sd-sum'), hidden = () => w.$('#synth .sd-circuit').hidden;
    const named = /tap “Keys” next to the word ([A-Z][a-z]+)\./.exec(page.words)[1], group = Object.keys(engine.SYNTH).find(k => engine.SYNTH[k].name === named); assert(group && button(group) === 'Keys', `there is no button Keys next to the word ${named}`); assert.equal(button('oscillator'), 'Circuit', 'both blocks have a circuit'); assert(!hidden(), 'the drawing is closed at the start');
    const values = /While this drawing is open, ([A-Z][a-z]+) and ([A-Z][a-z]+) show the values of their parts\./.exec(page.words); assert(values, 'the lesson does not say which knobs show a part'); const units = w.$$('#synth [data-knob]').filter(e => /[AΩ]$/.test(e.querySelector('output').textContent)).map(e => e.dataset.knob); assert.deepEqual(units.map(k => knobs[k] ? knobs[k].label : k), values.slice(1), 'the knobs that show the value of a part');
    assert.match(sum(), /^f = /, 'the formula at the start'); w.turn('#synth-resonance', 60); assert.match(sum(), /^Feedback r = /, 'the formula follows the last knob'); w.turn('#synth-cutoff', 40); assert.match(sum(), /^f = /, 'the formula follows the last knob');
    w.click(`#synth [data-circuit-of="${group}"]`); assert(hidden(), 'the drawing stays'); assert.equal(button(group), 'Circuit', 'the name of the button'); assert.match(stands('cutoff'), /Hz$/); w.click(`#synth [data-circuit-of="${group}"]`); assert(!hidden() && /^f = /.test(sum()), 'the same button brings the drawing back');
    // The first formula belongs to the first knob. On a narrow screen it stands above the drawing and the parts to swap below it. On a wide one, both stand beside it, so the lesson names no side.
    assert.match(panel, /knob = Object\.keys\(CIRCUITS\[view\]\.knobs\)\[0\]/); const first = /The formula in the instrument belongs to the knob that you touched last, at the start to ([A-Z][a-z]+)\./.exec(page.words); assert(first, 'the first formula is not named'); assert.equal(knobs[Object.keys(F.knobs)[0]].label, first[1], 'the first formula'); assert(panel.indexOf('class="sd-sum"') < panel.indexOf('class="sd-draw"') && panel.indexOf('class="sd-draw"') < panel.indexOf('class="sd-swaps"'), 'the order above and below the drawing'); assert.match(css, /\.sd\[data-wide\] \.sd-circuit \{[^}]*grid/); assert(!/(?:above|below|beside) the drawing/i.test(page.words), 'the lesson names a side of the drawing that is wrong in another window');
    // Beside the circuit, a knob shows its part. The reader has moved Cutoff, so it has to go back before the swap.
    assert.match(code, /shown === g && sheet\.view\(\) === g \? CIRCUITS\.shows\(g, name, set\) : k\.show/); tells(page, `Turn Cutoff back to ${shown('cutoff')}. Then choose 3.3 nF and 10 nF for the capacitor C.`, `The knob starts at ${shown('resonance')}, and r is`, 'so a smaller RQ makes it stronger'); assert.deepEqual(F.picks.filterC[1].map(v => v[1]), ['1 nF', '3.3 nF', '10 nF']);
    assert.equal(knobs.resonance.steps, 100); assert.match(knobs.resonance.show(at('resonance', 3.9)), /^100%$/); tells(page, 'The slider below has the range of the knob in percent.');
    // The drawing: the first stage, a box for the other three, RQ and the buffer.
    const spec = F.draw(F.parts(set)); assert.deepEqual(spec.blocks.find(b => b.id === 'more').label, ['3 more', 'stages']); assert.equal(spec.blocks.find(b => b.id === 'buffer').label, '×1'); for (const id of ['R1', 'R2', 'R3', 'R4', 'C', 'I', 'OTA', 'RQ']) assert(spec.parts.some(q => q.id === id), `${id} is not in the drawing`); tells(page, 'The sound passes through four equal filters in a row, the stages. The drawing shows the first one and a box for the other three.');
    // The right chart, from the wave that the instrument calculates for its charts. The chart ends at −72 dB.
    assert.match(code, /Left: the wave over 20 milliseconds\. Right: its spectrum/); tells(page, 'The right chart shows the tones in the sound, low ones on the left and strong ones high up. When you turn Cutoff down, the high tones on the right shrink.', 'Turn Resonance all the way up and move Cutoff again.', 'Listen for single tones that stand out, one after the other. The right chart shows them as a peak that moves with the knob.');
    once('chart', () => {
    const RATE = 48000, tones = (more, list, hz = engine.hertz(set.root), N = Math.round(RATE / hz * 24)) => { const x = engine.still({ ...set, ...more }, N, RATE); return list.map(n => { let a = 0, b = 0, w = 0; for (let i = 0; i < N; i++) { const h = 0.5 - 0.5 * Math.cos(2 * PI * i / N), p = 2 * PI * n * hz * i / RATE; a += h * x[i] * Math.cos(p); b += h * x[i] * Math.sin(p); w += h; } return Math.max(-72, dB(2 * Math.hypot(a, b) / w)); }); };
    const high = [8, 12, 16, 24, 32, 48, 64], begin = engine.position(knobs.cutoff, set.cutoff); let last = tones({}, high); for (let p = begin - 4; p >= 0; p -= 4) { const now = tones({ cutoff: knobs.cutoff.value(p) }, high); now.forEach((v, i) => assert(v < last[i] || v === -72, `harmonic ${high[i]} does not shrink at ${knobs.cutoff.value(p).toFixed(0)} Hz`)); last = now; }
    /* Three notes. The filter lifts one tone most of all, against the 1/n of a sawtooth, and this tone lies near the cutoff. Below about 600 Hz there can be no tone near enough. */
    const peaks = resonance => { for (const root of [0, 7, 12]) for (let p = 48; p <= 100; p += 4) { const hz = engine.hertz(root), fc = F.parts({ ...set, cutoff: knobs.cutoff.value(p) }).f, list = Array.from({ length: Math.floor(16000 / hz) }, (_, i) => i + 1), h = tones({ root, cutoff: knobs.cutoff.value(p), resonance }, list, hz), lift = h.map((v, i) => v + dB(i + 1) - h[0]), top = lift.indexOf(Math.max(...lift)); assert(lift[top] > 6 && Math.abs((top + 1) * hz / fc - 1) < 0.2, `no peak at the cutoff of ${fc} Hz: ${((top + 1) * hz).toFixed(0)} Hz by ${lift[top].toFixed(1)} dB`); } }; peaks(3.9); assert.throws(() => peaks(0), /no peak at the cutoff/, 'the test finds a peak without Resonance');
    return true; });
}

// ---------- The way back through RQ ----------
const middle = (box, side) => ({ x: box.x + (side === 'right' ? box.w / 2 : side === 'left' ? -box.w / 2 : 0), y: box.y + (side === 'top' ? -box.h / 2 : 0) });
function back(html) {
    const page = open(html), spec = page.drawings.find(s => /^The feedback of the filter/.test(s.title)); assert(spec, 'the feedback is not drawn'); const net = netsOf({ spec }), parts = partsOf({ spec }), [first, last] = parts.filter(p => p.type === 'port').sort((a, b) => a.x - b.x).map(p => net(p.terminals.a)), RQ = parts.find(p => p.type === 'resistor').terminals, [minus, stages] = spec.blocks;
    assert.equal(minus.label, 'input − feedback'); assert.equal(stages.label, '4 stages'); const chain = [[first, net(middle(minus, 'left')), 'the input'], [net(middle(minus, 'right')), net(middle(stages, 'left')), 'the way from the box to the stages'], [net(middle(stages, 'right')), last, 'the output'], [[RQ.a, RQ.b].map(net).find(n => n !== last), net(middle(minus, 'top')), 'the way back']]; for (const [a, b, what] of chain) { assert(a !== null && a !== undefined, `${what} hangs in the air`); assert.equal(a, b, `${what} is not connected`); }
    assert([RQ.a, RQ.b].map(net).includes(last), 'RQ does not begin at the output'); assert.equal(new Set(chain.map(c => c[0])).size, 4, 'two points of the row are joined'); for (const word of ['input', 'output', 'feedback', 'RQ']) assert(spec.texts.some(x => x.text === word), `the drawing does not name ${word}`);
    tells(page, 'It leads from the output of the last stage back to the first stage. The first stage takes its input and subtracts what comes back, the feedback.', 'The box on the left is a part of the first stage.'); assert(!/\bloops?\b/i.test(page.words), 'the feedback has a second name');
}

// ---------- The building table, its drawing and its steps ----------
/* Circuit Toy reads the leading number and the letter behind it, and it stops at a comma (parse_engineering_value in its src/input.c). */
const typed = s => { const m = /^\s*(?:sine )?([\d.]+)\s*([TGMkmunp]?)/.exec(s.replace('µ', 'u')); assert(m, `no value in ${s}`); return Number(m[1]) * { T: 1e12, G: 1e9, M: 1e6, k: 1e3, '': 1, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12 }[m[2]]; };
function build(html) {
    const page = open(html), card = html.slice(html.indexOf('<!-- toy: synth-filter -->'), html.indexOf('<h3>Practice</h3>')), rows = Object.fromEntries([...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>[^<]*<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => [m[1], [plain(m[2]), plain(m[3])]])); assert.deepEqual(Object.keys(rows), ['VIN', 'R1', 'R2', 'U1', 'I1', 'C1', 'U2', 'R3', 'R4']);
    const steps = plain(/<ol>[\s\S]*?<\/ol>/.exec(card)[0]); for (const text of [steps, ...Object.values(rows).map(r => r[0])]) assert(!/\d,\d/.test(text), `Circuit Toy stops at the comma of a number: ${text}`);
    // Each pin of the table, against the wires of the drawing.
    const spec = page.drawings.find(s => /^The circuit of the building table/.test(s.title)); assert(spec, 'the circuit of the table is not drawn'); const net = netsOf({ spec }), parts = partsOf({ spec }), grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd), touch = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1.5, place = p => grounds.some(g => touch(g, p) || (net(g) !== null && net(g) === net(p))) ? 'ground' : net(p);
    const part = name => { const all = parts.filter(p => p.label === name); assert.equal(all.length, 1, `${name} is not in the drawing`); return all[0].terminals; }, two = name => [part(name).a, part(name).b], pins = { VIN: [part('VIN').plus, part('VIN').minus], R1: two('R1'), R2: two('R2'), U1: [part('U1').in_pos, part('U1').in_neg, part('U1').out, part('U1').vee], I1: [part('I1').in, part('I1').out], C1: two('C1'), U2: [part('U2').in_pos, part('U2').in_neg, part('U2').out], R3: two('R3'), R4: two('R4') };
    const ends = /^(?:from|between) (\w+) (?:to|and) (\w+)$/, ask = { U1: /^\+ input (\w+), − input (\w+), output (\w+), Iabc (\w+)$/, U2: /^\+ input (\w+), − input (\w+), output (\w+)$/ }, found = new Map([['ground', 'ground']]), sided = new Set(['VIN', 'I1', 'U1', 'U2']);
    for (const name of ['VIN', 'U1', 'U2', 'I1', 'R1', 'R2', 'R3', 'R4', 'C1']) { const m = (ask[name] || ends).exec(rows[name][1]); assert(m, `${name}: ${rows[name][1]}`); const nodes = m.slice(1), here = pins[name].map(place); here.forEach((n, i) => assert(n !== null, `${name}: nothing is connected to pin ${i + 1}`)); if (sided.has(name)) nodes.forEach((node, i) => { if (found.has(node)) assert.equal(here[i], found.get(node), `${name} is drawn at another node than ${node}`); found.set(node, here[i]); }); else assert.deepEqual(here.map(String).sort(), nodes.map(n => { assert(found.has(n), `node ${n}`); return String(found.get(n)); }).sort(), `${name} is drawn at other nodes than ${nodes.join(' and ')}`); }
    assert.equal(new Set(found.values()).size, 7, 'two nodes are joined in the drawing');
    for (const node of ['in', 'p', 'm', 'bias', 'c', 'out']) { const name = spec.texts.find(x => x.text === node); assert(name, `the drawing does not name ${node}`); const far = p => Math.hypot(p.x - name.x, p.y - name.y), close = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 41 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 40, y: w[i][1] + (b[1] - w[i][1]) * k / 40 })))).sort((a, b) => far(a) - far(b))[0]; assert(far(close) < 16, `${node} stands far from its wire`); assert.equal(place(close), found.get(node), `${node} stands beside another wire`); }
    // The steps, from the values as the program reads them. Circuit Toy is about 2% above the page.
    const hz = (amps, farad) => SLOPE * amps * (typed(rows.R2[0]) / (typed(rows.R1[0]) + typed(rows.R2[0]))) / (2 * PI * farad), I = typed(rows.I1[0]), farad = typed(rows.C1[0]), toy = 1.02; assert.equal(rows.R1[0] + rows.R2[0], rows.R3[0] + rows.R4[0], 'the two dividers');
    const [less, share, start, twice, up, again, large, source, down] = (m => { assert(m, `the steps read: ${steps}`); return m.slice(1).map(Number); })(/the output is (\d+) dB less, so (\d+)% of the voltage is left\. That is the cutoff of one stage, (\d+) Hz\. Set I1 to ([\d.]+) µA, twice as much\. The cutoff moves up to (\d+) Hz\. Set I1 back to ([\d.]+) µA and C1 to (\d+) nF\. Set VIN to (\d+) Hz, .*The cutoff falls to ([\d.]+) Hz\./.exec(steps));
    near(share, 100 * tone(CUT)[0].high, 0.5, 'the share at the cutoff of one stage'); near(less, -dB(tone(CUT)[0].high), 0.05, '3 dB less'); near(start / (toy * hz(I, farad)), 1, 0.006, 'the first step'); near(twice, 2 * I * 1e6, 1e-9, 'twice the current'); near(up / (toy * hz(twice * 1e-6, farad)), 1, 0.006, 'the second step'); near(again, I * 1e6, 1e-9, 'the current of the table'); near(down / (toy * hz(I, large * 1e-9)), 1, 0.006, 'the third step'); near(source / hz(I, large * 1e-9), 1, 0.02, 'the frequency of the source');
    // The fold, and the way around the whole part for somebody with a phone.
    assert(card.includes('<summary>First time in Circuit Toy? How to begin on Windows</summary>'), 'the head of the fold'); const inside = /<details>([\s\S]*?)<\/details>/.exec(card)[1]; assert(inside.includes('For ground, press <strong>G</strong> to place the symbol and <strong>W</strong> to wire it to the pin. To see a voltage on the scope, press <strong>P</strong> and click a pin.'), 'the fold does not say how to place a probe'); const [, printed, letter] = /Type n for nano and u for µ, so ([\d.]+ µA) is ([\d.]+[a-zA-Z])\./.exec(plain(inside)) || assert.fail('the fold has no example of a letter'); near(typed(letter), typed(printed), 1e-15, 'the example in the fold'); near(typed(letter), I, 1e-15, 'the example in the fold');
    const intro = plain(card.slice(0, card.indexOf('<table>'))), after = /<h3>([^<]*)<\/h3>/.exec(html.slice(html.indexOf('<!-- toy: synth-filter -->') + card.length))[1]; assert(intro.includes(`Circuit Toy simulates circuits on a PC, which you need for this section. On a phone, go on with “${after}”.`), 'nobody tells the reader with a phone where to go on'); tells(page, 'U1 is the OTA. Its pin Iabc takes the current from I1.', 'Here it copies the voltage of C1, like the buffer ×1.', 'Build one stage of the filter from the table below, because all four with RQ would take more than 30 parts.'); assert((Object.keys(rows).length - 2) * 4 + 3 > 30, 'one source of the tone, one current and RQ for all four stages');
}

// ---------- Planted mistakes ----------
const PARTS = { voice, bars, stage, four, peak, words, real, bench, back, build };
const PLANTS = [
    ['voice', 'the start value of the table for Circuit Toy', 'in every stage, 13.8 µA at the start', 'in every stage, 13.9 µA at the start'],
    ['voice', 'the second voice is on', ', start: { detune: 0 }', ''],
    ['voice', 'a promise that the parts do not keep', '>127 Hz</span>', '>172 Hz</span>'],
    ['bars', 'three stages in place of four', 'loss = n => -dB(left(n * TONE / fc))', 'loss = n => -dB(left(n * TONE / fc)) * 3 / 4'],
    ['bars', 'the wave comes early', 'n) => sum + a * Math.sin(2 * Math.PI * (n + 1) * t - p)', 'n) => sum + a * Math.sin(2 * Math.PI * (n + 1) * t + p)'],
    ['bars', 'the harmonics of a square wave', 'const d = -dB(n) - loss(n), gap', 'if (n % 2 === 0) continue; const d = -dB(n) - loss(n), gap'],
    ['bars', 'a scale that follows the slider', 'D = d => 182 - d * 1.9;', 'D = d => 182 - d * (1.9 + 0.01 * Number(el(\'m39-2-bars-f\').value));'],
    ['stage', 'R1 and R2 are exchanged', "label: 'R1', value: '100 kΩ'", "label: 'R1', value: '1 kΩ'"],
    ['stage', 'the feedback goes to the wrong side', '[[197, 47], [260, 47], [260, 95]]', '[[197, 47], [214, 47], [214, 95]]'],
    ['stage', 'a wire to the plus input is missing', '[[80, 105], [102, 105]], ', ''],
    ['stage', 'the cutoff without 2 pi', 'fc = 1 / (2 * Math.PI * slow(I))', 'fc = 1 / slow(I)'],
    ['stage', 'the drawing has another capacitor', "label: 'C', value: '1 nF'", "label: 'C', value: '10 nF'"],
    ['four', 'each stage delays by the same time as at the cutoff', 'turn = Math.atan(x)', 'turn = Math.PI / 4'],
    ['four', 'one stage takes half at the cutoff', 'one = 1 / Math.hypot(1, x), turn', 'one = 1 / (1 + x), turn'],
    ['four', 'the dots stay at the peak of the first wave', 'at = 0.25 + i * turn / 2 / Math.PI', 'at = 0.25'],
    ['peak', 'the feedback adds in place of subtracting', '1 - 6 * x * x + x ** 4 + r,', '1 - 6 * x * x + x ** 4 - r / 5,'],
    ['peak', 'the knob ends at another r', '0.039 * p', '0.042 * p'],
    ['peak', 'the peak stands at the cutoff', 'if (left(x, r) > left(top, r)) top = x;', 'top = 1;'],
    ['words', 'a wrong current in the example', 'The current is 33.1 µA', 'The current is 31.3 µA'],
    ['words', 'a wrong row in the table', '<td>28.0 dB</td>', '<td>24.0 dB</td>'],
    ['words', 'the answer without the 101', 'expected: 458.4', 'expected: 46300'],
    ['words', 'the 3 dB point of one stage', 'at 191 Hz for a cutoff', 'at 440 Hz for a cutoff'],
    ['words', 'the wrong option is marked', 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="a"'],
    ['words', 'the fourth harmonic hardly stands out', 'is then 22 dB stronger', 'is then 12 dB stronger'],
    ['real', 'the first OTA never sees more than without feedback', 'bring up to 55 mV', 'bring up to 10 mV'],
    ['real', 'the curve of the OTA stays straight', 'and at 50 mV about 23%', 'and at 50 mV about 2%'],
    ['real', 'the lead of a small wave for a large one', 'harmonic leads by 13 dB', 'harmonic leads by 22 dB'],
    ['stage', 'the current I ends in the air', '[[127, 112.5], [127, 125]]', '[[127, 120], [127, 125]]'],
    ['voice', 'the knob ends at another current', 'from 1.65 µA to 331 µA', 'from 1.65 µA to 220 µA'],
    ['four', 'a wave that nobody can see goes without a word', 'one ** 4 < 0.05 ?', 'one ** 4 < 0.02 ?'],
    ['words', 'the loss without the correction', 'So here the bass loses only 3.6 dB', 'So here the bass loses only 10.0 dB'],
    ['words', 'the feedback has the wrong sign in the equation', 'a = 1 - 6x^2 + x^4 + r', 'a = 1 - 6x^2 + x^4 - r'],
    ['words', 'the loss at the cutoff without feedback', 'at the cutoff is only 5.2 dB', 'at the cutoff is only 12.0 dB'],
    ['words', 'real chips are all alike', 'gm can be 30% lower or 35% higher', 'gm can be 3% lower or 3% higher'],
    ['words', 'R3 counts twice beside R4', 'of the first stage by up to 4%', 'of the first stage by up to 5%'],
    ['words', 'the current for 1 mV is a thousand times too large', 'then makes 0.265 µA', 'then makes 265 µA'],
    ['words', 'the wrong harmonic leads', 'at 550 Hz, the fifth harmonic is', 'at 550 Hz, the sixth harmonic is'],
    ['words', 'the share of the bass without the 1', '1 ÷ 3.18 = 31%', '1 ÷ 2.18 = 46%'],
    ['words', 'the reasons for the 2% do not add up', 'which is 1.4% more than', 'which is 4.1% more than'],
    ['bench', 'the lesson forgets to stop the tune', 'stop the tune and tap “Keys”', 'tap “Keys”'],
    ['bench', 'the first formula belongs to another knob', 'at the start to Cutoff', 'at the start to Resonance'],
    ['bench', 'the swap comes while Cutoff stands anywhere', 'Turn Cutoff back to 13.8 µA. Then choose', 'Now choose'],
    ['bench', 'a start of RQ that the knob does not show', 'The knob starts at 45.8 kΩ', 'The knob starts at 48.5 kΩ'],
    ['bench', 'the box is said to hold all four stages', 'a box for the other three', 'a box for all four'],
    ['back', 'RQ hangs in the air', '[[169, 36], [107, 36], [107, 69]]', '[[169, 36], [120, 36], [120, 60]]'],
    ['back', 'RQ begins behind the box and not at the output', '[[284, 90], [284, 36], [219, 36]]', '[[180, 90], [180, 60], [230, 60], [230, 36], [219, 36]]'],
    ['back', 'the box adds', "label: 'input − feedback'", "label: 'input + feedback'"],
    ['back', 'the feedback gets a second name', 'the filter would need no input any more', 'the loop would need no input any more'],
    ['build', 'a value with a comma in a step', 'Set I1 to 27.8&nbsp;&micro;A', 'Set I1 to 27,800&nbsp;nA'],
    ['build', 'the inputs of U2 are the wrong way around', '[[187, 95], [267, 95]], [[226, 95], [226, 105]], [[215, 42], [352, 42], [352, 85]], [[252, 42], [252, 75], [267, 75]]', '[[187, 95], [240, 95], [240, 75], [267, 75]], [[226, 95], [226, 105]], [[215, 42], [352, 42], [352, 85]], [[252, 42], [252, 95], [267, 95]]'],
    ['build', 'I1 does not reach U1', '[[142, 112.5], [142, 125]], ', ''],
    ['build', 'two nodes have changed their names', "text: 'p', size", "text: 'm', size"],
    ['build', 'the table connects R4 to another node', '<td>1&nbsp;k&Omega;</td><td>between <span class="mono">m</span> and ground</td>', '<td>1&nbsp;k&Omega;</td><td>between <span class="mono">p</span> and ground</td>'],
    ['build', 'the fold does not name Windows', 'Circuit Toy? How to begin on Windows</summary>', 'Circuit Toy?</summary>'],
    ['build', 'the example in the fold is a thousand times too small', '&micro;A is 13.9u', '&micro;A is 13.9n'],
    ['build', 'the reader with a phone goes to a section that does not follow', 'go on with “Practice”', 'go on with “Further study”'],
    ['build', 'a wrong cutoff with the large capacitor', 'The cutoff falls to 43.1&nbsp;Hz', 'The cutoff falls to 34.1&nbsp;Hz'],
    ['words', 'the peak needs the whole 180°', '352 Hz, where the delay is 160°', '352 Hz, where the delay is 180°'],
    ['words', 'every delay above 90° is enough', 'that takes at least 125°', 'that takes at least 90°'],
    ['words', 'stronger feedback needs less delay', 'with stronger feedback it takes more', 'with stronger feedback it takes less'],
    ['words', 'one stage could do it too', 'and a wave that comes back so early only takes away from the input', 'and the feedback needs 180°'],
    ['words', 'the share of one stage does not give the share of four', 'still lets 44.7% of the voltage', 'still lets 45% of the voltage'],
    ['words', 'the loss at the cutoff without its condition', 'only 5.2 dB, before the instrument makes the sound louder.', 'only 5.2 dB.'],
    ['four', 'the printed delays do not add up away from the start', '(turn * 180 / Math.PI).toFixed(1)', '(turn * 180 / Math.PI).toFixed(x === 0.5 ? 1 : 0)'],
    ['four', 'the printed shares do not multiply away from the start', '(100 * one).toFixed(1)', '(100 * one).toFixed(x === 0.5 ? 1 : 0)'],
    ['bars', 'the reader looks for a sharp edge in the middle of the slider', 'Move the slider to the right end and then to the left.', 'Move the slider below to the left.'],
    ['bars', 'the slider ends before the edge is sharp', 'min="-9" max="13" step="1" value="0"', 'min="-9" max="6" step="1" value="0"'],
    ['real', 'the 55 mV without their condition', ' to the first OTA if its current followed this line.', ' to the first OTA.'],
    ['real', 'the peak is always lower', 'With such a wave, the peak of a real filter is lower.', 'So the peak of a real filter is lower.'],
    ['real', 'the lead of 22 dB has no pointer to the large wave', 'With a large wave, this lead is smaller, as the section “What the page leaves out” explains. ', ''],
    ['bench', 'the button beside the wrong word', 'next to the word Filter', 'next to the word Oscillator'],
    ['bench', 'a knob that does not show its part', 'open, Cutoff and Resonance show the values', 'open, Cutoff and Octave show the values'],
    ['bench', 'the formula stands above the drawing in every window', 'The formula in the instrument belongs', 'The formula above the drawing belongs'],
    ['voice', 'the knob has the current of the table', 'and has none at 13.9&nbsp;', 'and has none at 14.5&nbsp;'],
];
if (require.main === module) {
    const why = process.argv.includes('--why');
    const found = voice(HTML), a = bars(HTML), b = stage(HTML), c = four(HTML), d = peak(HTML); words(HTML); real(HTML); bench(HTML); back(HTML); build(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](HTML.replaceAll(from, () => to)), e => { if (e.code !== 'ERR_ASSERTION') console.error(`${what}: ${e.stack}`); else if (why) console.log(`${part}, ${what} -> ${e.message.split('\n')[0]}`); return e.code === 'ERR_ASSERTION'; }, `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 39-2: ${found} promises, ${a} cutoffs with their harmonics, one stage at ${b} currents, one tone at ${c} frequencies, ${d} positions of Resonance, the numbers of the text, a real OTA, the words about the instrument, the row with RQ and the building table with its drawing. ${PLANTS.length} planted mistakes are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser() { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-2',
    labs: [['m39-2-bars', ['view'], [], [['f', -9], ['f', 13]]], ['m39-2-stage', ['view', 'chart'], [], [['i', -2], ['i', 4]]], ['m39-2-four', ['view'], [], [['f', 0], ['f', 4], ['f', 8]]], ['m39-2-peak', ['view'], [], [['r', 0], ['r', 100]]]],
    plants: [
        ['the sentence below the figure with the peak is pushed out of the window', '<div class="ga-step-text lc-say" aria-live="polite" id="m39-2-peak-say">', '<div class="ga-step-text lc-say" style="margin-top:300px" aria-live="polite" id="m39-2-peak-say">', 'out of view'],
        ['no room is kept for the longest sentence', "A.roomFor(el('m39-2-four-lab')", "void (el('m39-2-four-lab')", 'the height jumps']
    ]
}); }

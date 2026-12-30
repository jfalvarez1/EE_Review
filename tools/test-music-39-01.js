#!/usr/bin/env node
'use strict';

// Lesson 39-1: the oscillator of a synthesizer.
//
// The test knows 1 nF, 5 V and the note A4 with 440 Hz. It works everything else out by itself:
//   fill    the voltage on the capacitor at every step of the slider, against charge that arrives in small portions. The emptyings are counted.
//   keys    the current of each key has to play that key, and only its bar is lit.
//   pulse   the pulse at every width is compared with the drawn sawtooth and the drawn line. The bars come from an integral over the drawn waves.
//   fold    the sawtooth that is folded down, at every step of the slider. The bars come from an integral over the wave.
//   build   the drawing beside the building table has the connections of the table, no value to type holds a comma, and the steps give the printed numbers.
//   bench   what the page says about the instrument: its buttons, its knobs, its charts and the first formula, read from the instrument itself.
//   late    the error of the high notes at every step of the slider, from the length of a period. The dots stand where the text says.
//   words   the example, both practice answers, the switch with 100 ohms and the probe with 10 megohms, both from a run in small steps.
//   sources what the page says about the dots and about the chip CEM3340, against the table of the article and a triangle in small steps.
//   marks   every number with data-promise. tools/music-tour.js measures the same numbers in the sound.
//
//   --browser   tools/lab-tour.js uses the five silent figures in two windows. Picture, control and sentence are in view together, and no height jumps.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), promises = require('./fixtures/music-promises.js'), { netsOf, partsOf } = require('./drawn-circuit');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-01.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const FARAD = 1e-9, FULL = 5, STEP = Math.sqrt(Math.sqrt(Math.cbrt(2))), LETTERS = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' ');
/* The frequency of a key, counted from C3. A4 is 21 keys higher. */
const hertz = key => { let f = 440; for (let k = 21; k > key; k--) f /= STEP; for (let k = 21; k < key; k++) f *= STEP; return f; };
const amps = key => hertz(key) * FARAD * FULL;
/* A capacitor in small time steps. flow(v) is the current into it. Returns the time until done(v). */
function wait(flow, farad, from, done, dt) { let v = from, t = 0; while (!done(v)) { const half = v + flow(v) * dt / 2 / farad; v += flow(half) * dt / farad; t += dt; if (t > dt * 5e6) throw new Error('it never gets there'); } return t; }
/* The amplitude of harmonic n of one period, wave(u) with u from 0 to 1. */
function harmonic(wave, n, N = 20000) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N, v = wave(u); a += v * Math.cos(2 * Math.PI * n * u); b += v * Math.sin(2 * Math.PI * n * u); } return 2 * Math.hypot(a, b) / N; }

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name)), value = s => Number(String(s).replace('−', '-').replace(/,/g, ''));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&minus;/g, '−').replace(/&Omega;/g, 'Ω').replace(/\s+/g, ' ').replace(/ ([.,?])/g, '$1').trim();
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
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], drawings = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); context.keepDrawing = spec => drawings.push(spec);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { keepDrawing(spec); return draw.call(this, spec); }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, el, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
/* The texts in the HTML have to be those that the script writes at the start. Remembered now and compared at the end of a part, so that a wrong calculation is found by the calculation. */
const starts = (page, ...ids) => { const now = ids.map(id => page.text(id)); return () => ids.forEach((id, i) => assert.equal(now[i], plain(new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html)[1]), `#${id}: the page begins with another text`)); };
/* A number with so many digits that count. */
const digits = (v, n) => Number(v.toPrecision(n));

// ---------- The voltage on the capacitor ----------
function fill(html) {
    const page = open(html), svg = () => page.svg('m39-1-fill-view'); const begin = starts(page, 'm39-1-fill-i-val', 'm39-1-fill-say');
    const fixed = axes(svg(), 'fill-volts', 'fill-time', 'fill-start', 'fill-top'), X = scale(svg(), 'fill-time', 'x'), Y = scale(svg(), 'fill-volts', 'y');
    near(Y(num(one(svg(), 'fill-top'), 'y1')), FULL, 0.02, 'line of the comparator');
    const read = name => points(one(svg(), name)).map(([x, y]) => [X(x), Y(y)]), first = read('fill-start');
    assert.deepEqual(read('fill-trace'), first, 'the named start is not the start');
    for (let key = -24; key <= 36; key++) {
        page.set('m39-1-fill-i', key); const line = read('fill-trace'), I = amps(key), at = t => { for (let i = 1; i < line.length; i++) if (t <= line[i][0]) { const [[a, u], [b, v]] = [line[i - 1], line[i]]; return b - a < 1e-9 ? v : u + (v - u) * (t - a) / (b - a); } return line.at(-1)[1]; };
        // Charge arrives in portions of 0.1 µs. A full capacitor loses all of it.
        let Q = 0, emptied = 0; const DT = 1e-7, STEPS = 1e5, tooth = 1000 / hertz(key); for (let n = 1; n <= STEPS; n++) { Q += I * DT; if (Q >= FARAD * FULL) { Q -= FARAD * FULL; emptied++; } if (n % 500 === 0) { const ms = n * DT * 1000, from = ms % tooth; if (from > 0.03 && tooth - from > 0.03) near(at(ms), Q / FARAD, 0.045 + 0.02 * FULL / tooth, `key ${key}: voltage after ${ms} ms`); } }
        const drops = line.filter(([, v], i) => i && line[i - 1][1] - v > 4.9).length; assert(Math.abs(drops - emptied) <= (Math.abs(1e4 / 1000 / tooth - Math.round(10 / tooth)) < 1e-3 ? 1 : 0), `key ${key}: ${drops} drawn drops, and C is emptied ${emptied} times`); assert(Math.max(...line.map(p => p[1])) <= 5.02 && Math.min(...line.map(p => p[1])) >= -0.02, `key ${key}: the line leaves the range from 0 to 5 V`); near(line.at(-1)[0], 10, 0.02, `key ${key}: end of the line`);
        const say = page.text('m39-1-fill-say'), m = /^The voltage rises by ([\d.]+) V in each millisecond\. C is full after ([\d.]+) ms(, outside the picture)?\. The note is ([A-G]♯?)(\d) with ([\d,.]+) Hz\.$/.exec(say); assert(m, say);
        near(value(m[1]), I * 1e-3 / FARAD, 0.006 * value(m[1]), `key ${key}: rise in a millisecond`); near(value(m[2]), tooth, 0.006 * tooth, `key ${key}: time to fill`); assert.equal(Boolean(m[3]), tooth > 10, `key ${key}: outside the picture`); assert.equal(m[4] + m[5], LETTERS[(key + 48) % 12] + (3 + Math.floor(key / 12)), `key ${key}: name`); near(value(m[6]), hertz(key), 0.0006 * hertz(key), `key ${key}: frequency`);
        assert.equal(page.text('m39-1-fill-i-val'), `${Math.round(I * 1e9).toString().replace(/\B(?=(\d{3})+$)/g, ',')} nA`, `key ${key}: current`); assert.equal(axes(svg(), 'fill-volts', 'fill-time', 'fill-start', 'fill-top'), fixed, 'a scale or the start has moved');
    }
    page.set('m39-1-fill-i', 0); for (const [id, k, f] of [['double', 12, 2], ['double', 24, 4], ['half', 12, 2], ['half', 0, 1], ['half', -12, 0.5]]) { page.press('m39-1-fill-' + id); assert.equal(Number(page.el('m39-1-fill-i').value), k); near(value(/with ([\d,.]+) Hz/.exec(page.text('m39-1-fill-say'))[1]), f * 130.8, 0.2 * f, `after the button "${id}"`); }
    begin();
}

// ---------- The current of each key ----------
function keys(html) {
    const page = open(html), svg = () => page.svg('m39-1-keys-view'), begin = starts(page, 'm39-1-keys-k-val', 'm39-1-keys-say'), fixed = axes(svg(), 'keys-nano', 'keys-name'), Y = scale(svg(), 'keys-nano', 'y'), middle = t => num(t.tag, 'x') + num(t.tag, 'width') / 2;
    for (let key = 0; key <= 24; key++) {
        page.set('m39-1-keys-k', key); const bars = marked(svg(), 'keys-bar'), name = LETTERS[key % 12] + (3 + Math.floor(key / 12)), where = `key ${name}`, colors = bars.map(b => attr(b.tag, 'fill')); assert.equal(bars.length, 25);
        // The capacitor with this current has to be full once in each period of the note.
        bars.forEach((b, k) => { near(Y(num(b.tag, 'y')), amps(k) * 1e9, 3, `bar ${k}`); near(Y(num(b.tag, 'y') + num(b.tag, 'height')), 0, 1, 'foot of a bar'); }); assert.equal(colors.filter(c => c === colors[key]).length, 1, `${where}: its bar has no color of its own`);
        const line = one(svg(), 'keys-level'); near(Y(num(line, 'y1')), amps(key) * 1e9, 3, `${where}: dashed line`); near(num(line, 'x2'), num(bars[key].tag, 'x'), 0.2, `${where}: end of the dashed line`);
        const m = /^([A-G]♯?\d) has ([\d.]+) Hz and needs ([\d,]+) nA\. This is (?:the lowest key|([\d.]+) times the current of C3)\.$/.exec(page.text('m39-1-keys-say')); assert(m, page.text('m39-1-keys-say')); assert.equal(m[1], name); near(value(m[2]), hertz(key), 0.051, `${where}: frequency`); near(1 / wait(() => value(m[3]) * 1e-9, FARAD, 0, v => v >= FULL, 1e-7) / hertz(key), 1, 0.001, `${where}: this current plays another note`); if (key) near(value(m[4]), hertz(key) / hertz(0), 0.0051, `${where}: against C3`); else assert(!m[4]);
        assert.equal(page.text('m39-1-keys-k-val'), name); assert.equal(plain(marked(svg(), 'keys-now')[0].words), `${name}: ${m[3]} nA`); assert.equal(axes(svg(), 'keys-nano', 'keys-name'), fixed, 'a scale has moved');
    }
    for (const t of marked(svg(), 'keys-name')) near(num(t.tag, 'x'), middle(marked(svg(), 'keys-bar')[(Number(t.words[1]) - 3) * 12]), 0.2, `place of ${t.words}`); begin();
}

// ---------- The pulse and its harmonics ----------
function pulse(html) {
    const page = open(html), svg = () => page.svg('m39-1-pulse-view'); const begin = starts(page, 'm39-1-pulse-d-val', 'm39-1-pulse-say');
    const names = Array.from({ length: 10 }, (_, i) => i + 1), still = ['saw-volts', 'pulse-volts', 'bar-volts', 'bar-number', 'saw-trace', ...names.map(n => 'saw-' + n)], fixed = axes(svg(), ...still);
    const SAW = scale(svg(), 'saw-volts', 'y'), OUT = scale(svg(), 'pulse-volts', 'y'), BAR = scale(svg(), 'bar-volts', 'y'), top = tag => BAR(num(tag, 'y')), foot = tag => BAR(num(tag, 'y') + num(tag, 'height'));
    // Two periods are drawn from the left edge to the right one.
    const wave = (name, Y) => { const p = points(one(svg(), name)), a = p[0][0], b = p.at(-1)[0]; return p.map(([x, y]) => [2 * (x - a) / (b - a), Y(y)]); }, at = (line, u) => { for (let i = 1; i < line.length; i++) if (u <= line[i][0]) { const [[a, v], [b, w]] = [line[i - 1], line[i]]; return b - a < 1e-9 ? w : v + (w - v) * (u - a) / (b - a); } return line.at(-1)[1]; };
    const teeth = wave('saw-trace', SAW); near(Math.max(...teeth.map(p => p[1])), FULL, 0.05, 'top of the sawtooth'); near(at(teeth, 0.5), FULL / 2, 0.05, 'the sawtooth is not straight'); near(at(teeth, 1.5), FULL / 2, 0.05, 'second tooth');
    for (const n of names) { const tag = one(svg(), 'saw-' + n); near(top(tag), harmonic(u => at(teeth, u), n, 4000), 0.02, `harmonic ${n} of the sawtooth`); near(foot(tag), 0, 0.01, 'foot of a bar'); }
    for (let percent = 5; percent <= 50; percent++) {
        page.set('m39-1-pulse-d', percent); const where = `width ${percent}%`, line = wave('pulse-trace', OUT), level = SAW(num(one(svg(), 'saw-level'), 'y1')); near(level, FULL * percent / 100, 0.02, `${where}: line of RW`);
        const words = /dashed: RW gives ([\d.]+) V/.exec(plain(svg())); near(value(words[1]), FULL * percent / 100, 0.0051, `${where}: voltage of RW`);
        for (let k = 0; k < 400; k++) { const u = (k + 0.5) / 200, saw = at(teeth, u); if (Math.abs(saw - level) > 0.06) near(at(line, u), saw < level ? FULL : 0, 0.05, `${where}: K2 at ${u} periods`); }
        const exact = u => u < percent / 100 ? FULL : 0, all = names.map(n => harmonic(exact, n)), drawn = names.map(n => harmonic(u => at(line, u), n, 4000)), gone = names.filter(n => all[n - 1] < 1e-3);
        for (const n of names) {
            const tags = marked(svg(), 'bar-' + n); if (gone.includes(n)) { assert.equal(tags.length, 0, `${where}: harmonic ${n} is not there, and it has a bar`); continue; } assert.equal(tags.length, 1, `${where}: bar ${n}`);
            near(top(tags[0].tag), all[n - 1], 0.01, `${where}: harmonic ${n}`); near(top(tags[0].tag), drawn[n - 1], 0.035, `${where}: harmonic ${n} of the drawn pulse`); near(foot(tags[0].tag), 0, 0.01, 'foot of a bar'); assert(top(tags[0].tag) < 3.5, `${where}: a bar reaches the words above it`);
        }
        const none = marked(svg(), 'bar-gone'); assert.equal(none.length, gone.length, `${where}: ${none.length} words for ${gone.length} missing harmonics`); none.forEach((t, i) => near(num(t.tag, 'x'), num(one(svg(), 'saw-' + gone[i]), 'x') + 9, 0.6, `${where}: place of a missing harmonic`));
        const say = page.text('m39-1-pulse-say'), m = /^(?:Harmonics? ([\d, and]+) (?:is|are) missing\.|None of the ten harmonics is missing\.) Number 9 is (\d+)% as strong as number 1\.$/.exec(say); assert(m, say); assert.deepEqual((m[1] || '').match(/\d+/g) || [], gone.map(String), `${where}: ${say}`); near(value(m[2]), 100 * all[8] / all[0], 0.51, `${where}: number 9`);
        assert.equal(page.text('m39-1-pulse-d-val'), percent + '%'); assert.equal(axes(svg(), ...still), fixed, 'a scale or the sawtooth has moved');
    }
    const [n9, saw9] = told(page, /Number 9 is (\d+)% as strong as number 1\. In the sawtooth it is only (\d+)% as strong/), narrow = u => u < 0.05 ? 1 : 0; near(n9, 100 * harmonic(narrow, 9) / harmonic(narrow, 1), 0.5, 'number 9 at 5%'); near(saw9, 100 * harmonic(u => u, 9) / harmonic(u => u, 1), 0.5, 'number 9 of the sawtooth');
    // The triangle: the sawtooth with its upper half folded down.
    const folded = u => u < 0.5 ? u : 1 - u; near(harmonic(folded, 3) / harmonic(folded, 1), 1 / 9, 1e-4, 'number 3 of the triangle'); near(harmonic(folded, 2), 0, 1e-6, 'number 2 of the triangle'); assert(page.words.includes('Only the odd harmonics 1, 3, 5 and so on are left. Number 3 is exactly one ninth as strong as number 1, which the figure rounds to 11%.'), 'the sentence about the triangle'); assert.equal(Math.round(100 / 9), 11);
    // One half and one third hold for the sawtooth. The square and the triangle have no harmonic 2 at all.
    assert.match(page.words, /In a sawtooth, number 2 is half as strong as number 1, and number 3 one third\./, 'the harmonics of the sawtooth'); for (const n of [2, 3]) near(harmonic(u => u, n) / harmonic(u => u, 1), 1 / n, 1e-4, `number ${n} of the sawtooth`); near(harmonic(u => u < 0.5 ? 1 : 0, 2), 0, 1e-6, 'number 2 of the square');
    begin();
}

// ---------- The sawtooth that is folded down ----------
function fold(html) {
    const page = open(html), svg = () => page.svg('m39-1-fold-view'), begin = starts(page, 'm39-1-fold-v-val', 'm39-1-fold-say'), names = Array.from({ length: 10 }, (_, i) => i + 1);
    const still = ['fold-volts', 'fold-size', 'fold-number', 'fold-start', ...names.map(n => 'fold-saw-' + n)], fixed = axes(svg(), ...still), V = scale(svg(), 'fold-volts', 'y'), SIZE = scale(svg(), 'fold-size', 'y'), top = tag => SIZE(num(tag, 'y'));
    /* Two periods from the left edge to the right one, and the voltage at one moment. */
    const wave = name => { const p = points(one(svg(), name)), a = p[0][0], b = p.at(-1)[0]; return p.map(([x, y]) => [2 * (x - a) / (b - a), V(y)]); }, at = (line, u) => { for (let i = 1; i < line.length; i++) if (u <= line[i][0]) { const [[a, v], [b, w]] = [line[i - 1], line[i]]; return b - a < 1e-9 ? w : v + (w - v) * (u - a) / (b - a); } return line.at(-1)[1]; };
    let last = null; assert.match(html, /id="m39-1-fold-v" min="25" max="50" step="1" value="50"/); assert.match(page.words, /Move the slider below from 5 V to 2\.5 V and watch the even harmonics shrink\./);
    for (let tenth = 50; tenth >= 25; tenth--) {
        page.set('m39-1-fold-v', tenth); const level = tenth / 10, where = `folded at ${level} V`, folded = u => { const v = FULL * u; return v > level ? level - (v - level) : v; }, line = wave('fold-trace'), sizes = names.map(n => harmonic(folded, n)), saw = names.map(n => harmonic(u => FULL * u, n)), gone = names.filter(n => sizes[n - 1] < 1e-3);
        for (let k = 0; k < 400; k++) { const u = (k + 0.5) / 200, part = u % 1; if (part > 0.01 && part < 0.99) { near(at(line, u), folded(part), 0.05, `${where}: voltage after ${u} periods`); near(at(wave('fold-start'), u), FULL * part, 0.05, 'the dashed sawtooth'); } }
        near(V(num(one(svg(), 'fold-level'), 'y1')), level, 0.02, `${where}: line`);
        for (const n of names) { near(top(one(svg(), 'fold-saw-' + n)), saw[n - 1], 0.01, `harmonic ${n} of the sawtooth`); const bars = marked(svg(), 'fold-bar-' + n); if (gone.includes(n)) { assert.equal(bars.length, 0, `${where}: harmonic ${n} is not there, and it has a bar`); continue; } assert.equal(bars.length, 1, `${where}: bar ${n}`); near(top(bars[0].tag), sizes[n - 1], 0.01, `${where}: harmonic ${n}`); }
        const none = marked(svg(), 'fold-gone'); assert.equal(none.length, gone.length, `${where}: words for missing harmonics`); none.forEach((t, i) => near(num(t.tag, 'x'), num(one(svg(), 'fold-saw-' + gone[i]), 'x') + 9, 0.6, 'place of a missing harmonic'));
        if (last) for (const n of [2, 4, 6, 8, 10]) assert(sizes[n - 1] <= last[n - 1] + 0.02, `${where}: harmonic ${n} grows`); last = sizes;
        const say = page.text('m39-1-fold-say'), share = n => 100 * sizes[n - 1] / sizes[0], m = /^(Nothing is folded|The part above ([\d.]+) V is folded down|The upper half is folded down)\. (?:Number 2 is (\d+)% as strong as number 1, and number 3 is (\d+)% as strong|The even harmonics are missing, and number 3 is (\d+)% as strong as number 1)\.$/.exec(say); assert(m, say);
        assert.equal(m[1].startsWith('Nothing'), level === FULL); assert.equal(m[1].startsWith('The upper half'), level === FULL / 2); if (m[2]) assert.equal(value(m[2]), level); if (m[5]) { assert.deepEqual(gone, [2, 4, 6, 8, 10]); near(value(m[5]), share(3), 0.51, `${where}: number 3`); } else { near(value(m[3]), share(2), 0.51, `${where}: number 2`); near(value(m[4]), share(3), 0.51, `${where}: number 3`); assert.equal(gone.length, 0); }
        assert.equal(page.text('m39-1-fold-v-val'), level + ' V'); assert.equal(axes(svg(), ...still), fixed, 'a scale or the sawtooth has moved'); if (tenth === 50) begin();
    }
}

// ---------- The building table, its drawing and its steps ----------
/* Circuit Toy reads the leading number and the letter behind it, and it stops at a comma (parse_engineering_value in its src/input.c). */
const typed = s => { const m = /^\s*([\d.]+)\s*([TGMkmunp]?)/.exec(s.replace('µ', 'u').replace('&micro;', 'u')); return Number(m[1]) * { T: 1e12, G: 1e9, M: 1e6, k: 1e3, '': 1, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12 }[m[2]]; };
function build(html) {
    const page = open(html), card = html.slice(html.indexOf('<!-- toy: synth-oscillator -->'), html.indexOf('<h3>Which notes come out too low?')), rows = Object.fromEntries([...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>[^<]*<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => [m[1], [plain(m[2]), plain(m[3])]])); assert.deepEqual(Object.keys(rows), ['I1', 'C1', 'S1', 'V5', 'RW', 'U1']);
    const steps = plain(/<ol>[\s\S]*?<\/ol>/.exec(card)[0]).replace(/&micro;/g, 'µ'); for (const text of [steps, ...Object.values(rows).map(r => r[0])]) assert(!/\d,\d/.test(text), `Circuit Toy stops at the comma of a number: ${text}`);
    // The two ends of each part in the table, against the wires of the drawing.
    const spec = page.drawings.find(s => /circuit of the building table/.test(s.title)); assert(spec, 'the circuit of the table is not drawn'); const net = netsOf({ spec }), parts = partsOf({ spec }), grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd), touch = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 1.5;
    const part = name => { const all = parts.filter(p => p.label === name); assert.equal(all.length, 1, `${name} is not in the drawing`); return all[0].terminals; }, place = p => grounds.some(g => touch(g, p) || (net(g) !== null && net(g) === net(p))) ? 'ground' : net(p), [box] = spec.blocks, port = parts.find(p => p.type === 'port').terminals.a; assert.equal(box.label, 'S1');
    const pins = { I1: [part('I1').in, part('I1').out], C1: [part('C1').a, part('C1').b], S1: [{ x: box.x, y: box.y - box.h / 2 }, { x: box.x, y: box.y + box.h / 2 }, { x: box.x - box.w / 2, y: box.y }], V5: [part('V5').plus, part('V5').minus], RW: [part('RW').b, part('RW').a, part('RW').wiper], U1: [part('U1').in_pos, part('U1').in_neg, part('U1').out] };
    const ask = { I1: /^from (\w+) to (\w+)$/, C1: /^between (\w+) and (\w+)$/, S1: /^IN (\w+), OUT (\w+), CTL (\w+)$/, V5: /^from (\w+) to (\w+)$/, RW: /^pin 1 (\w+), pin 2 (\w+), wiper (\w+)$/, U1: /^\+ input (\w+), − input (\w+), output (\w+)$/ }, found = new Map();
    for (const name in pins) { const m = ask[name].exec(rows[name][1]); assert(m, `${name}: ${rows[name][1]}`); m.slice(1).forEach((node, i) => { const pin = pins[name][i], here = place(pin) === null && touch(pin, port) ? 'port' : place(pin); assert(here !== null, `${name}: nothing is connected to pin ${i + 1}`); if (found.has(node)) assert.equal(here, found.get(node), `${name} is drawn at another node than ${node}`); found.set(node, here); }); }
    assert.equal(found.get('ground'), 'ground'); assert.equal(new Set(found.values()).size, 5, 'two nodes are joined in the drawing');
    for (const node of ['saw', 'ref', 'w', 'sq']) { const t = spec.texts.find(x => x.text === node); assert(t, `the drawing does not name ${node}`); const far = p => Math.hypot(p.x - t.x, p.y - t.y), close = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 41 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 40, y: w[i][1] + (b[1] - w[i][1]) * k / 40 })))).concat([port]).sort((a, b) => far(a) - far(b))[0]; assert(far(close) < 30, `${node} stands far from its wire`); assert.equal(touch(close, port) ? 'port' : place(close), found.get(node), `${node} stands beside another wire`); }
    // The steps: the table filled in as the program reads it, then the time to fill C and to empty it through the switch.
    const field = (name, key) => typed(new RegExp(key + ' ([\\d.]+ ?[TGMkmunpµ]?)').exec(rows[name][0])[1]), I = field('I1', 'I_high'), C = typed(rows.C1[0]), high = field('S1', 'On above'), low = field('S1', 'Off below'), ohm = field('S1', 'R_on');
    const f = (amp, farad) => 1 / (wait(() => amp, farad, low, v => v >= high, 1e-7) + wait(v => amp - v / ohm, farad, high, v => v <= low, 1e-10)), [half, first, tenfold, falls, base, more, letter, twice, quarter, from, to] = (() => { const m = /goes from 0 to 1, so type ([\d.]+) for RW\..*as f, about ([\d.]+) Hz\. Change C1 to ([\d.]+) nF.*falls to ([\d.]+) Hz\. Set C1 back to ([\d.]+) nF and I_high of I1 to ([\d.]+) µA \(type ([\d.]+u)\)\. The frequency is now ([\d.]+) Hz, twice that of step 1\. Set the wiper of RW to ([\d.]+)\..*falls from (\d+)% to about (\d+)%/.exec(steps); assert(m, `the steps read: ${steps}`); return m.slice(1).map((s, i) => i === 6 ? typed(s) : Number(s)); })();
    near(f(I, C), first, 0.5, 'frequency of the first step'); near(f(I, tenfold * 1e-9), falls, 0.05, 'frequency with the large capacitor'); assert.equal(base * 1e-9, C); near(letter, more * 1e-6, 1e-15, 'the value to type'); near(f(letter, C), twice, 0.5, 'frequency with twice the current'); near(twice / first, 2, 0.01, 'step 2 against step 1'); near(letter, amps(12), 1e-9, 'current of C4');
    const ref = typed(rows.V5[0]), D = share => 100 * (share * ref - low) / (high - low); near(D(half), from, 0.5, 'D at the first step'); near(D(quarter), to, 0.5, 'D at the last step');
    /* The program runs at most as fast as the clock on the wall, so the current has to stay on for longer than the steps take. */
    const on = field('I1', 'Width'), period = field('I1', 'Period'); assert(on >= 300 && period > on, `the current is on for ${on} s of ${period} s`); assert.equal(/I_low (\d+)/.exec(rows.I1[0])[1], '0');
    /* A DC Current has no way to ground but the open switch, and the program lays 1 TΩ beside it. Its own solver starts saw at 327,000 V (H/work/toy2/tools/build.js). */
    near(I * field('S1', 'R_off') / 2, 327000, 500, 'saw with a DC Current'); assert.match(plain(card), /I1 is a Pulse Current, because it has to begin at 0\. With a DC Current, the program would start with a huge voltage on C1\./, 'why I1 is a Pulse Current');
    assert.match(plain(card), /Its output limits are −15 and 15 V, so the square goes from −15 to 15 V\. In a real circuit, take a comparator, because an op-amp is slow to leave its limits/); near(told(page, /The sawtooth climbs from 0\.01 to 5 V about (\d+) times a second/)[0], first, 0, 'times a second and Hz');
    // The fold and the way around the whole part for somebody with a phone.
    assert(card.includes('<summary>First time in Circuit Toy? It is a free program for Windows.</summary>'), 'the head of the fold'); const inside = /<details>([\s\S]*?)<\/details>/.exec(card)[1]; assert(inside.includes('For ground, press <strong>G</strong> to place the symbol and <strong>W</strong> to wire it to the pin. To see a voltage on the scope, press <strong>P</strong> and click a pin.'), 'the fold does not say how to place a probe'); assert(inside.indexOf('type its node name') < inside.indexOf('Turn I1 with Ctrl+R until its arrow points to the pin with the name') && inside.includes('Turn I1 with Ctrl+R'), 'I1 points to a name that no pin has yet'); near(typed(/so 654&nbsp;nA is ([\d.]+n)\./.exec(inside)[1]), I, 1e-15, 'the example in the fold');
    const intro = plain(card.slice(0, card.indexOf('<table>'))); assert.match(intro, /Circuit Toy simulates circuits on a PC, which you need for this section\. On a phone, go on with the next section\. Build the oscillator from the table below\./);
}

// ---------- What the page says about the instrument ----------
function bench(html) {
    const page = open(html), circuits = require('../assets/synth-circuits.js'), { engine } = require('../assets/synth-lab.js'), code = fs.readFileSync(path.join(ROOT, 'assets/synth-lab.js'), 'utf8'), panel = fs.readFileSync(path.join(ROOT, 'assets/synth-circuits.js'), 'utf8'), css = fs.readFileSync(path.join(ROOT, 'assets/styles.css'), 'utf8');
    const O = circuits.CIRCUITS.oscillator, knobs = engine.SYNTH.oscillator.knobs, set = { ...engine.start.synth, detune: 0, root: 0, filter: false, envelope: false, lfo: false }, shown = (name, more) => O.knobs[name].shows(O.parts({ ...set, ...more })).replace(/\u00a0/g, ' ');
    // The keyboard is hidden while the circuit is open. The button reads Keys then. While the tune plays, a key moves the tune.
    assert.match(css, /\.sd\[data-circuit\] \.sd-keys \{ display: none; \}/); assert.match(code, /b\.textContent = on \? parts\.back : 'Circuit'/); assert.match(code, /kind: 'sd-synth'[^\n]*back: 'Keys'/); assert.match(code, /if \(tune\) me\.change\(\{ root: key \}\)/);
    assert.match(page.words, /To play notes yourself, stop the tune and tap “Keys”\. A keyboard takes the place of the circuit\. The button “Circuit” brings the circuit back\./); assert.match(page.words, /Stop the tune in the instrument and tap “Keys”\. The knob/); assert(!/or hold a key/.test(page.words), 'there is no key to hold while the circuit is open');
    // The first formula belongs to the first knob, and after that to the knob that was touched last. The swaps stand below the drawing.
    assert.match(panel, /knob = Object\.keys\(CIRCUITS\[view\]\.knobs\)\[0\]/); const [first] = told2(page, /The formula in the instrument belongs to the knob that you touched last\. At the start, this is ([A-Z][a-z ]+)\./); assert.equal(knobs[Object.keys(O.knobs)[0]].label, first, 'the first formula'); assert.match(panel, /knob\(k\) \{ if \(name && CIRCUITS\[view\]\.knobs\[k\]\) \{ knob = k;/); assert.match(code, /addEventListener\('focus', \(\) => \{ if \(shown && knobs\[name\]\[0\] === shown\) \{ sheet\.knob\(name\);/); assert(panel.indexOf('class="sd-sum"') < panel.indexOf('class="sd-draw"') && panel.indexOf('class="sd-draw"') < panel.indexOf('class="sd-swaps"'), 'the order above and below the drawing');
    // Octave: one step to the right, and what the knob shows beside the open circuit.
    const [before, after, thousand] = told2(page, /Turn Octave one step to the right\. The knob shows the current I, which doubles from ([\d.]+ nA) to ([\d.]+ µA)\. One µA \(microampere\) is ([\d,]+) nA/), k = knobs.octave, now = engine.position(k, set.octave); assert.equal(shown('octave'), before); assert.equal(shown('octave', { octave: k.value(now + 1) }), after); assert(now + 1 <= k.steps, 'Octave cannot go further'); near(typed(after) / typed(before), 2, 1e-4, 'twice the current'); near(value(thousand) * 1e-9, 1e-6, 1e-15, 'nA in one µA'); assert(page.words.includes(`Turn Octave back to ${before}.`));
    assert.deepEqual(O.picks.oscillatorC[1].slice(0, 2).map(v => v[1]), ['1 nF', '2 nF']);
    // Second voice shows a current beside the circuit and cents beside the keyboard.
    const [cent] = told(page, /The knob Second voice then shows cents\. Set it to (\d+) cents/), d = knobs.detune, p = engine.position(d, cent); assert.equal(d.show(d.value(p)), cent + ' cents', 'Second voice cannot be set to this'); assert.match(shown('detune', { detune: cent }), /nA$/);
    // The names in the first drawing. The buffer and the two charts are where the page says.
    const spec = O.draw(O.parts(set)), ids = spec.parts.map(q => q.id); for (const id of ['I', 'C', 'S', 'K1', 'K2', 'RW', 'I2']) assert(ids.includes(id), `${id} is not in the drawing`); assert.equal(spec.blocks.find(b => b.id === 'buffer').label, '×1'); assert.match(page.words, /The box ×1 is a buffer\. It copies the voltage of C and takes no current from it\. K2, RW and the second voice come further down\./); { const low = spec.texts.find(t => t.text === 'second voice'); assert(low && spec.texts.every(t => t.y <= low.y) && spec.blocks.find(b => b.id === 'twin').label.join(' ') === 'the same once more', 'the lowest row is not the second voice'); assert.match(page.words, /In the circuit of the instrument, the lowest row is a second voice\. It is built the same way and has its own current I2\./, 'what the second voice is'); } assert.match(code, /Left: the wave over 20 milliseconds\. Right: its spectrum/);
    assert.match(page.words, /the left chart above the knobs shows it\./); assert(code.indexOf('<div class="sd-screen">') > 0 && code.indexOf('<div class="sd-screen">') < code.indexOf("${parts.html.replace('<!--circuit-->'"), 'the charts are not above the knobs'); assert.match(page.words, /The right chart of the instrument shows them, low ones on the left and strong ones high up\./); { const depth = Number(/\bFLOOR = -(\d+)/.exec(code)[1]); assert(20 * Math.log10(2) / depth < 0.1, 'half as strong is more than a little lower'); assert.match(page.words, /The chart squeezes large differences, so half as strong is only a little lower there\./, 'the scale of the right chart'); } assert.match(page.words, /Choose Triangle in the instrument, and its left chart shows the same shape as the figure at 2\.5 V\./);
    // The left chart, as it is calculated without a sound: the share of the time in which the wave rises.
    const rises = wave => { const x = engine.still({ ...set, wave }, 48000, 48000); let up = 0; for (let i = 12; i < x.length; i++) up += x[i] > x[i - 12]; return up / (x.length - 12); }; /* over 12 samples, because the highest harmonics ripple */ assert(rises('saw') > 0.9, `the sawtooth rises for ${rises('saw')} of the time`); near(rises('triangle'), 0.5, 0.03, 'the triangle');
}
/* The words of a sentence, not turned into numbers. */
function told2(page, sentence) { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1); }

// ---------- The time to empty the capacitor ----------
/* An octave has 1,200 cents. The length of a period gives the error. */
const cents = (f, micro) => { const T = 1 / f; return 1200 * Math.log((T + micro * 1e-6) / T) / Math.log(2); };
/* The smallest steps in cents that people notice in pure tones, for 50, 60, 70 and 80 dB. Read from Table 1 of arXiv 2307.00084, printed page 7. */
const NOTICED = { 250: [17, 17, 17, 17], 1000: [6, 6, 5, 5], 2000: [3, 3, 3, 3], 4000: [4, 4, 4], 8000: [4, 4] }, range = f => [Math.min(...NOTICED[f]), Math.max(...NOTICED[f])];
function late(html) {
    const page = open(html), svg = () => page.svg('m39-1-late-view'); const begin = starts(page, 'm39-1-late-t-val', 'm39-1-late-say');
    const still = ['late-cents', 'late-hertz', 'late-start', 'late-heard'], fixed = axes(svg(), ...still), X = scale(svg(), 'late-hertz', 'x', Math.log, Math.exp), Y = scale(svg(), 'late-cents', 'y'), read = name => points(one(svg(), name)).map(([x, y]) => [X(x), Y(y)]);
    assert.deepEqual(read('late-curve'), read('late-start'), 'the named start is not the start');
    const heard = marked(svg(), 'late-heard').map(t => [X(num(t.tag, 'cx')), Y(num(t.tag, 'cy'))]), [c1, f1, a, b, f2, c3, f3] = told(page, /The dots stand at about (\d+) cents for ([\d,]+) Hz, (\d+) to (\d+) cents for ([\d,]+) Hz and (\d+) cents for ([\d,]+) Hz/); assert.deepEqual([c1, c1, f1, a, b, f2, c3, c3, f3], [...range(250), 250, ...range(1000), 1000, ...range(2000), 2000], 'the numbers of the article');
    [[f1, c1], [f2, (a + b) / 2], [f3, c3]].forEach(([f, c], i) => { near(heard[i][0] / f, 1, 0.005, 'frequency of a dot'); near(heard[i][1], -c, 0.05, 'height of a dot'); });
    { const [micro, only, again, from] = told(page, /Where the line runs below a dot, people can notice the error\. At (\d+) µs, it runs below only the dot at ([\d,]+) Hz\. At higher notes, the error grows faster than the smallest step\. So with (\d+) µs, people can notice the error in pure tones from about ([\d,]+) Hz up\./); assert.equal(again, micro); assert.deepEqual(heard.filter(([f, c]) => -cents(f, micro) < c).map(([f]) => Math.round(f / 50) * 50), [only], 'the dots above the line');
        // Below the named frequency the error is smaller than every step of the table, from there on it is larger, and the distance grows.
        const [at, step, µs, error] = told(page, /For ([\d,]+) Hz, Table 1 gives (\d+) cents from 50 to 70 dB, and (\d+) µs makes an error of ([\d.]+) cents there\./); assert.deepEqual(range(at), [step, step], 'the step at the higher frequency'); near(error, cents(at, µs), 0.05, 'the error at the higher frequency'); let ahead = 1; for (const f of Object.keys(NOTICED).map(Number)) { const more = cents(f, micro) / range(f)[1]; if (f < from) assert(cents(f, micro) < range(f)[0], `people notice the error at ${f} Hz already`); else { assert(more > ahead, `the error at ${f} Hz`); ahead = more; } } }
    for (let k = 0; k <= 20; k++) {
        page.set('m39-1-late-t', k); const micro = k / 10, line = read('late-curve'); near(line[0][0], 200, 1, 'start of the line'); near(line.at(-1)[0], 8000, 40, 'end of the line');
        for (const [f, c] of line) { near(c, -cents(f, micro), 0.06, `${micro} µs: error at ${f} Hz`); assert(c >= -30 && c <= 0.02, 'the line leaves its chart'); }
        const say = page.text('m39-1-late-say'); if (k) { const m = /^A tone of 440 Hz is ([\d.]+) cents too low, one of 2,000 Hz is ([\d.]+) cents too low and one of 7,040 Hz is ([\d.]+) cents too low\.$/.exec(say); assert(m, say); [440, 2000, 7040].forEach((f, i) => near(value(m[i + 1]), cents(f, micro), 0.051, `${micro} µs: the sentence for ${f} Hz`)); } else assert.equal(say, 'C is empty at once, so every tone is in tune.');
        assert.equal(page.text('m39-1-late-t-val'), `${micro} µs`); assert.equal(axes(svg(), ...still), fixed, 'a scale, a dot or the start has moved');
    }
    const [f, T, g, G, part] = told(page, /At (\d+) Hz a period lasts ([\d,]+) µs, and one more changes little\. At ([\d,]+) Hz it lasts only (\d+) µs, and one more makes the note ([\d.]+)% too low/); near(T, 1e6 / f, 0.5, 'period of A4'); assert.equal(g, 16 * f); near(G, 1e6 / g, 0.5, 'period of the high note'); near(part, 100 * (1 - G / (G + 1)), 0.05, 'error in percent');
    { const [micro, c, at] = told(page, /With (\d+) µs, the error reaches (\d+) cent at about ([\d,]+) Hz/); near(cents(at, micro), c, 0.02, 'where the error reaches one cent'); assert(cents(1.01 * at, micro) > cents(at, micro)); assert.match(page.words, /580 Hz, so in the best case people notice it from there up\./, 'from where people notice the error in a sawtooth'); }
    begin();
}

// ---------- The numbers of the text ----------
function words(html) {
    const page = open(html), T = key => 1000 / hertz(key);
    near(told(page, /On the lowest key, this happens (\d+) times a second/)[0], hertz(0), 0.5, 'the lowest key');
    { const [Q, I, s, ms] = told(page, /The (\d+) nC has arrived after 5 ÷ (\d+) = ([\d.]+) s, or ([\d.]+) ms/), run = wait(() => I * 1e-9, FARAD, 0, v => v >= FULL, 1e-6); near(Q * 1e-9, FARAD * FULL, 1e-15, 'charge of a full capacitor'); near(I, amps(0) * 1e9, 0.5, 'current of the lowest key'); near(s, run, 6e-5, 'time to fill in s'); near(ms, 1000 * run, 0.06, 'time to fill in ms'); assert.match(html, /1\\ \\text\{nF\} \\cdot 5\\ \\text\{V\} = 5\\ \\text\{nC\}/); }
    { const [f, C, V, nano, micro] = told(page, /I = (\d+) Hz × (\d+) nF × (\d+) V = ([\d,]+) nA\. That is ([\d.]+) µA/), run = 1 / wait(() => nano * 1e-9, C * 1e-9, 0, v => v >= V, 1e-7); assert.deepEqual([f, C, V], [440, 1, 5]); near(run / f, 1, 5e-4, 'the current of the example plays another note'); near(micro, nano / 1000, 1e-9, 'µA and nA'); }
    near(told(page, /the current is ([\d.]+) times as large\. The steps multiply, so after twelve it has doubled/)[0], hertz(1) / hertz(0), 0.0005, 'one key'); near(hertz(12) / hertz(0), 2, 1e-9, 'twelve keys'); { const [n, f, g] = told(page, /C4, one octave above C3, needs ([\d,]+) nA and sounds at ([\d.]+) Hz\. A4 sounds at (\d+) Hz, as in the example/); near(n, amps(12) * 1e9, 0.5, 'current of C4'); near(f, hertz(12), 0.051, 'C4'); near(g, hertz(21), 1e-9, 'A4'); }
    { const [f, two, three] = told(page, /on the lowest key ([\d.]+) times a second\. The others lie at the multiples ([\d.]+) Hz, ([\d.]+) Hz/); near(f, hertz(0), 0.05, 'first harmonic'); near(two, 2 * f, 0.001, 'second harmonic'); near(three, 3 * f, 0.001, 'third harmonic'); }
    // The switch that empties C, and the probe that takes current from it.
    { const [ohm, micro, , , milli] = told(page, /some resistance, (\d+) Ω in the table for Circuit Toy\. It takes ([\d.]+) µs to bring (\d+) nF from (\d+) V to (\d+) mV/); near(micro, 1e6 * wait(v => -v / ohm, FARAD, FULL, v => v <= milli / 1000, 1e-11), 0.005, 'time to empty C through the switch'); assert.match(page.words, /R_on 100 Ω/); }
    { const [mega, V, , nano, source, f] = told(page, /A probe with (\d+) MΩ takes (\d+) V ÷ (\d+) MΩ = (\d+) nA when C is full\. The current source gives only (\d+) nA on the lowest key, and the note falls to (\d+) Hz/); near(nano, 1000 * V / mega, 1e-9, 'current into the probe'); near(f, 1 / wait(v => source * 1e-9 - v / (mega * 1e6), FARAD, 0, v => v >= FULL, 1e-7), 0.5, 'the note with a probe'); }
    { assert.match(page.words, /A current tells how much charge arrives in each second\. With one ampere, that is one coulomb\. With one nanoampere \(nA\), it is one nanocoulomb \(nC\), a billionth of a coulomb\./, 'the charge in each second'); assert.match(page.words, /Multiply both sides of the equation for f by C · 5 V\. That gives I = f · C · 5 V\. So I = 440 Hz/); near(Math.sin(4 * Math.PI * 0.25), 0, 1e-12, 'sine of 180 degrees'); assert.match(page.words, /the angle is π, which is 180°, and its sine is 0\./); }
    // The rise in the figure, the scale of the bars, the second voice, the comparator LM393 and a part that is off by 1%.
    { const [nano, farad, volts, perMilli] = told(page, /rises by I ÷ C = (\d+) nA ÷ (\d+) nF = (\d+) V per second\. The voltage never gets that far, because S empties C at 5 V\. In one millisecond it rises by ([\d.]+) V, as in the figure/); near(volts, nano / farad, 0.5, 'rise in a second'); near(perMilli, volts / 1000, 1e-9, 'rise in a millisecond'); near(volts, FULL * hertz(0), 0.5, 'rise at the lowest key'); }
    { const [V, scale] = told(page, /Each bar in the figure shows the result of this formula times 2 · (\d+) V ÷ π = ([\d.]+) V/); assert.equal(V, FULL); for (const [n, D] of [[1, 0.5], [3, 0.25], [9, 0.05]]) near(scale * Math.abs(Math.sin(n * Math.PI * D)) / n, harmonic(u => u < D ? FULL : 0, n), 0.005, `bar ${n} from the formula`); }
    { const [c, s] = told(page, /Set it to (\d+) cents and hold the lowest key\. Two tones now drift in and out of step, and one round takes ([\d.]+) s/); let a = 0, b = 0, t = 0; const f = hertz(0), g = f * Math.pow(Math.pow(2, 1 / 1200), c); while (b - a < 1) { t += 1e-4; a += f * 1e-4; b += g * 1e-4; } near(s, t, 0.05, 'one round of the two voices'); }
    { const [alone, both] = told(page, /The common comparator LM393 typically needs ([\d.]+) µs\. With it, the total is close to (\d+) µs, the right end of the slider\./); near(both, alone + 1e6 * wait(v => -v / 100, FARAD, FULL, v => v <= 0.01, 1e-11), 0.1, 'switch and LM393 together'); assert.match(html, /id="m39-1-late-t" min="0" max="20"/); assert.equal(both, 2);
        const [total] = told(page, /K1 needs time too\. We assume (\d+) µs for both together, which takes a fast comparator\./), rest = total - 1e6 * wait(v => -v / 100, FARAD, FULL, v => v <= 0.01, 1e-11); assert(rest > 0 && rest < alone, 'K1 has to be faster than the LM393'); }
    { const [nano, high] = told(page, /with an LM393, typically (\d+) nA flows into C, and the lowest key sounds (\d+) cents too high/); near(high, 1200 * Math.log2(1 / wait(() => amps(0) + nano * 1e-9, FARAD, 0, v => v >= FULL, 1e-7) / hertz(0)), 0.5, 'the current from the comparator'); }
    { const [more, low] = told(page, /a capacitance that is (\d+)% too large makes every note (\d+) cents too low, and every real capacitor slowly loses charge/); near(low, -1200 * Math.log2(1 / wait(() => amps(0), FARAD * (1 + more / 100), 0, v => v >= FULL, 1e-7) / hertz(0)), 0.5, 'a capacitor that is too large'); }
    // The practice question. The real answer box says what it accepts.
    { const s = page.asked.find(t => t.id === 'study-39-1-p1'); assert(s, 'the question is missing'); near(s.expected, 1e6 * 220 * 2e-9 * 5, 1e-9, 'answer of the question'); near(1 / wait(() => s.expected * 1e-6, 2e-9, 0, v => v >= FULL, 1e-7) / 220, 1, 5e-4, 'the answer plays another note'); assert(/2 nF/.test(s.question) && /220 Hz/.test(s.question) && /microamperes/.test(s.question)); assert(s.unit === 'µA' && s.hint && s.tolerance <= 0.05);
        const { context } = createLessonContext(html), takes = typed => vm.runInContext(`AD.checkAnswerText(${JSON.stringify(typed)}, 'µA', ${s.expected}, ExerciseWidget.toleranceFraction(${s.expected}, ${s.tolerance})).ok`, context); for (const typed of ['2.2', '2.2 µA', '2200 nA', '2.21']) assert(takes(typed), `the question refuses ${typed}`); for (const typed of ['1.1', '0.44', '0.088', '4.4', '2.2 nA', '2.4']) assert(!takes(typed), `the question accepts ${typed}`);
        for (const [slip, v] of [[/If you got ([\d.]+) µA, you kept 1 nF/, 220 * 1e-9 * 5], [/If you got ([\d.]+) µA, you left out the 5 V/, 220 * 2e-9]]) near(value(slip.exec(s.solution)[1]), 1e6 * v, 1e-9, 'a slip in the solution'); }
    // The choice question: the lowest harmonic that a pulse of 20% lacks.
    { const [D] = told(page, /You set the pulse width to (\d+)%/), box = html.slice(html.indexOf('You set the pulse width to') - 200), right = /data-answer="(\w)"/.exec(box)[1], options = Object.fromEntries([...box.matchAll(/<li data-k="(\w)">Harmonic (\d+)/g)].map(m => [m[1], Number(m[2])])), lacks = n => harmonic(u => u < D / 100 ? 1 : 0, n) < 1e-4; let least = 1; while (!lacks(least)) least++;
        assert.equal(options[right], least, 'the right option'); assert.equal(Object.keys(options).length, 4); near(told(page, /holds only ([\d.]+) of its swing/)[0], 2 * D / 100, 1e-9, 'swing of harmonic 2'); near(told(page, /holds ([\d.]+) of its swing, and a part/)[0], 4 * D / 100, 1e-9, 'swing of harmonic 4'); assert(lacks(20) && /Number 20 is missing too/.test(page.words)); }
}

// ---------- What the sources are and what they say ----------
/* The first version called a review article a study and said that the CEM3340 works like the circuit of the page. */
function sources(html) {
    const page = open(html), dots = marked(page.svg('m39-1-late-view'), 'late-heard'); assert.equal(dots.length, 3);
    const text = page.words + ' ' + plain(page.svg('m39-1-late-view')); assert(!/\b(?:a|the|this|same) study\b|study with/i.test(text), 'the page calls the review article a study'); assert(!/\bcompared\b[^.]*\btones?\b/.test(text.replace('strong the harmonic is compared with the others', '')), 'the page says how the steps were measured, and the article does not');
    assert.match(text, /The numbers come from a review article about hearing, named at the end of this page\./); assert.match(text, /The article took them from two books and does not say who measured them, or how\. We did not open the books\./); assert.match(text, /dots: just noticed, pure tones/); assert.match(text, /Table 1 on page 7 \(page 8 of the PDF\)/); for (const book of ['“The Science of Musical Sound” by J. R. Pierce', '“Architectural Acoustics” by M. Long']) assert(text.includes(book), `the page does not name ${book}`);
    // The chip: 100 µA fill 1 nF up to 5 V and empty it again. That gives the 10 kHz of its formula, f = 3 · I ÷ (2 · 15 V · C). The circuit of the page would give twice as much.
    const turns = (up, down) => { const n = 1e-4, dt = 1e-10; let v = 0, t = 0; while (v < FULL) { v += n / FARAD * dt; t += dt; } if (down) while (v > 0) { v -= n / FARAD * dt; t += dt; } return 1 / t; }, sheet = 3 * 1e-4 / (2 * 15 * FARAD); near(turns(true, true) / sheet, 1, 0.001, 'the triangle of the chip'); near(turns(true, false) / sheet, 2, 0.002, 'the sawtooth of the page');
    const [farad, , kilo] = told(page, /One capacitor with (\d+) nF is enough for (\d+) Hz to (\d+) kHz/); near(3 * 1e-4 / (2 * 15 * farad * 1e-9), kilo * 1000, 1, 'the upper end of the chip'); assert.match(text, /This chip has no switch S\. Its current turns around and empties the capacitor at the same pace\. That makes a triangle\. A part shown on page 1 turns it into a sawtooth\. The formula on page 3 divides the current by the capacitance too\./); assert(!/work this way too/.test(text), 'the chip does not work like the circuit of the page');
    assert.match(text, /Page 4 says why high notes are too low: above 5 kHz the time of the comparator, and above 100 µA a small resistance in the transistor that makes the current\./); assert.match(text, /5 kHz and 100 µA, above which the CEM3340 gets too low/);
    // The interview: one ohm in the transistor makes every period longer by the same time.
    const longer = f => { const I = f * FARAD * FULL; let less = I; for (let k = 0; k < 60; k++) less = I * Math.exp(-less / 0.0257); return FARAD * FULL / less - FARAD * FULL / I; }; near(longer(7040) / longer(440), 1, 0.002, 'a fixed time from a resistance'); assert.match(text, /A small resistance in it adds a fixed time too\./);
}

// ---------- The marked numbers ----------
function marks(html) {
    const all = promises.find(html); assert.equal(all.length, (html.match(/\bdata-promise=/g) || []).length, 'a marked number cannot be read'); assert.equal(all.length, 6, 'three keys, the lower octave with 2 nF, and two pulses are marked');
    for (const { kind, at, text } of all) {
        const { goal } = promises.read(kind, at, text), set = Object.fromEntries(at.split(',').map(s => s.split(':')));
        if (kind === 'pitch') { const nano = Number(set.oscillatorC || 1), f = 1 / wait(() => amps(Number(set.key)), nano * FARAD, 0, v => v >= FULL, 1e-8); near(1200 * Math.log2(goal / f), 0, 1, `${text} (${at}), in cents`); }
        else { assert.equal(kind, 'width'); let n = 1; while (harmonic(u => u < set.width ? 1 : 0, n) > 1e-4) n++; assert.equal(goal, n, `${text} (${at})`); }
    }
    // What the text says about the knobs, against the instrument itself.
    require('../assets/synth-circuits.js'); const { SYNTH, KEYS } = require('../assets/synth-lab.js').engine, knobs = SYNTH.oscillator.knobs, ends = k => [k.value(0), k.value(k.steps)];
    assert.deepEqual(ends(knobs.width).map(v => Math.round(100 * v)), [5, 50], 'the ends of Pulse width'); assert.equal(KEYS, 25, 'the keys of the instrument'); assert.match(html, /id="m39-1-pulse-d" min="5" max="50"/); assert.match(html, /id="m39-1-keys-k" min="0" max="24"/);
    assert.match(html, /SynthLab\.synth\('m39-1-voice', \{ blocks: \['oscillator'\], open: 'oscillator', circuit: true/);
}

const PARTS = { fill, keys, pulse, fold, build, bench, late, words, sources, marks };
const PLANTS = [
    ['fill', 'the voltage rises too fast', 'T = 1000 * C * TOP / I', 'T = 950 * C * TOP / I'],
    ['fill', 'C is emptied at 5.2 V in the drawing', "p.push([t, TOP], [t, 0])", "p.push([t, TOP + 0.2], [t, 0])"],
    ['fill', 'the button gives half an octave', "['m39-1-fill-double', 12]", "['m39-1-fill-double', 6]"],
    ['fill', 'the scale follows the current', 'const SPAN = 10,', 'let SPAN = 10; el(\'m39-1-fill-i\').addEventListener(\'input\', () => { SPAN = 20; }); const'],
    ['fill', 'the names of the notes are one octave off', '(3 + Math.floor(key / 12))', '(4 + Math.floor(key / 12))'],
    ['keys', 'each key adds the same current', 'const hertz = key => LOWEST * Math.pow(2, key / 12)', 'const hertz = key => LOWEST * (1 + key / 12)'],
    ['keys', 'the wrong bar has the color', 'k === key ? K.warn', 'k === 24 - key ? K.warn'],
    ['pulse', 'the pulse is high while the sawtooth is higher', '[X(k), LOW], [X(k), HIGH], [X(k + D), HIGH], [X(k + D), LOW], [X(k + 1), LOW]', '[X(k), HIGH], [X(k), LOW], [X(k + D), LOW], [X(k + D), HIGH], [X(k + 1), HIGH]'],
    ['pulse', 'the bars forget the width', 'Math.abs(Math.sin(n * Math.PI * D))', 'Math.abs(Math.sin(n * Math.PI / 2))'],
    ['pulse', 'the bars lack the factor 1/n', '2 * TOP / (Math.PI * n) *', '2 * TOP / Math.PI *'],
    ['pulse', 'the sentence names other harmonics', 'n * percent % 100 === 0', 'n * percent % 50 === 0'],
    ['pulse', 'a wrong share in the text', 'Number 9 is 70% as strong as number 1. In', 'Number 9 is 90% as strong as number 1. In'],
    ['fold', 'the wave is cut off and not folded', 'V(2 * volts - TOP)', 'V(volts)'],
    ['fold', 'the bars forget the fold', 'const v = size(n, a); if', 'const v = size(n, 1); if'],
    ['fold', 'the jump back to 0 V is left out of the bars', ' - (2 * a - 1), ', ', '],
    ['fold', 'the sentence calls harmonic 3 as strong as in the sawtooth', '${share(3)}% as strong as number 1.`', '33% as strong as number 1.`'],
    ['build', 'a value with a comma in the table', 'I_high 654&nbsp;nA', 'I_high 1,308&nbsp;nA'],
    ['build', 'a value with a comma in a step', '1.308&nbsp;&micro;A (type 1.308u)', '1,308&nbsp;nA'],
    ['build', 'the current stays on for one second', 'Width 500&nbsp;s', 'Width 1&nbsp;s'],
    ['build', 'the value to type is a thousand times too small', '(type 1.308u)', '(type 1.308n)'],
    ['build', 'the drawing has the inputs of U1 the wrong way around', '[[25, 60], [25, 40], [307, 40]]', '[[25, 60], [25, 40], [300, 40], [300, 60], [307, 60]]'],
    ['build', 'the control pin of S1 hangs in the air', ', [[118, 40], [118, 85], [140, 85]]', ''],
    ['build', 'V5 is not connected to RW', '[[225, 85], [272, 85]], ', ''],
    ['build', 'a node has the name of another one', "y: 79, text: 'ref', size: 13, anchor: 'start', color: '#6ee7ff' }, { x: 303, y: 92, text: 'w'", "y: 79, text: 'w', size: 13, anchor: 'start', color: '#6ee7ff' }, { x: 303, y: 92, text: 'ref'"],
    ['build', 'the fold does not name Windows', 'Circuit Toy? It is a free program for Windows.</summary>', 'Circuit Toy?</summary>'],
    ['build', 'step 2 doubles the frequency of the large capacitor', 'The frequency is now 262&nbsp;Hz, twice that of step 1.', 'The frequency doubles to 262&nbsp;Hz.'],
    ['build', 'no reason for the Pulse Current', 'With a DC Current, the program would start with a huge voltage on C1.', 'It is not a DC Current.'],
    ['build', 'I1 has to point to a name that is not there yet', 'Press <strong>N</strong>, click a pin and type its node name. Turn I1 with Ctrl+R until its arrow points to the pin with the name <span class="mono">saw</span>.', 'Turn I1 with Ctrl+R until its arrow points to the pin with the name <span class="mono">saw</span>. Press <strong>N</strong>, click a pin and type its node name.'],
    ['build', 'a wrong frequency with the large capacitor', 'falls to 13.1&nbsp;Hz', 'falls to 1.31&nbsp;Hz'],
    ['bench', 'a key to hold while the keyboard is hidden', 'Tap Play to hear a tune.', 'Tap Play to hear a tune, or hold a key.'],
    ['bench', 'the first formula belongs to another knob', 'At the start, this is Pulse width', 'At the start, this is Octave'],
    ['bench', 'nobody says what the second voice is', ' In the circuit of the instrument, the lowest row is a second voice. It is built the same way and has its own current I2.', ''],
    ['bench', 'half as strong stands at half the height', 'The chart squeezes large differences, so half as strong is only a little lower there.', 'Half as strong is half as high.'],
    ['pulse', 'every wave has the harmonics of the sawtooth', 'In a sawtooth, number 2 is', 'Number 2 is'],
    ['bench', 'a current that the knob does not show', 'to 1.3081 µA', 'to 1.3803 µA'],
    ['bench', 'cents that the knob cannot reach', 'Set it to 5 cents', 'Set it to 50 cents'],
    ['bench', 'the lesson forgets to stop the tune', 'stop the tune and tap “Keys”', 'tap “Keys”'],
    ['late', 'an error that people notice at another dot', 'below only the dot at 2,000 Hz', 'below only the dot at 1,000 Hz'],
    ['late', 'nobody notices the error above 2,000 Hz', 'the error in pure tones from about 2,000 Hz up', 'the error in pure tones only at 2,000 Hz'],
    ['late', 'people notice the error from 1,000 Hz', 'the error in pure tones from about 2,000 Hz up', 'the error in pure tones from about 1,000 Hz up'],
    ['late', 'a wrong step at 4,000 Hz', 'Table&nbsp;1 gives 4 cents from 50', 'Table&nbsp;1 gives 7 cents from 50'],
    ['late', 'the time counts twice', 'Math.log2(1 + f * micro * 1e-6)', 'Math.log2(1 + 2 * f * micro * 1e-6)'],
    ['late', 'a dot at the wrong height', '[2000, 3]', '[2000, 6]'],
    ['late', 'cents with 100 in an octave', '1200 * Math.log2', '100 * Math.log2'],
    ['words', 'the example leaves out the 5 V', '440 Hz × 1 nF × 5 V = 2,200 nA', '440 Hz × 1 nF × 5 V = 440 nA'],
    ['words', 'the question expects the current for 1 nF', 'expected: 2.2,', 'expected: 1.1,'],
    ['words', 'the question takes 2.4 µA', 'tolerance: 0.03', 'tolerance: 0.1'],
    ['words', 'another option counts as right', 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="b"'],
    ['words', 'the probe takes nothing', 'the note falls to 69 Hz', 'the note falls to 125 Hz'],
    ['words', 'a wrong current for C4', 'C4, one octave above C3, needs 1,308 nA', 'C4, one octave above C3, needs 1,380 nA'],
    ['words', 'an ampere brings a coulomb in no named time', 'With one ampere, that is one coulomb.', 'One ampere brings one coulomb.'],
    ['words', 'the switch and K1 need 1 µs each', 'We assume 1 µs for both together', 'We assume 1 µs for each'],
    ['words', 'only the capacitor that is too large loses charge', 'and every real capacitor slowly loses charge', 'and it slowly loses charge'],
    ['words', 'a wrong rise in a second', '1 nF = 654 V per second', '1 nF = 6,540 V per second'],
    ['words', 'the bars have half the scale', '2 · 5 V ÷ π = 3.18 V', '2 · 5 V ÷ π = 1.59 V'],
    ['words', 'the two voices need too long', 'one round takes 2.6 s', 'one round takes 5.2 s'],
    ['words', 'the LM393 pulls the note down', 'sounds 65 cents too high', 'sounds 6.5 cents too high'],
    ['late', 'one cent at the wrong frequency', '1 cent at about 580 Hz', '1 cent at about 2,000 Hz'],
    ['sources', 'the review article is called a study', 'The numbers come from a review article about hearing, named at the end of this page.', 'The dots come from a study in which people compared pure tones.'],
    ['sources', 'the label speaks of a study', 'dots: just noticed, pure tones', 'dots: just noticed in a study'],
    ['sources', 'the chip has the circuit of the page', 'This chip has no switch S.', 'This chip works like the circuit of this page.'],
    ['sources', 'the time of the comparator counts at every note', 'above 5 kHz the time of the comparator, and above 100 µA', 'the time of the comparator and'],
    ['marks', 'the octave lower with 2 nF goes the wrong way', '>65.41 Hz<', '>261.63 Hz<'],
    ['marks', 'a missing harmonic that is there', 'data-at="wave:square,width:0.25">4<', 'data-at="wave:square,width:0.25">3<'],
];
if (require.main === module) {
    for (const part of Object.values(PARTS)) part(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](HTML.replaceAll(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 39-1: the capacitor with 61 currents, 25 keys, 46 pulses and 26 folded waves with ten harmonics each, the building table with its drawing, 21 times to empty C, the example, both answers and ${promises.find(HTML).length} marked numbers. ${PLANTS.length} planted mistakes are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser(place = {}) { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-1',
    labs: [['m39-1-fill', ['view'], ['double', 'double', 'half', 'half', 'half'], [['i', -24], ['i', 36]]], ['m39-1-keys', ['view'], [], [['k', 9], ['k', 24]]], ['m39-1-pulse', ['view'], [], [['d', 5], ['d', 25], ['d', 50]]], ['m39-1-fold', ['view'], [], [['v', 25], ['v', 40]]], ['m39-1-late', ['view'], [], [['t', 0], ['t', 20]]]],
    plants: [
        ['the sentence below the current is pushed out of the window', '<div class="ga-step-text lc-say" aria-live="polite" id="m39-1-fill-say">', '<div class="ga-step-text lc-say" style="margin-top:400px" aria-live="polite" id="m39-1-fill-say">', 'out of view'],
        ['a button is too low for a finger', 'class="ga-step-button" id="m39-1-fill-half"', 'class="ga-step-button" style="min-height:20px;height:20px;padding-block:0" id="m39-1-fill-half"', 'a button is too small']
    ], ...place
}); }
module.exports = { browser };

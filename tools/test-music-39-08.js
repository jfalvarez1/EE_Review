#!/usr/bin/env node
'use strict';

// Lesson 39-8: where the moving gaps of a phaser come from.
//
// The test works everything out a second way, from complex cascading of (j f/fc - 1)/(j f/fc + 1) and the Shockley JFET model:
//   arrow   all 41 slider positions: complex cascade of 4 stages, total phase, vector average (dry + wet)/2, circle geometry, and bars.
//   sweep   all 33 combinations (11 gate voltages × 2/4/6 stages): independent Shockley JFET resistance, corner frequency, exact notch roots, plotted dB curve, and fixed axes [30, 6000 Hz].
//   words   worked examples, 100% sweep bounds, practice answers and slips, choice question, interview answer, and 2N5457 datasheet/EOL facts.
//   board   mounted SynthLab.pedals('m39-8-phaser'), board.set({ swirl: 0.6 }) start (833 kΩ / 0.60 Hz), open/closed knobs, and all four data-promise="gap" spans.
//   build   the Circuit Toy 1-stage schematic read back pin by pin (including J1 drain/gate/source and VG polarity) against every row of the build table.
//
//   --browser   tools/lab-tour.js operates both silent labs (slider + 2/4/6 stage buttons) at 390×664 and 1043×900, checking visibility, fixed heights, touch targets, and planted mistakes.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), { netsOf, partsOf } = require('./drawn-circuit'), promises = require('./fixtures/music-promises.js');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-08.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');
require('../assets/synth-circuits.js'); const ENGINE = require('../assets/synth-lab.js').engine, PARTS_OF = globalThis.SynthCircuits.CIRCUITS;

const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
const value = s => Number(String(s).replace(/−/g, '-').replace(/,/g, '').replace(/k$/, '000'));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&minus;/g, '−').replace(/&Omega;/g, 'Ω').replace(/\s+/g, ' ').replace(/ ([.,?])/g, '$1').trim();
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
const three = v => Number(v.toPrecision(3)), says = (words, sentence) => assert(words.includes(sentence), `the page does not say: ${sentence}`);

function linearScale(svg, name, side) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), value(t.words)]);
    assert(all.length > 1, `axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0);
    for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of "${name}"`);
    return p => v0 + (p - p0) * per;
}
function logScale(svg, name) {
    const all = marked(svg, name).map(t => [num(t.tag, 'x'), value(t.words)]);
    assert(all.length > 2, `log axis "${name}" has ${all.length} labels`);
    const [[x0, f0], [x1, f1]] = [all[0], all.at(-1)], span = Math.log(f1 / f0) / (x1 - x0);
    for (const [x, f] of all) near(f0 * Math.exp((x - x0) * span), f, 0.02 * f, `log tick of "${name}"`);
    return x => f0 * Math.exp((x - x0) * span);
}
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], drawings = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec);
    context.keepDrawing = (spec, svg) => drawings.push({ spec, svg });
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { const svg = draw.call(this, spec); keepDrawing(spec, svg); return svg; }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, el, fire, set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}

// ---------- Independent complex cascade + Shockley JFET model ----------
const IDSS = 3e-3, VP = -3.06, OHM_V = 1560, R2_OHM = 24e3, C_F = 47e-9;
function stageCorner(vgs) {
    const ov = Math.max(0, vgs - VP), gJ = ov / OHM_V, gTot = gJ + 1 / R2_OHM;
    return gTot / (2 * Math.PI * C_F);
}
/* Complex multiplication of N copies of H1 = (j x - 1) / (j x + 1), averaged with dry 1. */
function cascadeAvg(f, fc, n) {
    const x = f / fc, d = 1 + x * x, a = (x * x - 1) / d, b = 2 * x / d;
    let re = 1, im = 0;
    for (let i = 0; i < n; i++) [re, im] = [re * a - im * b, re * b + im * a];
    const phase = n * (Math.PI - 2 * Math.atan(x));
    return { re, im, phase, deg: phase * 180 / Math.PI, avg: Math.hypot(1 + re, im) / 2 };
}
function notchRoots(fc, n) {
    /* Independently find roots where cos(phase/2) = 0 by bisection across log frequency. */
    const roots = [];
    let prevF = 10, prevC = Math.cos(cascadeAvg(prevF, fc, n).phase / 2);
    for (let i = 1; i <= 1200; i++) {
        const curF = 10 * Math.pow(2000, i / 1200), curC = Math.cos(cascadeAvg(curF, fc, n).phase / 2);
        if (prevC * curC <= 0) {
            let lo = prevF, hi = curF, cLo = prevC;
            for (let k = 0; k < 60; k++) { const m = Math.sqrt(lo * hi), cM = Math.cos(cascadeAvg(m, fc, n).phase / 2); if (cLo * cM <= 0) hi = m; else { lo = m; cLo = cM; } }
            roots.push(Math.sqrt(lo * hi));
        }
        prevF = curF; prevC = curC;
    }
    return roots;
}

// ---------- Parts of the test ----------
function arrow(html) {
    const p = open(html), fc = stageCorner(-2.735), base = Math.SQRT2 + 1;
    let zeros = 0, peaks = 0;
    for (let k = 0; k <= 40; k++) {
        p.set('m39-8-arrow-k', k);
        const f = fc * Math.pow(base, (k - 20) / 10), c = cascadeAvg(f, fc, 4), svg = p.svg('m39-8-arrow-view');
        const pbar = one(svg, 'arrow-pbar'), sbar = one(svg, 'arrow-sbar');
        near(num(pbar, 'width') / 136, c.deg / 720, 0.01, `k=${k} phase bar`);
        near(num(sbar, 'width') / 136, c.avg, 0.01, `k=${k} sum bar`);
        const pct = Math.round(100 * c.avg);
        if (pct === 0) zeros++; if (pct === 100) peaks++;
        const say = p.text('m39-8-arrow-say');
        says(say, `${Math.round(f).toLocaleString('en-US')} Hz`);
        says(say, `${Math.round(c.deg)}°`);
        assert.equal(p.text('m39-8-arrow-k-val'), `${Math.round(f).toLocaleString('en-US')} Hz`);
    }
    assert.equal(zeros, 2, 'exactly two zero cancellations');
    assert.equal(peaks, 1, 'exactly one full-turn 100% peak');
    says(p.words, `from 145 Hz up to ${Math.round(fc * base * base).toLocaleString('en-US')} Hz`);
}

function sweep(html) {
    const p = open(html); let axes = null;
    for (const stages of [2, 4, 6]) {
        p.fire(`m39-8-sweep-s${stages}`, 'click');
        for (let step = 0; step <= 10; step++) {
            p.set('m39-8-sweep-vg', step);
            const vg = Number((-3.06 + step * 0.065).toFixed(3)), fc = stageCorner(vg), gaps = notchRoots(fc, stages);
            assert.equal(gaps.length, stages / 2, `${stages} stages should produce ${stages / 2} notches`);
            const svg = p.svg('m39-8-sweep-view'), hz = logScale(svg, 'sweep-hz'), db = linearScale(svg, 'sweep-db', 'y');
            const dots = marked(svg, 'sweep-gap');
            /* EVERY notch across ALL 33 states (including 37.8 Hz at 6 stages, -3.06 V) MUST appear inside [30, 6000 Hz]! */
            assert.equal(dots.length, gaps.length, `step ${step}, ${stages} stages: all ${gaps.length} dots must stay on-axis`);
            dots.forEach((d, i) => near(hz(num(d.tag, 'cx')), gaps[i], 0.02 * gaps[i], `gap dot ${i + 1}`));
            const pts = points(one(svg, 'sweep-curve')); assert(pts.length > 220, 'too few sweep points');
            for (let i = 0; i < pts.length; i += 25) {
                const f = hz(pts[i][0]), want = Math.max(-36, 20 * Math.log10(cascadeAvg(f, fc, stages).avg + 1e-6));
                near(db(pts[i][1]), want, 0.7, `sweep point at ${f.toFixed(0)} Hz`);
            }
            const say = p.text('m39-8-sweep-say');
            says(say, `${stages} stages at corner fc = ${Math.round(fc).toLocaleString('en-US')} Hz make ${gaps.length} ${gaps.length === 1 ? 'gap' : 'gaps'}`);
            assert.equal(p.text('m39-8-sweep-vg-val'), '−' + Math.abs(vg).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') + ' V', `step ${step} VGS display`);
            const now = ['sweep-hz', 'sweep-db'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
            assert.equal(now, axes ?? now, 'sweep axes move'); axes = now;
        }
    }
}

function words(html) {
    const p = open(html);
    /* Independent Shockley fit from 2N5457 datasheet: 3 mA at 0 V, 0.1 mA at -2.5 V. */
    const vp = -2.5 / (1 - Math.sqrt(0.1 / 3)); near(vp, -3.06, 0.005, 'Vp from 2N5457');
    near(vp * vp / (2 * IDSS), 1560, 2, '1,560 ohm*V');
    const fBot = stageCorner(-3.06), fRest = stageCorner(-2.735), fTop = stageCorner(-2.41);
    const gBot = notchRoots(fBot, 4), gRest = notchRoots(fRest, 4), gTop = notchRoots(fTop, 4);
    says(p.words, `f c = 1 ÷ (2π × 24 kΩ × 47 nF) = ${Math.round(fBot)} Hz`);
    says(p.words, `0.4142 × 846.6 Hz = ${Math.round(gRest[0])} Hz and 2.4142 × 846.6 Hz = ${Math.round(gRest[1]).toLocaleString('en-US')} Hz`);
    says(p.words, `gaps lie at ${three(gBot[0])} Hz and ${Math.round(gBot[1])} Hz`);
    says(p.words, `gaps reach ${Math.round(gTop[0])} Hz and ${Math.round(gTop[1]).toLocaleString('en-US')} Hz`);
    says(p.words, 'MMBF5457');
    /* Practice exercises. */
    assert.equal(p.asked.length, 2);
    const [q1, q2] = p.asked, ok = (q, v) => Math.abs(v - q.expected) <= q.tolerance * q.expected;
    const fc1 = (1 / 6e3 + 1 / R2_OHM) / (2 * Math.PI * C_F), g1 = notchRoots(fc1, 4)[0];
    near(q1.expected, Math.round(g1), 0.5, 'P1 expected');
    for (const slip of [234, 46.8, 705]) { assert(!ok(q1, slip), `${slip} accepted in P1`); assert(q1.solution.includes(String(slip)), `P1 misses slip ${slip}`); }
    const g2 = notchRoots(600, 6)[0];
    near(q2.expected, Math.round(g2), 0.5, 'P2 expected');
    for (const slip of [600, 249, 2239]) { assert(!ok(q2, slip), `${slip} accepted in P2`); assert(q2.solution.includes(slip.toLocaleString('en-US')), `P2 misses slip ${slip}`); }
    /* Choice question: dry disconnected -> gaps vanish. */
    const choice = /<div class="checkpoint" data-kind="choose" data-answer="(\w)">([\s\S]*?)<\/ol>/.exec(html);
    assert(choice && new RegExp(`data-k="${choice[1]}">Both gaps vanish completely`).test(choice[2]), 'choice answer');
}

function board(html) {
    const p = open(html), read = s => vm.runInNewContext(`(${s})`);
    const call = /board = SynthLab\.pedals\('m39-8-phaser', (\{.*?\})\);/.exec(html), later = /board\.set\((\{.*?\})\);/.exec(html);
    assert(call && later, 'm39-8-phaser mount or set missing');
    const options = read(call[1]), set = { ...ENGINE.start.pedals, ...options.start, ...read(later[1]) };
    assert.deepEqual([...options.pedals], ['phaser']); assert.equal(options.open, 'phaser'); assert.equal(options.circuit, true); assert.equal(options.start.phaser, true); assert.equal(options.start.drums, false);
    const parts = PARTS_OF.phaser.parts(set), shown = Object.values(PARTS_OF.phaser.knobs).map(k => plain(k.shows(parts)));
    assert.deepEqual(shown, ['833 kΩ', '9 kΩ'], 'open phaser knob values');
    const heard = globalThis.SynthCircuits.sound({ ...set, phaser: true });
    const closed = Object.entries(ENGINE.PEDAL.phaser.knobs).map(([n, k]) => plain(k.show(n in heard ? heard[n] : set[n], set)));
    assert.deepEqual(closed, ['0.60 Hz', '90%'], 'closed phaser knob values');
    says(p.words, 'When you close the circuit, the knobs show 0.60 Hz and 90%.');
    const marks = promises.find(html); assert.equal(marks.length, 4, 'four gap promises');
    for (const [at, text, stages, idx] of [
        ['wide:0,stages:4,notch:1,on:m39-8-phaser', '351 Hz', 4, 0],
        ['wide:0,stages:4,notch:2,on:m39-8-phaser', '2.04 kHz', 4, 1],
        ['wide:0,stages:2,notch:1,on:m39-8-phaser', '847 Hz', 2, 0],
        ['wide:0,stages:6,notch:1,on:m39-8-phaser', '227 Hz', 6, 0]
    ]) {
        assert(html.includes(`data-promise="gap" data-at="${at}">${text}</span>`), `missing promise ${at} ${text}`);
        const want = notchRoots(stageCorner(-2.735), stages)[idx];
        const parsed = promises.read('gap', at, text).goal;
        near(parsed, want, 0.01 * want, `promise ${at}`);
    }
}

function build(html) {
    const page = open(html); assert.equal(page.drawings.length, 1, 'one circuit is drawn');
    const from = html.indexOf('<!-- toy: synth-phaser -->'), card = html.slice(from, html.indexOf('</ol>', from));
    const rows = [...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([^<]*)<\/td><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(([, name, kind, connect]) => ({ name, kind, connect: plain(connect) }));
    const names = ['VIN', 'R1', 'R3', 'C1', 'R2', 'U1', 'J1', 'VG'];
    assert.deepEqual(rows.map(r => r.name), names, 'rows of synth-phaser');
    const at = card.indexOf('id="m39-8-build-phaser-view"');
    assert(at > 0 && at < card.indexOf('<table>'), 'drawing before table');
    const { spec, svg } = page.drawings[0], wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]);
    for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 11, 'letters below 11 px on phone');
    const net = netsOf({ spec }), parts = partsOf({ spec }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd);
    const place = pt => grounds.some(g => gap(g, pt) < 1.5 || (net(g) !== null && net(g) === net(pt))) ? 'ground' : net(pt);
    const real = parts.filter(p => p.type !== 'ground' && p.type !== 'port');
    assert.deepEqual(Array.from(real, p => p.label).sort(), [...names].sort(), 'parts of phaser drawing');
    const nodes = ['in', 'm', 'p', 'gate', 'out'], line = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 101 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 100, y: w[i][1] + (b[1] - w[i][1]) * k / 100 })))), found = new Map([['ground', 'ground']]);
    for (const node of nodes) {
        const all = spec.texts.filter(t => t.text === node); assert.equal(all.length, 1, `node ${node} label count`);
        const wire = line.reduce((a, b) => gap(b, all[0]) < gap(a, all[0]) ? b : a);
        assert(gap(wire, all[0]) < 20, `${node} far from wire`); assert.equal(all[0].color, '#6ee7ff', `${node} color`);
        found.set(node, place(wire));
    }
    assert.equal(new Set(found.values()).size, 6, 'two nodes merged in phaser drawing');
    const partBy = n => real.find(p => p.label === n).terminals;
    assert.deepEqual([place(partBy('VIN').plus), place(partBy('VIN').minus)], [found.get('in'), 'ground'], 'VIN pins');
    assert.deepEqual([place(partBy('R1').a), place(partBy('R1').b)].map(String).sort(), [found.get('in'), found.get('m')].map(String).sort(), 'R1 pins');
    assert.deepEqual([place(partBy('R3').a), place(partBy('R3').b)].map(String).sort(), [found.get('m'), found.get('out')].map(String).sort(), 'R3 pins');
    assert.deepEqual([place(partBy('C1').a), place(partBy('C1').b)].map(String).sort(), [found.get('in'), found.get('p')].map(String).sort(), 'C1 pins');
    assert.deepEqual([place(partBy('R2').a), place(partBy('R2').b)].map(String).sort(), [found.get('p'), 'ground'].map(String).sort(), 'R2 pins');
    assert.deepEqual([place(partBy('U1').in_pos), place(partBy('U1').in_neg), place(partBy('U1').out)], [found.get('p'), found.get('m'), found.get('out')], 'U1 pins');
    assert.deepEqual([place(partBy('J1').drain), place(partBy('J1').gate), place(partBy('J1').source)], [found.get('p'), found.get('gate'), 'ground'], 'J1 pins');
    assert.deepEqual([place(partBy('VG').plus), place(partBy('VG').minus)], [found.get('gate'), 'ground'], 'VG pins');
}

const PARTS = { arrow, sweep, words, board, build };
const PLANTS = [
    ['arrow', 'phase counts two stages instead of four', 'phi = 4 * (Math.PI - 2 * Math.atan(f / FC_REST))', 'phi = 2 * (Math.PI - 2 * Math.atan(f / FC_REST))'],
    ['arrow', 'sum drops factor of 1/2', 'sx = (1 + wx) / 2, sy = wy / 2', 'sx = (1 + wx), sy = wy'],
    ['arrow', 'wrong top frequency in prose', 'up to 4,934 Hz', 'up to 4,936 Hz'],
    ['sweep', 'FMIN clips 37.8 Hz off-axis', 'FMIN = 30, FMAX = 6000', 'FMIN = 40, FMAX = 6000'],
    ['sweep', 'R2 omitted from parallel combination', 'R = 1 / (1 / rj + 1 / R2)', 'R = rj'],
    ['sweep', 'wrong JFET cutoff constant', 'CUT = 3.06, OHMVOLT = 1560', 'CUT = 2.5, OHMVOLT = 1560'],
    ['sweep', 'stages count doubles gaps', 'length: n / 2', 'length: n'],
    ['sweep', 'sweep axis moves with slider', 'A.text(X(f), BOT + 20, lab,', 'A.text(X(f * (1 + step * 0.02)), BOT + 20, lab,'],
    ['words', 'wrong floor frequency', '= 141 Hz', '= 282 Hz'],
    ['words', 'wrong resting gap', '0.4142 × 846.6 Hz = 351 Hz', '0.4142 × 846.6 Hz = 390 Hz'],
    ['words', 'wrong top gap', 'gaps reach 643 Hz and 3,747 Hz', 'gaps reach 643 Hz and 3,900 Hz'],
    ['words', 'wrong P1 answer', 'expected: 292,', 'expected: 234,'],
    ['words', 'wrong P2 answer', 'expected: 161,', 'expected: 249,'],
    ['words', 'wrong choice answer', 'data-kind="choose" data-answer="a"', 'data-kind="choose" data-answer="b"'],
    ['words', 'active SMD part removed', 'MMBF5457', '2N5457'],
    ['board', 'missing board.set swirl quantization fix', 'board.set({ swirl: 0.6 });', 'board.set({ swirl: 0.6047 });'],
    ['board', 'drums left on at start', 'drums: false', 'drums: true'],
    ['board', 'wrong closed depth in text', 'the knobs show 0.60 Hz and 90%.', 'the knobs show 0.60 Hz and 50%.'],
    ['board', 'wrong 2-stage gap promise', 'wide:0,stages:2,notch:1,on:m39-8-phaser">847 Hz', 'wide:0,stages:2,notch:1,on:m39-8-phaser">351 Hz'],
    ['board', 'duplicate notch index on 4-stage upper gap', 'wide:0,stages:4,notch:2,on:m39-8-phaser">2.04 kHz', 'wide:0,stages:4,notch:1,on:m39-8-phaser">2.04 kHz'],
    ['build', 'U1 inputs swapped', '[[152, 45], [152, 75], [180, 75]]', '[[152, 45], [152, 95], [180, 95]]'],
    ['build', 'VG disconnected from J1 gate', '[[192, 162], [256, 162]]', '[[192, 162], [240, 162]]'],
    ['build', 'R2 missing from drawing', "{ key: 'resistor', x: 92, y: 162, rotate: 90, label: 'R2', labelPos: 'none' },", ''],
    ['build', 'm and p labels swapped', "[152, 34, 'm', 'middle'], [164, 111, 'p']", "[152, 34, 'p', 'middle'], [164, 111, 'm']"],
    ['build', 'letters too small for a phone', 'size: 12, anchor, color:', 'size: 9, anchor, color:']
];

function browser(place = {}) {
    return require('./lab-tour')({
        root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-8',
        labs: [
            ['m39-8-arrow', ['view'], [], [['k', 0], ['k', 20], ['k', 30], ['k', 40]]],
            ['m39-8-sweep', ['view'], ['s2', 's6', 's4'], [['vg', 0], ['vg', 5], ['vg', 10]]]
        ],
        plants: [
            ['arrow readout pushed out of window', 'aria-live="polite" id="m39-8-arrow-say">', 'style="margin-top:420px" aria-live="polite" id="m39-8-arrow-say">', 'out of view'],
            ['sweep picture height jumps on button click', "el('m39-8-sweep-say').textContent = say;", "el('m39-8-sweep-say').textContent = say; el('m39-8-sweep-view').style.paddingTop = stages === 6 ? '30px' : '';", 'the height jumps']
        ], ...place
    });
}
if (require.main === module) {
    for (const part of Object.values(PARTS)) part(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `planted mistake "${what}" finds nothing to replace`);
        let caught = null; try { PARTS[part](HTML.replaceAll(from, () => to)); } catch (e) { caught = e; }
        assert(caught && caught.code === 'ERR_ASSERTION', `not noticed: ${what}${caught ? ' (' + caught.stack + ')' : ''}`);
        if (process.argv.includes('--why')) console.log(`${what}: ${caught.message.split('\n')[0].slice(0, 150)}`);
    }
    console.log(`PASS - lesson 39-8: 41 phasor-arrow frequencies, 33 VGS×stage sweeps with all gaps on-axis, Shockley JFET model, 4 gap promises, instrument start, and Circuit Toy schematic verified. ${PLANTS.length} planted mistakes were refused.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}
module.exports = { browser };

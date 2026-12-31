#!/usr/bin/env node
'use strict';

// Lesson 39-9: why a germanium fuzz sounds different on a warm day, plus the complete 6-pedal board.
//
// The test works everything out a second way, using nested bisection on the 4-node Ebers-Moll PNP circuit (sharing no code with the lesson's Newton solver):
//   bias    all 10 R2 slider steps (2 to 20 kΩ): independent DC rest voltage, converged ±0.3 V swing headroom (catching single-step Newton divergence at 10 kΩ), 220 Hz clipped wave, fixed axes, and amber/gray reference lines.
//   temp    all 8 ΔT steps (−10 to +25 K): independent thermal Ebers-Moll DC rest voltage, trapezoid DFT H2/H3 bars, non-overlapping label placement, and live fuzzBoard.set({ warm }) wiring.
//   words   worked examples, KVL bias and input resistance, practice answers and slips, choice question, interview answer, and wah-before-fuzz board order.
//   board   mounted SynthLab.pedals('m39-9-fuzz') and SynthLab.pedals('m39-9-board'), open/closed knob readouts (32.2 Ω / ×801, 4.69 kΩ / 1.6 V), reachable 4.3 V step, and all four data-promise="even" spans.
//   build   Circuit Toy fuzz schematic read back pin by pin (Q1/Q2 PNP, RF, RP pins 1/2/w, C1/C2, R1/R2, RS, V9, VIN) against every row of the build table.
//
//   --browser   tools/lab-tour.js operates both silent labs at 390×664 and 1043×900, checking visibility, fixed heights, touch targets, and planted mistakes.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), { netsOf, partsOf } = require('./drawn-circuit'), promises = require('./fixtures/music-promises.js');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-09.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');
require('../assets/synth-circuits.js'); const ENGINE = require('../assets/synth-lab.js').engine, PARTS_OF = globalThis.SynthCircuits.CIRCUITS;

const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
const value = s => Number(String(s).replace(/−/g, '-').replace(/,/g, '').replace(/ ?[VkΩ]+$/, ''));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&minus;/g, '−').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/\s+/g, ' ').replace(/ ([.,?])/g, '$1').trim();
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
const says = (words, sentence) => assert(words.includes(sentence), `the page does not say: ${sentence}`);

function linearScale(svg, name, side) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), value(t.words)]);
    assert(all.length > 1, `axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0);
    for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of "${name}"`);
    return p => v0 + (p - p0) * per;
}
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], drawings = [], warmCalls = [], mounts = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec);
    context.keepDrawing = (spec, svg) => drawings.push({ spec, svg });
    context.keepMount = (id, opts) => mounts.push({ id, opts });
    context.keepWarm = obj => warmCalls.push(obj);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; SynthLab = { pedals(id, opts) { keepMount(id, opts); return { set(o) { keepWarm(o); } }; } }; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { const svg = draw.call(this, spec); keepDrawing(spec, svg); return svg; }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, mounts, warmCalls, el, fire, set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}

// ---------- Independent 4-node Ebers-Moll nested-bisection solver (no shared code with lesson) ----------
const TYPES = { OC44: [2.029e-6, 108.1, 8.602, 1.062, 1.105], AC128: [23.75e-6, 44.90, 4.568, 1.168, 1.171] };
const bisect = (f, a, b) => { for (let i = 0; i < 44; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; } return (a + b) / 2; };
const memo = new Map();
function emSolve(kind, R2, RP, dT, v) {
    const key = [kind, R2, RP, dT, v].join(); if (memo.has(key)) return memo.get(key);
    const [is0, bf, br, nf, nr] = TYPES[kind], vt = 0.0255 * (295.92 + dT) / 295.92, is = is0 * Math.pow(2, dT / 8.9);
    const rest = v === null ? null : emSolve(kind, R2, RP, dT, null), wip = rest && rest.e + (9 - rest.e) * RP / 1e3;
    const pnp = (eb, cb) => { const f = is * Math.expm1(Math.min(40, eb / nf / vt)), r = is * Math.expm1(Math.min(40, cb / nr / vt)); return { c: f - r - r / br, b: f / bf + r / br, e: f + f / bf - r }; };
    const dOf = (c, e) => bisect(d => pnp(e - c, d - c).c - d / R2, -0.5, 9.5);
    const eOf = (b, c) => rest && RP === 0 ? wip : bisect(e => (rest ? (wip - e) / RP : (9 - e) / 1e3) + (b - e) / 100e3 - pnp(e - c, dOf(c, e) - c).e, 0, 9.5);
    const cOf = b => bisect(c => { const e = eOf(b, c); return pnp(9 - b, c - b).c + pnp(e - c, dOf(c, e) - c).b - c / 33e3; }, -0.5, 9.5);
    const b = bisect(b => { const c = cOf(b); return pnp(9 - b, c - b).b + (eOf(b, c) - b) / 100e3 + (rest ? (rest.b + v - b) / 10e3 : 0); }, 7.5, 10.5);
    const c = cOf(b), e = eOf(b, c), out = { b, c, e, d: dOf(c, e) }; memo.set(key, out); return out;
}
function harmonicsOf(kind, R2, RP, dT) {
    const rest = emSolve(kind, R2, RP, dT, null).d, N = 128, ys = [];
    for (let i = 0; i < N; i++) ys.push(emSolve(kind, R2, RP, dT, 0.015 * Math.sin(2 * Math.PI * i / N)).d - rest);
    const h = [1, 2, 3].map(n => { let re = 0, im = 0; for (let i = 0; i < N; i++) { const a = 2 * Math.PI * n * i / N; re += ys[i] * Math.cos(a); im -= ys[i] * Math.sin(a); } return 2 * Math.hypot(re, im) / N; });
    return { rest, h2: 20 * Math.log10(Math.max(h[1] / h[0], 1e-5)), h3: 20 * Math.log10(Math.max(h[2] / h[0], 1e-5)) };
}

// ---------- Parts of the test ----------
function bias(html) {
    const p = open(html), R2S = [2, 3, 4.69, 6, 8, 10, 12.5, 15, 18, 20];
    let axes = null, refWave = null;
    for (let idx = 0; idx < R2S.length; idx++) {
        p.set('m39-9-bias-r2', idx);
        const rk = R2S[idx], R2 = rk * 1e3, rest = emSolve('OC44', R2, 32.2, 0, null).d;
        const lo = emSolve('OC44', R2, 32.2, 0, -0.3).d, hi = emSolve('OC44', R2, 32.2, 0, 0.3).d;
        const down = rest - lo, up = hi - rest;
        assert(hi < 8.8 && hi > 8.2, `R2=${rk} kΩ: upper wall ${hi} V outside physical 8.2..8.8 V`);
        const svg = p.svg('m39-9-bias-view'), vScale = linearScale(svg, 'bias-v', 'y'), tScale = linearScale(svg, 'bias-ms', 'x');
        near(vScale(num(one(svg, 'bias-rest'), 'y1')), rest, 0.08, `R2=${rk} kΩ rest line`);
        const pts = points(one(svg, 'bias-wave')); assert(pts.length >= 65, 'too few waveform points');
        for (let i = 0; i < 64; i += 8) {
            const want = emSolve('OC44', R2, 32.2, 0, 0.015 * Math.sin(2 * Math.PI * i / 64)).d;
            near(vScale(pts[i][1]), want, 0.06, `R2=${rk} kΩ wave sample ${i}`);
            near(tScale(pts[i][0]), 4.5 * i / 64, 0.08, `R2=${rk} kΩ time sample ${i}`);
        }
        const nowRef = one(svg, 'bias-start'); assert.equal(nowRef, refWave ?? nowRef, 'starting dashed curve moved'); refWave = nowRef;
        const nowAxes = ['bias-v', 'bias-ms'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
        assert.equal(nowAxes, axes ?? nowAxes, 'bias axes moved'); axes = nowAxes;
        assert.equal(p.text('m39-9-bias-r2-val'), rk + ' kΩ');
        const say = p.text('m39-9-bias-say');
        says(say, `rests at ${rest.toFixed(2)} V (room: ${down.toFixed(2)} V down, ${up.toFixed(2)} V up)`);
    }
}

function temp(html) {
    const p = open(html); let axes = null;
    assert.equal(p.warmCalls.length, 0, 'temp slider must not call fuzzBoard.set before user moves it');
    for (const dT of [-10, -5, 0, 5, 10, 15, 20, 25]) {
        p.set('m39-9-temp-dt', dT);
        assert(p.warmCalls.length, `ΔT=${dT}: did not call fuzzBoard.set`);
        assert.equal(p.warmCalls.at(-1).warm, dT, `ΔT=${dT}: did not drive live fuzzBoard.set({ warm })`);
        const { rest, h2, h3 } = harmonicsOf('OC44', 4690, 32.2, dT), i2u = Math.round(rest / 4690 * 1e6);
        const svg = p.svg('m39-9-temp-view'), vScale = linearScale(svg, 'temp-v', 'y'), dbScale = linearScale(svg, 'temp-db', 'y');
        near(vScale(num(one(svg, 'temp-bar'), 'y')), rest, 0.08, `ΔT=${dT} rest bar`);
        near(vScale(num(one(svg, 'temp-ref'), 'y1')), 1.60, 0.06, `ΔT=${dT} 0 K reference line`);
        near(dbScale(num(one(svg, 'temp-h2'), 'y')), h2, 0.4, `ΔT=${dT} H2 bar`);
        near(dbScale(num(one(svg, 'temp-h3'), 'y')), h3, 0.4, `ΔT=${dT} H3 bar`);
        /* At +20/+25 K the 3rd-harmonic numeric label sits inside the bar with plain:true (no dark halo) so it stays crisp and clear of the dashed ref line. */
        if (dT >= 20) assert(svg.includes('fill="#0b1220"') && !svg.includes('fill="#0b1220" font-weight="600" style="paint-order:stroke'), `ΔT=${dT}: inside-bar label must use plain:true without dark stroke`);
        const nowAxes = ['temp-v', 'temp-db'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
        assert.equal(nowAxes, axes ?? nowAxes, 'temp axes moved'); axes = nowAxes;
        const tag = dT > 0 ? '+' + dT + ' K' : dT < 0 ? '−' + Math.abs(dT) + ' K' : '0 K';
        assert.equal(p.text('m39-9-temp-dt-val'), tag);
        const say = p.text('m39-9-temp-say');
        says(say, `I2 = ${i2u} µA sets the output to ${rest.toFixed(2)} V`);
        const hm = /second harmonic is −([\d.]+) dB and the third is −([\d.]+) dB/.exec(say);
        assert(hm, `ΔT=${dT}: missing harmonic readout in "${say}"`);
        near(-Number(hm[1]), h2, 0.15, `ΔT=${dT} readout H2`);
        near(-Number(hm[2]), h3, 0.15, `ΔT=${dT} readout H3`);
    }
}

function words(html) {
    const p = open(html);
    const r0 = emSolve('OC44', 4690, 32.2, 0, null), r125 = emSolve('OC44', 12500, 32.2, 0, null);
    const rM10 = emSolve('OC44', 4690, 32.2, -10, null), rP10 = emSolve('OC44', 4690, 32.2, 10, null), rP15 = emSolve('OC44', 4690, 32.2, 15, null), rP25 = emSolve('OC44', 4690, 32.2, 25, null);
    const rAC = emSolve('AC128', 4690, 32.2, 0, null);
    /* Verify PNP RF current direction: V_B1 > V_E2, so conventional current leaves Q1 base down into Q2 emitter. */
    assert(r0.b > r0.e + 0.15, 'V_B1 must sit above V_E2');
    says(p.words, 'from Q1’s base (8.87 V) down to Q2’s emitter (8.66 V)');
    says(p.words, `V = 341 µA × 4.69 kΩ = ${r0.d.toFixed(2)} V`);
    says(p.words, `V = 341 µA × 12.5 kΩ = ${r125.d.toFixed(2)} V`);
    says(p.words, `V climbs to ${rM10.d.toFixed(2)} V`);
    says(p.words, `V drops to ${rP10.d.toFixed(2)} V`);
    says(p.words, `V drops to ${rP15.d.toFixed(2)} V`);
    says(p.words, `V falls to ${(Math.round(rP25.d / 4690 * 1e6) * 4.69e-3).toFixed(3)} V`);
    says(p.words, `V to ${rAC.d.toFixed(3)} V`);
    /* Signal chain order: wah comes BEFORE fuzz on the pedal board. */
    says(p.words, 'hear the wah shape the guitar signal before it hits the fuzz');
    assert(!p.words.includes('wah reshape the rich harmonics of the fuzz'), 'reversed wah/fuzz chain');
    /* Practice exercises. */
    assert.equal(p.asked.length, 2);
    const [q1, q2] = p.asked, ok = (q, v) => Math.abs(v - q.expected) <= q.tolerance * q.expected;
    near(q1.expected, 4.5 / (r0.d / 4690) / 1e3, 0.05, 'P1 expected');
    for (const slip of [26.4, 1.32, 0.0132]) { assert(!ok(q1, slip), `${slip} accepted in P1`); assert(q1.solution.includes(String(slip)), `P1 misses slip ${slip}`); }
    near(q2.expected, 1.60 / (rP15.d / 4690) / 1e3, 0.05, 'P2 expected');
    for (const slip of [4.68, 3.61, 0.00608]) { assert(!ok(q2, slip), `${slip} accepted in P2`); assert(q2.solution.includes(String(slip)), `P2 misses slip ${slip}`); }
    const choice = /<div class="checkpoint" data-kind="choose" data-answer="(\w)">([\s\S]*?)<\/ol>/.exec(html);
    assert(choice && new RegExp(`data-k="${choice[1]}">It stays at 1\\.39 V`).test(choice[2]), 'choice answer');
}

function board(html) {
    const p = open(html);
    assert.equal(p.mounts.length, 2, 'lesson 39-9 mounts both m39-9-fuzz and m39-9-board');
    assert.equal(p.mounts[0].id, 'm39-9-fuzz'); assert.deepEqual([...p.mounts[0].opts.pedals], ['fuzz']); assert.equal(p.mounts[0].opts.open, 'fuzz'); assert.equal(p.mounts[0].opts.start.fuzz, true); assert.equal(p.mounts[0].opts.start.drums, false);
    assert.equal(p.mounts[1].id, 'm39-9-board'); assert.equal(p.mounts[1].opts.circuit, true);
    /* Verify start knobs match actual quantized step on m39-9-fuzz. */
    const gKnob = ENGINE.PEDAL.fuzz.knobs.gain, bKnob = ENGINE.PEDAL.fuzz.knobs.bias;
    const set = { ...ENGINE.start.pedals, fuzz: true, gain: gKnob.value(ENGINE.position(gKnob, ENGINE.start.pedals.gain)), bias: bKnob.value(ENGINE.position(bKnob, ENGINE.start.pedals.bias)) };
    const parts = PARTS_OF.fuzz.parts(set);
    assert.deepEqual(Object.values(PARTS_OF.fuzz.knobs).map(k => plain(k.shows(parts))), ['32.2 Ω', '4.69 kΩ'], 'open fuzz knob values');
    const heard = globalThis.SynthCircuits.sound(set);
    assert.deepEqual(Object.entries(ENGINE.PEDAL.fuzz.knobs).map(([n, k]) => plain(k.show(n in heard ? heard[n] : set[n], set))), ['×801', '1.6 V'], 'closed fuzz knob values');
    says(p.words, 'When you close the circuit, the knobs show ×801 and 1.6 V.');
    /* Step 2 bias (4.3 V) MUST be an exact reachable step on the Bias knob. */
    near(bKnob.value(ENGINE.position(bKnob, 4.3)), 4.3, 1e-6, '4.3 V must be a reachable Bias knob step');
    const marks = promises.find(html); assert.equal(marks.length, 4, 'four even-harmonic promises');
    for (const [at, text, kind, biasV, dT] of [
        ['bias:1.6,gain:800,pair:OC44,warm:0,on:m39-9-fuzz', '13.5 dB', 'OC44', 1.6, 0],
        ['bias:4.3,gain:800,pair:OC44,warm:0,on:m39-9-fuzz', '58.4 dB', 'OC44', 4.3, 0],
        ['bias:1.6,gain:800,pair:AC128,warm:0,on:m39-9-fuzz', '7.3 dB', 'AC128', 1.6, 0],
        ['bias:1.6,gain:800,pair:OC44,warm:25,on:m39-9-fuzz', '10.3 dB', 'OC44', 1.6, 25]
    ]) {
        assert(html.includes(`data-promise="even" data-at="${at}">${text}</span>`), `missing promise ${at} ${text}`);
        const parsed = promises.read('even', at, text).goal;
        const R2 = Number((biasV / 341e-6).toPrecision(3));
        const raw = Math.abs(harmonicsOf(kind, R2, 32.3, dT).h2);
        near(parsed, raw, biasV > 4 ? 3 : 0.7, `promise ${at} vs independent raw harmonic`);
    }
}

function build(html) {
    const page = open(html); assert.equal(page.drawings.length, 1, 'one build schematic');
    const from = html.indexOf('<!-- toy: synth-fuzz -->'), card = html.slice(from, html.indexOf('</ol>', from));
    const rows = [...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([^<]*)<\/td><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(([, name, kind, connect]) => ({ name, kind, connect: plain(connect) }));
    const names = ['V9', 'VIN', 'RS', 'C1', 'RF', 'Q1', 'R1', 'Q2', 'RP', 'C2', 'R2'];
    assert.deepEqual(rows.map(r => r.name), names, 'rows of synth-fuzz');
    const at = card.indexOf('id="m39-9-build-fuzz-view"');
    assert(at > 0 && at < card.indexOf('<table>'), 'drawing before table');
    const { spec, svg } = page.drawings[0], wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]);
    for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 11, 'letters below 11 px on phone');
    const net = netsOf({ spec }), parts = partsOf({ spec }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd);
    const place = pt => grounds.some(g => gap(g, pt) < 1.5 || (net(g) !== null && net(g) === net(pt))) ? 'ground' : net(pt);
    const real = parts.filter(p => p.type !== 'ground' && p.type !== 'port');
    assert.deepEqual(Array.from(real, p => p.label).sort(), [...names].sort(), 'parts of fuzz drawing');
    const nodes = ['s', 'in', 'b1', 'v9', 'e2', 'w', 'c1', 'out'], line = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 101 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 100, y: w[i][1] + (b[1] - w[i][1]) * k / 100 })))), found = new Map([['ground', 'ground']]);
    for (const node of nodes) {
        const all = spec.texts.filter(t => t.text === node); assert.equal(all.length, 1, `node ${node} label count`);
        const wire = line.reduce((a, b) => gap(b, all[0]) < gap(a, all[0]) ? b : a);
        assert(gap(wire, all[0]) < 24, `${node} far from wire`); assert.equal(all[0].color, '#6ee7ff', `${node} color`);
        found.set(node, place(wire));
    }
    assert.equal(new Set(found.values()).size, 9, 'two nodes merged in fuzz drawing');
    const partBy = n => real.find(p => p.label === n).terminals;
    assert.deepEqual([place(partBy('V9').plus), place(partBy('V9').minus)], [found.get('v9'), 'ground'], 'V9 pins');
    assert.deepEqual([place(partBy('VIN').plus), place(partBy('VIN').minus)], [found.get('s'), 'ground'], 'VIN pins');
    assert.deepEqual([place(partBy('RS').a), place(partBy('RS').b)].map(String).sort(), [found.get('s'), found.get('in')].map(String).sort(), 'RS pins');
    assert.deepEqual([place(partBy('C1').a), place(partBy('C1').b)].map(String).sort(), [found.get('in'), found.get('b1')].map(String).sort(), 'C1 pins');
    assert.deepEqual([place(partBy('RF').a), place(partBy('RF').b)].map(String).sort(), [found.get('b1'), found.get('e2')].map(String).sort(), 'RF pins');
    assert.deepEqual([place(partBy('Q1').collector), place(partBy('Q1').base), place(partBy('Q1').emitter)], [found.get('c1'), found.get('b1'), found.get('v9')], 'Q1 pins');
    assert.deepEqual([place(partBy('R1').a), place(partBy('R1').b)].map(String).sort(), [found.get('c1'), 'ground'].map(String).sort(), 'R1 pins');
    assert.deepEqual([place(partBy('Q2').collector), place(partBy('Q2').base), place(partBy('Q2').emitter)], [found.get('out'), found.get('c1'), found.get('e2')], 'Q2 pins');
    assert.deepEqual([place(partBy('RP').a), place(partBy('RP').b), place(partBy('RP').wiper)], [found.get('e2'), found.get('v9'), found.get('w')], 'RP pins');
    assert.deepEqual([place(partBy('C2').a), place(partBy('C2').b)].map(String).sort(), [found.get('w'), 'ground'].map(String).sort(), 'C2 pins');
    assert.deepEqual([place(partBy('R2').a), place(partBy('R2').b)].map(String).sort(), [found.get('out'), 'ground'].map(String).sort(), 'R2 pins');
}

const PARTS = { bias, temp, words, board, build };
const PLANTS = [
    ['bias', 'single-step Newton divergence in waveform loop', 'prev = solve(R2, RP0, dT, prev, rest[0] + vin, wiper);', 'prev = solve(R2, RP0, dT, rest, rest[0] + vin, wiper);'],
    ['bias', 'wrong RP0 in inline solver', 'RP0 = 32.2;', 'RP0 = 60;'],
    ['bias', 'bias axis moves with slider', "A.text(LEFT - 8, Y(v) + 4, v + ' V'", "A.text(LEFT - 8, Y(v) + 4, (v + (rk > 10 ? 1 : 0)) + ' V'"],
    ['bias', 'starting dashed wave tracks slider instead of staying at 4.69 kΩ', 'A.poly(poly(start.samples),', 'A.poly(poly(w.samples),'],
    ['bias', 'amber rest line placed at wrong voltage', 'A.line(LEFT, Y(w.v), RIGHT, Y(w.v),', 'A.line(LEFT, Y(4.5), RIGHT, Y(4.5),'],
    ['temp', 'temp slider does not warm live fuzzBoard', 'if (live) fuzzBoard.set({ warm: dT });', ''],
    ['temp', 'temp slider warms fuzzBoard on page load before user acts', 'draw(false);', 'draw(true);'],
    ['temp', 'wrong IS doubling constant in inline solver', 'Math.pow(2, dT / 8.9)', 'Math.pow(2, dT / 15)'],
    ['temp', '3rd harmonic label crosses 0 K dashed line at +25 K', 'inside = topY > refY - 2 && topY - 16 < refY + 2;', 'inside = false;'],
    ['temp', 'inside-bar label omits plain:true halo suppression', 'bold: inside, plain: inside', 'bold: inside'],
    ['temp', 'temp axis shifts with ΔT', "A.text(LX - 6, YV(v) + 4, v + ' V'", "A.text(LX - 6, YV(v) + 4, (v + (dT > 10 ? 1 : 0)) + ' V'"],
    ['words', 'RF current direction reversed', 'from Q1’s base (8.87 V) down to Q2’s emitter (8.66 V)', 'from Q2’s emitter back to Q1’s base'],
    ['words', 'wah/fuzz chain order reversed', 'hear the wah shape the guitar signal before it hits the fuzz', 'hear the wah reshape the rich harmonics of the fuzz'],
    ['words', 'wrong 12.5 kΩ bias sum', 'V = 341 µA × 12.5 kΩ = 4.26 V', 'V = 341 µA × 12.5 kΩ = 4.25 V'],
    ['words', 'wrong +25 K resting voltage', 'V falls to 0.727 V', 'V falls to 0.900 V'],
    ['words', 'wrong P1 answer', 'expected: 13.2,', 'expected: 26.4,'],
    ['words', 'wrong P2 answer', 'expected: 6.08,', 'expected: 4.68,'],
    ['words', 'wrong choice answer', 'data-kind="choose" data-answer="a"', 'data-kind="choose" data-answer="b"'],
    ['board', 'drums left on at start of m39-9-fuzz', 'drums: false', 'drums: true'],
    ['board', 'wrong closed knob gain text', 'the knobs show ×801 and 1.6 V.', 'the knobs show ×800 and 1.6 V.'],
    ['board', 'unreachable 4.25 V step in Step 2 promise', 'bias:4.3,gain:800,pair:OC44,warm:0,on:m39-9-fuzz">58.4 dB', 'bias:4.25,gain:800,pair:OC44,warm:0,on:m39-9-fuzz">79.6 dB'],
    ['board', 'wrong AC128 H2 promise', 'pair:AC128,warm:0,on:m39-9-fuzz">7.3 dB', 'pair:AC128,warm:0,on:m39-9-fuzz">13.5 dB'],
    ['build', 'RF disconnected from Q2 emitter', '[[243, 22], [300, 22], [300, 152]]', '[[243, 22], [280, 22], [280, 152]]'],
    ['build', 'R2 missing from build schematic', "{ key: 'resistor', x: 300, y: 250, rotate: 90, label: 'R2', labelPos: 'none' },", ''],
    ['build', 'RP pin 1 and pin 2 swapped', "{ key: 'potentiometer', x: 262, y: 60, rotate: 180, label: 'RP', labelPos: 'none' }", "{ key: 'potentiometer', x: 262, y: 60, mirror: true, rotate: 180, label: 'RP', labelPos: 'none' }"],
    ['build', 'letters too small for a phone', 'size: 12, anchor, color:', 'size: 9, anchor, color:']
];

function browser(place = {}) {
    return require('./lab-tour')({
        root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-9',
        labs: [
            ['m39-9-bias', ['view'], [], [['r2', 0], ['r2', 2], ['r2', 5], ['r2', 6], ['r2', 9]]],
            ['m39-9-temp', ['view'], [], [['dt', -10], ['dt', 0], ['dt', 15], ['dt', 25]]]
        ],
        plants: [
            ['bias readout pushed out of window', 'aria-live="polite" id="m39-9-bias-say">', 'style="margin-top:420px" aria-live="polite" id="m39-9-bias-say">', 'out of view'],
            ['temp picture height jumps on slider move', "el('m39-9-temp-say').textContent = say;", "el('m39-9-temp-say').textContent = say; el('m39-9-temp-view').style.paddingTop = dT > 10 ? '30px' : '';", 'the height jumps']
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
    console.log(`PASS - lesson 39-9: 10 R2 bias waveforms, 8 temperature states with live fuzz coupling, 4 even-harmonic promises, 6-pedal board, and Circuit Toy schematic verified. ${PLANTS.length} planted mistakes were refused.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}
module.exports = { browser };

#!/usr/bin/env node
'use strict';

// Lesson 39-7: how a wah pedal sweeps one resonant band.
//
// The test works everything out a second way, from complex node admittance rather than the lesson script:
//   miller  all 51 steps of RP (0 to 100 kΩ): shared voltage scale (−30 to +5 V), bar ratio +1 V vs −T V, effective capacitance C(1 + T), and resonant frequency.
//   band    510 combinations of RP and RQ: nodal admittance solve for peak frequency, −3 dB bandwidth via bisection, peak gain in dB, drawn curve points, and fixed axes.
//   words   worked examples, practice answers and slips, choice question, interview answer, and real-coil / unbuffered checks.
//   board   mounted SynthLab.pedals('m39-7-wah'), snapped-vs-set start (33.2 kΩ / Q 3.15), open and closed knobs, and all four data-promise="band" spans.
//   build   the Circuit Toy drawing read back pin by pin against every row of the build table, node colors, and phone letter sizes.
//
//   --browser   tools/lab-tour.js operates both silent labs at 390×664 and 1043×900, checking visibility, fixed heights, and planted mistakes.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), { netsOf, partsOf } = require('./drawn-circuit'), promises = require('./fixtures/music-promises.js');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-07.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');
require('../assets/synth-circuits.js'); const ENGINE = require('../assets/synth-lab.js').engine, PARTS_OF = globalThis.SynthCircuits.CIRCUITS;

const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
const value = s => Number(String(s).replace(/−/g, '-').replace(/,/g, '').replace(/\s*V$/, '').replace(/k$/, '000'));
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

// ---------- Independent complex-admittance model ----------
/* KCL at coil node c: (Vc - Vin)/RI + Vc/(j w L) + Vc/RQ + j w C (Vc - (-T Vc)) = 0, Vout = -A Vc. */
const L_H = 0.5, C_F = 10e-9, RI_OHM = 68e3, GAIN = 29.1, POT_OHM = 100e3;
function wahMag(f, rpOhm, rqOhm) {
    const w = 2 * Math.PI * f, T = GAIN * rpOhm / POT_OHM;
    const G = 1 / RI_OHM + 1 / rqOhm, B = w * C_F * (1 + T) - 1 / (w * L_H);
    return (GAIN / RI_OHM) / Math.hypot(G, B);
}
function wahMetrics(rpOhm, rqOhm) {
    const T = GAIN * rpOhm / POT_OHM, ceff = C_F * (1 + T);
    /* Resonant frequency found independently by bisection on B(f) = 0. */
    let lo = 100, hi = 10000;
    for (let i = 0; i < 70; i++) { const m = Math.sqrt(lo * hi), w = 2 * Math.PI * m; if (w * ceff - 1 / (w * L_H) < 0) lo = m; else hi = m; }
    const f0 = Math.sqrt(lo * hi), pk = wahMag(f0, rpOhm, rqOhm), half = pk / Math.SQRT2;
    let a = 20, b = f0; for (let i = 0; i < 70; i++) { const m = (a + b) / 2; if (wahMag(m, rpOhm, rqOhm) < half) a = m; else b = m; }
    const f1 = (a + b) / 2;
    a = f0; b = 20000; for (let i = 0; i < 70; i++) { const m = (a + b) / 2; if (wahMag(m, rpOhm, rqOhm) > half) a = m; else b = m; }
    const f2 = (a + b) / 2;
    return { T, ceff, f0, f1, f2, bw: f2 - f1, Q: f0 / (f2 - f1), pk, pkDb: 20 * Math.log10(pk) };
}

// ---------- Parts of the test ----------
function miller(html) {
    const p = open(html); let axes = null;
    for (let rp = 0; rp <= 100; rp += 2) {
        p.set('m39-7-miller-rp', rp);
        const svg = p.svg('m39-7-miller-view'), cap = linearScale(svg, 'miller-cap', 'x'), volt = linearScale(svg, 'miller-volt', 'x');
        const m = wahMetrics(rp * 1e3, 33.2e3), leftBar = one(svg, 'miller-vleft'), rightBar = one(svg, 'miller-vright'), capBar = one(svg, 'miller-bar'), span = one(svg, 'miller-span');
        /* Both voltage bars MUST share one honest px/V scale. */
        near(volt(num(leftBar, 'x')), 0, 0.15, 'coil bar starts at 0 V');
        near(volt(num(leftBar, 'x') + num(leftBar, 'width')), 1, 0.15, 'coil bar ends at +1 V');
        if (rp > 0) {
            near(volt(num(rightBar, 'x')), -m.T, 0.2, `${rp} kΩ: far plate bar left edge`);
            near(volt(num(rightBar, 'x') + num(rightBar, 'width')), 0, 0.2, `${rp} kΩ: far plate bar ends at 0 V`);
            near(num(rightBar, 'width') / num(leftBar, 'width'), m.T, 0.02 * m.T + 0.02, `${rp} kΩ: voltage bar ratio must equal T`);
        }
        near(volt(num(span, 'x1')), -m.T, 0.2, 'green span left'); near(volt(num(span, 'x2')), 1, 0.2, 'green span right');
        near(cap(num(capBar, 'x')), 0, 0.5, 'capacitance bar starts at 0');
        near(cap(num(capBar, 'x') + num(capBar, 'width')), m.ceff * 1e9, 1.0, `${rp} kΩ: effective capacitance bar`);
        near(cap(num(one(svg, 'miller-c0'), 'x1')), 10, 0.6, 'dashed 10 nF');
        near(cap(num(one(svg, 'miller-start'), 'x1')), wahMetrics(14e3, 33.2e3).ceff * 1e9, 0.6, 'dashed 14 kΩ start');
        const say = p.text('m39-7-miller-say');
        says(say, `${Math.round(m.f0).toLocaleString('en-US')} Hz`);
        if (rp) says(say, `(${three(m.ceff * 1e9)} nF)`);
        const now = ['miller-volt', 'miller-cap'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
        assert.equal(now, axes ?? now, 'Miller axes move'); axes = now;
    }
    assert.equal(p.text('m39-7-miller-rp-val'), '100 kΩ');
}

function band(html) {
    const p = open(html), RQS = [10, 15, 22, 33.2, 47, 56, 68, 82, 91, 100]; let axes = null;
    for (let rqi = 0; rqi < RQS.length; rqi++) {
        p.set('m39-7-band-rq', rqi);
        for (const rp of [0, 10, 14, 50, 100]) {
            p.set('m39-7-band-rp', rp);
            const svg = p.svg('m39-7-band-view'), hz = logScale(svg, 'band-hz'), db = linearScale(svg, 'band-db', 'y');
            const m = wahMetrics(rp * 1e3, RQS[rqi] * 1e3), pk = one(svg, 'band-peak'), bw = one(svg, 'band-bw'), pts = points(one(svg, 'band-curve'));
            near(hz(num(pk, 'cx')), m.f0, 0.015 * m.f0, `${rp}k/${RQS[rqi]}k peak frequency`);
            near(db(num(pk, 'cy')), m.pkDb, 0.25, `${rp}k/${RQS[rqi]}k peak dB`);
            near(hz(num(bw, 'x1')), Math.max(100, m.f1), 0.02 * m.f1, 'bw left edge');
            near(hz(num(bw, 'x2')), Math.min(5000, m.f2), 0.02 * m.f2, 'bw right edge');
            near(db(num(bw, 'y1')), Math.max(-20, m.pkDb - 3), 0.25, 'bw at -3 dB');
            assert(pts.length > 200, 'too few points on band curve');
            for (let i = 0; i < pts.length; i += 25) {
                const f = hz(pts[i][0]), want = Math.max(-20, Math.min(26, 20 * Math.log10(wahMag(f, rp * 1e3, RQS[rqi] * 1e3))));
                near(db(pts[i][1]), want, 0.5, `curve point at ${f.toFixed(0)} Hz`);
            }
            const say = p.text('m39-7-band-say');
            assert.equal(say, `Peak at ${Math.round(m.f0).toLocaleString('en-US')} Hz with Q = ${three(m.Q)} and bandwidth ${three(m.bw)} Hz. Peak gain is ${three(m.pkDb)} dB.`);
            const now = ['band-hz', 'band-db'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
            assert.equal(now, axes ?? now, 'band axes move'); axes = now;
        }
    }
}

function words(html) {
    const p = open(html), toe = wahMetrics(0, 33.2e3), mid = wahMetrics(50e3, 33.2e3), onek = wahMetrics(14e3, 33.2e3), heel = wahMetrics(100e3, 33.2e3);
    says(p.words, `= ${Math.round(toe.f0).toLocaleString('en-US')} Hz (2.25 kHz)`);
    says(p.words, `f = 2,251 ÷ √15.55 = ${Math.round(mid.f0)} Hz`);
    says(p.words, `pulls the peak down to 2,251 ÷ √30.1 = ${Math.round(heel.f0)} Hz`);
    says(p.words, `giving a wide ${three(toe.bw)} Hz band`);
    says(p.words, `from about ${Math.round(toe.f1).toLocaleString('en-US')} Hz to ${Math.round(toe.f2).toLocaleString('en-US')} Hz`);
    says(p.words, `Q reaches ${three(heel.Q)} and the ideal band is only ${three(heel.bw)} Hz wide`);
    const pkShown = three(GAIN * 22.3 / 68); near(toe.pk, pkShown, 0.01, 'printed vs unrounded peak gain');
    says(p.words, `−29.1 × 22.3 kΩ ÷ 68 kΩ = −${pkShown} (magnitude ${pkShown}, or ${three(toe.pkDb)} dB)`);
    const low = wahMetrics(0, 10e3); says(p.words, `drops R to 8.72 kΩ and pulls the peak down to ${three(low.pkDb)} dB`);
    /* Lossy coil disclosure check: 80 Ω effective series resistance at heel. */
    const wH = 2 * Math.PI * heel.f0, ql = wH * L_H / 80, rpLoss = 80 * (1 + ql * ql), rTot = 1 / (1 / 33.2e3 + 1 / 68e3 + 1 / rpLoss);
    near(rTot / (wH * L_H), 8.35, 0.03, 'lossy coil heel Q'); near(toe.pkDb - 20 * Math.log10(GAIN * rTot / RI_OHM), 6.3, 0.06, 'lossy coil drop');
    says(p.words, '80 Ω of effective series loss cuts heel Q from 17.3 down to 8.35 and drops peak gain by 6.3 dB');
    /* Practice exercises. */
    assert.equal(p.asked.length, 2);
    const [q1, q2] = p.asked, p1 = wahMetrics(10e3, 33.2e3), ok = (q, v) => Math.abs(v - q.expected) <= q.tolerance * q.expected;
    near(q1.expected, Math.round(p1.f0), 0.5, 'P1 expected');
    for (const slip of [2067, 576, 1320]) { assert(!ok(q1, slip), `${slip} accepted in P1`); assert(q1.solution.includes(slip.toLocaleString('en-US')), `P1 misses slip ${slip}`); }
    const p2 = wahMetrics(50e3, 33.2e3);
    near(q2.expected, three(p2.bw), 0.1, 'P2 expected');
    for (const slip of [30.9, 91.9, 12.4]) { assert(!ok(q2, slip), `${slip} accepted in P2`); assert(q2.solution.includes(String(slip)), `P2 misses slip ${slip}`); }
    /* Choice question: C from 10 nF to 1 nF -> sqrt(10) * f0. */
    const choice = /<div class="checkpoint" data-kind="choose" data-answer="(\w)">([\s\S]*?)<\/ol>/.exec(html);
    assert(choice && new RegExp(`data-k="${choice[1]}">${Math.round(toe.f0 * Math.SQRT1_2 * Math.sqrt(20)).toLocaleString('en-US')} Hz`).test(choice[2]), 'choice answer for 1 nF');
    /* Citations match verified wahwah.pdf PDF pages (3, 18, 20), and 410 Hz is credited to our calculation. */
    says(p.words, 'PDF page 3 (printed page 2) lists L = 0.5 H, C = 10 nF, RI = 68 kΩ and RQ = 33 kΩ. PDF page 18 (printed page 17) gives f = 2,250 Hz ÷ √(1 + T), and PDF page 20 (printed page 19) derives the feedback loop gain 29.1.');
    says(p.words, '410 Hz at heel, 14.0 kΩ for 1 kHz');
}

function board(html) {
    const p = open(html), read = s => vm.runInNewContext(`(${s})`);
    const call = /board = SynthLab\.pedals\('m39-7-wah', (\{.*?\})\);/.exec(html), later = /board\.set\((\{.*?\})\);/.exec(html);
    assert(call && later, 'm39-7-wah mount or set missing');
    const options = read(call[1]), set = { ...ENGINE.start.pedals, ...options.start, ...read(later[1]) };
    assert.deepEqual([...options.pedals], ['wah']); assert.equal(options.open, 'wah'); assert.equal(options.circuit, true); assert.equal(options.start.wah, true); assert.equal(options.start.drums, false);
    const parts = PARTS_OF.wah.parts(set), shown = Object.values(PARTS_OF.wah.knobs).map(k => plain(k.shows(parts)));
    assert.deepEqual(shown, ['0 Ω', '1.6 Hz', '33.2 kΩ'], 'open wah knob values');
    const heard = globalThis.SynthCircuits.sound({ ...set, wah: true });
    const closed = Object.entries(ENGINE.PEDAL.wah.knobs).map(([n, k]) => plain(k.show(n in heard ? heard[n] : set[n], set)));
    assert.deepEqual(closed, ['2.25 kHz', '1.6 Hz', 'Q 3.15'], 'closed wah knob values');
    says(p.words, 'When you close the circuit, the knobs show 2.25 kHz, 1.6 Hz and Q 3.15 (a measure of how sharp the peak is).');
    const marks = promises.find(html); assert.equal(marks.length, 4, 'four band promises');
    for (const [at, text, wantHz] of [
        ['toe:2250,on:m39-7-wah', '2.25 kHz', 2250],
        ['toe:410,on:m39-7-wah', '410 Hz', 410],
        ['toe:1000,on:m39-7-wah', '1 kHz', 1000],
        ['toe:410,wahC:1,on:m39-7-wah', '1.3 kHz', 1300]
    ]) {
        assert(html.includes(`data-promise="band" data-at="${at}">${text}</span>`), `missing promise ${at} ${text}`);
        const s = { ...set, ...Object.fromEntries(at.split(',').filter(x => !x.startsWith('on:')).map(x => { const [k, v] = x.split(':'); return [k, k === 'wahC' ? v : Number(v)]; })) };
        near(PARTS_OF.wah.parts(s).f, wantHz, 0.02 * wantHz, `promise ${at}`);
    }
}

function build(html) {
    const page = open(html); assert.equal(page.drawings.length, 1, 'one circuit is drawn');
    const from = html.indexOf('<!-- toy: synth-wah -->'), card = html.slice(from, html.indexOf('</ol>', from));
    const rows = [...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([^<]*)<\/td><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(([, name, kind, connect]) => ({ name, kind, connect: plain(connect) }));
    const names = ['VIN', 'RI', 'L1', 'RQ', 'E1', 'RP', 'U1', 'C1'];
    assert.deepEqual(rows.map(r => r.name), names, 'rows of synth-wah');
    const at = card.indexOf('id="m39-7-build-wah-view"');
    assert(at > 0 && at < card.indexOf('<table>'), 'drawing before table');
    const { spec, svg } = page.drawings[0], wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]);
    for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 11, 'letters below 11 px on phone');
    const net = netsOf({ spec }), parts = partsOf({ spec }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd);
    const place = pt => grounds.some(g => gap(g, pt) < 1.5 || (net(g) !== null && net(g) === net(pt))) ? 'ground' : net(pt);
    const real = parts.filter(p => p.type !== 'ground' && p.type !== 'port');
    assert.deepEqual([...real, ...spec.blocks].map(p => p.label).sort(), [...names].sort(), 'parts of wah drawing');
    const nodes = ['in', 'c', 'out', 'w', 'back'], line = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 101 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 100, y: w[i][1] + (b[1] - w[i][1]) * k / 100 })))), found = new Map([['ground', 'ground']]);
    for (const node of nodes) {
        const all = spec.texts.filter(t => t.text === node); assert.equal(all.length, 1, `node ${node} label count`);
        const wire = line.reduce((a, b) => gap(b, all[0]) < gap(a, all[0]) ? b : a);
        assert(gap(wire, all[0]) < 20, `${node} far from wire`); assert.equal(all[0].color, '#6ee7ff', `${node} color`);
        found.set(node, place(wire));
    }
    assert.equal(new Set(found.values()).size, 6, 'two nodes merged in wah drawing');
    const partBy = n => real.find(p => p.label === n).terminals;
    assert.deepEqual([place(partBy('VIN').plus), place(partBy('VIN').minus)], [found.get('in'), 'ground'], 'VIN pins');
    assert.deepEqual([place(partBy('RI').a), place(partBy('RI').b)].map(String).sort(), [found.get('in'), found.get('c')].map(String).sort(), 'RI pins');
    assert.deepEqual([place(partBy('L1').a), place(partBy('L1').b)].map(String).sort(), [found.get('c'), 'ground'].map(String).sort(), 'L1 pins');
    assert.deepEqual([place(partBy('RQ').a), place(partBy('RQ').b)].map(String).sort(), [found.get('c'), 'ground'].map(String).sort(), 'RQ pins');
    assert.deepEqual([place(partBy('RP').a), place(partBy('RP').b), place(partBy('RP').wiper)], ['ground', found.get('out'), found.get('w')], 'RP pins');
    assert.deepEqual([place(partBy('U1').in_pos), place(partBy('U1').in_neg), place(partBy('U1').out)], [found.get('w'), found.get('back'), found.get('back')], 'U1 pins');
    assert.deepEqual([place(partBy('C1').a), place(partBy('C1').b)].map(String).sort(), [found.get('c'), found.get('back')].map(String).sort(), 'C1 pins');
    const e1 = spec.blocks.find(b => b.label === 'E1'), edge = spec.wires.flatMap(w => [w[0], w.at(-1)]).filter(([x, y]) => Math.abs(y - e1.y) <= e1.h / 2 && Math.abs(Math.abs(x - e1.x) - e1.w / 2) < 0.5);
    assert.equal(edge.length, 2, 'E1 wire count');
    assert.deepEqual(Array.from(edge, ([x, y]) => String(place({ x, y }))).sort(), [String(found.get('c')), String(found.get('out'))].sort(), 'E1 connects c to out');
}

const PARTS = { miller, band, words, board, build };
const PLANTS = [
    ['miller', 'voltage bars use mismatched scale', 'const xFar = VX(-T), farW = X0 - xFar;', 'const xFar = VX(-T / 2), farW = X0 - xFar;'],
    ['miller', 'capacitance omits 1 + T', 'mult = 1 + T', 'mult = T'],
    ['miller', 'resonant frequency drops square root', 'F0 / Math.sqrt(mult)', 'F0 / mult'],
    ['miller', 'axes shift with RP', 'VX(v), 140', 'VX(v + rpK * 0.05), 140'],
    ['band', 'band omits RI in parallel', '1 / (1 / (rqK * 1e3) + 1 / RI)', 'rqK * 1e3'],
    ['band', 'peak gain uses wrong amplifier gain', 'LOOP * R / RI', '15 * R / RI'],
    ['band', 'bandwidth doubles Q', 'bw = f0 / Q', 'bw = f0 / (2 * Q)'],
    ['band', 'band -3 dB line drawn at -6 dB', 'pkDb - 3', 'pkDb - 6'],
    ['band', 'band frequency axis moves', 'A.text(X(f), BOT + 16, lab,', 'A.text(X(f * (1 + rpK * 0.002)), BOT + 16, lab,'],
    ['words', 'wrong halfway frequency', 'f = 2,251 ÷ √15.55 = 571 Hz', 'f = 2,251 ÷ √15.55 = 650 Hz'],
    ['words', 'wrong heel frequency', '2,251 ÷ √30.1 = 410 Hz', '2,251 ÷ √30.1 = 450 Hz'],
    ['words', 'wrong peak gain dB', 'magnitude 9.54, or 19.6 dB', 'magnitude 9.54, or 16.6 dB'],
    ['words', 'wrong P1 answer', 'expected: 1138,', 'expected: 1320,'],
    ['words', 'wrong P2 answer', 'expected: 45.9,', 'expected: 30.9,'],
    ['words', 'wrong choice answer', 'data-kind="choose" data-answer="b"', 'data-kind="choose" data-answer="a"'],
    ['words', 'lossy coil Q wrong', 'cuts heel Q from 17.3 down to 8.35', 'cuts heel Q from 17.3 down to 12.0'],
    ['words', 'false wahwah.pdf page 20 citation', 'PDF page 18 (printed page 17) gives', 'PDF page 20 (printed page 19) gives'],
    ['board', 'missing board.set peak quantization fix', 'board.set({ peak: 4.7 });', 'board.set({ peak: 4.6358 });'],
    ['board', 'drums left on at start', 'drums: false', 'drums: true'],
    ['board', 'wrong closed Q in text', '2.25 kHz, 1.6 Hz and Q 3.15 (', '2.25 kHz, 1.6 Hz and Q 4.7 ('],
    ['board', 'wrong 1 nF heel promise', 'toe:410,wahC:1,on:m39-7-wah">1.3 kHz', 'toe:410,wahC:1,on:m39-7-wah">2.25 kHz'],
    ['build', 'U1 inputs swapped', '[[274, 67], [240, 67]],\n                [[240, 47], [240, 22], [164, 22], [164, 57]]', '[[274, 67], [250, 67], [250, 47], [240, 47]],\n                [[240, 67], [240, 22], [164, 22], [164, 57]]'],
    ['build', 'C1 shorted across E1', '[[112, 57], [112, 145]]', '[[112, 57], [112, 22], [304, 22], [304, 145]]'],
    ['build', 'RQ missing from drawing', "{ key: 'resistor', x: 158, y: 185, rotate: 90, label: 'RQ', labelPos: 'none' },", ''],
    ['build', 'node c and in swapped', "[14, 138, 'in'], [136, 136, 'c', 'middle']", "[14, 138, 'c'], [136, 136, 'in', 'middle']"],
    ['build', 'letters too small for a phone', 'size: 12, anchor, color:', 'size: 9, anchor, color:']
];

function browser(place = {}) {
    return require('./lab-tour')({
        root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-7',
        labs: [
            ['m39-7-miller', ['view'], [], [['rp', 0], ['rp', 50], ['rp', 100]]],
            ['m39-7-band', ['view'], [], [['rp', 0], ['rp', 100], ['rq', 0], ['rq', 9]]]
        ],
        plants: [
            ['Miller readout pushed out of window', 'aria-live="polite" id="m39-7-miller-say">', 'style="margin-top:420px" aria-live="polite" id="m39-7-miller-say">', 'out of view'],
            ['band picture height jumps on slider move', "el('m39-7-band-say').textContent = say;", "el('m39-7-band-say').textContent = say; el('m39-7-band-view').style.paddingTop = rpK > 50 ? '30px' : '';", 'the height jumps']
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
    console.log(`PASS - lesson 39-7: 51 Miller capacitance steps on one shared voltage scale, 50 RP×RQ nodal solves with bisection bandwidth, 4 promises, instrument start, and Circuit Toy schematic verified. ${PLANTS.length} planted mistakes were refused.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}
module.exports = { browser };

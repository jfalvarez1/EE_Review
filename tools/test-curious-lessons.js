#!/usr/bin/env node
'use strict';

// Lesson 38-1: Chua's circuit.
//
// The page integrates the circuit in steps. This test solves it a second time without steps: between two bends of the
// special part the circuit is linear, so a matrix exponential gives the exact state. The test knows only the values of the parts.
//
//   curve   the slider goes down and up again. The name of the curve, its size and the place of the resting dot have to
//           agree with the exact solution. The changes have to come at 1,911, 1,858, 1,843, 1,838, 1,799 and 1,438 ohms, and
//           close to the values that Kennedy measured. On the way up, the large loop stays until 1,802 ohms.
//   motion  one drawing per frame at most. Nothing runs while the picture is paused, out of view or in a hidden tab, or
//           when the system asks for less motion, until the reader presses Play. The speed is the one that the picture names.
//           “Switch off and on” draws the same path each time.
//   runs    the moment when two runs part, for three distances, the peaks until then and the gap between them, read back
//           from the chart. The averages of the text over 3,000 pairs whose starts lie 7 ms apart, with and without noise.
//   part    the current of the special part at every step of the slider, read back from the chart, and both op-amp outputs.
//           The line of R in the same chart, and the two centers where it crosses the curve.
//   coils   the bars for four coils, and every number of the text that comes from a calculation.
//   home    what a builder relies on: the scale of the oscilloscope, the pins, the place of the dot with and without a
//           working N, and the test of N alone, with every part at both ends of its tolerance.
//
//   --browser   a window of 390 by 664: after each tap picture, button and sentence are in view together. The picture has to
//          keep moving on a processor that is slowed down six times. It has to stop out of view and go on when it is back.
//          With less motion asked for, it has to stand still. No lab changes its height.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n'), FILE = 'lessons/module-38/lesson-01.html';

// ---------- The circuit, solved without steps ----------
const C1 = 10e-9, C2 = 100e-9, COIL = 18e-3, LIMIT = 8.3, R1 = 220, R2 = 220, R3 = 2200, R4 = 22000, R5 = 22000, R6 = 3300;
const INNER = LIMIT * R6 / (R5 + R6), OUTER = LIMIT * R3 / (R2 + R3), GIVES = { in: -R2 / R1 / R3 - R5 / R4 / R6, mid: 1 / R4 - R2 / R1 / R3, out: 1 / R4 + 1 / R1 };
const clip = v => Math.max(-LIMIT, Math.min(LIMIT, v)), outputs = v => [clip(v * (1 + R2 / R3)), clip(v * (1 + R5 / R6))], current = v => { const [a, b] = outputs(v); return (v - a) / R1 + (v - b) / R4; };
const mul = (a, b) => a.map(row => b[0].map((_, j) => row.reduce((s, v, k) => s + v * b[k][j], 0)));
function expo(m) {
    const n = Math.max(0, Math.ceil(Math.log2(Math.max(...m.flat().map(Math.abs)) || 1)) + 4), a = m.map(r => r.map(v => v / 2 ** n)), one = m.map((r, i) => r.map((_, j) => +(i === j)));
    let sum = one, term = one;
    for (let k = 1; k < 20; k++) { term = mul(term, a).map(r => r.map(v => v / k)); sum = sum.map((r, i) => r.map((v, j) => v + term[i][j])); }
    for (let k = 0; k < n; k++) sum = mul(sum, sum);
    return sum;
}
/* A function that moves a state on by one microsecond, or by us microseconds. The other three are for a circuit with another C1, another coil or another place of the outer bend. */
function circuit(R, coil, { us = 1, c1 = C1, l = COIL, outer = OUTER } = {}) {
    const at1 = GIVES.in * INNER, at2 = at1 + GIVES.mid * (outer - INNER), HALVES = 34;
    const PIECES = [[-Infinity, -outer, GIVES.out, GIVES.out * outer - at2], [-outer, -INNER, GIVES.mid, GIVES.mid * INNER - at1], [-INNER, INNER, GIVES.in, 0], [INNER, outer, GIVES.mid, at1 - GIVES.mid * INNER], [outer, Infinity, GIVES.out, at2 - GIVES.out * outer]];
    const E = PIECES.map(([, , a, b]) => { const m = [[-(1 / R + a) / c1, 1 / R / c1, 0, -b / c1], [1 / R / C2, -1 / R / C2, 1 / C2, 0], [0, -1 / l, -coil / l, 0], [0, 0, 0, 0]]; return Array.from({ length: HALVES }, (_, k) => expo(m.map(r => r.map(v => v * us * 1e-6 / 2 ** k)))); });
    const go = (m, [a, b, i]) => [0, 1, 2].map(k => m[k][0] * a + m[k][1] * b + m[k][2] * i + m[k][3]), inside = (s, p) => s[0] >= PIECES[p][0] && s[0] <= PIECES[p][1];
    let piece = null;
    return s => {
        // One function can move several runs in turn, so look at the piece again when the state is not in it.
        if (piece === null || !inside(s, piece)) piece = PIECES.findIndex(p => s[0] <= p[1]);
        // Time is counted in parts of 2 ** -33 of the step. Take the longest part that stays on this side of the bend, until the whole step is over.
        for (let left = 2 ** (HALVES - 1), k = 0; left > 0;) {
            const part = 2 ** (HALVES - 1 - k); if (part > left) { k++; continue; }
            const next = go(E[piece][k], s), stays = inside(next, piece);
            if (!stays && k < HALVES - 1) { k++; continue; }
            s = next; left -= part; if (!stays) { piece += next[0] > PIECES[piece][1] ? 1 : -1; k = 0; }
        }
        return s;
    };
}
/* What is left after a long time. turns is 0 if no repeat is found. */
function settle(R, coil = 14, s = [0.1, 0, 0], wait = 0.3, other = {}) {
    const next = circuit(R, coil, other), tops = [];
    for (let n = 0; n < wait * 1e6; n++) s = next(s);
    let p = s, q = s, lo = [9, 9], hi = [-9, -9], turns = 0;
    for (let n = 0; n < 40000; n++) { const x = next(p); if (p[0] > q[0] && p[0] >= x[0]) { const d = q[0] - 2 * p[0] + x[0]; tops.push(d ? p[0] - (q[0] - x[0]) ** 2 / 8 / d : p[0]); } q = p; p = x; for (const k of [0, 1]) { lo[k] = Math.min(lo[k], x[k]); hi[k] = Math.max(hi[k], x[k]); } }
    for (let k = 1; k <= 20 && !turns; k++) if (tops.length > 2 * k && tops.every((v, i) => i < k || Math.abs(v - tops[i - k]) < 0.002)) turns = k;
    return { state: p, rest: hi[0] - lo[0] < 0.02, large: hi[0] > (other.outer || OUTER), turns, both: lo[0] < -INNER && hi[0] > INNER, lo, hi };
}
/* The dot stops being at rest where the swing in the outer part no longer dies out (Routh's rule for three roots). */
function endOfRest(coil, { one = C1, two = C2, l = COIL, mid = GIVES.mid } = {}) {
    const dies = R => { const G = 1 / R, a = (G + mid) / one, b = G / two, d = coil / l, c2 = a + b + d, c1 = a * b + a * d + b * d - G * G / one / two + 1 / two / l, c0 = a * (b * d + 1 / two / l) - G * G / one / two * d; return c2 * c1 > c0; };
    let lo = 1300, hi = Math.min(2300, -1 / mid - coil - 1); for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (dies(m)) hi = m; else lo = m; } return hi;
}
/* R is turned down slowly, half an ohm every 10 ms, until the curve jumps to the large loop. A sudden step would throw it there too early. */
function jump(coil, from, other = {}) { let s = settle(from, coil, [0.1, 0, 0], 0.3, other).state; for (let R = from; R > 1250; R -= 0.5) { const next = circuit(R, coil, other); for (let n = 0; n < 10000; n++) { s = next(s); if (Math.abs(s[0]) > (other.outer || OUTER)) return R; } } return null; }
/* The first setting on the way down (or up) at which the exact solution fits the test. */
function firstAt(from, to, by, coil, test, s = [0.1, 0, 0], other = {}) { for (let R = from; by < 0 ? R >= to : R <= to; R += by) { const o = settle(R, coil, s, 0.2, other); s = o.rest ? [0.1, 0, 0] : o.state; if (test(o)) return R; } return null; }
/* Chance with a fixed beginning, so that every run of this test gives the same numbers. */
function dice(seed) { return () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), value = s => Number(s.replace('−', '-').replace(/,/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = d => (d.match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
const POWERS = { '1 V': 0, '1 mV': -3, '1 µV': -6, '1 nV': -9 };
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side) { const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), t.words in POWERS ? POWERS[t.words] : value(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`); const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of the axis ${name}`); return p => v0 + (p - p0) * per; }

function open(html, { still = false } = {}) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], frames = [], watchers = [], heard = {};
    let time = 0;
    context.requestAnimationFrame = f => frames.push(f);
    context.matchMedia = q => ({ matches: still && q.includes('reduced-motion') });
    context.IntersectionObserver = class { constructor(f) { watchers.push(f); } observe() {} disconnect() {} };
    document.hidden = false; document.addEventListener = (type, f) => { (heard[type] = heard[type] || []).push(f); }; document.removeEventListener = () => {};
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { const e = document.getElementById(id); assert(html.includes(`id="${id}"`) || String(document.getElementById('chua38-view').innerHTML).includes(`id="${id}"`), `there is no element #${id}`); return e; };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    const page = {
        html, words: plain(html), asked, frames, el, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML).replace(/[\u00a0\u202f]/g, ' '),
        see: yes => watchers.forEach(f => f([{ isIntersecting: yes }])), hide: yes => { document.hidden = yes; (heard.visibilitychange || []).forEach(f => f()); },
        /* n frames of a display with 60 pictures per second. Returns how many of them did something. */
        run: n => { let busy = 0; for (; n > 0; n--) { time += 1000 / 60; const now = frames.splice(0); if (now.length) busy++; assert(now.length < 2, 'the page draws more than once per frame'); now.forEach(f => f(time)); } return busy; },
        trail: () => { const all = []; for (let k = 0; html.includes('chua38-view') && k < 8; k++) all.push(...points(document.getElementById('chua38-trail-' + k).getAttribute('d') || '')); return all; },
        pieces: () => Array.from({ length: 8 }, (_, k) => document.getElementById('chua38-trail-' + k).getAttribute('d') || '')
    };
    page.see(true);
    return page;
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.replace(/[\u00a0\u202f]/g, ' ').includes(line), `the lesson does not say: ${line}`); };
/* The numbers of a sentence. They are compared with a calculation, so an old number is refused even if this test still contains it. */
const told = (page, sentence) => { const m = sentence.exec(page.words.replace(/[\u00a0\u202f]/g, ' ')); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const starts = (page, id) => { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), m[1], `#${id}: the page begins with another text`); };
const comma = x => Math.round(x).toLocaleString('en-US');

// ---------- The curve ----------
const COUNT = ['', 'One loop', 'Two loops', 'Three loops', 'Four loops', 'Five loops', 'Six loops', 'Seven loops', 'Eight loops'];
const nameOf = o => o.rest ? 'At rest' : o.large ? 'One large loop' : o.turns ? COUNT[o.turns] || o.turns + ' loops' : 'Never repeats';
/* Kennedy's settings and what he photographed (paper, Figure 8). At 1,825 ohms he saw three loops, and the exact solution has them at 1,829. */
const KENNEDY = [[2000, 'At rest'], [1880, 'One loop'], [1850, 'Two loops'], [1840, 'Four loops'], [1790, 'Never repeats'], [1740, 'Never repeats'], [1490, 'Never repeats'], [1400, 'One large loop']];
let EXACT = null;
function exactPath() {      // worked out once, because it is the same for every planted mistake
    if (EXACT) return EXACT;
    const down = [2100, 2000, 1950, 1920, 1900, 1880, 1866, 1850, 1840, 1834, 1810, 1760, 1740, 1700, 1600, 1500, 1490, 1450, 1430, 1400], up = [1500, 1600, 1700, 1780, 1812, 1900, 2000], list = [];
    let s = settle(1740).state, was = 1740;
    // R is turned and does not jump: 10 ohms every 2 ms.
    for (const R of [...down, ...up]) { for (const way = Math.sign(R - was); was !== R;) { was = Math.abs(R - was) < 10 ? R : was + 10 * way; const next = circuit(was, 14); for (let n = 0; n < 2000; n++) s = next(s); }
        const o = settle(R, 14, s); s = o.state; list.push([R, o]); }
    return EXACT = list;
}
function curve(html) {
    const page = open(html), go = R => { page.set('chua38-r', R); page.run(3); return page.text('chua38-name'); };
    for (const id of ['chua38-name', 'chua38-say', 'chua38-r-val', 'chua38-speed']) starts(page, id);
    assert.equal(page.text('chua38-name'), 'Never repeats', 'the page opens with the double scroll');
    page.press('chua38-play');      // paused, so that the picture shows the settled curve
    for (const [R, o] of exactPath()) {
        const now = go(R); assert.equal(now, nameOf(o), `the name of the curve at ${R} ohms`);
        assert.equal(page.text('chua38-r-val'), comma(R) + ' Ω');
        const say = page.text('chua38-say'), svg = page.el('chua38-view').innerHTML, X = scale(svg, 'v1', 'x'), Y = scale(svg, 'v2', 'y');
        // The circuit is the same for both signs, so a curve on one side can lie left or right. It depends on where the double scroll was before.
        const at = [X(Number(page.el('chua38-dot').getAttribute('cx'))), Y(Number(page.el('chua38-dot').getAttribute('cy')))];
        let sign = !o.both && at[0] * o.lo[0] < 0 ? -1 : 1;
        if (o.rest) { near(sign * at[0], o.state[0], 0.06, `the resting dot at ${R} ohms, v1`); near(sign * at[1], o.state[1], 0.03, `the resting dot at ${R} ohms, v2`); assert(say.includes((at[0] < 0 ? '−' : '') + Math.abs(o.state[0]).toFixed(2) + ' V'), say); continue; }
        const all = page.trail(), mean = all.reduce((t, p) => t + X(p[0]), 0) / all.length, size = o.large ? 0.12 : 0.05; assert(all.length > 600, `only ${all.length} points at ${R} ohms`);
        sign = !o.both && mean * (o.lo[0] + o.hi[0]) < 0 ? -1 : 1;
        for (const [k, axis] of [[0, X], [1, Y]]) { const v = all.map(p => sign * axis(p[k])), slack = o.turns ? size : 0.25; near(Math.min(...v), o.lo[k], slack * (k ? (o.large ? 1.5 : 0.3) : 1) * (o.turns ? 1 : 2), `lowest v${k + 1} at ${R} ohms`); near(Math.max(...v), o.hi[k], slack * (k ? (o.large ? 1.5 : 0.3) : 1) * (o.turns ? 1 : 2), `highest v${k + 1} at ${R} ohms`); }
        if (!o.turns) assert(say.includes(o.both ? 'both centers' : 'one center'), `${R} ohms: ${say}`);
        if (o.turns > 1) assert(say.includes(`after ${o.turns} turns`), `${R} ohms: ${say}`);
        assert.equal(marked(svg, 'close-up').length, o.large ? 1 : 0, 'the frame of the old picture belongs to the large loop');
        assert(X(num(one(svg, 'frame'), 'x')) <= o.lo[0] && Y(num(one(svg, 'frame'), 'y')) >= o.hi[1], `the curve leaves the picture at ${R} ohms`);
    }
    for (const [R, name] of KENNEDY) if (R !== 1400) { page.press('chua38-again'); assert.equal(go(R), name, `what Kennedy photographed at ${R} ohms`); }
    // The answer to the question about his photographs. The slider jumps over his three loops round one center. Another curve with that name goes round both.
    for (const R of [1830, 1828]) { page.press('chua38-again'); assert.notEqual(go(R), 'Three loops', `the text says that the slider misses the three loops, but they are at ${R} ohms`); }
    page.press('chua38-again'); assert.equal(go(1516), 'Three loops'); assert(page.text('chua38-say').includes('both centers')); tells(page, 'You find seven', 'the slider jumps from 1,830 to 1,828 Ω', 'Near 1,516 Ω');
    // The changes on the way down, at the steps of the slider. The numbers of the plan are 1858, 1842 and 1838.
    const change = (from, to, name) => { page.press('chua38-again'); for (let R = from; R >= to; R -= 2) if (go(R) === name) return R; return null; };
    for (const [from, to, name, at] of [[1920, 1900, 'One loop', 1910], [1866, 1850, 'Two loops', 1858], [1850, 1836, 'Four loops', 1842], [1842, 1830, 'Never repeats', 1838], [1450, 1430, 'One large loop', 1438]]) { const R = change(from, to, name); assert(R && Math.abs(R - at) <= 2, `"${name}" begins at ${R} and not at ${at} ohms`); }
    // The two buttons beside the slider.
    go(1740); page.press('chua38-less'); assert.equal(page.el('chua38-r').value, '1738'); page.press('chua38-more'); page.press('chua38-more'); assert.equal(page.el('chua38-r').value, '1742'); assert.equal(page.text('chua38-r-val'), '1,742 Ω');
    go(2100); page.press('chua38-more'); assert.equal(page.el('chua38-r').value, '2100'); go(1400); page.press('chua38-less'); assert.equal(page.el('chua38-r').value, '1400');
}

// ---------- The motion ----------
function motion(html) {
    const page = open(html), shot = () => page.pieces().join('|');
    assert.equal(page.text('chua38-play'), 'Pause');
    let before = shot(); assert.equal(page.run(10), 10, 'the picture does not run'); assert.notEqual(shot(), before, 'the curve does not move');
    // The speed: the trail is kept in pieces of 2 ms.
    const speed = n => { const a = page.pieces(); page.run(n); return page.pieces().filter((d, k) => d !== a[k]).length; };
    page.run(5); const fast = speed(60); assert(fast >= 5 && fast <= 7, `in one second, the picture shows ${2 * fast} ms and not 10 ms`); assert.equal(page.text('chua38-speed'), '100 times slower than the circuit');
    page.press('chua38-slow'); assert.equal(page.el('chua38-slow').getAttribute('aria-pressed'), 'true'); page.run(2); const slow = speed(150); assert(slow >= 2 && slow <= 3, `slow motion: ${slow} pieces`); assert.equal(page.text('chua38-speed'), '1,000 times slower than the circuit');
    page.press('chua38-slow'); page.run(5);
    for (const [what, stop, go] of [['out of view', () => page.see(false), () => page.see(true)], ['in a hidden tab', () => page.hide(true), () => page.hide(false)], ['after Pause', () => page.press('chua38-play'), () => page.press('chua38-play')]]) {
        stop(); page.run(2); before = shot(); assert.equal(page.run(20), 0, `the page goes on working ${what}`); assert.equal(shot(), before); go(); assert(page.run(20) >= 19, `the picture does not go on ${what}`); assert.notEqual(shot(), before);
    }
    // Off and on: the run begins near zero volts.
    page.press('chua38-again'); page.run(1); const X = scale(page.el('chua38-view').innerHTML, 'v1', 'x'); near(X(page.trail()[0][0]), 0.1, 0.05, 'v1 when the circuit starts');
    // The same start gives the same path, whatever ran before. In 80 frames the circuit runs for 13 ms, and the newest point can differ by one step.
    { const path = () => { page.press('chua38-again'); page.run(80); return page.trail().map(String); }, a = path(), b = path(), other = b.filter(p => !a.includes(p)).length; assert(a.length > 300, `the new run has only ${a.length} points`); assert(other <= 2, `${other} points of the second run are not on the path of the first one`); tells(page, 'Press “Switch off and on” in the first figure twice. The curve takes the same path both times.'); }
    // Less motion: a still picture with a button.
    const calm = open(html, { still: true }); assert.equal(calm.text('chua38-play'), 'Play'); assert.equal(calm.run(20), 0, 'the picture moves although the system asks for less motion'); assert(calm.trail().length > 1500, 'the still picture is empty');
    calm.set('chua38-r', 1850); calm.run(5); assert.equal(calm.text('chua38-name'), 'Two loops'); assert.equal(calm.run(20), 0, 'the still picture goes on working');
    calm.press('chua38-play'); assert.equal(calm.text('chua38-play'), 'Pause'); assert.equal(calm.run(10), 10, 'Play does not start the picture');
}

// ---------- Two runs ----------
// The start is one whose times are typical, and early enough: after some 20 ms, the rounding of the computer has grown as large as the signal.
const RUN = { R: 1740, start: 0.28, gaps: [[1e-3, '1 mV'], [1e-6, '1 µV'], [1e-9, '1 nV']] };
/* The moment when the runs are 1 V apart, the peaks of v1 in the first run until then, and the largest gap of v1 in the last turn (0.33 ms) at each full millisecond. */
function parting(R, s, gap) { const f = circuit(R, 14), g = circuit(R, 14), all = [], v = [s[0]]; let a = s, b = [s[0] + gap, s[1], s[2]], at = null; for (let n = 1; n <= 24000; n++) { a = f(a); b = g(b); v.push(a[0]); all.push(Math.abs(a[0] - b[0])); if (at === null && all.at(-1) >= 1) at = n / 1000; } return { at, peaks: peaksOf(v.slice(0, Math.round(at * 1000) + 1)), gap: ms => Math.max(...all.slice(Math.max(0, Math.round(ms * 1000) - 330), Math.round(ms * 1000))) }; }
/* How often a list of values goes up and then down. */
function peaksOf(list) { let n = 0, up = false; for (let k = 1; k < list.length; k++) { if (list[k] > list[k - 1]) up = true; else if (list[k] < list[k - 1]) { if (up) n++; up = false; } } return n; }
/* Averages over many pairs along the double scroll, in steps of 5 us. Two starts have to lie 5 ms or more apart. With 1.37 ms, neighbors know too much of each other:
   the averages came out as 6.97, 13.21 and 19.39 ms, and their errors looked smaller than they were. */
const EVERY = 7, MANY = 3000; assert(EVERY >= 5, 'the pairs start too close to each other');
function averages() {
    const US = 5, f = circuit(RUN.R, 14, { us: US }), T = RUN.gaps.map(() => []); let s = settle(RUN.R).state;
    for (let k = 0; k < MANY; k++) { for (let n = 0; n < EVERY * 1000 / US; n++) s = f(s); RUN.gaps.forEach(([gap], i) => { let p = s, q = [s[0] + gap, s[1], s[2]], n = 0; while (Math.abs(p[0] - q[0]) < 1) { p = f(p); q = f(q); n++; } T[i].push(n * US / 1000); }); }
    const mean = T.map(t => t.reduce((a, b) => a + b) / t.length), first = T[0].slice().sort((a, b) => a - b);
    // Two equal starts, and each circuit has the thermal noise of its own resistor R at 25 degrees. In a time t, it moves a charge with the variance 2kT/R x t from one capacitor to the other.
    const chance = dice(38), kT = 1.380649e-23 * 298.15, charge = Math.sqrt(2 * kT / RUN.R * US * 1e-6), kick = ([a, b, i]) => { const x = charge * Math.sqrt(-2 * Math.log(1 - chance())) * Math.cos(2 * Math.PI * chance()); return [a + x / C1, b - x / C2, i]; };
    let noisy = 0; for (let k = 0; k < 1000; k++) { for (let n = 0; n < EVERY * 1000 / US; n++) s = f(s); let p = s, q = s, n = 0; while (Math.abs(p[0] - q[0]) < 1) { p = kick(f(p)); q = kick(f(q)); n++; } noisy += n * US / 1e6; }
    return { mean, more: (mean[2] - mean[0]) / 2, middle: [first[MANY * 0.05], first[MANY * 0.95]], noisy, noise: 1e6 * Math.sqrt(kT / C1) };
}
let PARTS = null, MEAN = null;
function runs(html) {
    PARTS = PARTS || RUN.gaps.map(([gap]) => parting(RUN.R, [RUN.start, 0, 0], gap));
    const page = open(html);
    for (const id of ['part38-say']) starts(page, id);
    assert.equal(marked(page.el('part38-view').innerHTML, 'other-gap').length, 0, 'the figure answers the question above it before a button is pressed');
    RUN.gaps.forEach(([gap, name], i) => {
        page.press('part38-' + i); const svg = page.el('part38-view').innerHTML, T = scale(svg, 'time', 'x'), at = PARTS[i].at, G = scale(svg, 'gap', 'y');
        near(T(num(one(svg, 'apart'), 'x1')), at, 0.12, `${name}: the line where the runs part`); assert(page.text('part38-say').includes(`after ${at.toFixed(1)} ms`), page.text('part38-say') + ' and not ' + at.toFixed(1));
        // Up to the dashed line, the drawn first run has as many peaks as the exact one.
        const drawn = peaksOf(points(attr(one(svg, 'first-run'), 'd')).map(p => -p[1])); assert.equal(drawn, PARTS[i].peaks, `${name}: peaks of the first run in the picture`); assert.equal(page.text('part38-say'), `The two runs are 1 V apart after ${at.toFixed(1)} ms.`);
        assert.equal(page.el('part38-' + i).getAttribute('aria-pressed'), 'true');
        assert.equal(marked(svg, 'other-gap').length, 2, `${name}: lines of the other two buttons`);
        const line = points(attr(one(svg, 'gap-line'), 'd')).map(([x, y]) => [T(x), G(y)]);
        for (let ms = 1; ms < at - 0.5; ms++) { const [, y] = line.reduce((a, b) => Math.abs(b[0] - ms) < Math.abs(a[0] - ms) ? b : a); near(y, Math.log10(PARTS[i].gap(ms)), 0.35, `${name}: the gap after ${ms} ms, as a power of ten`); }
    });
    // 3,000 pairs give the averages to 0.06, 0.08 and 0.10 ms and the step to 0.04 ms. That is enough to tell 20 from 19 and 6.3 from 6.2.
    const { mean, more, middle, noisy, noise } = MEAN = MEAN || averages();
    told(page, /1 V apart after about (\d+) ms with a start of 1 mV, (\d+) ms with 1 µV and (\d+) ms with 1 nV/).forEach((ms, i) => near(ms, mean[i], 0.5, `average time until 1 V, start at ${RUN.gaps[i][1]}`));
    near(told(page, /1,000 times closer gives about ([\d.]+) ms more/)[0], more, 0.08, 'a start that is 1,000 times closer'); near(told(page, /about (\d+) times as large in each millisecond/)[0], 1000 ** (1 / more), 0.15, 'factor in a millisecond');
    told(page, /nine of ten pairs take between ([\d.]+) and ([\d.]+) ms/).forEach((ms, i) => near(ms, middle[i], 0.4, 'how much the pairs differ'));
    near(told(page, /noise of about ([\d.]+) µV on C1/)[0], noise, 0.05, 'thermal noise on C1'); near(told(page, /exactly the same start are 1 V apart after about ([\d.]+) ms/)[0], noisy, 0.4, 'two equal starts with noise');
}

// ---------- The special part ----------
function part(html) {
    const page = open(html), svg = () => page.el('neg38-view').innerHTML + page.el('neg38-chart').innerHTML; starts(page, 'neg38-say'); starts(page, 'neg38-v-val');
    for (let k = -90; k <= 90; k++) {
        const v = k / 10; page.set('neg38-v', v); const now = svg(), X = scale(now, 'volts', 'x'), Y = scale(now, 'amps', 'y'), dot = one(now, 'point'), [a1, a2] = outputs(v), say = page.text('neg38-say'), show = x => (Math.round(x * 100) / 100).toFixed(2).replace(/^-0\.00$/, '0.00').replace('-', '−') + ' V';
        near(X(num(dot, 'cx')), v, 0.02, 'the point on the curve, volts'); near(Y(num(dot, 'cy')), 1000 * current(v), 0.03, `the current at ${v} V`);
        assert.equal(marked(now, 'out-A1')[0].words, show(a1), `output of A1 at ${v} V`); assert.equal(marked(now, 'out-A2')[0].words, show(a2), `output of A2 at ${v} V`);
        const stuck = [Math.abs(a1) >= LIMIT, Math.abs(a2) >= LIMIT];
        assert(say.startsWith(stuck[0] ? 'Both op-amps are at their limits.' : stuck[1] ? 'A2 is at its limit.' : 'No op-amp is at its limit.'), `${v} V: ${say}`);
        const mW = -v * current(v) * 1000; if (mW > 0.05) assert(say.includes(`gives ${mW.toFixed(1)} mW`), `${v} V: ${say} and not ${mW.toFixed(1)}`); if (mW < -0.05) assert(say.includes(`takes ${(-mW).toFixed(1)} mW`), `${v} V: ${say}`);
    }
    const now = svg(), X = scale(now, 'volts', 'x'), Y = scale(now, 'amps', 'y'), line = points(attr(one(now, 'curve'), 'd')).map(([x, y]) => [X(x), Y(y)]);
    // The second line: what R and the coil carry off when v stands still. It has to cross the curve at the two centers.
    const v = INNER * (GIVES.in - GIVES.mid) / -(GIVES.mid + 1 / (1740 + 14)), load = one(now, 'load'), ends = [1, 2].map(k => [X(num(load, 'x' + k)), Y(num(load, 'y' + k))]), hits = marked(now, 'center').map(t => [X(num(t.tag, 'cx')), Y(num(t.tag, 'cy'))]);
    near(current(v) + v / 1754, 0, 1e-12, 'the center'); for (const [x, y] of ends) { near(y, -1000 * x / 1754, 0.03, `the line of R at ${x.toFixed(1)} V`); assert(Math.abs(x) > 5, 'the line of R is too short'); assert(Math.abs(y) <= 4.01, 'the line of R leaves the chart'); }
    assert.equal(hits.length, 2, 'the chart needs two centers'); hits.forEach(([x, y], k) => { const side = k ? 1 : -1; near(x, side * v, 0.03, 'a center, volts'); near(y, -side * 1000 * v / 1754, 0.03, 'a center, milliamperes'); });
    for (const name of ['load-name', 'curve-name']) one(now, name); assert.deepEqual(marked(now, 'center-name').map(t => value(t.words.replace(' V', ''))), [-v, v].map(x => Number(x.toFixed(2))));
    near(told(page, /cross at 0 V and at ±([\d.]+) V/)[0], v, 0.005, 'the centers in the text');
    near(told(page, /At 2,100 Ω, every swing dies out, and the dot does stand still\. The outer crossings then lie at ±([\d.]+) V/)[0], restOf(2100 + 14), 0.005, 'the outer crossings at 2,100 ohms'); assert(endOfRest(14) < 2100);
    { const [bend] = told(page, /Up to ([\d.]+) V, the curve falls/); assert(bend <= OUTER && OUTER - bend < 0.1, 'the end of the falling part'); tells(page, 'so v is the voltage v1 of the circuit', 'Below the zero line, the current flows out.', 'negative resistance'); }
    const [push, off, less] = told(page, /N pushes ([\d.]+) mA into C1 there, and R at 1,740 Ω carries off only ([\d.]+) mA\..*? brings only ([\d.]+) mA more/); near(push, -1000 * GIVES.in, 0.0005, 'slope near 0 V'); near(off, 1000 / 1740, 0.0005, 'slope of R'); near(less, -1000 * GIVES.mid, 0.0005, 'slope farther out');
    assert.equal(line.length, 6, 'five straight pieces need six points'); for (const [v, i] of line) near(i, 1000 * current(v), 0.03, `the curve at ${v} V`); [-OUTER, -INNER, INNER, OUTER].forEach((v, k) => near(line[k + 1][0], v, 0.03, 'a bend of the curve'));
    tells(page, '−0.758 mA/V', '−0.409 mA/V', '4.59 mA/V', '1.08 V', '7.55 V', '7.61 V'); near(1000 * GIVES.in, -0.758, 0.0005, ''); near(1000 * GIVES.mid, -0.409, 0.0005, ''); near(1000 * GIVES.out, 4.59, 0.005, ''); near(INNER, 1.08, 0.005, ''); near(OUTER, 7.55, 0.006, '');
}

// ---------- The coils, the table and the practice questions ----------
const COILS = [0, 14, 30, 52]; let BANDS = null;
function coils(html) {
    const page = open(html), chaos = o => !o.rest && !o.large && !o.turns;
    // end of rest, first curve without a repeat, first large loop. The last coil never gets a curve without a repeat.
    BANDS = BANDS || COILS.map(coil => { const rest = endOfRest(coil), wild = firstAt(Math.floor(rest) - (coil === 52 ? 100 : 50), 1290, -1, coil, chaos); return [rest, wild, jump(coil, { 0: 1560, 14: 1460, 30: 1400, 52: 1320 }[coil])]; });
    assert.equal(BANDS[3][1], null, 'the coil with 52 ohms does give a curve without a repeat');
    const svg = page.el('coil38-view').innerHTML, X = scale(svg, 'ohms', 'x');
    COILS.forEach((coil, i) => {
        const [rest, wild, large] = BANDS[i], edge = name => { const t = one(svg, `${name}-${coil}`); return [X(num(t, 'x')), X(num(t, 'x') + num(t, 'width'))]; };
        near(edge('rest')[0], rest, 4, `${coil} ohms in the coil: end of rest`); near(edge('loops')[1], rest, 4, `${coil} ohms: first loop`); near(edge('large')[1], large, 6, `${coil} ohms: large loop`);
        if (wild) { near(edge('wild')[1], wild, 4, `${coil} ohms: first curve without a repeat`); near(edge('wild')[0], large, 6, `${coil} ohms: end of the double scroll`); } else assert.equal(marked(svg, 'wild-' + coil).length, 0, 'a band for chaos where there is none');
    });
    const at14 = [endOfRest(14), firstAt(1866, 1850, -1, 14, o => o.turns === 2), firstAt(1848, 1838, -1, 14, o => o.turns === 4), BANDS[1][1], firstAt(1806, 1790, -1, 14, o => o.both), BANDS[1][2]].map(Math.round);
    assert.deepEqual(at14, [1911, 1858, 1843, 1838, 1799, 1438]);
    const rows = [...page.html.matchAll(/<tr>\s*<td>([^<]*)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)].map(m => [m[1], m[2]]);
    ['The dot becomes one loop', 'Two loops', 'Four loops', 'No repeat, one center', 'Double scroll', 'One large loop'].forEach((name, i) => assert(rows.some(r => r[0] === name && r[1] === comma(at14[i]) + ' Ω'), `the table has to say ${at14[i]} for "${name}"`));
    const back = firstAt(1780, 1820, 1, 14, o => !o.large, settle(1400).state); near(back, 1803, 1, 'the large loop ends on the way up'); tells(page, 'stays until about 1,800 Ω', 'at 1,976 Ω instead of 1,858 Ω'); assert.equal(firstAt(1980, 1970, -1, 0, o => o.turns === 2), 1976);
    // One turn grows by this much, and the coil with C2 alone would swing at this rate.
    { const next = circuit(1740, 14), tops = []; let s = [2.34 + 0.1, 0, 0], p = s, q = s; const v = 1740 + 14, rest = (GIVES.mid * INNER - GIVES.in * INNER) / (GIVES.mid + 1 / v); s = [rest + 0.01, rest * 14 / v, -rest / v]; p = q = s; for (let n = 0; n < 4000; n++) { const x = next(p); if (p[0] > q[0] && p[0] >= x[0]) tops.push([n, p[0] - rest]); q = p; p = x; } const grow = (tops[8][1] / tops[4][1]) ** 0.25, hertz = 4e6 / (tops[8][0] - tops[4][0]); near(grow, 1.24, 0.01, 'growth in a turn'); near(told(page, /a turn around one center takes a little longer, ([\d.]+) ms/)[0], 1000 / hertz, 0.005, 'time of a turn'); tells(page, '24% larger', '3,751 Hz'); const alone = 1 / (2 * Math.PI * Math.sqrt(COIL * C2)); near(alone, 3751, 1, ''); near(told(page, /One such swing takes ([\d.]+) ms/)[0], 1000 / alone, 0.005, 'time of a swing without R'); }
    FACTS = FACTS || facts(at14); const f = FACTS;
    { const [there, begins, ohms, lower] = told(page, /At ([\d,]+) Ω, Kennedy’s curve still goes around one center\. Ours goes around both from ([\d,]+) Ω down, which is only (\d+) Ω higher\. If C1 is 1% larger than its label says, our double scroll begins (\d+) Ω lower/); assert.equal(there, 1790); assert.equal(begins, at14[4]); assert.equal(ohms, begins - there); near(lower, f.lower, 1, 'a C1 that is 1% larger'); assert(begins - lower < there, 'then the two do not agree'); }
    { const [mH, ohms] = told(page, /Two coils in series work too\..*?Together they have ([\d.]+) mH and at most ([\d.]+) Ω\./); near(mH, 18.3, 1e-9, ''); near(ohms, 18.7, 1e-9, ''); near(f.two[0], 1885, 1, 'two coils: first loop'); near(f.two[1], 1429, 1.5, 'two coils: large loop'); assert(f.two[2], 'two coils: no double scroll at 1,740 ohms'); }
    { const [loop, ring] = told(page, /One loop at 1,900 Ω reaches ([\d.]+) V, and the large loop reaches ([\d.]+) V/); near(loop, f.loop, 0.05, 'highest v1 at 1,900 ohms'); assert.equal(ring, Number(f.ring[0].toFixed(1)), 'highest v1 of the large loop'); assert(Number(f.ring[1].toFixed(1)) > ring, 'the other bend would give the same number'); near(told(page, /double scroll stays below ([\d.]+) V/)[0], f.scroll, 0.15, 'highest v1 of the double scroll'); assert(f.scroll < 5 && f.loop > 5); }
    tells(page, 'With his value, all settings in the table stay the same.'); assert(f.loop < OUTER, 'the loops reach the outer bend'); assert.deepEqual(f.bend, [at14[5], at14[5]], 'the large loop begins somewhere else with the other bend');
    near(told(page, /each change can come about (\d+) Ω higher or lower/)[0], (f.spread[1] - f.spread[0]) / 2, 15, 'how far the parts move the end of rest'); near((f.spread[1] + f.spread[0]) / 2, at14[0], 10, 'the middle of the spread');
    near(told(page, /The four loops fill only about (\d+) Ω/)[0], at14[2] - at14[3], 0.5, 'width of the four loops'); near(told(page, /they come at 1,829 Ω in a band of about (\d+) Ω/)[0], f.three, 0.6, 'width of the three loops'); assert.equal(told(page, /In our model, the loop ends at about ([\d,]+) Ω/)[0], Math.round(back / 10) * 10, 'end of the large loop');
    const answer = (id, value) => { const t = page.asked.find(a => a.id === id); assert(t, `no question ${id}`); near(t.expected, value, 0.004 * value, id); assert(t.tolerance <= 0.05, id + ' accepts too much'); };
    answer('study-38-1-p1', 1000 * (1 / 2200 + 1 / 4700)); answer('study-38-1-p2', 7.3 * 3300 / 25300); answer('study-38-1-p3', 7 + 3 * told(page, /1,000 times closer gives about ([\d.]+) ms more/)[0]);
    assert(svg.includes('>Coil resistance<'), 'the chart of the coils does not say what is measured in ohms');
    // An op-amp that two 9 V batteries can destroy, or one without legs, must not get into the list of parts.
    const parts = rows.length && /Two op-amps in one package<\/td><td>([^<]*)</.exec(page.html); assert(parts && parts[1] === 'TL082CP or AD712JNZ', 'the list of parts names other op-amps'); tells(page, 'More than 16 V can destroy it, so never connect it to two 9 V batteries');
}
// ---------- Building it ----------
/* The voltage at which N gives exactly what a resistor to ground takes. 0 means that N is too weak to leave 0 V. Found on the full curve, so both limits are in it. */
function restOf(load, [r1, r2, r3, r4, r5, r6] = [R1, R2, R3, R4, R5, R6], limit = LIMIT) {
    const cut = v => Math.max(-limit, Math.min(limit, v)), sum = v => (v - cut(v * (1 + r2 / r3))) / r1 + (v - cut(v * (1 + r5 / r6))) / r4 + v / load;
    if (sum(1e-6) >= 0) return 0;
    let lo = 1e-6, hi = 20; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (sum(m) < 0) lo = m; else hi = m; } return lo;
}
/* Lowest and highest place of rest with the six resistors and the load at both ends of 5%. */
function corners(load, limits, loose) { const all = []; for (const limit of limits) for (let c = 0; c < 128; c++) { const f = k => c >> k & 1 ? 1.05 : 0.95; all.push(restOf(load * (loose ? f(6) : 1), [R1, R2, R3, R4, R5, R6].map((r, k) => r * f(k)), limit)); } return [Math.min(...all), Math.max(...all)]; }
/* Pins of both op-amps: Texas Instruments SLOS081O, Table 4-3 on page 5, and Analog Devices AD712, Figure 1 on page 1. */
const PINS = { 1: ['Output of A1', 'A1.out'], 2: ['Minus input of A1', 'A1.in_neg'], 3: ['Plus input of A1', 'A1.in_pos'], 4: ['Negative supply', 'Minus side of the second battery'], 5: ['Plus input of A2', 'A2.in_pos'], 6: ['Minus input of A2', 'A2.in_neg'], 7: ['Output of A2', 'A2.out'], 8: ['Positive supply', 'Plus side of the first battery'] };
let HOME = null;
function home(html) {
    const page = open(html), cell = name => { const m = new RegExp(`<tr><td>${name}</td><td>([^<]*)</td></tr>`).exec(html); assert(m, `the list of parts has no row "${name}"`); return m[1]; };
    // With the 7.3 V of practice 2, the batteries have run down.
    HOME = HOME || { at: R => restOf(R + 14), far: settle(1798), rest: [2100, 2000].map(R => corners(R + 14, [LIMIT])), alone: corners(1800, [LIMIT, 7.3], true) };
    // The knob: slider, drawing and list of parts.
    const most = num(/<input[^>]*id="chua38-r"[^>]*>/.exec(html)[0], 'max'), drawn = plain(page.el('chua38-circuit').innerHTML), list = /Potentiometer, ([\d.]+) kΩ, and one of (\d+) Ω/.exec(cell('R'));
    assert(drawn.includes(`up to ${most / 1000} kΩ`), 'the drawing shows another highest R than the slider'); assert(list && Number(list[1]) * 1000 + Number(list[2]) === most, 'the potentiometers do not reach the highest R of the slider');
    // The oscilloscope. A screen has 5 divisions to each side and 4 up and down.
    const [first, second, rest, left, small, later] = told(page, /Begin with ([\d.]+) V per division for v1 and ([\d.]+) V per division for v2\. With exact parts, the dot rests at about ([\d.]+) V or −([\d.]+) V at 2,100 Ω, and with ([\d.]+) V per division that can lie outside the screen\. For the double scroll, change v1 to ([\d.]+) V per division/);
    near(rest, HOME.at(2100), 0.05, 'the resting dot at 2,100 ohms'); assert.equal(left, rest); assert(5 * first > HOME.rest[0][1], 'with the first scale, the dot can start outside the screen'); assert(5 * small < rest, 'the smaller scale would show the dot'); assert(small === later && 5 * later > Math.max(-HOME.far.lo[0], HOME.far.hi[0]), 'the double scroll does not fit'); assert(4 * second > Math.max(-HOME.far.lo[1], HOME.far.hi[1]), 'v2 does not fit');
    // The pins. What they connect to is compared with the drawing of N, as it is on record.
    const nets = JSON.parse(read('tools/fixtures/circuit-connections.json'))['38-01#~two-op-amp-stages-at-one'].nets.split(' | ').map(n => n.split(' ')), rows = [...html.matchAll(/<tr><td>(\d)<\/td><td>([^<]*)<\/td><td>([^<]*)<\/td><\/tr>/g)];
    assert.deepEqual(rows.map(r => Number(r[1])), [1, 2, 3, 4, 5, 6, 7, 8], 'the table of the pins');
    const joined = new Map();
    for (const [, pin, name, goes] of rows) { const [is, net] = PINS[pin]; assert.equal(name, is, `pin ${pin}`); if (!net.includes('.')) { assert.equal(goes, net, `pin ${pin}`); continue; } const all = nets.find(n => n.includes(net)), parts = goes.match(/R\d/g); assert(parts.every(r => all.some(p => p.startsWith(r + '.'))), `resistors at pin ${pin}: ${goes}`); assert.equal(goes.includes('the terminal of N'), all.includes('port.a'), `the terminal at pin ${pin}`); joined.set(all, (joined.get(all) || []).concat(parts)); }
    // Pins 3 and 5 meet at the terminal, so their resistors are counted together. No resistor may be missing.
    for (const [all, parts] of joined) assert.deepEqual(parts.sort(), all.filter(p => p[0] === 'R').map(p => p.slice(0, 2)).sort(), 'a resistor is missing in the table of the pins');
    { const m = /The free ends of (R\d) and (R\d) go to ground/.exec(page.words); assert(m, 'the ground of N is missing'); assert.deepEqual(m.slice(1), nets.filter(n => n.includes('ground.gnd')).map(n => n[0].slice(0, 2)).sort()); }
    tells(page, 'The TL082CP and the AD712JNZ have the same pins.', 'with its notch up', 'Pin 1 is then at the upper left. The numbers go down the left side and up the right side.', 'Join the minus side of the first battery and the plus side of the second one. This point is the ground of the circuit.');
    assert.deepEqual(told(page, /The plus side of the first battery goes to pin (\d), and the minus side of the second one goes to pin (\d)/), [8, 4]); assert.deepEqual(told(page, /Measure from ground to pin (\d) and to pin (\d)\. You should find about 9 V and −9 V/), [8, 4]); assert(/one from pin 8 to ground, one from pin 4 to ground/.test(cell('Supply')));
    // Where the dot stands. A working N never leaves it at 0 V, and without the current of N nothing else is possible.
    const [a, b, c, d, from, to] = told(page, /it rests at about ([\d.]+) V or −([\d.]+) V with 2,100 Ω, and at about ([\d.]+) V or −([\d.]+) V with 2,000 Ω\. With parts of 5%, it can be anywhere from (\d+) V to (\d+) V on either side/);
    near(a, HOME.at(2100), 0.05, 'the dot at 2,100 ohms'); near(c, HOME.at(2000), 0.05, 'the dot at 2,000 ohms'); assert(a === b && c === d);
    const [low, high] = [HOME.rest[1][0], HOME.rest[0][1]]; assert(from > 0 && from <= low && low - from < 0.6 && to >= high && to - high < 0.6, `parts of 5% put the dot between ${low.toFixed(2)} and ${high.toFixed(2)} V`);
    for (const R of [2100, 1400]) { const m = [[-1 / R / C1, 1 / R / C1, 0], [1 / R / C2, -1 / R / C2, 1 / C2], [0, -1 / COIL, -14 / COIL]], end = mul(expo(m.map(r => r.map(x => x * 0.1))), [[5.9], [0], [0]]); near(end[0][0], 0, 1e-3, 'the dot without the current of N'); assert(GIVES.in + 1 / R < 0, 'a working N can rest at 0 V'); }
    assert.equal(told(page, /It stands in the middle, at (\d+) V\. N does not work, or channel 1 has no contact/)[0], 0); tells(page, 'It stands at one side. That is normal as long as R is large. Turn R down further.');
    // N alone with a resistor.
    const [load, middle, least, top, dead] = told(page, /Measure the voltage across the ([\d.]+) kΩ\. By our calculation, it is about ([\d.]+) V, with either sign\. With parts of 5% and older batteries, it can be anywhere from ([\d.]+) V to ([\d.]+) V\. (\d+) V means that there is a mistake in N or in its supply/);
    assert.equal(load, 1.8); assert.equal(cell('Resistor for the test of N'), '1.8 kΩ, 5%'); tells(page, 'Connect a resistor of 1.8 kΩ from its terminal to ground.'); near(middle, restOf(1800), 0.05, 'N alone with exact parts'); assert.equal(dead, 0); assert(HOME.alone[0] > 0, 'a good N can rest at 0 V');
    assert(least > 0 && least <= HOME.alone[0] && HOME.alone[0] - least < 0.6 && top >= HOME.alone[1] && top - HOME.alone[1] < 0.6, `N alone lies between ${HOME.alone.map(v => v.toFixed(2)).join(' and ')} V`);
    // With the inputs of both op-amps exchanged, both lock at their limits, against each other. A1 pulls the terminal up through R1. One exchanged op-amp alone gives 0 V on average.
    const [above] = told(page, /Above ([\d.]+) V, compare the plus and minus inputs with the table\./), locked = 7.3 * (1 / R1 / 1.05 - 1 / R4 / 0.95) / (1 / R1 / 1.05 + 1 / R4 / 0.95 + 1 / 1800 / 0.95);
    assert(above < locked, `swapped inputs give ${locked.toFixed(2)} V`); assert(above > 1.4 * middle, 'the limit for swapped inputs lies too close to a good N');
    const [from15, to15] = told(page, /Between ([\d.]+) V and ([\d.]+) V, check whether R3 and R6 are exchanged/), traded = restOf(1800, [R1, R2, R6, R4, R5, R3]); assert(from15 < traded && traded < to15 && to15 < 0.7 * middle, `exchanged R3 and R6 give ${traded.toFixed(2)} V`);
    // C1 and C2 exchanged: no swing grows at any R of the slider. Four capacitors are in the list, three of them with 100 nF.
    assert(endOfRest(14, { one: C2, two: C1 }) < 1301 && endOfRest(14) > 1800, 'exchanged capacitors circle too'); tells(page, 'The one with 10 nF belongs beside N. With the two exchanged, the dot in our model only rests.', 'Add the coil, C1 and C2, and the two potentiometers in series.', 'Put the two capacitors of 0.1 µF between its supply pins and ground.', 'Test N alone with a multimeter on DC volts.');
}
/* What the text says about the circuit beside the six settings. */
let FACTS = null;
function facts(at14) {
    const high = (R, o) => { const x = settle(R, 14, [0.1, 0, 0], 0.3, o); return Math.max(-x.lo[0], x.hi[0]); };
    const two = { l: 18.3e-3 }, wide = { outer: 7.61 }, seven = settle(1740, 18.7, [0.1, 0, 0], 0.3, two), chance = dice(5), off = t => 1 + t * (2 * chance() - 1), ends = [];
    // Each part anywhere inside its tolerance: 5% for the resistors and capacitors, 10% for the coil.
    for (let k = 0; k < 6000; k++) ends.push(endOfRest(14, { one: C1 * off(0.05), two: C2 * off(0.05), l: COIL * off(0.1), mid: 1 / (R4 * off(0.05)) - R2 * off(0.05) / (R1 * off(0.05)) / (R3 * off(0.05)) })); ends.sort((a, b) => a - b);
    let three = 0; for (let R = 1831; R >= 1827; R -= 0.25) { const o = settle(R); if (o.turns === 3 && !o.both) three += 0.25; }
    return { lower: at14[4] - firstAt(1788, 1778, -1, 14, o => o.both, [0.1, 0, 0], { c1: 1.01 * C1 }), two: [endOfRest(18.7, two), jump(18.7, 1440, two), seven.both && !seven.large],
        loop: high(1900), scroll: high(1798), ring: [high(1400), high(1400, wide)], bend: [jump(14, 1460), jump(14, 1460, wide)].map(Math.round), spread: [ends[300], ends[5700]], three };
}

const HTML = read(FILE), CHECKS = { curve, motion, runs, part, coils, home };
const PLANTED = [
    ['curve', 'C1 is ten percent smaller', 'C1 = 10e-9', 'C1 = 9e-9'], ['curve', 'the coil has no resistance', 'COIL = 14', 'COIL = 0'], ['curve', 'the inner bend is missing from the current', 'A2_GAIN = 1 + R5 / R6', 'A2_GAIN = 1 + R5 / R3'],
    ['curve', 'the names come one change too early', 'k <= MOST; k++', 'k <= 1; k++'], ['curve', 'the picture does not widen for the large loop', 'FRAMES[wide ? 1 : 0]', 'FRAMES[0]'], ['curve', 'v1 and v2 are exchanged', 'x: X(v1), y: Y(v2)', 'x: X(v2), y: Y(v1)'], ['curve', 'each setting starts from zero, so the large loop is forgotten', 'search(live.slice()', 'search(START.slice()'],
    ['motion', 'the picture runs in a hidden tab', '|| document.hidden', ''], ['motion', 'the picture runs out of view', '!seen ||', ''], ['motion', 'the picture starts although less motion is asked for', "matchMedia('(prefers-reduced-motion: reduce)').matches", "matchMedia('(prefers-reduced-motion: reduce)').media === 1"], ['motion', 'a new run remembers the old one', 'live = START.slice(); at = R; trail', 'live = [START[0] + live[0] * 1e-3, 0, 0, 2]; at = R; trail'], ['motion', 'slow motion is not slower', 'slow ? 1 : 10', 'slow ? 10 : 10'],
    ['runs', 'the second run starts at another distance', 'b = [FROM + gap, 0, 0]', 'b = [FROM + 3 * gap, 0, 0]'], ['runs', 'the runs belong to another setting', 'RUN_R = 1740', 'RUN_R = 1700'], ['runs', 'the gap has no logarithm', 'Math.log10(Math.max(top, 1e-12))', 'Math.log2(Math.max(top, 1e-12))'],
    ['runs', 'the average from pairs that start too close to each other', '20 ms with 1 nV', '19 ms with 1 nV'], ['runs', 'the step from pairs that start too close to each other', 'gives about 6.3 ms more', 'gives about 6.2 ms more'], ['runs', 'the sentence counts peaks from the time and not from the curve', ' ms.`;', ' ms. Until then, v1 of the first run has ${Math.round(apart * 3.06)} peaks.`;'], ['runs', 'the picture leaves out peaks of the first run', 'if (n % 30 === 0)', 'if (n % 300 === 0)'], ['runs', 'the noise is ten times too small', 'noise of about 0.6 µV', 'noise of about 0.06 µV'],
    ['part', 'the line of R leaves out the coil', 'LOAD = 1740 + COIL', 'LOAD = 1740'], ['part', 'the centers are at the bend', 'MIDDLE = center(1740)', 'MIDDLE = BEND'], ['part', 'N pushes harder farther out', 'brings only 0.409 mA more', 'brings only 0.809 mA more'],
    ['part', 'the output of A1 has no limit', 'a1 = clip(A1_GAIN * v)', 'a1 = A1_GAIN * v'], ['part', 'the sentence names the wrong op-amp', "? 'A2 is", "? 'A1 is"], ['part', 'the power has the wrong sign', 'watts = -v * amps(v)', 'watts = v * amps(v)'],
    ['coils', 'the bar of the 30 ohm coil is wrong', '[30, 1775, 1671,', '[30, 1775, 1721,'], ['coils', 'the table has a wrong setting', '<td>1,843 Ω</td>', '<td>1,834 Ω</td>'], ['coils', 'a practice answer is wrong', 'expected: 0.9522', 'expected: 1.083'], ['coils', 'practice 3 still uses the old step', 'expected: 25.9', 'expected: 25.6'],
    ['coils', 'the list of parts names an op-amp that breaks above 16 V', 'TL082CP or AD712JNZ</td>', 'LMC6482</td>'], ['coils', 'the time of a turn is worked out from the 2,700 peaks per second', 'a little longer, 0.33 ms', 'a little longer, 0.37 ms'], ['coils', 'the photograph is farther away than the table says', 'only 9 Ω higher', 'only 19 Ω higher'], ['coils', 'the two coils have the resistance of one', 'at most 18.7 Ω', 'at most 15 Ω'], ['coils', 'the large loop ends at another setting than in the first card', 'the loop ends at about 1,800 Ω', 'the loop ends at about 1,830 Ω'], ['coils', 'the large loop belongs to the other bend', 'the large loop reaches 8.1 V', 'the large loop reaches 8.2 V'],
    ['runs', 'the gray lines are there before the first press', 'draw(0, false);', 'draw(0, true);'], ['part', 'the crossings at 2,100 ohms are those of 1,740 ohms', 'then lie at ±5.90 V', 'then lie at ±2.34 V'], ['part', 'the curve falls only up to the first bend', 'Up to 7.5 V, the curve falls', 'Up to 1.1 V, the curve falls'], ['coils', 'the axis of the coils has no name', "'Coil resistance'", "'Coil'"],
    ['home', 'the drawing ends at 2 kilohms', "value: 'up to 2.1 kΩ'", "value: '2 kΩ'"], ['home', 'the dot starts outside the screen', 'Begin with 2 V per division for v1', 'Begin with 1 V per division for v1'], ['home', 'the double scroll gets the scale of the resting dot in half volts', 'change v1 to 1 V per division', 'change v1 to 0.5 V per division'],
    ['home', 'two inputs of A1 are exchanged', '<td>2</td><td>Minus input of A1</td>', '<td>2</td><td>Plus input of A1</td>'], ['home', 'R4 goes to the minus input', '<td>R4 and the terminal of N</td>', '<td>R5 and the terminal of N</td>'], ['home', 'the numbers of the pins go across', '<td>8</td><td>Positive supply</td>', '<td>5</td><td>Positive supply</td>'], ['home', 'the batteries are swapped', 'goes to pin 8, and the minus side of the second one goes to pin 4', 'goes to pin 4, and the minus side of the second one goes to pin 8'], ['home', 'another resistor goes to ground', 'The free ends of R3 and R6', 'The free ends of R2 and R6'],
    ['home', 'a dead N leaves the dot at one side', 'It stands in the middle, at 0 V. N does not work', 'It stands at one side. N does not work'], ['home', 'a working N leaves the dot in the middle', 'It stands at one side. That is normal', 'It stands in the middle. That is normal'], ['home', 'the dot at 2,000 ohms stands at the place for 1,740 ohms', 'about 4.3 V or −4.3 V', 'about 2.3 V or −2.3 V'], ['home', 'parts of 5% do not move the dot', 'from 2 V to 8 V on either side', 'from 4 V to 6 V on either side'],
    ['home', 'the step names both capacitors, and the list has four', 'C1 and C2, and the two potentiometers', 'both capacitors and the two potentiometers'], ['home', 'exchanged R3 and R6 are looked for at a good value', 'Between 1 V and 1.5 V', 'Between 2 V and 3 V'], ['home', 'the 100 nF belong beside N', 'The one with 10 nF belongs', 'The one with 100 nF belongs'],
    ['home', 'the limit for swapped inputs lies above what they give', 'Above 4 V, compare', 'Above 8 V, compare'], ['home', 'the limit for swapped inputs lies at a good value', 'Above 4 V, compare', 'Above 3 V, compare'],
    ['home', 'the range of N alone leaves out the tolerance of its resistors', 'anywhere from 1 V to 8 V', 'anywhere from 2 V to 3 V'], ['home', 'a good N can show 0 V', 'anywhere from 1 V to 8 V', 'anywhere from 0 V to 8 V'], ['home', 'the sign of a mistake is another voltage', '0 V means that there is a mistake', '3 V means that there is a mistake']
];
for (const check of Object.values(CHECKS)) check(HTML);
for (const [name, what, from, to] of PLANTED) {
    assert.equal(HTML.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
    assert.throws(() => CHECKS[name](HTML.replace(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
}

// ---------- In a browser ----------
const HIDES = [['the picture is too high for a phone', 'const W = 340, H = 268', 'const W = 340, H = 560'], ['the page works out far too much in each frame', 'const STEP = 1e-6', 'const STEP = 4e-9'], ['the buttons are too low for a finger', 'class="ga-step-button" id="chua38-less"', 'class="ga-step-button" style="min-height:20px;height:20px" id="chua38-less"'],
    ['the picture runs on out of view', 'seen = list[list.length - 1].isIntersecting; wake();', 'seen = true; wake();', 'the picture goes on running out of view'], ['the picture never goes on after it was out of view', 'seen = list[list.length - 1].isIntersecting; wake();', 'seen = list[list.length - 1].isIntersecting && !view.gone; if (before !== null && !seen) view.gone = true; wake();', 'the picture does not go on when it is back in view'],
    ['the lab of the part N has no room for a second line', " A.roomFor(el('neg38-lab'), el('neg38-say'),", ' void (', 'the height jumps'],
    ['the picture is drawn twice in each frame', 'waiting = true; requestAnimationFrame(tick);', 'waiting = true; requestAnimationFrame(time => { tick(time); setTimeout(() => paint(newest), 0); });', 'the picture changes more often than the screen']];
for (const [what, from] of HIDES) assert.equal(HTML.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
console.log(`PASS - lesson 38-1: ${exactPath().length} settings of the slider, six changes, three pairs of runs, 181 voltages at the special part and four coils against a solution without time steps. ${PLANTED.length} planted mistakes are noticed.`);

async function browser() {
    const { chromium } = require('playwright'), http = require('http'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    let plant = null, looked = 0, speeds = [];
    const server = http.createServer((q, a) => {
        const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        if (plant && f === path.join(ROOT, FILE)) { plant[3] = true; a.end(HTML.replace(plant[1], () => plant[2])); } else fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] });
    const visit = async (reducedMotion, act) => {
        const page = await app.newPage({ viewport: { width: 390, height: 664 }, deviceScaleFactor: 3, hasTouch: true, isMobile: true, reducedMotion, serviceWorkers: 'block' }), errors = [], heights = {}; page.on('pageerror', e => errors.push(e.message));
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-38/lesson-1`); await page.waitForSelector('#chua38-view svg'); await page.waitForTimeout(700);
            const top = id => page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'start', behavior: 'instant' }), id), text = async id => (await page.textContent('#' + id)).replace(/[\u00a0\u202f]/g, ' ').replace(/\u2060/g, '').trim();
            const seen = async (lab, where, ...what) => {
                await page.waitForTimeout(150);
                const bad = await page.evaluate(([what, lab]) => what.filter(id => { const e = document.querySelector(id), r = e.getBoundingClientRect(), box = document.getElementById(lab), free = y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return hit && box.contains(hit); }; return !r.height || r.top < 0 || r.bottom > innerHeight || !free(r.top + 1) || !free(r.bottom - 1); }), [what, lab]); assert.deepEqual(bad, [], `${where}: out of view`);
                const height = await page.evaluate(lab => document.getElementById(lab).getBoundingClientRect().height, lab); if (!(lab in heights)) heights[lab] = height; assert(Math.abs(height - heights[lab]) <= 1, `the height jumps from ${heights[lab]} to ${height}: ${where}`);
                const small = await page.evaluate(lab => [...document.querySelectorAll(`#${lab} button`)].filter(b => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && (r.height < 43.5 || r.width < 43.5 || !b.contains(document.elementFromPoint(r.left + r.width * 0.9, r.top + r.height * 0.8))); }).map(b => b.id), lab); assert.deepEqual(small, [], `${where}: covered or too small`); looked++;
            };
            const slide = (id, v) => page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
            await act({ page, top, text, seen, slide }); assert.deepEqual(errors, []);
        } finally { await page.close(); }
    };
    const tour = () => visit('no-preference', async ({ page, top, text, seen, slide }) => {
        const all = ['#chua38-view svg', '#chua38-name', '#chua38-r', '#chua38-say'];
        await top('chua38-lab'); await seen('chua38-lab', 'at the start', ...all);
        for (const [R, name] of [[2100, 'At rest'], [1880, 'One loop'], [1850, 'Two loops'], [1740, 'Never repeats'], [1400, 'One large loop']]) { await slide('chua38-r', R); await page.waitForFunction(name => document.getElementById('chua38-name').textContent.trim() === name, name, { timeout: 4000 }).catch(() => assert.fail(`the name at ${R} ohms`)); await seen('chua38-lab', `at ${R} ohms`, ...all); }
        for (const id of ['chua38-less', 'chua38-more', 'chua38-slow', 'chua38-slow', 'chua38-again', 'chua38-play', 'chua38-play']) { await page.click('#' + id); await seen('chua38-lab', 'after ' + id, ...all, '#' + id); }
        // A slow phone: one sixth of the speed of this computer.
        await slide('chua38-r', 1740); await page.waitForTimeout(600); const cdp = await page.context().newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 });
        const [drawn, frames] = await page.evaluate(() => new Promise(done => { let n = 0, frames = 0, on = true; const count = () => { frames++; if (on) requestAnimationFrame(count); }; requestAnimationFrame(count); const seen = new MutationObserver(() => { n++; }); seen.observe(document.getElementById('chua38-view'), { subtree: true, attributes: true, attributeFilter: ['d'] }); const from = performance.now(); setTimeout(() => { on = false; seen.disconnect(); done([n / (performance.now() - from) * 1000, frames / (performance.now() - from) * 1000]); }, 2000); }));
        speeds.push(drawn); assert(drawn >= 30, `on a slow processor the picture changes only ${drawn.toFixed(0)} times in a second`); assert(drawn <= frames * 1.05, `the picture changes more often than the screen: ${drawn.toFixed(0)} times in a second, with ${frames.toFixed(0)} frames`);
        // The lesson scrolls inside a box of its own, so the window itself never moves. Another lab goes to the top, and the picture has to be out of sight before anything is compared.
        const runs = lab => page.evaluate(async lab => { const view = document.getElementById('chua38-view'), d = () => [...view.querySelectorAll('path')].map(p => p.getAttribute('d')).join(), wait = () => new Promise(f => setTimeout(f, 500)); document.getElementById(lab).scrollIntoView({ block: 'start', behavior: 'instant' }); await wait(); const a = d(); await wait(); const r = view.getBoundingClientRect(); return { inView: r.bottom > 0 && r.top < innerHeight, moves: a !== d() }; }, lab);
        assert.deepEqual(await runs('neg38-lab'), { inView: false, moves: false }, 'the picture goes on running out of view'); assert.deepEqual(await runs('chua38-lab'), { inView: true, moves: true }, 'the picture does not go on when it is back in view'); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
        await top('part38-lab'); for (const i of [0, 1, 2]) { await page.click('#part38-' + i); await seen('part38-lab', 'after part38-' + i, '#part38-view svg', '#part38-' + i, '#part38-say'); }
        await top('neg38-lab'); for (const v of [-9, -5, 0, 5, 9]) { await slide('neg38-v', v); await seen('neg38-lab', `at ${v} V`, '#neg38-view svg', '#neg38-chart svg', '#neg38-v', '#neg38-say'); }
    });
    try {
        await tour(); const good = looked;
        await visit('reduce', async ({ page, top, text, slide }) => { await top('chua38-lab'); const d = () => page.evaluate(() => [...document.querySelectorAll('#chua38-view path')].map(p => p.getAttribute('d')).join()); const a = await d(); await page.waitForTimeout(500); assert.equal(await d(), a, 'the picture moves although less motion is asked for'); assert(a.length > 5000); assert.equal(await text('chua38-play'), 'Play'); await slide('chua38-r', 1850); await page.waitForTimeout(700); assert.equal(await text('chua38-name'), 'Two loops'); await page.click('#chua38-play'); await page.waitForTimeout(200); const b = await d(); await page.waitForTimeout(300); assert.notEqual(await d(), b, 'Play does not start the picture'); });
        for (const hide of HIDES) { plant = [...hide.slice(0, 3), false]; await assert.rejects(tour(), e => e.code === 'ERR_ASSERTION' && (!hide[3] || e.message.startsWith(hide[3])), `not noticed in the browser: ${hide[0]}`); assert(plant[3], 'the browser never got the changed page'); plant = null; }
        console.log(`PASS - in a window of 390 by 664, everything is in view after each of ${good} changes. With the processor slowed down six times, the picture changes ${speeds[0].toFixed(0)} times in a second. ${HIDES.length} planted mistakes are noticed.`);
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

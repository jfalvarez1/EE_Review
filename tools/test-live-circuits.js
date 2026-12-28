#!/usr/bin/env node
'use strict';
/**
 * test-live-circuits - a drawing that answers with a wrong number.
 *
 * Why this exists
 * ---------------
 * assets/live-circuit.js solves a circuit in the reader's browser and prints the
 * result into the drawing. Nobody can look at every position of every slider. So
 * this check sets each one, reads the circuit back from the finished picture, with
 * the wires, the parts, the printed values and the arrows as they are drawn, and
 * solves it a second time with exact fractions and other equations: one unknown for
 * the voltage of each node and one for the current of each part. Then it compares
 *
 *   - every number with the part, the arrow or the point that it stands next to,
 *     and its rounding (at most four digits and three decimals)
 *   - the direction of every arrow, and its size, which has to follow the current
 *   - pale wires with the wires that carry no current, a lit lamp with its current,
 *     and an open switch with its open contact
 *   - the bar of shares, which has one length for the whole voltage
 *   - the places of the parts, which must not move with a slider
 *   - the sentence for screen readers, and the results known from the lesson. It has to
 *     fit whatever the reader changed last: a number that rises must not be said to fall,
 *     and a product in it has to come out from the printed numbers
 *   - the drawn switches, which have to react to a tap like their buttons
 *
 * At the end it plants mistakes and requires that each of them is found.
 *
 *   node tools/test-live-circuits.js
 *   node tools/test-live-circuits.js --browser    every control and every drawn switch by touch, by mouse and with the
 *                                                 keyboard, in four window sizes. Needs Playwright, and BROWSER_CHANNEL=msedge or chrome.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
process.chdir(path.dirname(__dirname));
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { issues } = require('./test-diagram-geometry');
const { faults, labels } = require('./test-grid-figures');
const read = f => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');
const KIT = read('assets/live-circuit.js'), MODELS = read('assets/component-models.js');
const fileOf = lesson => `lessons/module-${lesson.split('-')[0].padStart(2, '0')}/lesson-${lesson.split('-')[1].padStart(2, '0')}.html`;
const round = (x, d) => +x.toFixed(d);

/* What the lessons say about their live circuits.
     states   how many the reader can set
     moves    the controls that may move something in the drawing
     known    values that the drawing does not print, because the lesson has not introduced the unit yet
     amps     the currents are printed in amperes, with this many decimals
     asks     what stands in the drawing in the place of the numbers that the reader has to guess
     free     the reader can try everything before any question
     go       the button below the answer, which says what to try
     facts    the results by hand, from the state s and the circuit c as it was read from the picture. V in volts,
              currents in milliamperes */
const both = (a, b) => a * b / (a + b);     // two resistances in parallel
const RED = '#ff6b6b', GRAY = '#9fb0c0';    // the two leads of a voltmeter
const LESSONS = {
    '33-1': {
        host: 'fc1-live', states: 4, start: { place: 'before', closed: true }, moves: ['place'], known: { Battery: '9', Lamp: '45' }, amps: 2, asks: ['reads ?'], go: 'Go back up and put S1 after the lamp',
        facts(s, c) {
            const mA = s.closed ? 200 : 0, reads = s.closed ? '0.20 A' : '0 A';
            for (const p of ['A1', 'S1', 'Lamp', 'A2']) c.is('the current through ' + p, Math.abs(c.through(p)), mA);
            assert.deepEqual(c.printed, [reads, reads]);
            // The way around the loop, from the plus end to the minus end.
            const [a1, s1, lamp, a2] = ['A1', 'S1', 'Lamp', 'A2'].map(n => c.drawn.parts.find(p => p.name === n).at);
            assert(a1[1] < lamp[1] && a2[1] > lamp[1] && a1[0] < lamp[0], 'A1 is before the lamp and A2 after it');
            assert.equal(s1[1] < lamp[1], s.place === 'before', 'the place of S1');
            assert(c.title.includes(s.place === 'before' ? 'A1, switch S1, a lamp and meter A2' : 'A1, a lamp, switch S1 and meter A2') && c.title.endsWith(s.closed ? 'closed.' : 'open.'), c.title);
            c.says(s.closed ? 'The loop is closed, so both meters read 0.20 A and the lamp is on.' : `There is a gap ${s.place} the lamp, so no current flows anywhere in the loop and the lamp is off.`);
        }
    },
    '33-2': {
        host: 'fc2-live', states: 16, start: { red: 'A', black: 'B' }, moves: ['red', 'black'], known: { Lamp: '45' }, amps: 2, free: true,
        facts(s, c) {
            // The heights of the lesson: the wire from the plus end is 9 V above the wire to the minus end.
            const high = { A: 9, C: 9, B: 0, D: 0 }, volts = high[s.red] - high[s.black], dots = c.drawn.dots, dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
            const spot = n => { const t = c.drawn.texts.find(q => q.text === n); return dots.slice().sort((p, q) => dist(p, [t.x, t.y]) - dist(q, [t.x, t.y]))[0]; };
            for (const n in high) c.is('the height of ' + n, c.at(spot(n)), high[n]);
            const leads = [RED, GRAY].map(color => { const list = c.drawn.wires.filter(w => w.color === color); assert.equal(list.length, 1, 'one lead in ' + color); return list[0].points; }), ends = leads.map(p => p[p.length - 1]);
            const meter = c.drawn.parts.find(p => p.letter === 'V');
            leads.forEach((p, i) => assert.deepEqual(p[0], meter.ends[i], 'the red lead starts at the plus side of the meter, the black one at the other side'));
            [s.red, s.black].forEach((n, i) => { if (dist(ends[i], spot(n)) > 0.1) assert(s.red === s.black && dist(ends[1 - i], spot(n)) < 0.1 && dots.some(d => dist(d, ends[i]) < 0.1), `the lead does not reach ${n}`); });
            c.is('the reading', c.at(ends[0]) - c.at(ends[1]), volts);
            assert.deepEqual(c.printed, ['0.20 A', String(volts).replace('-', '−') + ' V']);
            c.is('the current in the loop', c.arrow(0), 200);
            assert(c.title.endsWith(`red lead of a voltmeter is on point ${s.red} and its black lead on point ${s.black}.`), c.title);
            c.says(s.red === s.black ? `Both leads are on ${s.red}, so the meter reads 0 V.` : !volts ? `A wire joins ${s.red} and ${s.black}, so the meter reads 0 V even though 0.20 A flows in that wire.`
                : `${s.red} is 9 V ${volts > 0 ? 'above' : 'below'} ${s.black}, so with the red lead on ${s.red} the meter reads ${c.printed[1]}.`);
        }
    },
    '33-4': {
        host: 'fc4-live', states: 10, start: { r2: 2 }, go: 'Go back up and change R2',
        facts(s, c) {
            const mA = 9 / (1 + s.r2);
            c.is('current at arrow 1', c.arrow(0), mA); c.is('V1', c.across('R1'), mA); c.is('V2', c.across('R2'), mA * s.r2);
            // The three results that the lesson prints: 3 mA, 3 V and 6 V at the start, 1 mA, 1 V and 8 V in the question.
            if (s.r2 === 2) assert.deepEqual(c.printed, ['3 mA', '3 V', '6 V']);
            if (s.r2 === 8) assert.deepEqual(c.printed, ['1 mA', '1 V', '8 V']);
            c.says(`The loop carries ${c.printed[0]} with R2 at ${s.r2} kΩ, so the voltage across R1 is ${c.printed[0]} × 1 kΩ = ${c.printed[1]}.`);
        }
    },
    '33-7': {
        host: 'fc7-live', states: 4, start: { r: 10, on: false }, go: 'Go back up and set 1 kΩ',
        facts(s, c) {
            const low = s.on ? both(s.r, 2.5) : s.r, mA = 9 / (s.r + low), out = mA * low;
            c.is('the output', c.at([140, 125]), out); c.is('V1', c.across('R1'), 9 - out); c.is('V2', c.across('R2'), out);
            [mA, out / s.r, s.on ? out / 2.5 : 0, mA].forEach((I, i) => c.is(`current at arrow ${i + 1}`, c.arrow(i), I));
            assert.deepEqual(c.printed, { '10 false': ['0.45 mA', '0.45 mA', '0 mA', '4.5 V'], '1 false': ['4.5 mA', '4.5 mA', '0 mA', '4.5 V'], '10 true': ['0.75 mA', '0.15 mA', '0.6 mA', '1.5 V'], '1 true': ['5.25 mA', '3.75 mA', '1.5 mA', '3.75 V'] }[s.r + ' ' + s.on]);
            c.joins();
            assert(c.title.includes(`of ${s.r} kilohm${s.r > 1 ? 's' : ''} each`) && c.title.endsWith(s.on ? 'closed.' : 'open.'), c.title);
            c.says(s.on ? `R3 is connected, so the output is at ${c.printed[3]} instead of 4.5 V, and the battery delivers ${c.printed[0]}.` : `R1 and R2 are both ${s.r} kΩ, so the output is at 4.5 V, and the battery delivers ${c.printed[0]}.`);
        }
    },
    '33-8': {
        host: 'fc8-live', states: 4, start: { load: 5 }, asks: ['Vout = ?'], go: 'Go back up and try both loads',
        facts(s, c) {
            // The full way of the lesson, and its shorter way with the source resistance of 5 kΩ.
            const low = both(10, s.load), out = 9 * low / (10 + low);
            c.is('the shorter way', 4.5 * s.load / (5 + s.load), out);
            c.is('the output', c.at([140, 135]), out); c.is('V1', c.across('R1'), 9 - out); c.is('VL', c.across('RL'), out);
            [(9 - out) / 10, out / 10, out / s.load, (9 - out) / 10].forEach((I, i) => c.is(`current at arrow ${i + 1}`, c.arrow(i), I));
            if (s.load === 5) assert.deepEqual(c.printed, ['0.675 mA', '0.225 mA', '0.45 mA', '2.25 V']);
            c.joins();
            assert(c.title.includes(`load RL of ${s.load} kilohm${s.load > 1 ? 's' : ''} leads`), c.title);
            c.says(`The ${s.load} kΩ load takes ${c.printed[2]}, so the output is at ${c.printed[3]} instead of 4.5 V.`);
        }
    }
};

// ---------- Exact fractions ----------
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a < 0n ? -a : a; };
const frac = (n, d = 1n) => { if (d < 0n) { n = -n; d = -d; } const g = gcd(n, d) || 1n; return [n / g, d / g]; };
const plus = ([a, b], [c, d]) => frac(a * d + c * b, b * d), minus = ([a, b], [c, d]) => frac(a * d - c * b, b * d), mul = ([a, b], [c, d]) => frac(a * c, b * d), over = ([a, b], [c, d]) => frac(a * d, b * c);
const real = ([a, b]) => Number(a) / Number(b), ZERO = [0n, 1n], ONE = [1n, 1n];
const exact = text => { const [whole, part = ''] = String(text).split('.'); return frac(BigInt(whole + part), 10n ** BigInt(part.length)); };
function eliminate(rows, size) {
    for (let c = 0; c < size; c++) {
        const p = rows.findIndex((r, i) => i >= c && r[c][0] !== 0n);
        assert(p >= 0, 'the drawn circuit has no single solution');
        [rows[c], rows[p]] = [rows[p], rows[c]];
        const lead = rows[c][c];
        rows[c] = rows[c].map(v => over(v, lead));
        rows.forEach((r, i) => { if (i !== c && r[c][0] !== 0n) { const f = r[c]; rows[i] = r.map((v, k) => minus(v, mul(f, rows[c][k]))); } });
    }
    return rows.slice(0, size).map(r => r[size]);
}

// ---------- The picture, read back ----------
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const unescape = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
const textsIn = svg => [...svg.matchAll(/(<text\b[^>]*>)([^<]*)<\/text>/g)].map(m => ({ x: +attr(m[1], 'x'), y: +attr(m[1], 'y'), text: unescape(m[2]), color: attr(m[1], 'fill') }));
/* Where a symbol ends, before it is turned. The plus end of a battery is the side with the plus sign. */
const ENDS = { battery: [[0, -25], [0, 25]], ground: [[0, -10]] }, LEVEL = [[-25, 0], [25, 0]];
const PALE = '#5d6f86', LIT = '#8a6414';
function scan(svg) {
    const parts = [], rest = svg.replace(/<g class="cm-symbol cm-(\w+)" transform="([^"]*)" stroke="([^"]*)"[^>]*>([\s\S]*?)<\/g>(?:<g class="cm-label">([\s\S]*?)<\/g>)?/g, (_, key, move, color, body, label = '') => {
        const m = /^translate\(([-\d.]+) ([-\d.]+)\)(?: rotate\(([-\d.]+)\))?( scale\(-1 1\))?$/.exec(move);
        assert(m, 'cannot read the placement ' + move);
        const turn = (+m[3] || 0) * Math.PI / 180, put = ([x, y]) => { if (m[4]) x = -x; return [round(+m[1] + x * Math.cos(turn) - y * Math.sin(turn), 3), round(+m[2] + x * Math.sin(turn) + y * Math.cos(turn), 3)]; };
        if (key === 'battery') assert(textsIn(body).some(t => t.text === '+' && t.y < 0), 'a battery without a plus sign at its plus end');
        const words = textsIn(label).map(t => t.text), lines = [...body.matchAll(/<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"/g)].map(l => l.slice(1).map(Number).join());
        parts.push({ key, at: [+m[1], +m[2]], place: move, color, words, name: words[0] || key, ends: (ENDS[key] || LEVEL).map(put),
            closed: lines.includes('-12,0,12,0'), lit: body.includes(LIT), letter: key === 'meter' ? textsIn(body)[0].text : undefined });
        return '';
    });
    const wires = [...rest.matchAll(/<path d="([^"]*)" fill="none" stroke="([^"]*)"/g)].map(m => ({ color: m[2], points: m[1].split(/[ML]/).filter(s => s.trim()).map(s => s.trim().split(/\s+/).map(Number)) }));
    const dots = [...rest.matchAll(/<circle cx="([-\d.]+)" cy="([-\d.]+)" r="3.5"/g)].map(m => [+m[1], +m[2]]);
    const arrows = [...rest.matchAll(/<polygon points="([^"]*)"/g)].map(m => {
        const [tip, b, c] = m[1].trim().split(/\s+/).map(p => p.split(',').map(Number)), tail = [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
        return { at: [round((tip[0] + tail[0]) / 2, 1), round((tip[1] + tail[1]) / 2, 1)], size: Math.hypot(tip[0] - tail[0], tip[1] - tail[1]), way: [Math.sign(round(tip[0] - tail[0], 2)), Math.sign(round(tip[1] - tail[1], 2))],
            box: { x1: Math.min(tip[0], b[0], c[0]), x2: Math.max(tip[0], b[0], c[0]), y1: Math.min(tip[1], b[1], c[1]), y2: Math.max(tip[1], b[1], c[1]) } };
    });
    return { parts, wires, dots, arrows, texts: textsIn(rest) };
}

/* Solves what was read. cuts: [{ at: [x, y], way: [x, y] }], places on the wires where the current is wanted. */
const UNIT = { V: ONE, mV: [1n, 1000n], 'Ω': ONE, 'kΩ': [1000n, 1n], 'MΩ': [1000000n, 1n] };
function solve(drawn, cuts, known = {}) {
    const parent = new Map(), find = a => { if (!parent.has(a)) parent.set(a, a); while (parent.get(a) !== a) a = parent.get(a); return a; }, join = (a, b) => parent.set(find(a), find(b)), spot = p => p.map(v => round(v, 1)).join();
    const points = [...drawn.parts.flatMap(p => p.ends), ...drawn.wires.flatMap(w => [w.points[0], w.points[w.points.length - 1]]), ...drawn.dots];
    const on = (p, a, b) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0.5 && p[0] >= Math.min(a[0], b[0]) - 0.01 && p[0] <= Math.max(a[0], b[0]) + 0.01 && p[1] >= Math.min(a[1], b[1]) - 0.01 && p[1] <= Math.max(a[1], b[1]) + 0.01;
    const branches = cuts.map(() => null);
    drawn.wires.forEach((w, k) => w.points.slice(1).forEach((b, i) => {
        const a = w.points[i], along = p => (p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1]), id = `wire ${k} ${i}`;
        const here = cuts.map((c, n) => ({ ...c, n })).filter(c => on(c.at, a, b) && along(c.at) > 0 && along(c.at) < along(b)).sort((p, q) => along(p.at) - along(q.at));
        const piece = p => id + ' ' + here.filter(c => along(c.at) < along(p)).length;
        for (const p of [a, b, ...points.filter(p => on(p, a, b))]) join(spot(p), piece(p));
        here.forEach((c, j) => {
            assert.equal(branches[c.n], null, 'an arrow on two wires');
            const forward = c.way[0] * (b[0] - a[0]) + c.way[1] * (b[1] - a[1]) > 0, ends = [id + ' ' + j, id + ' ' + (j + 1)];
            branches[c.n] = { type: 'short', n: forward ? ends : ends.reverse() };
        });
    }));
    branches.forEach(b => assert(b, 'an arrow beside its wire'));
    const value = (p, units) => { for (const w of p.words) { const m = /^([\d.]+) (\S+)$/.exec(w); if (m && units.includes(m[2])) return mul(exact(m[1]), UNIT[m[2]]); } return known[p.name] ? exact(known[p.name]) : assert.fail(`${p.name} shows no value`); };
    const grounds = drawn.parts.filter(p => p.key === 'ground').map(p => spot(p.ends[0]));
    grounds.forEach(g => join(g, grounds[0]));
    for (const p of drawn.parts) {
        p.ends.forEach(e => assert(points.filter(q => spot(q) === spot(e)).length > 1 || drawn.wires.some(w => w.points.slice(1).some((b, i) => on(e, w.points[i], b))), `${p.name} is not connected`));
        const n = p.ends.map(spot);
        if (p.key === 'ground') continue;
        if (p.key === 'battery') branches.push({ of: p, type: 'V', v: value(p, ['V', 'mV']), n });
        else if (p.key === 'resistor' || p.key === 'lamp') branches.push({ of: p, type: 'R', v: value(p, ['Ω', 'kΩ', 'MΩ']), n });
        else if (p.key === 'switch_spst') branches.push({ of: p, type: p.closed ? 'short' : 'open', n });
        else if (p.key === 'meter') branches.push({ of: p, type: p.letter === 'A' ? 'short' : 'open', n });
        else assert.fail('no rule for ' + p.key);
    }
    const nodes = [...new Set(branches.flatMap(b => b.n.map(find)))], island = new Map(nodes.map(n => [n, n])), home = n => { while (island.get(n) !== n) n = island.get(n); return n; };
    for (const b of branches) if (b.type !== 'open') island.set(home(find(b.n[0])), home(find(b.n[1])));
    const zero = find(grounds[0] || branches.find(b => b.type === 'V').n[1]), bases = new Map([[home(zero), zero]]);
    for (const n of nodes) if (!bases.has(home(n))) bases.set(home(n), n);
    // One row for each part, one for each node: a base is at 0 V, and at every other node the currents add up to nothing.
    const N = nodes.length, size = N + branches.length, col = n => nodes.indexOf(find(n)), rows = [];
    branches.forEach((b, k) => {
        const r = Array(size + 1).fill(ZERO);
        if (b.type === 'open') r[N + k] = ONE;
        else { r[col(b.n[0])] = plus(r[col(b.n[0])], ONE); r[col(b.n[1])] = minus(r[col(b.n[1])], ONE); if (b.type === 'R') r[N + k] = minus(ZERO, b.v); if (b.type === 'V') r[size] = b.v; }
        rows.push(r);
    });
    nodes.forEach((n, i) => {
        const r = Array(size + 1).fill(ZERO);
        if (bases.get(home(n)) === n) r[i] = ONE;
        else branches.forEach((b, k) => { if (find(b.n[0]) === n) r[N + k] = plus(r[N + k], ONE); if (find(b.n[1]) === n) r[N + k] = minus(r[N + k], ONE); });
        rows.push(r);
    });
    const x = eliminate(rows, size), level = n => home(find(n)) === home(zero) ? real(x[col(n)]) : null;
    const part = name => { const k = branches.findIndex(b => b.of && b.of.name === name); assert(k >= 0, 'the picture has no ' + name); return k; };
    return { cuts: cuts.map((_, k) => real(x[N + k])), at: p => level(spot(p)), same: (p, q) => find(spot(p)) === find(spot(q)), through: name => real(x[N + part(name)]),
        across: name => { const [a, b] = branches[part(name)].n.map(level); return a === null || b === null ? null : a - b; } };
}

/* A printed number has to be the rounded value, with no more digits than needed and no fewer than allowed. */
function rounded(text, value, unit, where, zeros) {
    const m = /^(−?)(\d+)(?:\.(\d+))? (\S+)$/.exec(text);
    assert(m && m[4] === unit, `${where}: "${text}" is not a number of ${unit}`);
    const shown = (m[1] ? -1 : 1) * +(m[2] + '.' + (m[3] || '0')), decimals = (m[3] || '').length, digits = (m[2] + (m[3] || '')).replace(/^0+/, '').length;
    assert(Math.abs(shown - value) <= 0.5 * 10 ** -decimals + 1e-9, `${where}: ${text} is printed, but it is ${value} ${unit}`);
    assert(digits <= 4 && decimals <= 3, `${where}: ${text} has too many digits`);
    assert(Math.abs(shown - value) < 1e-9 || digits === 4 || decimals === 3 || decimals === zeros, `${where}: ${text} is rounded too much`);
    if (!zeros) assert(!/\.\d*0$/.test(text.split(' ')[0]), `${where}: ${text} ends in a zero`);
}

// ---------- One lesson ----------
const plain = x => JSON.parse(JSON.stringify(x)), spaced = s => s.replace(/\u00a0/g, ' ');
/* A sentence that speaks of a change has to fit every step that ends in this state. a and b are two states with their
   printed numbers and their sentence. */
const DOWN = /\b(falls?|drops?|lowers?|sinks?|decreases?|reduces?|goes down)\b/, UP = /\b(rises?|raises?|increases?|grows?|goes up)\b/;
function change(a, b, where) {
    const verb = DOWN.exec(b.words) || UP.exec(b.words);
    if (!verb) return;
    const after = b.words.slice(verb.index), told = /from (−?[\d.]+ \S+?) to (−?[\d.]+ \S+?)[ ,.]/.exec(after), k = b.printed.findIndex(t => told ? t === told[2] : after.includes(t));
    assert(k >= 0, `${where}: "${b.words}" speaks of a change in a number that the drawing does not show`);
    const [old, now] = [a, b].map(s => parseFloat(s.printed[k].replace('−', '-')));
    assert(old === now ? false : (now < old) === DOWN.test(verb[0]), `${where}: from ${a.name} the number goes from ${a.printed[k]} to ${b.printed[k]}, but the sentence says "${b.words}"`);
    if (told) assert.equal(told[1], a.printed[k], `${where}: "${b.words}" after ${a.name}`);
}
/* Runs the script of a lesson and catches what it hands to LiveCircuit.mount(). */
function open(html, kit) {
    const { context } = createLessonContext(html), mounted = [];
    vm.runInContext(MODELS, context);
    vm.runInContext(kit, context);
    const mount = context.LiveCircuit.mount;
    context.LiveCircuit.mount = (host, live) => { mounted.push({ host, live }); return mount(host, live); };
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    return { context, mounted };
}
/* The letters of a label as large as assets/styles.css draws them. */
const grown = svg => svg.replace(/<g class="cm-label">[\s\S]*?<\/g>/g, g => g.replace(/font-size="[\d.]+"/g, 'font-size="14"'));

function inspect(lesson, { html = read(fileOf(lesson)), kit = KIT } = {}) {
    const want = LESSONS[lesson], { context, mounted } = open(html, kit), L = context.LiveCircuit, count = { numbers: 0, arrows: 0 };
    assert.equal(mounted.length, 1, lesson + ': one live circuit');
    const { host, live } = mounted[0];
    assert.equal(host, want.host, lesson);
    assert.deepEqual(plain(live.start), want.start, lesson + ': the start');
    assert.equal(live.go && spaced(live.go), want.go, lesson + ': the button below the answer');
    for (const c of live.controls) {
        assert(!c.part || c.button, `${lesson}: ${c.part} belongs to a control without a button`);
        assert(c.label || c.button, `${lesson}: the control ${c.key} has no name`);
        if (c.step) { const n = (live.start[c.key] - c.min) / c.step; assert(live.start[c.key] >= c.min && live.start[c.key] <= c.max && Math.abs(n - Math.round(n)) < 1e-9, `${lesson}: the slider ${c.key} does not start on a step`); }
    }
    const all = plain(L.states(live)), arrowsSeen = [];
    assert.equal(all.length, want.states, lesson + ': number of states');
    assert.equal(new Set(all.map(s => JSON.stringify(s))).size, all.length, lesson + ': a state twice');
    assert(all.some(s => JSON.stringify(s) === JSON.stringify(want.start)), lesson + ': the start is one of the states');
    const moves = want.moves || [], places = new Map(), said = [], results = [];
    for (const s of all) {
        const where = lesson + ' ' + JSON.stringify(s), { spec, words, bar } = L.picture(live, s), svg = context.ComponentModels.diagram(spec), drawn = scan(svg), d = live.circuit(s, false);
        const wrong = [...issues({ spec, svg: grown(svg) }).map(f => f.type + ' ' + f.message), ...faults(grown(svg)), ...(bar ? faults(bar) : [])];
        assert.deepEqual(wrong, [], where);
        // Where each number stands, and what it is about.
        const find = (x, y) => { const t = drawn.texts.find(q => q.x === x && q.y === y); assert(t, `${where}: nothing is written at ${x}, ${y}`); return t; };
        const near = (t, list) => list.map(e => ({ e, d: Math.hypot(e.at[0] - t.x, e.at[1] - t.y) })).sort((a, b) => a.d - b.d)[0].e;
        const cuts = (d.arrows || []).map(a => ({ at: [a.x, a.y], way: { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[a.dir] }));
        const c = solve(drawn, cuts, want.known), printed = [], unit = want.amps ? 'A' : 'mA', scale = want.amps ? 1 : 1000, isLead = w => [RED, GRAY].includes(w.color);
        const legs = drawn.wires.flatMap((w, k) => w.points.slice(1).map((b, i) => ({ k, a: w.points[i], b })));
        (d.arrows || []).forEach((a, i) => {
            const amps = c.cuts[i], arrow = drawn.arrows.find(q => Math.hypot(q.at[0] - a.x, q.at[1] - a.y) < 0.3);
            assert.equal(!!arrow, Math.abs(amps) > 1e-9, `${where}: an arrow stands where a current flows, and nowhere else`);
            if (arrow) {
                assert.deepEqual(arrow.way.map(v => v + 0), cuts[i].way.map(v => v * Math.sign(amps) + 0), `${where}: arrow ${i + 1} points the wrong way`);
                arrowsSeen.push([Math.abs(amps), arrow.size]); count.arrows++;
                for (const t of labels(grown(svg))) assert(t.x1 > arrow.box.x2 || t.x2 < arrow.box.x1 || t.y1 > arrow.box.y2 - 0.5 || t.y2 < arrow.box.y1 + 0.5, `${where}: arrow ${i + 1} lies on "${t.s}"`);
                for (const p of drawn.parts) for (const e of p.ends) assert(e[0] <= arrow.box.x1 + 0.01 || e[0] >= arrow.box.x2 - 0.01 || e[1] <= arrow.box.y1 || e[1] >= arrow.box.y2, `${where}: arrow ${i + 1} reaches into ${p.name}`);
            }
            if (!a.text) return;
            const t = find(a.text[0], a.text[1]);
            if (drawn.arrows.length) assert(arrow ? near(t, drawn.arrows) === arrow && Math.hypot(t.x - a.x, t.y - a.y) < 40 : true, `${where}: ${t.text} stands next to another arrow`);
            rounded(t.text, Math.abs(amps) * scale, unit, where, amps ? want.amps : 0);
            printed.push(t.text); count.numbers++;
        });
        assert.equal(drawn.arrows.length, c.cuts.filter(a => Math.abs(a) > 1e-9).length, where + ': number of arrows');
        for (const o of d.numbers || []) {
            const t = find(o.x, o.y), text = t.text.slice((o.before || '').length);
            assert(t.text.startsWith(o.before || ''), where);
            if (o.across || o.through) assert.equal(near(t, drawn.parts).name, o.across || o.through, `${where}: ${t.text} stands next to another part`);
            if (o.across) rounded(text, near(t, drawn.parts).letter === 'V' ? c.across(o.across) : Math.abs(c.across(o.across)), 'V', where);
            else if (o.through) rounded(text, Math.abs(c.through(o.through)) * scale, unit, where, Math.abs(c.through(o.through)) > 1e-9 ? want.amps : 0);
            else {
                // The voltage of a point stands beside a wire that belongs to this point.
                const mark = labels(grown(svg)).find(q => q.s === t.text), away = ({ a, b }) => Math.hypot(Math.max(0, Math.min(a[0], b[0]) - mark.x2, mark.x1 - Math.max(a[0], b[0])), Math.max(0, Math.min(a[1], b[1]) - mark.y2, mark.y1 - Math.max(a[1], b[1])));
                const [closest] = legs.map(leg => ({ leg, d: away(leg) })).sort((p, q) => p.d - q.d);
                assert(closest.d < 14 && c.same(closest.leg.a, o.at), `${where}: ${t.text} stands beside another wire`);
                rounded(text, c.at(o.at), 'V', where);
            }
            printed.push(text); count.numbers++;
        }
        // Pale means that no current flows there. A cut in each stretch of a wire, from one junction to the next, tells.
        // The stretch that ends at a ground symbol keeps its color, because the symbol only marks the 0 V.
        const ground = drawn.parts.filter(p => p.key === 'ground').map(p => p.ends[0].join());
        const knots = [...drawn.dots, ...drawn.parts.flatMap(p => p.ends), ...drawn.wires.flatMap(w => [w.points[0], w.points[w.points.length - 1]])];
        const middles = legs.flatMap(({ k, a, b }) => {
            const long = Math.hypot(b[0] - a[0], b[1] - a[1]), way = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], along = p => (p[0] - a[0]) * way[0] + (p[1] - a[1]) * way[1];
            const stops = [0, ...knots.filter(p => Math.abs((p[0] - a[0]) * way[1] - (p[1] - a[1]) * way[0]) < 0.1 && along(p) > 0.1 && along(p) < long - 0.1).map(along).sort((p, q) => p - q), long];
            return stops.slice(1).flatMap((to, i) => { const from = stops[i], half = from + (to - from) * 0.47, tip = d => [a[0] + way[0] * d, a[1] + way[1] * d].map(v => round(v, 3)).join(); return to - from < 0.2 || ground.includes(tip(from)) || ground.includes(tip(to)) ? [] : [{ k, at: [a[0] + way[0] * half, a[1] + way[1] * half], way }]; });
        });
        const flows = solve(drawn, middles, want.known).cuts;
        middles.forEach(({ k, at }, i) => { const w = drawn.wires[k]; assert.equal(w.color === PALE || isLead(w), Math.abs(flows[i]) < 1e-9, `${where}: the wire at ${at.map(v => round(v, 0))} is ${w.color} and carries ${flows[i]} A`); });
        // Two wires cross only at a dot, where they join.
        legs.forEach((p, i) => legs.slice(i + 1).forEach(q => {
            const [flat, tall] = p.a[1] === p.b[1] ? [p, q] : [q, p];
            if (flat.a[1] !== flat.b[1] || tall.a[0] !== tall.b[0]) return;
            const x = tall.a[0], y = flat.a[1], between = (v, a, b) => v > Math.min(a, b) + 0.1 && v < Math.max(a, b) - 0.1;
            assert(!(between(x, flat.a[0], flat.b[0]) && between(y, tall.a[1], tall.b[1])) || drawn.dots.some(d => d[0] === x && d[1] === y), `${where}: two wires cross at ${x}, ${y}`);
        }));
        // A drawn switch reacts to a tap, and each part that a control names is there once.
        assert.equal(live.controls.filter(q => q.part).map(q => q.part).sort().join(), drawn.parts.filter(p => p.key === 'switch_spst').map(p => p.name).sort().join(), where + ': the switches that a tap reaches');
        for (const p of drawn.parts) {
            if (['battery', 'ground'].includes(p.key) || p.letter === 'V') continue;
            const amps = Math.abs(c.through(p.name));
            assert.equal(p.color === PALE, amps < 1e-9, `${where}: ${p.name} is ${p.color} and carries ${amps} A`);
            if (p.key === 'lamp') assert.equal(p.lit, amps > 1e-9, `${where}: the lamp is ${p.lit ? 'lit' : 'dark'} at ${amps} A`);
        }
        if (bar) {
            const pieces = [...bar.matchAll(/<rect x="([\d.]+)"[^>]*? width="([\d.]+)"[^>]*data-mark="share"/g)].map(m => [+m[1], +m[2]]), volts = live.share.map(n => Math.abs(c.across(n))), sum = volts.reduce((a, b) => a + b);
            assert.equal(pieces.length, volts.length, where + ': pieces of the bar');
            pieces.forEach(([x, w], i) => { assert(Math.abs(w - 290 * volts[i] / sum) < 0.02, `${where}: the bar gives ${live.share[i]} ${w} of 290`); assert(Math.abs(x - 10 - pieces.slice(0, i).reduce((a, p) => a + p[1], 0)) < 0.03, where + ': the bar has a gap'); });
            assert(Math.abs(sum - 9) < 1e-9, `${where}: the bar stands for ${sum} V`);
            const shown = textsIn(bar).map(t => t.text);
            live.share.forEach((n, i) => { const t = shown.find(q => q.startsWith(n + ': ')); assert(t, `${where}: the bar does not name ${n}`); rounded(t.slice(n.length + 2), volts[i], 'V', where); });
            assert(Math.abs(live.share.reduce((a, n) => a + parseFloat(shown.find(q => q.startsWith(n + ': ')).slice(n.length + 2)), 0) - 9) < 1e-9, `${where}: the printed shares do not add up to 9 V`);
        }
        // Only a control that is meant to move something does so.
        const rest = JSON.stringify(Object.entries(s).filter(([k]) => moves.includes(k))), layout = JSON.stringify([drawn.parts.map(p => p.place), drawn.wires.map(w => w.points), drawn.texts.map(t => [t.x, t.y])]);
        if (!places.has(rest)) places.set(rest, layout);
        assert.equal(layout, places.get(rest), where + ': something moves');
        assert(/^[A-Z][^.]*(?:\d\.\d[^.]*)*\.$/.test(words), `${where}: one sentence, but it says "${words}"`);
        assert(!/undefined|NaN|\d{5}|\.\d{4}/.test(words), where + ': ' + words);
        said.push({ name: JSON.stringify(s), state: s, words: spaced(words), printed });
        for (const [all, a, , b, , sum] of spaced(words).matchAll(/([\d.]+) (mA|A) × ([\d.]+) (kΩ|Ω) = ([\d.]+) V/g)) assert(Math.abs(a * b - sum) < 1e-9, `${where}: ${all} does not come out`);
        results.push(() => want.facts(s, { arrow: i => c.cuts[i] * 1000, across: n => c.across(n), at: p => c.at(p), through: n => c.through(n) * 1000, printed, drawn, title: spec.title,
            joins: () => { const [all, ...branches] = printed.filter(t => t.endsWith('mA')).map(parseFloat); assert(Math.abs(all - branches.reduce((a, b) => a + b)) < 1e-9, `${where}: ${branches.join(' and ')} do not add up to ${all}`); },
            is: (what, got, value) => assert(Math.abs(got - value) < 1e-9, `${where}: ${what} is ${got} instead of ${value}`), says: text => assert.equal(spaced(words), text, where) }));
    }
    for (const a of said) for (const b of said) if (a !== b) change(a, b, lesson + ' ' + b.name);
    results.forEach(f => f());
    // The size of an arrow follows the current, on one scale for the whole lesson.
    arrowsSeen.sort((a, b) => a[0] - b[0]);
    const step = ([a, s], [b, t]) => (t - s) / (b - a), [low, high] = [arrowsSeen[0], arrowsSeen[arrowsSeen.length - 1]];
    for (const a of arrowsSeen) if (high[0] - low[0] > 1e-9 && a[0] - low[0] > 1e-9) assert(step(low, high) > 0 && Math.abs(step(low, a) / step(low, high) - 1) < 0.02, `${lesson}: an arrow of ${a[1]} for ${a[0]} A does not follow the scale`);
    assert(high[0] <= live.full * 1.0001, `${lesson}: ${high[0]} A is more than the largest arrow stands for`);
    // Before the question is answered, a number that the reader has to guess is a question mark.
    const early = L.picture(live, live.start, true).spec, late = L.picture(live, live.start).spec, shown = scan(context.ComponentModels.diagram(early)).texts.map(t => t.text);
    assert.deepEqual(shown.filter(t => t.includes('?')), want.asks || [], lesson + ': the open question in the picture');
    assert.deepEqual([early.width, early.height, plain(early.wires)], [late.width, late.height, plain(late.wires)], lesson + ': the drawing changes with the answer');
    // What the drawing shows from the start, a screen reader says from the start.
    if (live.wait && !want.asks) for (const t of said.find(q => q.name === JSON.stringify(want.start)).printed) assert(/^0 /.test(t) || early.title.includes(t), `${lesson}: the description at the start does not say ${t}`);
    if (want.asks) assert(!early.title.includes('?') && early.texts.length <= late.texts.length, lesson);
    const card = html.slice(html.indexOf(`id="${host}"`)).split('<div class="card">')[0];
    if (want.free) assert(!live.wait && /<details>/.test(card), lesson + ': the explanation is missing below the drawing');
    else {
        assert.equal(live.wait, `Pick an answer below to unlock the ${live.controls.some(c => c.step) ? 'slider' : moves.length ? 'switch' : 'buttons'}.`, lesson + ': the words for a reader who has not answered yet');
        assert(/<div class="checkpoint" data-kind="predict"[\s\S]*<div class="cp-then">/.test(card), lesson + ': no question below the drawing, or nothing to try after it');
    }
    return { said, count: { states: all.length, ...count } };
}

/* The buttons and sliders of the page: each writes its value into the drawing. said holds the sentence of each state as
   inspect() found it. */
function operate(lesson, said, { html = read(fileOf(lesson)), kit = KIT } = {}) {
    const { context, mounted } = open(html, kit), { host, live } = mounted[0], L = context.LiveCircuit;
    const [frame] = context.document.getElementById(host).children, [view, side] = frame.children, [, bars, say] = side.children;
    const shows = (state, what) => {
        const { spec, words } = L.picture(live, state);
        assert.equal(view.innerHTML, context.ComponentModels.diagram({ ...spec, title: spec.title + ' ' + words }), `${lesson}: ${what} does not redraw the circuit`);
        assert.equal(say.textContent, words, `${lesson}: ${what} does not change the sentence`);
    };
    assert.equal(say.getAttribute('aria-live'), 'polite', lesson + ': a screen reader is not told about a change');
    shows(live.start, 'the start');
    // From every state to every other one. The sentence belongs to the new state, whatever the old one was.
    const now = { ...live.start }, click = e => e._listeners.get('click').forEach(f => f());
    const set = state => live.controls.forEach((c, i) => {
        const row = bars.children[i], v = state[c.key];
        if (now[c.key] === v) return;
        now[c.key] = v;
        if (c.step) { row.children[2].value = String(v); row.children[2]._listeners.get('input').forEach(f => f()); }
        else click(row.children[c.button ? 0 : c.choices.findIndex(q => q[0] === v) + 1]);
    });
    for (const a of said) for (const b of said) if (a !== b) { set(a.state); set(b.state); assert.equal(spaced(say.textContent), b.words, `${lesson}: the sentence after a change from ${a.name} to ${b.name}`); shows(b.state, 'a change from ' + a.name); }
    set(live.start);
    live.controls.forEach((c, i) => {
        const row = bars.children[i], state = { ...live.start };
        if (c.step) {
            const input = row.children[2], fire = v => { input.value = v; input._listeners.get('input').forEach(f => f()); };
            assert.deepEqual(['type', 'min', 'max', 'step', 'value'].map(k => input.getAttribute(k)), ['range', c.min, c.max, c.step, live.start[c.key]].map(String), lesson + ': the slider');
            assert.equal(row.children[0].getAttribute('for'), input.id, lesson + ': the slider has no name');
            for (const v of [c.max, c.min, live.start[c.key]]) { fire(String(v)); shows({ ...state, [c.key]: v }, `${c.key} = ${v}`); assert.equal(input.getAttribute('aria-valuetext'), row.children[1].textContent); assert.equal(row.children[1].textContent, `${v} ${c.unit}`); }
        } else if (c.button) for (const v of [!live.start[c.key], live.start[c.key]]) { row.children[0]._listeners.get('click').forEach(f => f()); shows({ ...state, [c.key]: v }, 'the button ' + c.key); assert.equal(row.children[0].textContent, c.button(v)); }
        else [...c.choices.keys(), c.choices.findIndex(q => q[0] === live.start[c.key])].forEach(n => { row.children[n + 1]._listeners.get('click').forEach(f => f()); shows({ ...state, [c.key]: c.choices[n][0] }, `the choice ${c.key}`); assert.equal(row.children[n + 1].getAttribute('aria-pressed'), 'true'); });
    });
}

/* The solver by itself: a current source, a part of the circuit that hangs in the air, and questions without an answer. */
function solver(kit = KIT) {
    const box = {};
    vm.runInNewContext(kit, box);
    const L = box.LiveCircuit, near = (a, b) => assert(Math.abs(a - b) < 1e-9, `${a} instead of ${b}`);
    const r = L.operate([{ type: 'I', v: 0.002, n: ['0', 'a'] }, { type: 'R', v: 1000, n: ['a', 'b'] }, { type: 'short', n: ['b', 'c'] }, { type: 'R', v: 500, n: ['c', '0'] }, { type: 'R', v: 1000, n: ['c', '0'] }], '0');
    near(r.volts('a'), 2 + 0.002 * 1000 / 3); near(r.volts('c'), 0.002 * 1000 / 3); near(r.amps[1], 0.002); near(r.amps[2], 0.002); near(r.amps[3], 0.004 / 3); near(r.amps[4], 0.002 / 3);
    const air = L.operate([{ type: 'V', v: 9, n: ['p', '0'] }, { type: 'open', n: ['p', 'x'] }, { type: 'R', v: 1000, n: ['x', 'y'] }, { type: 'open', n: ['y', '0'] }], '0');
    assert.deepEqual([air.volts('p'), air.volts('x'), air.volts('y')], [9, null, null]); near(air.amps[2], 0);
    assert.throws(() => L.operate([{ type: 'I', v: 0.001, n: ['0', 'a'] }], '0'), /way back/);
    assert.throws(() => L.operate([{ type: 'V', v: 9, n: ['a', '0'] }, { type: 'short', n: ['a', '0'] }], '0'), /no single solution/);
    assert.deepEqual([0.1 + 0.2, 9 / 11, 12.3456, 1000, -0.0004, -2.5].map(L.number), ['0.3', '0.818', '12.35', '1000', '0', '−2.5']);
    // A value that is not there must not turn into "0".
    for (const x of [null, undefined, NaN, Infinity]) assert.throws(() => L.number(x), /no number to print/, 'prints a missing value as ' + (() => { try { return L.number(x); } catch { return ''; } })());
}

// ---------- Planted mistakes ----------
const swap = (from, to) => text => { assert.equal(text.split(from).length, 2, 'the planted mistake no longer fits: ' + from); return text.replace(from, () => to); };
function plant() {
    const kit = (what, lesson, from, to, reason) => [what, lesson, { kit: swap(from, to)(KIT) }, reason], page = (what, lesson, from, to, reason) => [what, lesson, { html: swap(from, to)(read(fileOf(lesson))) }, reason];
    const list = [
        kit('a resistor 10% off its label', '33-4', "resistor: p => ['R', printed(p, OHMS)]", "resistor: p => ['R', printed(p, OHMS) * 1.1]"),
        kit('a battery the wrong way around', '33-4', "battery: p => ['V', p.volts || printed(", "battery: p => ['V', p.volts || -printed("),
        kit('amperes printed as milliamperes', '33-4', "number(a * 1000) + ' mA'", "number(a) + ' mA'"),
        kit('five digits', '33-4', '.toPrecision(4)).toFixed(3)', '.toPrecision(5)).toFixed(4)'),
        kit('a number rounded to one decimal', '33-4', '.toFixed(3)', '.toFixed(1)'),
        kit('arrows of one size', '33-4', '1.1 * Math.min(1, Math.abs(amps) / live.full)', '1.1'),
        kit('an arrow that does not turn with the current', '33-4', 'dir: amps > 0 ? a.dir : turned[a.dir]', 'dir: turned[a.dir]'),
        kit('live wires drawn pale', '33-4', "idle(a) ? PALE : ''", "idle(a) ? '' : PALE"),
        kit('a bar that is stretched to its largest share', '33-4', 'wide * v / all', 'wide * v / Math.max(...volts)'),
        page('the voltages of R1 and R2 exchanged', '33-4', "{ x: 160, y: 80, across: 'R1' }, { x: 216, y: 120, across: 'R2', anchor: 'end' }", "{ x: 160, y: 80, across: 'R2' }, { x: 216, y: 120, across: 'R1', anchor: 'end' }"),
        page('R1 of 10 kΩ', '33-4', "label: 'R1', value: '1 kΩ', labelPos: 'top' },\n                { key: 'resistor', x: 235, y: 115", "label: 'R1', value: '10 kΩ', labelPos: 'top' },\n                { key: 'resistor', x: 235, y: 115"),
        page('a wire that ends before R2', '33-4', '[[185,50],[235,50],[235,90]]', '[[185,50],[235,50],[235,80]]'),
        page('a wire around R2', '33-4', '[[235,140],[235,185],[55,185],[55,140]] ],\n            arrows', '[[235,140],[235,185],[55,185],[55,140]], [[235,90],[290,90],[290,140],[235,140]] ],\n            arrows'),
        page('an arrow against the current', '33-4', 'x: 95, y: 50, dir: \'E\', text: [95,30]', 'x: 95, y: 50, dir: \'W\', text: [95,30]'),
        page('an arrow beside its wire', '33-4', 'x: 95, y: 50, dir: \'E\'', 'x: 95, y: 56, dir: \'E\''),
        page('a part that moves with the slider', '33-4', "x: 235, y: 115, rotate: 90, label: 'R2'", "x: 235, y: 115+(s.r2>8?5:0), rotate: 90, label: 'R2'"),
        page('a slider that starts between two steps', '33-4', 'min: 1, max: 10, step: 1', 'min: 1, max: 10, step: 0.3'),
        page('a sentence with the voltage of the other resistor', '33-4', "v1=LiveCircuit.number(r.across('R1'))", "v1=LiveCircuit.number(r.across('R2'))"),
        page('a number on top of a wire', '33-4', '{ x: 160, y: 80, across', '{ x: 160, y: 54, across'),
        page('no question below the drawing', '33-4', 'data-kind="predict"', 'data-kind="choose"'),
        kit('an open switch that lets current through', '33-1', "[p.pressed ? 'short' : 'open']", "['short']"),
        kit('a lamp that stays lit', '33-1', "p.key === 'lamp' && !idle(r.parts[k])", "p.key === 'lamp'"),
        page('a closed switch that is drawn open', '33-1', 'pressed: s.closed', 'pressed: false'),
        page('A2 with the reading of A1', '33-1', "through: 'A2'", "through: 'A1'"),
        page('the answer in the drawing before the question', '33-1', 'ask: waiting', 'ask: false'),
        page('the switch on the wrong side of the lamp', '33-1', "s.place==='before'", "s.place==='after'"),
        kit('a reading without its minus sign', '33-2', "say.volts(volts), SHARES", "say.volts(Math.abs(volts)), SHARES"),
        page('the red lead in the other socket', '33-2', "'#ff6b6b','#9fb0c0'", "'#9fb0c0','#ff6b6b'"),
        page('two leads that cross', '33-2', '250-over', 'over'),
        page('points B and C exchanged', '33-2', 'C:[225,50], B:[225,200]', 'B:[225,50], C:[225,200]'),
        kit('a branch without current that is not pale', '33-7', "idle(r.parts[k]) && p.key !== 'battery'", 'false'),
        page('a wire that is half without current', '33-7', '[258,225],[140,225]], [[140,225],[45,225]', '[258,225],[45,225]'),
        page('the output voltage beside the wire of R3', '33-7', 'x: 149, y: 115, anchor', 'x: 266, y: 135, anchor'),
        page('R3 around its switch', '33-7', '[[140,125],[183,125]]', '[[140,125],[183,125]], [[183,125],[183,100],[233,100],[233,125]]'),
        page('branch currents that do not add up', '33-8', '[1,5,10,40]', '[2,5,10,40]'),
        page('the output voltage before the question', '33-8', 'ask: waiting', 'ask: false'),
        page('a drawing that changes its size with the answer', '33-8', 'width: 334', 'width: waiting?334:350'),
        page('a product that does not come out', '33-4', '×\\u00a01\\u00a0kΩ', '×\\u00a01.1\\u00a0kΩ'),
        page('a sentence that says "falls" while the number rises', '33-7', 'the output is at ${V}\\u00a0V instead of 4.5\\u00a0V,', 'the output falls from 4.5\\u00a0V to ${V}\\u00a0V,', /but the sentence says/),
        page('a sentence that says "lowers" while the number rises', '33-8', ', so the output is at ${LiveCircuit.number(r.at(140,135))}\\u00a0V instead of 4.5\\u00a0V.', ' and lowers the output to ${LiveCircuit.number(r.at(140,135))}\\u00a0V.', /but the sentence says/),
        kit('a sentence one change behind', '33-7', 'say.textContent = waiting ? live.wait : words;', 'say.textContent = waiting ? live.wait : say.late || words; say.late = words;', /the sentence after a change/),
        kit('a drawing one change behind', '33-8', 'if (!waiting) state[key] = value; show();', 'show(); if (!waiting) state[key] = value;', /the sentence after a change/),
        page('no arrow back to the battery', '33-7', ", { x: 92, y: 225, dir: 'W' }", '', /current at arrow 4/),
        page('an arrow back to the battery that points away from it', '33-8', "{ x: 92, y: 235, dir: 'W' }", "{ x: 92, y: 235, dir: 'E' }", /current at arrow 4/),
        page('a drawn switch that belongs to no button', '33-1', "part: 'S1', ", '', /the switches that a tap reaches/),
        page('a part that is not in the drawing', '33-7', "part: 'S1', ", "part: 'S2', ", /the switches that a tap reaches/),
        page('a button below the answer without the task', '33-4', "go: 'Go back up and change R2',", '', /the button below the answer/),
        page('a description without the numbers of the drawing', '33-4', '${waiting?\' The current is 3 mA. The voltage is 3 V across R1 and 6 V across R2.\':\'\'}', '', /the description at the start/)
    ];
    for (const [what, lesson, change, reason] of list) {
        let found = null;
        try { operate(lesson, inspect(lesson, change).said, change); } catch (e) { found = e; }
        assert(found, `planted and not found: ${what} in ${lesson}`);
        if (reason) assert.match(found.message, reason, `found for another reason: ${what} in ${lesson}`);
        if (process.argv.includes('--list')) console.log(`${lesson}, ${what}: ${String(found.message).split('\n')[0].slice(0, 150)}`);
    }
    let zero = null;
    try { solver(swap("if (!Number.isFinite(x)) throw Error('no number to print');", 'x = +x;')(KIT)); } catch (e) { zero = e; }
    assert.match(String(zero), /prints a missing value as 0/, 'planted and not found: a missing value printed as 0');
    return list.length + 1;
}

// ---------- On the page ----------
/* One lesson in one window, by touch in a small one and by mouse in a large one. Returns how many states it set. */
async function visit(app, address, lesson, [width, height]) {
    const touch = width < 600, where = `${lesson} at ${width} by ${height}`, [m, l] = lesson.split('-'), free = LESSONS[lesson].free;
    const { context, mounted } = open(read(fileOf(lesson)), KIT), { live } = mounted[0], state = { ...live.start };
    const page = await (await app.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: touch })).newPage(), errors = [];
    let touched = 0;
    try {
        page.on('pageerror', e => errors.push(e.message));
        await page.goto(`${address}/index.html#module-${m}/lesson-${l}`);
        const frame = page.locator('.lc'), question = page.locator('.checkpoint').first(), rest = () => page.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
        const at = async (x, y) => { await (touch ? page.touchscreen.tap(x, y) : page.mouse.click(x, y)); await page.waitForTimeout(60); await rest(); };
        const hit = async e => { await e.scrollIntoViewIfNeeded(); const b = await e.boundingBox(); await at(b.x + b.width / 2, b.y + b.height / 2); };
        const phone = touch && await page.context().newCDPSession(page);
        /* A slide of the finger, or of the mouse with its button down. The finger rests before it lifts. */
        const slide = async (x, y, to) => {
            if (touch) {
                const send = (type, ...p) => phone.send('Input.dispatchTouchEvent', { type, touchPoints: p.map(x => ({ x, y })) });
                await send('touchStart', x);
                for (let i = 1; i <= 8; i++) { await send('touchMove', x + (to - x) * i / 8); await page.waitForTimeout(15); }
                await page.waitForTimeout(100);
                await send('touchEnd');
            } else { await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.move(to, y, { steps: 8 }); await page.mouse.up(); }
            await page.waitForTimeout(60); await rest();
        };
        /* A quick flick: the finger is still moving when it lifts. The browser works out the speed from the times, so
           each event gets its own. */
        const flick = async (x, y, dx, dy, steps, ms) => {
            const all = [], send = (type, ...p) => { all.push(phone.send('Input.dispatchTouchEvent', { type, touchPoints: p, timestamp: t / 1000 })); };
            let t = Date.now();
            send('touchStart', { x, y });
            for (let i = 1; i <= steps; i++) { await page.waitForTimeout(ms); t += ms; send('touchMove', { x: x + dx * i / steps, y: y + dy * i / steps }); }
            t++;
            send('touchEnd');
            await Promise.all(all);
        };
        const scrolled = () => page.evaluate(() => document.querySelector('.lc').getBoundingClientRect().top);
        /* Where the symbol of a part stands on the screen. */
        const symbol = async name => {
            const p = await page.evaluate(name => { const e = [...document.querySelectorAll('.lc .cm-symbol')].filter(q => q.nextElementSibling && q.nextElementSibling.matches('.cm-label') && q.nextElementSibling.textContent.replace(/\u2060/g, '').startsWith(name)), m = e.length === 1 && e[0].getScreenCTM(); return m && [m.e, m.f]; }, name);
            assert(p, `${where}: the drawing has no ${name}`);
            return p;
        };
        const cursor = async ([x, y]) => { await page.mouse.move(x - 3, y); await page.mouse.move(x, y); return page.evaluate(([x, y]) => getComputedStyle(document.elementFromPoint(x, y)).cursor, [x, y]); };
        const toFrame = async () => { await page.evaluate(() => { document.activeElement.blur(); document.querySelector('.lc').scrollIntoView({ block: 'start' }); }); await rest(); };
        const clean = s => s.replace(/\u2060/g, '').replace(/[\u00a0\u202f]/g, ' ');
        await frame.waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(250);
        /* The drawing, the bar, the controls and the sentence inside the window, below the header and on nothing else. */
        const look = () => page.evaluate(() => {
            const f = document.querySelector('.lc'), box = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, out = [], plain = s => s.replace(/\u2060/g, '').replace(/[\u00a0\u202f]/g, ' ');
            const top = Math.max(0, ...[...document.querySelectorAll('header, .topbar, .app-header')].filter(e => ['fixed', 'sticky'].includes(getComputedStyle(e).position)).map(e => e.getBoundingClientRect().bottom).filter(b => b < 120));
            const seen = [...f.querySelectorAll('svg text'), ...f.querySelectorAll('.lc-row, .lc-say')];
            for (const e of seen) { const [a, b, c, d] = box(e), what = e.textContent.slice(0, 30); if (a < 0 || c > innerWidth || b < top || d > innerHeight) out.push(`"${what}" is outside the window: ${[a, b, c, d].map(Math.round)}`); const over = document.elementFromPoint((a + c) / 2, (b + d) / 2); if (over && !f.contains(over)) out.push(`"${what}" is covered`); }
            const texts = [...f.querySelectorAll('svg text')].map(e => ({ s: e.textContent, b: box(e), px: parseFloat(getComputedStyle(e).fontSize) * e.getScreenCTM().a }));
            // assets/schematic-normalize.js moves crowded labels apart. A number has to stay at its own wire or part.
            const numbers = f.querySelectorAll('.circuit-diagram > text');
            if (!numbers.length) out.push('the drawing has no numbers');
            for (const e of numbers) { const p = new DOMPoint(+e.getAttribute('x'), +e.getAttribute('y')), [a, b] = [e, e.parentNode].map(q => p.matrixTransform(q.getScreenCTM())), far = Math.hypot(a.x - b.x, a.y - b.y); if (far > 4) out.push(`"${e.textContent}" stands ${Math.round(far)} px beside its place`); }
            texts.forEach((t, i) => { if (t.px < 11.95) out.push(`"${t.s}" is ${t.px.toFixed(1)} px high`); texts.slice(i + 1).forEach(u => { if (Math.min(t.b[2], u.b[2]) - Math.max(t.b[0], u.b[0]) > 1 && Math.min(t.b[3], u.b[3]) - Math.max(t.b[1], u.b[1]) > 3) out.push(`"${t.s}" lies on "${u.s}"`); }); });
            const targets = [...f.querySelectorAll('button, input')].map(e => ({ e, b: box(e) }));
            targets.forEach(({ e, b: [a, b, c, d] }, i) => {
                if (d - b < 40 || c - a < 40) out.push(`a target of ${Math.round(c - a)} by ${Math.round(d - b)} px`);
                if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.textContent}" is wider than its button`);
                targets.slice(i + 1).forEach(({ b: [p, q, r, s] }) => { if (Math.min(c, r) > Math.max(a, p) + 0.5 && Math.min(d, s) > Math.max(b, q) + 0.5) out.push('two controls lie on each other'); });
            });
            // A row with a name and its buttons takes one line.
            for (const e of f.querySelectorAll('.lc-row[role="group"]')) if (new Set([...e.querySelectorAll('button')].map(b => Math.round(box(b)[1]))).size > 1 || box(e.firstChild)[3] - box(e.firstChild)[1] > 30) out.push(`"${e.textContent}" takes more than one line`);
            if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
            const [x, y] = box(f);
            return { out, height: Math.round(f.getBoundingClientRect().height), top: Math.round(y), places: [...f.querySelectorAll('.cm-symbol')].map(e => { const m = e.getScreenCTM(); return [m.e - x, m.f - y].map(Math.round).join(); }), words: plain(f.querySelector('.lc-say').textContent),
                texts: [...f.querySelectorAll('.lc-view text')].map(e => plain(e.textContent)), values: [...f.querySelectorAll('input')].map(e => e.value) };
        });
        await toFrame();
        const before = await look();
        assert.deepEqual(before.out, [], where + ', before anything is touched');
        if (free) assert.equal(await frame.locator('[aria-disabled="true"]').count(), 0, where + ': a control is locked');
        else {
            assert.equal(before.words, live.wait, where);
            const locked = frame.locator('input, button');
            assert.equal(await frame.locator('[aria-disabled="true"]').count(), await locked.count(), where + ': a control is not marked as locked');
            /* A finger, the mouse or a key on a locked control: nothing changes in the circuit, and the question comes into view with the focus on it. */
            const led = async what => {
                const now = await look(), found = await page.evaluate(() => {
                    const q = document.querySelector('.checkpoint'), inside = e => { const r = e.getBoundingClientRect(), over = document.elementFromPoint(r.left + 20, r.top + r.height / 2); return r.top >= 0 && r.bottom <= innerHeight && e.closest('.checkpoint').contains(over); };
                    return { focus: q.contains(document.activeElement), view: [q.querySelector('.cp-q'), ...q.querySelectorAll('.cp-options li')].every(inside), marked: parseFloat(getComputedStyle(q).outlineWidth) >= 2 };
                });
                assert.deepEqual([now.texts, now.values, now.words], [before.texts, before.values, before.words], `${where}, ${what}: a locked control changes the circuit`);
                assert.deepEqual(found, { focus: true, view: true, marked: true }, `${where}, ${what}: it does not lead to the question`);
                await page.evaluate(() => document.querySelector('.checkpoint').classList.remove('lc-asked'));
            };
            for (let i = 0; i < await locked.count(); i++) {
                const e = locked.nth(i), slider = await e.evaluate(n => n.type === 'range');
                await toFrame();
                const b = await e.boundingBox();
                const tap = () => at(b.x + b.width * (slider ? 0.8 : 0.5), b.y + b.height / 2);
                await tap();
                await led(`a ${touch ? 'finger' : 'click'} on locked control ${i + 1}`);
                await toFrame();
                await tap(); await tap();
                assert(!await question.evaluate(q => q.classList.contains('cp-done')), `${where}, two quick taps on locked control ${i + 1}: the second one answers the question`);
                await page.waitForTimeout(500);
                for (const key of slider ? ['ArrowRight', 'End'] : ['Space', 'Enter']) { await toFrame(); await e.focus(); await page.keyboard.press(key); await rest(); await led(`the key ${key} on locked control ${i + 1}`); }
            }
            // Many readers slide at once. The mouse is released beside the frame, so that no click follows.
            for (const [i, c] of live.controls.entries()) {
                await toFrame();
                const [f, b] = [await frame.boundingBox(), await frame.locator('.lc-row').nth(i).locator(c.step ? 'input' : 'button').first().boundingBox()];
                await slide(b.x + 30, b.y + b.height / 2, touch ? b.x + 150 : f.x + f.width + 20);
                await led('a slide on ' + c.key);
                await page.waitForTimeout(500);
            }
            for (const { part } of live.controls.filter(c => c.part)) {
                await toFrame();
                const p = await symbol(part);
                if (!touch) assert.equal(await cursor(p), 'pointer', `${where}: the cursor on the locked ${part}`);
                await at(...p);
                await led(`a ${touch ? 'finger' : 'click'} on the drawn ${part}`);
            }
            const answer = question.locator('.cp-options li').first(), done = () => question.evaluate(q => q.classList.contains('cp-done'));
            await page.waitForTimeout(500);
            if (touch) {
                await toFrame();
                const b = await frame.locator('.lc-row').last().locator('input, button').first().boundingBox(), x = b.x + 50, y = b.y + b.height / 2;
                // A slide upward scrolls the page, as it does everywhere else.
                const from = await scrolled();
                await flick(x, y, 4, -150, 10, 12);
                await page.waitForTimeout(900);
                assert(from - await scrolled() > 100, where + ': a slide upward from a locked control does not scroll the page');
                assert(!await question.evaluate(q => q.classList.contains('lc-asked')), where + ': a slide upward leads to the question');
                // After a quick slide sideways, the browser must not swallow the tap on the answer.
                await toFrame();
                await flick(x, y, 250, 0, 3, 4);
                await page.waitForTimeout(900);
                await led('a quick slide');
                await hit(answer);
                assert(await done(), where + ': the tap after a quick slide is lost');
            } else await hit(answer);
            // The answer unlocks the controls, and a button leads back to the drawing.
            assert.equal(await frame.locator('[aria-disabled="true"]').count(), 0, where + ': the controls stay locked');
            const go = await question.evaluate(q => { const e = q.querySelector('.lc-go'), r = e.getBoundingClientRect(); return { words: e.textContent, after: e.previousElementSibling.matches('.cp-then'), lines: Math.round((r.height - 20) / 20), fits: e.scrollWidth <= e.clientWidth + 1 && r.right <= q.getBoundingClientRect().right }; });
            assert(go.after, where + ': the button does not stand directly below the task');
            assert(go.fits && go.lines <= 1, `${where}: the button below the task takes more than one line`);
            assert.equal(clean(go.words), LESSONS[lesson].go, where);
            await hit(question.locator('.lc-go'));
            await page.waitForTimeout(400);
            assert(await page.evaluate(() => document.activeElement.matches('.lc input, .lc button')), where + ': the button does not lead to the first control');
        }
        const first = await look(), moves = LESSONS[lesson].moves || [];
        assert.deepEqual(first.places, before.places, where + ': a part moves with the answer');
        const agree = async what => {
            const now = await look(), { spec, words } = context.LiveCircuit.picture(live, state);
            assert.deepEqual(now.out, [], `${where}, ${what}`);
            assert.equal(now.words, clean(words), `${where}, ${what}`);
            for (const t of spec.texts) assert(now.texts.includes(t.text), `${where}, ${what}: the drawing does not show ${t.text}`);
            assert.deepEqual([now.top, now.height], [first.top, first.height], `${where}, ${what}: the frame moves or changes its height`);
            if (moves.every(k => state[k] === live.start[k])) assert.deepEqual(now.places, first.places, `${where}, ${what}: a part moves`);
            touched++;
        };
        await agree('the start');
        for (const [i, c] of live.controls.entries()) {
            const row = frame.locator('.lc-row').nth(i), buttons = row.locator('button');
            if (c.step) {
                const input = row.locator('input'), b = await input.boundingBox(), knob = await page.evaluate(() => innerWidth <= 760 ? 26 : 16);
                for (const part of [1, 0.75, 0.5, 0.25, 0]) {
                    const want = c.min + Math.round((c.max - c.min) * part / c.step) * c.step;
                    await at(b.x + knob / 2 + (b.width - knob) * (want - c.min) / (c.max - c.min), b.y + b.height / 2);
                    state[c.key] = Number(await input.inputValue());
                    assert(Math.abs(state[c.key] - want) <= c.step + 1e-9, `${where}: a touch at ${want} sets ${state[c.key]}`);
                    await agree(`${c.key} = ${state[c.key]}`);
                }
                await input.focus();
                for (const [key, want] of [['End', c.max], ['Home', c.min], ['ArrowRight', c.min + c.step]]) { await page.keyboard.press(key); await rest(); state[c.key] = Number(await input.inputValue()); assert(Math.abs(state[c.key] - want) < 1e-9, `${where}: the key ${key} sets ${state[c.key]}`); await agree('the key ' + key); }
                assert.equal(clean(await input.getAttribute('aria-valuetext')), `${state[c.key]} ${c.unit}`);
            } else if (c.button) {
                for (let n = 0; n < 2; n++) { await hit(buttons); state[c.key] = !state[c.key]; await agree(`the button ${c.key}`); }
                await buttons.focus(); await page.keyboard.press('Space'); await rest(); state[c.key] = !state[c.key]; await agree('the space bar');
                // The symbol works like the button, in the middle and in the corners of an area of 44 by 44 pixels.
                for (const [dx, dy] of [[0, 0], [21, 21], [-21, -21], [21, -21], [-21, 21], [0, 0]]) { const [x, y] = await symbol(c.part); await at(x + dx, y + dy); state[c.key] = !state[c.key]; await agree(`a tap on ${c.part}, ${dx} and ${dy} beside its middle`); }
                const battery = await page.evaluate(() => { const m = document.querySelector('.lc .cm-battery').getScreenCTM(); return [m.e, m.f]; });
                await at(...battery); await agree('a tap on the battery');
                if (!touch) { assert.equal(await cursor(await symbol(c.part)), 'pointer', `${where}: the cursor on ${c.part}`); assert.notEqual(await cursor(battery), 'pointer', where + ': the cursor on the battery'); }
                // With the drawing at the lower edge of the window, a tap on the symbol brings the whole answer into view.
                await page.evaluate(name => {
                    const e = [...document.querySelectorAll('.lc .cm-symbol')].find(q => q.nextElementSibling.textContent.replace(/\u2060/g, '').startsWith(name));
                    let box = e.parentNode.parentNode;
                    while (box !== document.documentElement && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentNode;
                    box.scrollTop += e.getBoundingClientRect().bottom - innerHeight + 70;
                }, c.part);
                await rest();
                await at(...await symbol(c.part)); await page.waitForTimeout(400); state[c.key] = !state[c.key];
                const low = await look();
                assert.deepEqual(low.out, [], `${where}: a tap on ${c.part} at the lower edge of the window`);
                assert.equal(low.words, clean(context.LiveCircuit.picture(live, state).words), where);
                await toFrame();
                await agree('the same after a scroll');
            } else {
                const list = [...c.choices.entries()];
                for (const [n, [value]] of [...list, ...list.slice().reverse()]) {
                    await hit(buttons.nth(n)); state[c.key] = value; await agree(`${c.key} = ${value}`);
                    // The chosen one looks different from the others.
                    const looks = await buttons.evaluateAll(all => all.map(e => getComputedStyle(e).backgroundColor));
                    assert(looks.every((s, k) => (s === looks[n]) === (k === n)), `${where}: the chosen ${c.key} cannot be told from the others`);
                }
                await buttons.nth(1).focus(); await page.keyboard.press('Enter'); await rest(); state[c.key] = list[1][1][0]; await agree('the Enter key');
            }
        }
        // With two controls, every pair.
        if (live.controls.length > 1) for (const s of context.LiveCircuit.states(live)) {
            for (const [i, c] of live.controls.entries()) if (state[c.key] !== s[c.key]) { await hit(frame.locator('.lc-row').nth(i).locator('button').nth(c.button ? 0 : c.choices.findIndex(q => q[0] === s[c.key]))); state[c.key] = s[c.key]; }
            await agree(JSON.stringify(s));
        }
        assert.deepEqual(errors, [], where);
        return { touched, line: `  ${where}: ${touched} states, the frame is ${first.height} px high and begins at ${first.top} px` };
    } finally { await page.context().close(); }
}

async function browser() {
    const { chromium } = require('playwright'), http = require('http'), root = path.resolve('.'), served = new Map();
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => {
        const name = decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'), f = path.join(root, name);
        if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        a.end(served.get(name.slice(1)) || fs.readFileSync(f));
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), address = `http://127.0.0.1:${server.address().port}`, SMALL = [390, 664];
    let touched = 0;
    const kit = 'assets/live-circuit.js', css = 'assets/styles.css';
    const list = [
        ['a locked slider that does not react to a finger', '33-4', kit, "bars.addEventListener('click', () => { if (waiting) lead(); });", '', /does not lead to the question/],
        ['a locked slider that ignores the keys', '33-4', kit, 'if (waiting && /^(Arrow|Page|Home|End|Enter| )/.test(e.key)) { e.preventDefault(); lead(); }', 'if (waiting) e.preventDefault();', /does not lead to the question/],
        ['a locked switch that works', '33-1', kit, 'if (!waiting) state[key] = value;', 'state[key] = value;', /a locked control changes the circuit/],
        ['a question that comes into view without the focus', '33-7', kit, 'words.focus({ preventScroll: true });', '', /does not lead to the question/],
        ['a question that gets the focus outside the window', '33-7', kit, "question.scrollIntoView({ block: 'nearest' });", '', /does not lead to the question/],
        ['a second quick tap that answers the question', '33-1', kit, "question.addEventListener('click', early, true);", '', /the second one answers the question/],
        ['controls that stay locked after the answer', '33-8', kit, "waiting = false;\n            question", 'question', /the controls stay locked/],
        ['a button that does not lead back to the drawing', '33-8', kit, "frame.scrollIntoView({ block: 'start' });", '', /is outside the window/],
        ['a frame that changes its height', '33-2', kit, "art().roomFor(frame, say, ", '(() => {})(frame, say, ', /the frame moves or changes its height/],
        ['a slider 30 px high', '33-4', css, 'height: 44px; margin: 0; padding: 19px 0;', 'height: 30px; margin: 0; padding: 12px 0;', /a target of \d+ by 30 px/],
        ['a sentence below the window', '33-7', css, '.lc { display: grid; gap: 6px 32px;', '.lc { display: grid; gap: 190px 32px;', /is outside the window/],
        ['a choice that looks like the others', '33-8', css, '[aria-pressed="true"] { background: var(--accent);', '[aria-pressed="true"] {', /cannot be told from the others/],
        ['letters that are too small', '33-2', 'assets/schematic-normalize.js', '(svg.dataset.figureStyle ? 13 : 12)/pixels', '9/pixels', /px high/],
        ['numbers without room, which are moved away', '33-7', kit, 'texts.push({ x: o.x, y: o.y,', 'texts.push({ x: 100, y: 100,', /px beside its place/],
        ['labels that lie on each other', '33-7', 'assets/schematic-normalize.js', 'const labels = [], boxes = [], moving = [];', "for (const e of svg.querySelectorAll('.cm-label text')) e.setAttribute('y', 100);\n        return;", / lies on /],
        ['a drawn switch that ignores a tap', '33-1', kit, 'change(c.key, !state[c.key]);\n', '\n', /a tap on S1, 0 and 0/],
        ['a drawn switch with a small tap area', '33-7', kit, 'q.x <= Math.max(28, 30 * m.a) && q.y <= 28', 'q.x <= 18 && q.y <= 18', /a tap on S1, 21 and 21/],
        ['a drawn switch that also reacts beside its symbol', '33-1', kit, 'q.x <= Math.max(28, 30 * m.a) && q.y <= 28', 'q.x <= 200 && q.y <= 200', /a tap on the battery/],
        ['a locked drawn switch without an effect', '33-1', kit, 'if (waiting) { lead(); return; }', 'if (waiting) return;', /on the drawn S1: it does not lead to the question/],
        ['a tap on the symbol whose answer is below the window', '33-1', kit, "frame.scrollIntoView({ block: 'nearest' });", '', /is outside the window/],
        ['a locked slider that does not react to a slide', '33-4', kit, '{ asked = true; lead(); }', '{ asked = true; }', /a slide on r2: it does not lead to the question/],
        ['a locked slider that does not react to a slide of the mouse', '33-4', kit, '{ asked = true; lead(); }', '{ asked = true; }', /a slide on r2: it does not lead to the question/, [1280, 800]],
        ['a quick slide that swallows the next tap', '33-4', kit, ' && sideways(e.touches[0])) e.preventDefault();', ' && sideways(e.touches[0])) e;', /the tap after a quick slide is lost/],
        ['the same on a row of buttons', '33-8', kit, ' && sideways(e.touches[0])) e.preventDefault();', ' && sideways(e.touches[0])) e;', /the tap after a quick slide is lost/],
        ['a locked control that stops the page from scrolling', '33-4', kit, ' && sideways(e.touches[0])) e.preventDefault();', ') e.preventDefault();', /does not scroll the page/],
        ['a drawn switch without a pointer', '33-7', kit, "under(e) ? 'pointer' : ''", "''", /the cursor on the locked S1/, [1280, 800]],
        ['a button far below its task', '33-8', kit, "question.querySelector('.cp-then').after(go);", 'question.appendChild(go);', /does not stand directly below the task/],
        ['a button with too long a name', '33-7', kit, "'ga-step-button lc-go', live.go", "'ga-step-button lc-go', live.go + ' whether the output stays where it was'", /takes more than one line/]
    ];
    try {
        for (const size of [SMALL, [390, 844], [1043, 800], [1280, 800]]) for (const lesson of Object.keys(LESSONS)) { const got = await visit(app, address, lesson, size); touched += got.touched; console.log(got.line); }
        for (const [what, lesson, file, from, to, reason, size = SMALL] of list) {
            served.set(file, swap(from, to)(read(file)));
            let found = null;
            try { await visit(app, address, lesson, size); } catch (e) { found = e; }
            assert(found, `planted and not found in the browser: ${what} in ${lesson}`);
            assert.match(found.message + JSON.stringify(found.actual), reason, `found for another reason: ${what} in ${lesson}`);
            if (process.argv.includes('--list')) console.log(`${lesson}, ${what}: ${String(found.message).split('\n')[0].slice(0, 170)}`);
            served.clear();
        }
    } finally { await app.close(); server.close(); }
    return { touched, planted: list.length };
}

if (require.main === module) (async () => {
    solver();
    // Every lesson with a live circuit is in the list above, and every page loads the file.
    const users = fs.readdirSync('lessons').filter(d => /^module-\d+$/.test(d)).flatMap(d => fs.readdirSync(path.join('lessons', d)).filter(f => /LiveCircuit\.mount\(/.test(read(path.join('lessons', d, f)))).map(f => `${+d.slice(7)}-${+/\d+/.exec(f)[0]}`));
    assert.deepEqual(users.sort(), Object.keys(LESSONS).sort(), 'lessons with a live circuit');
    for (const [file, what] of [['index.html', /assets\/live-circuit\.js\?v=/], ['tools/build-standalone.js', /'assets\/live-circuit\.js'/], ['tools/validate-schematics.js', /'live-circuit\.js'/], ['tools/solve-dc.js', /require\('\.\.\/assets\/live-circuit\.js'\)/], ['assets/styles.css', /\.lc \.cm-label text \{ font-size: 14px;/]]) assert(what.test(read(file)), `${file} does not name live-circuit.js or its styles`);
    const total = { states: 0, numbers: 0, arrows: 0 };
    for (const lesson of Object.keys(LESSONS)) { const { said, count } = inspect(lesson); for (const k in total) total[k] += count[k]; operate(lesson, said); }
    const planted = plant(), page = process.argv.includes('--browser') && await browser();
    console.log(`PASS - live circuits in ${users.length} lesson(s): ${total.states} states read from the picture and solved again with fractions, ${total.numbers} printed numbers and ${total.arrows} arrows agree. ${planted} planted mistakes are all found.` + (page ? ` In the browser ${page.touched} states were set by touch, mouse and keyboard, with the answer in view, and ${page.planted} planted mistakes are all found.` : ' The browser part needs --browser.'));
})().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
module.exports = { inspect, scan, solve, LESSONS };

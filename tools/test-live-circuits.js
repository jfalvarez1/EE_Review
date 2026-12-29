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
 *   - the drawn switches and transistors, which have to react to a tap like their buttons
 *   - the broad line below everything that carries a current, and its color above the limit of a part
 *   - the current ramp of a coil and the scale of a bar, against the values worked out here by hand
 *   - the solver for one frequency, against the formulas of an RC divider and of a ghost voltage
 *
 * At the end it plants mistakes and requires that each of them is found.
 *
 *   node tools/test-live-circuits.js
 *   node tools/test-live-circuits.js --browser    every control and every drawn switch by touch, by mouse and with the
 *                                                 keyboard, in four window sizes. Needs Playwright, and BROWSER_CHANNEL=msedge or chrome.
 */
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
process.chdir(path.dirname(__dirname));
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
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
     later    how many numbers appear only with the answer
     go       the button below the answer, which says what to try
     from     the state that this button sets first
     printsAs the units of the currents and voltages in the drawing, with the digits and decimals at most
     coil     the current in the coil by hand, as a fraction
     bias     the currents into the − input and the + input of the op-amp
     unlocks  what an answer sets free
     loop     the states in which a turning motor brakes through its own switches
     signs    the words at a part that carries too much
     has      states that the text of the lesson speaks of
     ramp     the corners of the coil current, and gauge the amount that a bar stands for
     facts    the results by hand, from the state s and the circuit c as it was read from the picture. V in volts,
              currents in milliamperes */
const both = (a, b) => a * b / (a + b);     // two resistances in parallel
const RED = '#ff6b6b', GRAY = '#9fb0c0';    // the two leads of a voltmeter
const LESSONS = {
    '33-1': {
        host: 'fc1-live', states: 4, start: { place: 'before', closed: true }, moves: ['place'], known: { Battery: '9', Lamp: '45' }, amps: 2, asks: ['reads ? A'], go: 'Go back up and put S1 after the lamp',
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
        host: 'fc8-live', states: 4, start: { load: 5 }, asks: ['Vout = ? V'], later: 3, go: 'Go back up and try both loads',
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
const names = (s, keys) => keys.filter(k => s[k]).map(k => k.toUpperCase()), PERIOD = 10 / 3, ON = PERIOD * 7 / 12;
/* The most decimals that leave no more than so many digits. */
const text = (x, digits, decimals) => {
    for (let d = decimals; d >= 0; d--) { const s = String(Math.round(Math.abs(x) * 10 ** d + 1e-9) / 10 ** d); if (s.replace(/^0?\.?0*|\./g, '').length <= digits) return (x < 0 && s !== '0' ? '−' : '') + s; }
    return String(Math.round(x / 100) * 100).replace(/^(\d)(\d{3})$/, '$1,$2');
};
Object.assign(LESSONS, {
    '7-6': {
        host: 'hb-live', states: 16, start: { q1: false, q2: false, q3: false, q4: false }, free: true, way: true, limit: 100, spin: 'motor', go: 'Go back up and turn on Q2', from: { q1: true, q2: false, q3: false, q4: true },
        // Each transistor has 10 mΩ when it is on. The motor takes the 5 A of the lesson: 24 V / 5 A = 4.8 Ω, less the two transistors.
        known: { Q1: '0.01', Q2: '0.01', Q3: '0.01', Q4: '0.01', motor: '4.78' }, printsAs: { amps: ['A', 1, 3, 2], volts: ['V', 1, 3, 2] },
        // The motor is short-circuited when both its ends are at the supply, or both at ground, and the other switches are off.
        loop: s => s.q1 === s.q3 && s.q2 === s.q4 && s.q1 !== s.q2,
        signs: s => [s.q1 && s.q2, s.q3 && s.q4].filter(Boolean).map(() => 'short'),
        facts(s, c) {
            const on = names(s, ['q1', 'q2', 'q3', 'q4']), left = s.q1 && s.q2, right = s.q3 && s.q4;
            // A leg that shorts the supply holds its middle at 12 V, behind 5 mΩ.
            const M = left && right ? 0 : left ? (s.q4 ? 1 : s.q3 ? -1 : 0) * 12 / 4.795 : right ? (s.q1 ? 1 : s.q2 ? -1 : 0) * 12 / 4.795 : s.q1 && s.q4 ? 5 : s.q2 && s.q3 ? -5 : 0;
            const shorts = 24 / 0.02 * ((left ? 1 : 0) + (right ? 1 : 0)), supply = shorts + Math.abs(M) * (left || right ? 0.5 : 1);
            c.is('the motor', c.through('motor'), M * 1000); c.is('the supply', c.arrow(0), supply * 1000);
            const all = text(supply, 3, 2) + ' A', motor = text(Math.abs(M), 3, 2) + ' A';
            assert.deepEqual(c.printed, [all, this.loop(s) ? 'brakes' : motor]);
            if (left !== right) assert.equal(all, '1,200 A');
            assert(c.title.endsWith(on.length ? on.join(', ') + (on.length > 1 ? ' are on.' : ' is on.') : 'All four are off.'), c.title);
            c.says(left && right ? 'Both legs short the supply, so 2,400 A flows past the motor and none through it.'
                : left || right ? `${left ? 'Q1 and Q2' : 'Q3 and Q4'} short the supply, so 1,200 A flows from it, and the motor gets ${M ? 'only 2.5 A' : 'nothing'}.`
                : M ? `${M > 0 ? 'Q1 and Q4' : 'Q3 and Q2'} are on, so 5 A flows through the motor from ${M > 0 ? 'left to right' : 'right to left'}.`
                : on.length === 2 ? `${on.join(' and ')} join the two ends of the motor, so a motor that still turns drives a current through them and brakes.`
                : `${on.length ? 'Only ' + on[0] + ' is on' : 'All four transistors are off'}, so there is no closed loop and no current flows.`);
        }
    },
    '13-3': {
        host: 'boost-live', states: 34, start: { t: 1 }, way: true, hide: true, known: { C: '12' }, printsAs: { amps: ['A', 1, 3, 2], volts: ['V', 1, 4, 3] }, asks: ['? V'], later: 1, go: 'Go back up and move through the period',
        // V / L is 5 V / 8.1 µH = 50/81 A per microsecond while Q is on, and −7 V / 8.1 µH after 35/18 µs.
        coil(s) { const t = exact(String(s.t)), end = frac(35n, 18n); return s.t < ON ? plus([3n, 5n], mul([50n, 81n], t)) : minus(plus([3n, 5n], mul([50n, 81n], end)), mul([70n, 81n], minus(t, end))); },
        ramp: { key: 't', corners: [[0, 0.6], [ON, 0.6 + ON * 50 / 81], [PERIOD, 0.6]], top: 2, names: ['Q on', 'Q off'] },
        facts(s, c) {
            const on = s.t < ON, i = real(this.coil(s));
            c.is('the load', c.arrow(4), 500); c.is('L', c.through('L'), i * 1000); c.is('Q', c.arrow(1), on ? i * 1000 : 0); c.is('D1', c.arrow(2), on ? 0 : i * 1000);
            c.is('C', c.arrow(3), on ? -500 : i * 1000 - 500); c.is('the switch node', c.at([165, 50]), on ? 0 : 12); c.is('the output', c.at([300, 50]), 12);
            assert.deepEqual(c.printed, on ? ['0.5 A', '0.5 A', '0 V', '12 V'] : [text(i - 0.5, 3, 2) + ' A', '0.5 A', '12 V', '12 V']);
            assert(c.title.startsWith(`A boost converter at ${s.t} µs.`) && c.title.endsWith(on ? 'Q is on.' : 'Q is off.'), c.title);
            c.says(on ? `At ${s.t} µs Q is on, so D1 blocks and the capacitor alone feeds the load with 0.5 A.` : `At ${s.t} µs Q is off, so the source and L feed the load through D1 with 0.5 A and charge the capacitor with ${c.printed[0]}.`);
        }
    },
    '13-4': {
        host: 'fly-live', states: 19, start: { t: 1 }, free: true, way: true, go: 'Go back up and compare 4.5 and 5 µs', from: { t: 4.5 }, known: { C: '12' }, printsAs: { amps: ['A', 1, 3, 2], volts: ['V', 1, 3, 2] },
        // 120 V / 600 µH = 0.2 A per microsecond for 5 µs, and the same slope down with 12 V × 10 across the primary.
        coil: s => mul([1n, 5n], s.t < 5 ? exact(String(s.t)) : minus([10n, 1n], exact(String(s.t)))),
        gauge: { min: 0, max: 300, unit: 'µJ', most: [3, 0], of: s => 300 * (Math.min(s.t, 10 - s.t) / 5) ** 2 },
        facts(s, c) {
            const on = s.t < 5, i = Math.min(s.t, 10 - s.t) / 5, energy = text(300 * i * i, 3, 0);
            c.is('the primary', c.arrow(0), on ? i * 1000 : 0); c.is('the secondary', c.arrow(1), on ? 0 : i * 10000); c.is('the load', c.arrow(4), 2500); c.is('C', c.arrow(5), on ? -2500 : i * 10000 - 2500);
            assert.deepEqual(c.printed, on ? [text(i, 3, 2) + ' A', '0 A', '2.5 A'] : ['0 A', text(i * 10, 3, 2) + ' A', '2.5 A']);
            assert(c.title.startsWith(`A flyback converter at ${s.t} µs.`) && c.title.endsWith(on ? 'Q is on.' : 'Q is off.'), c.title);
            c.says(`At ${s.t} µs Q is ${on ? 'on, so the primary' : 'off, so the secondary'} carries ${c.printed[on ? 0 : 1]} ${on ? 'while D1 blocks' : 'through D1'}, and the gap holds ${energy} µJ.`);
        }
    },
    '19-3': {
        host: 'wire-live', states: 8, start: { kind: 'push', a: 'high', b: 'low' }, moves: ['kind'], changes: true, way: true, hide: true, limit: 0.024, unlocks: 'buttons', asks: ['? mA', '? V'], go: 'Go back up and change to open drain',
        known: { Q1: '25', Q2: '25', Q3: '25', Q4: '25' }, printsAs: { amps: ['mA', 1000, 3, 2], volts: ['V', 1, 3, 2] },
        signs: s => s.kind === 'push' && s.a !== s.b ? ['conflict'] : [],
        facts(s, c) {
            const push = s.kind === 'push', low = [s.a, s.b].filter(v => v === 'low').length;
            // Two transistors of 25 Ω in a row, or one or both of them below 2.2 kΩ.
            const mA = push ? (low === 1 ? 3300 / 50 : 0) : low ? 3300 / (2200 + 25 / low) : 0, volts = push ? 3.3 * (2 - low) / 2 : 3.3 - mA * 2.2;
            c.is('the supply', c.arrow(0), mA); c.is('the wire', c.at([90, 157]), volts); c.is('the other end of the wire', c.at([240, 157]), volts);
            assert.deepEqual(c.printed, [text(mA, 3, 2) + ' mA', text(volts, 3, 2) + ' V']);
            if (s.kind === 'push' && low === 1) assert.deepEqual(c.printed, ['66 mA', '1.65 V']);
            const does = v => push ? v : v === 'high' ? 'lets go' : 'pulls low', words = c.drawn.texts.map(t => t.text);
            for (const [name, v, x] of [['Output A', s.a, 46], ['Output B', s.b, 284]]) assert(c.drawn.texts.some(t => t.text === name && t.x === x) && c.drawn.texts.some(t => t.text === does(v) && t.x === x), 'the words at ' + name + ': ' + words);
            assert(c.title.startsWith(push ? 'Two push-pull outputs' : 'Two open-drain outputs') && c.title.endsWith(push ? `Output A is ${s.a} and output B is ${s.b}.` : `Output A ${does(s.a)} and output B ${does(s.b)}.`), c.title);
            const ending = `${c.printed[0]} flows through ${push ? 'both' : 'Rp'} and the wire is at ${c.printed[1]}.`;
            c.says(push ? low === 1 ? `${s.a === 'high' ? 'Q1 pulls the wire up and Q4' : 'Q3 pulls the wire up and Q2'} pulls it down, so ${ending}` : `Both outputs are ${s.a}, so the wire is at ${c.printed[1]} and no current flows.`
                : !low ? 'Both outputs let go, so Rp holds the wire at 3.3 V and no current flows.' : `${low === 2 ? 'Both outputs pull the wire low' : s.a === 'low' ? 'A pulls the wire low and B lets go' : 'B pulls the wire low and A lets go'}, so ${ending}`);
        }
    },
    '1-9': {
        host: 'bias-live', states: 63, start: { r: 0, ib: 100 }, has: [{ r: 9.09, ib: 100 }, { r: 9.09, ib: 80 }], unlocks: 'slider', go: 'Go back up and change Rcomp', printsAs: { amps: ['nA', 1e9, 3, 0], volts: ['mV', 1000, 4, 2] },
        bias: s => [[1n, 10n ** 7n], frac(BigInt(s.ib), 10n ** 9n)],
        gauge: { min: -20, max: 20, unit: 'mV', most: [4, 2], of: s => 10 - 0.011 * s.ib * s.r },
        facts(s, c) {
            // IB− × RF upward, and IB+ × Rcomp × (1 + RF / R1) downward.
            const out = 100e-9 * 100e3 - s.ib * 1e-9 * s.r * 1e3 * 11;
            c.is('the output', c.at([262, 120]), out); c.is('the + input', c.at([125, 157]), -s.ib * s.r / 1e6);
            assert.deepEqual(c.printed, ['100 nA', s.ib + ' nA', text(-s.ib * s.r / 1000, 4, 2) + ' mV', text(out * 1000, 4, 2) + ' mV']);
            // The reader can subtract the two printed numbers. With three digits, 10 - 25.08 gave 15.1.
            assert(Math.abs(10 - Number(text(s.ib * s.r * 0.011, 4, 2)) - Number(c.printed[3].replace('−', '-').replace(' mV', ''))) < 0.006, 'the printed sum does not come out: ' + c.printed[3]);
            if (s.r === 9.09) assert.equal(c.printed[3], { 80: '2 mV', 100: '0 mV', 120: '−2 mV' }[s.ib]);
            assert(c.title.includes(`Rcomp of ${s.r} kΩ`), c.title);
            const amount = c.printed[3].replace('−', '');
            c.says(`IB− adds 10 mV at the output and IB+ takes away ${text(s.ib * s.r * 0.011, 4, 2)} mV, so the output is ${amount === '0 mV' ? 'at 0 mV, as it should be' : amount + ' too ' + (out > 0 ? 'high' : 'low')}.`);
        }
    }
});

/* An amount as a bar. The printed ends of the scale say how long it has to be, and it begins at zero. */
function readGauge(bar, { min, max, unit, most }, amount, where) {
    const words = textsIn(bar), at = x => words.find(t => t.x === x && t.y > 40), number = t => parseFloat(t.text.replace('−', '-'));
    assert(at(10) && at(300) && number(at(10)) === min && number(at(300)) === max, `${where}: the ends of the scale are ${[10, 300].map(x => at(x) && at(x).text)}`);
    const m = /<rect x="([-\d.]+)"[^>]*? width="([-\d.]+)"[^>]*data-mark="amount"/.exec(bar), scale = x => min + (x - 10) / 290 * (max - min);
    assert(m, where + ': the bar is empty');
    const ends = [scale(+m[1]), scale(+m[1] + +m[2])], wanted = [0, amount].sort((a, b) => a - b), fine = (max - min) / 290 * 0.02;
    ends.forEach((v, i) => assert(Math.abs(v - wanted[i]) < fine, `${where}: the bar goes from ${ends.map(v => round(v, 2)).join(' to ')} instead of ${wanted.map(v => round(v, 2)).join(' to ')} ${unit}`));
    const [, shown] = words.filter(t => t.y < 20);
    rounded(shown.text, amount, unit, where + ', the bar', 0, most);
    if (min < 0) assert(at(round(10 + 290 * -min / (max - min), 2)).text === '0', where + ': the zero of the scale');
}

/* The current ramp of a coil: its corners, the mark at the chosen time and the names of the two parts of the period. */
function readRamp(bar, { key, corners, top, names }, s, amps, where) {
    const words = textsIn(bar), wide = corners[corners.length - 1][0], level = t => words.find(q => q.x < 44 && q.text === t);
    assert(level('0 A') && level(top + ' A'), where + ': the ends of the scale');
    const zero = level('0 A').y, one = level(top + ' A').y;
    const value = ([x, y]) => [(x - 44) / 252 * wide, (zero - 4 - y) / (zero - one) * top], near = (p, q, what) => assert(Math.abs(p[0] - q[0]) < 0.01 && Math.abs(p[1] - q[1]) < 0.01, `${where}: ${what} stands at ${p.map(v => round(v, 3))} instead of ${q.map(v => round(v, 3))}`);
    const line = /<path d="([^"]+)"[^>]*data-mark="ramp"/.exec(bar)[1].split(/[ML]/).filter(q => q.trim()).map(q => value(q.trim().split(/\s+/).map(Number)));
    assert.equal(line.length, corners.length, where + ': the corners of the ramp');
    line.forEach((p, i) => near(p, corners[i], 'a corner of the ramp'));
    const mark = /<circle cx="([-\d.]+)" cy="([-\d.]+)"[^>]*data-mark="now"/.exec(bar);
    near(value([+mark[1], +mark[2]]), [s[key], amps], 'the mark');
    rounded(words.find(t => t.x === 296 && t.y < 20).text, amps, 'A', where + ', the ramp', 0, [3, 2]);
    names.forEach((n, i) => { const x = value([words.find(t => t.text === n).x, 0])[0]; assert(x > corners[i][0] && x < corners[i + 1][0], `${where}: "${n}" stands in the wrong part of the period`); });
}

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
const LEGS = [[15, -35], [15, 35], [-25, 0]];   // drain, source and gate
const ENDS = { battery: [[0, -25], [0, 25]], ground: [[0, -10]], vcc: [[0, 10]], motor: [[0, -25], [0, 25]], nmos: LEGS, pmos: LEGS, opamp: [[-35, -10], [-35, 10], [35, 0]] }, LEVEL = [[-25, 0], [25, 0]];
const PALE = '#5d6f86', LIT = '#8a6414', WAY = '#7a5f17', TOO_MUCH = '#b23346', TURNING = '#6a57b5';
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
function solve(drawn, cuts, { known = {}, coil, bias, spin } = {}) {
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
        else if (p.key === 'vcc') branches.push({ of: p, type: 'V', v: spin ? ZERO : value(p, ['V']), n: [n[0], grounds[0]] });
        else if (p.key === 'capacitor') branches.push({ of: p, type: 'V', v: value(p, ['V']), n });
        else if (p.key === 'nmos' || p.key === 'pmos') {
            assert(p.words.includes('on') !== p.words.includes('off'), `${p.name} is neither on nor off`);
            branches.push({ of: p, n: n.slice(0, 2), ...(p.words.includes('off') ? { type: 'open' } : known[p.name] ? { type: 'R', v: value(p, ['Ω']) } : { type: 'short' }) });
        }
        // A motor that turns by itself is a source with a resistance.
        else if (p.key === 'motor') branches.push({ of: p, type: 'R', v: value(p, ['Ω']), n, emf: p.name === spin && ONE });
        else if (p.key === 'diode') branches.push({ of: p, type: 'diode', n });
        else if (p.key === 'opamp') branches.push({ of: p, type: 'short', n: n.slice(0, 2), flow: [n[2], grounds[0]] }, { type: 'I', v: bias[0], n: [n[0], grounds[0]] }, { type: 'I', v: bias[1], n: [n[1], grounds[0]] });
        else if (p.key === 'inductor') branches.push({ of: p, type: 'I', v: coil, n });
        else assert.fail('no rule for ' + p.key);
    }
    /* Two windings on one core. Their voltages have the ratio of the turns, seen from the ends with a dot, and their ampere-turns
       together make those of the magnetizing current. */
    const windings = branches.filter(b => b.of && b.of.key === 'inductor');
    if (windings.length === 2) {
        const marks = drawn.texts.filter(t => t.text === '●'), turns = drawn.texts.map(t => /^(\d+) : (\d+)$/.exec(t.text)).find(Boolean);
        assert(marks.length === 2 && turns, 'two windings need two dots and the ratio of their turns');
        const [first, second] = windings, ratio = frac(BigInt(turns[1]), BigInt(turns[2]));
        for (const b of windings) {
            const far = e => Math.min(...marks.map(t => Math.hypot(t.x - e[0], t.y - 4 - e[1])));
            const [a, z] = b.of.ends.map(far);
            assert(Math.min(a, z) < 20 && Math.max(a, z) > Math.min(a, z) + 10, `the dot of ${b.of.name} stands at none of its ends`);
            if (z < a) b.n = b.n.slice().reverse();
        }
        Object.assign(first, { type: 'pair', second: second.n, ratio });
        Object.assign(second, { type: 'turns', first, ratio });
    }
    const all = branches;
    /* One guess for the diodes: which of them conduct. */
    const settle = conducts => {
    const branches = all.map(b => b.type === 'diode' ? { ...b, type: conducts(b) ? 'short' : 'open' } : b);
    const nodes = [...new Set(branches.flatMap(b => [...b.n, ...b.flow || []].map(find)))], island = new Map(nodes.map(n => [n, n])), home = n => { while (island.get(n) !== n) n = island.get(n); return n; };
    for (const b of branches) if (b.type !== 'open') { const [p, q] = b.flow || b.n; island.set(home(find(p)), home(find(q))); }
    const zero = find(grounds[0] || branches.find(b => b.type === 'V').n[1]), bases = new Map([[home(zero), zero]]);
    for (const n of nodes) if (!bases.has(home(n))) bases.set(home(n), n);
    // One row for each part, one for each node: a base is at 0 V, and at every other node the currents add up to nothing.
    const N = nodes.length, size = N + branches.length, col = n => nodes.indexOf(find(n)), rows = [];
    branches.forEach((b, k) => {
        const r = Array(size + 1).fill(ZERO);
        if (b.type === 'open') r[N + k] = ONE;
        else if (b.type === 'I') { r[N + k] = ONE; r[size] = b.v; }
        else if (b.type === 'turns') { r[N + k] = ONE; r[N + branches.indexOf(b.first)] = b.ratio; r[size] = mul(b.ratio, coil); }
        else if (b.type === 'pair') { r[col(b.n[0])] = ONE; r[col(b.n[1])] = minus(ZERO, ONE); r[col(b.second[0])] = plus(r[col(b.second[0])], minus(ZERO, b.ratio)); r[col(b.second[1])] = plus(r[col(b.second[1])], b.ratio); }
        else { r[col(b.n[0])] = plus(r[col(b.n[0])], ONE); r[col(b.n[1])] = minus(r[col(b.n[1])], ONE); if (b.type === 'R') r[N + k] = minus(ZERO, b.v); if (b.type === 'V') r[size] = b.v; if (b.emf) r[size] = b.emf; }
        rows.push(r);
    });
    nodes.forEach((n, i) => {
        const r = Array(size + 1).fill(ZERO);
        if (bases.get(home(n)) === n) r[i] = ONE;
        else branches.forEach((b, k) => { const [p, q] = b.flow || b.n; if (find(p) === n) r[N + k] = plus(r[N + k], ONE); if (find(q) === n) r[N + k] = minus(r[N + k], ONE); });
        rows.push(r);
    });
    const x = eliminate(rows, size), level = n => home(find(n)) === home(zero) ? real(x[col(n)]) : null;
    const wrong = all.some((b, k) => b.type === 'diode' && (conducts(b) ? real(x[N + k]) < 0 : real(minus(x[col(b.n[0])], x[col(b.n[1])])) > 0));
    const part = name => { const k = branches.findIndex(b => b.of && b.of.name === name); assert(k >= 0, 'the picture has no ' + name); return k; };
    // An arrow cuts its wire in two for the solution. It is still one wire.
    const wire = new Map(), whole = a => { while (wire.has(a)) a = wire.get(a); return a; }, same = (p, q) => whole(find(spot(p))) === whole(find(spot(q)));
    for (const b of branches) if (!b.of && b.type === 'short') { const [a, z] = b.n.map(n => whole(find(n))); if (a !== z) wire.set(a, z); }
    return { wrong, cuts: cuts.map((_, k) => real(x[N + k])), same, at: p => level(spot(p)), through: name => real(x[N + part(name)]),
        across: name => { const [a, b] = branches[part(name)].n.map(level); return a === null || b === null ? null : a - b; } };
    };
    // Of all guesses for the diodes, exactly one fits: current only forward, and no forward voltage at one that blocks.
    const diodes = all.filter(b => b.type === 'diode'), found = [];
    for (let set = 0; set < 2 ** diodes.length; set++) try { const r = settle(b => set >> diodes.indexOf(b) & 1); if (!r.wrong) found.push(r); } catch (e) { if (!diodes.length || !/no single solution/.test(e.message)) throw e; }
    assert.equal(found.length, 1, `${found.length} states of the diodes fit the drawn circuit`);
    return found[0];
}

/* A printed number has to be the rounded value, with no more digits than needed and no fewer than allowed. */
function rounded(text, value, unit, where, zeros, most = [4, 3]) {
    const m = /^(−?)(\d+)(?:\.(\d+))? (\S+)$/.exec(text.replace(/^(−?\d),(?=\d{3} )/, '$1')), [top, last] = most;
    assert(m && m[4] === unit, `${where}: "${text}" is not a number of ${unit}`);
    const shown = (m[1] ? -1 : 1) * +(m[2] + '.' + (m[3] || '0')), decimals = (m[3] || '').length, whole = m[3] ? 0 : Math.max(0, m[2].length - top), digits = (m[2] + (m[3] || '')).replace(/^0+/, '').length - whole;
    if (value >= 1000 && most[0] < 4) assert(/^\d,\d{3} /.test(text), `${where}: ${text} has no comma after the thousands`);
    assert(Math.abs(shown - value) <= 0.5 * 10 ** (whole - decimals) + 1e-9, `${where}: ${text} is printed, but it is ${value} ${unit}`);
    assert(digits <= top && decimals <= last, `${where}: ${text} has too many digits`);
    assert(Math.abs(shown - value) < 1e-9 || digits === top || decimals === last || decimals === zeros || Math.abs(shown - +(+value.toPrecision(top)).toFixed(last)) < 1e-9, `${where}: ${text} is rounded too much`);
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
    const { context, document } = createLessonContext(html), mounted = [];
    applyControlDefaults(html, document);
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
    assert.deepEqual(live.from && plain(live.from), want.from, lesson + ': the state that this button sets');
    for (const c of live.controls) {
        assert(!c.part || c.button || c.toggle || c.tap, `${lesson}: ${c.part} belongs to a control without a button`);
        assert(c.label || c.button || c.toggle, `${lesson}: the control ${c.key} has no name`);
        if (c.values) assert(c.values.includes(live.start[c.key]) && c.values.every((v, i) => !i || v > c.values[i - 1]), `${lesson}: the slider ${c.key} does not start on a step`);
        if (c.step) { const n = (live.start[c.key] - c.min) / c.step; assert(live.start[c.key] >= c.min && live.start[c.key] <= c.max && Math.abs(n - Math.round(n)) < 1e-9, `${lesson}: the slider ${c.key} does not start on a step`); }
    }
    const all = plain(L.states(live)), arrowsSeen = [];
    assert.equal(all.length, want.states, lesson + ': number of states');
    assert.equal(new Set(all.map(s => JSON.stringify(s))).size, all.length, lesson + ': a state twice');
    assert(all.some(s => JSON.stringify(s) === JSON.stringify(want.start)), lesson + ': the start is one of the states');
    for (const s of [...(want.has || []), ...(want.from ? [want.from] : [])]) assert(all.some(q => JSON.stringify(q) === JSON.stringify(s)), lesson + ': a state that the lesson speaks of is missing: ' + JSON.stringify(s));
    const moves = want.moves || [], places = new Map(), said = [], results = [], touchable = new Set(), present = new Set();
    for (const s of all) {
        const where = lesson + ' ' + JSON.stringify(s), { spec, words, bar, band, loop } = L.picture(live, s), svg = context.ComponentModels.diagram(spec), drawn = scan(svg), d = live.circuit(s, false);
        const wrong = [...issues({ spec, svg: grown(svg) }).map(f => f.type + ' ' + f.message), ...faults(grown(svg)), ...(bar ? faults(bar) : [])];
        assert.deepEqual(wrong, [], where);
        // Where each number stands, and what it is about.
        const find = (x, y) => { const t = drawn.texts.find(q => q.x === x && q.y === y); assert(t, `${where}: nothing is written at ${x}, ${y}`); return t; };
        const near = (t, list) => list.map(e => ({ e, d: Math.hypot(e.at[0] - t.x, e.at[1] - t.y) })).sort((a, b) => a.d - b.d)[0].e;
        const cuts = (d.arrows || []).map(a => ({ at: [a.x, a.y], way: { E: [1, 0], W: [-1, 0], N: [0, -1], S: [0, 1] }[a.dir] }));
        const given = { known: want.known, coil: want.coil && want.coil(s), bias: want.bias && want.bias(s) }, c = solve(drawn, cuts, given), printed = [], { amps: [unit, scale, ...fine], volts: [volt, high, ...sharp] } = want.printsAs || { amps: want.amps ? ['A', 1, 4, 3] : ['mA', 1000, 4, 3], volts: ['V', 1, 4, 3] }, isLead = w => [RED, GRAY].includes(w.color);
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
            const t = find(a.text[0], a.text[1]), shown = t.text.slice((a.before || '').length);
            assert(t.text.startsWith(a.before || ''), where);
            if (drawn.arrows.length) assert(arrow ? near(t, drawn.arrows) === arrow && Math.hypot(t.x - a.x, t.y - a.y) < 40 : true, `${where}: ${t.text} stands next to another arrow`);
            // Beyond a junction the current is another one, so the number stands on one side of it.
            const flat = /[EW]/.test(a.dir) ? 0 : 1, own = labels(grown(svg)).find(q => q.s === t.text && q.x1 <= t.x + 0.1 && q.x2 >= t.x - 0.1 && q.y1 < t.y && q.y2 > t.y - 8), range = flat ? [own.y1, own.y2] : [own.x1, own.x2];
            assert(!drawn.dots.some(q => q[1 - flat] === [a.x, a.y][1 - flat] && q[flat] > range[0] && q[flat] < range[1]), `${where}: ${t.text} stands above a junction`);
            rounded(shown, Math.abs(amps) * scale, unit, where, amps ? want.amps : 0, fine);
            printed.push(shown); count.numbers++;
        });
        assert.equal(drawn.arrows.length, c.cuts.filter(a => Math.abs(a) > 1e-9).length, where + ': number of arrows');
        for (const o of d.numbers || []) {
            const t = find(o.x, o.y), text = t.text.slice((o.before || '').length);
            assert(t.text.startsWith(o.before || ''), where);
            if (o.across || o.through) assert.equal(near(t, drawn.parts).name, o.across || o.through, `${where}: ${t.text} stands next to another part`);
            if (o.loop && loop) assert.equal(text, o.loop, where);
            else if (o.across) rounded(text, high * (near(t, drawn.parts).letter === 'V' ? c.across(o.across) : Math.abs(c.across(o.across))), volt, where, 0, sharp);
            else if (o.through) rounded(text, Math.abs(c.through(o.through)) * scale, unit, where, Math.abs(c.through(o.through)) > 1e-9 ? want.amps : 0, fine);
            else {
                // The voltage of a point stands beside a wire that belongs to this point.
                const mark = labels(grown(svg)).filter(q => q.s === t.text && q.x1 <= t.x + 0.1 && q.x2 >= t.x - 0.1 && q.y1 < t.y && q.y2 > t.y - 8)[0], away = ({ a, b }) => Math.hypot(Math.max(0, Math.min(a[0], b[0]) - mark.x2, mark.x1 - Math.max(a[0], b[0])), Math.max(0, Math.min(a[1], b[1]) - mark.y2, mark.y1 - Math.max(a[1], b[1])));
                const [closest] = legs.map(leg => ({ leg, d: away(leg) })).sort((p, q) => p.d - q.d);
                assert(closest.d < 14 && c.same(closest.leg.a, o.at), `${where}: ${t.text} stands beside another wire`);
                rounded(text, high * c.at(o.at), volt, where, 0, sharp);
            }
            printed.push(text); count.numbers++;
        }
        // A word such as "short" stands beside a part that carries too much, and nowhere else.
        assert.equal(live.limit, want.limit, lesson + ': the largest current of a part');
        for (const o of d.signs || []) {
            const t = drawn.texts.find(q => q.x === o.x && q.y === o.y), here = d.signs.filter(q => q.x === o.x && q.y === o.y);
            assert.equal(t && t.text, here.some(q => Math.abs(c.through(q.part)) > want.limit) ? o.text : undefined, `${where}: the word "${o.text}" beside ${here.map(q => q.part).join(' and ')}`);
        }
        if (want.signs) assert.deepEqual(drawn.texts.filter(t => (d.signs || []).some(o => o.x === t.x && o.y === t.y)).map(t => t.text), want.signs(s), where + ': the words at a part that carries too much');
        assert.equal(!!loop, !!(want.loop && want.loop(s)), where + ': the loop in which the motor brakes');
        // Pale means that no current flows there. A cut in each stretch of a wire, from one junction to the next, tells.
        // The stretch that ends at a ground symbol keeps its color, because the symbol only marks the 0 V.
        const ground = drawn.parts.filter(p => p.key === 'ground').map(p => p.ends[0].join());
        const knots = [...drawn.dots, ...drawn.parts.flatMap(p => p.ends), ...drawn.wires.flatMap(w => [w.points[0], w.points[w.points.length - 1]])];
        const middles = legs.flatMap(({ k, a, b }) => {
            const long = Math.hypot(b[0] - a[0], b[1] - a[1]), way = [Math.sign(b[0] - a[0]), Math.sign(b[1] - a[1])], along = p => (p[0] - a[0]) * way[0] + (p[1] - a[1]) * way[1];
            const stops = [0, ...knots.filter(p => Math.abs((p[0] - a[0]) * way[1] - (p[1] - a[1]) * way[0]) < 0.1 && along(p) > 0.1 && along(p) < long - 0.1).map(along).sort((p, q) => p - q), long];
            return stops.slice(1).flatMap((to, i) => { const from = stops[i], half = from + (to - from) * 0.47, tip = d => [a[0] + way[0] * d, a[1] + way[1] * d].map(v => round(v, 3)).join(); return to - from < 0.2 || ground.includes(tip(from)) || ground.includes(tip(to)) ? [] : [{ k, at: [a[0] + way[0] * half, a[1] + way[1] * half], way }]; });
        });
        const answer = solve(drawn, middles, loop ? { ...given, spin: want.spin } : given), flows = answer.cuts;
        middles.forEach(({ k, at }, i) => { const w = drawn.wires[k]; assert.equal(w.color === PALE || isLead(w), Math.abs(flows[i]) < 1e-9, `${where}: the wire at ${at.map(v => round(v, 0))} is ${w.color} and carries ${flows[i]} A`); });
        // The broad line lies below everything that carries a current, and below nothing else. It stays clear of the words.
        const lanes = [...band.matchAll(/<path d="([^"]+)" fill="none" stroke="([^"]+)" stroke-width="([\d.]+)"[^>]*data-mark="way"/g)].flatMap(m => m[1].split('M ').filter(Boolean).map(q => { const [a, b] = q.split(' L ').map(p => p.trim().split(' ').map(Number)); return { a, b, color: m[2], half: m[3] / 2 }; }));
        assert.equal(!!live.way, !!want.way, lesson + ': the broad line');
        const below = p => lanes.filter(({ a, b }) => Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 0.5 && p[0] >= Math.min(a[0], b[0]) - 0.1 && p[0] <= Math.max(a[0], b[0]) + 0.1 && p[1] >= Math.min(a[1], b[1]) - 0.1 && p[1] <= Math.max(a[1], b[1]) + 0.1);
        const shade = (p, amps, what) => assert.deepEqual([...new Set(below(p).map(q => q.color))], want.way && Math.abs(amps) > 1e-9 ? [loop ? TURNING : Math.abs(amps) > want.limit ? TOO_MUCH : WAY] : [], `${where}: the broad line below ${what}, which carries ${amps} A`);
        middles.forEach(({ at }, i) => shade(at, flows[i], `the wire at ${at.map(v => round(v, 0))}`));
        for (const p of drawn.parts) if (p.ends.length > 1 && p.key !== 'opamp') { const [a, b] = p.ends; shade([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], answer.through(p.name), p.name); }
        const outside = grown(svg).replace(/<g class="cm-symbol[\s\S]*?<\/g>/g, g => g.replace(/<text[\s\S]*?<\/text>/g, ''));
        for (const t of labels(outside)) for (const { a, b, half } of lanes) assert(Math.max(a[0], b[0]) + half < t.x1 || Math.min(a[0], b[0]) - half > t.x2 || Math.max(a[1], b[1]) + half < t.y1 || Math.min(a[1], b[1]) - half > t.y2, `${where}: the broad line touches "${t.s}"`);
        // Two wires cross only at a dot, where they join.
        legs.forEach((p, i) => legs.slice(i + 1).forEach(q => {
            const [flat, tall] = p.a[1] === p.b[1] ? [p, q] : [q, p];
            if (flat.a[1] !== flat.b[1] || tall.a[0] !== tall.b[0]) return;
            const x = tall.a[0], y = flat.a[1], between = (v, a, b) => v > Math.min(a, b) + 0.1 && v < Math.max(a, b) - 0.1;
            assert(!(between(x, flat.a[0], flat.b[0]) && between(y, tall.a[1], tall.b[1])) || drawn.dots.some(d => d[0] === x && d[1] === y), `${where}: two wires cross at ${x}, ${y}`);
        }));
        // A drawn switch reacts to a tap, and each part that a control names is there once.
        const reached = live.controls.filter(q => q.part).flatMap(q => q.part), switches = drawn.parts.filter(p => /^(switch_spst|nmos|pmos)$/.test(p.key)).map(p => p.name);
        assert.equal((want.changes ? reached.filter(n => switches.includes(n)) : reached).sort().join(), switches.sort().join(), where + ': the switches that a tap reaches');
        reached.forEach(n => touchable.add(n)); switches.forEach(n => present.add(n));
        for (const p of drawn.parts) {
            if (['battery', 'ground', 'vcc', 'opamp'].includes(p.key) || p.letter === 'V') continue;
            // A transistor shows with its color whether it is on.
            if (p.key === 'nmos' || p.key === 'pmos') { assert.equal(p.color === PALE, p.words.includes('off'), `${where}: ${p.name} is ${p.color} and ${p.words[1]}`); continue; }
            const amps = Math.abs(answer.through(p.name));
            assert.equal(p.color === PALE, amps < 1e-9, `${where}: ${p.name} is ${p.color} and carries ${amps} A`);
            if (p.key === 'lamp') assert.equal(p.lit, amps > 1e-9, `${where}: the lamp is ${p.lit ? 'lit' : 'dark'} at ${amps} A`);
        }
        if (want.gauge) readGauge(bar, want.gauge, want.gauge.of(s), where);
        else if (want.ramp) readRamp(bar, want.ramp, s, real(given.coil), where);
        else if (bar) {
            const pieces = [...bar.matchAll(/<rect x="([\d.]+)"[^>]*? width="([\d.]+)"[^>]*data-mark="share"/g)].map(m => [+m[1], +m[2]]), volts = live.share.map(n => Math.abs(c.across(n))), sum = volts.reduce((a, b) => a + b);
            assert.equal(pieces.length, volts.length, where + ': pieces of the bar');
            pieces.forEach(([x, w], i) => { assert(Math.abs(w - 290 * volts[i] / sum) < 0.02, `${where}: the bar gives ${live.share[i]} ${w} of 290`); assert(Math.abs(x - 10 - pieces.slice(0, i).reduce((a, p) => a + p[1], 0)) < 0.03, where + ': the bar has a gap'); });
            assert(Math.abs(sum - 9) < 1e-9, `${where}: the bar stands for ${sum} V`);
            const shown = textsIn(bar).map(t => t.text);
            live.share.forEach((n, i) => { const t = shown.find(q => q.startsWith(n + ': ')); assert(t, `${where}: the bar does not name ${n}`); rounded(t.slice(n.length + 2), volts[i], 'V', where); });
            assert(Math.abs(live.share.reduce((a, n) => a + parseFloat(shown.find(q => q.startsWith(n + ': ')).slice(n.length + 2)), 0) - 9) < 1e-9, `${where}: the printed shares do not add up to 9 V`);
        }
        // Only a control that is meant to move something does so.
        const rest = JSON.stringify(Object.entries(s).filter(([k]) => moves.includes(k))), layout = JSON.stringify([drawn.parts.map(p => p.place), drawn.wires.map(w => w.points), drawn.texts.filter(t => !(d.signs || []).some(o => o.x === t.x && o.y === t.y)).map(t => [t.x, t.y])]);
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
    assert.deepEqual([...touchable].sort(), [...present].sort(), lesson + ': the switches that a tap reaches');
    // The size of an arrow follows the current, on one scale for the whole lesson. Above the largest arrow it stays there.
    for (const a of arrowsSeen) if (want.limit && a[0] > live.full) a[0] = live.full;
    arrowsSeen.sort((a, b) => a[0] - b[0]);
    const step = ([a, s], [b, t]) => (t - s) / (b - a), [low, high] = [arrowsSeen[0], arrowsSeen[arrowsSeen.length - 1]];
    for (const a of arrowsSeen) if (high[0] - low[0] > 1e-9 && a[0] - low[0] > 1e-9) assert(step(low, high) > 0 && Math.abs(step(low, a) / step(low, high) - 1) < 0.02, `${lesson}: an arrow of ${a[1]} for ${a[0]} A does not follow the scale`);
    assert(high[0] <= live.full * 1.0001, `${lesson}: ${high[0]} A is more than the largest arrow stands for`);
    // Before the question is answered, a number that the reader has to guess is a question mark.
    const first = L.picture(live, live.start, true), early = first.spec, late = L.picture(live, live.start).spec, shown = scan(context.ComponentModels.diagram(early)).texts.map(t => t.text);
    assert.deepEqual(shown.filter(t => t.includes('?')), want.asks || [], lesson + ': the open question in the picture');
    assert.deepEqual([early.width, early.height, plain(early.wires)], [late.width, late.height, plain(late.wires)], lesson + ': the drawing changes with the answer');
    // Where the way of the current is the question, nothing shows it before the answer.
    if (live.hide) {
        const sight = scan(context.ComponentModels.diagram(early));
        assert.deepEqual([first.band, sight.arrows.length, sight.wires.filter(w => w.color === PALE).length], ['', 0, 0], lesson + ': the way of the current before the answer');
        assert.deepEqual(sight.parts.filter(p => p.color === PALE && !p.words.includes('off')).map(p => p.name), [], lesson + ': a pale part before the answer');
    }
    assert.equal(!!live.hide, !!want.hide, lesson);
    // What the drawing shows from the start, a screen reader says from the start.
    if (live.wait && !want.asks) for (const t of said.find(q => q.name === JSON.stringify(want.start)).printed) assert(/^0 /.test(t) || early.title.includes(t), `${lesson}: the description at the start does not say ${t}`);
    if (want.asks) assert(!early.title.includes('?'), lesson);
    // A number that points at the answer appears together with the answer.
    assert.equal(late.texts.length - early.texts.length, (want.later || 0) + (want.signs ? want.signs(want.start).length : 0), lesson + ': the numbers that wait for the answer');
    const card = html.slice(html.indexOf(`id="${host}"`)).split('<div class="card">')[0];
    if (want.go) assert(/<div class="checkpoint"[\s\S]*<div class="cp-then">/.test(card), lesson + ': no question below the drawing, or nothing to try after it');
    if (want.free) assert(!live.wait && /<details>/.test(card), lesson + ': the explanation is missing below the drawing');
    else {
        assert.equal(live.wait, `Pick an answer below to unlock the ${want.unlocks || (live.controls.some(c => c.step) ? 'slider' : moves.length ? 'switch' : 'buttons')}.`, lesson + ': the words for a reader who has not answered yet');
        assert(/<div class="checkpoint" data-kind="predict"/.test(card), lesson + ': no question below the drawing');
    }
    return { said, count: { states: all.length, ...count } };
}

/* The buttons and sliders of the page: each writes its value into the drawing. said holds the sentence of each state as
   inspect() found it. */
function operate(lesson, said, { html = read(fileOf(lesson)), kit = KIT } = {}) {
    const { context, mounted } = open(html, kit), { host, live } = mounted[0], L = context.LiveCircuit;
    const [frame] = context.document.getElementById(host).children, [view, side] = frame.children, [, bars, say] = side.children;
    const shows = (state, what) => {
        const now = L.picture(live, state), { spec, words } = now;
        assert.equal(view.innerHTML, L.markup(now, spec.title + ' ' + words), `${lesson}: ${what} does not redraw the circuit`);
        assert.equal(say.textContent, words, `${lesson}: ${what} does not change the sentence`);
    };
    assert.equal(say.getAttribute('aria-live'), 'polite', lesson + ': a screen reader is not told about a change');
    shows(live.start, 'the start');
    // From every state to every other one. The sentence belongs to the new state, whatever the old one was.
    // Several switches share one row.
    const places = [], now = { ...live.start }, click = e => e._listeners.get('click').forEach(f => f());
    let rows = -1;
    live.controls.forEach((c, i) => { const same = c.toggle && i && live.controls[i - 1].toggle; if (!same) rows++; places.push({ row: bars.children[rows], n: same ? places[i - 1].n + 1 : 0 }); });
    assert.equal(bars.children.length, rows + 1, lesson + ': the rows of controls');
    const set = state => live.controls.forEach((c, i) => {
        const { row, n } = places[i], v = state[c.key];
        if (now[c.key] === v) return;
        now[c.key] = v;
        if (c.step || c.values) { row.children[2].value = String(c.values ? c.values.indexOf(v) : v); row.children[2]._listeners.get('input').forEach(f => f()); }
        else click(row.children[c.button || c.toggle ? n : c.choices.findIndex(q => q[0] === v) + 1]);
    });
    // With many states: from the first one to each other one and back, and from each to the next.
    const close = (a, b) => said.length <= 20 || a === said[0] || b === said[0] || Math.abs(said.indexOf(a) - said.indexOf(b)) === 1;
    for (const a of said) for (const b of said) if (a !== b && close(a, b)) { set(a.state); set(b.state); assert.equal(spaced(say.textContent), b.words, `${lesson}: the sentence after a change from ${a.name} to ${b.name}`); shows(b.state, 'a change from ' + a.name); }
    set(live.start);
    live.controls.forEach((c, i) => {
        const { row, n: own } = places[i], state = { ...live.start };
        if (c.values) {
            const input = row.children[2], list = c.values;
            assert.deepEqual(['type', 'min', 'max', 'step', 'value'].map(k => input.getAttribute(k)), ['range', 0, list.length - 1, 1, list.indexOf(live.start[c.key])].map(String), lesson + ': the slider');
            assert.equal(row.children[0].getAttribute('for'), input.id, lesson + ': the slider has no name');
            for (const v of [list[list.length - 1], list[9], live.start[c.key]]) { input.value = String(list.indexOf(v)); input._listeners.get('input').forEach(f => f()); shows({ ...state, [c.key]: v }, `${c.key} = ${v}`); assert.equal(input.getAttribute('aria-valuetext'), `${v} ${c.unit}`); assert.equal(row.children[1].textContent, `${v} ${c.unit}`); assert.equal(String(input.value), String(list.indexOf(v)), lesson + ': the knob of the slider'); }
        } else if (c.toggle) for (const v of [!live.start[c.key], live.start[c.key]]) { click(row.children[own]); shows({ ...state, [c.key]: v }, 'the button ' + c.key); assert.deepEqual([row.children[own].textContent, row.children[own].getAttribute('aria-pressed')], [c.toggle, String(v)], lesson + ': the button ' + c.key); }
        else if (c.step) {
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
    // Coupled windings 3 : 1 with 9 V on the first and 1.5 Ω at the second: 3 V, 2 A there and 2/3 A here.
    const turns = L.operate([{ type: 'V', v: 9, n: ['p', '0'] }, { type: 'T', v: 3, n: ['p', '0', 's', 't'] }, { type: 'R', v: 1.5, n: ['s', 't'] }], '0');
    near(turns.between('s', 't'), 3); near(turns.amps[2], 2); near(turns.amps[0], -2 / 3); assert.equal(turns.between('p', 's'), null);
    // An op-amp with a gain of −5, and an output that takes its current from the supply.
    const gain = L.operate([{ type: 'V', v: 0.4, n: ['in', '0'] }, { type: 'R', v: 1000, n: ['in', 'x'] }, { type: 'R', v: 5000, n: ['x', 'out'] }, { type: 'OA', n: ['0', 'x', 'out'] }, { type: 'R', v: 100, n: ['out', '0'] }], '0');
    near(gain.volts('out'), -2); near(gain.volts('x'), 0);
    assert.throws(() => L.operate([{ type: 'V', v: 9, n: ['a', '0'] }, { type: 'short', n: ['a', '0'] }], '0'), /no single solution/);
    assert.deepEqual([0.1 + 0.2, 9 / 11, 12.3456, 1000, -0.0004, -2.5].map(L.number), ['0.3', '0.818', '12.35', '1000', '0', '−2.5']);
    // A value that is not there must not turn into "0".
    for (const x of [null, undefined, NaN, Infinity]) assert.throws(() => L.number(x), /no number to print/, 'prints a missing value as ' + (() => { try { return L.number(x); } catch { return ''; } })());
}

/* The solver for one frequency. Every expected number comes from the formula of a divider, worked out here with a
   calculator, and not from another solver:
     RC divider: 10 V, 50 Hz, 1 kΩ and 1 µF. x = 2π × 50 × 1000 × 10⁻⁶ = 0.314159, across C 10 / √(1 + x²) = 9.5403 V,
     across R 10x / √(1 + x²) = 2.9972 V, and C lags the source by atan x = 17.4406°.
     Ghost voltage: 120 V, 60 Hz, 20 pF for each foot from the live wire to the open one (C1) and as much from there to the
     grounded one (C2). U = 120 × ωC1R / √(1 + (ωR(C1 + C2 + Cm))²), with R and Cm inside the meter. */
const GHOST = {      // feet: [V AC without C2, V AC with C2, LoZ without C2, LoZ with C2], in volts
    1: [4.4124, 4.3741, 0.0027, 0.0027], 10: [39.3788, 32.9216, 0.0271, 0.0271], 25: [74.9153, 49.1301, 0.0679, 0.0679],
    50: [98.2601, 55.4023, 0.1357, 0.1357], 100: [110.8046, 58.0526, 0.2714, 0.2714]
};
/* C1 to the open wire, C2 back to ground, and the two parts inside the meter, drawn like any other circuit. */
function ghost(feet, grounded, [ohms, farads], source = {}) {
    const lead = [[100, 40], [160, 40]];
    return {
        width: 300, height: 180,
        parts: [
            { key: 'acsource', x: 30, y: 90, label: '120 V', value: '60 Hz', ...source }, { key: 'capacitor', x: 75, y: 40, label: 'C1', value: feet * 20 + ' pF' },
            ...(grounded ? [{ key: 'capacitor', x: 160, y: 90, rotate: 90, label: 'C2', value: feet * 20 + ' pF' }] : []),
            { key: 'resistor', x: 210, y: 90, rotate: 90, label: 'Rm', value: ohms }, { key: 'capacitor', x: 260, y: 90, rotate: 90, label: 'Cm', value: farads },
            { key: 'ground', x: 100, y: 150 }
        ],
        wires: [
            [[30, 65], [30, 40], [50, 40]], lead, [[160, 40], [210, 40], [210, 65]], [[210, 40], [260, 40], [260, 65]], ...(grounded ? [[[160, 40], [160, 65]], [[160, 115], [160, 140]]] : []),
            [[30, 115], [30, 140], [100, 140]], [[100, 140], [160, 140], [210, 140], [210, 115]], [[210, 140], [260, 140], [260, 115]]
        ],
        dots: [[210, 40], [210, 140]]
    };
}
function sines(kit = KIT) {
    const box = {};
    box.window = box;
    vm.runInNewContext(MODELS + '\n' + kit, box);
    const L = box.LiveCircuit, near = (a, b, what, room = 6e-5) => assert(Math.abs(a - b) < room, `${what}: ${a} instead of ${b}`);
    const rc = (more = {}, two = {}) => ({
        width: 220, height: 160, wires: [[[30, 55], [30, 30], [65, 30]], [[115, 30], [170, 30], [170, 55]], [[30, 105], [30, 130], [170, 130], [170, 105]]],
        parts: [{ key: 'acsource', x: 30, y: 80, label: '10 V', value: '50 Hz', ...more }, { key: 'resistor', x: 90, y: 30, label: 'R1', value: '1 kΩ' }, { key: 'capacitor', x: 170, y: 80, rotate: 90, label: 'C1', value: '1 µF', ...two }]
    });
    const r = L.sine(rc());
    near(r.across('C1'), 9.5403, 'RC divider, across C1'); near(r.across('R1'), 2.9972, 'RC divider, across R1'); near(r.across('10 V'), 10, 'RC divider, the source');
    near(r.through('R1') * 1000, 2.9972, 'RC divider, milliamperes'); near(r.through('C1') * 1000, 2.9972, 'RC divider, milliamperes through C1');
    near(r.phase.across('C1'), -17.4406, 'RC divider, degrees of C1'); near(r.phase.across('R1'), 90 - 17.4406, 'RC divider, degrees of R1'); near(r.phase.through('C1'), 90 - 17.4406, 'RC divider, degrees of the current');
    near(r.at(170, 30), 9.5403, 'RC divider, the node'); near(r.phase.at(170, 30), -17.4406, 'RC divider, degrees of the node');
    assert.deepEqual([...r.wires].map(a => (a * 1000).toFixed(4)), ['2.9972', '2.9972', '2.9972']);
    // The same divider with a source of 10 mV and 5 kHz and a capacitor of 10 nF: a thousandth of each voltage.
    const small = L.sine(rc({ label: '10 mV', value: '5 kHz' }, { value: '10 nF' }));
    near(small.across('C1') * 1000, 9.5403, 'the units mV, kHz and nF');
    // Ghost voltages, for every length of the table.
    for (const [feet, row] of Object.entries(GHOST)) [[false, '5 MΩ', '100 pF'], [true, '5 MΩ', '100 pF'], [false, '3 kΩ', '500 pF'], [true, '3 kΩ', '500 pF']].forEach(([grounded, ...inside], k) => {
        const g = L.sine(ghost(+feet, grounded, inside));
        near(g.across('Rm'), row[k], `ghost voltage at ${feet} ft${grounded ? ' with C2' : ''}, ${inside[0]}`); near(g.at(210, 40), row[k], `ghost voltage at ${feet} ft, the open wire`);
    });
    const at50 = [['5 MΩ', '100 pF', false], ['5 MΩ', '100 pF', true], ['3 kΩ', '500 pF', true]].map(([ohms, farads, grounded]) => L.sine(ghost(50, grounded, [ohms, farads])).across('Rm'));
    assert.deepEqual([at50[0].toFixed(1), at50[1].toFixed(1), at50[2].toFixed(2)], ['98.3', '55.4', '0.14'], 'the numbers of the lesson');
    // Values far apart: 1 Ω across the source, and beside it two capacitors of 0.1 pF at 0.1 Hz. Each takes half of the voltage.
    const slow = rc({ label: '120 V', value: '0.1 Hz' }, { value: '0.1 pF' }), tiny = L.sine({ ...slow, parts: [slow.parts[0], { ...slow.parts[2], x: 90, y: 30, rotate: 0, label: 'C2' }, slow.parts[2], { key: 'resistor', x: -20, y: 80, rotate: 90, label: 'R1', value: '1 Ω' }], wires: [...slow.wires, [[30, 55], [-20, 55]], [[30, 105], [-20, 105]]] });
    near(tiny.across('C1'), 60, 'two very small capacitors'); near(tiny.through('C2') * 1e12, 3.7699, 'a very small current');
    // A gap: no current, the whole voltage across it, and no voltage against a wire that hangs in the air.
    const alone = L.sine({ width: 100, height: 160, parts: [rc().parts[0], { key: 'switch_spst', x: 55, y: 30, label: 'S1', pressed: false }], wires: [[[30, 55], [30, 30]]] });
    near(alone.across('S1') === null ? alone.at(30, 30) : NaN, 10, 'a source without a load'); near(alone.wires[0], 0, 'the current of a source without a load');
    const cut = pressed => L.sine({ ...rc(), parts: [...rc().parts, { key: 'switch_spst', x: 260, y: 30, label: 'S1', pressed }, { key: 'resistor', x: 330, y: 80, rotate: 90, label: 'R2', value: '1 kΩ' }], wires: [...rc().wires, [[170, 30], [235, 30]], [[285, 30], [330, 30], [330, 55]]], dots: [[170, 30]] });
    assert.equal(cut(false).at(330, 30), null, 'a voltage on a wire that hangs in the air'); near(cut(false).through('R2'), 0, 'a current through an open switch'); near(cut(true).at(330, 105), cut(true).at(330, 30), 'a resistor without a current');
    assert.throws(() => L.sine(rc({ key: 'battery' })), /no sine source/); assert.throws(() => L.sine({ ...rc(), parts: [...rc().parts, { key: 'battery', x: 300, y: 80, label: '9 V' }] }), /one frequency.*battery/);
    assert.throws(() => L.sine({ ...rc(), parts: [...rc().parts, { key: 'acsource', x: 300, y: 80, label: '5 V', value: '60 Hz' }] }), /more than one frequency/);
    assert.throws(() => L.sine(rc({ value: '' })), /shows no value in Hz/); assert.throws(() => L.sine(rc({}, { value: '' })), /shows no value in pF/);
    assert.throws(() => L.sine({ ...rc(), wires: [...rc().wires, [[30, 55], [10, 55], [10, 105], [30, 105]]] }), /no single solution/);
    assert.throws(() => L.solve(rc()), /cannot solve a acsource/, 'the solver for direct current accepts a sine source');
}

// ---------- Planted mistakes ----------
const swap =(from, to) => text => { assert.equal(text.split(from).length, 2, 'the planted mistake no longer fits: ' + from); assert.notEqual(from, to, 'the planted mistake changes nothing: ' + from); return text.replace(from, () => to); };
function plant() {
    const kit = (what, lesson, from, to, reason) => [what, lesson, { kit: swap(from, to)(KIT) }, reason], page = (what, lesson, from, to, reason) => [what, lesson, { html: swap(from, to)(read(fileOf(lesson))) }, reason];
    const list = [
        kit('a resistor 10% off its label', '33-4', "resistor: p => ['R', printed(p, OHMS)]", "resistor: p => ['R', printed(p, OHMS) * 1.1]"),
        kit('a battery the wrong way around', '33-4', "battery: p => ['V', p.volts || printed(", "battery: p => ['V', p.volts || -printed("),
        kit('amperes printed as milliamperes', '33-4', "number(a * 1000) + ' mA'", "number(a) + ' mA'"),
        kit('five digits', '33-4', 'cut(x, 4, 3)', 'cut(x, 5, 4)'),
        kit('a number rounded to one decimal', '33-4', 'cut(x, 4, 3)', 'cut(x, 4, 1)'),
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
        kit('a branch without current that is not pale', '33-7', 'idle(r.parts[k]) ? { ...p, color: PALE } : p;', 'p;'),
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
        page('a description without the numbers of the drawing', '33-4', '${waiting?\' The current is 3 mA. The voltage is 3 V across R1 and 6 V across R2.\':\'\'}', '', /the description at the start/),
        kit('a transistor that conducts while it is off', '7-6', "p.value === 'off' ? ['open'] :", "p.value === 'on' ? ['open'] :"),
        kit('a short circuit without its word', '7-6', 'Math.abs(r.through(o.part)) > live.limit', 'Math.abs(r.through(o.part)) > 2000', /the word "short"/),
        kit('a short circuit in the color of every current', '7-6', 'filter(w => !loop && w.amps > live.limit), TOO_MUCH)', 'filter(w => !loop && w.amps > live.limit), WAY)', /the broad line below/),
        kit('a broad line below wires without a current', '7-6', 'live.way && !hidden ? r.ways.filter(w => !idle(w.amps))', 'live.way && !hidden ? r.ways.filter(w => true)', /the broad line below|the loop in which/),
        kit('no broad line through the parts', '13-3', 'pins[k].length !== 2 ? []', 'pins[k].length !== 9 ? []', /the broad line below/),
        kit('a broad line as wide as the words beside it', '7-6', '{ color, width: 9, mark', '{ color, width: 40, mark', /the broad line touches/),
        kit('a brake that is not shown', '7-6', 'if (live.spin && !ways.length)', 'if (false)', /the loop in which the motor brakes/),
        kit('pale wires in the loop that brakes', '7-6', '(loop || r).wires', 'r.wires', /and carries/),
        page('Q3 between the motor and ground', '7-6', "mosfet('q3',245,108,true), mosfet('q4',245,228,true)", "mosfet('q4',245,108,true), mosfet('q3',245,228,true)"),
        page('a motor that takes 3 A', '7-6', 'ohms: 4.78', 'ohms: 7.98'),
        page('a transistor of 10 Ω', '7-6', 'ohms: 0.01', 'ohms: 10'),
        page('a right leg without its word', '7-6', "text: 'short', part: 'Q3'", "text: 'short', part: 'Q1'", /the words at a part that carries too much/),
        page('a direction the wrong way around', '7-6', "M>0?'left to right':'right to left'", "M<0?'left to right':'right to left'"),
        page('a transistor that no tap reaches', '7-6', 'toggle: label, part: label', 'toggle: label', /the switches that a tap reaches/),
        kit('a button that does not say whether it is on', '7-6', "setAttribute('aria-pressed', String(state[c.key])); lock(b); });\n                row.appendChild(b);\n            } else if (c.button)", "setAttribute('aria-pressed', 'false'); lock(b); });\n                row.appendChild(b);\n            } else if (c.button)", /the button q1/),
        kit('a diode that conducts backward', '13-3', 'r.amps[parts.indexOf(p)] >= -NONE : !(r.between(...p.n) > 1e-9)', 'r.amps[parts.indexOf(p)] <= NONE : !(r.between(...p.n) < -1e-9)'),
        kit('a coil current that grows too fast', '13-3', '(end - t) * 1e-6', '(end - t) * 1.1e-6'),
        kit('a mark beside the ramp', '13-3', 'circle(x(t), y(amps), 4,', 'circle(x(t), y(amps * 0.9), 4,', /the mark stands at/),
        page('a chart that ends below the peak of the current', '13-3', 'top: 2,', 'top: 1.5,', /the ends of the scale/),
        kit('the way of the current before the question', '13-3', 'const hidden = !!(waiting && live.hide)', 'const hidden = false', /before the answer/),
        page('D1 turned around', '13-3', "{ key: 'diode', x: 200, y: 50,", "{ key: 'diode', x: 200, y: 50, rotate: 180,"),
        page('an output of 14 V', '13-3', "labelPos: 'left', volts: 12", "labelPos: 'left', volts: 14"),
        page('Q off too late', '13-3', 'ends: [onTime,period]', 'ends: [onTime+0.2,period]', /instead of/),
        page('a coil of 9 µH', '13-3', "value: '8.1 µH'", "value: '9 µH'", /instead of/),
        page('the answer in the drawing before the question', '13-3', "text: waiting?null:[244,77,'end']", "text: [244,77,'end']", /the numbers that wait for the answer/),
        kit('a question mark without its unit', '13-3', "words.replace(/^.* /, '? ')", "'?'", /the open question in the picture/),
        page('the voltage of the source at the output', '13-3', '{ x: 300, y: 36, at: [255,50] }', '{ x: 300, y: 36, at: [85,50] }', /stands beside another wire/),
        page('a sentence that forgets the source', '13-3', 'so the source and L feed', 'so L alone feeds'),
        page('a load without its current', '13-4', ", text: [311,71,'start'] }, { x: 266", ' }, { x: 266'),
        page('a current that stands in the loop of the load', '13-4', "text: [258,24,'end']", 'text: [262,24]', /stands above a junction/),
        page('a free lesson without a way back', '13-4', "go: 'Go back up and compare 4.5 and 5 µs',", '', /the button below the answer/),
        page('a way back to a state that does not fit the task', '7-6', 'from: { q1: true, q2: false, q3: false, q4: true }', 'from: { q1: true, q2: false, q3: false, q4: false }', /the state that this button sets/),
        page('the voltage of the + input without its sign', '1-9', "anchor: 'end', at: [125,157] }", "anchor: 'end', across: 'Rcomp' }"),
        page('a sentence with the error at the + input in the place of the output', '1-9', "Math.abs(r.across('Rcomp')) * 11000", "Math.abs(r.across('Rcomp')) * 1000"),
        page('a capacitor that is charged with the whole current', '13-3', "${amps(r.through('C'))}", "${amps(r.through('L'))}"),
        kit('windings with the ratio upside down', '13-4', 'v: words[1] / words[2]', 'v: words[2] / words[1]'),
        kit('windings whose dots do not count', '13-4', 'near[0] < near[1] ? pins[k]', 'true ? pins[k]'),
        kit('a bar that is a fifth too long', '13-4', 'rect(from, 22, to - from, 14,', 'rect(from, 22, (to - from) * 1.2, 14,', /the bar goes from/),
        page('a dot at the wrong end', '13-4', "{ x: 188, y: 104, text: '●'", "{ x: 188, y: 64, text: '●'"),
        page('the energy without the square', '13-4', 'energy=(s,r,now)=>300*now*now', 'energy=(s,r,now)=>300*now', /the bar goes from/),
        page('turns of 5 : 1', '13-4', "text: '10 : 1'", "text: '5 : 1'"),
        page('a secondary that is said to carry the current of the primary', '13-4', "digits(Math.abs(r.through('Ns')))", "digits(Math.abs(now))"),
        page('a pull-up of 22 kΩ', '19-3', "value: '2.2 kΩ'", "value: '22 kΩ'"),
        page('transistors of 50 Ω', '19-3', 'ohms: 25', 'ohms: 50'),
        page('a conflict without its word', '19-3', "signs: push?['Q1','Q3']", "signs: push?['Q2','Q3']", /the words at a part that carries too much/),
        page('an output that is said to let go while it pulls', '19-3', "v==='high'?'lets go':'pulls low'", "v==='low'?'lets go':'pulls low'", /the words at Output A/),
        page('a limit above the current of the conflict', '19-3', 'limit: 0.024', 'limit: 0.24', /the largest current of a part/),
        kit('bias currents that flow out of the inputs', '1-9', "{ type: 'I', v: p.bias[1], n: [plus, ZERO] }", "{ type: 'I', v: p.bias[1], n: [ZERO, plus] }"),
        kit('a bar that begins at the left end', '1-9', '[from, to] = [x(0), x(amount)]', '[from, to] = [x(g.min), x(amount)]', /the bar goes from/),
        kit('a slider that writes its place instead of its value', '1-9', 'c.values ? c.values[+input.value] : +input.value', '+input.value'),
        page('R1 of 20 kΩ', '1-9', "x: 80, y: 110, label: 'R1', value: '10 kΩ'", "x: 80, y: 110, label: 'R1', value: '20 kΩ'"),
        page('a list that leaves out 9.09 kΩ', '1-9', '8,9.09,10', '8,9,10', /a state that the lesson speaks of/),
        page('an error with the wrong direction in words', '1-9', "(mV > 0 ? 'high' : 'low')", "(mV < 0 ? 'high' : 'low')"),
        page('the two bias currents exchanged', '1-9', 'bias: [100e-9, s.ib * 1e-9]', 'bias: [s.ib * 1e-9, 100e-9]')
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
    return list.length + 1 + plantSines();
}
function plantSines() {
    const list = [
        ['the frequency without 2π', '2 * Math.PI * hertz * p.v', 'hertz * p.v', /RC divider, across C1/],
        ['a capacitor that is a resistor', "[1 / p.v, 0] : [0, 2 * Math.PI * hertz * p.v]", "[1 / p.v, 0] : [2 * Math.PI * hertz * p.v, 0]", /RC divider, across C1/],
        ['a current that lags the voltage of a capacitor', ': [0, 2 * Math.PI', ': [0, -2 * Math.PI', /degrees of C1/],
        ['the imaginary part with one sign for both halves', 'A[2 * r][2 * c + 1] -= im', 'A[2 * r][2 * c + 1] += im', /RC divider/],
        ['a peak value in the place of the RMS value', 'Math.hypot(a, b)), phase', 'Math.SQRT2 * Math.hypot(a, b)), phase', /RC divider, across C1/],
        ['only the real part of a voltage', 'Math.hypot(a, b)), phase', 'Math.abs(a)), phase', /RC divider, across C1/],
        ['radians in the place of degrees', 'Math.atan2(b, a) * 180 / Math.PI', 'Math.atan2(b, a)', /degrees of C1/],
        ['the current of a wire in the wrong unit', 'pair(k++).map(q => q * unit)', 'pair(k++)', /2.9972/],
        ['the current of a capacitor against its voltage', '[u * g - v * s, u * s + v * g]', '[u * g + v * s, v * g - u * s]', /degrees of the current/],
        ['picofarads read as nanofarads', 'pF: 1e-12', 'pF: 1e-9', /ghost voltage at 1 ft/],
        ['nanofarads read as microfarads', 'nF: 1e-9', 'nF: 1e-6', /units mV, kHz and nF/],
        ['kilohertz read as hertz', 'kHz: 1e3', 'kHz: 1', /units mV, kHz and nF/],
        ['the largest part as the unit', 'Math.sqrt(Math.min(...sizes) * Math.max(...sizes))', 'Math.max(...sizes)', /no single solution/],
        ['the smallest part as the unit', 'Math.sqrt(Math.min(...sizes) * Math.max(...sizes))', 'Math.min(...sizes)', /no single solution/],
        ['no unit without a resistor or a capacitor', '* Math.max(...sizes)) || 1', '* Math.max(...sizes))', /a source without a load/],
        ['the first frequency for all sources', "if (hertz.size > 1) throw Error('more than one frequency');", '', /Missing expected exception/],
        ['a wire in the air with 0 V', 'return { volts: node => find(node) === find(reference) ? level(node) : null, between: (a, b) => find(a) === find(b) ? minus(', 'return { volts: node => level(node), between: (a, b) => find(a) === find(b) ? minus(', /hangs in the air/]
    ];
    for (const [what, from, to, reason] of list) {
        let found = null;
        try { sines(swap(from, to)(KIT)); } catch (e) { found = e; }
        assert(found, 'planted and not found: ' + what);
        assert.match(found.message, reason, 'found for another reason: ' + what);
        if (process.argv.includes('--list')) console.log(`one frequency, ${what}: ${String(found.message).split('\n')[0].slice(0, 150)}`);
    }
    return list.length;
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
        // Which row a control stands in, and its place there. Several switches share a row.
        const spots = [];
        live.controls.forEach((c, i) => { const same = c.toggle && i && live.controls[i - 1].toggle, last = spots[i - 1]; spots.push(same ? { k: last.k, n: last.n + 1 } : { k: i ? last.k + 1 : 0, n: 0 }); });
        spots.forEach(p => { p.row = page.locator('.lc .lc-row').nth(p.k); });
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
            // The knob of a slider that sets the time stands below the mark of the chart.
            const mark = f.querySelector('[data-mark="now"]');
            if (mark) {
                const e = f.querySelector('input'), style = getComputedStyle(e), [a, , c] = box(e), [l, r] = [a + parseFloat(style.paddingLeft), c - parseFloat(style.paddingRight)], knob = innerWidth <= 760 ? 26 : 16, [p, , q] = box(mark);
                const far = (p + q) / 2 - l - knob / 2 - (r - l - knob) * (e.value - e.min) / (e.max - e.min);
                if (Math.abs(far) > 1.5) out.push(`the mark of the chart stands ${far.toFixed(1)} px beside the knob`);
            }
            const targets = [...f.querySelectorAll('button, input')].map(e => ({ e, b: box(e) }));
            targets.forEach(({ e, b: [a, b, c, d] }, i) => {
                if (d - b < 40 || c - a < 40) out.push(`a target of ${Math.round(c - a)} by ${Math.round(d - b)} px`);
                if (e.scrollWidth > e.clientWidth + 1) out.push(`"${e.textContent}" is wider than its button`);
                targets.slice(i + 1).forEach(({ b: [p, q, r, s] }) => { if (Math.min(c, r) > Math.max(a, p) + 0.5 && Math.min(d, s) > Math.max(b, q) + 0.5) out.push('two controls lie on each other'); });
            });
            // A row with a name and its buttons takes one line.
            for (const e of f.querySelectorAll('.lc-row[role="group"], .lc-toggles')) if (new Set([...e.querySelectorAll('button')].map(b => Math.round(box(b)[1]))).size > 1 || !e.firstChild.matches("button") && box(e.firstChild)[3] - box(e.firstChild)[1] > 30) out.push(`"${e.textContent}" takes more than one line`);
            if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
            const [x, y] = box(f);
            return { out, height: Math.round(f.getBoundingClientRect().height), top: Math.round(y), places: [...f.querySelectorAll('.cm-symbol')].map(e => { const m = e.getScreenCTM(); return [m.e - x, m.f - y].map(Math.round).join(); }), words: plain(f.querySelector('.lc-say').textContent),
                // The same words at the same place of the drawing also have to stand at the same place on the screen.
                labels: Object.fromEntries([...f.querySelectorAll('.lc-view text')].map(e => { const [a, b, c, d] = box(e); return [[plain(e.textContent), e.getAttribute('x'), e.getAttribute('y'), e.parentNode.getAttribute('transform')].join('|'), [(a + c) / 2 - x, (b + d) / 2 - y]]; })),
                texts: [...f.querySelectorAll('.lc-view text')].map(e => plain(e.textContent)), values: [...f.querySelectorAll('input')].map(e => e.value) };
        });
        /* The button below the answer leads back to the drawing, and sets the state from which the reader takes the next step. */
        const back = async () => {
            const { go: name, from } = LESSONS[lesson], go = await question.evaluate(q => { const e = q.querySelector('.lc-go'), r = e && e.getBoundingClientRect(); return e && { words: e.textContent, after: e.previousElementSibling.matches('.cp-then'), lines: Math.round((r.height - 20) / 20), fits: e.scrollWidth <= e.clientWidth + 1 && r.right <= q.getBoundingClientRect().right }; });
            assert(go, where + ': no button below the task');
            assert(go.after, where + ': the button does not stand directly below the task');
            assert(go.fits && go.lines <= 1, `${where}: the button below the task takes more than one line`);
            assert.equal(clean(go.words), name, where);
            await hit(question.locator('.lc-go'));
            await page.waitForTimeout(400);
            assert(await page.evaluate(() => document.activeElement.matches('.lc input, .lc button')), where + ': the button does not lead to the first control');
            Object.assign(state, from);
            assert.equal((await look()).words, clean(context.LiveCircuit.picture(live, state).words), where + ': the state behind the button');
        };
        await toFrame();
        const before = await look();
        assert.deepEqual(before.out, [], where + ', before anything is touched');
        if (free) {
            assert.equal(await frame.locator('[aria-disabled="true"]').count(), 0, where + ': a control is locked');
            assert.equal(before.words, clean(context.LiveCircuit.picture(live, state).words), where + ': the sentence at the start');
            assert.equal(await question.locator('.lc-go').count(), 0, where + ': a button below a task that is not there yet');
            if (LESSONS[lesson].go) { await hit(question.locator('.cp-options li').first()); await back(); }
        }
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
                const [f, b] = [await frame.boundingBox(), await spots[i].row.locator(c.step || c.values ? 'input' : 'button').nth(spots[i].n).boundingBox()];
                await slide(b.x + 30, b.y + b.height / 2, touch ? b.x + 150 : f.x + f.width + 20);
                await led('a slide on ' + c.key);
                await page.waitForTimeout(500);
            }
            for (const part of live.controls.filter(c => c.part).flatMap(c => c.part).filter(n => context.LiveCircuit.picture(live, state, true).spec.parts.some(p => p.label === n))) {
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
            await back();
        }
        const first = await look(), moves = LESSONS[lesson].moves || [], labels = new Map(Object.entries(first.labels));
        assert.deepEqual(first.places, before.places, where + ': a part moves with the answer');
        const agree = async what => {
            const now = await look(), { spec, words } = context.LiveCircuit.picture(live, state);
            assert.deepEqual(now.out, [], `${where}, ${what}`);
            assert.equal(now.words, clean(words), `${where}, ${what}`);
            for (const t of spec.texts) assert(now.texts.includes(t.text), `${where}, ${what}: the drawing does not show ${t.text}`);
            assert.deepEqual([now.top, now.height], [first.top, first.height], `${where}, ${what}: the frame moves or changes its height`);
            if (moves.every(k => state[k] === live.start[k])) {
                assert.deepEqual(now.places, first.places, `${where}, ${what}: a part moves`);
                for (const [key, [x, y]] of Object.entries(now.labels)) {
                    const old = labels.get(key) || labels.set(key, [x, y]).get(key), far = Math.hypot(x - old[0], y - old[1]);
                    assert(far <= 1, `${where}, ${what}: the label "${key.split('|')[0]}" moves by ${far.toFixed(1)} px`);
                }
            }
            touched++;
        };
        await agree('the start');
        for (const [i, c] of live.controls.entries()) {
            const { row, n: place } = spots[i], buttons = row.locator('button'), one = buttons.nth(place);
            if (c.step || c.values) {
                const { min, max, step } = c.values ? { min: 0, max: c.values.length - 1, step: 1 } : c, value = v => c.values ? c.values[v] : +v.toFixed(6), read = async () => value(Number(await input.inputValue()));
                const input = row.locator('input'), b = await input.boundingBox(), knob = await page.evaluate(() => innerWidth <= 760 ? 26 : 16), [before, after] = await input.evaluate(e => ['paddingLeft', 'paddingRight'].map(k => parseFloat(getComputedStyle(e)[k])));
                for (const part of [1, 0.75, 0.5, 0.25, 0]) {
                    const want = min + Math.round((max - min) * part / step) * step;
                    await at(b.x + before + knob / 2 + (b.width - before - after - knob) * (want - min) / (max - min), b.y + b.height / 2);
                    state[c.key] = await read();
                    assert(Math.abs(Number(await input.inputValue()) - want) <= step + 1e-9, `${where}: a touch at ${want} sets ${state[c.key]}`);
                    await agree(`${c.key} = ${state[c.key]}`);
                }
                await input.focus();
                for (const [key, want] of [['End', max], ['Home', min], ['ArrowRight', min + step]]) { await page.keyboard.press(key); await rest(); state[c.key] = await read(); assert(Math.abs(state[c.key] - value(want)) < 1e-9, `${where}: the key ${key} sets ${state[c.key]}`); await agree('the key ' + key); }
                assert.equal(clean(await input.getAttribute('aria-valuetext')), `${state[c.key]} ${c.unit}`);
            } else if (c.button || c.toggle) {
                for (let n = 0; n < 2; n++) { await hit(one); state[c.key] = !state[c.key]; await agree(`the button ${c.key}`); }
                await one.focus(); await page.keyboard.press('Space'); await rest(); state[c.key] = !state[c.key]; await agree('the space bar');
                // The symbol works like the button, in the middle and in the corners of an area of 44 by 44 pixels.
                for (const [dx, dy] of [[0, 0], [21, 21], [-21, -21], [21, -21], [-21, 21], [0, 0]]) { const [x, y] = await symbol(c.part); await at(x + dx, y + dy); state[c.key] = !state[c.key]; await agree(`a tap on ${c.part}, ${dx} and ${dy} beside its middle`); }
                const battery = await page.evaluate(() => { const m = document.querySelector('.lc .cm-battery, .lc .cm-ground').getScreenCTM(); return [m.e, m.f]; });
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
            // A tap on a drawn transistor moves this slider or this choice too.
            const drawnNow = () => context.LiveCircuit.picture(live, state).spec.parts.map(p => p.label);
            if (c.tap) for (const part of [].concat(c.part)) for (const [dx, dy] of [[0, 0], [21, 21], [-21, -21]]) {
                if (!drawnNow().includes(part)) continue;
                const [x, y] = await symbol(part);
                await at(x + dx, y + dy); state[c.key] = c.tap(state[c.key]); await agree(`a tap on ${part}, ${dx} and ${dy} beside its middle`);
                if (!touch) assert.equal(await cursor(await symbol(part)), 'pointer', `${where}: the cursor on ${part}`);
            }
        }
        // With two controls, every pair. A long slider is set to its two ends for that.
        const ends = live.controls.filter(c => c.step || c.values).map(c => [c.key, c.values ? [c.values[0], c.values[c.values.length - 1]] : [c.min, c.max]]);
        if (live.controls.length > 1) for (const s of context.LiveCircuit.states(live).filter(s => ends.every(([k, list]) => list.includes(s[k])))) {
            for (const [i, c] of live.controls.entries()) if (state[c.key] !== s[c.key]) {
                const { row, n } = spots[i];
                if (c.step || c.values) { await row.locator('input').focus(); await page.keyboard.press(s[c.key] === ends[0][1][0] ? 'Home' : 'End'); await rest(); }
                else await hit(row.locator('button').nth(c.button || c.toggle ? n : c.choices.findIndex(q => q[0] === s[c.key])));
                state[c.key] = s[c.key];
            }
            await agree(JSON.stringify(s));
        }
        assert.deepEqual(errors, [], where);
        return { touched, line: `  ${where}: ${touched} states, the frame is ${first.height} px high and begins at ${first.top} px` };
    } finally { await page.context().close(); }
}

const SMALL = [390, 664];
/* The planted mistakes of the browser part, each with the changed text of its file. The part without a browser builds this list
   too, so a line that is no longer in the file is noticed at once. */
function pagePlants(get = read) {
    const kit = 'assets/live-circuit.js', css = 'assets/styles.css';
    const list = [
        ['a locked slider that does not react to a finger', '33-4', kit, "bars.addEventListener('click', () => { if (waiting) lead(); });", '', /does not lead to the question/],
        ['a locked slider that ignores the keys', '33-4', kit, 'if (waiting && /^(Arrow|Page|Home|End|Enter| )/.test(e.key)) { e.preventDefault(); lead(); }', 'if (waiting) e.preventDefault();', /does not lead to the question/],
        ['a locked switch that works', '33-1', kit, 'if (!waiting) state[key] = value;', 'state[key] = value;', /a locked control changes the circuit/],
        ['a question that comes into view without the focus', '33-7', kit, 'words.focus({ preventScroll: true });', '', /does not lead to the question/],
        ['a question that gets the focus outside the window', '33-7', kit, "question.scrollIntoView({ block: 'nearest' });", '', /does not lead to the question/],
        ['a second quick tap that answers the question', '33-1', kit, "question.addEventListener('click', early, true);", '', /the second one answers the question/],
        ['controls that stay locked after the answer', '33-8', kit, 'waiting = false; show();', 'show();', /the controls stay locked/],
        ['a button that does not lead back to the drawing', '33-8', kit, "frame.scrollIntoView({ block: 'start' });", '', /is outside the window/],
        ['a frame that changes its height', '33-2', kit, "art().roomFor(frame, say, ", '(() => {})(frame, say, ', /the frame moves or changes its height/],
        ['a slider 30 px high', '33-4', css, 'height: 44px; margin: 0; padding: 19px 0;', 'height: 30px; margin: 0; padding: 12px 0;', /a target of \d+ by 30 px/],
        ['a sentence below the window', '33-7', css, '.lc { display: grid; gap: 6px 32px;', '.lc { display: grid; gap: 190px 32px;', /is outside the window/],
        ['a choice that looks like the others', '33-8', css, '.lc-row .ga-step-button[aria-pressed="true"] { background: var(--accent);', '.lc-row .ga-step-button[aria-pressed="true"] {', /cannot be told from the others/],
        ['letters that are too small', '33-2', 'assets/schematic-normalize.js', '(svg.dataset.figureStyle ? 13 : 12)/pixels', '9/pixels', /px high/],
        ['numbers without room, which are moved away', '33-7', kit, 'texts.push({ x: o.x, y: o.y,', 'texts.push({ x: 100, y: 100,', /px beside its place/],
        ['labels that lie on each other', '33-7', 'assets/schematic-normalize.js', 'const labels = [], boxes = [], moving = [];', "for (const e of svg.querySelectorAll('.cm-label text')) e.setAttribute('y', 100);\n        return;", / lies on /],
        ['a drawn switch that ignores a tap', '33-1', kit, 'change(c.key, c.tap ? c.tap(state[c.key]) : !state[c.key]);\n', '\n', /a tap on S1, 0 and 0/],
        ['a drawn switch with a small tap area', '33-7', kit, 'q.x <= Math.max(28, 30 * m.a) && q.y <= 28', 'q.x <= 18 && q.y <= 18', /a tap on S1, 21 and 21/],
        ['a drawn switch that also reacts beside its symbol', '33-1', kit, 'q.x <= Math.max(28, 30 * m.a) && q.y <= 28', 'q.x <= 200 && q.y <= 200', /a tap on the battery/],
        ['a locked drawn switch without an effect', '33-1', kit, 'if (waiting) { lead(); return; }', 'if (waiting) return;', /on the drawn S1: it does not lead to the question/],
        ['a tap on the symbol whose answer is below the window', '33-1', kit, "frame.scrollIntoView({ block: 'nearest' });", '{};', /is outside the window/],
        ['a locked slider that does not react to a slide', '33-4', kit, '{ asked = true; lead(); }', '{ asked = true; }', /a slide on r2: it does not lead to the question/],
        ['a locked slider that does not react to a slide of the mouse', '33-4', kit, '{ asked = true; lead(); }', '{ asked = true; }', /a slide on r2: it does not lead to the question/, [1280, 800]],
        ['a quick slide that swallows the next tap', '33-4', kit, ' && sideways(e.touches[0])) e.preventDefault();', ' && sideways(e.touches[0])) e;', /the tap after a quick slide is lost/],
        ['the same on a row of buttons', '33-8', kit, ' && sideways(e.touches[0])) e.preventDefault();', ' && sideways(e.touches[0])) e;', /the tap after a quick slide is lost/],
        ['a locked control that stops the page from scrolling', '33-4', kit, ' && sideways(e.touches[0])) e.preventDefault();', ') e.preventDefault();', /does not scroll the page/],
        ['a drawn switch without a pointer', '33-7', kit, "under(e) ? 'pointer' : ''", "''", /the cursor on the locked S1/, [1280, 800]],
        ['a button far below its task', '33-8', kit, "question.querySelector('.cp-then').after(go);", 'question.appendChild(go);', /does not stand directly below the task/],
        ['a button with too long a name', '33-7', kit, "'ga-step-button lc-go', live.go", "'ga-step-button lc-go', live.go + ' whether the output stays where it was'", /takes more than one line/],
        ['a drawing that grows with its letters after the page has scrolled', '7-6', kit, 'requestAnimationFrame(() => requestAnimationFrame(whole));', '', /is outside the window/],
        ['a drawn transistor that ignores a tap', '13-3', kit, 'c.tap ? c.tap(state[c.key]) :', 'c.tap ? state[c.key] :', /a tap on Q, 0 and 0/],
        ['a second transistor that ignores a tap', '19-3', kit, '[].concat(c.part).map(', '[].concat(c.part).slice(0, 1).map(', /the drawn Q2/],
        ['four buttons on two lines', '7-6', css, '.lc-toggles .ga-step-button { flex: 1; }', '.lc-toggles .ga-step-button { flex: 1 0 45%; }', /takes more than one line/],
        ['an open lesson without a way back', '7-6', kit, '(live.wait || live.go) && el.parentNode', 'live.wait && el.parentNode', /no button below the task/],
        ['a way back that leaves the switches as they were', '7-6', kit, 'Object.assign(state, live.from); show();', '', /the state behind the button/],
        ['a knob beside the mark of the chart', '13-3', css, 'padding-left: calc(50% - var(--wide) * .3581 - var(--knob) / 2);', '', /px beside the knob/],
        ['the same with the knob of a phone on a large screen', '13-3', css, '.lc-slider { --knob: 16px;', '.lc-slider { --knob: 26px;', /px beside the knob/, [1043, 800]],
        ['a slider that is wider than its chart', '13-3', css, '--wide: min(100%, 430px);', '--wide: 100%;', /px beside the knob/, [900, 800]],
        ['a caption that a large arrow pushes away', '13-4', 'lessons/module-13/lesson-04.html', "{ x: 240, y: 226, text: 'Output side'", "{ x: 240, y: 223, text: 'Output side'", /the label "Output side" moves/],
        ['a knob that springs back', '1-9', kit, 'input.value = place();', 'input.value = 0;', /a touch at \d+ sets 0/]
    ];
    return list.map(([what, lesson, file, from, to, reason, size = SMALL]) => ({ what, lesson, file, text: swap(from, to)(get(file)), reason, size }));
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
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), address = `http://127.0.0.1:${server.address().port}`;
    let touched = 0;
    const list = pagePlants();
    try {
        for (const size of [SMALL, [390, 844], [1043, 800], [1280, 800]]) for (const lesson of Object.keys(LESSONS)) { const got = await visit(app, address, lesson, size); touched += got.touched; console.log(got.line); }
        for (const { what, lesson, file, text, reason, size } of list) {
            served.set(file, text);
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
    sines();
    // Every lesson with a live circuit is in the list above, and every page loads the file.
    const users = fs.readdirSync('lessons').filter(d => /^module-\d+$/.test(d)).flatMap(d => fs.readdirSync(path.join('lessons', d)).filter(f => /LiveCircuit\.mount\(/.test(read(path.join('lessons', d, f)))).map(f => `${+d.slice(7)}-${+/\d+/.exec(f)[0]}`));
    assert.deepEqual(users.sort(), Object.keys(LESSONS).sort(), 'lessons with a live circuit');
    for (const [file, what] of [['index.html', /assets\/live-circuit\.js\?v=/], ['tools/build-standalone.js', /'assets\/live-circuit\.js'/], ['tools/validate-schematics.js', /'live-circuit\.js'/], ['tools/solve-dc.js', /require\('\.\.\/assets\/live-circuit\.js'\)/], ['assets/styles.css', /\.lc \.cm-label text \{ font-size: 14px;/]]) assert(what.test(read(file)), `${file} does not name live-circuit.js or its styles`);
    const total = { states: 0, numbers: 0, arrows: 0 };
    for (const lesson of Object.keys(LESSONS)) { const { said, count } = inspect(lesson); for (const k in total) total[k] += count[k]; operate(lesson, said); }
    const planted = plant(), waiting = pagePlants().length;
    assert.throws(() => pagePlants(f => read(f).replace('const labels = ', 'const words = ')), /no longer fits: const labels = /);
    const page = process.argv.includes('--browser') && await browser();
    console.log(`PASS - live circuits in ${users.length} lesson(s): ${total.states} states read from the picture and solved again with fractions, ${total.numbers} printed numbers and ${total.arrows} arrows agree. The solver for one frequency gives the ghost voltages of the formula. ${planted} planted mistakes are all found, and ${waiting} more for the browser part still fit their files.` + (page ? ` In the browser ${page.touched} states were set by touch, mouse and keyboard, with the answer in view, and ${page.planted} planted mistakes are all found.` : ' The browser part needs --browser.'));
})().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
module.exports = { inspect, scan, solve, LESSONS };

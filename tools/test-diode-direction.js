#!/usr/bin/env node
/**
 * test-diode-direction - a one-way part drawn the wrong way round.
 *
 * Why this exists
 * ---------------
 * Lesson 05-09 drew its flyback diode with the anode on VCC, so the diode would
 * have shorted the supply as soon as the transistor turned on. Its Baker clamp
 * and the Zener reference in 12-06 were backwards as well, and 02-01 drew its
 * photodiode with the current going the opposite way from its own formula.
 * Every pin was wired, so no other check could see it.
 *
 * This reads the nets back from the wires of every drawing, in both formats,
 * and applies the rules a circuit reader would:
 *
 *   1. A diode across a coil that runs to a supply has its cathode there. Across
 *      a coil that runs to ground, its anode is on ground.
 *   2. A Zener diode with one end on ground has its anode there. The TVS symbol
 *      here is the two-way kind, so it has no direction to check.
 *   3. A diode from base to collector has its anode on the base of an NPN, or
 *      its cathode on the base of a PNP.
 *   4. A photodiode on a positive supply has its cathode there.
 *   5. A diode across an NMOS has its anode at the source. Across a PMOS, at
 *      the drain.
 *   6. No diode runs straight from a supply to ground in its forward direction.
 *
 * These rules reach a decision about only some of the parts. The result says how
 * many. test-circuit-connections holds the direction of all the others to the
 * circuit on record.
 *
 * It also checks the exact connections of two redrawn circuits, pin by pin.
 *
 *   node tools/test-diode-direction.js
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.chdir(path.dirname(__dirname));
const { render } = require('./test-diagram-geometry');
const { netsOf, partsOf, paths } = require('./drawn-circuit');

const ONE_WAY = /^(diode|schottky|led|zener|photodiode)$/;

/** Every one-way part of a figure that breaks a rule, how many were read, and how many a rule could judge. */
function reversed(figure) {
    const net = netsOf(figure), all = partsOf(figure);
    const nets = (type, pin) => new Set(all.filter(p => p.type === type).map(p => net(p.terminals[pin])).filter(n => n !== null));
    const supply = nets('vcc', 'vcc'), ground = nets('ground', 'gnd');
    const faults = [], parts = all.filter(p => ONE_WAY.test(p.type) && p.terminals);
    const across = (ends, a, k) => ends.includes(a) && ends.includes(k) && a !== k, judged = new Set();
    for (const d of parts) {
        const a = net(d.terminals.anode), k = net(d.terminals.cathode);
        const bad = why => faults.push(`${d.label || d.type} at ${d.x},${d.y}: ${why}`);
        if (a === null || k === null || a === k) continue;
        const applies = when => { if (when) judged.add(d); return when; };
        applies((supply.has(a) && ground.has(k)) || (supply.has(k) && ground.has(a)));
        applies(d.type === 'zener' && ground.has(a) !== ground.has(k));
        applies(d.type === 'photodiode' && supply.has(a) !== supply.has(k));
        if (supply.has(a) && ground.has(k)) bad('conducts straight from the supply to ground');
        if (d.type === 'zener' && ground.has(k) && !ground.has(a)) bad('has its cathode on ground');
        if (d.type === 'photodiode' && supply.has(a)) bad('has its anode on a positive supply');
        for (const p of all) {
            const t = p.terminals;
            if (!t) continue;
            if (/^inductor/.test(p.type) || p.type === 'relay') {
                const ends = p.type === 'relay' ? [net(t.coil1), net(t.coil2)] : [net(t.a), net(t.b)];
                applies(across(ends, a, k) && [a, k].some(n => supply.has(n) || ground.has(n)));
                if (across(ends, a, k) && supply.has(a)) bad('is across a coil with its anode on the supply');
                if (across(ends, a, k) && ground.has(k)) bad('is across a coil with its cathode on ground');
            }
            if (/^(npn|pnp)$/.test(p.type) && d.type !== 'photodiode') {
                const base = net(t.base), collector = net(t.collector);
                if (applies(across([base, collector], a, k)) && a !== (p.type === 'npn' ? base : collector)) bad('is backwards between base and collector');
            }
            if (/^(nmos|pmos)$/.test(p.type)) {
                const source = net(t.source), drain = net(t.drain);
                if (applies(across([source, drain], a, k)) && a !== (p.type === 'nmos' ? source : drain)) bad('is backwards across a MOSFET');
            }
        }
    }
    return { faults, count: parts.length, judged: judged.size };
}

/** Redrawn circuits with no transistor in them, pin by pin. */
const expected = {
    'lessons/module-02/lesson-01.html#tia-schematic':
        'Cf.a Cpd.b Rf.a U1.in_neg photodiode.anode | Cf.b Rf.b Vout.a U1.out | Cpd.a +Vbias.vcc photodiode.cathode | ground.gnd U1.in_pos | open U1.vcc | open U1.vee',
    'lessons/module-02/lesson-04.html#schmitt-schematic':
        'Rfb.a Rlower.b U1.in_pos | Rfb.b Rpull.b U1.out Vout.a | Rlower.a Vref.a | Rpull.a VCC.vcc | U1.in_neg Vin.a'
};

const files = [];
(function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p); else if (p.endsWith('.html')) files.push(p);
    }
})('lessons');

const failures = [], found = new Map();
let drawings = 0, count = 0, judged = 0;
for (const file of files) for (const [id, figure] of render(file, undefined, true).figures) {
    if (!figure.spec && !(figure.wires || []).length) continue;
    const name = file + '#' + id, got = reversed(figure);
    found.set(name, figure);
    if (got.count) { drawings++; count += got.count; judged += got.judged; }
    failures.push(...got.faults.map(f => `${name}: ${f}`));
}
const sorted = s => s.split(' | ').map(g => g.startsWith('open ') ? g : g.split(' ').sort().join(' ')).sort().join(' | ');
for (const [name, want] of Object.entries(expected)) {
    const figure = found.get(name), got = figure && figure.spec ? paths(figure) : 'nothing';
    if (sorted(got) !== sorted(want)) failures.push(`${name}:\n      drawn    ${got}\n      expected ${want}`);
}
if (failures.length) {
    console.log(`FAIL - ${failures.length} one-way parts or redrawn circuits are wrong:`);
    failures.forEach(f => console.log('  ' + f));
    process.exit(1);
}
assert(drawings >= 45 && count >= 60, `read only ${count} one-way parts in ${drawings} drawings`);
assert(judged >= 16, `the rules reached only ${judged} parts`);

// Each rule has to notice its own fault. Turn one part round in a small circuit.
const V = { key: 'vcc', x: 100, y: 10 }, G = { key: 'ground', x: 100, y: 190 };
const cases = {
    'a flyback diode': [{ parts: [V, { key: 'inductor', x: 100, y: 65, rotate: 90 }, { key: 'diode', x: 160, y: 65, rotate: 270 }],
        wires: [[[100, 20], [100, 40]], [[100, 40], [160, 40]], [[100, 90], [160, 90]]] }, 'diode'],
    'a Zener reference': [{ parts: [{ key: 'zener', x: 100, y: 155, rotate: 270 }, G], wires: [[[100, 130], [40, 130]], [[100, 180], [140, 180]]] }, 'zener'],
    'a base clamp': [{ parts: [{ key: 'npn', x: 100, y: 100 }, { key: 'schottky', x: 90, y: 50 }],
        wires: [[[75, 100], [65, 100], [65, 50]], [[115, 65], [115, 50]]] }, 'schottky'],
    'a photodiode': [{ parts: [V, { key: 'photodiode', x: 100, y: 65, rotate: 270 }], wires: [[[100, 20], [100, 40]], [[100, 90], [160, 90]]] }, 'photodiode'],
    'a body diode': [{ parts: [{ key: 'nmos', x: 85, y: 100 }, { key: 'diode', x: 160, y: 100, rotate: 270 }],
        wires: [[[100, 65], [160, 65], [160, 75]], [[100, 135], [160, 135], [160, 125]]] }, 'diode'],
    'a diode across the supply': [{ parts: [V, { key: 'diode', x: 100, y: 100, rotate: 270 }, G], wires: [[[100, 20], [100, 75]], [[100, 125], [100, 180]]] }, 'diode']
};
for (const [name, [spec, key]] of Object.entries(cases)) {
    assert.deepEqual(reversed({ spec }).faults, [], name + ' the right way round was refused');
    const turned = { ...spec, parts: spec.parts.map(p => p.key === key ? { ...p, rotate: ((p.rotate || 0) + 180) % 360 } : p) };
    assert(reversed({ spec: turned }).faults.length > 0, name + ' the wrong way round was not detected');
}

console.log(`PASS - ${judged} of ${count} one-way parts are where a rule applies, and all ${judged} point the right way. ${Object.keys(expected).length} redrawn circuits have the expected connections. ` +
    `Self-test: ${Object.keys(cases).length} parts turned round and refused.`);

#!/usr/bin/env node
'use strict';
// Trace power and filter circuits as a reader sees them: every pin, grouped by net.
// Each circuit must also be refused after any one wire is taken out, and after two
// of its nets are joined.
const assert = require('assert');
const { render, issues } = require('./test-diagram-geometry');
const { netsOf, partsOf, paths } = require('./drawn-circuit');

const EXPECTED = {
    'lessons/module-14/lesson-04.html#boost-schematic': [
        'Cout.a D1.cathode Rload.a', 'Cout.b ground.gnd', 'D1.anode L1.b Q1.drain', 'L1.a Vin.plus', 'Q1.gate Vpwm.plus',
        'Q1.source ground.gnd', 'Rload.b ground.gnd', 'Vin.minus ground.gnd', 'Vpwm.minus ground.gnd'],
    // C1 returns from the output to the R1 and R2 junction. R2 is not bypassed.
    'lessons/module-25/lesson-15.html#daq-antialias': [
        'C1.a R1.b R2.a', 'C1.b U1.in_neg U1.out Vout.a', 'C2.a R2.b U1.in_pos', 'C2.b ground.gnd', 'R1.a Vin.a', 'open U1.vcc', 'open U1.vee'],
    // The phase outputs run to the motor block, so each has two pins here.
    'lessons/module-25/lesson-06.html#motor-three-phase': [
        'Cdc.a QHU.drain QHV.drain QHW.drain VDC.a', 'Cdc.b ground.gnd',
        ...['U', 'V', 'W'].flatMap(p => [`GH${p}.a QH${p}.gate`, `GL${p}.a QL${p}.gate`, `QH${p}.source QL${p}.drain`, `QL${p}.source Rs${p}.a`, `Rs${p}.b ground.gnd`])],
    'lessons/module-13/lesson-07.html#type3-template': [
        'C1.a R2.b', 'C1.b C3.b EA.out Ve.a', 'C2.a R3.b', 'C2.b C3.a EA.in_neg R1.b R2.a R4.a', 'EA.in_pos Vref.a', 'R1.a R3.a Vo.a',
        'R4.b ground.gnd', 'open EA.vcc', 'open EA.vee'],
    'lessons/module-13/lesson-08.html#bridge-rectifier-template': [
        'AC.minus D2.anode D4.cathode', 'AC.plus D1.anode D3.cathode', 'Cbulk.a D1.cathode D2.cathode DC.a Load.a', 'Cbulk.b D3.anode D4.anode DC.a Load.b']
};
const sorted = list => [...list].sort().join(' | ');

const toBlock = (spec, wire) => (spec.blocks || []).some(b => wire.at(-1)[1] === b.y - b.h / 2 && Math.abs(wire.at(-1)[0] - b.x) < b.w / 2);

let cuts = 0, joins = 0;
function trace(name, figure, want) {
    assert(figure && figure.spec, name + ' is not drawn');
    const same = spec => paths({ spec }) === sorted(want), { spec } = figure;
    assert.equal(paths(figure), sorted(want), name);
    spec.wires.forEach((_, i) => {
        // The motor wires end on a block, which has no pins. They are traced below.
        if (toBlock(spec, spec.wires[i])) return;
        assert(!same({ ...spec, wires: spec.wires.filter((__, k) => k !== i) }), `${name}: losing wire ${i} was not detected`);
        cuts++;
    });
    const net = netsOf(figure), pins = new Map();
    for (const p of partsOf(figure)) for (const at of Object.values(p.terminals)) { const n = net(at); if (n !== null && !pins.has(n)) pins.set(n, at); }
    const [first, ...rest] = pins.values();
    for (const at of rest) {
        assert(!same({ ...spec, wires: [...spec.wires, [[first.x, first.y], [at.x, at.y]]] }), `${name}: joined nets were not detected`);
        joins++;
    }
}
const pages = {};
for (const [name, want] of Object.entries(EXPECTED)) {
    const [file, id] = name.split('#');
    trace(name, (pages[file] ||= render(file, undefined, true)).figures.get(id), want);
}
// Each phase reaches the motor. Its wire must end on the block.
{
    const { spec } = pages['lessons/module-25/lesson-06.html'].figures.get('motor-three-phase'), net = netsOf({ spec });
    const ends = spec.wires.filter(w => toBlock(spec, w)).map(w => w.at(-1));
    assert.equal(ends.length, 3, 'three phases at the motor');
    const parts = partsOf({ spec }), pin = (label, name) => net(parts.find(p => p.label === label).terminals[name]);
    assert.deepEqual(ends.map(([x, y]) => net({ x, y })), ['U', 'V', 'W'].map(p => pin('QH' + p, 'source')), 'phase order at the motor');
}

// The low-pass ladder at every order the page offers: capacitors to ground, no inductor bypassed.
const file = 'lessons/module-21/lesson-05.html';
const { document } = render(file);
const slider = document.getElementById('lc-order');
const [low, high] = ['min', 'max'].map(a => Number(slider.getAttribute(a)));
assert.deepEqual([low, high], [2, 5], 'ladder orders on the page');
for (let order = low; order <= high; order++) {
    const page = render(file, html => html.replace(/(id="lc-order"[^>]*value=")[^"]+/, `$1${order}`), true);
    const [name, figure] = [...page.figures].find(([, f]) => f.spec && f.spec.title.startsWith(`Order ${order} `)) || [];
    assert(figure, `no order ${order} ladder`);
    assert.deepEqual(issues(figure), [], name);
    const nodes = Array.from({ length: Math.floor(order / 2) + 1 }, () => []), caps = Math.ceil(order / 2), coils = Math.floor(order / 2);
    for (let i = 1; i <= caps; i++) nodes[i - 1].push(`C${i}.a`);
    for (let i = 1; i <= coils; i++) { nodes[i - 1].push(`L${i}.a`); nodes[i].push(`L${i}.b`); }
    nodes[0].push('In.a');
    nodes.at(-1).push('Out.a');
    trace(`order ${order} ladder`, figure, [...nodes.map(n => n.sort().join(' ')), ...Array.from({ length: caps }, (_, i) => `C${i + 1}.b ground.gnd`)]);
    // Neither terminal may be drawn over a part.
    const parts = partsOf(figure);
    for (const p of parts.filter(q => q.key === 'port')) for (const q of parts.filter(r => r.key === 'inductor'))
        assert(Math.abs(p.x - q.x) >= 40, `order ${order}: ${q.label} is drawn over ${p.label}`);
}
console.log(`PASS - boost, anti-alias filter, three-phase stage, Type III compensator, rectifier and ladder orders ${low} to ${high} are wired as they should be. ` +
    `Self-test: ${cuts} missing wires and ${joins} joined nets refused.`);

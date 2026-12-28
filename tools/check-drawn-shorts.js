#!/usr/bin/env node
/**
 * check-drawn-shorts - two nets joined because one wire was drawn over another.
 *
 * Why this exists
 * ---------------
 * Both Wilson mirror drawings in lesson 05-12 sent Q3's emitter to the base
 * node along the height of Q2's collector. That is where the input wire
 * already was, so the picture tied Iref, all three bases and Q3's emitter
 * together. Every pin was on a net, no wire stopped short, no label was
 * covered, and the comments described the right circuit: every other drawing
 * check passed.
 *
 * This renders each lesson, reads the nets back from the wires as drawn, and
 * checks six things, in both drawing formats:
 *
 *   1. No bipolar transistor has its emitter wired to its base or collector.
 *      Either leaves it doing nothing, and it is what a short looks like.
 *   2. The current mirrors in 05-12 have exactly the connections they should.
 *   3. Every drawing named in fixtures/transistor-drawings.json is still there,
 *      in the format it is listed under, with its own number of transistors.
 *      A total alone would let a new drawing hide a missing one.
 *   4. A circuit redrawn from the older format as component models is listed
 *      under "moved", with the exact connections of every panel that replaced
 *      it. That is the only way out of the older list.
 *   5. No op amp or comparator has its two inputs joined, and no two-pin part
 *      has both ends on one net. The instrumentation amplifier in 02-02 ran
 *      both of U3's inputs down one line for as long as it was published. No
 *      two contacts of a changeover switch are joined either. A lesson about
 *      a stray wire draws the fault as a part, stray_contact. A plain wire
 *      around a switch is refused there too, because it does not show where
 *      the fault is.
 *   6. No switch, when it closes, joins the two ends of a battery or voltage
 *      source. The balancer in 15-02 was drawn with S2 across Cell 2.
 *
 * Wires join where one ends on another, where they overlap, or where a dot
 * marks a crossing. A crossing with no dot is not a connection.
 *
 *   node tools/check-drawn-shorts.js
 */

'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

process.chdir(path.dirname(__dirname));
const { render, targets } = require('./test-diagram-geometry');
const { checkDrawings } = require('./check-diagram-nets');
const { netsOf, partsOf, paths } = require('./drawn-circuit');

const bipolar = figure => partsOf(figure).filter(c => /^(npn|pnp)$/.test(c.type) && c.terminals);

function shorted(figure) {
    const net = netsOf(figure);
    return bipolar(figure).filter(q => {
        const e = net(q.terminals.emitter);
        return e !== null && (e === net(q.terminals.base) || e === net(q.terminals.collector));
    });
}

const pair = p => { const t = p.terminals || {}, k = Object.keys(t); return t.in_pos && t.in_neg ? [t.in_pos, t.in_neg] : k.length === 2 ? [t[k[0]], t[k[1]]] : null; };
/** The pins of a part that must not share a net: a pair, or every two contacts of a changeover switch. A busbar is one conductor, so its ends do. */
const apart = p => { const t = p.terminals || {}; return p.type === 'busbar' ? [] : p.type === 'switch_spdt' ? [[t.common, t.no], [t.common, t.nc], [t.no, t.nc]] : pair(p) ? [pair(p)] : []; };
/** Parts that a wire bypasses: op amps with joined inputs, two-pin parts with both ends on one net, joined contacts. */
function bypassed(figure) {
    const net = netsOf(figure);
    return partsOf(figure).filter(p => apart(p).some(([a, b]) => { const n = net(a); return n !== null && n === net(b); }));
}

/** Switches that would short a battery or a voltage source as soon as they close. */
function shorting(figure) {
    const net = netsOf(figure), all = partsOf(figure);
    const sources = all.filter(p => /^(battery|vsource|acsource)$/.test(p.type)).map(p => [net(p.terminals.plus), net(p.terminals.minus)]);
    const closes = p => { const t = p.terminals; return p.type === 'switch_spdt' ? [[t.common, t.no], [t.common, t.nc]] : p.type === 'switch_spst' ? [[t.a, t.b]] : []; };
    return all.filter(p => closes(p).some(([a, b]) => { const m = net(a), n = net(b); return m !== null && n !== null && sources.some(([u, v]) => (u === m && v === n) || (u === n && v === m)); }));
}

/** Pins grouped by net, e.g. "Q1.b Q1.c Q2.b Q3.e | Q1.e Q2.e | ...". */
function connections(figure, names) {
    const net = netsOf(figure), groups = new Map();
    bipolar(figure).forEach((q, i) => ['base', 'collector', 'emitter'].forEach(pin => {
        const n = net(q.terminals[pin]);
        assert.notEqual(n, null, `${names[i]} ${pin} is not wired`);
        groups.set(n, (groups.get(n) || []).concat(`${names[i]}.${pin[0]}`));
    }));
    return [...groups.values()].map(g => g.sort().join(' ')).sort().join(' | ');
}

const register = require('./fixtures/transistor-drawings.json');
// What the sweep read when it was last reviewed. Raise these when lessons gain circuits.
const FLOOR = { drawings: 672, transistors: 174, moved: 76, pairs: 2176, switches: 38, amps: 151 };

/**
 * Compare what was drawn with the named register. `found` maps "file#id" to its
 * figure, for every drawing that holds a bipolar transistor.
 */
function census(found) {
    const wrong = [];
    for (const [format, listed] of [['older', register.older], ['component', register.component]]) {
        for (const [name, want] of Object.entries(listed)) {
            const figure = found.get(name);
            const got = figure ? bipolar(figure).length : 0;
            if (!got) wrong.push(`${name}: no transistor drawn, expected ${want}`);
            else if (!!figure.spec !== (format === 'component')) wrong.push(`${name}: not drawn in the ${format} format it is listed under`);
            else if (got !== want) wrong.push(`${name}: ${got} transistors drawn, expected ${want}`);
        }
    }
    for (const [name, figure] of found) if (!figure.spec && !(name in register.older))
        wrong.push(`${name}: a transistor drawing in the older format that the register does not name`);
    for (const [name, move] of Object.entries(register.moved)) {
        if (name in register.older) wrong.push(`${name}: listed both as older and as moved`);
        if (!Object.keys(move.panels).length) wrong.push(`${name}: moved, but no panel replaces it`);
        for (const [panel, want] of Object.entries(move.panels)) {
            const figure = found.get(panel);
            const got = figure && figure.spec ? paths(figure) : 'nothing';
            if (got !== want) wrong.push(`${panel}, which replaces ${name}:\n      drawn    ${got}\n      expected ${want}`);
            else if (bipolar(figure).length !== move.transistors) wrong.push(`${panel}, which replaces ${name}: ${bipolar(figure).length} transistors drawn, but the move claims ${move.transistors}`);
        }
    }
    return wrong;
}

const MIRRORS = 'lessons/module-05/lesson-12.html';
const WILSON = 'Q1.b Q1.c Q2.b Q3.e | Q1.e Q2.e | Q2.c Q3.b | Q3.c';
const expected = {
    'sch-simple-mirror': [['Q1', 'Q2'], 'Q1.b Q1.c Q2.b | Q1.e Q2.e | Q2.c'],
    'sch-wilson-mirror': [['Q1', 'Q2', 'Q3'], WILSON],
    'sch-wilson-detail': [['Q1', 'Q2', 'Q3'], WILSON],
    'sch-cascode-mirror': [['Q3', 'Q4', 'Q1', 'Q2'],
        'Q1.b Q1.c Q2.b Q3.e | Q1.e Q2.e | Q2.c Q4.e | Q3.b Q3.c Q4.b | Q4.c']
};

function walk(dir, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(p, out); else if (p.endsWith('.html')) out.push(p);
    }
    return out;
}

const failures = [];
const inspected = new Set(), found = new Map();
let drawings = 0, transistors = 0, models = 0, modelBJTs = 0, pairs = 0, switches = 0;
const amps = { older: 0, component: 0 };
for (const file of walk('lessons')) {
    const { figures } = render(file, undefined, true);
    for (const [id, figure] of figures) {
        if (!figure.spec && (!figure.wires || !figure.wires.length)) continue;
        inspected.add(file+'#'+id);
        const count = bipolar(figure).length;
        if (count) found.set(file+'#'+id, figure);
        if (figure.spec) {
            models++;
            modelBJTs += count;
            for (const f of checkDrawings(file+' #'+id,[figure.spec]).findings)
                failures.push(f.tag+': '+f.kind+' '+f.msg);
        } else {
            drawings++;
            transistors += count;
        }
        for (const p of partsOf(figure)) {
            if (/^switch_/.test(p.type)) switches++;
            if (apart(p).length) { pairs++; if (p.terminals.in_pos) amps[figure.spec ? 'component' : 'older']++; }
        }
        for (const p of shorting(figure)) failures.push(`${file} #${id}: closing the switch at ${p.x},${p.y}${p.label ? ` (${p.label})` : ''} shorts a source`);
        for (const p of bypassed(figure)) failures.push(`${file} #${id}: ${p.terminals.in_pos ? 'the two inputs of the ' + p.type : p.type === 'switch_spdt' ? 'two contacts of the ' + p.type : 'both ends of the ' + p.type} at ${p.x},${p.y}${p.label ? ` (${p.label})` : ''} are one net`);
        for (const q of shorted(figure)) failures.push(`${file} #${id}: the transistor at ${q.x},${q.y}${q.label ? ` (${q.label})` : ''} has its emitter wired to its own base or collector`);
    }
    if (file === MIRRORS) for (const [id, [names, want]] of Object.entries(expected)) {
        const got = connections(figures.get(id), names);
        if (got !== want) failures.push(`${file} #${id}:\n      drawn    ${got}\n      expected ${want}`);
    }
}
// The same circuit can migrate between renderers. Require every registered
// target by name so unrelated additions cannot hide a missing circuit.
for (const [file, ids] of Object.entries(targets)) for (const id of ids) {
    assert(inspected.has(file+'#'+id), 'no short check for '+file+'#'+id);
}
failures.push(...census(found));
assert(inspected.size >= FLOOR.drawings && transistors+modelBJTs >= FLOOR.transistors,
    `swept only ${inspected.size} drawings and ${transistors+modelBJTs} transistors`);
// A transistor may leave the older format only through a named, traced move. Once
// none is left on the older list, no lesson may draw in that format at all.
const moved = Object.values(register.moved).reduce((sum, m) => sum + m.transistors, 0);
assert((drawings > 0) === (Object.keys(register.older).length > 0) && transistors + moved >= FLOOR.moved && models > 0 && modelBJTs >= FLOOR.transistors,
    'incomplete transistor coverage across schematic renderers');
assert(pairs >= FLOOR.pairs && switches >= FLOOR.switches && amps.older + amps.component >= FLOOR.amps,
    `only ${pairs} parts, ${switches} switches, ${amps.older} older and ${amps.component} component op amps were checked for a bypass`);
if (process.argv.includes('--counts')) console.log({ drawings: inspected.size, transistors: transistors + modelBJTs, moved: transistors + moved, pairs, switches, amps: amps.older + amps.component });
if (failures.length) {
    console.log(`FAIL - ${failures.length} faults in how drawings are joined:`);
    failures.forEach(f => console.log('  ' + f));
    process.exit(1);
}

// The check has to notice the defect it was written for: Q3's emitter drawn to
// the base node along a line that crosses Q2's collector lead.
const wilson = found.get(MIRRORS + '#sch-wilson-mirror').spec;
const [, q2, q3] = bipolar({ spec: wilson }).map(q => q.terminals);
const overlap = [[q3.emitter.x, q3.emitter.y], [q3.emitter.x, q2.collector.y - 10], [q2.collector.x, q2.collector.y - 10]];
const original = { spec: { ...wilson, wires: [...wilson.wires, overlap] } };
assert.equal(shorted(original).length > 0, true, 'the original short was not detected');

// So does the op amp short it was extended for, and a wire across a resistor.
// No lesson draws in the older format now, so its half of the check gets a drawing made here.
const olderSample = () => {
    const page = render(MIRRORS, undefined, true), s = page.context.AD.Schematic.create(page.document.createElement('div'), { width: 300, height: 200 });
    s.resistor(40, 60, 'horizontal', { label: 'R1' }); s.opamp(180, 100); s.npn(120, 160, { label: 'Q1' });
    const [r, u, q] = s.components.map(c => c.terminals);
    s.wire([[r.pin2.x, r.pin2.y], [u.in_neg.x, r.pin2.y], [u.in_neg.x, u.in_neg.y]]); s.wire([[r.pin1.x, r.pin1.y], [20, r.pin1.y]]);
    s.wire([[u.in_pos.x, u.in_pos.y], [140, u.in_pos.y]]); s.wire([[u.out.x, u.out.y], [280, u.out.y]]);
    s.wire([[q.base.x, q.base.y], [q.base.x - 20, q.base.y]]);
    return s;
};
const first = (type, format) => {
    if (!format) { const s = olderSample(); assert.equal(bypassed(s).length, 0); return [s, partsOf(s).find(q => q.type === type)]; }
    for (const file of ['lessons/module-02/lesson-02.html', 'lessons/module-01/lesson-02.html']) for (const [, f] of render(file, undefined, true).figures)
        if (!!f.spec === format && !bypassed(f).length) { const p = partsOf(f).find(q => q.type === type); if (p) return [f, p]; }
    assert.fail(`no ${type} to test with`);
};
for (const [type, format] of [['opamp', true], ['resistor', true], ['opamp', false], ['resistor', false]]) {
    const [f, p] = first(type, format), [a, b] = pair(p), wire = [[a.x, a.y], [b.x, b.y]];
    const bad = format ? { spec: { ...f.spec, wires: [...f.spec.wires, wire] } }
        : { components: f.components, nodeRegistry: f.nodeRegistry, wires: [...f.wires, { getAttribute: () => wire.map(q => q.join(',')).join(' ') }] };
    assert(bypassed(bad).some(q => q.x === p.x && q.y === p.y), `a wire across a ${type} was not detected`);
}

// The balancer: a switch across a cell, and a wire that joins two contacts.
const balancer = render('lessons/module-15/lesson-02.html', undefined, true).figures.get('bal-active').spec;
const cell = partsOf({ spec: balancer }).find(p => p.type === 'battery').terminals, s1 = partsOf({ spec: balancer }).find(p => p.type === 'switch_spdt').terminals;
const across = { key: 'switch_spst', x: cell.plus.x - 60, y: (cell.plus.y + cell.minus.y) / 2, rotate: 90 };
assert.equal(shorting({ spec: { ...balancer, parts: [...balancer.parts, across], wires: [...balancer.wires, [[across.x, cell.plus.y], [cell.plus.x, cell.plus.y]], [[across.x, cell.minus.y], [cell.minus.x, cell.minus.y]]] } }).length, 1, 'a switch across a cell was not detected');
assert.equal(bypassed({ spec: { ...balancer, wires: [...balancer.wires, [[s1.no.x, s1.no.y], [s1.nc.x, s1.nc.y]]] } }).some(p => p.type === 'switch_spdt'), true, 'joined switch contacts were not detected');

// The stray wire in 11-18 is a part with two ends, so the drawings pass. A plain wire around K1 does not, beside the contact or in its place.
const stray = [...new Set([...render('lessons/module-11/lesson-18.html', undefined, true).figures.values()].map(f => f.spec))].filter(s => s && s.parts.some(p => p.key === 'stray_contact'));
const joinsK1 = spec => bypassed({ spec }).some(p => p.label === 'K1');
assert.equal(stray.length, 2, 'the two drawings of a stray wire in 11-18');
const inPlace = stray.map(spec => {
    const [k1, contact] = [p => p.label === 'K1', p => p.type === 'stray_contact'].map(f => partsOf({ spec }).find(f).terminals), wire = (a, b, up) => [[a.x, a.y], [a.x, a.y - up], [b.x, b.y - up], [b.x, b.y]];
    assert.equal(bypassed({ spec }).length, 0, 'a stray wire drawn as a part was refused');
    assert(joinsK1({ ...spec, wires: [...spec.wires, wire(k1.a, k1.b, 20)] }), 'a plain wire around K1 was not detected');
    return joinsK1({ ...spec, parts: spec.parts.filter(p => p.key !== 'stray_contact'), wires: [...spec.wires, wire(contact.a, contact.b, 0)] });
});
assert.deepEqual(inPlace, [false, true], 'a plain wire in place of the unwanted contact around K1 was not detected');

// A transistor drawn in the older format is refused, because no lesson is listed for one.
assert(census(new Map(found).set('lessons/new.html#older', olderSample())).some(w => /older format that the register does not name/.test(w)), 'an older-format transistor drawing was accepted');

// It also has to notice a transistor that goes missing from any named drawing,
// and a missing or shorted one in each panel that replaced an older drawing.
const swap = (name, change) => new Map(found).set(name, change(found.get(name)));
const without = f => f.spec ? { spec: { ...f.spec, parts: f.spec.parts.filter(p => !/^(npn|pnp)$/.test(p.key)) } }
    : { wires: f.wires, nodeRegistry: f.nodeRegistry, components: f.components.filter(c => !/^(npn|pnp)$/.test(c.type)) };
const named = [...Object.keys(register.older), ...Object.keys(register.component)];
for (const name of named) {
    assert(census(swap(name, without)).some(w => w.startsWith(name + ': no transistor')), 'a transistor missing from ' + name + ' was not detected');
    const gone = new Map(found);
    gone.delete(name);
    assert(census(gone).some(w => w.startsWith(name + ': no transistor')), 'a missing ' + name + ' was not detected');
}
let shorts = 0;
for (const move of Object.values(register.moved)) for (const panel of Object.keys(move.panels)) {
    const { spec } = found.get(panel);
    for (const q of bipolar({ spec })) for (const pin of ['base', 'collector']) {
        const wire = [[q.terminals.emitter.x, q.terminals.emitter.y], [q.terminals[pin].x, q.terminals.emitter.y], [q.terminals[pin].x, q.terminals[pin].y]];
        const bad = { spec: { ...spec, wires: [...spec.wires, wire] } };
        assert(shorted(bad).some(s => s.x === q.x && s.y === q.y), `an emitter wired to the ${pin} in ${panel} was not detected`);
        assert(census(swap(panel, () => bad)).some(w => w.startsWith(panel + ', which replaces')), `the changed path in ${panel} was not detected`);
        shorts++;
    }
    spec.wires.forEach((_, i) => {
        const cut = { spec: { ...spec, wires: spec.wires.filter((__, k) => k !== i) } };
        assert(census(swap(panel, () => cut)).some(w => w.startsWith(panel + ', which replaces')), `wire ${i} missing from ${panel} was not detected`);
    });
}

console.log(`PASS - ${transistors+modelBJTs} transistors in ${drawings+models} drawings (${models} component models), none shorted by a wire; the mirrors are wired as they should be. ` +
    `No wire bypasses any of ${pairs} two-pin parts, op amps and changeover switches (${amps.older + amps.component} op amps), and none of ${switches} switches shorts a source. ` +
    `All ${named.length} named transistor drawings matched, ${transistors} transistors in the older format and ${moved} moved. ` +
    `Self-test: ${named.length} missing drawings and ${shorts} shorts refused.`);

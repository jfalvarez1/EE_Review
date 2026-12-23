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
 * checks two things:
 *
 *   1. No bipolar transistor has its emitter wired to its base or collector.
 *      Either leaves it doing nothing, and it is what a short looks like.
 *   2. The current mirrors in 05-12 have exactly the connections they should.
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

const TOL = 1.5;

/** Is point p on segment a-b, within a line width? */
function on(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy) <= TOL;
}

/** The net at a point of a drawn figure, or null where nothing is drawn. */
function netsOf(figure) {
    const wires = figure.wires.map(w => w.getAttribute('points').split(' ').map(p => p.split(',').map(Number)));
    const dots = [...figure.nodeRegistry.nodes.values()].filter(n => n.types.has('junction')).map(n => [n.x, n.y]);
    const segs = wires.flatMap((w, k) => w.slice(1).map((p, i) => ({ k, a: w[i], b: p })));
    const parent = wires.map((_, k) => k);
    const root = k => parent[k] === k ? k : (parent[k] = root(parent[k]));
    segs.forEach((s, i) => segs.slice(i + 1).forEach(t => {
        // Overlapping wires always have an end of one lying on the other.
        if ([s.a, s.b].some(p => on(p, t.a, t.b)) || [t.a, t.b].some(p => on(p, s.a, s.b)) ||
            dots.some(d => on(d, s.a, s.b) && on(d, t.a, t.b))) parent[root(s.k)] = root(t.k);
    }));
    return ({ x, y }) => {
        const s = segs.find(g => on([x, y], g.a, g.b));
        return s ? root(s.k) : null;
    };
}

const bipolar = figure => (figure.components || []).filter(c => /^(npn|pnp)$/.test(c.type) && c.terminals);

function shorted(figure) {
    const net = netsOf(figure);
    return bipolar(figure).filter(q => {
        const e = net(q.terminals.emitter);
        return e !== null && (e === net(q.terminals.base) || e === net(q.terminals.collector));
    });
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
const inspected = new Set();
let drawings = 0, transistors = 0, models = 0, modelBJTs = 0;
for (const file of walk('lessons')) {
    const { figures } = render(file, undefined, true);
    for (const [id, figure] of figures) {
        if (figure.spec) {
            inspected.add(file+'#'+id);
            models++;
            modelBJTs += figure.spec.parts.filter(p => p.key === 'npn' || p.key === 'pnp').length;
            for (const f of checkDrawings(file+' #'+id,[figure.spec]).findings)
                failures.push(f.tag+': '+f.kind+' '+f.msg);
            continue;
        }
        if (!figure.wires || !figure.wires.length) continue;
        inspected.add(file+'#'+id);
        drawings++;
        transistors += bipolar(figure).length;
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
assert(inspected.size >= 396 && transistors+modelBJTs >= 124,
    `swept only ${inspected.size} drawings and ${transistors+modelBJTs} transistors`);
assert(drawings > 0 && transistors > 50 && models > 0 && modelBJTs > 0,
    'incomplete transistor coverage across schematic renderers');
if (failures.length) {
    console.log(`FAIL - ${failures.length} faults in how drawings are joined:`);
    failures.forEach(f => console.log('  ' + f));
    process.exit(1);
}

// The check has to notice the defect it was written for: an overlap on Q2's collector.
const figure = render(MIRRORS).figures.get('sch-wilson-mirror');
const [, q2, q3] = bipolar(figure).map(q => q.terminals);
figure.wire([[q2.base.x, q2.base.y], [q2.base.x, q2.collector.y], [q2.collector.x + 10, q2.collector.y], [q2.collector.x + 10, q3.emitter.y]]);
assert.equal(shorted(figure).length > 0, true, 'the original short was not detected');

console.log(`PASS - ${transistors+modelBJTs} transistors in ${drawings+models} drawings (${models} component models), none shorted by a wire; the mirrors are wired as they should be.`);

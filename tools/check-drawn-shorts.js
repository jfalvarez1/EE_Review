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
 * checks four things, in both drawing formats:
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
    const wires = figure.spec ? figure.spec.wires
        : figure.wires.map(w => w.getAttribute('points').split(' ').map(p => p.split(',').map(Number)));
    const dots = figure.spec ? figure.spec.dots || []
        : [...figure.nodeRegistry.nodes.values()].filter(n => n.types.has('junction')).map(n => [n.x, n.y]);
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

/** A component model's parts, with the pin positions its own symbol reports. */
const { ComponentModels } = render('lessons/module-12/lesson-01.html', undefined, true).context;
const placed = spec => spec.parts.map(p => ({ ...p, type: p.key, terminals: ComponentModels.draw(p.key, p).pins }));

const bipolar = figure => (figure.spec ? placed(figure.spec) : figure.components || [])
    .filter(c => /^(npn|pnp)$/.test(c.type) && c.terminals);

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

/** Every pin of a component model grouped by net, e.g. "RE.a npn.emitter | ...". */
function paths(figure) {
    const net = netsOf(figure), groups = new Map();
    for (const p of placed(figure.spec)) for (const [pin, at] of Object.entries(p.terminals)) {
        const n = net(at), name = `${(p.label || p.key).split(' ')[0]}.${pin}`;
        const key = n === null ? 'open ' + name : n;
        groups.set(key, (groups.get(key) || []).concat(n === null ? key : name));
    }
    return [...groups.values()].map(g => g.sort().join(' ')).sort().join(' | ');
}

const register = require('./fixtures/transistor-drawings.json');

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
let drawings = 0, transistors = 0, models = 0, modelBJTs = 0;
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
assert(inspected.size >= 398 && transistors+modelBJTs >= 125,
    `swept only ${inspected.size} drawings and ${transistors+modelBJTs} transistors`);
// A transistor may leave the older format only through a named, traced move.
const moved = Object.values(register.moved).reduce((sum, m) => sum + m.transistors, 0);
assert(drawings > 0 && transistors + moved > 50 && models > 0 && modelBJTs >= 77,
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
    `All ${named.length} named transistor drawings matched, ${transistors} transistors in the older format and ${moved} moved. ` +
    `Self-test: ${named.length} missing drawings and ${shorts} shorts refused.`);

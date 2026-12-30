#!/usr/bin/env node
'use strict';
/**
 * test-circuit-connections - a circuit that changed without anyone saying so.
 *
 * Why this exists
 * ---------------
 * A review planted thirteen faults, one at a time: comparator inputs swapped, an
 * NMOS drawn as a PMOS, a diode turned round, a reference moved back to ground,
 * two pin names exchanged on a 555. Every other check passed all of them. Each
 * drawing was still tidy and fully wired. It was a different circuit.
 *
 * fixtures/circuit-connections.json holds the parts of every drawn circuit, with
 * their types, and which pins share a wire. A wire that ends on a chip block is
 * recorded with the pin name printed nearest to it. Two parts whose pins touch are
 * connected, also where no wire is drawn between them. The record says what was
 * drawn when somebody last looked. It does not say that the circuit is right.
 *
 *   node tools/test-circuit-connections.js
 *   node tools/test-circuit-connections.js --new             add drawings with no record
 *   node tools/test-circuit-connections.js --accept 06-08#id  replace a record, one drawing at a time
 *   node tools/test-circuit-connections.js --drop 06-08#id    remove the record of a deleted drawing
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.chdir(path.dirname(__dirname));
const { render } = require('./test-diagram-geometry');
const { netsOf, partsOf, wiresOf } = require('./drawn-circuit');

const FILE = 'tools/fixtures/circuit-connections.json';
const short = p => String(p.label || p.name || p.key || p.type).trim().replace(/\s+/g, '_');

/** The room a printed pin name takes up. */
function box(t) {
    const size = t.size || 11, w = 0.6 * size * String(t.text).length;
    const x = t.anchor === 'start' ? t.x : t.anchor === 'end' ? t.x - w : t.x - w / 2;
    return [x, t.y - 0.8 * size, x + w, t.y];
}
/** A name for every part. Parts that share a label are counted, but supplies, grounds and named ends of one label are one node. */
function nameParts(parts) {
    const seen = new Map();
    return new Map(parts.map(p => {
        const s = short(p), n = (seen.get(s) || 0) + 1;
        seen.set(s, n);
        return [p, n === 1 || /^(ground|vcc|port)$/.test(p.type) ? s : s + '~' + n];
    }));
}
const gap = ([x, y], [a, b, c, d]) => Math.hypot(Math.max(a - x, 0, x - c), Math.max(b - y, 0, y - d));

/** Wire ends on the edge of a chip block: the point, and the pin name nearest to it. */
function blockPins(figure) {
    const spec = figure.spec || {}, out = [];
    for (const [i, b] of (spec.blocks || []).entries()) {
        const w = (b.w || 80) / 2, h = (b.h || 60) / 2, name = String([].concat(b.label || [])[0] || 'block' + (i + 1)).trim().replace(/\s+/g, '_');
        const inside = (spec.texts || []).filter(t => Math.abs(t.x - b.x) < w && Math.abs(t.y - b.y) < h);
        const edge = ([x, y]) => (Math.abs(Math.abs(x - b.x) - w) < 0.6 && Math.abs(y - b.y) <= h) || (Math.abs(Math.abs(y - b.y) - h) < 0.6 && Math.abs(x - b.x) <= w);
        for (const wire of spec.wires || []) for (const p of [wire[0], wire.at(-1)]) {
            if (!edge(p)) continue;
            // A line centred on the block is its title. It names a pin only for a wire that ends straight above or below it.
            const near = inside.filter(t => Math.abs(t.x - b.x) > 2 || Math.abs(p[0] - t.x) < 6).map(t => ({ t, d: gap(p, box(t)) })).filter(n => n.d <= 25).sort((m, n) => m.d - n.d)[0];
            const side = Math.abs(p[0] - b.x) > w - 0.6 ? (p[0] < b.x ? 'left' : 'right') : (p[1] < b.y ? 'top' : 'bottom');
            out.push({ at: p, prints: near ? inside.filter(t => t.text === near.t.text).length : 0, name: `[${name}.${near ? String(near.t.text).replace(/\s+/g, '_') : side}]`, named: !!near });
        }
    }
    return out;
}

/** Pins of two different parts that touch, as pairs of { i, at }, where i is the number of the part. */
function touching(figure) {
    const pins = partsOf(figure).flatMap((p, i) => Object.values(p.terminals || {}).map(at => ({ i, at })));
    return pins.flatMap((a, k) => pins.slice(k + 1).filter(b => a.i !== b.i && Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) <= 1.5).map(b => [a, b]));
}
/** The figure with each busbar added as a wire between its two ends, and a short wire where two parts touch. A feeder may land anywhere on the bar. */
function withBars(figure) {
    const bars = partsOf(figure).filter(p => p.type === 'busbar').map(({ terminals: { a, b } }) => [[a.x, a.y], [b.x, b.y]]);
    const joints = touching(figure).map(pair => pair.map(({ at }) => [at.x, at.y]));
    return bars.length + joints.length ? { ...figure, spec: { ...figure.spec, wires: [...figure.spec.wires, ...bars, ...joints] } } : figure;
}

/** What a drawing connects, as two lines of text, and any pin name that two nets share. */
function record(figure) {
    const net = netsOf(withBars(figure)), groups = new Map(), parts = partsOf(figure).filter(p => p.terminals), called = nameParts(parts), clash = [];
    const put = (n, name) => groups.set(n, (groups.get(n) || []).concat(name));
    for (const p of parts) for (const [pin, at] of Object.entries(p.terminals)) {
        const n = net(at), name = `${called.get(p)}.${pin}`;
        put(n === null ? 'open ' + name : n, n === null ? 'open ' + name : name);
    }
    // A chip may have two pins of one name. Then the name is printed twice.
    const owners = new Map();
    for (const { at, name, named, prints } of blockPins(figure)) {
        const n = net({ x: at[0], y: at[1] });
        owners.set(name, (owners.get(name) || new Set()).add(n));
        if (named && owners.get(name).size === prints + 1) clash.push(name);
        if (!(groups.get(n) || []).includes(name)) put(n, name);
    }
    return {
        parts: parts.map(p => `${called.get(p)} ${p.type}`).sort().join(', '),
        nets: [...groups.values()].map(g => g.sort().join(' ')).sort().join(' | '),
        clash
    };
}

const now = new Map(), figures = new Map();
for (const folder of fs.readdirSync('lessons').filter(d => d.startsWith('module-'))) {
    for (const file of fs.readdirSync('lessons/' + folder).filter(f => f.endsWith('.html'))) {
        for (const [id, figure] of render(`lessons/${folder}/${file}`, undefined, true).figures) {
            if (!wiresOf(figure).length) continue;
            const name = `${folder.slice(7)}-${file.slice(7, -5)}#${id}`;
            now.set(name, record(figure));
            figures.set(name, figure);
        }
    }
}

// The circuits behind the synthesizer and the pedals are drawn by assets/synth-circuits.js. A swapped part that changes the drawing is a drawing of its own.
const { CIRCUITS } = require('../assets/synth-circuits.js'), { start, SYNTH } = require('../assets/synth-lab.js').engine;
for (const [id, c] of Object.entries(CIRCUITS)) {
    const first = start[SYNTH[c.of || id] ? 'synth' : 'pedals'], swaps = Object.entries(c.picks).flatMap(([key, [, list]]) => list.map(([value]) => [key, value]));
    for (const [key, value] of [[], ...swaps]) {
        const set = key ? { ...first, [key]: value } : first, figure = { spec: c.draw(c.parts(set), set) }, r = record(figure), name = 'synth-circuits#' + id + (key ? `-${key}-${value}` : ''), plain = now.get('synth-circuits#' + id);
        if (key && r.parts === plain.parts && r.nets === plain.nets) continue;
        now.set(name, r); figures.set(name, figure);
    }
}

const on = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
const [flag, ...names] = process.argv.slice(2);
if (flag) {
    const bare = ({ parts, nets }) => ({ parts, nets });
    if (flag === '--new') { for (const [n, r] of now) if (!on[n]) { on[n] = bare(r); console.log('added ' + n); } }
    else if (flag === '--accept' && names.length) for (const n of names) {
        assert(now.has(n), n + ' is not drawn');
        console.log(`${n}\n  was ${on[n] ? on[n].parts + '\n      ' + on[n].nets : 'not on record'}\n  now ${now.get(n).parts}\n      ${now.get(n).nets}`);
        on[n] = bare(now.get(n));
    } else if (flag === '--drop' && names.length) for (const n of names) {
        assert(on[n] && !now.has(n), n + ' is still drawn, or was never on record');
        delete on[n];
    } else { console.error('use --new, --accept <drawing> or --drop <drawing>'); process.exit(2); }
    fs.writeFileSync(FILE, JSON.stringify(Object.fromEntries(Object.entries(on).sort(([a], [b]) => a < b ? -1 : 1)), null, 1) + '\n');
}

const failures = [];
for (const [name, r] of now) {
    r.clash.forEach(p => failures.push(`${name}: two separate wires end nearest the pin name ${p}`));
    if (!on[name]) failures.push(`${name}: not on record`);
    else for (const k of ['parts', 'nets']) if (on[name][k] !== r[k]) failures.push(`${name}: ${k} changed\n      record ${on[name][k]}\n      drawn  ${r[k]}`);
}
for (const name of Object.keys(on)) if (!now.has(name)) failures.push(`${name}: on record, but no longer drawn`);
if (failures.length) {
    console.log(`FAIL - ${failures.length} differences from the recorded circuits:`);
    failures.forEach(f => console.log('  ' + f));
    console.log('Look at each drawing. If the new circuit is right, record it with --accept.');
    process.exit(1);
}

// The record has to notice each kind of fault, in every drawing where it can happen.
const same = (name, spec) => { const r = record({ ...figures.get(name), spec }); return r.parts === on[name].parts && r.nets === on[name].nets && !r.clash.length; };
const tried = { 'one-way parts turned round': 0, 'transistors of the other type': 0, 'amplifier inputs swapped': 0, 'chip pin names exchanged': 0, 'feeders taken off a busbar': 0, 'touching parts pulled apart': 0 };
const OTHER = { nmos: 'pmos', pmos: 'nmos', npn: 'pnp', pnp: 'npn' };
for (const [name, figure] of figures) {
    const spec = figure.spec;
    if (!spec) continue;
    const change = (kind, next) => { tried[kind]++; assert(!same(name, next), `${name}: ${kind}, and the record did not notice`); };
    // Pull one wire end at a time off its busbar, 12 px back along the wire.
    for (const { type, terminals: t } of partsOf(figure)) if (type === 'busbar') spec.wires.forEach((w, k) => [w[0], w.at(-1)].forEach((p, last) => {
        const between = (v, a, b) => v >= Math.min(a, b) - 0.6 && v <= Math.max(a, b) + 0.6;
        if (!between(p[0], t.a.x, t.b.x) || !between(p[1], t.a.y, t.b.y)) return;
        const q = last ? w.at(-2) : w[1], far = Math.hypot(q[0] - p[0], q[1] - p[1]), back = p.map((v, i) => v + (q[i] - v) * Math.min(12, far / 2) / far);
        change('feeders taken off a busbar', { ...spec, wires: spec.wires.map((o, i) => i !== k ? o : last ? [...o.slice(0, -1), back] : [back, ...o.slice(1)]) });
    }));
    // Move one of two touching parts away. Where a wire also runs to that point, the wire end tells the same story.
    for (const [, { i }] of touching(figure)) change('touching parts pulled apart', { ...spec, parts: spec.parts.map((o, k) => k === i ? { ...o, x: o.x + 9, y: o.y + 9 } : o) });
    spec.parts.forEach((p, i) => {
        const swap = q => ({ ...spec, parts: spec.parts.map((o, k) => k === i ? { ...o, ...q } : o) });
        if (/^(diode|schottky|led|zener|photodiode)$/.test(p.key)) change('one-way parts turned round', swap({ rotate: ((p.rotate || 0) + 180) % 360 }));
        if (OTHER[p.key]) change('transistors of the other type', swap({ key: OTHER[p.key] }));
        if (/^(opamp|comparator)$/.test(p.key)) {
            // Turning the triangle over exchanges its inputs. Follow them with the wires left alone.
            const pins = partsOf(figure)[i].terminals, a = pins.in_pos, b = pins.in_neg, at = q => Math.abs(q[0] - a.x) + Math.abs(q[1] - a.y) < 1.5 ? [b.x, b.y] : Math.abs(q[0] - b.x) + Math.abs(q[1] - b.y) < 1.5 ? [a.x, a.y] : q;
            const net = netsOf(figure);
            if (net(a) !== null && net(a) !== net(b)) change('amplifier inputs swapped', { ...spec, wires: spec.wires.map(w => [at(w[0]), ...w.slice(1, -1), at(w.at(-1))]) });
        }
    });
    const pins = blockPins(figure).filter(p => p.named), net = netsOf(figure);
    const first = pins[0], second = first && pins.find(p => p.name !== first.name && p.name.split('.')[0] === first.name.split('.')[0] && net({ x: p.at[0], y: p.at[1] }) !== net({ x: first.at[0], y: first.at[1] }));
    if (second) {
        const text = p => p.name.slice(p.name.indexOf('.') + 1, -1), [s, t] = [text(first), text(second)];
        change('chip pin names exchanged', { ...spec, texts: spec.texts.map(x => { const k = String(x.text).replace(/\s+/g, '_'); return k === s ? { ...x, text: t } : k === t ? { ...x, text: s } : x; }) });
    }
}
assert(now.size >= 672, `read only ${now.size} circuits`);
for (const [kind, n] of Object.entries(tried)) assert(n >= 10, `tried only ${n} ${kind}`);
console.log(`PASS - ${now.size} drawn circuits have the parts and connections on record. ` +
    `Self-test, all refused: ${Object.entries(tried).map(([k, n]) => `${n} ${k}`).join(', ')}.`);

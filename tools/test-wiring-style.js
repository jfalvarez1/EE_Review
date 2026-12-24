#!/usr/bin/env node
'use strict';
/**
 * test-wiring-style - no zigzag wires in the lesson circuits.
 *
 * The connection checks accept any wire that ends on the right pins, however it
 * wanders on the way. This one reads the route itself, in both drawing formats:
 *
 *   jogs       a short step sideways, after which the wire carries on as before.
 *              Moving or turning the part beside it removes the step.
 *   S-bends    the same step, but a long one, so the wire makes an S or a Z.
 *              A step with a junction dot on it is a branch, not a bend.
 *   slants     a wire that is neither level nor upright
 *   crossings  two wires that cross without joining
 *   winding    a wire with three or more corners. A feedback path needs only two
 *              when it leaves the input pin straight up or down
 *   through    a wire drawn over the body of a part. A symbol drawn larger or
 *              smaller than usual is measured at its own scale.
 *   past-pin   a wire that runs on past the pin of a ground, supply, port or test
 *              point into the symbol itself, so a ground sits on its bus
 *              instead of hanging from it
 *   bare joins three or more lines that meet with no dot, a part's own lead
 *              being one of them. Without the dot a reader cannot tell a join
 *              from two wires that only pass
 *
 * tools/fixtures/wiring-style.json names every drawing that still has any, with
 * its exact counts. A drawing that is not on the list must have none. A count
 * that changes in either direction fails, so the list can only be edited on
 * purpose, and an improvement is written down when it is made.
 */
const assert = require('node:assert/strict');
const fs = require('fs'), path = require('path');
const { render } = require('./test-diagram-geometry');
const { wiresOf, dotsOf, partsOf } = require('./drawn-circuit');

const ROOT = path.resolve(__dirname, '..');
const LIST = 'tools/fixtures/wiring-style.json';
const DRAWINGS = 691;   // read when last reviewed. Raise it when lessons gain circuits.
const STEP = 26;        // a sideways step shorter than this is a jog, not a route
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1.6;
const level = (a, b) => Math.abs(a[1] - b[1]) < 1, upright = (a, b) => Math.abs(a[0] - b[0]) < 1;

/** Join wires that meet end to end with nothing else there, so a run drawn in pieces is judged whole. */
function runs(wires, stops) {
    const list = wires.map(w => w.filter((p, i) => !i || !near(p, w[i - 1]))).filter(w => w.length > 1);
    const through = (p, w) => w.slice(1).some((b, i) => {
        const a = w[i], len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / len;
        return t > 1.6 && t < len - 1.6 && Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) < 1.6 * len;
    });
    const ends = p => list.reduce((n, w) => n + near(w[0], p) + near(w.at(-1), p), 0);
    for (let again = true; again;) {
        again = false;
        for (let i = 0; i < list.length && !again; i++) for (let j = 0; j < list.length && !again; j++) {
            if (i === j) continue;
            for (const next of [list[j], [...list[j]].reverse()]) {
                const p = list[i].at(-1);
                if (!near(p, next[0]) || ends(p) !== 2 || stops.some(s => near(s, p)) || list.some(w => through(p, w))) continue;
                list[i] = [...list[i], ...next.slice(1)];
                list.splice(j, 1);
                again = true;
                break;
            }
        }
    }
    // Points in the middle of a straight stretch are not corners.
    return list.map(w => w.filter((p, i) => !i || i === w.length - 1 ||
        !((level(w[i - 1], p) && level(p, w[i + 1])) || (upright(w[i - 1], p) && upright(p, w[i + 1])))));
}

/** Does segment a-b enter the box? */
function clips(a, b, box) {
    let from = 0, to = 1;
    for (const k of [0, 1]) {
        const d = b[k] - a[k], [lo, hi] = box[k];
        if (Math.abs(d) < 1e-9) { if (a[k] < lo || a[k] > hi) return false; continue; }
        const u = (lo - a[k]) / d, v = (hi - a[k]) / d;
        from = Math.max(from, Math.min(u, v)); to = Math.min(to, Math.max(u, v));
    }
    return to > from - 1e-9;
}

/** The drawn body of each one-pin symbol, clear of its pin: left, top, right, bottom before it is turned. */
const ENDS = { ground: [-11, -7, 11, 8], vcc: [-6, -6, 6, 7], vee: [-6, -7, 6, 6], port: [-6, -6, 6, 6], testpoint: [-5, -5, 5, 5] };
function endBox(p) {
    const [l, t, r, b] = ENDS[p.key], z = p.scale || 1, turn = (p.rotate || 0) * Math.PI / 180;
    const c = Math.round(Math.cos(turn)), s = Math.round(Math.sin(turn));
    const [m, n] = [[l, t], [r, b]].map(([x, y]) => [p.x + z * (x * c - y * s), p.y + z * (x * s + y * c)]);
    return [0, 1].map(k => [Math.min(m[k], n[k]), Math.max(m[k], n[k])]);
}

/** Points where three or more lines meet without a dot. A lead leaves its pin towards the part. A busbar is itself the join. */
function bareJoins(figure) {
    const dots = dotsOf(figure), parts = partsOf(figure), bars = parts.filter(p => p.type === 'busbar').map(p => Object.values(p.terminals).map(t => [t.x, t.y]));
    const leads = parts.filter(p => p.type !== 'busbar').flatMap(p => Object.values(p.terminals || {}).map(t => {
        const dx = p.x - t.x, dy = p.y - t.y;
        return { at: [t.x, t.y], way: Math.abs(dx) > Math.abs(dy) ? [Math.sign(dx), 0] : [0, Math.sign(dy)] };
    }));
    const segs = wiresOf(figure).flatMap(w => w.slice(1).map((b, i) => [w[i], b])).filter(([a, b]) => !near(a, b)), seen = [];
    const onBar = p => bars.some(([a, b]) => clips(p, p, [0, 1].map(k => [Math.min(a[k], b[k]) - 1.6, Math.max(a[k], b[k]) + 1.6])));
    let count = 0;
    for (const p of [...segs.flat(), ...leads.map(l => l.at)]) {
        if (seen.some(q => near(p, q)) || dots.some(d => near(p, d)) || onBar(p)) continue;
        seen.push(p);
        const ways = [], add = ([x, y]) => { if (!ways.some(([u, v]) => u * x + v * y > 0.98)) ways.push([x, y]); };
        for (const [a, b] of segs) {
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]), way = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
            const along = (p[0] - a[0]) * way[0] + (p[1] - a[1]) * way[1], off = Math.abs((p[1] - a[1]) * way[0] - (p[0] - a[0]) * way[1]);
            if (off > 1.6 || along < -1.6 || along > len + 1.6) continue;
            if (along > 1.6) add([-way[0], -way[1]]);
            if (along < len - 1.6) add(way);
        }
        leads.filter(l => near(l.at, p)).forEach(l => add(l.way));
        if (ways.length > 2) count++;
    }
    return count;
}

/** Count the marks in one figure. */
function measure(figure) {
    const dots = dotsOf(figure);
    const pins = partsOf(figure).flatMap(p => Object.values(p.terminals || {}).map(t => [t.x, t.y]));
    const list = runs(wiresOf(figure), [...pins, ...dots]);
    const marks = { jogs: 0, 'S-bends': 0, slants: 0, crossings: 0, winding: 0, through: 0, 'past-pin': 0, 'bare joins': bareJoins(figure) };
    for (const p of (figure.spec && figure.spec.parts) || []) if (ENDS[p.key]) {
        const box = endBox(p);
        if (wiresOf(figure).some(w => w.slice(1).some((b, i) => clips(w[i], b, box)))) marks['past-pin']++;
    }
    for (const p of partsOf(figure)) {
        const at = Object.values(p.terminals || {});
        if (at.length < 2 || p.type === 'busbar') continue;
        // The middle of the box its pins span, or a narrow strip where the pins are in line.
        const z = p.scale || 1;
        const core = k => { const v = at.map(t => t[k]), a = Math.min(...v), b = Math.max(...v); return b - a > 20 * z ? [a + 12 * z, b - 12 * z] : [(a + b) / 2 - 5 * z, (a + b) / 2 + 5 * z]; };
        const box = [core('x'), core('y')];
        marks.through += wiresOf(figure).filter(w => w.slice(1).some((b, i) => clips(w[i], b, box))).length;
    }
    for (const w of list) {
        const steps = w.slice(1).map((b, i) => [b[0] - w[i][0], b[1] - w[i][1]]);
        marks.slants += steps.filter(([dx, dy]) => Math.abs(dx) > 1 && Math.abs(dy) > 1).length;
        for (let i = 1; i < steps.length - 1; i++)
            if (steps[i - 1][0] * steps[i + 1][0] + steps[i - 1][1] * steps[i + 1][1] > 0) {
                if (Math.hypot(...steps[i]) < STEP) marks.jogs++;
                else if (!dots.some(d => near(d, w[i]) || near(d, w[i + 1]) || clips(w[i], w[i + 1], d.map(v => [v - 1, v + 1])))) marks['S-bends']++;
            }
        if (steps.length > 3) marks.winding++;
    }
    const segs = list.flatMap((w, k) => w.slice(1).map((b, i) => ({ k, a: w[i], b })));
    segs.forEach((s, i) => segs.slice(i + 1).forEach(t => {
        if (s.k === t.k) return;
        const [sx, sy] = [s.b[0] - s.a[0], s.b[1] - s.a[1]], [tx, ty] = [t.b[0] - t.a[0], t.b[1] - t.a[1]];
        const d = sx * ty - sy * tx;
        if (Math.abs(d) < 1e-6) return;
        const [ox, oy] = [t.a[0] - s.a[0], t.a[1] - s.a[1]];
        const u = (ox * ty - oy * tx) / d, v = (ox * sy - oy * sx) / d;
        const inside = (f, len) => f * len > 2 && (1 - f) * len > 2;
        if (!inside(u, Math.hypot(sx, sy)) || !inside(v, Math.hypot(tx, ty))) return;
        if (!dots.some(q => near(q, [s.a[0] + u * sx, s.a[1] + u * sy]))) marks.crossings++;
    }));
    return marks;
}
const text = m => Object.entries(m).filter(([, n]) => n).map(([k, n]) => `${n} ${k}`).join(', ') || 'none';

function sweep() {
    const found = {};
    let seen = 0, older = 0;
    for (const dir of fs.readdirSync(path.join(ROOT, 'lessons')).sort())
        for (const f of fs.readdirSync(path.join(ROOT, 'lessons', dir)).sort()) if (f.endsWith('.html')) {
            const file = `lessons/${dir}/${f}`;
            for (const [id, figure] of render(file, undefined, true).figures) {
                if (!wiresOf(figure).length) continue;
                seen++;
                if (!figure.spec) older++;
                const m = text(measure(figure));
                if (m !== 'none') found[`${file}#${id}`] = m;
            }
        }
    return { found, seen, older };
}

function selfTest() {
    const part = (key, x, y, o) => ({ key, x, y, ...o });
    const clean = {
        parts: [part('port', 15, 40, { rotate: 180 }), part('resistor', 95, 40), part('port', 205, 40)],
        wires: [[[30, 40], [70, 40]], [[120, 40], [190, 40]]]
    };
    const swap = wire => ({ spec: { ...clean, wires: [clean.wires[0], ...wire] } });
    const is = (figure, want) => assert.equal(text(measure(figure)), want);
    is({ spec: clean }, 'none');
    is(swap([[[120, 40], [150, 40], [150, 52], [190, 52]]]), '1 jogs');
    // The same jog drawn as three separate wires is still one jog.
    is(swap([[[120, 40], [150, 40]], [[150, 40], [150, 52]], [[150, 52], [190, 52]]]), '1 jogs');
    // A longer step is the S that turning a part removes.
    is(swap([[[120, 40], [150, 40], [150, 90], [190, 90]]]), '1 S-bends');
    // With a branch on the step it is a tee.
    assert.equal(measure({ spec: { ...clean, wires: [clean.wires[0], [[120, 40], [150, 40], [150, 90], [190, 90]], [[150, 70], [100, 70]]], dots: [[150, 70]] } })['S-bends'], 0);
    is(swap([[[120, 40], [190, 48]]]), '1 slants');
    is(swap([clean.wires[1], [[150, 10], [150, 90]]]), '1 crossings');
    // A dot makes the same crossing a junction.
    assert.equal(measure({ spec: { ...clean, wires: [...clean.wires, [[150, 10], [150, 90]]], dots: [[150, 40]] } }).crossings, 0);
    is(swap([[[120, 40], [120, 100], [230, 100], [230, 5], [205, 5]]]), '1 winding');
    // A wire over the resistor itself, as 05-32 once had.
    is(swap([clean.wires[1], [[70, 40], [120, 40]]]), '1 through');
    // A ground whose pin is on the wire hangs from it. Centred on the wire, it is drawn over it.
    const ground = (y, dots = [[150, 40]]) => ({ spec: { ...clean, parts: [...clean.parts, part('ground', 150, y)], dots } });
    is(ground(50), 'none');
    // The same ground without its dot, and a branch without its dot. On a busbar the feeders need none.
    is(ground(50, []), '1 bare joins');
    is(swap([clean.wires[1], [[150, 40], [150, 90]]]), '1 bare joins');
    const bar = key => ({ spec: { parts: [part(key, 95, 40)], wires: [[[70, 40], [120, 40]], [[95, 40], [95, 90]]] } });
    assert.equal(measure(bar('busbar'))['bare joins'], 0);
    assert.equal(measure(bar('resistor'))['bare joins'], 1);
    is(ground(40), '1 past-pin');
    // The same for a wire that runs through a port to its far side.
    is(swap([[[120, 40], [215, 40]]]), '1 past-pin');
    // One corner, or a plain U around a part, is an ordinary route.
    is(swap([[[120, 40], [120, 100], [190, 100]]]), 'none');
    is(swap([[[120, 40], [120, 100], [190, 100], [190, 40]]]), 'none');
    return 18;
}

if (require.main === module) {
    const cases = selfTest();
    const { found, seen, older } = sweep();
    if (process.argv.includes('--write')) {
        fs.writeFileSync(path.join(ROOT, LIST), JSON.stringify(found, null, 2) + '\n');
        console.log('wrote ' + Object.keys(found).length + ' drawings to ' + LIST);
        process.exit(0);
    }
    const listed = JSON.parse(fs.readFileSync(path.join(ROOT, LIST), 'utf8')), faults = [];
    for (const name of new Set([...Object.keys(found), ...Object.keys(listed)])) {
        const now = found[name] || 'none', was = listed[name] || 'none';
        if (now !== was) faults.push(`${name}: ${now} (the list says ${was})`);
    }
    if (seen < DRAWINGS) faults.push(`only ${seen} circuit drawings were read`);
    if (faults.length) {
        console.error('FAIL - wiring that has changed:\n  ' + faults.join('\n  ') +
            '\nStraighten the wire by moving or turning a part. Edit ' + LIST + ' only for a route that has to stay.');
        process.exit(1);
    }
    console.log(`PASS - ${seen} circuit drawings (${older} in the older format). ${seen - Object.keys(found).length} have no zigzag, S-bend, slant, crossing, winding wire, wire through a part or symbol, or join without a dot, ` +
        `and ${Object.keys(found).length} listed ones have not changed. Self-test: ${cases} routes measured.`);
}
module.exports = { measure };

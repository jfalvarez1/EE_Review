#!/usr/bin/env node
'use strict';
/**
 * test-symbol-shapes - symbols that say the wrong thing when a line moves.
 *
 * Every fault below was once drawn on the site. A PNP arrow floated beside its
 * emitter in one library and pointed out of the transistor in the other. A triac
 * was a bow tie. OR and NOR inputs stopped short of the gate.
 *
 * Checks:
 *   1. No lead stops short. Each pin has a line, and that line reaches the symbol.
 *   2. Emitter arrows lie on the emitter, and point out for NPN and in for PNP.
 *      MOSFET body arrows point at the channel for N and away from it for P.
 *      Light arrows leave an LED and arrive at a photodiode.
 *   3. The shape that gives each other symbol its meaning.
 *   4. The faults above are refused when they are put back.
 *
 *   node tools/test-symbol-shapes.js
 */
const assert = require('node:assert/strict');
const path = require('path');

process.chdir(path.dirname(__dirname));
const { render } = require('./test-diagram-geometry');
const { context } = render('lessons/module-12/lesson-01.html', undefined, true);
const CM = context.ComponentModels;
const ops = key => CM.get(key).ops;
const near = (a, b, d = 0.6) => Math.hypot(a[0] - b[0], a[1] - b[1]) <= d;

/** Points along one drawing step, close enough together to test for contact. */
function trace(op) {
    const [kind, ...a] = op, along = (p, q) => Array.from({ length: 201 }, (_, i) => [p[0] + (q[0] - p[0]) * i / 200, p[1] + (q[1] - p[1]) * i / 200]);
    const round = (cx, cy, r, from, to) => Array.from({ length: 361 }, (_, i) => { const t = (from + (to - from) * i / 360) * Math.PI / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
    if (kind === 'line') return along([a[0], a[1]], [a[2], a[3]]);
    if (kind === 'rect') { const [x, y, w, h] = a, c = [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]]; return c.slice(1).flatMap((p, i) => along(c[i], p)); }
    if (kind === 'circle') return round(a[0], a[1], a[2], 0, 360);
    if (kind === 'dot') return [...round(a[0], a[1], 3, 0, 360), [a[0], a[1]]];
    if (kind === 'poly') { const p = a[1]?.close === false ? a[0] : [...a[0], a[0][0]]; return p.slice(1).flatMap((q, i) => along(p[i], q)); }
    if (kind === 'arc') { let [cx, cy, r, from, to, o] = a; if (o?.sweep === 0) while (to > from) to -= 360; else while (to < from) to += 360; return round(cx, cy, r, from, to); }
    if (kind === 'path') {
        const out = []; let at, start;
        for (const [, c, args] of a[0].matchAll(/([MLQAZ])([^MLQAZ]*)/g)) {
            const v = (args.match(/-?[\d.]+/g) || []).map(Number);
            if (c === 'M') { at = start = v; continue; }
            const to = c === 'Z' ? start : v.slice(-2);
            if (c === 'Q') for (let i = 0; i <= 200; i++) { const t = i / 200, u = 1 - t; out.push([0, 1].map(k => u * u * at[k] + 2 * u * t * v[k] + t * t * to[k])); }
            else if (c === 'A') { assert.equal(at[0], to[0], 'an arc this test cannot trace'); out.push(...round(at[0], (at[1] + to[1]) / 2, v[0], -90, 90)); }
            else out.push(...along(at, to));
            at = to;
        }
        return out;
    }
    assert.equal(kind, 'text', 'unknown drawing step ' + kind);
    return [];
}

/** Leads that miss the symbol, and pins with nothing drawn at them. */
function loose(key, steps = ops(key)) {
    const drawn = steps.map(trace), found = [];
    for (const pin of CM.get(key).pins) {
        const at = [pin.x, pin.y], i = steps.findIndex((o, k) => drawn[k].some(p => near(p, at)));
        if (i < 0) { found.push(pin.name + ' has nothing drawn at it'); continue; }
        if (steps[i][0] !== 'line') continue;
        const ends = [[steps[i][1], steps[i][2]], [steps[i][3], steps[i][4]]], far = near(ends[0], at) ? ends[1] : ends[0];
        // A conductor that runs straight through from one pin to another is complete by itself.
        if (CM.get(key).pins.some(p => p !== pin && near([p.x, p.y], far))) continue;
        if (!drawn.some((d, k) => k !== i && d.some(p => near(p, far)))) found.push(pin.name + ' stops short of the symbol');
    }
    return found;
}
// The op-amp keeps two supply pins that it does not draw. The antenna and the bus are one stroke.
const QUIET = { opamp: ['vcc has nothing drawn at it', 'vee has nothing drawn at it'] };
for (const key of CM.keys()) assert.deepEqual(loose(key), QUIET[key] || [], key);

/** What is wrong with an arrowhead that belongs on the line from `from` to `to`, pointing at `to`. */
function arrowFaults(points, from, to) {
    const L = Math.hypot(to[0] - from[0], to[1] - from[1]), u = [(to[0] - from[0]) / L, (to[1] - from[1]) / L];
    const off = p => Math.abs((p[0] - from[0]) * u[1] - (p[1] - from[1]) * u[0]), at = p => (p[0] - from[0]) * u[0] + (p[1] - from[1]) * u[1];
    const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    // The tip is the corner whose opposite side it stands square to.
    const tip = [0, 1, 2].sort((i, j) => skew(i) - skew(j))[0];
    function skew(i) { const [p, q, r] = [points[i], points[(i + 1) % 3], points[(i + 2) % 3]]; return Math.abs(Math.hypot(p[0] - q[0], p[1] - q[1]) - Math.hypot(p[0] - r[0], p[1] - r[1])); }
    const t = points[tip], b = mid(points[(tip + 1) % 3], points[(tip + 2) % 3]), wrong = [];
    if (points.length !== 3) wrong.push('the arrowhead is not a triangle');
    if (off(t) > 0.3 || off(b) > 0.3) wrong.push('the arrow is off its line');
    if (at(t) <= at(b)) wrong.push('the arrow points the wrong way');
    if (at(b) < 0 || at(t) > L + 0.1) wrong.push('the arrow runs past the end of its line');
    return wrong;
}
const head = steps => steps.filter(o => o[0] === 'poly' && o[2]?.fill).map(o => o[1]);
const BAR = [-10, 8], END = [15, 20];
assert.deepEqual(arrowFaults(head(ops('npn'))[0], BAR, END), [], 'npn');
assert.deepEqual(arrowFaults(head(ops('pnp'))[0], END, BAR), [], 'pnp');
assert.deepEqual(arrowFaults(head(ops('phototransistor'))[0], BAR, END), [], 'phototransistor');
assert.deepEqual(arrowFaults(head(ops('igbt'))[0], [-8, 8], END), [], 'igbt');
assert.deepEqual(arrowFaults(head(ops('optocoupler')).at(-1), [12, 6], [20, 12]), [], 'optocoupler');
const CHANNEL = [-8, 0], BODY = [15, 0];
assert.deepEqual(arrowFaults(head(ops('nmos'))[0], BODY, CHANNEL), [], 'nmos');
assert.deepEqual(arrowFaults(head(ops('pmos'))[0], CHANNEL, BODY), [], 'pmos');

/** Does an arrowhead point away from (cx, cy)? Its tip is the corner whose opposite side it stands square to. */
function leaves(points, cx, cy) {
    const side = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const uneven = i => Math.abs(side(points[i], points[(i + 1) % 3]) - side(points[i], points[(i + 2) % 3]));
    const tip = [0, 1, 2].sort((i, j) => uneven(i) - uneven(j))[0], [p, q] = [points[(tip + 1) % 3], points[(tip + 2) % 3]];
    return side(points[tip], [cx, cy]) > side([(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], [cx, cy]);
}
/** The two light arrows of a symbol: the last two filled triangles, or none. */
const light = key => head(ops(key)).slice(-2);
const lightFaults = (key, arrows = light(key)) => arrows.length === 2 && arrows.every(a => leaves(a, 0, 0) === (key === 'led')) ? [] : [key + ': the light arrows point the wrong way'];
for (const key of ['led', 'photodiode', 'phototransistor']) assert.deepEqual(lightFaults(key), []);

/** Does the moving bar of a push button join its two contacts? The bar is the wide level line that ends at no pin. */
function joins(steps) {
    const bar = steps.find(o => o[0] === 'line' && o[2] === o[4] && Math.abs(o[3] - o[1]) >= 24 && o[2] !== 0), dots = steps.filter(o => o[0] === 'dot');
    assert.ok(bar && dots.length === 2, 'a push button needs a bar and two contacts');
    return dots.every(d => Math.min(bar[1], bar[3]) <= d[1] && Math.max(bar[1], bar[3]) >= d[1] && Math.abs(bar[2] - d[2]) <= 4);
}
// The blade of a switch starts at one contact. It ends at the other one only when the switch is closed.
for (const [steps, closed] of [[ops('switch_spst'), false], [CM.get('switch_spst').pressedOps, true]]) {
    const [a, b] = steps.filter(o => o[0] === 'dot'), blade = steps.find(o => o[0] === 'line' && o[1] === a[1] && o[2] === a[2]);
    assert.ok(blade, 'switch: no blade starts at the first contact');
    assert.equal(blade[3] === b[1] && blade[4] === b[2], closed, 'switch: the blade is in the wrong place');
}
for (const [key, closed] of [['pushbutton', false], ['pushbutton_nc', true]]) {
    assert.equal(joins(ops(key)), closed, `${key} at rest`);
    assert.equal(joins(CM.get(key).pressedOps), !closed, `${key} pressed`);
    // Pressed, the plunger moves toward the contacts and takes the bar with it. The leads stay.
    const [rest, held] = [ops(key), CM.get(key).pressedOps].map(s => s.map(o => JSON.stringify(o)));
    assert.deepEqual(rest.slice(0, 4), held.slice(0, 4), `${key}: the leads move`);
    for (const i of [4, 5, 6]) assert.ok(CM.get(key).pressedOps[i][2] > ops(key)[i][2], `${key}: a part of the plunger does not go down`);
}

// The older library draws straight onto the page, facing either way.
const { Schematic } = context.AD.Schematic;
function older(kind, ...args) {
    const s = new Schematic(context.document.createElement('div'), { width: 200, height: 200 });
    s[kind](100, 100, ...args);
    return s.componentGroup.children.at(-1).children;
}
const numbers = el => (el.getAttribute('d').match(/-?[\d.]+(?:e-?\d+)?/g) || []).map(Number);
const pairs = v => v.reduce((out, x, i) => i % 2 ? out : [...out, [x, v[i + 1]]], []);
for (const flip of [false, true]) for (const kind of ['npn', 'pnp']) {
    const dir = flip ? -1 : 1, y = kind === 'npn' ? 1 : -1, bar = [100, 100 + 8 * y], end = [100 + 20 * dir, 100 + 20 * y];
    const arrow = pairs(numbers(older(kind, { flip }).find(c => c.tagName.toLowerCase() === 'path')));
    assert.deepEqual(kind === 'npn' ? arrowFaults(arrow, bar, end) : arrowFaults(arrow, end, bar), [], `older ${kind}${flip ? ', turned' : ''}`);
}
for (const flip of [false, true]) for (const kind of ['nmos', 'pmos']) {
    const dir = flip ? -1 : 1, channel = [100 - 4 * dir, 100], body = [100 + 20 * dir, 100];
    const arrow = pairs(numbers(older(kind, { flip }).find(c => c.tagName.toLowerCase() === 'path')));
    assert.deepEqual(kind === 'nmos' ? arrowFaults(arrow, body, channel) : arrowFaults(arrow, channel, body), [], `older ${kind}${flip ? ', turned' : ''}`);
}
for (const c of older('led', 'horizontal').filter(c => c.tagName.toLowerCase() === 'path')) {
    // The two later corners are written as steps from the one before.
    const [x, y, a, b, u, v] = numbers(c), away = ([p, q]) => Math.hypot(p - 100, q - 100);
    assert.ok(away([x, y]) > away([x + a, y + b]) && away([x, y]) > away([x + a + u, y + b + v]), 'older led: a light arrow points inward');
}
for (const [orient, k] of [['horizontal', 0], ['vertical', 1]]) {
    const parts = older('zener', orient), names = ['x', 'y'];
    const lead = parts.filter(c => c.tagName.toLowerCase() === 'line').map(c => [1, 2].map(i => Number(c.getAttribute(names[k] + i)))).find(l => l[1] === 150);
    assert.equal(lead[0], 130, `older zener, ${orient}: the lead does not touch the cathode bar`);
}
assert.throws(() => older('currentSource', 'horizontal'), /vertical/, 'a sideways current source used to draw nothing');
assert.throws(() => older('led', 'vertical'), /horizontal/, 'an upright LED used to draw a plain diode');

// Transformer: the humps of each winding face the core.
const swap = (key, test, now) => ops(key).map(o => test(o) ? now(o) : o);
const humps = steps => steps.filter(o => o[0] === 'arc').map(o => { const p = trace(o); return p[180][0] - p[0][0]; });
const facing = steps => { const h = humps(steps); return h.length === 8 && h.slice(0, 4).every(d => d > 3) && h.slice(4).every(d => d < -3); };
assert.ok(facing(ops('transformer')), 'transformer windings curve away from the core');
// Current transformer: two humps of a winding, beside the conductor and clear of it.
assert.ok(humps(ops('ct')).length === 2 && ops('ct').filter(o => o[0] === 'arc').every(o => trace(o).every(p => p[0] >= 2.5)), 'ct');
// Unwanted contact: both wire ends reach the dot, so there is no gap as in a switch or a break. One filled flash points at the dot. Nothing else is drawn.
const touches = steps => {
    const dots = steps.filter(o => o[0] === 'dot'), wires = steps.filter(o => o[0] === 'line'), flash = head(steps);
    if (steps.length !== 4 || dots.length !== 1 || wires.length !== 2 || flash.length !== 1) return false;
    const at = [dots[0][1], dots[0][2]], far = p => Math.hypot(p[0] - at[0], p[1] - at[1]);
    return CM.get('stray_contact').pins.every(p => wires.some(o => near([o[1], o[2]], [p.x, p.y]) && near([o[3], o[4]], at))) && Math.min(...flash[0].map(far)) <= 6 && flash[0].every(p => p[1] <= at[1] - 4);
};
assert.ok(touches(ops('stray_contact')), 'stray_contact');
assert.deepEqual([...CM.keys()].filter(k => CM.get(k).color), ['stray_contact'], 'only a fault has a color of its own');
assert.ok(CM.draw('stray_contact', {}).markup.includes(`stroke="${CM.COLORS.fault}"`) && !CM.draw('switch_spst', {}).markup.includes(CM.COLORS.fault), 'the color of a fault');
// Breaker: the slash means closed. An open one is the same square with nothing in it.
const slashed = steps => { const b = steps.find(o => o[0] === 'rect'); return steps.some(o => o[0] === 'line' && o[1] !== o[3] && o[2] !== o[4] && o[1] === b[1] && o[3] === b[1] + b[3]); };
const breaker = (closed, open) => slashed(closed) && !slashed(open) && JSON.stringify(closed.filter(o => o[1] === 0 || o[0] === 'rect')) === JSON.stringify(open);
assert.ok(breaker(ops('breaker'), CM.get('breaker').openOps), 'breaker, closed and open');
assert.ok(!breaker(ops('breaker'), ops('breaker')) && !breaker(CM.get('breaker').openOps, ops('breaker')), 'an open breaker with its slash');
assert.ok((CM.draw('breaker', {}).markup.match(/<line/g) || []).length === 3 && (CM.draw('breaker', { open: true }).markup.match(/<line/g) || []).length === 2, 'open: true has to change the drawing');
// Transfer switch: the blade starts at the output and ends at one source, the normal one at rest and the other one when it has moved.
const reaches = steps => {
    const dots = steps.filter(o => o[0] === 'dot'), at = name => { const p = CM.get('transfer_switch').pins.find(q => q.name === name); return dots.find(d => d[1] === p.x); };
    const blades = steps.filter(o => o[0] === 'line' && o[1] !== o[3]);
    return ['normal', 'standby'].filter(name => blades.some(b => near([b[1], b[2]], [at('load')[1], at('load')[2]]) && near([b[3], b[4]], [at(name)[1], at(name)[2]])));
};
assert.deepEqual(reaches(ops('transfer_switch')), ['normal'], 'transfer switch at rest');
assert.deepEqual(reaches(CM.get('transfer_switch').pressedOps), ['standby'], 'transfer switch on its second source');
assert.deepEqual(loose('transfer_switch', CM.get('transfer_switch').pressedOps), [], 'transfer switch on its second source');
// Delta-wye transformer: a closed triangle inside the circle of the high side, and three arms of one length, a third of a turn apart, inside the other.
const windings = steps => {
    const [high, low] = steps.filter(o => o[0] === 'circle').sort((a, b) => a[2] - b[2]), inside = (p, c) => Math.hypot(p[0] - c[1], p[1] - c[2]) < c[3];
    const delta = steps.find(o => o[0] === 'poly' && o[2]?.close !== false), hub = [0, 12.5], arms = steps.filter(o => o[0] === 'line' && near([o[1], o[2]], hub, 0.1)).map(o => [o[3] - o[1], o[4] - o[2]]);
    const turns = arms.map(([x, y]) => Math.atan2(y, x)).sort((a, b) => a - b), third = 2 * Math.PI / 3;
    return !!delta && delta[1].length === 3 && delta[1].every(p => inside(p, high)) && arms.length === 3 && arms.every(([x, y]) => inside([hub[0] + x, hub[1] + y], low) && Math.abs(Math.hypot(x, y) - 6) < 0.1)
        && Math.abs(turns[1] - turns[0] - third) < 0.05 && Math.abs(turns[2] - turns[1] - third) < 0.05;
};
assert.ok(windings(ops('xfmr_dy')), 'xfmr_dy');
assert.ok(!windings(ops('xfmr_2w')) && !windings(ops('xfmr_dy').filter(o => o[0] !== 'poly')) && !windings(swap('xfmr_dy', o => o[0] === 'poly', o => ['poly', o[1].map(([x, y]) => [x, -y])])), 'a transformer without its delta, or with both marks in one circle');
assert.ok(CM.draw('panelboard', { name: 'EM' }).markup.includes('>EM<') && !CM.draw('panelboard', { name: 'EM' }).markup.includes('>LP<'), 'a panelboard shows its own name');
// Triac: two triangles side by side, facing opposite ways, each with its tip on the other bar.
const triac = steps => {
    const [a, b] = head(steps), tip = t => t.find(p => t.filter(q => q[0] === p[0]).length === 1), base = t => t.find(p => t.filter(q => q[0] === p[0]).length === 2);
    return tip(a)[0] > base(a)[0] && tip(b)[0] < base(b)[0] && tip(a)[0] === base(b)[0] && tip(b)[0] === base(a)[0] && Math.max(...a.map(p => p[1])) <= Math.min(...b.map(p => p[1]));
};
assert.ok(triac(ops('triac')), 'triac');
// Thermistor: the foot of the slash lies along the body.
const slash = ops('thermistor').filter(o => o[0] === 'line').find(o => o[1] !== o[3] && o[2] !== o[4]);
assert.ok(ops('thermistor').some(o => o[0] === 'line' && o !== slash && o[2] === o[4] && near([o[3], o[4]], [slash[1], slash[2]])), 'thermistor');
// Surge arrester: the arrow points from the line toward ground.
const vee = ops('arrester').find(o => o[0] === 'poly')[1];
assert.ok(vee[1][1] > vee[0][1] && vee[1][1] > vee[2][1], 'arrester');
// Schmitt trigger: the mark is a closed loop, not two separate steps.
const loop = ops('schmitt').filter(o => o[0] === 'poly' && o[2]?.close === false).map(trace);
assert.ok(loop.length === 2 && !near(loop[1][0], loop[1].at(-1), 2) && [loop[1][0], loop[1].at(-1)].every(e => loop[0].some(p => near(p, e, 0.1))), 'schmitt');
// XNOR: the second curved line behind an XOR and the bubble behind an inverting gate, both.
const bubble = steps => steps.some(o => o[0] === 'circle' && o[1] - o[3] === 18 && o[2] === 0);
const secondLine = steps => steps.filter(o => o[0] === 'path' && !/Z/.test(o[1])).length === 1;
assert.ok(bubble(ops('xnor_gate')) && secondLine(ops('xnor_gate')), 'xnor_gate');
assert.ok(!bubble(ops('xor_gate')) && !secondLine(ops('nor_gate')), 'xor_gate and nor_gate');
// D flip-flop: the clock triangle stands on the inside of the edge, in front of the clock pin.
const clockMark = steps => {
    const pin = CM.get('dff').pins.find(p => p.name === 'clk'), wall = steps.find(o => o[0] === 'rect'), mark = steps.find(o => o[0] === 'poly' && o[2]?.close === false);
    if (!mark) return false;
    const [a, tip, b] = mark[1];
    return a[0] === wall[1] && b[0] === wall[1] && tip[0] > wall[1] && tip[1] === pin.y && a[1] + b[1] === 2 * pin.y;
};
assert.ok(clockMark(ops('dff')), 'dff');
// Two arrows drawn side by side must not merge into one blot.
for (const key of ['led', 'photodiode', 'phototransistor']) {
    const [a, b] = light(key);
    const inside = (p, t) => { const s = t.map((q, i) => { const r = t[(i + 1) % 3]; return Math.sign((r[0] - q[0]) * (p[1] - q[1]) - (r[1] - q[1]) * (p[0] - q[0])); }); return s.every(v => v >= 0) || s.every(v => v <= 0); };
    assert.ok(![...a.map(p => inside(p, b)), ...b.map(p => inside(p, a))].some(Boolean), key + ': the light arrows overlap');
}

// Each old drawing has to be refused.
assert.deepEqual(arrowFaults([[2, 9], [12, 14], [12, 4]], END, BAR), ['the arrow is off its line'], 'the floating PNP arrow');
assert.ok(arrowFaults([[102, 86], [102, 92], [108, 91]], [120, 80], [100, 92]).length, 'the older PNP arrow');
assert.ok(arrowFaults([[16, 17], [6, 12], [6, 22]], BAR, END).includes('the arrow is off its line'), 'the NPN arrow beside its line');
assert.deepEqual(arrowFaults(head(ops('npn'))[0], END, BAR), ['the arrow points the wrong way'], 'a reversed arrow');
assert.ok(arrowFaults(head(ops('pmos'))[0], BODY, CHANNEL).length && arrowFaults(head(ops('nmos'))[0], CHANNEL, BODY).length, 'the MOSFET arrows exchanged');
assert.ok(lightFaults('led', light('photodiode')).length && lightFaults('photodiode', light('led')).length, 'the light arrows exchanged');
assert.deepEqual(loose('or_gate', swap('or_gate', o => o[0] === 'line' && o[3] < 0, o => ['line', o[1], o[2], -24, o[4]])), ['a stops short of the symbol', 'b stops short of the symbol']);
assert.ok(!facing(swap('transformer', o => o[0] === 'arc', o => o[6] ? o.slice(0, 6) : [...o, { sweep: 0 }])), 'windings turned away');
assert.ok(!bubble(ops('xnor_gate').filter(o => o[0] !== 'circle')), 'an XNOR without its bubble');
assert.ok(!secondLine(ops('xnor_gate').filter(o => o[0] !== 'path' || /Z/.test(o[1]))), 'an XNOR without its second line');
assert.ok(!clockMark(swap('dff', o => o[0] === 'poly', o => ['poly', o[1].map(([x, y]) => [-40 - x, y]), o[2]])), 'a clock triangle outside the box');
assert.ok(!clockMark(swap('dff', o => o[0] === 'poly', o => ['poly', o[1].map(([x, y]) => [x, y - 20]), o[2]])), 'a clock triangle at the D pin');
assert.ok(!touches(ops('switch_spst')) && !touches(CM.get('switch_spst').pressedOps) && !touches(ops('fuse')) && !touches(ops('resistor')), 'another part in place of an unwanted contact');
assert.ok(!touches(swap('stray_contact', o => o[0] === 'line', o => ['line', o[1], o[2], Math.sign(o[1]) * 6, 0])), 'an unwanted contact with a gap');
assert.ok(!touches(ops('stray_contact').filter(o => o[0] !== 'poly')), 'an unwanted contact without its flash');
assert.ok(!triac(swap('triac', o => o[0] === 'poly', o => ['poly', o[1][0][0] < 0 && o[1][1][0] < 0 ? [[-10, -12], [-10, 12], [2, 0]] : [[10, -12], [10, 12], [-2, 0]], o[2]])), 'the bow tie');

console.log(`PASS - ${CM.keys().length} symbols have no loose lead, and arrows, windings, gates and thyristors are drawn the right way round in both libraries.`);

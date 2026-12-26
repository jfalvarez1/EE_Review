#!/usr/bin/env node
'use strict';
/**
 * test-polarized-capacitor - the symbol, and which way round it is drawn.
 *
 * The curved plate is the negative one. Its middle is the point nearest the
 * straight plate, and its ends bend away. The + sits beside the straight plate.
 * Both drawing libraries had the curve bent the other way, and one of them put
 * the + beside the curved plate.
 *
 * Checks:
 *   1. The symbol in both libraries, in both directions.
 *   2. Every polarized capacitor in a lesson has its negative plate on ground
 *      and its positive plate somewhere else. A coupling capacitor has no plate
 *      on ground. Then resistors lead from its positive plate to the supply, and
 *      from its negative plate to a signal input or to ground, not to the supply.
 *   3. A capacitor the lesson calls electrolytic uses the polarized symbol.
 *
 *   node tools/test-polarized-capacitor.js
 */
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

process.chdir(path.dirname(__dirname));
const { render } = require('./test-diagram-geometry');
const { circuit } = require('./drawn-circuit');

/** What is wrong with a symbol, measured along the line from its + pin to its - pin. */
function faults({ plate, middle, ends, plus, lead }) {
    const wrong = [];
    if (!(middle > plate)) wrong.push('the curved plate is not on the - side of the straight one');
    if (!ends.every(e => e > middle + 1)) wrong.push('the curve bends away from the straight plate');
    if (!(plus < plate)) wrong.push('the + is not on the straight plate side');
    if (Math.abs(lead - middle) > 0.1) wrong.push('the - lead does not start on the curved plate');
    return wrong;
}

// The component library stores its symbol as drawing steps.
const page = render('lessons/module-12/lesson-01.html', undefined, true);
const model = page.context.ComponentModels.get('capacitor_pol');
function measure(ops) {
    const lines = ops.filter(o => o[0] === 'line'), arc = ops.find(o => o[0] === 'arc');
    const [, cx, , r, a0, a1] = arc;
    assert.ok(Math.abs(a1 - a0) < 180 && !arc[6], 'an arc this test cannot measure');
    const x = deg => cx + r * Math.cos(deg * Math.PI / 180);
    return {
        plate: lines.find(l => l[1] === l[3])[1],
        middle: x((a0 + a1) / 2), ends: [x(a0), x(a1)],
        plus: ops.find(o => o[0] === 'text' && o[3] === '+')[1],
        lead: Math.min(...lines.filter(l => l[2] === l[4] && l[3] === model.pins.find(p => p.name === 'minus').x).map(l => l[1]))
    };
}
assert.ok(model.pins.find(p => p.name === 'plus').x < model.pins.find(p => p.name === 'minus').x);
assert.deepEqual(faults(measure(model.ops)), [], 'component-models capacitor_pol');
// It has to refuse the curve both libraries used to draw.
const old = model.ops.map(o => o[0] === 'arc' ? ['arc', -13, 0, 18, -42, 42] : o);
assert.ok(faults(measure(old)).some(f => /bends away/.test(f)), 'the old curve was not refused');

// The older library draws its symbol straight onto the page.
const { Schematic } = page.context.AD.Schematic;
for (const orient of ['horizontal', 'vertical']) {
    const host = page.context.document.createElement('div');
    const s = new Schematic(host, { width: 100, height: 100 });
    const text = [];
    s.text = (x, y, t) => text.push([x, y, t]);
    s.capacitorPol(0, 0, orient);
    const g = s.componentGroup.children.at(-1), along = orient === 'vertical' ? 1 : 0;
    const num = (el, k) => Number(el.getAttribute(k));
    const lines = g.children.filter(c => c.tagName.toLowerCase() === 'line').map(l => [[num(l, 'x1'), num(l, 'y1')], [num(l, 'x2'), num(l, 'y2')]]);
    const q = g.children.find(c => c.tagName.toLowerCase() === 'path').getAttribute('d').match(/-?[\d.]+/g).map(Number);
    const at = [q.slice(0, 2), q.slice(2, 4), q.slice(4, 6)].map(p => p[along]);
    assert.deepEqual(faults({
        plate: lines.find(([a, b]) => a[along] === b[along])[0][along],
        middle: at[0] / 4 + at[1] / 2 + at[2] / 4, ends: [at[0], at[2]],
        plus: text.find(t => t[2] === '+')[along],
        lead: lines.find(([, b]) => b[along] === 50)[0][along]
    }), [], 'schematic-svg capacitorPol ' + orient);
}

/** Every polarized capacitor in a drawing whose negative plate is not the one at the lower DC voltage. */
function reversed(view, id) {
    const c = circuit(view, id);
    const parts = [...c.parts];
    const at = (key, pin) => new Set(parts.filter(p => p.key === key).map(p => c.node(p, pin)));
    const grounds = at('ground', 'gnd'), supplies = at('vcc', 'vcc'), ports = at('port', 'a');
    // What the resistors connect to a plate. Ground and the supply have fixed voltages, so the way ends there.
    const reach = from => {
        const seen = new Set([from]), next = [from];
        while (next.length) {
            const here = next.pop();
            if (grounds.has(here) || supplies.has(here)) continue;
            for (const p of parts) {
                const pins = p.key === 'resistor' ? ['a', 'b'] : p.key === 'potentiometer' ? ['a', 'b', 'wiper'] : [];
                const nodes = pins.map(pin => c.node(p, pin));
                if (nodes.includes(here)) for (const n of nodes) if (!seen.has(n)) { seen.add(n); next.push(n); }
            }
        }
        const has = set => [...seen].some(n => set.has(n));
        return { supply: has(supplies), fixed: has(grounds) || has(ports) };
    };
    return parts.filter(p => p.key === 'capacitor_pol').filter(p => {
        const minus = c.node(p, 'minus'), plus = c.node(p, 'plus');
        if (grounds.has(minus) || grounds.has(plus)) return !grounds.has(minus) || grounds.has(plus);
        const low = reach(minus), high = reach(plus);
        return !(high.supply && low.fixed && !low.supply);
    }).map(p => p.label);
}
const lessons = fs.readdirSync('lessons', { recursive: true }).map(f => 'lessons/' + String(f).replace(/\\/g, '/')).filter(f => f.endsWith('.html'));
let checked = 0, first; const coupling = [];
for (const file of lessons) {
    const view = render(file, undefined, true);
    for (const [id, fig] of view.figures) {
        const caps = (fig.spec?.parts || []).filter(p => p.key === 'capacitor_pol');
        if (!caps.length) continue;
        assert.deepEqual(reversed(view, id), [], `${file}#${id} has a capacitor the wrong way round`);
        checked += caps.length;
        first ||= [view, id];
        if (caps.some(p => p.label === 'Cin')) coupling.push([view, id, caps.length]);
    }
}
assert.ok(checked >= 7, `only ${checked} polarized capacitors found`);
// Lesson 14-12 sizes its bulk capacitor by electrolytic tolerance.
const bulk = circuit(render('lessons/module-14/lesson-12.html', undefined, true), 'dis-diagram').part('Cbulk');
assert.equal(bulk.key, 'capacitor_pol', '14-12 draws its electrolytic with the plain symbol');

// It has to notice one that is turned round.
const [view, id] = first, fig = view.figures.get(id);
view.figures.set(id, { ...fig, spec: { ...fig.spec, parts: fig.spec.parts.map(p => p.key === 'capacitor_pol' ? { ...p, rotate: (p.rotate || 0) + 180 } : p) } });
assert.equal(reversed(view, id).length, fig.spec.parts.filter(p => p.key === 'capacitor_pol').length, 'a reversed capacitor was not detected');
view.figures.set(id, fig);
// The same for each coupling capacitor, alone and together with the one at the emitter.
assert.deepEqual(coupling.map(([, id]) => id), ['lab52-diagram', 'lab54-diagram'], 'the coupling capacitors in lessons 5-2 and 5-4');
for (const [view, id, count] of coupling) {
    const fig = view.figures.get(id), turned = which => ({ ...fig, spec: { ...fig.spec, parts: fig.spec.parts.map(p => p.key === 'capacitor_pol' && which(p) ? { ...p, rotate: (p.rotate || 0) + 180 } : p) } });
    view.figures.set(id, turned(p => p.label === 'Cin')); assert.deepEqual(reversed(view, id), ['Cin'], id + ': a reversed coupling capacitor was not detected');
    view.figures.set(id, turned(() => true)); assert.equal(reversed(view, id).length, count, id + ': two reversed capacitors were not detected');
    view.figures.set(id, fig); assert.deepEqual(reversed(view, id), []);
}

console.log(`PASS - the polarized capacitor symbol is right in both libraries, and all ${checked} in the lessons have + on the higher side.`);

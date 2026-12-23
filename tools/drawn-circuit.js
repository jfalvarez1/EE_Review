'use strict';
/**
 * drawn-circuit - read a component drawing back as a circuit.
 *
 * Takes a page from test-diagram-geometry's render() and the id of a drawing.
 * Joins the wires, finds every pin, and answers which net a pin is on. A test
 * can then check the circuit a reader sees, not the code that drew it.
 *
 * Wires join where one ends on another or where a dot marks a crossing. Wires
 * that merely cross stay apart.
 */
const assert = require('node:assert/strict');
const { issues } = require('./test-diagram-geometry');

function circuit(page, id) {
    const fig = page.figures.get(id);
    assert.ok(fig?.spec, id + ' is not a local component drawing');
    assert.deepEqual(issues(fig), [], id);
    const { parts, wires, texts = [], dots = [] } = fig.spec;
    const between = (v, a, b) => v >= Math.min(a, b) - 0.01 && v <= Math.max(a, b) + 0.01;
    const on = ([x, y], w) => w.slice(1).some(([c, d], i) => between(x, w[i][0], c) && between(y, w[i][1], d));
    const net = wires.map((_, i) => i);
    for (const _ of wires) wires.forEach((a, i) => wires.forEach((b, j) => {
        if (a.some(p => on(p, b)) || dots.some(p => on(p, a) && on(p, b))) net[i] = net[j] = Math.min(net[i], net[j]);
    }));
    const part = name => parts.find(p => p.label === name || p.key === name);
    const node = (name, pin) => {
        assert.ok(part(name), id + ' has no ' + name);
        const at = page.context.ComponentModels.draw(part(name).key, part(name)).pins[pin];
        assert.ok(at, id + ': ' + name + ' has no pin ' + pin);
        const i = wires.findIndex(w => on([at.x, at.y], w));
        assert.ok(i >= 0, id + ' leaves ' + name + ' ' + pin + ' open');
        return net[i];
    };
    const value = name => {
        const [, n, prefix] = /^([\d.]+) (k|m|µ)?[ΩFV]$/.exec(part(name).value);
        return n * ({ k: 1e3, m: 1e-3, 'µ': 1e-6 }[prefix] || 1);
    };
    return { parts, part, node, value, shows: t => assert.ok(texts.some(x => x.text === t), id + ' should show ' + t) };
}

module.exports = { circuit };

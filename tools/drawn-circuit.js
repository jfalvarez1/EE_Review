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
 *
 * buildTable() reads a lab's build table, and matchTable() requires a drawing
 * to show the same parts, values and connections, and nothing else.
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
    const part = name => typeof name === 'object' ? name : parts.find(p => p.label === name || p.key === name);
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

const plain = s => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/\s+/g, ' ').replace(/ ,/g, ',').trim();

/** One row per part: { name, value, joins: [[pin, node], ...] }. A two-pin part lists its pins as 0 and 1. */
function buildTable(question) {
    return [...question.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(([, name, , value, connect]) => {
        const text = plain(connect);
        const two = /^(?:from|between) (\w+) (?:to|and) (\w+)$/.exec(text);
        const three = /^(drain|collector) (\w+), (gate|base) (\w+), (source|emitter) (\w+)$/.exec(text);
        assert.ok(two || three, name + ': ' + text);
        return { name, value: plain(value), joins: two ? [[0, two[1]], [1, two[2]]] : [[three[1], three[2]], [three[3], three[4]], [three[5], three[6]]] };
    });
}

/** The table's order: a voltage source runs from plus to minus, a current source from where it draws to where it delivers. */
const PINS = { vsource: ['plus', 'minus'], acsource: ['plus', 'minus'], isource: ['in', 'out'], resistor: ['a', 'b'], capacitor: ['a', 'b'], capacitor_pol: ['plus', 'minus'], vcc: ['vcc'] };
const whole = s => ` ${s} `.replace(/(\.\d*?)0+(?= )/g, '$1').replace(/\.(?= )/g, '');

function matchTable(c, rows, id) {
    const nodes = new Map([['ground', c.node('ground', 'gnd')]]);
    for (const row of rows) {
        const supply = /^V(CC|DD)$/.test(row.name), part = supply ? c.part('vcc') : c.part(row.name);
        assert.ok(part, id + ' does not draw ' + row.name);
        if (supply) assert.ok(part.label.endsWith(row.value.replace(' DC', '')), id + ' supply value');
        else if (part.value) assert.ok(whole(row.value).includes(whole(part.value)), id + ' shows ' + row.name + ' as ' + part.value + ', the table says ' + row.value);
        else assert.ok(/^[MQ]\d$/.test(row.name), id + ' gives no value for ' + row.name);
        for (const [pin, name] of row.joins) {
            if (supply && pin === 1) { assert.equal(name, 'ground'); continue; }
            const at = typeof pin === 'string' ? pin : PINS[part.key][pin];
            const net = c.node(supply ? 'vcc' : row.name, at);
            if (nodes.has(name)) assert.equal(net, nodes.get(name), id + ': ' + row.name + ' ' + at + ' is not on ' + name);
            else nodes.set(name, net);
        }
    }
    assert.equal(new Set(nodes.values()).size, nodes.size, id + ' joins two nodes the table keeps apart');
    assert.equal(c.parts.filter(p => !['ground', 'port'].includes(p.key)).length, rows.length, id + ' draws a part the table does not list');
}

module.exports = { circuit, buildTable, matchTable, plain };

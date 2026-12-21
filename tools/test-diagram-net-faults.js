#!/usr/bin/env node
'use strict';

// Inject bad circuits into the same parser and pin checker used by the audit.
const assert = require('assert');
const { checkFile } = require('./check-diagram-nets');
const { unexpected } = require('./check-schematic-format');
assert.deepStrictEqual(unexpected(['a','a'],[{id:'a'}]),[]);
assert.deepStrictEqual(unexpected(['a','b'],[{id:'b'},{id:'c'}]),[{id:'c'}]);
assert.deepStrictEqual(unexpected(['a','b'],[{id:'a'},{id:'a'}]),[{id:'a'}]);
const diagram = value => 'ComponentModels.diagram(' + JSON.stringify(value) + ');';
const test = (value, kind) => {
    const result = checkFile('mutation', typeof value === 'string' ? value : diagram(value));
    assert(result.specs, 'the checker silently skipped a call');
    const flags = result.findings.map(f=>f.kind);
    if (kind) assert(flags.includes(kind), kind+' missing: '+JSON.stringify(result.findings));
    else assert.deepStrictEqual(flags, []);
};

const correct = {
    parts: [
        { key: 'port', x: 15, y: 40, rotate: 180 },
        { key: 'resistor', x: 80, y: 40 },
        { key: 'port', x: 145, y: 40 }
    ],
    wires: [[[30,40],[55,40]],[[105,40],[130,40]]]
};
test(correct);
const crossing = {
    ...correct, parts:[...correct.parts,
        {key:'port',x:15,y:80,rotate:180},{key:'port',x:65,y:110,rotate:90}],
    wires:[...correct.wires, [[40,40],[40,65],[65,65],[65,95]], [[120,40],[120,80],[30,80]]]
};
test(crossing);
test({...crossing,dots:[[65,80]]},'SHORT');
test({...crossing,dots:[[65]]},'INVALID DATA');
test({ ...correct, wires: [[[30,40],[51,40]], correct.wires[1]] }, 'FLOATING PIN');
test({ ...correct, wires: [...correct.wires, [[55,40],[105,40]]] }, 'SHORT');
test({ ...correct, wires: [...correct.wires, [[30,40],[47,41]]] }, 'DIAGONAL');
test({ ...correct, wires: [...correct.wires, [[55,40],[55,54]]] }, 'FLOATING WIRE');
test({ ...correct, parts: [...correct.parts, {key:'noSuchPart', x:21, y:70}] }, 'UNKNOWN KEY');
test({ ...correct, wires: [[[30,40],[55,null]]] }, 'INVALID DATA');
test('ComponentModels . diagram ( buildSpec() )', 'UNPARSED');
test('ComponentModels.diagram({ parts: extraParts, wires: [] })','UNPARSED');
const variants = 'const stage = (enabled) => ComponentModels.diagram({parts:'+
    JSON.stringify(correct.parts)+', wires:enabled ? '+JSON.stringify(correct.wires)+' : []}); stage(true); stage(false);';
test(variants,'FLOATING PIN');
assert.strictEqual(checkFile('variants',variants).specs,2);
const opamp = {
    parts: [
        {key:'opamp',x:125,y:140},
        {key:'port',x:35,y:130,rotate:180},
        {key:'port',x:35,y:150,rotate:180},
        {key:'port',x:220,y:140}
    ],
    wires: [[[50,130],[90,130]],[[50,150],[90,150]],[[160,140],[205,140]]]
};
test(opamp);
test({...opamp,wires:[...opamp.wires, [[80,130],[80,150]]]},'SHORT');
test({...opamp,wires:[...opamp.wires.slice(0,2),[[163,140],[205,140]]]},'FLOATING PIN');
for (const key of ['npn','pnp']) {
    const q = {
        parts: [
            {key,x:100,y:100}, {key:'port',x:20,y:100,rotate:180},
            {key:'port',x:180,y:50}, {key:'port',x:180,y:150}
        ],
        wires: [[[35,100],[75,100]],[[115,65],[115,50],[165,50]],[[115,135],[115,150],[165,150]]]
    };
    const add = path => ({...q,wires:[...q.wires,path]});
    test(q);
    test(add([[50,100],[50,50],[115,50]])); // A diode-connected BJT is legal.
    test(add([[50,100],[50,150],[115,150]]),'SHORT');
    test(add([[135,50],[135,150]]),'SHORT');
}
console.log('Circuit mutations passed: opens, shorts, op-amp inputs, BJT emitter paths, diagonals and unresolved data.');

#!/usr/bin/env node
'use strict';

// Inject bad circuits into the same parser and pin checker used by the audit.
const assert = require('assert');
const { checkFile, pinsOf } = require('./check-diagram-nets');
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
// A shared drawing is checked once for each call, with the values that call passes.
const shared = body => 'const stage = (title, x) => ComponentModels.diagram({title, parts:'+JSON.stringify(correct.parts)+
    ', wires:[[[30,40],[x,40]],'+JSON.stringify(correct.wires[1])+']}); '+body;
test(shared("stage('One', 55); stage('Two', 55);"));
assert.strictEqual(checkFile('shared',shared("stage('One', 55); stage('Two', 55);")).specs,2);
test(shared("stage('One', 55); stage('Two', 51);"),'FLOATING PIN');
test(shared("stage('One', 55); stage(name, 55);"),'UNPARSED');
test(shared("stage(name, 55);"),'UNPARSED');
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
// A resistor between two pins of a chip is connected. One loose end is not.
const chip = {
    blocks: [{x:200,y:100,w:80,h:100,label:'U1'}],
    parts: [{key:'resistor',x:100,y:100,rotate:90,label:'Rg'}],
    wires: [[[160,75],[100,75]],[[160,125],[100,125]]]
};
test(chip);
test({...chip,wires:chip.wires.slice(0,1)},'ISOLATED PART');
test({...chip,wires:[[[150,75],[100,75]],chip.wires[1]]},'ISOLATED PART');
test({...chip,blocks:[]},'ISOLATED PART');
// A battery on the table: one part alone, and both its ends led to terminals that are marked open.
const alone = {
    parts: [{key:'battery',x:100,y:95}],
    wires: [[[100,70],[100,45],[170,45]],[[100,120],[100,145],[170,145]]],
    opens: [[170,45],[170,145]]
};
test(alone);
test({...alone,opens:alone.opens.slice(0,1)},'ISOLATED PART');
test({...alone,opens:[]},'ISOLATED PART');
test({...alone,opens:[[170,45],[174,145]]},'ISOLATED PART');
test({...alone,parts:[...alone.parts,{key:'lamp',x:250,y:95}]},'ISOLATED PART');
test({...alone,wires:[...alone.wires,[[170,45],[170,145]]]},'ISOLATED PART');
test({...alone,wires:[...alone.wires,[[200,45],[200,145]]],opens:[...alone.opens,[200,45],[200,145]]},'ISOLATED PART');
// Two equal parts side by side, joined at both ends. A wire straight across one of them takes it out of the circuit.
for (const key of ['battery','lamp','vsource','acsource','isource','capacitor_pol','zener','schottky','led','tvs','fuse','motor','crystal']) {
    const first = {key,x:200,y:200}, ends = pinsOf(first).map(p => [p.x,p.y]);
    assert.strictEqual(ends.length, 2, key);
    const flat = ends[0][1] === ends[1][1], move = ([x,y]) => flat ? [x,y+100] : [x+100,y], [x,y] = move([200,200]);
    const pair = {parts:[first,{key,x,y}],wires:ends.map(e => [e,move(e)])};
    test(pair);
    test({...pair,wires:[...pair.wires,ends]},'SHORT');
}
// A block diagram needs no symbols, but every block needs a name, a place and a size.
const chain = {parts:[],blocks:[{x:60,y:50,w:80,h:40,label:'A'},{x:200,y:50,w:80,h:40,label:'B'}],wires:[[[100,50],[160,50]]]};
test(chain);
test({...chain,blocks:[]},'INVALID DATA');
test({...chain,blocks:[chain.blocks[0],{...chain.blocks[1],label:''}]},'INVALID DATA');
test({...chain,blocks:[chain.blocks[0],{...chain.blocks[1],w:undefined}]},'INVALID DATA');
test({...chain,wires:[[[100,50],[150,50]]]},'FLOATING WIRE');
// A base on the right is only for the left half of a mirror with its bases facing.
const mirror = {
    parts: [
        {key:'pnp',x:100,y:100,rotate:180},
        {key:'pnp',x:180,y:100,rotate:180,mirror:true},
        {key:'port',x:85,y:35,rotate:270},{key:'port',x:195,y:35,rotate:270},
        {key:'port',x:85,y:165,rotate:90},{key:'port',x:195,y:165,rotate:90}
    ],
    wires: [[[125,100],[155,100]],[[85,50],[85,65]],[[195,50],[195,65]],[[85,135],[85,150]],[[195,135],[195,150]]]
};
test(mirror);
test({...mirror,parts:mirror.parts.map((p,i)=>i===1?{...p,mirror:false}:p)},'ORIENTATION');
test({...mirror,wires:[[[125,100],[125,40],[155,40],[155,100]],...mirror.wires.slice(1)]},'ORIENTATION');
test({...mirror,parts:mirror.parts.filter((_,i)=>i!==1)},'ORIENTATION');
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

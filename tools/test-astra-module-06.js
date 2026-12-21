'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const lesson = n => fs.readFileSync(path.join(__dirname,'../lessons/module-06/lesson-'+String(n).padStart(2,'0')+'.html'), 'utf8');
const figures = n => [...lesson(n).matchAll(/ComponentModels\.diagram\((\{[\s\S]+?\n +\})\);/g)]
    .map(m => require('vm').runInNewContext('('+m[1]+')', {}, {timeout:1000}));
const get = (n,title) => {
    const d = figures(n).find(spec => spec.title.includes(title));
    assert(d,'missing '+title);
    return d;
};
const has = (d, coords) => assert(d.wires.some(w=>JSON.stringify(w)===JSON.stringify(coords)), d.title+' missing path '+JSON.stringify(coords));
for (const kind of ['N','P']) {
    const fet = get(1, kind+'-channel MOSFET');
    assert.equal(fet.parts[0].key,kind.toLowerCase()+'mos');
    assert.equal(fet.parts.find(p=>p.y===35).label,kind==='N'?'Drain':'Source');
    const body = get(23,kind+'-channel body diode');
    assert.equal(body.parts.find(p=>p.key==='diode').rotate,270);
    assert.equal(body.parts.find(p=>p.y===34&&p.key==='port').label,kind==='N'?'D':'S');
    has(body,[[115,62],[115,34],[202,34],[202,72]]);
    has(body,[[115,132],[115,160],[202,160],[202,122]]);
}
const cg = get(5,'Common-gate amplifier');
has(cg,[[217,35],[217,64]]);
has(cg,[[217,114],[217,128],[267,128]]);
assert(cg.dots.some(([x,y])=>x===112&&y===163));
assert(cg.dots.some(([x,y])=>x===217&&y===299));
assert(!cg.wires.some(w=>w.some(([x,y])=>x===217&&y>64&&y<114)));
for (const id of ['soa-limits','soa-die','soa-ramp']) assert(lesson(16).includes("getElementById('"+id+"')"));
assert(lesson(16).includes('thermal model alone'));
const pass = get(23,'CMOS transmission gate');
has(pass,[[121,104],[84,104],[84,200],[121,200]]);
has(pass,[[191,104],[228,104],[228,200],[191,200]]);
assert.equal(get(23,'High-side P').parts.find(p=>p.key==='pmos').rotate,180);
assert(lesson(23).includes('gate must be at 14 V'));
assert(!/500ns|Every MOSFET has/.test(lesson(23)));
console.log('PASS - MOSFET pins, common gate, SOA panels, switch references and body diodes.');

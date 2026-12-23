'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const html = read('lessons/module-28/lesson-04.html');
const controls = [...html.matchAll(/<input type="range" id="(mp-\w+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)];
assert.equal(controls.length,4);
assert(html.includes('63.7 dB') && html.includes('0.095 dB'));
const nodes={}, d=[], output={}, events={}, values={};
const document = {getElementById(id) {
    return nodes[id] ||= {addEventListener(type,f) { if (type==='input') events[id]=f; }};
}};
for (const [,id,min,max,step,x] of controls) {
    assert(Math.abs((x-min)/step-Math.round((x-min)/step))<1e-6);
    values[id]=+x;
}
const scope = {document,ComponentModels:{diagram(s){d.push(s);return '<svg/>';}},
    AD:{num:id=>values[id],fmtUnit:(x,u)=>x+' '+u,setText:(id,s)=>output[id]=s}};
scope.window=scope;
vm.runInNewContext(read('assets/grid-art.js'),scope);
vm.runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],scope);
assert.equal(d.length,2);
const has = (i,w) => assert(d[i].wires.some(a=>JSON.stringify(a)===JSON.stringify(w)),JSON.stringify(w));
assert(d[0].parts.some(p=>p.key==='opamp'&&p.mirror&&p.rotate===180));
has(0,[[51,60],[127,60]]);
has(0,[[51,264],[127,264]]);
has(0,[[127,80],[95,80],[95,137]]);
has(0,[[127,244],[95,244],[95,187]]);
has(0,[[187,113],[232,113],[232,70]]);
has(0,[[187,211],[232,211],[232,254]]);
assert.equal(d[1].parts.filter(p=>p.key==='resistor'&&p.label==='R').length,4);
// The difference stage, pin by pin: Y drives the minus input, X the plus input, each through its own R.
let nth=0;
const named=d[1].parts.map(p=>p.key==='resistor'?{...p,label:['Ry','Rx','Rf','Rg'][nth++]}:p);
assert.equal(require('./drawn-circuit').paths({spec:{...d[1],parts:named}}),'OUT.a Rf.b opamp.out | Rf.a Ry.b opamp.in_neg | Rg.a Rx.b opamp.in_pos | Rg.b ground.gnd | Rx.a X.a | Ry.a Y.a | open opamp.vcc | open opamp.vee');
for (const [,id,min,max,,start] of controls) {
    for (const v of [min,max,start]) {
        values[id]=+v;
        events[id]();
        const r=10**values['mp-rs'], e=values['mp-en'], i=10**values['mp-in'], bw=10**values['mp-bw'];
        const src=Math.sqrt(4*1.380649e-5*300*r);
        const total=Math.hypot(src,e,i*r/1000);
        assert.equal(output['mp-nf'], (20*Math.log10(total/src)).toFixed(2)+' dB');
        assert.equal(output['mp-ein'], (20*Math.log10(total*Math.sqrt(bw)*1e-9/0.7746)).toFixed(1)+' dBu');
        assert(output[id+'-val'].includes(({ 'mp-rs':r, 'mp-en':e.toFixed(1), 'mp-in':i.toFixed(2),'mp-bw':bw })[id]));
        assert(nodes['mp-curve'].innerHTML.includes('<circle'));
        assert(!/NaN|Infinity/.test(nodes['mp-curve'].innerHTML));
    }
}
console.log('PASS - mic input polarity, feedback, matched subtraction and all four noise controls.');

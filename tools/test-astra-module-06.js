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
// Both legacy renderers use this geometry. The arrow marks the bulk,
// so its direction must reverse with both channel type and mirroring.
const svgSource=fs.readFileSync(path.join(__dirname,'../assets/schematic-svg.js'),'utf8');
const geom=svgSource.match(/function enhancementFet\([\s\S]*?\n\}/);
assert(geom,'shared MOSFET geometry');
const makeFet=require('vm').runInNewContext('('+geom[0]+')');
for(const compact of [true,false]) for(const p of [true,false]) for(const d of [1,-1]) {
    const rail=d*(compact?15:20),end=compact?25:30;
    const shape=makeFet(0,0,d,p,compact);
    const hasLine=a=>shape.lines.some(b=>String(a)===String(b));
    assert(hasLine([-20*d,0,-10*d,0]),'gate pin');
    for(const y of [-1,1])assert(hasLine([rail,12*y,rail,end*y]),'external pins unchanged');
    assert(hasLine([rail,0,rail,p?-12:12]),'body tied to source');
    const bulk=makeFet(0,0,d,p,compact,true);
    assert(!bulk.lines.some(([x,y,end])=>x===rail && y===0 && end===rail),'independent body pin');
    const [tip,,base]=shape.arrow.match(/-?\d+/g).map(Number);
    assert.equal(Math.sign(tip-base),p?d:-d,'bulk arrow from P to N');
}
for (const n of [18,19]) assert(!lesson(n).includes('<svg '),'replace legacy MOSFET drawings');
assert(lesson(18).includes('same net') && !/Connect to ground planes/.test(lesson(18)));
assert(lesson(19).includes('source return') && lesson(19).includes('AD.parallelPair()'));
assert(lesson(7).includes('separateBody: true') && lesson(7).includes('[bodyX, gndY]'));
assert(!lesson(8).includes('CS (bypass)'));
const kit=fs.readFileSync(path.join(__dirname,'../assets/practical-schematics.js'),'utf8');
const pair=kit.match(/AD\.parallelPair = function \(\) \{[\s\S]*?\n\};/);
const context={AD:{},ComponentModels:{diagram:s=>s}};
require('vm').runInNewContext(pair[0],context);
const branches=context.AD.parallelPair();
assert.equal(branches.parts.filter(p=>p.key==='nmos').length,2);
assert.equal(branches.parts.filter(p=>p.key==='resistor').length,3);
has(branches,[[264,30],[264,39]]);
has(branches,[[264,89],[264,233],[183,233]]);
for(const y of [142,268]) has(branches,[[123,y],[143,y]]);
assert(lesson(18).includes('mosfet-plan.svg') && lesson(18).includes('mosfet-drain.svg'));
{
    const p=require('./test-diagram-geometry').render('lessons/module-06/lesson-24.html',undefined,true);
    const el=id=>p.document.getElementById('sel-'+id);
    const change=(id,v)=>{el(id).value=String(v);el(id)._listeners.get('input').forEach(f=>f());};
    assert(el('trade').innerHTML.includes('300 mΩ'));
    for(const khz of [0,50,200,1000]){
        change('slide',khz);
        assert.equal(Number(el('fsw').value),khz);
        assert.equal(el('ptotal').textContent,(1+.0027*khz).toFixed(2)+' W');
        assert.equal(el('device').textContent,(1+.0024*khz).toFixed(2)+' W');
        assert.equal(el('pgate').textContent,(.30*khz).toFixed(1)+' mW');
        assert.equal((el('bars').innerHTML.match(/data-mark="loss"/g)||[]).length,3);
    }
    change('edge',0);
    assert.equal(el('psw').textContent,'0.0 mW');
    change('fsw',0);change('id',0);
    assert.equal(el('ptotal').textContent,'0.00 W');
    change('rdson',-1);
    assert.equal(el('ptotal').textContent,'—');
}
console.log('PASS - MOSFET pins, common gate, SOA panels, switch references and body diodes.');

// The switch lesson used to assemble diagrams from SVG fragments at runtime.
{
    const all=require('./check-study-figures').studyFigures(6,{11:[1,3,1,1]});
    const circuit=id=>all.get('6-11-'+id).spec;
    const p=circuit('2-3').parts.find(x=>x.key==='pmos');
    assert(p.mirror && p.rotate===180,'PMOS source at the top');
    const boot=circuit('3-1');
    assert(boot.parts.some(x=>x.key==='switch_spdt' && x.mirror));
    assert(boot.parts.some(x=>x.key==='diode' && !x.rotate));
    has(boot,[[215,147],[215,215]]);
    assert.equal(circuit('4-1').parts.find(x=>x.key==='diode').rotate,270);
    assert(!lesson(11).includes('svg.innerHTML = `'));
    const ui=require('./test-diagram-geometry').render('lessons/module-06/lesson-11.html',undefined,true);
    const el=id=>ui.document.getElementById(id);
    const change=(id,v)=>{el(id).value=String(v);el(id)._listeners.get('input').forEach(h=>h())};
    const plot=(id,mark)=>el(id).innerHTML.match(new RegExp('<path d="([^"]+)"[^>]*data-mark="'+mark+'"'))?.[1];
    assert.equal(parseFloat(el('p-cond').textContent),0.25);
    assert.equal(parseFloat(el('tr-est').textContent),15);
    for(const [id,values] of Object.entries({vcc:[5,26,48,12],id:[1,15,30,5],rdson:[5,55,100,20],qg:[5,100,200,30],freq:[10,250,500,100],vgs:[5,12,15,10]})){
        const mark=id==='qg'?'gate-time':id==='vgs'?'input':'output';
        const host=id==='qg'?'gate-interval':'switch-pulses';
        const base=plot(host,mark);
        assert(base,id);
        for(const v of values){
            change(id,v);
            assert.equal(plot(host,mark)===base,v===values.at(-1),id+' trace');
            const n=k=>Number(el(k).value);
            assert.equal(parseFloat(el(id+'-val').textContent),v);
            assert.equal(parseFloat(el('p-cond').textContent),+(n('id')**2*n('rdson')/2000).toFixed(2));
            assert.equal(parseFloat(el('tr-est').textContent),n('qg')/2);
            assert(plot('gate-interval','drop'));
            const cycles=el('switch-pulses').innerHTML;
            if(n('freq')===10) assert(cycles.includes('100 µs'));
            if(n('freq')===500) assert(cycles.includes('20 µs'));
            assert.equal(parseFloat(el('p-gate').textContent),+(n('qg')*n('freq')*n('vgs')/1000).toFixed(1));
        }
    }
    for (const id of ['qg-canvas','loss-canvas','rdson-temp-canvas']) assert(plot(id,'trace-0'));
    const base=plot('switching-canvas','output');
    for(const v of [1,25,50,10]){
        change('rg',v);
        const ns=2*(v+5);
        assert.equal(parseFloat(el('ton-calc').textContent),ns);
        assert.equal(parseFloat(el('toff-calc').textContent),ns);
        assert(Math.abs(parseFloat(el('p-sw').textContent)-0.006*ns)<.00051);
        assert.equal(plot('switching-canvas','output')===base,v===10);
        assert.equal(plot('switching-canvas','reference-output')!==undefined,v!==10);
    }
}

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(6, {"14":[1],"15":[2,1,1],"20":[2,1,1,1],"21":[2,1,1,1,1,1],"22":[1,1,1,1,1],"25":[1,1,2,1]});
    const verify = require('assert');
    const ui=panels.get('6-20-1-1').spec;
    verify(ui.parts.some(p=>p.key==='inductor'));
    verify(ui.parts.some(p=>p.key==='nmos'));
    verify.match(panels.get('6-21-3-1').svg,/0.5%/);
    verify.match(panels.get('6-22-2-1').svg,/2DEG/);
    verify.match(panels.get('6-22-3-1').svg,/drift/);
    const file=require('path').join(__dirname,'../lessons/module-06/lesson-20.html');
    for(const v of [0,50,75,100,120]) {
        const page=require('./test-diagram-geometry').render(file,s=>s.replace('id="uis-vdd" value="50"','id="uis-vdd" value="'+v+'"'),true);
        const html=page.document.getElementById('uis-results').innerHTML;
        verify.doesNotMatch(html,/NaN|Infinity/);
        if(v>=100) verify.match(html,/above the supply/);
        else {
            const energy=100*20*(100e-6*20/(100-v))/2;
            verify(html.includes((energy*1000).toFixed(2)+' mJ'),'integrate triangular avalanche power');
        }
    }
    console.log('Module 06 verified',panels.size,'rendered panels');
}

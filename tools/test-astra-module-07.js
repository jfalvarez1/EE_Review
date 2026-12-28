'use strict';
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const html=fs.readFileSync('lessons/module-07/lesson-11.html','utf8');
assert(html.includes('mos-soa') && !/100(?:\s|&nbsp;)?µs/.test(html));
assert(html.includes('13.7 / 16.5') && html.includes('17.1 / 22.2'));
const {context,document}=createLessonContext(html);
const el=id=>document.getElementById('mos-'+id);
const values={id:10,rds:0.01,qg:50e-9,fsw:100000,vbus:48,edges:25};
for(const [id,value] of Object.entries(values))el(id).value=String(value);
context.AD.parseNumValue=Number;
for(const code of extractScripts(html))vm.runInContext(code,context);
for (const ns of [5,100,25]) {
    el('edges').value=String(ns);
    el('edges')._listeners.get('input').forEach(f=>f());
    assert.strictEqual(el('edges-val').textContent,ns+' ns');
    const model=context.calculateMOSFET();
    const power=0.5 + 240*100000*ns*1e-9;
    assert(Math.abs(model.pDevice-power)<1e-9);
    assert(Math.abs(model.pGate-0.05)<1e-9);
    assert(Math.abs(model.fom-500)<1e-9);
    assert(Math.abs(model.deltaT-40*power)<1e-9);
    assert(el('bars').innerHTML.includes('<svg'));
}
el('fsw').value='0';
assert.equal(context.calculateMOSFET().pGate,0);
el('qg').value='-1';
assert.equal(context.calculateMOSFET(),null);
assert(el('soa').innerHTML.includes('Short pulse'));
const css=fs.readFileSync('assets/styles.css','utf8');
assert(/#lesson-content \.card > canvas\s*\{[^}]*max-width:\s*100%/.test(css));
{
    const page=require('./test-diagram-geometry').render('lessons/module-07/lesson-13.html',undefined,true);
    const field=k=>page.document.getElementById('par-'+k);
    assert(field('pair').innerHTML.includes('cm-nmos') && field('pair').innerHTML.includes('Rg2'));
    const {spec}=page.figures.get('par-stack');
    assert.equal(spec.parts.filter(p=>p.key==='nmos').length,2);
    assert.equal(spec.parts.filter(p=>p.key==='resistor').length,2);
    assert.deepStrictEqual(require('./check-diagram-nets').checkDrawings('stack',[spec]).findings,[]);
    for(const r of [5,10,15,20]){
        field('r2').value=String(r);
        field('r2')._listeners.get('input').forEach(fn=>fn());
        const first=20*r/(10+r),second=20-first;
        assert(field('split').innerHTML.includes(first.toFixed(2)+' A'));
        assert(field('split').innerHTML.includes(second.toFixed(2)+' A'));
        assert(field('loss').textContent.includes((first**2*.01+second**2*r/1000).toFixed(2)+' W'));
    }
    field('n').value='2.5';page.context.calculateParallel();
    assert(field('results').textContent.includes('whole number'));
    field('n').value='3';field('config').value='series';field('rds').value='0.01';
    assert(Math.abs(page.context.calculateParallel().volts-240)<1e-8);
    field('config').value='parallel';
    assert(Math.abs(page.context.calculateParallel().amps-120)<1e-8);
}
console.log('PASS - SOA labels, gate charge units, separate drive loss, device heating and desktop canvas sizing.');

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(7, {"5":[1],"6":[0,1],"7":[2,1],"8":[1,1],"9":[1],"10":[2,1],"12":[2,1,1],"14":[1,1,1,2]});
    const verify = require('assert');
    const circuit=key=>panels.get(key).spec;
    const stage=circuit('7-5-1-1');
    const pins=label=>{
        const part=stage.parts.find(p=>p.label===label);
        return require('../assets/component-models').draw(part.key,part).pins;
    };
    const point=pin=>[pin.x,pin.y];
    for (const [q,resistor] of [['Q1','Re1'],['Q2','Re2']]) {
        const emitter=point(pins(q).emitter);
        const ends=Object.values(pins(resistor)).map(point);
        verify(stage.wires.some(wire=>wire.some(p=>String(p)===String(emitter)) &&
            wire.some(p=>ends.some(end=>String(p)===String(end)))),q+' emitter must feed '+resistor);
    }
    // The bridge of Lesson 7-6 answers to taps. tools/test-live-circuits.js solves all of its states.
    const bridge=require('./test-diagram-geometry').render('lessons/module-07/lesson-06.html',undefined,true).figures.get('hb-live-view').spec;
    verify.deepStrictEqual(require('./check-diagram-nets').checkDrawings('bridge',[bridge]).findings,[]);
    verify.equal(bridge.parts.filter(p=>p.key==='nmos').length,4);
    verify(bridge.parts.some(p=>p.key==='motor'));
    verify.equal(circuit('7-8-1-1').parts.find(p=>p.key==='nmos').rotate,90);
    verify.equal(circuit('7-10-2-1').parts.filter(p=>p.key==='npn').length,2);
    verify.match(panels.get('7-12-1-2').svg,/p\+.*collector/i);
    verify.match(panels.get('7-14-3-1').svg,/trace-1/);
    console.log('Module 07 verified',panels.size,'rendered panels');
}

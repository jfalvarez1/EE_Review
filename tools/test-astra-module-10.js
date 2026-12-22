'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(10, {"1":[1,1,1],"2":[2,1],"3":[2,2],"4":[2],"5":[1],"6":[2,2],"7":[1,1],"8":[1,2],"9":[1],"10":[1,1,1],"11":[2],"12":[1,2],"13":[1,1]});
    const verify = require('assert');
    verify.match(panels.get('10-1-1-1').svg,/Dominant 0/);
    verify.match(panels.get('10-1-3-1').svg,/envelope/);
    const pierce=panels.get('10-2-1-1').spec;
    verify.equal(pierce.parts.filter(p=>p.key==='capacitor').length,2);
    for(const k of ['crystal','not_gate','resistor'])verify(pierce.parts.some(p=>p.key===k));
    const loadPage=require('./test-diagram-geometry').render('lessons/module-10/lesson-02.html',undefined,true);
    const cap=id=>loadPage.document.getElementById(id);
    const loadPlot=()=>cap('study-10-2-1-2').innerHTML;
    const initial=loadPlot();
    for (const a of [6,12,19,24,30]) for (const b of [6,12,19,24,30]){
        for(const [id,v] of [['pierce-c1',a],['pierce-c2',b]]){
            cap(id).value=String(v);
            cap(id)._listeners.get('input').forEach(f=>f());
            verify.equal(parseFloat(cap(id+'-val').textContent),v);
        }
        const pf=1/(1/a+1/b)+3;
        const diagram=cap('study-10-2-1-1').innerHTML;
        verify(diagram.includes('C1 · '+a+' pF') && diagram.includes('C2 · '+b+' pF'));
        verify(Math.abs(parseFloat(cap('pierce-load').textContent)-pf)<0.00501);
        const y=mark=>+loadPlot().match(new RegExp('<rect [^>]*? y="([0-9.]+)"[^>]*data-mark="'+mark+'"'))[1];
        verify.equal(y('start-stray'),225-9*12.5);
        verify(Math.abs(y('now-stray')-(225-9*pf))<0.00501);
        verify(Math.abs(y('now-series')-y('now-stray')-27)<0.011);
        verify.equal(loadPlot()===initial,a===19 && b===19);
    }
    verify.match(panels.get('10-2-2-1').svg,/reactance/);
    verify.match(panels.get('10-3-1-2').svg,/dogbone/);
    verify.match(panels.get('10-3-2-2').svg,/plane/);
    const page=require('./test-diagram-geometry').render('lessons/module-10/lesson-01.html',undefined,true);
    const el=id=>page.document.getElementById(id), knob=el('bench-duty');
    const probe=page.figures.get('probe-circuit-svg').spec;
    verify.equal(probe.parts.filter(p=>p.key==='capacitor').length,3);
    const trim=el('probe-comp');
    for(const v of [0,25,50,75,100,50]){
        trim.value=String(v);
        trim._listeners.get('input').forEach(f=>f());
        const wave=el('probe-response').innerHTML;
        verify.match(wave,/data-mark="output"/);
        verify.equal(wave.includes('data-mark="reference-output"'),v!==50);
        verify.equal(parseFloat(el('probe-comp-label').textContent),+(115/9*v/50).toFixed(2));
    }
    const graph=()=>el('study-10-1-2-1').innerHTML;
    const start=graph();
    for(const d of [10,25,50,75,90,50]){
        knob.value=String(d);
        knob._listeners.get('input').forEach(f=>f());
        verify.equal(parseFloat(el('bench-duty-val').textContent),d);
        verify(Math.abs(parseFloat(el('bench-ripple').textContent)-2.4*d/100*(1-d/100))<.0006);
        verify.equal(graph()===start,d===50);
        for(const mark of ['input','output'])verify.equal(graph().includes('data-mark="reference-'+mark+'"'),d!==50);
    }
    const dmm=panels.get('10-5-1-1').spec;
    verify.equal(dmm.parts.filter(p=>p.key==='resistor').length,2);
    verify.match(panels.get('10-6-2-2').svg,/trace-1/);
    verify.match(panels.get('10-12-2-2').svg,/64%/);
    const tvs=panels.get('10-13-2-1').spec.parts.find(p=>p.key==='zener');
    verify.equal(tvs.rotate,270);
    verify.equal(panels.get('10-10-2-1').spec.parts.filter(p=>p.key==='opamp').length,1);
    console.log('Module 10 verified',panels.size,'rendered panels');
}

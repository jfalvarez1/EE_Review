'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(19, {"1":[2],"2":[2,1],"3":[1,1],"4":[1,1],"5":[1,1,1],"6":[1,2,1],"7":[1,1],"8":[2,1],"9":[1,1,1],"10":[1,1]});
    const verify = require('assert');
    const parts=id=>panels.get('19-'+id+'-1').spec.parts;
    verify.equal(parts('2-1').filter(p=>p.key==='resistor').length,2);
    verify.equal(parts('2-2').find(p=>p.key==='nmos').rotate,90);
    verify(parts('3-1').some(p=>p.key==='pmos'&&p.mirror&&p.rotate===180));
    // Lesson 19-3 opens with two push-pull outputs on one wire. tools/test-live-circuits.js solves all of its states.
    const wire=require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-19/lesson-03.html'),undefined,true).figures.get('wire-live-view').spec.parts;
    for(const key of ['pmos','nmos']) verify.equal(wire.filter(p=>p.key===key).length,2);
    for(const id of ['4-2','5-2','5-3']) verify.equal(parts(id).filter(p=>p.key==='diode'&&p.rotate===270).length,2);
    for(const id of ['6-3','9-2']) verify(parts(id).some(p=>p.key==='schmitt'));
    verify(parts('10-2').some(p=>p.key==='optocoupler'));
    for(const id of ['2-1','6-2']) verify.match(panels.get('19-'+id+'-2').svg,/Current output/);
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-19/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    const opto=read(10);
    for(const ctr of [1,500]){
        opto.document.getElementById('ctr').value=String(ctr);
        opto.context.calculateOpto();
        verify.equal(opto.document.getElementById('results').innerHTML.includes('Increase R2'),ctr===1);
    }
    for(const l of [2,6]){
        const key='19-'+l+'-'+(l===2?1:2), doc=read(l).document;
        const field=doc.getElementById('tone-'+key);
        const paths=()=>doc.getElementById('study-'+key+'-2').innerHTML.match(/ d="M [^"]{80,}"/g);
        const initial=paths();
        field.value='3';
        field._listeners.get('input').forEach(fn=>fn());
        verify.deepStrictEqual(paths().slice(0,2),initial.slice(0,2));
        verify.notEqual(initial[2],paths()[2]);
    }
    console.log('Module 19 verified',panels.size,'rendered panels');
}

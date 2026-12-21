'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(17, {"5":[1,1],"6":[1,2],"7":[1,1],"8":[1,1],"9":[2,1],"10":[1,1],"11":[1],"12":[1,1],"13":[2,1],"14":[1,2]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-17/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    const ladder=panels.get('17-7-1-1').spec.parts;
    verify.equal(ladder.filter(p=>p.key==='resistor').length,8);
    verify.equal(ladder.filter(p=>p.label==='2R').length,5);
    const driver=read(11).context.calculateDriver();
    verify(Math.abs(driver.bw-18*Math.LN2/(Math.PI*1e-6))<0.01);
    const att=read(9).context.calculateAAF();
    verify(Math.abs(att-10*Math.log10(1+(50/24)**8))<1e-8);
    for(const l of [9,14]){
        const key='17-'+l+'-'+(l===9?1:2),doc=read(l).document;
        const field=doc.getElementById('tone-'+key),paths=()=>doc.getElementById('study-'+key+'-2').innerHTML.match(/ d="M [^"]{300,}"/g);
        const initial=paths();
        field.value=l===9?'12':'250';
        field._listeners.get('input').forEach(fn=>fn());
        verify.equal(initial[0],paths()[0]);
        verify.notEqual(initial[2],paths()[2]);
        if(l===9) verify.notEqual(initial[1],paths()[1]);
        else verify.equal(initial[1],paths()[1]);
    }
    console.log('Module 17 verified',panels.size,'rendered panels');
}

'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(9, {"6":[1,1,2],"7":[1,1,1],"8":[1,2],"9":[1,1],"10":[1,1,2],"11":[1,1,1],"12":[1,1,1],"13":[1,1,2],"14":[1,1,1],"15":[1,1,1]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-09/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    const loop=read(6);
    for(const angle of [30,45,60,75]){
        loop.document.getElementById('pll-pm').value=String(angle);
        const {r,c1,c2}=loop.context.calculatePLL();
        const w=2*Math.PI*1e5;
        const re=r/(r*r+1/(w*c1)**2), im=w*c2+1/(w*c1)/(r*r+1/(w*c1)**2);
        verify(Math.abs(1e-3*50e6/100/(w*Math.hypot(re,im))-1)<1e-9,'unity at requested crossover');
        verify(Math.abs(90-Math.atan2(im,re)*180/Math.PI-angle)<1e-8,'phase margin');
    }
    const jit=read(7);
    const variance=2*(1e-11*1e4*0.9+1e-13*(1e7-1e5));
    verify(Math.abs(jit.context.calculateJitter()*(2*Math.PI*1e8)/Math.sqrt(variance)-1)<1e-9);
    const ssc=read(15);
    for(const [kind,low,high] of [['center',99.5,100.5],['down',99.5,100],['up',100,100.5]]){
        ssc.document.getElementById('ssc-profile').value=kind;
        const delta=ssc.context.calculateSSC();
        verify(Math.abs(delta-(1/low-1/high)*1e-6)<1e-20);
    }
    verify.equal(panels.get('9-11-2-1').spec.parts.filter(p=>p.key==='crystal').length,1);
    verify.match(panels.get('9-12-2-1').svg,/Valid/);
    console.log('Module 09 verified',panels.size,'rendered panels');
}

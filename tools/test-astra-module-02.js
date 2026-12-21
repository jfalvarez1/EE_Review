'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(2, {"5":[2,1],"6":[1,2,1],"7":[1,2],"8":[1,1],"9":[1,1,1],"10":[1,1,1],"11":[2,2],"12":[1,1],"13":[2]});
    const verify = require('assert');
    const parts = key => panels.get(key).spec.parts;
    const diode = key => parts(key).find(p=>p.key==='diode');
    verify.equal(diode('2-5-1-2').rotate||0,0);
    verify.equal(diode('2-5-2-1').rotate,180);
    verify.equal(diode('2-6-1-1').rotate||0,0);
    const howland = parts('2-9-2-1').filter(p=>p.key==='resistor');
    const k = name => Number.parseFloat(howland.find(p=>p.label.startsWith(name+' ')).label.split(' ')[1]);
    verify.equal(k('Rf')/k('Rg'),(k('Rb')+k('Rs'))/k('Ra'));
    for (const vl of [-2,0,3]) {
        const vp=(k('Rb')*1+k('Ra')*vl)/(k('Ra')+k('Rb'));
        const vo=vp*(1+k('Rf')/k('Rg'));
        verify(Math.abs((vo-vl)/k('Rs')+(vp-vl)/k('Rb')-1)<1e-9);
    }
    verify.equal(parts('2-10-1-1').filter(p=>p.key==='comparator').length,2);
    verify.equal(parts('2-11-2-1').filter(p=>p.key==='capacitor').length,3);
    verify.equal(parts('2-13-1-1').filter(p=>p.key==='npn').length,2);
    verify.equal(parts('2-13-1-2').filter(p=>p.key==='npn').length,4);
    const {render}=require('./test-diagram-geometry');
    const file=n=>require('path').join(__dirname,'../lessons/module-02/lesson-'+n+'.html');
    for (const z of [0.3,0.7,1,1.4,2]) {
        const page=render(file(12),s=>s.replace(/(id="pll-zeta"[^>]*value=")0\.7"/,'$1'+z+'"'),true);
        const el=id=>page.document.getElementById('pll-'+id);
        const hz=parseFloat(el('wn').textContent);
        const r=1000/hz;
        verify(Math.abs(Math.hypot(1,2*z*r)/(r*r)-1)<0.005,'unity loop gain at crossover');
        verify(Math.abs(parseFloat(el('pm').textContent)-Math.atan2(2*z*r,1)*180/Math.PI)<0.1);
        const plot=el('response').innerHTML;
        verify.match(plot,/data-mark="trace-0"/);
        verify.doesNotMatch(plot,/NaN|Infinity/);
        if (z===1) verify.match(plot,/60\.2 107\b/,'critically damped response reaches target at ωn t = 1');
    }
    for(const R of [100,1e4,1e7]) {
        const page=render(file('07'),s=>s.replace('id="gyr-r" value="10k"','id="gyr-r" value="'+R+'"'),true);
        const el=id=>page.document.getElementById('gyr-'+id);
        verify(Math.abs(Number(el('q').textContent)-2*Math.PI*1000*R*1e-7)<0.006);
        verify.match(el('response').innerHTML,/data-mark="trace-2"/);
    }
    console.log('Module 02 verified',panels.size,'rendered panels');
}

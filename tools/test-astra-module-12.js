'use strict';
const fs=require('fs'), assert=require('assert'), path=require('path');
function render(n) {
    const file=path.join(__dirname,'../lessons/module-12/lesson-'+n+'.html');
    assert(!/<canvas\b/.test(fs.readFileSync(file,'utf8')),'Replace the cropped diagrams and raster plots in 12-'+n);
    const page=require('./test-diagram-geometry').render(file,undefined,true);
    const el=id=>page.document.getElementById(id);
    function set(id,v){el(id).value=String(v);el(id)._listeners.get('input').forEach(fn=>fn());}
    return {el,set,num:id=>parseFloat(el(id).textContent)};
}
{
    const {el,set,num}=render(14);
    const start=el('psrr-canvas').innerHTML;
    assert(start.includes('data-mark="output"'));
    assert(!start.includes('data-mark="reference-input"'));
    for(const [d,p,v,f] of [[60,1,100,1000],[120,100,1,1],[90,10,20,100],[80,10,30,100],[75,25,90,500]]){
        for(const [k,x] of Object.entries({dc:d,pole:p,vnoise:v,fnoise:f})){
            set('psrr-'+k,x);
            assert.equal(num('psrr-'+k+'-val'),x);
        }
        const out=1000*v*Math.hypot(1,f/p)*10**(-d/20);
        assert(Math.abs(num('psrr-at-f')-20*Math.log10(1000*v/out))<0.006);
        assert(Math.abs(num('psrr-vout')-out)<Math.max(1e-6,out*0.0001));
        assert(Math.abs(num('psrr-atten')-Math.max(0,20*Math.log10(out*65536/5e6)))<0.006);
        assert.equal(start===el('psrr-canvas').innerHTML,d===90&&p===10&&v===20&&f===100);
        assert(el('psrr-freq-canvas').innerHTML.includes('data-mark="trace-0"'));
    }
}
{
    const {el,set,num}=render(15);
    const graph=()=>el('sens-canvas').innerHTML;
    const start=graph();
    for(const g of [1,10,50,100])for(const n of [1,10,25,50]){
        set('sens-g1',g);set('sens-noise',n);
        assert.equal(num('sens-g1-val'),g);
        assert.equal(num('sens-noise-val'),n);
        assert.equal(num('sens-gtot'),81.92);
        assert(Math.abs(num('sens-g2')-81.92/g)<0.0001);
        assert(Math.abs(num('sens-rti')-n*Math.sqrt(1000)/1000)<0.0001);
        assert(Math.abs(num('sens-out-noise')-n*Math.sqrt(1000)*.08192)<.001);
        assert.equal(graph()===start,g===10&&n===10);
        assert.equal(el('sensor-chain-canvas').innerHTML.includes('Attenuation'),g>81.92);
    }
    for(const x of ['','0','-3','abc','1e1000']){
        set('sens-vin',x);
        assert.equal(el('sens-g2').textContent,'—');
        assert(!graph().includes('<svg'));
    }
    set('sens-vin',20);
    assert.equal(num('sens-gtot'),204.8);
}
console.log('PASS - output-referred rejection, selected ripple, sensor gain split, integrated noise and invalid inputs.');
// Solve for the pin and load separately. The resistor has no effect at C=0.
{
    const page=require('./test-diagram-geometry').render(path.join(__dirname,'../lessons/module-12/lesson-13.html'),undefined,true);
    const el=id=>page.document.getElementById(id);
    const set=(id,v)=>{const e=el('opamp-'+id);e.value=String(v);e._listeners.get('input').forEach(fn=>fn());};
    for (const gain of [1,10,100]) for(const cap of [0,500,1000]) {
        set('gain',gain);
        set('cload',cap);
        let previous;
        for(const r of [0,100,200]) {
            set('riso',r);
            const a=el('opamp-canvas').analysis;
            const p=2*Math.PI*a.cross*cap*1e-12;
            const loop=1e5/Math.hypot(1,a.cross/100)*Math.hypot(1,p*r)/Math.hypot(1,p*(r+50))/gain;
            assert(Math.abs(loop-1)<1e-8);
            assert(Math.abs(a.response(a.bw).load/a.response(0).load-Math.SQRT1_2)<1e-8);
            if (!cap && previous) assert.equal(previous.pm,a.pm);
            if (cap && previous) assert.notEqual(previous.bw,a.bw);
            if (cap===500 && gain===1 && previous) assert(a.pm>previous.pm);
            previous=a;
        }
    }
    console.log('27 amplifier cases checked including the open load.');
}

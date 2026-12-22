'use strict';
const assert=require('assert');
const file='lessons/module-15/lesson-04.html';
const html=require('fs').readFileSync(file,'utf8');
assert(!/<canvas|chg-life|terminates 50|I < C\/10/.test(html),'Replace cropped charge plot and universal thresholds');
const page=require('./test-diagram-geometry').render(file,undefined,true);
const el=id=>page.document.getElementById('chg-'+id);
const set=(id,value)=>{el(id).value=String(value);el(id)._listeners.get('input').forEach(fn=>fn());};
const read=id=>parseFloat(el(id).textContent);
const start=el('canvas').innerHTML;
for(const c of [500,2000,2700,5000])for(const rate of [.2,1,1.1,2])for(const v of [4.1,4.2,4.25,4.4]){
    set('capacity',c);set('crate',rate);set('vmax',v);
    const cc=48/rate,end=cc+12*Math.log(10)/(.9*rate);
    assert.equal(read('capacity-val'),c);
    assert.equal(read('crate-val'),rate);
    assert.equal(read('vmax-val'),v);
    assert(Math.abs(read('current')-c*rate/1000)<1e-6);
    assert(Math.abs(read('cutoff')-c*rate/10)<1e-6);
    assert(Math.abs(read('cctime')-cc)<.051);
    assert(Math.abs(read('total')-end)<.051);
    const svg=el('canvas').innerHTML;
    assert.equal(svg===start,c===2000&&rate===1&&v===4.2);
    const curves=Array.from(svg.matchAll(/<path d="([^"]+)"[^>]+data-mark="trace-0"/g),m=>
        Array.from(m[1].matchAll(/[ML] ([\d.]+) ([\d.]+)/g),p=>[+p[1],+p[2]]));
    assert.equal(curves.length,3);
    const [amps,voltage,charge]=curves;
    assert.equal(charge.at(-1)[1],40);
    assert(Math.abs(3+1.5*(174-voltage.at(-1)[1])/134-v)<.001);
    assert.deepEqual(amps.map(p=>p[0]),charge.map(p=>p[0]));
    const scale=c*rate/1000/(174-amps[0][1]);
    let q=0;
    for(let i=1;i<amps.length;i++){
        const [x,y]=amps[i], [last,prev]=amps[i-1];
        q+=(x-last)*end/(amps.at(-1)[0]-48)*(174-.5*(y+prev))*scale*1000/60;
    }
    assert(Math.abs(q/c-1)<.002,'chart must integrate to 0.2% of the specified mAh');
}
console.log('PASS - 64 charge integrals, termination currents, voltage ceilings and elapsed times.');

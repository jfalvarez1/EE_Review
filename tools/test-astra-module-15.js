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
function batteryLesson(n) {
    const page=require('./test-diagram-geometry').render('lessons/module-15/lesson-0'+n+'.html',undefined,true);
    const field=id=>page.document.getElementById(id);
    const set=(id,value)=>{
        const input=field(id);
        input.value=String(value);
        input._listeners.get('input').forEach(fn=>fn());
    };
    return {set, num:id=>parseFloat(field(id).textContent), text:id=>field(id).textContent, field};
}
const gauge=batteryLesson(1);
for(const t of [-20,0,25,60]) for(const q of [0,0.75,1.5]) for(const i of [.1,1,5]){
    gauge.set('fg-temp',t);gauge.set('fg-current',i);gauge.set('fg-drawn',q);
    const cap=3*(1-Math.abs(25-t)/100),actual=100*(1-q/cap),count=100*(1-q/3);
    assert.equal(gauge.num('fg-temp-val'),t);
    assert(Math.abs(gauge.num('fg-actual')-actual)<0.051);
    assert(Math.abs(gauge.num('fg-capacity')-cap)<0.001);
    const v=gauge.num('fg-vsoc'),blend=v*Math.exp(-i)+count*(1-Math.exp(-i));
    for(const [method,expected] of Object.entries({voltage:v,coulomb:count,combined:blend})){
        gauge.set('fg-method',method);
        assert(Math.abs(gauge.num('fg-combined')-blend)<0.11);
        assert(Math.abs(gauge.num('fg-error')-(expected-actual))<0.11);
    }
}
const balance=batteryLesson(2);
for(const mode of ['none','active','passive']) for(const diff of [0,100,200]) for(const i of [10,100,500]) {
    balance.set('bal-method',mode);balance.set('bal-current',i);balance.set('bal-imbalance',diff);
    assert.equal(balance.num('bal-imbalance-val'),diff);
    assert(Math.abs(balance.num('bal-capacity')-(mode==='active'?2500:2500-1.25*diff))<.51);
    if(mode!=='none')assert(Math.abs(balance.num('bal-time')-60*diff*2.5/i*(mode==='active'?0.5:1))<0.051);
    if(diff===0)assert.equal(balance.num('bal-waste'),0);
}
const protection=batteryLesson(3);
for(const i of [0,5,5.5,15]){
    protection.set('prot-ocp',5);protection.set('prot-icell',i);
    assert.equal(protection.num('prot-icell-val'),i);
    assert.equal(protection.field('prot-ocp-status').innerHTML.includes('TRIPPED'),i>5);
}
const pack=batteryLesson(7);
for(const c of [500,3000,6000]){
    pack.set('pk-q',c);
    const time=pack.field('pk-canvas').runtimeHours;
    assert(time>0);
    if(c===500) pack.base=time;
    assert(Math.abs(time-pack.base*c/500)<1e-7);
}
pack.set('pk-s',1);pack.set('pk-p',1);pack.set('pk-w',2000);
assert.equal(pack.field('pk-canvas').runtimeHours,0);
console.log('PASS - gauging, balancing, protection, runtime, 64 charge integrals, termination currents, voltage ceilings and elapsed times.');

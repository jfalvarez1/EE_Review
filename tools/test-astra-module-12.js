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

// Additional worked examples and interactive checks.
{
    const assert = require('node:assert/strict');
    const fs = require('node:fs');
    const {render,issues} = require('./test-diagram-geometry');
    const file = n => require('node:path').join(__dirname, '../lessons/module-12/lesson-'+String(n).padStart(2,'0')+'.html');
    const read = n => fs.readFileSync(file(n),'utf8');
    const get = (lesson,id) => lesson.document.getElementById(id);
    function set(lesson,id,value) {
        const el=get(lesson,id);
        el.value=String(value);
        for (const fn of el._listeners.get('input')) fn();
    }
    function close(a,b,tolerance=1e-9) {
        assert.ok(Number.isFinite(a) && Math.abs(a-b)<tolerance, a+' != '+b);
    }

    // Exercise the lesson data with the same tolerance interpretation as the answer box.
    function keys(n,rows) {
        const lesson=render(file(n),s=>s.replaceAll('new ExerciseWidget(', 'capture(')
            .replace('<script>', '<script>\nwindow.bank={};function capture(id,row){window.bank[row.id]=row;}'),true);
        for(const [id,want,trap] of rows) {
            const {expected,tolerance}=lesson.context.bank[id];
            const t=lesson.context.ExerciseWidget.toleranceFraction(expected,tolerance);
            const accepted=v=>Math.abs(v-expected)<=t*Math.abs(expected);
            assert.ok(accepted(want),id+' refuses '+want);
            assert.ok(!accepted(trap),id+' accepts '+trap);
        }
    }
    keys(1,[['P1-4',10000/1026,10],['P1-5',2**(50/8),64],['P1-7',5000/52,100]]);
    keys(2,[
        ['P2-1',1+47/10,4.7],['P2-2',20*5,95],['P2-3',10000/50,10000/51],
        ['P2-4',2000/(2*Math.PI*5),31.8],['P2-5',2*11,20],['P2-6',1e-7*1e6*1000,10],
        ['P2-7',1/(2*Math.PI*1e4*1e-8)/1000,1.02],['P2-8',-0.001/(1e4*1e-7),1],
        ['P2-9',1/(2*Math.PI*1e5*1e-12)/1e6,0.145],['P2-10',-3*(1+2+3),18]
    ]);
    keys(3,[['P3-8',1-0.9*12/24,0.5]]);
    keys(4,[['P4-2',3.3-1.4*2.2,6.6],['P4-6',100*(20-15)/40,50]]);
    keys(5,[['P5-2',Math.hypot(2500/4096,2.5),2.5],['P5-10',100/4096,0.16]]);
    for(const pF of [10,50]) {
        const MHz=1/(2*Math.PI*Math.sqrt(1e-6*pF*1e-12))/1e6;
        assert.ok(read(7).includes(MHz.toFixed(1)+' MHz'));
    }
    keys(11,[['EX21-1',(5-0.2)/1,5]]);
    keys(13,[['EX21-3',1/(2*Math.PI*100*500e-12)/1e6,31.8]]);
    assert.ok(read(6).includes((3.3*(1-3.3/12)/0.4).toFixed(2)+' µH'));
    assert.ok(read(8).includes((-20*Math.log10(2*Math.PI*1e7*100e-12)).toFixed(1)+' dB'));
    assert.ok(read(10).includes((78-56+6)+' dB'));
    assert.ok(read(10).includes((1e9/((2*Math.PI*1e5)**2*1e-4)).toFixed(1)+' nF'));
    assert.match(read(12),/48&nbsp;V DC.*>vdd<\/span> to ground/);

    const amp=render(file(2),undefined,true);
    const sk=amp.figures.get('sallen-key-schematic');
    assert.ok(sk?.spec);
    assert.deepEqual(issues(sk),[]);
    assert.equal(sk.spec.parts.filter(p=>p.key==='capacitor').length,2);
    const lab=id=>get(amp,id);
    for(const g of [1,10,50,100]) for(const mhz of [1,10,51,100]) {
        set(amp,'gain-slider',g);
        set(amp,'gbw-slider',mhz);
        assert.equal(+lab('ng-display').textContent,g+1);
        assert.equal(lab('bw-display').textContent,amp.context.AD.fmtUnit(mhz*1e6/(g+1),'Hz'));
    }
    // Compare every displayed sine sample against the real and imaginary parts
    // of 1/(1 - (ωRC)^2 + j2ωRC), independently of the phase calculation.
    let traces;
    const scope=amp.context.GridArt.scope;
    amp.context.GridArt.scope=(title,x,channels)=>{traces=channels;return scope(title,x,channels);};
    for(const f of [100,1024,1500,1550,1592,3000]) {
        set(amp,'sk-frequency',f);
        const x=2*Math.PI*f*1e-4, a=1-x*x, b=2*x;
        const [input,output]=traces;
        assert.equal(output.points.length,481);
        output.points.forEach(([t,y],i)=>{
            const arg=2*Math.PI*f*0.002*t;
            close(input.points[i][1],Math.sin(arg));
            close(y,(a*Math.sin(arg)-b*Math.cos(arg))/(a*a+b*b));
            close(output.reference[i][0],t);
        });
        assert.ok(lab('sk-reading').textContent.includes((1/Math.hypot(a,b)).toFixed(3)+' V peak'));
    }
    const samples=render(file(8),undefined,true);
    for(const fs of [10,20,44.1,55,100]) for(const f of [1,5,10,15,30,56,60]) {
        set(samples,'fs-slider',fs);
        set(samples,'sig-freq-slider',f);
        const folded=Math.min(...Array.from({length:8},(_,n)=>Math.abs(f-n*fs)));
        const status=get(samples,'alias-status-display').textContent;
        assert.equal(status,folded===fs/2?'Nyquist edge · all samples zero':
            f>fs/2?'Yes ('+folded.toFixed(1)+' kHz)':'No');
    }
    const tank=render(file(7),undefined,true);
    for (const uH of [1,10,50,100]) {
        set(tank,'l-slider',uH);
        for(const target of [1,10,100]){
            const cap=1/(uH*1e-6*(2*Math.PI*target*1e6)**2);
            assert.equal(get(tank,'c-'+target+'mhz-display').textContent,tank.context.AD.fmtUnit(cap,'F'));
        }
    }
    const bjt=render(file(11),undefined,true);
    for(const [rb,vin,region,vce] of [[100000,0,'Cutoff',12],[100000,2.5,'Active',10.2],
        [10000,5,'Saturation',0.2],[5000,5,'Saturation',0.2]]) {
        set(bjt,'bjt-rb',rb);
        set(bjt,'bjt-vin',vin);
        assert.equal(get(bjt,'bjt-region').textContent,region);
        close(parseFloat(get(bjt,'bjt-vce').textContent),vce);
    }
    console.log('PASS - Module 12 grading, gain, Sallen-Key response, sampling, resonance and BJT bias.');
}

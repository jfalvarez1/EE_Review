'use strict';
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {issues}=require('./test-diagram-geometry');
const {faults}=require('./test-grid-figures');
const close=(x,y)=>assert(Math.abs(x-y)<1e-7, x+' vs '+y);
// Exercise 13-2 uses a fixed switch-node stimulus. Independently integrate
// the two state variables, keeping startup separate from settled ripple.
function checkBuckFilter(html, config){
    const netlist=require('./netlist'), spice=require('./export-spice');
    const [rows]=netlist.tablesIn(html);
    const deck=rows.flatMap(([ref,what,value,connect])=>
        spice.emit({ref,what,value,connect,...netlist.terminals(connect)}).lines);
    assert.deepEqual(deck,[
        'VSW sw 0 PULSE(0 12 0 20n 20n 4.98u 10u)',
        'L1 sw vout 100u','COUT vout 0 10u','RLOAD vout 0 5'
    ]);
    assert(config && config.probes.length===4 && config.experiments.length===2);
    const simulate=(width,C)=>{
        const dt=5e-9, L=100e-6, R=5, ticks=2000;
        // Each linear edge lasts four steps. The pulse width excludes the edges.
        const voltage=k=>12*Math.max(0,Math.min(1,k/4,(width+8-k)/4));
        let i=0,v=0,peak=0,lo=Infinity,hi=-Infinity,imin=Infinity,imax=-Infinity;
        let total=0,current=0;
        for(let k=0;k<ticks*200;k++){
            const j=k%ticks;
            const midI=i+dt*(voltage(j)-v)/(2*L),midV=v+dt*(i-v/R)/(2*C);
            i+=dt*(voltage(j+0.5)-midV)/L;
            v+=dt*(midI-midV/R)/C;
            peak=Math.max(peak,v);
            if(k<ticks*190)continue;
            total+=v;current+=i;
            lo=Math.min(lo,v);hi=Math.max(hi,v);
            imin=Math.min(imin,i);imax=Math.max(imax,i);
        }
        return {mean:total/(10*ticks),current:current/(10*ticks),swing:imax-imin,ripple:1000*(hi-lo),peak};
    };
    const base=simulate(996,10e-6);
    for(const probe of config.probes){
        assert(Math.abs(base[probe.id]-Number(probe.expect))<=probe.tol,probe.id);
    }
    assert(Math.abs(base.peak-8.11)<0.01 && Math.abs(base.ripple-37.58)<0.02);
    const narrow=simulate(496,10e-6),larger=simulate(996,20e-6);
    assert(Math.abs(narrow.mean-3)<0.001 && Math.abs(narrow.ripple-28.2)<0.1);
    assert(Math.abs(larger.mean-6)<0.001 && Math.abs(larger.ripple-19)<0.5);
}
for (const [index,id] of ['ldo','buck','boost','fly'].entries()){
    const html=fs.readFileSync('lessons/module-13/lesson-0'+(index+1)+'.html','utf8');
    assert(!/createElementNS|<canvas|pmosLdo\(/.test(html),'Retire the legacy drawing '+id);
    assert(html.includes('response-pair'));
    const {context,document}=createLessonContext(html);
    vm.runInContext(fs.readFileSync('assets/component-models.js','utf8'),context);
    const el=k=>document.getElementById(k);
    let spec,svg,filterCheck;
    if(id==='buck')context.SimCheckWidget=function(_,options){filterCheck=options;};
    const draw=context.ComponentModels.diagram;
    context.ComponentModels.diagram=d=>{spec=d;svg=draw(d);return svg};
    const controls=[];
    for(const [tag] of html.matchAll(/<input [^>]*type="range"[^>]*>/g)){
        const get=k=>tag.match(new RegExp(k+'="([^"]+)"'))[1],e=el(get('id'));
        e.value=get('value');
        controls.push([e,get('id'),get('min'),get('max'),get('value')]);
    }
    for(const code of extractScripts(html))vm.runInContext(code,context);
    if(id==='buck')checkBuckFilter(html,filterCheck);
    assert.deepStrictEqual(issues({spec,svg}),[],id+' geometry');
    const run=()=>context[id+'Response']();
    const m=run();
    const trace=()=>el(id+'-scope').innerHTML.match(/<path d="([^"]+)"[^>]*data-mark="output"/)[1];
    const initial=trace();
    const change=el(id+(index===0?'-vout':index===3?'-pout':'-fsw'));
    const original=change.value;
    change.value=['3.2','1000','600','20'][index];
    run();
    assert.notEqual(trace(),initial,id+' must change the output path');
    assert(el(id+'-scope').innerHTML.includes('data-mark="reference-output"'),id+' reference');
    change.value=original;
    run();
    assert.equal(trace(),initial,id+' return to start');
    if(index===0){
        close(m.pout,0.66);close(m.pdiss,1.74);close(m.eff,27.5);
        assert(html.includes('source <span class="mono">vin') && html.includes('+ input <span class="mono">fb'));
        const joined=points=>spec.wires.some(w=>JSON.stringify(w)===JSON.stringify(points));
        assert(joined([[160,105],[160,119],[285,119]]),'pass drain to output');
        assert(joined([[226,119],[226,160]]),'output capacitor top');
        assert(joined([[226,210],[226,245]]),'output capacitor ground');
        assert(joined([[62,164],[62,213],[160,213]]),'divider to noninverting input');
        el('ldo-vin').value='3';
        const drop=run();
        close(drop.actual,2.7);assert(drop.eff<=100 && drop.pdiss>=0 && !drop.regulated);
        el('ldo-vin').value='12';
    }else{
        close(m.d,[0,5/12,7/12,0.5][index]);assert(m.pp>0);
        if(index===1)close(m.pp,1/(8*500000*47e-6));
        if(index===2)close(m.avg,1.2);
        if(index===3){close(m.peak,1); close(m.vds,240)}
        if(index<3){
            const e=el(id+'-vout'),orig=e.value;e.value=el(id+'-vin').value;
            assert.equal(run(),null);assert(!el(id+'-scope').innerHTML.includes('<svg'));e.value=orig;
        }
    }
    for(const [e,key,...values] of controls)for(const v of values){
        e.value=v;
        e._listeners.get('input').forEach(fn=>fn());
        assert(el(key+'-val').textContent.length,key);
        const model=run();
        if(key==='ldo-reject'){
            close(parseFloat(el('ldo-residual').textContent),Number((50/10**(Number(v)/20)).toPrecision(3)));
            assert.deepStrictEqual(faults(el('ldo-psrr').innerHTML),[]);
        }
        if(index===0){
            const get=k=>Number(el('ldo-'+k).value);
            close(model.actual,Math.min(get('vout'),get('vin')-0.001*get('dropout')));
            close(model.pdiss,(get('vin')-model.actual)*get('iload')*0.001);
        } else if(model) {
            const get=k=>Number(el(id+'-'+k).value);
            const r=get('vout')/get('vin');
            close(model.d,index===1?r:index===2?1-1/r:r/(r+get('turns')));
            if(index===1)close(model.pp,get('iout')/(8*get('fsw')*1000*47e-6));
            if(index===2)close(model.avg,get('iout')*r/1000);
            if(index===3)close(model.peak,2*get('pout')/(get('vin')*model.d));
        }
        if(model){
            const out=el(id+'-scope').innerHTML;
            assert(out.includes('data-mark="output"') && !/undefined|NaN|Infinity/.test(out));
            assert.deepStrictEqual(faults(out),[],key+' '+v);
        }
    }
}
for(const n of [9,10,11]){
    const path='lessons/module-13/lesson-'+String(n).padStart(2,'0')+'.html';
    const {context,document,figures}=require('./test-diagram-geometry').render(path,undefined,true);
    const el=id=>document.getElementById(id);
    assert(!fs.readFileSync(path,'utf8').includes('<svg '),'replace raw artwork '+n);
    const set=(key,v)=>{el(key).value=String(v);el(key)._listeners.get('input').forEach(f=>f());};
    function checkCircuit(host,expected){
        const {spec}=figures.get(host);
        assert.deepStrictEqual(require('./check-diagram-nets').checkDrawings(host,[spec]).findings,[]);
        for(const [k,v] of Object.entries(expected))assert.equal(spec.parts.filter(p=>p.key===k).length,v);
    }
    if(n===9){
        checkCircuit('llc-bridge',{nmos:2,port:3});
        checkCircuit('llc-network',{inductor:2,capacitor:1,resistor:1});
        for(const q of [.4,.7,1.2]){
            set('llc-q',q);
            const path=el('llc-curve').innerHTML.match(/<path d="([^"]+)"[^>]*data-mark="gain"/)[1];
            const pts=path.replace(/^M /,'').split(' L ').map(p=>p.split(' ').map(Number));
            for(const [x,y] of pts){
                const f=(x-44)/160+.5;
                // Independent complex division of series and shunt impedances.
                const t=5*f, r=1/q, re=r*t*t/(r*r+t*t), im=t*r*r/(r*r+t*t);
                const expected=Math.hypot(re,im)/Math.hypot(re,im+f-1/f);
                assert(Math.abs((204-y)/60-expected)<.001);
            }
        }
        assert(el('llc-results').innerHTML.includes('0.408'));
    }
    if(n===10){
        checkCircuit('emi-buck',{nmos:2,capacitor:2,inductor:1,resistor:1});
        for(const order of [1,2,3]){
            el('filter-order').value=String(order);
            const m=context.calculateEmiFilter();
            close(m.cornerFreq,5e5*10**(-30/(20*order)));
            assert.equal(el('emi-results').innerHTML.includes('100 µH'),order===2);
        }
        el('measured-noise').value='0';
        assert.equal(context.calculateEmiFilter().requiredAtten,0);
    }
    if(n===11){
        close(context.calculateHeatsink().rthSa,4.1);
        el('ta').value='0';close(context.calculateHeatsink().rthSa,125/15-.9);
        el('power-diss').value='0';assert.equal(context.calculateHeatsink(),null);
        for(const t of [0,1,2,5]){
            set('heat-time',t);
            assert(el('heat-note').textContent.includes((100*(1-Math.exp(-t))).toFixed(1)+'%'));
        }
    }
}
console.log('PASS - LDO, buck, boost and flyback connections, scope traces, limits and controls.');

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(13, {"5":[1,1,1],"6":[1,1,1],"7":[1,2,2],"8":[1,1,1],"12":[2,1,1],"13":[2,1,1,1],"14":[1,2,1]});
    const verify = require('assert');
    const connects=(key,a,pinA,b,pinB)=>{
        const {parts,wires}=panels.get(key).spec;
        const terminal=(label,pin)=>{
            const part=parts.find(v=>v.label===label);
            const pins=require('../assets/component-models').draw(part.key,part).pins;
            const p=pin?pins[pin]:Object.values(pins)[0];
            return [p.x,p.y];
        };
        const touches=([x,y],line)=>line.some(([u,v],i)=>{
            if (!i) return false;
            const [s,t]=line[i-1];
            return (x-u)*(x-s)<=0 && (y-v)*(y-t)<=0;
        });
        verify(wires.some(w=>touches(terminal(a,pinA),w) && touches(terminal(b,pinB),w)),key+' '+a+' to '+b);
    };
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-13/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    connects('13-5-1-1','D','anode','Vneg');
    connects('13-5-3-1','D','cathode','Out');
    connects('13-8-1-1','D','cathode','Bus');
    const sr=read(6);
    const losses=sr.context.calculateSRLoss();
    verify(Math.abs(losses.sync-(0.65*0.3+0.05*7))<1e-8);
    verify(Math.abs(losses.diode-2.8)<1e-8);
    const charger=read(13);
    charger.document.getElementById('init-soc').value='100';
    verify.equal(charger.context.calculateChargeTime(),0);
    const vrm=read(14);
    for(const n of [1,2,3,4,6])for(const v of [1,3,5,6,9]){
        vrm.document.getElementById('vrm-phases').value=String(n);
        vrm.document.getElementById('vrm-vout').value=String(v);
        const sum=t=>Array.from({length:n},(_,k)=>{
            const x=(t+k/n)%1;
            return Math.min((12-v)*x,v*(1-x))/(220e-9*500e3);
        }).reduce((a,b)=>a+b,0);
        const samples=Array.from({length:121},(_,k)=>sum(k/120));
        verify(Math.abs(vrm.context.calculateVRM()-(Math.max(...samples)-Math.min(...samples)))<1e-7);
    }
    console.log('Module 13 verified',panels.size,'rendered panels');
}

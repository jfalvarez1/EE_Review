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
    // The first two circuits stand beside their response. The other two answer to a slider at the top of the lesson.
    assert(html.includes(index<2?'response-pair':'LiveCircuit.mount('));
    const {context,document}=createLessonContext(html);
    vm.runInContext(fs.readFileSync('assets/component-models.js','utf8'),context);
    const el=k=>document.getElementById(k);
    const drawn=[];let filterCheck;
    if(id==='buck')context.SimCheckWidget=function(_,options){filterCheck=options;};
    const draw=context.ComponentModels.diagram;
    context.ComponentModels.diagram=d=>{const svg=draw(d);drawn.push({spec:d,svg});return svg};
    let live;
    if(index>1){
        vm.runInContext(fs.readFileSync('assets/live-circuit.js','utf8'),context);
        const mount=context.LiveCircuit.mount;
        context.LiveCircuit.mount=(host,x)=>{live=x;return mount(host,x);};
    }
    const controls=[];
    for(const [tag] of html.matchAll(/<input [^>]*type="range"[^>]*>/g)){
        const get=k=>tag.match(new RegExp(k+'="([^"]+)"'))[1],e=el(get('id'));
        e.value=get('value');
        controls.push([e,get('id'),get('min'),get('max'),get('value')]);
    }
    for(const code of extractScripts(html))vm.runInContext(code,context);
    if(id==='buck')checkBuckFilter(html,filterCheck);
    // The circuit of the lesson comes first, then the drawings of its exercises.
    assert(drawn.length,id+' has no drawing');
    for(const [k,d] of drawn.entries())assert.deepStrictEqual(issues(d),[],id+' geometry of drawing '+k);
    const {spec}=drawn[0];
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
        // Every pin: the pass drain and Co on the output, the divider on the + input, the reference on the − input.
        assert.equal(require('./drawn-circuit').paths({spec}),'Co.a PMOS.drain R1.a RL.a Vout.a | Co.b ground.gnd | PMOS.gate opamp.out | PMOS.source Vin.a | R1.b R2.a opamp.in_pos | R2.b ground.gnd | RL.b ground.gnd | Vref.a opamp.in_neg | open opamp.vcc | open opamp.vee');
        el('ldo-vin').value='3';
        const drop=run();
        close(drop.actual,2.7);assert(drop.eff<=100 && drop.pdiss>=0 && !drop.regulated);
        el('ldo-vin').value='12';
    }else{
        close(m.d,[0,5/12,7/12,0.5][index]);assert(m.pp>0);
        if(index===1)close(m.pp,1/(8*500000*47e-6));
        if(index===2)close(m.avg,1.2);
        if(index===3){close(m.peak,1); close(m.vds,240)}
        if(live){
            // The live circuit runs through the period of the calculator at its first setting.
            const same=(x,y)=>assert(Math.abs(x-y)<1e-3,id+': the live circuit has '+x+' and the calculator '+y);
            const amps=context.LiveCircuit.ramp(live).map(c=>c[1]),[on,end]=live.cycle.ends;
            same(on/end,m.d);same(1000/end,index===2?Number(el('boost-fsw').value):100);
            same(Math.max(...amps),m.peak);same(amps[2],amps[0]);same(amps[0],index===2?m.avg/2:0);
        }
        if(index<3){
            const e=el(id+'-vout'),orig=e.value;e.value=el(id+'-vin').value;
            assert.equal(run(),null);assert(!el(id+'-scope').innerHTML.includes('<svg'));e.value=orig;
        }
    }
    // The fixed scale and Auto fit are two drawings. Look at each one by itself.
    const clean=(html,what)=>{
        const views=html.match(/<svg\b[\s\S]*?<\/svg>/g);
        assert.equal(views.length,html.includes('class="ga-scope-near"')?2:1,what+' views');
        for(const view of views)assert.deepStrictEqual(faults(view),[],what);
    };
    for(const [e,key,...values] of controls)for(const v of values){
        e.value=v;
        e._listeners.get('input').forEach(fn=>fn());
        assert(el(key+'-val').textContent.length,key);
        const model=run();
        if(key==='ldo-reject'){
            close(parseFloat(el('ldo-residual').textContent),Number((50/10**(Number(v)/20)).toPrecision(3)));
            clean(el('ldo-psrr').innerHTML,'ldo-psrr '+v);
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
            clean(out,key+' '+v);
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

// Additional worked examples and interactive checks.
{
    const {render}=require('./test-diagram-geometry');
    const lesson=n=>render('lessons/module-13/lesson-0'+n+'.html',s=>
        s.replace('<script>', '<script>\nwindow.bank={};function capture(id,row){window.bank[row.id]=row;}')
            // The lightweight DOM has no parentElement for the dynamic labs.
            .replace('// Create container for concept exercises','simLabs.forEach(row=>capture(null,row));')
            .replaceAll('new ExerciseWidget(', 'capture('),true);
    const pages=new Map([1,2,3,4,7].map(n=>[n,lesson(n)]));
    function check(n,rows) {
        const {bank,ExerciseWidget}=pages.get(n).context;
        for(const [id,right,wrong] of rows){
            const q=bank[id];
            assert(q,id);
            const span=Math.abs(q.expected)*ExerciseWidget.toleranceFraction(q.expected,q.tolerance);
            assert(Math.abs(q.expected-right)<=span,id+' refuses '+right);
            assert(Math.abs(q.expected-wrong)>span,id+' accepts '+wrong);
        }
    }
    check(1,[
        ['M6L1-2',500/12,58.3],['M6L1-6',10*(5/1.25-1),40],
        ['SIM-M6L1-1',5,4],['SIM-M6L1-3',-20*Math.log10(0.00316),40],
        ['SIM-M6L1-4',5-4.7,0.35],['SIM-M6L1-5',5.3,5]
    ]);
    const duty=3.3/24, ripple=3.3*(1-duty)/(10e-6*300e3);
    check(2,[
        ['M6-2-L1a',500/12,58.3],['M6-2-L3a',200*5/12,200],
        ['M6-2-L4a',3.3*(1-duty)/(0.9*0.3),10],['M6-2-L4b',3+ripple/2,3]
    ]);
    const avg=12/(3.3*0.9), vOn=3.3*(1-3.3/12);
    check(3,[
        ['M6-3-L1a',100*(1-5/12),41.7],['M6-3-L4a',vOn/(2*avg*0.5),2.4],
        ['M6-3-L4b',avg+vOn/(2*4.7*0.5),avg]
    ]);
    check(4,[
        ['M6-4-L1b',50,57],['M6-4-L3b',2*30/(0.85*170*0.4),0.42],
        ['M6-4-L4a',100/12,10],['M6-4-L4b',100*96/471,24.2]
    ]);
    check(7,[['cl5',1/(2*Math.PI*Math.sqrt(4.7e-6*220e-6))/1000,4]]);
    for(const [n,id,re] of [[2,'M6-2-L4c',/shorter than/],[3,'M6-3-L3b',/Higher input current/],
        [4,'M6-4-L4c',/minimum on-time/]]) {
        const answers=pages.get(n).context.bank[id].choices.filter(c=>c.correct);
        assert.equal(answers.length,1);
        assert.match(answers[0].text,re);
    }
    const element=(n,id)=>pages.get(n).document.getElementById(id);
    function set(n,id,x){
        const el=element(n,id);
        el.value=String(x);
        el._listeners.get('input').forEach(fn=>fn());
    }
    const ldo=pages.get(1).context;
    const scope=ldo.GridArt.scope;
    let waves;
    ldo.GridArt.scope=(...args)=>{waves=args[2];return scope(...args);};
    for(const db of [20,40,50,80]) {
        set(1,'ldo-reject',db);
        waves[1].points.forEach(([t,y])=>close(y,25*Math.sin(8*Math.PI*t)/10**(db/20)));
    }
    set(3,'boost-vin',3.3);
    set(3,'boost-iout',1000);
    set(3,'boost-fsw',500);
    close(pages.get(3).context.boostResponse().avg,12/3.3);
    set(4,'fly-turns',0.125);
    for(const vin of [100,375]){
        set(4,'fly-vin',vin);
        const model=pages.get(4).context.flyResponse();
        close(model.d,96/(vin+96));close(model.vds,vin+96);
    }
    const ctx=pages.get(7).context;
    const profile=ctx.GridArt.profile,trace={};
    ctx.GridArt.profile=(...args)=>{trace[args[2]]=args[5];return profile(...args);};
    for(const [r,u,stable] of [[1,0,true],[10,0,false],[10,10,true],[10,20,true]]) {
        set(7,'loop-load',r);set(7,'loop-loss',u);
        const txt=element(7,'loop-verdict').textContent;
        assert.equal(txt.startsWith('Stable'),stable,txt);
        // Check against direct impedance division, without the polynomial coefficients.
        const gain=trace['Loop gain (dB)'][0][1],phase=trace['Phase (degrees)'][0][1];
        for(let i=0;i<gain.length;i+=10){
            const [x,db]=gain[i], w=2*Math.PI*10**x;
            const xc=1/(w*100e-6),den=(r+.005)**2+xc**2;
            const re=r*(.005*(r+.005)+xc**2)/den,im=-r*r*xc/den;
            const sr=re+u/1000,si=im+w*2.2e-6;
            const ratio=Math.hypot(re,im)/Math.hypot(sr,si)*(1+u/1000/r);
            close(db,20*Math.log10(ratio*1000/10**x));
            close(phase[i][1],-90+(Math.atan2(im,re)-Math.atan2(si,sr))*180/Math.PI);
        }
    }
    for(const load of [0.1,1,10]){
        set(7,'cl-rload',load);
        // Low-frequency equivalent is C driven into R in parallel with 2 L fsw.
        const parallel=load*2.2/(load+2.2);
        const pole=1/(2*Math.PI*parallel*100e-6);
        const row=element(7,'cl-results').innerHTML.match(/full falling-slope ramp<\/td><td>([^<]+)/);
        assert(row && row[1]===pages.get(7).context.AD.fmtUnit(pole,'Hz'));
    }
    set(7,'cl-rload',1);
    set(7,'cl-ratio',0);
    assert.match(element(7,'cl-results').innerHTML,/positive/);
    set(7,'cl-ratio',0.1);
    assert.match(element(7,'cl-results').innerHTML,/11.3°/);
    assert.match(element(7,'cl-results').innerHTML,/5.51/);
    console.log('PASS - converter keys, LDO waveform, flyback stress and voltage-loop gain, phase and stability.');
}

{
    const {render}=require('./test-diagram-geometry');
    const page=n=>render('lessons/module-13/lesson-'+String(n).padStart(2,'0')+'.html',s=>s,true);
    const pfc=page(8), hs=page(12);
    const field=(page,id)=>page.document.getElementById(id);
    const readPfc=()=>field(pfc,'pfc-results').innerHTML.replace(/\u00a0/g,' ');
    const readHs=()=>field(hs,'hotswap-results').innerHTML.replace(/\u00a0/g,' ');
    const bb=page(5), sr=page(6);
    field(bb,'bb-vin-min').value='3.4';
    bb.context.calculateBuckBoost();
    assert.match(field(bb,'bb-results').innerHTML,/within 10%/);
    field(bb,'bb-vin-min').value='5';
    bb.context.calculateBuckBoost();
    assert.match(field(bb,'bb-results').textContent,/lower input/);
    for(const id of ['sr-iout','sr-duty']){
        const input=field(sr,id), initial=input.value;
        input.value='0';
        sr.context.calculateSRLoss();
        assert.match(field(sr,'sr-results').textContent,/positive/);
        input.value=initial;
    }
    assert(!readPfc().includes('line crossings'));
    field(pfc,'pfc-ripple').value='40';
    pfc.context.calculatePFC();
    assert.match(readPfc(),/line crossings[\s\S]*37\.4%/);
    field(pfc,'pfc-ripple').value='30';
    pfc.context.calculatePFC();
    assert(readPfc().includes('198.9 µF') && readPfc().includes('285.7 µF'));
    assert(readPfc().includes('1.60 A') && readPfc().includes('0.97 A'));
    // Independent time-domain quadrature of i^2 during the switch on-time.
    for(const vac of [90,115,180,230,264]){
        field(pfc,'pfc-vac').value=String(vac);
        pfc.context.calculatePFC();
        let integral=0;
        const steps=4096;
        for(let k=0;k<steps;k++){
            const v=vac*Math.SQRT2*Math.sin(Math.PI*(k+0.5)/steps);
            const i=v*500/(0.95*vac**2);
            integral+=i*i*(1-v/400);
        }
        const result=Number(/MOSFET Irms<\/td><td>≈ ([\d.]+) A/.exec(readPfc())[1]);
        assert(Math.abs(result-Math.sqrt(integral/steps))<=0.005);
    }
    field(pfc,'pfc-vac').value='270';
    pfc.context.calculatePFC();
    assert.match(readPfc(),/headroom/);
    field(pfc,'pfc-vac').value='0';
    pfc.context.calculatePFC();
    assert.match(field(pfc,'pfc-results').textContent,/positive/);
    assert.match(readHs(),/16 ms/);
    assert.match(readHs(),/1\.152 J/);
    assert.match(readHs(),/one device for the full pulse/i);
    field(hs,'hs-ilimit').value='0.5';
    hs.context.calculateHotSwap();
    assert.match(readHs(),/96 ms/);
    assert.match(readHs(),/1\.152 J/);
    assert.match(readHs(),/Target missed/);
    field(hs,'hs-ilimit').value='-1';
    hs.context.calculateHotSwap();
    assert.match(field(hs,'hotswap-results').textContent,/positive/);
    console.log('PASS - separate PFC ripple and hold-up, line-cycle RMS and hot-swap pulse energy.');
}

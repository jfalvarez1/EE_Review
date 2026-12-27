#!/usr/bin/env node
'use strict';

// Run the real fragments, including the drawing kit, just as in test-emc-figures.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts, unrounded } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const label = svg => (attr(svg.match(/<svg\b[^>]*>/)[0], 'aria-label') || '').slice(0, 60);

/* Run each lesson and collect every distinct redraw. */
function open(n) {
    const rel = `lessons/module-08/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    const { context, document, runQueuedTasks } = createLessonContext(html);
    new vm.Script(SYMBOLS).runInContext(context);          // the shared harness leaves the circuit symbols out
    const seen = new Map();
    let setting = 'as opened';
    const keep = s => { if (typeof s === 'string' && !seen.has(s)) seen.set(s, setting); return s; };
    const svg = context.GridArt.svg, diagram = context.ComponentModels.diagram;
    context.GridArt.svg = (...a) => keep(svg(...a));
    context.ComponentModels.diagram = spec => keep(diagram(spec));
    const controls = [];
    for (const m of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) controls.push([attr(m[0], 'id'), attr(m[0], 'value'), [attr(m[0], 'min'), attr(m[0], 'max')]]);
    for (const m of html.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)) {
        const options = [...m[2].matchAll(/<option\b[^>]*>/g)], values = options.map(o => attr(o[0], 'value')).filter(v => v !== null);
        const start = options.find(o => /\sselected\b/.test(o[0]));
        if (values.length) controls.push([attr(m[1], 'id'), start ? attr(start[0], 'value') : values[0], values]);
    }
    controls.forEach(([id, value]) => { document.getElementById(id).value = value; });
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: rel }).runInContext(context); runQueuedTasks(); }
    const set = (id, value) => {
        const el = document.getElementById(id);
        assert(!el.__virtual, `${rel}: no control #${id}`);
        el.value = String(value);
        const heard = ['input', 'change'].flatMap(type => el._listeners.get(type) || []);
        assert(heard.length, `${rel}: #${id} has no handler`);
        setting = `${id} = ${value}`;
        heard.forEach(f => f({ type: 'input', target: el }));
        runQueuedTasks();
    };
    const reset = () => controls.forEach(([id, value]) => set(id, value));
    /* Every option of every menu and both ends of every slider, one control at a time. */
    const sweep = () => { for (const [id, value, tries] of controls) { tries.forEach(v => set(id, v)); set(id, value); } };
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, set, reset, sweep, text, inner };
}

/* What every redrawn lesson must satisfy, whatever it teaches. */
function common(L, hosts) {
    assert.doesNotMatch(L.html, /<canvas\b/, `${L.rel}: a canvas is left`);
    assert.doesNotMatch(L.html, /new SchematicSVG\(/, `${L.rel}: an old SchematicSVG sketch is left`);
    assert.doesNotMatch(L.html, /monospace/, `${L.rel}: typewriter text is left`);
    hosts.forEach(id => assert.match(L.inner(id), /<svg\b/, `${L.rel}: #${id} holds no picture`));
    // A scope with Auto fit counts once. It holds a second drawing, and the page shows one of the two.
    const count=(id,mark)=>(L.inner(id).match(mark)||[]).length;
    for(const id of hosts) assert.strictEqual(count(id,/<svg\b/g)-count(id,/class="ga-scope-near"/g),2,'use paired panels for '+id);
    L.sweep();
    assert(L.seen.size >= 2*hosts.length, `${L.rel}: only ${L.seen.size} pictures were drawn`);
    const wrong = [];
    for (const [svg, when] of L.seen) faults(svg).forEach(f => wrong.push(`${when}, "${label(svg)}": ${f}`));
    assert(!wrong.length, `${L.rel}: ${wrong.length} faults in ${L.seen.size} pictures\n  ` + wrong.slice(0, 25).join('\n  '));
    // A rule is shown with where it holds and where it breaks.
    assert.match(L.html, /Holds when/, `${L.rel}: no rule says when it holds`);
    assert.match(L.html, /Breaks when/, `${L.rel}: no rule says where it breaks`);
    assert.match(L.html, /<div class="sources">/, `${L.rel}: no Sources`);
    return L.seen.size;
}

// Reference calculations in the units printed next to each control.
function predictions(n,v) {
    const w=2*Math.PI, k=1.380649e-23/1.602176634e-19;
    switch(n) {
    case 1: return {target:v('pll-n')*v('pll-fref'),
        requested:1.5+(v('pll-n')*v('pll-fref')-100)/v('pll-kvco'),
        natural:Math.sqrt(v('pll-kpd')*v('pll-kvco')*1e12/(w*v('pll-n')*v('pll-tau')))/1000,
        duty:100*v('pll-phase')/180};
    case 2: {
        const t=v('bg-temp')+273.15, m=k*Math.log(v('bg-ratio'));
        return {delta:1000*m*t, ref:.65-.0018*(t-298.15)+v('bg-k')*m*t,
            slope:1e6*(m*v('bg-k')-.0018)};
    }
    case 3: {
        const half=500/v('chop-freq'), decay=Math.exp(-half/(1000*v('chop-tau')));
        return {half, ripple:200*v('chop-vos')*(1-decay)/(1+decay),
            response:100/Math.hypot(1,w*v('chop-bw')*v('chop-tau')/1000),
            excess:10*Math.log10(1+v('chop-fc')/(1000*v('chop-freq')))};
    }
    case 4: {
        const temp=(v('log-temp')+273.15)*k*1000;
        const mv=1000*10**(+v('log-vin')*(v('log-pos')/100-1));
        return {thermal:temp,scale:temp*Math.LN10,current:mv/v('log-r'),raw:-temp*Math.log(mv/(v('log-r')*10))};
    }
    case 5: return {acquire:Math.log(1e4)*v('sh-ron')*v('sh-cap')/1000,
        droop:v('sh-ib')*v('sh-thold')/v('sh-cap'),jump:1e3*v('sh-q')/v('sh-cap'),
        jitter:20*Math.log10(1e6/(w*v('sh-fin')*v('sh-jit')))};
    case 6: {
        const r=v('mux-rs')+v('mux-ron')*(1+v('mux-ronvar')/100), c=v('mux-cload');
        return {bw:1e6/(w*r*c),settle:Math.log(8192)*r*c/1e3,
            inj:1000*v('mux-qinj')/c,slot:v('mux-dwell')-v('mux-delay')};
    }
    case 7: return {rate:v('pk-ib')/v('pk-cap'),fall:v('pk-ib')/v('pk-cap')/v('pk-freq'),
        speed:w*v('pk-freq')*v('pk-amp')/1000,available:v('pk-current')/v('pk-cap')};
    case 8: {
        const bias=v('vco-vctrl'), tuned=v('vco-f0')+v('vco-kvco')*(bias-2.5);
        const deviation=v('vco-kvco')*v('vco-vnoise');
        return {tuned, ...(bias>0 && bias<5 && tuned*1000>3*deviation ? {deviation} : {}),
        pole:v('vcf-fc')+v('vcf-kvcf')*(v('vcf-vctrl')-2.5),atpole:20*Math.log10(v('vcf-q'))};
    }
    case 9: return {ideal:2*v('cp-vin'),req:1000/v('cp-fsw')/v('cp-cfly'),
        step:1000*v('cp-iload')/v('cp-fsw')/v('cp-cout'),
        drop:v('cp-iload')*1000/v('cp-fsw')/v('cp-cfly')};
    case 10: return {result:-v('ac-gain')*(v('ac-v1')+v('ac-v2')),
        change:-v('ac-v1')*v('ac-time')/v('ac-tau'),omega:w*v('ac-f')*v('ac-tau')/1000};
    }
}
// Solve the actual bipolar tables. The course solver has its own fixed VT.
const N=require('./netlist'), OP=require('./solve-op');
function solve(html) {
    const [rows]=N.tablesIn(html);
    const {parts,error}=N.parse(rows,'op');
    assert(!error,error);
    return OP.operatingPoint(parts,N.nodeIndex(parts)).v;
}
const answers=[[],
    [2400/25,180/Math.PI*.2,1/(2*Math.PI*.00001)/1000,180*.5],
    [25.69258*Math.log(10),.08617333*Math.log(8)*1000,1.8/(.08617333*Math.log(8)),.65+10*.0534],
    [100*.01,100*.0001*1000,1e6/(2*20000),1000/(2*Math.PI*1)],
    [25.69258*Math.LN10,-60*2,358.15*.08617333,2*3/1],
    [Math.log(10000)*10,10*20/100,1000*.1/100,20*Math.log10(1e3/(2*Math.PI))],
    [1e6/(2*Math.PI*50*200),10*1000/100,5*Math.log(8192),4/.00001/1000],
    [1/100,10*10/1,100*.6/1,2*Math.PI*1000*2/1e3],
    [100+10*(3-2),100*5,10+1*(4-2.5),10*Math.log(1.5)],
    [1e3/(500*1),2*20,10/(1*50),900-850],
    [10*100/1000,-20*(1/10+2/20),-1*2/1,2.5/10]
];
let count=0, figures=0;
const errors=[];
for(let n=1;n<=10;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert(html.includes('ComponentModels.diagram({'),'missing literal circuit');
        assert(html.includes("lessonKey: 'm8l"+n+"'"),'wrong checklist');
        assert(html.includes('Build it in Circuit Toy'),'missing lab');
        const hosts=Array.from(html.matchAll(/<div id="(picture-\d+)"/g),m=>m[1]);
        assert(hosts.length>=4,'missing stages');
        for(const [tag] of html.matchAll(/<input type="range"[^>]+>/g)) {
            const id=attr(tag,'id');
            assert(html.includes('<label for="'+id+'">'),id);
            count++;
            for(const key of ['min','max','value']) {
                const x=Number(attr(tag,key));
                set(id,x);
                close(number(text(id+'-val')),x,1e-7,id);
                for(const [name,target] of Object.entries(predictions(n,v)))
                    close(number(text(name)),target,Math.max(1e-8,Math.abs(target)*.00005),id+' '+key+' → '+name);
            }
        }
        const keys=Array.from(html.matchAll(/expected: (-?[\d.]+), tolerance: ([\d.]+)/g));
        assert.strictEqual(keys.length,answers[n].length,'exercise count');
        keys.forEach(([,key,tol],j)=>{
            assert(+tol>0 && +tol<=.02*Math.abs(answers[n][j]),'quiz tolerance');
            close(+key,answers[n][j],+tol,'exercise '+(j+1));
        });
        switch(n) {
        case 1:
            // Integrate a unit phase step with a separate fine time discretization.
            {
                const tau=10e-6, k=2*Math.PI*10e6*.5/10, dt=1e-9;
                let phase=0, rate=0, max=0;
                for(let j=0;j<16000;j++){
                    rate+=dt*(k*(1-phase)-rate)/tau;
                    phase+=dt*rate;
                    max=Math.max(max,phase);
                }
                close(number(text('overshoot')),100*(max-1),.05,'peak of phase step');
            }
            set('pll-n',100);assert.match(text('overshoot'),/withheld/i);assert.match(text('lock'),/outside/i);
            set('pll-n',10);close(number(text('requested')),1.5,.0001,'centre');
            assert.doesNotMatch(html,/lock time \(est/i);break;
        case 2:
            set('bg-ratio',10);set('bg-temp',25);
            close(number(text('delta')),59.159,.01,'25 °C decade');
            assert.match(html,/density/i);
            {
                const bias=solve(html);
                close(bias.d1-bias.d2,OP.VT*Math.LN10,.00001,'current density ratio');
                close(bias.vref-bias.d1,10.6*(bias.d1-bias.d2),.00001,'controlled source polarity');
            }
            break;
        case 3:
            assert.match(html,/amp_out_n/);assert.match(html,/gain (?:−|&minus;|-)100/);
            set('chop-vos',0);close(number(text('ripple')),0,1e-7,'zero offset');
            set('chop-freq',1);set('chop-bw',1000);assert.match(text('guard'),/overlap/i);break;
        case 4:
            {
                const dc=solve(html), high=solve(html.replace('100 mV DC','1 V DC'));
                close(dc.sumnode,0,.00001,'virtual ground');
                close(high.vout-dc.vout,-OP.VT*Math.LN10,.0001,'one-decade change');
            }
            set('log-pos',100);set('log-comp','1');const corrected=text('out');set('log-temp',85);
            close(number(text('out')),number(corrected),1e-9,'compensated output at 85 °C');set('log-comp','0');assert.notEqual(text('out'),corrected);break;
        case 5:
            set('sh-cap',200);set('sh-ron',50);close(number(text('acquire')),92.103,.01,'settling');
            assert.match(html,/0\.01%/);
            assert.match(L.inner('picture-2'),/Track and hold/);break;
        case 6:
            assert.match(html,/\+ input out, (?:−|&minus;|-) input out_buf, output out_buf/);
            set('mux-dwell',10);assert.match(text('budget'),/short|wait/i);break;
        case 7:
            assert.doesNotMatch(html,/anode cap, cathode u1_out/);
            assert.match(html,/anode fb, cathode u1_out/);assert.match(html,/between out and fb/);
            assert.match(html,/saturat/i);
            set('pk-current',1);set('pk-freq',100);assert.match(text('track'),/insufficient/i);break;
        case 8:
            assert.match(html,/saturation recovery/);
            set('vco-vctrl',0);assert.match(text('status'),/outside/i);
            assert.match(text('deviation'),/withheld/i);
            set('vco-vctrl',5);assert.match(text('deviation'),/withheld/i);
            for(const q of [.5,1,2,4]) {
                set('vcf-q',q);
                const x=number(text('half'))/number(text('pole'));
                close((1-x*x)**2+(x/q)**2,2,.0001,'half power equation');
            }
            set('relax',1.5);assert.match(text('charge'),/stall/i);
            set('relax',2.5);close(number(text('charge')),4.05465,.001,'charging only');break;
        case 9:
            set('cp-mode','-1x');close(number(text('ideal')),-3.3,.001,'inverter');
            set('cp-mode','1.5x');assert.match(text('req'),/topology/i);
            assert.match(html,/50(?: |&nbsp;)ns/);
            set('cp-mode','2x');set('cp-fsw',100);set('cp-cfly',.1);set('cp-iload',50);
            assert.match(text('loaded'),/withheld/i);break;
        case 10:
            set('ac-op','diff');set('ac-v2',2);close(number(text('result')),1,.0001,'B minus A');
            set('ac-op','mult');close(number(text('result')),.2,.0001,'10 V reference');
            set('ac-op','int');set('ac-time',10);set('ac-tau',.1);assert.match(text('range'),/rail/i);
            assert.match(html,/0\.250 V peak.to.peak/);
            assert.match(L.inner('picture-6'),/Square to triangle/);
            assert.match(L.inner('picture-6'),/Reset across/);break;
        }
        figures+=common(L,hosts);
    } catch(e) {errors.push('8-'+n+' '+e.message.slice(0,480));}
}
if(errors.length) throw Error(errors.join('\n'));
assert.strictEqual(count,56);
// Compare the actual plotted samples to an independent phase and amplitude check.
{
    const page=open(10), art=page.context.GridArt, drawScope=art.scope;
    let tracks;
    art.scope=(title,time,data,view)=>{ tracks=data; return drawScope(title,time,data,view); };
    page.set('ac-f',200);
    const [input,output]=tracks;
    const sampleAt=(points,t)=>points.find(([x])=>Math.abs(x-t)<1e-8)[1];
    close(sampleAt(input.points,.125),1,1e-8,'first crest at 1.25 ms');
    close(sampleAt(output.points,0),-0.4*Math.PI,1e-8,'inverted slope at zero');
    close(sampleAt(output.points,.125),0,1e-8,'zero slope at crest');
    close(sampleAt(output.reference,0),-0.2*Math.PI,1e-8,'100 Hz reference');
    page.set('ac-tau',2);
    close(sampleAt(tracks[1].points,0),-0.8*Math.PI,1e-8,'doubling RC');
    assert.deepStrictEqual(tracks[0].points,input.points);
    assert.deepStrictEqual(tracks[1].reference,output.reference);
}
{
    const page=open(3), art=page.context.GridArt, drawScope=art.scope;
    let raw;
    art.scope=(title,time,data,view)=>{
        if(data[0].label==='Unfiltered') raw=data[0].points;
        return drawScope(title,time,data,view);
    };
    for(const khz of [1,2,5,9,10,20,100]){
        page.set('chop-freq',khz);
        assert(raw.some(([,v])=>v<0) && raw.some(([,v])=>v>0),'both clock phases at '+khz+' kHz');
    }
}
// Assert changes to the actual plotted signal or bar, independently of numbers.
for(const [lesson,host,control,value] of [
    [3,1,'chop-freq',40], [3,2,'chop-tau',2], [5,1,'sh-ron',50],
    [5,2,'sh-ib',5], [5,4,'sh-fin',2], [7,1,'pk-amp',1], [7,1,'pk-freq',2],
    [7,3,'pk-ib',5], [8,1,'vco-f0',15], [8,2,'vco-vnoise',0.5],
    [8,3,'relax',3], [8,4,'vcf-kvcf',1], [8,5,'vcf-fc',20],
    [9,2,'cp-vin',2], [9,3,'cp-cout',20], [10,2,'ac-gain',2], [10,4,'ac-f',200],
    [10,5,'ac-v1',2], [5,2,'sh-thold',40]
]){
    const page=open(lesson);
    const drawing=()=>page.inner('picture-'+host);
    const lines=()=>Array.from(drawing().matchAll(/<(?:path|rect) [^>]*?\b(?:d|width)="([^"]+)"/g),p=>p[1]).join('|');
    const start=lines();
    page.set(control,value);
    assert(lines()!==start,control+' must redraw signal geometry');
    for(const [svg] of drawing().matchAll(/<svg [\s\S]*?<\/svg>/g))assert.deepStrictEqual(faults(svg),[],control);
    page.reset();
    assert(lines()===start,control+' must restore its initial trace');
}
console.log('Module 8 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

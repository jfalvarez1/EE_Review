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

/* Open a lesson: run its scripts and keep every picture it draws. */
function open(n) {
    const rel = `lessons/module-24/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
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
    assert.doesNotMatch(L.html, /getContext\(/, 'obsolete canvas script');
    assert.doesNotMatch(L.html, /<canvas\b/, `${L.rel}: a canvas is left`);
    assert.doesNotMatch(L.html, /new SchematicSVG\(/, `${L.rel}: an old SchematicSVG sketch is left`);
    assert.doesNotMatch(L.html, /monospace/, `${L.rel}: typewriter text is left`);
    hosts.forEach(id => assert.match(L.inner(id), /<svg\b/, `${L.rel}: #${id} holds no picture`));
    L.sweep();
    assert(L.seen.size >= hosts.length, `${L.rel}: only ${L.seen.size} pictures were drawn`);
    const wrong = [];
    for (const [svg, when] of L.seen) faults(svg).forEach(f => wrong.push(`${when}, "${label(svg)}": ${f}`));
    assert(!wrong.length, `${L.rel}: ${wrong.length} faults in ${L.seen.size} pictures\n  ` + wrong.slice(0, 25).join('\n  '));
    // A rule is shown with where it holds and where it breaks.
    assert.match(L.html, /Holds when/, `${L.rel}: no rule says when it holds`);
    assert.match(L.html, /Breaks when/, `${L.rel}: no rule says where it breaks`);
    assert.match(L.html, /<div class="sources">/, `${L.rel}: no Sources`);
    return L.seen.size;
}
// Independently evaluate at least one result affected by each slider. Keep
// invalid combinations in the sweep, including demands beyond a device rail.
function predictions(n,v) {
    const r={};
    if(n===1){
        r.drop=50*v('rp-iload');
        r.delivered=v('rp-vin')-r.drop/1000;
        r.loss=r.drop*v('rp-iload');
    }
    if(n===2){
        const knee=6.4,slope=(9.2-knee)/(65.2-0.01);
        r.current=Math.max(0,(v('tvs-vpulse')-knee+slope*0.01)/(v('tvs-rsource')+slope));
        r.clamp=v('tvs-vpulse')-r.current*v('tvs-rsource');
        r.joules=r.current*r.clamp*v('tvs-width')/1000;
    }
    if(n===3){
        r.demand=v('hs-vin')*(v('hs-cout')/1000/v('hs-tstart')+1/24);
        r.available=v('hs-ilim')-v('hs-vin')/24;
        r.stored=v('hs-cout')*v('hs-vin')**2/2000;
    }
    if(n===4){
        r.fb=v('ps-vout')*v('ps-low')/(10+v('ps-low'));
        r.setpoint=0.8+8/v('ps-low');
    }
    if(n===5){
        const z=v('osc-damp');
        r.period=1000/v('osc-freq');
        r.overshoot=z<1?100*Math.exp(-Math.PI*z/Math.sqrt(1-z*z)):0;
    }
    if(n===6){
        r.hum=v('gl-rgnd')*v('gl-inoise')/1000;
        r.demand=r.hum*v('gl-gain')/1000;
        r.kick=v('gl-inductance')*1e3/v('gl-edge');
    }
    if(n===7){
        r.maxPower=(125-v('th-ambient'))/v('th-rthja');
        r.margin=(r.maxPower-v('th-power'))*v('th-rthja');
    }
    if(n===8){
        r.wavelength=299.792458/v('emi-freq');
        r.kr=2*Math.PI*v('emi-dist')/(100*r.wavelength);
        r.cap=2*Math.PI*v('emi-freq')*0.001;
    }
    if(n===9||n===13){
        const z=v('si-z0'),load=v('si-zl');
        r.gamma=1-2*z/(z+load);
        r.delay=v('si-len')/15;
        if(n===9){
            r.first=3.3*z/(z+v('si-rs'))*(1+r.gamma);
            r.final=3.3*load/(load+v('si-rs'));
        }else{
            r['si-lcrit']=7.5*v('si-tr');
            r.eyeWidth=2000-v('si-jitter')-400;
        }
    }
    if(n===10){
        r.span=v('dbg-depth')/v('dbg-rate');
        r.samples=0.02*v('dbg-rate');
    }
    if(n===11){
        const f=v('scope-sigfreq'),b=v('scope-bw');
        r.error=100*(1-b/Math.hypot(f,b));
        r.rise=Math.log(9)*500/(Math.PI*b);
        r.resonance=Math.sqrt(1e9/(v('scope-lead')*1.5))/(2*Math.PI);
    }
    if(n===12){
        r.bound=v('psu-ripple')+v('psu-noise');
        r.counts=r.bound*4.096/v('psu-vout');
        r.period=1e3/v('psu-freq');
        const deficit=v('psu-step'),time=v('psu-time');
        r.sag=deficit*time*1000/122;
        const tau=0.012*100*22/122;
        const additional=deficit*((10*100*100+2*22*22)/122**2-10/6)*(1-Math.exp(-time/tau));
        r.total=r.sag+deficit*10/6+additional;
    }
    if(n===14){
        r.pole=1000/(2*Math.PI*v('tp-r')*v('tp-c'));
        r.gain=r.pole/Math.hypot(1,r.pole);
    }
    return r;
}

const answers=[
    [],
    [2*30, 4*30, 0.3/0.05],
    [(50-15)/5, 60-10*4.19, 76*0.1],
    [2000*48/3000, 12/24+1.2, 12**2/2],
    [500/1, 10*0.8/(4.2-0.8), 7.2*0.4*400/10],
    [1e6/(2*Math.PI*1e6), 1e6/(2*Math.PI*5*100), 180-135],
    [50*2, 10/(10*2), 0.5/10*1000],
    [45+1.5*80, 25+5*11.5, (125-25)/60],
    [300/100, 299792458/1e7, 2*Math.PI/10],
    [25/125, 50*3.3/75, 50*(1+0.5)/(1-0.5)],
    [5/10*1e3, 10*2, 1e3/2],
    [15/9, Math.log(9)/(2*Math.PI)*10, (1-5/Math.sqrt(26))*100],
    [50*4096/3300, 2/(0.1+0.5), 2*10/122*1000],
    [25/125, 15/4, 1000/500],
    [1+10/1, 1000/(2*Math.PI*10*10), 5/10]
];

let count=0, figures=0;
const errors=[];
for(let n=1;n<=14;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert(/ComponentModels\.diagram\(\{/.test(html),'missing literal circuit');
        assert(html.includes("lessonKey: 'm24l"+n+"'"),'checklist belongs to a different lesson');
        const hosts=[...html.matchAll(/<div id="(picture-\d+)"/g)].map(m=>m[1]);
        assert(hosts.length>=3,'missing project stages');
        for(const [tag] of html.matchAll(/<input type="range"[^>]+>/g)) {
            const id=attr(tag,'id');
            assert(html.includes('<label for="'+id+'">'),id);
            count++;
            for(const key of ['min','max','value']) {
                const x=Number(attr(tag,key));
                set(id,x);
                close(number(text(id+'-val')),x,1e-7,id);
                for (const [name,target] of Object.entries(predictions(n,v)))
                    close(number(text(name)),target,0.00051,id+' '+key+' → '+name);
            }
        }
        const keys=[...html.matchAll(/expected: ([\d.]+), tolerance: ([\d.]+)/g)];
        assert.strictEqual(keys.length,answers[n].length,'exercise count');
        keys.forEach(([,key,tol],j)=>{
            assert(+tol>0 && +tol<=0.02*answers[n][j],'quiz tolerance');
            close(+key,answers[n][j],+tol,'exercise '+(j+1));
        });
        if(n===1) {
            set('rp-method','schottky');close(number(text('drop')),300,0.01,'diode drop');
            assert.match(html,/backfeed/i);
            assert.match(html,/key: "diode".*label: "Body"/);
        }
        if(n===2) {
            assert.match(text('leakage'),/^800 µA/);
            set('tvs-part','15');set('tvs-vpulse',60);
            assert.match(text('leakage'),/^1 µA/);
            close(number(text('clamp')),18.014,0.01,'SMBJ15A straight line');
            set('tvs-vpulse',12);assert.match(text('limit'),/leakage/i);
        }
        if(n===3) {
            assert.match(html,/key: "nmos"/);
            set('hs-ilim',0.5);assert.match(text('duration'),/stall|cannot/i);
            set('hs-ilim',1);close(number(text('duration')),24*Math.log(2),0.01,'RC limit');
        }
        if(n===4) {
            assert.doesNotMatch(L.inner('picture-2'),/Look for switching/);
            set('ps-type','boost');set('ps-symptom','no_output');
            assert.match(text('topology'),/diode/i);
        }
        if(n===5){
            set('osc-damp',1);close(number(text('overshoot')),0,0.001,'critical damping');
            assert.match(html,/noise gain/i);
        }
        if(n===6){
            set('gl-gain',1000);assert.match(text('clipNote'),/clip/i);
            assert.match(html,/solid (ground )?plane/i);
        }
        if(n===7){
            set('th-power',10);assert.match(text('junction'),/outside|exceed/i);
        }
        if(n===8) {
            assert.match(html,/near.field/i);assert.doesNotMatch(html,/between ground and ground/i);
        }
        if(n===9||n===13) {
            assert.match(html,/L1<\/td>/);assert.match(html,/L2<\/td>/);
            set('si-zl',50);close(number(text('gamma')),0,0.001,'match');
        }
        if(n===10){
            assert((html.match(/type="text"/g)||[]).length>=40);
            assert.doesNotMatch(html,/back of a finger/i);
            set('dbg-when','change');assert.match(text('history'),/change|version/i);
        }
        if(n===11) {
            set('scope-lead',100);close(number(text('resonance')),410.94,0.1,'series probe capacitance');
            set('scope-comp','over');assert(number(text('early'))>0.1);
        }
        if(n===12) {
            assert.match(html,/reference/i);
            close(number(text('sag')),163.934,0.01,'fixed deficit');
            // Solve both capacitor states from KCL with a 1 ns load edge and the lab feed.
            let a=3.3, b=3.3, out;
            for(let i=0;i<=50000;i++){
                const load=2*Math.min(1,i/5);
                out=(a/0.01+b/0.002+3.3/1e5-load)/(600+1e-5);
                a+=(out-a)*2e-10/(0.01*100e-6);
                b+=(out-b)*2e-10/(0.002*22e-6);
            }
            close(number(text('total')),1000*(3.3-out),0.02,'compare with time-stepped branches');
        }
        if(n===14) {
            set('dbg-stage','field');assert.match(text('stage'),/field|return/i);
        }
        figures+=common(L,hosts);
    } catch(e) { errors.push('24-'+n+' '+e.message.slice(0,675)); }
}
if(errors.length) throw Error(errors.join('\n'));
assert.strictEqual(count,45);
// The drawing must respond in physical coordinates even when the shape is periodic.
for(const [lesson,host,control,value] of [[5,"picture-2","osc-freq",500],[3,"picture-2","hs-tstart",20],[6,"picture-3","gl-inductance",12],[9,"picture-2","si-len",45],[12,"picture-2","psu-freq",1000],[12,"picture-3","psu-step",1],[12,"picture-3","psu-time",15]]){
    const page=open(lesson);
    const traces=()=>Array.from(page.inner(host).matchAll(/<path d="([^"]+)"/g),p=>p[1]).join('|');
    const start=traces();
    page.set(control,value);
    assert.notEqual(traces(),start,control+' must redraw the signal');
    assert.deepStrictEqual(faults(page.inner(host).match(/<svg [\s\S]*?<\/svg>/)[0]),[]);
    page.reset();
    assert.equal(traces(),start,control+' must return to its starting trace');
}
console.log('Module 24 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

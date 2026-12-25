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
    const rel = `lessons/module-26/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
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
function predictions(n, v) {
    const r = {};
    if (n===1) {
        r.charge = v('boot-qg')+v('boot-ton')*(v('boot-iqbs')*1000+v('boot-ilk'));
        r.minCap = r.charge/(1000*v('boot-droop'));
        r.low = v('boot-vbs')-v('boot-droop');
        r.blank = v('dt-tdoff')+v('dt-tf')+v('dt-tprop')+v('dt-margin');
        r.head = v('cs-vref')*500/v('cs-imax')/v('cs-rshunt');
    } else if (n===2) {
        const vin=v('boost-vin'), io=v('boost-nstr')*v('boost-iled');
        r.rail = v('boost-nleds')*v('boost-vf')+v('boost-head');
        r.amps = r.rail*io/(10*vin*v('boost-eff'));
        if (r.rail>vin) r.coil = 1000*vin*(r.rail-vin)/(r.rail*v('boost-fsw')*0.3*r.amps);
        r.on = 10000*v('led-dim')/v('led-rate');
    } else if (n===3) {
        const cf=v('ct-cp')+v('ct-ct'), ci=v('ct-cint');
        r.shared=0;
        for(let i=0;i<v('ct-n');i++) r.shared=(cf*v('ct-vdd')+r.shared*ci)/(cf+ci);
        r.margin=v('td-reading')-v('td-base')*(1+v('td-thresh')/100);
    } else if (n===4) {
        const t=v('rtd-temp'), r0=v('rtd-type');
        const frac=1+0.0039083*t-5.775e-7*t**2+(t<0?4.183e-12*(100-t)*t**3:0);
        r.force=(r0*frac+2*v('rtd-rl'))*v('rtd-iex');
        const ohms=v('ntc-r25')*Math.exp(v('ntc-beta')*(25-v('ntc-temp'))/(298.15*(273.15+v('ntc-temp'))));
        r.divider=v('ntc-vcc')/(1+v('ntc-r1')/ohms);
        const k={0:0,15:0.597,25:1,45:1.817,200:8.138,500:20.644};
        r.drive=(k[v('tc-thot')]-k[v('tc-tcold')])*v('tc-gain')/1000;
    } else if (n===5) {
        r.spare=v('tx-vloop')-v('tx-vmin')-v('tx-rcable')/50-v('tx-rrcv')/50;
        r.sample=v('rx-rs')*v('rx-iloop')/1000;
        r.lsb=1e6*v('rx-vref')/v('rx-rs')/2**v('rx-bits');
    } else if (n===6) {
        r.worst=v('pga-error')+v('adc-inl')+v('ref-drift')*v('temp-var');
        r.rms=Math.sqrt((v('ref-noise')**2+v('adc-noise')**2)/v('pga-gain')**2+0.01**2*v('noise-bw'));
        r.rejection=20*Math.log10(Math.hypot(1,(v('sample-rate')/(2*v('filter-fc')))**v('filter-order')));
        r.bounce=v('digital-noise')*v('gnd-impedance');
    } else if (n===7) {
        const d=v('active-duration')/(v('wake-interval')*60000);
        r.mean=d*1000*v('active-current')+(1-d)*v('sleep-current');
        r.years=1000*v('battery-cap')/r.mean/8760;
        r.idle=v('mcu-sleep')+v('rtc-current')+v('ldo-iq')+v('sensor-leak')/1000;
        r.rf=10**(v('tx-power')/10)*8*v('packet-size')/v('data-rate');
        r.harvest=v('solar-size')*v('light-hours')*(v('light-level')/500)*0.01*v('harvester-eff')/100;
    } else if (n===8) {
        r.cycles=1000*v('pwm-freq')/v('elec-freq');
        r.fund=48*v('mod-index')/Math.SQRT2;
        r.swing=v('peak-current')*v('shunt-value')*v('amp-gain')/1000;
        const a=v('ia-current'), b=v('ib-current'), th=v('rotor-angle')*Math.PI/180;
        r.direct=2*(a*Math.cos(th)+b*Math.cos(th-2*Math.PI/3)-(a+b)*Math.cos(th+2*Math.PI/3))/3;
        r.quad=((a+2*b)*Math.cos(th)/Math.sqrt(3)-a*Math.sin(th));
        r.request=v('kp-speed')*v('setpoint-rpm')/3000;
        r.ramp=v('ki-speed')*v('setpoint-rpm')/3000;
        r.disturbance=v('load-torque')/100;
    } else if (n===9) {
        r.loop=10**(v('open-loop')/20)/10**(v('feedback-factor')/20);
        r.idle=0.002*v('bias-current')*v('supply-voltage');
        r.spread=(0.65-0.002*(v('temp-bias')-25))*(v('r1-bias')+v('r2-bias'))/v('r2-bias');
        r.target=2*(0.65-0.002*(v('temp-bias')-25))+v('target-iq')*0.00044;
        r.unity=v('input-gm')*1000/(2*Math.PI*v('comp-cap'));
        r.peak=Math.sqrt(2*v('load-z')*v('output-power'));
        r.full=v('slew-rate')*1000/(2*Math.PI*r.peak);
        r.sink=v('ambient-temp')+v('heatsink-rth')*2*v('supply-voltage')**2/(Math.PI**2*v('load-z'));
    } else {
        const crest=v('pfc-vin')*Math.SQRT2;
        r.crest=Math.SQRT2*v('load-power')/v('pfc-vin');
        r.ripple=crest*(400-crest)*1000/(400*v('pfc-inductance')*v('pfc-fsw'));
        const lw=v('llc-lr')*1e-6,c=v('llc-cr')*1e-9;
        r.res=1/(2000*Math.PI*Math.sqrt(lw*c));
        r.lower=1/(2000*Math.PI*Math.sqrt((1+v('llc-ratio'))*lw*c));
        r.quality=Math.sqrt(lw/c)*v('llc-load')/10000;
        r.vtime=1000/(2*Math.PI*v('vloop-bw'));
        r.itime=1000/(2*Math.PI*v('iloop-bw'));
        r.energy=300*v('load-step')/100*0.01;
        r.watts=3*v('eff-load');
        r.reserve=300*0.02*1e6/(365*70);
        const pathLoss=0.35/v('eff-vin')**2;
        const pin=(1-Math.sqrt(1-4*pathLoss*(r.watts/0.97+2)))/(2*pathLoss);
        r.eff=100*r.watts/pin;
        r.loss=pin-r.watts;
    }
    return r;
}

const answers=[
    [],
    [18,3.04/0.3,82,6.25,2.5,6*80e-9*12*20000,3300/4096/0.2],
    [26,1400/26,1.53,24*420/8/0.85,100,50,8.96/0.88-8.96],
    [10,3.3*(1-(100/112)**8),2240,0.008854*3*Math.PI*36/2,10],
    [0.194/0.00385,225,1.65,5/0.385,1000/3.85],
    [50,5,22.6,40,5e6/4096/250],
    [40,Math.log2(20/3.3e-6),10*Math.log10(1+5**4),2.5*1.5*40],
    [(1*(900-0.06)+5000*0.05+15000*0.01)/900,3*0.015*248,225000/(365*24*5),0.005*24/0.5],
    [3.3*1000/(40*20),200,40,100*(2/Math.sqrt(3)-1)],
    [5/(1+10**(26/20)),1000*(2.6/0.6-1),3200/(Math.PI**2*8),0.05*0.22*1000],
    [300/(120*0.99),2*300*0.02*1e6/(400**2-330**2),1/(2*Math.PI*Math.sqrt(50e-6*22e-9))/1000,120,300/0.92-300]
];

let count=0, figures=0;
const errors=[];
for(let n=1;n<=10;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert(/ComponentModels\.diagram\(\{/.test(html),'missing literal circuit');
        assert(html.includes("lessonKey: 'm26l"+n+"'"),'checklist belongs to a different lesson');
        const hosts=[...html.matchAll(/<div id="(picture-\d+)"/g)].map(m=>m[1]);
        assert(hosts.length>=4,'missing project stages');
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
            set('six-step',6); assert.match(text('path'),/C.*B/);
            assert.match(html,/recharge/i);
        }
        if(n===2) {
            set('boost-vin',20);set('boost-nleds',4);
            assert.match(text('coil'),/boost|step.down/i);
        }
        if(n===3) {
            set('ct-n',100);assert(number(text('shared'))<=v('ct-vdd'));
            set('td-reading',1150);assert.match(text('decision'),/touch/i);
        }
        if(n===4) {
            set('tc-type','T'); set('tc-thot',405);assert.match(text('drive'),/outside/i);
            set('rtd-type',1000);set('rtd-temp',300);set('rtd-iex',2);assert.match(text('rtdNote'),/headroom/i);
        }
        if(n===5) {
            set('tx-vloop',10);assert.match(text('compliance'),/fail/i);
            set('rx-iloop',20);assert.match(text('code'),/full|clip/i);
        }
        if(n===6) {
            assert.match(html,/Use one solid ground plane, with analog and digital placed apart/);
            set('sample-rate',10);assert.match(text('alias'),/Nyquist/i);
            assert.match(html,/64\.9/);
            assert.match(L.inner('picture-4'), /<circle\b[\s\S]*?(?:<circle\b[\s\S]*?){8}/, 'show every common sample');
        }
        if(n===7) {
            set('protocol','repeat');assert(number(text('air'))>0.7);
            assert.match(html,/spectrum/i);
        }
        if(n===8) {
            assert.match(text('clipNote'),/clip/i);
            set('load-torque',100);
            close(number(text('endSpeed')),0,1e-8,'resisting load cannot drive a stopped motor backwards');
            set('load-torque',50);
            set('rotor-angle',90);close(number(text('quad')),-5,0.001,'q axis sign');
            set('modulation','spwm');close(number(text('fund')),48*0.8*Math.sqrt(3/8),0.001,'SPWM');
        }
        if(n===9) {
            set('supply-voltage',20);set('output-power',100);assert.match(text('swingNote'),/clip/i);
            assert.match(html,/base current/);
        }
        if(n===10) {
            assert.match(html,/Power-stage return current kept out of the control ground/);
            assert.doesNotMatch(html,/mandatory for power supplies above 75(?:\s|&nbsp;)?W/i);
            assert.match(html,/simulation only/i);
            set('pfc-vin',265);set('load-power',50);set('pfc-inductance',100);
            assert.match(text('mode'),/discontinuous|boundary/i);
        }
        figures+=common(L,hosts);
    } catch(e) { errors.push('26-'+n+' '+e.message.slice(0,675)); }
}
if(errors.length) throw Error(errors.join('\n'));
assert.strictEqual(count,114);
// The drawing must respond in physical coordinates even when the shape is periodic.
for(const [lesson,host,control,value] of [[2,"picture-4","led-rate",400],[2,"picture-3","boost-fsw",400],[8,"picture-2","elec-freq",100],[8,"picture-2","pwm-freq",30],[10,"picture-2","load-power",100]]){
    const page=open(lesson);
    const traces=()=>Array.from(page.inner(host).matchAll(/<path d="([^"]+)"/g),p=>p[1]).join('|');
    const start=traces();
    page.set(control,value);
    assert.notEqual(traces(),start,control+' must redraw the signal');
    assert.deepStrictEqual(faults(page.inner(host).match(/<svg [\s\S]*?<\/svg>/)[0]),[]);
    page.reset();
    assert.equal(traces(),start,control+' must return to its starting trace');
}
console.log('Module 26 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

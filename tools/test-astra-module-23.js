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
    const rel = `lessons/module-23/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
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
function predictions(n,v) {
    switch(n) {
    case 1: return { finish:v('seq-delay1')+v('seq-delay2')+v('seq-ramp'), slew:1.2/v('seq-ramp') };
    case 2: return { start:v('ls-iload')+3.3*v('ls-cout')/v('ls-trise'), tenth:Math.log(10)*v('ls-rdis')*v('ls-cout')/1000 };
    case 3: return { rising:v('sup-vth')+v('sup-vth')*v('sup-hyst')/100, earliest:20+v('sup-delay') };
    case 4: return { demand:v('ind-current')*v('ind-rsense')/1000, spare:v('ind-supply')-10-v('ind-current')*(v('ind-cable')+v('ind-rsense'))/1000 };
    case 5: return { power:3.56*v('auto-load')/750, amps:3.56*v('auto-load')/(675*v('auto-vin')) };
    case 6: return { signal:v('ecg-vin')*v('ecg-gain')/1000, leak:v('ecg-gain')*v('ecg-cm')*10**(-v('ecg-cmrr')/20)*1000 };
    case 7: {
        const t=v('iot-interval')*3600000, tx=v('iot-txtime');
        return { mean:(v('iot-sleep')*(t-tx-40)+5000*40+1000*v('iot-txcurrent')*tx)/t,
            dip:v('iot-txcurrent')*v('iot-ohm') };
    }
    case 8: return { re:v('audio-bias')*.33, peak:v('audio-amp')*125, period:1e6/v('audio-freq') };
    case 9: return { time:3*v('psu-cap'), step:2*v('psu-esr') };
    case 10: return { wave:300/v('rf-freq'), watts:10**(v('rf-power')/10)/1000, zone:3* v('rf-dist')*v('rf-freq')/900 };
    }
}
const answers=[[],[5+10+2,1.2/2, -Math.log(.5)*10],[100*3.3/2,165+100,10*Math.log(10)],[3*1.02,3*.02*1000,20+150],[(12-4)*100/16,20*.02,5e3/4096],[5*.5+3.3*.2+8*.05,3.56/.9/6*1000,8/6],[1000/1e5*1000,2*.5,1e3/(2*Math.PI*3.2e3)],[3000e3/(5*365*24),15*100/3600,15*8],[10.84/.33,2/8*1000,2*35*.033],[47*6/2,2*.12*1000,2*10/100*1000],[10**((30-30)/10),300/150,50*5e6/65536]];
let count=0, figures=0;
const errors=[];
for(let n=1;n<=10;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert(/ComponentModels\.diagram\(\{/.test(html),'missing literal circuit');
        assert(html.includes("lessonKey: 'm23l"+n+"'"),'checklist belongs to a different lesson');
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
                    close(number(text(name)),target,name==='watts'?1e-8:0.000051,id+' '+key+' → '+name);
            }
        }
        const keys=[...html.matchAll(/expected: ([\d.]+), tolerance: ([\d.]+)/g)];
        assert.strictEqual(keys.length,answers[n].length,'exercise count');
        keys.forEach(([,key,tol],j)=>{
            assert(+tol>0 && +tol<=0.02*answers[n][j],'quiz tolerance');
            close(+key,answers[n][j],+tol,'exercise '+(j+1));
        });
        if(n===1) {
            set('seq-delay2',0); assert.match(text('order'),/overlap/i);
        }
        if(n===2) {
            close(number(text('off')),10890/v('ls-rdis'),.001,'initial mW');
            set('ls-iload',400);assert.match(text('budget'),/over budget/i);
            set('ls-trise',4);assert.match(text('budget'),/within budget/i);
        }
        if(n===3) {
            set('sup-vth',3.3); assert.match(text('state'),/held/i);
            set('sup-vth',2.9); assert.match(text('state'),/120 ms/);
        }
        if(n===4) {
            set('ind-current',20); assert.match(text('result'),/range/i);
            set('ind-supply',12); assert.match(text('result'),/compliance/i);
            set('ind-current',0); assert.match(text('result'),/fault/i);
            assert.match(html,/2\.96956/);
        }
        if(n===5) {
            set('auto-vin',8);assert.match(text('rail'),/no margin/i);
            set('auto-vin',42);assert.match(L.inner('picture-3'),/over range/);
            set('auto-mode','crank'); assert.match(text('mode'),/boost/i);
            set('auto-mode','reverse'); assert.match(text('mode'),/block/i);
            set('auto-mode','dump'); assert.match(text('mode'),/pulse/i);
        }
        if(n===6) {
            set('ecg-vin',5);assert.match(text('limit'),/clip/i);
            assert.match(html,/never connect/i);
            // The DC solver does not implement the ideal instrumentation block.
            // Recover the five sinusoidal probe readings from the printed parts.
            const rows=require('./netlist').tablesIn(html)[0];
            const part=id=>rows.find(r=>r[0]===id)[2];
            const value=id=>parseFloat(part(id).replace(/^(sine|gain) /,''));
            const r=value('Rreturn')+value('Rrld_out');  // kΩ
            const f=1/(2*Math.PI*value('Rhp')*value('Chp')); // MΩ, µF
            const lp=1e6/(2*Math.PI*value('Rlp')*value('Clp')); // kΩ, nF
            const signal=(value('Vecg+')-value('Vecg-'))/1000;
            const target={
                cm_raw:value('Vcm'),
                cm_driven:1000*value('Vcm')*r/(r+1000*value('Rcouple')*(1-value('Erld1')-value('Erld2'))),
                sig:signal, hp:f, out:signal*value('Egain')/Math.hypot(1,f)/Math.hypot(1,1/lp)
            };
            assert.match(part('E_INA'),/^gain 1(?![\d.])/);
            assert.match(rows.find(r=>r[0]==='E_INA')[3],/output out1 to ground, sensing inap to inan/);
            assert.match(part('Vecg+'),/at 1 Hz$/);
            for (const [id,want] of Object.entries(target)) {
                const probe=html.split("id: '"+id+"', label:")[1].split('\n')[0];
                close(+probe.match(/expect: '([\d.]+)'/)[1], want, want*.01, id);
            }
        }
        if(n===7) {
            set('iot-txcurrent',50);set('iot-ohm',20);assert.match(text('life'),/cutoff/i);
        }
        if(n===8) {
            set('audio-bias',0);assert.match(text('bias-case'),/dead/i);
            assert.match(html,/1\.5112/);
            set('audio-bias',5);set('audio-amp',2);
            const peak=number(text('model-peak'))/1000;
            close(8*peak+.026*Math.asinh(peak/.01),2,.00001,'junction pair load line');
        }
        if(n===9) {
            assert.match(html,/keep the enclosure closed/i);
            for(const block of ['input','rectifier','pfc','primary','transformer','secondary','feedback','standby']) {
                set('smps-block',block);
                for(const kind of ['dc','diode','scope','esr']) {
                    set('smps-test',kind);
                    assert(text('evidence').length>6 && text('evidence')!=='undefined',block+' '+kind);
                }
            }
            set('smps-block','standby');set('smps-test','dc');assert.match(text('evidence'),/5VSB/);
        }
        if(n===10) {
            set('rf-dist',.5);assert.match(text('field'),/withheld/i);
            set('rf-dist',10); close(number(text('field')),Math.sqrt(30)/10,.001,'free-space field');
            set('rf-filter','lc');assert.match(text('test'),/resonan/i);
        }
        figures+=common(L,hosts);
    } catch(e) { errors.push('23-'+n+' '+e.message.slice(0,675)); }
}
if(errors.length) throw Error(errors.join('\n'));
assert.strictEqual(count,33);
// The drawing must respond in physical coordinates even when the shape is periodic.
for(const [lesson,host,control,value] of [[2,"picture-1","ls-trise",4],[2,"picture-3","ls-rdis",50],[2,"picture-3","ls-cout",220],[8,"picture-2","audio-freq",2000],[8,"picture-2","audio-amp",1],[8,"picture-2","audio-bias",0]]){
    const page=open(lesson);
    const traces=()=>Array.from(page.inner(host).matchAll(/<path d="([^"]+)"/g),p=>p[1]).join('|');
    const start=traces();
    page.set(control,value);
    assert.notEqual(traces(),start,control+' must redraw the signal');
    assert.deepStrictEqual(faults(page.inner(host).match(/<svg [\s\S]*?<\/svg>/)[0]),[]);
    page.reset();
    assert.equal(traces(),start,control+' must return to its starting trace');
}
console.log('Module 23 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

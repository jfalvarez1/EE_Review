#!/usr/bin/env node
'use strict';

// Run the real fragments, including the drawing kit, with the site lesson harness.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);

/* Run each lesson and collect every distinct redraw. */
function open(n) {
    const rel = `lessons/module-03/lesson-${String(n).padStart(2, '0')}.html`, html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const { context, document, runQueuedTasks } = createLessonContext(html);
    new vm.Script(SYMBOLS).runInContext(context);          // the shared harness leaves the circuit symbols out
    const seen = new Map(), drawings = [];
    let setting = 'as opened';
    const keep = s => { if (typeof s === 'string' && !seen.has(s)) seen.set(s, setting); return s; };
    const svg = context.GridArt.svg, diagram = context.ComponentModels.diagram;
    context.GridArt.svg = (...a) => keep(svg(...a));
    context.ComponentModels.diagram = spec => { drawings.push(spec); return keep(diagram(spec)); };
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
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, drawings, set, text, inner };
}


const counts = [0,1,4,0,1,1,0,4,2,0,0,3,0];
const pages = {};
for (const n of [1,2,4,5,6,7,8,11]) {
    const page = pages[n] = open(n);
    assert(!page.html.includes('SchematicSVG'));
    assert.strictEqual(page.drawings.length, counts[n], 'schematic count in 3-'+n);
    for (const [,id] of page.html.matchAll(/<div id="(sch-[^"]+)"/g)) assert(page.inner(id).includes('<svg'), id);
    for (const svg of page.seen.keys()) {
        const errors = faults(svg);
        assert(!errors.length, '3-'+n+': '+errors.slice(0,3).join(', '));
    }
}

// Name the expected nodes independently of the wire routes. The network
// checker also checks for a wire that stops short and an accidental bypass.
function verify(d, expected) {
    const cm = pages[11].context.ComponentModels;
    const groups = new Map();
    const vertices = new Set(d.wires.flat().map(String));
    const part = (label) => d.parts.find(p => (p.label || p.key) === label);
    const terminal = t => {
        const [name, i] = t.split('.');
        const p = part(name), pin = cm.get(p.key).pins[+i || 0];
        const a = Math.PI * (p.rotate || 0)/180;
        const x = p.mirror ? -pin.x : pin.x;
        return [Math.round(p.x+x*Math.cos(a)-pin.y*Math.sin(a)), Math.round(p.y+x*Math.sin(a)+pin.y*Math.cos(a))].join(',');
    };
    const nets = expected.map(net => net.map(terminal));
    for (const t of nets.flat()) vertices.add(t);
    for (const v of vertices) groups.set(v,new Set([v]));
    for (const w of d.wires) for (let i=1;i<w.length;i++) {
        const [x,y]=w[i-1], [u,v]=w[i];
        assert(x===u || y===v);
        for (const key of vertices) {
            const [a,b]=key.split(',').map(Number);
            if ((a-x)*(a-u)>0 || (b-y)*(b-v)>0) continue;
            const merged=new Set([...groups.get(String(w[0])),...groups.get(key)]);
            for (const t of merged) groups.set(t,merged);
        }
    }
    const visited = new Set();
    for (const net of nets) {
        const group=groups.get(net[0]);
        assert(!visited.has(group),d.title+' shorted nodes');
        visited.add(group);
        for (const t of net) assert(group.has(t), d.title+' open at '+t);
    }
}
const ia = pages[11].drawings.find(d=>d.title.startsWith('Non-inverting'));
const required = [['Vin','opamp.1'],['1 kΩ.1','opamp.0','99 kΩ.0'],['1 kΩ.0','ground'],['opamp.2','99 kΩ.1','100 Ω.0'],['100 Ω.1','100 pF.0','Vo']];
verify(ia, required);
const isolate = JSON.parse(JSON.stringify(ia));
isolate.wires = isolate.wires.filter(w=>String(w[0])!=='182,134');
assert.throws(()=>verify(isolate,required), /open/);
const bypass = JSON.parse(JSON.stringify(ia));
bypass.wires.push([[122,51],[172,51]]);
assert.throws(()=>verify(bypass,required), /shorted/);
verify(pages[2].drawings.find(d=>d.title.startsWith('Load current')), [
    ['Vin','opamp.1'], ['RL.1','Rs.0','opamp.0'], ['opamp.2','RL.0'], ['Rs.1','ground']
]);

const example=pages[11];
assert(/100\.00 kHz/.test(example.text('ia-result')),example.text('ia-result'));
assert(/2\.82 pF/.test(example.text('tia-result')),example.text('tia-result'));
for(const id of ['ia-gbw','ia-gain','ia-cload','ia-zo','tia-rf','tia-cd','tia-cf','tia-gbw']){
    const el=example.document.getElementById(id), start=el.value;
    const field=id.split('-')[0]+'-plot';
    const tag = example.html.match(new RegExp('<input [^>]*id="'+id+'"[^>]*>'))[0];
    for(const v of [attr(tag, 'min'),attr(tag, 'max'),start]){
        example.set(id,v);
        const plot=example.inner(field);
        assert(plot.includes('data-mark="crossing"') && !/NaN|Infinity|undefined/.test(plot),id);
    }
}
// The original canvas put the two signs on the circle rim and drew no arrows.
for (const n of [1,2,11]) assert(!/<canvas\b/.test(pages[n].html),'Legacy feedback canvas in 3-'+n);
const fb=pages[1];
for(const id of ['feedback-flow','feedback-sensitivity','feedback-bandwidth']) assert(fb.inner(id).includes('<svg'));
assert(fb.inner('feedback-flow').includes('−') && fb.inner('feedback-flow').includes('+'));
for(const m of ['sum','amplify','sample','return']) assert(fb.inner('feedback-flow').includes('data-mark="'+m+'"'));
for(const db of [20,140,100]) for(const b of [0.001,1,0.1]){
    fb.set('open-loop-gain',db);
    fb.set('feedback-factor',b);
    const m=fb.context.updateFeedbackCalc(),a=10**(db/20),g=1/(b+1/a);
    close(m.gain,g,1e-9,'closed-loop gain');
    close(m.sensitivity,g/a,1e-10,'fractional sensitivity');
    close(m.bw,10*a/g,1e-6,'one-pole bandwidth');
    assert(fb.text('open-loop-gain-val').includes(db+' dB'));
    assert(fb.text('feedback-factor-val').includes(b.toFixed(3)));
    assert(fb.inner('feedback-flow').includes(g.toFixed(3)));
    for (const id of ['feedback-flow','feedback-sensitivity','feedback-bandwidth'])
        assert.deepStrictEqual(faults(fb.inner(id)),[],id);
}
for (const i of ['series','shunt']) for (const o of ['current','voltage']) {
    const top=pages[2];top.set('topo-in',i);top.set('topo-out',o);
    const figure=top.inner('topology-choice');
    assert(figure.includes('data-mark="'+i+'-'+o+'"'));
    assert(figure.includes('Zin '+(i==='series'?'↑':'↓')+'   Zout '+(o==='current'?'↑':'↓')));
    assert.deepStrictEqual(faults(figure),[]);
}
assert(pages[2].inner('topology-map').includes('Transconductance'));
const svf=pages[11].inner('svf-flow');
for (const id of ['high-pass','band-pass','low-pass','damping','restore'])
    assert(svf.includes('data-mark="'+id+'"'));
assert(pages[11].html.includes('6275') && !pages[11].html.includes('6267'));
// Substitute every indicated closed-loop pole into the original polynomial.
const locus=open(10);
for(const type of ['2pole','2pole1zero','3pole','complex']) {
    locus.document.getElementById('rl-system').value=type;
    for(const k of [0,0.25,1,5.75,6,6.25,16,16.25,50]) {
        locus.document.getElementById('gain-k').value=String(k);
        const poles=locus.context.updateRootLocus();
        const cubic=type==='complex'||type==='3pole';
        assert.equal(poles.length,cubic?3:2);
        const coefficients=type==='complex'?[1,3,7,5+k]:type==='3pole'?[1,3,2,k]:
            type==='2pole1zero'?[1,3+k,2+3*k]:[1,3,2+k];
        for(const [x,y] of poles) {
            const [r,i]=coefficients.reduce(([a,b],c)=>[a*x-b*y+c,b*x+a*y],[0,0]);
            close(Math.hypot(r,i),0,1e-7,'polynomial residual '+type);
        }
        if(cubic) {
            const limit=type==='complex'?16:6;
            const state=k>limit?'Unstable':k===limit||(k===0&&limit===6)?'Boundary':'Stable';
            assert(locus.text('rl-result').includes(state));
        }
    }
}
for(let z=-10;z<=-0.5;z+=0.5) {
    locus.document.getElementById('zero-loc').value=String(z);
    const [a,b]=locus.context.updateZeroEffect();
    close(a[0]+b[0],-4,1e-7,'zero demo sum at K=1');
    close(a[0]*b[0]-a[1]*b[1],2-z,1e-7,'zero demo product');
}
// The complete clockwise Nyquist contour counts both conjugate crossings.
const ny = open(9), input = (id,x) => { ny.document.getElementById(id).value=String(x); };
assert(ny.html.includes('Z = P + N') && ny.html.includes('two unstable poles'));
for (const [db,a,b,c] of [[0,1,100,0],[40,100,1000,10000],[60,100,1000,10000],
        [100,10000,100000,1000000],[60,100,10000,100000],[70,1,100000,0],
        [20*Math.log10(8),100,100,100]]) {
    for (const [i,v] of [db,a,b,c].entries()) input(['dc-gain-nyq','p1-nyq','p2-nyq','p3-nyq'][i],v);
    const r=ny.context.updateNyquist(), gain=10**(db/20);
    const mag=f=>gain/[a,b,c].filter(Boolean).reduce((m,p)=>m*Math.hypot(1,f/p),1);
    if (db) close(mag(r.unity),1,1e-9,'true unity crossing');
    else assert.equal(r.unity,null);
    if (c) {
        const w=r.phaseCross;
        close(Math.atan(w/a)+Math.atan(w/b)+Math.atan(w/c),Math.PI,1e-10,'phase crossover');
        close(r.gm,1/mag(w),1e-8,'gain margin');
        // Independent Routh first column for (s+a)(s+b)(s+c)+Kabc.
        const sign=(a+b+c)*(a*b+b*c+c*a)-a*b*c*(1+gain);
        assert.strictEqual(r.n,Math.abs(sign)<1e-6?null:sign<0?2:0);
    } else { assert.strictEqual(r.gm,Infinity); assert.equal(r.n,0); }
}
for(const [k,n] of Object.entries({stable:0,marginal:null,unstable1:1,unstable2:2,conditional:0})){
    input('example-type',k);
    assert.strictEqual(ny.context.updateEncirclement(),n);
}
for(const [x,correct] of [['',false],['foo',false],['1001',false],['none',true],['∞',true]]){
    input('ex1-input',x);ny.context.checkEx1();assert.strictEqual(ny.inner('ex1-result').includes('Correct'),correct);
}
for (const x of ['1','3','1.5']) {
    input('ex3-input',x);ny.context.checkEx3();assert.equal(ny.inner('ex3-result').includes('Correct'),x==='1');
}
console.log('Module 3: circuit nets, feedback paths, topology choices, gain, Nyquist contours, photodiode and fault mutations passed.');

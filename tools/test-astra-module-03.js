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
        return [Math.round(p.x+pin.x*Math.cos(a)-pin.y*Math.sin(a)), Math.round(p.y+pin.x*Math.sin(a)+pin.y*Math.cos(a))].join(',');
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
console.log('Module 3: 16 circuit drawings, 3 signal paths, gain, photodiode and fault mutations passed.');

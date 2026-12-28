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
    const rel = `lessons/module-25/lesson-${String(n).padStart(2, '0')}.html`, html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const { context, document, runQueuedTasks } = createLessonContext(html, { exact: true });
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
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, set, text, inner };
}


// Each row uses the input and output units on the four independent panels.
const reference = [
    [x => 1000/x, x => 1/(2*Math.PI*32*x*1e-6), x => 1.4-x*40/1000, x => 1000*(x/Math.SQRT2)**2/8000], // 25-1
    [x => 1.8*60/x, x => x*24, x => 2*x*x*.008, x => 120/x], // 25-2
    [x => 5/(1+x/5.1), x => 20*x, x => 20-x*.003, x => (53.19-x)/12], // 25-3
    [x => 50/x, x => x*x/200, x => 1.65+x/10, x => x*.2], // 25-4
    [x => x/.846, x => 2.4/x, x => 80/x, x => 4500/x-45], // 25-5
    [x => 2*.006*x*x, x => x*1.2, x => 1.65+.06*x, x => 2500/x], // 25-6
    [x => 4*(3-x), x => 1e5/x, x => 5*x, x => 450/x], // 25-7
    [x => 2*x/.385, x => 100*x*x, x => x/10, x => x+20], // 25-8
    [x => 40*x, x => 8*x*x, x => .125*x, x => .4*x], // 25-9
    [x => 1e15/(4*Math.PI**2*150000**2*x), x => Math.sqrt(150)*x, x => .12*x*x, x => 7-x], // 25-10
    [x => 5*x-5*x**11/40**10, x => 32*x-142.6, x => 1440/x, x => .93/14.4*x], // 25-11
    [x => 4+.16*x, x => x/4, x => 6-.00212*x, x => 2e4*2**-x], // 25-12
    [x => 2400/x, x => x*x/250, x => 2500/x, x => x*16/9], // 25-13
    [x => .075*x*x, x => 10*x, x => 6+.4*x, x => 2*Math.log(3)*50*x], // 25-14
    [x => 4096000*2**-x, x => Math.sqrt(.4*x), x => 50-Math.abs(50-x), x => .34*x*Math.log(2)], // 25-15
    [x => 50/(Math.PI*Math.sqrt(x)), x => 5000/(Math.PI*x), x => 52-.018*x, x => 60*x], // 25-16
    [x => 50*x*x, x => 6-200/x, x => 4000/x, x => 60+12.5*x], // 25-17
    [x => 24/x, x => 48-2*x, x => .288*x, x => 20/x], // 25-18
    [x => x-54, x => 500/(Math.PI*Math.sqrt(4.7*x)), x => 5*x, x => 576/x], // 25-19
    [x => 40+8*x, x => 10.75-x/8, x => 6000/x-60, x => 40-40/Math.exp(x/100)], // 25-20
    [x => 1/(1/x+1/120), x => 100-24000/(120+x), x => 150000/(x+30), x => 10*x], // 25-21
    [x => 25*x, x => 10*Math.log10(x*x)-150, x => 25000/x, x => 500/(Math.PI*x)], // 25-22
    [x => 15/x, x => .72*x, x => 80/x, x => 30*x], // 25-23
    [x => 100/Math.hypot(100,x), x => 300/(.9212*x), x => 100-x/4, x => .096*x], // 25-24
    [x => 1.2-.101*x, x => 10**(6-x/20), x => x/10, x => x/500], // 25-25
];
const cases = [
    [[16,32,128,2,128,"mW"],[100,220,1000,2,1000,"Hz"],[2,20,40,3,40,"V"],[3,5,6,3,6,"W"]], // 25-1
    [[0.5,1,3,1,3,"min"],[-5,2,5,1,5,"mAh"],[0,5,10,3,10,"W"],[10,50,100,2,100,"h"]], // 25-2
    [[10,56,56,3,10,"V"],[0.5,3,3,1,0.5,"W"],[20,100,250,3,250,"V"],[0,15,55,2,55,"A"]], // 25-3
    [[2,10,30,3,30,"mΩ"],[0,10,20,3,20,"W"],[-10,5,10,3,10,"V"],[-100,50,100,2,100,"mA"]], // 25-4
    [[5,45,80,2,80,"W"],[0.5,2,10,3,10,"A"],[1,4,8,1,8,"A"],[80,90,98,2,98,"W"]], // 25-5
    [[1,10,30,2,30,"W"],[10,60,150,1,150,"mW"],[-20,10,20,3,20,"V"],[300,3000,6000,3,6000,"ms"]], // 25-6
    [[2.5,3,3.5,2,3.5,"V"],[100,200,500,1,500,"mA"],[0,25,100,1,100,"mA"],[70,90,98,2,98,"W"]], // 25-7
    [[0,1,3,2,3,"°C"],[0.1,1,2,1,2,"µW"],[0,50,100,2,100,"mV"],[0,25,50,1,50,"°C"]], // 25-8
    [[1,2,4,2,4,"µA"],[0.1,0.3,0.6,3,0.6,"W"],[70,85,95,2,95,"W"],[47,100,470,2,470,"ms"]], // 25-9
    [[5,10,30,2,30,"nF"],[0.05,0.3,0.8,2,0.8,"µH"],[0.5,2,4,3,4,"W"],[3,6,8,2,8,"W"]], // 25-10
    [[0,32,40,1,40,"W"],[4,4.5,5,2,5,"W"],[18,32,40,2,40,"%"],[20,150,200,2,200,"A"]], // 25-11
    [[0,50,100,2,100,"mA"],[4,12,20,3,20,"V"],[0,800,2000,3,2000,"V"],[8,12,20,3,20,"µA"]], // 25-12
    [[12,48,48,1,12,"A"],[50,50,200,2,200,"W"],[85,95,98,2,98,"A"],[1,5,20,2,20,"Wh"]], // 25-13
    [[1,4,8,3,8,"mJ"],[0.5,2,8,1,8,"V"],[1,10,20,2,20,"V"],[0.5,2,10,1,10,"ps"]], // 25-14
    [[8,16,20,3,20,"µV"],[1,10,100,3,100,"µV"],[0,80,100,1,100,"kHz"],[1,5,20,3,20,"µs"]], // 25-15
    [[2,10,30,3,30,"kHz"],[1,10,50,2,50,"kHz"],[0,500,1000,2,1000,"°"],[0.5,2,5,2,5,"mV"]], // 25-16
    [[0.5,2,2.5,1,2.5,"µJ"],[24,48,60,2,60,"µs"],[20,40,80,2,80,"mT"],[2,4,6,1,6,"V"]], // 25-17
    [[0.5,2,5,2,5,"ms"],[0,0,24,1,24,"W"],[100,1000,2000,2,2000,"mJ"],[5,10,25,2,25,"A"]], // 25-18
    [[55,80,95,1,95,"dB"],[1,10,30,2,30,"kHz"],[1,10,30,1,30,"mA"],[10,50,100,2,100,"Ω"]], // 25-19
    [[1,6,12,1,12,"°C"],[20,40,90,2,90,"°C/W"],[80,92,99,2,99,"W"],[1,100,500,2,500,"°C"]], // 25-20
    [[90,120,150,2,150,"Ω"],[40,60,240,2,240,"%"],[300,680,1200,1,1200,"mV"],[1,40,100,1,100,"ns"]], // 25-21
    [[20,96,160,1,160,"MHz"],[10,100,200,2,200,"dBc/Hz"],[10,100,1000,2,1000,"kHz"],[0.5,2,4,2,4,"fs"]], // 25-22
    [[0.1,0.5,2,1,2,"ns"],[10,100,500,1,500,"mW"],[50,100,500,3,500,"V"],[1,10,30,1,30,"mA"]], // 25-23
    [[0,60,120,3,120,"ratio"],[90,230,260,3,260,"A"],[30,200,360,1,360,"%"],[100,330,680,2,680,"ms"]], // 25-24
    [[1,10,30,2,30,"V"],[60,80,120,3,120,"µV"],[0,5,10,3,10,"V"],[10,100,500,3,500,"mA"]], // 25-25
];
const failures = [];
let seen = 0, positions = 0;
for (let n = 1; n <= reference.length; n++) {
    try {
        const L = open(n), { html, inner, text, set } = L;
        assert(!/<canvas|new SchematicSVG|lesson-nav-container|onclick=/.test(html), 'old renderer or navigation');
        assert(/<h2>[^<]*<\/h2>\s*<div id="system-picture"/.test(html), 'missing opening view');
        assert(inner('system-picture').includes('<svg') && inner('circuit-picture').includes('<svg'), 'pictures not drawn');
        assert(html.includes('ComponentModels.diagram({') && html.includes('<div class="sources">'), 'diagram or sources');
        assert.strictEqual((html.match(/Check your prediction/g) || []).length, 4);
        const answers = Array.from(html.matchAll(/expected: (-?[\d.]+), tolerance: ([\d.]+)/g));
        assert.strictEqual(answers.length, 4, 'numeric exercises');
        for (const [i, f] of reference[n-1].entries()) {
            const id = 'trial-' + (i+1), input = id + '-x';
            const tag = html.match(new RegExp('<input [^>]*id="' + input + '"[^>]*>'))[0];
            const [min, start, max, places, test, unit] = cases[n-1][i];
            assert.deepStrictEqual(['min','value','max'].map(a=>+attr(tag,a)), [min,start,max]);
            const key = answers[i];
            close(+key[1], f(test), +key[2], 'exercise ' + (i+1));
            assert(+key[2] > 0 && +key[2] <= 0.011, 'tolerance in answer units');
            for (const x of [min, max, start]) {
                set(input,x);
                assert.strictEqual(number(text(id+'-x-val')), x);
                const result = text(id+'-answer');
                close(number(result), f(x), 0.5*10**-places+1e-6, input+' = '+x);
                assert(result.endsWith((/^[%°]$/.test(unit)?'':' ')+unit) && !result.endsWith(' %') && !result.endsWith(' °'));
                const graph = inner(id+'-graph');
                assert(graph.includes(result) && !/NaN|undefined|Infinity/.test(graph), 'plotted readout');
                assert.strictEqual(/data-mark="unit"[^>]*>([^<]+)</.exec(graph)?.[1], unit, 'unit above the axis');
                const dot = graph.match(/<circle [^>]*data-mark="answer"[^>]*>/)[0];
                close(+attr(dot,'cx'),64+214*(x-min)/(max-min),0.01,'marker position');
                assert(+attr(dot,'cy') >= 42 && +attr(dot,'cy') <= 150);
                positions++;
            }
        }
        if (n === 15) assert(html.includes('one solid ground plane') && html.includes('Q = 0.5'));
        if (n === 22) assert(html.includes('One solid ground plane'));
        if (n === 25) assert(html.includes('Never connect'));
        if (n === 17) assert(!html.includes('suggestCore'));
        if (n === 16) {
            set('comp-fc',100);
            set('loop-fsw',100);
            assert(/outside/i.test(text('comp-stable')));
        }
        for (const [svg, state] of L.seen) {
            const errors = faults(svg);
            assert(!errors.length, state+' '+errors.slice(0,3).join(', '));
        }
        seen += L.seen.size;
    } catch(e) { failures.push('25-'+n+' '+e.message.slice(0,240)); }
}
if (failures.length) throw Error(failures.join('\n'));
console.log('Module 25: '+positions+' slider checks, '+(4*cases.length)+' answers, '+seen+' distinct kit drawings.');

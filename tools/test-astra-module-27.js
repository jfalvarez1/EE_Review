#!/usr/bin/env node
'use strict';

// Run the real fragments, including the drawing kit, just as in test-emc-figures.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts } = require('./validate-schematics');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);

// Each symbol in the grid lessons has a plain-language entry and uses its catalog drawing.
{
    const {context}=createLessonContext('');
    new vm.Script(SYMBOLS).runInContext(context);
    const cm=context.ComponentModels;
    const keys=new Set();
    for(const f of fs.readdirSync('lessons/module-27').filter(f=>f.endsWith('.html'))){
        const source=fs.readFileSync('lessons/module-27/'+f,'utf8');
        for(const [,k] of source.matchAll(/\bkey:\s*['"]([^'"]+)['"]/g)) if(cm.get(k)) keys.add(k);
    }
    const html=context.GridArt.symbolGuide([...keys],true);
    for (const k of keys) {
        assert(html.includes('data-part="'+k+'"'), k);
        assert(html.includes('class="cm-symbol cm-'+k+'"'), k);
    }
    for(const word of ['Connection point','Junction','Circuit breaker','Power transformer','Fuse','Protective relay'])assert(html.includes(word),word);
    assert(!context.GridArt.symbolGuide(['port'],false).includes('Circuit breaker'));
}

/* Run each lesson and collect every distinct redraw. */
function open(n) {
    const rel = `lessons/module-27/lesson-${String(n).padStart(2, '0')}.html`, html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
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


// The stale callback used to read inputs from the next lesson after navigation.
const failures = [];
function check(name, test) {
    try { test(); } catch (e) { failures.push(name + ': ' + e.message); }
}
check('chart disposal', () => {
    let callback, detached = false, runs = 0;
    const box = { ResizeObserver: class {
        constructor(f) { callback = f; }
        observe() {}
        disconnect() { detached = true; }
    } };
    vm.runInNewContext(fs.readFileSync('assets/grid-art.js', 'utf8'), box);
    const canvas = { width: 600, clientWidth: 600, isConnected: true };
    box.GridArt.redraw(canvas, () => runs++);
    canvas.clientWidth = 390;
    callback();
    assert.strictEqual(runs, 1);
    canvas.clientWidth = 0;
    canvas.isConnected = false;
    callback();
    assert(detached && runs === 1, 'do not draw into a lesson that has been removed');
});

const checks = [
    "sinusoidal voltage and current",
    "phase shift remains",
    "ideal lossless lines",
    "asymmetrical duty",
    "grounded return",
    "zero synchronizing slope",
    "−1.2 Hz/s",
    "these delays occur in sequence",
    "Uniform reactance",
    "same impulse shape",
    "defined only when",
    "illustrative credits",
    "staggered restoration",
    "Balanced three-phase transfer",
    "covered utility work",
    "weather sets cooling",
    "as-strung comparison",
    "phase-by-phase impedances",
    "on or off",
    "IEC 61010-2-030:2023",
    "assumptions aloud",
    "lossless load split",
    "MOD-033-3", "PRC-027-1", "TOP-003-7"
];
const cases = [
    [[0, 1200], [60, 600], [90, 0]], // Real power
    [[10, 5773.502692], [100, 577.350269], [200, 288.675135]], // Current on a 100 MVA base
    [[100, 33.333333], [345, 396.75], [500, 833.333333]], // Natural loading
    [[5, 20], [10, 10], [20, 5]], // Fault current on a 1 kA base
    [[0.1, 6], [0.2, 5], [1, 2.142857]], // Phase-to-earth fault
    [[0, 0], [20, 1.710101], [120, 4.330127]], // Power at fixed voltage
    [[1, -6], [5, -1.2], [8, -0.75]], // Initial frequency slope
    [[2, 53.333333], [3, 70], [6, 120]], // Time until interruption
    [[35, 66.111111], [45, 85], [55, 103.888889]], // Apparent reach
    [[500, 80], [750, 20], [1000, -10]], // Insulation margin
    [[100, 300], [500, 60], [1000, 30]], // Minutes per interruption
    [[0, 0], [25, 100], [100, 400]], // Capacity credited in a study
    [[5, 83.333333], [30, 500], [120, 2000]], // Energy left unserved
    [[300, 1924.500897], [345, 1673.479041], [800, 721.687836]], // Current for 1,000 MW
    [[50, 0.5], [100, 1], [300, 3]], // Exposure relative to 100 ms
    [[100, 0.4], [500, 10], [1000, 40]], // Heating per phase
    [[300, 1.875], [900, 16.875], [1200, 30]], // Approximate midspan sag
    [[10, 0.677816], [30, 0.811123], [60, 0.895231]], // Inductive reactance
    [[0, 25], [12, 62.5], [24, 100]], // Mean copper loss
    [[1, 0.852071], [12, 3], [24, 2.666667]], // Power in a model load
    [[0, 0], [30, 500], [90, 1000]], // Peak transfer and actual flow
    [[0, 0], [30, 12], [120, 48]], // MWh interrupted at 24 MW
    [[120,590.844141],[180,835.579798],[220,1004.241935]], // A on the receiving CT
    [[7,30],[11.6,16],[13,30]], // absolute fault-current deviation
    [[4,-100],[16,50],[20,100]], // bipolar MW transducer
];

for (const [n, points] of cases.entries()) {
    const file = 'lessons/module-27/lesson-' + String(n).padStart(2, '0') + '.html';
    const source = fs.readFileSync(file, 'utf8');
    // The two non-monotone curves peak inside their domains.
    const bottom = Math.min(0, ...points.map(([, y]) => y));
    const top = n === 5 ? 5 : n === 19 ? 3 : Math.max(0, ...points.map(([, y]) => y));
    check(file + ' scope', () => assert(source.includes(checks[n]), checks[n]));
    check(file + ' graph', () => {
        const id = 'predict-' + n;
        assert(source.includes('<details class="qa" id="' + id + '">'), 'missing prediction');
        const L = open(n), tag = source.match(new RegExp('<input [^>]*id="' + id + '-x"[^>]*>'))[0];
        assert.deepStrictEqual(['min', 'value', 'max'].map(a => +attr(tag, a)), points.map(p => p[0]));
        for (const [x, y] of points) {
            L.set(id + '-x', x);
            assert.strictEqual(number(L.text(id + '-x-val')), x);
            const picture = L.inner(id + '-graph');
            const mark = picture.match(/<circle [^>]*data-mark="answer"[^>]*>/)[0];
            const line = L.text(id + '-answer');
            const precision = [1, 1, 1, 2, 2, 2, 3, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 2, 2, 1, 1, 1, 1, 2][n];
            close(number(line), y, 0.5 * 10 ** -precision + 1e-6, file + ' at ' + x);
            close(+attr(mark, 'cx'), 64 + 214 * (x - points[0][0]) / (points[2][0] - points[0][0]), 0.01, 'horizontal position');
            close(+attr(mark, 'cy'), 150 - 108 * (y - bottom) / (top - bottom), 0.015, 'vertical position');
            assert(picture.includes(line) && !/NaN|undefined|Infinity/.test(picture), 'graph and output must agree');
        }
    });
}
check('signed RoCoF', () => {
    const l = open(6);
    assert(l.html.includes('df/dt = −f') && l.html.includes('−0.125 and −0.25'));
    assert(l.html.includes('Initial fall rate') && number(l.text('sw-rocof')) > 0);
});
check('cold wire', () => {
    const l = open(16);
    l.set('sg-ice', 0);
    l.set('sg-tension', 20);
    l.set('sg-temp', -18);
    assert(l.text('sg-note').includes('−17.8 °C without ice or wind gives 25.7%') && !l.text('sg-note').includes('past the usual'), l.text('sg-note'));
});
check('test generator', () => {
    const l = open(19);
    assert(l.html.includes('4R') && l.html.includes('Markings only'));
    assert(!/through effectively 2|power a source can deliver is|without creating a fault path/.test(l.html));
});
check('emergency frequency', () => {
    const l = open(12);
    assert(l.html.includes('clock-minute average') && l.html.includes('steady-state frequency'));
});
check('source limits', () => {
    const l = open(19);
    assert(l.html.includes('fault path') && l.html.includes('protective earth'));
    assert(!l.html.includes('this location can deliver a transient'));
    assert(l.html.includes('Markings fit') && l.html.includes('if shorted'));
    assert(!/quenching it in under a millisecond|a glass fuse works fine/.test(l.html));
});
check('Texas station loading and the event log', () => {
    const l=open(21);
    for (const term of ['AEP Texas','SWEPCO','SCADA','RTU','regional planning','station battery','fault current','5 December 2025']) {
        assert(l.html.includes(term),'missing '+term);
    }
    for(const p of [6,24,36])for(const cos of [0.8,0.95,1]) {
        l.set('tx-load',p); l.set('tx-pf',cos);
        close(number(l.text('tx-mva')),p/cos,0.051,'MVA');
        close(number(l.text('tx-amps')),1000*p/(Math.sqrt(3)*12.47*cos),0.51,'total current');
        close(number(l.text('tx-share')),p/cos*100/60,0.051,'normal loading');
        close(number(l.text('tx-single')),p/cos*100/30,0.051,'outage loading');
        assert(l.text('tx-verdict').includes(p/cos>30?'exceeds':'within'));
        assert(!/NaN|undefined|Infinity/.test(l.inner('tx-n1')));
    }
    for(const [stage,device,flow] of [[0,'Closed','Serving'],[1,'Closed','Fault'],[2,'Open','Interrupted'],[3,'Open','Interrupted'],[4,'Open','Partly restored']]){
        l.set('tx-event',stage);
        assert.equal(l.text('tx-position'),device);
        assert.equal(l.text('tx-service'),flow);
        assert(l.inner('tx-replay').includes(flow));
    }
});
check('TPL-001-5.1 parallel circuits and event sequence', () => {
    const l = open(5);
    for (let i = 0; i <= 7; i++) assert(l.html.includes('<strong>P' + i + '</strong>'));
    assert(l.html.includes('tpl-001-5.1.pdf#page=21') && l.html.includes('Draft 4'));
    for (const mw of [300, 450, 600, 750, 900]) for (const cut of [0, 60, 120, 180, 240]) {
        l.set('tpl-flow', mw);
        l.set('tpl-shift', cut);
        const svg = l.inner('tpl-cases');
        assert(!/NaN|undefined|Infinity/.test(svg));
        assert.strictEqual(number(l.text('tpl-flow-val')), mw);
        assert.strictEqual(number(l.text('tpl-shift-val')), cut);
        for (const [event, powers] of Object.entries({
            P0: [0.4*mw, 0.4*mw, 0.2*mw], P1: [0, 2*mw/3, mw/3],
            P6: [0, 0, mw-cut], P7: [0, 0, mw]
        })) {
            const image = svg.match(new RegExp('<svg [^>]*aria-label="' + event + '[^>]*>[\\s\\S]*?</svg>'))[0];
            for (let i = 0; i < 3; i++) {
                const id = event + '-' + 'ABC'[i];
                const bar = image.match(new RegExp('<rect [^>]*data-mark="' + id + '"[^>]*>'));
                if (!powers[i]) { assert(!bar); continue; }
                const x = [0.1, 0.1, 0.2][i];
                // Independent phasor-current calculation at the sending end, 1 pu voltage.
                const angle = Math.asin(powers[i]*x/1000);
                const mva = 1000*Math.hypot(Math.cos(angle)-1, Math.sin(angle))/x;
                close(+attr(bar[0], 'width'), 272*mva/1000, 0.006, id);
                assert(image.includes(powers[i].toFixed(1)+' MW') && image.includes(mva.toFixed(1)+' MVA'));
                assert.strictEqual(attr(bar[0], 'fill'), mva > 500 ? '#fb7185' : '#6ee7ff');
            }
        }
        assert(l.text('tpl-result').includes((mw-cut)+' MW'));
    }
});
check('planning, protection and signed telemetry', () => {
    const plan=open(22),relay=open(23),station=open(24);
    for(let mw=120; mw<=220; mw++){
        plan.set('predict-22-x',mw);
        const i=number(plan.text('predict-22-answer'));
        close((Math.sqrt(3)*131.1*i/1000)**2,mw**2+3600,6,'P and Q at receiving end');
        const note=plan.text('std-22-note');
        assert(note.startsWith(i>800?'Above':i>700?'Within 800':'Within both'));
    }
    for(let tenths=70;tenths<=130;tenths++){
        relay.set('predict-23-x',tenths/10);
        const deviation=Math.abs(tenths-100);
        assert.strictEqual(number(relay.text('predict-23-answer')),deviation);
        assert.strictEqual(relay.text('std-23-note').includes('Study triggered'),deviation>=15);
    }
    for(let ma=4;ma<=20;ma+=.5){
        station.set('predict-24-x',ma);
        const mw=number(station.text('predict-24-answer'));
        close((mw+100)/200,(ma-4)/16,1e-8,'signed fraction of range');
        assert(station.text('std-24-note').endsWith('error '+((100-mw)/2).toFixed(3)+' MW.'));
    }
});
if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
} else console.log('Module 27: 25 self-paced predictions, 75 plotted cases, 195 standards scenarios, 25 contingency settings, station loading, event sequence, chart disposal and scope checks passed.');

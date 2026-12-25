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
    const rel = `lessons/module-20/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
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

function predictions(n,v) {
    const tau=Math.log(7/3), pi=Math.PI;
    switch(n) {
    case 1: return {rise:tau*v('i2c-rpu')*v('i2c-cbus'),sink:(v('i2c-vcc')-.4)/v('i2c-rpu'),frame:9000/v('i2c-speed')};
    case 2: return {'spi-lcrit':7.5*v('spi-tr'),'spi-tpd':v('spi-length')/15,launch:v('spi-z0')/(v('spi-z0')+v('spi-zdrv')),period:1000/v('spi-freq')};
    case 3: return {rate:v('rs485-baud')/10,plus:2.5+v('rs485-noise')+v('rs485-vdiff')/2,
        residue:10*v('rs485-noise')*v('mismatch'),delay:v('rs485-length')*5,roundtrip:10*v('rs485-length')+v('turn')};
    case 4: return {peak:v('adc-vin')*v('gain')/1000,lsb:1e6*v('adc-vref')/2**v('adc-bits'),
        alias:Math.abs(v('adc-fsig')-Math.round(v('adc-fsig')/v('adc-fs'))*v('adc-fs')),
        loss:20*Math.log10(1+(v('adc-fsig')/v('adc-fc'))**2)};
    case 5: return {units:v('rs485-nodes')*v('load'),idle:5000/(1+v('bias')/30),
        flight:5*v('rs485-cable'),span:1e6/v('rs485-baud')};
    case 6: return {segment:1e6/v('can-speed')/16,sp:100*v('sample')/16,trip:10*v('bus-length')+v('electronics'),sum:v('can-nodes')*v('pad')};
    case 7: return {whole:tau*v('i2c-rp')*v('i2c-cbus'),far:tau*v('i2c-rp')*v('i2c-cbus')*(1-v('split')/100),drive:(v('i2c-vcc')-.4)/v('i2c-rp'),latency:v('lag')*2};
    case 8: return {bits:v('spi-devices')*v('spi-bits'),shift:v('spi-devices')*v('spi-bits')/v('spi-clock'),
        setup:1000/v('spi-clock')-v('co')-v('su')-v('skew'),hold:2-v('skew')-1};
    case 9: return {swing:v('lvds-current')*v('rt'),fraction:v('lvds-skew')*v('lvds-rate')/10000,skew:v('delta')*6,eye:1e6/v('lvds-rate')-2*v('jitter')};
    case 10:return {edge:tau*v('dbg-r')*(v('dbg-c')+v('probe')),address:Math.floor(v('wire')/2),
        level:.7*v('dbg-vcc'),slot:1000/v('dbg-speed')};
    case 11:return {gap:v('enable')-v('release'),rc:v('pull')*v('cap'),pin:3.3*(-Math.expm1(-v('wait')/(v('pull')*v('cap'))))};
    case 12:return {fight:3300/(v('high')+v('low')),voltage:3.3*v('low')/(v('high')+v('low')),decay:3.3*Math.exp(-10*v('elapsed')/v('down'))};
    case 13:return {critical:2*Math.sqrt(1000*v('loop')/v('pin')),damping:v('path')*Math.sqrt(v('pin')/(1000*v('loop')))/2,display:v('local')-v('ref')};
    }
}
const answers=[[],
    [Math.log(7/3)*470, 300/Math.log(7/3)/100, (3.3-.4)/3, 9*2.5],
    [15/2,2*50/75,1000/25,50-25],
    [1e6/115200,115200/10,(4+3)/2,1000*(1-.98)],
    [1+27,1.65-28*.05,Math.sqrt(Math.SQRT2-1)*1e3/(2*Math.PI*1.59*10),100-91],
    [120/2,5000*60/(780+60),32/.125,100*5],
    [1e6/500,3.5-1.5,100*13/16,40*10],
    [Math.log(7/3)*880,Math.log(7/3)*440,400/2,2.9/2.2],
    [4*8,4*8/10,1000/20-8-2,2*16/4],
    [3.5*100,350-100,1e6/1000,20/1000*100],
    [2*80,1000/400,82/2,Math.log(7/3)*220],
    [18-12,1e3/20,2.2*100,3.3*(1-Math.exp(-1))],
    [3.3/2,3300/44,3.3*66/88,100*100/1000],
    [1000/(2*Math.PI*Math.sqrt(100*100*.001)),2*Math.sqrt(1000),20/(2*Math.sqrt(1000)),0-1]
];
const counts=[0,3,5,5,7,4,5,5,5,6,4,5,4,5];
const evidence=[null,/ninth clock/i,/CPHA/,/20&nbsp;ms|20 ms/,/Sallen.Key/,/lineA_tx.*lineA_rx/,/arbitration/i,/PCA9515A/,/first word/i,/dp_tx.*dp_rx/,/nine clock/i,/TPS6594/,/protocol-balanced.csv/,/protocol-damped.csv/];
let count=0, figures=0;
const errors=[];
for(let n=1;n<=13;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert.match(html,evidence[n]);
        assert.match(html,/Predict first\./);
        assert.strictEqual((html.match(/<details><summary>Predict first/g)||[]).length,1);
        const diagrams={5:'AC branch across the two lines',6:'Split termination at one end',9:'Synthetic eye over two UI',10:'Selected symptom'};
        if(diagrams[n]) assert([...L.seen.keys()].some(svg=>svg.includes(diagrams[n])),diagrams[n]);
        if(n===5||n===6)assert.match(L.inner("picture-4"),/Terminated trunk/);
        if(n===1){set('i2c-cbus',20);set('i2c-rpu',1);assert.match(text('status'),/fast/i);L.reset();}
        if(n===12||n===13){
            const curves=JSON.parse('{'+/const data=\{([\s\S]*?)\};/.exec(html)[1]+'}');
            assert.strictEqual(Object.keys(curves).length,n===12?11:5);
            for(const [tag,pts] of Object.entries(curves)){
                const file=tag.slice(0,-1), col=+tag.slice(-1), ma=col===2&&!['released','reference'].includes(file);
                const raw=fs.readFileSync('docs/data/protocol/protocol-'+file+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number));
                let j=1;
                for(const row of raw){
                    const x=row[0]/raw.at(-1)[0];
                    while(j<pts.length-1&&x>pts[j][0])j++;
                    const [u,p]=pts[j-1],[v,q]=pts[j];
                    close(p+(x-u)*(q-p)/(v-u),ma?Math.abs(row[col])*1000:row[col],ma?.12:.006,tag);
                }
            }
        }
        if([1,2,5,6,7,9,10,11,12,13].includes(n)) assert(html.includes('ComponentModels.diagram({'),'missing circuit');
        assert.strictEqual((html.match(/type="range"/g)||[]).length, counts[n],'slider count');
        assert(html.includes("lessonKey: 'm20l"+n+"'"),'wrong checklist');
        if(n<=10) assert(html.includes('Build it in Circuit Toy'),'missing lab');
        const hosts=Array.from(html.matchAll(/<div id="(picture-\d+)"/g),m=>m[1]);
        assert(hosts.length>=(n<11?3:2),'missing stages');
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
        case 1: assert.match(text('status'),/slow/i); set('i2c-rpu',.5); assert.match(text('status'),/sink/i); break;
        case 2: set('spi-zdrv',50);close(number(text('spi-over')),0,.01,'match');break;
        case 3: set('mismatch',2);close(number(text('residue')),20,.01,'coupling');assert.match(html,/m20l03-rs485/);break;
        case 4: set('gain',40);assert.match(text('window'),/clip/i);assert.match(html,/m20l04-verified-practice/);break;
        case 5: set('bias',680);assert(number(text('idle'))>200);set('rs485-nodes',64);assert.match(text('budget'),/over/i);break;
        case 6: set('bus-length',150);set('can-speed',1000);assert.match(text('status'),/late/i);break;
        case 7: set('split',50);close(number(text('far')),number(text('whole'))/2,.01,'split');break;
        case 8: set('spi-clock',50);set('co',20);assert.match(text('limit'),/fail/i);break;
        case 9: set('rt',80);assert.match(text('match'),/reflect/i);break;
        case 10: set('dbg-issue','scl');assert.match(text('action'),/reset/i);break;
        case 11: set('enable',1);assert.match(text('state'),/overlap/i);break;
        case 12: set('low',66);close(number(text('voltage')),2.475,.001,'plateau');break;
        case 13: set('path',80);assert.match(text('regime'),/over/i);break;
        }
        figures+=common(L,hosts);
    } catch(e) {errors.push('20-'+n+' '+e.message.slice(0,480));}
}
if(errors.length) throw Error(errors.join('\n'));
console.log('Module 20 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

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
// Lessons 12 and 13 show pictures of LTspice runs. Read the axes and curves back from each finished picture:
// a tick is a lone number, and the ticks of a plot come before its curves.
function readPicture(name) {
    const svg=fs.readFileSync('assets/figures/protocol/'+name+'.svg','utf8'), plots=[];
    let now=null;
    for(const [tag,body] of svg.matchAll(/<(?:text|path)\b[^>]*(?:\/>|>([^<]*)<\/text>)/g)){
        const at=k=>Number((tag.match(new RegExp('\\s'+k+'="([-\\d.]+)"'))||[])[1]);
        if(tag.startsWith('<text')){
            if(!/^−?[\d.]+$/.test(body))continue;
            if(!now||now.curves.length)plots.push(now={x:[],y:[],curves:[],colors:[]});
            const value=Number(body.replace('−','-'));
            if(/text-anchor="end"/.test(tag))now.y.push([at('y')-4.5,value]);else now.x.push([at('x'),value]);
        }else{now.curves.push([.../\sd="([^"]*)"/.exec(tag)[1].matchAll(/([-\d.]+) ([-\d.]+)(?= L|$)/g)].map(m=>[+m[1],+m[2]]));now.colors.push(/stroke="(#\w+)"/.exec(tag)[1]);}
    }
    // The key: a short line in the color of a curve, and its name beside it.
    plots.key=Object.fromEntries([...svg.matchAll(/<line x1="16"[^>]*stroke="(#\w+)"[^>]*\/>\s*<text[^>]*>([^<]*)<\/text>/g)].map(m=>[m[1],m[2]]));
    return plots;
}
/** Each point of the data lies on its curve within half a pixel, and each corner of the curve lies on the data. */
function drawnFrom(name,plot,curve,columns,from,to) {
    const picture=readPicture(name), {x,y,curves,colors}=picture[plot], place=(ticks,v)=>{const [a,u]=ticks[0],[b,w]=ticks.at(-1);return a+(b-a)*(v-u)/(w-u);};
    const [file,column,time,by]=columns, raw=fs.readFileSync('docs/data/protocol/protocol-'+file+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number));
    const want=raw.map(r=>[r[0]*time,r[column]*by]).filter(p=>p[0]>=from&&p[0]<=to).map(p=>[place(x,p[0]),place(y,p[1])]), got=curves[curve];
    assert(want.length>300&&got.length>1,name+': curve '+curve+' is empty');
    const called=NAMES[file]||NAMES[file+' '+column];assert(called,'no name for '+file+' '+column);assert.strictEqual(picture.key[colors[curve]],called,name+': the name of curve '+curve+' in the key');
    const gap=(p,a,b)=>{const [dx,dy]=[b[0]-a[0],b[1]-a[1]],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
    const off=(points,line)=>{let worst=0;for(const p of points){let best=Infinity;for(let i=1;i<line.length&&best>.05;i++)if(line[i][0]>=p[0]-1&&line[i-1][0]<=p[0]+1)best=Math.min(best,gap(p,line[i-1],line[i]));worst=Math.max(worst,best);}return worst;};
    assert(off(want,got)<.5&&off(got,want)<.5,name+': curve '+curve+' leaves the data by '+off(want,got).toFixed(2)+' and '+off(got,want).toFixed(2)+' px');
    return want.length;
}
const NAMES={balanced:'A drives HIGH, B drives LOW, 22 Ω each',unequal:'The same, but B has 66 Ω','open-drain':'Open drain with a pullup','wrong-push-pull':'Fault: a third output drives HIGH',
    'released 1':'1 TΩ to ground','released 2':'100 kΩ to ground','released 3':'10 kΩ to ground','ringing 2':'The source falls in 2 ns','ringing 1':'Pin with 20 Ω in the path',damped:'Pin with 63.25 Ω in the path',
    'reference 1':'Pin against its own ground','reference 2':'Ground clip of the probe','reference 3':'What the scope shows'};
const pictures={
    12:[...[0,1].flatMap(p=>['balanced','unequal'].map((f,i)=>['contention',p,i,[f,p+1,1e6,p?1e3:1],0,10])),
        ...[0,1].flatMap(p=>['open-drain','wrong-push-pull'].map((f,i)=>['open-drain',p,i,[f,p+1,1e6,p?-1e3:1],0,10])),
        ...[1,2,3].map(c=>['released',0,c-1,['released',c,1e6,1],0,30])],
    13:[['undershoot',0,0,['ringing',2,1e9,1],40,120],['undershoot',0,1,['ringing',1,1e9,1],40,120],['undershoot',0,2,['damped',1,1e9,1],40,120],
        ...[2,1,3].map((c,i)=>['reference',0,i,['reference',c,1e9,1],40,120])]
};
/** A value of a run at a time, for the numbers in the text. */
const during=(file,column,t)=>{const rows=fs.readFileSync('docs/data/protocol/protocol-'+file+'.csv','utf8').trim().split(/\r?\n/).slice(1).map(l=>l.split(',').map(Number));
    return t==='least'?Math.min(...rows.map(r=>r[column])):rows.reduce((a,b)=>Math.abs(b[0]-t)<Math.abs(a[0]-t)?b:a)[column];};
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
            assert(!/const data=\{/.test(html),'a stored copy of the curves is back');
            const names=[...new Set(pictures[n].map(p=>p[0]))];
            for(const name of names)assert(html.includes('<img class="result-chart" src="assets/figures/protocol/'+name+'.svg"'),name+' is not on the page');
            for(const name of names)assert.strictEqual(readPicture(name).reduce((sum,p)=>sum+p.curves.length,0),pictures[n].filter(p=>p[0]===name).length,name+': a curve without a check');
            for(const p of pictures[n])assert(drawnFrom(...p)>300);
            // Every number stands in its own sentence. A right copy elsewhere on the page does not count.
            const milli=x=>Math.abs(x*1e3), ideal=3.3*Math.exp(-Math.PI*.316/Math.sqrt(1-.316**2)), least=during('ringing',1,'least').toFixed(3).replace('-','−')+' V';
            const says=n===12?['the bus settles near '+ +during('balanced',1,4e-6).toFixed(3)+' V, and output A delivers '+milli(during('balanced',2,4e-6)).toFixed(2)+' mA.',
                'the level rises to '+during('unequal',1,4e-6).toFixed(3)+' V and the current falls to '+milli(during('unequal',2,4e-6)).toFixed(2)+' mA.','A receiver may read '+during('unequal',1,4e-6).toFixed(3)+' V as a valid HIGH',
                'one LOW output leaves '+milli(during('open-drain',1,3e-6)).toFixed(1)+' mV on the bus and two leave '+milli(during('open-drain',1,5e-6)).toFixed(1)+' mV.','The supply delivers about '+milli(during('open-drain',2,5e-6)).toFixed(1)+' mA, set by the pullup',
                'The bus then stays at '+during('wrong-push-pull',1,3e-6).toFixed(3)+' V with one LOW output and at '+during('wrong-push-pull',1,5e-6).toFixed(3)+' V with two, and the supply delivers up to '+milli(during('wrong-push-pull',2,5e-6)).toFixed(0)+' mA',
                'After that time '+(during('released',2,12.005e-6)/3.3*100).toFixed(0)+'% of the voltage is left, the '+during('released',2,12.005e-6).toFixed(2)+' V at the dot']
                :['stored energy takes the pin to '+least,'With 20 Ω the pin reaches '+least,'≈ '+ideal.toFixed(3)+' V. With a fall time of 2 ns the simulation gives '+least.slice(1)+'. That is about '+Math.round((1-parseFloat(least.slice(1))/ideal)*100)+'% less','An unclamped '+least+' demonstration'];
            const words=html.replace(/<[^>]*>/g,'').replace(/&nbsp;|\u00a0/g,' ').replace(/\s+/g,' ');
            for(const s of says)assert(words.includes(s),'the page does not say '+s);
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

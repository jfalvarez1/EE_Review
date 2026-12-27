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

// A plain paragraph can pass layout checks even when the math was never typeset.
const tuned = fs.readFileSync('lessons/module-21/lesson-17.html', 'utf8');
const paragraphs = Array.from(tuned.matchAll(/<p\b([^>]*)>([\s\S]*?)<\/p>/gi));
assert(!paragraphs.some(([,attrs,body]) => /\bmono\b/.test(attrs) && /[=√∥]/.test(body)),
    '21-17: use display math for equations, not a monospace paragraph');
const displays = Array.from(tuned.matchAll(/\\\[([\s\S]*?)\\\]/g), m => m[1].replace(/\s+|\\[,!]/g, ''));
assert(displays.length >= 20, '21-17: missing a displayed equation');
for (const equation of [
    'f_c=\\frac{1}{2\\pi(R_D\\parallel r_o\\parallel R_L)C}',
    'f_0=\\frac{1}{2\\pi\\sqrt{LC}}'
]) assert(displays.some(d => d.includes(equation.replace(/ /g, ''))), '21-17: missing typeset formula ' + equation);

/* Open a lesson: run its scripts and keep every picture it draws. */
function open(n) {
    const rel = `lessons/module-21/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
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

// Measure the actual two plotted intersections, using the divider response
// at each frequency instead of the closed form used by the implementation.
{
    const stage = open(17), id = 'study-21-17-bank-';
    const center = 1e-3 / (2 * Math.PI * Math.sqrt(10e-6 * 160e-12));
    let fixed;
    for (let n = 1; n <= 4; ++n) {
        stage.set(id+'a', n);
        for (let q = 8; q <= 25; ++q) {
            stage.set(id+'b', q);
            const svg = stage.inner(id+'view');
            const curves = svg.match(/<polyline\b[^>]*>/g), dots = svg.match(/<circle\b[^>]*>/g);
            assert.strictEqual(curves.length, 2);
            assert.strictEqual(dots.length, 2);
            if (!fixed) fixed = curves[0];
            assert.strictEqual(curves[0], fixed, '21-17: moving single stage reference');
            const edges = dots.map(dot => center - 400 + 800 * (+attr(dot,'cx')-46) / 294);
            const gain = f => (1 + (q * (f/center - center/f)) ** 2) ** (-n/2);
            for (const f of edges) close(gain(f), Math.SQRT1_2, 1e-8, '21-17: incorrect half power edge');
            const width = edges[1] - edges[0], result = stage.text(id+'result');
            close(number(result.split('Combined ')[1]), width, .051, '21-17: combined bandwidth');
            assert.strictEqual(result.includes('Meets width target'), width >= 180);
            const points = attr(curves[1], 'points').split(' ').map(p => p.split(',').map(Number));
            for (const [x,y] of points) {
                const f = center - 400 + 800 * (x - 46) / 294;
                close((169 - y)*1.1/152, gain(f), 1e-8, '21-17: normalized cascade trace');
            }
        }
    }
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
// Solve the actual build tables, including the loading at both ends.
function ac(L,hz) {
    const row=require('child_process').execFileSync(process.execPath,
        [path.join(ROOT,'tools/solve-ac.js'),L.rel,'--at',String(hz),'--json'],{encoding:'utf8'});
    assert(row.trim(),L.rel+' has no usable AC stimulus');
    return JSON.parse(row).nodes;
}
// Independent points on each transfer, including signed dB readings.
function predictions(n,v) {
    const pi=Math.PI, power=d=>10**(d/10), log=x=>10*Math.log10(x);
    switch(n) {
    case 1: {
        const a=v('match-rs'),b=v('match-rl'),x=v('smith-x'),r=v('smith-r'),z=v('smith-z0');
        return {q:Math.sqrt(Math.max(a/b,b/a)-1), tune:v('match-freq')*v('match-sweep')/100,
            reflected:100*((r-z)**2+x*x)/((r+z)**2+x*x)};
    }
    case 2: {
        const g=v('gamma-mag'), cg=g*Math.cos(v('gamma-ang')*pi/180);
        return { nf:log(power(v('lna-nf'))+(power(v('mixer-nf'))-1)/power(v('lna-gain'))+
                (power(v('if-nf'))-1)/power(v('lna-gain')+v('mixer-gain'))),
            f50:log(power(v('nf-min'))+.08*v('rn')*g*g/(1+2*cg+g*g)),
            ls:v('zin')*v('cgs')/(1000*v('gm')), lt:1e6/((2*pi*v('freq'))**2*v('cgs')) };
    }
    case 3: return {drive:power(v('pin')), idle:10*(v('bias')/100),
        real:50*(1-v('load-mag')**2)/(1+v('load-mag')**2-2*v('load-mag')*Math.cos(v('load-ang')*pi/180)),
        asked:v('p1db')-v('backoff'), phase:v('ampm-coef')*power(-v('backoff')),
        split:power(v('doherty-pin')/2)*(1+v('doherty-ratio')) };
    case 4: return {sum:v('rf-freq')+v('lo-freq'), diff:Math.abs(v('lo-freq')-v('rf-freq')),
        lo:Math.sqrt(1e5*power(v('lo-power'))), rf:Math.sqrt(1e5*power(v('rf-power'))), gm:20*v('bias-curr'),
        residual:(1+power(v('amp-err'))-2*power(v('amp-err')/2)*Math.cos(v('phase-err')*pi/180))/4,
        pairs:v('max-order')*(v('max-order')-1)/2, span:v('rf-end')-v('rf-start'), osc:v('spur-lo')*2};
    case 5: return {
        octave:log(1+4**v('filter-order')), edge:2*v('cutoff-freq'),
        first:Math.sin(pi/(2*v('lc-order')))*1e6/(pi*v('lc-fc')*v('lc-z0')),
        q:v('bp-fc')/v('bp-bw'), poles:2*v('bp-order'),
        width:v('tech-fc')*v('tech-bw')/100, receive:v('tech-pwr')*power(-v('tech-il'))};
    case 6: return { length:299792.458*v('tl-len')/(100*v('tl-f')*Math.sqrt(v('tl-eps'))),
        mag:Math.hypot(v('tl-rl')-v('tl-z0'),v('tl-xl'))/Math.hypot(v('tl-rl')+v('tl-z0'),v('tl-xl')) };
    case 7: {
        const a=power(1.8),g=power(v('nf-lnag')),f=a*(power(v('nf-lnanf')/10)+(power(9)-1+(power(5)-1)/power(6))/g);
        const sens=log(1.380649e-20*290*[1000,2e5,5e5,1e6,2e7,16e7][v('nf-bw')]*f)+v('nf-snr');
        return { sensitivity:sens, budget:v('nf-tx')-sens, reduced:10**(-v('nf-extra')/20) };
    }
    case 8: {
        const g=v('lin-lnag'), h=v('lin-mixg');
        const t=power(-v('lin-lnaip'))+power(g-v('lin-mixip'))+power(g+h-v('lin-ifip'));
        return {iip:-log(t),margin:-log(t)-v('lin-pin'), gain:g+h+30};
    }
    case 9: {
        const floor=log(1.380649e-20*290/2)+v('pn-nf')-v('pn-ps');
        const l=floor+log(1+(500*v('pn-f0')/v('pn-q')/v('pn-offset'))**2)+log(1+v('pn-fc')/v('pn-offset'));
        return {floor, density:l, mixed:l+v('pn-blk')};
    }
    case 10: {
        const a=v('ar-frf'),b=a+2*v('ar-fif'),x=power(v('ar-amp')/2);
        if(!v('ar-fif')) return {lo:a};
        return {lo:a+v('ar-fif'), image:b, reject:log(1+((b*b-a*a)/b/v('ar-presel'))**(2*v('ar-order'))),
            leak:(1+x*x-2*x*Math.cos(v('ar-iq')*pi/180))/4};
    }
    case 11: {
        const l=299792.458/v('an-f');
        return {length:l*v('an-len')/100, loss:v('an-loss')/10,
            ka:pi*Math.hypot(v('an-gw'),v('an-gh'))/l, path:20*Math.log10(4000*pi*v('an-d')/l)};
    }
    case 12: return { peak:v('pa-psat')/power(v('pa-dpd')), avg:v('pa-psat')/power(v('pa-papr')+v('pa-dpd')),
        tracking:pi/4*v('pa-mod'), mean:v('pa-high')/100+(1-v('pa-high')/100)/4 };
    }
}
const answers=[[],
    [Math.sqrt(3),50*Math.sqrt(3)*1e9/(2*Math.PI*915e6),100*(1.5/3.5)**2,Math.sqrt(50*150)],
    [10*Math.log10(10**.1+(10**.8-1)/100+(10**.5-1)/10**1.4),50*200/50/1000,50*(1-.25)/(1.25-Math.SQRT1_2)],
    [100*Math.PI/4,100*(8-.1)/16,10**(6/10),Math.sqrt(2*10*50)],
    [2400-2300,2*2300-2400,20*Math.log10(1/Math.tan(Math.PI/180)),2*50],
    [1e12/(2*Math.PI*1e8*50),1e9*100/(2*Math.PI*1e8),900/50,10*Math.log10(65)],
    [1/3,2,50**2/100,299792458e3/(4*915e6*Math.sqrt(3))],
    [10*Math.log10(1.380649e-23*290*1e3),-174+60+4+10,10*Math.log10(2),290],
    [2*900-901,2*(5+25),3*(-25)-2*5,10*Math.log10(1/(10+10))],
    [1000/(2*100),1e-3*1e12/(2*Math.PI*1e9),-30-130+50,18*18/36+3],
    [915+45,915+2*45,915+45/2,45/.2],
    [299792458e3/(4*2450e6),100*36.5/38.5,1/.5**3+1/.5,20*Math.log10(2)],
    [40*10,100*Math.PI/8,100*Math.PI/4*.88,10*Math.log10(4)]
];
let count=0, figures=0;
const errors=[];
for(let n=1;n<=12;n++) {
    try {
        const L=open(n), {html,set,text}=L, v=id=>Number(L.document.getElementById(id).value);
        // Carry the opening prediction through to the live RF calculator.
        const prediction = [null,
            ['match-rs', 200, 'q', before => Math.sqrt(200/150-1)],
            ['lna-gain', 30, 'nf', before => 10*Math.log10(10**0.1+(10**0.8-1)/1000+(10**0.5-1)/10**2.4)],
            ['pin', 10, 'drive', before => 10],
            ['lo-freq', 2400, 'diff', before => 0],
            ['filter-order', 4, 'octave', before => 10*Math.log10(257)],
            ['tl-f', 1200, 'wave', before => 299792458e3/(1200e6*Math.sqrt(3))],
            ['nf-bw', 2, 'thermal', before => 10*Math.log10(1.380649e-23*290*5e8)],
            ['lin-pin', -35, 'im3', before => before-15],
            ['pn-q', 24, 'knee', before => 2400/48],
            ['ar-side', "low", 'image', before => 825],
            ['an-f', 915, 'length', before => 299792458e3/(4*915e6)],
            ['pa-papr', 10, 'avg', before => 100*10**(-13/10)]
        ][n];
        const [input, next, reading, expected] = prediction;
        assert(/<p><strong>Predict first\.<\/strong>[^<]+<\/p>\s*<div class="controls">/.test(html), 'missing prediction before controls');
        assert(/<details class="qa"><summary>Check your prediction<\/summary>/.test(html), 'missing answer reveal');
        if (n === 6) assert(/id="tl-len"[^>]+step="0\.5"/.test(html), 'half percent step for the eighth wave');
        const trial = open(n), baseline = number(trial.text(reading));
        trial.set(input, next);
        close(number(trial.text(reading)), expected(baseline), 0.011, 'prediction ' + input);
        assert(/<h2>[^<]+<\/h2>\s*<div id="picture-1"/.test(html),'missing opening picture');
        assert(/ComponentModels\.diagram\(\{/.test(html),'missing literal circuit');
        assert(html.includes("lessonKey: 'm21l"+n+"'"),'checklist belongs to a different lesson');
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
                    close(number(text(name)),target,Math.max(1e-8,Math.abs(target)*1e-6),id+' '+key+' → '+name);
            }
        }
        const keys=[...html.matchAll(/expected: (-?[\d.]+), tolerance: ([\d.]+)/g)];
        assert.strictEqual(keys.length,answers[n].length,'exercise count');
        keys.forEach(([,key,tol],j)=>{
            assert(+tol>0 && +tol<=0.02*Math.abs(answers[n][j]),'quiz tolerance');
            close(+key,answers[n][j],+tol,'exercise '+(j+1));
        });
        if(n===1){
            assert.match(html,/Check for \|Γ\| near 0\.046/);
            const node=ac(L,433e6).input;
            // With a 1 V Thevenin generator and matched source, Γ = 2Vin − 1.
            const angle=node.phase*Math.PI/180;
            close(Math.hypot(2*node.mag*Math.cos(angle)-1,2*node.mag*Math.sin(angle)),.046,.001,'rounded reflection');
            set('match-rs',150);assert.match(text('network'),/bypass/i);
            set('match-rs',200);assert.match(text('network'),/source/i);
            set('match-type','highpass');assert.match(text('network'),/series C/i);
        }
        if(n===2){
            close(ac(L,1e9/(2*Math.PI*Math.sqrt(1000))).test.mag,Math.sqrt(1000)/50,.0001,'series LC');
            set('gm',20);set('cgs',500);set('freq',6);set('zin',100);assert.match(text('lg'),/infeasible/i);
        }
        if(n===3) {
            close(ac(L,1e6).out.mag**2/(2*50),1,1e-6,'sine watts');
            set('pa-class','B');close(number(text('eff')),25*Math.PI,.0001,'class B efficiency');
            set('load-mag',0);close(number(text('real')),50,.001,'matched load');
        }
        if(n===4) {
            close(ac(L,1e6).rf.mag,.01,1e-6,'terminated input');
            assert.match(text('irr'),/ideal/i);
            set('max-order',3);assert.match(text('hits'),/excluded/i);
            set('max-order',4);assert.match(text('hits'),/2×2 outside/i);
            set('rf-end',1200);assert.match(text('hits'),/1150 MHz/);
            set('rf-end',1300);assert.match(text('hits'),/1150 and 1250 MHz/);
            set('rf-start',1500);assert.match(text('sweep'),/reverse/i);
            set('rf-power',-10);assert.match(text('small'),/outside/i);
        }
        if(n===5) {
            for (const multiple of [1,2])
                close(ac(L,multiple*100e6).node2.mag,.5/Math.sqrt(1+multiple**6),.0001,'loaded response');
            set('filter-type','chebyshev');close(number(text('corner')),-.5,.00001,'ripple edge');
            set('filter-type','bessel');close(number(text('corner')),-10*Math.log10(2),.0001,'Bessel corner');
        }
        if(n===6) {
            close(ac(L,1e6).n0.mag,2/3,.0001,'electrically short ladder');
            close(ac(L,862e6).n0.mag,number(text('ladder')),0.0001,'finite cell quarter wave');
            close(number(text('real')),25,.00001,'quarter wave input');
            set('tl-rl',50);assert.match(text('rl'),/perfect/i);
        }
        if(n===7) {
            const base=number(text('sensitivity'));
            const range=number(text('distance'));
            close(number(text('adjusted')),range*10**(-6/20),.002,'loss to distance');
            set('nf-extra',0);close(number(text('adjusted')),range,.0001,'same link at zero loss');
            set('nf-order','long-cable');close(number(text('sensitivity')),base+3,.001,'extra loss');
            set('nf-order','no-lna');const fixed=text('sensitivity');set('nf-lnag',30);assert.equal(text('sensitivity'),fixed);
            set('nf-bw',5);set('nf-snr',30);set('nf-extra',20);set('nf-tx',-20);
            assert.match(text('adjusted'),/withheld/i);
        }
        if(n===8) {
            const base=number(text('im3'));
            set('lin-pin',-35);close(number(text('im3')),base-15,.02,'IM3 slope');
            set('lin-pin',0);assert.match(text('im3'),/withheld/i);
        }
        if(n===9) {
            // Log-spaced midpoints, independent of the closed-form integral in the lesson.
            const h=Math.log(100)/4000;
            let area=0;
            for(let j=0;j<4000;j++){
                const x=1e4*Math.exp(h*(j+.5));
                area+=10**(number(text('floor'))/10)*(1+(1e8/x)**2)*(1+1e4/x)*x*h;
            }
            close(number(text('jitter')),Math.sqrt(2*area)*1e12/(2*Math.PI*2.4e9),.0005,'integrated jitter in ps');
            set('pn-f0',10);set('pn-offset',1000);assert.match(text('valid'),/outside/i);
            assert.match(text('jitter'),/withheld/i);
            set('pn-f0',10000);set('pn-q',5);set('pn-ps',-20);set('pn-nf',15);set('pn-fc',1000);
            assert.match(text('jitter'),/withheld/i);
            assert.match(text('mixed'),/withheld/i);
        }
        if(n===10){
            set('ar-fif',0);assert.match(text('status'),/zero/i);
            assert.match(text('image'),/no separate/i);assert.match(text('reject'),/no separate/i);
            set('ar-side','low');set('ar-frf',50);set('ar-fif',100);assert.match(text('status'),/invalid/i);
            set('ar-frf',150);close(number(text('image')),50,.001,'positive sum partner');
            assert.match(text('status'),/sum/i);
        }
        if(n===11){
            set('an-len',20);assert.match(text('eff'),/withheld/i);
            set('an-f',100);set('an-d',1);assert.match(text('path'),/withheld/i);
            set('an-f',6000);set('an-gw',120);assert.match(text('bound'),/outside/i);
        }
        if(n===12) {
            set('pa-high',50);close(number(text('averageB')),25*Math.PI*.625/.75,.001,'ratio of averages');
            set('pa-papr',0);set('pa-dpd',0);close(number(text('doherty')),25*Math.PI,.0001,'saturation');
            set('pa-papr',6.020599913);close(number(text('doherty')),25*Math.PI,.0001,'half voltage');
        }
        figures+=common(L,hosts);
    } catch(e) { errors.push('21-'+n+' '+e.message.slice(0,675)); }
}
if(errors.length) throw Error(errors.join('\n'));
assert.strictEqual(count,95);
console.log('Module 21 passed: '+count+' ranges, '+answers.flat().length+' independent quiz answers and '+figures+' drawings.');

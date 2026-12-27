'use strict';
const assert=require('assert'),fs=require('fs'),vm=require('vm');
const {createLessonContext}=require('./validate-schematics');
const {issues}=require('./test-diagram-geometry');
const {faults}=require('./test-grid-figures');
const {context}=createLessonContext('');
vm.runInContext(fs.readFileSync('assets/component-models.js','utf8'),context);
const styles=fs.readFileSync('assets/styles.css','utf8');
assert(/\.response-pair \.lab-drawing \.schematic-scroll\s*\{[^}]*width:\s*100%/.test(styles),
    'Let lab schematics use their column instead of shrinking to the 300px SVG default');
const api=context.ResponseLabs;
assert(api && api.pages.size>=200,'Missing paired circuit labs');
const routes=new Set();
for(const [id,key] of api.pages){
    const [m,l]=id.split('-');
    assert(m!=='1' && fs.existsSync('lessons/module-'+m.padStart(2,'0')+'/lesson-'+l.padStart(2,'0')+'.html'),id);
    routes.add(key);
}
const errors=[];
let trials=0;
for(const key of routes){
    const m=api.examples[key], [x,y]=m.inputs;
    let spec;
    const orig=context.ComponentModels.diagram;
    context.ComponentModels.diagram=s=>{spec=s;return orig(s)};
    const svg=api.circuit(key);
    context.ComponentModels.diagram=orig;
    const f=spec?issues({spec,svg}).map(p=>p.type+' '+p.message):faults(svg);
    if(f.length)errors.push([key,f]);
    for(const a of [x[1],x[4],x[2]])for(const b of [y[1],y[4],y[2]]){
        const out=api.trace(key,a,b);
        assert(out.svg.includes('data-mark="output"') && !/NaN|undefined|Infinity/.test(out.svg+out.readout),key);
        assert(out.output.length>=40 && out.output.every(Number.isFinite),key);
        const bad=faults(out.svg);
        if(bad.length)errors.push([key,a,b,bad]);
        trials++;
    }
    const base=api.trace(key,x[4],y[4]);
    for(const other of [api.trace(key,x[1],y[4]),api.trace(key,x[2],y[4]),api.trace(key,x[4],y[1]),api.trace(key,x[4],y[2])])
        if(other.svg===base.svg && other.readout===base.readout)errors.push([key,'unchanged']);
}
assert.deepStrictEqual(errors,[]);
// Compare actual drawing coordinates. A change to axis text alone fails.
function pathFor(svg,mark){
    const path=svg.match(/<path [^>]+>/g).find(p=>p.includes('data-mark="'+mark+'"'));
    assert(path,mark+' missing from waveform');
    return path.match(/ d="([^"]+)"/)[1];
}
for(const key of routes){
    const [x,y]=api.examples[key].inputs;
    const start=api.trace(key,x[4],y[4]).svg;
    assert(!start.includes('data-mark="reference-'),key+' redundant starting trace');
    for(const field of [0,1]){
        const range=field?y:x;
        const changed=[range[1],(range[1]+range[2])/2,range[2]].map(v=>
            api.trace(key,field?x[4]:v,field?v:y[4]).svg);
        assert(changed.some(svg=>pathFor(svg,'output')!==pathFor(start,'output')),key+' control '+field+' changes only labels');
        assert(changed.some(svg=>svg.includes('data-mark="reference-output"')),key+' needs a visible comparison');
    }
}
for(const [key,a,b] of [['gain',3,0.2],['sense',10,10],['lp',2,8],['pwm',400,2]]){
    const base=api.trace(key,...api.examples[key].inputs.map(x=>x[4])).svg;
    const moved=api.trace(key,a,b).svg;
    assert.equal(pathFor(base,'output'),pathFor(moved,'reference-output'),key+' lost the initial scale');
    assert.notEqual(pathFor(moved,'output'),pathFor(moved,'reference-output'),key+' rescaled the signal away');
}
// Sweep each slider while the other is at its starting value. Compare actual SVG
// heights, since a changing scale can reverse the apparent direction of a change.
function trackHeight(svg,mark){
    const values=pathFor(svg,mark).match(/-?[\d.]+/g).map(Number).filter((n,i)=>i%2);
    return Math.max(...values)-Math.min(...values);
}
let settings=0;
for(const key of routes){
    const {inputs}=api.examples[key];
    const split=['ce','cs','cb','cg','diff'].includes(key);
    const base=inputs.map(x=>x[4]);
    const initial=api.trace(key,...base,split);
    for(const [i,[name,min,max,step]] of inputs.entries()){
        let prior;
        for(let n=0;n<=Math.round((max-min)/step);n++){
            const args=base.slice();
            args[i]=Number((min+n*step).toFixed(8));
            const result=api.trace(key,...args,split);
            const where=key+' '+name+' at '+args[i];
            assert.deepStrictEqual(result.bounds,initial.bounds,where+' moved the scale');
            const peak=Math.max(...result.output),trough=Math.min(...result.output);
            const [lo,hi]=result.bounds[1];
            assert(peak<=hi+1e-8&&trough>=lo-1e-8,where+' clipped');
            const pp=peak-trough,h=trackHeight(result.svg,'output');
            if(prior)assert((pp-prior.pp)*(h-prior.h)>=-1e-5,where+' reversed the apparent amplitude');
            if(result.svg.includes('data-mark="reference-output"'))
                assert.equal(pathFor(result.svg,'reference-output'),pathFor(initial.svg,'output'),where+' moved the starting trace');
            prior={pp,h};settings++;
        }
    }
}
for(const [key,a,b] of [['tia',16,24],['ring',14,50]]){
    const result=api.trace(key,a,b);
    const peak=Math.max(...result.output);
    if(key==='tia'){
        assert.equal(result.output[50],-384);
        assert(Math.abs(peak-384)<1e-8);
        assert(Math.abs(trackHeight(result.svg,'output')/trackHeight(api.trace(key,8,24).svg,'output')-2)<.01);
    }else{
        const decay=14/(2*100e-6),wd=Math.sqrt(1/(100e-6*50e-9)-decay**2);
        assert(Math.abs(peak-(1+Math.exp(-Math.PI*decay/wd)))<.003);
        assert.deepEqual([...result.bounds[1]],[0,2]);
        assert(result.svg.includes('>1</text>')&&result.readout.includes('60.78%'));
    }
}
console.log(settings+' signal settings held their scale and starting trace');
const near=(a,b,e=1e-5)=>assert(Math.abs(a-b)<e,a+' vs '+b);
const peak=(...args)=>Math.max(...api.trace(...args).output);
near(peak('gain',2,0.5),1);
near(peak('invert',2,0.5),1);
near(peak('gain',10,1),5);
near(peak('tia',10,10),100);
near(peak('divider',1,1),0.5);
near(peak('ce',10,2),20);
near(peak('quant',4,8),15/16);
const at=(key,a,b,i)=>api.trace(key,a,b).output[i];
near(at('edge',100,100,80),3.3*(1-1/Math.E));
near(at('rise',2,5,80),0.63212051);
near(at('decay',2,5,40),5/Math.E);
near(at('pull',5,200,140),3.3*(1-1/Math.E));
// On the initial 0.5 ms window a 1 kHz quarter-cycle ends at sample 200.
near(at('lp',1,1,200),0.5);
near(at('lp',1,1,50),Math.SQRT1_2*Math.sin(Math.PI/8-Math.PI/4));
near(at('lp',4,4,50),0.5);
near(at('pwm',200,1,199),3.3);
near(at('pwm',200,1,200),0);
near(at('hp',1,1,0),0.5);
near(peak('diode',2,0.6),1.4);
near(at('peak',2,0.6,350),1.4);
near(at('hold',4,1,74),1);
near(at('compare',0.4,3.3,50),3.3);
near(at('compare',0.4,3.3,150),0);
near(at('sw',100,50,10),5/11);
near(at('bjt',10,50,10),0.2);
near(at('pwm',500,5,99),3.3);
near(at('pwm',500,5,100),0);
near(peak('led',300,50),10);
near(peak('mirror',98,2),1.96);
near(peak('bridge',3,1),3*1000*(101/201-0.5));
near(peak('diff',52,1),500*(Math.exp(2)-1)/(Math.exp(2)+1));
near(peak('delay',150,50),0.5);
near(peak('window',0.5,2.5),3.3);
near(peak('band',10,40),1250);
near(peak('sense',20,50),1000);
near(at('droop',80,20,400),-40);
near(peak('clip',2,0.6),0.6);
near(peak('pair',2,0.65),1.35);
near(at('log',10,10,0),-26*Math.log(1 + 1/(10e3*10e-12)));
for(const key of ['ce','cs'])near(at(key,10,2,50),-20);
for(const key of ['cb','cg'])near(at(key,10,2,50),20);
for(const key of ['follower','mf'])near(at(key,10,2,50),200/21);
near(at('ring',40,250,400),1-(1+10.8)*Math.exp(-10.8));
assert(fs.readFileSync('assets/curriculum.js','utf8').includes('ResponseLabs.mount('));
// A bipolar stage runs from VCC and a MOSFET stage from VDD.
for(const key of routes){
    let spec;
    const orig=context.ComponentModels.diagram;
    context.ComponentModels.diagram=s=>{spec=s;return orig(s)};
    api.circuit(key);
    context.ComponentModels.diagram=orig;
    if(!spec)continue;
    const kinds=spec.parts.map(p=>p.key), names=spec.parts.map(p=>p.label);
    const bipolar=kinds.some(k=>/^(npn|pnp)$/.test(k)), mos=kinds.some(k=>/^(nmos|pmos)/.test(k));
    if(bipolar && !mos)assert(!names.includes('VDD'),key+' names a bipolar supply VDD');
    if(mos && !bipolar)assert(!names.includes('VCC'),key+' names a MOSFET supply VCC');
}
// The lab follows the first card, or the card a lesson marks. Lesson 06-01 marks the one that explains gm.
for(const marked of [false,true]){
    const order=[];
    const card=name=>({after:()=>order.push(name)});
    const page={querySelector:s=>s===':scope > .card[data-lab-after]'?(marked?card('marked'):null):s===':scope > .card'?card('first'):null,
        appendChild:()=>order.push('end')};
    const host={querySelector:s=>s==='.lesson-content'?page:null};
    try{api.mount(host,6,1);}catch(error){if(!order.length)throw error;}
    assert.deepStrictEqual(order,[marked?'marked':'first']);
}
const mosfet=fs.readFileSync('lessons/module-06/lesson-01.html','utf8');
assert(/<div class="card" data-lab-after>\s*<h3>Transconductance<\/h3>/.test(mosfet),'06-01 should place the gm lab after the card that explains gm');
assert(/<div class="card" data-lab-after>\s*<h3>Transconductance \(gm\)<\/h3>/.test(fs.readFileSync('lessons/module-05/lesson-01.html','utf8')),'05-01 should place the gm lab after the card that explains gm');
console.log('PASS - '+api.pages.size+' routes, '+routes.size+' circuit labs and '+trials+' control combinations.');

'use strict';

const fs = require('fs');
const path = require('path');
const assert = require('assert');
const lesson = n => fs.readFileSync(path.join(__dirname,'../lessons/module-06/lesson-'+String(n).padStart(2,'0')+'.html'), 'utf8');
const figures = n => [...lesson(n).matchAll(/ComponentModels\.diagram\((\{[\s\S]+?\n +\})\);/g)]
    .map(m => require('vm').runInNewContext('('+m[1]+')', {}, {timeout:1000}));
const get = (n,title) => {
    const d = figures(n).find(spec => spec.title.includes(title));
    assert(d,'missing '+title);
    return d;
};
const has = (d, coords) => assert(d.wires.some(w=>JSON.stringify(w)===JSON.stringify(coords)), d.title+' missing path '+JSON.stringify(coords));
for (const kind of ['N','P']) {
    const fet = get(1, kind+'-channel MOSFET');
    assert.equal(fet.parts[0].key,kind.toLowerCase()+'mos');
    assert.equal(fet.parts.find(p=>p.y===35).label,kind==='N'?'Drain':'Source');
    const body = get(23,kind+'-channel body diode');
    assert.equal(body.parts.find(p=>p.key==='diode').rotate,270);
    assert.equal(body.parts.find(p=>p.y===34&&p.key==='port').label,kind==='N'?'D':'S');
    has(body,[[115,62],[115,34],[202,34],[202,72]]);
    has(body,[[115,132],[115,160],[202,160],[202,122]]);
}
const cg = get(5,'Common-gate amplifier');
has(cg,[[217,35],[217,64]]);
has(cg,[[217,114],[217,128],[267,128]]);
assert(cg.dots.some(([x,y])=>x===112&&y===163));
assert(cg.dots.some(([x,y])=>x===217&&y===299));
assert(!cg.wires.some(w=>w.some(([x,y])=>x===217&&y>64&&y<114)));
for (const id of ['soa-limits','soa-die','soa-ramp']) assert(lesson(16).includes("getElementById('"+id+"')"));
assert(lesson(16).includes('thermal model alone'));

{
    const src=lesson(23);
    assert(!/<canvas\b/.test(src), 'Replace the gate box and both bitmap plots');
    const ui=require('./test-diagram-geometry').render('lessons/module-06/lesson-23.html',undefined,true);
    const el=id=>ui.document.getElementById('app-'+id);
    const change=(id,value)=>{const node=el(id);node.value=String(value);
        node._listeners.get(id==='config'?'change':'input').forEach(fn=>fn());
    };
    const path=mark=>el('canvas').innerHTML.match(new RegExp('<path d="([^"]+)"[^>]*data-mark="'+mark+'"'))?.[1];
    for(const mode of ['lowside','highside-p','highside-n']){
        change('config',mode);
        assert(el('canvas').innerHTML.includes(ui.document.getElementById(mode+'-schematic').innerHTML));
        const low=mode==='lowside',p=mode==='highside-p';
        for(const v of [5,12,26,48])for(const i of [.1,2,5,10]){
            change('vdd',v);change('iload',i);
            const drop=i/50,vo=low?drop:v-drop;
            const vs=p?v:low?0:vo;
            assert.equal(el('vdd-val').textContent,v+' V');
            assert.equal(el('iload-val').textContent,i.toFixed(1)+' A');
            assert.equal(parseFloat(el('vgs').textContent),p?-5:5);
            assert.equal(parseFloat(el('gate').textContent),+(vs+(p?-5:5)).toFixed(3));
            assert.equal(parseFloat(el('loss').textContent),+(i*i*10).toFixed(1));
            assert(el('canvas').innerHTML.includes(vo.toFixed(3)+' V'));
            for(const [name,high,on,off] of [['input',48,vo,low?v:0],['output',10,i,0]]){
                const d=path(name);
                assert(d);
                const ys=[...d.matchAll(/[ML] [\d.]+ ([\d.]+)/g)].map(m=>Number(m[1]));
                const top=name==='input'?38:162;
                const expected=[off,off,on,on,off,off].map(y=>top+70*(1-y/high));
                assert.equal(ys.length,6);
                assert(ys.every((y,j)=>Math.abs(y-expected[j])<0.011));
            }
            assert.equal(!!path('reference-output'),i!==2);
            assert.equal(!!path('reference-input'),v!==12||i!==2);
        }
    }
    const plot=id=>ui.document.getElementById(id+'-canvas').innerHTML;
    assert.match(plot('tgate-ron'),/data-mark="trace-2"/);
    assert.match(plot('reverse-recovery'),/20 nC/);
    assert.doesNotMatch(src,/gate to GND = ON|gate to ground turns ON|Flat R<sub>ON/);
}

const pass = get(23,'CMOS transmission gate');
has(pass,[[121,104],[84,104],[84,200],[121,200]]);
has(pass,[[191,104],[228,104],[228,200],[191,200]]);
assert.equal(get(23,'High-side P').parts.find(p=>p.key==='pmos').rotate,180);
assert(lesson(23).includes('gate must be at 14 V'));
assert(!/500ns|Every MOSFET has/.test(lesson(23)));
// Both legacy renderers use this geometry. The arrow marks the bulk,
// so its direction must reverse with both channel type and mirroring.
const svgSource=fs.readFileSync(path.join(__dirname,'../assets/schematic-svg.js'),'utf8');
const geom=svgSource.match(/function enhancementFet\([\s\S]*?\n\}/);
assert(geom,'shared MOSFET geometry');
const makeFet=require('vm').runInNewContext('('+geom[0]+')');
for(const compact of [true,false]) for(const p of [true,false]) for(const d of [1,-1]) {
    const rail=d*(compact?15:20),end=compact?25:30;
    const shape=makeFet(0,0,d,p,compact);
    const hasLine=a=>shape.lines.some(b=>String(a)===String(b));
    assert(hasLine([-20*d,0,-10*d,0]),'gate pin');
    for(const y of [-1,1])assert(hasLine([rail,12*y,rail,end*y]),'external pins unchanged');
    assert(hasLine([rail,0,rail,p?-12:12]),'body tied to source');
    const bulk=makeFet(0,0,d,p,compact,true);
    assert(!bulk.lines.some(([x,y,end])=>x===rail && y===0 && end===rail),'independent body pin');
    const [tip,,base]=shape.arrow.match(/-?\d+/g).map(Number);
    assert.equal(Math.sign(tip-base),p?d:-d,'bulk arrow from P to N');
}
for (const n of [18,19]) assert(!lesson(n).includes('<svg '),'replace legacy MOSFET drawings');
assert(lesson(18).includes('same net') && !/Connect to ground planes/.test(lesson(18)));
assert(lesson(19).includes('source return') && lesson(19).includes('AD.parallelPair()'));
assert(lesson(7).includes('separateBody: true') && lesson(7).includes('[bodyX, gndY]'));
assert(!lesson(8).includes('CS (bypass)'));
const kit=fs.readFileSync(path.join(__dirname,'../assets/practical-schematics.js'),'utf8');
const pair=kit.match(/AD\.parallelPair = function \(\) \{[\s\S]*?\n\};/);
const context={AD:{},ComponentModels:{diagram:s=>s}};
require('vm').runInNewContext(pair[0],context);
const branches=context.AD.parallelPair();
assert.equal(branches.parts.filter(p=>p.key==='nmos').length,2);
assert.equal(branches.parts.filter(p=>p.key==='resistor').length,3);
has(branches,[[264,30],[264,39]]);
has(branches,[[264,89],[264,233],[183,233]]);
for(const y of [142,268]) has(branches,[[123,y],[143,y]]);
assert(lesson(18).includes('mosfet-plan.svg') && lesson(18).includes('mosfet-drain.svg'));
{
    const p=require('./test-diagram-geometry').render('lessons/module-06/lesson-24.html',undefined,true);
    const el=id=>p.document.getElementById('sel-'+id);
    const change=(id,v)=>{el(id).value=String(v);el(id)._listeners.get('input').forEach(f=>f());};
    assert(el('trade').innerHTML.includes('300 mΩ'));
    for(const khz of [0,50,200,1000]){
        change('slide',khz);
        assert.equal(Number(el('fsw').value),khz);
        assert.equal(el('ptotal').textContent,(1+.0027*khz).toFixed(2)+' W');
        assert.equal(el('device').textContent,(1+.0024*khz).toFixed(2)+' W');
        assert.equal(el('pgate').textContent,(.30*khz).toFixed(1)+' mW');
        assert.equal((el('bars').innerHTML.match(/data-mark="loss"/g)||[]).length,3);
    }
    change('edge',0);
    assert.equal(el('psw').textContent,'0.0 mW');
    change('fsw',0);change('id',0);
    assert.equal(el('ptotal').textContent,'0.00 W');
    change('rdson',-1);
    assert.equal(el('ptotal').textContent,'—');
}
console.log('PASS - MOSFET pins, common gate, SOA panels, switch references and body diodes.');

// The switch lesson used to assemble diagrams from SVG fragments at runtime.
{
    const all=require('./check-study-figures').studyFigures(6,{11:[1,3,1,1]});
    const circuit=id=>all.get('6-11-'+id).spec;
    const p=circuit('2-3').parts.find(x=>x.key==='pmos');
    assert(p.mirror && p.rotate===180,'PMOS source at the top');
    const boot=circuit('3-1');
    assert(boot.parts.some(x=>x.key==='switch_spdt' && x.mirror));
    assert(boot.parts.some(x=>x.key==='diode' && !x.rotate));
    has(boot,[[215,147],[215,215]]);
    assert.equal(circuit('4-1').parts.find(x=>x.key==='diode').rotate,270);
    assert(!lesson(11).includes('svg.innerHTML = `'));
    const ui=require('./test-diagram-geometry').render('lessons/module-06/lesson-11.html',undefined,true);
    const el=id=>ui.document.getElementById(id);
    const change=(id,v)=>{el(id).value=String(v);el(id)._listeners.get('input').forEach(h=>h())};
    const plot=(id,mark)=>el(id).innerHTML.match(new RegExp('<path d="([^"]+)"[^>]*data-mark="'+mark+'"'))?.[1];
    assert.equal(parseFloat(el('p-cond').textContent),0.25);
    assert.equal(parseFloat(el('tr-est').textContent),15);
    for(const [id,values] of Object.entries({vcc:[5,26,48,12],id:[1,15,30,5],rdson:[5,55,100,20],qg:[5,100,200,30],freq:[10,250,500,100],vgs:[5,12,15,10]})){
        const mark=id==='qg'?'gate-time':id==='vgs'?'input':'output';
        const host=id==='qg'?'gate-interval':'switch-pulses';
        const base=plot(host,mark);
        assert(base,id);
        for(const v of values){
            change(id,v);
            assert.equal(plot(host,mark)===base,v===values.at(-1),id+' trace');
            const n=k=>Number(el(k).value);
            assert.equal(parseFloat(el(id+'-val').textContent),v);
            assert.equal(parseFloat(el('p-cond').textContent),+(n('id')**2*n('rdson')/2000).toFixed(2));
            assert.equal(parseFloat(el('tr-est').textContent),n('qg')/2);
            assert(plot('gate-interval','drop'));
            const cycles=el('switch-pulses').innerHTML;
            if(n('freq')===10) assert(cycles.includes('100 µs'));
            if(n('freq')===500) assert(cycles.includes('20 µs'));
            assert.equal(parseFloat(el('p-gate').textContent),+(n('qg')*n('freq')*n('vgs')/1000).toFixed(1));
        }
    }
    for (const id of ['qg-canvas','loss-canvas','rdson-temp-canvas']) assert(plot(id,'trace-0'));
    const base=plot('switching-canvas','output');
    for(const v of [1,25,50,10]){
        change('rg',v);
        const ns=2*(v+5);
        assert.equal(parseFloat(el('ton-calc').textContent),ns);
        assert.equal(parseFloat(el('toff-calc').textContent),ns);
        assert(Math.abs(parseFloat(el('p-sw').textContent)-0.006*ns)<.00051);
        assert.equal(plot('switching-canvas','output')===base,v===10);
        assert.equal(plot('switching-canvas','reference-output')!==undefined,v!==10);
    }
}

// 06-01 simulator labs. The build table, the drawing and the stored answer must
// describe one circuit. Solve it from the table's own values.
{
    const check=require('node:assert/strict');
    const {render}=require('./test-diagram-geometry');
    const {circuit}=require('./drawn-circuit');
    const file=path.join(__dirname,'../lessons/module-06/lesson-01.html');
    const page=render(file,s=>s.replaceAll('new ExerciseWidget(','capture(')
        .replace('<script>','<script>\nwindow.bank={};function capture(id,row){window.bank[row.id]=row;}'),true);
    const {bank,ExerciseWidget}=page.context;
    const windowOf=row=>ExerciseWidget.toleranceFraction(row.expected,row.tolerance);
    const accepts=(row,v)=>Math.abs(v-row.expected)<=windowOf(row)*Math.abs(row.expected);
    const Vth=2, K=2e-3;
    const plain=s=>s.replace(/<[^>]+>/g,' ').replace(/&nbsp;/g,' ').replace(/&Omega;/g,'Ω').replace(/&micro;/g,'µ').replace(/\s+/g,' ').replace(/ ,/g,',').trim();
    const labs=plain(lesson(1).match(/<h3>Simulator Labs<\/h3>[\s\S]*?<div id="sim-labs-container">/)[0]);
    check.ok(labs.includes('Vth = 2 V') && labs.includes('K = 2 mA/V²') && labs.includes('Kn to 4 mA/V²'),'state the MOSFET once, before the labs');
    check.ok(!/\.MODEL/i.test(lesson(1)),'the page has no .MODEL statement to point at');

    // [part, value, {pin: node}] for each row of a build table.
    const table=id=>[...bank[id].question.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(([,name,what,value,joins])=>{
        const text=plain(joins);
        const two=/^(?:from|between) (\w+) (?:to|and) (\w+)$/.exec(text);
        const three=/^drain (\w+), gate (\w+), source (\w+)$/.exec(text);
        check.ok(two||three,id+' '+name+': '+text);
        return {name,value:plain(value),source:/source/.test(what),joins:two?[two[1],two[2]]:[three[1],three[2],three[3]]};
    });
    const number=s=>{const [,n,p]=/([\d.]+) (k|m|µ)?[ΩFV]/.exec(s);return n*({k:1e3,m:1e-3,'µ':1e-6}[p]||1);};
    for(const [id,figure] of [['SIM-M5L1-1','lab-bias-schematic'],['SIM-M5L1-4','lab-cs-schematic'],['SIM-M5L1-5','lab-follower-schematic']]) {
        const rows=table(id), c=circuit(page,figure), nodes=new Map();
        const pins={vsource:['plus','minus'],acsource:['plus','minus'],resistor:['a','b'],capacitor:['a','b'],nmos:['drain','gate','source'],vcc:['vcc']};
        nodes.set('ground',c.node('ground','gnd'));
        for(const row of rows) {
            const part=row.name==='VDD'?c.part('vcc'):c.part(row.name);
            check.ok(part,figure+' does not draw '+row.name);
            if(row.name==='VDD') check.ok(part.label.endsWith(row.value.replace(' DC','')),figure+' supply value');
            else if(part.value) check.ok(row.value.includes(part.value),figure+' shows '+row.name+' as '+part.value+', the table says '+row.value);
            else check.equal(row.name,'M1',figure+' gives no value for '+row.name);
            pins[part.key].forEach((pin,i)=>{
                const name=row.joins[i], net=c.node(part.key==='vcc'?'vcc':row.name,pin);
                if(nodes.has(name)) check.equal(net,nodes.get(name),figure+': '+row.name+' '+pin+' is not on '+name);
                else nodes.set(name,net);
            });
        }
        check.equal(new Set(nodes.values()).size,nodes.size,figure+' joins two nodes the table keeps apart');
        check.equal(c.parts.filter(p=>!['ground','port'].includes(p.key)).length,rows.length,figure+' draws a part the table does not list');
    }

    const get=(id,name)=>number(table(id).find(r=>r.name===name).value);
    // Bisect for the overdrive at which the source resistor takes the rest of VG.
    const overdrive=(vg,rs,k=K,vth=Vth)=>{let lo=0,hi=vg-vth;for(let i=0;i<90;i++){const v=(lo+hi)/2;if(v+k*v*v*rs>vg-vth)hi=v;else lo=v;}return lo;};
    const grade=(id,want,...traps)=>{
        check.ok(accepts(bank[id],want),id+' refuses '+want);
        for(const t of traps){check.ok(Number.isFinite(t));check.ok(!accepts(bank[id],t),id+' accepts '+t);}
    };
    const spare={k:0.55e-3,vth:0.7}; // Circuit Toy's MOSFET before anyone sets it.
    {
        const vg=get('SIM-M5L1-1','VGS'), rd=get('SIM-M5L1-1','RD'), v=vg-Vth, id=K*v*v;
        check.ok(get('SIM-M5L1-1','VDD')-id*rd>v,'Lab 1 must stay in saturation');
        grade('SIM-M5L1-1',id*1000,K*v*1000,id*500,4,10/rd*1000,spare.k*(vg-spare.vth)**2*1000);
    }
    grade('SIM-M5L1-2',Vth,spare.vth,1.5);
    grade('SIM-M5L1-3',get('SIM-M5L1-3','VGS')-Vth,get('SIM-M5L1-3','VGS'),Vth,get('SIM-M5L1-3','VGS')-spare.vth);
    {
        const g=n=>get('SIM-M5L1-4',n), vg=g('VDD')*g('R2')/(g('R1')+g('R2')), rs=g('RS'), rd=g('RD');
        const v=overdrive(vg,rs), id=K*v*v, gm=2*K*v;
        check.ok(g('VDD')-id*(rd+rs)>v,'Lab 4 must stay in saturation');
        const v0=overdrive(vg,rs,spare.k,spare.vth), gm0=2*spare.k*v0;
        const drain=x=>g('VDD')-rd*K*overdrive(x,rs)**2, peak=g('VIN');
        grade('SIM-M5L1-4',gm*rd/(1+gm*rs),gm*rd,rd/rs,gm*rd/(1+gm*rs/2),gm0*rd/(1+gm0*rs));
        grade('SIM-M5L1-4',(drain(vg-peak)-drain(vg+peak))/(2*peak));
    }
    {
        const vg=get('SIM-M5L1-5','VIN'), rs=get('SIM-M5L1-5','RS'), v=overdrive(vg,rs);
        check.ok(get('SIM-M5L1-5','VDD')-(vg-Vth-v)>v,'Lab 5 must stay in saturation');
        grade('SIM-M5L1-5',vg-Vth-v,vg-Vth,vg,3.5,vg-spare.vth-overdrive(vg,rs,spare.k,spare.vth));
    }
    // L3a and L3b share one MOSFET. Its overdrive and its gm must not be the same number.
    {
        const k=+/K = ([\d.]+)mA/.exec(bank['M5L1-L3a'].question)[1], v=Math.sqrt(1/k);
        check.equal(+/K = ([\d.]+)mA/.exec(bank['M5L1-L3b'].question)[1],k);
        grade('M5L1-L3a',1+v,v,1+1/k);
        grade('M5L1-L3b',2*k*v,v,k*v,1/0.026);
    }
    grade('M5L1-L4b',(2/0.026)/(2*Math.sqrt(8)),(2/0.026)/Math.sqrt(8),2*Math.sqrt(8)/(2/0.026));
    grade('M5L1-L4b',80/(2*Math.sqrt(8)));
    for(const row of Object.values(bank)) if(row.type==='numeric')
        check.ok(windowOf(row)<=0.1001,row.id+' accepts answers '+(100*windowOf(row)).toFixed(0)+'% off');
    // A P-channel device is on only when VGS is below a negative Vth.
    {
        const live=render(file,undefined,true).document, el=id=>live.getElementById(id);
        const set=(id,v)=>{el(id).value=String(v);for(const type of ['input','change'])for(const fn of el(id)._listeners.get(type)||[])fn();};
        set('mos-type','pmos');
        for(const [vgs,vth,word,region] of [[1,2,'above','Cutoff'],[2,2,'at','Cutoff'],[5,2,'below','Saturation'],[0,4,'above','Cutoff']]) {
            set('mos-vgs',vgs);set('mos-vth',vth);
            check.match(el('mos-vov').textContent,new RegExp('VGS '+word+' Vth'));
            check.ok(el('mos-region').textContent.startsWith(region));
        }
        set('mos-type','nmos');
        check.doesNotMatch(el('mos-vov').textContent,/Vth/);
    }
    // Each symbol names itself, and every symbol in the first formula is explained beside it.
    circuit(page,'nmos-symbol-svg').shows('N-channel (NMOS)');
    circuit(page,'pmos-symbol-svg').shows('P-channel (PMOS)');
    const opening=plain(lesson(1).slice(0,lesson(1).indexOf('<h3>')));
    for(const says of ['V th is the threshold voltage','W and L are','µ is','C ox is','K = µC ox W/2L','Saturation has a new meaning here'])
        check.ok(opening.includes(says),'the opening should say: '+says);
    const words=plain(lesson(1).replace(/' \+\s*'/g,''));
    // The experiments share one bench, so each has to undo the one before it.
    check.match(words,/Raise the source terminal of M1\. Set VDS back to 5 V\./);
    check.match(words,/Take out the 0\.5 V source and ground the source of M1 again\./);
    for(const wrong of [/goes BELOW the source/,/tens of thousands/,/Nothing else about its shape changes/,/ceiling on the gain of every/,/1000A/,/virtually infinite/,/250 µA and say so in a footnote/])
        check.doesNotMatch(words,wrong);
    // The VDS source current reads negative in SPICE and in Circuit Toy.
    check.ok(!words.includes('I(VDS)'),'watch the drain current of M1');
    // Both conducting rows need a gate above threshold.
    check.equal((plain(lesson(1).match(/<h3>Operating Regions<\/h3>[\s\S]*?<\/table>/)[0]).match(/V GS > V th and V DS/g)||[]).length,2);
    // Nothing may call a drawing that has been removed.
    const kit=page.context.AD.Schematic;
    for(const gone of ['nmosDcBias','nmosCommonSource','sourceFollower']) check.ok(!kit[gone],gone+' draws a wrong circuit and no lesson uses it');
    const gallery=fs.readFileSync(path.join(__dirname,'../_audit/schematic-test.html'),'utf8');
    for(const [,name] of gallery.matchAll(/AD\.Schematic\.(\w+)\('/g)) check.equal(typeof kit[name],'function','_audit/schematic-test.html calls '+name);
}

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(6, {"14":[1],"15":[2,1,1],"20":[2,1,1,1],"21":[2,1,1,1,1,1],"22":[1,1,1,1,1],"25":[1,1,2,1]});
    const verify = require('assert');
    const ui=panels.get('6-20-1-1').spec;
    verify(ui.parts.some(p=>p.key==='inductor'));
    verify(ui.parts.some(p=>p.key==='nmos'));
    verify.match(panels.get('6-21-3-1').svg,/0.5%/);
    verify.match(panels.get('6-22-2-1').svg,/2DEG/);
    verify.match(panels.get('6-22-3-1').svg,/drift/);
    const file=require('path').join(__dirname,'../lessons/module-06/lesson-20.html');
    for(const v of [0,50,75,100,120]) {
        const page=require('./test-diagram-geometry').render(file,s=>s.replace('id="uis-vdd" value="50"','id="uis-vdd" value="'+v+'"'),true);
        const html=page.document.getElementById('uis-results').innerHTML;
        verify.doesNotMatch(html,/NaN|Infinity/);
        if(v>=100) verify.match(html,/above the supply/);
        else {
            const energy=100*20*(100e-6*20/(100-v))/2;
            verify(html.includes((energy*1000).toFixed(2)+' mJ'),'integrate triangular avalanche power');
        }
    }
    console.log('Module 06 verified',panels.size,'rendered panels');
}

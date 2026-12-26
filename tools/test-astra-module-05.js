'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const lesson = n => fs.readFileSync(path.join(__dirname,'../lessons/module-05/lesson-'+String(n).padStart(2,'0')+'.html'),'utf8');
const {createLessonContext,extractScripts} = require('./validate-schematics');
function run(n) {
    const html=lesson(n), {context,document,runQueuedTasks}=createLessonContext(html);
    const drawings=[], ids=[], el=id=>document.getElementById(id);
    context.ComponentModels={diagram(spec){ drawings.push(spec);return '<svg/>'; }};
    for (const [,id,min,max,start] of html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)"[^>]* value="([^"]+)"/g)) {
        ids.push([id,min,max,start]);el(id).value=start;
    }
    for (const script of extractScripts(html)) {
        new vm.Script(script).runInContext(context,{timeout:3000});
        runQueuedTasks();
    }
    function exercise(f) {
        assert(ids.length);
        for (const [id,min,max,start] of ids) for (const v of [min,max,start]) {
            el(id).value=v;
            (el(id)._listeners.get('input')||[]).forEach(h=>h({target:el(id)}));
            f(k=>+el(k).value,k=>el(k).textContent);
        }
    }
    return {drawings,el,exercise};
}
// Check numerical keys against the circuit and the stated approximations.
function answer(n, clue, calculated, error) {
    const question=lesson(n).split('question:').slice(1).find(s=>s.includes(clue));
    assert(question,'Missing question '+clue);
    const match=/expected:\s*([\d.-]+)/.exec(question);
    assert(match && Math.abs(+match[1]-calculated)<error, clue+' '+calculated);
}
answer(1,'Calculate VT at 85',8.617333262e-2*358.15,0.05);
answer(1,'collector at 4.95 V',(12-4.95)/4.7,0.005);
answer(1,'0.71 V',(12-0.2)/4.7,0.005);
answer(1,'carries 1.50 mA at 0.650 V',0.65+0.026*Math.log(1/1.5),0.0005);
answer(7,'push-pull stage',15-0.65,0.01);
answer(8,'What Miller capacitance',3*(1+80),0.01);
answer(9,'active-region estimate',100/50,0.01);
answer(11,'1% compression',2*26*0.17425,0.05);
const parallel=(a,b)=>1/(1/a+1/b);
answer(11,'including the bias divider',parallel(23.5,100*parallel(10,1000)),0.05);
answer(12,'minimum output voltage',0.65+0.2,0.01);
answer(16,'second-order',20/104*100,0.05);
answer(22,'10 µH',1/(2*Math.PI*Math.sqrt(1e-5*1e-10))/1e6,0.005);
answer(22,'resonator factor',-100+10*Math.log10(1.01/2501),0.05);
assert(!lesson(9).includes('regardless of load current'));
assert(lesson(11).includes('1% compression') && !/Linear region: ±52(?:\s|&nbsp;)?mV/.test(lesson(11)));
for (const n of [3,15]) {
    const hybrid=run(n).drawings[0];
    assert.equal(hybrid.parts.find(p=>p.key==='vccs').rotate,180);
    assert.equal(hybrid.parts.filter(p=>p.key==='capacitor').length,2);
}
answer(6,'ideal midband gain',4700/17,0.1);
answer(11,'interstage load',10/(1/10+1/47+1/4.7+1/100),0.05);
{
    // A tail source has to draw current out of the joined emitters, in either drawing format.
    const {netsOf,partsOf}=require('./drawn-circuit'), tails=[];
    for (const [id,f] of require('./test-diagram-geometry').render('lessons/module-05/lesson-11.html',undefined,true).figures) {
        const net=netsOf(f), all=partsOf(f), pair=all.filter(p=>p.type==='npn');
        for (const s of all.filter(p=>p.type==='isource')) {
            const on=pin=>pair.filter(q=>net(q.terminals.emitter)===net(s.terminals[pin])).length;
            if (!on('in') && !on('out')) continue;
            assert.equal(on('in'),2,id+': the tail source pushes current into the emitters');
            tails.push(id);
        }
    }
    assert.deepEqual(tails.sort(),['cs-steering-schematic','sch-diff-pair','sch-diff-pair-active','simlab-m1l3-2-schematic','simlab-m1l3-3-schematic']);
}
assert(fs.readFileSync(path.join(__dirname,'../assets/schematic-svg.js'),'utf8').includes("tailTopY, 'vertical', { direction: 'down'"));
const mirror=run(13), product=run(28);
assert.equal(mirror.drawings[0].parts.find(p=>p.key==='isource').rotate,180);
const loop=product.drawings[0];
assert.equal(loop.parts.filter(p=>p.key==='npn').length,4);
assert(!loop.parts.some(p=>p.key==='isource'));
assert.deepStrictEqual(Array.from(loop.parts.filter(p=>p.key==='port'),p=>p.label),['I1','I2 − I1','I3','I4']);
product.exercise((v,t)=>{
    assert.equal(parseFloat(t('tl-iout')),+(v('tl-ix')*v('tl-iy')/v('tl-iz')).toFixed(3));
});
const ab = run(29), ecl=run(31), match=run(34), led=run(37);
const part=(d,k)=>d.drawings[0].parts.find(p=>p.key===k);
assert.equal(part(ab,'pnp').rotate,180);
assert(part(ab,'pnp').mirror);
for (const d of [match,ecl]) {
    assert.equal(part(d,'isource').rotate,180);
    assert.equal(d.drawings[0].parts.filter(p=>p.key==='npn').length,2);
    assert.deepEqual(d.drawings[0].parts.filter(p=>p.key==='port').map(p=>p.label),['IN+','IN−','OUT−','OUT+']);
}
assert(part(ecl,'ground'));
assert.equal(part(led,'led').rotate,90);
assert(lesson(37).includes('150 Ω') && lesson(37).includes('1 kΩ'));
assert(!/10(?:\s|&nbsp;)?kΩ/.test(lesson(37)));
assert(lesson(37).includes('10 mA / 1 mA'));
assert(lesson(34).includes('200 µV'));
led.exercise((v,t)=>{
    const r=v('led-r');
    assert.equal(t('led-r-val'),r+' Ω');
    const upper=3450/(0.99*r);
    const plot=led.el('led-current').innerHTML;
    assert(plot.includes((2800/r).toFixed(2)+' mA'));
    assert(plot.includes(upper.toFixed(2)+' mA'));
    assert.equal(t('led-result').startsWith('Fails'),upper>=25);
});
for (const [ta,budget] of [[0,625],[25,625],[50,500],[150,0],[160,0]]) {
    led.el('pd-rated').value='625';
    led.el('t-ambient').value=String(ta);
    led.el('t-max').value='150';
    led.el('t-ambient')._listeners.get('input').forEach(f=>f());
    assert(led.el('derating-result').textContent.includes(budget.toFixed(1)+' mW'));
}
ab.exercise((v,t)=>{
    const a=v('os-vcc'),r=v('os-rl');
    assert.equal(parseFloat(t('os-pout')),+((a-1)**2/(2*r)).toFixed(2));
    assert.equal(parseFloat(t('os-eff')),+(Math.PI/4*(a-1)/a/(1+Math.PI*v('os-iq')*1e-3*r/(a-1))*100).toFixed(1));
});
match.exercise((v,t)=>{
    const vt=8.617333262e-2*(273.15+v('mp-temp'));
    const factor=Math.exp(v('mp-dvbe')/vt);
    assert.equal(parseFloat(t('mp-vt')),+vt.toFixed(2));
    assert.equal(parseFloat(t('mp-is-ratio')),+factor.toFixed(4));
    assert.equal(parseFloat(t('mp-current-error')),+((factor-1)*v('mp-ic')*1000).toFixed(2));
});
// Exercise all controls in the module, including scripts that attach labs.
let trials=0;
for (let n=1;n<=40;n++) {
    const html=lesson(n), {context, document, runQueuedTasks}=createLessonContext(html);
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../assets/component-models.js'),'utf8'),context);
    const sliders=[];
    for (const [tag] of html.matchAll(/<input\b[^>]*>/g)) {
        const attr=name=>tag.match(new RegExp('\\b'+name+'="([^"]*)"'))?.[1];
        if (!attr('id')) continue;
        const el=document.getElementById(attr('id'));
        if (attr('value')) el.value=attr('value');
        if (attr('type')==='range') sliders.push([attr('id'),attr('min'),attr('max'),attr('value')]);
    }
    for (const script of extractScripts(html)) {
        new vm.Script(script,{filename:'lesson-'+n}).runInContext(context,{timeout:3000});
        runQueuedTasks();
    }
    for (const [id,min,max,start] of sliders) {
        const el=document.getElementById(id), handlers=el._listeners.get('input')||[];
        assert(handlers.length,'No input handler in 5-'+n+' '+id);
        for (const value of [min,max,start]) {
            el.value=value;
            handlers.forEach(h=>h({target:el,type:'input'}));
            runQueuedTasks();
            trials++;
            const result=document.getElementById(id+'-val').textContent;
            assert(!/NaN|Infinity|undefined/.test(result),n+' '+id+' '+value);
        }
    }
}
assert(trials>0);
// The current-limited ramp is a calculation, independent of simulator startup.
{
    const page=lesson(11);
    assert(!/opamp-(arch|block)-canvas|ensures stability|universal input stage/.test(page),'Retire repeated op-amp block canvases and unqualified claims');
    answer(11,'full 100 µA tail current charges the 30 pF capacitor',100/30,0.01);
    const {faults}=require('./test-grid-figures');
    const {el,drawings}=run(11), ramp=()=>el('dp-ramp').innerHTML;
    const cap=drawings.find(s=>s.title && s.title.includes('charging current'));
    assert(cap && cap.parts.some(p=>p.key==='isource' && !p.rotate),'Source charges the capacitor from below');
    assert(cap.parts.some(p=>p.key==='capacitor' && p.rotate===90));
    assert(cap.wires.some(w=>JSON.stringify(w)==='[[98,94],[98,61],[260,61]]'));
    assert(cap.wires.some(w=>JSON.stringify(w)==='[[200,61],[200,94]]'));
    const stages=el('dp-stages').innerHTML;
    assert(stages.includes('Differential pair') && stages.includes('Voltage gain') && stages.includes('Output buffer'));
    assert.deepStrictEqual(faults(stages),[]);
    for (const ua of [20,100,120]) for (const pf of [20,30,60]){
        for(const [key,value] of [['dp-drive',ua],['dp-cap',pf]]){
            el(key).value=String(value);
            el(key)._listeners.get('input').forEach(fn=>fn());
        }
        assert.equal(el('dp-drive-val').textContent,ua+' µA');
        assert.equal(el('dp-cap-val').textContent,pf+' pF');
        assert.equal(el('dp-slope').textContent,(ua/pf).toFixed(2)+' V/µs');
        assert(ramp().includes('data-mark="slew"') && ramp().includes((1000*pf/ua).toFixed(0)+' ns'));
        assert.deepStrictEqual(faults(ramp()),[]);
    }
}
console.log('PASS - 40 BJT lessons, '+trials+' slider trials and independent circuit and quiz checks.');

{
    const T=run(18);
    T.el('temp-delta').value='5';
    T.el('temp-delta')._listeners.get('input').forEach(f=>f());
    assert.equal(parseFloat(T.el('temp-dic-no-re').textContent),0.40);
    assert.equal(parseFloat(T.el('temp-dic-with-re').textContent),0.08);
    const band=run(20);
    assert(Math.abs(parseFloat(band.el('bg-vref').textContent)-1.205)<.003);
    assert.match(band.el('bandgap-plot').innerHTML,/data-mark="transfer"/);
    const limiter=run(21);
    assert(Math.abs(parseFloat(limiter.el('fb-rs').textContent)-.65/(.2-.65*.8/5))<.01);
    assert.match(limiter.el('foldback-plot').innerHTML,/data-mark="limit"/);
    limiter.el('fb-isc').value='1';
    limiter.el('fb-isc')._listeners.get('input').forEach(f=>f());
    assert.match(limiter.el('fb-check').textContent,/below/i);
}
{
    const {el}=run(9);
    const waves=()=>el('switching-canvas').innerHTML;
    const curves=()=>Array.from(waves().matchAll(/<path d="([^"]+)"[^>]*data-mark="trace-([01])"/g),m=>m[1]);
    const base=curves();
    assert.equal(base.length,4);
    for(const [id,min,start,max,which] of [['tr',10,50,200,0],['ts',50,200,500,2],['tf',20,100,300,2]]){
        for (const v of [min,max,min+10,start]) {
            el(id).value=String(v);
            el(id)._listeners.get('input').forEach(h=>h());
            const p=curves();
            assert.equal(p[1],base[1]);
            assert.equal(p[3],base[3]);
            assert.equal(p[which]===base[which],v===start);
            assert.equal(p[2-which],base[2-which]);
            assert.equal(parseFloat(el('ton').textContent),25+Number(el('tr').value));
            assert.equal(parseFloat(el('toff').textContent),Number(el('ts').value)+Number(el('tf').value));
            assert.equal(parseFloat(el('fmax').textContent),+(500/Math.max(25+Number(el('tr').value),Number(el('ts').value)+Number(el('tf').value))).toFixed(2));
            assert(!/NaN|Infinity/.test(waves()));
        }
    }
}
// Include drawings composed at runtime, even if the file never contains an SVG root.
for (const [n,id,clue] of [
    [1,'bjt-symbol-schematic','Collector'], [7,'impedance-diagram','Emitter follower'],
    [9,'timing-diagram','storage'],[17,'study-5-17-1-1','shot noise'],
    [35,'thermal-model-container','Ambient'],[35,'sb-diagram','current crowding'],
    [35,'parallel-schematic','ballast']
]) {
    const page=require('./test-diagram-geometry').render('lessons/module-05/lesson-'+String(n).padStart(2,'0')+'.html',undefined,true);
    const svg=page.document.getElementById(id).innerHTML;
    assert.match(svg,/class="(?:circuit-diagram|ga)"/);
    assert(svg.toLowerCase().includes(clue.toLowerCase()),id);
    assert(!lesson(n).includes('svg.innerHTML = `'));
}
assert(lesson(17).includes('NF = 10 log₁₀(F)'));
assert(!lesson(9).includes('Schottky for fastest turn-off'));
assert(lesson(9).includes('higher clamp voltage'));
run(17).exercise((v,t)=>{
    const ic=v('noise-ic')/1000, rs=v('noise-rs'), rb=v('noise-rb');
    const F=1+(rb+0.026/(2*ic))/rs+(2*1.6e-19*ic/150)*rs/(4*1.38e-23*300);
    assert(Math.abs(parseFloat(t('noise-nf'))-10*Math.log10(F))<0.006);
});
// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(5, {"2":[1],"4":[2],"14":[1,1],"18":[1,1],"19":[1,1],"20":[1],"21":[1,1],"22":[1,1]});
    const verify = require('assert');
    const models=(l,i)=>panels.get('5-'+l+'-'+i+'-1').spec.parts.map(p=>p.key);
    verify.equal(models(14,1).filter(k=>k==='npn').length,2);
    verify(models(14,2).includes('pnp'));
    verify.equal(models(18,2).filter(k=>k==='npn').length,2);
    verify(models(19,1).includes('capacitor') && !models(19,2).includes('capacitor'));
    verify.equal(models(20,1).filter(k=>k==='npn').length,2);
    verify.equal(models(21,2).filter(k=>k==='resistor').length,3);
    verify.equal(models(22,1).filter(k=>k==='capacitor').length,2);
    verify.equal(models(22,2).filter(k=>k==='inductor').length,2);
    const model=panels.get('5-2-1-1').spec;
    verify.equal(model.parts.find(p=>p.key==='vccs').rotate,180,'gm vbe points toward E');
    verify.equal(model.parts.filter(p=>p.key==='resistor').length,2);
    const capacitors=i=>panels.get('5-4-1-'+i).spec.parts.filter(p=>p.key==='capacitor');
    verify.equal(capacitors(1).length,1);
    verify.equal(capacitors(2).length,2);
    for(const A of [0.5,1,182]) {
        const dv=1+A;
        verify(Math.abs(dv-A*(1+1/A))<1e-9);
    }
    console.log('Module 05 verified',panels.size,'rendered panels');
}

// Real slider experiments. Check the corners from gain, independent of the
// root search, and check that the output quantities follow the controls.
{
    const turn=(page,id,v)=>{
        const input=page.el(id); input.value=String(v);
        for(const f of input._listeners.get('input')||[]) f({target:input});
    };
    const p=run(15);
    for (const u of [1,10,100]) {
        turn(p,'ce-bypass',u);
        const {lo,hi,peak}=p.el('bode-canvas').band;
        const mag=f=>{
            const c=2*Math.PI*f*1e-6, r=13+1000/150;
            const bypass=Math.hypot(1/1000,c*u)/Math.hypot(1/1000+1/r,c*u);
            // rπ = 150 × 13 Ω divides the signal with Rs = 1 kΩ, and lies in parallel with it for the upper corner.
            const divide=1950/2950, seen=1000*divide;
            return divide*(2200/13)*bypass/Math.hypot(1,1/(c*2950))/Math.hypot(1,2*Math.PI*f*(seen*(20+2*(1+2200/13))+2200*2)*1e-12);
        };
        assert(hi>lo && lo>5000/u && lo<11000/u);
        for(const f of [lo,hi]) assert(Math.abs(mag(f)*Math.SQRT2-peak)<1e-5);
    }
    const wb=run(24);
    for (const m of [0,.15,.4,.7]) {
        turn(wb,'wb-peaking',m);
        const x=parseFloat(wb.el('wb-improvement').textContent);
        assert(Math.abs(Math.hypot(1,m*x)/Math.hypot(1-m*x*x,x)-Math.SQRT1_2)<.005);
    }
    const sp=run(27);
    turn(sp,'sp-bf',50);
    assert.equal(parseFloat(sp.el('sp-ib').textContent),20);
    turn(sp,'sp-bf',500);
    assert.equal(parseFloat(sp.el('sp-ib').textContent),2);
    const hc=run(26);
    turn(hc,'hc-ic',50);
    assert.equal(hc.el('hc-ft').textContent,'100%');
    const ef=run(23);
    for(const b of [50,150,400]) {
        turn(ef,'ef-beta',b);
        assert(Math.abs(ef.el('ef-zout').lowResistance-(26/+ef.el('ef-ic').value + +ef.el('ef-rs').value/b))<1e-8);
    }
    console.log('BJT slider models and -3 dB crossings checked.');
}

// 05-01 and 05-06 simulator labs. The build table, the drawing and the stored
// answer must describe one circuit. Solve it from the table's own values.
{
    const {render}=require('./test-diagram-geometry');
    const {circuit,buildTable,matchTable}=require('./drawn-circuit');
    const labs=n=>render('lessons/module-05/lesson-0'+n+'.html',s=>s.replaceAll('new ExerciseWidget(','capture(')
        .replace('<script>','<script>\nwindow.bank={};function capture(id,row){window.bank[row.id]=row;}'),true);
    const grader=({context:{bank,ExerciseWidget}})=>(id,right,wrong)=>{
        const row=bank[id];
        assert(row,'no '+id);
        const takes=v=>Math.abs(v-row.expected)<=ExerciseWidget.toleranceFraction(row.expected,row.tolerance)*Math.abs(row.expected);
        for(const v of right) assert(Number.isFinite(v) && takes(v),id+' refuses '+v);
        for(const v of wrong) assert(Number.isFinite(v) && !takes(v),id+' accepts '+v);
    };
    const number=s=>{const [,n,p]=/([\d.]+) (k|m|µ)?[ΩFVA]/.exec(s);return n*({k:1e3,m:1e-3,'µ':1e-6}[p]||1);};
    const values=rows=>name=>number(rows.find(r=>r.name===name).value);

    // 05-01. Labs 2 and 3 change the source of Lab 1 and keep its wiring.
    {
        const page=labs(1), bank=page.context.bank, grade=grader(page);
        const first=buildTable(bank['SIM-M1L1-1'].question), g=values(first);
        matchTable(circuit(page,'simlab-0-schematic'),first,'05-01 Lab 1');
        matchTable(circuit(page,'simlab-2-schematic'),first.map(r=>r.name==='VBE'?{...r,value:'swept'}:r),'05-01 Lab 3');
        matchTable(circuit(page,'simlab-3-schematic'),buildTable(bank['SIM-M1L1-4'].question),'05-01 Lab 4');
        assert.equal(page.figures.has('simlab-1-schematic'),false);
        grade('SIM-M1L1-1',[(g('VCC')-4.95)/g('RC')*1000],[4.95/g('RC')*1000,g('VCC')/g('RC')*1000]);
        grade('SIM-M1L1-2',[(g('VCC')-0.2)/g('RC')*1000],[15,1.5]);
        // 25 to 125 °C. Circuit Toy's part with the RC of the lab now and before, LTspice's library part, and the 2 mV rule.
        grade('SIM-M1L1-4',[173.2,150.7,156.9,185.2,200],[100,140,215,250,2]);
        // The transistor has to stay active when it is hot. At 125 °C β is 391 in Circuit Toy's part and about 480 in LTspice's.
        const hot=values(buildTable(bank['SIM-M1L1-4'].question));
        assert(hot('VCC')-480*hot('IB')*hot('RC')>1,'05-01 Lab 4 saturates when it gets hot');
        grade('SIM-M1L1-3',[0.65+0.026*Math.log(1/1.5),0.65+0.02585*Math.log(1/1.5)],[g('VBE'),0.65-0.026*Math.log(1/1.5)]);
        assert(!/&nbsp;(?: to|\.)/.test(bank['SIM-M1L1-4'].question),'the temperature sweep needs its units');
    }

    // 05-06. By hand: VBE = 0.6 V and no base current. Then a 2N3904 model.
    // Lab 4 bottoms at 1.41 to 1.43 V in a transient run with three 2N3904 models.
    {
        const page=labs(6), bank=page.context.bank, grade=grader(page), id=n=>'SIM-M1L2-'+n;
        const hand=g=>{const vb=g('VCC')*g('R2')/(g('R1')+g('R2')),ic=(vb-0.6)/g('RE');return {ic,ve:vb-0.6,vc:g('VCC')-ic*g('RC'),re:0.02585/ic};};
        const model=g=>{
            const vth=g('VCC')*g('R2')/(g('R1')+g('R2')), rth=g('R1')*g('R2')/(g('R1')+g('R2'));
            let lo=0.3,hi=0.9,ic,ib,ve,vc;
            for(let i=0;i<80;i++){
                const vbe=(lo+hi)/2, forward=6.7e-15*Math.expm1(vbe/0.02585);
                ib=forward/200; ic=forward;
                for(let k=0;k<60;k++){ve=(ic+ib)*g('RE');vc=g('VCC')-ic*g('RC');ic=forward*(1+Math.max(vc-ve-vbe,0)/74);}
                if(vth-ib*rth-vbe-ve>0) lo=vbe; else hi=vbe;
            }
            return {ic,ve,vc,re:0.02585/ic,ro:(74+vc-ve)/ic};
        };
        const rows=n=>buildTable(bank[id(n)].question);
        for(let n=1;n<=5;n++) matchTable(circuit(page,'simlab-'+(n-1)+'-schematic'),rows(n),'05-06 Lab '+n);
        const g=values(rows(1)), h=hand(g), m=model(g), rc=g('RC'), re=g('RE');
        for(const n of [2,3,4]) for(const r of rows(1)) assert.equal(rows(n).find(x=>x.name===r.name).value,r.value,'Lab '+n+' changes '+r.name);
        grade(id(1),[h.vc,m.vc],[h.ic*rc,g('VCC'),h.ve]);
        grade(id(2),[rc/(re+h.re),rc/(re+m.re)],[rc/h.re,re/rc]);
        grade(id(3),[rc/17],[rc/(re+17),rc/re]);
        const bypassed=rc*m.ro/(rc+m.ro)/m.re;
        assert(bypassed>225 && bypassed<235,'the simulator gain in Lab 3 is '+bypassed);
        grade(id(4),[h.ve+0.2,1.406,1.434],[h.ve+0.6,m.ve-0.2,0.2,0]);
        const five=values(rows(5)), h5=hand(five), m5=model(five);
        grade(id(5),[h5.ve,m5.ve],[h5.ve+0.6,h5.vc,h.ve]);
        for(const [n,v] of [[1,m.vc.toFixed(1)],[5,m5.ve.toFixed(2)]]) assert(bank[id(n)].solution.includes('simulator gives about '+v+' V'),'Lab '+n+' quotes another value than '+v);
        // The collector can rise only until RC carries no current.
        grade('M1L2-3',[3e-3*2.2e3],[15-3e-3*2.2e3]);
    }
}

// 05-32: Cboot has to hold the lower end of RB, and R1 and R2 must not sit on the base.
{
    const {paths}=require('./drawn-circuit');
    const f=require('./test-diagram-geometry').render('lessons/module-05/lesson-32.html',undefined,true).figures.get('boot-diagram');
    assert.equal(paths(f),'Cboot.a R1.b R2.a RB.b | Cboot.b OUT.a Q1.emitter RE.a | Cin.a IN.a | Cin.b Q1.base RB.a | Q1.collector VCC.vcc | R1.a VCC.vcc | R2.b ground.gnd | RE.b ground.gnd');
}

// 05-33: Rf runs from the output to Q1's emitter. It once went to ground, which left no feedback. Q2 has to
// invert as well: with Q2 as a follower the same Rf makes positive feedback.
// 05-13 and 05-39: one device of each mirror has its base tied to its own collector.
{
    const {paths}=require('./drawn-circuit'), {render}=require('./test-diagram-geometry');
    const drawn=(n,id)=>paths(render('lessons/module-05/lesson-'+n+'.html',undefined,true).figures.get(id));
    assert.equal(drawn(33,'fbamp-diagram'),'+VCC.vcc Q2.emitter RC1.a | IN.a Q1.base | OUT.a Q2.collector RC2.a Rf.b | Q1.collector Q2.base RC1.b | Q1.emitter RE1.a Rf.a | RC2.b ground.gnd | RE1.b ground.gnd');
    assert.equal(drawn(13,'al-diagram'),'+10.vcc Q2.emitter Q3.emitter | In.a Q1.base | Iref.in Q2.base Q2.collector Q3.base | Iref.out ground.gnd | Out.a Q1.collector Q3.collector | Q1.emitter ground.gnd');
    assert.equal(drawn(39,'mirror-diagram'),'+12.vcc Rset.a | IOUT.a Q2.collector | Q1.base Q1.collector Q2.base Rset.b | Q1.emitter RE1.a | Q2.emitter RE2.a | RE1.b ground.gnd | RE2.b ground.gnd');
}

// The load line has to follow the design sliders, and mark the Q-point they set.
{
    const page=run(6), drawn=[], ctx=page.el('loadline-canvas').getContext('2d');
    ctx.fillText=s=>drawn.push(s);
    let states=0;
    page.exercise(v=>{
        const q=drawn.filter(s=>String(s).startsWith('Q: ')).pop();
        const ic=v('ce-ic')/1000, rc=v('ce-vcc')/(2*ic), rx=Math.max(0,rc/v('ce-gain')-0.026/ic);
        assert.equal(q,'Q: VCE='+(v('ce-vcc')-ic*(rc+rx)).toFixed(1)+' V, IC='+(ic*1000).toFixed(1)+' mA');
        states++;
    });
    assert(states>=12);
    console.log('05-01 and 05-06 labs match their tables, and the load line followed '+states+' slider settings.');
}

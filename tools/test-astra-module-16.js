'use strict';
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const html=fs.readFileSync('lessons/module-16/lesson-06.html','utf8');
assert(!/<svg|VR1|±3 dB|6 dB\/octave|tc-range/.test(html));
assert(html.includes('100 kΩ') && html.includes('SLOA042') && html.includes('inverts'));
const {context,document}=createLessonContext(html);
vm.runInContext(fs.readFileSync('assets/component-models.js','utf8'),context);
let diagram;
const render=context.ComponentModels.diagram;
context.ComponentModels.diagram=(spec)=>{diagram=spec;return render(spec)};
const el=k=>document.getElementById('tc-'+k);
const move=(k,x)=>{el(k).value=String(x);el(k)._listeners.get('input').forEach(f=>f())};
el('bass').value=el('treble').value='50';
for(const code of extractScripts(html))vm.runInContext(code,context);
assert(el('circuit').innerHTML.includes('<svg'));
const {issues}=require('./test-diagram-geometry');
assert.deepStrictEqual(issues({spec:diagram,svg:el('circuit').innerHTML}),[]);
const moved = transform => issues({spec:diagram,svg:
    '<svg><g transform="'+transform+'"><g transform="scale(-1 1)">'+
    '<text x="5" y="5" font-size="12" text-anchor="middle">+</text></g></g></svg>'});
assert.deepStrictEqual(moved('translate(80 245) rotate(90)'),[]);
assert(moved('translate(-30 20)').some(f=>f.type==='text_edge'));
assert(moved('translate(156 204)').some(f=>f.type==='text_overlap_node'));
assert.strictEqual(diagram.parts.filter(p=>p.key==='potentiometer').length,2);
assert.strictEqual(diagram.parts.filter(p=>p.key==='capacitor').length,4);
for(const wire of [[[151,80],[151,115]],[[151,307],[151,325]],[[151,206],[175,206]],[[175,226],[175,249]],[[245,216],[263,216]]])
    assert(diagram.wires.some(w=>JSON.stringify(w)===JSON.stringify(wire)),JSON.stringify(wire));
// Independent wiper nodal solution at 20 Hz, 1 kHz and 20 kHz for every endpoint pair.
const cases=[
    [0,0,19.8353495,-0.0611167,17.1923011],
    [0,50,19.8504847,0.288923,0.000153],
    [0,100,19.8659294,0.0298013,-17.180157],
    [50,0,-0.0114227,0.1972138,17.1929205],
    [50,50,0,0,0],
    [50,100,0.0114227,-0.1972138,-17.1929205],
    [100,0,-19.8659294,-0.0298013,17.180157],
    [100,50,-19.8504847,-0.288923,-0.000153],
    [100,100,-19.8353495,0.0611167,-17.1923011]
];
for(const [b,t,...expected] of cases){
    move('bass',b);
    move('treble',t);
    assert.strictEqual(el('bass-val').textContent,b+'%');
    assert.strictEqual(el('treble-val').textContent,t+'%');
    assert(el('plot').innerHTML.includes('<svg'));
    const model=context.calculateToneControl();
    expected.forEach((db,i)=>{
        assert(Math.abs(model[i]-db)<1e-6);
        assert(el('results').textContent.includes((Math.abs(db)<0.005?'0.00':db.toFixed(2))+' dB'));
    });
}
el('treble').value='120';
assert.strictEqual(context.calculateToneControl(),null);
console.log('PASS - Baxandall wipers, feedback, centered inversion and 27 response measurements.');

// Test both the reader's timing table and what our waveform exporter actually sends.
{
    const source=fs.readFileSync('lessons/module-16/lesson-04.html','utf8');
    const netlist=require('./netlist'), spice=require('./export-spice');
    const [rows]=netlist.tablesIn(source);
    const deck=rows.map(([ref,what,value,connect])=>{
        const result=spice.emit({ref,what,value,connect,...netlist.terminals(connect)});
        assert.deepStrictEqual(result.unsupported,[]);
        assert.strictEqual(result.lines.length,1);
        return result.lines[0];
    });
    assert.deepStrictEqual(deck.slice(0,2),['VDD vdd 0 DC 12','VSS vss 0 DC -12']);
    assert.match(deck[2],/^M1 sw gate_h vdd PMOS\b/);
    assert.match(deck[3],/^M2 sw gate_l vss NMOS\b/);
    assert.deepStrictEqual(deck.slice(7),['L1 sw filt 22u','C1 filt 0 1u','RSPK filt 0 8']);
    const pulses=['VGATE_H gate_h vdd','VWINDOW window vss','VMASK gate_l window'].map((pins,i)=>{
        const line=deck[4+i];
        assert(line.startsWith(pins+' PULSE('));
        const [start,level,delay,rise,fall,width,period]=line.match(/PULSE\((.+)\)/)[1].split(' ').map(s=>netlist.magnitude(s));
        assert(Math.abs(period-1.1e-6)<1e-15 && start===0 && delay===0);
        return t=>level*Math.max(0,Math.min(1,t/rise,(rise+width+fall-t)/fall));
    });
    for(let tick=0;tick<11000;tick++){
        const t=tick*1e-10,hi=pulses[0](t),lo=pulses[1](t)+pulses[2](t);
        const ideal=k=>12*Math.min(1,Math.max(0,Math.min(k,5300-k)/20));
        assert(Math.abs(hi+ideal(tick))<1e-7 && Math.abs(lo-ideal(tick-5500))<1e-7);
    }
    const lab=createLessonContext(source), field=id=>lab.document.getElementById('pwd-'+id);
    const setInputs=(f,sw,m)=>{ field('freq').value=String(f); field('fsw').value=String(sw); field('mod').value=String(m); };
    setInputs(1000,400,50);
    for(const code of extractScripts(source)) vm.runInContext(code,lab.context);
    assert.strictEqual(field('crest').textContent,'75% · 1.875 µs high');
    assert.strictEqual(field('phase').textContent,'2.03° lag');
    setInputs(5000,100,90);
    field('mod')._listeners.get('input').forEach(fn=>fn());
    assert.strictEqual(field('crest').textContent,'95% · 9.500 µs high');
    assert.strictEqual(field('phase').textContent,'43.31° lag');
    assert.strictEqual(field('osr').textContent,'20×');
    assert.strictEqual(field('fc').textContent,'10 kHz');
    console.log('PASS - Class D bridge, two 20 ns gaps, crest duty and Butterworth phase.');
}

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(16, {"5":[1,2],"7":[2,1],"8":[2],"9":[1,1],"10":[2,1],"11":[1,1,2],"12":[2,2,1],"13":[2,1],"14":[2,1,1]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-16/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    for(const l of [7,10,13,14]){
        const doc=read(l).document,key='16-'+l+'-1',field=doc.getElementById('tone-'+key);
        const svg=()=>doc.getElementById('study-'+key+'-2').innerHTML;
        const paths=()=>svg().match(/ d="M [^"]{300,}"/g);
        const initial=paths();
        field.value=l===7?'1800':l===13?'-30':'20';
        field._listeners.get('input').forEach(fn=>fn());
        verify.equal(initial[0],paths()[0]);
        verify.equal(initial[1],paths()[1]);
        verify.notEqual(initial[2],paths()[2]);
        doc.getElementById('tone-'+key+'-reset')._listeners.get('click').forEach(fn=>fn());
        verify.deepStrictEqual(initial,paths());
    }
    const pair=panels.get('16-8-1-1').spec;
    const p=pair.parts.find(p=>p.key==='pnp');
    verify.equal(require('../assets/component-models').draw(p.key,p).pins.emitter.y,232);
    verify.match(panels.get('16-14-3-1').svg,/trace-0/);
    console.log('Module 16 verified',panels.size,'rendered panels');
}

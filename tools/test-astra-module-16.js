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

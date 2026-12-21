'use strict';
// Reproduce the source measurements with analyse-kicad-pcb.js --json on the
// KiCad 10.0.8 demos. File digests identify the exact inputs, not newer revisions.
// tiny_tapeout/tinytapeout-demo.kicad_pcb
// 63edcf81f28749e36b2aae075c57f12eb04176ce9b7486c8d51363682ee03031
// royalblue54L_feather/RoyalBlue54L-Feather.kicad_pcb
// 5f54a63b4640f7d88a1019a0974ff16a775d282e0e141e3ea19d79895452f6f1
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {faults}=require('./test-grid-figures');
for (const n of [5,6]){
    const html=fs.readFileSync('lessons/module-29/lesson-0'+n+'.html','utf8');
    assert(html.includes('id="pcb-field"'),'Missing KiCad study in 29-'+n);
    const {context,document}=createLessonContext(html);
    const el=k=>document.getElementById(k),view=()=>el('pcb-field').innerHTML;
    const code=extractScripts(html).find(c=>c.includes('pcb-field'));
    assert(code);
    if(n===5){
        assert(html.includes('R35') && html.includes('35 µm') && html.includes('20 °C'));
        for(const [key,lo,init,hi] of [['probe',0,50,100],['test-ma',2,10,20]]){
            const tag=html.match(new RegExp('<input [^>]*id="'+key+'"[^>]*>'))[0];
            for (const [name,v] of [['min',lo],['value',init],['max',hi]])assert(tag.includes(name+'="'+v+'"'));
            el(key).value=String(init);
        }
    }
    vm.runInContext(code,context);
    const panels=()=>{
        const images=view().match(/<svg[\s\S]*?<\/svg>/g)||[];
        assert.equal(images.length,2);
        for(const img of images)assert.deepStrictEqual(faults(img),[]);
    };
    panels();
    if(n===5){
        assert(view().includes('16.79 mm')&&view().includes('11.20 mm'));
        const old=new Set();
        for(const pos of [0,50,100])for(const current of [2,10,20]){
            for(const [k,v] of [['probe',pos],['test-ma',current]]){
                el(k).value=String(v);
                el(k)._listeners.get('input').forEach(fn=>fn());
            }
            assert.equal(el('probe-val').textContent,pos+'%');
            assert.equal(el('test-ma-val').textContent,current+' mA');
            const metres=0.0167856882584*pos/100;
            const uV=1.72e-8*metres/(0.0002*35e-6)*current*1000;
            assert(view().includes(uV.toFixed(1)+' µV'));
            assert(view().includes((metres*1000).toFixed(2)+' mm'));
            panels();
            old.add(view());
        }
        assert.equal(old.size,9);
    }else{
        for(const word of ['U3','J8','J3','7.25 mm','Front','Back','58.42','22.86'])assert(view().includes(word),word);
        const pts=['U3','J8'].map(ref=>view().match(new RegExp('<circle cx="([.0-9]+)" cy="([.0-9]+)"[^>]*data-mark="'+ref+'"'))?.slice(1));
        assert(pts[0] && pts[1]);assert.deepStrictEqual(pts[0],pts[1]);
    }
}
const viaLesson=fs.readFileSync('lessons/module-29/lesson-11.html','utf8');
const viaLabels=[...viaLesson.matchAll(/data-via="(\d+)"[^>]+aria-label="([^"]+)"/g)].map(m=>m[2]);
assert.deepStrictEqual(viaLabels,[
    "Plated through-hole, L1–L6",
    "Blind via, L1–L3",
    "Buried via, L2–L5",
    "Laser-drilled microvia, L1–L2",
    "Skip via, L1–L3",
    "Stacked microvias, L1–2–3",
    "Staggered microvias, L1–2–3",
    "Backdrilled through via, L1–L3",
    "Filled and capped via-in-pad, L1–L6",
    "Tented through via, L1–L6"
]);
assert.equal((viaLesson.match(/aria-pressed="true"/g)||[]).length,1);
assert(fs.readFileSync('assets/figures/pdn/via-compare.svg','utf8').includes('data:image/webp;base64,UklGR'));
console.log('PASS - two KiCad board studies, nine test current and probe settings, shared XY on opposite faces.');

'use strict';

// The original comparison and the runtime-only switch drawing both escaped
// the circuit-symbol heuristic. Check both forms without flagging annotations.
{
    const {drawingRoots}=require('./check-schematic-format');
    const check=require('assert');
    check.equal(drawingRoots('<svg viewBox="0 0 50 50"><path/></svg>').length,1);
    check.equal(drawingRoots("const chart = document.createElementNS(ns, 'svg');").length,1);
    check.equal(drawingRoots("const dot = document.createElementNS(ns, 'circle');").length,0);
    check.equal(drawingRoots("root.replace(/^<svg[^>]*>/g,'')").length,0);
    check.equal(drawingRoots("A.svg(240,240,'Plot', marks)").length,0);
}

// A DAC step is signed. A histogram counts nonnegative ADC code widths.
{
    const check=require('assert');
    const file='lessons/module-17/lesson-15.html';
    const page=require('./test-diagram-geometry').render(file,undefined,true);
    const el=id=>page.document.getElementById(id);
    const change=(id,v)=>{
        el(id).value=String(v);
        el(id)._listeners.get(id==='mono-type'?'change':'input').forEach(fn=>fn());
    };
    const get=(id,mark)=>el(id).innerHTML.match(new RegExp('<path d="([^"]+)"[^>]*data-mark="'+mark+'"'))?.[1];
    check(get('mono-canvas','trace-0'),'Missing transfer plot');
    for(const type of ['adc','dac']){
        change('mono-type',type);
        const adc=type==='adc';
        check.equal(+el('mono-dnl').min,adc?-1:-1.5);
        for (const bits of [3,4,6,8]) for(const pos of [0,50,100]) for(const d of (adc?[-1,-.5,0,1]:[-1.5,-1,-.5,0,1])){
            change('mono-bits',bits);
            change('mono-location',pos);
            change('mono-dnl',d);
            const k=1+Math.round(pos/100*(2**bits-(adc?3:2)));
            check.equal(parseFloat(el('mono-location-val').textContent),k);
            check.equal(parseFloat(el('mono-risk').textContent),1+d);
            check.equal(el('mono-status').textContent==='Reversal',!adc&&d< -1);
            check.equal(el('mono-missing').textContent,adc?(d===-1?'Code '+k:'None'):'Not applicable');
            const path=get('mono-canvas','trace-0'),ideal=get('mono-canvas','trace-1');
            check(path && ideal && !/NaN|undefined|Infinity/.test(el('mono-canvas').innerHTML));
            check.equal(path===ideal,d===0);
            const pairs=Array.from(path.matchAll(/[ML] ([\d.]+) ([\d.]+)/g),m=>[+m[1],+m[2]]);
            check(pairs.length>=2**bits);
            if(adc){
                const span=pairs[2*k+1][0]-pairs[2*k][0];
                check(Math.abs(span-244*(1+d)/(2**bits))<.011);
            }else{
                const delta=pairs[2*k][1]-pairs[2*k-1][1];
                check.equal(Math.sign(delta),-Math.sign(1+d));
            }
            check(get('dnl-inl-canvas','trace-0'));
        }
    }
    change('mono-dnl',-1.5);
    change('mono-type','adc');
    check.equal(el('mono-dnl').value,'-1');
    check.equal(parseFloat(el('mono-risk').textContent),0);
    const pair=require('./check-study-figures').studyFigures(17,{15:[2]});
    check.match(pair.get('17-15-1-2').svg,/reversal/i);
}

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(17, {"5":[1,1],"6":[1,2],"7":[1,1],"8":[1,1],"9":[2,1],"10":[1,1],"11":[1],"12":[1,1],"13":[2,1],"14":[1,2]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-17/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    const ladder=panels.get('17-7-1-1').spec.parts;
    verify.equal(ladder.filter(p=>p.key==='resistor').length,8);
    verify.equal(ladder.filter(p=>p.label==='2R').length,5);
    const driver=read(11).context.calculateDriver();
    verify(Math.abs(driver.bw-18*Math.LN2/(Math.PI*1e-6))<0.01);
    const att=read(9).context.calculateAAF();
    verify(Math.abs(att-10*Math.log10(1+(50/24)**8))<1e-8);
    for(const l of [9,14]){
        const key='17-'+l+'-'+(l===9?1:2),doc=read(l).document;
        const field=doc.getElementById('tone-'+key),paths=()=>doc.getElementById('study-'+key+'-2').innerHTML.match(/ d="M [^"]{300,}"/g);
        const initial=paths();
        field.value=l===9?'12':'250';
        field._listeners.get('input').forEach(fn=>fn());
        verify.equal(initial[0],paths()[0]);
        verify.notEqual(initial[2],paths()[2]);
        if(l===9) verify.notEqual(initial[1],paths()[1]);
        else verify.equal(initial[1],paths()[1]);
    }
    console.log('Module 17 verified',panels.size,'rendered panels');
}

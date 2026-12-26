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
    // The histogram lab of 17-18. The bands come from a separate calculation without the lesson's random numbers:
    // the mean of 16 readings fills a missing code to 59% with 0.5 LSB of noise and to 89% with 1 LSB, and never without noise.
    {
        const {document:doc}=read(18),at=id=>doc.getElementById(id);
        const look=(values,dnl,noise,readings)=>{
            for(const [id,v] of [['test-samples',values],['test-dnl-error',dnl],['test-noise',noise],['test-averaging',readings]]){
                at(id).value=String(v);
                at(id)._listeners.get('input').forEach(fn=>fn());
            }
            const [hits,normal]=at('test-hits').textContent.split(' of about ').map(Number);
            verify(normal>0 && Number.isFinite(hits),'17-18 prints no hits');
            verify(Math.abs(hits/normal-1-parseFloat(at('test-measured-dnl').textContent))<0.02,'17-18: hits and DNL do not belong together');
            verify.equal(/\b32\b/.test(at('test-missing').textContent),hits===0,'17-18: list of codes without a hit');
            verify(Math.abs(normal-values/76)<4*Math.sqrt(values/76/62)+1.5,'17-18: the ramp has to cross 76 codes');
            verify.equal(at('test-scatter').textContent,'±'+(100/Math.sqrt(normal)).toFixed(0)+'%','17-18: scatter of a normal code');
            if(!noise&&dnl===1)verify.equal(at('test-missing').textContent,'Code 33','17-18: code 33 takes up the difference');
            return [hits,normal];
        };
        for(const [values,dnl,noise,readings,share] of [[10000,-1,.5,1,0],[10000,-1,0,16,0],[20000,-1,.5,16,.59],[20000,-1,1,16,.89],[20000,-.5,0,1,.5],[20000,1,0,1,2],[20000,0,0,1,1],[20000,0,.5,4,1]]){
            const [hits,normal]=look(values,dnl,noise,readings),wide=3.5*Math.sqrt(Math.max(share,.02)/normal);
            verify(share?Math.abs(hits/normal-share)<wide:hits===0,'17-18 at '+[values,dnl,noise,readings]+': '+hits+' of '+normal+' hits, expected a share of '+share);
        }
    }
    // The numbers that the text of 17-18 takes from its lab. A count of 2,000/76 scatters by its root.
    {
        const text=require('fs').readFileSync(require('path').join(__dirname,'../lessons/module-17/lesson-18.html'),'utf8').replace(/&nbsp;/g,' ').replace(/&minus;/g,'−');
        const tail=z=>{let s=0;for(let x=z;x<9;x+=1e-3)s+=Math.exp(-x*x/2)*1e-3;return 2*s/Math.sqrt(2*Math.PI)},normal=2000/76;
        for(const words of ['about '+10*Math.round(10*.59)+'% of its normal hits','a DNL of about −'+(1-.59).toFixed(1)+' LSB for code 32','about −'+(1-.89).toFixed(1)+' LSB is left on average','about '+Math.round(60*tail(.3*Math.sqrt(normal)))+' of the 60 good codes','only about '+Math.round(normal)+' hits'])
            verify(text.includes(words),'17-18 does not say: '+words);
    }
    console.log('Module 17 verified',panels.size,'rendered panels');
}

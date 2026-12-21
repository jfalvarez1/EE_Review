'use strict';
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const html=fs.readFileSync('lessons/module-11/lesson-11.html','utf8');
assert(!/<svg|More harmonics|Significant harmonics|10-15 dB|Peak transition current/.test(html));
assert(html.includes('10–90%') && html.includes('continuous conduction') && html.includes('100 MHz'));
const {context,document}=createLessonContext(html);
const el=k=>document.getElementById('emi-'+k);
const set=(k,x)=>{el(k).value=String(x)};
const move=(k,x)=>{set(k,x);el(k)._listeners.get('input').forEach(f=>f())};
const near=(a,b)=>assert(Math.abs(a-b)<1e-9*Math.abs(b),a+' ≠ '+b);
for(const [k,x] of Object.entries({fsw:1e6,tr:1e-8,v:3.3,cload:20e-12,edge:10,buck:500}))set(k,x);
for(const code of extractScripts(html))vm.runInContext(code,context);
for (const ns of [5,50,10]) {
    move('edge',ns);
    assert.strictEqual(el('edge-val').textContent,ns+' ns');
    const bw=Math.log(9)*1000/(2*Math.PI*ns);
    const db=-10*Math.log10(1+(100/bw)**2);
    assert(el('edge-plot').innerHTML.includes('<svg'));
    assert(el('edge-plot').innerHTML.includes(bw.toFixed(1)+' MHz'));
    assert(el('edge-plot').innerHTML.includes(db.toFixed(1)+' dB'));
}
for (const [khz,uH,W] of [[100,50,0.2],[1000,5,2],[500,10,1]]) {
    move('buck',khz);
    assert.strictEqual(el('buck-val').textContent,khz+' kHz');
    const plot=el('buck-plot').innerHTML;
    assert(plot.includes('<svg') && plot.includes(uH.toFixed(1)+' µH') && plot.includes(W.toFixed(2)+' W'));
}
const m=context.calculateEMI();
near(m.bw,Math.log(9)/(2*Math.PI*1e-8));
near(m.avg,0.00528);
near(m.pDynamic,0.0002178);
set('tr',3e-7);
assert.strictEqual(context.calculateEMI(),null);
set('tr',0);
assert.strictEqual(context.calculateEMI(),null);
console.log('PASS - edge response, rise interval, load power, scope warnings and buck frequency tradeoffs.');

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(11, {"5":[2],"6":[1,1],"7":[2,1],"8":[1,1],"9":[1,2],"10":[1,1],"12":[1,1],"13":[1,1],"14":[1,1]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-11/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    const system=read(7);
    for(const angle of [10,30,45,60,76,90]){
        system.document.getElementById('st-pm').value=String(angle);
        const {os,y,bw}=system.context.calculateStability();
        verify(Math.abs(y(0))<1e-9 && Math.abs(y(50)-1)<1e-6 && bw>0);
        const peak=Math.max(...Array.from({length:4001},(_,i)=>y(i/1000)));
        verify(Math.abs((peak-1)*100-os)<0.01);
        if(angle===60)verify(Math.abs(os-8.77)<0.1);
    }
    const a=read(9);
    a.document.getElementById('rs-fsig').value='1000000';
    a.document.getElementById('rs-fs').value='8000000';
    verify(Math.abs(a.context.calculateResSpeed()*1e12-2.429)<0.001);
    const amp=read(10);
    for(const [kind,expected] of [['A',0.25],['B',Math.PI/4],['AB',Math.PI/4/1.1],['D',0.9]]){
        amp.document.getElementById('el-class').value=kind;
        amp.document.getElementById('el-pout').value='9';
        verify(Math.abs(amp.context.calculateEffLin()-expected)<1e-6);
    }
    verify.equal(panels.get('11-14-2-1').spec.parts.filter(p=>p.key==='resistor').length,2);
    console.log('Module 11 verified',panels.size,'rendered panels');
}

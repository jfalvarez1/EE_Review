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

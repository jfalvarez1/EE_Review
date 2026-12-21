'use strict';
const assert=require('assert'), fs=require('fs'), vm=require('vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {issues}=require('./test-diagram-geometry');
const {faults}=require('./test-grid-figures');
const close=(x,y)=>assert(Math.abs(x-y)<1e-7, x+' vs '+y);
for (const [index,id] of ['ldo','buck','boost','fly'].entries()){
    const html=fs.readFileSync('lessons/module-13/lesson-0'+(index+1)+'.html','utf8');
    assert(!/createElementNS|<canvas|pmosLdo\(/.test(html),'Retire the legacy drawing '+id);
    assert(html.includes('response-pair'));
    const {context,document}=createLessonContext(html);
    vm.runInContext(fs.readFileSync('assets/component-models.js','utf8'),context);
    const el=k=>document.getElementById(k);
    let spec,svg;
    const draw=context.ComponentModels.diagram;
    context.ComponentModels.diagram=d=>{spec=d;svg=draw(d);return svg};
    const controls=[];
    for(const [tag] of html.matchAll(/<input [^>]*type="range"[^>]*>/g)){
        const get=k=>tag.match(new RegExp(k+'="([^"]+)"'))[1],e=el(get('id'));
        e.value=get('value');
        controls.push([e,get('id'),get('min'),get('max'),get('value')]);
    }
    for(const code of extractScripts(html))vm.runInContext(code,context);
    assert.deepStrictEqual(issues({spec,svg}),[],id+' geometry');
    const run=()=>context[id+'Response']();
    const m=run();
    if(index===0){
        close(m.pout,0.66);close(m.pdiss,1.74);close(m.eff,27.5);
        assert(html.includes('source <span class="mono">vin') && html.includes('+ input <span class="mono">fb'));
        const joined=points=>spec.wires.some(w=>JSON.stringify(w)===JSON.stringify(points));
        assert(joined([[160,105],[160,119],[285,119]]),'pass drain to output');
        assert(joined([[226,119],[226,160]]),'output capacitor top');
        assert(joined([[226,210],[226,245]]),'output capacitor ground');
        assert(joined([[62,164],[62,213],[160,213]]),'divider to noninverting input');
        el('ldo-vin').value='3';
        const drop=run();
        close(drop.actual,2.7);assert(drop.eff<=100 && drop.pdiss>=0 && !drop.regulated);
        el('ldo-vin').value='12';
    }else{
        close(m.d,[0,5/12,7/12,0.5][index]);assert(m.pp>0);
        if(index===1)close(m.pp,1/(8*500000*47e-6));
        if(index===2)close(m.avg,1.2);
        if(index===3){close(m.peak,1); close(m.vds,240)}
        if(index<3){
            const e=el(id+'-vout'),orig=e.value;e.value=el(id+'-vin').value;
            assert.equal(run(),null);assert(!el(id+'-scope').innerHTML.includes('<svg'));e.value=orig;
        }
    }
    for(const [e,key,...values] of controls)for(const v of values){
        e.value=v;
        e._listeners.get('input').forEach(fn=>fn());
        assert(el(key+'-val').textContent.length,key);
        const model=run();
        if(key==='ldo-reject'){
            close(parseFloat(el('ldo-residual').textContent),Number((50/10**(Number(v)/20)).toPrecision(3)));
            assert.deepStrictEqual(faults(el('ldo-psrr').innerHTML),[]);
        }
        if(index===0){
            const get=k=>Number(el('ldo-'+k).value);
            close(model.actual,Math.min(get('vout'),get('vin')-0.001*get('dropout')));
            close(model.pdiss,(get('vin')-model.actual)*get('iload')*0.001);
        } else if(model) {
            const get=k=>Number(el(id+'-'+k).value);
            const r=get('vout')/get('vin');
            close(model.d,index===1?r:index===2?1-1/r:r/(r+get('turns')));
            if(index===1)close(model.pp,get('iout')/(8*get('fsw')*1000*47e-6));
            if(index===2)close(model.avg,get('iout')*r/1000);
            if(index===3)close(model.peak,2*get('pout')/(get('vin')*model.d));
        }
        if(model){
            const out=el(id+'-scope').innerHTML;
            assert(out.includes('data-mark="output"') && !/undefined|NaN|Infinity/.test(out));
            assert.deepStrictEqual(faults(out),[],key+' '+v);
        }
    }
}
console.log('PASS - LDO, buck, boost and flyback connections, scope traces, limits and controls.');

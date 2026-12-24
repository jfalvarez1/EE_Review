'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(9, {"6":[1,1,2],"7":[1,1,1],"8":[1,2],"9":[1,1],"10":[1,1,2],"11":[1,1,1],"12":[1,1,1],"13":[1,1,2],"14":[1,1,1],"15":[1,1,1]});
    const verify = require('assert');
    const read=l=>require('./test-diagram-geometry').render(require('path').join(__dirname,'../lessons/module-09/lesson-'+String(l).padStart(2,'0')+'.html'),undefined,true);
    // Compare samples used by the plot to the poles of the parallel RLC circuit.
    // 09-09. The loop picture: which signal ends at which box.
    {
        const art=read(9).document.getElementById('study-9-9-2-1').innerHTML;
        const at=t=>name=>Number(t.match(new RegExp(' '+name+'="([-\\d.]+)"'))[1]);
        const boxes=[...art.matchAll(/<rect [^>]*>/g)].map(m=>at(m[0])).map(g=>[g('x'),g('y'),g('width'),g('height')]);
        const names=[...art.matchAll(/<text ([^>]*font-weight[^>]*)>([^<]*)</g)].map(m=>[m[2],at(' '+m[1])]);
        const boxOf=(x,y,d)=>{const i=boxes.findIndex(([a,b,w,h])=>x>=a-d&&x<=a+w+d&&y>=b-d&&y<=b+h+d);return names.find(([,g])=>i>=0&&g('x')>boxes[i][0]&&g('x')<boxes[i][0]+boxes[i][2]&&g('y')>boxes[i][1]&&g('y')<boxes[i][1]+boxes[i][3])?.[0]};
        const arrows={};
        for(const m of art.matchAll(/<polygon points="([-\d.]+),([-\d.]+) [^"]*" fill="([^"]+)"/g))(arrows[m[3]]??=[]).push(boxOf(Number(m[1]),Number(m[2]),3)??'out');
        const color=label=>art.match(new RegExp('fill="(#\\w+)"[^>]*>'+label+'<'))[1];
        verify.equal(boxes.length,3);
        verify.deepEqual(arrows[color('Input clock')].sort(),['Controlled delay line','Phase detector'],'the input clock goes to both');
        verify.deepEqual(arrows[color('Delayed clock out')].sort(),['Phase detector','out'],'the delayed edge goes back to the detector and out');
        verify.deepEqual(arrows[color('Loop controller')],['Loop controller','Controlled delay line'],'the correction goes down');
    }
    const tank=read(1);
    const {issues}=require('./test-diagram-geometry');
    for(const name of ['colpitts-build', ...[1,2,3,4,5].map(i=>'lc-lab-diagram-'+i)]){
        const panel=tank.figures.get(name);
        verify(panel?.spec,name);
        verify.deepEqual(issues(panel),[],name+' geometry');
    }
    const build=tank.figures.get('colpitts-build');
    verify.equal(build.svg,tank.figures.get('lc-lab-diagram-2').svg);
    const {checkDrawings}=require('./check-diagram-nets');
    // Shunt Q1 from emitter to collector and prove the kit detects it.
    const bad={...build.spec,wires:[...build.spec.wires,[[170,210],[170,117]]]};
    verify(checkDrawings('colpitts',[bad]).findings.some(f=>f.kind==='SHORT'));
    const lc=key=>tank.document.getElementById('lc-'+key);
    const samples=[];
    tank.context.AD.plotData=(ctx,axes,t,v)=>samples.push({t,v});
    for(const g of [0,1,1.15,1.3]) for(const q of [10,50,200]){
        lc('type').value=String(g);
        lc('q').value=String(q);
        lc('q')._listeners.get('input').forEach(fn=>fn());
        const {t,v}=samples.pop();
        const L=10e-6,C=100e-12,R=q*Math.sqrt(L/C);
        const a=(g-1)/(2*R*C),wd=Math.sqrt(1/(L*C)-a*a);
        verify.equal(t[0],0);
        verify.equal(t.at(-1),2e-6);
        verify.match(lc('startup').textContent,g===1?/Constant/:g>1?/Double/:/Half/);
        t.forEach((time,i)=>{
            const expected=0.1*Math.exp(a*time)*Math.sin(wd*time);
            verify(Math.abs(expected-v[i])<1e-10 && Math.abs(v[i])<=0.5);
        });
    }
    lc('l').value='0';
    lc('l')._listeners.get('input').forEach(fn=>fn());
    verify(lc('plot').hidden && lc('freq').textContent==='—');
    const tankHTML=require('fs').readFileSync('lessons/module-09/lesson-01.html','utf8');
    const answer=id=>{
        const block=tankHTML.split("id: '"+id+"'")[1].split('explanation:')[0];
        return Number(block.match(/expected: ([\d.]+),/)[1]);
    };
    const L=100e-6,C=1e-9,R=10;
    verify(Math.abs(answer('M11L1-3')-2e6*Math.PI*Math.sqrt(L*C))<0.001);
    verify(Math.abs(answer('M11L1-6')-100/Math.PI)<0.01);
    const tau=2*L/R;
    verify(Math.abs(answer('SIM-M11L1-3')-tau*Math.sqrt(1/(L*C)-1/tau**2)/(2*Math.PI))<0.01);
    const rcFreq=1/(2*Math.PI*1e4*10e-9);
    verify(Math.abs(answer('SIM-M11L1-4')-rcFreq/Math.sqrt(6))<0.01);
    verify(Math.abs(answer('SIM-M11L1-5')-rcFreq/1000)<0.01);
    const loop=read(6);
    for(const angle of [30,45,60,75]){
        loop.document.getElementById('pll-pm').value=String(angle);
        const {r,c1,c2}=loop.context.calculatePLL();
        const w=2*Math.PI*1e5;
        const re=r/(r*r+1/(w*c1)**2), im=w*c2+1/(w*c1)/(r*r+1/(w*c1)**2);
        verify(Math.abs(1e-3*50e6/100/(w*Math.hypot(re,im))-1)<1e-9,'unity at requested crossover');
        verify(Math.abs(90-Math.atan2(im,re)*180/Math.PI-angle)<1e-8,'phase margin');
    }
    const jit=read(7);
    const variance=2*(1e-11*1e4*0.9+1e-13*(1e7-1e5));
    verify(Math.abs(jit.context.calculateJitter()*(2*Math.PI*1e8)/Math.sqrt(variance)-1)<1e-9);
    // A signed route difference affects setup and hold in opposite directions.
    const clock=read(8);
    verify.equal(clock.context.ResponseLabs.pages.get('9-8'),'edge');
    const timingHTML=require('fs').readFileSync('lessons/module-09/lesson-08.html','utf8');
    verify.match(timingHTML,/<section class="response-lab" data-keep-signal-lab/);
    // A second mount must still stop at the generated lab.
    clock.context.ResponseLabs.mount({querySelector(selector){
        verify.equal(selector,'.response-lab:not([data-keep-signal-lab])');
        return {};
    }},9,8);
    const el=name=>clock.document.getElementById('skew-'+name);
    const run=changes=>{
        for(const name of ['l1','l2','freq','tpd','th','tsu','dmin','dmax','bound'])
            el(name).value=String(changes[name]??el(name).defaultValue);
        return clock.context.calculateSkew();
    };
    const near=(a,b)=>verify(Math.abs(a-b)<1e-7,a+' vs '+b);
    for(const [inputs,setup,hold] of [
        [{},300+850/25.4,300-850/25.4],
        [{l2:180},300+13600/25.4,300-13600/25.4],
        [{l1:180,l2:100},300-13600/25.4,300+13600/25.4],
        [{l2:180,freq:'10M'},90300+13600/25.4,300-13600/25.4],
        [{l2:400,dmin:2500,dmax:8000},1500+51000/25.4,2300-51000/25.4],
        [{l1:0,l2:0,tsu:0,th:0},800,500],
        [{l1:0,l2:25.4,tpd:300},600,0],
        [{l1:25.4,l2:0,tpd:300},0,600],
        [{l1:0,l2:0,bound:100},200,200],
        [{l1:0,l2:0,bound:301},-1,-1],
        [{freq:'200M',dmax:4350,th:300,l2:100},150,200]
    ]){
        const timing=run(inputs);
        near(timing.setup,setup);
        near(timing.hold,hold);
        verify.equal(timing.pass,setup>=0&&hold>=0);
        const svg=el('view').innerHTML;
        verify.match(svg,/aria-label="Calculated slack/);
        for(const [label,slack] of [['Setup',setup],['Hold',hold]]){
            const bar=svg.match(new RegExp('<rect x="([^"]+)" y="[^"]+" width="([^"]+)"[^>]*data-mark="'+label+'"'));
            verify(bar,label);
            const delta=Math.max(-1000,Math.min(1000,slack))*0.13;
            verify(Math.abs(+bar[1]-160-Math.min(0,delta))<0.006);
            verify(Math.abs(+bar[2]-Math.abs(delta))<0.006);
        }
    }
    verify(!run({dmax:9900}).pass);
    verify.match(el('results').innerHTML,/None/);
    for(const invalid of [{l1:-1},{dmin:9500},{dmin:-1},{freq:0},{tpd:0},{th:''},{bound:-1},{tsu:'500ps'},{freq:'1e400'}]){
        verify.equal(run(invalid),undefined);
        verify.equal(el('view').innerHTML,'');
        verify.equal(el('results').innerHTML,'');
    }
    run({});
    const fire=(name,event)=>el(name)._listeners.get(event).forEach(fn=>fn());
    el('range2').value='180';
    fire('range2','input');
    verify.match(el('status').textContent,/Hold fails/);
    fire('swap','click');
    verify.match(el('status').textContent,/Setup fails/);
    fire('reset','click');
    verify.equal(el('l2').value,'105');
    verify.match(el('status').textContent,/Both checks pass/);

    // Legacy option lists in the clock module store an index named correct.
    const norm=opts=>clock.context.window.ExerciseWidget.normalise(opts).choices.map(o=>o.correct).join();
    for(const i of [0,1]){
        const item={type:'choice',options:['x','y'],correct:i};
        verify.equal(norm(item),i?'false,true':'true,false');
        verify.equal(norm({...item,answer:1-i}),i?'true,false':'false,true');
        verify.equal(norm({...item,correctAnswer:1-i}),i?'true,false':'false,true');
    }
    verify.equal(norm({options:[{text:'x',correct:true},{text:'y'}],correct:1}),'true,false');
    const ssc=read(15);
    for(const [kind,low,high] of [['center',99.5,100.5],['down',99.5,100],['up',100,100.5]]){
        ssc.document.getElementById('ssc-profile').value=kind;
        const delta=ssc.context.calculateSSC();
        verify(Math.abs(delta-(1/low-1/high)*1e-6)<1e-20);
    }
    verify.equal(panels.get('9-11-2-1').spec.parts.filter(p=>p.key==='crystal').length,1);
    verify.match(panels.get('9-12-2-1').svg,/Valid/);
    console.log('Module 09 verified',panels.size,'rendered panels');
}

'use strict';
const {verify}=require('./test-astra-module-31');
const fs=require('node:fs'),assert=require('node:assert/strict');
const lesson=n=>fs.readFileSync('lessons/module-32/lesson-'+String(n).padStart(2,'0')+'.html','utf8');
// When two panels overlap the viewport, keep the floating link clear of
// both. A queued delivery from a previous lesson must not hide navigation.
{
    const fab={style:{},hidden:false},panels=[{},{}];
    const globals={window:{},document:{getElementById:()=>fab},
        IntersectionObserver:class {
            constructor(callback){this.callback=callback;this.panels=[]}
            observe(panel){this.panels.push(panel)}
            disconnect(){this.panels=[]}
        }};
    require('node:vm').runInNewContext(fs.readFileSync('assets/curriculum.js','utf8'),globals);
    const router=globals.window.Router;
    router.clearLessonFigures({querySelectorAll:()=>panels});
    const observer=router.figureObserver;
    assert.deepEqual(observer.panels,panels);
    const show=(i,on)=>observer.callback([{target:panels[i],isIntersecting:on}]);
    show(0,true);show(1,true);show(0,false);
    assert.equal(fab.style.visibility,'hidden');
    show(1,false);
    assert.equal(fab.style.visibility,'');
    router.updateNextFab(null,null);
    show(1,true);
    assert.equal(observer.panels.length,0);
    assert.equal(fab.style.visibility,'');
}
// Exactly six directed transitions for three states and a binary input.
{
    const {createLessonContext,extractScripts}=require('./validate-schematics');
    const source=lesson(7),{context,document}=createLessonContext(source);
    context.EngineeringLab=()=>{};
    context.ExerciseWidget=function(){};
    require('node:vm').runInContext(extractScripts(source).join('\n'),context);
    const diagram=document.getElementById('sequence-states').innerHTML;
    assert.match(diagram,/aria-label="Three states/);
    assert.equal((diagram.match(/<circle /g)||[]).length,3);
    assert.equal((diagram.match(/<polygon /g)||[]).length,6);
    assert.deepEqual([...diagram.matchAll(/>([01] \/ [01])<\/text>/g)].map(m=>m[1]),
        ['0 / 0','1 / 0','0 / 0','1 / 0','0 / 0','1 / 1']);
}
const timing=lesson(8);
for(const [d,s] of [[0.5,1],[0.5,0.875]]){
    const {createLessonContext,extractScripts}=require('./validate-schematics');
    const {context}=createLessonContext(timing);
    let model;
    context.EngineeringLab=(_,fn)=>{model=fn};
    context.ExerciseWidget=function(){};
    require('node:vm').runInContext(extractScripts(timing).join('\n'),context);
    const [svg]=model(d,s,context.StudyPlot);
    const bars=[...svg.matchAll(/<rect x="([^"]+)" y="109" width="([^"]+)"/g)];
    assert.equal(bars.length,2);
    assert.equal(+bars[1][2],+bars[0][2],'Hold shading must stop at latest data, skew '+s);
}
for(const [n,words] of [
    [1,['arithmetic right shift','toward zero','0xEC']],
    [2,['As built','open wire','pull-down']],
    [3,['NAND','NOR','modulo 2','−8 − 1']],
    [4,['select','0xC5','g.green']],
    [5,['JK','ripple counter','edge 12']],
    [6,['continuous assignment','[7:0]','Program']],
    [7,['most recent reset','<table','State 2']],
    [8,['Setup slack','Hold slack','−0.350']],
    [9,['seal-in','scan','interlock','60 ms']],
    [10,['scan chain','capture','coverage','50.125']],
    [11,['255.255.255.192','firewall','availability','wide area network']],
    [12,['Hamming','CRC','UTF-8','entropy']],
    [13,['rate monotonic','hit time','priority inversion','n log n']]
])for(const word of words)assert(lesson(n).includes(word),'32-'+n+' needs '+word);
const map=fs.readFileSync('assets/study.js','utf8');
for(const [skill,n] of [['Relay and ladder logic',9],['Programmable controllers',9],['Testability',10]]){
    const row=map.split('\n').find(line=>line.includes('["'+skill+'","P"'));
    assert(row && row.includes('"32.'+n+'"'),skill);
}
verify(32,[
    (s,f)=>{
        const unsigned=s<0?s+256:s;
        return [unsigned,s*2**(-f),2**(-f)];
    },
    (pair,c)=>[Number(pair>0&&!c),Number(pair>0&&!c),Number(pair>=2||pair===1&&!c)],
    (a,b)=>{
        const signed=n=>n>=8?n-16:n;
        const sum=signed(a)+signed(b);
        return [(a+b)%16,Number(a+b>=16),Number(sum>7||sum< -8),sum];
    },
    (off,on)=>{
        let low=0;
        for(let t=0.5;t<10;t++)if(!(t<off||t>=on))low++;
        return [low,0];
    },
    (n,clear,svg)=>{
        const edges=Array.from({length:19},(_,i)=>i);
        const requests=edges.filter(i=>i && i!==clear && (i<clear?i:i-clear)%n===0);
        assert.deepEqual([...svg.matchAll(/data-request="(\d+)"/g)].map(m=>Number(m[1])),requests);
        return [...edges.map(i=>i<clear?i%n:(i-clear)%n),...requests];
    },
    (mask,address)=>{
        const table=mask.toString(2).padStart(8,'0').split('').reverse().map(Number);
        const errors=table.filter((b,i)=>b!==Number(i.toString(2).split('1').length>2)).length;
        return [table[address],errors,...table];
    },
    (word,used)=>{
        const bits=word.toString(2).padStart(6,'0').slice(0,used);
        const states=Array.from(bits,(_,i)=>{const s=bits.slice(0,i+1);return s.endsWith('10')?2:s.endsWith('1')?1:0});
        const pulses=Array.from(bits,(_,i)=>Number(bits.slice(0,i+1).endsWith('101')));
        return [pulses.filter(Boolean).length,...states,...pulses];
    },
    (d,s,svg,result)=>{
        const bars=[...svg.matchAll(/<rect x="([^"]+)" y="109" width="([^"]+)"[^>]*fill="#ff7378"/g)];
        const expected=[[0.5,Math.min(s+0.3,d+0.6)],[4.5+s,0.6+d]].filter(([a,b])=>b>a+1e-9);
        assert.equal(bars.length,expected.length);
        for(const [i,[a,b]] of expected.entries()){
            assert(Math.abs((bars[i][1]-61)/47-a)<1e-9);
            assert(Math.abs(+bars[i][2]/47-(b-a))<1e-9);
        }
        assert(result.includes('Setup slack')&&result.includes('Hold slack'));
        return [3.9+s-d,0.2-s];
    },
    (length,k,svg,result)=>{
        const run=[0,1,1,1,0,...Array(4).fill(Number(length>=5))];
        assert.equal((svg.match(/data-scan=/g)||[]).length,8);
        assert(result.includes('Run '+run[k]));
        return [run[k-1],run[k],...run.slice(1)];
    },
    (chains,patterns,svg,result)=>{
        const depth=Math.floor(99999/chains)+1;
        const clocks=depth+patterns*(depth+1);
        assert(result.includes((clocks/20000).toFixed(3)+' ms'));
        return [depth,clocks,clocks/20000];
    },
    // 32-11. Bit masks instead of division.
    (prefix,last,svg,result)=>{
        const hosts=2**(32-prefix)-1,mask=255-hosts,start=21&mask;
        const reserved=(last&hosts)===0||(last&hosts)===hosts,same=(last&mask)===start;
        const code=last===21?0:reserved?3:same?1:2;
        assert(result.includes(['Address clash','straight through the switch','need a router','is reserved'][code]));
        return [start,hosts-1,code];
    },
    // 32-12. The three parity equations written out, and the flipped place read back directly.
    (data,flip,svg,result)=>{
        const [a,b,c,d]=[8,4,2,1].map(w=>Number((data&w)>0));
        const word=[a^b^d,a^c^d,a,b^c^d,b,c,d];
        assert(result.includes('Sent '+word.join('')+' '));
        const got=word.map((bit,i)=>i+1===flip?1-bit:bit);
        assert(result.includes('Got '+got.join('')+' '));
        assert.equal(result.includes('No error found'),flip===0);
        return [word.reduce((s,bit)=>2*s+bit,0),flip];
    },
    // 32-13. The response time equation instead of a millisecond-by-millisecond timeline.
    (fast,slow,svg,result)=>{
        let finish=slow;
        for(let i=0;i<50;i++)finish=slow+Math.ceil(finish/10)*fast;
        const ok=finish<=15;
        assert.equal(result.includes('in time'),ok);
        return [10*fast+20*slow/3,ok?finish:0];
    }
]);

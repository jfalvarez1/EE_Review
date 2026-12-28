'use strict';
const {verify}=require('./test-astra-module-31');
const {picture,close,one,colors,answers,says}=require('./lab-picture');
const fs=require('node:fs'),assert=require('node:assert/strict');
const lesson=n=>fs.readFileSync('lessons/module-32/lesson-'+String(n).padStart(2,'0')+'.html','utf8');
// MC/DC: for each condition, two tests differ only there and give different results.
const shows=(tests,rule,n)=>Array.from({length:n},(_,i)=>i).every(i=>tests.some(a=>tests.some(b=>rule(a)!==rule(b)&&a.every((v,k)=>(v!==b[k])===(k===i)))));
// When two panels overlap the viewport, keep the floating link clear of
// both. A queued delivery from a previous lesson must not hide navigation.
{
    const plain=()=>({matches:()=>false}),away=new Set(),panels=[plain(),plain()];
    const fab={hidden:false,getBoundingClientRect:()=>({left:314,top:588,right:366,bottom:640}),
        classList:{add:c=>away.add(c),remove:c=>away.delete(c),contains:c=>away.has(c)}};
    // The page looks in the next frame, and the link comes back after a wait. settle() lets all of that pass.
    let jobs=[];
    const later=run=>{const job={run};jobs.push(job);return job},quiet=class {observe(){} disconnect(){}};
    const settle=()=>{while(jobs.length){const now=jobs;jobs=[];now.forEach(job=>job.run&&job.run())}};
    const page=list=>({querySelectorAll:s=>s==='[data-clear-navigation]'?list:[]});
    const globals={window:{addEventListener(){}},document:{getElementById:()=>fab,addEventListener(){}},
        AbortController,ResizeObserver:quiet,MutationObserver:quiet,requestAnimationFrame:later,
        setTimeout:later,clearTimeout:job=>{if(job)job.run=null},
        IntersectionObserver:class {
            constructor(callback){this.callback=callback;this.panels=[]}
            observe(panel){this.panels.push(panel)}
            disconnect(){this.panels=[]}
        }};
    require('node:vm').runInNewContext(fs.readFileSync('assets/curriculum.js','utf8'),globals);
    const router=globals.window.Router;
    router.clearLessonFigures(page(panels));
    const observer=router.figureObserver;
    assert.deepEqual(observer.panels,panels);
    const show=(i,on)=>{observer.callback([{target:panels[i],isIntersecting:on}]);settle()};
    show(0,true);assert(away.has('is-away'));
    show(1,true);show(0,false);
    assert(away.has('is-away'),'the link covers the second figure');
    show(1,false);
    assert(!away.has('is-away'),'the link does not come back');
    router.updateNextFab(null,null);
    show(1,true);
    assert.equal(observer.panels.length,0);
    assert(!away.has('is-away'),'a message from the lesson before hides the link');
    // A slider replaces the chart inside its box. Watch the box, or the link covers the chart after the first move.
    const box={},chart={matches:s=>s==='.ga-scope',parentElement:{closest:s=>s==='[id]'?box:null}};
    fab.hidden=false;router.clearLessonFigures(page([chart]));
    assert.equal(router.figureObserver.panels.length,1);
    assert.equal(router.figureObserver.panels[0],box);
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
// 32-23. Two ways to save into one segment. The flash is played save by save: a place takes one entry, and an erase empties all 32.
{
    const {createLessonContext,extractScripts}=require('./validate-schematics');
    const source=lesson(23),{context,document}=createLessonContext(source);
    context.EngineeringLab=()=>{};
    context.ExerciseWidget=function(){};
    require('node:vm').runInContext(extractScripts(source).join('\n'),context);
    const at=part=>document.getElementById('study-32-23-fill-'+part),press=part=>at(part)._listeners.get('click').forEach(fn=>fn());
    const flash=()=>({places:Array(32).fill(false),erases:0}),erase=f=>{f.places.fill(false);f.erases++};
    let upper=flash(),lower=flash(),saves=0;
    const save=()=>{
        saves++;
        if(upper.places.some(Boolean))erase(upper);
        upper.places[0]=true;
        if(lower.places.every(Boolean))erase(lower);
        lower.places[lower.places.indexOf(false)]=true;
    };
    const look=()=>{
        const svg=at('view').innerHTML,boxes=[...svg.matchAll(/<rect [^>]*data-mark="(used|free)"/g)].map(m=>m[1]==='used');
        assert.deepEqual(boxes,[...upper.places,...lower.places],'32-23: places after '+saves+' saves');
        assert.deepEqual([...svg.matchAll(/>Erases: (\d+)</g)].map(m=>+m[1]),[upper.erases,lower.erases],'32-23: erases in the drawing after '+saves+' saves');
        assert.equal(at('result').textContent,'Saves: '+saves+' · Erases: '+upper.erases+' above, '+lower.erases+' below');
    };
    look();assert(source.includes('>'+at('result').textContent+'</p>'),'32-23: the page opens with another result');
    let first=0;
    for(let i=0;i<70;i++){press('one');save();look();if(!first&&lower.erases)first=saves}
    assert(source.includes('<p>The '+first+'rd save. The 32 places are full by then')&&source.includes('the firmware has already erased the upper segment '+(first-1)+' times'),'32-23: first erase at save '+first);
    for(let i=0;i<9;i++){press('ten');for(let k=0;k<10;k++)save();look()}
    press('reset');upper=flash();lower=flash();saves=0;look();
}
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
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y);
// The main loop reads, adds one and writes. One interrupt adds one somewhere in the same pass. How often is the sum one short?
const seenShares=new Map();
function lostShare(passes,open){
    const key=passes+'/'+open;if(seenShares.has(key))return seenShares.get(key);
    const pass=1e6/passes,step=0.25;let lost=0,runs=0;
    for(let at=step/2;at<pass;at+=step){
        let memory=5,copy;
        for(const [,what] of [[0,'read'],[open,'write'],[at,'interrupt']].sort((a,b)=>a[0]-b[0])){
            if(what==='read')copy=memory;else if(what==='write')memory=copy+1;else memory++;
        }
        lost+=7-memory;runs++;
    }
    seenShares.set(key,lost/runs);return lost/runs;
}
// Read the two bytes of a counter, lower one first, while an interrupt adds one in between. How many of all values come out wrong?
const torn=(()=>{let wrong=0;for(let v=0;v<65536;v++){const got=256*(((v+1)&65535)>>8)+(v&255);if(got!==v&&got!==((v+1)&65535))wrong++}return wrong/65536})();
for(const [n,fe,pe] of [
    [14,9*4096+10000-2*4096,80+0.02*2*80],[15,100*40/(40+10),100*0.05*0.9/(0.05*0.9+0.95*0.1)],
    [16,Math.floor(Math.log2(4000))+1,2**Math.ceil(Math.log2(2000*0.06+1))],[17,30/500*2*1000,1/(0.1+0.9/8)],[18,120000+4000,32768-4000-16000-5000],
    [19,1000*64/(115200/10),100*(80000*3e-6+8000*5e-6)],[20,75000*32/8192-75000*8/8192,0.15*120+0.85*2],
    [21,1000+(0xe0c<<20>>20),(0x12ffc-(0xffc<<20>>20))/4096],[22,8192-600-1400,(64-16)*1024-9000-1200],
    [23,0xf0&0x3c,400e6*8*8/(8+12)/1e9],[24,2**10-(10+1),25*(2+1)+10*(4+1)+5*(8+1)],
    [25,0x5a^0x3c^0xf0,Math.ceil(60/8)+2],
    // The gap from 4 to 8, counted from the numbers themselves, and the count that stops, by running every addition.
    [26,(()=>{const kept=[];for(let k=0;k<=4096;k++){const x=4+k/1024;if(Number.isInteger(x*2**(7-2)))kept.push(x)}return 1/(kept[1]-kept[0])})(),(()=>{const step=Math.fround(.01);let t=0;for(;;){const next=Math.fround(t+step);if(next===t)return t;t=next}})()],
    [28,3600*800*lostShare(50,4),1/(500*lostShare(100,0.5)*torn)/3600],
    [27,[[0,1],[1,3],[3,1],[3,0]].filter(([from,to])=>(from^to)===3).length,(()=>{const x=0,y2=0,y1=1,or=(...terms)=>terms.some(Boolean)?1:0;return 2*or(!x&&y1,x&&y2,y2&&y1)+or(x&&!y2,!x&&y1,!y2&&y1)})()]
]){
    answers('lessons/module-32/lesson-'+n+'.html',fe,pe);
    // A whole number is a count, a size or an address. One too many is wrong, so it has no tolerance.
    const stored=[...lesson(n).matchAll(/"expected":([\d.]+)/g)].map(m=>Number(m[1]));
    [fe,pe].forEach((want,i)=>{if(Number.isInteger(want))assert.equal(stored[i],want,'32-'+n)});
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
    },
    // 32-14. Bit masks on the byte address, with the map written frame by frame.
    (address,program,svg,result)=>{
        const bytes=address*1024,page=bytes>>12,offset=(bytes&4095)/1024;
        const holder={2:[1,0],5:[1,1],6:[2,0],1:[2,1],7:[3,0],3:[3,1]};
        let real=-1;
        for(const [frame,[who,which]] of Object.entries(holder))if(who===program&&which===page)real=(frame<<12|bytes&4095)/1024;
        if(page===3)real=(4<<12|bytes&4095)/1024;
        assert.equal(result.includes('page fault'),real<0);
        const p=picture(svg),pages=p.rects.filter(r=>r.x===12),frames=p.rects.filter(r=>r.x===232),home=real<0?-1:Math.floor(real/4);
        assert.equal(pages.length,6);assert.equal(frames.length,8);
        pages.forEach((r,i)=>{close(r.y,26+27*i,'page');assert.equal(r.stroke===colors.gold,i===page)});
        frames.forEach((r,i)=>{
            close(r.y,26+20.25*i,'frame');
            assert.equal(r.stroke===colors.gold,i===home,'gold frame');
            assert.equal(r.fill,i===4?'#1d4a3a':holder[i]&&holder[i][0]===program?'#17405c':'#10233a','frame color');
            const name=i===4?'Library':holder[i]?'Program '+holder[i][0]:'System';
            assert(p.texts.some(t=>t.text===i+' · '+name),'owner of frame '+i);
        });
        const arrow=one(p.lines,l=>l.x1===114,'arrow');
        close(arrow.y1,26+27*page+13.5,'arrow start');
        assert.equal(arrow.stroke,real<0?colors.red:colors.gold);
        close(arrow.y2,real<0?arrow.y1:26+20.25*home+10,'arrow end');
        return [page,offset,real];
    },
    // 32-15. The share of a normal curve from its power series instead of slices.
    (threshold,bad,svg,result)=>{
        const above=z=>{let t=z,s=z;for(let n=1;n<250;n++){t*=-z*z/(2*n);s+=t/(2*n+1)}return 0.5-s/Math.sqrt(2*Math.PI)};
        const recall=above((threshold-65)/10),alarm=above((threshold-40)/10),p=bad/1000;
        const precision=p*recall/(p*recall+(1-p)*alarm);
        assert(result.includes('Caught '+(bad*recall).toFixed(1)+' of '+bad+' '));
        const seen=picture(svg),rough=(got,want,what)=>assert(Math.abs(got-want)<1e-3,what+': '+got+' instead of '+want);
        close(one(seen.lines,l=>l.stroke===colors.gold,'threshold').x1,20+3.2*threshold,'threshold');
        for(const [color,mid] of [[colors.green,40],[colors.red,65]]){
            const points=one(seen.curves,c=>c.stroke===color,'curve').points,top=points.reduce((a,b)=>b[1]<a[1]?b:a);
            close(top[0],20+3.2*mid,'top of the curve');close(points[mid-10][1],84-62*Math.exp(-0.5),'width of the curve');
        }
        for(const [name,y,share] of [['Flagged',132,precision],['Bad',168,recall]]){
            assert.equal(one(seen.texts,t=>t.text===name,name).y,y+16);
            const [red,rest]=seen.rects.filter(r=>r.y===y);
            assert.equal(red.stroke,colors.red);
            rough(red.width,270*share,name);rough(rest.x,red.x+red.width,name);rough(rest.x+rest.width,344,name);
        }
        return [100*precision,100*recall,100*(p*recall+(1-p)*(1-alarm))];
    },
    // 32-16. Drop the bytes into a real ring, one by one, with the head and tail rules.
    (size,gap,svg,result)=>{
        let head=0,arrived=0,lost=0;
        // The first byte lands just after the read, then one every 10/115.2 ms.
        for(let t=1e-9;t<gap;t+=10/115.2){
            arrived++;
            const next=(head+1)%size;
            if(next===0)lost++;else head=next;
        }
        assert(result.includes('Up to '+arrived+' bytes'));
        assert.equal(result.includes('none lost'),lost===0);
        assert.equal((svg.match(/stroke-width="(2.2|3.2)"/g)||[]).length,size);
        // The picture: one line per slot in the right color, then the two marks.
        const slots=[...svg.matchAll(/stroke="([^"]+)" stroke-width="(?:2\.2|3\.2)"/g)].map(m=>m[1]);
        assert.deepEqual(slots,Array.from({length:size},(_,i)=>i>=head?'#2a4662':lost?'#ff8a8a':'#80dbff'));
        const mark=color=>Number(svg.match(new RegExp('x1="([^"]+)"[^>]*stroke="'+color+'" stroke-width="4"'))[1]);
        near(mark('#7be5b0'),104);
        near(mark('#ffd06c'),104+74*Math.sin(2*Math.PI*head/size));
        assert(svg.includes('Room: '+(size-1)+'<')&&svg.includes('Lost: '+lost+'<'));
        assert(result.endsWith(lost?' '+lost+' lost':' '+(size-1-arrived)+' slots to spare'));
        return [arrived,lost];
    },
    // 32-17. Share 1,000 equal pieces of work and add up the time.
    (shared,cores,svg,result)=>{
        const time=(1000-10*shared)+10*shared/cores;
        assert(Math.abs(result.match(/becomes (\d+) ms/)[1]-time/10)<=0.5+1e-9);
        assert.equal((svg.match(/stroke="#ffd06c"/g)||[]).length,Number(shared<=93));
        const height=s=>169-9.5*s,dot=svg.match(/<circle cx="([^"]+)" cy="([^"]+)"/).slice(1).map(Number);
        near(dot[0],46+294*cores/16);near(dot[1],height(1000/time));
        const end=svg.match(/<polyline[^>]*points="([^"]+)"/)[1].split(' ').pop().split(',').map(Number);
        near(end[0],340);near(end[1],height(1000/((1000-10*shared)+10*shared/16)));
        const gold=svg.match(/y1="([^"]+)"[^>]*stroke="#ffd06c"/);
        if(gold)near(Number(gold[1]),height(100/(100-shared)));
        assert(svg.indexOf('>Speedup<')>0&&svg.indexOf('>Speedup<')<svg.indexOf('>Cores →<'));
        const shown=result.match(/^Speedup ([\d.]+) .*limit ([\d.]+)$/);
        assert(Math.abs(shown[1]-1000/time)<=0.005+1e-9&&Math.abs(shown[2]-100/(100-shared))<=0.05+1e-9);
        return [1000/time,100/(100-shared)];
    },
    // 32-18. Count both memories in bytes.
    (table,buffer,svg,result)=>{
        const flash=204800+1024*table,ram=14336+1024*(table+buffer);
        assert.equal(result.endsWith('It fits'),flash<=262144&&ram<=65536);
        assert.equal(result.includes('Not enough flash'),flash>262144);
        assert.equal(/Not enough.*RAM/.test(result),ram>65536);
        const parts=[...svg.matchAll(/<rect x="([^"]+)" y="(\d+)" width="([^"]+)"[^>]*fill="([^"]+)"/g)].map(m=>[+m[2],+m[1],+m[3],m[4]]);
        const wanted=[];
        for(const [y,size,list] of [[40,256,[[200,'#17405c'],[table,'#5a4517']]],[132,64,[[table,'#5a4517'],[buffer,'#1d4a3a'],[14,'#2a3a4c']]]]){
            let x=10;
            for(const [amount,fill] of list){
                const width=amount*160/size;
                if(width)wanted.push([y,x,width,fill]);
                x+=width;
            }
            assert(x<=350,'the bar leaves the picture');
        }
        assert.equal(parts.length,wanted.length);
        wanted.forEach((w,i)=>{assert.equal(parts[i][0],w[0]);near(parts[i][1],w[1]);near(parts[i][2],w[2]);assert.equal(parts[i][3],w[3])});
        assert.equal((svg.match(/<line x1="170"[^>]*x2="170"/g)||[]).length,2);
        for(const [name,need,size] of [['Flash',flash/1024,256],['RAM',ram/1024,64]]){
            assert(svg.includes(name+': '+need+' of '+size+' KiB<'));
            assert(result.includes(name+' '+need+' of '+size+' KiB'));
        }
        return [flash/1024,ram/1024];
    },
    // 32-19. Add up one second of work in microseconds, interrupts and packets apart.
    (rate,group,svg,result)=>{
        const packets=1000*rate,interrupts=packets/group,busy=(2*packets+4*interrupts)/10000,wait=(group-1)*1e6/packets;
        const p=picture(svg),X=r=>46+1.47*r,Y=share=>169-152*share/120;
        const dot=one(p.dots,d=>d.fill===colors.green,'load');
        close(dot.cx,X(rate),'rate');close(dot.cy,Y(busy),'load');
        const [single,grouped]=p.curves;
        assert(single['stroke-dasharray']&&!grouped['stroke-dasharray']&&grouped.stroke===colors.blue);
        for(const [curve,each] of [[single,6],[grouped,2+4/group]]){
            assert.deepEqual(curve.points[0],[46,169]);
            close(curve.points[1][0],340,'end');close(curve.points[1][1],Y(20*each),'end of the line');
        }
        const limit=one(p.lines,l=>l.stroke===colors.gold,'limit');
        close(limit.y1,Y(100),'limit');close(limit.y2,Y(100),'limit');
        assert.equal(result.startsWith('Too much'),busy>100);
        assert(Math.abs(result.match(/ (\d+)% /)[1]-busy)<=0.5+1e-9);
        if(busy>100)assert(result.endsWith(' · packets pile up and get lost')&&!result.includes('waits'));
        else{
            const shown=result.match(/waits ([\d.]+) (µs|ms)$/);
            assert(Math.abs(shown[1]*(shown[2]==='ms'?1000:1)-wait)<=(shown[2]==='ms'?50:0.5)+1e-9);
        }
        return [busy,wait];
    },
    // 32-20. Walk through the network block by block, as width, height and channels.
    (side,channels,svg,result)=>{
        const bytes=([w,h,c])=>w*h*c;
        let block=[side,side,3],operations=0;
        const need=[];
        for(const out of [channels,0,32,0,64,0]){
            const next=out?[block[0],block[1],out]:[block[0]/2,block[1]/2,block[2]];
            if(out)operations+=2*bytes(next)*5*5*block[2]; // one product and one sum for each weight in the window
            need.push((bytes(block)+bytes(next))/1024);
            block=next;
        }
        operations+=2*bytes(block)*10;
        const most=need.reduce((a,b)=>a>b?a:b),p=picture(svg);
        assert.equal(p.rects.length,6);
        need.forEach((amount,i)=>{
            const r=p.rects[i];
            close(r.x,54+49*i,'bar');close(r.y,169-1.52*amount,'top');close(r.y+r.height,169,'foot');
            assert.equal(r.stroke,amount===most?(most<=64?colors.green:colors.red):colors.blue);
        });
        const limit=one(p.lines,l=>l.stroke===colors.gold,'limit');
        close(limit.y1,169-1.52*64,'limit');close(limit.y2,169-1.52*64,'limit');
        const name=['C1','P1','C2','P2','C3','P3'][need.indexOf(most)];
        assert(result.startsWith('Largest need '+most.toFixed(1)+' KiB in '+name+' ·'));
        assert.equal(result.includes('It fits'),most<=64);
        assert(result.endsWith('about '+Math.round(operations/249000)+' ms per picture'));
        return [most,operations/249000];
    },
    // 32-21. Try every number that lui can carry and keep the one that addi can complete.
    (upper,low,svg,result)=>{
        const target=upper*4096+low,signed=n=>n<0?'−'+-n:String(n),comma=n=>signed(n).replace(/(\d)(\d{3})$/,'$1,$2');
        assert(target<=16384);
        const fits=Array.from({length:18},(_,lui)=>[lui,target-lui*4096]).filter(([,rest])=>rest>=-2048&&rest<=2047);
        assert.equal(fits.length,1);
        const [lui,addi]=fits[0],p=picture(svg),X=n=>30+300*n/16384,bar=color=>one(p.lines,l=>l.stroke===color&&l['stroke-width']===8,'bar');
        close(one(p.dots,()=>true,'one dot').cx,X(target),'dot');
        close(bar(colors.blue).x1,X(0),'lui start');close(bar(colors.blue).x2,X(4096*lui),'lui end');
        close(bar(colors.green).x1,X(4096*lui),'addi start');close(bar(colors.green).x2-bar(colors.green).x1,300*addi/16384,'addi length');
        one(p.texts,t=>t.text==='lui x5, '+lui,'lui text');one(p.texts,t=>t.text==='addi x5, x5, '+signed(addi),'addi text');
        assert.deepEqual(p.texts.filter(t=>t.y===182).map(t=>[t.x,t.text]),[0,4096,8192,12288,16384].map(n=>[X(n),n<1000?'0':comma(n)]));
        assert.equal(result,'You want '+comma(target)+' · lui carries '+lui+', which gives '+comma(lui*4096)+' · addi adds '+comma(addi));
        return [target,lui,addi];
    },
    // 32-22. Fill the RAM word by word.
    (data,bss,svg,result)=>{
        const ram=new Array(2048).fill('free');
        let at=0,written=0;
        for(let i=0;i<data;i+=4){ram[at++]='data';written++}
        for(let i=0;i<bss;i+=4){ram[at++]='bss';written++}
        assert.equal(ram.length,2048);
        const bytes=kind=>4*ram.filter(word=>word===kind).length,room=bytes('free'),comma=n=>String(n).replace(/(\d)(\d{3})$/,'$1,$2');
        const p=picture(svg),bars=(y,edge)=>p.rects.filter(r=>r.y===y&&r.stroke===edge);
        const wanted=[[42,colors.blue,0,data],[42,colors.gold,data,bss],[42,colors.green,data+bss,room],[144,colors.blue,0,data]];
        for(const [y,edge,from,size] of wanted){
            const found=bars(y,edge);
            assert.equal(found.length,size?1:0);
            if(size){close(found[0].x,30+300*from/8192,'bar start');close(found[0].width,300*size/8192,'bar width')}
        }
        assert.equal(p.rects.length,1+wanted.filter(w=>w[3]).length);
        assert.equal(result,'Flash '+comma(data)+' bytes · RAM '+comma(data+bss)+' bytes · '+(room?'Stack room '+comma(room)+' bytes':'No room for the stack')+' · Startup writes '+comma(written)+' words');
        return [data,bytes('data')+bytes('bss'),room,written];
    },
    // 32-23. Step through 1,000 visits, one time slot after the other.
    (full,empty,svg,result)=>{
        // The clock runs at 200 MHz, and a full slot moves 4 × 8 bytes.
        let slots=0,moved=0;
        for(let visit=0;visit<1000;visit++){for(let i=0;i<empty;i++)slots++;for(let i=0;i<full;i++){slots++;moved++}}
        const seconds=slots/200e6,rate=moved*32/seconds/1e9,p=picture(svg),strip=p.rects.filter(r=>r.y===42);
        assert.equal(strip.length,36);
        strip.forEach((r,i)=>{close(r.x,30+300*i/36,'slot '+i);close(r.width,300/36,'slot width');assert.equal(r.stroke,i%(full+empty)<empty?colors.grid:colors.blue)});
        close(one(p.rects,r=>r.y===150&&r.stroke===colors.blue,'rate bar').width,300*rate/6.4,'rate bar');
        const visit=one(p.lines,()=>true,'visit line');
        close(visit.x1,30,'visit start');close(visit.x2,30+300*(full+empty)/36,'visit end');
        one(p.texts,t=>t.text==='One visit: '+(full+empty)+' slots','visit text');
        assert.equal(result,'Data lines busy '+(100*moved/slots).toFixed(0)+'% of the time · '+(6.4*full/(full+empty)).toFixed(2)+' GB per second · '+(1.25*(full+empty)/full).toFixed(2)+' ns for each word');
        return [100*moved/slots,rate,seconds*1e9/(4*moved)];
    },
    // 32-24. Double the tests for each condition. For MC/DC build the tests for an "and" and check them.
    (conditions,speed,svg,result)=>{
        let all=1;
        for(let i=0;i<conditions;i++)all+=all;
        const and=t=>t.every(Boolean),row=off=>Array.from({length:conditions},(_,i)=>i!==off),tests=[-1,...row(-1).keys()].map(row);
        assert(shows(tests,and,conditions));
        const p=picture(svg),dots=color=>one(p.dots,d=>d.fill===color,'dot'),up=n=>169-152*Math.log10(n)/12;
        for(const [color,n] of [[colors.blue,all],[colors.gold,tests.length]]){close(dots(color).cx,46+294*conditions/36,'dot across');close(dots(color).cy,up(n),'dot up')}
        close(one(p.lines,l=>l.stroke===colors.green,'day line').y1,up(24*60*60*speed),'day line');
        const ends=color=>one(p.curves,c=>c.stroke===color,'curve').points.filter((_,i,list)=>i===0||i===list.length-1).map(q=>q[1]);
        ends(colors.blue).forEach((y,i)=>close(y,up([4,2**36][i]),'blue end'));ends(colors.gold).forEach((y,i)=>close(y,up([3,37][i]),'gold end'));
        const [,shownAll,longTime,shownFew,shortTime]=result.match(/^Every combination: ([\d,]+) tests, (.+) · MC\/DC: at least (\d+) tests, (.+)$/);
        assert.equal(Number(shownAll.replaceAll(',','')),all);assert.equal(Number(shownFew),tests.length);
        // Each time is right to its last digit and never shown as zero.
        for(const [shown,seconds] of [[longTime,all/speed],[shortTime,tests.length/speed]]){
            const [,amount,unit]=shown.match(/^([\d.]+) (ms|s|min|hours|days|years)$/),size={ms:0.001,s:1,min:60,hours:3600,days:86400,years:365*86400}[unit];
            assert(amount>0&&Math.abs(amount*size-seconds)<=size*({ms:0.5,s:0.005,days:0.5}[unit]||0.05)+1e-6*size,shown);
        }
        return [all,tests.length,all/speed,tests.length/speed];
    },
    // 32-25. Lay out every block, then try each set of failed disks.
    (disks,failed,svg,result)=>{
        const stripes=disks*(disks-1),room=[0,0,0,0];
        for(let s=0;s<stripes;s++)for(let d=0;d<disks;d++){
            const p=s%disks,q=(s+1)%disks;
            room[0]++;if(d%2===0)room[1]++;if(d!==p)room[2]++;if(d!==p&&d!==q)room[3]++;
        }
        const sets=[];
        for(let bits=0;bits<2**disks;bits++){const set=Array.from({length:disks},(_,i)=>i).filter(i=>bits>>i&1);if(set.length===failed)sets.push(set)}
        const pair=set=>set.some(i=>i%2===0&&set.includes(i+1));
        const alive=[set=>set.length===0,set=>!pair(set),set=>set.length<2,set=>set.length<3].map(test=>sets.filter(test).length);
        const always=alive.map(n=>n===sets.length),space=room.map(n=>n*4/stripes),p=picture(svg);
        // Four rows of equal disks inside the picture. Gold marks what is not space for data.
        const ys=[...new Set(p.rects.map(r=>r.y))].sort((a,b)=>a-b);
        assert.equal(ys.length,4);
        ys.forEach((y,r)=>{
            const row=p.rects.filter(d=>d.y===y).sort((a,b)=>a.x-b.x);
            assert.equal(row.length,disks);
            assert.equal(row.filter(d=>d.fill===colors.blue).length*4,space[r],'blue disks in row '+r);
            assert.equal(row.filter(d=>d.fill===colors.gold).length*4,disks*4-space[r],'gold disks in row '+r);
            row.forEach((d,i)=>{assert(d.x>=60&&d.x+d.width<=262);if(i)assert(d.x>=row[i-1].x+row[i-1].width+0.4)});
            // The partners of a mirror stand closer together than two strangers.
            const gap=i=>row[i].x-row[i-1].x-row[i-1].width;
            if(r===1)for(let i=2;i<disks;i+=2)assert(gap(i)>gap(i-1)*2,'pairs');
            // Each failed disk has a red cross over its middle.
            const cross=p.lines.filter(l=>l.stroke===colors.red&&Math.abs((l.y1+l.y2)/2-y-row[0].height/2)<1e-6);
            assert.equal(cross.length,2*failed,'crosses in row '+r);
            row.forEach((d,i)=>assert.equal(cross.filter(l=>Math.abs((l.x1+l.x2)/2-d.x-d.width/2)<1e-6).length,i<failed?2:0));
            const says=p.texts.filter(t=>t.x===356&&Math.abs(t.y-y-row[0].height/2)<20).map(t=>t.text);
            assert.deepEqual(says,[space[r]+' TB',always[r]?'all there':'data lost']);
        });
        const luck=100*alive[1]/sets.length;
        assert.equal(result,disks+' disks of 4 TB, '+failed+' failed. '+['Stripe','Mirror','1 parity','2 parity'].map((name,r)=>
            name+': '+space[r]+' TB, '+(always[r]?'all there':r===1?'data lost in the worst case, safe in '+luck.toFixed(0)+'% of all cases':'data lost')).join('. ')+'.');
        return [disks*4,...space,...always.map(Number),luck];
    },
    // 32-26. The value is k/10. Scale it by a power of two and round the fraction with whole numbers only.
    (p,raw,svg,result)=>{
        const k=BigInt(Math.round(raw*10)),two=n=>1n<<BigInt(n),atLeast=e=>e>=0?k>=10n*two(e):k*two(-e)>=10n;
        let e=0;while(atLeast(e+1))e++;while(!atLeast(e))e--;
        const s=p-1-e,top=s>=0?k*two(s):k,bottom=s>=0?10n:10n*two(-s);
        let n=top/bottom;const rest=top-n*bottom,half=2n*rest===bottom;
        if(2n*rest>bottom||(half&&n%2n===1n))n+=1n;
        const x=Number(k)/10,gap=2**(e-p+1),stored=Number(n)*gap,off=Number(n*bottom-top)/Number(bottom),error=100*Math.abs(off)*gap/x;
        if(p===24)assert.equal(stored,Math.fround(x),'float32 of '+x);
        const pic=picture(svg),blue=one(pic.dots,d=>d.fill===colors.blue,'stored'),gold=one(pic.dots,d=>d.fill===colors.gold,'wanted');
        const ticks=pic.lines.filter(l=>l.y1===64&&l.y2===80).map(l=>l.x1),small=pic.lines.filter(l=>l.y1===152&&l.y2===160).map(l=>l.x1);
        assert.equal(ticks.length,7);assert.equal(small.length,29);
        // The blue dot sits on a tick, the gold one between ticks at the right share of the gap.
        assert(ticks.includes(blue.cx));
        const step=ticks[1]-ticks[0];
        assert(ticks.every((t,i)=>!i||Math.abs(t-ticks[i-1]-step)<1e-9));
        assert(Math.abs((blue.cx-gold.cx)/step-off)<1e-6,'32-26 gold dot at '+p+', '+x);
        assert(Math.abs(gold.cx-blue.cx)<=step/2+1e-9);
        const bracket=one(pic.curves,c=>c.stroke===colors.green,'one gap').points.map(q=>q[0]);
        assert(ticks.includes(Math.min(...bracket))&&Math.abs(Math.max(...bracket)-Math.min(...bracket)-step)<1e-9);
        // The green mark sits on the small tick that belongs to the size of the gap: 2^-27 is the first one.
        const mark=one(pic.lines,l=>l.y1===142,'mark');
        assert.equal(mark.stroke,colors.green);close(mark.x1,small[e-p+1+27],'mark at '+p+', '+x);
        const same=(got,want,part)=>assert(Math.abs(Number(got)/want-1)<part,got+' instead of '+want);
        const shown=t=>one(pic.texts,q=>q.text.startsWith(t),t).text.slice(t.length);
        assert.equal(Number(shown('wanted: ')),x);same(shown('stored: '),stored,1e-11);same(shown('gap = '),gap,gap<1e-4?0.005:1e-11);
        assert(!/e/.test(shown('gap = ')+shown('stored: ')));
        // The names under the line belong to the ticks on both sides of the gold dot.
        const names=pic.texts.filter(t=>t.y===100).map(t=>Number(t.text));
        if(off===0)assert.deepEqual(names,[x]);
        else{assert.equal(names.length,2);assert(names[0]<x&&x<names[1]);assert(Math.abs(names[1]-names[0]-gap)<1e-11*x+1e-15);assert(names.some(v=>Math.abs(v/stored-1)<1e-11))}
        assert.equal(result.includes('Nothing is lost.'),off===0);assert.equal(result.includes('exactly halfway'),half);
        if(off!==0){const say=result.match(/off by ([\d.]+) of a gap, which is ([\d.]+)% of the value\.$/);assert(say,result);same(say[1],Math.abs(off),0.005);same(say[2],error,0.05)}
        return [stored,gap,off,error];
    },
    // 32-27. Step the poor code through time. A bit moves when it has been asked to change for its whole delay.
    (d1,d2,svg,result)=>{
        const next={0:0,1:2,2:2,3:0};
        let code=1,wait1=0,wait2=0,last=0,dark=0;const path=[1],moves=[];
        for(let t=.5;t<200;t+=.5){
            const want=next[code],ask1=(want&1)!==(code&1),ask2=(want>>1)!==(code>>1);
            if(!ask1&&!ask2)break;
            if(code===3)dark+=.5;
            wait1=ask1?wait1+.5:0;wait2=ask2?wait2+.5:0;
            let now=code;
            if(ask1&&wait1>=d1){now^=1;wait1=0;moves.push(['y1',t])}
            if(ask2&&wait2>=d2){now^=2;wait2=0;moves.push(['y2',t])}
            if(now!==code){code=now;path.push(now);last=t}
        }
        const pic=picture(svg),names=['A','B','C','D'],codes={poor:[0,1,2,3],good:[0,1,3,2]};
        const cells=side=>names.map((name,i)=>{
            const text=name+' '+codes[side][i].toString(2).padStart(2,'0'),list=pic.texts.filter(t=>t.text===text&&(side==='poor'?t.x<180:t.x>180));
            assert.equal(list.length,1,side+' '+text);
            return one(pic.rects,r=>r.stroke==='#6485a4'&&list[0].x>r.x&&list[0].x<r.x+r.width&&list[0].y>r.y&&list[0].y<r.y+r.height,text);
        });
        const inside=(r,x,y)=>x>r.x&&x<r.x+r.width&&y>r.y&&y<r.y+r.height,arrows=pic.lines.filter(l=>l['stroke-width']===2.5);
        for(const [side,left] of [['poor',true],['good',false]]){
            const boxes=cells(side),mine=arrows.filter(l=>(l.x1<180)===left),walk=side==='poor'?path.map(c=>codes.poor.indexOf(c)):[1,2];
            // A bit that differs moves the state one cell sideways (y1) or one cell down (y2).
            boxes.forEach((r,i)=>{assert.equal(r.x>boxes[0].x,(codes[side][i]&1)===1);assert.equal(r.y>boxes[0].y,codes[side][i]>1)});
            assert.equal(mine.length,walk.length-1);
            mine.forEach((l,i)=>assert(inside(boxes[walk[i]],l.x1,l.y1)&&inside(boxes[walk[i+1]],l.x2,l.y2),side+' arrow '+i+' at '+d1+', '+d2));
            const end=walk.at(-1);
            assert.deepEqual(boxes.map(r=>r.fill),names.map((_,i)=>i!==end?'none':end===2?'#1f5c4a':'#6b5420'));
            // The blue frame marks state B.
            assert.equal(pic.rects.filter(r=>r.stroke===colors.blue&&inside(boxes[1],r.x+1,r.y+1)).length,1);
            const from=boxes[0].x,at=t=>from+2*boxes[0].width*t/4,marks=pic.dots.filter(d=>(d.cx<180)===left).map(d=>d.cx).sort((a,b)=>a-b);
            const want=(side==='poor'?moves:[['y2',d2]]);
            assert.deepEqual(marks,want.map(([,t])=>at(t)).sort((a,b)=>a-b));
            for(const [name,t] of want)assert.equal(pic.texts.filter(q=>q.text===name&&q.x===at(t)).length,1,name);
        }
        assert.equal(result.includes('goes off by mistake'),code===0);
        assert(result.includes(code===0?'y1 falls first, after '+d1+' ns':path.length===3?'state D, for '+dark+' ns':'both bits change at the same moment, after '+d1+' ns'));
        assert(result.endsWith('Good code: only y2 changes, and the circuit is in C after '+d2+' ns.'));
        assert.equal(last,code===0?d1:Math.max(d1,d2));
        return [code===0?0:2,path.length-1,d1,d2,dark];
    },
    // 32-28. Let one interrupt come at every place of a pass and run the three steps.
    (rate,open,svg,result)=>{
        const chance=lostShare(100,open),lost=3600*rate*chance,gap=1/(rate*chance),p=picture(svg),T=t=>46+12.25*t,G=s=>46+98*Math.log10(10*s);
        const bar=one(p.rects,r=>r.fill===colors.gold,'window');
        close(bar.x,T(2),'read');close(bar.x+bar.width,T(2+open),'write');
        const hit=one(p.lines,l=>l.stroke===colors.blue,'interrupt');
        assert(hit.x1===hit.x2&&hit.x1>bar.x&&hit.x1<bar.x+bar.width&&hit.y1<bar.y&&hit.y2>=bar.y+bar.height,'the interrupt has to cross the window');
        close(one(p.dots,d=>d.fill===colors.gold,'setting').cx,G(gap),'time between two');
        const test=one(p.lines,l=>'stroke-dasharray' in l,'test');close(test.x1,G(10),'10 s');close(test.x2,G(10),'10 s');
        for(const [s,name] of [[.1,'0.1 s'],[1,'1 s'],[10,'10 s'],[100,'100 s']])close(one(p.texts,t=>t.text===name,name).x,G(s),name);
        assert(p.texts.some(t=>t.text==='window '+open+' µs'));
        const shown=result.match(/^The window is open ([\d.]+)% of the time\. In one hour ([\d,]+) interrupts come\. On average ([\d,.]+) counts are lost, one every ([\d.]+) s\.$/).slice(1).map(v=>Number(v.replaceAll(',','')));
        [100*chance,3600*rate,lost,gap].forEach((want,i)=>assert(Math.abs(shown[i]-want)<=0.005+1e-9,'text '+i+': '+shown[i]+' instead of '+want));
        return [chance,lost,gap];
    }
],1,{
    // 32-23. Save after save into a ring of segments, until one of them has used up its cycles. A small budget is enough, the time grows with it.
    'study-32-23-wear':(minutes,segments,image,result)=>{
        const run=(entries,cycles)=>{
            const worn=Array(segments).fill(0);let saves=0,at=0,used=entries;
            for(;;){
                if(used===entries){at=(at+1)%segments;if(worn[at]===cycles)return saves;worn[at]++;used=0}
                used++;saves++;
            }
        };
        const years=entries=>run(entries,20)*500*minutes/(60*24*365),each=years(1),filled=years(32);
        const p=picture(image),X=y=>30+300*Math.log10(y*365)/5.6,right=color=>{const r=one(p.rects,q=>q.stroke===color,'bar');return r.x+r.width};
        close(right(colors.gold),X(each),'erase at every save');close(right(colors.blue),X(filled),'full segments');
        const goal=p.lines.filter(l=>l.stroke===colors.green);assert.equal(goal.length,2,'one piece of the line for each bar');
        goal.forEach(l=>{close(l.x1,X(10),'10 years');close(l.x2,X(10),'10 years')});
        const [,first,unit,second,unit2,times]=result.match(/^Erase at every save: ([\d.]+) (days|years) · Erase when full: ([\d.]+) (days|years), with ([\d,]+) erases of each segment per year$/);
        // Off by half of the last digit at most, and days only below one year.
        [[first,unit,each],[second,unit2,filled]].forEach(([shown,name,want])=>{
            assert.equal(name,want<1?'days':'years');
            assert(Math.abs(shown-want*(want<1?365:1))<=0.5*10**-shown.split('.')[1].length+1e-9,'lifetime in the text: '+shown+' '+name+' for '+want);
        });
        const erased=10000/filled;assert(Math.abs(Number(times.replaceAll(',',''))-erased)<=0.5+1e-6,'erases per year');
        return [each,filled,erased];
    },
    // The update runs second by second. The flash is a row of 12 blocks, and one more is written in each second.
    'study-32-22-update':(cut,trial,image,result)=>{
        const flash=Array(12).fill('old'),spare=Array(12).fill('empty');let record='old';
        for(let second=1;second<=cut;second++){
            if(second<=12)flash[second-1]=spare[second-1]='new';
            if(second===13&&spare.every(b=>b==='new'))record='trial';
            if(second===13+trial&&record==='trial')record='new';
        }
        // After the power cut, a version on trial goes back to the old one.
        const single=new Set(flash).size>1?0:flash[0]==='old'?1:2,pair=record==='new'?2:1,name=['','old','new'];
        const p=picture(image),X=t=>30+7.5*t,frames=p.rects.filter(r=>r.stroke===colors.gold&&r.fill==='none');
        assert.equal(frames.length,single?2:1,'a gold frame for each slot that starts');
        const second=frames.find(f=>f.y>60),first=frames.find(f=>f.y<60);
        close(second.x+2,pair===1?62:199,'frame of two slots');if(single)close(first.x+2,62,'frame of one slot');
        const fresh=p.rects.filter(r=>r.stroke===colors.green&&r.y<140),done=flash.filter(b=>b==='new').length/12;
        assert.equal(fresh.length,done?2:0);
        if(done){close(fresh.find(r=>r.y===28).width,268*done,'one slot');close(fresh.find(r=>r.y===90).width,131*done,'second slot')}
        const mark=one(p.lines,l=>l.stroke==='#ff8a8a','power cut');close(mark.x1,X(cut),'power cut');close(mark.x2,X(cut),'power cut');
        const wait=one(p.rects,r=>r.stroke===colors.gold&&r.fill!=='none','trial');close(wait.x,X(13),'start of the trial');close(wait.width,7.5*trial,'length of the trial');
        for(const t of [0,10,20,30,40])close(one(p.texts,x=>x.text===t+' s',t+' s').x,X(t),t+' s');
        assert(p.texts.some(t=>t.text===(single?'Starts the '+name[single]+' version':'Nothing can start')&&t.y===20)&&p.texts.some(t=>t.text==='Starts the '+name[pair]+' version'&&t.y===82));
        const where=record==='trial'?'new slot, on trial':record==='new'?'new slot, good':'old slot';
        assert.equal(result,'One slot: '+(single?'the '+name[single]+' version starts':'no complete version is left')+' · Two slots: the '+name[pair]+' version starts · Record at that moment: '+where);
        return [done,single,pair];
    }
});
// Numbers in the text of 32-26. Both clocks are run addition by addition.
{
    const file='lessons/module-32/lesson-26.html',f=Math.fround,c=x=>Math.round(x).toLocaleString('en-US');
    const step=f(.001);let t=0,n=0,hour=0;
    for(;;){const next=f(t+step);if(next===t)break;t=next;n++;if(n===3.6e6)hour=t}
    says(file,'The sum prints as '+(.1+.2)+'.','the gap is 2⁻²³ = '+(2**-23).toFixed(9),'about '+Math.round(2**-24*1e8)+' parts in 100 million','stores 0.1 as '+f(.1).toFixed(15),'At 2²⁴ = '+c(2**24)+' the gap',c(2**24)+' + 1 gives '+c(f(2**24+1))+' again',
        'already '+Math.round(3600-hour)+' s slow','the gap is 2⁻⁹ = '+(2**-9).toFixed(5)+' s','the gap doubles to '+(2**-8).toFixed(4)+' s','At '+c(t)+' s the gap','It shows '+(t/3600).toFixed(1)+' hours, after '+(n/3.6e6).toFixed(1)+' hours of real time','running all '+c(n)+' additions',
        'stores 1.000001 as '+f(1.000001).toFixed(11),'an error of '+(100*(1e-6-(f(1.000001)-1))/1e-6).toFixed(1)+'%','from '+2**-7+' to '+2**-6,'2^(16 − 23) = '+(2**-7).toFixed(4),'off by up to '+(2**-8).toFixed(3));
    assert.equal((.1+.2-.3)/2**-54,1);
    // In float32 the same comparison passes. A step of 1 is a tie at 2^24. An integer lasts longer, but not forever.
    assert(.1+.2!==.3&&f(f(.1)+f(.2))===f(.3));assert.equal(1+8+23,32);
    says(file,'after 2³² ms, which is '+(2**32/864e5).toFixed(1)+' days');assert(2**64/864e5/365.25>2e6);
    {
        const slow=f(.01);let shown=0,k=0;for(;;){const next=f(shown+slow);if(next===shown)break;shown=next;k++}
        assert(lesson(26).includes('= '+c(shown)+' s. It then shows '+(shown/3600).toFixed(1)+' hours, but only '+(k/3.6e5).toFixed(1)+' hours have passed'));
    }assert.equal(2**-7,.0078125);assert(.001/2**-9>.5&&.001/2**-8<.5);
    assert(Math.abs(1.000001-f(1.000001))>4.5e-8&&Math.abs(1.000001-f(1.000001))<5.5e-8,'5 parts in 100 million');
    // Six decimal digits survive in float32. Nine are enough to write any stored value, and eight are not.
    let eight=0;
    for(let i=0;i<20000;i++){
        const six=Number((1+i*8.999/20000).toPrecision(6))*10**(i%30-15),kept=f(Number(six.toPrecision(6)));
        assert.equal(Number(kept.toPrecision(6)),Number(six.toPrecision(6)));
        assert.equal(f(Number(kept.toPrecision(9))),kept);
        const near=f(1000+i*2**-13);if(f(Number(near.toPrecision(8)))!==near)eight++;
    }
    assert(eight>0,'eight digits are not enough');
    const error=p=>{const q=.1*2**(p+3),up=Math.round(q);return Math.round((up-q)*10)/10};
    assert.deepEqual([8,9,10,11,12,13,14,15].map(error),[.2,.4,-.2,-.4,.2,.4,-.2,-.4]);
    assert((.1).toString(2).startsWith('0.000110011001100'));
}
// The tables and equations of 32-27: every cell of the flow table, both codes and two presses.
{
    const file='lessons/module-32/lesson-27.html',goes={A:'AB',B:'CB',C:'CD',D:'AD'},lamp={A:0,B:1,C:1,D:0},poor={A:'00',B:'01',C:'10',D:'11'},good={A:'00',B:'01',C:'11',D:'10'};
    const or=(...terms)=>terms.some(Boolean)?1:0,Y=(x,y2,y1,cover=true)=>[or(!x&&y1,x&&y2,cover&&y2&&y1),or(x&&!y2,!x&&y1,cover&&!y2&&y1)];
    const differ=(a,b)=>[...a].filter((bit,i)=>bit!==b[i]).length;
    for(const s of 'ABCD'){
        says(file,s+goes[s]+lamp[s]);
        for(const x of [0,1])for(const cover of [true,false])assert.equal(Y(x,...[...good[s]].map(Number),cover).join(''),good[goes[s][x]],s+x);
        assert.equal(Number(good[s][1]),lamp[s],'z = y1');
        assert([0,1].some(x=>goes[s][x]===s),'no stable cell');
    }
    for(const [a,b] of ['AB','BC','CD','DA']){const bits=(from,to)=>{const n=differ(from,to);return from+' to '+to+', '+n+(n>1?' bits':' bit')};says(file,a+' to '+b+bits(poor[a],poor[b])+bits(good[a],good[b]))}
    assert.equal(['AB','BC','CD','DA'].filter(([a,b])=>differ(poor[a],poor[b])>1).length,2);says(file,'It has two races');
    // With the button released, two states are stable, one with the lamp off and one with it on.
    assert.deepEqual([...'ABCD'].filter(s=>goes[s][0]===s).map(s=>s+lamp[s]),['A0','C1']);
    says(file,'With the button released, both A and C are stable');
    // One change of x and three changes end in different states, so the table holds an essential hazard whatever the code is.
    for(const s of 'ABCD')for(const x of [0,1])if(goes[s][x]===s){const walk=n=>{let at=s,v=x;for(let k=0;k<n;k++)at=goes[at][v^=1];return at};assert.notEqual(walk(1),walk(3))}
    // The drawn gates compute the same: follow each picture from its named inputs to its output, for all 8 inputs.
    {
        const {render}=require('./test-diagram-geometry'),{netsOf,partsOf}=require('./drawn-circuit'),page=render(file,undefined,true);
        const drawn=(id,name,known)=>{
            const figure=page.figures.get(id),net=netsOf(figure),level=new Map(),parts=partsOf(figure).map(p=>({...p,on:Object.fromEntries(Object.entries(p.terminals).map(([pin,at])=>[pin,net(at)]))}));
            assert(parts.every(p=>Object.values(p.on).every(n=>n!==null)),id+' has an open pin');
            const gates=parts.filter(p=>p.key!=='port'),driven=new Set(gates.map(p=>p.on.y)),ends=parts.filter(p=>p.key==='port');
            for(const p of ends){const [n]=Object.values(p.on);if(!driven.has(n)){assert(p.label in known,id+' '+p.label);assert(!level.has(n),id+' joins two inputs');level.set(n,known[p.label])}}
            for(let k=0;k<gates.length;k++)for(const p of gates){
                const a=level.get(p.on.a),b=level.get(p.on.b);
                if(p.key==='not_gate'){if(a!==undefined)level.set(p.on.y,1-a)}
                else if(a!==undefined&&b!==undefined)level.set(p.on.y,p.key==='and_gate'?a&b:a|b);
            }
            // Each AND gate carries the name of its two inputs.
            for(const p of gates.filter(p=>p.key==='and_gate'))assert.equal(p.label.replace('cover ',''),['a','b'].map(pin=>ends.find(e=>Object.values(e.on)[0]===p.on[pin]).label).join('·'));
            const out=ends.find(p=>p.label===name&&driven.has(Object.values(p.on)[0]));assert(out,id+' '+name);return level.get(Object.values(out.on)[0]);
        };
        for(const x of [0,1])for(const y2 of [0,1])for(const y1 of [0,1]){
            const known={x,y2,y1,'x′':1-x,'y2′':1-y2},[Y2,Y1]=Y(x,y2,y1);
            assert.deepEqual([drawn('study-32-27-gates2','Y2',known),drawn('study-32-27-gates1','Y1',known)],[Y2,Y1],[x,y2,y1].join());
            assert.deepEqual([drawn('study-32-27-gates2','x′',known),drawn('study-32-27-gates1','y2′',known)],[1-x,1-y2]);
        }
        // The table with the codes in it.
        for(const s of 'ABCD')says(file,s+', '+good[s]+good[goes[s][0]]+good[goes[s][1]]);
    }
    // Two latches that take turns, once the cover terms are gone.
    for(const y2 of [0,1])for(const y1 of [0,1]){assert.deepEqual(Y(1,y2,y1,false),[y2,1-y2]);assert.deepEqual(Y(0,y2,y1,false),[y1,y1])}
    let state='A';const seen=[1,0,1,0].map(x=>state=goes[state][x]);
    says(file,'goes to '+seen.join(', ').replace(/, (\w)$/,' and $1')+', and the lamp shows '+seen.map(s=>lamp[s]).join(', ').replace(/, (\w)$/,' and $1'),'Y2 = (0 and 1) or (1 and 1) or (1 and 1) = '+Y(1,1,1)[0],'Y1 = (1 and 0) or (0 and 1) or (0 and 1) = '+Y(1,1,1)[1],'The other '+(4*2-1)+' cells agree too');
    // An essential hazard: x rises in state A, and the part that makes x′ is slow. The circuit runs past B.
    let y=[0,0];for(let k=0;k<4;k++){const slow=1;y=[or(slow&&y[1],y[0],y[0]&&y[1]),or(!y[0],slow&&y[1],!y[0]&&y[1])]}
    assert.notEqual(y.join(''),good.B);
    const source=lesson(27);
    for(const code of ['A = 00, B = 01, C = 11 and D = 10','P = 00, Q = 01 and R = 11'])assert(source.includes(code));
}
// The smallest MC/DC set has one test more than there are conditions. Try every smaller set for 2 to 4 conditions.
{
    const every=n=>Array.from({length:2**n},(_,i)=>Array.from({length:n},(_,b)=>Boolean(i>>b&1)));
    const sets=(list,size)=>size===0?[[]]:list.flatMap((t,i)=>sets(list.slice(i+1),size-1).map(rest=>[t,...rest]));
    for(const n of [2,3,4])for(const rule of [t=>t.every(Boolean),t=>t.some(Boolean)]){
        assert(!sets(every(n),n).some(tests=>shows(tests,rule,n)));
        assert(sets(every(n),n+1).some(tests=>shows(tests,rule,n)));
    }
    // The table of 32-24, and the pump in its story.
    const T=true,F=false,or=t=>t[0]||t[1],and=t=>t[0]&&t[1],xor=t=>t[0]!==t[1],same=(tests,p,r)=>tests.every(t=>p(t)===r(t));
    assert(same([[T,T]],or,and));
    assert(same([[T,F],[F,F]],or,t=>t[0])&&!shows([[T,F],[F,F]],or,2));
    assert(shows([[T,F],[F,T],[F,F]],or,2)&&same([[T,F],[F,T],[F,F]],or,xor));
    assert(shows([[T,T],[T,F],[F,T]],and,2)&&!same([[T,F]],or,and));
    // The masking form lets other conditions change, so four tests do for (A or B) and (C or D). The strict form needs five.
    const flip=(t,i)=>t.map((v,k)=>k===i?!v:v),both=t=>(t[0]||t[1])&&(t[2]||t[3]);
    const masks=tests=>[0,1,2,3].every(i=>tests.some(a=>tests.some(b=>a[i]!==b[i]&&both(a)!==both(b)&&both(flip(a,i))!==both(a)&&both(flip(b,i))!==both(b))));
    assert(sets(every(4),4).some(masks)&&!sets(every(4),4).some(tests=>shows(tests,both,4))&&sets(every(4),5).some(tests=>shows(tests,both,4)));
    // A full score for each part is not one for the whole: (B or C) and D, with the three tests of the NASA tutorial.
    const tutorial=[[T,F,T],[F,T,F],[F,F,T]];
    assert(shows(tutorial.map(t=>[t[0],t[1]]),or,2)&&shows(tutorial.map(t=>[t[0]||t[1],t[2]]),and,2)&&!shows(tutorial,t=>(t[0]||t[1])&&t[2],3));
    // lui and addi rebuild every kind of 32-bit number, also at the end of the range.
    for(const T of [-5000,-1,0x7ffff800,0xfffff7ff,0xfffff800,0xffffffff,7000]){
        const all=T<0?T+2**32:T,low=all%4096,rest=low>=2048?low-4096:low,part=(all-rest)/4096,upper=part===2**20?0:part;
        assert(upper>=0&&upper<2**20&&((upper*4096+rest)%2**32+2**32)%2**32===all,'lui for '+T);
    }
}
// Numbers in the text of 32-25.
{
    const file='lessons/module-32/lesson-25.html',xor=(...bytes)=>bytes.reduce((a,b)=>a^b),bits=x=>x.toString(2).padStart(8,'0').replace(/(.{4})/,'$1 '),name=x=>'0x'+x.toString(16).toUpperCase().padStart(2,'0');
    const data=[0x5a,0x3c,0xf0],parity=xor(...data);
    data.forEach((x,i)=>says(file,'Data '+(i+1)+name(x)+bits(x)));
    says(file,'Parity'+name(parity)+bits(parity),'0x5A, 0xF0 and 0x96 give '+name(xor(0x5a,0xf0,0x96)));
    const pairs=[];for(let a=0;a<6;a++)for(let b=a+1;b<6;b++)pairs.push([a,b]);
    const hit=pairs.filter(([a,b])=>a%2===0&&b===a+1).length;
    says(file,'can fail in '+pairs.length+' ways, and '+hit+' of them hit a pair','survives in '+(pairs.length-hit)+' of '+pairs.length+' cases, or '+100*(pairs.length-hit)/pairs.length+'%','Six disks of 4 TB give '+6*4+', '+3*4+', '+5*4+' and '+4*4+' TB');
}
// Numbers in the text of 32-21 to 32-24, each from its own calculation.
{
    const file=n=>'lessons/module-32/lesson-'+n+'.html',c=x=>{assert(Number.isInteger(x),String(x));return (x<0?'−':'')+Math.abs(x).toLocaleString('en-US')},signed=x=>x<<20>>20;
    says(file(21),'the rest, '+c(6144-4096)+', which is 0x'+(6144-4096).toString(16),'ends up with '+c(4096+signed(0x800))+' and not with 6,144','from '+c(signed(0x800))+' to '+c(signed(0x7ff)),
        c(2*4096)+' − 2,048 = '+c(2*4096-2048),'15 × 256 + 15 × 16 + 12 = '+c(0xffc)+'. Subtract 4,096 to get '+c(signed(0xffc)),'8,000 − 4 = '+c(8000+signed(0xffc)),'One times 4,096 leaves '+c(7000-4096),'2,904 − 4,096 = '+c(signed(7000)),
        '(7,000 + 1,192)/4,096 = '+c((7000-signed(7000))/4096),'2 × 4,096 − 1,192 = '+c(2*4096-1192),'About '+c(2**11*2/1024)+' KiB each way','About '+c(2**19*2/2**20)+' MiB each way');
    says(file(22),'You save '+c(1536-512)+' bytes of flash','It holds '+c(1536+1024)+' bytes of variables both times','0x2000 = '+c(0x20002000-0x20000000)+' bytes above it','0x4000 = '+c(0x4000)+' bytes, or '+c(0x4000/1024)+' KiB',
        '0x3C000 = '+c(0x3c000)+' bytes, or '+c(0x3c000/1024)+' KiB','a chip with '+c((0x4000+0x3c000)/1024)+' KiB of flash','That is '+(16+28)+' × 4 = '+c(4*(16+28))+' bytes','the next power of two, '+c(2**Math.ceil(Math.log2(176))));
    assert.equal(512+2048,1536+1024);
    const rate=(w,e)=>(6.4*w/(w+e)).toFixed(2);
    says(file(23),'800 million times per second. That is '+800e6*8/1e9+' GB per second','gets only '+(6.4*2/7).toFixed(1)+' GB','from '+rate(2,5)+' to '+rate(8,5)+' GB per second','falls to '+rate(1,5)+' GB per second, one sixth','a change of row takes 5 × 5 = '+5/200e6*1e9+' ns','6.4 × 2 / 7 = '+rate(2,5),
        '64 ms / 8,192 = '+(64000/8192).toFixed(1)+' µs','In flash'+'1010 1100'+'0x'+(0b10101100).toString(16).toUpperCase(),'You write'+'0110 0110'+'0x'+(0b01100110).toString(16),'Now in flash'+'0010 0100'+'0x'+(0xac&0x66).toString(16));
    const wait=(n,speed)=>2**n/speed/3600;
    says(file(24),'20 conditions take '+wait(20,100).toFixed(1)+' hours and 30 take '+(wait(30,100)/24).toFixed(0)+' days','30 conditions still take '+(wait(30,1000)/24).toFixed(0)+' days','finishes '+Math.floor(Math.log2(86400*100))+' conditions and the fast one '+Math.floor(Math.log2(86400*1000)),'would take '+(wait(36,100)/24/365).toFixed(1)+' years',
        'at least '+(36+1)+' tests, which take '+37/100+' s','2⁵ = '+2**5+' combinations, but '+(5+1)+' tests');
}
// Numbers in the text of 32-19 and 32-20, each from its own calculation.
{
    const says=(n,...lines)=>{const text=lesson(n).replace(/<[^>]+>/g,'').replace(/\s+/g,' ');for(const line of lines)assert(text.includes(line),'32-'+n+' does not say: '+line)};
    const whole=x=>{assert(Math.abs(x-Math.round(x))<1e-9,String(x));return String(Math.round(x))};
    const share=(thousands,group)=>whole((thousands*1000/group*4+thousands*1000*2)/1e4);
    says(19,'each interrupt costs 4 µs','each packet needs 2 µs of work','from '+share(100,8)+'% busy to '+share(100,1)+'%','it would need '+share(200,1)+'% of its time','the same 200 thousand take '+share(200,8)+'%',
        'it waits 31 × 0.1 = '+(31*0.1).toFixed(1)+' ms','100,000 × (2 + 4 / 8) µs = '+(100000*2.5e-6).toFixed(2)+' s in every second, or '+share(100,8)+'%','7 / 100,000 = '+whole(7e6/100000)+' µs');
    // Largest layer and time for a square picture: P1 holds its input and a quarter of it.
    const ram=(side,c)=>whole(side*side*c*1.25/1024),ms=(side,c)=>whole(Math.round(2*side*side*(75*c+200*c+3200+10)/249000));
    says(20,'The largest need goes from '+ram(32,32)+' to '+ram(48,32)+' KiB','2.25 times, from '+ms(32,32)+' to '+ms(48,32)+' ms','falls from '+ram(48,32)+' to '+ram(48,16)+' KiB, which fits, and the time falls to '+ms(48,16)+' ms',
        'would then be '+whole(87*4)+' KiB','give '+whole(32*4)+' KiB of output','/ 255 = '+(4/255).toFixed(4),'about '+(4/255/2).toFixed(3),'5 × 5 × 32 × 32 = 25,600 bytes = '+whole(25600/1024)+' KiB','25,600 × 256 × 2 = '+(25600*512/1e6).toFixed(1)+' million',
        '0.099 × 300 + 0.901 × 1 = '+(0.099*300+0.901).toFixed(1)+' mW','3.7 / 0.0306 = '+whole(Math.round(3.7/0.0306))+' hours, or about '+whole(Math.round(3.7/0.0306/24))+' days','The network needs '+ram(48,32)+' KiB of RAM and you have 64');
    // Copied from the sources that the lesson links: CMSIS-NN and MLPerf Tiny.
    says(20,'right for 80.3% of the pictures before the rounding and for 79.9% after it','took 456 ms on the same chip','Recognize a spoken word52.5 KB90% right','Name the object in a small picture96 KB85% right','Is there a person in the picture?325 KB80% right','Does this machine sound broken?270 KBAUC of 0.85');
}
// Numbers and key statements in the text of 32-28.
{
    const file='lessons/module-32/lesson-28.html',whole=x=>{assert(Math.abs(x-Math.round(x))<1e-6,String(x));return Math.round(x).toLocaleString('en-US')};
    const lost=(rate,passes,open)=>whole(3600*rate*lostShare(passes,open)),percent=(passes,open)=>Number((100*lostShare(passes,open)).toPrecision(6))+'%';
    const quiet=Math.exp(-10*100*lostShare(100,1));assert(quiet>0.895&&quiet<0.915);
    assert.equal(torn,1/256);
    says(file,'after one hour the counter is '+lost(500,100,2)+' short','The window is open for only '+percent(100,1)+' of the time, but '+whole(3600*100)+' interrupts come in one hour. So '+lost(100,100,1)+' counts are lost per hour, one every '+whole(3600/36)+' s on average','about nine of ten such tests see nothing',
        'the window is open for '+100*2+' µs in each second. This is '+percent(100,2)+' of the time. At 500 interrupts per second, '+whole(3600*500)+' come in one hour. So 1,800,000 × 0.0002 = '+lost(500,100,2)+' counts are lost',
        '50 × 3 µs = '+50*3+' µs in each second. This is '+percent(50,3),'400 × 3,600 = '+whole(400*3600),'1,440,000 × 0.00015 = '+lost(400,50,3),'the next one is '+whole(1e6/400)+' µs away. The interrupts are off for a far shorter time. So two pulses never wait together, and none is missed. The more urgent interrupts must also be done before the next pulse comes. If they take longer than '+whole(1e6/400)+' µs, a pulse can get lost',
        '256 × 1 + 255 = '+(256*1+255)+'. The counter never had this value','Two messages passed, but the counter went up by one. This is called a lost update','The window is open for a share of the time, and the same share of the interrupts falls into it','The result depends on who comes first. Such a fault is called a race',
        'Even the shortest one loses some. Half the window loses half the counts. No count is lost if the other side cannot write inside the window, or if only one side writes at all','In a small program without an operating system you need it here. But it does not turn three steps into one','There you do not need volatile','Code that uses shared data, and that only one side may run at a time, is called a critical section','Bring back the saved state','Why not simply turn the interrupts on at the end? The code that called yours may have turned them off for its own critical section',
        'An interrupt cannot sleep, so it cannot wait for a mutex','Task 1 holds lock A and waits for B. Task 2 holds B and waits for A. Both wait forever','This kind cannot happen if every task takes the locks in the same order',
        'The mark says that an edge came, but not how many. If two come in this time, one is lost','They may leave no mark, so a request that ends in this time is gone','If only one interrupt writes the counter, turn off only this one','is remembered and counted soon after the interrupts are on again. If other interrupts wait too, the more urgent ones go first','The rule gives an average','It does not run in step with the interrupt. So an interrupt can come at any moment of an update',
        'A request is the signal that asks for an interrupt','Some requests are an edge at a pin, a change from low to high or from high to low','The pin then stays low, for example, for as long as the device wants something','Most interrupts come outside the window, and their counts are safe','Your code would turn them on again while the other code still needs them off',
        'Each byte holds a number from 0 to '+(2**8-1)+'. After 255 the lower byte goes back to 0 and the upper one goes up by one. So the value of the counter is '+2**8+' × upper + lower','share of time open = updates per second × window in seconds','Each side writes only its own counter, so no count is lost','If another task wants the lock, it must sleep until the lock is free',
        'Say the last value was 65,530 and the new one is 4. The difference is 4 − 65,530 = −'+whole(65530-4)+'. A number of 16 bits without a sign cannot be negative, so the processor gets '+whole(2**16)+' more, which is '+((4-65530)&0xffff)+'. That is right, because '+(65536-65530+4)+' pulses came','You lose none, or one each time','Turning off the interrupts of one core does not stop another core','But C does not promise that the compiler uses it',
        'The interrupt counts up and nobody sets the counter to zero. The main loop remembers the last value and takes the difference','The read must still happen in one step. A counter of 16 bits starts again at 0 after '+whole(2**16)+' pulses, here after '+(2**16/400).toFixed(0)+' s. The difference is still right if you also calculate it with 16 bits and without a sign, and if fewer than 65,536 pulses come between two looks','An interrupt that comes in this time must wait, and a request can get lost','I turn the interrupt off for this read');
    // The difference of a counter that starts again at 0: right up to 65,535 pulses, wrong with one more.
    for(const last of [0,1,40000,65530,65535])for(const pulses of [0,8,65535,65536]){const now=(last+pulses)%65536;assert.equal(((now-last)%65536+65536)%65536===pulses,pulses<65536)}
    const raw=lesson(28);
    assert.equal((raw.match(/does not run in step with the interrupt/g)||[]).length,2);
    assert(raw.includes('between two clocks in <a href="#module-9/lesson-10">'));
    for(const line of ['If you get 11.52, you left out the 50 updates per second','If you get 0.16, you found the counts per second','That is one every '+whole(1/(500*lostShare(100,0.5)*torn))+' s, or 2.84 h','you get 0.011 h, which is '+whole(1/(500*lostShare(100,0.5)))+' s','So 500 × 0.00005 = 0.025 interrupts per second'])assert(raw.includes(line),line);
    near(3600*800*4e-6,11.52);near(800*lostShare(50,4),0.16);
    assert.deepEqual([...raw.matchAll(/"tolerance":([\d.]+)/g)].map(m=>Number(m[1])),[0.005,0.01]);
}
// The published table in 32-20: its rows have to add up, and the sizes have to follow from the layers.
{
    const rows=[...lesson(20).match(/<th>Weights<[\s\S]*?<\/table>/)[0].matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>([^<]*)</g)].map(c=>c[1]));
    assert.equal(rows.length,8);
    const total=rows.pop(),column=i=>rows.reduce((sum,r)=>sum+Number(r[i]),0);
    assert(Math.abs(column(1)-total[1])<0.5&&Math.abs(column(3)-total[3])<0.06&&Math.abs(column(4)-total[4])<0.06);
    [[2.3,75*32],[25,25*32*32],[50,25*32*64],[10,16*64*10]].forEach(([shown,bytes],i)=>{assert.equal(Number(rows[[0,2,4,6][i]][1]),shown);assert(Math.abs(shown-bytes/1024)<0.06)});
    [32,8,8,2,4,1].forEach((size,i)=>assert.equal(Number(rows[i][2]),size));
}

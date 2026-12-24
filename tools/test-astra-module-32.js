'use strict';
const {verify}=require('./test-astra-module-31');
const {picture,close,one,colors,answers}=require('./lab-picture');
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
const near=(x,y)=>assert(Math.abs(x-y)<1e-6,x+' vs '+y);
for(const [n,fe,pe] of [
    [14,9*4096+10000-2*4096,80+0.02*2*80],[15,100*40/(40+10),100*0.05*0.9/(0.05*0.9+0.95*0.1)],
    [16,Math.floor(Math.log2(4000))+1,2**Math.ceil(Math.log2(2000*0.06+1))],[17,30/500*2*1000,1/(0.1+0.9/8)],[18,120000+4000,32768-4000-16000-5000],
    [19,1000*64/(115200/10),100*(80000*3e-6+8000*5e-6)],[20,75000*32/8192-75000*8/8192,0.15*120+0.85*2]
])answers('lessons/module-32/lesson-'+n+'.html',fe,pe);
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
    }
]);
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
// The published table in 32-20: its rows have to add up, and the sizes have to follow from the layers.
{
    const rows=[...lesson(20).match(/<th>Weights<[\s\S]*?<\/table>/)[0].matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td>([^<]*)</g)].map(c=>c[1]));
    assert.equal(rows.length,8);
    const total=rows.pop(),column=i=>rows.reduce((sum,r)=>sum+Number(r[i]),0);
    assert(Math.abs(column(1)-total[1])<0.5&&Math.abs(column(3)-total[3])<0.06&&Math.abs(column(4)-total[4])<0.06);
    [[2.3,75*32],[25,25*32*32],[50,25*32*64],[10,16*64*10]].forEach(([shown,bytes],i)=>{assert.equal(Number(rows[[0,2,4,6][i]][1]),shown);assert(Math.abs(shown-bytes/1024)<0.06)});
    [32,8,8,2,4,1].forEach((size,i)=>assert.equal(Number(rows[i][2]),size));
}

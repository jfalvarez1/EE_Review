'use strict';

// Inspect actual rendered routes and independent LC calculations.
{
    const assert=require('assert');
    const path='lessons/module-10/lesson-03.html';
    assert(!/<canvas\b/.test(require('fs').readFileSync(path,'utf8')),'Retire four layout bitmaps');
    const page=require('./test-diagram-geometry').render(path,undefined,true);
    const el=id=>page.document.getElementById(id);
    const set=(id,value,event='change')=>{
        const e=el(id);
        if(typeof value==='boolean')e.checked=value;
        else e.value=String(value);
        e._listeners.get(event).forEach(fn=>fn());
    };
    const pic=id=>el(id+'-canvas').innerHTML;
    const check=(n,expected)=>assert.equal(parseFloat(el('bypass-'+n).textContent),expected);
    for(const d of [1,2,5,7,10,2]){
        set('bypass-mm',d,'input');
        check('mm-val',d);
        check('inductance',1+d);
        check('fres',+(1e-6/(2*Math.PI*Math.sqrt((1+d)*1e-9*100e-9))).toFixed(2));
        check('rating',+(2*Math.PI*.1*(1+d)).toFixed(2));
        assert(pic('bypass').includes('cx="'+(138+d*14)+'"'));
        assert.equal(pic('bypass').includes('data-mark="start-position"'),d!==2);
    }
    const routes=new Set();
    for(const slot of ['solid','small','large'])for(const f of ['1k','1M','100M']){
        set('pcb-slot',slot);set('pcb-freq',f);set('pcb-animate',true);
        const svg=pic('pcb');
        assert.equal(svg.includes('data-mark="slot"'),slot!=='solid');
        const d=svg.match(/<path d="([^"]+)"[^>]+data-mark="return-route"/)[1];
        assert(d.startsWith('M 265 109')&&d.endsWith('L 51 109'));
        if(slot!=='solid')assert(d.includes(slot==='small'?'L 186 150':'L 186 188'));
        routes.add(d);
        set('pcb-animate',false);
        assert(!pic('pcb').includes('data-mark="return-route"'));
    }
    assert.equal(routes.size,3);
    for(const key of ['return','bypass','opamp']){
        set('layout-example',key);
        for(const id of ['bad-layout','good-layout']){
            const svg=pic(id);
            assert(svg.includes('<svg')&&!/NaN|undefined/.test(svg));
            assert(svg.includes('data-mark="'+({opamp:'feedback',bypass:'capacitor',return:'return-route'})[key]+'"'));
        }
        assert.notEqual(pic('bad-layout'),pic('good-layout'));
    }
}

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(10, {"1":[1,1,1],"2":[2,1],"3":[2,2],"4":[2],"5":[1],"6":[2,2],"7":[1,1],"8":[1,2],"9":[1],"10":[1,1,1],"11":[2],"12":[1,2],"13":[1,1]});
    const verify = require('assert');
    verify.match(panels.get('10-1-1-1').svg,/Dominant 0/);
    verify.match(panels.get('10-1-3-1').svg,/envelope/);
    const pierce=panels.get('10-2-1-1').spec;
    verify.equal(pierce.parts.filter(p=>p.key==='capacitor').length,2);
    for(const k of ['crystal','not_gate','resistor'])verify(pierce.parts.some(p=>p.key===k));
    const loadPage=require('./test-diagram-geometry').render('lessons/module-10/lesson-02.html',undefined,true);
    const cap=id=>loadPage.document.getElementById(id);
    const loadPlot=()=>cap('study-10-2-1-2').innerHTML;
    const initial=loadPlot();
    for (const a of [6,12,19,24,30]) for (const b of [6,12,19,24,30]){
        for(const [id,v] of [['pierce-c1',a],['pierce-c2',b]]){
            cap(id).value=String(v);
            cap(id)._listeners.get('input').forEach(f=>f());
            verify.equal(parseFloat(cap(id+'-val').textContent),v);
        }
        const pf=1/(1/a+1/b)+3;
        const diagram=cap('study-10-2-1-1').innerHTML;
        verify(diagram.includes('C1 · '+a+' pF') && diagram.includes('C2 · '+b+' pF'));
        verify(Math.abs(parseFloat(cap('pierce-load').textContent)-pf)<0.00501);
        const y=mark=>+loadPlot().match(new RegExp('<rect [^>]*? y="([0-9.]+)"[^>]*data-mark="'+mark+'"'))[1];
        verify.equal(y('start-stray'),225-9*12.5);
        verify(Math.abs(y('now-stray')-(225-9*pf))<0.00501);
        verify(Math.abs(y('now-series')-y('now-stray')-27)<0.011);
        verify.equal(loadPlot()===initial,a===19 && b===19);
    }
    verify.match(panels.get('10-2-2-1').svg,/reactance/);
    verify.match(panels.get('10-3-1-2').svg,/dogbone/);
    verify.match(panels.get('10-3-2-2').svg,/plane/);
    const page=require('./test-diagram-geometry').render('lessons/module-10/lesson-01.html',undefined,true);
    const el=id=>page.document.getElementById(id), knob=el('bench-duty');
    const probe=page.figures.get('probe-circuit-svg').spec;
    verify.equal(probe.parts.filter(p=>p.key==='capacitor').length,3);
    const trim=el('probe-comp');
    for(const v of [0,25,50,75,100,50]){
        trim.value=String(v);
        trim._listeners.get('input').forEach(f=>f());
        const wave=el('probe-response').innerHTML;
        verify.match(wave,/data-mark="output"/);
        verify.equal(wave.includes('data-mark="reference-output"'),v!==50);
        verify.equal(parseFloat(el('probe-comp-label').textContent),+(115/9*v/50).toFixed(2));
    }
    const graph=()=>el('study-10-1-2-1').innerHTML;
    const start=graph();
    for(const d of [10,25,50,75,90,50]){
        knob.value=String(d);
        knob._listeners.get('input').forEach(f=>f());
        verify.equal(parseFloat(el('bench-duty-val').textContent),d);
        verify(Math.abs(parseFloat(el('bench-ripple').textContent)-2.4*d/100*(1-d/100))<.0006);
        verify.equal(graph()===start,d===50);
        for(const mark of ['input','output'])verify.equal(graph().includes('data-mark="reference-'+mark+'"'),d!==50);
    }
    const dmm=panels.get('10-5-1-1').spec;
    verify.equal(dmm.parts.filter(p=>p.key==='resistor').length,2);
    verify.match(panels.get('10-6-2-2').svg,/trace-1/);
    verify.match(panels.get('10-12-2-2').svg,/64%/);
    const tvs=panels.get('10-13-2-1').spec.parts.find(p=>p.key==='zener');
    verify.equal(tvs.rotate,270);
    verify.equal(panels.get('10-10-2-1').spec.parts.filter(p=>p.key==='opamp').length,1);
    console.log('Module 10 verified',panels.size,'rendered panels');
}

// 10-16. Every setting of the connector lab against the five limits of the Samtec report, p. 8. Half of the contacts carry the return.
{
    const verify=require('assert'), LIMITS={4:5.7,8:4.1,12:3.4,16:3.0,40:2.0}, file='lessons/module-10/lesson-16.html';
    const look=mutate=>{
        const page=require('./test-diagram-geometry').render(file,mutate,true), el=id=>page.document.getElementById('contact-'+id), need=el('need'), scale=[];
        const bars=(svg,name)=>[...svg.matchAll(/<rect x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*data-mark="(\w+)"/g)].filter(m=>m[3]===name).map(m=>+m[2]);
        for(let amps=4;amps<=40;amps+=4){
            need.value=String(amps); need._listeners.get('input').forEach(f=>f());
            const svg=el('view').innerHTML, gets=bars(svg,'gets'), limit=bars(svg,'limit'), said=/^(\d+) contacts are the smallest tested number that is enough\. Each contact gets ([\d.]+) A and may carry ([\d.]+) A\.$/.exec(el('result').textContent.replace(/\u00a0/g,' '));
            verify.equal(gets.length,5); verify.equal(limit.length,5); verify(said,'10-16 result at '+amps+' A');
            Object.entries(LIMITS).forEach(([n,most],i)=>{ scale.push(limit[i]/most); verify(Math.abs(limit[i]/most-7.5)<0.01,'10-16 limit of '+n); verify(Math.abs(gets[i]/7.5-2*amps/n)<0.002,'10-16 share of '+n+' contacts at '+amps+' A'); });
            const best=Object.keys(LIMITS).map(Number).sort((a,b)=>a-b).find(n=>2*amps/n<=LIMITS[n]+1e-9);
            verify.equal(+said[1],best,'10-16 smallest test that is enough at '+amps+' A'); verify(Math.abs(said[2]-2*amps/best)<0.051&&+said[3]===LIMITS[best]);
            // The labels beside the bars, in the order of the tests. A green one belongs to a test that is enough.
            const label=[...svg.matchAll(/fill="(#\w+)"[^>]*>(gets|may carry) ([\d.]+) A</g)].map(m=>[m[2],+m[3],m[1]]);
            verify.deepEqual(label,Object.entries(LIMITS).flatMap(([n,most])=>[['gets',+(2*amps/n).toFixed(1),2*amps/n<=most+1e-9?'#34d399':'#fb7185'],['may carry',most,'#6ee7ff']]),'10-16 labels at '+amps+' A');
        }
        el('reset')._listeners.get('click').forEach(f=>f()); verify.equal(need.value,'12');
        // The picture at the top: four arrows to the right through the supply contacts, four to the left through the return contacts.
        const way=el('path').innerHTML, lines=name=>[...way.matchAll(new RegExp('<line x1="(\\d+)" y1="(\\d+)" x2="(\\d+)" y2="(\\d+)"[^>]*data-mark="'+name+'"/><polygon points="(\\d+),(\\d+) ([\\d.]+),','g'))].map(m=>m.slice(1).map(Number));
        for(const [name,part,right] of [['to-board','supply-contact',1],['from-board','return-contact',0]]){
            const wires=lines(name), parts=[...way.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*data-mark="([\w-]+)"/g)].filter(m=>m[5]===part).map(m=>m.slice(1,5).map(Number));
            verify.equal(wires.length,4); verify.equal(parts.length,4);
            wires.forEach(([x1,y1,x2,y2,tip,,tail],i)=>{ verify(y1===y2&&tip===x2&&(x2>x1)===!!right&&(tip>tail)===!!right,'10-16 arrow '+name); const [x,y,w,h]=parts[i]; verify(y+h/2===y1&&x>Math.min(x1,x2)&&x+w<Math.max(x1,x2),'10-16 contact '+part+' off its wire'); });
        }
    };
    look();
    for(const [from,to] of [['[12, 3.4]','[12, 3.8]'],['need / (n / 2)','need / n'],['rows.find(fits)','rows.filter(fits).at(-1)'],['line(242, y, 82, y,','line(82, y, 242, y,'],["'gets ' + amps(r.gets)","'gets ' + amps(r.limit)"]]) verify.throws(()=>look(h=>{ verify.equal(h.split(from).length,2,from); return h.replace(from,to); }),'planted mistake not refused: '+to);
    const text=require('fs').readFileSync(file,'utf8').replace(/&nbsp;/g,' '); for(const s of ['40 / 5.7 = 7.02','it would get 40 / 8 = 5 A','which is 22.8 A','allows them 80 A','20 × 2 = 40 A','allows 2.3 A per contact in air of 85 °C, but only 1.1 A at 115 °C','may get 40 °C warmer','by only about 16 °C','already there the first time (pp. 7 and 8)']) verify(text.includes(s),'10-16 lost: '+s);
    // The limits stand again above the two problems. Only the paragraph on warm air is folded, the second test stays open.
    verify(text.includes('The limits per contact were '+Object.entries(LIMITS).map(([n,most],i)=>most.toFixed(1)+' A with '+n+(i?'':' contacts')).join(', ').replace(/, ([^,]*)$/,' and $1')+'.'),'10-16 limits above the problems');
    const open=text.replace(/<details\b[\s\S]*?<\/details>/g,''); verify(!open.includes('takes 125 °C')&&text.includes('takes 125 °C')&&open.includes('In a second test of the same report'),'10-16 what is folded');
    // 1.85 A warmed all 40 contacts by 17.57 °C on average (p. 20). The heat goes with the square of the current.
    verify.equal(Math.round(17.57*(1.75/1.85)**2),16); verify.equal(125-85,40);
    // The two problems. The limit of the next larger test holds for a number of contacts between two tests.
    const limitFor=n=>LIMITS[Object.keys(LIMITS).map(Number).sort((a,b)=>a-b).find(t=>t>=n)], supply=amps=>{ for(let n=1;n<=20;n++) if(amps/n<=limitFor(2*n)+1e-9) return n; };
    const asked=id=>{ const m=new RegExp("id: '"+id+"',\\s+question: '([^']+)',\\s+expected: ([\\d.]+), tolerance: ([\\d.]+)").exec(text); verify(m,id); return {q:m[1],right:+m[2],off:+m[3]}; };
    const p1=asked('study-10-16-p1'), p2=asked('study-10-16-p2'), near=(p,v)=>Math.abs(v-p.right)<=p.off*p.right;
    verify.equal(p1.right,8*limitFor(16)); verify(p1.q.includes('8 supply contacts and 8 return')); for(const v of [8,8*LIMITS[8],16*LIMITS[16],8*LIMITS[4],8*LIMITS[40]]) verify(!near(p1,v),'10-16 problem 1 accepts '+v);
    verify.equal(p2.right,supply(26)); verify(p2.q.includes('needs 26')); for(const v of [26,20,Math.ceil(26/3),Math.ceil(26/4.1),Math.ceil(26/5.7),8,12,14]) verify(!near(p2,v),'10-16 problem 2 accepts '+v);
    verify.equal(+(40/5.7).toFixed(2),7.02); verify.equal(+(4*LIMITS[4]).toFixed(1),22.8); verify.equal(40*LIMITS[40],80);
    console.log('10-16: 10 currents against 5 measured limits, the picture of the way of the current, 2 problems, 5 planted mistakes refused');
}

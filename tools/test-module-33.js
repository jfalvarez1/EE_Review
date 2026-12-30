'use strict';
// Module 33, First Circuits. Works out the examples, the choices and the stored answers from the values in the text,
// adds up every printed sum, solves every drawing from its own labels and wires, checks that each choice in a question
// gives its reason, and reads the lab picture back at every setting of its controls.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {picture,close,one,colors}=require('./lab-picture');
const {sums,words,values,drawings,solve}=require('./lesson-numbers');
const file=n=>'lessons/module-33/lesson-'+String(n).padStart(2,'0')+'.html';
const plain=s=>s.replace(/&nbsp;/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const round=(x,d)=>+x.toFixed(d);
const said=(n,...lines)=>{   // the text with its tags removed, and with a no-break space read as a space
    const text=fs.readFileSync(file(n),'utf8').replace(/<script>[\s\S]*/,'').replace(/&nbsp;/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
    for(const line of lines)assert(text.includes(line),file(n)+' does not say: '+line);
};
const money=x=>x.toLocaleString('en-US',{maximumFractionDigits:6});
// Every sum on the page and in the exercise is right. The count makes sure that the reader still finds them.
const adds=(n,page,script)=>{
    const html=fs.readFileSync(file(n),'utf8'),found=[sums(words(html)).length,sums(html.split('<script>')[1].replace(/\\u00a0/g,' ')).length];
    assert.deepEqual(found,[page,script],file(n)+': number of sums on the page and in the exercise');
};
// The values with a unit that a lesson uses, in the text, the drawings and the exercise. A mistyped number is a new value.
const uses=(n,want)=>assert.equal(values(fs.readFileSync(file(n),'utf8')).join(' | '),want,file(n)+': the values it uses');
// The short questions about earlier lessons, word for word, with their answers.
const recall=(n,...want)=>assert.deepEqual([...fs.readFileSync(file(n),'utf8').matchAll(/<summary>From lesson (\d): ([\s\S]*?)<\/summary>\s*<p>([\s\S]*?)<\/p>/g)].map(m=>[+m[1],plain(m[2]),plain(m[3])]),want,file(n)+': a question about an earlier lesson');
// Each drawing: its parts with their values, its words, the current at each arrow in mA, and voltages across parts.
const drawn=(n,...want)=>{
    const got=drawings(fs.readFileSync(file(n),'utf8'));
    assert.equal(got.length,want.length,file(n)+': number of drawings');
    got.forEach((d,k)=>{
        const w=want[k],where=file(n)+' drawing '+(k+1);
        assert.equal(d.parts.filter(p=>p.key!=='ground').map(p=>[p.letter,p.label,p.value].filter(Boolean).join(' ')).join(' | '),w.parts,where+': parts');
        assert.deepEqual(Array.from(d.texts||[],t=>t.text),w.texts||[],where+': words');
        assert.equal((d.arrows||[]).length,(w.arrows||[]).length,where+': arrows');
        if(!w.across)return;
        const s=solve(d,w.other);
        (w.arrows||[]).forEach((mA,i)=>near(s.arrows[i],mA,where+': arrow '+(i+1)));
        for(const [name,V] of Object.entries(w.across))near(s.across[name],V,where+': voltage across '+name);
    });
};
const near=(got,want,what)=>assert(Math.abs(got-want)<1e-5,what+' is '+got+' instead of '+want);
// The marks under a bar: each number stands where a bar of that value would end.
const scale=(p,full,unit,y)=>{
    const marks=p.texts.filter(t=>t.y===y);assert.deepEqual(marks.map(t=>t.text),['0',String(full/2),full+' '+unit]);
    for(const t of marks)close(t.x,30+300*parseFloat(t.text)/full,'the mark '+t.text);
};

// Every question: one opening prediction, then practice. Options a, b, c … each with a reason, and one of them right.
function questions(n){
    const html=fs.readFileSync(file(n),'utf8'),blocks=html.split('<div class="checkpoint"').slice(1);
    assert.equal((html.match(/class="checkpoint"/g)||[]).length,blocks.length,file(n));
    const list=blocks.map((block,i)=>{
        const [,kind,answer]=block.match(/^ data-kind="(\w+)" data-answer="(\w)">/);
        assert.equal(kind,i||n===0?'choose':'predict',file(n)+' question '+(i+1));
        const options=[...block.split('</ol>')[0].matchAll(/<li data-k="(\w)"(?: data-unsure)?>([\s\S]*?)<div class="cp-why">([\s\S]*?)<\/div><\/li>/g)].map(m=>({key:m[1],text:plain(m[2]),why:plain(m[3])}));
        assert.equal(options.length,(block.split('</ol>')[0].match(/<li /g)||[]).length,file(n)+': a choice without a reason');
        assert.equal(options.map(o=>o.key).join(''),'abcde'.slice(0,options.length),file(n));
        assert(options.length>=3&&options.every(o=>o.why.length>20),file(n)+': a reason is too short');
        assert.equal(new Set(options.map(o=>o.text)).size,options.length,file(n)+': two equal choices');
        return {ask:plain(block.match(/<p class="cp-q">([\s\S]*?)<\/p>/)[1]),right:one(options,o=>o.key===answer,file(n)+': the right answer').text,options:options.map(o=>o.text)};
    });
    // A value and its unit stay on one line in the text.
    const loose=html.split('<script>')[0].replace(/<[^>]+>/g,'|').match(/\d (?:mA|A|mV|V|C|s|mW|W|J|MΩ|kΩ|Ω)(?!\w)/);
    assert.equal(loose,null,file(n)+': a line can break inside '+(loose&&loose[0]));
    assert(!/<td>[A-Z] = /.test(html),file(n)+': a formula in a table can break in two');
    // The right answer must not always sit in the same place.
    assert(new Set(blocks.map(b=>b.match(/data-answer="(\w)"/)[1])).size>1,file(n)+': the right answer is always at the same letter');
    return list;
}
const holds=(q,ask,right,...wrong)=>{
    assert(q.ask.includes(ask),'the question has changed: '+q.ask);
    assert.equal(q.right,right,q.ask);
    for(const w of wrong)assert(q.options.includes(w),q.ask+' has no choice '+w);
};
// The stored answer, the question with the values it was worked out from, and the solution that ends in the same answer.
const stored=(n,want,ask)=>{
    const html=fs.readFileSync(file(n),'utf8'),got=[...html.matchAll(/"expected": ([\d.]+),\s+"unit": "([^"]+)"/g)].map(m=>[+m[1],m[2]]);
    const field=name=>html.match(new RegExp('"'+name+'": "([^"]*)"'))[1].replace(/\\u00a0/g,' ');
    assert.equal(field('question'),ask,file(n)+': the exercise has changed');
    assert(field('solution').includes('= '+round(want[0],2)+' '+want[1]),file(n)+': the solution does not reach '+want.join(' '));
    assert.equal(got.length,1,file(n));
    assert(Math.abs(got[0][0]/want[0]-1)<0.0025&&got[0][1]===want[1],file(n)+' stores '+got[0].join(' ')+' instead of '+want.join(' '));
};

// Reads the picture of a lab back at every setting of its two controls.
function lab(n,check,settings){
    const html=fs.readFileSync(file(n),'utf8'),{context,document}=createLessonContext(html);
    let model;
    const mount=context.EngineeringLab;
    context.EngineeringLab=(id,fn,name)=>{model=fn;mount(id,fn,name)};
    const inputs=[...html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)].map(m=>{
        const el=document.getElementById(m[1]);el.value=m[5];el.defaultValue=m[5];return {el,min:+m[2],max:+m[3],step:+m[4]};
    });
    assert.equal(inputs.length,2);
    for(const script of extractScripts(html))vm.runInContext(script,context);
    let seen=0;
    for(let a=inputs[0].min;a<=inputs[0].max;a+=inputs[0].step)for(let b=inputs[1].min;b<=inputs[1].max;b+=inputs[1].step){
        const [svg,line,values]=model(a,b,context.StudyPlot);
        check(a,b,line,values,picture(svg));seen++;
    }
    assert.equal(seen,settings,file(n));
}

// 33-1. Charge is current times time. The value of e is exact, SI brochure, 9th edition, section 2.2.
{
    const e=1.602176634e-19,q=questions(1),Q=0.20*60;
    assert.equal(q.length,4);
    said(1,'One electron carries 1.602 × 10−19 C','0, a decimal point, '+(e.toFixed(22).match(/\.(0+)/)[1].length)+' zeros and then 1602','about '+(1/e/1e18).toFixed(1)+' billion billion electrons','2 mA is '+2/1000+' A','Q = 0.20 A × 60 s = '+money(Q)+' C','is about '+(Q/e/1e18).toFixed(0)+' billion billion electrons','0.20 A is '+0.20*1000+' mA');
    holds(q[0],'reads 0.20 A','0.20 A','0 A','Less than 0.20 A','More than 0.20 A');
    holds(q[1],'30 C of charge passes a point in 120 s',money(30/120)+' A',money(30*120)+' A',money(120/30)+' A');
    holds(q[2],'with a switch between the two lamps','Both lamps go out.','One lamp stays on, because the current reaches it before the switch.','Both lamps get dimmer.');
    holds(q[3],'2 mA flows through a small device for one hour',money(round(0.002*3600,6))+' C',money(2*3600)+' C',money(0.002*60)+' C');
    stored(1,[0.20*5*60,'C'],'The same lamp stays on for '+5+' minutes. The current is still 0.20 A. How much charge passes through it?');
    adds(1,3,2);
    uses(1,'9 V | 0 A | 0.002 A | 0.20 A | 0.25 A | 1 A | 2 A | 4 A | 3,600 A | 2 mA | 200 mA | 1,000 mA | 0.12 C | 0.20 C | 0.25 C | 7.2 C | 12 C | 30 C | 60 C | 7,200 C | 60 s | 120 s | 300 s | 3,600 s');
    drawn(1,{parts:'Battery | A A1 | S1 | Lamp | A A2',texts:['reads 0.20 A','reads 0.20 A'],arrows:[200,200],across:{Lamp:6},other:{source:6,lamp:6/0.20,switch_spst:1e-6}});
}
// 33-2. Voltage is energy for each coulomb. Power is energy for each second.
{
    const q=questions(2),Q=0.20*60,E=Q*9;
    assert.equal(q.length,4);
    said(2,'Q = I × t = 0.20 A × 60 s = '+Q+' C','E = Q × V = 12 C × 9 V = '+E+' J','P = 108 J ÷ 60 s = '+E/60+' W','P = V × I = 9 V × 0.20 A = '+9*0.20+' W','VBA, and that is −9 V');
    assert(Math.abs(0.1*9.81*1-1)<0.03,'100 g lifted by 1 m');
    // One meter of copper, 0.65 mm thick, resistivity 1.68e-8 Ω·m (OpenStax University Physics 2, Table 9.1).
    said(2,'0.65 mm thick, takes about '+round(0.20**2*1.68e-8/(Math.PI/4*0.65e-3**2),3)+' W','A sensitive voltmeter would show about '+round(0.20*1.68e-8/(Math.PI/4*0.65e-3**2),2)+' V between the two ends of this wire','VAB is 9 V − 0 V = 9 V, and VBA is 0 V − 9 V = −9 V','The lamp takes '+9*0.20+' W');
    holds(q[0],'between the two ends','9 V and 0 A','0 V and 0 A');
    holds(q[1],'5 V supply delivers 0.10 A',5*0.10+' W',5/0.10+' W',0.10/5+' W');
    holds(q[2],'9 V above the − end and point B is 4 V above it',9-4+' V',9+4+' V','4 V','−'+(9-4)+' V');
    holds(q[3],'use up each second',9*0.20+' J of energy');
    stored(2,[0.20*60*5,'J'],'A small lamp is plugged into a USB charger that gives 5 V. As in the example, 0.20 A flows for 60 s. How much energy does the lamp take?');
    adds(2,9,3);
    uses(2,'0 V | 0.01 V | 4 V | 4.8 V | 5 V | 9 V | 13 V | 0 A | 0.10 A | 0.20 A | 0.25 A | 0.002 W | 0.02 W | 0.5 W | 1.0 W | 1.8 W | 50 W | 1 J | 1.8 J | 9 J | 60 J | 108 J | 0.20 C | 12 C | 30 C | 60 s | 120 s');
    recall(2,[1,'30 C of charge passes a point in 120 s. What is the current?','30 C ÷ 120 s = '+30/120+' A. Current is charge per second.'],[1,'0.20 A flows into a lamp. How much flows out of it?','0.20 A. The lamp does not use up current.']);
    drawn(2,{parts:'9 V',texts:['+ end','− end']},{parts:'9 V | Lamp | V',texts:['A','C','B','D','0.20 A','9 V'],arrows:[200,200],across:{Lamp:9,meter:9},other:{lamp:9/0.20,meterV:1e12}});
}
// 33-3. Ohm's law, in volts, kilohms and milliamperes.
{
    const q=questions(3);
    assert.equal(q.length,4);
    said(3,'9 V ÷ 1,800 Ω = '+9/1800+' A = '+9/1.8+' mA','9 V × 0.005 A = '+9*0.005+' W = '+9*5+' mW','3 V ÷ 1.5 kΩ = '+3/1.5+' mA','9 V ÷ 1,000 Ω = '+9/1000+' A','9 V ÷ 1 kΩ = '+9/1+' mA','For 18 mA you would need '+9/18+' kΩ','9 V ÷ 0.1 Ω = '+9/0.1+' A','from '+9/1.5+' mA to '+9/3+' mA');
    holds(q[0],'drives 9 mA through a 1 kΩ resistor',9/2+' mA','Still 9 mA',9*2+' mA');
    holds(q[1],'10 mA to flow from a 5 V supply',5/0.010+' Ω',5*0.010+' Ω',5/10+' Ω',10/5+' Ω');
    holds(q[2],'2 mA flows through a 4.7 kΩ',2*4.7+' V',4.7/2+' V',money(2*4700)+' V');
    holds(q[3],'lies in a drawer','1 kΩ','0 Ω');
    stored(3,[5/1.8,'mA'],'You connect the same 1.8 kΩ resistor to a 5 V supply. What is the current, in mA? Round to two decimal places.');
    adds(3,14,1);
    uses(3,'2.35 V | 3 V | 5 V | 9 V | 9.4 V | 12 V | 9,400 V | 0 A | 0.002 A | 0.005 A | 0.009 A | 0.010 A | 0.20 A | 2 A | 10 A | 90 A | 2 mA | 2.78 mA | 3 mA | 4.5 mA | 5 mA | 6 mA | 9 mA | 10 mA | 18 mA | 24 mA | 0 Ω | 0.05 Ω | 0.1 Ω | 0.5 Ω | 2 Ω | 500 Ω | 1,000 Ω | 1,800 Ω | 4,700 Ω | 0.5 kΩ | 1 kΩ | 1.5 kΩ | 1.8 kΩ | 2 kΩ | 3 kΩ | 4.7 kΩ | 0.045 W | 45 mW | 60 C | 300 s');
    recall(3,[2,'a 9 V battery has nothing connected to it. What are its voltage and its current?','9 V and 0 A. The battery keeps its voltage without any current.'],[1,'a lamp carries 0.20 A for 300 s. How much charge passes?','0.20 A × 300 s = '+0.20*300+' C.']);
    drawn(3,{parts:'9 V | R1 1 kΩ',texts:[9/1+' mA'],arrows:[9/1],across:{R1:9}},{parts:'9 V | R1 2 kΩ',texts:['?'],arrows:[9/2],across:{R1:9}},{parts:'9 V | R1 1.8 kΩ',texts:['?'],arrows:[9/1.8],across:{R1:9}});

    // The lab: the bar for the voltage follows the battery alone, the bar for the current is V ÷ R.
    lab(3,(v,r,line,[mA],p)=>{
        const label=round(v/r,2)+' mA';
        close(mA,v/r,'current');
        const volts=one(p.rects,b=>b.fill===colors.blue,'the voltage bar'),amps=one(p.rects,b=>b.fill===colors.gold,'the current bar');
        close(volts.width,300*v/12,'voltage bar');close(amps.width,300*mA/24,'current bar');
        assert(volts.width<=300&&amps.width<=300,'a bar leaves its scale at '+v+' V and '+r+' kΩ');
        one(p.texts,t=>t.text==='Voltage across the resistor: '+v+' V','the voltage in words');one(p.texts,t=>t.text==='Current: '+label,'the current in words');
        assert.equal(line,v+' V ÷ '+r+' kΩ = '+label);
        scale(p,12,'V',76);scale(p,24,'mA',174);
    },12*20);
}
// 33-4. One loop: the resistances add up, and so do the voltages.
{
    const q=questions(4),series=(V,...R)=>{const i=V/R.reduce((a,b)=>a+b);return {i,v:R.map(r=>round(i*r,6))};};
    const a=series(9,1,2),b=series(9,1,8),c=series(5,1.5,1),twin=series(9,1,3.5);
    assert.equal(q.length,4);
    said(4,'I = 9 V ÷ 3 kΩ = '+a.i+' mA','V1 = 3 mA × 1 kΩ = '+a.v[0]+' V','V2 = 3 mA × 2 kΩ = '+a.v[1]+' V','3 V + 6 V = 9 V','from 3 mA to '+b.i+' mA','1 kΩ + 8 kΩ = '+(1+8)+' kΩ','Use 10 Ω for R1 and 20 Ω for R2','You get '+round(series(9,10,20).v[0],6)+' V and '+round(series(9,10,20).v[1],6)+' V again');
    holds(q[0],'R1 has 3 V across it','It falls to '+b.v[0]+' V.','It rises.');
    holds(q[1],'across the 1.5 kΩ resistor',c.v[0]+' V',5/2+' V',c.v[1]+' V','5 V');
    holds(q[2],'second lamp of the same type in series','Both lamps are equally bright, and dimmer than the single lamp was.');
    holds(q[3],'open switch','5 V','0 V',5/2+' V');
    stored(4,[twin.v[1],'V'],'The battery is still 9 V and R1 is still 1 kΩ. R2 is now 3.5 kΩ. What is the voltage across R2?');
    said(4,'read lesson 9. A meter that is set to current must never touch both ends of a battery.');
    adds(4,15,9);
    uses(4,'0 V | 1 V | 2 V | 2.5 V | 3 V | 4 V | 5 V | 6 V | 7 V | 9 V | 0 A | 0 mA | 1 mA | 2 mA | 3 mA | 4.5 mA | 5 mA | 9 mA | 10 Ω | 20 Ω | 120 Ω | 1 kΩ | 1.5 kΩ | 1.8 kΩ | 2 kΩ | 2.5 kΩ | 3 kΩ | 3.5 kΩ | 4.5 kΩ | 8 kΩ | 9 kΩ | 3 J | 6 J | 9 J');
    recall(4,[3,'a 1.8 kΩ resistor is connected to a 9 V battery. What is the current?','9 V ÷ 1.8 kΩ = '+9/1.8+' mA.'],[2,'point A is 9 V above the − end of a battery and point B is 4 V above it. What is VAB?','9 V − 4 V = '+(9-4)+' V.']);
    const first={R1:a.v[0],R2:a.v[1]};
    {
        // R2 is open in this drawing, so all of the battery voltage is across the break. The meter resistance of 10 MΩ changes nothing.
        const html=fs.readFileSync(file(4),'utf8'),broken=drawings(html)[1],s=solve({...broken,parts:broken.parts.map(p=>p.label==='R2'?{...p,value:'1000000 MΩ'}:p)},{meterV:1e13});
        assert.equal(broken.parts.find(p=>p.key==='meter').label,'reads '+round(s.across['reads 9 V'],3)+' V');
        const rows=[...html.split('<div id="fc4-open"></div>')[1].split('</table>')[0].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(m=>m.slice(1).map(plain));
        assert.deepEqual(rows,[['Voltage of the battery','9 V','9 V'],['Current',a.i+' mA',round(s.through['9 V'],3)+' mA'],['Voltage across R1',a.v[0]+' V',round(s.across.R1,3)+' V'],['Voltage across R2',a.v[1]+' V',round(s.across.R2,3)+' V']]);
        said(4,'A good 2 kΩ resistor would then carry 9 V ÷ 2 kΩ = '+9/2+' mA','0 V + 9 V = '+(0+9)+' V','so R2 is open');
    }
    drawn(4,{parts:'9 V | R1 1 kΩ | R2 2 kΩ',texts:[a.i+' mA',a.v[0]+' V',a.v[1]+' V'],arrows:[a.i],across:first},{parts:'9 V | R1 1 kΩ | R2 2 kΩ | V reads 9 V'},{parts:'9 V | R1 1 kΩ | R2 2 kΩ',texts:['?','V1 = ?','V2 = ?'],arrows:[a.i],across:first},{parts:'9 V | R1 1 kΩ | R2 2 kΩ',texts:['','',''],arrows:[a.i],across:first});
}
// 33-5. Branches: the same voltage across each, and the currents add up.
const parallel=(a,b)=>a*b/(a+b);
{
    const q=questions(5);
    assert.equal(q.length,4);
    said(5,'I1 = 9 V ÷ 1 kΩ = '+9/1+' mA, and I2 = 9 V ÷ 3 kΩ = '+9/3+' mA','9 mA + 3 mA = '+(9/1+9/3)+' mA','9 V ÷ 12 mA = '+9/12+' kΩ = '+9000/12+' Ω','1 kΩ × 3 kΩ ÷ '+(1+3)+' kΩ = '+parallel(1,3)+' kΩ',
        'I2 rises from 3 mA to '+9/0.5+' mA, and the battery current rises from 12 mA to '+(9+9/0.5)+' mA','5 V ÷ 1.5 kΩ = '+round(5/1.5,2)+' mA and 5 V ÷ 1 kΩ = 5 mA, together '+round(5/1.5+5,2)+' mA','5 V ÷ 2.5 kΩ = '+5/2.5+' mA','but use 10 Ω and 30 Ω','It shows '+(9/10).toFixed(2)+' A and '+(9/30).toFixed(2)+' A in the branches, and '+(9/10+9/30).toFixed(2)+' A');
    holds(q[0],'current from the battery now',9+9+' mA','9 mA, and each resistor gets half of it.',9/2+' mA');
    holds(q[1],'One branch carries 9 mA',12-9+' mA',12/2+' mA',12+9+' mA');
    holds(q[2],'equivalent resistance',money(round(parallel(1000,1500),6))+' Ω',money(1000+1500)+' Ω',money((1000+1500)/2)+' Ω');
    holds(q[3],'In which circuit does the supply deliver more current','Circuit B','Circuit A','It delivers the same current in both.');
    stored(5,[9/1+9/4.5,'mA'],'Take the worked example again and change R2 to 4.5 kΩ. What current does the battery deliver, in mA?');
    adds(5,13,3);
    uses(5,'3 V | 4.5 V | 5 V | 6 V | 9 V | 0.30 A | 0.90 A | 1.20 A | 2 mA | 3 mA | 3.33 mA | 4.5 mA | 5 mA | 6 mA | 8.33 mA | 9 mA | 10 mA | 11 mA | 12 mA | 18 mA | 21 mA | 27 mA | 30 mA | 10 Ω | 30 Ω | 500 Ω | 600 Ω | 750 Ω | 1,000 Ω | 1,250 Ω | 2,500 Ω | 0.5 kΩ | 0.6 kΩ | 0.75 kΩ | 1 kΩ | 1.5 kΩ | 2 kΩ | 2.5 kΩ | 3 kΩ | 4 kΩ | 4.5 kΩ');
    recall(5,[4,'1 kΩ and 2 kΩ are in series with a 9 V battery. What is the voltage across each?',9*1/3+' V and '+9*2/3+' V. The current is 9 V ÷ 3 kΩ = '+9/3+' mA.'],[3,'10 mA flows from a 5 V supply through one resistor. What is its resistance?','5 V ÷ 10 mA = '+5/10+' kΩ = '+5/0.010+' Ω.']);
    const both={R1:9,R2:9};
    drawn(5,{parts:'9 V | R1 1 kΩ',texts:[9/1+' mA'],arrows:[9/1],across:{R1:9}},{parts:'9 V | R1 1 kΩ | R2 1 kΩ',texts:['?','?','?'],arrows:[9/1+9/1,9/1,9/1],across:both},{parts:'9 V | R1 1 kΩ | R2 3 kΩ',texts:['I = ?','I1 = ?','I2 = ?'],arrows:[9/1+9/3,9/1,9/3],across:both});
    lab(5,(r2,v,line,values,p)=>{
        const want=[v,v/r2,v+v/r2],names=['I1, through R1','I2, through R2','Battery current'],fills=[colors.blue,colors.gold,colors.green];
        want.forEach((mA,k)=>{
            close(values[k],mA,names[k]);
            const bar=one(p.rects,b=>b.fill===fills[k],'the bar for '+names[k]);
            close(bar.width,300*mA/30,names[k]);assert(bar.width<=300,'a bar leaves its scale at '+r2+' kΩ and '+v+' V');
            one(p.texts,t=>t.text===names[k]+': '+round(mA,2)+' mA',names[k]+' in words');
        });
        assert.equal(line,round(v,2)+' mA + '+round(v/r2,2)+' mA = '+round(v+v/r2,2)+' mA. Equivalent resistance: '+round(parallel(1,r2),3)+' kΩ');
        scale(p,30,'mA',192);
    },20*9);
}
// 33-6. Three resistors: two in parallel, and one in series with them.
{
    const q=questions(6),node=(V,r1,...down)=>V*(down.length>1?parallel(...down):down[0])/(r1+(down.length>1?parallel(...down):down[0]));
    assert.equal(q.length,4);
    said(6,'3 kΩ × 1.5 kΩ ÷ '+(3+1.5)+' kΩ = '+parallel(3,1.5)+' kΩ','9 V ÷ 3 kΩ = '+9/3+' mA','VX = 3 mA × 1 kΩ = '+node(9,2,3,1.5)+' V','3 mA × 2 kΩ = '+3*2+' V','3 V ÷ 3 kΩ = '+3/3+' mA','3 V ÷ 1.5 kΩ = '+3/1.5+' mA','R2 ∥ R3 = 6 kΩ × 3 kΩ ÷ '+(6+3)+' kΩ = '+parallel(6,3)+' kΩ. With R1 that makes '+(1+parallel(6,3))+' kΩ');
    holds(q[0],'connected in the same way','Yes. In both drawings R2 and R3 go from point X to ground.');
    holds(q[1],'goes from A to B',9-3+' V',9+3+' V','9 V');
    holds(q[2],'Are R1 and R2 in series','No, because the current splits at the dot.');
    holds(q[3],'with new values',round(node(5,1,6,3),2)+' V',round(node(5,1,6),2)+' V',round(5-node(5,1,6,3),2)+' V',round(5*9/10,2)+' V');
    stored(6,[node(9,2,3),'V'],'You take R3 out of the circuit in the worked example. What is the voltage at X now?');
    adds(6,14,3);
    uses(6,'0 V | 1 V | 1.67 V | 3 V | 3.33 V | 4.29 V | 4.5 V | 5 V | 5.4 V | 6 V | 9 V | 12 V | 1 mA | 1.667 mA | 1.8 mA | 2 mA | 3 mA | 9 mA | 12 mA | 1 kΩ | 1.5 kΩ | 2 kΩ | 3 kΩ | 4.5 kΩ | 5 kΩ | 6 kΩ | 8 kΩ | 9 kΩ');
    recall(6,[5,'1 kΩ and 3 kΩ are connected in parallel to a 9 V battery. What current does the battery deliver?',9/1+' mA + '+9/3+' mA = '+(9/1+9/3)+' mA.'],[4,'1 kΩ and 8 kΩ are in series with a 9 V battery. What is the voltage across the 1 kΩ resistor?',9*1/9+' V. The current is 9 V ÷ 9 kΩ = '+9/9+' mA.']);
    const X=node(9,2,3,1.5),same={parts:'9 V | R1 2 kΩ | R2 3 kΩ | R3 1.5 kΩ',across:{R1:9-X,R2:X,R3:X}};
    drawn(6,{...same,texts:['X']},{...same,texts:['X']},{...same,texts:['node 1','node X','ground']});
}
// 33-7. The voltage divider: the output is the share of R2.
const divide=(V,r1,r2)=>V*r2/(r1+r2);
{
    const q=questions(7);
    assert.equal(q.length,4);
    said(7,'rises from '+9/20+' mA to '+9/2+' mA','4.5 mA × 1 kΩ is the same '+4.5*1+' V as 0.45 mA × 10 kΩ','10 kΩ + 15 kΩ = '+(10+15)+' kΩ','15 kΩ ÷ 25 kΩ = '+15/25,'Vout = 5 V × 0.6 = '+divide(5,10,15)+' V','5 V ÷ 25 kΩ = '+5/25+' mA, and 0.2 mA × 15 kΩ = '+round(5/25*15,6)+' V','You get '+divide(9,10,10)+' V both times','The input takes almost no current','exact only as long as nothing is connected to the output',
        'With two 10 kΩ resistors it takes '+round(divide(9,10,parallel(10,2.5))/2.5,6)+' mA when S1 is closed','the output drops to '+round(divide(9,10,parallel(10,2.5)),6)+' V','With 1 kΩ each, the output only drops to '+round(divide(9,1,parallel(1,2.5)),6)+' V',
        ...[r=>9/(r+parallel(r,2.5))-9/(2*r),r=>divide(9,r,r)-divide(9,r,parallel(r,2.5))].map((rise,i)=>['The current through R1 then rises by ','the voltage across it rises by '][i]+[1,10].map(r=>round(rise(r),6)+[' mA',' V'][i]).join(' instead of ')),
        'a larger current from the battery, '+9/2+' mA even with S1 open. That is '+{10:'ten'}[round((9/2)/(9/20),6)]+' times as much as with 10 kΩ',
        '3.3 kΩ ÷ '+round(6.8+3.3,6)+' kΩ = '+round(divide(9,6.8,3.3),2)+' V','the output is 9 V ÷ 4 = '+divide(9,30,10)+' V','The output is '+round(divide(9,10/3,10),6)+' V','= '+round(9/5,6)+' mA, and 1.8 mA × 3 kΩ = '+round(divide(9,2,3),6)+' V');
    holds(q[0],'replace R1 and R2 with 1 kΩ',divide(9,1,1)+' V','Lower than 4.5 V','Higher than 4.5 V');
    holds(q[1],'R1 = 6.8 kΩ and R2 = 3.3 kΩ',round(divide(9,6.8,3.3),2)+' V',round(9-divide(9,6.8,3.3),2)+' V',round(9*3.3/6.8,2)+' V');
    holds(q[2],'3 V from a 9 V battery, and R2 is 10 kΩ',10*(9-3)/3+' kΩ',9*10/3+' kΩ',round(10*3/9,2)+' kΩ');
    holds(q[3],'R2 breaks','9 V','0 V','4.5 V');
    stored(7,[divide(5,15,10),'V'],'By mistake you swap the two resistors of the worked example. R1 is now 15 kΩ and R2 is 10 kΩ. What is the output voltage?');
    said(7,'read lesson 9. A meter that is set to current must never touch both ends of a battery.');
    adds(7,10,17);
    uses(7,'0 V | 0.75 V | 1.5 V | 2 V | 2.25 V | 2.94 V | 3 V | 3.3 V | 3.75 V | 4.37 V | 4.5 V | 4.7 V | 5 V | 5.4 V | 6 V | 6.06 V | 6.75 V | 7 V | 7.5 V | 9 V | 0.075 mA | 0.0891 mA | 0.15 mA | 0.2 mA | 0.3 mA | 0.45 mA | 0.6 mA | 0.75 mA | 1.8 mA | 3 mA | 4.5 mA | 9 mA | 12 mA | 10 Ω | 100 Ω | 1 kΩ | 1.5 kΩ | 2 kΩ | 2.5 kΩ | 3 kΩ | 3.3 kΩ | 3.33 kΩ | 4.7 kΩ | 5 kΩ | 6.8 kΩ | 10 kΩ | 10.1 kΩ | 12 kΩ | 15 kΩ | 20 kΩ | 22 kΩ | 25 kΩ | 30 kΩ | 33 kΩ | 47 kΩ | 60 kΩ | 68 kΩ | 100 kΩ | 101 kΩ | 120 kΩ');
    recall(7,[6,'2 kΩ and 3 kΩ are in series with a 9 V battery. What is the voltage across the 3 kΩ resistor?',round(divide(9,2,3),6)+' V. The current is 9 V ÷ 5 kΩ = '+9/5+' mA, and 1.8 mA × 3 kΩ = '+round(1.8*3,6)+' V.'],[5,'12 mA flows into a junction, and 9 mA leaves through one branch. How much leaves through the other?','12 mA − 9 mA = '+(12-9)+' mA.']);
    drawn(7,{parts:'9 V | R1 10 kΩ | R2 10 kΩ | S1 | R3 2.5 kΩ',texts:[9/20+' mA',9/20+' mA','0 mA',divide(9,10,10)+' V'],arrows:[9/20,9/20,9/20],across:{R1:4.5,R2:divide(9,10,10),R3:0},other:{switch_spst:1e15}},{parts:'5 V | R1 10 kΩ | R2 15 kΩ',texts:['Vout = ?'],across:{R1:2,R2:divide(5,10,15)}},{parts:'9 V | R1 ? | R2 ?',texts:['Vout']},{parts:'9 V | R1 20 kΩ | R2 10 kΩ',texts:[divide(9,2,10)+' V']});
}
// 33-8. The same divider with a load, worked out from the node and then with the source resistance.
const loaded=(V,r1,r2,rl)=>divide(V,r1,parallel(r2,rl)),behind=(V,rs,rl)=>V*rl/(rs+rl);
{
    const q=questions(8),out=round(loaded(9,10,10,5),6);
    assert.equal(q.length,4);
    for(const [V,r1,r2,rl] of [[9,10,10,5],[9,10,10,100],[5,1,1,5],[9,1,1,10],[9,100,100,10],[9,10,10,45]])close(loaded(V,r1,r2,rl),behind(divide(V,r1,r2),parallel(r1,r2),rl),'the shortcut and the full way');
    said(8,'10 kΩ × 5 kΩ ÷ 15 kΩ = '+round(parallel(10,5),2)+' kΩ','÷ '+round(10+parallel(10,5),2)+' kΩ = '+out+' V','9 V − 2.25 V = '+(9-out)+' V','6.75 V ÷ 10 kΩ = '+round((9-out)/10,6)+' mA','2.25 V ÷ 10 kΩ = '+out/10+' mA','2.25 V ÷ 5 kΩ = '+out/5+' mA','Together that is '+round(out/10+out/5,6)+' mA',
        '10 kΩ × 10 kΩ ÷ 20 kΩ = '+parallel(10,10)+' kΩ','4.5 V × 5 kΩ ÷ (5 kΩ + 5 kΩ) = '+out+' V','9 V ÷ 10 kΩ = '+9/10+' mA','4.5 V ÷ 0.9 mA = '+round(4.5/0.9,6)+' kΩ','If RL is as large as RS, the output drops to half. If RL is ten times as large as RS, the output is about '+round(100/11,0)+'% lower','it falls to '+round(loaded(9,100,100,45),2)+' V, because RS is now '+parallel(100,100)+' kΩ','You get '+out+' V, as in the worked example',
        '45 kΩ. The output is then '+round(loaded(9,10,10,45),6)+' V','nine times as large as RS, so it gets nine tenths','5 kΩ ÷ 5.5 kΩ = '+round(loaded(5,1,1,5),2)+' V','drops to '+round(loaded(9,1,1,10),2)+' V','drops to '+round(loaded(9,100,100,10),6)+' V','it takes '+9/2+' mA from the battery, and B takes only '+9/200+' mA','1,000 kΩ ÷ 1,100 kΩ = '+round(behind(100,100,1000),1)+' mV');
    assert.equal(45/parallel(10,10),9);
    holds(q[0],'voltage at the output with the 5 kΩ load',out+' V','4.5 V, as before',divide(9,10,5)+' V',round(9*5/25,6)+' V');
    holds(q[1],'5 kΩ load',round(loaded(5,1,1,5),2)+' V',2.5+' V',round(behind(2.5,1,5),2)+' V');
    holds(q[2],'Which output drops less','The output of A','The output of B');
    holds(q[3],'What voltage reaches the amplifier',round(behind(100,100,1000),1)+' mV','100 mV',round(100-behind(100,100,1000),2)+' mV');
    stored(8,[loaded(9,10,10,100),'V'],'Take the same divider again: 9 V and two 10 kΩ resistors. The load is now 100 kΩ. What is the output voltage?');
    adds(8,17,12);
    uses(8,'0 V | 0.1 V | 0.2 V | 0.75 V | 1.8 V | 2.08 V | 2.13 V | 2.25 V | 2.27 V | 2.5 V | 2.98 V | 3 V | 3.19 V | 3.2 V | 3.3 V | 3.41 V | 4.05 V | 4.29 V | 4.5 V | 5 V | 5.8 V | 6.75 V | 9 V | 9.6 V | 9.09 mV | 90.9 mV | 100 mV | 0.045 mA | 0.225 mA | 0.3 mA | 0.45 mA | 0.675 mA | 0.9 mA | 3.0 mA | 3 mA | 4 mA | 4.5 mA | 5 Ω | 10 Ω | 750 Ω | 0.5 kΩ | 0.67 kΩ | 0.71 kΩ | 0.75 kΩ | 0.99 kΩ | 1 kΩ | 1.1 kΩ | 1.2 kΩ | 1.5 kΩ | 1.8 kΩ | 2 kΩ | 2.2 kΩ | 2.25 kΩ | 2.7 kΩ | 3 kΩ | 3.1 kΩ | 3.33 kΩ | 4 kΩ | 4.7 kΩ | 5 kΩ | 5.5 kΩ | 10 kΩ | 13.33 kΩ | 15 kΩ | 20 kΩ | 25 kΩ | 40 kΩ | 45 kΩ | 50 kΩ | 100 kΩ | 1,000 kΩ | 1,100 kΩ | 1 MΩ');
    recall(8,[7,'a divider has Vin = 5 V, R1 = 10 kΩ and R2 = 15 kΩ. What is Vout?','5 V × 15 kΩ ÷ 25 kΩ = '+divide(5,10,15)+' V.'],[5,'what is the equivalent resistance of 1 kΩ and 3 kΩ in parallel?','1 kΩ × 3 kΩ ÷ 4 kΩ = '+parallel(1,3)+' kΩ = '+1000*parallel(1,3)+' Ω.']);
    drawn(8,{parts:'9 V | R1 10 kΩ | R2 10 kΩ | RL 5 kΩ',texts:[round((9-out)/10,6)+' mA',out/10+' mA',out/5+' mA','Vout = '+out+' V'],arrows:[(9-out)/10,out/10,out/5,(9-out)/10],across:{R1:9-out,R2:out,RL:out}},{parts:divide(9,10,10)+' V | RS '+parallel(10,10)+' kΩ | RL 5 kΩ',texts:[out+' V'],across:{RL:out}},{parts:'9 V | R1 ? | R2 ? | RL 10 kΩ',texts:['Vout']});
    lab(8,(load,r,line,values,p)=>{
        const want=[4.5,loaded(9,r,r,load)],words=[4.5,9*load/(r+2*load)],names=['Without a load','With the load'],fills=[colors.blue,colors.gold];
        want.forEach((V,k)=>{
            close(values[k],V,names[k]);
            const bar=one(p.rects,b=>b.fill===fills[k],'the bar for '+names[k]);
            close(bar.width,Math.max(1,300*V/5),names[k]);
            close(words[k],V,names[k]+' in words');one(p.texts,t=>t.text===names[k]+': '+round(words[k],2)+' V',names[k]+' in words');
        });
        assert.equal(line,'Source resistance: '+r/2+' kΩ. The load lowers the output by '+round(100*r/(r+2*load),1)+'%.');
        scale(p,5,'V',140);
    },100*100);
}
// 33-9. The meter is a load on volts and nearly a wire on amperes.
{
    const q=questions(9),ten=round(100*(1-behind(1,50,10000)),1),five=round(100*(1-behind(1,500,10000)),1);
    assert.equal(q.length,4);
    said(9,'÷ (50 kΩ + 10,000 kΩ) = '+round(behind(4.5,parallel(100,100),10000),2)+' V. That is '+ten+'% less than without the meter','÷ (500 kΩ + 10,000 kΩ) = '+round(behind(4.5,parallel(1000,1000),10000),2)+' V. That is '+five+'% less than without the meter','4.7 V ÷ 1 kΩ = '+4.7+' mA','from '+1000*0.95+' Ω to '+money(1000*1.05)+' Ω','9 V × 9 mA = '+9*9+' mW','9 V × 90 mA = '+round(9*0.09,6)+' W','9 V ÷ 100 Ω = '+9/100*1000+' mA','Both turn 9 V into '+divide(9,1,1)+' V','Here it is 9 V ÷ 1 kΩ = '+9/1+' mA','For 5%, multiply 1,000 Ω by '+5/100,'5 Ω would be only '+5/1000*100+'%');
    assert(0.081<0.25&&0.81>3*0.25);
    holds(q[0],'How do you connect the meter','Set it to amperes, open the loop and put the meter in the gap.','Set it to amperes and touch both ends of R1.');
    holds(q[1],'the voltage across R2','One probe on each end of R2');
    holds(q[2],'1,040 Ω','Yes, because it can have up to 1,050 Ω.');
    holds(q[3],'rated for 0.25 W','Only the 1 kΩ resistor','Only the 100 Ω resistor');
    stored(9,[behind(4.5,500,1000),'V'],'Another meter acts like 1 MΩ on the volts setting. You use it on the divider with two 1 MΩ resistors. What does it show?');
    // The fuse: the battery and the meter in series. The 1.8 Ω of the meter also take a little from the current in the loop.
    said(9,'9 V ÷ (1.8 Ω + 1.8 Ω) = '+9/(1.8+1.8)+' A can flow.','The fuse is made for 0.44 A, so it blows.','9 mA became '+round(9/1.0018,2)+' mA');
    adds(9,9,7);
    uses(9,'0 V | 2.25 V | 3 V | 3.85 V | 4.05 V | 4.26 V | 4.28 V | 4.29 V | 4.45 V | 4.48 V | 4.5 V | 4.55 V | 4.7 V | 4.73 V | 6 V | 8.1 V | 9 V | 20 V | 0.44 A | 2.5 A | 10 A | 0.045 mA | 0.1 mA | 1 mA | 4.7 mA | 8.98 mA | 9 mA | 90 mA | 400 mA | 1.8 Ω | 5 Ω | 50 Ω | 100 Ω | 950 Ω | 1,000 Ω | 1,040 Ω | 1,050 Ω | 1 kΩ | 2.2 kΩ | 5 kΩ | 10 kΩ | 45 kΩ | 47 kΩ | 50 kΩ | 90 kΩ | 100 kΩ | 200 kΩ | 220 kΩ | 470 kΩ | 500 kΩ | 1,000 kΩ | 10,000 kΩ | 1 MΩ | 1.1 MΩ | 2.2 MΩ | 10 MΩ | 0.081 W | 0.25 W | 0.81 W | 81 mW');
    recall(9,[8,'two 10 kΩ resistors divide 9 V. What happens to the 4.5 V output with a 5 kΩ load?','It drops to '+round(loaded(9,10,10,5),6)+' V. The source resistance is also '+parallel(10,10)+' kΩ, so the load gets half.'],[6,'a resistor goes from node A at 9 V to node B at 3 V. What is the voltage across it?','9 V − 3 V = '+(9-3)+' V.']);
    drawn(9,{parts:'9 V | R1 1 kΩ',texts:['?'],arrows:[9/1],across:{R1:9}},{parts:'9 V | R1 10 kΩ | R2 10 kΩ | V',across:{R1:4.5,R2:4.5,meter:4.5},other:{meterV:1e12}},{parts:'9 V | A | R1 1 kΩ',across:{R1:9}},{parts:'Ω | R1 1 kΩ'},{parts:'9 V | R1 1 kΩ',arrows:[9/1,9/1],across:{R1:9}},{parts:'9 V | R1 ? | R2 ? | V'},{parts:'9 V | R1 2.2 MΩ | R2 2.2 MΩ | V',across:{R1:9*2.2/(2.2+parallel(2.2,10)),R2:9*parallel(2.2,10)/(2.2+parallel(2.2,10))},other:{meterV:1e7}});
    // The safety notes stay on the page, before the first question.
    const top=fs.readFileSync(file(9),'utf8').split('class="checkpoint"')[0].replace(/&nbsp;/g,' ');
    for(const line of ['Do not use these steps on a wall outlet, on anything that is plugged into one, or on a higher voltage.','Never connect the two ends of a battery with a wire. Never connect them with a meter that is set to measure current, or that has its red lead in a socket that is only for current.'])assert(top.includes(line),'33-9 has lost a safety note: '+line);
    // The steps for a current, in order: off first, the meter set before the loop is opened, and back to volts at the end.
    const all=plain(fs.readFileSync(file(9),'utf8').split('How do you measure a current step by step?')[1].split('</ol>')[0]);
    let last=-1;
    for(const step of ['Disconnect the battery.','Calculate the current that you expect.','Put the red lead into the socket for current, and turn the switch to a DC setting for current.','Open the loop.','Connect the battery again','Disconnect the battery, take the meter out','Turn the switch back to volts, and put the red lead back into the socket marked V and Ω.']){const k=all.indexOf(step,last+1);assert(k>last,'33-9: a step is missing or out of order: '+step);last=k;}
    said(9,'Never touch both ends of a part or of a battery while the meter is set to current.','Never measure resistance while a battery is connected.','Some meters have no fuse for the socket marked 10 A.');
}
// 33-0. The check page: seven questions before the lessons, and seven more for a few days after them.
{
    const q=questions(0),pair=(V,a,b)=>round(divide(V,a,b),2);
    assert.equal(q.length,14);
    q.forEach((x,i)=>assert.equal(x.ask.slice(0,2),(i%7+1)+'.','the questions are out of order: '+x.ask));
    // "I do not know" is the last choice of the first seven, and only of those.
    q.forEach((x,i)=>{assert.equal(x.options.indexOf('I do not know.'),i<7?x.options.length-1:-1,x.ask);assert.notEqual(x.right,'I do not know.');});
    holds(q[0],'0.30 A flows into the lamp','0.30 A','0 A','Less than 0.30 A');
    holds(q[1],'The switch in the drawing is open','5 V across the switch, 0 V across the lamp','0 V across both','0 V across the switch, 5 V across the lamp',5/2+' V across both');
    holds(q[2],'A 9 V battery drives 3 mA through a resistor. You connect the same resistor to 5 V.',round(5/(9/3),2)+' mA','3 mA',round(3*9/5,2)+' mA');
    holds(q[3],'R1 = 1 kΩ and R2 = 4 kΩ are in series with a 5 V supply. R1 has '+divide(5,4,1)+' V across it. You replace R2 with a 1.5 kΩ',pair(5,1.5,1)+' V',divide(5,4,1)+' V',5/2+' V');
    holds(q[4],'A 1 kΩ resistor is connected to a 5 V supply and carries '+5/1+' mA. You connect a 4 kΩ',5/1+5/4+' mA',5/1+' mA',5/(1+4)+' mA');
    holds(q[5],'What is the voltage at X',divide(9,1,parallel(3,6))+' V',divide(9,1,3)+' V',pair(9,1,3+6)+' V',9-divide(9,1,parallel(3,6))+' V');
    holds(q[6],'the output is at '+divide(5,2,2)+' V',round(loaded(5,2,2,1),2)+' V',divide(5,2,2)+' V',pair(5,2,1)+' V',round(5*1/(2+2+1),2)+' V');
    holds(q[7],'0.15 A flows out of the lamp','0.15 A','More than 0.15 A');
    holds(q[8],'A 9 V battery, an open switch and a resistor','9 V across the switch, 0 V across the resistor',9/2+' V across both','0 V across both');
    holds(q[9],'A 5 V supply drives 2 mA through a resistor. You connect the same resistor to 9 V.',round(9/(5/2),2)+' mA','2 mA',round(2*5/9,2)+' mA');
    holds(q[10],'R1 = 1 kΩ and R2 = 2 kΩ are in series with a 9 V battery. You replace R2 with a 5 kΩ','It falls from '+divide(9,2,1)+' V to '+divide(9,5,1)+' V.','It stays at '+divide(9,2,1)+' V.','It rises from '+divide(9,2,1)+' V to '+9/2+' V.');
    holds(q[11],'A 3 kΩ resistor is connected to a 9 V battery. You add a 1 kΩ',9/3+9/1+' mA',9/3+' mA',9/(3+1)+' mA');
    holds(q[12],'What is the voltage at X',divide(5,3,parallel(6,3))+' V',pair(5,3,6)+' V',5-divide(5,3,parallel(6,3))+' V');
    holds(q[13],'A 9 V divider has R1 = 6 kΩ and R2 = 3 kΩ. You connect a 6 kΩ load',round(loaded(9,6,3,6),2)+' V',divide(9,6,3)+' V',pair(9,6,6)+' V');
    adds(0,20,0);
    uses(0,'0 V | 1 V | 1.25 V | 1.5 V | 1.67 V | 2 V | 2.25 V | 2.5 V | 3 V | 3.33 V | 4.5 V | 5 V | 6 V | 6.75 V | 8.1 V | 9 V | 0 A | 0.15 A | 0.30 A | 1 mA | 1.11 mA | 1.25 mA | 1.5 mA | 1.67 mA | 2 mA | 2.25 mA | 3 mA | 3.6 mA | 5 mA | 5.4 mA | 6.25 mA | 9 mA | 12 mA | 0.667 kΩ | 1 kΩ | 1.5 kΩ | 2 kΩ | 2.5 kΩ | 2.667 kΩ | 3 kΩ | 4 kΩ | 5 kΩ | 6 kΩ | 8 kΩ | 9 kΩ');
    const X=divide(9,1,parallel(3,6)),out=round(loaded(5,2,2,1),6);
    drawn(0,{parts:'5 V | Switch | Lamp',across:{Lamp:0,Switch:5},other:{lamp:1000,switch_spst:1e15}},{parts:'9 V | R1 1 kΩ | R2 3 kΩ | R3 6 kΩ',texts:['X'],across:{R1:9-X,R2:X,R3:X}},{parts:'5 V | R1 2 kΩ | R2 2 kΩ | RL 1 kΩ',texts:['output'],across:{R1:5-out,R2:out,RL:out}},{parts:'5 V | R1 3 kΩ | R2 6 kΩ | R3 3 kΩ',texts:['X'],across:{R1:3,R2:2,R3:2}});
    // Each wrong answer names the lesson to read, and a right one names none.
    const page=fs.readFileSync(file(0),'utf8');
    // A drawing stands inside the card of its question.
    for(const [id,i] of Object.entries({'fc0-switch':1,'fc0-node':5,'fc0-load':6,'fc0-later':12}))assert(page.split('<div class="checkpoint"')[i+1].split('<ol')[0].includes('<div id="'+id+'"></div>'),id+' is not in the card of its question');
    // The page counts, and says where to start.
    {
        const source=one([page.match(/const advice=cards=>\{[\s\S]*?\n    \};/)],Boolean,'the advice')[0],advice=new Function(source+'return advice;')();
        const card=(state,...lessons)=>({classList:{contains:c=>c==='cp-'+state},querySelectorAll:()=>lessons.map(n=>({getAttribute:()=>'#module-33/lesson-'+n}))});
        const say=(...cards)=>plain(advice(cards)),ok=()=>card('correct'),open=()=>card('open'),of=(n,f)=>Array.from({length:n},f);
        assert.equal(say(...of(7,open)),'Answer all seven questions first.');
        const some=n=>'You have answered '+n+' of the seven questions. Answer the rest to see where to start.',missed=(...n)=>card('missed',...n);
        assert.equal(say(...of(5,ok),...of(2,open)),some(5));assert.equal(say(...of(4,ok),card('incorrect',1),...of(2,open)),some(5));
        assert.equal(say(...of(3,ok),missed(4),...of(3,open)),some(3),'some questions were never answered');assert.equal(say(...of(5,ok),card('incorrect',6),missed(8)),some(6),'one of the two was missed again');
        assert.equal(say(ok(),ok(),missed(3),missed(4),ok(),ok(),ok()),'5 of 7 right so far. Last time you missed questions 3 and 4. Read lesson 3 and lesson 4, then answer those questions again.');
        assert.equal(say(...of(6,ok),missed(7,8)),'6 of 7 right so far. Last time you missed question 7. Read lesson 7 and lesson 8, then answer that question again.');
        assert.equal(say(...of(4,ok),missed(5),missed(5),ok()),'5 of 7 right so far. Last time you missed questions 5 and 6. Read lesson 5, then answer those questions again.');
        assert.equal(say(missed(1),missed(2,4),ok(),ok(),missed(5),ok(),ok()),'4 of 7 right so far. Last time you missed questions 1, 2 and 5. Read all nine lessons in order, then answer again. Start with What moves in a circuit, and is any of it used up?');
        assert.equal(say(...of(7,ok)),'All seven right. You can skip First Circuits. Start with The Ideal Amplifier.');
        assert.equal(say(...of(6,ok),card('incorrect',3)),'6 of 7 right. Read lesson 3 from start to finish. You can come back here to see this advice again and to answer the questions you missed.');
        assert.equal(say(card('incorrect',2,4),...of(5,ok),card('incorrect',7,8)),'5 of 7 right. Read lesson 2, lesson 4, lesson 7 and lesson 8 from start to finish. You can come back here to see this advice again and to answer the questions you missed.');
        assert.equal(say(card('incorrect',4),card('incorrect',2,4),...of(5,ok)),'5 of 7 right. Read lesson 2 and lesson 4 from start to finish. You can come back here to see this advice again and to answer the questions you missed.');
        for(const n of [3,5,7])assert.equal(say(...of(n,()=>card('incorrect',5)),...of(7-n,ok)),7-n+' of 7 right. Read all nine lessons in order. Start with What moves in a circuit, and is any of it used up?');
    }
    for(const b of page.split('<div class="checkpoint"').slice(1)){
        const answer=b.match(/data-answer="(\w)"/)[1];
        for(const [,k,why] of b.split('</ol>')[0].matchAll(/<li data-k="(\w)"(?: data-unsure)?>[\s\S]*?<div class="cp-why">([\s\S]*?)<\/div><\/li>/g))assert.equal(/href="#module-33\/lesson-[1-8]"/.test(why),k!==answer,'33-0: the lesson to read under choice '+k+' of '+plain(b).slice(0,60));
    }
}
// The learning path opens with these ten pages, and "continue" does not send a reader of the main course back to them.
{
    const route=require('../assets/learning-path.js'),first=route.STAGES[0],entries=createLessonContext(fs.readFileSync(file(1),'utf8')).context.CURRICULUM.modules.find(m=>m.id===33).lessons;
    assert.equal(first.id,'first-circuits');assert.equal(first.semester,1);
    assert.deepEqual(first.steps.map(s=>s.ref.join('-')+' '+s.title),Array.from(entries,l=>'33-'+l.id+' '+l.title));
    const all=route.steps().filter(s=>s.ref),name=s=>s.ref.join('-'),saved=done=>Object.fromEntries(done.map(d=>['m'+d.replace('-','l'),true])),next=(...done)=>name(route.next(saved(done)));
    const main=all.slice(10).map(name),start=all.slice(0,10).map(name);
    assert.equal(next(),'33-0');assert.equal(next('33-0'),'33-1');assert.equal(next('33-0','33-1','33-2'),'33-3');assert.equal(next(...start),'1-1');
    assert.equal(next('1-1'),'1-2','a reader who began before this stage existed');
    assert.equal(next('33-0','33-4','1-1','1-2'),main[2],'a reader who read one of the nine and went on');
    assert.equal(next(...main.slice(0,-1)),main[main.length-1]);
    assert.equal(next(...main),'1-1','the main course is finished and the first stage is not');
    assert.equal(next(...start,...main),'1-1','everything is finished');
    assert.equal(next('33-1','33-2'),'33-3','a reader who began before the check page existed');assert.equal(next(...start.slice(1)),'1-1');assert.equal(next('33-9'),'33-1');
    const answered=(right,wrong)=>Object.fromEntries([...right.map(n=>['cp-33-0-'+n,{solved:true}]),...wrong.map(n=>['cp-33-0-'+n,{solved:false,attempts:1}])]),after=(done,right,wrong=[])=>name(route.next(saved(done),answered(right,wrong)));
    assert.equal(after([],[1,2,3,4,5,6,7]),'1-1');assert.equal(after(['33-0'],[1,2,3,4,5,6,7]),'1-1','all seven are right');
    assert.equal(after(['33-0'],[1,2,3,4,5,6],[7]),'33-1');assert.equal(after([],[8,9,10,11,12,13,14]),'33-0','only the later questions are right');
    assert.equal(after(['1-1'],[1,2,3,4,5,6,7]),'1-2');
    // The links at the foot of a lesson follow the path at both ends of First Circuits.
    {
        const app=createLessonContext(fs.readFileSync(file(1),'utf8')).context,foot=(m,l)=>{const mod=app.CURRICULUM.modules.find(x=>x.id===m);return [...app.Router.renderLessonNav(mod,mod.lessons.find(x=>x.id===l)).matchAll(/href="#module-(\d+)\/lesson-(\d+)"/g)].map(x=>x[1]+'-'+x[2]).join(' ');};
        assert.equal(foot(33,0),'33-1');assert.equal(foot(33,9),'33-8 1-1');assert.equal(foot(1,1),'33-9 1-2');
        const course=app.CURRICULUM.modules.filter(x=>x.id!==33).flatMap(x=>x.lessons.map(l=>[x.id,l.id])),[before,end]=course.slice(-2),after=(m,l)=>{const mod=app.CURRICULUM.modules.find(x=>x.id===m),to=app.Router.nextFrom(mod,mod.lessons.find(x=>x.id===l));return to&&to.href;};
        assert.equal(foot(...end),before.join('-'),'the last lesson of the main course leads back to the one before it, and nowhere else');
        // Where the learning path leaves the module, a line above these links names the next lesson of the path.
        app.LEARNING_PATH=app.window.LEARNING_PATH=route;const line=(m,l)=>{const mod=app.CURRICULUM.modules.find(x=>x.id===m);return app.Router.renderPathNext(mod,mod.lessons.find(x=>x.id===l));},linked=all.filter(s=>s.ref);let named=0;
        linked.forEach((s,i)=>{const to=linked[i+1],text=line(...s.ref),href=to&&'#module-'+to.ref[0]+'/lesson-'+to.ref[1];if(!to||after(...s.ref)===href)assert.equal(text,'',name(s)+' needs no line for the path');else{named++;assert(text.includes('href="'+href+'">Lesson '+name(to)+', '+to.title+'</a>'),name(s)+' does not name '+name(to));}});
        assert(named>=30&&named<linked.length,named+' lessons name the next step of the path');assert(line(5,2).includes('Lesson 5-5,'));assert.equal(line(5,5),'');assert.equal(line(6,20),'','6-20 is not on the path');
        {const at=linked.findIndex(s=>s.ref[0]===5&&s.ref[1]===2),to=linked[at+1];assert.equal(line(5,2),`<p class="path-next">The learning path goes on with <a href="#module-${to.ref[0]}/lesson-${to.ref[1]}">Lesson ${to.ref.join('-')}, ${to.title}</a>.</p>`,'the line at the foot of 5-2 has to be visible and name the next step');}
        assert.match(fs.readFileSync('assets/curriculum.js','utf8'),/lessonHtml \+= this\.renderPathNext\(module, lesson\) \+ this\.renderLessonNav\(module, lesson\);/);
        assert.equal(after(...end),null);assert.equal(after(32,app.CURRICULUM.modules.find(x=>x.id===32).lessons.at(-1).id),'#module-34/lesson-1');assert.equal(after(33,9),'#module-1/lesson-1');assert.equal(after(31,app.CURRICULUM.modules.find(x=>x.id===31).lessons.at(-1).id),'#module-32/lesson-'+app.CURRICULUM.modules.find(x=>x.id===32).lessons[0].id);
    }
    // What a step rests on is the step before it, unless it names another one.
    const rests=all.filter(s=>s.rests!==undefined).map(s=>name(s)+' '+(s.rests&&s.rests.join('-')));
    assert.deepEqual(rests,['33-1 null','1-1 33-8','31-10 33-8','31-19 null','31-2 31-6','31-22 31-20','1-3 1-2','2-3 3-3']);
    // Nothing on the path may use a capacitor, a phasor or a pole before the lesson that teaches it.
    const place=l=>{const i=all.findIndex(s=>name(s)===l);assert(i>=0,l+' is not on the path');return i;};
    for(const [first,then] of [['1-2','31-10'],['31-6','31-20'],['31-6','31-2'],['31-19','31-21'],['31-2','31-21'],['31-21','2-3'],['31-22','1-3'],['3-3','2-3']])assert(place(first)<place(then),first+' has to come before '+then);
    for(const s of all)if(s.rests)assert(all.slice(0,s.position-1).some(t=>name(t)===s.rests.join('-')),name(s)+' rests on a step that does not come before it');
    for(const from of ['lessons/module-01/lesson-01.html','index.html'])assert(from==='index.html'?fs.readFileSync(from,'utf8').includes('It opens with seven questions'):fs.readFileSync(from,'utf8').includes('href="#module-33/lesson-0"'),from+' does not lead to the check page');
}
// The Learn page leads here.
{
    const home=one(fs.readFileSync('assets/study.js','utf8').split('\nfunction ').filter(f=>f.startsWith('home()')),()=>true,'the Learn page');
    assert(home.includes('row("#module-33/lesson-0","learn","First Circuits",'),'the Learn page has no link to the seven questions');
    // So do the Circuit analysis subject, which names all nine lessons, and the end of its first guided lesson.
    const study=fs.readFileSync('assets/study.js','utf8'),subject=JSON.parse(study.match(/const subjectInfo=(.*);/)[1])[1];
    assert.deepEqual(subject[3].filter(([id])=>id.startsWith('33-')).map(([id])=>id),[1,2,3,4,5,6,7,8,9].map(n=>'33-'+n));
    assert(study.includes('if(i===1)order=\'<div class="eunit"><span class="eunit-n">01</span><div><a class="elink" href="#module-33/lesson-0">First Circuits'),'the subject does not start with First Circuits');
    assert(study.includes('if(k==="dc")return \'<a class="ordered" href="#module-33/lesson-0">'),'the lesson on voltage and current does not lead to the seven questions');
    const module=one(createLessonContext(fs.readFileSync(file(1),'utf8')).context.CURRICULUM?.modules||[],m=>m.id===33,'module 33 in the catalogue');
    assert.equal(module.title,'First Circuits');assert.equal(module.lessons[0].id,0);
}
console.log('9 first lessons: every printed sum adds up, no lesson uses a value that is not on its list, every drawing agrees with its own circuit, 36 questions and the 14 of the check page give a reason under each choice, and three labs are right at 10,420 settings.');

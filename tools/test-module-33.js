'use strict';
// Module 33, First Circuits. Works out every number of the lessons again from the values in the text, checks that
// each choice in a question gives its reason, and reads the lab picture back at every setting of its controls.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const {createLessonContext,extractScripts}=require('./validate-schematics');
const {picture,close,one,colors}=require('./lab-picture');
const file=n=>'lessons/module-33/lesson-'+String(n).padStart(2,'0')+'.html';
const plain=s=>s.replace(/&nbsp;/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
const round=(x,d)=>+x.toFixed(d);
const said=(n,...lines)=>{   // the text with its tags removed, and with a no-break space read as a space
    const text=fs.readFileSync(file(n),'utf8').replace(/<script>[\s\S]*/,'').replace(/&nbsp;/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ');
    for(const line of lines)assert(text.includes(line),file(n)+' does not say: '+line);
};
const money=x=>x.toLocaleString('en-US',{maximumFractionDigits:6});

// Every question: one opening prediction, then practice. Options a, b, c … each with a reason, and one of them right.
function questions(n){
    const html=fs.readFileSync(file(n),'utf8'),blocks=html.split('<div class="checkpoint"').slice(1);
    assert.equal((html.match(/class="checkpoint"/g)||[]).length,blocks.length,file(n));
    const list=blocks.map((block,i)=>{
        const [,kind,answer]=block.match(/^ data-kind="(\w+)" data-answer="(\w)">/);
        assert.equal(kind,i?'choose':'predict',file(n)+' question '+(i+1));
        const options=[...block.split('</ol>')[0].matchAll(/<li data-k="(\w)">([\s\S]*?)<div class="cp-why">([\s\S]*?)<\/div><\/li>/g)].map(m=>({key:m[1],text:plain(m[2]),why:plain(m[3])}));
        assert.equal(options.length,(block.split('</ol>')[0].match(/<li /g)||[]).length,file(n)+': a choice without a reason');
        assert.equal(options.map(o=>o.key).join(''),'abcd'.slice(0,options.length),file(n));
        assert(options.length>=3&&options.every(o=>o.why.length>20),file(n)+': a reason is too short');
        assert.equal(new Set(options.map(o=>o.text)).size,options.length,file(n)+': two equal choices');
        return {ask:plain(block.match(/<p class="cp-q">([\s\S]*?)<\/p>/)[1]),right:one(options,o=>o.key===answer,file(n)+': the right answer').text,options:options.map(o=>o.text)};
    });
    // A value and its unit stay on one line in the text.
    const loose=html.split('<script>')[0].replace(/<[^>]+>/g,'|').match(/\d (?:mA|A|V|C|s|mW|W|J|kΩ|Ω)(?!\w)/);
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
const stored=(n,want)=>{
    const got=[...fs.readFileSync(file(n),'utf8').matchAll(/"expected": ([\d.]+),\s+"unit": "([^"]+)"/g)].map(m=>[+m[1],m[2]]);
    assert.equal(got.length,1,file(n));
    assert(Math.abs(got[0][0]/want[0]-1)<0.0025&&got[0][1]===want[1],file(n)+' stores '+got[0].join(' ')+' instead of '+want.join(' '));
};

// 33-1. Charge is current times time. The value of e is exact, SI brochure, 9th edition, section 2.2.
{
    const e=1.602176634e-19,q=questions(1),Q=0.20*60;
    assert.equal(q.length,4);
    said(1,'One electron carries 1.602 × 10−19 C','0, a decimal point, '+(e.toFixed(22).match(/\.(0+)/)[1].length)+' zeros and then 1602','about '+(1/e/1e18).toFixed(1)+' billion billion electrons','2 mA is '+2/1000+' A','Q = 0.20 A × 60 s = '+money(Q)+' C','is about '+(Q/e/1e18).toFixed(0)+' billion billion electrons','0.20 A is '+0.20*1000+' mA');
    holds(q[0],'reads 0.20 A','0.20 A','0 A','Less than 0.20 A','More than 0.20 A');
    holds(q[1],'30 C of charge passes a point in 120 s',money(30/120)+' A',money(30*120)+' A',money(120/30)+' A');
    holds(q[2],'open the switch','The lamp goes out.');
    holds(q[3],'2 mA flows through a small device for one hour',money(round(0.002*3600,6))+' C',money(2*3600)+' C',money(0.002*60)+' C');
    stored(1,[0.20*5*60,'C']);
}
// 33-2. Voltage is energy for each coulomb. Power is energy for each second.
{
    const q=questions(2),Q=0.20*60,E=Q*9;
    assert.equal(q.length,4);
    said(2,'Q = I × t = 0.20 A × 60 s = '+Q+' C','E = Q × V = 12 C × 9 V = '+E+' J','P = 108 J ÷ 60 s = '+E/60+' W','P = V × I = 9 V × 0.20 A = '+9*0.20+' W','VBA, and that is −9 V');
    assert(Math.abs(0.1*9.81*1-1)<0.03,'100 g lifted by 1 m');
    // One meter of copper, 0.65 mm thick, resistivity 1.68e-8 Ω·m (OpenStax University Physics 2, Table 9.1).
    said(2,'0.65 mm thick, takes about '+round(0.20**2*1.68e-8/(Math.PI/4*0.65e-3**2),3)+' W','VAB is 9 V − 0 V = 9 V, and VBA is 0 V − 9 V = −9 V','The lamp takes '+9*0.20+' W');
    holds(q[0],'between the two ends','9 V and 0 A','0 V and 0 A');
    holds(q[1],'5 V supply delivers 0.10 A',5*0.10+' W',5/0.10+' W',0.10/5+' W');
    holds(q[2],'9 V above the − end and point B is 4 V above it',9-4+' V',9+4+' V','4 V','−'+(9-4)+' V');
    holds(q[3],'use up each second',9*0.20+' J of energy');
    stored(2,[0.20*60*5,'J']);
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
    stored(3,[5/1.8,'mA']);

    // The lab: the bar for the voltage follows the battery alone, the bar for the current is V ÷ R.
    const html=fs.readFileSync(file(3),'utf8'),{context,document}=createLessonContext(html);
    let model;
    const mount=context.EngineeringLab;
    context.EngineeringLab=(id,fn,name)=>{model=fn;mount(id,fn,name)};
    const inputs=[...html.matchAll(/<input type="range" id="([^"]+)" min="([^"]+)" max="([^"]+)" step="([^"]+)" value="([^"]+)"/g)].map(m=>{
        const el=document.getElementById(m[1]);el.value=m[5];el.defaultValue=m[5];return {el,min:+m[2],max:+m[3],step:+m[4]};
    });
    assert.equal(inputs.length,2);
    for(const script of extractScripts(html))vm.runInContext(script,context);
    let seen=0;
    for(let v=inputs[0].min;v<=inputs[0].max;v+=inputs[0].step)for(let r=inputs[1].min;r<=inputs[1].max;r+=inputs[1].step){
        const [svg,line,[mA]]=model(v,r,context.StudyPlot),p=picture(svg),label=round(v/r,2)+' mA';
        close(mA,v/r,'current');
        const volts=one(p.rects,b=>b.fill===colors.blue,'the voltage bar'),amps=one(p.rects,b=>b.fill===colors.gold,'the current bar');
        close(volts.width,300*v/12,'voltage bar');close(amps.width,300*mA/24,'current bar');
        assert(volts.width<=300&&amps.width<=300,'a bar leaves its scale at '+v+' V and '+r+' kΩ');
        one(p.texts,t=>t.text==='Voltage across the resistor: '+v+' V','the voltage in words');one(p.texts,t=>t.text==='Current: '+label,'the current in words');
        assert.equal(line,v+' V ÷ '+r+' kΩ = '+label);
        seen++;
    }
    assert.equal(seen,12*20);
}
// The Learn page leads here.
{
    const home=one(fs.readFileSync('assets/study.js','utf8').split('\nfunction ').filter(f=>f.startsWith('home()')),()=>true,'the Learn page');
    assert(home.includes('<a class="ordered" href="#module-33/lesson-1">Never taken a circuits course? Read First Circuits first '),'the Learn page has no link to the first lesson');
    const module=one(createLessonContext(fs.readFileSync(file(1),'utf8')).context.CURRICULUM?.modules||[],m=>m.id===33,'module 33 in the catalogue');
    assert.equal(module.title,'First Circuits');assert.equal(module.lessons[0].id,1);
}
console.log('Worked out every number of 3 first lessons again, 12 questions with a reason under each choice, and the lab at 240 settings.');

#!/usr/bin/env node
// Keep the study desk tied to the real lesson catalogue, including lesson 27-0.
// Recheck the ranges against NCEES when adopting a new FE specification.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const read = file => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
const globals = {window: {}};
vm.runInNewContext(read('assets/curriculum.js'), globals);
const catalogue = globals.window.CURRICULUM;
const source = read('assets/study.js');
new vm.Script(source);
const topics = JSON.parse(source.match(/const feSpec17=.*topics:(\[[\s\S]*?\n\])};/)[1]);
const links = JSON.parse(source.match(/const relatedFE=(\[[\s\S]*?\n\]);/)[1]);
const subjects = JSON.parse(source.match(/const subjectInfo=(.*);/)[1]);
const topicNames = JSON.parse(source.match(/const library=(\[[\s\S]*?\]\]\]);/)[1]).flat().map(row => row[0]);
const ranges = '11–17 4–6 4–6 5–8 4–6 11–17 5–8 5–8 7–11 8–12 4–6 6–9 5–8 4–6 8–12 5–8 4–6'.split(' ');
const answers = ['5 V', '3 s', 'Record the gap and escalate it', '$1,000', '4R',
    '8 V', '220 µs', '3 kHz', '−5', '6.65 kW', '+⅓', '0.1', '10 kHz',
    'Destination MAC address', '125 MHz', '65,536', 'Θ(log n)'];
assert.deepEqual(topics.map(topic => topic[1]), ranges);
assert.equal(links.length, topics.length);
for (const [i, [title, , , question, choices, correct, explanation]] of topics.entries()) {
    assert(question && explanation, title);
    assert.equal(choices.split('|')[correct], answers[i], title);
}
function checkLink(key, title) {
    const [moduleId, lessonId] = key.split(/[.-]/).map(Number);
    const lesson = catalogue.getLesson(moduleId, lessonId);
    assert(lesson, 'Missing study link ' + key);
    if (title) assert.equal(lesson.title, title, 'Stale lesson title at ' + key);
}
// Interview sources describe themes. The bank contains independently written cases.
const interviews=JSON.parse(source.match(/const interviewSets=(\[[\s\S]*?\n\]);/)[1]);
const caseTitles=new Set(),caseKeys=new Set();
for(const [key,label,role,sources,cases] of interviews){
    assert(!caseKeys.has(key) && label && role);
    caseKeys.add(key);
    assert(sources.length && cases.length>=3);
    for(const [kind,topic,url] of sources){
        assert(['Candidate account','Discussion','Practice guide','Technical reference'].includes(kind));
        assert(topic && new URL(url).protocol==='https:');
    }
    for(const [title,lesson,prompt,solution,follow,answer] of cases){
        assert(!caseTitles.has(title),title);
        caseTitles.add(title);
        checkLink(lesson);
        assert(prompt.length>40 && solution.length>90 && follow.includes('?') && answer.length>40,title);
    }
}
assert(caseTitles.size>=78);
// Every number is worked out again here. It has to stand in the case, correct to its last digit.
{
    const text=new Map(interviews.flatMap(set=>set[4]).map(([title,,...parts])=>[title,parts.join(' ')])),db=x=>10*Math.log10(x),{sqrt,PI,sin,log,exp}=Math;
    const gray=n=>(n^n>>1).toString(2).padStart(4,'0'),flips=(a,b)=>[...gray(a)].filter((bit,i)=>bit!==gray(b)[i]).length;
    const figures={
        'Moving a link to four levels':[[2*db(3),'9.5 dB'],[800*10**-1.5,'25 mV'],[800*10**-1.5/3,'8.4 mV'],[30-2*db(3),'20.5 dB']],
        'A relay waiting for fault current':[[1e5/sqrt(3)/34.5,'1,673 A'],[1.2e5/sqrt(3)/34.5,'2,008 A'],[100*(1.2-1),'20%'],[5e5/sqrt(3)/34.5,'8,367 A']],
        'One millisecond between two ends':[[.36*60,'21.6°'],[2000*sin(.06*PI),'375 A'],[2*Math.asin(.005)/(2*PI*60)*1e6,'26 µs',1]],
        'Three dips in one minute':[[60*1200/2/120000,'0.30 Hz']],
        'The battery plant arrives late':[[60*1000/2/1e5,'0.30 Hz'],[60-.4*.3,'59.88 Hz'],[60*1000/2/5e4,'0.60 Hz'],[.4*.6,'0.24 Hz']],
        'A tone that no input filter removes':[[5*250-1200,'50 kHz'],[5*250-1210,'40 kHz'],[20000*10**-2,'200 µV'],[2**16,'65,536'],[4.096e6/65536,'62.5 µV'],[200/62.5,'3 codes']],
        'A noisy 14-bit converter':[[-2*db(2*PI*1e7*250e-15),'96 dB'],[10**-3.1/(2*PI*1e7)*1e12,'12.6 ps'],[2*db(2),'6 dB'],[2*db(40),'32 dB'],[-2*db(2*PI*4e8*250e-15),'64 dB'],[100*(2*PI*4e8*250e-15)**2/10**-6.2,'63%'],[-db(10**-6.2+(2*PI*4e8*250e-15)**2),'60 dB'],[62+db(10**-6.2+(2*PI*4e8*250e-15)**2),'up to 2 dB']],
        'Ten microfarads on the label':[[10*.3*.8*.85,'2.0 µF'],[20*.3*.8*.85,'4.1 µF'],[30*.3*.8*.85,'6.1 µF'],[10*.8*.8*.85,'5.4 µF']],
        'A million random tests pass':[[2**32/1e9,'4.3 billion'],[100*(1-(1-2**-32)**1e6),'0.023%'],[Math.ceil(log(.001)/log(.99)),'688 tests'],[2**32/1e6/60,'72 minutes']],
        'A register to reach 350 MHz':[[1000/350,'2.86 ns'],[2000/350,'5.71 ns'],[100*(2000/350/5-1),'14% later'],[3*1000/500,'6.0 ns'],[100*(6/5-1),'20% later']],
        'Power fails during an update':[[50000*4/2000,'100 units'],[32+8+1200,'1,240 kB'],[1240-1024,'216 kB'],[(1024-40)/2,'492 kB']],
        'A new image on trial':[[.03*20000,'600 units'],[.3*20000,'6,000 units']],
        'Ninety-six bytes of stack left':[[8*4,'32 more bytes'],[96-32,'other 64'],[(8+18)*4,'104 bytes'],[1024-96,'928 bytes'],[1024-96+104,'1,032 bytes']],
        'The same power on an 800 V bus':[[120000/48,'2,500 A'],[120000/800,'150 A'],[2500**2*1e-4,'625 W'],[150**2*1e-4,'2.25 W'],[(800/48)**2,'about 278'],[1e6/800,'1,250 A'],[1250**2*1e-4,'156 W']],
        'The rail overshoots when the load stops':[[12-.8,'11.2 V'],[8*.8/.1,'64 A'],[11.2/.8,'14 times'],[400/64,'6.25 µs'],[400*6.25/2000,'1.25 mC'],[1250/20,'62.5 mV'],[62.5/8,'7.8%'],[6.25/4,'1.56 µs'],[1.25/4,'0.31 mC'],[62.5/4,'15.6 mV']],
        'Dead time on a GaN half bridge':[[1.5+3,'4.5 V'],[4.5*20*.1,'9 W'],[1.5*20*.1,'3 W'],[.7*20*.1,'1.4 W'],[4.5*20*.02,'1.8 W']],
        'The same electronic fuse at 48 V':[[.5*5e-3*150**2,'56 mJ'],[56.25*80/68,'66 mJ'],[56.25*80/32,'141 mJ'],[5*150/32,'23.4 µs'],[5*150/68,'11.0 µs'],[4*56.25*80/32,'563 mJ',.6],[20*150/32,'94 µs']],
        'Four times the points':[[100*(12/10-1),'20%'],[db(4095/1023),'6 dB'],[10**(1/20),'1.12'],[10**(7/20),'2.24'],[5*10**(1/20),'5.6 m'],[5*10**(7/20),'11.2 m']],
        'Rain on a satellite link':[[30+145,'175 K'],[175+90,'265 K'],[db(265/150),'2.5 dB'],[3+db(265/150),'5.5 dB'],[175+300,'475 K'],[db(475/360),'1.2 dB'],[3+db(475/360),'4.2 dB']],
        'Nine decibels below saturation':[[10**.1,'1.26 W'],[10**-.45,'0.355 of full'],[50*10**-.45,'17.7%'],[10**.1/(.5*10**-.45),'7.1 W'],[10**.1/(.5*10**-.45)-10**.1,'5.8 W'],[100*10**-.45,'35.5%'],[10**.1/10**-.45-10**.1,'2.3 W'],[1/10**-.45-1,'1.8 times']],
        'The flat part of the curve':[[30/40,'0.75 mV'],[5/.75,'6.7%'],[20/.75,'27%'],[300/40,'7.5 mV'],[5/7.5,'0.7%']],
        'A bigger precharge resistor':[[.5*1e-3*800**2,'320 J'],[800**2/40/1000,'16 kW'],[800**2/80/1000,'8 kW'],[-80*log(.05),'240 ms'],[-40*log(.05),'120 ms'],[16000/320,'50 times'],[16*.12,'1.9 kJ']],
        'How many cells for 1,500 V?':[[Math.floor(1500/3.2),'468 cells'],[468*3.65,'1,708 V'],[468*3.65-1500,'208 V'],[Math.floor(1500/3.65),'410 cells'],[410*3.65,'1,496.5 V'],[410*3.2,'1,312 V'],[410*2.5,'1,025 V'],[250000/1025,'244 A'],[250000/1496.5,'167 A'],[100*(1496.5/1025-1),'46%']],
        'The assistant’s answer looks finished':[[2000/(.01*10),'20,000 hours'],[2000/.05,'40,000 hours'],[.1+.99*.05,'0.1495 mA'],[2000/.1495,'13,400 hours',50]],
        'Two supplies and one fan':[[100*.02**2,'0.04%'],[100*(.005+.995*.0004),'0.54%'],[(.005+.995*.0004)/.0004,'13.5 times'],[100*.005/.005398,'93%'],[100*.005**2,'0.0025%'],[100*(.005**2+(1-.005**2)*.0004),'0.0425%']],
        'What a FIT rate means':[[1e9/200/8760,'571 years'],[200e-9*8760*50000,'88 failures'],[100*200e-9*8760,'0.175'],[100*exp(-.1752),'84%'],[1/(1-exp(-.1752)),'one rack in 6']],
        'Twelve good dies in a stack':[[100*.98**12,'78.5%'],[100*.95**(1/12),'99.57%'],[100-100*.95**(1/12),'0.43%'],[100*.98**12*.995**11,'74.3%']],
        'A hundred readings after a voltage step':[[100*exp(-1),'36.8 mV'],[20*exp(-1),'7.4%'],[log(1000),'6.9 time constants'],[10*log(1000),'69 ms'],[100*exp(-.25),'77.9 mV'],[20*exp(-.25),'15.6%']]
    };
    for(const [title,list] of Object.entries(figures))for(const [value,shown,slack=.5] of list){
        assert(text.get(title).replace('one rack in six','one rack in 6').includes(shown),title+': '+shown+' is missing');
        const number=shown.match(/\d[\d,]*(?:\.\d+)?/)[0],digits=(number.split('.')[1]||'').length;
        assert(Math.abs(value-Number(number.replace(/,/g,'')))<=slack*10**-digits+1e-9,title+': '+shown+' should be '+value);
    }
    // A value and its unit stay on one line. Ordinary words after a number may still wrap.
    const page={examText:String};
    vm.runInNewContext(source.match(/const caseText=.*;/)[0].replace('const caseText','caseText'),page);
    assert.equal(page.caseText('0.1 mΩ, 120 kW, 6.25 µs, 250 kS/s, 5 MW·s, 40 dBm, 90 K, 5 m.'),'0.1\u00a0mΩ, 120\u00a0kW, 6.25\u00a0µs, 250\u00a0kS/s, 5\u00a0MW·s, 40\u00a0dBm, 90\u00a0K, 5\u00a0m.');
    assert.equal(page.caseText('12 dies, 5 A, 3 minutes, 2 Meters, 4 A)², 5 cases'),'12 dies, 5\u00a0A, 3 minutes, 2 Meters, 4\u00a0A)², 5 cases');
    assert(source.includes('const esc=caseText;'));
    // A pointer that counts 0 to 11 changes three bits when it wraps. The two proposed ranges change one.
    assert.deepEqual([flips(11,0),flips(13,2),flips(12,3)],[3,1,1]);
    for(let n=2;n<13;n++)assert.equal(flips(n,n+1),1);
    for(const n of [11,0,13,2,12,3])assert(text.get('Gray pointers in a FIFO of six').includes(gray(n)));
    // The dips of the reclosing case: the third one falls inside a minute.
    assert([0,1,12,18,50,56].findIndex((t,i,all)=>i>1&&t-all[i-2]<=60)===2);
}
console.log('Checked %d interview cases, source labels, follow-ups and lesson links.',caseTitles.size);
for (const key of links.flat()) checkLink(key);
assert(links.flat().includes('27.0'));
assert(subjects.length >= 20);
for (const subject of subjects) {
    for (const [key, title] of subject[3]) checkLink(key, title);
}
const cutoff = 1 / (2 * Math.PI * 10000 * 22e-9);
const gain = 1 / Math.hypot(1, 7000 / cutoff);
for (const result of [Math.round(cutoff) + ' Hz', Math.round(gain * 1000) + ' mV peak',
    (20 * Math.log10(gain)).toFixed(1).replace('-', '−') + ' dB']) {
    assert(source.includes(result), 'Check the FE sampling example for ' + result);
}
console.log('Checked %d FE topic ranges and answers, %d subject guides and their lesson links.', topics.length, subjects.length);

// Compare every setting with an independent sum or an actual iteration count.
const caseData = {};
for (const pattern of [/const caseControls=\{[\s\S]*?\n\};/, /function caseSettings\(stored\)\{[\s\S]*?\n\}/,
    /function costCase\(hours\)\{[\s\S]*?\n\}/, /function timingCase\(limit,delay\)\{[\s\S]*?\n\}/]) {
    vm.runInNewContext(source.match(pattern)[0], caseData);
}
assert(links.every(group => group.length > 0), 'An FE topic has lost its course links');
assert.equal(caseData.caseSettings({hours: -100}).hours, 4000);
assert.equal(caseData.caseSettings({delay: 0}).delay, 0);
for (let hours = 0; hours <= 8000; hours += 100) {
    let expected = -180;
    for (let year = 1; year <= 5; year++) expected += hours * 0.012 / (1.08 ** year);
    assert(Math.abs(caseData.costCase(hours).net - expected) < 1e-9);
}
for (const [limit, n] of [1, 16, 512, 1024, 1025, 2048].entries()) {
    let task = 18;
    for (let i = 1; i < n; i *= 2) task += 6;
    for (let delay = 0; delay <= 40; delay++) {
        assert.equal(caseData.timingCase(limit, delay).bound, task + delay);
    }
}
console.log('Verified 81 operating times and 246 timing budgets.');

// Independent transcription of area ranges and letter counts. Each reference
// belongs to the dated PDF, not a configured percentage of the test.
const exams = JSON.parse(source.match(/const examTargets=(\{[\s\S]*?\n\});/)[1]);
const drills = JSON.parse(source.match(/const examProblems=(\{[\s\S]*?\n\});/)[1]);
const dimensions = {
    fe: ['July 2020', 110, '83343743543446833', ranges],
    power: ['October 2025', 80, '354622584', '6–9 8–12 10–15 10–15 5–8 5–8 8–12 8–12 10–15'.split(' ')],
    ecc: ['April 2026', 85, '534546366234', '10–15 5–8 5–8 5–8 7–11 5–8 6–9 7–11 8–12 4–6 4–6 4–6'.split(' ')],
    computer: ['October 2025', 85, '55557523', '7–11 12–18 9–14 8–12 8–12 8–12 11–17 7–11'.split(' ')]
};
const seen = new Set();
for (const [key, [date,total,lengths,limits]] of Object.entries(dimensions)) {
    const exam = exams[key];
    assert.equal(exam.effective, date);
    assert.equal(exam.questions, total);
    assert.match(exam.url, /^https:\/\/ncees\.org\/wp-content\/uploads\/.+\.pdf$/);
    assert.deepEqual(exam.groups.map(a=>a[1]), limits);
    assert.equal(exam.groups.map(a=>a[2].length).join(''), lengths);
    for (const [,,rows] of exam.groups) {
        for (const [name,kind,scope,keys,...practice] of rows) {
            // The first entry is an empty text when a row has no short problem.
            const used = practice.filter(Boolean), drill = used[0];
            assert.equal(new Set(used).size, used.length, name + ' lists a problem twice');
            assert(name && scope && ['P','D','L','G'].includes(kind));
            assert.equal(keys.length > 0, ['P','L'].includes(kind), name);
            assert(kind !== 'D' || drill, name);
            assert(kind !== 'G' || !drill, name);
            for (const id of used) {
                assert(Object.hasOwn(drills,id), id);
                seen.add(id);
            }
            for (const k of keys) {
                if (/^f\d+$/.test(k)) assert(topics[Number(k.slice(1))-1]);
                else if (['timer','limit'].includes(k)) assert(source.includes(' '+k+':['));
                else checkLink(k);
            }
        }
    }
}
assert.deepEqual([...seen].sort(), Object.keys(drills).sort());
// A row shows every one of its short problems, and none when it has none.
const page = {examText:t=>t,evidenceLabels:{P:'Course practice'},examEvidence:k=>k,starterProblem:id=>'<form data-exercise="'+id+'"></form>'};
vm.runInNewContext(source.match(/function examRow\(group,row,index\)\{[\s\S]*?\n\}/)[0],page);
const shown = (...ids) => [...page.examRow(0,['Topic','P','Text',['1.1'],...ids],0).matchAll(/data-exercise="(\w+)"/g)].map(m=>m[1]);
assert.deepEqual(shown(''),[]);
assert.deepEqual(shown('dose'),['dose']);
assert.deepEqual(shown('dose','learn','risk'),['dose','learn','risk']);
// The FE guide lists them all as well, each one once.
const guide = {examTargets:{fe:{groups:[['Area','1–2',[['A','P','t',['1.1'],'dose','learn'],['B','P','t',['1.1'],'learn','risk'],['C','P','t',['1.1'],'']]]]}},starterProblem:id=>id+' '};
vm.runInNewContext(source.match(/function extraFE\(i\)\{[\s\S]*?\n\}/)[0],guide);
assert.match(guide.extraFE(0),/>dose learn risk </);
// "Try a problem" shows the rows with a problem that no row above them has, and counts problems.
const list = [['dose','learn'],['learn'],[],['learn','risk']].map(ids=>({hidden:null,dataset:{kind:'P'},querySelector:()=>ids.length?{dataset:{exercise:ids[0]}}:null,
    querySelectorAll:()=>ids.map(id=>({dataset:{exercise:id}}))}));
const label = {}, box = {querySelectorAll:()=>list};
const filter = {host:{querySelectorAll:()=>[box]},q:()=>label};
vm.runInNewContext(source.match(/function filterExam\(value\)\{[\s\S]*?\n\}/)[0],filter);
filter.filterExam('drill');
assert.deepEqual(list.map(row=>row.hidden),[false,true,true,false]);
assert.equal(label.textContent,'3 distinct problems');
filter.filterExam('all');
assert.deepEqual(list.map(row=>row.hidden),[false,false,false,false]);
assert.equal(label.textContent,'4 objectives');
const model = {examProblems:drills};
vm.runInNewContext(source.match(/function starterResult\(id,entry\)\{[\s\S]*?\n\}/)[0],model);
const states=n=>Array.from({length:2**n},(_,i)=>Array.from({length:n},(_,bit)=>i>>bit&1));
const chance=(parts,works)=>parts.reduce((p,on)=>p*(on?works:1-works),1);
const expected = {
    count:8*7/2, retry:100*(1/20)**2, nodes:14*(.75/(1+.75))*(2/3), source:12/3,
    filter:1-.75**3, slip:100*(1-1746/1800), qam:Math.log2(16)*2*.75, layers:2,
    signed:0xec-256, logic:1, states:Math.ceil(Math.log2(9)), light:9600/24,
    demand:600/3+150*2/3, kvar:375-Math.sqrt((500/.95)**2-500**2),
    fiber:-3-12*.35-2*.5-4*.1-3+18, code:Math.floor((5-1)/2),
    cache:2*.95+62*.05, cpi:(9+3*5)/600*1000, schedule:7+2+2,
    ring:Array.from({length:10},(_,i)=>i+1).filter(n=>n>4).length, wan:600e6*8/50e6,
    alerts:100/(1+(200000-20)*0.001/(20*0.95)),
    goals:['read','blocked','changed','read'].filter(harm=>harm==='read').length,
    lockout:10**4/5*15/60/24, battery:12*8*1.5/(4/5), utf8:Buffer.byteLength('R = 4.7 kΩ ±5%\0'),
    // The shortest distance in whole centimeters that keeps to the plan.
    dose:Array.from({length:1000},(_,cm)=>cm/100).find(d=>40*6/d**2<=20), learn:400*4**Math.log2(.9)*50*(1+1.2), risk:.3*80+.1*250+.5*24,
    unbal:(v=>{const mean=(v[0]+v[1]+v[2])/3;return 100*Math.max(...v.map(x=>Math.abs(x-mean)))/mean})([480,468,462]),
    duty:1500/(Math.sqrt(3)*.48)/.0575/1000, arc:5.4*.05/.3, creep:2*{I:4,II:5.6,III:8}.III,
    // Add one line at a time (the recursive form of Erlang B).
    erlang:100*[1,2,3,4].reduce((lost,lines)=>2*lost/(lines+2*lost),1),
    gray:Array.from({length:16},(_,i)=>i^(i>>1)).indexOf(0b1101),
    // Every combination of working and failed parts.
    avail:8760*(1-states(3).filter(([gate,a,b])=>gate&&(a||b)).reduce((sum,s)=>sum+chance(s,.999),0)),
    tmr:100*states(3).filter(s=>s[0]+s[1]+s[2]>=2).reduce((sum,s)=>sum+chance(s,.9),0),
    chain:(()=>{let cycles=12,waiting=3;while(waiting){cycles+=40;waiting--;cycles+=waiting?6:12}return cycles})(),
    // Tests that reach A only, B only, C only, two modules, or all three.
    regress:[11,6,5,5-1,3-1,2-1,1].reduce((a,b)=>a+b),
    budget:1000/100-5.5-1.2-2-.3, matrix:(2**5-2**4)*20/60,
    // The order that the rule prescribes for the 16 sections.
    sds:1+['identification','hazards','composition','first aid','fire','release','handling and storage','exposure controls','properties','stability','toxicity','ecology','disposal','transport','regulation','other'].indexOf('exposure controls'),
    // Take the value back one year at a time, from the last year to today.
    cash:[4,6,0,5].reduceRight((later,now)=>(later+now)/1.08,0), range:22+.095*520, tunnel:1/Math.exp(2*5.12*.1),
    depend:(()=>{let v=0;for(let k=0;k<400;k++)v+=.1*(4*(3-v)/2-v);return v})(),
    // Add the admittances of the pair, then turn the sum back into an impedance.
    zmix:(()=>{const g=1/40,b=-1/40,d=g*g+b*b;return Math.hypot(30+g/d,-b/d)})(),
    settle:4/.5/.6, pcm:12*8*8000/1000,
    prefix:(()=>{
        const value=a=>a.split('.').reduce((n,x)=>n*256+Number(x),0),to=value('10.32.17.5');
        const fits=[['10.0.0.0',8,1],['10.32.0.0',13,2],['10.32.0.0',20,3],['0.0.0.0',0,4]].filter(([net,bits])=>Math.floor(to/2**(32-bits))===value(net)/2**(32-bits));
        assert.equal(fits.length,3);
        return fits.sort((a,b)=>b[1]-a[1])[0][2];
    })(),
    sensor:['laptop','laptop','network','laptop'].filter(place=>place==='laptop').length,
    scope:[...Array(5).fill('plan'),...Array(3).fill('printer'),'unknown'].filter(machine=>machine==='plan').length,
    disk:9+60000/7200/2+4/105, mmio:parseInt('10001101',2),
    shared:Math.max(20,60,100), breaker:[50,60,70,80].find(size=>.8*size>=40+.8*20),
    gas:[['I','D',135],['I','CD',180],['I','CD',165],['I','BCD',135],['II','EFG',120]].filter(([kind,groups,hot])=>kind==='I'&&groups.includes('C')&&hot<=175).length,
    start:[3,4.5,1.8].reduce((left,step)=>left-step,10), cord:12+9, line:10+(138/Math.sqrt(3)-50)/10*4/12,
    // Chance, cost, plan and one person for each risk.
    register:[[30,80,1,1],[10,250,1,0],[50,24,0,1],[40,30,1,1],[20,0,1,1]].filter(entry=>entry.some(part=>!part)).length,
    pcrel:500+100+48,
    // Go through the findings one by one and collect the fixes.
    vscan:new Set(Array.from({length:20},(_,i)=>i<5?null:i<14?'shared update':'fix '+i).filter(Boolean)).size,
    webform:(()=>{const server=new Set([1,2,3,4]);return [1,2,3,4,5,6].filter(field=>!server.has(field)).length})(),
    burden:[.4,.5,.4].reduce((volts,ohms)=>volts+12000/600*5*ohms,0), meter:350*(400/5)*(7200/120)/1000,
    // Lower the ball until it touches a tip, above the middle of the square.
    masts:(()=>{const tips=[[60,60],[60,-60],[-60,60],[-60,-60]];let low=0,high=300;for(let k=0;k<80;k++){const h=(low+high)/2;if(tips.some(([x,y])=>Math.hypot(x,y,h-80)<150))low=h;else high=h}return low-150})(),
    reson:Math.sqrt(40000*120000/160000/600), vrise:300/(1500/.0575)*100,
    wind:2400/(12**3/6**3), invq:100*Math.sin(Math.acos(.8)), ttr:(30.24/(7200/240)-1)*100, windres:412*309.5/254.5,
    // The full circuit with phasors, repeated until the voltages at the loads no longer move.
    mixdrop:(()=>{
        const mul=([a,b],[c,d])=>[a*c-b*d,a*d+b*c],sub=([a,b],[c,d])=>[a-c,b-d],add=([a,b],[c,d])=>[a+c,b+d],turn=(i,v,late)=>{const at=Math.atan2(v[1],v[0])-late;return [i*Math.cos(at),i*Math.sin(at)]};
        let A=[277,0],B=[277,0];
        for(let k=0;k<50;k++){const a=turn(100,A,0),b=turn(60,B,Math.acos(.8));A=sub([277,0],mul(add(a,b),[.02,.015]));B=sub(A,mul(b,[.03,.02]))}
        return 277-Math.hypot(...B);
    })(),
    // One Newton step with slopes found by small changes instead of formulas.
    flow:(()=>{
        const miss=(angle,v)=>[-v*Math.sin(angle)/.25-.48,(v*Math.cos(angle)-v*v)/.25-.2],h=1e-6,[p,q]=miss(0,1);
        const [pa,qa]=miss(h,1).map((x,i)=>(x-[p,q][i])/h),[pv,qv]=miss(0,1+h).map((x,i)=>(x-[p,q][i])/h);
        return 100*(1-(pa*q-qa*p)/(pa*qv-pv*qa));
    })(),
    // The power that comes out of the line at the load, from its current.
    qlim:(()=>{const d=-Math.asin(.12),v=[Math.cos(d),Math.sin(d)],i=[-v[1]/.25,-(1-v[0])/.25];return 100*(.2-(v[1]*i[0]-v[0]*i[1]))})(),
    fuse:[[250,60,200],[600,60,10],[600,30,200],[600,60,200],[600,100,200]].filter(([volts,amps,kA])=>volts>=480&&amps>=42&&amps<=60&&kA>=31.4).length,
    grade:(()=>{let set=0;while(set*.93<.4*1.07+5/60+.1)set+=.01;return set})(),
    // Both node equations, solved as four real ones: a and b are the real parts, c and d the imaginary parts.
    acnode:(()=>{const G=[[1,-.5,-.5,0,5],[-.5,.5,0,.5,0],[.5,0,1,-.5,0],[0,-.5,-.5,.5,0]];
        for(let i=0;i<4;i++){const at=G.findIndex((r,k)=>k>=i&&Math.abs(r[i])>1e-9);[G[i],G[at]]=[G[at],G[i]];for(let k=0;k<4;k++)if(k!==i){const f=G[k][i]/G[i][i];G[k]=G[k].map((x,j)=>x-f*G[i][j])}}
        return Math.hypot(G[1][4]/G[1][1],G[3][4]/G[3][3])})(),
    repair:8760*(1-1500/1506), decim:Array.from({length:4801},(_,i)=>i/100).filter(f=>{const folded=Math.abs(f-8*Math.round(f/8));return Math.abs(folded-f)<1e-9}).at(-1),
    polar:-20*Math.log10(Math.cos(Math.PI/6)), guide:299792458/(2*.04)/1e9,
    // Raise the gain until a root of the cubic reaches the right half.
    routh:(()=>{
        const worst=K=>{let r=-6;for(let k=0;k<200;k++)r-=(r**3+6*r*r+8*r+K)/(3*r*r+12*r+8);const b=6+r;return -b/2};
        let low=20,high=100;for(let k=0;k<60;k++){const K=(low+high)/2;if(worst(K)<0)low=K;else high=K}return low;
    })(),
    psk:(()=>{let turn=0;const nearest=a=>Math.round(a/45)%8;while(nearest(9+turn+1e-7)===0)turn+=.001;return turn})(),
    fade:(()=>{let sum=0;const n=1000;for(let k=0;k<n;k++)sum+=Math.exp(-.1*(k+.5)/n)*.1/n;return 100*sum})(),
    // A large number of stations: exactly one of them sends.
    aloha:(()=>{const n=1e6,p=.5/n;return 100*n*p*Math.exp((n-1)*Math.log1p(-p))})(),
    waves:Array.from({length:4000/100},()=>10).reduce((a,b)=>a+b), queue:.88/(1-.88)/880*1000,
    bcd:Number((0b01000111).toString(16)), quorum:[0,1,2,3,4,5,6,7].filter(down=>7-down>7/2).at(-1), tagbits:32-Math.log2(64*1024),
    block:[['L with the lock',3],['H',2]].reduce((t,[,ms])=>t+ms,0),
    mask:(()=>{let t=40;while(t<150)t++;return t+12-40})(), mbr:Number(2n**32n*512n)/1e12,
    modules:(()=>{let n=0;for(let a=0;a<12;a++)for(let b=0;b<12;b++)if(Math.floor(b/4)===Math.floor(a/4)+1)n++;return n})(),
    inspect:(()=>{let left=90,n=0;while(left>0){left-=20;n++}return n})(), access:[[0,55],[15,55],[45,30]].map(([start,delay])=>start+delay).sort((a,b)=>a-b).at(-1),
    race:[0b00,0b01,0b10,0b11].filter((code,i,all)=>{const change=code^all[(i+1)%4];return change===3}).length,
    assert:[1,3,2,4,3,5].filter(cycles=>cycles<1||cycles>3).length, steer:.016/(1/50+1/50)*1000,
    uplink:(()=>{let n=1;while(6*48/(10*n)>12)n++;return n})(), bench:[64,128,256,512,1024,1280,1518].length*8*60/60,
    // Two cables in parallel: the current divider. Then the slope of the potential from small steps in three directions.
    // One interrupt somewhere in a pass of 50 ms, in steps of a quarter of a microsecond. The count is short when it falls between the read and the write.
    lost:(()=>{for(let open=1;open<200;open++){let short=0,runs=0;for(let at=.125;at<50000;at+=.25){let memory=0;const copy=memory;if(at<open)memory++;memory=copy+1;if(at>open)memory++;short+=2-memory;runs++}if(Math.abs(3600*250*short/runs-108)<1e-6)return open}})(),
    // Widen the curve until three standard deviations reach a limit.
    cpk:(()=>{let mean=5.06;while(Math.min(5.25-mean,mean-4.75)/(3*.04)>=4/3-1e-9)mean+=1e-6;return mean-5.06})(),
    lagrange:100*(1/.2)/(1/.2+1/.3), gradient:(()=>{const V=(x,y,z)=>3*x*x-2*y*z,h=1e-5,at=[1,2,1];return Math.hypot(...[0,1,2].map(i=>{const [up,down]=[h,-h].map(d=>V(...at.map((v,k)=>k===i?v+d:v)));return (up-down)/(2*h)}))})(),
    // Machine A plus the extra step to machine B, paid back year by year.
    exclusive:[[-10000,4500],[-10000,4200]].reduce((sum,[price,saving])=>sum+price+[1,2,3].reduce((s,year)=>s+saving/1.1**year,0),0)/1000,
    expand:18e-6*30e-3*100*1e6-6.7e-6*30e-3*100*1e6, reflect:480/((120/6)/(480/120)),
    recurse:(()=>{let calls=0;const f=n=>{calls++;return n<=1?1:f(n-1)+f(n-2)};assert.equal(f(5),8);return calls})(),
    bounds:Array.from({length:301},(_,i)=>i-100).filter(t=>t>=-40&&t<=125).length,
    // L of the source and C of the bank, at 12.47 kV.
    surge:1/(2*Math.PI*Math.sqrt(12470**2/(2*Math.PI*60*200e6)*2e6/(2*Math.PI*60*12470**2))),
    // Peak voltage of one phase over the impedance of the ringing circuit, √(L/C).
    inrush:12470*Math.sqrt(2/3)*Math.sqrt(2e6/(2*Math.PI*60*12470**2)/(12470**2/(2*Math.PI*60*200e6)))/1000,
    // Halve the range until the oil is 30% full.
    wetoil:(()=>{let low=-20,high=80;for(let k=0;k<60;k++){const t=(low+high)/2;if(20/10**(7.09-1567/(t+273.15))>.3)low=t;else high=t}return low})(),
    // Take the charge out in small steps and add up the work.
    ultracap:(()=>{let work=0;const n=1000,dv=62.5/n;for(let k=0;k<n;k++)work+=64*dv*(125-(k+.5)*dv);return work/1000})(),
    duration:(()=>{let low=0,high=1000;for(let k=0;k<60;k++){const put=(low+high)/2;if(put*.82<200)low=put;else high=put}return low})(),
    gases:([150,130,2,60,70,400,3000].reduce((a,b)=>a+b)-3000-662)/30, xsync:480/(Math.sqrt(3)*55),
    taps:(()=>{let volts=117,steps=0;while(volts<122-2/2){volts+=120*.10/16;steps++}return steps})(),
    tdd:Math.hypot(...[24,16,10,6].map(amps=>100*amps/400)),
    tiers:(()=>{const trip=(amps,pickup,dial)=>dial*(19.61/((amps/pickup)**2-1)+.491);return Math.min(trip(3000,400,1.1)-trip(3000,200,1),trip(6000,800,1.2)-trip(6000,400,1.1))})(),
    uncert:2*Math.hypot(.10/2,.12/Math.sqrt(3),.05),
    // Every pattern of both families with its own cutoff frequency.
    modes:[0,1,2,3,4].flatMap(m=>[0,1,2,3,4].flatMap(n=>[m+n>0,m>0&&n>0].filter(Boolean).map(()=>1.5e8*Math.hypot(m/.02286,n/.01016)))).filter(f=>f<15e9).length,
    stacked:['r0','r1','r2','r3','r12','LR','PC','xPSR'].indexOf('PC')*4,
    // The rows of the function table for the highest active input.
    encode:parseInt({7:'000',6:'001',5:'010',4:'011',3:'100',2:'101',1:'110',0:'111'}[Math.max(2,5)],2),
    // V from the two carries around the top bit.
    flags:(()=>{const sum=0x70+0x50,low=sum&255,carry=sum>>8,into=(0x70&127)+(0x50&127)>>7;return (low>>7)*8+(low===0?4:0)+carry*2+(into^carry)})(),
    fmax:1/8.45e-9/1e6, derate:4*5-(85-4*18), shake:4*1e3/100+4*1e3/40
};
// Wrong ways that the solutions warn about must not pass.
for(const [id,...wrong] of [['sds',2,4,7,11],['cash',15,12.82],['range',60,54.3,17.1],['tunnel',.6,2.78],['depend',1,3],['zmix',110,58.3,50],['settle',6.7,8],['pcm',96,64,1536],
    ['prefix',3,1,4],['sensor',4,1],['scope',9,8,6],['disk',17.4,9.04],['mmio',173,133],
    ['shared',180,60],['breaker',60,75,80],['gas',3,4,1],['start',2.5,9.3],['cord',15],['line',10,12.9,14.6],['register',1,2,4],['pcrel',148,548,600],
    ['vscan',15,6,20,8],['webform',0,6,4],['burden',90,6.5,200],['meter',28,21,0.35],['masts',67.5,26.3,80,123.7],['reson',8.2,50,14.1],['vrise',20,0.2,5.75],['wind',1200,600,2400],
    ['invq',20,128.1,80],['ttr',0.24,0.5,8],['windres',1545,504.5,412],['mixdrop',6.2,2.2,3.5],['flow',88,93.9,100],['qlim',20,2.9,17.1],['fuse',2,3,5],['grade',0.59,0.65,0.61],
    ['acnode',3.33,6.32,2],['repair',35,35.04,5.8],['decim',8,48],['polar',0.62,6.02,0.75],['guide',7.5,1.88],['routh',14,8,6],['psk',36,22.5,31.5],['fade',10,90.5],['aloha',60.7,18.4,36.8],
    ['waves',40,4000,410],['queue',1,7.33,0.01],['bcd',71,74],['quorum',4,2],['tagbits',10,22,26],['block',2,3,10],['mask',12,150,162,110],['mbr',2,4.3,1.1],['modules',132,48,16],
    ['inspect',4,4.5,9],['access',55,70,140],['race',0,1,3,4],['assert',4,1],['steer',800,1600],['uplink',2,2.4,4],['bench',8,7],
    ['lagrange',40,50,1200,24],['gradient',0,6,12],['exclusive',1.19,2.83,6.10,0.44],['expand',54,20.1,74.1,0.0339,16.9],['reflect',24,0.375,1.5,6],['recurse',8,5,6,14,32],['bounds',165,164,85],
    ['surge',6000,60,10,6],['inrush',0.93,0.13,13.1,9.26],['ultracap',500,125,250],['duration',164,236,4,43.9],['gases',105,27.1,22.1],['wetoil',297.6,-24.8,-2.5,60],['lost',120,108,0.3,0.12],['cpk',0.19,0.07,0.31,0.15],['xsync',8.73,15.12,2.91],['taps',5,7,8,4],['tdd',15.6,14,30],
    ['tiers',0.38,0.06,1.46,0.3],['uncert',0.27,0.1,0.33,0.16,0.14,0.18],['modes',1,2,5,4],['stacked',6,28,20,32],['encode',5,7,0,3],['flags',8,1,11,3,10],['fmax',125,132.5,2222.2],['derate',13,20,23],['shake',70,35,100]])
    for(const value of wrong)assert.equal(model.starterResult(id,String(value))[0],'retry',id+' accepts '+value);
{
    const codes=Array.from({length:16},(_,i)=>i^(i>>1));
    assert.equal(new Set(codes).size,16);
    for(let i=1;i<16;i++)assert([1,2,4,8].includes(codes[i]^codes[i-1]));
    assert.deepEqual([11+4+2+1,6+4+1+1,5+2+1+1],[18,12,9]);
}
assert.equal([...'R = 4.7 kΩ ±5%'].length,14);
// Side numbers in the solutions of the problems from lagrange to shake.
{
    const holds=(id,...lines)=>{for(const line of lines)assert(drills[id][6].includes(line),id+' does not say: '+line)},c=x=>Math.round(x).toLocaleString('en-US');
    const loss=i=>c(.2*i*i+.3*(100-i)**2),worth=(price,saving)=>-price+[1,2,3].reduce((s,y)=>s+saving/1.1**y,0);
    holds('lagrange','= '+loss(60)+' W','would lose '+loss(50)+' W','it is '+loss(40)+' W','It is '+(.4*60).toFixed(0)+' W per ampere','their voltage of '+(.2*60).toFixed(0)+' V');
    const rate=(price,saving)=>{let low=0,high=1;for(let k=0;k<60;k++){const r=(low+high)/2;if([1,2,3].reduce((s,y)=>s+saving/(1+r)**y,0)>price)low=r;else high=r}return (100*low).toFixed(1)};
    holds('exclusive','= '+worth(0,1).toFixed(4)+' dollars','= $'+c(worth(10000,4500)),'= $'+c(worth(20000,8700)),'It is '+rate(10000,4500)+'% for A and '+rate(20000,8700)+'% for B','= $'+c(worth(10000,4200)));
    holds('expand','grows by '+(18*3).toFixed(1)+' µm and the part by '+(6.7*3).toFixed(1)+' µm','would leave '+((12-6.7)*3).toFixed(1)+' µm','half of this, about '+(11.3*3/2).toFixed(0)+' µm');
    const amps=kVA=>kVA/(Math.sqrt(3)*12.47);
    holds('inrush','= '+amps(2000).toFixed(1)+' A','= '+c(Math.round(amps(200000)/10)*10)+' A','= '+c(Math.sqrt(amps(2000)*amps(200000)))+' A','= '+c(Math.SQRT2*amps(2000))+' A','is '+Math.sqrt(100)+' times the normal one','Here the peak is '+(Math.SQRT2*Math.sqrt(amps(2000)*amps(200000))/amps(2000)).toFixed(0)+' times the rated current');
    // The circuit of one phase, stepped in time: an empty bank gives the formula, the opposite charge gives twice as much.
    {
        const w=2*Math.PI*60,L=12470**2/(w*200e6),C=2e6/(w*12470**2),top=12470*Math.sqrt(2/3),first=start=>{let v=start*top,i=0,most=0;const dt=1e-7;for(let t=0;t<1e-3;t+=dt){i+=dt*(top*Math.cos(w*t)-v)/L;v+=dt*i/C;most=Math.max(most,i)}return most};
        assert(Math.abs(first(0)/1310-1)<.02&&Math.abs(first(-1)/first(0)-2)<.02);holds('inrush','can be up to twice as high');assert(drills.inrush[1].includes('The bank is empty.'));
    }
    holds('ultracap','is '+(375/3600).toFixed(3)+' kWh','about '+Math.round(200000/(375/3600)/1e6)+' million times');
    holds('duration','= '+(200/.82).toFixed(1)+' MWh','The other '+(200/.82-200).toFixed(1)+' MWh','you get '+200*.82+' MWh');
    holds('lost','250 × 3,600 = '+c(250*3600),'108 / 900,000 = '+108/9e5,'for '+Number((100*108/9e5).toFixed(6))+'% of the time, or '+Math.round(1e6*108/9e5)+' µs in each second','120 / 20 = '+120/20+' µs','If you get 120, you left out the 20 updates per second');
    for(const line of ['The interrupt does not run in step with the main loop','the counter loses 108 counts per hour on average'])assert(drills.lost[1].includes(line),line);
    // Someone who works with 1.33 and not with 4/3 gets 0.0304 V. That must pass too.
    assert.notEqual(model.starterResult('cpk',String(5.25-1.33*3*.04-5.06))[0],'retry');
    holds('cpk','4 × 0.04 = '+4*0.04+' V','5.25 − 0.16 = '+(5.25-0.16).toFixed(2)+' V','That is '+(5.09-5.06).toFixed(2)+' V above 5.06 V.','If you get '+(5.25-5.06).toFixed(2)+', you found the whole distance','If you get '+(5.25-3*0.04-5.06).toFixed(2)+', you left room for only 3 standard deviations');
    holds('gases','= '+(150+130+2+60+70+400)+' ppm','you would get '+(812+3000-662)/30+' ppm per day','these three are '+(150+400+130)+' of the 812 ppm');assert(812>=721&&812<=1920);
    {
        const kelvin=1567/(7.09-Math.log10(20/.3));
        holds('wetoil','= '+(20/.3).toFixed(1)+' ppm, and log10 66.7 = '+Math.log10(20/.3).toFixed(3),'= '+(1567/kelvin).toFixed(3)+', and T = '+(1567/5.266).toFixed(2)+' K. That is 297.57 − 273.15 = '+(1567/5.266-273.15).toFixed(1)+' °C','can hold '+Math.round(10**(7.09-1567/333.15))+' ppm, and the same 20 ppm fill it to '+Math.round(2000/10**(7.09-1567/333.15))+'%','you get −'+Math.round(273.15-1567/(7.09-Math.log10(6)))+' °C');
        assert(Math.abs(kelvin-273.15-24.4)<.05);
        const other=(a,b)=>(b/(a-Math.log10(20/.3))-273.15).toFixed(1);
        holds('wetoil','give '+other(6.96,1527)+' °C and '+other(7.37,1662.7)+' °C');
        for(const line of ['log10 S = 7.09 − 1,567 / T','holds 20 ppm','the water in the oil should stay below 30% of S'])assert(drills.wetoil[1].includes(line),line);
    }
    holds('xsync','= '+(480/Math.sqrt(3)).toFixed(1)+' V','get '+(480/55).toFixed(2)+' Ω');
    holds('taps','= '+(4/.75).toFixed(2),'give '+(117+5*.75)+' V','gives '+(117+6*.75).toFixed(1)+' V',(10/16).toFixed(3)+'% each');assert.equal(Math.ceil((122-117)/.75),7);
    holds('tdd','= '+(24**2+16**2+10**2+6**2)+'.','root is '+Math.sqrt(968).toFixed(1)+' A','is '+12000/400+' times','values of '+[24,16,10,6].map(a=>(a/4).toFixed(1)+'%').join(', ').replace(/, ([^,]*)$/,' and $1'),'distortion of '+(100*Math.sqrt(968)/200).toFixed(1)+'%');
    assert([[24,7],[16,7],[10,3.5],[6,3.5]].every(([amps,most])=>amps/4<=most));
    const curve=(M,dial)=>dial*(19.61/(M*M-1)+.491);
    holds('tiers','so M² − 1 = '+(15**2-1)+'.','so M² − 1 = '+(7.5**2-1)+'.','= '+3000/800+', so M² − 1 = '+((3000/800)**2-1).toFixed(2)+'.','× '+curve(7.5,1).toFixed(3)+' = ','= '+curve(15,1).toFixed(3)+' s','= '+curve(7.5,1.1).toFixed(3)+' s','= '+curve(15,1.1).toFixed(3)+' s','= '+curve(7.5,1.2).toFixed(3)+' s','The gap is '+(curve(7.5,1.2)-curve(15,1.1)).toFixed(2)+' s','and get '+(curve(15,1.1)-curve(15,1)).toFixed(2)+' s','= '+curve(3000/800,1.2).toFixed(2)+' s','about 0.25 to 0.40 s');
    // Both gaps lie inside the range of lesson 27-7, and each is smallest at the largest current.
    {
        const gap=(amps,down,up)=>curve(amps/up[0],up[1])-curve(amps/down[0],down[1]),A=[200,1],B=[400,1.1],C=[800,1.2];
        for(const [most,down,up] of [[3000,A,B],[6000,B,C]]){const least=gap(most,down,up);assert(least>.25&&least<.4);for(let amps=1.05*up[0];amps<most;amps+=10)assert(gap(amps,down,up)>least)}
        assert(/0\.25&ndash;0\.40 s/.test(read('lessons/module-27/lesson-07.html')));
    }
    holds('uncert','= '+(.12/Math.sqrt(3)).toFixed(3)+' mV','= '+Math.hypot(.05,.12/Math.sqrt(3),.05).toFixed(3)+' mV','Half the drift would give '+(2*Math.hypot(.05,.06/Math.sqrt(3),.05)).toFixed(2)+' mV','Half the scatter would give '+(2*Math.hypot(.05,.12/Math.sqrt(3),.025)).toFixed(2)+' mV');
    const cutoff=(m,n)=>(1.5e8*Math.hypot(m/.02286,n/.01016)/1e9).toFixed(2);
    // No pattern beyond the four in the solution starts below 15 GHz.
    for(let m=0;m<9;m++)for(let n=0;n<9;n++)if(m+n>0&&![[1,0],[2,0],[0,1]].some(([a,b])=>a===m&&b===n))assert(cutoff(m,n)>15);
    // The handshake is over when A sees the low acknowledge. Without that crossing it would be 120 ns.
    {
        const crossings=[25,10,25,10].map(period=>2*period);
        assert.equal(crossings.reduce((a,b)=>a+b),140);assert(drills.shake[1].includes('complete when A sees that the acknowledge is low again'));assert.equal(model.starterResult('shake',String(140-crossings[3]))[0],'retry');
        // The heater draws another current than the source, and 480 V over that one would be 24 Ω.
        assert.equal(480/(120/6),24);assert(drills.reflect[1].includes('so a current flows from the source')&&drills.reflect[1].includes('would draw this same current'));
        assert(drills.encode[1].endsWith('Which decimal number is that?')&&drills.inrush[1].includes('three-phase')&&drills.recurse[1].includes('does not remember'));
    }
    holds('modes','= '+cutoff(1,0)+' GHz','that, '+cutoff(2,0)+' GHz','= '+cutoff(0,1)+' GHz','= '+cutoff(1,1)+' GHz');
    holds('flags','is '+(0xc0-256+'').replace('-','−'),'is 0x'+(0x70+0x50).toString(16).toUpperCase());
    holds('fmax','you get '+(1000/(8-.45)).toFixed(1)+' MHz');
    holds('derate','= '+(23/18).toFixed(2)+', or '+(100*23/18-100).toFixed(0)+'%',90/18===5&&'five times');
    holds('shake','about '+Math.round(1000/140)+' million words');
}
// A solution can have several paragraphs. None is empty, and the page shows each one by itself.
{
    const page={examProblems:drills};
    vm.runInNewContext(source.match(/const examText=[^\r\n]*/)[0].replace('const ','var ')+'\n'+source.match(/const examExternal=[^\r\n]*/)[0].replace('const ','var ')+'\n'+source.match(/function starterProblem\(id\)\{[\s\S]*?\n\}/)[0],page);
    for(const [id,entry] of Object.entries(drills)){
        const parts=entry[6].split('\n');
        assert(parts.every(part=>part===part.trim()&&part.length>20),id);
        assert.equal((page.starterProblem(id).split('Worked solution</summary>')[1].match(/<p>/g)||[]).length,parts.length,id);
    }
    assert(drills.tdd[6].split('\n').length>2);
}
assert.deepEqual(Object.keys(drills).sort(),Object.keys(expected).sort());
for (const [k,answer] of Object.entries(expected)) {
    const [title,question,unit,,tol,hint,solution,sourceName,url] = drills[k];
    assert(title && question && unit && hint && solution && sourceName && /^https:\/\//.test(url));
    assert(tol >= 0 && tol < .1);
    for (const invalid of ['', ' ', '0x10', 'Infinity', '1e900', answer+' units']) {
        assert.equal(model.starterResult(k,invalid)[0],'empty',k);
    }
    assert.equal(model.starterResult(k,String(answer+1))[0],'retry',k);
    assert.equal(model.starterResult(k,String(answer))[0],'pass',k);
}
assert.equal(model.starterResult('signed','−20')[0],'pass');
// Commas between groups of three digits, as the solutions write them. A comma in another place is not a number.
for(const typed of ['35640','35,640','$35,640','$ 35640'])assert.equal(model.starterResult('learn',typed)[0],'pass',typed);
for(const typed of ['35,64','3,5640','356,40','35,,640',',640','35,640,'])assert.equal(model.starterResult('learn',typed)[0],'empty',typed);
assert.equal(model.starterResult('learn','35,641')[0],'retry');
console.log('Verified the four exam maps, 202 objective entries, course targets and 130 practice answers.');

// The README states the size of the course and puts every module in one row of its table.
{
    const readme=read('README.md'),modules=[...catalogue.modules];
    assert(readme.includes(modules.length+' modules and '+modules.reduce((n,m)=>n+m.lessons.length,0)+' lessons.'),'The totals in the README are out of date');
    const steps=require('../assets/learning-path.js');
    assert.equal(steps.SEMESTERS.length,4);assert(readme.includes('of '+steps.total()+' steps in four semesters.'),'The README gives an old length for the learning path');
    const rows=[...readme.matchAll(/^\| [^|]+ \| ([\d, to]+) \|$/gm)].flatMap(row=>row[1].split(', ').flatMap(part=>{const [a,b=a]=part.split(' to ').map(Number);return Array.from({length:b-a+1},(_,i)=>a+i)}));
    assert.deepEqual(rows.sort((a,b)=>a-b),modules.map(m=>m.id).sort((a,b)=>a-b));
    for(const [,file] of readme.matchAll(/\]\((?!https?:)([^)#]+)\)/g))assert(fs.existsSync(path.join(__dirname,'..',file)),'The README points at a missing file: '+file);
}
// The menu opens a list for Interviews and one for Projects. A reader once got stuck on a single interview:
// its menu entry opened that same interview again.
{
    const menu=JSON.parse(source.match(/const links=(\[\["learn".*?\]\]);/)[1]);
    assert.deepEqual(menu.slice(-2),[['interviews','Interviews'],['projects','Projects']]);
    // One entry leads to the lessons. There were three once: Learn, Lessons and Subjects.
    assert.deepEqual(menu.map(entry=>entry[1]),['Learn','Career paths','FE exam','Practice','Interviews','Projects']);
    const page={state:{round:''},interviewSets:interviews,catalog:[{id:'t1',name:'Protection'}],examText:String,ico:()=>'',title:t=>'<h1>'+t+'</h1>',btn:(act,text)=>'['+act+']'+text,go:(act,text)=>'['+act+']'+text,back:(act,text)=>'['+act+']'+text,chapter:key=>'lesson '+key,prepLessons:['1.17'],interviewHow:source.match(/const interviewHow='([^']+)';/)[1],foot:(a,b)=>a+b,roundList26:key=>'cases of '+key};
    vm.runInNewContext(source.match(/function interviewsPage\(\)\{[\s\S]*?\n\}/)[0],page);
    const list=page.interviewsPage();
    assert.deepEqual(list.match(/\[round-[a-z]+\]/g),interviews.map(([key])=>'[round-'+key+']'));
    for(const [key,label,,,cases] of interviews){
        assert(list.includes(label+'</b><small>'+cases.length+' cases'),label);
        page.state.round=key;
        const topic=page.interviewsPage();
        assert(topic.includes('<h1>'+label+'</h1>')&&topic.includes('cases of '+key)&&topic.split('[interviews]').length===3,label);
    }
}

// A separate catalog cannot replace a link inside an expanded study step.
const steps = vm.runInNewContext('(' + source.match(/const studySteps=(\{[\s\S]*?\n\});/)[1] + ')');
const prompts = vm.runInNewContext(source.match(/const prompts=(\[\[[\s\S]*?\]\])/)[1]);
for (const [i, [, , names]] of subjects.entries()) {
    if (i === 1) continue; // First Circuits uses its own six linked rows.
    assert.equal(steps[i]?.length, names.length, 'Study order for subject '+i);
    assert.equal(prompts[i]?.length, names.length, 'Subject '+i+' has another number of opening questions than of steps');
    for (const [j, question] of prompts[i].entries()) assert(question.length > 15 && question.trim().endsWith('?'), 'No opening question for '+names[j]);
    for (const [j, [keys, answer]] of steps[i].entries()) {
        assert(keys && answer.trim().length > 20, 'Missing answer or link for '+names[j]);
        for (const key of keys.split(' ')) checkLink(key);
    }
}
assert.equal(steps[4][0][0].split(' ')[0], '4.4', 'Carrier transport starts with drift and diffusion');
// Learn shows every topic, and a topic shows all of its lessons. The lists come from the function that draws the page.
const topicModules = JSON.parse(source.match(/const topicModules=(\[[\s\S]*?\n\]);/)[1]);
const topicGroups = vm.runInNewContext('(' + source.match(/function topicGroups\(i\)\{[\s\S]*?\n\}/)[0] + ')', {
    topicModules, studySteps: steps, subjectInfo: subjects, outline5: catalogue.modules.map(m => [m.id, m.title, m.lessons.map(l => [l.id, l.title])])});
const topicLessons = subjects.map((_, i) => [...topicGroups(i)].flatMap(group => [...group[2]]));
const audioTopic = JSON.parse(source.match(/const library=(\[[\s\S]*?\]\]\]);/)[1]).flat().findIndex(row => row[0].startsWith('Audio'));
{
    assert.equal(topicModules.length, subjects.length, 'Each topic needs an entry in topicModules');
    const everyLesson = [...catalogue.modules].flatMap(m => m.lessons.map(l => m.id + '.' + l.id));
    assert.equal(everyLesson.filter(key => !topicLessons.some(list => list.includes(key))).join(' '), '', 'These lessons belong to no topic');
    for (const [i, [home, also]] of topicModules.entries()) {
        const list = topicLessons[i], topic = 'Topic ' + (i + 1) + ': ';
        for (const id of home) assert(catalogue.modules.some(m => m.id === id), topic + 'module ' + id + ' does not exist');
        for (const key of also.split(' ').filter(Boolean)) {
            assert(everyLesson.includes(key), topic + 'lesson ' + key + ' does not exist');
            assert(!home.includes(+key.split('.')[0]), topic + key + ' is in the list already, because its whole module is');
        }
        assert.equal(new Set(list).size, list.length, topic + 'a lesson appears twice');
        for (const key of (steps[i] || []).flatMap(step => step[0].split(' '))) assert(list.includes(key), topic + 'the study guide names ' + key + ', but the list does not');
    }
    // A closing task needs a button that leads to a place to do it. A topic without one has no closing task.
    const goals = JSON.parse(source.match(/const library=(\[[\s\S]*?\]\]\]);/)[1]).flat().map(row => row[2]);
    const buttons = [...source.match(/const routes=\{(.*?)\};/)[1].matchAll(/(?:"([^"]+)"|(\w+)):"/g)].map(m => m[1] || m[2]);
    assert.equal(goals.length, subjects.length, 'Each topic needs an entry in library');
    goals.forEach((goal, i) => assert(!goal || i === 4 || buttons.includes(subjects[i][4]), 'The closing task of topic ' + (i + 1) + ' has a button without a name'));
    const homes = topicModules.flatMap(entry => [...entry[0]]);
    assert.deepEqual(homes.slice().sort((a, b) => a - b), [...catalogue.modules].map(m => m.id).sort((a, b) => a - b), 'Each module needs exactly one home topic');
    // The audio lessons have a topic of their own. It answers the words that people type for it, and each entry with other words exists.
    assert.deepEqual(topicModules[audioTopic]?.[0], [16, 28, 39], 'The modules on audio and music need the topic Audio');
    const otherWords = JSON.parse(source.match(/const otherWords=(\{.*?\});/)[1]);
    for (const word of ['music', 'guitar', 'synthesizer', 'pedal']) assert(otherWords['field-' + audioTopic]?.split(' ').includes(word), 'The topic Audio does not answer the word ' + word);
    for (const key of Object.keys(otherWords)) assert(key.startsWith('field-') ? subjects[+key.slice(6)] : everyLesson.includes(key.replace('pick-', '')), 'otherWords names ' + key + ', which the search does not list');
    // The short names that players use lead to the lesson that teaches the circuit.
    for (const [word, key] of [['VCO', '39.1'], ['VCF', '39.2'], ['ADSR', '39.3'], ['VCA', '39.3'], ['LFO', '39.4'], ['beat', '39.5'], ['rhythm', '39.5'], ['repeater', '39.6'], ['delay', '39.6'], ['BBD', '39.6'], ['wah', '39.7'], ['crybaby', '39.7'], ['phaser', '39.8'], ['JFET', '39.8'], ['all-pass', '39.8'], ['fuzz', '39.9'], ['germanium', '39.9'], ['tempco', '39.10'], ['tuning', '39.10'], ['stompbox', '16.17']]) assert(otherWords['pick-' + key]?.split(' ').includes(word), 'The word ' + word + ' does not lead to Lesson ' + key);
}
const careerLists = vm.runInNewContext('(' + source.match(/const pathLessons=(\{[\s\S]*?\n\});/)[1] + ')');
const careerCases = JSON.parse(source.match(/const careerCases=(\{[\s\S]*?\n\});/)[1]);
const careerReading = JSON.parse(source.match(/const careerReading=(\{.*\});/)[1]);
const careerFollow = JSON.parse(source.match(/const careerFollow=(\{[\s\S]*?\n\});/)[1]);
const careerTopics = JSON.parse(read('tools/fixtures/course-rules.json')).careerTopics;
assert.deepEqual(Object.keys(careerFollow).sort(), Object.keys(careerReading).filter(id=>!['t0','t1','t2'].includes(id)).sort(), 'Each original interview has a follow-up');
assert.deepEqual(Object.keys(careerLists).sort(), Object.keys(careerTopics).sort(), 'Match practice cases to the topic evidence');
assert.deepEqual([...Object.keys(careerCases), ...Object.keys(careerReading)].sort(), Object.keys(careerLists).sort(), 'Each path has exactly one interview lesson');
const uniquePrompts = new Set();
const uniqueFollowUps = new Set();
for (const [id, pair] of [...Object.entries(careerFollow), ...Object.entries(careerCases).map(([id,row])=>[id,row.slice(3)])]) {
    assert(pair.length===2 && pair[0].endsWith('?') && pair[1].trim(), id+' has an incomplete follow-up');
    assert(!uniqueFollowUps.has(pair[0]),id+' repeats another follow-up');
    uniqueFollowUps.add(pair[0]);
}
for (const [id, row] of Object.entries(careerCases)) {
    const [key, prompt, answer, follow, explanation] = row;
    checkLink(key);
    assert.equal(row.length, 5, id);
    for (const line of [prompt, answer, follow, explanation]) {
        assert(typeof line === 'string' && line.trim() && line.split(/\s+/).length<=100, id+' needs a short, complete case');
        assert(!/[;–—]/.test(line), id+' has unsupported punctuation');
    }
    assert(prompt.endsWith('?') && follow.endsWith('?') && !uniquePrompts.has(prompt), id+' needs its own interview question and follow-up');
    uniquePrompts.add(prompt);
}
for (const id of Object.keys(careerLists)) {
    const key=careerReading[id] || careerCases[id][0];
    checkLink(key);
    const [m,n]=key.split('.').map(v=>v.padStart(2,'0'));
    const text=read('lessons/module-'+m+'/lesson-'+n+'.html').replace(/<script[\s\S]*?<\/script>/gi,' ').replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').toLowerCase();
    assert(new Set(careerTopics[id]).size>=2, id+' needs two lesson terms');
    for (const word of careerTopics[id]) assert(text.includes(word.toLowerCase()), key+' lacks '+word+' for '+id);
}
// Each career path names six different lessons that exist, and no two paths name the same six.
{
    const lists = careerLists;
    const ids = [...source.matchAll(/^ \["([a-z]+)","[^"]+","(?:car|compute|consumer|factory|flight|med|rail|sea|semi|space|telecom|utility)[ "]/gm)].map(m => m[1])
        .concat(Object.keys(vm.runInNewContext('(' + source.match(/const variants=(\{[\s\S]*?\});/)[1] + ')')));
    assert(ids.length >= 65 && new Set(ids).size === ids.length, ids.length + ' career paths found');
    assert.deepEqual(Object.keys(lists).sort(), ids.slice().sort(), 'career paths and their lesson lists differ');
    const seen = new Set(), lessons = new Set(catalogue.modules.flatMap(m => m.lessons.map(l => m.id + '.' + l.id)));
    for (const [id, list] of Object.entries(lists)) {
        const keys = list.split(' '), same = keys.slice().sort().join(' ');
        assert(keys.length === 6 && new Set(keys).size === 6, id + ' needs six different lessons');
        for (const key of keys) assert(lessons.has(key), id + ' names a lesson that does not exist: ' + key);
        assert(!seen.has(same), id + ' has the same lessons as another path'); seen.add(same);
    }
}

// The comparison of grid careers shows five teams in the order of one project. It once showed two of them.
const gridTeams = ['dist', 't2', 'sub', 'line', 't1'];
// The names that utilities use for these teams lead to the right career path.
const teamWords = {
    dist: ['distribution planning'],
    t1: ['protection and control', 'protection and controls', 'protection and control engineering', 'protection and controls engineering', 'P&C engineering', 'PCE'],
    t2: ['transmission planning'],
    sub: ['station engineering', 'substation engineering'],
    line: ['transmission line engineering', 'transmission line design', 'line design']
};
{
    const link = (act, text) => '[' + act + ']' + text;
    const page = {title: t => '<h1>' + t + '</h1>', foot: (a, b) => a + b, go: link, btn: link, ico: () => '', GridArt: require('../assets/grid-art.js')};
    vm.runInNewContext(source.match(/const gridTeams=\[[\s\S]*?\nfunction gridCompare\(\)\{[\s\S]*?\nconst firstJob=\{[\s\S]*?\n\};/)[0].replace('const firstJob=', 'var firstJob='), page);
    const view = page.gridCompare(), items = view.match(/<li data-group="[a-z0-9]+"><h2>[\s\S]*?<\/li>/g) || [];
    const paragraphs = html => [...html.matchAll(/<p(?: [^>]*)?>(.*?)<\/p>/g)].map(m => m[1]);
    assert.deepEqual(items.map(item => (item.match(/\[open-([a-z0-9]+)\]/) || [])[1]), gridTeams, 'The comparison of grid careers needs its five teams in order, each with a link to its path');
    // Each team hands its work to somebody, and the page says to whom.
    const receivers = {dist: ['transmission planning'], t2: ['the three design teams'], sub: ['the line team', 'protection and control', 'the construction contractor'], line: ['the construction contractor', 'protection and control'], t1: ['the test crew']};
    const names = items.map(item => item.match(/<h2>(.*?)<\/h2>/)[1]);
    for (const [i, item] of items.entries()) {
        const id = gridTeams[i], [question] = paragraphs(item), rows = [...item.matchAll(/<dt>(.*?)<\/dt><dd>(.*?)<\/dd>/g)].map(m => [m[1], paragraphs(m[2])]);
        assert(careerLists[id], 'The comparison links to a career path that does not exist: ' + id);
        assert(item.startsWith('<li data-group="' + id + '">'), id + ' has no place that its line below the drawing can jump to');
        assert.deepEqual(rows.map(row => row[0]), ['In this project', 'Passes on'], id + ' needs its part of the project and what it passes on');
        assert(rows.every(row => row[1].length && row[1].every(text => text.length > 40)), id + ' has a row without a text');
        assert(question.endsWith('?') && question.length > 40, id + ' has no question in the comparison');
        assert.deepEqual(rows[1][1].map(text => (text.match(/^To ([^:]+): /) || [])[1]), receivers[id], id + ' does not say who gets its work');
        assert((page.firstJob[id] || '').split(/\s+/).length <= 100 && /posting|posted/.test(page.firstJob[id]) && !/[;–—]/.test(page.firstJob[id]), id + ' needs a short text on the first job that names a posting');
        // Each text names its employer and says for whom the job is, because not every posting is for beginners.
        assert(/Entergy|National Grid|American Electric Power/.test(page.firstJob[id]) && /open to beginners|New engineers|not for beginners/.test(page.firstJob[id]), id + ' does not say whose posting it is, or for whom');
    }
    // The drawing: five numbers for five teams, one line below it for each, and the values of the text.
    {
        const lines = [...view.match(/<ol class="grid-lines">(.*?)<\/ol>/)[1].matchAll(/<li>\[jump-([a-z0-9]+)\](.*?)<\/li>/g)];
        assert.deepEqual(lines.map(m => m[1]), gridTeams, 'The lines below the drawing do not lead to the five teams');
        lines.forEach((m, i) => assert(m[2].startsWith(names[i] + ' '), 'Line ' + (i + 1) + ' below the drawing does not begin with ' + names[i]));
        const map = page.gridMap(), marked = name => [...map.matchAll(new RegExp('data-mark="' + name + '"[^>]*>([^<]*)', 'g'))].map(m => m[1]);
        assert(view.includes(map), 'The comparison does not show its drawing');
        assert.deepEqual(marked('team').sort(), ['1', '2', '3', '4', '5', '5'], 'The drawing does not number the five teams');
        assert.equal(marked('breaker').length, 2, 'The new line needs a circuit breaker at each end');
        const plan = paragraphs(items[0]).join(' '), limit = +plan.match(/carry (\d+) megavolt-amperes/)[1], peak = +plan.match(/town draws (\d+) MVA/)[1], growth = +plan.match(/grows (\d+)% a year/)[1];
        const after = years => peak * (1 + growth / 100) ** years, [, sum] = plan.match(/After six years it is [^=]*= ([\d.]+) MVA/);
        assert.equal((+map.match(/>(\d+)% full</)[1]) / 100, peak / limit, 'The drawing and the text give different loads for the old substation');
        assert(after(5) < limit && after(6) > limit && after(6).toFixed(1) === sum, 'The old substation is full in another year');
        assert(map.includes('>4 miles<') && items[3].includes('four miles away'), 'The new line has two lengths');
    }
    assert(/\(AEP\) uses the letters PCE for its <a [^>]*href="https:\/\/docs\.aep\.com\//.test(items[4]) && items[4].includes('protection and controls engineering'), 'Protection and control needs its other names, and PCE its source');
    assert(items[2].includes('station engineering') && /In Texas, the Public Utility Commission usually decides[^.]*route/.test(items[3]));
    // The line of the example is so short that Texas law has an exception for it.
    {
        const [, most] = items[3].match(/A line of up to (\w+) miles to a substation like this one can do without this step if every affected landowner agrees in writing and the utility has bought all the land rights/) || [], count = ['zero', 'one', 'two', 'three', 'four', 'five', 'six'];
        assert(most === 'five' && count.indexOf(items[3].match(/is (\w+) miles away/)[1]) <= 5, 'The exception for short lines in Texas is missing or does not fit the line');
        assert(/growing town in Texas/.test(view), 'The introduction does not say why Texas rules apply');
        assert(view.includes('See <a href="#module-27/lesson-42">Lesson 27-42</a> for who decides on a new line') && read('lessons/module-27/lesson-42.html').includes('<h2>Who Decides on a New Power Line?</h2>'), 'The comparison does not lead to the lesson on who decides');
    }
    // A rule in the text needs its source in the list below.
    for (const [rule, url] of [['FAC-002', 'fac-002-4.pdf'], ['TPL-001', 'tpl-001-5.1.pdf'], ['only line that feeds them', 'nerc.com/glossary-of-terms'], ['Public Utility Commission', 'UT.37.htm'], ['ERCOT', 'Nodal.docx']])
        assert(view.includes(rule) && [...view.matchAll(/<li><a [^>]*href="([^"]*)"/g)].some(m => m[1].endsWith(url)), 'The comparison names ' + rule + ' without its source');
    // The end of the page offers one lesson for each team, and the career path of the team has it too.
    {
        const end = view.match(/<p class="grid-choice">(.*?)<\/p>/)[1], links = [...end.matchAll(/<a href="#module-27\/lesson-(\d+)">27\.(\d+)<\/a>/g)];
        assert.equal(links.length, gridTeams.length, 'The end of the comparison needs one lesson for each team');
        links.forEach((m, i) => assert(m[1] === m[2] && careerLists[gridTeams[i]].split(' ').includes('27.' + m[1]), 'Lesson 27.' + m[2] + ' at the end of the comparison is not in the path ' + gridTeams[i]));
    }
    assert(/In the United States, reliability standard FAC-002 requires larger distribution utilities/.test(view), 'FAC-002 does not bind every distribution utility');
    assert.equal(source.split('"How five grid teams share a project"').length - 1, 3, 'The page, the search and the menu need the same name for the comparison');
    for (const text of paragraphs(view)) assert(text.split(/\s+/).length <= 100, 'A text of the comparison is too long: ' + text.slice(0, 60));
    assert(!/[;–—]/.test(view.replace(/ (?:href|style)="[^"]*"/g, '')), 'The comparison has unsupported punctuation');
    assert(view.includes('Where the two planning teams meet'));
    assert(/\["dist",[^\n]*Work with transmission planning when/.test(source), 'Distribution planning says when it works with transmission');
    const words = JSON.parse(source.match(/const alias=(\{.*?\});/)[1]);
    // The answers of the two questions, worked out again.
    {
        const has = (id, i, ...parts) => parts.forEach(part => assert(careerCases[id][i].includes(part), id + ' question, part ' + i + ': ' + part + ' is missing'));
        const [span, sag, hold, clear] = [500, 10, 55, 23], long = sag * (2 * span / span) ** 2;
        has('line', 1, span + ' ft apart', 'sag is ' + sag + ' ft', hold + ' ft above', 'at least ' + clear + ' ft');
        has('line', 2, 2 * span / 1000 + ',000 ft long', '4 × 10 = ' + long + ' ft', '55 − 40 = ' + (hold - long) + ' ft', clear - (hold - long) + ' ft too low', 'treats one span as a whole line');
        has('line', 4, 'Yes, ', '55 − 23 = ' + (hold - clear) + ' ft', '40 / 32 = ' + long / (hold - clear) + ' times', (span / 2 + span) / span + ' times as much wire');
        // A ring with breakers between the lines 1-2, 2-3, 3-4 and 4-1. Lines that are joined by closed breakers stay connected.
        const joined = (open, fault) => { const next = {1: [2, 4], 2: [1, 3], 3: [2, 4], 4: [3, 1]}, closed = (a, b) => ![a, b].includes(fault) && !open.includes([a, b].sort().join('')); return [1, 2, 3, 4].filter(line => line !== fault && next[line].some(other => closed(line, other))).sort(); };
        assert.deepEqual([joined([], 1), joined(['12'], 1), joined(['12'], 3)], [[2, 3, 4], [2, 3, 4], [1, 4]]);
        has('sub', 4, 'A fault on line 1 leaves lines 2, 3 and 4 connected', 'A fault on line 3 opens the breakers on both sides', 'Only lines 4 and 1 stay connected');
    }
    // The lab of the line path: one setting solves it, and its example gives the same sag as the formula.
    {
        const lab = vm.runInNewContext('({' + source.match(/^ sag:\[.*\],$/m)[0] + '})').sag, [, xmin, xmax, xstep, xstart] = lab[9], [, ymin, ymax, ystep, ystart] = lab[10], solved = [];
        const real = (x, y) => 1.094 * x * x / (8 * y);
        for (let x = xmin; x <= xmax; x += xstep) for (let y = ymin; y <= ymax; y += ystep) {
            const [value, limit, top, unit, , ok, note] = lab[11](x, y);
            assert(Math.abs(value - real(x, y)) <= .0501 && value < top && unit === 'ft' && limit === 55 - 23 && note === 'Height above the ground = ' + (55 - value).toFixed(1) + ' ft.', 'The sag lab is wrong at ' + x + ' ft and ' + y + ' lb');
            if (ok) solved.push([x, y]);
        }
        assert.equal(solved.length, 1); const [[x, y]] = solved;
        assert(x === 1000 && real(x, y) <= 32 && real(x, y - ystep) > 32, 'The sag lab accepts another tension than the lowest one');
        assert(xstart === 500 && lab[4].includes('= ' + real(xstart, ystart).toFixed(1) + ' ft') && lab[4].includes('it is ' + real(1000, ystart).toFixed(1) + ' ft') && lab[6][lab[7]] === 'Four times as large');
        assert(/^ \["line","Transmission line engineering","utility","sag",/m.test(source), 'The line path has a lab of another team');
        assert(lab[3].includes('<a href="#module-27/lesson-16">Lesson 27-16</a>'), 'The sag lab does not link to its lesson');
        // The drawing has one scale for all settings, and the wire hangs as low as its number says.
        const draw = vm.runInNewContext('(' + source.match(/function sagWire\([\s\S]*?\n\}/)[0] + ')', {GridArt: require('../assets/grid-art.js')}), first = lab[11](xstart, ystart)[0];
        const curve = (svg, name) => svg.match(new RegExp('<path d="M ([\\d.]+) ([\\d.]+) Q ([\\d.]+) ([\\d.]+) ([\\d.]+) ([\\d.]+)"[^>]*stroke="([^"]*)"[^>]*data-mark="' + name + '"')).slice(1), level = (svg, name) => +svg.match(new RegExp('<line [^>]*y1="([\\d.]+)"[^>]*data-mark="' + name + '"'))[1];
        const fixed = new Set();
        for (let x = xmin; x <= xmax; x += xstep) for (let y = ymin; y <= ymax; y += ystep) {
            const [value] = lab[11](x, y), svg = draw(x, value, xstart, first), [x1, y1, , cy, x2, y2, color] = curve(svg, 'wire').map((v, i) => i < 6 ? +v : v);
            const earth = level(svg, 'ground'), foot = (earth - level(svg, 'limit')) / 23, high = (earth - (y1 + 2 * cy + y2) / 4) / foot, at = ' at ' + x + ' ft and ' + y + ' lb';
            assert(Math.abs(high - (55 - value)) < .02 && y1 === y2 && Math.abs((earth - y1) / foot - 55) < .01, 'The drawn wire of the sag lab has another height than its number' + at);
            assert(svg.includes('>sag ' + value.toFixed(1) + ' ft<') && svg.includes('>span ' + x.toLocaleString('en-US') + ' ft<') && svg.includes((55 - value).toFixed(1) + ' ft above the ground'), 'The labels of the sag drawing do not fit' + at);
            assert.equal(color === '#fb7185', value > 32, 'The wire has the wrong color' + at);
            fixed.add([((x2 - x1) / x).toFixed(4), foot, earth, svg.match(/viewBox="[^"]*"/)[0], curve(svg, 'start').join(' ')].join(' | '));
        }
        assert.equal(fixed.size, 1, 'The scales or the starting wire of the sag drawing change with the sliders');
        const [a, b, , d, e] = curve(draw(xstart, first, xstart, first), 'wire'), s = curve(draw(1000, 40, xstart, first), 'start');
        assert.deepEqual([s[0], s[1], s[3], s[4]], [a, b, d, e], 'The starting wire is not the wire of the initial settings');
    }
    for (const [id, names] of Object.entries(teamWords)) for (const name of names)
        assert.equal(words[name.toLowerCase().replace('&', ' and ')], 'open-' + id, 'The search for ' + name + ' does not lead to its career path');
}

// Opening a lesson clears the old timers of the page, and with them the one that waitForFunction uses.
// So this test asks the page again and again from the outside.
function waitOutside(page) {
    page.waitForFunction = async (read, arg, {timeout = 12000} = {}) => {
        const end = Date.now() + timeout;
        const ask = () => page.evaluate(read, arg).catch(err => { if (/context was destroyed/.test(err.message)) return false; throw err; });
        while (!await ask()) {
            if (Date.now() > end) throw new Error('The page did not get there in ' + timeout + ' ms: ' + read + ' ' + JSON.stringify(arg));
            await new Promise(done => setTimeout(done, 40));
        }
        await new Promise(done => setTimeout(done, 60)); // The address changes before the page is drawn.
    };
}

// Optional end-to-end check in isolated browser contexts. Run with --browser,
// or --live to verify the deployment. Never touches the reader's profile.
async function checkHome(live) {
    const {chromium} = require('playwright');
    const channel = process.env.BROWSER_CHANNEL;
    const browser = await chromium.launch(channel ? {channel} : {});
    const base = live ? 'https://jfalvarez1.github.io/EE_Review/' : 'http://localhost/index.html';
    const root = path.resolve(__dirname, '..');
    try {
        for (const width of [390, 1043, 1280]) {
            const p = await browser.newPage({viewport: {width, height: 900}});
            const errors = [];
            p.on('pageerror', err => errors.push(err.message));
            p.setDefaultTimeout(12000); waitOutside(p);
            const serve = route => {
                const u = new URL(route.request().url());
                const file = path.resolve(root, '.' + u.pathname);
                if (u.origin !== 'http://localhost' || !file.startsWith(root + path.sep) ||
                    !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
                return route.fulfill({path: file});
            };
            if (!live) await p.route('**/*', serve);
            const open = async (hash = '') => {
                await p.goto('about:blank');
                await p.goto(base + hash, {waitUntil: 'domcontentloaded'});
            };
            const home = async () => {
                await p.locator('.returning').waitFor();
                assert.equal(new URL(p.url()).hash, '');
                assert(await p.locator('[data-action="resume"]').isVisible());
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            };
            // A visitor who only looks around finds all six areas on the home page again, and can take another one.
            const goals = [['Learn a topic', '#study/learn'], ['Explore career paths', '#study/paths'], ['Study for the FE exam', '#study/fe/1'], ['Practice in a lab', '#study/practice'], ['Prepare for an interview', '#study/interviews'], ['Work on a project', '#study/projects']];
            const start = async () => {
                await p.locator('.arrival17').waitFor({timeout: 4000}).catch(() => assert.fail('The home page does not offer the areas again'));
                assert.equal(new URL(p.url()).hash, '');
                assert.deepEqual(await p.locator('.arrival17 nav strong').allInnerTexts(), goals.map(g => g[0]));
                assert.equal(await p.locator('.returning').count(), 0);
                assert.equal(await p.locator('#signal17 path').count(), 4);
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            };
            const chosen = () => p.evaluate(() => Object.keys(localStorage).map(k => { try { return JSON.parse(localStorage[k]).goal18; } catch (_) { return null; } }).find(Boolean));
            await open(); await start();
            await open(); await start();
            for (const [i, [name, hash]] of [...goals, goals[0]].entries()) {
                await p.locator('.arrival17 nav button').filter({hasText: name}).click();
                await p.waitForFunction(h => location.hash === h, hash);
                assert.equal(await chosen(), ['learn', 'jobs', 'fe', 'practice', 'jobs', 'jobs', 'learn'][i]);
                if (i % 2) await open(); else await p.locator('.home-link').click();
                await start();
            }
            // Home took the place of the page "Change goal". Nothing on the page has that name any more.
            assert.equal(await p.locator('text=/goal/i').filter({visible: true}).count(), 0); assert.equal(await p.locator('[aria-label*="goal" i], [data-action="goals"]').count(), 0);
            // The lesson behind the picture on the start page is a lesson too. The home page leads back to it.
            await p.locator('.arrival17 button, .arrival17 a').filter({hasText: 'Open lesson'}).click();
            await p.waitForFunction(() => location.hash.startsWith('#study/'));
            const inside = new URL(p.url()).hash;
            await p.locator('.home-link').click();
            await home();
            await p.locator('button[data-action="resume"]').filter({hasText: /^\s*Continue where you left off\s*$/}).filter({visible: true}).first().click();
            await p.waitForFunction(h => location.hash === h, inside);
            // From the first lesson on, the home page offers to go on, and all areas beside it.
            await open('#module-1/lesson-1');
            await p.locator('#lesson-content .card').first().waitFor();
            await open();
            await home();
            assert.equal(await p.locator('.returning .choices17 h2').innerText(), 'Or do something else');
            assert.deepEqual(await p.locator('.returning .choices17 nav strong').allInnerTexts(), goals.map(g => g[0]));
            // The menu leads to another area. Home still knows the lesson.
            await p.evaluate(() => [...document.querySelectorAll('header button, header a, nav button, nav a')].find(b => b.textContent.trim() === 'FE exam').click());
            await p.waitForFunction(() => location.hash.startsWith('#study/fe'));
            await p.locator('.home-link').click();
            await home();
            await p.locator('.returning .earlier18 button').filter({hasText: /^1\u2060?-\u2060?1 /}).click();
            await p.waitForFunction(() => location.hash === '#module-1/lesson-1', null, {timeout: 4000}).catch(() => assert.fail('Home lost the lesson after a look at FE exam'));
            await open();
            await home();
            // An answer in a lab is work too. A new visitor who gives one finds the lab on the home page.
            const guest = await browser.newPage({viewport: {width, height: 900}});
            guest.setDefaultTimeout(12000); waitOutside(guest);
            if (!live) await guest.route('**/*', serve);
            await guest.goto(base);
            await guest.locator('.arrival17 nav button').filter({hasText: 'Practice in a lab'}).click();
            await guest.locator('button').filter({hasText: 'Oscilloscope lab'}).filter({visible: true}).first().click();
            await guest.locator('[data-action^="scopeanswer"]').first().click();
            const bench = new URL(guest.url()).hash;
            await guest.locator('.home-link').click();
            await guest.locator('.returning').waitFor({timeout: 4000}).catch(() => assert.fail('The home page forgets the answer in the lab'));
            await guest.locator('[data-action="resume"]').click();
            await guest.waitForFunction(h => location.hash === h, bench);
            await guest.close();
            // Reproduce a returning reader whose last visit predates the page with the areas.
            await p.evaluate(() => {
                CourseStorage.clear();
                AD.setLastVisited('module-27/lesson-0');
                AD.toggleLessonDone(27, 0);
            });
            await open();
            await home();
            assert.match(await p.locator('.returning .current18 h2').innerText(), /^27\u2060?-\u2060?0/);
            assert.match(await p.locator('.returning .current18 p').innerText(), /^1 of /);
            await p.reload({waitUntil: 'domcontentloaded'});
            await home();
            await p.locator('[data-action="resume"]').click();
            await p.locator('#lesson-content h2').filter({hasText: 'AC Power'}).first().waitFor();
            assert.equal(new URL(p.url()).hash, '#module-27/lesson-0');
            assert.equal(await p.locator('#mark-complete').innerText(), 'Mark Incomplete');
            await p.goBack();
            await home();
            await p.locator('.returning nav button').filter({hasText: 'Study for the FE exam'}).click();
            await p.locator('.focus17').waitFor();
            await open('#study/fe/4');
            await p.locator('.fe-case > summary').click();
            await p.locator('#case-hours').press('Home');
            await p.locator('.case-result strong').filter({hasText: '$180.00 shortfall'}).waitFor();
            await p.locator('.home-link').click();
            await home();
            await open();
            await home();
            await p.locator('[data-action="resume"]').click();
            await p.locator('#case-hours').waitFor();
            assert.equal(await p.locator('#case-hours').inputValue(), '0');
            await open('#module-27/lesson-0');
            await p.locator('#lesson-content h2').filter({hasText: 'AC Power'}).first().waitFor();
            for (const view of ['#study/fe/4', '#study/ref']) {
                await open(view);
                const resources = p.locator('.exam-resources');
                await resources.waitFor();
                assert.equal(await resources.locator('a').first().getAttribute('href'),
                    'https://help.ncees.org/article/87-ncees-exam-reference-handbooks');
                assert.equal(await resources.locator('a').nth(1).getAttribute('href'),
                    'https://account.ncees.org/reference-handbooks/');
                assert.equal(await resources.locator('a').nth(2).getAttribute('href'), '#study/exams/fe');
                if (view.includes('/fe/')) await p.locator('.source17 summary').click();
                assert(await p.locator('.exam-guide a').isVisible());
                assert.equal(await p.locator('.exam-guide a').getAttribute('href'),
                    'https://ncees.org/exams/pe-exam/electrical-and-computer/');
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
            }
            await open('#study/search');
            await p.locator('.efind input').fill('PE handbook');
            await p.locator('#eed-results button').first().click();
            await p.locator('.exam-resources').waitFor();
            assert.equal(new URL(p.url()).hash, '#study/ref');
            for (const [key,exam] of Object.entries(exams)) {
                await open('#study/exams/'+key);
                const select=p.locator('#coverage24');
                await select.waitFor();
                const rows=exam.groups.flatMap(g=>g[2]);
                const visible=p.locator('.area24 li:not([hidden])');
                assert.equal(await visible.count(), rows.length);
                assert.equal(await p.locator('.spec24 a').getAttribute('href'),exam.url);
                await select.selectOption('G');
                assert.equal(await visible.count(), rows.filter(row=>row[1]==='G').length);
                await select.selectOption('drill');
                const met=new Set();
                assert.equal(await visible.count(), rows.filter(row=>{
                    const fresh=row.slice(4).filter(id=>id&&!met.has(id));
                    fresh.forEach(id=>met.add(id));
                    return fresh.length>0;
                }).length);
                const exercise=visible.first().locator('.starter24').first();
                await exercise.locator('summary').first().click();
                const form=exercise.locator('form');
                const id=await form.getAttribute('data-exercise');
                for (const [value,status] of [['-987','retry'],[String(expected[id]),'pass']]) {
                    await form.locator('input').fill(value);
                    await form.locator('button').click();
                    assert.equal(await form.locator('output').getAttribute('data-result'),status);
                }
                assert(await p.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
            }
            // Switch through every role. Verify actual rendered prompts, answers and destinations.
            const questions=new Set();
            for (const id of Object.keys(careerLists)) {
                await p.evaluate(id=>{location.hash='#study/prep/'+id;},id);
                await p.waitForFunction(id=>document.querySelector('select[aria-label="Switch career path"]')?.value==='question-'+id,id);
                const result=await p.locator('article.eshort').evaluate(el=>{
                    const prompt=el.querySelector('h3').innerText;
                    const details=Array.from(el.querySelectorAll('details'));
                    for(const d of details) d.open=true;
                    const clean=s=>s.replace(/\s+/g,' ').trim();
                    const link=el.querySelector('.career-reading a');
                    return {prompt:clean(prompt),answers:details.map(d=>clean(d.querySelector('p').innerText)),
                        href:link?.getClientRects().length?link.hash:null,overflow:document.documentElement.scrollWidth>innerWidth+1};
                });
                const row=careerCases[id],key=row?row[0]:careerReading[id];
                assert(result.prompt && !questions.has(result.prompt) && !result.prompt.includes('Walk me through your approach to this assignment'), id+' needs a specific prompt');
                questions.add(result.prompt);
                assert.equal(result.href,'#module-'+key.replace('.','/lesson-'),id);
                assert(!result.overflow && result.answers.length>=2 && result.answers.every(Boolean),id+' has missing answers or overflow');
                if(row) assert.deepEqual([result.prompt,...result.answers],row.slice(1),id+' case differs from source');
                if(careerFollow[id]) assert.deepEqual(result.answers.slice(1),careerFollow[id],id+' follow-up differs from source');
            }
            await open('#study/prep/t0');
            const picker=p.locator('#round-topic26');
            await picker.waitFor();
            assert.equal(await picker.inputValue(),'board');
            for(const [key,,,sources,cases] of interviews){
                await picker.selectOption(key);
                const bank=p.locator('#round-list26');
                assert.equal(await bank.locator('.case26').count(),cases.length);
                assert.equal(await bank.locator('a[target="_blank"]').count(),sources.length);
                const first=bank.locator('.case26').first();
                await first.locator(':scope > summary').click();
                assert.equal(await first.locator('a').getAttribute('href'),'#module-'+cases[0][1].replace('.','/lesson-'));
                assert(!(await first.locator('details p').first().isVisible()));
                await first.locator('details summary').first().click();
                const shown=await first.innerText();
                assert(shown.replaceAll('\u00a0',' ').replaceAll('\u2060','').includes(cases[0][3]),cases[0][0]+': the page shows another answer than the source');
                if(/\d (?:V|A|W|MHz) /.test(cases[0][3]))assert(shown.includes('\u00a0'),cases[0][0]+': a value and its unit can be separated');
                assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            }
            await p.locator('select[aria-label="Switch career path"]').selectOption('question-t1');
            await p.locator('#round-topic26 option[value="protection"]:checked').waitFor({state:'attached'});
            assert.equal(new URL(p.url()).hash,'#study/prep/t1');
            // Every way into an interview has a way back to the list, and so has every project.
            const tap = async name => {
                if (await p.locator('.emenubtn').isVisible()) await p.locator('.emenubtn').click();
                await p.locator('.enav button:visible').filter({hasText: name}).click();
            };
            const at = hash => p.waitForFunction(h => location.hash === h, hash);
            // Learn lists every topic with its number of lessons, and a topic opens with all of them.
            await tap('Learn'); await at('#study/learn');
            await p.evaluate(() => AD.toggleLessonDone(5, 7));
            const done = ['5.7', '27.0']; // The reader of the first part finished 27.0.
            const shownNames = await p.locator('.emain .dest .field b').allInnerTexts(), names = topicNames;
            assert.equal(shownNames.length, subjects.length, 'Learn does not show every topic'); assert.deepEqual([...shownNames].sort(), [...names].sort(), 'Learn shows other topics than the list');
            for (const [i, name] of names.entries()) {
                const row = p.locator('.emain .dest .field').nth(shownNames.indexOf(name)), wanted = topicLessons[i];
                assert((await row.innerText()).replaceAll('\u00a0', ' ').includes(wanted.length + ' lessons'), name + ' has another number of lessons');
                await row.click(); await at('#study/field/' + (i + 1));
                assert.equal(await p.locator('.emain h1').innerText(), name);
                assert.deepEqual(await p.locator('.emain .lesson-rows a:visible').evaluateAll(all => all.map(a => a.hash)),
                    wanted.map(key => '#module-' + key.replace('.', '/lesson-')), name + ' does not show all of its lessons');
                assert.deepEqual(await p.locator('.emain .lesson-rows a:has(.done-index)').evaluateAll(all => all.map(a => a.hash)), done.filter(key => wanted.includes(key)).map(key => '#module-' + key.replace('.', '/lesson-')), name + ' marks the wrong lessons as done');
                assert(await p.evaluate(() => document.querySelector('.lesson-rows').getBoundingClientRect().top < document.querySelector('.subject-steps, .eunit').getBoundingClientRect().top), name + ' starts with suggestions');
                assert(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), name + ' is too wide');
                await p.locator('.emain [data-action="jump-guide"]').click();
                assert(await p.evaluate(() => { const y = document.querySelector('[data-group="guide"] h2').getBoundingClientRect().top; return y >= 0 && y < innerHeight; }), name + ': the link to the study guide does not reach it');
                // A lesson opened from this list leads back to this list, also when its module belongs to another topic.
                const last = p.locator('.emain .lesson-rows a').last(), opened = await last.evaluate(a => a.hash);
                await last.click(); await at(opened);
                await p.waitForFunction(n => document.querySelector('#breadcrumb a')?.innerText === n, name).catch(() => {});
                assert.equal(await p.locator('#breadcrumb a').first().innerText(), name, name + ': the line above its last lesson names another topic');
                await p.locator('#breadcrumb a').first().click(); await at('#study/field/' + (i + 1));
                await p.waitForFunction(n => document.querySelector('.emain h1')?.innerText === n && document.querySelector('.emain .lesson-rows'), name);
                const back = p.locator('.emain [data-action="jump-top"]');
                assert.equal(await back.count() > 0, await p.locator('.emain .topic-jumps').count() > 0, name + ': a long list needs a way back to its links');
                if (await back.count()) {
                    await back.last().click();
                    assert(await p.evaluate(() => { const y = document.querySelector('.emain h1').getBoundingClientRect().top; return y >= 0 && y < innerHeight; }), name + ': "Back to the top" does not reach it');
                }
                await tap('Learn'); await at('#study/learn');
            }
            await p.evaluate(() => AD.toggleLessonDone(5, 7));
            // The line above a lesson title leads to the topic of its module.
            for (const [i, [home]] of topicModules.entries()) for (const id of home.slice(0, 1)) {
                await open('#module-' + id + '/lesson-1');
                const link = p.locator('#breadcrumb a').first();
                assert.equal(await link.innerText(), names[i], 'the line above lesson ' + id + '.1 names another topic');
                await link.click(); await at('#study/field/' + (i + 1));
                assert.equal(await p.locator('.emain h1').innerText(), names[i]);
            }
            await tap('Learn'); await at('#study/learn');
            // The other view lists the modules. Back from a lesson finds the same module open.
            await p.locator('[data-action="browse-1"]').click();
            assert.equal(await p.locator('.module-set > details').count(), catalogue.modules.length);
            assert.equal(await p.locator('.module-set .lesson-rows a').count(), catalogue.modules.reduce((n, m) => n + m.lessons.length, 0));
            await p.locator('.module-set > details').nth(4).locator('summary').click();
            await p.locator('.module-set .lesson-rows a:visible').nth(6).click(); await at('#module-5/lesson-7');
            await p.goBack(); await at('#study/learn');
            await p.waitForFunction(() => document.querySelectorAll('.module-set > details')[4]?.open, null, {timeout: 4000}).catch(() => assert.fail('Back from a lesson closes its module'));
            await p.locator('[data-action="browse-0"]').click();
            // Addresses and saved places from the time when the topics had a page of their own.
            await open('#study/courses');
            await p.locator('.emain .dest .field').first().waitFor();
            assert.equal(await p.locator('.emain .dest .field').count(), subjects.length, 'an old address of the topic list opens another page');
            // The old list was the open goal of the first reader. The second one had moved on to FE exam.
            for (const goal of ['courses', 'fe']) {
                const reader = await browser.newPage({viewport: {width, height: 900}});
                reader.setDefaultTimeout(12000); waitOutside(reader);
                if (!live) await reader.route('**/*', serve);
                await reader.goto(base + '#module-5/lesson-7');
                await reader.locator('#lesson-content .card').first().waitFor();
                await reader.evaluate(goal => {
                    const key = Object.keys(localStorage).find(k => { try { return JSON.parse(localStorage[k]).goal18; } catch (_) { return false; } });
                    const saved = JSON.parse(localStorage[key]), {places18, ...place} = saved;
                    localStorage[key] = JSON.stringify({...saved, page: goal, goal18: goal, places18: goal === 'fe' ? {courses: place} : {learn: place}});
                }, goal);
                await reader.goto('about:blank'); await reader.goto(base);
                await reader.locator('.returning').waitFor();
                assert.match(await reader.locator(goal === 'fe' ? '.returning' : '.returning .current18 h2').innerText(), goal === 'fe' ? /You were also here\s+5\u2060?-\u2060?7/ : /^5\u2060?-\u2060?7/, 'a reader of the old topic list lost the last lesson');
                await reader.close();
            }
            // The list at the side of a lab can be closed, and opened again.
            await open('#study/scope');
            if (await p.locator('.hide5').isVisible()) {
                await p.locator('.hide5').click();
                await p.locator('.phoneLessons5').click();
                assert(await p.locator('.outline5').isVisible(), 'the closed lesson list cannot be opened again');
            }
            await tap('Interviews'); await at('#study/interviews');
            for (const [key, label] of interviews) {
                await p.locator('.emain .field').filter({hasText: label}).click(); await at('#study/interviews/' + key);
                assert.equal(await p.locator('.emain h1').innerText(), label);
                await tap('Interviews'); await at('#study/interviews');
                assert.equal(await p.locator('.emain .field').count(), interviews.length);
            }
            // The address of the list opens the list, also from inside a topic.
            await open('#study/interviews/protection'); await p.locator('.emain .case26').first().waitFor();
            await p.evaluate(() => { location.hash = '#study/interviews'; });
            await p.waitForFunction(n => document.querySelectorAll('.emain .field').length === n, interviews.length, {timeout: 5000}).catch(() => assert.fail('The address of the interview list does not open the list'));
            await at('#study/interviews');
            await tap('Projects'); await at('#study/projects');
            await p.locator('.unitWrap summary').nth(1).click();
            await p.locator('.unitWrap details[open] .routebtn').first().click(); await at('#study/work/t1');
            assert.equal(await p.locator('.efoot button').first().innerText(), 'All projects');
            await p.locator('.efoot button').first().click(); await at('#study/projects');
            await open('#study/prep/t1');
            await p.locator('.efoot button').first().click(); await at('#study/interviews');
            assert.equal(await p.locator('.emain .chapter-link').count(), catalogue.modules.flatMap(m => m.lessons.filter(l => l.title.startsWith('Interview Prep'))).length);
            // A career path opens its own lessons, and "More on" opens the subject of the career.
            await open('#study/role/motion');
            assert.deepEqual(await p.locator('.path-lessons .chapter-link').evaluateAll(all => all.map(a => a.getAttribute('href'))),
                ['3/lesson-3', '3/lesson-4', '3/lesson-15', '3/lesson-16', '3/lesson-17', '26/lesson-8'].map(x => '#module-' + x));
            assert.equal((await p.locator('.emain .etrail').first().innerText()).trim(), 'Career paths', 'a path opened by link names a category that it does not belong to');
            await p.locator('.path-lessons button').click(); await at('#study/field/6');
            assert.equal(await p.locator('.emain h1').innerText(), 'Control systems');
            // Open every study panel in the browser. A broken handler can pass a catalog check.
            const destinations = subjects.map((_,i) => 'field/'+(i+1)).concat(Object.keys(careerLists).map(id=>'role/'+id));
            for (const dest of destinations) {
                const previous = await p.locator('.emain h1').innerText();
                await p.evaluate(d => { location.hash = '#study/'+d; }, dest);
                await p.waitForFunction(h => {
                    const el=document.querySelector('.emain h1');
                    return el && el.innerText!==h;
                }, previous, {timeout:5000});
                const faults = await p.evaluate(dest => {
                    const root=document.querySelector('.emain'), errors=[];
                    const panels=root.querySelectorAll('.unitWrap details');
                    if(dest.startsWith('role/')&&root.querySelectorAll('.path-lessons a').length!==6)errors.push('lesson count');
                    if(dest.startsWith('field/')&&!panels.length&&!root.querySelector('.eunit a'))errors.push('missing study steps');
                    for (const d of panels) {
                        d.open=true;
                        const target=d.querySelector('a.chapter-link,button[data-action]');
                        if(!target||!target.getClientRects().length)errors.push(d.querySelector('summary').innerText);
                    }
                    for (const link of root.querySelectorAll('a.chapter-link')) {
                        const m=link.hash.match(/^#module-(\d+)\/lesson-(\d+)$/);
                        if(!m||!CURRICULUM.getLesson(+m[1],+m[2]))errors.push(link.hash);
                    }
                    if(root.scrollWidth>root.clientWidth+2)errors.push('horizontal overflow');
                    return errors;
                }, dest);
                assert.deepEqual(faults, [], dest+' at '+width+' px');
            }
            await open('#study/field/5');
            await p.locator('.subject-steps details').first().locator('a.chapter-link').first().click();
            await p.locator('.lesson-content[data-module="4"][data-lesson="4"]').waitFor();
            // Search finds the pages of the menu by the names the menu gives them.
            for (const [name, hash] of [['Interviews', '#study/interviews'], ['Projects', '#study/projects'], ['Learning path', '#path'], ['Career paths', '#study/paths'], ['Practice', '#study/practice'], ['Learn', '#study/learn']]) {
                await open('#study/search');
                await p.locator('.efind input').fill(name.toLowerCase());
                const first = p.locator('#eed-results > button').first();
                assert((await first.innerText()).startsWith(name), name + ' is not the first result');
                await first.click(); await at(hash);
            }
            // Each team of the comparison opens its career path, and the paths lead back to the comparison.
            await open('#study/compare');
            const teams = p.locator('.grid-teams > li');
            assert.equal(await teams.count(), gridTeams.length);
            assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('.grid-map svg, .grid-lines button, .grid-teams, .grid-teams dd, .grid-teams button')].filter(e => e.scrollWidth > e.clientWidth + 2 || e.getBoundingClientRect().right > innerWidth).map(e => e.textContent.slice(0, 40))), [], 'A text of the comparison is too wide at ' + width + ' px');
            for (const [i, id] of gridTeams.entries()) {
                await open('#study/compare');
                await teams.nth(i).locator('button').click(); await at('#study/role/' + id);
                assert.equal(await p.locator('.path-lessons a.chapter-link').count(), 6, id + ' shows no lessons');
                assert(await p.locator('.path-section h3').filter({hasText: 'What job postings list'}).isVisible(), id + ' does not say what job postings list');
                // Back goes to the paths of power systems. It once went to the first group of the list, silicon engineering.
                await p.locator('.efoot .eback').click(); await at('#study/family/grid');
                await open('#study/role/' + id);
                await p.locator('[data-action="compare"]').click(); await at('#study/compare');
                // A name below the drawing jumps to its team, and the address stays the same.
                const before = await p.evaluate(() => { document.querySelector('.grid-lines').scrollIntoView({block: 'center'}); return scrollY; });
                await p.locator('.grid-lines button').nth(i).click();
                const jumped = await p.evaluate(() => { const e = document.activeElement, y = e.getBoundingClientRect().top; return [location.hash, e.tagName, e.parentElement.dataset.group, y >= 0 && y < innerHeight]; });
                assert.deepEqual(jumped, ['#study/compare', 'H2', id, true], 'Line ' + (i + 1) + ' below the drawing does not jump to ' + id);
                // Back returns to the drawing first, and then to the page before.
                await p.goBack();
                await p.waitForFunction(y => location.hash === '#study/compare' && Math.abs(scrollY - y) < 5, before, {timeout: 5000}).catch(() => { throw new Error('Back after a jump to ' + id + ' does not return to the drawing at ' + width + ' px'); });
                await p.goBack(); await at('#study/role/' + id);
                // The cases below the interview question say which team they come from.
                await open('#study/prep/' + id);
                const own = ['t1', 't2'].includes(id), note = await p.locator('#interview26 > p').innerText();
                assert.equal(/The list opens with .*, the closest topic for this path\./.test(note), !own, id + ' does not say where its cases come from');
            }
            // Below the drawing, a link leads to the lesson on who decides on a new line. Its figure answers each tap in the same view, also on a small phone.
            await open('#study/compare');
            await p.locator('a[href="#module-27/lesson-42"]').first().click(); await at('#module-27/lesson-42');
            await p.setViewportSize({width, height: width === 390 ? 664 : 900}); await p.locator('#line-steps svg').waitFor(); await p.waitForTimeout(400);
            const stepsInView = () => p.evaluate(() => {
                const frame = document.querySelector('#line-steps .ga-steps'), say = frame.querySelector('.ga-step-text'), on = frame.querySelector('[aria-pressed="true"]');
                const seen = e => { const r = e.getBoundingClientRect(); return [r.top + 3, r.bottom - 3].every(y => { const hit = y >= 0 && y < innerHeight && document.elementFromPoint(r.left + r.width / 2, y); return !!hit && (e.contains(hit) || hit.contains(e)); }); };
                const words = document.createRange(); words.selectNodeContents(say); const end = words.getBoundingClientRect();
                return {step: +on.dataset.step + 1, says: say.innerText, marker: seen(on), text: seen(say) && end.bottom <= innerHeight, focus: document.activeElement === on};
            });
            // A reader comes from above and taps a number as soon as it is in view: at the lower edge, and 40 and 80 pixels higher, where the round arrow to the next lesson has its place.
            for (const above of [2, 40, 80]) for (const [i, says] of [[2, 'usually decides whether the line is needed'], [1, 'It is not a permit'], [3, 'does not own or build lines'], [4, 'switched off on purpose'], [5, 'written approval from ERCOT'], [0, 'which problem the line solves']]) {
                await p.evaluate(([i, above]) => {
                    // The lesson scrolls in its own column and not in the window.
                    const dot = document.querySelector('#line-steps [data-step="' + i + '"] circle'); let column = dot.closest('#line-steps').parentElement;
                    while (column.parentElement && !(/auto|scroll/.test(getComputedStyle(column).overflowY) && column.scrollHeight > column.clientHeight)) column = column.parentElement;
                    column.scrollTop = 0; column.scrollTop = Math.max(0, dot.getBoundingClientRect().bottom - innerHeight + above);
                }, [i, above]);
                await p.waitForTimeout(150);
                const finger = await p.evaluate(i => { const row = document.querySelector('#line-steps [data-step="' + i + '"]'), r = row.querySelector('circle').getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, hit = document.elementFromPoint(x, y); return {x, y, own: row.contains(hit), hit: hit && (hit.id || hit.closest('[id]')?.id || hit.tagName)}; }, i);
                assert(finger.own, 'At ' + width + ' px, number ' + (i + 1) + ' of the six steps lies under ' + finger.hit);
                if (i === 4) { await p.evaluate(() => document.querySelector('#line-steps [data-step="4"]').focus({preventScroll: true})); await p.keyboard.press('Enter'); } else await p.mouse.click(finger.x, finger.y);
                await p.waitForTimeout(60);
                assert.equal(await p.evaluate(() => location.hash), '#module-27/lesson-42', 'A tap on number ' + (i + 1) + ' leaves the lesson');
                const now = await stepsInView();
                assert(now.step === i + 1 && now.says.replace(/[\u00a0\u2060\u200b]/g, c => c === '\u00a0' ? ' ' : '').includes(says), 'A tap on step ' + (i + 1) + ' shows ' + JSON.stringify(now));
                assert(now.marker && now.text, 'Step ' + (i + 1) + ' and its sentence are not in view together after a tap at ' + width + ' px: ' + JSON.stringify(now));
                if (i === 4) assert(now.focus, 'The keyboard loses its place in the six steps');
            }
            // The calendar: the example of the text, moved with the keys of the two sliders.
            await p.locator('#outage-length').fill('60');
            assert((await p.locator('#outage-result').innerText()).startsWith('Too late.'), 'The calendar accepts 60 days with 5 days of notice');
            await p.locator('#outage-notice').focus(); for (let i = 0; i < 4; i++) await p.keyboard.press('ArrowRight');
            assert((await p.locator('#outage-result').innerText()).startsWith('In time.'), 'The calendar rejects 60 days with 9 days of notice');
            await p.locator('#outage-reset').click();
            assert.deepEqual(await p.evaluate(() => ['outage-length', 'outage-notice', 'outage-length-val'].map(id => document.getElementById(id).value)), ['5', '5', '5'], 'Reset does not bring back the first outage');
            await p.setViewportSize({width, height: 900});
            // The lab of the line path belongs to this path and can be solved.
            await open('#study/role/line');
            await p.locator('.module-link').click(); await at('#study/sample/sag');
            await p.locator('[data-action="predict-1"]').click();
            // The drawn height at both ends of the sliders, measured on the page. The frame of the drawing stays the same.
            {
                const drawn = async (x, y) => { for (const [knob, value] of [['x', x], ['y', y]]) await p.locator('[data-knob="' + knob + '"]').fill(String(value)); return p.evaluate(() => { const svg = document.querySelector('.sag-view svg'), wire = svg.querySelector('[data-mark="wire"]'), box = svg.getBoundingClientRect(), k = wire.getScreenCTM().d, level = name => svg.querySelector('[data-mark="' + name + '"]').getBBox().y * k; return {foot: (level('ground') - level('limit')) / 23, sag: wire.getBBox().height * k, start: svg.querySelector('[data-mark="start"]').getBBox().height * k, frame: [box.width, box.height].map(Math.round).join(), small: Math.min(...[...svg.querySelectorAll('text')].map(t => parseFloat(getComputedStyle(t).fontSize) * k)), names: document.querySelectorAll('.sag-view .bus-key span').length}; }); };
                const all = []; for (const [x, y] of [[400, 6000], [500, 3400], [1000, 6000], [1000, 3000]]) all.push([1.094 * x * x / (8 * y), await drawn(x, y)]);
                // One foot on the screen is a part of the distance between the ground and the line at 23 ft.
                const [, one] = all[1];
                for (const [sag, seen] of all) assert(seen.foot > 1 && Math.abs(seen.sag / seen.foot - sag) < .1 && Math.abs(seen.start - one.sag) < .01 && seen.frame === one.frame && seen.small >= 9 && seen.names === 3, 'The drawn wire of the sag lab is wrong for ' + sag.toFixed(1) + ' ft at ' + width + ' px: ' + JSON.stringify(seen));
            }
            for (const [knob, value] of [['x', '1000'], ['y', '4300']]) await p.locator('[data-knob="' + knob + '"]').fill(value);
            await p.locator('.defend [data-action="reason-1"]').click();
            assert((await p.locator('.defend .lab-note').innerText()).includes('A cold wire is shorter'), 'The hint of the sag lab says nothing on the cold wire');
            await p.locator('.defend [data-action="reason-0"]').click();
            await p.locator('.defend .lab-note.success').waitFor();
            assert((await p.locator('.read-result').innerText()).includes('31.8'), 'The sag lab shows another result');
            for (const [id, names] of Object.entries(teamWords)) for (const name of names) {
                await open('#study/search'); await p.locator('.efind input').fill(name);
                assert.equal(await p.locator('#eed-results > button').first().getAttribute('data-action'), 'open-' + id, 'The search for ' + name + ' starts with another entry');
                if (id === 'dist') assert.equal(await p.locator('#eed-results > button').nth(1).getAttribute('data-action'), 'compare', 'The comparison is not the second result for ' + name);
            }
            // A plural finds at least the lessons that the singular finds. The first results are topics and lessons.
            for (const [one, many, topic] of [['mosfet', 'MOSFETs', 6], ['power supply', 'power supplies', 9], ['battery', 'batteries', 14], ['bus', 'buses'], ['switch', 'switches'], ['loss', 'losses']]) {
                const found = async words => {
                    await open('#study/search'); await p.locator('.efind input').fill(words);
                    return [+(await p.locator('.pager17 span').first().innerText()).match(/of (\d+) results/)[1], await p.locator('#eed-results > button').first().getAttribute('data-action')];
                };
                const [few, first] = await found(one), [all, same] = await found(many);
                if (topic) assert.deepEqual([first, same], ['field-' + topic, 'field-' + topic], 'The search for ' + one + ' starts with another topic');
                assert(few >= 20 && all >= few, 'The search finds ' + few + ' results for ' + one + ' and ' + all + ' for ' + many);
                assert.match(first, /^(field|pick)-/, 'The search for ' + one + ' starts with ' + first);
            }
            // The search forgives. Other words lead to the topic Audio. A close spelling and a word too many are mended, and the page says so.
            const asked = async words => {
                await open('#study/search'); await p.locator('.efind input').fill(words); await p.waitForTimeout(60);
                const rows = p.locator('#eed-results > button');
                return [await rows.count() ? await rows.first().getAttribute('data-action') : '', await p.locator('#eed-results').innerText()];
            };
            for (const word of ['audio', 'synthesizer', 'guitar', 'music', 'music electronics', 'pedal', 'speaker']) assert.equal((await asked(word))[0], 'field-' + audioTopic, 'The search for ' + word + ' does not start with the topic Audio');
            for (const [typed, meant, first] of [['ocilloscope', 'oscilloscope', 'scope'], ['amplifer', 'amplifier'], ['voltage divider calculator', 'voltage divider', 'field-1']]) {
                const [top, said] = await asked(typed);
                assert(said.includes('These results are for “' + meant + '”.'), 'The search for ' + typed + ' does not say that it shows ' + meant);
                if (first) assert.equal(top, first, 'The search for ' + typed + ' starts with ' + top);
            }
            const [nothing, said] = await asked('qwzxj');
            assert(!nothing && said.includes('Nothing found for “qwzxj”') && await p.locator('#eed-results [data-action="learn"]').isVisible(), 'A search without a result shows no way on');
            // The number of results stands above them, and the button to the next ones below.
            await asked('audio');
            assert.deepEqual(await p.locator('#eed-results').evaluate(e => [e.firstElementChild.querySelectorAll('button').length, e.lastElementChild.innerText.trim()]), [0, 'Next results'], 'Next results does not stand below the results');
            // Back from a result returns to the same words. Closing the search then opens the page below it, never a lesson that the reader did not open.
            await open('#study/learn'); await p.locator('.esearch').click(); await p.locator('.efind input').fill('audio');
            await p.locator('#eed-results [data-action="pick-16.1"]').click(); await at('#module-16/lesson-1');
            await p.goBack(); await at('#study/search'); await p.waitForTimeout(300);
            assert.equal(await p.locator('.efind input').inputValue(), 'audio', 'Back from a result forgets the words of the search');
            assert.equal(await p.locator('#eed-results > button').first().getAttribute('data-action'), 'field-' + audioTopic);
            await p.keyboard.press('Escape'); await p.waitForTimeout(500);
            assert.equal(new URL(p.url()).hash, '#study/learn', 'Closing the search after Back opens another page than the one below it');
            // Back returns to the same place, with the same case open.
            await open('#study/interviews/protection');
            const fifth = p.locator('.case26').nth(4);
            await fifth.locator(':scope > summary').click();
            await fifth.locator('a').first().scrollIntoViewIfNeeded();
            const height = () => fifth.evaluate(e => Math.round(e.getBoundingClientRect().top)), before = await height();
            await fifth.locator('a').first().click();
            await p.locator('#lesson-content .card').first().waitFor();
            await p.goBack(); await at('#study/interviews/protection'); await p.waitForTimeout(300);
            assert(await fifth.evaluate(e => e.open));
            assert(Math.abs(await height() - before) <= 2, 'Back moved the page from ' + before + ' to ' + await height());
            // The same after a reload, after the Home link, and after two quick Backs on a busy page.
            const top = () => p.evaluate(() => (document.body.classList.contains('reading-course') && getComputedStyle(document.getElementById('content')).overflowY !== 'visible' ? document.getElementById('content') : document.scrollingElement).scrollTop);
            const scroll = y => p.evaluate(v => (document.body.classList.contains('reading-course') && getComputedStyle(document.getElementById('content')).overflowY !== 'visible' ? document.getElementById('content') : document.scrollingElement).scrollTo({top: v, behavior: 'instant'}), y);
            const near = async (y, what) => { await p.waitForTimeout(500); const now = await top(); assert(Math.abs(now - y) <= 2, what + ' moved the page from ' + y + ' to ' + now); };
            await open('#study/practice'); await scroll(300); const kept = await top(); assert(kept > 100, 'the practice page does not scroll');
            await p.reload(); await p.locator('.emain h1').waitFor(); await near(kept, 'A reload');
            await p.evaluate(() => document.querySelector('a[href="#"]').click()); await at('');
            await p.goBack(); await at('#study/practice'); await near(kept, 'Home and Back');
            const lesson = async id => { await p.evaluate(h => { location.hash = h; }, id); await at('#' + id); await p.locator('#lesson-content .card').nth(1).waitFor(); await p.waitForTimeout(300); };
            await lesson('module-5/lesson-25'); await scroll(900); const read = await top();
            await lesson('module-5/lesson-26'); await lesson('module-5/lesson-30');
            await p.evaluate(() => { history.back(); history.back(); const t = performance.now(); while (performance.now() - t < 700); });
            await at('#module-5/lesson-25'); await p.waitForTimeout(700); await near(read, 'Two quick Backs');
            // The seven questions with the keyboard alone: one missed, its lesson opened from the reason, and the advice still there after Back.
            await lesson('module-33/lesson-0');
            const cards = p.locator('#fc0-first .checkpoint'), says = t => p.waitForFunction(x => document.getElementById('fc0-result')?.textContent === x, t);
            const answer = async (i, k) => { await cards.nth(i).locator('li[data-k="' + k + '"]').focus(); await p.keyboard.press('Enter'); };
            await answer(0, 'a'); for (let i = 1; i < 7; i++) await answer(i, await cards.nth(i).getAttribute('data-answer'));
            await says('6 of 7 right. Read lesson 1 from start to finish. You can come back here to see this advice again and to answer the questions you missed.');
            await cards.nth(0).locator('li[data-k="a"] a').focus(); await p.keyboard.press('Enter'); await at('#module-33/lesson-1');
            await p.locator('#lesson-content h2', { hasText: 'What moves in a circuit' }).waitFor();
            await p.goBack(); await at('#module-33/lesson-0');
            await says('6 of 7 right so far. Last time you missed question 1. Read lesson 1, then answer that question again.');
            await answer(0, await cards.nth(0).getAttribute('data-answer'));
            await says('All seven right. You can skip First Circuits. Start with The Ideal Amplifier.');
            const arrow = () => p.locator('#next-lesson-fab').evaluate(a => a.hidden ? null : a.getAttribute('href'));
            assert.equal(await arrow(), '#module-33/lesson-1');
            await p.evaluate(() => { location.hash = '#path'; }); await p.locator('.path-hero a[href="#module-1/lesson-1"]').waitFor();
            assert.equal(await arrow(), null, 'the learning path shows the arrow of the last lesson');
            // The side list shows where the reader is: only the module of the open lesson is open, and the lesson is in view. On a phone the list is a drawer.
            for (const key of ['16.1', '27.20', '38.1', '1.3']) {
                await lesson('module-' + key.replace('.', '/lesson-'));
                if (width < 981) await p.locator('.phoneLessons5').click();
                await p.waitForTimeout(400);
                assert.deepEqual(await p.evaluate(() => { const list = document.getElementById('module-nav'), box = list.getBoundingClientRect(), r = list.querySelector('.lesson-link.active').getBoundingClientRect(); return [[...list.querySelectorAll('.module-group:not(.collapsed)')].map(g => g.dataset.module).join(), r.top >= box.top && r.bottom <= Math.min(box.bottom, innerHeight)]; }),
                    [key.split('.')[0], true], 'The side list does not show where Lesson ' + key + ' is');
                if (width < 981) await p.keyboard.press('Escape');
            }
            // The menu search. Titles hold 48 V with an unbreakable space, and a match in a closed module must come into sight.
            const found = typed => p.evaluate(v => {
                const box = document.getElementById('search-input'), shown = e => getComputedStyle(e).display !== 'none'; box.value = v; box.dispatchEvent(new Event('input'));
                return [...document.querySelectorAll('.lesson-link')].filter(l => shown(l) && shown(l.parentElement) && shown(l.closest('.module-group'))).map(l => l.dataset.module + '-' + l.dataset.lesson);
            }, typed);
            const inSight = await found('');
            for (const words of ['48 v', '15 kHz', '4-20 mA', '765 kV', 'mild hybrid']) {
                const wanted = await p.evaluate(w => CURRICULUM.modules.flatMap(m => m.lessons.filter(l => l.title.toLowerCase().includes(w.toLowerCase())).map(l => m.id + '-' + l.id)), words);
                assert(wanted.length, 'no title has ' + words); assert.deepEqual(await found('  ' + words), wanted, 'the search for ' + words);
            }
            const told = () => p.evaluate(() => { const row = document.getElementById('search-site'); return !row.hidden && row.textContent; });
            assert.deepEqual(await found('no such words'), []); assert.equal(await told(), 'No lesson title fits. Search the whole site for “no such words”', 'a menu search without a result offers no way on');
            assert.deepEqual(await found(''), inSight, 'the menu is not as it was before the search'); assert.equal(await told(), false, 'the menu still offers a search without words');
            // A number that a script writes later joins the unit that waits behind its tag.
            assert.equal(await p.evaluate(async () => { const box = document.createElement('p'); box.innerHTML = '<span></span> Ω'; document.body.append(box); await new Promise(r => setTimeout(r, 30)); box.firstChild.textContent = '50'; await new Promise(r => setTimeout(r, 30)); const says = box.textContent; box.remove(); return says; }), '50\u00a0Ω');
            assert.deepEqual(errors, []);
            await p.close();
            console.log(width, 'px passed first visit, saved lesson, resume, history, FE, home, deep links, menu lists, the lessons of all topics, Back, the seven questions and the menu search');
        }
    } finally {
        await browser.close();
    }
}
if (process.argv.includes('--browser') || process.argv.includes('--live')) {
    checkHome(process.argv.includes('--live')).catch(e => { console.error(e); process.exitCode = 1; });
}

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
assert(caseTitles.size>=33);
console.log('Checked %d interview cases, source labels, follow-ups and lesson links.',caseTitles.size);
for (const key of links.flat()) checkLink(key);
assert(links.flat().includes('27.0'));
assert(subjects.length >= 18);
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
    pcrel:500+100+48
};
// Wrong ways that the solutions warn about must not pass.
for(const [id,...wrong] of [['sds',2,4,7,11],['cash',15,12.82],['range',60,54.3,17.1],['tunnel',.6,2.78],['depend',1,3],['zmix',110,58.3,50],['settle',6.7,8],['pcm',96,64,1536],
    ['prefix',3,1,4],['sensor',4,1],['scope',9,8,6],['disk',17.4,9.04],['mmio',173,133],
    ['shared',180,60],['breaker',60,75,80],['gas',3,4,1],['start',2.5,9.3],['cord',15],['line',10,12.9,14.6],['register',1,2,4],['pcrel',148,548,600]])
    for(const value of wrong)assert.equal(model.starterResult(id,String(value))[0],'retry',id+' accepts '+value);
{
    const codes=Array.from({length:16},(_,i)=>i^(i>>1));
    assert.equal(new Set(codes).size,16);
    for(let i=1;i<16;i++)assert([1,2,4,8].includes(codes[i]^codes[i-1]));
    assert.deepEqual([11+4+2+1,6+4+1+1,5+2+1+1],[18,12,9]);
}
assert.equal([...'R = 4.7 kΩ ±5%'].length,14);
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
console.log('Verified the four exam maps, 202 objective entries, course targets and 62 practice answers.');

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
            p.setDefaultTimeout(12000);
            if (!live) await p.route('**/*', route => {
                const u = new URL(route.request().url());
                const file = path.resolve(root, '.' + u.pathname);
                if (u.origin !== 'http://localhost' || !file.startsWith(root + path.sep) ||
                    !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
                return route.fulfill({path: file});
            });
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
            await open();
            await p.locator('.arrival17').waitFor();
            await open();
            await home();
            // Reproduce a returning reader whose last visit predates the goal chooser.
            await p.evaluate(() => {
                CourseStorage.clear();
                AD.setLastVisited('module-27/lesson-0');
                AD.toggleLessonDone(27, 0);
            });
            await open();
            await home();
            assert.match(await p.locator('.returning .current18 h2').innerText(), /^27\.0/);
            assert.match(await p.locator('.returning .current18 p').innerText(), /^1 of /);
            await p.reload({waitUntil: 'domcontentloaded'});
            await home();
            await p.locator('[data-action="resume"]').click();
            await p.locator('#lesson-content h2').filter({hasText: 'AC Power'}).first().waitFor();
            assert.equal(new URL(p.url()).hash, '#module-27/lesson-0');
            assert.equal(await p.locator('#mark-complete').innerText(), 'Mark Incomplete');
            await p.goBack();
            await home();
            await p.locator('[data-action="choose18-fe"]').click();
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
                assert((await first.innerText()).includes(cases[0][3]));
                assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
            }
            await p.locator('select[aria-label="Switch career path"]').selectOption('question-t1');
            await p.locator('#round-topic26 option[value="protection"]:checked').waitFor({state:'attached'});
            assert.equal(new URL(p.url()).hash,'#study/prep/t1');
            assert.deepEqual(errors, []);
            await p.close();
            console.log(width, 'px passed first visit, saved lesson, resume, history, FE, home and deep links');
        }
    } finally {
        await browser.close();
    }
}
if (process.argv.includes('--browser') || process.argv.includes('--live')) {
    checkHome(process.argv.includes('--live')).catch(e => { console.error(e); process.exitCode = 1; });
}

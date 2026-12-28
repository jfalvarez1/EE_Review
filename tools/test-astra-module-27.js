#!/usr/bin/env node
'use strict';

// Run the real fragments, including the drawing kit, just as in test-emc-figures.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts } = require('./validate-schematics');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);

// Each symbol in the grid lessons has a plain-language entry and uses its catalog drawing.
{
    const {context}=createLessonContext('');
    new vm.Script(SYMBOLS).runInContext(context);
    const cm=context.ComponentModels;
    const keys=new Set();
    for(const f of fs.readdirSync('lessons/module-27').filter(f=>f.endsWith('.html'))){
        const source=fs.readFileSync('lessons/module-27/'+f,'utf8');
        for(const [,k] of source.matchAll(/\bkey:\s*['"]([^'"]+)['"]/g)) if(cm.get(k)) keys.add(k);
    }
    const html=context.GridArt.symbolGuide([...keys],true);
    for (const k of keys) {
        assert(html.includes('data-part="'+k+'"'), k);
        assert(html.includes('class="cm-symbol cm-'+k+'"'), k);
    }
    for(const word of ['Connection point','Junction','Circuit breaker','Power transformer','Fuse','Protective relay'])assert(html.includes(word),word);
    assert(!context.GridArt.symbolGuide(['port'],false).includes('Circuit breaker'));
}

/* Run each lesson and collect every distinct redraw. */
function open(n) {
    const rel = `lessons/module-27/lesson-${String(n).padStart(2, '0')}.html`, html = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const { context, document, runQueuedTasks } = createLessonContext(html, { exact: true });
    new vm.Script(SYMBOLS).runInContext(context);          // the shared harness leaves the circuit symbols out
    const seen = new Map();
    let setting = 'as opened';
    const keep = s => { if (typeof s === 'string' && !seen.has(s)) seen.set(s, setting); return s; };
    const svg = context.GridArt.svg, diagram = context.ComponentModels.diagram;
    context.GridArt.svg = (...a) => keep(svg(...a));
    context.ComponentModels.diagram = spec => keep(diagram(spec));
    const controls = [];
    for (const m of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) controls.push([attr(m[0], 'id'), attr(m[0], 'value'), [attr(m[0], 'min'), attr(m[0], 'max')]]);
    for (const m of html.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)) {
        const options = [...m[2].matchAll(/<option\b[^>]*>/g)], values = options.map(o => attr(o[0], 'value')).filter(v => v !== null);
        const start = options.find(o => /\sselected\b/.test(o[0]));
        if (values.length) controls.push([attr(m[1], 'id'), start ? attr(start[0], 'value') : values[0], values]);
    }
    controls.forEach(([id, value]) => { document.getElementById(id).value = value; });
    for (const script of extractScripts(html)) { new vm.Script(script, { filename: rel }).runInContext(context); runQueuedTasks(); }
    const set = (id, value) => {
        const el = document.getElementById(id);
        assert(!el.__virtual, `${rel}: no control #${id}`);
        el.value = String(value);
        const heard = ['input', 'change'].flatMap(type => el._listeners.get(type) || []);
        assert(heard.length, `${rel}: #${id} has no handler`);
        setting = `${id} = ${value}`;
        heard.forEach(f => f({ type: 'input', target: el }));
        runQueuedTasks();
    };
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, set, text, inner };
}


// The stale callback used to read inputs from the next lesson after navigation.
const failures = [];
function check(name, test) {
    try { test(); } catch (e) { failures.push(name + ': ' + e.message); }
}
check('chart disposal', () => {
    let callback, detached = false, runs = 0;
    const box = { ResizeObserver: class {
        constructor(f) { callback = f; }
        observe() {}
        disconnect() { detached = true; }
    } };
    vm.runInNewContext(fs.readFileSync('assets/grid-art.js', 'utf8'), box);
    const canvas = { width: 600, clientWidth: 600, isConnected: true };
    box.GridArt.redraw(canvas, () => runs++);
    canvas.clientWidth = 390;
    callback();
    assert.strictEqual(runs, 1);
    canvas.clientWidth = 0;
    canvas.isConnected = false;
    callback();
    assert(detached && runs === 1, 'do not draw into a lesson that has been removed');
});

const checks = [
    "sinusoidal voltage and current",
    "phase shift remains",
    "ideal lossless lines",
    "asymmetrical duty",
    "grounded return",
    "zero synchronizing slope",
    "−1.2 Hz/s",
    "these delays occur in sequence",
    "Uniform reactance",
    "same impulse shape",
    "defined only when",
    "illustrative credits",
    "staggered restoration",
    "Balanced three-phase transfer",
    "covered utility work",
    "weather sets cooling",
    "as-strung comparison",
    "phase-by-phase impedances",
    "on or off",
    "IEC 61010-2-030:2023",
    "assumptions aloud",
    "lossless load split",
    "MOD-033-3", "PRC-027-1", "TOP-003-7"
];
const cases = [
    [[0, 1200], [60, 600], [90, 0]], // Real power
    [[10, 5773.502692], [100, 577.350269], [200, 288.675135]], // Current on a 100 MVA base
    [[100, 33.333333], [345, 396.75], [500, 833.333333]], // Natural loading
    [[5, 20], [10, 10], [20, 5]], // Fault current on a 1 kA base
    [[0.1, 6], [0.2, 5], [1, 2.142857]], // Phase-to-earth fault
    [[0, 0], [20, 1.710101], [120, 4.330127]], // Power at fixed voltage
    [[1, -6], [5, -1.2], [8, -0.75]], // Initial frequency slope
    [[2, 53.333333], [3, 70], [6, 120]], // Time until interruption
    [[35, 66.111111], [45, 85], [55, 103.888889]], // Apparent reach
    [[500, 80], [750, 20], [1000, -10]], // Insulation margin
    [[100, 300], [500, 60], [1000, 30]], // Minutes per interruption
    [[0, 0], [25, 100], [100, 400]], // Capacity credited in a study
    [[5, 83.333333], [30, 500], [120, 2000]], // Energy left unserved
    [[300, 1924.500897], [345, 1673.479041], [800, 721.687836]], // Current for 1,000 MW
    [[50, 0.5], [100, 1], [300, 3]], // Exposure relative to 100 ms
    [[100, 0.4], [500, 10], [1000, 40]], // Heating per phase
    [[300, 1.875], [900, 16.875], [1200, 30]], // Approximate midspan sag
    [[10, 0.677816], [30, 0.811123], [60, 0.895231]], // Inductive reactance
    [[0, 25], [12, 62.5], [24, 100]], // Mean copper loss
    [[1, 0.852071], [12, 3], [24, 2.666667]], // Power in a model load
    [[0, 0], [30, 500], [90, 1000]], // Peak transfer and actual flow
    [[0, 0], [30, 12], [120, 48]], // MWh interrupted at 24 MW
    [[120,590.844141],[180,835.579798],[220,1004.241935]], // A on the receiving CT
    [[7,30],[11.6,16],[13,30]], // absolute fault-current deviation
    [[4,-100],[16,50],[20,100]], // bipolar MW transducer
];

for (const [n, points] of cases.entries()) {
    const file = 'lessons/module-27/lesson-' + String(n).padStart(2, '0') + '.html';
    const source = fs.readFileSync(file, 'utf8');
    // The two non-monotone curves peak inside their domains.
    const bottom = Math.min(0, ...points.map(([, y]) => y));
    const top = n === 5 ? 5 : n === 19 ? 3 : Math.max(0, ...points.map(([, y]) => y));
    check(file + ' scope', () => assert(source.includes(checks[n]), checks[n]));
    check(file + ' graph', () => {
        const id = 'predict-' + n;
        assert(source.includes('<details class="qa" id="' + id + '">'), 'missing prediction');
        const L = open(n), tag = source.match(new RegExp('<input [^>]*id="' + id + '-x"[^>]*>'))[0];
        assert.deepStrictEqual(['min', 'value', 'max'].map(a => +attr(tag, a)), points.map(p => p[0]));
        for (const [x, y] of points) {
            L.set(id + '-x', x);
            assert.strictEqual(number(L.text(id + '-x-val')), x);
            const picture = L.inner(id + '-graph');
            const mark = picture.match(/<circle [^>]*data-mark="answer"[^>]*>/)[0];
            const line = L.text(id + '-answer');
            const precision = [1, 1, 1, 2, 2, 2, 3, 1, 1, 1, 1, 1, 1, 1, 2, 2, 2, 3, 2, 2, 1, 1, 1, 1, 2][n];
            close(number(line), y, 0.5 * 10 ** -precision + 1e-6, file + ' at ' + x);
            close(+attr(mark, 'cx'), 64 + 214 * (x - points[0][0]) / (points[2][0] - points[0][0]), 0.01, 'horizontal position');
            close(+attr(mark, 'cy'), 150 - 108 * (y - bottom) / (top - bottom), 0.015, 'vertical position');
            assert(picture.includes(line) && !/NaN|undefined|Infinity/.test(picture), 'graph and output must agree');
            assert.strictEqual(/data-mark="unit"[^>]*>([^<]+)</.exec(picture)?.[1], line.replace(/^[−\d.]+\s?/, ''), 'unit above the axis');
        }
    });
}
check('signed RoCoF', () => {
    const l = open(6);
    assert(l.html.includes('df/dt = −f') && l.html.includes('−0.125 and −0.25'));
    assert(l.html.includes('Initial fall rate') && number(l.text('sw-rocof')) > 0);
});
check('cold wire', () => {
    const l = open(16);
    l.set('sg-ice', 0);
    l.set('sg-tension', 20);
    l.set('sg-temp', -18);
    assert(l.text('sg-note').includes('−17.8 °C without ice or wind gives 25.7%') && !l.text('sg-note').includes('past the usual'), l.text('sg-note'));
});
check('test generator', () => {
    const l = open(19);
    assert(l.html.includes('4R') && l.html.includes('Markings only'));
    assert(!/through effectively 2|power a source can deliver is|without creating a fault path/.test(l.html));
});
check('emergency frequency', () => {
    const l = open(12);
    assert(l.html.includes('clock-minute average') && l.html.includes('steady-state frequency'));
});
check('source limits', () => {
    const l = open(19);
    assert(l.html.includes('fault path') && l.html.includes('protective earth'));
    assert(!l.html.includes('this location can deliver a transient'));
    assert(l.html.includes('Markings fit') && l.html.includes('if shorted'));
    assert(!/quenching it in under a millisecond|a glass fuse works fine/.test(l.html));
});
check('Texas station loading and the event log', () => {
    const l=open(21);
    for (const term of ['AEP Texas','SWEPCO','SCADA','RTU','regional planning','station battery','fault current','5 December 2025']) {
        assert(l.html.includes(term),'missing '+term);
    }
    for(const p of [6,24,36])for(const cos of [0.8,0.95,1]) {
        l.set('tx-load',p); l.set('tx-pf',cos);
        close(number(l.text('tx-mva')),p/cos,0.051,'MVA');
        close(number(l.text('tx-amps')),1000*p/(Math.sqrt(3)*12.47*cos),0.51,'total current');
        close(number(l.text('tx-share')),p/cos*100/60,0.051,'normal loading');
        close(number(l.text('tx-single')),p/cos*100/30,0.051,'outage loading');
        assert(l.text('tx-verdict').includes(p/cos>30?'exceeds':'within'));
        assert(!/NaN|undefined|Infinity/.test(l.inner('tx-n1')));
    }
    for(const [stage,device,flow] of [[0,'Closed','Serving'],[1,'Closed','Fault'],[2,'Open','Interrupted'],[3,'Open','Interrupted'],[4,'Open','Partly restored']]){
        l.set('tx-event',stage);
        assert.equal(l.text('tx-position'),device);
        assert.equal(l.text('tx-service'),flow);
        assert(l.inner('tx-replay').includes(flow));
    }
});
check('27-21 leads to the lesson on who decides', () => {
    const l=open(21);
    assert(l.html.includes('See <a href="#module-27/lesson-42">who decides on a new line</a>.')&&l.html.includes('<h3>Who acts when, from years to seconds?</h3>'));
    assert(!l.html.includes('id="tx-case"'),'the picture of the real line stands in two lessons');
});
check('27-42 the six steps and the one who acts', () => {
    const l=open(42),host=l.document.getElementById('line-steps'),[picture,say]=host.children[0].children;
    const text=l.html.replace(/<script>[\s\S]*/,'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
    const want=[['Utility',/proposes the line\.<.*which problem the line solves/],
        ['ERCOT',/compares the line with other solutions\. A project of \$200 million or more usually also needs a vote of ERCOT’s board\. ERCOT’s yes is called an endorsement\. It is not a permit\. ERCOT normally does not review a line that only feeds one new substation/],
        ['PUCT',/usually decides whether the line is needed and which route it takes\..*Some lines of up to five miles to a substation can do without this decision if the utility has bought all the land rights and every affected landowner agrees in writing/],
        ['Utility',/buys the land or the right to use it\. ERCOT does not own or build lines/],
        ['ERCOT',/may have to be switched off on purpose while the new line is connected.*ERCOT has to approve it first/],
        ['ERCOT',/Before the new line goes into service, the utility needs written approval from ERCOT/]];
    // Step 1 is open at first, and nothing above or in it answers the question of the opening.
    assert(!/permit|endorse|not yet/i.test(text.slice(0,text.indexOf('Decide first'))+say.innerHTML),'the opening gives its answer away');
    assert(/aria-pressed="true" aria-label="Step 1,/.test(picture.innerHTML)&&picture.innerHTML.includes('role="group"'));
    for(const i of [1,2,3,4,5,0]){
        const row={getAttribute:()=>String(i)};
        host._listeners.get('click').forEach(f=>f({type:'click',target:{closest:()=>row},preventDefault(){}}));
        const drawing=picture.innerHTML,on=[...drawing.matchAll(/data-step="(\d)" aria-pressed="true"/g)].map(m=>+m[1]);
        assert.deepStrictEqual(on,[i],'a tap on step '+(i+1));
        assert(want[i][1].test(say.innerHTML),'step '+(i+1)+' says '+say.innerHTML);
        const names=[...drawing.matchAll(/<text x="([\d.]+)"[^>]*>(Utility|ERCOT|PUCT)</g)].map(m=>[m[2],+m[1]]),column=Object.fromEntries(names);
        assert(names.length===3&&column.Utility<column.ERCOT&&column.ERCOT<column.PUCT,'three columns');
        const rows=[...drawing.matchAll(/<g role="button"[^>]*aria-label="Step (\d), (\w+): ([^"]*)"[^>]*>(.*?)<\/g>/g)];
        assert.deepStrictEqual(rows.map(m=>[+m[1],m[2]]),want.map(([who],k)=>[k+1,who]),'who acts');
        const dots=rows.map(m=>{const dot=/<circle\b[^>]*data-mark="step"[^>]*>/.exec(m[4])[0];assert(m[4].includes('>'+m[1]+'</text>')&&m[4].includes('>'+m[3]+'</text>'),'number and name of step '+m[1]);return [+attr(dot,'cx'),+attr(dot,'cy')];});
        dots.forEach(([x,y],k)=>assert(x===column[want[k][0]]&&(!k||y>dots[k-1][1]),'step '+(k+1)+' does not stand below '+want[k][0]));
        // The line goes from each step to the next one and bends only between their two rows.
        const ways=[...drawing.matchAll(/<path d="M ([^"]+)"[^>]*data-mark="way"/g)].map(m=>m[1].split(' L ').map(q=>q.split(' ').map(Number)));
        assert.equal(ways.length,5);
        ways.forEach((way,k)=>{const a=way[0],b=way[way.length-1];assert(a[0]===dots[k][0]&&b[0]===dots[k+1][0]&&a[1]>dots[k][1]&&b[1]<dots[k+1][1]&&way.every(([,y])=>y>=a[1]&&y<=b[1]),'the way from step '+(k+1));});
    }
    const changes=want.filter(([who],k)=>k&&who!==want[k-1][0]).length;
    assert(changes===4&&text.includes('The work changes hands four times.'),'the work changes hands '+changes+' times');
});
check('27-42 the real line in South Texas', () => {
    const l=open(42),steps=l.inner('tx-case'),months=['June 2023','September 2023','April 2024','December 2024','March 2025','May 2026'].map(d=>{assert(steps.includes('>'+d+'<'),d);const t=new Date('1 '+d+' UTC');return 12*t.getUTCFullYear()+t.getUTCMonth();});
    // The steps stand as far apart as their dates.
    const dots=[...steps.matchAll(/<circle\b[^>]*data-mark="step"[^>]*>/g)].map(m=>m[0]),ys=dots.map(d=>+attr(d,'cy'));
    assert.equal(ys.length,6);
    ys.forEach((y,i)=>close((y-ys[0])/(ys[5]-ys[0]),(months[i]-months[0])/(months[5]-months[0]),0.002,'date '+(i+1)));
    // Two steps had happened by the order of September 2023, and the caption says what the two colors mean.
    const color=dots.map(d=>attr(d,'fill'));
    assert(color[0]===color[1]&&color.slice(2).every(x=>x===color[2])&&color[0]!==color[2],'colors of the steps');
    assert(/Dates for the line from Frontera to Del Sol, with the step numbers of the first figure\. The gray part was done when the commission signed its order in September 2023\. The yellow part shows the plan at that time/.test(l.html));
    // Docket 55001: filed on 2 June 2023, signed on 28 September 2023. Section 37.057 of the Utilities Code allows 180 days.
    const took=(Date.UTC(2023,8,28)-Date.UTC(2023,5,2))/864e5,said=/has (\d+) days to decide\. Here it took (\d+)\./.exec(l.html).slice(1).map(Number);
    assert.deepStrictEqual(said,[180,took]);
    // Two dates name the step of the figure above them.
    const named=[...steps.matchAll(/>([a-z ]+) \(step (\d)\)</g)].map(m=>[m[1],+m[2]]),who=[...l.html.matchAll(/^        \['(?:Utility|ERCOT|PUCT)','([^']*)'/gm)].map(m=>m[1]);
    assert.deepStrictEqual(named,[['route approved',1+who.indexOf('decides need and route')],['land acquired',1+who.indexOf('buys land, builds')]],'steps named in the real line');
    assert(l.html.includes('ERCOT had recommended it (step '+(1+who.indexOf('studies the need'))+')'));
    assert(/offered 24 routes/.test(l.html)&&/It is 36\.06 miles long/.test(l.html));
});
check('27-42 the calendar of an outage', () => {
    const l=open(42);
    // ERCOT's Protocols, 3.1.5.3, edition of December 2026: notice from and to, longest outage, latest answer. Days are calendar days (section 1.7).
    const RULES=[[3,3,7,2],[4,8,7,3],[9,45,90,4],[46,90,180,30],[91,Infinity,Infinity,75]];
    const table=l.html.slice(l.html.indexOf('The limits in a table')),rows=[...table.slice(0,table.indexOf('</table>')).matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(m=>m.slice(1).map(s=>(s.match(/\d+/g)||[]).map(Number)));
    assert.deepStrictEqual(rows,[[[3],[7],[2]],[[4,8],[7],[3]],[[9,45],[90],[4]],[[46,90],[180],[30]],[[90],[180],[75]]],'table of the limits');
    const row=notice=>RULES.find(r=>notice>=r[0]&&notice<=r[1]),needed=length=>{let n=3;while(row(n)[2]<length)n++;return n;};
    const say=n=>n+(n===1?' day':' days');
    const [a,b]=['outage-length','outage-notice'].map(id=>{const tag=new RegExp('<input type="range" id="'+id+'"[^>]*>').exec(l.html)[0];return ['min','max','value'].map(k=>+attr(tag,k));});
    assert.deepStrictEqual([a,b],[[1,200,5],[3,91,5]]);
    // The page opens with values that the calendar would give itself.
    const opening=l.html.slice(l.html.indexOf('id="outage-result">')+19);
    assert.equal(opening.slice(0,opening.indexOf('<')),l.text('outage-result'));
    let grid='',late=0,settings=0;
    for(let notice=b[0];notice<=b[1];notice++){
        l.set('outage-notice',notice);
        for(let length=a[0];length<=a[1];length++){
            l.seen.clear();l.set('outage-length',length);settings++;
            const drawing=l.inner('outage-calendar'),ok=row(notice)[2]>=length,least=needed(length),what=length+' days, asked '+notice+' days before';
            const start=+attr(/<line\b[^>]*data-mark="start"[^>]*>/.exec(drawing)[0],'x1'),boxes=[...drawing.matchAll(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)"[^>]*?fill="([^"]+)"[^>]*data-mark="(\w+)"/g)];
            assert.equal(boxes.length,294,what);
            // One box is one day and one column is one week. The first day of the outage is the top box to the right of the white line.
            const top=Math.min(...boxes.slice(0,7).map(m=>+m[2])),step=+boxes[1][2]-boxes[0][2],days={};
            for(const m of boxes)if(m[5]!=='day')(days[m[5]]=days[m[5]]||[]).push(7*Math.round((+m[1]+m[3]/2-start)/step-.5)+Math.round((m[2]-top)/step));
            assert.deepStrictEqual(days.request,[-notice],what);
            assert.deepStrictEqual(days.answer,ok?[-row(notice)[3]]:undefined,what+': the answer');
            assert.deepStrictEqual(days.limit,ok?undefined:[-least],what+': the last day to ask');
            assert(days.outage.length===length&&days.outage.every((d,i)=>d===i),what+': the outage');
            assert(boxes.filter(m=>m[5]==='outage').every(m=>(m[4]!=='none')===ok),what+': a rejected outage is not filled');
            const at=boxes.map(m=>m[1]+' '+m[2]).join();if(!grid)grid=at;assert.equal(at,grid,'the scale of the calendar moves');
            assert.equal(l.text('outage-result'),(ok?'In time. ':'Too late. ')+'An outage of '+say(length)+' needs at least '+least+' days of notice.',what);
            for(const words of ok?['You ask '+notice+' days before the start.','ERCOT answers at least '+row(notice)[3]+' days before.','The outage lasts '+say(length)+'.']:['You ask '+notice+' days before the start.','Last day to ask: '+least+' days before the start.','The outage would last '+say(length)+'.'])
                assert(drawing.includes('>'+words+'<'),what+': '+words);
            if(!ok)late++;
        }
    }
    assert(settings===200*89&&late>0&&late<settings,'settings of the calendar');
    // The numbers in the text come from the same rules.
    assert(l.html.includes('The calendar opens with an outage of 5 days and 5 days of notice. That is in time.')&&row(5)[2]>=5&&row(5)[2]<60);
    const short=needed(60)-1;
    assert(l.html.includes('Now ask only '+short+' days before the start. How long may the outage be? Move the first slider until the request is in time.')&&l.html.includes('<p>'+row(short)[2]+' days at most. With one more day of notice, it may last up to '+row(short+1)[2]+' days.'),'the question on 8 days of notice');
    // The drawing does not print this answer while the outage still has the 60 days from the paragraph above.
    const print=(length,notice)=>{l.set('outage-notice',notice);l.set('outage-length',length);return (l.inner('outage-calendar')+' '+l.text('outage-result')).replace(/<[^>]+>/g,' ');};
    const printed=print(60,short);
    assert(printed.includes('Too late.')&&!new RegExp('\\b('+row(short)[2]+'|'+row(short+1)[2]+') days').test(printed),'the calendar prints the answer to the question below it');
    // The second question asks for the difference between two settings. Neither of them prints it, whether the outage has 60 days or the 7 from the first answer.
    const later=row(46)[3]-row(45)[3];
    assert(l.html.includes('Now ask 46 days before the start, and then only 45 days before. How many days later may the answer come?')&&l.html.includes('<p>'+later+' days. With 46 days of notice, ERCOT has to answer at least '+row(46)[3]+' days before the start. With 45 days of notice, '+row(45)[3]+' days before the start is enough.'),'the question on 46 days of notice');
    for(const length of [60,row(short)[2]])for(const notice of [46,45]){const shown=print(length,notice);assert(shown.includes('ERCOT answers at least '+row(notice)[3]+' days before.')&&!new RegExp('\\b'+later+'\\b').test(shown),'the calendar prints the answer to its second question');}
    const said=/an outage of (\d+) days needs at least (\d+) days of notice, and one of (\d+) days needs at least (\d+)/.exec(l.html).slice(1).map(Number);
    assert.deepStrictEqual([said[1],said[3]],[needed(said[0]),needed(said[2])],'notice in the interview answer');
    assert(/ERCOT may reject a request, for example to protect the grid when another line is already out/.test(l.html)&&/All days are calendar days\. ERCOT can allow a longer outage\. Urgent repairs and some simple outages need less notice/.test(l.html));
    const typed=[...l.html.matchAll(/expected:(\d+)/g)].map(m=>+m[1]);
    assert.deepStrictEqual(typed,[needed(10),75-row(75)[3],154+27+46],'answers of the practice questions');
});
check('TPL-001-5.1 parallel circuits and event sequence', () => {
    const l = open(5);
    for (let i = 0; i <= 7; i++) assert(l.html.includes('<strong>P' + i + '</strong>'));
    assert(l.html.includes('tpl-001-5.1.pdf#page=21') && l.html.includes('Draft 4'));
    for (const mw of [300, 450, 600, 750, 900]) for (const cut of [0, 60, 120, 180, 240]) {
        l.set('tpl-flow', mw);
        l.set('tpl-shift', cut);
        const svg = l.inner('tpl-cases');
        assert(!/NaN|undefined|Infinity/.test(svg));
        assert.strictEqual(number(l.text('tpl-flow-val')), mw);
        assert.strictEqual(number(l.text('tpl-shift-val')), cut);
        for (const [event, powers] of Object.entries({
            P0: [0.4*mw, 0.4*mw, 0.2*mw], P1: [0, 2*mw/3, mw/3],
            P6: [0, 0, mw-cut], P7: [0, 0, mw]
        })) {
            const image = svg.match(new RegExp('<svg [^>]*aria-label="' + event + '[^>]*>[\\s\\S]*?</svg>'))[0];
            for (let i = 0; i < 3; i++) {
                const id = event + '-' + 'ABC'[i];
                const bar = image.match(new RegExp('<rect [^>]*data-mark="' + id + '"[^>]*>'));
                if (!powers[i]) { assert(!bar); continue; }
                const x = [0.1, 0.1, 0.2][i];
                // Independent phasor-current calculation at the sending end, 1 pu voltage.
                const angle = Math.asin(powers[i]*x/1000);
                const mva = 1000*Math.hypot(Math.cos(angle)-1, Math.sin(angle))/x;
                close(+attr(bar[0], 'width'), 272*mva/1000, 0.006, id);
                assert(image.includes(powers[i].toFixed(1)+' MW') && image.includes(mva.toFixed(1)+' MVA'));
                assert.strictEqual(attr(bar[0], 'fill'), mva > 500 ? '#fb7185' : '#6ee7ff');
            }
        }
        assert(l.text('tpl-result').includes((mw-cut)+' MW'));
    }
});
check('planning, protection and signed telemetry', () => {
    const plan=open(22),relay=open(23),station=open(24);
    const amps=[...plan.html.matchAll(/<div class="v">([\d,]+) A<\/div>/g)].map(m=>number(m[1]));
    assert(plan.html.includes('The model says '+amps[0].toLocaleString('en-US')+' A for this line')&&plan.html.includes('The CT limits the line to '+Math.min(...amps)+' A'),'the question on the rating uses the values of the example');
    // A new current transformer raises the line only to the next lowest part.
    const oldCt=Math.min(...amps),newCt=number(/A new CT for ([\d,]+) A replaces/.exec(plan.html)[1]),after=Math.min(newCt,...amps.filter(a=>a!==oldCt));
    assert(newCt>oldCt&&plan.html.includes('It is '+after+' A, because the far-end switch now has the lowest rating. The new CT adds only '+(after-oldCt)+' A, although the conductor can carry '+amps[0].toLocaleString('en-US')+' A'),'the next limit after the new CT');
    assert(/FAC-008-5, part 8\.2, the owner has 30 calendar days/.test(plan.html),'the time for the next limit');
    assert(plan.html.includes('If the ratio of the new CT is different, the protection team has to change the relay settings too.'),'a new ratio needs new relay settings');
    for(let mw=120; mw<=220; mw++){
        plan.set('predict-22-x',mw);
        const i=number(plan.text('predict-22-answer'));
        close((Math.sqrt(3)*131.1*i/1000)**2,mw**2+3600,6,'P and Q at receiving end');
        const note=plan.text('std-22-note');
        assert(note.startsWith(i>800?'Above':i>700?'Within 800':'Within both'));
    }
    for(let tenths=70;tenths<=130;tenths++){
        relay.set('predict-23-x',tenths/10);
        const deviation=Math.abs(tenths-100);
        assert.strictEqual(number(relay.text('predict-23-answer')),deviation);
        assert.strictEqual(relay.text('std-23-note').includes('Study triggered'),deviation>=15);
    }
    for(let ma=4;ma<=20;ma+=.5){
        station.set('predict-24-x',ma);
        const mw=number(station.text('predict-24-answer'));
        close((mw+100)/200,(ma-4)/16,1e-8,'signed fraction of range');
        const line=station.text('std-24-note').replace(/\u00a0/g,' '), said=/^([\d.]+) V at the receiver\. Correct range: (−?[\d.]+) MW\. Range of 0 to \+100 MW: ([\d.]+) MW\. Error: ([\d.]+) MW\.$/.exec(line);
        assert(said,'27-24 at '+ma+' mA: '+line);
        assert.deepStrictEqual(said.slice(1).map(number),[ma/4,mw,(mw+100)/2,(100-mw)/2],'27-24 at '+ma+' mA');
    }
});
if (failures.length) {
    console.error(failures.join('\n'));
    process.exitCode = 1;
} else console.log('Module 27: 25 self-paced predictions, 75 plotted cases, 195 standards scenarios, 25 contingency settings, station loading, event sequence, chart disposal and scope checks passed.');

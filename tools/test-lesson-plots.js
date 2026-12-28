'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = name => fs.readFileSync(path.join(__dirname, '..', name), 'utf8');
const kit = require('../assets/lesson-plots');
const inventory = require('./fixtures/reviewed-canvases.json');
const exempt = new Set(['11-15-tl-hist', '30-5-cb-bar']);
const keys = inventory.map(file => {
    const [, m, l, id] = file.match(/module-(\d+)\/lesson-(\d+).html#(.+)/);
    return [+m, +l, id].join('-');
}).filter(k => !exempt.has(k));
assert.deepEqual(Object.keys(kit.titles).sort(), keys.sort(), 'Give each canvas an explicit layout');
for (const file of ['index.html', 'tools/build-standalone.js']) {
    const src = read(file);
    assert(src.includes('assets/lesson-plots.js') && src.indexOf('assets/figure-quality.js') < src.indexOf('assets/lesson-plots.js'));
}
assert(read('assets/figure-quality.js').includes('LessonPlots'));
assert(read('assets/ad-framework.js').includes('scopeSamples'));
const wave = kit.scopeRange;
assert.equal(wave(1, .25), 1);
assert.equal(wave(1, 5), 5);
assert.equal(wave(0, 0) > 0, true);
console.log(keys.length+' lesson plot layouts, reference range and both build paths checked.');

// Optional browser regression. Mask lettering and compare the pixels of the
// traces themselves. A readout-only change cannot satisfy these assertions.
// --names runs only the search for lines without a name, --numbers only the search for numbers on an axis line.
if (process.argv.includes('--browser')) verifyTraces().then(verifyNames).then(verifyNumbers).catch(e=>{console.error(e);process.exitCode=1;});
else if (process.argv.includes('--numbers')) verifyNumbers().catch(e=>{console.error(e);process.exitCode=1;});
else if (process.argv.includes('--names')) verifyNames().catch(e=>{console.error(e);process.exitCode=1;});
// Every dashed line, and every curve where a plot has several, needs an entry of its color in the key.
// Two lines of one color count as named when one of them is, so new plots still need a look.
async function verifyNames() {
    // Lines with a reason to have no entry of their color.
    const NAMED_ELSEWHERE={
        'the grid is dashed, or one long path':['5-6 miller-canvas: a curve in #b6c8de','12-10 filter-atten-canvas: a dashed line in #b6c8de','14-7 filt-canvas: a dashed line in #b6c8de'],
        'each panel has one curve and its own caption':['3-3 pm-canvas: a curve in rgba(117,242,196,1)','3-3 pm-canvas: a curve in rgba(148,226,242,1)',
            '9-5 schmitt-canvas: a curve in rgba(148,226,242,1)','9-5 schmitt-canvas: a curve in rgba(117,242,196,1)'],
        'it lies on the zero line of the axis':['2-6 log-canvas: a dashed line in #b6c8de','5-7 crossover-canvas: a dashed line in #b6c8de'],
        'a word stands at the line':['5-15 ft-canvas: a dashed line in rgba(242,151,164,1)',
            '9-5 schmitt-canvas: a dashed line in rgba(117,242,196,1)','9-5 schmitt-canvas: a dashed line in rgba(242,151,164,1)',
            '14-2 fb-canvas: a dashed line in rgba(242,202,100,1)'],
        'the scale belongs to bars or to a plane, and the words around it say so':['2-16 nb-canvas: numbers under the plot, but no name for them','3-10 zero-effect-canvas: numbers under the plot, but no name for them','3-10 root-locus-canvas: numbers under the plot, but no name for them'],
        'a card lists the points from left to right':['#b6c8de','rgba(148,242,152,1)','rgba(242,175,76,1)','rgba(223,113,242,1)'].map(c=>'1-16 cost-perf-canvas: a dot in '+c),
        'the letter Q stands at the dot':['5-5 loadline-canvas: a dot in rgba(117,242,196,1)'],
        'two dashed lines with a name meet in the dot':['5-36 th-canvas: a dot in #e4edf8'],
        'a sentence below the plot names the dashed curve':['6-8 cs-canvas: a redrawn curve in #8fa5be'],
        'numbers stand at the ends of the curves':['12-3 mosfet-iv-canvas: a curve in rgba(76,200,242,1)'],
        'an entry in white explains dashed against solid':['10-2 cap-derating-canvas: a dashed line in #b6c8de','27-11 elcc-canvas: a dashed line in rgba(117,242,196,1)',
            '27-11 elcc-canvas: a dashed line in rgba(242,202,100,1)','27-11 elcc-canvas: a dashed line in rgba(148,226,242,1)']
    };
    const allowed=new Set(Object.values(NAMED_ELSEWHERE).flat()), needed=new Set(), loose=[], root=path.resolve(__dirname,'..');
    const keyed='const named=rows.filter(item=>item.t);', drawn='const drawn=new Set(paths.filter(p=>!p.legend).map(p=>color(p.style,true)));';
    const source=read('assets/lesson-plots.js');
    const axis="axisTitle(down,'↑','Vertical',l=>ox+l.x*sx);", curves='function series(height,list) {';
    for(const line of [keyed,drawn,axis,curves]) assert.equal(source.split(line).length,2,'The search for names no longer finds: '+line);
    const watched=source.replace(keyed,()=>keyed+'(window.keyRows??={})[key]=[...(window.keyRows[key]||[]),...named.filter(barred).map(i=>i.c)];window.lastRow=named.filter(barred);if(named.some(i=>/^dots?:/i.test(i.t)))window.keyRows[key].push("dots");')
        // At least three numbers beside the left edge or under the plot make a scale. A dot is a small filled circle.
        .replace(axis,()=>axis+"(window.plain??=[]).push([key,!down.length&&ticks.filter(l=>l.x<x+dw*.18&&l.align==='right').length>2?'numbers on the left, but no name for them':'',!along.length&&ticks.filter(l=>l.y>y+dh*.85&&l.align!=='right').length>2?'numbers under the plot, but no name for them':'',...paths.filter(p=>p.dot&&p.filled&&!p.legend&&p.dot[0]>=x&&p.dot[0]<=x+dw).map(p=>'a dot in '+color(p.style,true))]);")
        .replace(curves,()=>curves+"{const has=new Set(list.map(v=>v.c));(window.plain??=[]).push([key,...(window.lastRow||[]).filter(v=>!has.has(v.c)).map(v=>'a colored entry without a curve: '+v.t.replace(/[\\d.,]+/g,'#')),...(has.size>1?[...has].map(c=>'a redrawn curve in '+c):[])]);window.lastRow=[];}")
        .replace(drawn,()=>drawn+'(window.lines??={})[key]=[...(window.lines[key]||[]),...paths.filter(p=>!p.legend&&!p.filled).map(p=>[color(p.style,true),p.count,p.dash.length])];');
    const { chromium } = require('playwright');
    const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL}), plots=new Set(); let looks=0;
    try {
        const page=await browser.newPage({serviceWorkers:'block',viewport:{width:1280,height:950}});
        await page.route('**/*',r=>{
            const url=new URL(r.request().url()), file=path.resolve(root,'.'+url.pathname);
            if(url.origin!=='http://localhost'||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
            return file.endsWith('lesson-plots.js') ? r.fulfill({contentType:'text/javascript',body:watched}) : r.fulfill({path:file});
        });
        for(const lesson of new Set(keys.map(k=>k.split('-').slice(0,2).join('-')))) {
            const [m,l]=lesson.split('-');
            await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
            await page.reload({waitUntil:'domcontentloaded'});
            await page.waitForSelector('.lesson-content[data-module="'+m+'"][data-lesson="'+l+'"]');
            await page.evaluate(()=>{document.querySelectorAll('details').forEach(d=>d.open=true);window.dispatchEvent(new Event('resize'));});
            await page.waitForTimeout(450);
            // The start, then each slider at its ends and each choice of a menu.
            const states=await page.evaluate(async()=>{
                const out=[], pause=()=>new Promise(r=>setTimeout(r,30));
                const take=state=>{out.push({state,lines:window.lines||{},rows:window.keyRows||{},plain:window.plain||[]});window.lines={};window.keyRows={};window.plain=[];};
                const fire=c=>{for(const t of ['input','change'])c.dispatchEvent(new Event(t,{bubbles:true}));};
                take('at the start');
                for(const c of document.querySelectorAll('.lesson-content input[type="range"],.lesson-content select')) {
                    const home=c.value;
                    for(const v of c.options?[...c.options].map(o=>o.value):[c.min,c.max]) {c.value=v;fire(c);await pause();take(c.id+' at '+v);}
                    c.value=home;fire(c);await pause();take(c.id+' back at '+home);
                }
                return out;
            });
            for(const seen of states) for(const [key,...found] of seen.plain) {
                const where=key.replace(/^(\d+-\d+)-/,'$1 '), named=new Set(seen.rows[key]||[]);
                for(const what of new Set(found.filter(Boolean))) {
                    if(what.startsWith('a dot in ')&&(named.has(what.slice(9))||named.has('dots'))) continue;
                    if(what.startsWith('a redrawn curve in ')&&named.has(what.slice(19))) continue;
                    const line=where+': '+what;
                    if(allowed.has(line)) needed.add(line); else if(!loose.some(l=>l.startsWith(line+', '))) loose.push(line+', '+seen.state);
                }
            }
            for(const seen of states) for(const [key,all] of Object.entries(seen.lines)) {
                plots.add(key);looks++;
                const where=key.replace(/^(\d+-\d+)-/,'$1 '), named=new Set(seen.rows[key]||[]);
                const dashed=new Set(all.filter(p=>p[2]).map(p=>p[0])), curves=new Set(all.filter(p=>p[1]>8&&!p[2]).map(p=>p[0]));
                const missing=[...[...dashed].map(c=>'a dashed line in '+c+'|'+c),...(curves.size>1?[...curves].map(c=>'a curve in '+c+'|'+c):[])].filter(t=>!named.has(t.split('|')[1])).map(t=>t.split('|')[0]);
                for(const line of missing.map(t=>where+': '+t)) {if(allowed.has(line))needed.add(line); else if(!loose.some(l=>l.startsWith(line+', ')))loose.push(line+', '+seen.state);}
            }
        }
    } finally {await browser.close();}
    assert.deepEqual(loose,[],'Lines without a name in the key');
    assert.deepEqual([...allowed].filter(w=>!needed.has(w)),[],'Listed as named elsewhere, but this line has its name or is gone');
    assert(plots.size>170&&looks>1500,'Only '+plots.size+' plots were read, '+looks+' times');
    console.log('Lines and curves of '+plots.size+' plots have their names in '+looks+' looks.');
}
// The page paints a dark box under each number of a chart, after the plot. Where that box lies on an upright line, usually the axis,
// the line gets a gap. Just before the box is painted, the pixels below it still show the line.
async function verifyNumbers() {
    const BESIDE_A_BAR=['5-4 ml-canvas: 733 pF'], met=new Set(), cut=[], root=path.resolve(__dirname,'..');
    const { chromium } = require('playwright');
    const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL}); let numbers=0;
    try {
        const page=await browser.newPage({serviceWorkers:'block'});
        await page.route('**/*',r=>{
            const url=new URL(r.request().url()), file=path.resolve(root,'.'+url.pathname);
            if(url.origin!=='http://localhost'||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
            return r.fulfill({path:file});
        });
        await page.addInitScript(()=>{
            window.cutBy=[];window.numberBoxes=0;let last=false;
            const C=CanvasRenderingContext2D.prototype, rect=C.fillRect, words=C.fillText, where=C.getTransform, look=C.getImageData;
            C.fillRect=function(x,y,w,h) {
                if(/rgba\(10, 18, 28, 0\.88/.test(this.fillStyle)&&Math.abs(h-14)<0.01) {
                    window.numberBoxes++;last=false;
                    const t=where.call(this), a=t.transformPoint({x,y:y-3}), b=t.transformPoint({x:x+w,y:y+h+3});
                    const X=Math.max(0,Math.floor(a.x)), Y=Math.max(0,Math.floor(a.y)), wide=Math.ceil(b.x)-X, high=Math.ceil(b.y)-Y;
                    if(wide>0&&high>0) {
                        const d=look.call(this,X,Y,wide,high).data;
                        for(let c=0;c<wide&&!last;c++) {
                            let on=0;
                            for(let r=0;r<high;r++) {const i=4*(r*wide+c);if(d[i+3]>100&&Math.max(d[i],d[i+1],d[i+2])>105)on++;}
                            last=on>=high*0.95;
                        }
                    }
                }
                return rect.call(this,x,y,w,h);
            };
            C.fillText=function(s,...rest) {if(last){window.cutBy.push([this.canvas.id,String(s)]);last=false;}return words.call(this,s,...rest);};
        });
        for(const width of [1280,390]) for(const lesson of new Set(keys.map(k=>k.split('-').slice(0,2).join('-')))) {
            const [m,l]=lesson.split('-');
            await page.setViewportSize({width,height:950});
            await page.goto('about:blank');
            await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
            await page.waitForSelector('.lesson-content[data-module="'+m+'"][data-lesson="'+l+'"]');
            const [found,count]=await page.evaluate(async()=>{
                const rest=ms=>new Promise(r=>setTimeout(r,ms));
                document.querySelectorAll('details').forEach(d=>d.open=true);await rest(300);
                for(const c of document.querySelectorAll('.lesson-content canvas')) {c.scrollIntoView({block:'center'});await rest(150);}
                await rest(200);return [window.cutBy,window.numberBoxes];
            });
            numbers+=count;
            for(const [id,s] of found) {const line=lesson+' '+id+': '+s;if(BESIDE_A_BAR.includes(line))met.add(line);else if(!cut.includes(line+' at '+width))cut.push(line+' at '+width);}
        }
    } finally {await browser.close();}
    assert.deepEqual(cut,[],'Numbers whose background cuts an upright line');
    assert.deepEqual(BESIDE_A_BAR.filter(w=>!met.has(w)),[],'Listed as beside a bar, but nothing stands there');
    assert(numbers>3000,'Only '+numbers+' numbers were looked at');
    console.log(numbers+' numbers beside and below the plots leave the axis lines whole.');
}
async function verifyTraces() {
    const { chromium } = require('playwright');
    const browser = await chromium.launch({channel:process.env.BROWSER_CHANNEL});
    const cases = [
        [2,16,'nb-canvas','nb-bw','nb-poles'],
        [11,1,'gbw-canvas','gbw-margin'],
        [14,12,'dis-canvas','dis-v0'],
        [16,3,'pre-canvas','pre-gain'],
        [27,0,'pf-canvas','pf-p','pf-v'],
        [28,5,'pa-canvas','pa-ta','pa-n','pa-degen','pa-cdom'],
        [28,6,'cd-canvas','cd-p','cd-rl','cd-rds','cd-dt'],
        [28,7,'hp-canvas','hp-zout','hp-swing'],
        [29,3,'im-canvas','im-len'],
        [1,2,'oa-canvas','oa-vin','oa-freq'],
        [1,3,'int-canvas','int-vin','int-freq'],
        [1,3,'wavegen-canvas','wg-vsat','wg-ratio'],
        [1,4,'sr-canvas','sr-rate','sr-vpk','sr-freq'],
        [5,2,'ds-canvas','ds-ic','ds-amp'],
        [5,15,'bode-canvas','ce-bypass','cin-coupling','rs-bode'],
        [5,23,'ef-zout','ef-beta'],
        [5,24,'wb-bode','wb-rc','wb-cl','wb-peaking'],
        [5,26,'hc-ft-curve','hc-ic','hc-beta-peak','hc-ic-peak'],
        [5,27,'spice-params-canvas','sp-ic'],
        [5,6,'ce-canvas','ce-vin','ce-freq','ce-gain'],
        [5,11,'dp-canvas','dp-itail','dp-rc'],
        [5,35,'transient-canvas','pulse-dur','duty-cycle'],
        [6,8,'cs-canvas','cs-vdd','cs-id','cs-k','cs-rd'],
        [7,1,'classa-canvas','classa-vcc','classa-ibias','classa-swing'],
        [12,4,'spi-timing-canvas','spi-freq-slider'],
        [9,5,'schmitt-canvas'],
        [12,12,'mos-canvas','mos-qg','mos-ig','mos-vgs','mos-fsw'],
        [12,13,'opamp-canvas','opamp-cload','opamp-gbw','opamp-gain','opamp-riso'],
        [14,4,'boost-canvas','boost-fsw','boost-iout','boost-ripple'],
        [14,6,'fb-canvas','fb-fsw','fb-pout','fb-vin','fb-vout'],
        [16,1,'audio-canvas','audio-gain','audio-fc-low','audio-fc-high'],
        [16,4,'pwd-canvas','pwd-freq','pwd-fsw','pwd-mod'],
        [17,2,'adc-canvas','adc-freq','adc-bits','adc-vref'],
        [17,3,'sh-canvas','sh-ron','sh-chold'],
        [17,4,'sd-canvas','sd-osr','sd-order','sd-bw'],
        [19,11,'gd-canvas','gd-rg','gd-qg','gd-idrv','gd-vdrv'],
        [27,0,'ac-canvas','ac-v','ac-i','ac-phi'],
        [28,2,'cl-canvas','cl-vcc','cl-rl','cl-drive']
    ];
    // The words a plot gives for its axes, on a desktop and on a phone. A caption or the name of a trace is no axis.
    const both=words=>[words,words], miller=['↑ Gain (dB)','→ f (log)'], hz='→ frequency (Hz)';
    const axes={
        '1-4 miller-canvas':[miller,[...miller,...miller]], '3-3 pm-canvas':[['↑ Loop gain |T| (dB)','↑ Step response ÷ final value',hz,'→ time (0 to 3.2 µs)'],['↑ Loop gain |T| (dB)',hz,'↑ Step response ÷ final value','→ time (0 to 3.2 µs)']], '1-8 bode-canvas':both(['↑ Top: loop gain (dB)','↑ Bottom: loop phase (degrees)','→ Frequency']),
        '5-1 em-canvas':both(['↑ IC (mA)','→ VBE (V)']), '5-5 loadline-canvas':both(['↑ IC (mA)','→ VCE (V)']), '5-30 gm-comparison-canvas':both(['↑ gm (mS)','→ Current (mA)']),
        '6-3 cs-canvas':both(['↑ Drain current ID','→ Threshold voltage of the part you got (V)']), '9-5 schmitt-canvas':both(['↑ Input (V)','↑ Output (V)','→ Time (s)']), '27-5 pa-canvas':both(['↑ P (pu)','→ Rotor angle δ (degrees)']),
        '3-10 damping-lines-canvas':both([]), '5-13 am-canvas':both(['↑ Voltage at the output']), '12-2 gbw-canvas':both(['↑ Gain','→ Frequency (Hz)']), '14-8 ss-canvas':both(['↑ Output voltage','→ Time, 0 to 20.0 ms','↑ Charging current','→ Time, 0 to 20.0 ms']), '27-14 mad-canvas':both([]),
        '3-4 margins-canvas':both(['↑ Top: loop gain','↑ Bottom: phase','→ Frequency (Hz)']), '5-35 runaway-canvas':both(['↑ Heat (W)','→ Junction temperature (°C)']), '6-1 iv-family-canvas':both(['↑ ID (mA)','→ VDS (V)']),
        '6-12 qg-curve-canvas':both(['↑ VGS (V)','→ Gate charge (nC)']), '9-3 xtal-canvas':both(['↑ Reactance (kΩ)','→ Frequency above series resonance (kHz)']), '9-4 555-canvas':both(['↑ Voltage (% of VCC)','→ Time (ms)']),
        '14-10 seq-canvas':both(['↑ Voltage','→ Time (ms)']), '10-1 alias-canvas':both(['↑ Amplitude (V)','→ Time (ms)']), '10-1 gnd-canvas':both(['↑ Voltage (V)','→ Time (ns)']), '10-2 tempco-canvas':both(['↑ Change in resistance (%)','→ Temperature (°C)']),
        '11-1 gbw-canvas':both(['↑ Gain (dB)','→ Frequency (Hz)']), '14-9 cl-canvas':both(['↑ Output Current (A)','→ Output Voltage (V)']), '16-1 audio-canvas':both(['↑ Gain (dB)','→ Frequency (Hz)']),
        '17-4 sd-canvas':both(['↑ Gain for the quantization noise (dB)','→ Frequency (Hz)']), '4-2 rc-canvas':both(['↑ Voltage','→ Time (ms)']),
        '4-1 pn-canvas':[['↑ Diode current','→ VD (V)'],['↑ Diode current','→ VD (V)','↑ Diode current','→ VD (V)']], '5-4 ml-canvas':both(['↑ Gain','→ frequency (Hz)']), '6-1 mos-canvas':both(['↑ ID (mA)','→ VGS (V)']),
        '2-9 v2i-canvas':[['↑ Output current (mA)','→ Input voltage (V)','→ Voltage across the transmitter (V)'],['↑ Output current (mA)','→ Input voltage (V)','↑ Output current (mA)','→ Voltage across the transmitter (V)']],
        '5-2 ds-canvas':[['↑ Collector current ÷ IC','→ Change of VBE (mV)','→ Angle of the input wave (°)','↑ Collector current (mA)','→ Angle of the input wave (°)'],
            ['↑ Collector current ÷ IC','→ Change of VBE (mV)','↑ Collector current ÷ IC','→ Angle of the input wave (°)','↑ Collector current (mA)','→ Angle of the input wave (°)']],
        '5-36 bt-canvas':both(['↑ Dissipation (W)','→ Current gain β, from its guaranteed minimum up']), '5-36 th-canvas':both(['↑ Highest allowed power','→ Ambient temperature (°C)']),
        '2-10 win-canvas':both(['↑ Output voltage','→ Input voltage (V)']), '2-13 mult-canvas':both(['↑ Vout (V)','→ Vx (V)']),
        '5-3 hf-bode':both(['↑ Gain','→ Frequency (Hz)']), '5-13 al-canvas':both(['↑ Voltage gain','→ supply voltage']), '5-15 gbw-canvas':both(['↑ Voltage gain','→ Bandwidth (Hz)']), '12-4 i2c-risetime-canvas':both(['↑ Rise Time (ns)','→ Pull-up Resistance (kΩ)'])
    };
    // Sentences that a narrow chart paints in two rows, and totals that stand too close together for a row of numbers.
    const whole={
        '27-5 pa-canvas':['unstable if held here','operating point'], '27-12 uri-canvas':['The other yellow dots, left to right: 2,000, 5,000, 8,500 and 10,500 MW shed in total','First yellow dot: EEA3, 1,000 MW shed','Red dot: lowest point, 59.302 Hz'],
        // Straight gray lines. Without the word at the start their entry would stand among the notes.
        '2-3 step-canvas':['Dashed: input step'], '5-4 ml-canvas':['Dashed gray: no capacitance'], '5-10 cc-canvas':['Dashed gray: one device alone, ro'], '5-12 cmp-canvas':['Dashed, level: ideal, the same current at every voltage'],
        '6-3 cs-canvas':['Dashed: 1 mA design target'], '6-4 sf-canvas':['Dashed gray: a gain of 1'], '6-6 sq-canvas':['Dashed, left: 2n·VT','Dashed, right: Vc'], '14-8 ss-canvas':['Dashed: without soft start'],
        '27-2 tl-canvas':['Dashed gray: 1 × SIL'],
        // Names from the list lineNames, one line and two lines of a color, and a plot that a phone shows in two parts.
        '3-3 pm-canvas':['Dashed gray: final value'], '3-6 miller-bode-canvas':['Dashed red, upright: a pole','Dashed red, level: −180°, the phase margin is measured from here'],
        '5-2 ds-canvas':['Dashed gray: the bias current','Dot: the bias point','Dashed green: true current at a bias of 1 mA'], '5-5 loadline-canvas':['Light blue curve: the base current you chose','Gray curves: 0.5, 1.5 and 2 times that current'],
        '5-1 beta-ic-canvas':['β of an example transistor'], '5-5 beta-sensitivity-canvas':['Voltage divider, stiff'], '6-1 mos-canvas':['ID = K(VGS − Vth)², and 0 below Vth'], '5-15 bode-canvas':['Dashed yellow: 3 dB below the top','Dashed blue: fL','Dashed red: fH'], '4-1 pn-canvas':['Yellow dot: the current you chose'], '5-6 loadline-canvas':['Light blue curve: the base current at Q','Gray curves: 0.5, 1.5 and 2 times that current, as far as they fit'],
        '2-10 win-canvas':['Green area: the window','Orange bands: hysteresis','Blue dot: your input voltage'], '2-13 mult-canvas':['Vout = Vx × Vy ÷ 10, with Vy = 3.0 V','Blue dot: your Vx'],
        '3-3 bd-canvas':['Dashed red, level: −180°, the phase margin is measured from here'], '12-9 thermal-canvas':['Line: Tj = 150 °C','Green area: below 150 °C','Dot: your power and your θJA'], '5-25 lc-beta-curve':['Model with your β scale','Dashed gray: the start, a β scale of 200','Blue dot: your collector current'], '27-15 cd-canvas':['Drake: ampacity in a wind of 2.0 ft/s'],
        '30-5 cb-decay':['Dashed yellow: what arrives at your loss'], '5-1 early-canvas':['IB = 5 µA','IB = 25 µA'],
        '27-13 corr-canvas':['6-conductor bundles, about 150 ft tall','twin bundles, up to two circuits, about 175 ft tall'], '27-14 mad-canvas':['Closest approach to a live overhead line, horizontal distances to scale'],
        '27-6 sw-canvas':['Dashed red: at these frequencies relays shed load. The percentages are the totals so far']
    };
    let checked=0;
    const root=path.resolve(__dirname,'..');
    try {
        const page=await browser.newPage({serviceWorkers:'block'});
        await page.route('**/*',r=>{
            const url=new URL(r.request().url()), file=path.resolve(root,'.'+url.pathname);
            if(url.origin!=='http://localhost'||!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
            return r.fulfill({path:file});
        });
        await page.addInitScript(()=>{
            const C=CanvasRenderingContext2D.prototype;
            const read=C.getImageData;
            C.fillText=C.strokeText=function(text,x){(window.written??=[]).push([this.canvas.id,String(text),x]);};
            window.ink=c=>{
                const data=read.call(window.nativeCanvas.call(c,'2d'),0,0,c.clientWidth,c.clientHeight).data;
                // Only colour from the traces. Neutral backgrounds and grid
                // lines do not count, even if a wrapping label moved the plot.
                let count=0, hash=0;
                for (let i=0;i<data.length;i+=4) {
                    const r=data[i],g=data[i+1],b=data[i+2];
                    if (Math.max(r,g,b)-Math.min(r,g,b)<60) continue;
                    count++;hash=Math.imul(hash^i,16777619);
                }
                return count>80?hash:0;
            };
            // Keep one raster backend for the sequence. Chromium can otherwise
            // change antialiasing on the third readback when moving to CPU.
            window.nativeCanvas=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(kind,opts) {
                return window.nativeCanvas.call(this,kind,kind==='2d'?{...opts,willReadFrequently:true}:opts);
            };
        });
        for (const [m,l,id,...controls] of cases) {
            await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
            await page.waitForSelector('[id="'+id+'"]',{state:'attached'});
            await page.evaluate(async()=>{
                document.querySelectorAll('details').forEach(d=>d.open=true);
                await document.fonts.ready;
            });
            for(const width of [1280,1043,390,1280]) {
                await page.setViewportSize({width,height:950});
                await page.waitForTimeout(110);
                const errors=await page.evaluate(async({id,controls})=>{
                    const c=document.getElementById(id), errors=[];
                    const set=async(e,v)=>{
                        e.value=v;
                        e.dispatchEvent(new Event('input',{bubbles:true}));
                        await new Promise(r=>requestAnimationFrame(r));
                        return window.ink(c);
                    };
                    if(!c.getAttribute('aria-label')) errors.push('no plot');
                    if(id==='schmitt-canvas'){
                        const f=document.querySelector('input[id*="freq"][type="range"]');
                        const prev=f.value;
                        for(const v of [f.min,f.max,prev]) await set(f,v);
                        const sample=window.nativeCanvas.call(c,'2d');
                        const pixel=sample.getImageData(c.width*.2,c.height*.32,1,1).data;
                        if(Math.min(...pixel.slice(0,3))>115)errors.push('Old half-frames left on the scope');
                        if((c.getAttribute('aria-label').match(/VUT/g)||[]).length>1) errors.push('Stale upper threshold');
                    }
                    for(const name of controls) {
                        const e=document.getElementById(name),start=e.value;
                        const states=[];
                        for(const v of [start,+e.min,(+e.min+ +e.max)/2,+e.max,start]) {
                            states.push(await set(e,v));
                            if(name==='im-len') {
                                const ps=document.getElementById('im-tpd').textContent.match(/(\d+)\sps over/)[1];
                                if(!c.getAttribute('aria-label').includes('Received · '+ps+' ps later')) errors.push('Delay mismatch');
                            }
                        }
                        if(states.some(v=>!v)||new Set(states).size<2||states[0]!==states.at(-1))
                            errors.push([name,states]);
                    }
                    return errors;
                },{id,controls});
                assert.deepEqual(errors,[],[m,l,id,width].join(' ')+' '+JSON.stringify(errors));
                checked+=controls.length;
            }
        }
        for(const [where,want] of Object.entries(axes)) {
            const [lesson,id]=where.split(' '), [m,l]=lesson.split('-');
            for(const [i,width] of [1280,390].entries()) {
                await page.setViewportSize({width,height:950});
                await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
                await page.reload({waitUntil:'domcontentloaded'});
                await page.waitForSelector('[id="'+id+'"][aria-label]',{state:'attached'});
                await page.evaluate(()=>document.querySelectorAll('details').forEach(d=>d.open=true));
                await page.waitForTimeout(250);
                const said=await page.evaluate(name=>document.getElementById(name).getAttribute('aria-label'),id);
                const got=(said.match(/(?:Vertical|Horizontal) axis: [^·]*/g)||[]).map(s=>s.replace('Vertical axis:','↑').replace('Horizontal axis:','→').replace(/\s+/g,' ').trim());
                assert.deepEqual(got,want[i],'Axes of '+where+' at '+width+' pixels');
            }
        }
        const open=async(where,width)=>{
            const [lesson,id]=where.split(' '), [m,l]=lesson.split('-');
            await page.setViewportSize({width,height:950});
            await page.goto('http://localhost/index.html#module-'+m+'/lesson-'+l,{waitUntil:'domcontentloaded'});
            await page.reload({waitUntil:'domcontentloaded'});
            await page.waitForSelector('[id="'+id+'"][aria-label]',{state:'attached'});
            await page.waitForTimeout(250);
            return id;
        };
        for(const [where,sentences] of Object.entries(whole)) for(const width of [1280,390]) {
            const id=await open(where,width), said=(await page.evaluate(name=>document.getElementById(name).getAttribute('aria-label'),id))+' · ';
            for(const sentence of sentences) assert(said.includes(' · '+sentence+' · '),where+' at '+width+' pixels does not say in one piece: '+sentence);
        }
        // The zero of 3-3 has a name only when there is one.
        for(const width of [1280,390]) {
            const id=await open('3-3 bd-canvas',width), says=()=>page.evaluate(name=>document.getElementById(name).getAttribute('aria-label').includes('Dashed blue: the zero'),id);
            const before=await says();
            await page.evaluate(()=>{const kind=document.getElementById('bd-zt'); kind.value='1'; for(const type of ['input','change']) kind.dispatchEvent(new Event(type,{bubbles:true}));});
            await page.waitForTimeout(250);
            assert.deepEqual([before,await says()],[false,true],'Name of the zero in 3-3 at '+width+' pixels, first without and then with a zero');
        }
        // Every bit of the pattern is painted, in each redraw.
        for(const width of [1280,390]) {
            const id=await open('30-4 eq-sent',width);
            const bits=await page.evaluate(async name=>{
                window.written=[];
                const slider=document.getElementById('eq-post');
                slider.dispatchEvent(new Event('input',{bubbles:true}));
                await new Promise(r=>setTimeout(r,150));
                const bits=window.written.filter(([c,t])=>c===name&&/^[01]$/.test(t)), places=[...new Set(bits.map(([,,x])=>x))].sort((a,b)=>a-b);
                return places.map(x=>[...new Set(bits.filter(b=>b[2]===x).map(([,t])=>t))].join('/')).join('');
            },id);
            assert.equal(bits,'000100011110101100','Bits of 30-4 at '+width+' pixels, from left to right');
        }
    } finally {await browser.close();}
    console.log(checked+' rendered trace checks with text masked, including resize and reset, the axis names of '+Object.keys(axes).length+' plots and '+Object.values(whole).flat().length+' whole sentences.');
}

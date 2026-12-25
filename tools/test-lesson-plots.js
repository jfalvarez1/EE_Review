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
if (process.argv.includes('--browser')) verifyTraces().catch(e=>{console.error(e);process.exitCode=1;});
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
        [29,2,'st-canvas','st-tr'],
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
        '1-4 miller-canvas':[miller,[...miller,...miller]], '3-3 pm-canvas':[[hz],[hz,'→ time (0 to 3.2 µs)']], '1-8 bode-canvas':both([]),
        '5-1 em-canvas':both(['↑ IC (A)','→ VBE (V)']), '5-5 loadline-canvas':both(['↑ IC','→ VCE (V)']), '5-30 gm-comparison-canvas':both(['↑ gm (mS)','→ Current (mA)']),
        '6-3 cs-canvas':both(['→ Threshold voltage of the part you got (V)']), '9-5 schmitt-canvas':both(['↑ Input (V)','↑ Output (V)']), '27-5 pa-canvas':both(['↑ P (pu)','→ Rotor angle δ (degrees)']),
        '3-10 damping-lines-canvas':both([]), '5-13 am-canvas':both([]), '12-2 gbw-canvas':both([]), '14-8 ss-canvas':both([]), '27-14 mad-canvas':both([])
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
            C.fillText=C.strokeText=function(){};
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
                                const ps=document.getElementById('im-tpd').textContent.match(/(\d+) ps over/)[1];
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
    } finally {await browser.close();}
    console.log(checked+' rendered trace checks with text masked, including resize and reset, and the axis names of '+Object.keys(axes).length+' plots.');
}

#!/usr/bin/env node
'use strict';

// Run the real fragments, including the drawing kit, just as in test-emc-figures.
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.dirname(__dirname);
process.chdir(ROOT);                                       // the lesson harness reads assets/ from the working folder
const { createLessonContext, extractScripts, unrounded } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const SYMBOLS = fs.readFileSync(path.join(ROOT, 'assets', 'component-models.js'), 'utf8');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const number = s => parseFloat(String(s).replace('−', '-').replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const label = svg => (attr(svg.match(/<svg\b[^>]*>/)[0], 'aria-label') || '').slice(0, 60);

/* Open a lesson: run its scripts and keep every picture it draws. */
function open(n) {
    const rel = `lessons/module-18/lesson-${String(n).padStart(2, '0')}.html`, html = unrounded(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
    const { context, document, runQueuedTasks } = createLessonContext(html);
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
    const reset = () => controls.forEach(([id, value]) => set(id, value));
    /* Every option of every menu and both ends of every slider, one control at a time. */
    const sweep = () => { for (const [id, value, tries] of controls) { tries.forEach(v => set(id, v)); set(id, value); } };
    const text = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.textContent || String(el.innerHTML || '').replace(/<[^>]+>/g, '')); };
    const inner = id => { const el = document.getElementById(id); assert(!el.__virtual, `${rel}: no element #${id}`); return String(el.innerHTML || ''); };
    return { rel, html, context, document, seen, set, reset, sweep, text, inner };
}

/* What every redrawn lesson must satisfy, whatever it teaches. */
function common(L, hosts) {
    assert.doesNotMatch(L.html, /<canvas\b/, `${L.rel}: a canvas is left`);
    assert.doesNotMatch(L.html, /new SchematicSVG\(/, `${L.rel}: an old SchematicSVG sketch is left`);
    assert.doesNotMatch(L.html, /monospace/, `${L.rel}: typewriter text is left`);
    hosts.forEach(id => assert.match(L.inner(id), /<svg\b/, `${L.rel}: #${id} holds no picture`));
    L.sweep();
    assert(L.seen.size >= hosts.length, `${L.rel}: only ${L.seen.size} pictures were drawn`);
    const wrong = [];
    for (const [svg, when] of L.seen) faults(svg).forEach(f => wrong.push(`${when}, "${label(svg)}": ${f}`));
    assert(!wrong.length, `${L.rel}: ${wrong.length} faults in ${L.seen.size} pictures\n  ` + wrong.slice(0, 25).join('\n  '));
    // A rule is shown with where it holds and where it breaks.
    assert.match(L.html, /Holds when/, `${L.rel}: no rule says when it holds`);
    assert.match(L.html, /Breaks when/, `${L.rel}: no rule says where it breaks`);
    assert.match(L.html, /<div class="sources">/, `${L.rel}: no Sources`);
    return L.seen.size;
}

// Independently calculated readings for each control group. Units are those
// printed in the cards. The RTD test uses the expanded polynomial in ohms.
function references(n, v) {
    const ans = {};
    if (n === 1) {
        const period = 60000*v('iot-interval'), on = v('iot-txtime');
        ans.average = (v('iot-sleep')*(period-on) + 1000*v('iot-active')*on)/period;
    }
    if (n === 2) {
        const knee = v('auto-clamp');
        const resonance = 1/Math.sqrt(v('auto-l')*v('auto-c')*1e-12);
        ans.resonance = resonance/(2000*Math.PI);
        const reactance = resonance*v('auto-l')*1e-6;
        ans.transfer = 1/Math.hypot(0.05/10,reactance/10+0.05/reactance);
        ans.bus = Math.min(40*10.02/11.07, (40*10.02*0.07 + 1.05*10.02*knee)/(10.02*0.07 + 1.05*10.02 + 1.05*0.07));
    }
    if (n === 3 || n === 6) {
        const t = v('rtd-temp'), i = v('rtd-iex');
        const r = 100 + 0.39083*t - 0.00005775*t*t + (t<0 ? 4.183e-10*(100-t)*t*t*t : 0);
        ans.sensor = r*i;
        ans.force = i*(r + 2*v('rtd-rlead'));
        if (n === 6) {
            // Independent type K ITS-90 points, mV relative to 0 °C.
            const mv = {'-50':-1.889,10:0.397,25:1,50:2.023,200:8.138,1000:41.276};
            ans.thermal = mv[v('tc-thot')] - mv[v('tc-tcold')];
            ans.boosted = v('tc-gain')*ans.thermal/1000;
        }
    }
    if (n === 4) {
        ans.power = 1000*v('dac-vout')**2/v('dac-rload');
        ans.noise = Math.sqrt(19980*(v('dac-noise')*v('dac-gain'))**2)/1000;
    }
    if (n === 5) {
        ans.kick = v('fpga-esl')*v('fpga-didt');
        ans.sag = 50000/(v('fpga-didt')*v('fpga-caps'));
    }
    if (n === 7) {
        ans.bridge = v('bridge-vex')*v('bridge-strain')*v('bridge-gf')/2000;
        ans.rest = 1000*(v('bridge-vex')/2)**2/(v('bridge-rgauge')*(1+v('bridge-temp')/10000));
        ans.amp = v('amp-gain')*v('amp-vin')/1000;
        ans.percent = 100*ans.amp/v('amp-vref');
    }
    if (n === 8) {
        ans.plate = 8.854e-3*4.5*v('cap-area')/v('cap-gap');
        ans.object = 8.854e-3*v('cap-area')/(v('cap-obj')+1);
        let q = 0;
        for (let i=0; i<v('ct-cycles'); ++i) q += (v('ct-vdd')-q)*v('ct-csense')/(v('ct-csense')+v('ct-cint'));
        ans.share = q;
        ans.margin = v('touch-delta') - v('touch-baseline')*v('touch-thresh')/100;
        ans.sigma = Math.sqrt(v('touch-noise')**2/8);
    }
    if (n === 9) {
        ans.sensitivity = v('hall-sens')*v('hall-vcc')/5*(1.03 - 0.0012*v('hall-temp'));
        ans.hall = v('hall-vcc')/2 + ans.sensitivity*v('hall-field')/1000;
        ans.frequency = v('speed-rpm')*v('speed-pairs')/60;
        ans.burden = v('cs-iin')*v('cs-rsense')/v('cs-turns');
        ans.limit = v('cs-imax')*v('cs-rsense')/v('cs-turns');
    }
    if (n === 10) {
        ans.ax = v('accel-dyn')-Math.sin(v('accel-y')*Math.PI/180);
        ans.ay = Math.sin(v('accel-x')*Math.PI/180)*Math.cos(v('accel-y')*Math.PI/180);
        ans.angle = 10*v('gyro-bias') + 10*v('gyro-rate');
        ans.walk = Math.sqrt(5*v('gyro-noise')**2);
        ans.height = (Math.log(v('press-p0'))-Math.log(v('press-p')))*(v('press-temp')+273.15)*287.05/9.80665;
    }
    return ans;
}

let count = 0, images = 0;
const failures = [];
for (let n=1; n<=10; ++n) {
    try {
        const L = open(n), { html, set, text } = L;
        const v = id => +L.document.getElementById(id).value;
        assert.match(html, /ComponentModels\.diagram\(\{/);
        assert.match(html, /<h2>[^<]+<\/h2>\s*<div id="picture-1"/);
        assert.match(html, /expected: [\d.-]+, tolerance: [\d.]+/);
        const hosts = [...html.matchAll(/<div id="(picture-\d+)"/g)].map(m=>m[1]);
        assert(hosts.length >= [0,3,3,3,3,3,5,4,5,5,6][n]);
        for (const [tag] of html.matchAll(/<input type="range"[^>]+>/g)) {
            const id = attr(tag,'id');
            count++;
            for (const key of ['min','max','value']) {
                const x = +attr(tag,key);
                set(id,x);
                close(number(text(id+'-val')),x,1e-8,id);
                for (const [out, target] of Object.entries(references(n,v)))
                    close(number(text(out)),target,0.00051,id+' '+key+' → '+out);
            }
        }
        const check = (id,x) => close(number(text(id)),x,0.00051,id);
        // Recompute each answer in the units the reader is asked to enter.
        const solutions = [
            [],
            [0.8*0.9999+12000/10000, 2*365*24/1000],
            [3.3+1,30*10*0.2],
            [119.4-2*0.5,100*1],
            [Math.sqrt(2*0.1*32),1/(2*Math.PI*220e-6*32)],
            [1e-9*5/100e-9*1000,5*1e-6/500e-6*1000],
            [50*0.005**2*109.735,33.275-1.203,2*2],
            [10000*2.1*0.002,8*Math.sqrt(100),0.35*(1/0.0016-2)/4],
            [0.008854*5000/5,3.3*(1-(2000/2005)**50),8e6/2**24],
            [2.5+0.045*30,100/0.05,2.5+1.5*(1-60*0.0012)],
            [8000/65536,50/3600,287.05*293.15/9.80665*Math.log(1013.25/950)]
        ][n];
        const keys = [...html.matchAll(/expected: ([\d.]+), tolerance: ([\d.]+)/g)];
        assert.strictEqual(keys.length,solutions.length,'missing worked answer');
        keys.forEach(([,answer,tol],j)=>{
            assert(+tol>0 && +tol<0.02*solutions[j], 'exercise tolerance');
            close(+answer,solutions[j],+tol,'practice '+(j+1));
        });
        if (n===1) {
            assert.doesNotMatch(html,/ELDO|RLDO/);
            assert.match(html,/from vbatt to vcc_sense/);
            check('average',2.2499167);
        }
        if (n===2) {
            set('auto-event','crank'); set('auto-reg','ldo');
            assert.match(text('status'), /dropout/i);
            set('auto-reg','buck'); assert.match(text('status'),/dropout/i);
            set('auto-reg','buckboost'); assert.match(text('status'),/enough/i);
            assert.match(html,/38\.9 V/);
            assert.match(html,/conductor|conducted noise/);
            assert.match(html,/key: "inductor"/);
        }
        if (n===3 || n===6) {
            set(n===3?'rtd-wire':'rtd-wires',2);
            check('measured',109.73465625 + (n===3 ? 2 : 4));
            if (n===6) {
                for (const [type,minus50,at25] of [['K',-1.889,1],['T',-1.819,0.992],['J',-2.431,1.277],['E',-2.787,1.495]]) {
                    set('tc-type',type); set('tc-thot',-50);
                    check('thermal',minus50-at25);
                    set('tc-thot',25); check('thermal',0);
                }
                set('tc-type','T'); set('tc-thot',401);
                assert.match(text('thermal'),/outside/i);
                set('rtd-type',1000); set('rtd-iex',5);
                assert.match(text('rtd-note'),/headroom/i);
            }
        }
        if (n===4) {
            const {render}=require('./test-diagram-geometry'),{paths}=require('./drawn-circuit');
            const driver=[...render('lessons/module-18/lesson-04.html',undefined,true).figures.values()].filter(f=>f.spec&&f.spec.title==='Non-inverting audio driver');
            assert.equal(driver.length,1);
            assert.equal(paths(driver[0]),'+12.vcc opamp.vcc | 10.a 5.b opamp.in_neg | 10.b Out.a opamp.out | 5.a ground.gnd | In.a opamp.in_pos | opamp.vee −12.vee');
            assert.match(html,/Use one solid ground plane and keep load current away from the DAC reference/);
            set('dac-rload',32); check('power',125);
        }
        if (n===5) {
            assert.match(html,/Bulk caps for low f, many low-L MLCCs above that/);
            assert.match(html,/Mounted inductance sets the high-f end, not value/);
            for (const b of ['bulk','mlcc','hf']) {
                for (const ends of ['vcore and vcore_'+b, 'vcore_'+b+' and cap_'+b, 'cap_'+b+' and ground'])
                    assert(html.includes('between '+ends+'<'),ends);
            }
        }
        if (n===7) {
            set('bridge-config','quarter'); set('bridge-strain',5000);
            check('bridge',12.43781);
            check('rg',50000/199);
            set('amp-vin',10); set('amp-gain',1000); assert.match(text('amp-note'),/clip/i);
        }
        if (n===8) {
            set('cap-type','interdigitated'); assert.match(text('plate'),/calibrat/i);
            set('touch-noise',0); check('sigma',0);
        }
        if (n===9) {
            set('hall-type','switch'); set('hall-field',30); set('hall-field',15);
            assert.match(text('hall'),/on/i);
            set('hall-field',10); assert.match(text('hall'),/off/i);
            set('hall-type','latch'); set('hall-field',50); set('hall-field',0);
            assert.match(text('hall'),/on/i);
            set('hall-field',-50); set('hall-field',0); assert.match(text('hall'),/off/i);
        }
        if (n===10) {
            set('accel-dyn',10); assert.match(text('motion'),/clip/i);
            set('press-p',900); assert(number(text('height'))>900);
        }
        if ([6,7,8].includes(n)) assert(html.split('</table>')[1].split('</p>')[0].includes(n===8?'V(v_out)':'V(out)'));
        images += common(L, hosts);
    } catch(e) { failures.push('18-'+n+' '+e.message.slice(0,640)); }
}
if (failures.length) throw Error(failures.join('\n'));
assert.strictEqual(count,59);
console.log('Module 18 passed: '+count+' ranges and '+images+' distinct drawings.');

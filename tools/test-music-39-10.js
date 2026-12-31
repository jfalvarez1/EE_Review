#!/usr/bin/env node
'use strict';

// Lesson 39-10: why a 1 V/oct analog synthesizer drifts out of tune as it warms up, and how a tempco resistor fixes it.
//
// The test works everything out a second way, directly from Boltzmann's constant k and electron charge q:
//   bench   all 28 states (7 temperatures 15..45 °C × tempco off/on × reference off/on): voice.set({ drift, reference }) wiring, button aria-pressed states, C6 pitch and beat readouts.
//   drift   all 62 states (31 temperatures 15..45 °C × no tempco / 100 Ω tempco): strictly linear unclamped curve across 0..5 octaves on fixed ±400 cent axes, exact 3-octave dot position (including −226.3 cents at 45 °C), and 440 Hz beat readout.
//   words   VT = kT/q, 17.81 mV/oct, 3,354 ppm/K, 117 cents / 411.3 Hz / 28.7 beats/s, 3,241 ppm/K / 4.0 cents residual, CEM3340/SSI2131/Kunchur primary facts, practice answers and slips, and choice question.
//   voice   mounted SynthLab.synth('m39-10-voice') with circuit:false (visible keyboard), octave:+1, and all 5 data-promise spans (3 pitch, 2 beat).
//   expo    matched-pair schematic read back pin by pin (R1, PTC RTC + "+t°", NPN Q1/Q2, Iref, V+, loop-comp CC across U1, negative-feedback U1 polarity, −1 block) and phone letter size.
//
//   --browser   tools/lab-tour.js operates m39-10-drift at 390×664 and 1043×900, checking visibility, fixed heights, touch targets, and planted mistakes.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), { netsOf, partsOf } = require('./drawn-circuit'), promises = require('./fixtures/music-promises.js');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-10.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
const value = s => Number(String(s).replace(/−/g, '-').replace(/\+/g, '').replace(/,/g, ''));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&minus;/g, '−').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/\s+/g, ' ').replace(/ ([.,?])/g, '$1').trim();
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
const says = (words, sentence) => assert(words.includes(sentence), `the page does not say: ${sentence}`);

function linearScale(svg, name, side) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), value(t.words)]);
    assert(all.length > 1, `axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0);
    for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of "${name}"`);
    return p => v0 + (p - p0) * per;
}
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], drawings = [], voiceCalls = [], mounts = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec);
    context.keepDrawing = (spec, svg) => drawings.push({ spec, svg });
    context.keepMount = (id, opts) => mounts.push({ id, opts });
    context.keepVoice = obj => voiceCalls.push(obj);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; SynthLab = { synth(id, opts) { keepMount(id, opts); return { set(o) { keepVoice(o); } }; } }; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { const svg = draw.call(this, spec); keepDrawing(spec, svg); return svg; }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, mounts, voiceCalls, el, fire, set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}

// ---------- Independent kT/q + tempco divider physics ----------
const KB = 1.380649e-23, QE = 1.602176634e-19, T25 = 298.15;
const vtAt = K => KB * K / QE;
const divRatio = (tempC, comp) => { const rtc = comp ? 100 * (1 + 3300e-6 * (tempC - 25)) : 100; return rtc / (5515 + rtc); };
const cpoAt = (tempC, comp) => 1200 * ((divRatio(tempC, comp) / divRatio(25, false)) * (vtAt(T25) / vtAt(tempC + 273.15)) - 1);
const keyHz = (key, oct) => 440 * Math.pow(2, (48 + key - 69) / 12 + oct);

// ---------- Parts of the test ----------
function bench(html) {
    const p = open(html);
    assert.equal(p.voiceCalls.length, 0, 'bench controls must not call voice.set on initial load');
    let comp = false, ref = false;
    for (const wantComp of [false, true]) {
        if (wantComp !== comp) { p.fire('m39-10-comp', 'click'); comp = wantComp; }
        for (const wantRef of [false, true]) {
            if (wantRef !== ref) { p.fire('m39-10-ref', 'click'); ref = wantRef; }
            for (const tempC of [15, 20, 25, 30, 35, 40, 45]) {
                p.set('m39-10-temp', tempC);
                const last = p.voiceCalls.at(-1), wantCpo = cpoAt(tempC, comp), err3 = 3 * wantCpo;
                assert(last, `bench ${tempC} C did not call voice.set`);
                near(last.drift, wantCpo, 0.02, `bench ${tempC} C comp=${comp} drift`);
                assert.equal(last.reference, ref, `bench ${tempC} C ref=${ref}`);
                assert.equal(p.text('m39-10-temp-val'), tempC + ' °C');
                assert.equal(p.el('m39-10-comp').getAttribute('aria-pressed'), String(comp));
                assert.equal(p.el('m39-10-ref').getAttribute('aria-pressed'), String(ref));
                const say = p.text('m39-10-bench-say');
                if (tempC === 25) says(say, 'exact (0 cents error per octave)');
                else {
                    const c6 = keyHz(24, 1) * Math.pow(2, err3 / 1200), beat = Math.abs(keyHz(24, 1) - c6);
                    says(say, `${Math.abs(err3).toFixed(1)} cents ${err3 < 0 ? 'flat' : 'sharp'} (${c6.toFixed(1)} Hz, ${beat.toFixed(1)} beats/s)`);
                }
            }
        }
    }
}

function drift(html) {
    const p = open(html); let axes = null, startLine = null;
    for (const comp of [false, true]) {
        p.fire(comp ? 'm39-10-drift-on' : 'm39-10-drift-off', 'click');
        for (let tempC = 15; tempC <= 45; tempC++) {
            p.set('m39-10-drift-t', tempC);
            const cpo = cpoAt(tempC, comp), err3 = 3 * cpo;
            const svg = p.svg('m39-10-drift-view'), cScale = linearScale(svg, 'drift-c', 'y'), oScale = linearScale(svg, 'drift-oct', 'x');
            const pts = points(one(svg, 'drift-curve')); assert.equal(pts.length, 6, '6 octave points (0..5)');
            /* Every octave 0..5 MUST lie strictly on the true linear line (no ±200 clamping!). */
            for (let o = 0; o <= 5; o++) {
                near(oScale(pts[o][0]), o, 0.02, `${tempC} C oct ${o} x`);
                near(cScale(pts[o][1]), o * cpo, 0.8, `${tempC} C comp=${comp} oct ${o} y`);
            }
            const dot = one(svg, 'drift-dot'), band = one(svg, 'drift-band');
            near(oScale(num(dot, 'cx')), 3, 0.02, `${tempC} C dot x`);
            near(cScale(num(dot, 'cy')), err3, 0.8, `${tempC} C dot y`);
            near(cScale(num(band, 'y')), 6, 0.5, '±6 cent band top');
            near(cScale(num(band, 'y') + num(band, 'height')), -6, 0.5, '±6 cent band bottom');
            const nowStart = one(svg, 'drift-start'); assert.equal(nowStart, startLine ?? nowStart, '25 C dashed line moved'); startLine = nowStart;
            const nowAxes = ['drift-c', 'drift-oct'].map(n => marked(svg, n).map(t => t.tag + t.words).join()).join();
            assert.equal(nowAxes, axes ?? nowAxes, 'drift axes moved'); axes = nowAxes;
            assert.equal(p.text('m39-10-drift-t-val'), tempC + ' °C');
            const say = p.text('m39-10-drift-say');
            if (tempC === 25) says(say, 'stays exact at 0 cents');
            else {
                const f440 = 440 * Math.pow(2, err3 / 1200), beat = Math.abs(440 - f440);
                says(say, `${Math.abs(err3).toFixed(1)} cents ${err3 < 0 ? 'flat' : 'sharp'} (e.g. 440 Hz moves to ${f440.toFixed(1)} Hz, ${beat.toFixed(1)} beats/s)`);
            }
        }
    }
}

function words(html) {
    const p = open(html);
    const vt25 = 1e3 * vtAt(T25), dvbe = vt25 * Math.LN2;
    near(vt25, 25.69, 0.005, 'VT at 25 C'); near(dvbe, 17.81, 0.005, 'dVBE per octave');
    says(p.words, 'V T = 25.69 mV');
    says(p.words, '17.81 mV');
    says(p.words, '3,354 ppm/K');
    says(p.words, '4.5 to 5 K');
    says(p.words, '3,241 ppm/K');
    says(p.words, '4.0 cents of drift');
    says(p.words, '50 nA to 100 µA (2,000:1)');
    says(p.words, '200 ppm/°C');
    says(p.words, '115.7 ppm/°C');
    says(p.words, 'Kunchur');
    assert(!p.words.includes('Mehta') && !p.words.includes('HEAR'), 'corrupted Kunchur attribution returned');
    /* Practice exercises. */
    assert.equal(p.asked.length, 2);
    const [q1, q2] = p.asked, ok = (q, v) => Math.abs(v - q.expected) <= q.tolerance * q.expected;
    near(q1.expected, 55 * Math.pow(2, 2.75), 0.5, 'P1 expected');
    for (const slip of [151, 206, 303]) { assert(!ok(q1, slip), `${slip} accepted in P1`); assert(q1.solution.includes(String(slip)), `P1 misses slip ${slip}`); }
    near(q2.expected, 1200 * 2 * (1 - 293.15 / 308.15), 0.5, 'P2 expected');
    for (const slip of [58.4, 123, 1029]) { assert(!ok(q2, slip), `${slip} accepted in P2`); assert(q2.solution.includes(slip === 1029 ? '1,029' : String(slip)), `P2 misses slip ${slip}`); }
    const choice = /<div class="checkpoint" data-kind="choose" data-answer="(\w)">([\s\S]*?)<\/ol>/.exec(html);
    assert(choice && new RegExp(`data-k="${choice[1]}">The Tune \\(offset\\) trimmer`).test(choice[2]), 'choice answer');
}

function voice(html) {
    const p = open(html);
    assert.equal(p.mounts.length, 1, 'lesson 39-10 mounts m39-10-voice');
    const { id, opts } = p.mounts[0];
    assert.equal(id, 'm39-10-voice'); assert.deepEqual([...opts.blocks], ['oscillator']); assert.equal(opts.open, 'oscillator');
    assert.equal(opts.circuit, false, 'm39-10-voice must start with circuit:false so keyboard is visible');
    assert.equal(opts.start.octave, 1); assert.equal(opts.start.detune, 0);
    const marks = promises.find(html); assert.equal(marks.length, 5, 'five pitch/beat promises');
    const cpoNo = cpoAt(35, false), cpoYes = cpoAt(35, true);
    for (const [kind, at, text, want] of [
        ['pitch', 'key:24,octave:1,drift:0', '1,046.5 Hz', keyHz(24, 1)],
        ['pitch', 'key:24,octave:1,drift:-38.94', '978.2 Hz', keyHz(24, 1) * Math.pow(2, 3 * cpoNo / 1200)],
        ['beat', 'key:12,octave:0,drift:-38.94', '5.82 Hz', Math.abs(keyHz(12, 0) - keyHz(12, 0) * Math.pow(2, cpoNo / 1200))],
        ['pitch', 'key:24,octave:1,drift:-1.33', '1,044.1 Hz', keyHz(24, 1) * Math.pow(2, 3 * cpoYes / 1200)],
        ['beat', 'key:24,octave:1,drift:-1.33', '2.41 Hz', Math.abs(keyHz(24, 1) - keyHz(24, 1) * Math.pow(2, 3 * cpoYes / 1200))]
    ]) {
        assert(html.includes(`data-promise="${kind}" data-at="${at}">${text}</span>`), `missing promise ${kind} ${at} ${text}`);
        near(promises.read(kind, at, text).goal, want, 0.005 * want, `promise ${kind} ${at}`);
    }
}

function expo(html) {
    const page = open(html); assert.equal(page.drawings.length, 1, 'one expo schematic');
    const { spec, svg } = page.drawings[0], wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]);
    for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 11, 'letters below 11 px on phone');
    assert(spec.blocks && spec.blocks.some(b => b.label === '−1'), 'inverting stage −1 block missing');
    assert(spec.texts.some(t => t.text === '+t°'), 'PTC +t° marker missing beside RTC');
    const net = netsOf({ spec }), parts = partsOf({ spec }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    const grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd);
    const place = pt => grounds.some(g => gap(g, pt) < 1.5 || (net(g) !== null && net(g) === net(pt))) ? 'ground' : net(pt);
    const real = parts.filter(p => p.type !== 'ground' && p.type !== 'port');
    assert.deepEqual(Array.from(real, p => p.label).sort(), ['CC', 'Iref', 'Q1', 'Q2', 'R1', 'RTC', 'U1', 'V+'].sort(), 'parts of expo schematic');
    const partBy = n => real.find(p => p.label === n).terminals;
    const vb1 = place(partBy('Q1').base), c1 = place(partBy('Q1').collector), e = place(partBy('Q1').emitter);
    assert.notEqual(vb1, 'ground'); assert.notEqual(c1, 'ground'); assert.notEqual(e, 'ground');
    assert.equal(new Set([vb1, c1, e]).size, 3, 'vb1, c1, e must be distinct nets');
    /* Input divider R1 -> VB1 -> RTC -> ground. */
    assert([place(partBy('R1').a), place(partBy('R1').b)].includes(vb1), 'R1 must connect to Q1 base');
    assert.deepEqual([place(partBy('RTC').a), place(partBy('RTC').b)].map(String).sort(), [String(vb1), 'ground'].sort(), 'RTC between VB1 and ground');
    /* Negative feedback loop: Q1.collector + Iref.out -> U1.in_neg; U1.in_pos -> ground; U1.out -> shared emitter e; CC across U1.in_neg and U1.out. */
    assert.equal(place(partBy('Iref').out), c1, 'Iref.out must feed Q1.collector');
    assert.equal(place(partBy('U1').in_neg), c1, 'U1 inverting input must sense Q1.collector (negative feedback)');
    assert.equal(place(partBy('U1').in_pos), 'ground', 'U1 non-inverting input must sit at ground');
    assert.equal(place(partBy('U1').out), e, 'U1 output must drive shared emitter e');
    assert.deepEqual([place(partBy('CC').a), place(partBy('CC').b)].map(String).sort(), [String(c1), String(e)].sort(), 'CC must compensate U1 from in_neg to out');
    /* Matched pair Q2: emitter on e, base on ground, collector on Iout (distinct from c1, e, vb1, ground). */
    assert.equal(place(partBy('Q2').emitter), e, 'Q2 emitter must share node e with Q1');
    assert.equal(place(partBy('Q2').base), 'ground', 'Q2 base must sit at ground');
    assert(!['ground', c1, e, vb1].includes(place(partBy('Q2').collector)), 'Q2 collector must be independent Iout net');
}

const PARTS = { bench, drift, words, voice, expo };
const PLANTS = [
    ['bench', 'bench slider does not call voice.set', 'if (live) voice.set({ drift: cpo, reference: ref });', ''],
    ['bench', 'bench updates voice on initial load', 'update(false);', 'update(true);'],
    ['bench', 'tempco button does not toggle', 'comp = !comp; update(true);', 'update(true);'],
    ['bench', 'reference button does not toggle', 'ref = !ref; update(true);', 'update(true);'],
    ['drift', 'curve clamped at ±200 cents', 'Y = c => BOT - ((c + 400) / 800) * (BOT - TOP)', 'Y = c => BOT - ((Math.max(-200, Math.min(200, c)) + 200) / 400) * (BOT - TOP)'],
    ['drift', '±6 cent green band drawn twice too wide', 'Y(6), RIGHT - LEFT, Y(-6) - Y(6)', 'Y(0) - 2, RIGHT - LEFT, 4'],
    ['drift', 'wrong tempco slope constant', 'TC = 3300e-6', 'TC = 1500e-6'],
    ['drift', 'divider drops RTC from denominator', 'ratio = rtc / (RTOP + rtc)', 'ratio = rtc / RTOP'],
    ['drift', 'drift axis shifts with temperature', "A.text(LEFT - 8, Y(c) + 4,", "A.text(LEFT - 8, Y(c) + (tempC > 35 ? 12 : 4),"],
    ['drift', '25 C dashed reference line moves with curve', 'A.line(X(0), Y(0), X(5), Y(0),', 'A.line(X(0), Y(err3), X(5), Y(err3),'],
    ['words', 'corrupted Kunchur attribution', 'Kunchur', 'Mehta'],
    ['words', 'wrong silicon IS doubling rate', '4.5 to 5 K', '8 to 10 K'],
    ['words', 'CEM3340 2,000:1 range omitted', '50 nA to 100 µA (2,000:1)', '50,000:1'],
    ['words', 'SSI2131 200 ppm/°C max drift omitted', '200 ppm/°C', '10 ppm/°C'],
    ['words', 'wrong P1 answer', 'expected: 370,', 'expected: 151,'],
    ['words', 'wrong P2 answer', 'expected: 117,', 'expected: 58.4,'],
    ['words', 'wrong choice answer', 'data-kind="choose" data-answer="a"', 'data-kind="choose" data-answer="b"'],
    ['voice', 'keyboard hidden by circuit:true', 'circuit: false', 'circuit: true'],
    ['voice', 'wrong Octave start', 'octave: 1', 'octave: 0'],
    ['voice', 'wrong drifted C6 pitch promise', 'key:24,octave:1,drift:-38.94">978.2 Hz', 'key:24,octave:1,drift:-38.94">1,046.5 Hz'],
    ['voice', 'wrong C4 beat promise', 'key:12,octave:0,drift:-38.94">5.82 Hz', 'key:12,octave:0,drift:-38.94">2.41 Hz'],
    ['expo', 'U1 inputs swapped to positive feedback', 'rotate: 270, mirror: true', 'rotate: 270'],
    ['expo', 'loop compensation capacitor CC removed', "{ key: 'capacitor', x: 196, y: 112, rotate: 90, label: 'CC', labelPos: 'none' },", ''],
    ['expo', 'inverting −1 block removed', "blocks: [{ id: 'inv', x: 43, y: 130, w: 26, h: 26, label: '−1' }]", 'blocks: []'],
    ['expo', 'PTC +t° marker omitted', "[96, 194, '+t°', 'end'], ", ''],
    ['expo', 'letters too small for a phone', 'size: 12, anchor, color:', 'size: 9, anchor, color:']
];

function browser(place = {}) {
    return require('./lab-tour')({
        root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-10',
        labs: [
            ['m39-10-drift', ['view'], ['on', 'off'], [['t', 15], ['t', 25], ['t', 35], ['t', 45]]]
        ],
        plants: [
            ['drift readout pushed out of window', 'aria-live="polite" id="m39-10-drift-say">', 'style="margin-top:420px" aria-live="polite" id="m39-10-drift-say">', 'out of view'],
            ['drift picture height jumps on button click', "el('m39-10-drift-say').textContent = say;", "el('m39-10-drift-say').textContent = say; el('m39-10-drift-view').style.paddingTop = comp ? '30px' : '';", 'the height jumps']
        ], ...place
    });
}
if (require.main === module) {
    for (const part of Object.values(PARTS)) part(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `planted mistake "${what}" finds nothing to replace`);
        let caught = null; try { PARTS[part](HTML.replaceAll(from, () => to)); } catch (e) { caught = e; }
        assert(caught && caught.code === 'ERR_ASSERTION', `not noticed: ${what}${caught ? ' (' + caught.stack + ')' : ''}`);
        if (process.argv.includes('--why')) console.log(`${what}: ${caught.message.split('\n')[0].slice(0, 150)}`);
    }
    console.log(`PASS - lesson 39-10: 28 bench states, 62 unclamped temperature×tempco drift curves, kT/q physics, 5 pitch/beat promises, visible keyboard, and compensated expo schematic verified. ${PLANTS.length} planted mistakes were refused.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}
module.exports = { browser };

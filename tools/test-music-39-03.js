#!/usr/bin/env node
'use strict';

// Lesson 39-3: the envelope and the amplifier of a synthesizer.
//
// The test knows the parts of the circuit. It walks through each note in steps of 0.1 ms and closes the three switches itself.
// The formulas of the page, 1.1 RC and 3 RC, are not used here.
//   voice   the call of the instrument, the two buttons, the parts at the start and the names of the buttons that the text mentions.
//           The real instrument runs in Node, without sound. The test taps its buttons and compares what it does with what the text says about it.
//   cap     the voltage of C at every step of the four sliders and with 24 mixtures of them, read back from the drawing. The sentences too.
//   goal    the time to 5 V for every goal, and the goal that never gets there.
//   fade    both charts at every release time. The marks at 5% and at one thousandth stand where the walk finds them.
//   vca     the chain from the voltage to the gain and the two waves at every step, from the currents of the circuit.
//   start   which wave clicks with a short attack. The spectrum of the first moment, against the held tone.
//   first   the first 50 ms of a note at every attack, read back from the drawing, and the height of the first peak.
//   table   the switching times of the table for Circuit Toy with another RA, and the values that the simulator gave.
//   words   every number of the text, the marked numbers, the two typed answers and the choice question.
//   build   the circuit drawn above the first table. Each part is at the nodes of its row, and each name stands beside its own wire.
//   repair  where C comes to rest when one of the switches fails. The interview answer has to draw the right conclusion.
//
//   --browser   tools/lab-tour.js uses the five silent figures in two windows. Picture, control and sentence are in view together, and no height jumps.
//               It opens the lesson by its address, so the module has to be in assets/curriculum.js. Another place: require this file and call browser({ root, file, hash }).
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), promises = require('./fixtures/music-promises'), { netsOf, partsOf } = require('./drawn-circuit'), small = require('./fixtures/small-page');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-03.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const TOP = 5, GOAL = 7.5, OHMS = [22, 47, 100, 220, 470], KEY = 1, END = 2.5, STEP = 1e-4;       // V, V, kΩ, s, s, s
/* Volts across a capacitor of c µF. to(t) names the voltage at the far end of the resistor in kΩ that is connected at this moment. done(t, v, next) may stop a step early. */
function walk(until, c, to, done = (t, v, next) => next) { let v = 0; const list = [0]; for (let n = 0; n * STEP < until - STEP / 2; n++) { const [far, kilohm] = to(n * STEP), per = 1000 / (kilohm * c), half = v + (far - v) * per * STEP / 2; v = done(n * STEP, v, v + (far - half) * per * STEP); list.push(v); } return list; }
/* One note. S1 opens at 5 V, S2 closes then, and S3 closes when the key goes up. */
function note({ ra, rd, rs, rr, c = 1, key = KEY, until = END, goal = GOAL }) {
    let full = 0; const list = walk(until, c, t => t >= key - STEP / 2 ? [0, rr] : full ? [TOP * rs / 100, rd] : [goal, ra], (t, v, next) => { if (full || next < TOP) return next; full = t + STEP * (TOP - v) / (next - v); return TOP; });
    return { list, full, at: t => { const n = Math.min(list.length - 2, Math.max(0, Math.floor(t / STEP + 1e-9))); return list[n] + (list[n + 1] - list[n]) * Math.min(1, t / STEP - n); } };
}
/* The first time after from at which the curve has fallen to v. */
const below = (list, v, from = 0) => { for (let n = Math.round(from / STEP); n < list.length; n++) if (list[n] <= v) return n * STEP; return Infinity; };
const attackOf = (ra, c = 1) => note({ ra, rd: 100, rs: 0, rr: 100, c, key: 99, until: 1.3 * ra * c / 1000 }).full;
const decayOf = (rd, c = 1) => { const n = note({ ra: 1, rd, rs: 40, rr: 1, c, key: 99, until: 3.2 * rd * c / 1000 + 0.01 }); return below(n.list, 2 + 0.05 * 3, n.full) - n.full; };
const fallOf = (rr, share, c = 1) => { const n = note({ ra: 1, rd: 1, rs: 100, rr, c, key: 0.1, until: 0.1 + 7.2 * rr * c / 1000 }); return below(n.list, share * n.at(0.1), 0.1) - 0.1; };
/* The resistor in kΩ for a time that grows with it. */
const solve = (time, want) => { let lo = 0.1, hi = 2000; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (time(m) < want) lo = m; else hi = m; } return (lo + hi) / 2; };
/* The amplifier. 19.2/V is from the data sheet of the LM13700. The gain comes from the currents, for 1 V of tone. */
function stage(volts, load = 10, slope = 19.2) { const I = volts / 10e3, gm = slope * I, input = 1 / (100e3 + 1e3) * 1e3, out = gm * input * load * 1e3; return { I, gm, gain: out }; }

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`), close = (a, b, share, what) => near(a, b, share * Math.abs(b), what);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/&minus;/g, '−').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,)])/g, '$1').replace(/\( /g, '(').trim(), value = s => Number(s.replace('−', '-').replace(/,/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number)), letters = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => m[1]);
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), value(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.005 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => v0 + (p - p0) * per;
}
const axes = (svg, ...names) => names.map(name => marked(svg, name).map(t => t.tag + t.words).join()).join();
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], calls = [], sets = [], drawings = []; applyControlDefaults(html, document);
    const voice = { settings: {}, stop() {}, set(more) { sets.push({ ...more }); Object.assign(voice.settings, more); } };
    context.keepTask = spec => asked.push(spec); context.keepDrawing = spec => drawings.push(spec); context.SynthLab = { synth: (host, options) => { calls.push([host, JSON.parse(JSON.stringify(options))]); return voice; } };
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; if (typeof window !== "undefined") window.SynthLab = SynthLab; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { keepDrawing(spec); return draw.call(this, spec); }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, calls, sets, voice, el, fire, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const starts = (page, ...ids) => { for (const id of ids) { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), plain(m[1]), `#${id}: the page begins with another text`); } };
const seconds = (n, unit) => { assert(unit === 'ms' || unit === 's', `unit ${unit}`); return value(n) * (unit === 'ms' ? 1e-3 : 1); }, legible = svg => { const wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]); for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 9, 'letters below 9 pixels'); };
/* A curve of the drawing against a function, at each of its points. */
function follows(svg, name, X, Y, f, gap, what) { const list = points(one(svg, name)).map(p => [X(p[0]), Y(p[1])]); assert(list.length >= 100, `${what}: ${list.length} points`); for (const [x, y] of list) near(y, f(x), gap, `${what} at ${x.toFixed(3)}`); return list; }

// ---------- The instrument ----------
const START = { attack: 0.003, decay: 0.35, sustain: 0.25, release: 0.15 };
function real(options) { const w = small.start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', options) }) }); return { w, voice: w.tried.synth, words: () => w.$$('#synth text').map(t => t.textContent.replace(/\u00a0/g, ' ')), buttons: () => w.$$('#synth button').map(b => b.textContent.replace(/\u00a0/g, ' ').trim()) }; }
function voice(html) {
    const page = open(html); assert.equal(page.calls.length, 1, 'one instrument'); const [host, options] = page.calls[0]; assert.equal(host, 'm39-3-voice');
    assert.deepEqual([options.blocks, options.open, options.circuit], [['oscillator', 'envelope'], 'envelope', true], 'the instrument of the plan'); assert.equal(options.ready, undefined);
    const pressed = () => ['m39-3-pluck', 'm39-3-organ'].map(id => page.el(id).getAttribute('aria-pressed')).join(); for (const id of ['m39-3-pluck', 'm39-3-organ']) assert(html.includes(`id="${id}" aria-pressed="false"`), 'at the start, no button is on');
    assert.deepEqual(page.sets, [START], 'the start has to be that of the table'); page.press('m39-3-pluck'); assert.equal(pressed(), 'true,false'); page.press('m39-3-organ'); assert.equal(pressed(), 'false,true');
    // Measured for the plan. Other values would need the browser checks again.
    assert.deepEqual(page.sets.slice(1), [{ attack: 0.003, decay: 0.35, sustain: 0, release: 0.15 }, { attack: 0.05, decay: 0.3, sustain: 0.7, release: 0.1 }], 'the two buttons'); page.voice.settings.decay = 0.4; page.fire('m39-3-voice', 'input'); assert.equal(pressed(), 'false,false', 'a knob was moved');
    // The real instrument.
    const r = real(options); r.voice.set(page.sets[0]); const shown = r.words();
    const after = name => { const i = shown.indexOf(name); assert(i >= 0, `the drawing has no ${name}`); return shown[i + 1]; }, kilo = name => { const m = /^([\d.]+) kΩ$/.exec(after(name)); assert(m, `${name} ${after(name)}`); return Number(m[1]); };
    close(attackOf(kilo('RA')), START.attack, 0.04, 'RA at the start'); close(decayOf(kilo('RD')), START.decay, 0.005, 'RD at the start'); close(fallOf(kilo('RR'), 0.05), START.release, 0.005, 'RR at the start'); assert.equal(after('RS'), '25%');
    const table = page.words.slice(page.words.indexOf('Envelope RA, RD, RR and the three switches are the parts from the drawing')); for (const name of ['RA', 'RD', 'RR']) assert(table.includes(`${name} Resistor ${after(name)}`), `${name} of the table is not that of the instrument`); assert(table.includes(`V2 Voltage source ${TOP * START.sustain} V DC`));
    assert(page.words.includes('with Attack at 3 ms, Decay at 350 ms, Sustain at 25% and Release at 150 ms'));
    for (const name of ['Play', 'Keys', '3.3 µF', '10 µF', 'To the amplifier']) assert(r.buttons().includes(name), `the instrument has no button "${name}"`);
    tells(page, 'tap Play', 'tap “Keys” next to the word Envelope', 'choose 3.3 µF for C.', 'Then tap “To the amplifier”.', 'If you see the keyboard, tap “Circuit”.'); for (const part of ['S1', 'S2', 'S3', '×1', '7.5 V', '5 V']) assert(shown.includes(part), `the drawing has no ${part}`);
    r.w.click('#synth [data-view="amplifier"]'); const amp = r.words(); for (const part of ['RV', 'R1', 'R2', 'RL', 'gm', 'I', '500 µA', '100 kΩ', '1 kΩ']) assert(amp.includes(part), `the drawing of the amplifier has no ${part}`);
    // The attack that the text recommends has to be on the knob.
    const [low, high] = told(page, /Hold the lowest key, C3, with Attack at (\d+) ms and then at about (\d+) ms/); for (const ms of [low, high]) { const at = r.voice.settings.attack, best = Math.min(...Array.from({ length: 101 }, (_, p) => Math.abs(1000 * 0.002 * 1500 ** (p / 100) / ms - 1))); assert(at && best < (ms === low ? 0.001 : 0.05), `the knob Attack has no place near ${ms} ms`); }
    manners(page, options);
}
/* What the text says about the buttons, the knobs and the keys of the instrument. The real one has to do it. */
function manners(page, options) {
    const r = real(options), { w, voice: v } = r, say = q => w.text('#synth ' + q), root = w.$('#synth'), values = () => w.$$('#synth output').slice(-4).map(o => o.textContent.replace(/\u00a0/g, ' ')), way = '[data-circuit-of="envelope"]', C = w.box.SynthCircuits; v.set(page.sets[0]);
    // The keyboard and the circuit take each other's place, and one button leads back and forth.
    tells(page, 'The keyboard takes the place of the circuit. The same button is now called “Circuit” and brings the circuit back.', 'A drawing below the four knobs shows the circuit behind them.', 'While this drawing is open, each knob shows the value of its resistor. Otherwise, it shows its time or its level.');
    const shut = () => [say(way), w.$('#synth .sd-circuit').hidden, root.hasAttribute('data-circuit')]; assert.deepEqual(shut(), ['Keys', false, true]); assert(values().every(s => / kΩ$/.test(s)), values().join()); assert(say('[data-panel="envelope"]').startsWith('Envelope'), 'the head of the knobs');
    w.click('#synth ' + way); assert.deepEqual(shut(), ['Circuit', true, false]); assert(/^[\d.]+ ms,[\d.]+ ms,[\d.]+%,[\d.]+ ms$/.test(values().join()), values().join()); w.click('#synth ' + way); assert.deepEqual(shut(), ['Keys', false, true]);
    { w.click('#synth [data-view="amplifier"]'); assert.equal(w.$('#synth .sd-circuit').hidden, false); assert(/^[\d.]+ ms,[\d.]+ ms,[\d.]+%,[\d.]+ ms$/.test(values().join()), 'the knobs beside the drawing of the amplifier: ' + values().join()); w.click('#synth [data-view="envelope"]'); assert(values().every(s => / kΩ$/.test(s)), values().join()); }
    // A knob closes its switch in the drawing. The list of the stages names the same switches.
    tells(page, 'Touch a knob, and the drawing closes its switch. A tap on a part explains it.');
    for (const [knob, name] of [['attack', 'S1'], ['decay', 'S2'], ['sustain', 'S2'], ['release', 'S3']]) { w.$('#synth-' + knob).focus(); assert.equal(w.$('#synth .sd-draw').innerHTML, C.svg('envelope', v.settings, knob), knob); const shape = C.CIRCUITS.envelope, on = shape.draw(shape.parts(v.settings), v.settings, knob).parts.filter(p => p.pressed).map(p => p.id); assert.equal(on.join(), name, knob); const stage = new RegExp(`<li><strong>${knob}\\.</strong>([^\\n]*)`, 'i').exec(page.html); assert(stage && new RegExp(name + ' (closes|stays closed)').test(stage[1]), `the text closes another switch for ${knob}`); }
    w.$('#synth [data-part="buffer"]').fire('keydown', { key: 'Enter' }); assert(/copies the voltage of RS/.test(say('.sd-also')), 'a tap on a part'); tells(page, 'the potentiometer RS and the box with ×1');
    // Another capacitor: the line above the drawing has the new time, and the page lowers the sound.
    const time = () => { const m = /= ([\d.]+) (ms|s)$/.exec(say('.sd-sum')); assert(m, say('.sd-sum')); return seconds(m[1], m[2]); }; w.$('#synth-release').focus(); const before = time(); w.click('#synth [data-pick="envelopeC"][data-value="3.3"]'); close(time() / before, 3.3, 0.005, 'the line above the drawing'); assert(w.$('#synth .sd-circuit').innerHTML.indexOf('sd-sum') < w.$('#synth .sd-circuit').innerHTML.indexOf('sd-draw'), 'the line stands above the drawing');
    tells(page, 'After you touch Attack, Decay or Release, the formula in the instrument shows the new time. The page also turns the sound down, because notes that fade more slowly carry more power.');
    // The power of a held note over its first 0.4 s, with both capacitors. The page has to take back just that.
    { const even = c => w.box.SynthLab.engine.even({ envelope: true, filter: false, envelopeC: c }), power = c => { const { list } = note({ ra: 0.1, rd: solve(decayOf, START.decay), rs: 100 * START.sustain, rr: 1, c, key: 9, until: 0.4 }); return list.reduce((s, v) => s + v * v, 0) / list.length; }; assert(power(3.3) > 1.2 * power(1), 'the slower note has no more power'); assert(even('3.3') < 0.9 * even('1'), 'the page does not lower the sound'); close(even('3.3') / even('1'), Math.sqrt(power(1) / power(3.3)), 0.02, 'how far the page turns the sound down'); }
    // While the tune plays, a key moves it. C3 is the lowest key.
    tells(page, 'Tap Stop first. While the tune plays, a key only moves the tune up or down.'); w.click('#synth [data-do="play"]'); const lit = () => w.$$('#synth [data-key]').filter(k => k.hasAttribute('data-down')).map(k => Number(k.dataset.key)); w.click('#synth [data-key="5"]', { detail: 0 }); assert.equal(v.settings.root, 5); assert(lit().length && lit().every(k => k === 5), 'the tune has moved'); w.click('#synth [data-do="stop"]'); assert.deepEqual(lit(), []);
    assert.equal(w.$$('#synth [data-key]').map(k => [Number(k.dataset.key), k.getAttribute('aria-label')]).sort((a, b) => a[0] - b[0])[0][1], 'C3', 'the lowest key');
    // The picture: the wave on the left, the harmonics on the right.
    tells(page, 'In the left half of the picture above the knobs, the wave gets lower while a note fades. The right half shows the harmonics of the tone, the low ones on the left.', 'The two buttons leave this out.'); { const all = root.innerHTML; assert(all.indexOf('sd-screen') > 0 && all.indexOf('sd-screen') < all.indexOf('data-knob="attack"'), 'the picture stands above the knobs'); assert(page.sets.slice(1).every(s => !('wave' in s)), 'the two buttons change the wave'); } assert(/^Left: the wave .* Right: its spectrum from 50 hertz to 16 kilohertz\.$/.test(attr(w.$('#synth .sd-screen').innerHTML, 'aria-label')), 'the two halves of the picture');
    // The tune: how long it holds a key, and what is left of the two notes then and at the next key.
    tells(page, 'The instrument starts with a sound between a plucked string and an organ.', 'With “Plucked”, each note starts to fade at once. With “Organ”, it keeps most of its level and then stops.'); const [pluck, organ] = page.sets.slice(1, 3), beat = 30 / options.start.tempo, sound = s => note({ ra: solve(attackOf, s.attack), rd: solve(decayOf, s.decay), rs: 100 * s.sustain, rr: solve(k => fallOf(k, 0.05), s.release), key: 0.6 * beat, until: beat });
    assert.equal(options.start.tempo, 60); assert(START.sustain > pluck.sustain && START.sustain < organ.sustain); assert(sound(pluck).full < 0.005 && sound(pluck).at(0.6 * beat) < 0.1 * TOP, 'a plucked note fades at once'); assert(sound(organ).at(0.6 * beat) > 0.65 * TOP && sound(organ).at(beat) < 0.05 * TOP, 'an organ note keeps its level and stops');
}

// ---------- The first moment of a note ----------
/* What a start adds above 1,000 Hz. A Hann window of 10 ms moves over the start of the lowest key, and the strongest place counts, in dB against the whole tone. The mean over 8 phases. */
const SHAPES = { sawtooth: n => 2 / (Math.PI * n), square: n => n % 2 ? 4 / (Math.PI * n) : 0, triangle: n => n % 2 ? 8 / (Math.PI * n) ** 2 * (n % 4 === 1 ? 1 : -1) : 0, sine: n => n === 1 ? 1 : 0 };
const RATE = 48000, WIN = 480, TURN = Array.from({ length: WIN }, (_, i) => 2 * Math.PI * i / WIN), COS = TURN.map(Math.cos), SIN = TURN.map(Math.sin);
function bright(shape, attack) {
    const hz = 440 * 2 ** (-21 / 12), on = WIN, length = 3 * WIN, places = attack ? Array.from({ length: 21 }, (_, k) => 48 * k) : [WIN], high = places.map(() => 0); let whole = 0;
    for (let p = 0; p < 8; p++) {
        const held = new Float64Array(length); for (let n = 1; n * hz < 12000; n++) { const a = SHAPES[shape](n); if (a) for (let i = 0; i < length; i++) held[i] += a * Math.sin(2 * Math.PI * n * (hz * i / RATE + (p + 0.37) / 8)); }
        const x = held.map((v, i) => { const t = (i - on) / RATE; return !attack || t >= attack ? v : t < 0 ? 0 : v * 1.5 * (1 - 3 ** (-t / attack)); }), power = (from, y, low, top) => { let sum = 0; for (let k = low; k <= top; k++) { let re = 0, im = 0; for (let i = 0; i < WIN; i++) { const v = y[from + i] * (0.5 - 0.5 * COS[i]), j = k * i % WIN; re += v * COS[j]; im += v * SIN[j]; } sum += re * re + im * im; } return sum; };
        whole += power(WIN, held, 1, 120); places.forEach((at, k) => { high[k] += power(at, x, 10, 120); });
    }
    return 10 * Math.log10(Math.max(...high) / whole);
}
function start(html) {
    const page = open(html), item = /“A short attack makes every note click\.” An attack of (\d+) ms does add high tones, but they are weak\. With a (\w+), a wave without harmonics, they stand out and can be heard as a click\. The (\w+), the (\w+) and the (\w+) of this instrument have stronger high tones of their own, so nothing new stands out\./.exec(page.words); assert(item, 'the item about the click is missing');
    const [, ms, bare, ...own] = item, attack = Number(ms) / 1000; assert.deepEqual(own, ['sawtooth', 'square', 'triangle']); assert(SHAPES[bare], bare); const added = bright('sine', attack);
    assert(bright(bare, attack) > bright(bare) + 20, `on a ${bare}, the start does not stand out`); for (const shape of own) { const held = bright(shape); assert(added < held - 3, `the ${shape} has no stronger high tones`); assert(bright(shape, attack) < held + 0.5, `a start of ${ms} ms adds high tones to the ${shape}`); }
    assert(!/\bedge\b/.test(page.words), 'an edge that contains harmonics'); for (const shape of own) assert(bright(shape, 0.02) < bright(shape) + 0.5);
    { const [a, hz, b, turns] = told(page, /“An attack of 2 ms sounds like one of 20 ms\.” In (\d+) ms, the lowest key with its (\d+) Hz gets through about a quarter of a period, so the note is there at once with all its harmonics\. In (\d+) ms, it gets through ([\d.]+) periods/); near(a / 1000 * hz, 0.25, 0.03, 'share of a period'); near(hz, 440 * 2 ** (-21 / 12), 0.5, 'C3'); near(turns, b / 1000 * hz, 0.05, 'periods'); }
}

/* The chart of the first 50 ms: a sawtooth that crosses 0 when the key goes down, times the voltage of C. */
function first(html) {
    const page = open(html), svg = () => page.svg('m39-3-first-view'), lines = () => axes(svg(), 'first-share', 'first-time') + one(svg(), 'first-short'), hz = 440 * 2 ** (-21 / 12); starts(page, 'm39-3-first-say', 'm39-3-first-a-val');
    const same = lines(), X = scale(svg(), 'first-time', 'x'), Y = scale(svg(), 'first-share', 'y'); legible(svg()); tells(page, 'The chart shows the first 50 ms of this note. The dot marks the end of the attack.', 'Key C3, 131 Hz, sawtooth', 'a real note can start at any point of a tooth. The chart shows one case, with Sustain at 100%.');
    for (const line of ['tone in %', 'voltage of C in % of 5 V', 'gray: Attack 2 ms']) assert(letters(svg()).includes(line), `the chart has no name "${line}"`);
    /* C at the time in ms, in % of 5 V, for an attack in ms. The resistor belongs to this attack with 1 µF. */
    const level = attack => { const ra = attack / 1000 / attackOf(1000) * 1000, fine = note({ ra, rd: 1, rs: 100, rr: 1, key: 9, until: 0.051 }); return ms => 100 * fine.at(ms / 1000) / TOP; };
    const wave = (name, C, what) => { const list = points(one(svg(), name)).map(p => [X(p[0]), Y(p[1])]); assert(list.length > 150, what); let top = 0, drops = 0; for (const [i, [ms, y]] of list.entries()) { const turns = ms * hz / 1000 + 0.5, edge = Math.abs(turns - Math.round(turns)) < 0.012 && Math.round(turns) > 0, tooth = 2 * (turns - Math.floor(turns)) - 1; if (edge) near(Math.abs(y), C(ms), 3.5, `${what}, edge at ${ms.toFixed(1)} ms`); else near(y, C(ms) * tooth, 2, `${what} at ${ms.toFixed(1)} ms`); if (i && y < list[i - 1][1] - 5 && ms - list[i - 1][0] < 0.05) drops++; if (ms < 500 / hz + 0.02) top = Math.max(top, y); } assert.equal(drops, Math.floor(0.05 * hz + 0.5), `${what}: teeth`); near(list.at(-1)[0], 50, 0.1, 'end of the chart'); return top; };
    wave('first-short', level(2), 'the gray tone'); const peaks = [];
    for (let a = 2; a <= 40; a += 2) {
        page.set('m39-3-first-a', a); assert.equal(lines(), same, 'a scale or the gray tone has moved'); const C = level(a), top = wave('first-tone', C, `the tone with ${a} ms`), say = page.text('m39-3-first-say'), m = /^An attack of (\d+) ms lasts ([\d.]+) periods of this tone\. The first peak gets to (\d+)% of the full height\.$/.exec(say); assert(m, say);
        assert.equal(Number(m[1]), a); close(Number(m[2]), a * hz / 1000, 0.004, 'periods'); near(Number(m[3]), C(500 / hz), 1.1, `the first peak with ${a} ms`); near(top, Number(m[3]), 2, 'the peak in the drawing'); peaks.push(Number(m[3]));
        for (const [ms, y] of points(one(svg(), 'first-level')).map(p => [X(p[0]), Y(p[1])])) near(y, C(ms), 2, `the voltage of C at ${ms.toFixed(1)} ms with ${a} ms`); const dot = one(svg(), 'first-full'); near(X(num(dot, 'cx')), a, 0.1, 'the dot'); near(Y(num(dot, 'cy')), 100, 0.5, 'the dot'); assert.equal(page.text('m39-3-first-a-val'), a + ' ms');
    }
    assert(peaks[0] === 100 && peaks.at(-1) < 20 && peaks.every((p, i) => !i || p <= peaks[i - 1]), 'a longer attack makes the first peak lower');
}

// ---------- The table for Circuit Toy with another RA ----------
/* Volts on C1 at each step. All switches may be closed at once, and each has 1 Ω. */
function bench({ ra, rd = 117e3, rr = 50e3, c = 1e-6, g1, g2, until = 1.5 }) { let v = 0; const list = [0]; for (let n = 0; n * STEP < until; n++) { const t = (n + 0.5) * STEP, on = [[t < g1, 7.5, ra], [t > g2[0] && t < g2[0] + g2[1], 1.25, rd], [t > 1, 0, rr]].filter(s => s[0]), G = on.reduce((s, [, , r]) => s + 1 / (r + 1), 0), I = on.reduce((s, [, far, r]) => s + far / (r + 1), 0); if (G) v = I / G + (v - I / G) * Math.exp(-STEP * G / c); list.push(v); } return t => list[Math.round(t / STEP)]; }
function table(html) {
    const page = open(html), [ra, g1, delay, width] = told(page, /For RA = (\d+) kΩ, G1 gets a width of (\d+) ms, and G2 gets a delay of (\d+) ms and a width of (\d+) ms\./).map(v => v / 1000), ohms = ra * 1e6; tells(page, 'set the width of G1 and the delay of G2 to the new attack time, 1.1 · RA · C1. Shorten the width of G2 too');
    const good = bench({ ra: ohms, g1, g2: [delay, width] }), bad = bench({ ra: ohms, g1, g2: [delay, 0.997] }); near(good(g1), TOP, 0.02, 'the attack has to end at 5 V'); near(good(1.05), good(1) * Math.exp(-1), 0.003, 'the release'); near(good(1.1), good(1) * Math.exp(-2), 0.003, 'the release'); assert(bad(1.1) > 2 * good(1.1), 'the old width would not matter');
    const printed = bench({ ra: 2730, g1: 0.003, g2: [0.003, 0.997] }); for (const [t, v] of [[0.35, 1.443], [1.05, 0.46], [1.15, 0.062]]) near(printed(t), v, 0.002, `the simulator at ${t} s`);
    // Nothing opens S1 at 5 V. With a smaller RA and the old width, C1 goes past it.
    tells(page, 'The times of the pulse sources are fixed, so S1 does not open by itself when C1 reaches 5 V.'); assert(bench({ ra: 1000, g1: 0.003, g2: [0.003, 0.997] })(0.003) > 6, 'S1 opens at 5 V');
    // The words that all lessons with a building table share, and values that the program reads to their end. It stops at a comma.
    for (const same of ['<summary>First time in Circuit Toy? It is a free program for Windows.</summary>', 'To see a voltage on the scope, press <strong>P</strong> and click a pin.', 'click its <strong>Part row</strong> until']) assert.equal(html.split(same).length, 2, `once in the lesson: ${same}`);
    tells(page, 'Circuit Toy simulates circuits on a PC, which you need for this section and the next one. On a phone, go on with “Practice”.', 'Points with the same node name are connected.'); assert(html.indexOf('go on with “Practice”') < html.indexOf('<h3>Practice</h3>')); { const from = html.indexOf('<!-- toy: synth-envelope -->'), part = html.slice(from, html.indexOf('<h3>Practice</h3>')); assert(from > 0 && part.length > 5000); assert(!/\d,\d/.test(part), 'a value with a comma'); }
    // The three pulse sources against what the text says about them.
    const row = name => { const m = new RegExp(`\\b${name} Voltage source pulse from (\\d) (?:V \\(V_low\\) )?to (\\d)(?: V)?(?: \\(V_high\\))?, delay (\\d+)(?: ms)?, width (\\d+) (ms|s), period (\\d) s`).exec(page.words); assert(m, 'the row of ' + name); return { low: Number(m[1]), high: Number(m[2]), from: Number(m[3]) / 1000, width: seconds(m[4], m[5]), period: Number(m[6]) }; }, [G1, G2, G3] = ['G1', 'G2', 'G3'].map(row), at = (g, t) => t > g.from && t < g.from + g.width ? g.high : g.low;
    const [key, every] = told(page, /G1, G2 and G3 move the switches, as if somebody pressed a key for (\d) s and did that every (\d) s\. CTL is the control pin of a switch, and IN and OUT are its two ends\. CTL closes the switch at 5 V and opens it at 0 V\. G3 works the other way around, so that S3 is open while the key is down\./); assert.deepEqual([G1, G2, G3].map(g => g.period), [every, every, every]); near(G2.from + G2.width, key, 1e-9, 'S2 opens with the key'); near(G1.width, G2.from, 1e-9, 'S2 closes when S1 opens');
    for (const [t, closed] of [[0.001, '100'], [0.5, '010'], [1.5, '001']]) assert.equal([G1, G2, G3].map(g => at(g, t) === TOP ? 1 : 0).join(''), closed, `the switches at ${t} s`);
}

// ---------- The drawing above the first table for Circuit Toy ----------
function build(html) {
    const page = open(html), from = html.indexOf('<!-- toy: synth-envelope -->'), card = html.slice(from, html.indexOf('<!-- toy: synth-amplifier -->')), rows = [...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>[^<]*<\/td><td>[\s\S]*?<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => [m[1], plain(m[2])]);
    assert.deepEqual(rows.map(r => r[0]), ['V1', 'RA', 'S1', 'V2', 'RD', 'S2', 'RR', 'S3', 'C1', 'G1', 'G2', 'G3'], 'the rows of the table'); { const at = card.indexOf('id="m39-3-build-view"'); assert(at > 0 && at < card.indexOf('<table>') && !/<p>|<table>/.test(card.slice(at, card.indexOf('<div class="table-wrap">'))), 'the drawing stands directly in front of the table'); }
    tells(page, 'The drawing shows the whole circuit with the names from the table. The light blue names beside the wires are nodes, and the gray ones are the pins of the switches.', 'CTL is the control pin of a switch, and IN and OUT are its two ends.');
    assert.equal(page.drawings.length, 1, 'one circuit is drawn'); const [spec] = page.drawings, net = netsOf({ spec }), parts = partsOf({ spec }), grounds = parts.filter(p => p.type === 'ground').map(p => p.terminals.gnd), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), place = p => grounds.some(g => gap(g, p) < 1.5 || (net(g) !== null && net(g) === net(p))) ? 'ground' : net(p); legible(page.svg('m39-3-build-view'));
    assert.deepEqual([...parts.filter(p => p.type !== 'ground').map(p => p.label), ...spec.blocks.map(b => b.label)].sort(), rows.map(r => r[0]).sort(), 'the parts of the drawing');
    // The name of a node stands beside its wire. That tells which net it is.
    const nodes = [...new Set(rows.flatMap(([, connect]) => connect.replace(/\b(from|to|between|and|IN|OUT|CTL|ground)\b|,/g, ' ').trim().split(/\s+/)))], line = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 101 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 100, y: w[i][1] + (b[1] - w[i][1]) * k / 100 }))));
    const label = (name, near) => { const all = spec.texts.filter(t => t.text === name && (!near || gap(t, near) < 20)); assert.equal(all.length, 1, name + ' stands ' + all.length + ' times in the drawing'); return all[0]; }, at = new Map([['ground', 'ground']]); assert.equal(nodes.length, 9, nodes.join());
    for (const node of nodes) { const t = label(node), wire = line.reduce((a, b) => gap(b, t) < gap(a, t) ? b : a); assert(gap(wire, t) < 12, node + ' stands far from its wire'); assert.equal(t.color, '#6ee7ff', 'the color of ' + node); at.set(node, place(wire)); } assert.equal(new Set(at.values()).size, 10, 'two nodes are joined in the drawing');
    for (const [name, connect] of rows) {
        const box = spec.blocks.find(b => b.label === name), two = /^(from|between) (\w+) (?:to|and) (\w+)$/.exec(connect), three = /^IN (\w+), OUT (\w+), CTL (\w+)$/.exec(connect); assert(box ? three : two, name + ': ' + connect);
        if (box) { const pins = { IN: { x: box.x, y: box.y + box.h / 2 }, OUT: { x: box.x, y: box.y - box.h / 2 }, CTL: { x: box.x - box.w / 2, y: box.y } }; ['IN', 'OUT', 'CTL'].forEach((pin, i) => { assert.equal(label(pin, pins[pin]).color, '#9fb0c3', 'the color of ' + pin); assert.equal(place(pins[pin]), at.get(three[i + 1]), name + ' is drawn with ' + pin + ' at another node than ' + three[i + 1]); }); continue; }
        const part = parts.find(p => p.label === name).terminals, ends = 'plus' in part ? [place(part.plus), place(part.minus)] : [place(part.a), place(part.b)], want = [at.get(two[2]), at.get(two[3])]; assert(!ends.includes(null), name + ' hangs in the air'); assert.equal('plus' in part, two[1] === 'from', name + ' has another symbol'); if (two[1] === 'between') { ends.sort(); want.sort(); } assert.deepEqual(ends, want, name + ' is drawn at other nodes than ' + connect);
    }
}

// ---------- The repair ----------
/* C a long time after the key went up, in V, with some of the switches closed. Release is at 2 ms, its shortest. */
function repair(html) {
    const page = open(html), rr = solve(k => fallOf(k, 0.05), 0.002), ra = solve(attackOf, START.attack), rest = (closed, rs, decay = START.decay) => { const way = { S1: [GOAL, ra], S2: [TOP * rs / 100, 1000 * decay / 3], S3: [0, rr] }, on = closed.map(s => way[s]); return on.reduce((s, [v, r]) => s + v / r, 0) / on.reduce((s, [, r]) => s + 1 / r, 0); };
    tells(page, 'Its notes never stop, although Release is at its shortest position.', 'I press a key, let it go and measure the voltage of C. If it stays up, I turn RS. If C follows, S2 is closed and S3 is open, as if the key were still down. So I check the key and its signal.', 'If C does not follow, S1 may still charge it. Otherwise, S3, its control signal or the path through RR to ground has failed.', 'If C falls to 0 V, the envelope works, and I look at the amplifier.');
    for (const rs of [25, 50, 100]) { near(rest(['S2'], rs), TOP * rs / 100, 1e-9, 'C follows RS'); assert(rest(['S2', 'S3'], rs, 0.01) < 0.2 * TOP * rs / 100, 'a stuck S2 alone would hold the note'); near(rest(['S1', 'S3'], rs), rest(['S1', 'S3'], 25), 1e-9, 'with S1 closed, C does not follow RS'); assert(rest(['S1', 'S3'], rs) > 1, 'S1 does not hold the note'); near(rest(['S3'], rs), 0, 1e-9, 'a good envelope'); }
}

// ---------- The voltage of C ----------
const HOME = { ra: 2, rd: 2, rs: 4, rr: 2 };
function cap(html) {
    const page = open(html), svg = () => page.svg('m39-3-cap-view'), lines = () => axes(svg(), 'cap-volts', 'cap-time') + one(svg(), 'cap-key') + one(svg(), 'cap-start');
    starts(page, 'm39-3-cap-say', ...Object.keys(HOME).map(k => `m39-3-cap-${k}-val`)); const first = lines(), begin = svg(), X = scale(svg(), 'cap-time', 'x'), Y = scale(svg(), 'cap-volts', 'y'); legible(svg());
    { const r = one(svg(), 'cap-key'); near(X(num(r, 'x')), 0, 0.01, 'the key goes down'); near(X(num(r, 'x') + num(r, 'width')), KEY, 0.01, 'the key goes up'); tells(page, 'The chart shows the voltage of C. The key is down for the first second.', 'Below the chart you may read 1.1 or 3. The next section explains both.'); }
    const parts = at => ({ ra: OHMS[at.ra], rd: OHMS[at.rd], rs: at.rs * 10, rr: OHMS[at.rr] }), show = at => { for (const [k, v] of Object.entries(at)) page.el('m39-3-cap-' + k).value = String(v); };
    function look(at, k) {
        show(at); page.fire('m39-3-cap-' + k, 'input'); const p = parts(at), n = note(p), where = JSON.stringify(p), curve = Object.fromEntries(['S1', 'S2', 'S3'].map(s => [s, follows(svg(), 'cap-' + s, X, Y, n.at, 0.035, `${s} with ${where}`)]));
        near(curve.S1[0][0], 0, 0.01, 'start'); near(curve.S1.at(-1)[0], n.full, 0.01, `end of the attack with ${where}`); near(curve.S1.at(-1)[1], TOP, 0.02, 'S1 opens at 5 V'); near(curve.S2.at(-1)[0], KEY, 0.01, 'S2 opens with the key'); near(curve.S3.at(-1)[0], END, 0.02, 'end of the chart');
        for (const [a, b] of [['S1', 'S2'], ['S2', 'S3']]) { near(curve[a].at(-1)[0], curve[b][0][0], 0.005, 'gap in the curve'); near(curve[a].at(-1)[1], curve[b][0][1], 0.02, 'jump in the curve'); }
        { const up = walk(KEY, 1, () => [GOAL, p.ra]); follows(svg(), 'cap-beyond', X, Y, t => up[Math.min(up.length - 1, Math.round(t / STEP))], 0.035, `the way past 5 V with ${where}`); }
        assert.equal(lines(), first, `a scale or the start has moved with ${where}`); for (const r of ['ra', 'rd', 'rr']) assert.equal(page.text(`m39-3-cap-${r}-val`), p[r] + ' kΩ'); assert.equal(page.text('m39-3-cap-rs-val'), p.rs + '%');
        const say = page.text('m39-3-cap-say'), short = n.full + decayOf(p.rd) > KEY, sum = (letter, factor) => { const m = new RegExp(`^With ${letter} = (\\d+) kΩ, the (?:attack|decay|release) takes ${factor} × (\\d+) kΩ × 1 µF = ([\\d.]+) (ms|s)\\.`).exec(say); assert(m, say); assert.deepEqual([m[1], m[2]], [String(p[k]), String(p[k])]); return seconds(m[3], m[4]); };
        if (k === 'ra') { close(sum('RA', '1\\.1'), n.full, 0.004, 'attack'); assert(say.endsWith('Then C is at 5 V.')); }
        else if (k === 'rr') { close(sum('RR', '3'), fallOf(p.rr, 0.05), 0.004, 'release'); assert(say.endsWith('Then 5% is left.')); }
        else if (k === 'rd') { if (p.rs === 100) assert(/no decay/.test(say), say); else { close(sum('RD', '3'), decayOf(p.rd), 0.004, 'decay'); assert(say.endsWith(short ? 'The key goes up before that.' : 'Then 5% of the way is left.'), say); } }
        else if (p.rs === 100) assert(/no decay/.test(say) && Math.min(...curve.S2.map(v => v[1])) > 4.97, say);
        else { const m = /^With RS at (\d+)%, C falls toward ([\d.]+) V(.*)$/.exec(say); assert(m, say); assert.equal(m[1], String(p.rs)); near(value(m[2]), TOP * p.rs / 100, 1e-9, 'level'); assert.equal(m[3].startsWith(', but the key goes up first'), short, say); if (!short) near(n.at(KEY), value(m[2]), 0.05 * TOP, 'the level is reached'); }
    }
    { const n = note(parts(HOME)); const list = points(one(svg(), 'cap-start')).map(p => [X(p[0]), Y(p[1])]); for (const [x, y] of list) near(y, n.at(x), 0.035, `the dashed start at ${x.toFixed(3)}`); }
    let looks = 0; for (const k of Object.keys(HOME)) for (let v = 0; v < (k === 'rs' ? 11 : 5); v++, looks++) look({ ...HOME, [k]: v }, k);
    for (const ra of [0, 4]) for (const rd of [0, 4]) for (const rs of [0, 5, 10]) for (const [rr, k] of [[0, 'rd'], [4, 'rs']]) { look({ ra, rd, rs, rr }, k); looks++; }
    page.press('m39-3-cap-reset'); assert.equal(svg(), begin, 'Reset has to bring the start back'); assert(letters(svg()).includes('gray: first settings') && letters(svg()).includes('dotted: S1 stays closed'));
    // The names have the colors of their parts of the curve.
    { const names = marked(svg(), 'cap-name'), color = (tag, at) => attr(tag, at); assert.deepEqual(names.map(n => n.words).sort(), ['S1: attack', 'S2: decay and sustain', 'S3: release']); for (const { tag, words } of names) assert.equal(color(tag, 'fill'), color(one(svg(), 'cap-' + words.slice(0, 2)), 'stroke'), words); assert.equal(new Set(names.map(n => color(n.tag, 'fill'))).size, 3); tells(page, 'Each part of the curve has the color of its name.', 'The unit µF (microfarad) is a millionth of a farad, and kΩ times µF gives ms.'); } starts(page, 'm39-3-cap-say');
    // The fold: a plucked note at 0% and an organ at 100%. RS changes neither the attack nor the release.
    assert(note({ ...parts(HOME), rs: 0 }).at(KEY) < 0.02 && note({ ...parts(HOME), rs: 100 }).at(KEY) === TOP || Math.abs(note({ ...parts(HOME), rs: 100 }).at(KEY) - TOP) < 0.01); assert.equal(note({ ...parts(HOME), rs: 0 }).full, note({ ...parts(HOME), rs: 100 }).full);
    return looks;
}

// ---------- The goal of the attack ----------
function goal(html) {
    const page = open(html), svg = () => page.svg('m39-3-goal-view'), lines = () => axes(svg(), 'goal-volts', 'goal-time') + one(svg(), 'goal-start'); starts(page, 'm39-3-goal-say', 'm39-3-goal-v-val');
    const first = lines(), X = scale(svg(), 'goal-time', 'x'), Y = scale(svg(), 'goal-volts', 'y'); legible(svg());
    for (let v = 5; v <= 10; v += 0.5) {
        page.set('m39-3-goal-v', v); assert.equal(lines(), first, 'a scale or the start has moved'); const up = walk(4, 1, () => [v, 1000]), when = up.findIndex(u => u >= TOP) * STEP, say = page.text('m39-3-goal-say'), curve = t => up[Math.min(up.length - 1, Math.round(t / STEP))];
        { const list = follows(svg(), 'goal-trace', X, Y, curve, 0.05, `the way toward ${v} V`), past = marked(svg(), 'goal-beyond').length; assert.equal(past, v > TOP ? 1 : 0); if (past) { near(list.at(-1)[0], when, 0.02, 'the solid line ends at 5 V'); near(list.at(-1)[1], TOP, 0.05, 'the solid line ends at 5 V'); const more = follows(svg(), 'goal-beyond', X, Y, curve, 0.05, 'the dotted line'); near(more[0][0], when, 0.02, 'the dotted line begins at 5 V'); near(more.at(-1)[0], 4, 0.02, 'the dotted line'); } else near(list.at(-1)[0], 4, 0.02, 'end of the chart'); assert.equal(letters(svg()).includes('dotted: S1 closed'), v > TOP); for (const name of ['gray: goal 7.5 V', 'time constants']) assert(letters(svg()).includes(name), name); } if (v === GOAL) follows(svg(), 'goal-start', X, Y, curve, 0.05, 'the dashed start');
        if (v > TOP) { const m = /^With a goal of ([\d.]+) V, C reaches 5 V after ([\d.]+) times R · C\.$/.exec(say); assert(m, say); assert.equal(Number(m[1]), v); close(Number(m[2]), when, 0.005, `time to 5 V with ${v} V`); near(X(num(one(svg(), 'goal-when'), 'x1')), when, 0.02, 'mark at 5 V'); assert(letters(svg()).includes('S1 opens')); }
        else { assert(when < 0, 'a goal of 5 V never gets there'); const m = /^With a goal of 5 V, C does not reach 5 V\. After 4 times R · C, it is at ([\d.]+) V\.$/.exec(say); assert(m, say); near(Number(m[1]), up.at(-1), 0.0051, 'after four times R · C'); assert.equal(marked(svg(), 'goal-when').length, 0); assert(letters(svg()).includes('S1 never opens')); }
    }
}

// ---------- The fall after the key goes up ----------
function fade(html) {
    const page = open(html), svg = () => page.svg('m39-3-fade-view'), lines = () => axes(svg(), 'fade-share', 'fade-db', 'fade-time') + one(svg(), 'fade-start-share') + one(svg(), 'fade-start-db'); starts(page, 'm39-3-fade-say', 'm39-3-fade-t-val');
    const first = lines(), X = scale(svg(), 'fade-time', 'x'), P = scale(svg(), 'fade-share', 'y'), D = scale(svg(), 'fade-db', 'y'); legible(svg()); const gaps = [];
    tells(page, 'The yellow line marks the end of the release, and the violet line marks the moment when the note is 60 dB down. Move Release to 1 s and watch the gap between them grow.');
    for (let step = 1; step <= 10; step++) {
        page.set('m39-3-fade-t', step); assert.equal(lines(), first, 'a scale or the start has moved'); const T = step / 10, say = page.text('m39-3-fade-say'), m = /^A release of ([\d.]+) s needs RR = ([\d.]+) s ÷ \(3 × 1 µF\) = ([\d.]+) kΩ\. The note is 60 dB down after ([\d.]+) s\.$/.exec(say); assert(m, say); assert.deepEqual([Number(m[1]), Number(m[2])], [T, T]);
        const rr = Number(m[3]), five = fallOf(rr, 0.05), gone = fallOf(rr, 0.001); close(five, T, 0.004, `RR for ${T} s`); close(Number(m[4]), gone, 0.004, `60 dB with ${T} s`);
        const fall = walk(END, 1, (t, v) => [0, rr]).length && (() => { let v = 100; const list = [v]; for (let n = 0; n * STEP < END; n++) { const per = 1000 / rr, half = v - v * per * STEP / 2; v -= half * per * STEP; list.push(v); } return t => list[Math.min(list.length - 1, Math.round(t / STEP))]; })();
        const low = follows(svg(), 'fade-curve-share', X, P, fall, 0.6, `percent with ${T} s`), log = follows(svg(), 'fade-curve-db', X, D, t => 20 * Math.log10(fall(t) / 100), 0.5, `decibels with ${T} s`); near(low.at(-1)[0], END, 0.02, 'the upper curve has to reach the end'); assert(log.at(-1)[1] < -79 || log.at(-1)[0] > END - 0.02, 'the lower curve ends too early'); assert(letters(svg()).includes('gray: release 0.5 s')); gaps.push(gone - five); for (const [name, color] of [['fade-five', '#fbbf24'], ['fade-gone', '#a78bfa']]) for (const l of marked(svg(), name)) assert.equal(attr(l.tag, 'stroke'), color, `color of ${name}`);
        for (const [name, when] of [['fade-five', five], ['fade-gone', gone]]) { const all = marked(svg(), name); assert.equal(all.length, 2, name); for (const l of all) { near(X(num(l.tag, 'x1')), when, 0.015, `${name} with ${T} s`); assert.equal(num(l.tag, 'x1'), num(l.tag, 'x2'), 'a line that marks a moment is upright'); } }
    }
    assert(gaps[9] > 1.9 * gaps[4], 'the gap does not grow');
}

// ---------- The amplifier ----------
function vca(html) {
    const page = open(html), svg = () => page.svg('m39-3-vca-view'), lines = () => axes(svg(), 'vca-volts', 'vca-time') + one(svg(), 'vca-in'); starts(page, 'm39-3-vca-say', 'm39-3-vca-v-val');
    const first = lines(), X = scale(svg(), 'vca-time', 'x'), Y = scale(svg(), 'vca-volts', 'y'), tone = ms => Math.sin(2 * Math.PI * 440 * ms / 1000); legible(svg()); follows(svg(), 'vca-in', X, Y, tone, 0.02, 'the tone in front of the amplifier');
    for (let v = 0; v <= 5; v += 0.25) {
        page.set('m39-3-vca-v', v); assert.equal(lines(), first, 'a scale has moved'); const s = stage(v), say = page.text('m39-3-vca-say'), names = letters(svg()), after = name => names[names.indexOf(name) + 1], read = (name, unit) => { const m = new RegExp(`^([\\d.]+)${unit}$`).exec(after(name)); assert(m, `${name}: ${after(name)}`); return Number(m[1]); };
        near(read('C', ' V'), v, 1e-9, 'voltage of C'); near(read('I', ' µA'), s.I * 1e6, 0.5, 'I'); close(read('gm', ' mS'), s.gm * 1e3, 0.006, 'gm'); close(read('gain', ''), s.gain, 0.006, 'gain'); assert.equal(marked(svg(), 'vca-box').length, 4);
        const out = follows(svg(), 'vca-out', X, Y, ms => s.gain * tone(ms), 0.02, `the tone behind the amplifier at ${v} V`); near(out.at(-1)[0], 5, 0.02, 'end of the chart');
        if (v) { const m = /^With ([\d.]+) V on C, the gain is ([\d.]+)\. The tone swings ([\d.]+) V up and down\.$/.exec(say); assert(m, say); assert.equal(Number(m[1]), v); close(Number(m[2]), s.gain, 0.006, 'gain in the sentence'); assert.equal(m[3], m[2]); } else assert.equal(say, 'With 0 V on C, the current I and the gain are 0. The tone is gone.');
    }
    for (const step of ['÷ RV', '× 19.2/V', '× RL ÷ 101']) assert(letters(svg()).includes(step), `the picture does not say ${step}`);
}

// ---------- The text ----------
function words(html) {
    const page = open(html), [, options] = page.calls[0], r = real(options); r.voice.set(page.sets[0]); const list = [{ host: 'm39-3-voice', kind: 'synth', blocks: options.blocks, settings: { ...r.voice.settings } }];
    // The marked numbers. The resistor belongs to the knob, so a larger C makes every time longer.
    const found = promises.find(html), kinds = { attack: s => attackOf(solve(attackOf, s.attack), s.c), decay: s => decayOf(solve(decayOf, s.decay), s.c), release: s => fallOf(solve(k => fallOf(k, 0.05), s.release), 0.05, s.c), fade: s => fallOf(solve(k => fallOf(k, 0.05), s.release), 0.001, s.c) };
    assert(found.length >= 8, `${found.length} marked numbers`); for (const p of found) { const { goal, set } = promises.read(p.kind, p.at, p.text, list), s = { ...set.set, c: Number(set.set.envelopeC) }, own = p.kind === 'level' ? 100 * s.sustain : 1000 * kinds[p.kind](s); close(goal, own, 0.004, `${p.kind} "${p.text}"`); }
    // How C gets there.
    { const [far, n] = told(page, /the distance to the goal shrinks to (\d+)%\. Lesson 31-6 derives this number with calculus\. After three such times, 0\.37 × 0\.37 × 0\.37 = ([\d.]+)/); const up = walk(3, 1, () => [1, 1000]); near(100 * (1 - up[Math.round(1 / STEP)]), far, 0.5, 'after one R · C'); near(1 - up[Math.round(3 / STEP)], n, 0.0005, 'after three'); }
    tells(page, 'So 100 kΩ and 1 µF make an attack of 110 ms, but a decay of 300 ms.', 'At 40%, RS passes on 2 V of the 5 V', 'C charges through RA toward 7.5 V. At 5 V, the note is at its loudest, and S1 opens.', 'S2 opens, or S1 if C has not reached 5 V yet. S3 closes, and C empties through RR into ground, the point with 0 V.', 'A held organ note falls a little and then stays at 70%', 'The distance to the goal has then shrunk from 7.5 V to 2.5 V, so it is 7.5 ÷ 2.5 = 3 times smaller.', 'The note of a real pipe does not fall.');
    tells(page, 'All three times depend on C.', 'A release that took 0.5 s now takes 1.65 s.'); { const k = told(page, /Attack, decay and release now take ([\d.]+) times as long/)[0]; for (const f of [attackOf, decayOf, (x, c) => fallOf(x, 0.05, c)]) close(f(100, 3.3) / f(100), k, 0.003, 'a larger C'); }
    // The example: a release of 0.5 s.
    const rr = solve(k => fallOf(k, 0.05), 0.5), [kilo] = told(page, /RR has to be 0\.5 s ÷ \(3 × 1 µF\) = (\d+) kΩ/); close(kilo, rr, 0.004, 'the resistor of the example'); near(told(page, /5% is only (−\d+) dB/)[0], 20 * Math.log10(0.05), 0.05, 'decibels'); near(10 ** (told(page, /Each (−\d+) dB leaves one tenth of the voltage\. So −60 dB is one thousandth/)[0] / 20), 0.1, 1e-9, 'one tenth');
    const gone = fallOf(rr, 0.001), [times, tau, all] = told(page, /The fall to one thousandth takes ln 1,000 = ([\d.]+) times R · C\. With 167 kΩ and 1 µF, R · C is ([\d.]+) s\. So the note is 60 dB down only after 6\.91 × 0\.167 s = ([\d.]+) s,/); close(times, gone / (rr / 1000), 0.002, 'ln 1,000'); close(tau, rr / 1000, 0.004, 'R · C'); close(all, gone, 0.004, '60 dB'); close(told(page, /which is ([\d.]+) times the release time/)[0], gone / 0.5, 0.005, 'against the release');
    // The amplifier.
    tells(page, 'Three steps lead from the voltage of C to the gain: The resistor RV turns the voltage of C into the current I.', 'The circuit from RV to RL is a voltage-controlled amplifier, or VCA.');
    const full = stage(5), [amps, gmA, ohms, gain] = [...told(page, /With 5 V across 10 kΩ, I is (\d+) µA/), ...told(page, /so 500 µA give ([\d.]+) mS/), ...told(page, /With RL = 10 kΩ, the gain is 9\.6 mS × (\d+) kΩ ÷ 101 = (\d+\.\d+)/)]; near(amps, full.I * 1e6, 1e-6, 'I'); near(gmA, full.gm * 1e3, 1e-6, 'gm'); near(ohms, 10, 0, 'RL'); close(gain, full.gain, 0.002, 'gain'); tells(page, 'R1 and R2 make the tone 101 times smaller', 'gm is 19.2 per volt, times I', 'half the voltage on C gives half the gain', 'With a gain of 0.5, the tone comes out half as large.');
    { const [v, g] = told(page, /With “Organ”, it stops at ([\d.]+) V, and the gain stays at ([\d.]+)\./); near(v, TOP * page_organ(page).sustain, 1e-9, 'Organ'); close(g, stage(v).gain, 0.002, 'gain of Organ'); const [lo, hi, a, b] = told(page, /allows a gm from ([\d.]+) to ([\d.]+) mS\. The gain is then between ([\d.]+) and ([\d.]+)\./); for (const [gm, G] of [[lo, a], [hi, b]]) near(stage(5, 10, gm / 0.5).gain, G, 0.005, 'spread of the chips'); }
    // The general rule, and an attack from a voltage that is left.
    { const up = walk(3, 1, () => [GOAL, 1000]), when = v => up.findIndex(u => u >= v) * STEP, [from, far, end, n, empty] = told(page, /From ([\d.]+) V, it takes ln \(([\d.]+) ÷ ([\d.]+)\) = ([\d.]+) time constants and not ([\d.]+)\./); near(far, GOAL - from, 1e-9, 'distance at the start'); near(end, GOAL - TOP, 1e-9, 'distance at the end'); near(n, when(TOP) - when(from), 0.006, 'attack from a rest'); near(empty, when(TOP), 0.006, 'attack from 0 V'); const [k] = told(page, /With 5% of the way left, the distance is 100 ÷ 5 = 20 times smaller\. ln 20 = ([\d.]+) is the factor of the decay and the release/); near(k, 1000 * fallOf(100, 0.05) / 100, 0.01, 'three time constants'); assert(n < empty); tells(page, 'It is then shorter.'); }
    { const [less] = told(page, /gives half the gain\. That is (\d+) dB less/); near(less, 20 * Math.log10(stage(5).gain / stage(2.5).gain), 0.05, 'half the gain'); }
    // From the oscillator to R1. The amplifier gives I · tanh(19.2/V · u), which is the 19.2/V · I of the data sheet for a small u.
    { const [nano, average, r1, old, swing, milli, small, push] = told(page, /A capacitor of (\d+) nF in front of R1 takes away its average of ([\d.]+) V\. With R1 = (\d+) kΩ in place of (\d+) kΩ, the remaining ±([\d.]+) V shrink to about ±(\d+) mV at the amplifier, just like the ±(\d) V in our chart\. Without these two changes, the average would push the output up by about (\d) V/), out = (u, r) => 5 * Math.tanh(19.2 * u / (r + 1));
      near(average, 2.5, 1e-9, 'average'); near(swing, 2.5, 1e-9, 'swing'); close(swing / (r1 + 1), small / (old + 1), 0.06, 'the wave at the amplifier'); for (const v of [swing / (r1 + 1), small / (old + 1)]) close(1000 * v, milli, 0.05, 'mV at the amplifier'); assert(1 / (2 * Math.PI * nano * 1e-9 * (r1 + 1) * 1e3) < 65.4 / 5, 'the capacitor takes the bass away'); let mean = 0; for (let i = 0; i < 1000; i++) mean += out(5 * (i + 0.5) / 1000, old) / 1000; near(mean, push, 0.1, 'the push at the output'); }
    { const [typical, most, load] = told(page, /With 5 V on C, they shift the output by ([\d.]+) V with the typical value of the data sheet and by ([\d.]+) V with the largest one\. The shift follows the envelope\. The inputs also load R2, which costs about (\d+)% of the gain/), r2 = 1 / (1 / 1e3 + 1 / 100e3), shift = amps => amps * r2 * stage(5).gm * 10e3; near(typical, shift(0.4e-6), 0.005, 'typical shift'); near(most, shift(5e-6), 0.005, 'largest shift'); near(load, 100 * r2 / (r2 + 26e3), 0.5, 'load of the inputs'); }
    // The table for the amplifier has the same parts.
    for (const row of ['RV Resistor 10 kΩ', 'R1 Resistor 100 kΩ', 'R2 Resistor 1 kΩ', 'RL Resistor 10 kΩ', 'VC Voltage source 5 V DC']) tells(page, row);
    // The gain that a reader gets in the simulator. Its inputs load R2 (0.93 for a small tone), and a tone of 1 V already bends a little.
    { const [small, whole, half] = told(page, /Circuit Toy has ([\d.]+) for a small tone\. Our tone of 1 V already gets a little distorted, so you read ([\d.]+) V ÷ 2 = ([\d.]+) V\./), u = small / 0.95 / 101, sit = -0.002, out = x => Math.tanh(19.2 * (x + sit)), share = (out(u) - out(-u)) / (2 * 19.2 * u); near(half, whole / 2, 0.0051, 'half of Vpp'); assert(share < 0.995, 'the tone does not bend'); near(2 * small * share, whole, 0.0125, 'Vpp from the gain for a small tone'); }
    { const [low, high, vpp, middle] = told(page, /The wave goes from (−[\d.]+) to ([\d.]+) V\. The scope prints Vpp, the whole height of the wave, ([\d.]+) V\. The middle of the wave is at (−[\d.]+) V and not at 0 V\. That is not your mistake\. Step 3 shows the reason\./), [shift] = told(page, /the output shifts by (−[\d.]+) V\. Our calculation leaves these input currents out\./); near(high - low, vpp, 1e-9, 'Vpp'); near((high + low) / 2, middle, 0.0051, 'the middle of the wave'); assert.equal(middle, shift, 'the shift'); }
    // The two typed answers. The real answer box says what it accepts.
    const task = n => { const s = page.asked.find(t => t.id === `study-39-3-p${n}`); assert(s, `question ${n} is missing`); assert(s.tolerance <= 0.05 && s.unit && s.hint && s.solution, `question ${n}`); return s; }, box = createLessonContext(html).context, takes = (s, typed) => vm.runInContext(`AD.checkAnswerText(${JSON.stringify(typed)}, ${JSON.stringify(s.unit)}, ${s.expected}, ExerciseWidget.toleranceFraction(${s.expected}, ${s.tolerance})).ok`, box);
    assert.equal(page.asked.length, 2); const one_ = task(1), two = task(2); { const m = /RA is (\d+) kΩ and C is ([\d.]+) µF/.exec(one_.question); close(one_.expected, 1000 * attackOf(Number(m[1]), Number(m[2])), 0.004, 'first answer'); }
    for (const typed of ['171', '171 ms', '170.4', '0.171 s']) assert(takes(one_, typed), `the first question refuses ${typed}`); for (const typed of ['155', '465', '51.7', '108', '563']) assert(!takes(one_, typed), `the first question accepts ${typed}`);
    { const m = /60 dB down (\d+) s after the key goes up\. C is 1 µF/.exec(two.question), want = solve(k => fallOf(k, 0.001), Number(m[1])); close(two.expected, want, 0.004, 'second answer'); const s = /= (\d+) kΩ\. The knob then shows a release of 3 × (\d+) kΩ × 1 µF = ([\d.]+) s/.exec(two.solution); assert(s, two.solution); close(Number(s[1]), want, 0.004, 'solution'); assert.equal(s[2], s[1]); close(Number(s[3]), fallOf(want, 0.05), 0.004, 'the knob'); }
    for (const typed of ['289', '290 kΩ', '289.5']) assert(takes(two, typed), `the second question refuses ${typed}`); for (const typed of ['667', '2000', '667 kΩ', '126']) assert(!takes(two, typed), `the second question accepts ${typed}`);
    // The choice question: only one of the four settings moves the level at this moment.
    const q = /You hold a key for (\d+) s\. Attack is (\d+) ms, Decay (\d+) ms, Sustain (\d+)% and Release (\d+) s\. What sets the loudness (\d+) s after the start\?/.exec(page.words); assert(q, 'the choice question'); const [hold, a, d, s, rel, when] = q.slice(1).map(Number), base = { ra: solve(attackOf, a / 1000), rd: solve(decayOf, d / 1000), rs: s, rr: solve(k => fallOf(k, 0.05), rel), key: hold, until: when + 0.01 };
    const level = more => note({ ...base, ...more }).at(when), moved = [['a', { ra: base.ra * 1.5 }], ['b', { rd: base.rd * 1.5 }], ['c', { rs: s * 1.5 }], ['d', { rr: base.rr * 1.5 }]].filter(([, more]) => Math.abs(level(more) - level({})) > 0.02).map(v => v[0]); assert.deepEqual(moved, [/data-answer="(\w)"/.exec(html)[1]], 'the right option'); near(level({}), 2, 0.01, 'level in the reason'); tells(page, 'That is 2 V, or 40% of 5 V.');
}
const page_organ = page => page.sets.length > 1 ? page.sets.at(-1) : (page.press('m39-3-organ'), page.sets.at(-1));

const PARTS = { voice, cap, goal, fade, vca, words, start, first, table, build, repair };
const PLANTS = [
    ['voice', 'a knob that closes another switch', '<li><strong>Decay.</strong> S2 closes.', '<li><strong>Decay.</strong> S3 closes.'],
    ['voice', 'a key that plays a note in the tune', 'a key only moves the tune up or down', 'a key plays its note'],
    ['voice', 'the button keeps its name', 'now called “Circuit”', 'still called “Keys”'],
    ['voice', 'the capacitor makes the sound quieter', 'The page also turns the sound down', 'The capacitor also turns the sound down'],
    ['voice', 'the knobs keep the resistors beside the second drawing', 'Otherwise, it shows its time or its level.', 'With the keyboard open, it shows the time or the level.'],
    ['voice', 'one of the two buttons changes the wave too', 'sustain: 0.7, release: 0.1 }', "sustain: 0.7, release: 0.1, wave: 'square' }"],
    ['voice', 'a quick tune, in which no plucked note can fade', 'start: { tempo: 60 }', 'start: { tempo: 180 }'],
    ['cap', 'two names have changed their colors', "['S3', X(KEY) + 98, 46, 'S3: release']", "['S1', X(KEY) + 98, 46, 'S3: release']"],
    ['goal', 'the solid line goes on after S1 has opened', "rise(goal, 0, goal > TOP ? Math.log(goal / (goal - TOP)) : LAST)", 'rise(goal)'],
    ['goal', 'the dotted line begins at the wrong place', 'A.poly(rise(goal, n), {', 'A.poly(rise(goal, 1), {'],
    ['fade', 'the text names the wrong line', 'marks the moment when the note is 60 dB down', 'marks −60 dB'],
    ['first', 'C goes straight up', '1.5 * (1 - 3 ** (-ms / a)) : 1', 'ms / a : 1'],
    ['first', 'the tone of another key', '1000 / (440 * 2 ** (-21 / 12)), LAST', '1000 / (440 * 2 ** (-9 / 12)), LAST'],
    ['first', 'the tone does not follow C', 'Y(level(a, ms) * 2 * (ms / PERIOD - k))', 'Y(2 * (ms / PERIOD - k))'],
    ['first', 'the sentence takes the second peak', '100 * level(a, PERIOD / 2)', '100 * level(a, 3 * PERIOD / 2)'],
    ['first', 'the gray tone moves with the slider', 'A.poly(tone(SHORT)', 'A.poly(tone(a)'],
    ['table', 'S3 closes while the key is down', 'pulse from 5&nbsp;V (V_low) to 0 (V_high)', 'pulse from 0&nbsp;V (V_low) to 5 (V_high)'],
    ['table', 'the switch works the wrong way around', 'CTL closes the switch at 5 V and opens it at 0 V', 'CTL opens the switch at 5 V and closes it at 0 V'],
    ['table', 'a value with a comma', 'Change RR to 500&nbsp;k&Omega;', 'Change RR to 500,000&nbsp;&Omega;'],
    ['table', 'the fold without its first words', 'First time in Circuit Toy? It is a free program for Windows.', 'First time in Circuit Toy?'],
    ['table', 'no way on for a phone', 'On a phone, go on with “Practice”.', ''],
    ['words', 'one tenth is −10 dB', 'Each −20 dB leaves', 'Each −10 dB leaves'],
    ['words', 'the reading of the simulator without the bend', '÷ 2 = 0.92&nbsp;V', '÷ 2 = 0.95&nbsp;V'],
    ['start', 'the sawtooth clicks and the sine does not', 'With a sine, a wave without harmonics', 'With a sawtooth, a wave without harmonics'],
    ['start', 'a start that adds harmonics to the sawtooth', 'so the note is there at once with all its harmonics.', 'so the note begins with an edge, and an edge contains many high harmonics.'],
    ['start', 'the periods of another key', 'gets through 2.6 periods', 'gets through 5.2 periods'],
    ['table', 'S2 is still closed when S3 closes', '110&nbsp;ms and a width of 890&nbsp;ms', '110&nbsp;ms and a width of 997&nbsp;ms'],
    ['table', 'S1 opens too early', 'G1 gets a width of 110&nbsp;ms', 'G1 gets a width of 100&nbsp;ms'],
    ['words', 'an attack from 2 V as long as from 0 V', '= 0.79 time constants', '= 1.1 time constants'],
    ['words', 'the sawtooth with the old R1', 'With R1 = 240 kΩ in place', 'With R1 = 100 kΩ in place'],
    ['words', 'ten times too much at the amplifier', 'to about ±10 mV at', 'to about ±100 mV at'],
    ['words', 'the steps begin with the current', 'Three steps lead from the voltage of C to the gain:', 'A current I sets the gain, in three steps:'],
    ['words', 'one release with two lengths', 'A release that took 0.5 s now takes', 'A release of 0.5 s then takes'],
    ['words', 'the wave in the simulator sits at another height', 'is at &minus;0.18&nbsp;V and not', 'is at &minus;0.35&nbsp;V and not'],
    ['cap', 'the key is down in the whole chart', 'The key is down for the first second.', 'The key is down all the time.'],
    ['fade', 'a line that leans', 'A.line(X(s), a, X(s), b,', 'A.line(X(s), a, X(s) + 6, b,'],
    ['table', 'the switch notices the 5 V', 'so S1 does not open by itself when', 'so S1 opens by itself when'],
    ['build', 'the control pin of S1 hangs in the air', '[[63, 75], [25, 75], [25, 105]], ', ''],
    ['build', 'G2 controls no switch, and S2 sits at G1', '[[178, 75], [140, 75], [140, 105]]', '[[178, 75], [25, 75]]'],
    ['build', 'V2 is upside down', "{ key: 'vsource', x: 200, y: 215, label: 'V2'", "{ key: 'vsource', x: 200, y: 215, rotate: 180, label: 'V2'"],
    ['build', 'RA and RD have changed places', "rotate: 90, label: 'RA'", "rotate: 90, label: 'RD'"],
    ['build', 'a node has the name of another one', "y: 184, text: 'top'", "y: 184, text: 'hold'"],
    ['build', 'S3 is not connected to C1', '[[315, 30], [315, 55]], ', ''],
    ['build', 'IN and OUT are exchanged', "{ x: 80, y: 48, text: 'OUT'", "{ x: 80, y: 48, text: 'IN'"],
    ['build', 'the table puts S2 at another node', 'IN <span class="mono">d</span>', 'IN <span class="mono">hold</span>'],
    ['build', 'C1 without its ground', ", { key: 'ground', x: 366, y: 120 }", ''],
    ['repair', 'a stuck S2 as the only fault', 'S2 is closed and S3 is open, as if the key were still down.', 'S2 is still closed.'],
    ['repair', 'nobody thinks of S1', 'S1 may still charge it. Otherwise, S3,', 'it has no way to ground. Then S3,'],
    ['words', 'the largest shift ten times too small', 'by 0.48 V with the largest', 'by 0.048 V with the largest'],
    ['voice', '“Plucked” keeps a held note', 'decay: 0.35, sustain: 0, release', 'decay: 0.35, sustain: 0.3, release'],
    ['voice', 'the start has no level to hold', 'attack: 0.003, decay: 0.35, sustain: 0.25', 'attack: 0.003, decay: 0.35, sustain: 0'],
    ['voice', 'a button that the instrument does not have', 'tap “Keys”', 'tap “Keyboard”'],
    ['voice', 'another resistor in the table', '2.73&nbsp;k&Omega;', '3.00&nbsp;k&Omega;'],
    ['cap', 'the attack ends after one R · C', 'top = ra * Math.log(GOAL / (GOAL - PEAK))', 'top = ra'],
    ['cap', 'the release begins at 5 V', 'out = t => end * Math.exp', 'out = t => PEAK * Math.exp'],
    ['cap', 'the decay runs to 0 V', 'fall = t => hold + (PEAK - hold)', 'fall = t => 0 * hold + PEAK'],
    ['cap', 'the attack aims at 5 V', 'GOAL = 7.5, PEAK = 5, KEY', 'GOAL = 5.01, PEAK = 5, KEY'],
    ['cap', 'the sentence takes 3 R · C for the attack', 'time(1.1 * OHMS[at.ra] * C)', 'time(3 * OHMS[at.ra] * C)'],
    ['cap', 'the sentence forgets that the key goes up', '3 * OHMS[at.rd] * C > KEY', '3 * OHMS[at.rd] * C > 9'],
    ['cap', 'Reset forgets one slider', "for (const k of Object.keys(START)) el('m39-3-cap-' + k).value = START[k]", "for (const k of ['ra', 'rd', 'rs']) el('m39-3-cap-' + k).value = START[k]"],
    ['cap', 'RD and RR are exchanged', '[at.ra, at.rd, at.rr].map', '[at.ra, at.rr, at.rd].map'],
    ['goal', 'the time is counted to the goal and not to 5 V', 'three(Math.log(goal / (goal - TOP)))', 'three(Math.log(goal))'],
    ['goal', 'the start moves with the slider', 'A.poly(rise(7.5)', 'A.poly(rise(goal)'],
    ['fade', 'the note is gone after the release', 'gone = Math.log(1000) * tau', 'gone = 3 * tau'],
    ['fade', '60 dB counted as a power', 'three(Math.log(1000) * slow(T))', 'three(Math.log(1e6) * slow(T))'],
    ['fade', 'decibels with 10 and not 20', '20 * Math.log10(share)', '10 * Math.log10(share)'],
    ['fade', 'RR from one R · C', 'three(T / (3 * C)) * C', 'three(T / C) * C'],
    ['vca', 'the divider is 100', 'DIVIDER = 101', 'DIVIDER = 110'],
    ['vca', 'the wave stays as high as it was', 'A.poly(wave(gain)', 'A.poly(wave(1)'],
    ['vca', 'the current from another resistor', 'RV = 10e3', 'RV = 4.7e3'],
    ['words', 'the example with a wrong resistor', '(3 × 1 µF) = 167 kΩ. After', '(3 × 1 µF) = 500 kΩ. After'],
    ['words', 'a marked number that belongs to another setting', 'data-at="release:0.5,envelopeC:3.3">1.65 s', 'data-at="release:0.5,envelopeC:3.3">1.15 s'],
    ['words', 'the first answer without the 1.1', 'expected: 170.6', 'expected: 155.1'],
    ['words', 'the first question accepts R · C', "expected: 170.6, tolerance: 0.03", "expected: 163, tolerance: 0.05"],
    ['words', 'the second answer waits only for the 5%', 'expected: 289.5', 'expected: 666.7'],
    ['words', 'the wrong option is marked as right', 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="b"'],
    ['words', 'the gain of “Organ” is its percentage', 'the gain stays at 0.665', 'the gain stays at 0.7'],
];
if (require.main === module) {
    const looks = Object.entries(PARTS).map(([, part]) => part(HTML))[1];
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.includes(from), `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](HTML.replaceAll(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 39-3: the instrument with its two buttons, ${looks} settings of the envelope, 11 goals, 10 release times, 21 voltages of the amplifier, 20 attacks at the first moment, the drawing against the table of 12 parts, the repair, ${promises.find(HTML).length} marked numbers, the example and three answers. ${PLANTS.length} planted mistakes are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser(place = {}) { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-3',
    labs: [['m39-3-cap', ['view'], ['reset'], [['ra', 0], ['ra', 4], ['rd', 4], ['rs', 0], ['rs', 10], ['rr', 4]]], ['m39-3-goal', ['view'], [], [['v', 5], ['v', 10]]], ['m39-3-fade', ['view'], [], [['t', 1], ['t', 7], ['t', 10]]], ['m39-3-vca', ['view'], [], [['v', 0], ['v', 0.25], ['v', 3.25], ['v', 5]]], ['m39-3-first', ['view'], [], [['a', 2], ['a', 20], ['a', 40]]]],
    plants: [
        ['the sentence below the envelope is pushed out of the window', '<p class="lab-result" aria-live="polite" id="m39-3-cap-say">', '<p class="lab-result" style="margin-top:400px" aria-live="polite" id="m39-3-cap-say">', 'out of view'],
        ['Reset is too low for a finger', '<button type="button" id="m39-3-cap-reset">', '<button type="button" style="min-height:20px;height:20px;padding-block:0" id="m39-3-cap-reset">', 'a button is too small']
    ], ...place
}); }
module.exports = { browser };

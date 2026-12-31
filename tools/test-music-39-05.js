#!/usr/bin/env node
'use strict';

// Lesson 39-5: the sequencer.
//
// The test knows the parts and the rules of the two chips. It charges and discharges the capacitor in small steps and lets a counter count.
// The numbers of the page, 0.693 and 1.44 included, come out of that. They are not used here.
//   voice   the call of the instrument and what the text says about it. The real one runs in Node without sound: two steps in a beat, 60% of a step held,
//           silence at a rest, no glide, the pitch of each voltage, and the names of its buttons.
//   follow  the page with the real instrument under it and a clock that the test moves. The yellow column and the staircase go with the tune, stand still
//           with it, draw nothing while nobody can see them, and the sliders and columns set each other. The names follow each key, and Reset brings the first key back.
//   count   all eight drawings of clock, counter and pots, read back as circuits. The high output closes the switch of its own pot.
//   stairs  every slider at every height, read back from the drawing: heights, names, gaps, the gray start and the sentence.
//   clock   both curves at every place of RB against the walk through the 555, with the numbers of the steps, the sentence and the tempo.
//   words   every number of the text, the marked pitches, the conditions of the numbers about hearing, the typed answer and the choice question.
//   chips   what the text says about the two counters, the load on a pot and the kinds of gate, against a small model of them.
//   builder the two folds with real parts: standard values, tolerances, levels, pins and switches, against the data sheets and the same walk.
//   interview  six faults of a sequencer. The answer has to look at the outputs first and then find each fault in the right half.
//   build   the drawing above the table for Circuit Toy. Each part is at the nodes of its row.
//   bench   the circuit of the table, worked out from its rows, against the text and against the values that the simulator gave.
//
//   --browser   tools/lab-tour.js uses the three figures in two windows. Then the test plays the tune with the sound off and watches the page.
//               It opens the lesson by its address, so the module has to be in assets/curriculum.js. Another place: require this file and call browser({ root, file, hash }).
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics'), promises = require('./fixtures/music-promises'), { netsOf, partsOf } = require('./drawn-circuit'), small = require('./fixtures/small-page');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-39/lesson-05.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const TOP = 5, POT = 2, TURN = 270, STEPS = [0, 1, 2, 3, 4, 5, 6, 7];                                  // V at the clock, V and degrees of a pot
/* Read on 2026-12-29. SCHS027C, pages 3-51 to 3-53: the CD4022B has 8 outputs and the CD4017B 10, and at 5 V a high input needs 3.5 V. Its low input ends at 1.5 V, an input takes at most 1 µA, and a high output without a load gives at least 4.95 V.
   OUTPUTS are the pins of the outputs, page 3-51. SLFS022K (NE555), Figure 5-4: at 1 mA and 25 °C, OUT stays 1.3 V below the supply. Page 6: a low OUT gives at most 0.35 V at 5 mA. SLFS043K (TLC555), page 7: at least 4.1 V at 5 V and 1 mA.
   SCHS051J (CD4066B), pages 1, 5 and 7: four switches, 3.5 V at the control pin at 5 V, typically 470 Ω. Nichicon UVR, page 1: 20%. Bourns PTV09: the standard values of the pots in kΩ. Korg, questions about the SQ-1: the MS-20 mini takes a negative gate.
   Kunchur, Table 1, pure tones, column of 60 dB: the smallest change in cents that people notice. */
const CHIPS = { CD4022B: 8, CD4017B: 10 }, HIGH_IN = 3.5, LOW_IN = 1.5, LEAK = 1e-6, HIGH_COUNTER = 4.95, NOTICED = { 250: 17, 1000: 6 }, OUTPUTS = { CD4017B: [3, 2, 4, 7, 10, 1, 5, 6, 9, 11], CD4022B: [2, 1, 3, 7, 11, 4, 5, 10] };
const NE555 = { drop: 1.3, low: 0.35, sinks: 5e-3 }, TLC555 = 4.1, SWITCH = { inChip: 4, need: 3.5, ohms: 470 }, CAPACITOR = 0.2, POTS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000], GATE = { 'Korg MS-20 mini': 'low' };
/* From the simulator of Circuit Toy v3.36.0, 2026-12-29. Each of the two inputs of its 555 takes current through 10 MΩ. The probe at q2 shows 0 V all the time.
   Its counter counts to 10, and Properties has no field to change that. So without a reset at 4, every third round would lose its last note. */
const SIMULATED = { hz: 4.005, high: 0.1287, low: 0.1209, first: 0.204, slow: 2.002, volts: [0.25, 0.5835, 1], moved: 0.4165, q2: 0 }, INPUTS = 5e6;
const SCALE = 'C C♯ D D♯ E F F♯ G G♯ A A♯ B'.split(' '), nameOf = n => SCALE[n % 12] + (3 + Math.floor(n / 12)), C3 = 440 * 2 ** (-21 / 12), three = v => Number(v.toPrecision(3));

/* A 555 in steps of 20 µs. Its capacitor starts at v, the lower limit if nothing is said. flips are the moments when OUT changes, at(t) is the voltage. */
const FINE = 2e-5;
function timer({ ra = 1e3, rb, c = 10e-6, until = 1.02, v = TOP / 3, load = Infinity }) {
    let high = true; const list = [v], flips = [], slope = v => (high ? (TOP - v) / (ra + rb) : -v / rb) / c - v / load / c;
    for (let n = 0; n * FINE < until; n++) {
        const next = v + FINE * slope(v + FINE / 2 * slope(v)), limit = high ? 2 * TOP / 3 : TOP / 3;
        if (high ? next >= limit : next <= limit) { const share = (limit - v) / (next - v); flips.push((n + share) * FINE); high = !high; v = limit + (1 - share) * FINE * slope(limit); } else v = next;
        list.push(v);
    }
    return { flips, at: t => { const i = Math.min(list.length - 2, Math.floor(t / FINE + 1e-9)); return list[i] + (list[i + 1] - list[i]) * (t / FINE - i); }, up: flips[0], down: flips[1] - flips[0], period: flips[1] };
}
/* The row of eight pots behind one resistor. Each pot can have 20% more or less (Bourns PTV09, page 1), and the pot in front of them too. */
function level2V(page) {
    const [, inside] = page.html.split("How do I get the 2 V for the pots?</summary>").map(s => s.split("</details>")[0]); assert(inside, 'the fold about the 2 V'); const fold = { html: inside, words: plain(inside) }; assert(fold.words.split(' ').length <= 320, 'a fold is too long');
    const [each, many, row, volts, , , rest, , need] = told(fold, /Eight (\d+) kΩ pots in parallel are like one resistor of (?:\d+) kΩ ÷ (\d) = ([\d.]+) kΩ\. At 2 V, they take (([\d.]+)) V ÷ ([\d.]+) kΩ = (?:[\d.]+) mA\. The other (\d) V of the supply need a resistor of (\d) V ÷ (?:[\d.]+) mA = ([\d.]+) kΩ between the 5 V and the pots\./), behind = kilo => TOP * kilo / (kilo + need);
    assert.equal(many, STEPS.length); near(row, 1 / (many / each), 1e-9, 'eight pots in parallel'); near(volts, POT, 1e-9, 'the voltage of the pots'); near(rest, TOP - POT, 1e-9, 'the rest of the supply'); near(behind(row), POT, 1e-9, 'the voltage at the pots');
    const [off, pot, again, shown, full, supply, one, small] = told(fold, /The eight pots can be off by (\d+)%, so use a (\d+) kΩ pot in place of a fixed resistor and connect its wiper to one end\. Connect all eight pots first\. Then turn the (\d+) kΩ pot until a multimeter shows (\d) V across them\. At one end of its turn, the eight pots get the full (\d) V\. They can take this, because only (\d) V ÷ (\d+) kΩ = ([\d.]+) mA flows in each\. But all notes above C3 are then too high\./);
    assert(POTS.includes(pot), 'there is no such pot'); assert.equal(off, 20, 'the tolerance of the pots'); assert(pot * (1 - off / 100) > need * (1 + off / 100), 'the pot does not reach 2 V with every row'); assert.deepEqual([again, shown, full], [pot, POT, TOP], 'the pot that is turned, and its two voltages'); assert.deepEqual([supply, one], [TOP, each]); near(small, supply / one, 1e-9, 'the current of a pot'); assert(supply * small < 50, 'a pot of 0.05 W gets too hot');
}
const change = list => new Set(list.slice(-10)).size > 1;
/* A counter that shows its count on one output for each number. reset(k) and inhibit say whether these pins are high while output k is. */
function counter(outputs, { reset = () => false, inhibit = false, from = 0, ticks = 20 } = {}) { let k = from; const list = []; const settle = () => { if (reset(k)) k = 0; list.push(k); }; settle(); for (let i = 0; i < ticks; i++) { if (!inhibit) k = (k + 1) % outputs; settle(); } return list; }

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`), close = (a, b, share, what) => near(a, b, share * Math.abs(b), what);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/&#9839;/g, '♯').replace(/&amp;/g, '&').replace(/\s+/g, ' ').replace(/ ([.,)])/g, '$1').replace(/\( /g, '(').trim(), value = s => Number(s.replace('−', '-').replace(/,/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0].tag; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number)), texts = svg => [...svg.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map(m => ({ tag: m[0], words: m[1].replace(/\u00a0/g, ' ') }));
const text = (svg, words) => { const all = texts(svg).filter(t => t.words === words); assert.equal(all.length, 1, `the chart has ${all.length} names "${words}"`); return all[0].tag; };
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), value(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.005 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => v0 + (p - p0) * per;
}
const axes = (svg, ...names) => names.map(name => { const all = marked(svg, name); assert(all.length, `nothing is marked "${name}"`); return all.map(t => t.tag + t.words).join(); }).join();
const legible = svg => { const wide = Number(/viewBox="0 0 ([\d.]+)/.exec(svg)[1]); for (const [, size] of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(size) * 340 / wide >= 9, 'letters below 9 pixels'); };
/* The lesson in the simulated page, with a stand-in for the instrument. */
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], calls = [], sets = [], drawings = []; applyControlDefaults(html, document);
    const notes = [1, 1, 6, 1, 5, 0, 4, 2], voice = { settings: { notes, root: 0 }, stops: 0, stop() { voice.stops++; }, set(more) { sets.push(JSON.parse(JSON.stringify(more))); Object.assign(voice.settings, more); } };
    context.IntersectionObserver = undefined; context.MutationObserver = undefined; context.keepTask = spec => asked.push(spec); context.keepDrawing = (spec, svg) => drawings.push({ spec, svg }); context.SynthLab = { synth: (host, options) => { calls.push([host, JSON.parse(JSON.stringify(options))]); return voice; } };
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; if (typeof window !== "undefined") window.SynthLab = SynthLab; { const draw = ComponentModels.diagram; ComponentModels.diagram = function (spec) { const svg = draw.call(this, spec); keepDrawing(spec, svg); return svg; }; }', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, drawings, calls, sets, voice, el, fire, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const starts = (page, ...ids) => { for (const id of ids) { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), plain(m[1]), `#${id}: the page begins with another text`); } };
const places = (html, id) => { const tag = new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(html); assert(tag, `there is no slider ${id}`); const [min, max, step, now] = ['min', 'max', 'step', 'value'].map(k => num(tag[0], k)); return { list: Array.from({ length: Math.round((max - min) / step) + 1 }, (_, i) => min + i * step), now }; };

// ---------- The instrument ----------
const clean = s => s.replace(/\u00a0/g, ' ').trim();
/* The real instrument for a list of settings. It hands its notes to a voice that only writes them down. */
function played(engine, settings, until) { const list = []; engine.sequence({ press: (hz, t, hold) => { assert.equal(hold, false, 'the key is not held'); list.push({ hz, from: t }); }, release: t => { list.at(-1).to = t; } }, () => settings).plan(until); return list; }
function voice(html) {
    const page = open(html); assert.equal(page.calls.length, 1, 'one instrument'); const [host, options] = page.calls[0]; assert.equal(host, 'm39-5-voice'); assert.deepEqual(options, { blocks: ['oscillator', 'envelope'], open: 'oscillator', start: { tempo: 120 } }, 'the instrument of the plan');
    const w = small.start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', options) }) }), v = w.tried.synth, E = w.box.SynthLab.engine, set = v.settings, all = q => w.$$('#synth ' + q), names = q => all(q).map(b => clean(b.textContent));
    // What stands on the screen at the start, and the names that the text uses.
    const shows = () => [w.$('#synth .sd-circuit').hidden, w.$('#synth').hasAttribute('data-circuit')]; assert.equal(all('.sd-step').length, 8, 'eight columns'); assert.deepEqual(shows(), [true, false], 'the keyboard and the eight columns show at the start');
    { const root = w.$('#synth').innerHTML; assert(root.indexOf('sd-steps') > 0 && root.indexOf('sd-steps') < root.indexOf('sd-keys'), 'the columns stand above the keyboard'); tells(page, 'The eight columns above the keyboard are the knobs of the sequencer, one for each step. Turn up the volume and tap Play. Each column lights up during its step, so you can follow the tune even without sound.', 'While the tune runs, drag a column up or down and wait until its turn comes.', 'The slider Tempo sets the pace.'); }
    for (const name of ['Play', 'Stop', 'Circuit']) assert(names('button').includes(name), `the instrument has no button "${name}"`); for (const name of ['Volume', 'Tempo']) assert(names('label').includes(name), `the instrument has no slider "${name}"`);
    tells(page, 'Tap Stop first. While the tune plays, a key only moves the tune up or down. The key that you play last becomes the lowest note a column can play, and the names in all columns change with it. The columns and their voltages stay as they are. The chart “Calculated voltages” further down changes its names too.', 'If you see a circuit in place of the keyboard, tap “Keys” next to the word Oscillator or Envelope.');
    { const [low, high, now] = told(page, /The slider goes from (\d+) to (\d+) bpm and starts at (\d+) bpm\./), slider = w.$('#synth-tempo'), at = p => { slider.value = String(p); slider.fire('input'); return set.tempo; }; assert.equal(now, options.start.tempo, 'the tempo at the start'); assert.deepEqual([at(0), at(Number(slider.getAttribute('max')))].map(Math.round), [low, high], 'the ends of the slider Tempo'); v.set({ tempo: now }); }
    { const lit = () => [...new Set(all('[data-key]').filter(k => k.hasAttribute('data-down')).map(k => k.getAttribute('aria-label')))].join(), [, key] = /While the tune plays, the key (\S+) stays blue\. It marks the lowest note a column can play, and it does not follow the tune\./.exec(page.words) || []; w.click('#synth [data-do="play"]'); assert.equal(lit(), key, 'the blue key'); w.click('#synth [data-do="stop"]'); }
    for (const block of ['oscillator', 'envelope']) { const way = `#synth [data-circuit-of="${block}"]`; w.click(`#synth [data-block="${block}"]`); assert(w.text(`#synth [data-panel="${block}"]`).toLowerCase().startsWith(block), 'the word beside the button'); w.click(way); assert.deepEqual([w.text(way), ...shows()], ['Keys', false, true], 'the circuit takes the place of the keyboard'); w.click(way); assert.deepEqual([w.text(way), ...shows()], ['Circuit', true, false], 'Keys brings the keyboard back'); }
    { const before = [...set.notes]; w.click('#synth [data-do="play"]'); w.click('#synth [data-key="5"]', { detail: 0 }); assert.equal(set.root, 5, 'a key moves the tune'); assert.deepEqual([...set.notes], before, 'a key moves a column'); w.click('#synth [data-do="stop"]'); v.set({ root: 0 }); }
    { const m = /The chart “([^”]+)” further down changes its names too\. Its button “(\w+)” brings back the tune at the start and the key (\S+)\./.exec(page.words); assert(m, 'the button of the chart'); assert(new RegExp(`<div class="lab-header"><span>${m[1]} · `).test(html) && new RegExp(`id="m39-5-stairs-reset">${m[2]}</button>`).test(html), 'the chart or its button has another name'); assert.equal(m[3], nameOf(set.root), 'the key after Reset'); }
    assert.equal(all('[data-key]').map(k => [Number(k.dataset.key), k.getAttribute('aria-label')]).sort((a, b) => a[0] - b[0])[0][1], 'C3', 'the lowest key'); tells(page, 'C3 is the lowest key, and the number goes up by one at each C. The sign ♯ (sharp) marks the black key right after a white one. A column that is all the way down is a rest, a step without a note.');
    // The heights: each one is higher than the one before it. The page and the instrument give them the same names.
    const heights = [...E.SCALE]; assert.equal(heights.length, 12); assert.equal(heights[0], null, 'the lowest place of a column is a rest'); assert(heights.slice(2).every((n, i) => n > heights[i + 1]), 'a higher column plays a higher note'); tells(page, 'A higher column plays a higher note.');
    for (let h = 0; h < 12; h++) { v.set({ notes: Array(8).fill(h) }); assert.equal(names('.sd-step span')[3], h ? nameOf(heights[h]) : 'rest', 'a name in the columns'); }
    // Two steps in a beat, 60% of a step held, the pitch of the voltage, nothing at a rest. The tune starts with step 1.
    const tune = [...E.start.synth.notes]; assert.deepEqual(tune, [...page.voice.settings.notes], 'the tune at the start'); const bpm = options.start.tempo, list = played(E, { notes: tune, tempo: bpm, root: 0 }, 1.999), beat = 60 / bpm, slots = list.map(n => Math.round(n.from / (beat / 2)));
    { const [perBeat] = [/This sequencer plays (\w+) notes in each beat\./.exec(page.words)].map(m => ({ one: 1, two: 2, three: 3, four: 4 })[m && m[1]]); assert(perBeat, 'the notes in a beat'); list.forEach((n, i) => near(n.from, slots[i] * beat / perBeat, 1e-9, 'start of a step'));
      const m = /So a step is (half|a quarter of|twice) a beat\./.exec(page.words); assert(m, 'the sentence about steps and beats'); const all = played(E, { notes: Array(8).fill(1), tempo: bpm, root: 0 }, 1.999); near({ half: 0.5, 'a quarter of': 0.25, twice: 2 }[m[1]], (all[1].from - all[0].from) / beat, 1e-9, 'a step in beats'); }
    assert.deepEqual(slots, STEPS.filter(i => tune[i]), 'a rest starts no note'); assert.deepEqual(STEPS.filter(i => !tune[i]), [5], 'step 6 is the rest'); tells(page, 'Step 6 is a rest, so the line has a gap there.', 'During a rest, the gate stays low. No new note starts, whatever voltage the pot gives.', 'On the sequencer Doepfer A-155, a switch at each step turns its start signal on or off.', 'A switch for the start signal of each step Doepfer, manual of the A-155 (PDF), page 4');
    { const [share, again] = [told(page, /each note is held for (\d+)% of its step/)[0], told(page, /1 kΩ, the (\d+)% and the tune/)[0]]; assert.equal(share, again, 'the two places with the share of a step'); for (const n of list) near((n.to - n.from) / (beat / 2), share / 100, 1e-9, 'share of the step that is held'); }
    list.forEach((n, i) => near(n.hz, C3 * 2 ** (heights[tune[slots[i]]] / 12), 0.01, 'one volt more doubles the frequency'));
    // Without a glide: each note writes its frequency at once.
    { const log = [], param = () => new Proxy({ value: 0 }, { get: (t, k) => k in t ? t[k] : (...a) => { log.push([k, ...a]); } }), node = () => { const own = {}; return new Proxy(own, { get: (t, k) => k in t ? t[k] : k === 'connect' ? to => to : /^(disconnect|start|stop)$/.test(String(k)) ? () => {} : typeof k === 'symbol' ? undefined : (t[k] = param()), set: (t, k, x) => { t[k] = x; return true; } }); };
      const ctx = new Proxy({ currentTime: 0, sampleRate: 48000 }, { get: (t, k) => k in t ? t[k] : /^create(Buffer|PeriodicWave)$/.test(String(k)) ? (...a) => ({ getChannelData: () => new Float32Array(a[1] || 0), copyToChannel() {} }) : node }), tone = E.voice(ctx, { ...set }); log.length = 0; tone.press(196, 1, false); const calls = log.filter(c => c[1] === 196); assert(calls.length && calls.every(c => c[0] === 'setValueAtTime' && c[2] === 1), 'the pitch does not jump: ' + calls.map(c => c[0])); tells(page, 'The glide, a slow slide from one note to the next. Here, the pitch jumps.'); }
    return heights;
}

// ---------- The page with the real instrument under it ----------
function live(html) {
    const frames = [], seers = {}, watchers = []; let device = null, before = null;
    const w = small.start({ make: box => {
        box.document.body.innerHTML = html.replace(/<script[\s\S]*?<\/script>/g, ''); vm.runInContext(fs.readFileSync(path.join(ROOT, 'assets/grid-art.js'), 'utf8'), box); box.ExerciseWidget = function () {};
        const Real = box.AudioContext; box.AudioContext = new Proxy(Real, { construct: (T, a) => (device = new T(...a)) }); box.requestAnimationFrame = f => frames.push(f);
        box.IntersectionObserver = class { constructor(f) { this.f = f; } observe(e) { seers[e.id] = this.f; } }; box.MutationObserver = class { constructor(f) { this.f = f; } observe(e, how) { watchers.push({ e, how, f: this.f }); } };
        for (const script of extractScripts(html)) vm.runInContext(script, box); return {};
    } });
    const lit = () => w.$$('#m39-5-voice .sd-step').findIndex(e => e.hasAttribute('data-now'));
    /* A browser tells an observer about a change of an attribute only if it asked for that. */
    const state = () => ({ 'data-now': lit(), 'aria-valuetext': w.$$('#m39-5-voice .sd-step input').map(e => e.getAttribute('aria-valuetext')).join() });
    const tell = () => { const now = state(), other = Object.keys(now).filter(k => now[k] !== before[k]); if (!other.length) return; before = now; for (const { e, how, f } of watchers) if (e.id === 'm39-5-voice' && how.subtree && how.attributes && (!how.attributeFilter || other.some(k => how.attributeFilter.includes(k)))) f(); }; before = state();
    return { w, lit, tell, see: (id, on) => { assert(seers[id], `nothing asks whether #${id} is in view`); seers[id]([{ isIntersecting: on }]); }, time: () => device.currentTime, to(t) { device.currentTime = t; w.tick(); for (const f of frames.splice(0)) f(t * 1000); tell(); }, tap(q) { w.click(q); tell(); } };
}
function follow(html) {
    const p = live(html), { w, lit } = p, view = n => w.$(`#m39-5-${n}-view`).innerHTML, say = n => w.text(`#m39-5-${n}-say`), LABS = ['m39-5-count-lab', 'm39-5-stairs-lab'], live_ = () => w.$('#m39-5-count-say').getAttribute('aria-live');
    const high = () => { const m = /Output (\d) is high, and switch (\d) is closed\./.exec(attr(view('count'), 'aria-label')); assert(m && Number(m[2]) === Number(m[1]) + 1); assert(say('count').startsWith(`Step ${m[2]}: output ${m[1]} is high`), `the sentence belongs to another step than the drawing: ${say('count')}`); return Number(m[1]); };
    const band = () => { const all = marked(view('stairs'), 'stairs-now'); if (!all.length) return -1; const X = scale(view('stairs'), 'stairs-step', 'x'), from = X(num(all[0].tag, 'x')), wide = X(num(all[0].tag, 'x') + num(all[0].tag, 'width')) - from; near(wide, 1, 0.01, 'width of the yellow step'); return Math.round(from + 0.5) - 1; };
    const both = what => { assert.deepEqual([high(), band()], [lit(), lit()], what); }, writes = { count: 0, stairs: 0 }; for (const n of ['count', 'stairs']) { const e = w.$(`#m39-5-${n}-view`), own = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(e), 'innerHTML'); Object.defineProperty(e, 'innerHTML', { get() { return own.get.call(this); }, set(v) { writes[n]++; own.set.call(this, v); } }); }
    assert.deepEqual([lit(), high(), band()], [-1, 0, -1], 'before the first tap'); LABS.forEach(id => p.see(id, true));
    /* Moves the clock by s seconds. Returns the steps that began, with their times. */
    const run = (s, check) => { const list = [], from = p.time(); let last = lit(); for (let t = 0.02; t < s; t += 0.02) { p.to(from + t); const now = lit(); if (now !== last) { list.push([from + t, now]); last = now; } if (now >= 0 && check) check(now); } return list; };
    const play = () => p.tap('#m39-5-voice [data-do="play"]'), stop = () => p.tap('#m39-5-voice [data-do="stop"]');
    play(); const first = run(2.7, now => { both('a drawing does not follow the tune'); if (now === 5) assert(say('count').endsWith('This step is a rest, so no new note starts.'), 'the rest in the sentence'); assert.equal(live_(), 'off', 'a screen reader would read four sentences a second'); });
    assert.deepEqual(first.map(v => v[1]), [...STEPS, 0, 1, 2].slice(0, first.length), 'the order of the steps'); assert(first.length >= 10, `${first.length} steps in 2.7 s`); first.slice(1).forEach(([t], i) => near(t - first[i][0], 0.25, 0.021, 'length of a step'));
    // Nobody looks: nothing is drawn. When the figure comes back, it shows the step of that moment.
    LABS.forEach(id => p.see(id, false)); writes.count = writes.stairs = 0; const away = run(1.2); assert(away.length >= 4); assert.deepEqual(writes, { count: 0, stairs: 0 }, 'a figure draws although nobody can see it'); LABS.forEach(id => p.see(id, true)); both('a figure that comes back into view shows an old step'); assert.deepEqual(writes, { count: 1, stairs: 1 }, 'a figure that comes back is drawn once');
    // Stop: the step stays, the staircase has no yellow step. The button goes on from there.
    let at = lit(); stop(); assert.deepEqual([lit(), high(), band()], [-1, at, -1], 'after Stop'); assert.equal(live_(), 'polite'); for (let i = 1; i <= 8; i++) { p.tap('#m39-5-count-next'); assert.equal(high(), (at + i) % 8, 'a tick moves the counter by one'); } assert.equal(high(), at, 'eight ticks are one round');
    play(); assert.equal(run(0.2)[0][1], 0, 'Play starts with step 1'); run(0.8); at = lit(); assert(at > 0); p.tap('#m39-5-count-next'); assert.equal(lit(), -1, 'the button does not stop the tune'); assert.equal(high(), (at + 1) % 8, 'the button moves the counter by one'); run(0.6); assert.equal(high(), (at + 1) % 8, 'the counter goes on without a tick');
    // The sliders of the lesson move the columns of the instrument, and the other way around.
    const column = i => clean(w.$$('#m39-5-voice .sd-step span')[i].textContent), slide = (id, v) => { const e = w.$('#' + id); e.value = String(v); e.fire('input'); p.tell(); };
    slide('m39-5-stairs-8', 6); assert.equal(column(7), 'C4', 'the slider does not move the column'); slide('m39-5-voice-step-1', 9); assert.deepEqual([w.$('#m39-5-stairs-2').value, w.text('#m39-5-stairs-2-val')], ['9', '1.58 V'], 'the column does not move the slider'); assert.equal(marked(view('stairs'), 'stairs-name')[1].words, 'G4', 'the staircase after a drag in the instrument');
    p.tap('#m39-5-stairs-reset'); assert.deepEqual(STEPS.map(column), ['C3', 'C3', 'C4', 'C3', 'A♯3', 'rest', 'G3', 'D♯3'], 'Reset');
    // A key moves the tune. The columns, the staircase and its title change together, and Reset brings the first key back.
    { const box = w.$('#m39-5-voice'), agree = (first, seventh, why) => { assert.deepEqual(marked(view('stairs'), 'stairs-name').map(t => t.words), STEPS.map(column), why + ': the chart has other names than the columns'); assert.equal(column(0), first, why + ': the first column'); assert.equal(w.text('#m39-5-stairs-zero'), first, why + ': the title of the chart'); assert.equal(say('stairs'), `Step 7: ${seventh} is 7 semitones above ${first}. Its pot gives 7 ÷ 12 = 0.583 V.`, why); };
      agree('C3', 'G3', 'before a key'); for (const kind of ['keydown', 'keyup']) { box.fire(kind, { code: 'KeyF' }); p.tell(); } agree('F3', 'C4', 'a letter'); w.click('#m39-5-voice [data-key="4"]', { detail: 0 }); p.tell(); agree('E3', 'B3', 'a tap on a key'); stop(); play(); run(0.3); agree('E3', 'B3', 'Play'); assert(say('count').endsWith('Its pot sends 0 V, the voltage for E3.'), 'the counter has another name than the column: ' + say('count'));
      p.tap('#m39-5-stairs-reset'); agree('C3', 'G3', 'Reset'); assert.deepEqual([...new Set(w.$$('#m39-5-voice [data-key]').filter(k => k.hasAttribute('data-down')).map(k => k.dataset.key))], ['0'], 'Reset leaves another key lit'); stop(); }
    for (const [rb, bpm] of [[11.5, 180], [35.5, 60]]) { slide('m39-5-clock-rb', rb); assert(w.$$('#m39-5-voice output').some(o => clean(o.textContent) === bpm + ' bpm'), `RB = ${rb} kΩ does not set the tempo to ${bpm} bpm`); }
    { slide('m39-5-clock-rb', 35.5); play(); const slow = run(2.6); slow.slice(1).forEach(([t], i) => near(t - slow[i][0], 0.5, 0.021, 'length of a step at 60 bpm')); assert(slow.length >= 5); stop(); }
}

// ---------- Reading a circuit ----------
/* The pins of a box: each wire that ends at its edge, with the gray name beside it. */
function pinsOf(spec, box) {
    const [l, r, t, b] = [box.x - box.w / 2, box.x + box.w / 2, box.y - box.h / 2, box.y + box.h / 2], ends = spec.wires.flatMap(w => [w[0], w.at(-1)]).filter(([x, y]) => x >= l - 0.5 && x <= r + 0.5 && y >= t - 0.5 && y <= b + 0.5), pins = {};
    const middle = q => ({ x: q.x + (q.anchor === 'start' ? 3.6 : q.anchor === 'end' ? -3.6 : 0) * q.text.length, y: q.y - 4 }), names = spec.texts.filter(q => q.size === 12);
    for (const [x, y] of ends) { const [name, gap] = names.map(q => [q.text, Math.hypot(middle(q).x - x, middle(q).y - y)]).reduce((a, c) => c[1] < a[1] ? c : a); assert(gap < 30, `a wire at ${box.label} has no pin name`); assert(!pins[name], `two wires at pin ${name} of ${box.label}`); pins[name] = { x, y }; } return pins;
}
/* Where a point is: a net, or one of the supplies and ground. */
function finder(spec) { const net = netsOf({ spec }), parts = partsOf({ spec }), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), ends = parts.flatMap(p => p.type === 'ground' ? [['ground', p.terminals.gnd]] : p.type === 'vcc' ? [[p.label, p.terminals.vcc]] : []); return { parts, place: p => { const at = ends.find(([, g]) => gap(g, p) < 1.5 || (net(g) !== null && net(g) === net(p))); return at ? at[0] : net(p); } }; }
const YELLOW = '#fbbf24';
function count(html) {
    const page = open(html); starts(page, 'm39-5-count-say'); const heights = page.voice.settings.notes, [first] = page.drawings; assert.equal(page.drawings.length, 2, 'two circuits are drawn'); legible(first.svg);
    tells(page, 'Boxes 1 to 8 below them are switches, one for each step. Two wires reach each box from the top. The left one comes from its pot, and the right one from the counter. A closed switch connects its pot to the oscillator, the circuit that makes the tone.', 'The two large boxes are chips. The blue name is the chip, and the gray names are its pins: The 555 is the clock.', 'Tap it until step 1 is yellow. How many more ticks does it take until step 1 comes back?', 'The moment when OUT goes high is the tick.', 'Only one of its outputs 0 to 7 is high at a time, and this output closes its switch. At each tick, the next output goes high. After output 7 comes output 0 again.', 'The yellow part of the drawing shows which step is on. It follows the tune in the instrument.');
    { const [, name] = /The button “([^”]+)” stops the tune and moves the counter by one tick\. Tap it until step 1 is yellow\./.exec(page.words) || []; assert(html.includes(`id="m39-5-count-next">${name}</button>`), 'the button of the counter has another name'); }
    // The data sheet names no state after the supply comes on. So the page may only speak of the names.
    assert(!/starts counting at/.test(page.words), 'the page says where the chip starts, and the data sheet does not');
    // The symbol: every pot has its wiper at the same place, whatever voltage the sentence names.
    const symbol = /The symbol of a pot always has its wiper (in the middle|at the lower end|at the upper end), so it does not show how far the knob is turned\./.exec(page.words); assert(symbol, 'the sentence about the symbol of a pot'); const drawnAt = { 'in the middle': 0.5, 'at the lower end': 0, 'at the upper end': 1 }[symbol[1]];
    // A rest: its pot gives a voltage all the same.
    { const [pot] = told(page, /The drawing with the counter leaves out the gate, so step (\d) looks like any other step\./); assert.equal(pot, heights.findIndex(h => !h) + 1, 'the pot of the rest'); }
    for (let tick = 0; tick <= 8; tick++) {
        const on = counter(CHIPS.CD4022B, { ticks: tick })[tick]; if (tick) { page.press('m39-5-count-next'); assert.equal(page.voice.stops, tick, 'the button stops the tune'); }
        const { spec, svg } = tick ? page.drawings.at(-1) : first, { parts, place } = finder(spec), box = label => { const all = spec.blocks.filter(b => b.label === label); assert.equal(all.length, 1, `${all.length} boxes with the name ${label}`); return all[0]; }, part = label => parts.find(p => p.label === label).terminals, where = `output ${on}`; assert.equal(page.svg('m39-5-count-view'), svg, 'another drawing stands on the page');
        // The clock: RA from the supply to DISCH, RB from there to both inputs, C from there to ground.
        const T = pinsOf(spec, box('555')), U = pinsOf(spec, box('CD4022B')), ends = label => [place(part(label).a), place(part(label).b)]; assert.deepEqual(Object.keys(T).sort(), ['DISCH', 'GND', 'OUT', 'THRESH', 'TRIG', 'VCC'], 'the pins of the 555'); assert.deepEqual(Object.keys(U).sort(), ['0', '1', '2', '3', '4', '5', '6', '7', 'CLOCK'], 'the pins of the counter');
        assert.equal(place(T.VCC), '5 V', 'VCC of the 555'); assert.equal(place(T.GND), 'ground', 'GND of the 555'); assert.deepEqual(ends('RA'), ['5 V', place(T.DISCH)], 'RA lies between 5 V and DISCH'); assert.deepEqual(ends('RB'), [place(T.DISCH), place(T.TRIG)], 'RB lies between DISCH and TRIG'); assert.deepEqual(ends('C'), [place(T.THRESH), 'ground'], 'C lies between THRESH and ground'); assert.equal(place(T.OUT), place(U.CLOCK), 'OUT goes to CLOCK'); assert.equal(new Set([T.VCC, T.DISCH, T.TRIG, T.GND, T.OUT].map(place)).size, 5, 'two pins of the 555 are joined');
        // The counter: eight outputs. Each one moves the switch of its own pot.
        const pots = parts.filter(p => p.type === 'potentiometer').sort((a, b) => a.x - b.x), port = parts.find(p => p.type === 'port'), bus = place({ x: 379, y: 422 }); assert.equal(pots.length, 8); assert(Math.abs(port.x - 394) < 0.1 && port.y === 422, 'the way to the oscillator'); assert.equal(typeof bus, 'number');
        const nets = STEPS.map(i => {
            const b = box(String(i + 1)), at = spec.wires.flatMap(w => [w[0], w.at(-1)]).filter(([x, y]) => Math.abs(x - b.x) <= b.w / 2 && Math.abs(y - b.y) <= b.h / 2 + 0.5).map(([x, y]) => place({ x, y })), pot = pots[i].terminals; assert.deepEqual([place(pot.a), place(pot.b)], ['2 V', 'ground'], `the ends of pot ${i + 1}`); near((pot.b.y - pot.wiper.y) / (pot.b.y - pot.a.y), drawnAt, 0.02, `the wiper of pot ${i + 1} in the drawing`);
            assert.deepEqual([...at].sort(), [place(pot.wiper), place(U[i]), bus].sort(), `switch ${i + 1} is not at its pot, output ${i} and the oscillator`); return [place(pot.wiper), place(U[i])]; }); assert.equal(new Set(nets.flat()).size, 16, 'two columns are joined');
        // Yellow is the way of this step, and nothing else.
        spec.wires.forEach((w, k) => { const own = box(String(on + 1)), n = place({ x: w[0][0], y: w[0][1] }), here = w.some(([x, y]) => Math.abs(x - own.x) <= own.w / 2 && Math.abs(y - own.y) <= own.h / 2 + 0.5), mine = here || (n === bus && w[0][1] === w[1][1]); assert.equal((spec.wireColors[k] || '') === YELLOW, mine, `${where}: a wire at ${w[0]} has the wrong color`); }); STEPS.forEach(i => { assert.equal(pots[i].color === YELLOW, i === on, `${where}: pot ${i + 1}`); assert.equal(box(String(i + 1)).color === YELLOW, i === on, `${where}: switch ${i + 1}`); assert.equal(spec.texts.find(t => t.text === String(i)).color === YELLOW, i === on, `${where}: the name of output ${i}`); });
        assert(attr(svg, 'aria-label').includes(`Output ${on} is high, and switch ${on + 1} is closed.`), `${where}: the description`); const n = heights[on], say = page.text('m39-5-count-say');
        assert.equal(say, `Step ${on + 1}: output ${on} is high and closes switch ${on + 1}. ` + (n ? `Its pot sends ${three(SEMITONES()[n] / 12)} V, the voltage for ${nameOf(SEMITONES()[n])}.` : 'This step is a rest, so no new note starts.'), where);
    }
    { const [least, out, step] = told(page, /The names of the outputs begin with (\d), so output (\d) belongs to step (\d)\./), names = Object.keys(pinsOf(first.spec, first.spec.blocks.find(b => b.label === 'CD4022B'))).filter(n => /^\d$/.test(n)).map(Number); assert.deepEqual([least, out], [Math.min(...names), Math.min(...names)], 'the first name of an output'); assert(page.text('m39-5-count-say').startsWith(`Step ${step}: output ${out} is high`), 'the step of this output'); }
    { const word = /<summary>Check your answer<\/summary><p>(\w+)\. The counter goes through all eight outputs, and with the eighth tick output 0 is high again\./.exec(page.html); assert(word, 'the answer about the ticks'); const list = counter(CHIPS.CD4022B); assert.equal({ Seven: 7, Eight: 8, Nine: 9 }[word[1]], list.indexOf(0, 1), 'ticks until step 1 comes back'); }
}
let scaleOf = null; const SEMITONES = () => scaleOf || (scaleOf = [...small.start().box.SynthLab.engine.SCALE]);

// ---------- The staircase ----------
function stairs(html) {
    const page = open(html), svg = () => page.svg('m39-5-stairs-view'), fixed = () => axes(svg(), 'stairs-volts', 'stairs-start'), ID = i => `m39-5-stairs-${i + 1}`, S = SEMITONES(), tune = [...page.voice.settings.notes]; let looks = 0;
    const same = fixed(), begin = svg(), Y = scale(svg(), 'stairs-volts', 'y'), at = scale(svg(), 'stairs-step', 'x'), X = p => at(p) - 0.5; legible(svg()); assert.deepEqual(marked(svg(), 'stairs-volts').map(t => t.words), ['0', '0.5', '1', '1.5', '2'], 'the scale from 0 to 2 V');
    for (const i of STEPS) assert.equal(places(html, ID(i)).now, tune[i], `slider ${i + 1} at the start`);
    { const line = marked(svg(), 'stairs-line')[0].tag, gray = marked(svg(), 'stairs-start')[0].tag; assert.equal(attr(text(svg(), 'voltage in V'), 'fill'), attr(line, 'stroke'), 'the name of the staircase has its color'); assert.equal(attr(text(svg(), 'gray: tune at the start'), 'fill'), attr(gray, 'stroke'), 'the name of the gray tune has its color'); assert(attr(gray, 'stroke-dasharray')); assert.notEqual(attr(line, 'stroke'), attr(gray, 'stroke')); }
    /* The voltage of each step in a line. A rest has none. */
    const levels = (name, notes, what) => {
        const runs = marked(svg(), name).map(l => points(l.tag).map(([x, y]) => [X(x), Y(y)])); for (const [x, y] of runs.flat()) assert(x > -0.005 && x < 8.005 && y > -0.005 && y < POT + 0.005, `${what}: the line leaves the axes at ${x.toFixed(2)}, ${y.toFixed(2)} V`);
        const flat = runs.flatMap(r => r.slice(1).map((b, k) => [r[k], b])).filter(([a, b]) => Math.abs(b[0] - a[0]) > 0.01); for (const [a, b] of flat) near(a[1], b[1], 0.001, `${what}: a stair is not level`);
        STEPS.forEach(i => { const here = flat.filter(([a, b]) => a[0] < i + 0.5 && b[0] > i + 0.5); assert.equal(here.length, notes[i] ? 1 : 0, `${what}: ${here.length} lines at step ${i + 1}`); if (notes[i]) { near(here[0][0][1], S[notes[i]] / 12, 0.004, `${what}: height of step ${i + 1}`); near(here[0][0][0], i, 0.01, `${what}: start of step ${i + 1}`); near(here[0][1][0], i + 1, 0.01, `${what}: end of step ${i + 1}`); } });
        assert.equal(runs.length, notes.filter((n, i) => n && !notes[i - 1]).length, `${what}: the line has to break at a rest`);
    };
    const look = (i, notes) => {
        const what = `tune ${notes.join(' ')}`; assert.equal(fixed(), same, `the scale or the gray tune has moved: ${what}`); levels('stairs-line', notes, what); looks++; assert.deepEqual([...page.voice.settings.notes], notes, 'the instrument has another tune');
        marked(svg(), 'stairs-name').forEach((t, k) => { assert.equal(t.words, notes[k] ? nameOf(S[notes[k]]) : 'rest', `${what}: name of step ${k + 1}`); near(X(num(t.tag, 'x')), k + 0.5, 0.01, 'place of a name'); if (notes[k]) near(Y(num(t.tag, 'y')), S[notes[k]] / 12 + 0.1, 0.02, `${what}: the name stands above its stair`); });
        STEPS.forEach(k => assert.equal(page.text(ID(k) + '-val'), notes[k] ? three(S[notes[k]] / 12) + ' V' : 'rest', `${what}: value of slider ${k + 1}`)); const n = S[notes[i]], say = page.text('m39-5-stairs-say');
        assert.equal(say, !notes[i] ? `Step ${i + 1} is a rest. The gate stays low, and the line has a gap.` : n ? `Step ${i + 1}: ${nameOf(n)} is ${n} semitones above C3. Its pot gives ${n} ÷ 12 = ${three(n / 12)} V.` : `Step ${i + 1}: C3 is the lowest note. Its pot gives 0 V.`, 'the sentence');
        assert.equal(attr(svg(), 'aria-label'), `The voltages of the notes in eight steps, on a scale from 0 to 2 V: ${notes.map((h, k) => `step ${k + 1} ${h ? three(S[h] / 12) + ' V, ' + nameOf(S[h]) : 'rest'}`).join('. ')}.`, 'the description of the staircase');
    };
    tells(page, 'The next chart shows the voltage of each note, step by step. Each level part of the line has the name of its note above it.', 'If you change a step, a gray line still shows the tune at the start.');
    levels('stairs-start', tune, 'the gray tune'); look(6, tune);
    for (const i of STEPS) for (const h of places(html, ID(i)).list) { page.press('m39-5-stairs-reset'); page.set(ID(i), h); const notes = tune.map((n, k) => k === i ? h : n); assert.deepEqual(page.sets.at(-1), { notes }, 'the slider sets the instrument'); look(i, notes); }
    for (const h of [0, 1, 6, 11]) { STEPS.forEach(i => page.set(ID(i), h)); look(7, Array(8).fill(h)); } page.press('m39-5-stairs-reset'); assert.equal(svg(), begin, 'Reset has to bring the start back'); look(6, tune);
    starts(open(html), 'm39-5-stairs-say', ...STEPS.map(i => ID(i) + '-val'));
    // The question: step 8 plays the note of step 3.
    { const [from, to, note, octave] = [...told(page, /In the tune at the start, step 3 has ([\d.]+) V, so step 8 needs ([\d.]+) V too\./), /Both then play (\S+), one octave above (\S+)\./.exec(page.words)].flatMap(v => Array.isArray(v) && v.length > 2 ? v.slice(1) : v); near(from, S[tune[2]] / 12, 1e-9, 'step 3'); page.set(ID(7), tune[2]); assert.equal(page.text(ID(7) + '-val'), page.text(ID(2) + '-val')); assert.equal(page.text(ID(7) + '-val'), to + ' V', 'the answer'); assert.equal(note, nameOf(S[tune[2]])); assert.equal(octave, nameOf(S[tune[2]] - 12)); tells(page, 'Move step 8 up until it plays the same note as step 3. Which voltage does it need?'); assert(S[tune[7]] < S[tune[2]], 'step 8 has to go up'); }
    return looks;
}

// ---------- The clock ----------
function clock(html) {
    const page = open(html), svg = () => page.svg('m39-5-clock-view'), fixed = () => axes(svg(), 'clock-volts', 'clock-time', 'clock-start-cap', 'clock-start-out'); const same = fixed(), begin = svg(), X = scale(svg(), 'clock-time', 'x'), Y = scale(svg(), 'clock-volts', 'y'), { list, now } = places(html, 'm39-5-clock-rb'), full = []; legible(svg());
    const level = name => num(text(svg(), name), 'y') - 4, HIGH = level('high'), LOW = level('low'); assert(HIGH < LOW, 'high stands above low');
    for (const [name, line] of [['voltage of C in V', 'clock-cap'], ['pin OUT', 'clock-out'], [`gray: RB = ${now} kΩ`, 'clock-start-cap']]) assert.equal(attr(text(svg(), name), 'fill'), attr(one(svg(), line), 'stroke'), `the name "${name}" has another color than its line`); assert(attr(one(svg(), 'clock-start-cap'), 'stroke-dasharray')); assert.notEqual(attr(one(svg(), 'clock-start-cap'), 'stroke'), attr(one(svg(), 'clock-cap'), 'stroke'));
    const curves = (cap, out, T, what) => {
        const line = points(one(svg(), cap)).map(p => [X(p[0]), Y(p[1])]); assert(line.length >= 45 / T.period, `${what}: ${line.length} points`); for (const [t, v] of line) { assert(t > -0.001 && t < 1.001 && v > 1.6 && v < 3.4, `${what}: C leaves its limits at ${t.toFixed(3)} s with ${v.toFixed(2)} V`); near(v, T.at(Math.max(0, t)), 0.04, `${what}: C at ${t.toFixed(3)} s`); } near(line[0][0], 0, 0.001, 'start of the curve'); near(line.at(-1)[0], 1, 0.016, `${what}: the curve ends too early`);
        const way = points(one(svg(), out)).map(p => [X(p[0]), p[1] === HIGH ? 1 : p[1] === LOW ? 0 : NaN]), turns = way.slice(1).flatMap((b, i) => b[1] !== way[i][1] ? [[b[0] - way[i][0], b[0]]] : []), want = T.flips.filter(t => t < 0.995); assert(way.every(p => p[1] === 0 || p[1] === 1), `${what}: OUT is neither high nor low`); assert.deepEqual(way[0], [0, 1], `${what}: the chart begins with a tick`); near(way.at(-1)[0], 1, 0.001, `${what}: OUT ends too early`);
        assert.equal(turns.length, want.length, `${what}: OUT changes ${turns.length} times`); turns.forEach(([wide, t], i) => { near(wide, 0, 1e-6, `${what}: a sloping edge`); near(t, want[i], 0.0008, `${what}: change ${i + 1} of OUT`); });
    };
    for (const kilo of list) {
        const T = timer({ rb: kilo * 1e3 }), what = `RB = ${kilo} kΩ`, before = page.sets.length; page.set('m39-5-clock-rb', kilo); assert.equal(fixed(), same, `the scale or the gray lines have moved with ${what}`); curves('clock-cap', 'clock-out', T, what); if (kilo === now) assert.equal(svg(), begin, 'the start');
        const numbers = marked(svg(), 'clock-step'), whole = Math.floor(1.005 / T.period); assert.deepEqual(numbers.map(t => t.words), Array.from({ length: whole }, (_, i) => String(i + 1)), `${what}: the numbers of the steps`); numbers.forEach((t, i) => near(X(num(t.tag, 'x')), (i + 0.5) * T.period, 0.002, `${what}: place of a number`)); if (Math.abs(whole * T.period - 1) < 0.005) full.push([kilo, whole]);
        const say = page.text('m39-5-clock-say'), m = /^OUT is high for ([\d.]+) ms and low for ([\d.]+) ms\. f = ([\d.]+) ÷ \(([\d.]+) kΩ × 10 µF\) = ([\d.]+) Hz\. With two notes in a beat, this is (\d+) bpm\.$/.exec(say); assert(m, say); const [high, low, top, sum, f, bpm] = m.slice(1).map(Number);
        close(high, 1000 * T.up, 0.005, `${what}: high`); close(low, 1000 * T.down, 0.005, `${what}: low`); near(sum, 1 + 2 * kilo, 1e-9, `${what}: RA + 2 · RB`); close(f, 1 / T.period, 0.004, `${what}: frequency`); close(top / (sum * 1e3 * 10e-6), f, 0.005, `${what}: the sum in the sentence`); near(bpm, 60 / (2 * T.period), 0.8, `${what}: tempo`);
        assert.deepEqual(page.sets.slice(before), [{ tempo: bpm }], `${what}: the tempo of the instrument`); assert.equal(page.text('m39-5-clock-rb-val'), kilo + ' kΩ');
    }
    page.set('m39-5-clock-rb', list.at(-1)); curves('clock-start-cap', 'clock-start-out', timer({ rb: now * 1e3 }), 'the gray lines'); { const [slowest, fastest] = tempos(), used = page.sets.map(s => s.tempo); assert(Math.min(...used) >= slowest && Math.max(...used) <= fastest, 'the slider leaves the range of Tempo'); }
    starts(open(html), 'm39-5-clock-say', 'm39-5-clock-rb-val');
    // The question: one place of the slider alone has two steps that fill the second.
    { tells(page, 'The chart shows one second. Each white number is one whole step, and at the start four of them fill the second. Move RB until step 2 ends exactly at 1 s. Which tempo is this?'); near(4 * timer({ rb: now * 1e3 }).period, 1, 0.005, 'four steps in the second at the start'); const two = full.filter(v => v[1] === 2), [bpm, kilo, sum] = told(page, /It is (\d+) bpm, with RB = ([\d.]+) kΩ\. RA \+ 2 · RB is then (\d+) kΩ, twice as much as before\. RB itself is a little more than twice as large, because RA stays at 1 kΩ\./); assert.deepEqual(two, [[kilo, 2]], 'the place with two steps'); near(bpm, 30 / timer({ rb: kilo * 1e3 }).period, 0.2, 'the tempo of the answer'); assert.equal(sum, 1 + 2 * kilo); assert.equal(sum, 2 * (1 + 2 * now)); assert(kilo / now > 2 && kilo / now < 2.1, 'a little more than twice'); }
    return list.length;
}
/* The two ends of the slider Tempo, tried out on the real instrument. */
let ends = null; const tempos = () => { if (!ends) { const w = small.start(), input = w.$('#synth-tempo'); ends = [input.at.min, input.at.max].map(at => { input.value = at; input.fire('input'); return w.tried.synth.settings.tempo; }); assert(ends[1] > ends[0]); } return ends; };

// ---------- The text ----------
const sentences = page => page.words.split(/(?<=[.?!:]) (?=[A-Z“])/);
function words(html) {
    const page = open(html), [, options] = page.calls[0], w = small.start({ make: ({ SynthLab }) => ({ synth: SynthLab.synth('synth', options) }) }), list = [{ host: 'm39-5-voice', kind: 'synth', blocks: options.blocks, settings: { ...w.tried.synth.settings } }];
    // The two marked pitches.
    { const found = promises.find(html); assert.deepEqual(found.map(p => p.kind), ['pitch', 'pitch'], 'two marked pitches'); for (const p of found) { const { goal, set } = promises.read(p.kind, p.at, p.text, list); near(goal, C3 * 2 ** (set.key / 12), 0.06, `the marked pitch of key ${set.key}`); } }
    // Voltage and note.
    { const [volt] = told(page, /So one semitone needs 1\/12 of a volt, or ([\d.]+) V/); near(volt, 1 / 12, 0.0005, 'a semitone in V'); tells(page, 'one volt more plays a note one octave higher, with twice the frequency', 'An octave has twelve semitones. A semitone is the distance from one key to the next, black keys included.'); assert(html.includes('\\[ \\text{voltage} = \\frac{\\text{semitones above C3}}{12} \\cdot 1\\ \\text{V} \\]'), 'the formula of the voltage');
      const m = /(\S+) lies (\d+) semitones above C3\. If 0 V plays C3 at ([\d.]+) Hz, (\S+) needs (\d+) ÷ (\d+) × 1 V = ([\d.]+) V\. It sounds at ([\d.]+) Hz/.exec(page.words); assert(m, 'the example of a note'); const [name, n, c, same, up, down, v, hz] = m.slice(1); assert.equal(name, same); assert.equal(nameOf(Number(n)), name, 'the note of the example'); assert.deepEqual([up, down], [n, '12']); near(Number(v), Number(n) / 12, 0.0005, 'the voltage of the example'); near(Number(hz), Number(c) * 2 ** Number(v), 0.1, 'the frequency that belongs to this voltage'); }
    { const [top, half] = told(page, /One end of the resistor is at (\d) V and the other end at ground, the point with 0 V\. The knob moves the wiper between the two ends\. In the middle, the wiper is at (\d) V\./); assert.deepEqual([top, half], [POT, POT / 2], 'the pot'); }
    // Half of the turn is half of the voltage only for one kind of pot. The angles of the page need it too.
    { const m = /We use (linear|logarithmic) pots, so each degree of the turn adds the same voltage\./.exec(page.words); assert(m, 'the kind of pot'); const law = { linear: x => x, logarithmic: x => (81 ** x - 1) / 80 }[m[1]], adds = Array.from({ length: 24 }, (_, i) => POT * (law((i + 1) / 24) - law(i / 24))); near(POT * law(0.5), POT / 2, 1e-9, 'the voltage of this pot in its middle'); for (const v of adds) near(v, 1 / 12, 1e-9, 'one semitone more on this pot'); }
    tells(page, 'A pot always gives some voltage, so a rest needs a second signal, the gate. It goes high when a note starts and low when the note ends, as if a key were pressed and released.', 'The sliders are the eight pots, and they also change the tune in the instrument. They jump from note to note and skip some keys, such as C♯3.'); { const zero = told(page, /A line at 0 V is the note C3, as in steps (\d), (\d) and (\d)\./); assert.deepEqual(zero, STEPS.filter(i => page.voice.settings.notes[i] === 1).map(i => i + 1), 'the steps at 0 V'); assert(!SEMITONES().includes(1), 'a slider reaches C♯3'); }
    // The clock. The limits, the halves and the factor come from the walk.
    const T = timer({ rb: 17.5e3 }), tau = (ra, rb) => (ra + rb) * 10e-6;
    { const [hi, supply, lo] = told(page, /At ([\d.]+) V, two thirds of the (\d) V, OUT goes low\. .*? At ([\d.]+) V, one third, DISCH lets go and OUT goes high\. This is the next tick\./); assert.equal(supply, TOP); near(hi, T.at(T.up), 0.005, 'the upper limit'); near(lo, T.at(T.period), 0.005, 'the lower limit');
      const [goal, low, far, high, left, floor, from, to] = told(page, /C charges toward a goal of ([\d.]+) V\. It starts at ([\d.]+) V, which is ([\d.]+) V below the goal, and stops at ([\d.]+) V, which is ([\d.]+) V below it\. On the way down, the goal is ([\d.]+) V, and C falls from ([\d.]+) V to ([\d.]+) V\. Either way, half of the distance to the goal is left\./); near(goal - (goal - T.at(0)) * Math.exp(-T.up / tau(1e3, 17.5e3)), T.at(T.up), 0.002, 'the goal on the way up'); near(floor + (T.at(T.up) - floor) * Math.exp(-T.down / tau(0, 17.5e3)), T.at(T.period), 0.002, 'the goal on the way down'); assert.deepEqual([low, high], [to, from], 'the two limits'); near(low, T.at(0), 0.005, 'the start of the way up'); near(from, T.at(T.up), 0.005, 'the start of the way down'); near(far, TOP - T.at(0), 0.005, 'distance on the way up'); near(left, TOP - T.at(T.up), 0.005, 'distance on the way up'); near(T.at(T.up), far, 0.005, 'distance on the way down'); near(T.at(T.period), left, 0.005, 'distance on the way down'); near(left / far, 0.5, 0.002, 'half of it is left'); }
    tells(page, 'OUT is high, and C charges from 5 V through RA and RB.', 'The pin DISCH now connects the point between RA and RB to ground, so C discharges through RB alone.', 'The pin THRESH watches the voltage of C.', 'The pin TRIG watches the same voltage.', 'R is RA + RB on the way up and RB alone on the way down.', 'The time up and the time down together are one step. The frequency f counts the ticks in one second, so it is 1 divided by the length of a step. With 1 ÷ 0.693 = 1.44, this gives:', 'RA cannot be zero, because DISCH would then connect the 5 V straight to ground.');
    { const [k] = told(page, /halving the distance takes ln 2 = ([\d.]+) times R · C/); near(k, T.up / tau(1e3, 17.5e3), 0.0005, 'the factor on the way up'); near(k, T.down / tau(0, 17.5e3), 0.0005, 'the factor on the way down'); const f = /t_\\text\{high\} &= ([\d.]+) \\cdot \(R_A \+ R_B\)\\, C \\\\ t_\\text\{low\} &= ([\d.]+) \\cdot R_B C \\\\ f &= \\frac\{([\d.]+)\}\{\(R_A \+ 2 R_B\)\\, C\}/.exec(html); assert(f, 'the formulas of the clock'); assert.deepEqual(f.slice(1, 3).map(Number), [k, k], 'the factors of the two times'); near(Number(f[3]), tau(1e3, 35e3) / T.period, 0.005, 'the factor of the frequency'); }
    { const [, kind, inBeat] = /You want 120 bpm in (\w+) notes, (\w+) in each beat\./.exec(page.words) || [], [bpm, sixty, per, rate, step, all] = told(page, /You want 120 bpm in \w+ notes, \w+ in each beat\. That makes (\d+) ÷ (\d+) × (\d) = (\d) steps a second\. Each step lasts ([\d.]+) s, and all eight take (\d) s\. With C = 10 µF:/); assert.equal(bpm, options.start.tempo); assert.deepEqual([{ quarter: 1, eighth: 2, sixteenth: 4 }[kind], { one: 1, two: 2, four: 4 }[inBeat]], [per, per], 'the notes in a beat'); near(bpm / sixty * per, rate, 1e-9, 'steps a second'); assert.equal(sixty, 60); const heard = played(w.box.SynthLab.engine, { notes: Array(8).fill(1), tempo: bpm, root: 0 }, 2.001).map(n => n.from); near(heard[1], step, 1e-9, 'length of a step'); near(heard[8], all, 1e-9, 'length of the round'); near(1 / T.period, rate, 0.01, 'the clock of the example');
      const e = /R_A \+ 2 R_B = \\frac\{([\d.]+)\}\{(\d)\\ \\text\{Hz\} \\cdot (\d+)\\ \\text\{µF\}\} = (\d+)\\ \\text\{k\}\\Omega/.exec(html); assert(e, 'the formula of the example'); near(Number(e[4]), 1000 * tau(1e3, 35e3) / T.period / (Number(e[2]) * Number(e[3])), 0.1, 'RA + 2 · RB'); assert.equal(Number(e[2]), rate); near(Number(e[1]) * 1000 / (e[2] * e[3]), Number(e[4]), 1e-9, 'the sum of the example'); const [ra, twice, rb] = told(page, /We choose RA = (\d) kΩ\. That leaves (\d+) kΩ for twice RB, so RB is ([\d.]+) kΩ\./); assert.deepEqual([ra + twice, 2 * rb], [Number(e[4]), twice], 'RB of the example'); assert.equal(places(html, 'm39-5-clock-rb').now, rb, 'the chart starts with these parts'); }
    // A pot that is a little off.
    { const m = /Suppose one gives ([\d.]+) V too much\. Musicians divide a semitone into (\d+) cents\. One volt adds an octave, which has ([\d,]+) cents\. So the note is ([\d.]+) V × ([\d,]+) cents per volt = (\d+) cents too high, about an? (\w+) of a semitone\. On a pot that covers (\d) V in a turn of (\d+)°, a slip of ([\d.]+)° is enough for this error\./.exec(page.words); assert(m, 'the pot that is a little off');
      const [off, semitone, octave, same, per, cents, , volts, turn, angle] = m.slice(1).map(value), share = { fifth: 5, sixth: 6, eighth: 8, tenth: 10 }[m[7]]; assert.deepEqual([semitone, octave, per, same], [100, 1200, 1200, off], 'cents in a semitone, an octave and a volt'); near(cents, 1200 * Math.log2(2 ** off), 1e-6, 'the error in cents'); near(cents / 100, 1 / share, 0.006, 'the part of a semitone'); assert.deepEqual([volts, turn], [POT, TURN]); near(angle, off / POT * TURN, 0.005, 'the error in degrees');
      // What people notice. The numbers are true for pure tones at 60 dB, so the same sentence has to say that.
      for (const s of sentences(page).filter(s => /\b(17|6) cents\b/.test(s))) assert(/pure tones/.test(s) && /\b60 dB\b/.test(s), `the numbers about hearing stand without their condition: ${s}`);
      const [a, fa, b, fb] = told(page, /the smallest change that people notice is about (\d+) cents at (\d+) Hz and (\d+) cents at ([\d,]+) Hz\./); assert.deepEqual([a, b], [NOTICED[fa], NOTICED[fb]], 'the values of Table 1'); const [c, little, enough] = told(page, /So (\d+) cents is too little at ([\d,]+) Hz and enough at ([\d,]+) Hz\./); assert.equal(c, cents); assert.deepEqual(told(page, /In which tones can people hear (\d+) cents\? A pure tone is a sine wave, so it has no harmonics\./), [cents], 'the question about hearing'); assert(c < NOTICED[little] && c > NOTICED[enough], 'which error people notice');
      // Two tones at the same time: they beat, so a smaller error is heard than the table says.
      const both = /These numbers hold for (one tone after another|two tones at the same time)\. If two instruments play (\d+) Hz together and one is (\d+) cents off, you hear the sound get louder and softer ([\d.]+) times a second\./.exec(page.words); assert(both, 'the fold about two tones'); const [f, apart, beats] = both.slice(2).map(Number); assert.equal(both[1], 'one tone after another', 'the answer about two tones'); assert.deepEqual([f, apart], [little, cents], 'the example of two tones'); near(beats, f * 2 ** (apart / 1200) - f, 0.05, 'the beats of two tones');
      // The quantizer: it takes this error away from every note, and leaves the note.
      const [part] = told(page, /Some sequencers, such as the ARP 1601, have a quantizer, which rounds each voltage to the nearest 1\/(\d+) V\./); for (let n = 0; n <= 12 * POT; n++) near(Math.round((n / 12 + off) * part) / part, n / 12, 1e-9, 'the quantizer'); tells(page, 'A pot that is a little off then still gives the right note.', 'Rounding to 1/12 V ARP, service manual of the Sequencer 1601, page 2', 'In tones with harmonics, like those of a synthesizer, people often notice even smaller errors.', 'Smaller steps in tones with harmonics Kunchur, page 7'); }
    // The rows about the sources.
    tells(page, '17 cents at 250 Hz and 6 cents at 1,000 Hz Kunchur, page 7, Table 1, for pure tones at 60 dB.', 'One third, two thirds, 0.693 and 1.44 NE555 data sheet, page 12', 'Nobody has built this circuit for the lesson, so');
    // The typed answer, with the box that says what it accepts.
    { assert.equal(page.asked.length, 1); const [task] = page.asked, box = createLessonContext(html).context, takes = typed => vm.runInContext(`AD.checkAnswerText(${JSON.stringify(typed)}, ${JSON.stringify(task.unit)}, ${task.expected}, ExerciseWidget.toleranceFraction(${task.expected}, ${task.tolerance})).ok`, box), m = /A tune runs at (\d+) bpm in sixteenth notes, (\w+) in each beat\. Which frequency does the clock need\?/.exec(task.question); assert(m, task.question); const per = { two: 2, three: 3, four: 4 }[m[2]], want = Number(m[1]) / 60 * per; near(task.expected, want, 1e-9, 'the typed answer'); assert(task.tolerance <= 0.05 && task.hint, 'the tolerance');
      for (const typed of ['6', '6 Hz', '6.0 Hz', '6.1']) assert(takes(typed), `the question refuses ${typed}`); for (const typed of ['3', '3 Hz', '1.5', '360', '22.5', '4']) assert(!takes(typed), `the question accepts ${typed}`);
      const s = /^(\d+) ÷ 60 = ([\d.]+) beats a second, and ([\d.]+) × (\d) = (\d) steps a second, so (\d) Hz\. If you got (\d) Hz, you counted two notes in a beat, as in the example\. If you got ([\d.]+) Hz, you stopped at the beats\. If you got (\d+), you counted the steps in a minute\.$/.exec(task.solution); assert(s, task.solution); const beats = Number(m[1]) / 60; assert.deepEqual(s.slice(1).map(Number), [Number(m[1]), beats, beats, per, want, want, 2 * beats, beats, per * Number(m[1])], 'the solution'); }
    // The choice question.
    { const q = /A pot covers (\d) V in a turn of (\d+)°\. How far do you turn it for one semitone\?/.exec(page.words); assert(q, 'the choice question'); const right = Number(q[2]) / Number(q[1]) / 12, all = [...html.matchAll(/<li data-k="(\w)">([\d.]+)°\s*<div class="cp-why">([\s\S]*?)<\/div><\/li>/g)].map(m => [m[1], Number(m[2]), plain(m[3])]); assert.equal(all.length, 4); assert.deepEqual(all.filter(o => Math.abs(o[1] / right - 1) < 0.02).map(o => o[0]), [/data-answer="(\w)"/.exec(html)[1]], 'the right option');
      const why = Object.fromEntries(all.map(o => [o[1], o[2]])); for (const [angle, sum] of [[TURN / 12, '270° ÷ 12'], [TURN / 24, '270° ÷ 24 = 11.25°'], [360 / 24, '360° ÷ 24'], [TURN / 2, 'Half of the turn is half of the voltage, 1 V. That is a whole octave.']]) assert(why[angle] && why[angle].includes(sum), `the reason under ${angle}°`); }
}

// ---------- The chips ----------
function chips(html) {
    const page = open(html);
    // Eight outputs, and ten in the other chip. With eight steps, its output 8 has to lead to RESET.
    { const count_ = { eight: 8, ten: 10 }, m = /A CD4017B works too\. It is the same kind of chip with (\w+) outputs, and most of its outputs are at other pins\. For (\w+) steps, connect its output (\d) to RESET, in place of the button\./.exec(page.words); assert(m, 'the sentence about the CD4017B'); assert.equal(count_[m[1]], CHIPS.CD4017B, 'outputs of the CD4017B'); const list = counter(CHIPS.CD4017B, { reset: k => k === Number(m[3]) }); assert.equal(list.indexOf(0, 1), count_[m[2]], 'steps with this output at RESET'); assert.equal(Math.max(...list), count_[m[2]] - 1, 'the highest output'); }
    { const m = /Only one of its outputs 0 to (\d) is high at a time, and this output closes its switch\./.exec(page.words); assert(m, 'the sentence about the outputs'); assert.equal(Number(m[1]) + 1, CHIPS.CD4022B, 'outputs of the CD4022B'); { const [, each] = /The CD4022B has (one output|two outputs) for each step, but the counter U2 counts in binary/.exec(page.words) || []; assert.equal({ 'one output': 1, 'two outputs': 2 }[each], CHIPS.CD4022B / STEPS.length, 'outputs for each step'); } tells(page, 'Eight outputs, one high at a time, the next one when CLOCK goes high CD4022B data sheet, pages 3-51 and 3-52', 'The CD4022B is the counter. Only one of its outputs 0 to 7 is high at a time'); assert(!/CD4017B[^.]*\beight outputs|CD4022B[^.]*\bten outputs/.test(page.words), 'the outputs of the two chips are exchanged'); assert.deepEqual(counter(CHIPS.CD4022B, { ticks: 9 }), [...STEPS, 0, 1]); }
    // The instrument starts with step 1. The chip does that only after a pulse at RESET.
    tells(page, 'The instrument always starts with step 1. A CD4022B needs a high pulse at RESET for that.'); assert.equal(counter(CHIPS.CD4022B, { from: 5, reset: () => true, ticks: 1 })[1], 0, 'a high RESET leads to output 0');
    // The other kind of gate.
    { const m = /A gate that goes (high|low) when a note starts\. Some synthesizers, such as the (Korg [\w-]+ mini), need this kind\./.exec(page.words); assert(m, 'the other kind of gate'); assert.equal(m[1], GATE[m[2]], 'the gate of this synthesizer'); tells(page, 'A gate that goes low Korg, questions about the SQ-1'); }
    // The load on a pot: the wiper gives less, so the note gets lower.
    { tells(page, 'If the oscillator draws a current from the wiper, the voltage falls and the note gets lower.'); const wiper = load => { const low = 5e3 * load / (5e3 + load); return POT * low / (5e3 + low); }; assert(wiper(100e3) < wiper(1e12)); const [pot, load, low] = told(page, /With a (\d+) kΩ pot in the middle of its turn and a load of (\d+) kΩ, the note is (\d+) cents too low\./), half = pot * 1e3 / 2, lower = half * load * 1e3 / (half + load * 1e3); near(low, 1200 * (POT / 2 - POT * lower / (half + lower)), 0.5, 'the note under a load'); }
}

// ---------- The folds for builders ----------
function builder(html) {
    const page = open(html), fold = name => { const m = new RegExp(`<summary>${name}\\?</summary>([\\s\\S]*?)</details>`).exec(html); assert(m, `there is no fold "${name}"`); return { html: m[1], words: plain(m[1]) }; }, clock = fold('How do I build the clock with real parts'), count_ = fold('How do I build the counter and its switches');
    for (const { words } of [clock, count_]) assert(words.split(' ').length <= 320, 'a fold is too long');
    // Which drawing to build, and the pins that it leaves out. Its 555 has a pin DISCH. In the one for Circuit Toy, a switch takes its place.
    { const [, only, name] = /The circuit for (Circuit Toy) is only for the simulator\. Use the drawing “([^”]+)”\. The list adds what it does not show\./.exec(clock.words) || []; assert(only, 'the fold does not say which drawing to use'); assert(html.includes(`<span>${name}</span></div>\n            <div class="lab-drawing" id="m39-5-count-view">`), 'the drawing for the builder has another name'); const drawn = page.drawings[0].spec.texts.map(t => t.text), toy = page.drawings[1].spec.texts.map(t => t.text); assert(drawn.includes('DISCH') && !toy.includes('DISCH') && toy.includes('NC'), 'the drawing with DISCH');
      const inDrawing = ['VCC', 'DISCH', 'THRESH', 'TRIG', 'GND', 'OUT'].filter(pin => drawn.includes(pin)).length, [, more] = /The 555 has (\w+) more pins?\./.exec(clock.words) || []; assert.equal({ one: 1, two: 2, three: 3 }[more], 8 - inDrawing, 'the pins of the 555 that are left'); for (const pin of ['RESET', 'CTRL', 'CONT', 'CLOCK INHIBIT']) assert(!drawn.includes(pin), `the drawing shows ${pin}`); assert(count_.words.startsWith(`The drawing “${name}” leaves out some pins of the CD4022B.`), 'the second fold names another drawing'); }
    // RB and C. The tempo comes from the walk through the 555.
    { const [rb, c, off, example, slow, fast, fixed, pot, low, high] = told(clock, /No standard resistor has ([\d.]+) kΩ, the value of RB\. C is a (\d+) µF electrolytic capacitor and can be off by (\d+)%\. The (\d+) bpm of the example can then be anything from (\d+) to (\d+) bpm\. So make RB from (\d+) kΩ in series with a (\d+) kΩ pot, and connect the wiper of the pot to one of its ends\. This gives you a knob for about (\d+) to (\d+) bpm\./), bpm = (kilo, share = 1) => 30 / timer({ rb: kilo * 1e3, c: c * 1e-6 * share }).period;
      const E192 = Array.from({ length: 192 }, (_, n) => Math.round(100 * 10 ** (n / 192)) / 10), E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91]; assert.equal(rb, places(html, 'm39-5-clock-rb').now, 'RB of the example'); assert(E192.includes(17.4) && E192.includes(17.6) && ![...E192, ...E24].includes(rb), 'RB is a standard value'); assert(E24.includes(fixed), 'the fixed resistor is not a standard value'); assert(POTS.includes(pot), 'nobody sells this pot');
      assert.equal(off / 100, CAPACITOR, 'the tolerance of the capacitor'); near(bpm(rb), example, 0.5, 'the tempo of the example'); near(bpm(rb, 1 + off / 100), slow, 0.5, 'the tempo with the largest capacitor'); near(bpm(rb, 1 - off / 100), fast, 0.5, 'the tempo with the smallest capacitor'); near(bpm(fixed + pot), low, 0.6, 'the slow end of the knob'); near(bpm(fixed), high, 0.6, 'the fast end of the knob'); for (const share of [1 - CAPACITOR, 1 + CAPACITOR]) assert(bpm(fixed + pot, share) < example && bpm(fixed, share) > example, 'the knob does not make up for the capacitor'); }
    tells(clock, 'RESET goes to the supply, and CTRL (CONT in the data sheet) gets a 10 nF capacitor to ground, as in Lesson 9-4.', 'The NE555 data sheet also recommends a ceramic 0.1 µF capacitor from VCC to GND.', 'The minus side of C goes to ground.'); tells(page, 'Nobody has built this circuit for the lesson, so build the part around the 555 first and test it before you add the counter.', '10 nF at CTRL NE555 data sheet, page 12, Figure 6-5', '0.1 µF from VCC to GND NE555 data sheet, page 18'); assert(clock.html.includes('href="#module-9/lesson-4"'), 'the link to Lesson 9-4');
    // The level that CLOCK needs, against what the two timers give. With the resistor, a low OUT still has to be low.
    { const [supply, need, gives, left, ohm, other] = told(clock, /With a (\d) V supply, a high level at CLOCK of the CD4022B has to be at least ([\d.]+) V\. At OUT, an NE555 typically gives about ([\d.]+) V at 1 mA, only ([\d.]+) V more\. A ([\d.]+) kΩ resistor from OUT to the supply raises this level\. A TLC555 gives at least ([\d.]+) V without the resistor\./); assert.deepEqual([supply, need], [TOP, HIGH_IN], 'the level that CLOCK needs'); near(gives, TOP - NE555.drop, 0.05, 'the high level of the NE555'); near(left, gives - need, 1e-9, 'what is left'); level2V(page); assert((TOP - NE555.low) / (ohm * 1e3) <= NE555.sinks && NE555.low < LOW_IN, 'the resistor is too small for a low OUT'); assert(other === TLC555 && other > need, 'the high level of the TLC555'); }
    // The gate: neither drawing has one. OUT goes high at the start of each step, at the rest too.
    { const all = page.drawings.flatMap(({ spec }) => [...spec.texts.map(t => t.text), ...[...spec.parts, ...spec.blocks].map(p => p.label || '')]), [, says] = /A synthesizer also needs a gate to start each note, and this circuit has (no|a) part that makes one\./.exec(count_.words) || []; assert.equal(says, all.some(t => /gate/i.test(t)) ? 'a' : 'no', 'the gate of this circuit');
      const T = timer({ rb: 17.5e3, until: 2.2 }), rest = page.voice.settings.notes.indexOf(0), begins = [0, ...T.flips.filter((_, i) => i % 2)]; assert(rest > 0 && begins.length > STEPS.length, 'eight steps with a rest'); near(begins[rest], rest * T.period, 1e-3, 'OUT at the rest'); tells(count_, 'This circuit gives only the voltage of each note.', 'If you use OUT of the 555 as the gate, a note starts at a rest too, because OUT goes high in every step.'); }
    // The counter: it has to count, RESET has to be low, and the button leads to step 1.
    { const m = /leaves out some pins of the CD4022B\. CLOCK INHIBIT goes to (ground|the supply)\. RESET goes to ground through (\d+) ([kM])Ω, and a button from RESET to the supply sets the counter to step (\d)\. Without this button, the tune may begin at another step\. The CD4022B and the chips with the switches also need the 5 V supply\./.exec(count_.words); assert(m, 'the pins of the counter'); assert(change(counter(CHIPS.CD4022B, { inhibit: m[1] !== 'ground' })), 'the counter does not count'); assert(LEAK * Number(m[2]) * { k: 1e3, M: 1e6 }[m[3]] < LOW_IN, 'RESET is not low'); assert.equal(counter(CHIPS.CD4022B, { from: 5, reset: () => true, ticks: 0 })[0] + 1, Number(m[4]), 'the step after the button'); }
    // The switches: one for each step, one closed at a time, a level that the counter reaches, and no loss behind a buffer.
    { const m = /Two CD4066B chips hold the (\w+) switches, (\w+) in each\. A (high|low) level at the control pin closes a switch\. With a 5 V supply, this level has to be at least ([\d.]+) V, and the outputs of the CD4022B reach almost 5 V\. A closed switch still has about ([\d,]+) Ω\. This does no harm if one buffer follows the switches, because then almost no current flows\./.exec(count_.words); assert(m, 'the sentences about the switches'); const inChip = { two: 2, three: 3, four: 4 }[m[2]], ohms = value(m[5]); assert.deepEqual([inChip, 2 * inChip, { six: 6, eight: 8, ten: 10 }[m[1]]], [SWITCH.inChip, STEPS.length, STEPS.length], 'the switches in two chips'); assert.equal(STEPS.filter(k => (k === 3) === (m[3] === 'high')).length, 1, 'switches that are closed at the same time');
      assert.equal(Number(m[4]), SWITCH.need, 'the level at the control pin'); assert(HIGH_COUNTER > SWITCH.need && HIGH_COUNTER > 4.9, 'the outputs reach this level'); assert.equal(ohms, SWITCH.ohms, 'the resistance of a closed switch'); const lost = load => 1200 * (2500 + ohms) / (2500 + ohms + load); assert(lost(1e9) < 0.01 && lost(100e3) > 30, 'the buffer'); }
    // The other counter: its pins, and the way of the data sheet.
    { const other = STEPS.filter(k => OUTPUTS.CD4017B[k] !== OUTPUTS.CD4022B[k]).length, m = /and (most|all|none) of its outputs are at other pins\./.exec(count_.words); assert(m, 'the pins of the CD4017B'); assert.equal(m[1], other === 8 ? 'all' : other > 4 ? 'most' : 'none', `${other} of 8 outputs are at other pins`); tells(count_, 'connect its output 8 to RESET, in place of the button. The data sheet puts a flip-flop in between, a memory for one bit that makes the reset pulse longer.'); }
    tells(page, 'At least 3.5 V at CLOCK, almost 5 V at the outputs CD4022B data sheet, page 3-53', 'About 3.7 V at OUT, and the 1 kΩ resistor NE555 data sheet, page 8, Figure 5-4, at 1 mA and 25 °C, and page 12, Figures 6-5 and 6-6', 'At least 4.1 V at OUT TLC555 data sheet (PDF), page 7, at 1 mA', 'Four switches in a chip, 3.5 V at the control pin, 470 Ω CD4066B data sheet (PDF), pages 1, 5 and 7. 470 Ω is the typical value at 5 V and 25 °C, and the limit is 1,050 Ω.', 'The pins of the CD4017B and the flip-flop CD4017B data sheet, pages 3-51 and 3-55', 'The 20% for a capacitor Nichicon, series UVR (PDF), page 1', '5 kΩ and 20 kΩ pots, and the 20% for a pot Bourns, series PTV09 (PDF), table of the standard values and page 1');
}

// ---------- The interview ----------
/* Six faults. Each one gives a tune with one pitch. The model says which half of the circuit shows it, and the answer has to find it there. */
function interview(html) {
    const page = open(html), body = /What do you measure first\?<\/summary>([\s\S]*?)<\/details>/.exec(html), parts = [...body[1].matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => plain(m[1])); tells(page, 'An eight-step sequencer plays its notes at the right tempo, but all of them have the same pitch. What do you measure first?');
    assert(parts.join(' ').split(' ').length <= 100, 'the answer has more than 100 words'); assert(parts[0] === 'I measure the counter outputs with an oscilloscope. They show which half holds the fault: clock and counter, or the rest.', 'the answer does not begin at the outputs');
    const half = moves => { const name = moves ? 'take turns' : 'stand still', all = parts.slice(1).filter(p => p.startsWith(`If the outputs ${name}, `)); assert.equal(all.length, 1, `${all.length} paragraphs about outputs that ${name}`); return all[0]; };
    const volts = STEPS.map(k => k / 12), look = ({ supply = TOP, ticks = TOP, stuck = 3, ...pins }) => { const works = supply > 0 && ticks >= HIGH_IN, list = counter(8, works ? pins : { inhibit: true }); return { moves: change(list), stops: [0, 1, 2].findIndex(i => !change(list.map(k => i < stuck ? volts[k] : 0.4))) }; };
    for (const [what, fault, moves, stops, words] of [
        ['a chip without its supply', { supply: 0 }, false, 0, /I check the supply/], ['ticks that are too low', { ticks: 3.3 }, false, 0, /the level of the ticks at CLOCK/], ['a high RESET', { reset: () => true }, false, 0, /RESET and CLOCK INHIBIT must be low\. A high/], ['a high CLOCK INHIBIT', { inhibit: true }, false, 0, /RESET and CLOCK INHIBIT must be low\. A high/],
        ['a break between the pots and the oscillator', { stuck: 1 }, true, 1, /I follow the voltage from the pots to the oscillator\. The fault is near the point where this voltage stops changing\./], ['a broken oscillator', { stuck: 3 }, true, -1, /If it changes everywhere, the oscillator is at fault\./]
    ]) { assert.deepEqual(look(fault), { moves, stops }, `the model of ${what}`); assert(words.test(half(moves)), `the answer does not find ${what}`); }
    { const m = /A high (RESET|CLOCK INHIBIT) holds the counter at output (\d), and a high (RESET|CLOCK INHIBIT) stops it where it is\./.exec(half(false)); assert(m, 'the two pins of the interview'); const fault = { RESET: { reset: () => true }, 'CLOCK INHIBIT': { inhibit: true } }, held = [0, 3, 6].map(from => counter(8, { ...fault[m[1]], from }).slice(1)), stuck = [0, 3, 6].map(from => counter(8, { ...fault[m[3]], from })); assert(held.every(l => l.every(k => k === Number(m[2]))), `a high ${m[1]} does not hold the counter at output ${m[2]}`); assert(stuck.every((l, i) => l.every(k => k === [0, 3, 6][i])), `a high ${m[3]} does not stop the counter where it is`); assert(change(counter(8)), 'a good counter'); }
}

// ---------- The table for Circuit Toy ----------
/* The rows of the table: name, kind, value, and the nodes with their pins. */
function rowsOf(html) {
    const from = html.indexOf('<!-- toy: synth-sequencer -->'), card = html.slice(from, html.indexOf('<h3>Practice</h3>')); assert(from > 0 && card.length > 3000);
    const rows = [...card.matchAll(/<tr><td class="mono">(\w+)<\/td><td>([^<]*)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => { const connect = plain(m[4]).replace(/\s*\((?:N[OC]|Q3 and CY) stays? free\)/, ''), pins = {}, two = /^(from|between) (\w+) (?:to|and) (\w+)$/.exec(connect), pot = /^pin 1 (\w+), pin 2 (\w+), wiper (\w+)$/.exec(connect); if (two) Object.assign(pins, { a: two[2], b: two[3] }); else if (pot) Object.assign(pins, { 1: pot[1], 2: pot[2], wiper: pot[3] }); else { const all = [...connect.replace(/^pins /, '').matchAll(/(\w+) (\w+)(?:, |$)/g)]; assert(all.length > 2, `${m[1]}: ${connect}`); for (const [, pin, node] of all) pins[pin] = node; } return { name: m[1], kind: m[2], value: plain(m[3]), pins }; });
    assert.deepEqual(rows.map(r => r.name), ['V1', 'RA', 'RB', 'C1', 'U1', 'S1', 'U2', 'RV1', 'RV2', 'RV3', 'S2', 'S3'], 'the rows of the table'); return { rows, card };
}
function build(html) {
    const page = open(html), { rows, card } = rowsOf(html), { spec, svg } = page.drawings[1], { parts, place } = finder(spec), gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y); legible(svg); assert.equal(page.svg('m39-5-build-view'), svg);
    { const at = card.indexOf('id="m39-5-build-view"'); assert(at > 0 && at < card.indexOf('<table>') && !/<p>|<table>/.test(card.slice(at, card.indexOf('<div class="table-wrap">'))), 'the drawing stands directly in front of the table'); }
    tells(page, 'The light blue names beside the wires are nodes, and the gray ones are pins. TRG and THR are the pins TRIG and THRESH of the 555. S1, S2 and S3 are switches. They connect their pin C to NC (normally closed) while the control pin CTL is low, and to NO (normally open) while CTL is high. The places of the wipers are in the table.', 'So CTL clk means that the pin CTL goes to the node clk.', 'Circuit Toy is a free circuit simulator for Windows. You need a PC for this section.', 'On a phone, go on with “What the instrument on this page leaves out”.', 'First time in Circuit Toy? How to begin on Windows', 'V1 is called DC Voltage. For U1, U2 and S1 to S3, the name is in the column Value.');
    assert.deepEqual(rows.filter(r => r.kind === 'Voltage source').map(r => r.name), ['V1'], 'the voltage sources that the help names'); assert(spec.title.endsWith('which connect one of the pots RV1, RV2 and RV3 to the node cv. The pots lie between vcc and ground.'), 'the alternative text of the drawing');
    // The first step builds the clock alone: V1, the two resistors, the capacitor, the 555 and the switch at DISCH. The other rows follow in the second step. The table gives each wiper.
    { const [, from, to] = /Build only the clock first, the rows from (\w+) to (\w+)\. .*? Add the other rows\. Put a second probe on cv and a third one on q2, the reset of the counter\./.exec(page.words) || [], names = rows.map(r => r.name); assert.deepEqual(names.slice(names.indexOf(from), names.indexOf(to) + 1), ['V1', 'RA', 'RB', 'C1', 'U1', 'S1'], 'the rows of the clock'); assert.equal((card.match(/wiper at 0\.\d+/g) || []).length, 3, 'the places of the wipers'); }
    assert(!/\d,\d/.test(card), 'a value with a comma');
    assert.deepEqual([...parts.filter(p => p.type !== 'ground' && p.type !== 'port').map(p => p.label), ...spec.blocks.map(b => b.label)].sort(), rows.map(r => r.name).sort(), 'the parts of the drawing'); for (const { name } of rows) { const own = spec.texts.filter(t => t.text === name).length, box = spec.blocks.some(b => b.label === name); assert.equal(own, box ? 0 : 1, `${name} has no name in the drawing`); }
    // The name of a node stands beside its wire. That tells which net it is.
    const nodes = [...new Set(rows.flatMap(r => Object.values(r.pins)))].filter(n => n !== 'ground'), line = spec.wires.flatMap(w => w.slice(1).flatMap((b, i) => Array.from({ length: 101 }, (_, k) => ({ x: w[i][0] + (b[0] - w[i][0]) * k / 100, y: w[i][1] + (b[1] - w[i][1]) * k / 100 })))), at = new Map([['ground', 'ground']]); assert.equal(nodes.length, 12, nodes.join());
    for (const node of nodes) { const all = spec.texts.filter(t => t.text === node); assert.equal(all.length, 1, `${node} stands ${all.length} times in the drawing`); const wire = line.reduce((a, b) => gap(b, all[0]) < gap(a, all[0]) ? b : a); assert(gap(wire, all[0]) < 13, `${node} stands far from its wire`); assert.equal(all[0].color, '#6ee7ff', `the color of ${node}`); at.set(node, place(wire)); } assert.equal(new Set(at.values()).size, 13, 'two nodes are joined in the drawing');
    for (const { name, pins } of rows) {
        const box = spec.blocks.find(b => b.label === name); let drawn;
        if (box) { const all = pinsOf(spec, box); for (const pin of Object.keys(all)) assert.equal(spec.texts.find(t => t.text === pin && t.size === 12).color, '#9fb0c3', `the color of ${pin}`); drawn = Object.fromEntries(Object.entries(all).map(([pin, p]) => [pin, place(p)])); }
        else { const t = parts.find(p => p.label === name).terminals; drawn = 'wiper' in t ? { 1: place(t.b), 2: place(t.a), wiper: place(t.wiper) } : 'plus' in t ? { a: place(t.plus), b: place(t.minus) } : { a: place(t.a), b: place(t.b) }; }
        assert(!Object.values(drawn).includes(null), `${name} hangs in the air`); assert.deepEqual(drawn, Object.fromEntries(Object.entries(pins).map(([pin, node]) => [pin, at.get(node)])), `${name} is drawn at other nodes than its row`);
    }
}
/* The circuit of the rows. The capacitor is walked through, and the counter counts each time when CLK goes high. */
function solve(rows, swap = {}, load = Infinity) {
    const row = name => rows.find(r => r.name === name), size = (name, unit) => { const m = new RegExp(`([\\d.]+) ?([kµ]?)${unit}`).exec(swap[name] || row(name).value); assert(m, `the value of ${name}`); return Number(m[1]) * { k: 1e3, 'µ': 1e-6, '': 1 }[m[2]]; };
    const sources = { ground: 0, [row('V1').pins.a]: size('V1', 'V') }, pins = name => row(name).pins, switches = ['S1', 'S2', 'S3'].map(n => { const throw_ = /^SPDT \(driven\), Throw at ([\d.]+) V$/.exec(row(n).value); assert(throw_, n); return { ...pins(n), at: Number(throw_[1]) }; }), pots = ['RV1', 'RV2', 'RV3'].map(n => ({ ...pins(n), share: Number(/wiper at ([\d.]+)/.exec(swap[n] || row(n).value)[1]) }));
    const { U1, U2 } = { U1: pins('U1'), U2: pins('U2') }; let clk = true, k = 0;
    /* The voltage at a node, or null if nothing drives it. */
    const volts = (node, deep = 0) => { if (node === undefined || deep > 9) return null; if (node in sources) return sources[node]; if (node === U1.OUT) return clk ? sources[U1.VCC] : 0; for (const [q, bit] of [['Q0', 1], ['Q1', 2], ['Q2', 4]]) if (node === U2[q]) return k & bit ? TOP : 0; const s = switches.find(s => s.C === node); if (s) return volts(volts(s.CTL, deep + 1) > s.at ? s.NO : s.NC, deep + 1); const p = pots.find(p => p.wiper === node); return p ? volts(p[1], deep + 1) + p.share * (volts(p[2], deep + 1) - volts(p[1], deep + 1)) : null; };
    const settle = () => { for (let i = 0; i < 3 && volts(U2.RST) > TOP / 2; i++) k = 0; }, cap = pins('C1').a, far = (name, node) => { const { a, b } = pins(name); return a === node ? b : b === node ? a : null; }, middle = far('RB', cap); assert.equal(pins('C1').b, 'ground', 'C1 has to end at ground'); assert(middle && far('RA', middle), 'RA and RB do not lead to C1'); assert.deepEqual([U1.TRG, U1.THR, U1.GND], [cap, cap, 'ground'], 'the inputs of the timer watch C1');
    const ra = size('RA', 'Ω'), rb = size('RB', 'Ω'), c = size('C1', 'F'), supply = volts(far('RA', middle)); let v = 0, last = 0; const edges = [], steps = []; settle(); let out = volts(pins('S3').C);
    for (let n = 0; n * FINE < 6; n++) {
        const held = volts(middle), slope = v => ((held === null ? (supply - v) / (ra + rb) : (held - v) / rb) - v / load) / c, next = v + FINE * slope(v + FINE / 2 * slope(v)), limit = clk ? 2 * TOP / 3 : TOP / 3;
        if (clk ? next >= limit : next <= limit) { const t = (n + (limit - v) / (next - v)) * FINE; clk = !clk; v = limit; edges.push(t); if (clk && U2.CLK === U1.OUT) { k = (k + 1) % 10; settle(); const now = volts(pins('S3').C); if (now !== out) { steps.push([out, t - last]); out = now; last = t; } } } else v = next;
    }
    return { first: edges[0], low: edges[1] - edges[0], high: edges[2] - edges[1], hz: 1 / (edges[3] - edges[1]), steps: steps.slice(3, 6), again: steps.slice(6, 9) };
}
function bench(html) {
    const page = open(html), { rows } = rowsOf(html), own = solve(rows, {}, INPUTS), ideal = solve(rows);
    // Our own walk against the simulator. Without the two inputs, the times are those of the formula.
    close(own.hz, SIMULATED.hz, 0.001, 'the clock in the simulator'); close(own.high, SIMULATED.high, 0.002, 'high in the simulator'); close(own.low, SIMULATED.low, 0.002, 'low in the simulator'); close(own.first, SIMULATED.first, 0.005, 'the first wave in the simulator'); close(ideal.high, timer({ rb: 17.5e3 }).up, 0.0005, 'the walk of the chart'); close(ideal.hz, 4, 0.003, 'the frequency without a load');
    assert.deepEqual([own.steps.length, own.again.length], [3, 3], 'the circuit plays no three steps'); own.steps.forEach(([v], i) => near(v, SIMULATED.volts[i], 0.001, `step ${i + 1} in the simulator`)); assert.deepEqual(own.again.map(s => s[0]), own.steps.map(s => s[0]), 'the three steps come again');
    // What the text says, against the same walk.
    { const [division] = told(page, /the distance between two grid lines, is (\d+) ms\. Wait three seconds\./), [f, high, low] = told(page, /The scope prints the frequency f, about (\d) Hz\. Each wave is high for about (\d+) ms and low for about (\d+) ms\./); assert.equal(division, 200); close(own.hz, f, 0.01, 'f on the scope'); close(1000 * own.high, high, 0.015, 'high on the scope'); close(1000 * own.low, low, 0.015, 'low on the scope'); }
    { const m = /V\(cv\) climbs from ([\d.]+) to ([\d.]+) and to ([\d.]+) V, then starts again\. These are the notes (\S+), (\S+) and (\S+), if 0 V plays C3\. The first two steps last ([\d.]+) s each\. The third lasts ([\d.]+) s, because counts 2 and 3 both belong to RV3\./.exec(page.words); assert(m, 'the second step of the building part'); const volts = m.slice(1, 4).map(Number), [short, long] = m.slice(7).map(Number); own.steps.forEach(([v, s], i) => { near(v, volts[i], 0.005, `voltage of step ${i + 1}`); near(s, i < 2 ? short : long, 0.002, `length of step ${i + 1}`); assert.equal(m[4 + i], nameOf(Math.round(12 * v)), `note of step ${i + 1}`); near(12 * v, Math.round(12 * v), 0.01, 'a clean note'); }); }
    { const m = /Set RB to ([\d.]+) kΩ\. The clock falls to (\d) Hz\. Each step lasts twice as long, and the three voltages stay the same\. Now set the wiper of RV1 to ([\d.]+)\. The first step rises from ([\d.]+) to ([\d.]+) V, (\w+) semitones higher, and the tempo stays\./.exec(page.words); assert(m, 'the third step of the building part'); const slow = solve(rows, { RB: m[1] + ' kΩ' }, INPUTS), moved = solve(rows, { RB: m[1] + ' kΩ', RV1: 'wiper at ' + m[3] }, INPUTS); close(slow.hz, SIMULATED.slow, 0.001, 'the slow clock in the simulator'); close(slow.hz, Number(m[2]), 0.01, 'the slow clock'); slow.steps.forEach(([v, s], i) => { near(v, own.steps[i][0], 1e-9, 'the voltages stay'); near(s / own.steps[i][1], 2, 0.01, 'twice as long'); });
      const [from, to] = [slow, moved].map(r => r.steps.map(s => s[0])).map(l => Math.min(...l)); near(from, Number(m[4]), 0.005, 'the first step before'); near(moved.steps[0][0], Number(m[5]), 0.005, 'the first step after'); near(moved.steps[0][0], SIMULATED.moved, 0.0005, 'the moved wiper in the simulator'); near(12 * (to - from), { one: 1, two: 2, three: 3 }[m[6]], 0.01, 'how far the note moves'); near(moved.hz, slow.hz, 1e-9, 'the tempo stays'); }
    // The pots stand at the supply here and at 2 V in the other drawing. For the same voltage, the wiper is closer to pin 1, which is ground.
    { const [here, there] = told(page, /It has three pots in place of eight\. Each of the three has its upper end at (\d) V instead of (\d) V, so its wiper stands closer to ground for the same note\. Two parts work differently\./), pots = rows.filter(r => r.kind === 'Potentiometer'), supply = rows.find(r => r.name === 'V1'); assert.deepEqual([here, there], [TOP, POT], 'the two voltages of the pots'); assert.equal(pots.length, 3);
      for (const [i, p] of pots.entries()) { assert.deepEqual([p.pins[1], p.pins[2]], ['ground', supply.pins.a], `${p.name} does not lie between ground and V1`); assert(Number(/wiper at ([\d.]+)/.exec(p.value)[1]) < own.steps[i][0] / POT, `the wiper of ${p.name} is not closer to ground`); } }
    { const [flat] = told(page, /V\(q2\) is the reset pulse of the counter\. The pulse is too short to see, so a line at (\d) V is correct\./); assert.equal(flat, SIMULATED.q2, 'V(q2) in the simulator'); }
    tells(page, 'The 555 of Circuit Toy has no pin DISCH. S1 takes its place: while clk is low, it connects dis to ground. The CD4022B has one output for each step, but the counter U2 counts in binary, from 0 to 3, on Q0 and Q1. S2 and S3 pick the pot for each count. Count 0 is RV1, count 1 is RV2, and counts 2 and 3 are both RV3. At 4, Q2 goes high for a moment and sets U2 back to 0.', 'What to watch: V(clk), V(cv) and V(q2), the voltages at these three nodes. The node cv carries the voltage of the note. V(q2) is the reset pulse of the counter. The pulse is too short to see, so a line at 0 V is correct.');
    { const [at, top, volts] = told(page, /With ([\d.]+), the wiper of RV1 is at (?:[\d.]+) × (\d) V = ([\d.]+) V\./), row = /RV1 Potentiometer 10 kΩ, wiper at ([\d.]+)/.exec(page.words); assert.equal(at, Number(row[1]), 'the wiper of RV1'); near(volts, at * top, 1e-9, 'the voltage of RV1'); near(volts, own.steps[0][0], 0.005, 'the voltage of RV1 in the circuit'); }
}

const PARTS = { voice, follow, count, stairs, clock, words, chips, builder, interview, build, bench };
/* part, what is wrong, text in the lesson, wrong text, and the words of the message that have to refuse it. */
const PLANTS = [
    // The instrument and the tune.
    ['voice', 'the instrument opens with the circuit in place of the keyboard', "start: { tempo: 120 } });", "start: { tempo: 120 }, circuit: true });", 'the instrument of the plan'],
    ['voice', 'another tempo at the start', "start: { tempo: 120 } });", "start: { tempo: 130 } });", 'the instrument of the plan'],
    ['voice', 'four notes in a beat', 'This sequencer plays two notes in each beat.', 'This sequencer plays four notes in each beat.', 'start of a step'],
    ['voice', 'each note is held for 80% of its step', '60%', '80%', 'share of the step that is held'],
    ['voice', 'a button with another name', 'tap “Keys” next to the word', 'tap “Keyboard” next to the word', 'does not say: If you see a circuit'],
    ['voice', 'a key that plays a note in the tune', 'a key only moves the tune up or down', 'a key plays its note', 'does not say: Tap Stop first'],
    ['voice', 'a pitch that slides', 'Here, the pitch jumps.', 'Here, the pitch slides.', 'does not say: The glide'],
    ['voice', 'the rest is another step', 'Step 6 is a rest, so', 'Step 5 is a rest, so', 'does not say: Step 6 is a rest'],
    ['voice', 'a step is a quarter of a beat', 'So a step is half a beat', 'So a step is a quarter of a beat', 'a step in beats'],
    ['voice', 'the switch of the A-155 turns off a pot', 'turns its start signal on or off', 'turns its pot on or off', 'does not say: On the sequencer Doepfer A-155'],
    ['follow', 'the page asks for changes of another attribute', "attributeFilter: ['data-now', 'aria-valuetext']", "attributeFilter: ['class']", 'a drawing does not follow the tune'],
    ['follow', 'the drawing works although nobody can see it', 'return () => { if (seen) show(); else waits = true; };', 'return () => { show(); };', 'although nobody can see it'],
    ['follow', 'a figure that comes back shows an old step', 'if (seen && waits) { waits = false; show(); }', 'if (seen && waits) waits = false;', 'comes back into view shows an old step'],
    ['follow', 'the counter is one step late', 'if (playing >= 0) at = playing;', 'if (playing >= 0) at = (playing + 7) % 8;', 'a drawing does not follow the tune'],
    ['follow', 'the counter goes back to step 1 at Stop', 'if (playing >= 0) at = playing;', 'at = Math.max(0, playing);', 'after Stop'],
    ['follow', 'the button moves the counter while the tune runs on', '{ voice.stop(); at = (at + 1) % 8;', '{ at = (at + 1) % 8;', 'does not stop the tune'],
    ['follow', 'a screen reader reads every step', "playing < 0 ? 'polite' : 'off'", "'polite'", 'a screen reader'],
    ['follow', 'the sliders do not reach the instrument', 'Object.assign(voice.settings, values); voice.set(values);', 'Object.assign(voice.settings, values);', 'does not move the column'],
    ['follow', 'the chart keeps its names after a letter', "attributeFilter: ['data-now', 'aria-valuetext']", "attributeFilter: ['data-now']", 'a letter: the chart has other names than the columns'],
    ['follow', 'the page does not ask for the key', ' || key !== voice.settings.root', '', 'a letter: the chart has other names than the columns'],
    ['follow', 'the names of the chart always begin at C3', 'const key = voice.settings.root + SEMITONES[height];', 'const key = SEMITONES[height];', 'a letter: the chart has other names than the columns'],
    ['follow', 'the title of the chart keeps C3', "el('m39-5-stairs-zero').textContent = nameOf(1); ", '', 'a letter: the title of the chart'],
    ['follow', 'Reset leaves the key where it is', 'notes: [...TUNE], root: 0 }', 'notes: [...TUNE] }', 'Reset: the first column'],
    ['voice', 'another key stays blue', 'the key C3 stays blue', 'the key C4 stays blue', 'the blue key'],
    ['voice', 'a wrong end of the slider Tempo', 'goes from 60 to 200 bpm', 'goes from 40 to 200 bpm', 'the ends of the slider Tempo'],
    ['follow', 'a drag in the instrument changes nothing in the lesson', "for (const kind of ['input', 'click']) host.addEventListener(kind, tell);", '', 'does not move the slider'],
    ['follow', 'the clock does not set the tempo', ' voice.set({ tempo: tempoOf(', ' ({ tempo: tempoOf(', 'does not set the tempo'],
    ['voice', 'Reset leads to another key', 'the tune at the start and the key C3.', 'the tune at the start and the key C4.', 'the key after Reset'],
    ['voice', 'the chart has another name', '<span>Calculated voltages · ', '<span>Voltages · ', 'the chart or its button has another name'],
    // Clock, counter and pots.
    ['count', 'the button of the counter has another name', 'The button “Next tick” stops', 'The button “Next step” stops', 'the button of the counter has another name'],
    ['count', 'the drawing belongs to the step before', 'innerHTML = PICTURES[at]();', 'innerHTML = PICTURES[(at + 7) % 8]();', 'output 0: a wire at 47,264 has the wrong color'],
    ['count', 'two outputs are exchanged in the list of drawings', '() => drawing(2), () => drawing(3)', '() => drawing(3), () => drawing(2)', 'output 2: '],
    ['count', 'the counter starts again after seven steps', 'at = (at + 1) % 8; draw();', 'at = (at + 1) % 7; draw();', 'output 7: '],
    ['count', 'a CD4022B with an output 8 in place of 0', "y: 258, text: String(i), size: 12", "y: 258, text: String(i + 1), size: 12", 'the pins of the counter'],
    ['count', 'RB is not at the pin DISCH', '[[60, 76], [175, 76]], ', '', 'the pins of the 555'],
    ['count', 'RA and RB have changed places', "label: 'RA', scale: 0.8, labelDx: -5, labelDy: 5 }, { key: 'resistor', x: 60, y: 101, rotate: 90, label: 'RB'", "label: 'RB', scale: 0.8, labelDx: -5, labelDy: 5 }, { key: 'resistor', x: 60, y: 101, rotate: 90, label: 'RA'", 'RA lies between 5 V and DISCH'],
    ['count', 'the clock does not reach the counter', '[345, 101], [345, 210]]', '[345, 101], [345, 190]]', 'the pins of the counter'],
    ['count', 'the pots end at 5 V', "y: 299, label: '2 V'", "y: 299, label: '5 V'", 'the ends of pot 1'],
    ['count', 'a wiper goes to no switch', '[[34 + 47 * i, 327], [34 + 47 * i, 379]]', '[[34 + 47 * i, 327], [34 + 47 * i, 360]]', 'is not at its pot'],
    ['count', 'a rest without its words', "'This step is a rest, so no new note starts.'", "'Its pot sends 0 V, the voltage for C3.'", 'output 5'],
    ['count', 'the two wires of a switch are exchanged', 'The left one comes from its pot, and the right one from the counter.', 'The right one comes from its pot, and the left one from the counter.', 'does not say: Boxes 1 to 8'],
    ['count', 'seven ticks for a round', '<p>Eight. The counter goes', '<p>Seven. The counter goes', 'ticks until step 1 comes back'],
    ['count', 'the chip starts at 0 by itself', 'The names of the outputs begin with 0,', 'The chip starts counting at 0,', 'the page says where the chip starts'],
    ['count', 'output 1 belongs to step 1', 'so output 0 belongs to step 1', 'so output 1 belongs to step 1', 'the first name of an output'],
    ['count', 'the symbol has its wiper at the lower end', 'always has its wiper in the middle', 'always has its wiper at the lower end', 'the wiper of pot 1 in the drawing'],
    ['count', 'another pot belongs to the rest', 'so step 6 looks like', 'so step 5 looks like', 'the pot of the rest'],
    // The staircase.
    ['stairs', 'a gap in the voltage of the circuit', 'The next chart shows the voltage of each note, step by step.', 'The next chart shows the voltage to the oscillator, step by step.', 'does not say: The next chart shows the voltage of each note'],
    ['stairs', 'the description speaks of the voltage at the oscillator', '`The voltages of the notes in eight steps, on', '`The voltage to the oscillator in eight steps, on', 'the description of the staircase'],
    ['stairs', 'the scale grows with the tune', 'Y = v => 184 - v * 70,', 'Y = v => 184 - v * 70 / Math.max(1, ...voice.settings.notes.map(h => h ? SEMITONES[h] / 12 : 0)),', 'the scale or the gray tune has moved'],
    ['stairs', 'a rest is drawn as 0 V', 'if (!notes[i]) { run = null; continue; }', 'if (!notes[i]) { if (!run) runs.push(run = []); run.push([X(i), Y(0)], [X(i + 1), Y(0)]); continue; }', 'lines at step 6'],
    ['stairs', 'the line goes through the rest', 'if (!notes[i]) { run = null; continue; }', 'if (!notes[i]) continue;', 'a stair is not level'],
    ['stairs', 'ten semitones in an octave', 'volts = height => SEMITONES[height] / 12', 'volts = height => SEMITONES[height] / 10', 'height of step 3'],
    ['stairs', 'a wrong note in the scale', '[null, 0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24], NAMES', '[null, 0, 3, 5, 7, 10, 12, 15, 17, 20, 22, 24], NAMES', 'height of step 1'],
    ['stairs', 'the gray tune moves with the sliders', 'for (const run of stairs(TUNE))', 'for (const run of stairs(notes))', 'the gray tune has moved'],
    ['stairs', 'the gray tune has no name', "'gray: tune at the start'", "'tune'", 'gray: tune at the start'],
    ['stairs', 'the slider of step 1 moves step 2', "{ last = i; const notes = [...voice.settings.notes]; notes[i] =", "{ last = i; const notes = [...voice.settings.notes]; notes[(i + 1) % 8] =", 'the slider sets the instrument'],
    ['stairs', 'the sentence speaks of another step', '{ last = i; const notes', '{ const notes', 'the sentence'],
    ['stairs', 'Reset leaves the sentence behind', "{ last = 6; change({ notes: [...TUNE], root: 0 }); }", "{ last = 6; change({ notes: [...TUNE].reverse(), root: 0 }); }", 'Reset|the slider sets the instrument'],
    ['stairs', 'step 8 needs another voltage', 'so step 8 needs 1 V too', 'so step 8 needs 0.5 V too', 'the answer'],
    ['stairs', 'a page that begins with another value', 'for="m39-5-stairs-5">0.833 V<', 'for="m39-5-stairs-5">0.8 V<', 'begins with another text'],
    // The clock.
    ['clock', 'C discharges through RA too', 'down = Math.LN2 * kilo * 1e3 * C', 'down = Math.LN2 * (RA + kilo * 1e3) * C', ': C at'],
    ['clock', 'C goes up in a straight line', 'SUPPLY - (SUPPLY - LOW) * 2 ** (-i / 24)', 'LOW + (HIGH - LOW) * i / 24', ': C at'],
    ['clock', 'C falls to 0 V', 'HIGH * 2 ** (-i / 24)]', 'HIGH * (1 - i / 24)]', ': C at'],
    ['clock', 'OUT falls too early', "out.push([t + up, 'high'], [t + up, 'low']);", "out.push([t + down, 'high'], [t + down, 'low']);", 'change 1 of OUT'],
    ['clock', 'high and low are exchanged', 'OUT = { high: 145, low: 170 }', 'OUT = { high: 170, low: 145 }', 'high stands above low'],
    ['clock', 'the gray lines move with the slider', 'start = trace(START)', 'start = trace(kilo)', 'the gray lines have moved'],
    ['clock', 'the curve belongs to another RB', 'now = trace(kilo), start', 'now = trace(kilo / 2), start', ': C at'],
    ['clock', 'a step is counted at every edge', "String(i + 1), { size: 12, bold: true", "String(2 * i + 1), { size: 12, bold: true", 'the numbers of the steps'],
    ['clock', 'the sentence forgets the 2 of RB', 'sum = RA / 1e3 + 2 * kilo', 'sum = RA / 1e3 + kilo', 'RA \\+ 2 · RB'],
    ['clock', 'the instrument gets one step in a beat', 'Math.round(30 * rateOf(kilo))', 'Math.round(60 * rateOf(kilo))', ': tempo'],
    ['clock', 'the tempo of the instrument differs from the sentence', 'voice.set({ tempo: tempoOf(Number(', 'voice.set({ tempo: 1 + tempoOf(Number(', 'the tempo of the instrument'],
    ['clock', 'a slider without a place for two steps', 'max="35.5" step="1" value="17.5"', 'max="33.5" step="1" value="17.5"', 'the place with two steps'],
    ['clock', 'a question with twelve answers', 'until step 2 ends exactly at 1 s', 'until you see two steps', 'does not say: The chart shows one second'],
    ['clock', 'another tempo in the answer', '<p>It is 60 bpm, with', '<p>It is 120 bpm, with', 'the tempo of the answer'],
    ['clock', 'the wrong capacitor', 'C = 10e-6, SUPPLY', 'C = 1e-6, SUPPLY', ': C at'],
    // The numbers of the text.
    ['words', 'a marked pitch of another key', 'data-at="key:7">196.0 Hz', 'data-at="key:7">207.7 Hz', 'the marked pitch of key 7'],
    ['words', 'a semitone of 0.1 V', 'or 0.083 V:', 'or 0.1 V:', 'a semitone in V'],
    ['words', 'G3 with a wrong voltage', '7 ÷ 12 × 1 V = 0.583 V', '7 ÷ 12 × 1 V = 0.7 V', 'the voltage of the example'],
    ['words', 'the limits are exchanged', 'of C. At 3.33 V, two thirds', 'of C. At 1.67 V, two thirds', 'the upper limit'],
    ['words', 'a step at 0 V that is not there', 'as in steps 1, 2 and 4.', 'as in steps 1, 2 and 3.', 'the steps at 0 V'],
    ['words', 'one R · C and not 0.693', 'ln 2 = 0.693 times R · C', 'ln 2 = 1 times R · C', 'the factor on the way up'],
    ['words', 'RA in the formula of the discharge', '0.693 \\cdot R_B C', '0.693 \\cdot (R_A + R_B)\\, C', 'the formulas of the clock'],
    ['words', 'the frequency with 1.1', 'f &= \\frac{1.44}', 'f &= \\frac{1.1}', 'the factor of the frequency'],
    ['words', 'RB without the half', 'so RB is 17.5 kΩ', 'so RB is 35 kΩ', 'RB of the example'],
    ['words', 'eight steps in one second', 'and all eight take 2 s', 'and all eight take 1 s', 'length of the round'],
    ['words', 'ten times too many cents', 'per volt = 12 cents too high', 'per volt = 120 cents too high', 'the error in cents'],
    ['words', 'a fifth of a semitone', 'about an eighth of a semitone', 'about a fifth of a semitone', 'the part of a semitone'],
    ['words', 'the wrong angle', 'a slip of 1.35° is enough', 'a slip of 13.5° is enough', 'the error in degrees'],
    ['words', 'the numbers about hearing without the pure tones', 'In pure tones at a sound level of 60 dB, the smallest', 'At a sound level of 60 dB, the smallest', 'without their condition'],
    ['words', 'the numbers about hearing without the level', ' at a sound level of 60 dB, the smallest', ', the smallest', 'without their condition'],
    ['words', 'the values of another level', 'about 17 cents at 250 Hz', 'about 22 cents at 250 Hz', 'the values of Table 1'],
    ['words', '12 cents are heard at 250 Hz', 'too little at 250 Hz and enough at 1,000 Hz', 'too little at 1,000 Hz and enough at 250 Hz', 'which error people notice'],
    ['words', 'logarithmic pots', 'We use linear pots', 'We use logarithmic pots', 'the voltage of this pot in its middle'],
    ['words', 'the numbers about hearing hold for two tones too', 'These numbers hold for one tone after another.', 'These numbers hold for two tones at the same time.', 'the answer about two tones'],
    ['words', 'two tones beat once for each cent', 'louder and softer 1.7 times a second', 'louder and softer 12 times a second', 'the beats of two tones'],
    ['words', 'a quantizer with ten steps in a volt', 'to the nearest 1/12 V.', 'to the nearest 1/10 V.', 'the quantizer'],
    ['words', 'the typed answer counts two notes in a beat', 'expected: 6, tolerance', 'expected: 3, tolerance', 'the typed answer'],
    ['words', 'the question accepts half of the answer', 'tolerance: 0.03', 'tolerance: 0.6', 'the tolerance'],
    ['words', 'the wrong option is marked as right', 'data-answer="b"', 'data-answer="a"', 'the right option'],
    ['words', 'a reason with another sum', '360° ÷ 24 would fit', '360° ÷ 12 would fit', 'the reason under 15°'],
    ['words', 'C charges only to the upper limit', 'C charges toward a goal of 5 V.', 'C charges toward a goal of 3.33 V.', 'the goal on the way up'],
    ['words', 'C falls toward the lower limit', 'On the way down, the goal is 0 V,', 'On the way down, the goal is 1.67 V,', 'the goal on the way down'],
    ['words', 'the two distances are exchanged', 'which is 3.33 V below the goal, and stops at 3.33 V, which is 1.67 V below it', 'which is 1.67 V below the goal, and stops at 3.33 V, which is 3.33 V below it', 'distance on the way up'],
    ['words', 'four eighth notes in a beat', 'in eighth notes, two in each beat', 'in eighth notes, four in each beat', 'the notes in a beat'],
    ['words', 'the question about hearing has another error', 'can people hear 12 cents?', 'can people hear 15 cents?', 'the question about hearing'],
    // The chips.
    ['chips', 'two outputs for each step', 'The CD4022B has one output for each step', 'The CD4022B has two outputs for each step', 'outputs for each step'],
    ['chips', 'the CD4017B has eight outputs too', 'the same kind of chip with ten outputs', 'the same kind of chip with eight outputs', 'outputs of the CD4017B'],
    ['chips', 'the CD4017B goes back one step too early', 'connect its output 8 to RESET', 'connect its output 7 to RESET', 'steps with this output at RESET'],
    ['chips', 'a CD4022B with ten steps', 'its outputs 0 to 7 is high at a time', 'its outputs 0 to 9 is high at a time', 'outputs of the CD4022B'],
    ['interview', 'the two pins of the interview are exchanged', 'A high RESET holds the counter at output 0, and a high CLOCK INHIBIT stops', 'A high CLOCK INHIBIT holds the counter at output 0, and a high RESET stops', 'does not hold the counter at output 0'],
    ['chips', 'ten times the loss under a load', 'the note is 29 cents too low', 'the note is 290 cents too low', 'the note under a load'],
    ['chips', 'the MS-20 mini wants a high gate', 'A gate that goes low when a note starts', 'A gate that goes high when a note starts', 'the gate of this synthesizer'],
    // The folds for builders.
    ['builder', 'RB is a standard value', 'No standard resistor has 17.5 kΩ', 'No standard resistor has 17.4 kΩ', 'RB of the example'],
    ['builder', 'a pot that nobody sells', 'in series with a 20 kΩ pot', 'in series with a 23 kΩ pot', 'nobody sells this pot'],
    ['builder', 'a capacitor with 5%', 'electrolytic capacitor and can be off by 20%', 'electrolytic capacitor and can be off by 5%', 'the tolerance of the capacitor'],
    ['builder', 'the large capacitor makes the tune faster', 'anything from 100 to 150 bpm', 'anything from 110 to 150 bpm', 'the tempo with the largest capacitor'],
    ['builder', 'the small capacitor adds only 20%', 'anything from 100 to 150 bpm', 'anything from 100 to 144 bpm', 'the tempo with the smallest capacitor'],
    ['builder', 'the slow end without the fixed resistor', 'a knob for about 71 to 206 bpm', 'a knob for about 105 to 206 bpm', 'the slow end of the knob'],
    ['builder', 'the fast end without RA', 'a knob for about 71 to 206 bpm', 'a knob for about 71 to 216 bpm', 'the fast end of the knob'],
    ['builder', 'RESET of the 555 at ground', 'RESET goes to the supply, and CTRL', 'RESET goes to ground, and CTRL', 'does not say: RESET goes to the supply'],
    ['builder', 'the clock reaches the level of the counter', 'typically gives about 3.7 V at 1 mA', 'typically gives about 4.5 V at 1 mA', 'the high level of the NE555'],
    ['builder', 'the level that is left is wrong', 'only 0.2 V more.', 'only 1.2 V more.', 'what is left'],
    ['builder', 'a resistor for 1.5 V at the pots', '= 1.875 kΩ between', '= 2.917 kΩ between', 'the voltage at the pots'],
    ['builder', 'eight pots like one of 80 kΩ', '10 kΩ ÷ 8 = 1.25 kΩ', '10 kΩ ÷ 8 = 80 kΩ', 'eight pots in parallel'],
    ['builder', 'a pot that is too small for the row', 'so use a 5 kΩ pot', 'so use a 2 kΩ pot', 'does not reach 2 V'],
    ['builder', 'a capacitor of 10 µF at CTRL', 'gets a 10 nF capacitor', 'gets a 10 µF capacitor', 'does not say: RESET goes to the supply'],
    ['builder', 'a resistor that keeps a low OUT too high', 'A 1 kΩ resistor from OUT', 'A 0.1 kΩ resistor from OUT', 'too small for a low OUT'],
    ['builder', 'the level of another timer', 'A TLC555 gives at least 4.1 V', 'A TLC555 gives at least 3.3 V', 'the high level of the TLC555'],
    ['builder', 'CLOCK INHIBIT at the supply', 'CLOCK INHIBIT goes to ground.', 'CLOCK INHIBIT goes to the supply.', 'the counter does not count'],
    ['builder', 'RESET hangs at a resistor that is too large', 'RESET goes to ground through 10 kΩ', 'RESET goes to ground through 10 MΩ', 'RESET is not low'],
    ['builder', 'the button leads to step 2', 'sets the counter to step 1', 'sets the counter to step 2', 'the step after the button'],
    ['builder', 'two switches in a chip', 'the eight switches, four in each', 'the eight switches, two in each', 'the switches in two chips'],
    ['builder', 'a low level closes a switch', 'A high level at the control pin closes', 'A low level at the control pin closes', 'closed at the same time'],
    ['builder', 'a lower level at the control pin', 'this level has to be at least 3.5 V', 'this level has to be at least 2.5 V', 'the level at the control pin'],
    ['builder', 'the resistance at another supply', 'A closed switch still has about 470 Ω', 'A closed switch still has about 125 Ω', 'the resistance of a closed switch'],
    ['builder', 'all outputs of the other counter have moved', 'and most of its outputs are at other pins', 'and all of its outputs are at other pins', 'outputs are at other pins'],
    ['builder', 'the button and output 8 at the same pin', 'connect its output 8 to RESET, in place of the button.', 'connect its output 8 to RESET, beside the button.', 'does not say: connect its output 8'],
    ['builder', 'a flip-flop that makes the pulse shorter', 'that makes the reset pulse longer.', 'that makes the reset pulse shorter.', 'does not say: connect its output 8'],
    ['builder', 'no buffer behind the switches', 'This does no harm if one buffer follows the switches', 'This does no harm without a buffer', 'the sentences about the switches'],
    ['builder', 'the level of OUT from the page for 100 mA', 'page&nbsp;8, Figure 5-4', 'page&nbsp;6, Figure 5-4', 'does not say: About 3.7 V at OUT'],
    ['words', 'the smaller steps come from another page', '<td>Kunchur, page&nbsp;7</td>', '<td>Kunchur, page&nbsp;9</td>', 'does not say: Smaller steps'],
    ['builder', 'the builder takes the drawing for Circuit Toy', 'Use the drawing “Clock, counter and eight pots”.', 'Use the drawing “Sequencer with three pots”.', 'the drawing for the builder has another name'],
    ['builder', 'three more pins at the 555', 'The 555 has two more pins.', 'The 555 has three more pins.', 'the pins of the 555 that are left'],
    ['builder', 'another capacitor at the supply', 'a ceramic 0.1 µF capacitor', 'a ceramic 10 µF capacitor', 'does not say: The NE555 data sheet also'],
    ['builder', 'the capacitor at the supply comes from another page', '<td>NE555 data sheet, page&nbsp;18</td>', '<td>NE555 data sheet, page&nbsp;12</td>', 'does not say: 0.1 µF from VCC'],
    ['builder', 'pots with 5%', 'The eight pots can be off by 20%', 'The eight pots can be off by 5%', 'the tolerance of the pots'],
    ['builder', 'the multimeter shows the whole supply', 'until a multimeter shows 2 V across them', 'until a multimeter shows 5 V across them', 'the pot that is turned'],
    ['builder', 'the circuit makes a gate', 'this circuit has no part that makes one', 'this circuit has a part that makes one', 'the gate of this circuit'],
    ['builder', 'OUT stays low at a rest', 'because OUT goes high in every step', 'because OUT stays low at a rest', 'does not say: If you use OUT of the 555'],
    // The interview.
    ['interview', 'the answer leaves out the other half', 'clock and counter, or the rest.', 'clock and counter.', 'does not begin at the outputs'],
    ['interview', 'the two pins may be high', 'RESET and CLOCK INHIBIT must be low.', 'RESET and CLOCK INHIBIT must be high.', 'does not find a high RESET'],
    ['interview', 'the interview begins with the clock', '<p>I measure the counter outputs with', '<p>I measure the pin CLOCK with', 'does not begin at the outputs'],
    ['interview', 'the two halves are not kept apart', 'If the outputs stand still, I check', 'If the outputs take turns, I check', '0 paragraphs about outputs that stand still'],
    ['interview', 'nobody looks at the supply', 'I check the supply and the level', 'I check the level', 'does not find a chip without its supply'],
    ['interview', 'nobody looks at the level of the ticks', 'and the level of the ticks at CLOCK', 'and the ticks at CLOCK', 'does not find ticks that are too low'],
    ['interview', 'the voltage changes everywhere, and then the answer ends', ' If it changes everywhere, the oscillator is at fault.', '', 'does not find a broken oscillator'],
    ['chips', 'the note gets higher under a load', 'the voltage falls and the note gets lower', 'the voltage falls and the note gets higher', 'does not say: If the oscillator'],
    // The table for Circuit Toy.
    ['build', 'the clock without its switch', 'the rows from V1 to S1', 'the rows from V1 to U1', 'the rows of the clock'],
    ['build', 'the control pin of S1 hangs in the air', ', [[68, 125], [68, 272]],', ',', 'S1 is drawn at other nodes'],
    ['build', 'NC and NO of S3 are exchanged in the table', '<em>NC</em> <span class="mono">mid</span>, <em>NO</em> <span class="mono">w3</span>', '<em>NC</em> <span class="mono">w3</span>, <em>NO</em> <span class="mono">mid</span>', 'S3 is drawn at other nodes'],
    ['build', 'V1 is upside down', "{ key: 'vsource', x: 372, y: 85, label: 'V1'", "{ key: 'vsource', x: 372, y: 85, rotate: 180, label: 'V1'", 'V1 is drawn at other nodes'],
    ['build', 'the pots are cut off from the supply', '[396, 30], [396, 310], [300, 310]]', '[396, 30], [396, 290]]', 'RV1 is drawn at other nodes'],
    ['build', 'the help names a second source', 'V1 is called DC Voltage.', 'V1 and V2 are called DC Voltage.', 'does not say: V1 is called'],
    ['build', 'the alternative text puts the pots at another node', 'The pots lie between vcc and ground.', 'The pots lie between dis and ground.', 'the alternative text of the drawing'],
    ['build', 'the step forgets the probe at q2', ' and a third one on <span class="mono">q2</span>, the reset of the counter', '', 'the rows of the clock'],
    ['build', 'a node has the name of another one', "[96, 94, 'dis']", "[96, 94, 'cap']", 'stands \\d times'],
    ['build', 'RA and RB have changed their names', "[143, 70, 'RA'], [143, 140, 'RB']", "[143, 70, 'RA'], [143, 140, 'RA']", 'has no name in the drawing'],
    ['build', 'C1 without its ground', "{ key: 'ground', x: 130, y: 240 },", '', 'C1 hangs in the air'],
    ['build', 'RST is not connected to Q2', '[380, 538], [380, 557], [355, 557]]', '[380, 538], [380, 557], [365, 557]]', 'U2 is drawn'],
    ['build', 'a value with a comma', 'Set RB to 35.5&nbsp;k&Omega;', 'Set RB to 35,500&nbsp;&Omega;', 'a value with a comma'],
    ['bench', 'the counter is set back at another count', '<em>RST</em> <span class="mono">q2</span>', '<em>RST</em> <span class="mono">q1</span>', 'step 1 in the simulator'],
    ['bench', 'nothing sets the counter back, and it counts to 10', '<em>RST</em> <span class="mono">q2</span>', '<em>RST</em> ground', 'the three steps come again'],
    ['bench', 'the pots hang at the capacitor', 'pin 2 <span class="mono">vcc</span>', 'pin 2 <span class="mono">cap</span>', 'the circuit plays no three steps'],
    ['bench', 'the pots of the other drawing get the wrong voltage', 'its upper end at 5&nbsp;V instead of 2&nbsp;V', 'its upper end at 2&nbsp;V instead of 5&nbsp;V', 'the two voltages of the pots'],
    ['bench', 'V(q2) is not flat', 'so a line at 0&nbsp;V is correct', 'so a line at 5&nbsp;V is correct', 'V.q2. in the simulator'],
    ['bench', 'the new place of the wiper belongs to 2 V', 'the wiper of RV1 to 0.0833', 'the wiper of RV1 to 0.2083', 'the first step after'],
    ['bench', 'the help still counts with 2 V', 'With 0.05, the wiper of RV1 is at 0.05 × 5&nbsp;V = 0.25&nbsp;V', 'With 0.05, the wiper of RV1 is at 0.05 × 2&nbsp;V = 0.25&nbsp;V', 'the voltage of RV1'],
    ['bench', 'S1 discharges C1 at the wrong time', '<em>NC</em> ground, <em>CTL</em> <span class="mono">clk</span> <em>(NO stays free)</em>', '<em>NO</em> ground, <em>CTL</em> <span class="mono">clk</span> <em>(NC stays free)</em>', 'the clock in the simulator'],
    ['bench', 'RB of the table does not fit the text', '<td>17.5&nbsp;k&Omega;</td>', '<td>35&nbsp;k&Omega;</td>', 'the clock in the simulator'],
    ['bench', 'RV2 gives another note', 'wiper at 0.1167', 'wiper at 0.1', 'step 2 in the simulator'],
    ['bench', 'S3 takes RV3 for one count', 'The third lasts 0.5&nbsp;s', 'The third lasts 0.25&nbsp;s', 'length of step 3'],
    ['bench', 'the notes have wrong names', 'These are the notes D&#9839;3, G3 and C4', 'These are the notes E3, G3 and C4', 'note of step 1'],
    ['bench', 'the last note an octave too low', 'D&#9839;3, G3 and C4', 'D&#9839;3, G3 and C3', 'note of step 3'],
    ['bench', 'the counts belong to other pots', 'Count 0 is RV1, count 1 is RV2', 'Count 0 is RV2, count 1 is RV1', 'does not say: The 555 of Circuit Toy'],
    ['bench', 'high and low are exchanged', 'high for about 130&nbsp;ms and low for about 120&nbsp;ms', 'high for about 120&nbsp;ms and low for about 130&nbsp;ms', 'high on the scope'],
    ['bench', 'the wiper moves by one semitone', '0.42&nbsp;V, two semitones', '0.42&nbsp;V, one semitones', 'how far the note moves'],
];
/* Runs one part on a lesson with a planted mistake. Returns the message that refuses it. */
function refused([part, what, from, to, why]) {
    assert(HTML.includes(from), `the planted mistake "${what}" finds nothing to replace`); let message = null; try { PARTS[part](HTML.replaceAll(from, () => to)); } catch (e) { if (e.code !== 'ERR_ASSERTION') throw new Error(`"${what}" ends with an error of the program: ${e.message}`); message = e.message; }
    assert(message !== null, `not noticed: ${what}`); assert(new RegExp(why).test(message), `"${what}" is refused for another reason: ${message}`); return message;
}
if (require.main === module) {
    const looks = Object.fromEntries(Object.entries(PARTS).map(([name, part]) => [name, part(HTML)])); for (const plant of PLANTS) refused(plant);
    console.log(`PASS - lesson 39-5: the instrument, the page with the tune under it, eight drawings of the counter, ${looks.stairs} staircases, ${looks.clock} settings of the clock, the text, the chips, the two folds for builders, six faults for the interview, and the 12 rows of the building table. ${PLANTS.length} planted mistakes are noticed, each for its own reason.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

// ---------- The browser ----------
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
/* What the shared tour does not do: it plays the tune with the sound off, watches the two figures that follow it, and opens the answers. */
async function tune({ root = ROOT, file = FILE, hash = '#module-39/lesson-5' } = {}) {
    const http = require('http'), { chromium } = require('playwright'); let planted = null;
    const server = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }); if (planted && f === path.join(root, file)) a.end(HTML.replace(planted[1], () => planted[2])); else fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done)); const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] });
    /* For s seconds, at every picture: the step that sounds, the output that is high in the drawing, and the yellow step of the staircase. */
    const watch = s => new Promise(done => { const out = [], begin = performance.now(), look = t => { const lit = [...document.querySelectorAll('#m39-5-voice .sd-step')].findIndex(e => e.hasAttribute('data-now')), high = Number(/Output (\d) is high/.exec(document.querySelector('#m39-5-count-view svg').getAttribute('aria-label'))[1]), band = document.querySelector('#m39-5-stairs-view [data-mark="stairs-now"]'), step = band ? Math.round((band.getAttribute('x') - 32) / 38) : -1, last = out.at(-1); if (!last || last.lit !== lit || last.high !== high || last.step !== step) out.push({ t: t - begin, lit, high, step }); if (t - begin < 1000 * s) requestAnimationFrame(look); else done(out); }; requestAnimationFrame(look); });
    const inside = list => list.filter(q => { const e = document.querySelector(q), r = e && e.getBoundingClientRect(); if (!r || !r.height) return true; const free = (x, y) => { const hit = document.elementFromPoint(x, y); return !!hit && (e.contains(hit) || hit.contains(e)); }; return r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !free(r.left + r.width / 2, r.top + 1) || !free(r.left + r.width / 2, r.bottom - 1); });
    async function visit(width, height, phone) {
        const page = await app.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' }), errors = [], at = `, ${width} pixels wide`; page.on('pageerror', e => errors.push(e.message));
        const show = (q, block = 'start') => page.evaluate(([q, block]) => document.querySelector(q).scrollIntoView({ block, behavior: 'instant' }), [q, block]), set = (id, v) => page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]), drawn = (view, name) => page.evaluate(([v, n]) => [...document.querySelectorAll(`#${v} [data-mark="${n}"]`)].map(e => e.getAttribute('d')).join(), [view, name]), flat = async when => { const over = await page.evaluate(() => { const pane = document.getElementById('content'); return Math.max(pane.scrollWidth - pane.clientWidth, document.documentElement.scrollWidth - innerWidth); }); assert(over <= 0, `the page moves sideways by ${over} pixels ${when}${at}`); };
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html${hash}`); await page.waitForSelector('#m39-5-count-view svg'); await page.waitForSelector('#m39-5-voice .sd-step', { state: 'attached' }); await page.waitForTimeout(700); await flat('at the start');
            await show('#m39-5-voice .sd-steps', 'center'); await page.waitForTimeout(150); assert.equal(await page.locator('#m39-5-voice .sd-step').count(), 8); assert.deepEqual(await page.evaluate(inside, STEPS.map(i => `#m39-5-voice .sd-step[data-step="${i}"]`)), [], `the eight steps are not in view${at}`);
            // Play: the steps light up one after the other. Then the two figures go with them.
            await page.click('#m39-5-voice [data-do="play"]'); await show('#m39-5-voice .sd-steps', 'center'); const list = (await page.evaluate(watch, 2.6)).map(v => v.lit).filter((v, i, all) => v >= 0 && v !== all[i - 1]); assert(list.length >= 9, `${list.length} steps lit up in 2.6 s${at}`); assert.deepEqual(list, list.map((_, i) => (list[0] + i) % 8), `the steps light up in another order${at}`);
            for (const [lab, key] of [['count', 'high'], ['stairs', 'step']]) { await show(`#m39-5-${lab}-lab`); await page.waitForTimeout(300); const seen = await page.evaluate(watch, 2.2); assert(new Set(seen.map(v => v.lit)).size === 8, `the tune stands still beside #m39-5-${lab}-lab${at}`); for (const v of seen) assert.equal(v[key], v.lit, `the figure "${lab}" does not follow the tune${at}`); }
            await page.evaluate(() => document.querySelector('#m39-5-voice [data-do="stop"]').click()); await page.waitForTimeout(100); { const [now] = await page.evaluate(watch, 0.1); assert.deepEqual([now.lit, now.step], [-1, -1], `after Stop${at}`); }
            // One slider changes the staircase, the other one both lines of the clock. The gray lines stay.
            { await show('#m39-5-stairs-lab'); const [line, gray] = [await drawn('m39-5-stairs-view', 'stairs-line'), await drawn('m39-5-stairs-view', 'stairs-start')]; await set('m39-5-stairs-8', 6); assert.notEqual(await drawn('m39-5-stairs-view', 'stairs-line'), line, `the slider leaves the staircase as it was${at}`); assert.equal(await drawn('m39-5-stairs-view', 'stairs-start'), gray); assert.equal(await page.evaluate(() => document.querySelector('#m39-5-voice .sd-step[data-step="7"] span').textContent.replace(/[^\w♯]/g, '')), 'C4', 'the column of the instrument'); }
            { await show('#m39-5-clock-lab'); const names = ['clock-cap', 'clock-out', 'clock-start-cap', 'clock-start-out'], all = () => Promise.all(names.map(n => drawn('m39-5-clock-view', n))), before = await all(); await set('m39-5-clock-rb', 35.5); const after = await all(); assert.deepEqual(names.filter((_, i) => before[i] !== after[i]), ['clock-cap', 'clock-out'], `the lines that RB moves${at}`); }
            // The answer to a tap stands in the window, under a figure and under an option.
            for (const lab of ['count', 'stairs', 'clock']) { const q = `#m39-5-${lab}-lab details`; await show(q + ' summary', 'end'); await page.click(q + ' summary'); await page.waitForTimeout(700); assert.deepEqual(await page.evaluate(inside, [q + ' p']), [], `an answer opens out of view: ${lab}${at}`); }
            { const q = '.checkpoint .cp-options li[data-k="b"]'; await show(q, 'end'); await page.click(q); await page.waitForTimeout(700); assert.deepEqual(await page.evaluate(inside, [q + ' .cp-why']), [], `the reason under an option is out of view${at}`); }
            await flat('at the end'); assert.deepEqual(errors, []);
        } finally { await page.close(); }
    }
    const all = async () => { await visit(390, 664, true); await visit(1043, 900, false); };
    const plants = [
        ['the page asks for changes of another attribute', "attributeFilter: ['data-now', 'aria-valuetext']", "attributeFilter: ['class']", 'does not follow the tune'],
        ['the eight steps are hidden', '<div id="m39-5-voice"></div>', '<style>#lesson-content #m39-5-voice .sd-steps { display: none; }</style><div id="m39-5-voice"></div>', 'the eight steps are not in view'],
        ['RB moves only one of the two lines', 'A.poly(toEdge(now.out)', 'A.poly(toEdge(start.out)', 'the lines that RB moves'],
        ['a box is wider than the window', '<div class="lab-drawing" id="m39-5-clock-view">', '<div style="min-width:1400px">wide</div><div class="lab-drawing" id="m39-5-clock-view">', 'the page moves sideways']
    ];
    try { await all(); for (const p of plants) { assert.equal(HTML.split(p[1]).length, 2, `the planted mistake "${p[0]}" has to replace a text that occurs once`); planted = p; await assert.rejects(all(), e => e.code === 'ERR_ASSERTION' && e.message.includes(p[3]), `not noticed in the browser: ${p[0]}`); planted = null; } console.log(`PASS - in both windows, the steps light up one after the other, the two figures follow them, the sliders move their curves, and every answer opens in view. ${plants.length} planted mistakes are noticed.`); }
    finally { await app.close(); server.close(); server.closeAllConnections(); }
}
async function browser(place = {}) {
    await require('./lab-tour')({
        root: ROOT, file: FILE, html: HTML, hash: '#module-39/lesson-5',
        labs: [['m39-5-count', ['view'], ['next'], []], ['m39-5-stairs', ['view'], ['reset'], [['8', 6], ['8', 11], ['1', 0], ['6', 11], ['3', 1]]], ['m39-5-clock', ['view'], [], [['rb', 11.5], ['rb', 24.5], ['rb', 35.5]]]],
        plants: [
            ['the sentence below the counter is pushed out of the window', '<p class="lab-result" aria-live="polite" id="m39-5-count-say">', '<p class="lab-result" style="margin-top:400px" aria-live="polite" id="m39-5-count-say">', 'out of view'],
            ['Reset is too low for a finger', '<button type="button" style="min-height:44px" id="m39-5-stairs-reset">', '<button type="button" style="min-height:24px;height:24px;padding:0" id="m39-5-stairs-reset">', 'a button is too small']
        ], ...place
    });
    await tune(place);
}
module.exports = { browser };

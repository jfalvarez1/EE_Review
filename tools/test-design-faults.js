#!/usr/bin/env node
'use strict';
// The design tasks and the fault exercises, worked out again from outside.
//
// A design task judges the reader's own values, and a fault exercise shows readings and rules causes out. Both can be
// wrong without any error on the page. So each file in tools/design-fault-cases/ holds what an exercise claims, worked
// out from its circuit and never from the page's own formulas:
//
//   a design   every value the reader can choose is tried. Each requirement has to pass or fail as the circuit says,
//              with the same number, and the count of right designs has to be the known one. The number as printed has to
//              stand on the same side of the printed limit, and the right designs have to survive parts that are 1% off.
//   a fault    the working circuit, the faulty one and one circuit for each wrong cause are solved. Every reading has to
//              fit, exactly one cause may fit all of them, and the "good order" has to be enough and as short as it can be.
//
// At the end every number in each exercise is changed, one at a time. A change that nothing notices fails the run.
// Words are compared only where a case quotes them, and nothing here can see a cause that an exercise does not list.
// Exercises without a case yet are counted, and the count may only go down.
// node tools/test-design-faults.js --browser also taps every reading of every fault exercise on a short phone.
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
process.chdir(path.dirname(__dirname));
const { createLessonContext, extractScripts, applyControlDefaults } = require('./validate-schematics');
const { sums, words, solve } = require('./lesson-numbers');
const CASES = 'tools/design-fault-cases', WITHOUT_CASE = 3;   // lower it when an older exercise gets a case

const lessonFile = id => { const [m, l] = id.split('-'); return `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`; };
const text = html => words(String(html)).replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
const SIGNS = { minus: '−', plusmn: '±', times: '×', divide: '÷', Omega: 'Ω', micro: 'µ' }, decoded = html => html.replace(/&(\w+);/g, (all, name) => SIGNS[name] || all);

// Presses "Check my design" on the real widget with these texts in its boxes, and gives back what the page shows.
let Widget;
function pressed(o, texts) {
    const results = { innerHTML: '' }, fields = Array.from(o.inputs, i => ({ value: texts[i.id], getAttribute: () => i.id, addEventListener() {} }));
    const host = { innerHTML: '', className: '', classList: { toggle() {} }, querySelectorAll: s => /db-input/.test(s) ? fields : [], querySelector: s => s === '.db-results' ? results : { addEventListener() {}, removeAttribute() {} } };
    new Widget(host, { ...o, id: 'pressed-' + o.id }).check();
    return results.innerHTML;
}
// What the page shows of a design task before the reader does anything.
function shownFirst(o) {
    const host = { innerHTML: '', className: '', classList: { toggle() {} }, querySelectorAll: () => [], querySelector: () => ({ innerHTML: '', addEventListener() {}, removeAttribute() {} }) };
    new Widget(host, { ...o, id: 'first-' + o.id });
    return text(host.innerHTML);
}
// Runs a lesson and keeps what it hands to the two widgets, and the drawings by their markup.
function open(id) {
    const html = fs.readFileSync(lessonFile(id), 'utf8'), { context, document } = createLessonContext(html);
    const got = [], specs = new Map(), draw = context.ComponentModels.diagram;
    context.ComponentModels.diagram = spec => { const svg = draw(spec); specs.set(svg, spec); return svg; };
    for (const name of ['DesignBriefWidget', 'FaultFindWidget']) {
        const real = context[name];
        context[name] = Object.assign(function (host, options) { got.push(options); }, real);
        assert.equal(typeof real, 'function', name + ' is not loaded');
        if (name === 'DesignBriefWidget') Widget = real;
    }
    applyControlDefaults(html, document);
    const scripts = extractScripts(html);
    const run = script => { got.length = 0; vm.runInContext(script, context); return got.slice(); };
    const home = new Map();
    for (const script of scripts) for (const o of run(script)) home.set(o.id, script);
    return { run, home, spec: o => specs.get(o.figure), words: text(decoded(html)), drawings: () => [...specs.values()] };
}

// The widget prints these as they are, so an entity or a tag in them would reach the reader.
const plain = s => String(s).replace(/\u00a0/g, ' ');
const sig = (x, n) => String(+x.toPrecision(n)), fixed = (x, n) => x.toFixed(n);
// A printed number may sit exactly on the edge between two roundings, where the last bit decides.
const shows = (got, value, print) => [value, value * (1 + 1e-6), value * (1 - 1e-6)].some(x => print(x) === got);

// Whether a text holds a quote. A quote that begins or ends with a number needs the whole number: "for example 3" is not in "for example 39".
const holds = (words, quote) => { for (let at = words.indexOf(quote); at >= 0; at = words.indexOf(quote, at + 1)) if (!(/^\d/.test(quote) && /(?:\d|\d[.,])$/.test(words.slice(0, at))) && !(/\d$/.test(quote) && /^(?:\d|[.,]\d)/.test(words.slice(at + quote.length)))) return true; return false; };

// The words of an exercise, everything the reader can see.
const wordsOf = o => [o.title, o.brief, o.symptom, o.about, o.solution, o.lesson, ...(o.hints || []), ...(o.approach || []).flatMap(s => [s.step, s.detail]),
    ...(o.given || []).flatMap(g => [g.label, g.value, g.why]), ...(o.inputs || []).flatMap(i => [i.label, i.hint]),
    ...(o.probes || []).flatMap(p => [p.label, p.reading, p.healthy, p.note]), ...(o.causes || []).flatMap(c => [c.text, c.why]), ...(o.order || []).map(s => s.why)].filter(Boolean).map(text);
function reads(o, spec, c, own, circuit) {
    // The numbers in the picture, first in its description, then beside its wires and then in its boxes.
    const inPicture = [spec.title, ...(spec.texts || []).map(t => t.text), ...(spec.blocks || []).flatMap(b => [b.label, b.sub])].filter(Boolean).flatMap(t => text(t).match(/\d[\d.,]* (?:V|mV|A|mA|µA|Ω|mΩ|kΩ|MΩ|ohms?|kilohms?|megohms?|µH|µF|nF|pF|kHz|MHz|mm|bits|kS\/s|milliohms|micro(?:amperes|farads|henries))(?![A-Za-zΩ])/g) || []);
    assert.deepEqual(inPicture, c.picture, c.id + ': the numbers in the picture');
    if (c.described) assert(text(spec.title).includes(c.described), c.id + ': the description of the picture does not say: ' + c.described);
    // A link to a lesson goes to the lesson that it names.
    for (const [link, m, l, name] of JSON.stringify(o).matchAll(/<a href=\\"#module-(\d+)\/lesson-(\d+)\\">([^<]*)<\/a>/g)) assert.equal(name.toLowerCase(), `lesson ${m}-${l}`, c.id + ': ' + link);
    const all = wordsOf(o);
    for (const line of all) sums(line);
    for (const line of c.says(own, circuit)) assert(all.some(w => holds(w, line)), c.id + ' does not say: ' + line);
}

// How far a value is outside its limits, read from the limit in words. A limit for Q has no unit.
const RANGE = /^([\d.]+)(?: [^\d\s]\S*)? to ([\d.]+)(?: [^\d\s]\S*)?$/;
const outside = (x, want) => {
    const range = want.match(RANGE), most = want.match(/^([\d.]+).* or less$/), least = want.match(/^([\d.]+).* or more$/);
    return range ? Math.max(+range[1] - x, x - +range[2], 0) : most ? Math.max(x - +most[1], 0) : least ? Math.max(+least[1] - x, 0) : null;
};

function design(o, spec, c) {
    const chosen = (values, change = p => p) => ({ ...spec, parts: spec.parts.map(p => values[p.label] ? { ...p, value: values[p.label] } : p).map(change).filter(Boolean) });
    const circuit = (values, change, other = c.other) => solve(chosen(values, change), other), unit = id => typeof c.unit === 'string' ? c.unit : c.unit[id];
    circuit.spec = chosen;
    circuit.value = label => spec.parts.find(p => p.label === label).value;
    circuit.values = JSON.stringify(Array.from(spec.parts, p => [p.value || '', p.rotate || 0, !!p.mirror]));
    for (const [label, value] of Object.entries(c.values || {})) assert.equal(circuit.value(label), value, c.id + ': ' + label + ' in the drawing');
    assert.deepEqual(Array.from(o.inputs, i => [i.id, i.unit]), Object.keys(c.grid).map(id => [id, unit(id)]), c.id + ': the boxes');
    for (const i of o.inputs) if (i.options) assert.deepEqual(Array.from(i.options), c.grid[i.id].map(x => x >= 1000 && unit(i.id) === 'kΩ' ? x / 1000 + ' MΩ' : (x + ' ' + unit(i.id)).trim()), c.id + ': the values to choose from');
    // Every value that a list offers can be chosen, 0 included.
    if (o.inputs.every(i => i.options)) for (const i of o.inputs) for (const x of i.options) {
        const page = pressed(o, Object.fromEntries(o.inputs.map(j => [j.id, j === i ? x : j.options[1]])));
        assert(/db-verdict/.test(page) && !/db-incomplete/.test(page), `${c.id}: the page does not judge ${i.label} = ${x}: ${text(page)}`);
    }
    assert.deepEqual(Array.from(o.given, g => text(g.value)), c.given, c.id + ': what is given');
    // Every requirement and its reason reach the page, and a task that asks for E24 values shows which values these are.
    const first = shownFirst(o);
    for (const g of o.given) for (const part of [g.label, g.value, g.why].filter(Boolean)) assert(first.includes(text(part)), c.id + ': not on the page: ' + text(part));
    if (c.given.some(g => /E24/.test(g))) assert(/10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82 (?:or|and) 91/.test(first), c.id + ': the page does not say what E24 values are');
    if (c.labels) assert.deepEqual(Array.from(spec.texts, t => text(t.text)), c.labels, c.id + ': the labels in the drawing');
    let candidates = [{}];
    for (const [id, list] of Object.entries(c.grid)) candidates = candidates.flatMap(v => list.map(x => ({ ...v, [id]: x })));
    const right = [], lines = new Set();
    let advice = 0;
    for (const v of candidates) {
        const where = c.id + ' ' + JSON.stringify(v), rows = Array.from(o.check(v)), own = c.rows(v, circuit);
        assert.deepEqual(rows.map(r => plain(r.name)), own.map(r => r.name), where + ': the requirements');
        rows.forEach((r, k) => {
            const w = own[k];
            assert.equal(!!r.pass, w.pass, `${where}: "${r.name}" should ${w.pass ? 'pass' : 'fail'}`);
            assert(shows(plain(r.got), w.value, w.print), `${where}: "${r.name}" shows ${r.got} instead of ${w.print(w.value)}`);
            assert.equal(plain(r.want), w.want, where + ': the limit in words');
            // 2.85 V next to "2.85 V to 3.15 V" must not carry a cross.
            const range = w.want.match(RANGE), most = w.want.match(/^([\d.]+)(?: ?[^\d\s.]\S*)? or less$/), least = w.want.match(/^([\d.]+)(?: ?[^\d\s.]\S*)? or more$/), printed = parseFloat(plain(r.got).replace(/^less than /, ''));
            if (range || most || least) assert.equal(range ? printed >= +range[1] && printed <= +range[2] : most ? printed <= +most[1] : printed >= +least[1], w.pass, `${where}: "${r.name}" prints ${r.got} for ${w.want} and says ${r.pass ? 'met' : 'not met'}`);
            else if (/^\d+$/.test(w.want)) assert.equal(printed === +w.want, w.pass, `${where}: "${r.name}" prints ${r.got} for exactly ${w.want} and says ${r.pass ? 'met' : 'not met'}`);
            else assert(/E24/.test(w.want), where + ': a limit that cannot be read: ' + w.want);
            // The reader sees one of the two, never both.
            const say = r.pass ? r.note : r.why;
            if (w.quiet) assert(!say, where + ': a remark that does not hold here: ' + say);
            if (w.remark) assert(say, `${where}: the remark beside "${r.name}" is missing`);
            for (const line of w.omits || []) assert(!text(say || '').includes(line), `${where}: "${r.name}" says what does not hold here: ${line}`);
            if (say) { sums(text(say)); lines.add(text(say)); for (const line of (w.says || [])) assert(text(say).includes(line), `${where}: "${r.name}" does not say: ${line}`); }
            // Advice is tried out: a part that is 2% larger or smaller, as the page says, has to bring the value closer.
            for (const m of r.pass ? [] : text(say).matchAll(/(?:^|\. )(?:(\w+) has to be (larger|smaller)\.|A (larger|smaller) (\w+) )/g)) {
                const id = m[1] || m[4], up = (m[2] || m[3]) === 'larger';
                if (!(id in v)) continue;
                const then = c.rows({ ...v, [id]: v[id] * (up ? 1.02 : 0.98) }, circuit)[k];
                assert(outside(then.value, w.want) < outside(w.value, w.want), `${where}: "${r.name}" advises "${m[0].replace(/^\. /, '')}", and that makes it worse`);
                advice++;
            }
        });
        if (own.every(r => r.pass)) right.push(v);
    }
    assert.deepEqual(right, c.right, c.id + ': the designs that work');
    // Real parts: every corner of ±1%. A requirement that names a series is about the marked value.
    // A part that follows another one can be off by itself.
    for (const v of right.map(v => ({ ...v, ...(c.follows ? c.follows(v) : {}) }))) for (let corner = 0; corner < 2 ** Object.keys(v).length; corner++) {
        const real = Object.fromEntries(Object.entries(v).map(([id, x], k) => [id, x * (corner >> k & 1 ? 1.01 : 0.99)]));
        for (const r of c.rows(real, circuit)) assert(r.pass || /E24/.test(r.name), `${c.id}: ${JSON.stringify(v)} fails "${r.name}" with parts that are 1% off: ${r.print(r.value)}`);
    }
    // The model answer also has to hold with the larger tolerances that its text names, for example a coil that is 20% too small.
    for (const m of c.margins || []) for (const r of c.rows(Object.fromEntries(Object.entries(c.model).map(([id, x]) => [id, x * (m[id] || 1)])), circuit)) assert(r.pass || /E24/.test(r.name), `${c.id}: the model answer fails "${r.name}" with ${JSON.stringify(m)}: ${r.print(r.value)}`);
    const failing = v => Array.from(o.check(v)).filter(r => !r.pass).map(r => plain(r.name));
    assert.deepEqual(failing(c.model), [], c.id + ': the model answer fails');
    for (const [v, ...names] of c.traps) assert.deepEqual(failing(v), names, c.id + ': the likely mistake ' + JSON.stringify(v));
    reads(o, spec, c, v => c.rows(v, circuit).map(r => r.print(r.value)), circuit);
    seen.advice += advice;
    return candidates.length;
}

function fault(o, spec, c, page, drawings) {
    // One set of readings for a state of the circuit. A state changes parts by label, the battery, or the meter.
    const state = s => {
        const parts = spec.parts.map(p => p.key === 'battery' && s.battery ? { ...p, label: s.battery } : s[p.label] ? { ...p, value: s[p.label] } : p);
        return c.probes({ ...spec, parts }, s);
    };
    // The drawing has to show the values that this case starts from.
    assert.deepEqual(Array.from(spec.parts).filter(p => p.key !== 'ground').map(p => [p.label, p.value].filter(Boolean).join(' ')).filter(Boolean), c.parts, c.id + ': the drawing');
    const faulty = state(c.fault), working = state({}), names = Array.from(o.probes, p => p.id);
    assert.deepEqual(names, Object.keys(faulty), c.id + ': the test points');
    const unit = { battery: 'V', current: 'mA', ohms: 'MΩ' }, print = c.print || ((id, x) => sig(x, 3) + ' ' + (unit[id] || 'V'));
    for (const p of o.probes) {
        assert(shows(text(p.reading), faulty[p.id], x => print(p.id, x)), `${c.id}: ${p.id} reads ${text(p.reading)} instead of ${print(p.id, faulty[p.id])}`);
        if (p.healthy) assert(shows(text(p.healthy), working[p.id], x => print(p.id, x)), `${c.id}: ${p.id} of the working circuit is ${text(p.healthy)} instead of ${print(p.id, working[p.id])}`);
    }
    assert.equal(o.probes.filter(p => p.healthy).length, c.nearTwin ? o.probes.length : 0, c.id + ': the values of the working circuit stand beside all readings or beside none');
    // The causes. Each wrong one has to give another reading somewhere, by more than a hand-held meter can be off.
    assert.deepEqual(Array.from(o.causes, x => x.id).sort(), [c.right, ...Object.keys(c.wrong)].sort(), c.id + ': the causes');
    assert.deepEqual(Array.from(o.causes).filter(x => x.correct).map(x => x.id), [c.right], c.id + ': the right cause');
    // A cause that is a part with another value names this part and what is wrong with it: open, shorted, the value, or too large or small.
    // A cause that says it in other words stands in the case word for word.
    for (const [id, words] of Object.entries(c.worded || {})) assert.equal(text((o.causes.find(x => x.id === id) || {}).text || ''), words, c.id + ': the words of a cause');
    const ohms = s => { const [x, u] = s.split(' '); return parseFloat(x) * ({ MΩ: 1e6, kΩ: 1e3, Ω: 1, mΩ: 1e-3, mV: 1e-3, µH: 1e-6, µF: 1e-6, nF: 1e-9, pF: 1e-12 }[u] || 1); };
    for (const cause of o.causes) if (!(c.worded || {})[cause.id]) for (const s of cause.id === c.right ? [c.fault] : [].concat(c.wrong[cause.id])) for (const [label, value] of Object.entries(s)) {
        const part = spec.parts.find(p => p.label === label && p.value), says = text(cause.text);
        if (!part) continue;
        assert(says.includes((c.names || {})[label] || label), `${c.id}: the cause "${says}" does not name ${label}`);
        const is = ohms(value), was = ohms(part.value), word = is >= 1e11 ? /\bopen\b|\bbroken\b/ : is <= 0.01 && /Ω/.test(value) ? /\bshorted\b|\bwire link\b/ : is > was ? /\btoo large\b|\blarger\b/ : /\btoo small\b|\bsmaller\b/;
        assert(word.test(says) || (is > 0.01 || !/Ω/.test(value)) && is < 1e11 && holds(says, value), `${c.id}: the cause "${says}" stands for ${label} = ${value}`);
    }
    const differ = (a, b) => Math.abs(a - b) > 0.03 * Math.max(Math.abs(a), Math.abs(b), 1e-3);
    const others = Object.fromEntries(Object.entries(c.wrong).map(([id, s]) => [id, [].concat(s).map(state)]));
    const left = taken => Object.keys(others).filter(id => others[id].some(r => taken.every(p => !differ(r[p], faulty[p]))));
    assert.deepEqual(left(names), [], c.id + ': no reading rules out this cause');
    const order = Array.from(o.order, s => s.probe);
    assert.deepEqual(left(order), [], c.id + ': the good order does not rule out this cause');
    const subsets = names.reduce((all, n) => all.concat(all.map(s => [...s, n])), [[]]);
    for (const s of subsets) if (s.length < order.length) assert(left(s).length, `${c.id}: ${s.join(' and ') || 'no reading'} would be enough, so the good order is too long`);
    assert.equal(o.notes, 'after', c.id + ' explains a reading before the reader has thought about it');
    reads(o, spec, c, { faulty, working, others, print });
    for (const line of c.onPage ? c.onPage({ faulty, working, others, print, state, drawings: drawings() }) : []) assert(page.includes(line), `lesson ${c.lesson} does not say: ${line}`);
    return names.length;
}

// Every number in the part of the script that belongs to an exercise, one at a time.
function changed(script, c) {
    const at = script.indexOf(`id: '${c.id}'`), start = script.lastIndexOf('new ', at);
    let from = script.lastIndexOf('\n', start) + 1, depth = 0, end = start;
    for (;;) { const line = script.lastIndexOf('\n', from - 2) + 1; if (!/^\s*const /.test(script.slice(line, from))) break; from = line; }
    // Quotes hold brackets only in pairs, so counting them finds the end.
    for (end = script.indexOf('(', start); ; end++) { if (script[end] === '(') depth++; else if (script[end] === ')' && !--depth) break; }
    const block = script.slice(from, end), list = [];
    // Positions and sizes of an inline drawing are checked with the other drawings.
    const skip = [...block.matchAll(/ComponentModels\.diagram\(\{[\s\S]*?\n {12}\}\)/g), ...block.matchAll(/\bid: '[^']*'|"study-[^"]*"|'ia-[^']*'/g)].map(m => [m.index, m.index + m[0].length]);
    // How many digits are printed, and the 1e-9 that settles a tie. A wrong printed value is caught anyway.
    const print = [...block.matchAll(/\.to(?:Fixed|Precision)\(\d\)|\+1e-9/g)].map(m => [m.index, m.index + m[0].length]);
    for (const m of block.matchAll(/(?<![\w.,#\\])\d+(?:[.,]\d+)*/g)) {
        const within = ([a, b]) => m.index >= a && m.index < b;
        if (skip.some(within)) continue;
        // The last digit that is not a zero goes one up, so 10,000 turns into 20,000 and 2.35 into 2.36.
        const other = /[1-9]/.test(m[0]) ? m[0].replace(/([1-9])(?=[0.,]*$)/, d => d === '9' ? '8' : String(+d + 1)) : m[0].replace(/0$/, '1');
        list.push({ was: m[0], format: print.some(within), near: block.slice(Math.max(0, m.index - 34), m.index + m[0].length + 26).replace(/\s+/g, ' '), script: script.slice(0, from + m.index) + other + script.slice(from + m.index + m[0].length) });
    }
    return list;
}

// The solver has to tell a sound loop from a latch, also with a second op-amp inside the loop. Each net lists its pins.
{
    const { pinsOf } = require('./check-diagram-nets'), part = key => (x, y, value, label) => ({ key, x, y, value, label }), op = part('opamp'), R = part('resistor'), port = (x, y, label) => ({ key: 'port', x, y, label });
    const judge = (parts, nets) => {
        const at = e => { const [p, n] = e.split('.'), pins = pinsOf(parts[p]), q = pins.find(x => x.name === n) || pins[n]; assert(q, 'no pin ' + e); return [q.x, q.y]; };
        const wires = nets.flatMap(net => net.split(' ').map(at).flatMap((p, k, all) => k ? [[all[k - 1], p]] : []));
        try { solve({ title: 'self-test', parts: Object.values(parts), wires }, { ports: { Vin: 0.1, Vb: 0.1, Vout: null } }); return 'sound'; } catch (e) { assert.match(e.message, /no negative feedback/); return 'refused'; }
    };
    const booster = { in: port(11, 13, 'Vin'), r1: R(101, 57, '10 kΩ', 'R1'), rf: R(307, 29, '100 kΩ', 'Rf'), u1: op(203, 111), u2: op(409, 173), g: { key: 'ground', x: 151, y: 203 }, out: port(607, 227, 'Vout') };
    const latch = { in: port(11, 13, 'Vin'), b: port(17, 411, 'Vb'), a1: R(301, 31, '100 kΩ', 'Ra'), a2: R(331, 47, '10 kΩ', 'Rb'), b1: R(311, 331, '100 kΩ', 'Rc'), b2: R(341, 357, '10 kΩ', 'Rd'), u1: op(203, 111), u2: op(211, 263), g: { key: 'ground', x: 61, y: 197 } };
    const follower = { in: port(11, 13, 'Vin'), u1: op(203, 111) }, inner = ['u1.out u2.in_pos', 'u2.out u2.in_neg rf.1 out.0'];
    assert.equal(judge(follower, ['in.0 u1.in_pos', 'u1.out u1.in_neg']), 'sound');
    assert.equal(judge(follower, ['in.0 u1.in_neg', 'u1.out u1.in_pos']), 'refused');
    assert.equal(judge(booster, ['in.0 r1.0', 'r1.1 u1.in_neg rf.0', 'u1.in_pos g.0', ...inner]), 'sound');
    assert.equal(judge(booster, ['in.0 r1.0', 'r1.1 u1.in_pos rf.0', 'u1.in_neg g.0', ...inner]), 'refused');
    assert.equal(judge(latch, ['in.0 u1.in_neg', 'b.0 u2.in_neg', 'u1.in_pos a1.0 a2.0', 'u2.in_pos b1.0 b2.0', 'u1.out a1.1 b2.1', 'u2.out b1.1 a2.1']), 'refused');
}

const cases = fs.readdirSync(CASES).filter(f => f.endsWith('.js')).sort().flatMap(f => require(path.resolve(CASES, f)));
const seen = { advice: 0, turned: 0, design: 0, fault: 0, tried: 0, readings: 0, changes: 0 }, unnoticed = [], positions = [], lessons = new Map();
for (const c of cases) {
    if (!lessons.has(c.lesson)) lessons.set(c.lesson, open(c.lesson));
    const page = lessons.get(c.lesson), script = page.home.get(c.id);
    assert(script, `lesson ${c.lesson} has no exercise ${c.id}`);
    const verify = source => {
        const o = page.run(source).find(x => x.id === c.id);
        assert(o, c.id + ' is gone');
        assert(page.spec(o), c.id + ' has no drawing');
        return { o, n: (c.grid ? design : fault)(o, page.spec(o), c, page.words, page.drawings) };
    };
    const { o, n } = verify(script);
    // The page prints these texts letter by letter, so a tag or an entity in them would be visible.
    for (const text of [o.title, ...(o.approach || []).map(s => s.step), ...(o.inputs || []).flatMap(i => [i.unit, i.hint])]) assert(!/[<&]/.test(text || ''), `${c.id} prints a tag: ${text}`);
    // An op-amp or a comparator that is drawn with its inputs swapped has to be noticed. Turned over, its pins stay where they are.
    const drawn = page.spec(o), advised = seen.advice;
    drawn.parts.forEach((p, k) => {
        if (p.key !== 'opamp' && p.key !== 'comparator') return;
        const over = p.mirror && p.rotate === 180 ? { ...p, mirror: false, rotate: 0 } : { ...p, mirror: true, rotate: 180 };
        assert.throws(() => (c.grid ? design : fault)(o, { ...drawn, parts: drawn.parts.map((q, j) => j === k ? over : q) }, c, page.words, page.drawings), undefined, `${c.id}: ${p.key} ${k} with its inputs swapped was not noticed`);
        seen.turned++;
    });
    seen.advice = advised;
    if (c.grid) { seen.design++; seen.tried += n; }
    else { seen.fault++; seen.readings += n; positions.push(Array.from(o.causes).findIndex(x => x.correct)); }
    const counted = seen.advice;
    for (const m of changed(script, c)) {
        let noticed = false;
        try { verify(m.script); } catch { noticed = true; }
        if (!m.format) seen.changes++;
        if (!noticed && !m.format) unnoticed.push(`${c.id}: ${m.was} in "${m.near}"`);
    }
    seen.advice = counted;
}
assert.deepEqual(unnoticed, [], 'these numbers could be wrong without this test noticing');
assert(seen.changes > 40 * cases.length, 'only ' + seen.changes + ' numbers were changed');
assert(seen.advice > 100 && seen.turned > 8, `only ${seen.advice} pieces of advice were tried and ${seen.turned} op-amps turned over`);
// Most exercises have five causes. The right one stands at four different places or more, and at no place in more than a third of the exercises.
assert(new Set(positions).size >= 4 && Math.max(...positions.map(p => positions.filter(q => q === p).length)) <= Math.ceil(positions.length / 3), 'the right cause is too often at the same place: ' + positions);

// Capitals would turn a label such as "at 5 mV" into megavolts.
const styles = fs.readFileSync('assets/styles.css', 'utf8'), label = styles.match(/\.db-given-k\s*\{[^}]*\}/g) || [];
assert(label.length && !/uppercase/.test(label.join()), 'the labels of a design task are shown in capitals');

// Two exercises with one name would share what the reader saved.
const names = new Map(), places = [], without = [];
for (const dir of fs.readdirSync('lessons').sort()) for (const f of fs.readdirSync('lessons/' + dir).filter(x => x.endsWith('.html'))) {
    const html = fs.readFileSync(`lessons/${dir}/${f}`, 'utf8');
    for (const m of html.matchAll(/new (?:window\.)?(DesignBrief|FaultFind|SimCheck)Widget\s*\(\s*['"][^'"]+['"]\s*,\s*\{\s*id:\s*['"]([^'"]+)['"]/g)) {
        const key = m[1] + ' ' + m[2];
        assert(!names.has(key), `${key} is in ${names.get(key)} and in ${dir}/${f}`);
        names.set(key, dir + '/' + f);
        if (m[1] !== 'SimCheck' && !cases.some(c => c.id === m[2])) without.push(key);
        if (m[1] === 'FaultFind') {
            const causes = html.slice(m.index).split(/\bcauses:\s*\[/)[1].split(/\n\s*\]/)[0].split(/\{\s*id:/).slice(1);
            const right = causes.findIndex(x => /\bcorrect:\s*true/.test(x));
            assert(right >= 0, key + ' has no right cause');
            places.push(right);
        }
    }
    const calls = (html.match(/new (?:window\.)?(?:DesignBrief|FaultFind|SimCheck)Widget\s*\(/g) || []).length;
    assert.equal(calls, [...names.values()].filter(x => x === dir + '/' + f).length, `${dir}/${f}: an exercise without a readable name`);
}
// Each reading in a real browser, with --browser. On a phone of 390 by 664 pixels, the reader scrolls only until a button is just in view and taps it. The reading has to be in view at that moment. No button may move, except the ones below a note that opens. There the page may move too, until the end of the note is in view.
async function browser() {
    const { chromium } = require('playwright'), http = require('node:http'), root = process.cwd(), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const lessons = [...new Set([...names].filter(([key]) => key.startsWith('FaultFind ')).map(([, file]) => file.match(/\d+/g).map(Number).join('/lesson-')))], clean = s => s.replace(/[\s\u2060]+/g, ' ').trim(), bad = []; let taps = 0, exercises = 0, opening = 0;
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    try {
        for (const [width, height] of [[390, 664], [1280, 844]]) for (const lesson of lessons) {
            const visitor = await app.newContext({ viewport: { width, height }, hasTouch: width === 390, reducedMotion: 'reduce' }), page = await visitor.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
            const open = async () => { await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-${lesson}`); await page.waitForSelector('.ff-probe'); await page.waitForTimeout(400); };
            await open(); const boxes = page.locator('.fault-find');
            for (let k = 0; k < await boxes.count(); k++) {
                const box = boxes.nth(k), all = box.locator('.ff-probe'), n = await all.count(), noted = await box.locator('.ff-noted').count(); assert(n > 1, lesson); exercises++; if (noted) opening++; const stay = (list, i) => (noted ? list.slice(0, i + 1).map(p => p.split(',').slice(0, 2).join()) : list).join(' ');
                const places = () => all.evaluateAll((list, noted) => { const top = noted ? list[0].closest('.fault-find').getBoundingClientRect().top : 0; return list.map(b => { const r = b.getBoundingClientRect(); return [r.left, r.top - top, r.width, r.height].map(Math.round).join(); }); }, noted);
                for (let i = 0; i < n; i++) {
                    const button = all.nth(i), where = `${lesson} at ${width} px, button ${i + 1}`; assert.equal(await button.locator('.ff-reading-val:visible').count(), 0, where + ': the reading is there before the tap');
                    await button.evaluate(e => { let p = e; while (p && !(/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 5)) p = p.parentElement; p = p || document.scrollingElement; p.scrollTop = 0; for (let j = 0; j < 5000; j++) { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2); if (r.bottom <= innerHeight - 4 && hit && e.contains(hit)) break; p.scrollTop += 20; } }); await page.waitForTimeout(120);
                    // The second button of each exercise is pressed with the keyboard.
                    const before = await places(); if (i === 1) { await button.focus({ preventScroll: true }); await page.keyboard.press('Enter'); } else { const spot = await button.evaluate(e => { const r = e.getBoundingClientRect(); for (const q of [0.5, 0.3, 0.1]) { const x = r.left + r.width * q, y = r.top + r.height / 2; if (e.contains(document.elementFromPoint(x, y))) return [x, y]; } return null; }); assert(spot, where + ': no place to tap'); await (width === 390 ? page.touchscreen.tap(...spot) : page.mouse.click(...spot)); } await page.waitForTimeout(120); taps++;
                    // Any new reading counts, wherever it stands. All of it has to be on the screen, with nothing on top of it.
                    const got = await box.evaluate((box, i) => { const list = [...box.querySelectorAll('.ff-reading-val')].filter(e => getComputedStyle(e).visibility === 'visible' && !e.dataset.seen); list.forEach(e => { e.dataset.seen = '1'; });
                        return { shown: list.map(e => { const own = e.parentElement, rows = [...own.getClientRects()], r = own.getBoundingClientRect(), hit = [0.02, 0.5, 0.98].map(q => document.elementFromPoint(r.left + 4, r.top + r.height * q)); return { text: e.textContent, all: own.textContent, out: Math.round(Math.max(0, r.bottom - innerHeight, -r.top)), covered: !rows.length || hit.some(h => !h || !own.contains(h) && !h.contains(own)) }; }), said: (box.querySelector('.ff-said') || { textContent: '' }).textContent, focus: document.activeElement === box.querySelectorAll('.ff-probe')[i] }; }, i);
                    if (got.shown.length !== 1) { bad.push(`${where}: ${got.shown.length} new readings`); continue; } const [r] = got.shown;
                    if (r.out || r.covered) bad.push(`${where}: "${clean(r.text)}" is ${r.out ? r.out + ' px outside the screen' : 'covered'}`);
                    if (!clean(got.said).includes(clean(r.text))) bad.push(`${where}: a screen reader does not hear "${clean(r.text)}"`); if (!got.focus) bad.push(where + ': the button lost the focus');
                    const below = await button.evaluate((b, i) => { const note = b.closest('.fault-find').querySelector(`.ff-reading-note[data-note="${i}"]`); return !note ? 0 : note.hidden ? 'hidden' : b.getBoundingClientRect().top > 12 ? Math.max(0, Math.round(note.getBoundingClientRect().bottom - innerHeight)) : 0; }, i); if (below) bad.push(`${where}: the note is ${below === 'hidden' ? below : below + ' px below the screen'}`);
                    const after = await places(); if (stay(after, i) !== stay(before, i)) bad.push(`${where}: a button moved, ${before.join(' ')} became ${after.join(' ')}`);
                }
                // At the end every reading stands in its own button, also after a reload. "Start again" takes them all away.
                const shown = () => box.locator('.ff-probe .ff-reading-val:visible').count(), end = await shown(); await open(); const later = await shown(); await box.locator('.ff-again').click(); const clear = await shown(); if (end !== n || later !== n || clear) bad.push(`${lesson} at ${width} px: ${end} of ${n} readings at the end, ${later} after a reload, ${clear} after Start again`);
            }
            assert.deepEqual(errors, [], lesson); await visitor.close();
        }
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    assert.deepEqual(bad, [], `${bad.length} findings`); assert(taps > 100 && lessons.length > 15, 'only ' + taps + ' taps');
    console.log(`PASS - in a browser at 390 and 1280 px: ${taps} readings taken in ${exercises} visits to the fault exercises of ${lessons.length} lessons. Each one was in view at once. No button moved, except below the notes that open in ${opening} of these visits.`);
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

const first = places.filter(p => p === 0).length;
assert(first <= places.length / 3, `the right cause comes first in ${first} of ${places.length} fault exercises`);
assert(without.length <= WITHOUT_CASE, `${without.length} exercises have no case, and ${WITHOUT_CASE} are allowed: ${without.join(', ')}`);
console.log(`PASS - ${seen.design} design tasks and ${seen.fault} fault exercises agree with their circuits: ${seen.tried} designs tried, ${seen.readings} readings solved, and each of ${seen.changes} numbers was changed once and noticed. ${seen.advice} times "larger" or "smaller" was tried out, and ${seen.turned} op-amps and comparators were turned over and refused. The reasons in words are compared only where a case quotes them. ${names.size} exercise names, all different. ${without.length} older exercises have no case yet.`);

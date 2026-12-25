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
const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
process.chdir(path.dirname(__dirname));
const { createLessonContext, extractScripts, applyControlDefaults } = require('./validate-schematics');
const { sums, words, solve } = require('./lesson-numbers');
const CASES = 'tools/design-fault-cases', WITHOUT_CASE = 3;   // lower it when an older exercise gets a case

const lessonFile = id => { const [m, l] = id.split('-'); return `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`; };
const text = html => words(String(html)).replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();

// Runs a lesson and keeps what it hands to the two widgets, and the drawings by their markup.
function open(id) {
    const html = fs.readFileSync(lessonFile(id), 'utf8'), { context, document } = createLessonContext(html);
    const got = [], specs = new Map(), draw = context.ComponentModels.diagram;
    context.ComponentModels.diagram = spec => { const svg = draw(spec); specs.set(svg, spec); return svg; };
    for (const name of ['DesignBriefWidget', 'FaultFindWidget']) {
        const real = context[name];
        context[name] = Object.assign(function (host, options) { got.push(options); }, real);
        assert.equal(typeof real, 'function', name + ' is not loaded');
    }
    applyControlDefaults(html, document);
    const scripts = extractScripts(html);
    const run = script => { got.length = 0; vm.runInContext(script, context); return got.slice(); };
    const home = new Map();
    for (const script of scripts) for (const o of run(script)) home.set(o.id, script);
    return { run, home, spec: o => specs.get(o.figure) };
}

// The widget prints these as they are, so an entity or a tag in them would reach the reader.
const plain = s => String(s).replace(/\u00a0/g, ' ');
const sig = (x, n) => String(+x.toPrecision(n)), fixed = (x, n) => x.toFixed(n);
// A printed number may sit exactly on the edge between two roundings, where the last bit decides.
const shows = (got, value, print) => [value, value * (1 + 1e-6), value * (1 - 1e-6)].some(x => print(x) === got);

// The words of an exercise, everything the reader can see.
const wordsOf = o => [o.title, o.brief, o.symptom, o.solution, o.lesson, ...(o.hints || []), ...(o.approach || []).flatMap(s => [s.step, s.detail]),
    ...(o.given || []).flatMap(g => [g.label, g.value]), ...(o.inputs || []).flatMap(i => [i.label, i.hint]),
    ...(o.probes || []).flatMap(p => [p.label, p.reading, p.healthy, p.note]), ...(o.causes || []).flatMap(c => [c.text, c.why]), ...(o.order || []).map(s => s.why)].filter(Boolean).map(text);
function reads(o, spec, c, own) {
    // The numbers in the picture, first in its description and then beside its wires.
    const inPicture = [spec.title, ...(spec.texts || []).map(t => t.text)].flatMap(t => text(t).match(/\d[\d.,]* (?:V|mA|kΩ|MΩ|kilohms?|megohms?)(?![A-Za-zΩ])/g) || []);
    assert.deepEqual(inPicture, c.picture, c.id + ': the numbers in the picture');
    const all = wordsOf(o);
    for (const line of all) sums(line);
    for (const line of c.says(own)) assert(all.some(w => w.includes(line)), c.id + ' does not say: ' + line);
}

function design(o, spec, c) {
    const circuit = (values, change = p => p) => solve({ ...spec, parts: spec.parts.map(p => values[p.label] ? { ...p, value: values[p.label] } : p).map(change).filter(Boolean) }, c.other);
    assert.deepEqual(Array.from(o.inputs, i => [i.id, i.unit]), Object.keys(c.grid).map(id => [id, c.unit]), c.id + ': the boxes');
    for (const i of o.inputs) if (i.options) assert.deepEqual(Array.from(i.options), c.grid[i.id].map(x => x >= 1000 && c.unit === 'kΩ' ? x / 1000 + ' MΩ' : x + ' ' + c.unit), c.id + ': the values to choose from');
    assert.deepEqual(Array.from(o.given, g => text(g.value)), c.given, c.id + ': what is given');
    if (c.labels) assert.deepEqual(Array.from(spec.texts, t => text(t.text)), c.labels, c.id + ': the labels in the drawing');
    let candidates = [{}];
    for (const [id, list] of Object.entries(c.grid)) candidates = candidates.flatMap(v => list.map(x => ({ ...v, [id]: x })));
    const right = [], lines = new Set();
    for (const v of candidates) {
        const where = c.id + ' ' + JSON.stringify(v), rows = Array.from(o.check(v)), own = c.rows(v, circuit);
        assert.deepEqual(rows.map(r => r.name), own.map(r => r.name), where + ': the requirements');
        rows.forEach((r, k) => {
            const w = own[k];
            assert.equal(!!r.pass, w.pass, `${where}: "${r.name}" should ${w.pass ? 'pass' : 'fail'}`);
            assert(shows(plain(r.got), w.value, w.print), `${where}: "${r.name}" shows ${r.got} instead of ${w.print(w.value)}`);
            assert.equal(plain(r.want), w.want, where + ': the limit in words');
            // 2.85 V next to "2.85 V to 3.15 V" must not carry a cross.
            const range = w.want.match(/^([\d.]+) \S+ to ([\d.]+) /), most = w.want.match(/^([\d.]+) ?\S+ or less$/), printed = parseFloat(r.got);
            if (range || most) assert.equal(range ? printed >= +range[1] && printed <= +range[2] : printed <= +most[1], w.pass, `${where}: "${r.name}" prints ${r.got} for ${w.want} and says ${r.pass ? 'met' : 'not met'}`);
            else assert(/E24/.test(w.want), where + ': a limit that cannot be read: ' + w.want);
            // The reader sees one of the two, never both.
            const say = r.pass ? r.note : r.why;
            if (w.quiet) assert(!say, where + ': a remark that does not hold here: ' + say);
            if (say) { sums(text(say)); lines.add(text(say)); for (const line of (w.says || [])) assert(text(say).includes(line), `${where}: "${r.name}" does not say: ${line}`); }
        });
        if (own.every(r => r.pass)) right.push(v);
    }
    assert.deepEqual(right, c.right, c.id + ': the designs that work');
    // Real resistors: every corner of ±1%. A requirement that names a series is about the marked value.
    for (const v of right) for (let corner = 0; corner < 2 ** Object.keys(v).length; corner++) {
        const real = Object.fromEntries(Object.entries(v).map(([id, x], k) => [id, x * (corner >> k & 1 ? 1.01 : 0.99)]));
        for (const r of c.rows(real, circuit)) assert(r.pass || /E24/.test(r.name), `${c.id}: ${JSON.stringify(v)} fails "${r.name}" with resistors that are 1% off: ${r.print(r.value)}`);
    }
    const failing = v => Array.from(o.check(v)).filter(r => !r.pass).map(r => r.name);
    assert.deepEqual(failing(c.model), [], c.id + ': the model answer fails');
    for (const [v, ...names] of c.traps) assert.deepEqual(failing(v), names, c.id + ': the likely mistake ' + JSON.stringify(v));
    reads(o, spec, c, v => c.rows(v, circuit).map(r => r.print(r.value)));
    return candidates.length;
}

function fault(o, spec, c) {
    // One set of readings for a state of the circuit. A state changes parts by label, the battery, or the meter.
    const state = s => {
        const parts = spec.parts.map(p => p.key === 'battery' && s.battery ? { ...p, label: s.battery } : s[p.label] ? { ...p, value: s[p.label] } : p);
        return c.probes({ ...spec, parts }, s);
    };
    // The drawing has to show the values that this case starts from.
    assert.deepEqual(Array.from(spec.parts).filter(p => p.key !== 'ground').map(p => [p.label, p.value].filter(Boolean).join(' ')).filter(Boolean), c.parts, c.id + ': the drawing');
    const faulty = state(c.fault), working = state({}), names = Array.from(o.probes, p => p.id);
    assert.deepEqual(names, Object.keys(faulty), c.id + ': the test points');
    const unit = { battery: 'V', current: 'mA', ohms: 'MΩ' }, print = (id, x) => sig(x, 3) + ' ' + (unit[id] || 'V');
    for (const p of o.probes) {
        assert(shows(text(p.reading), faulty[p.id], x => print(p.id, x)), `${c.id}: ${p.id} reads ${text(p.reading)} instead of ${print(p.id, faulty[p.id])}`);
        if (p.healthy) assert(shows(text(p.healthy), working[p.id], x => print(p.id, x)), `${c.id}: ${p.id} of the working circuit is ${text(p.healthy)} instead of ${print(p.id, working[p.id])}`);
    }
    assert.equal(o.probes.filter(p => p.healthy).length, c.nearTwin ? o.probes.length : 0, c.id + ': the values of the working circuit stand beside all readings or beside none');
    // The causes. Each wrong one has to give another reading somewhere, by more than a hand-held meter can be off.
    assert.deepEqual(Array.from(o.causes, x => x.id).sort(), [c.right, ...Object.keys(c.wrong)].sort(), c.id + ': the causes');
    assert.deepEqual(Array.from(o.causes).filter(x => x.correct).map(x => x.id), [c.right], c.id + ': the right cause');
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

const cases = fs.readdirSync(CASES).filter(f => f.endsWith('.js')).sort().flatMap(f => require(path.resolve(CASES, f)));
const seen = { design: 0, fault: 0, tried: 0, readings: 0, changes: 0 }, unnoticed = [], positions = [], lessons = new Map();
for (const c of cases) {
    if (!lessons.has(c.lesson)) lessons.set(c.lesson, open(c.lesson));
    const page = lessons.get(c.lesson), script = page.home.get(c.id);
    assert(script, `lesson ${c.lesson} has no exercise ${c.id}`);
    const verify = source => {
        const o = page.run(source).find(x => x.id === c.id);
        assert(o, c.id + ' is gone');
        assert(page.spec(o), c.id + ' has no drawing');
        return { o, n: (c.grid ? design : fault)(o, page.spec(o), c) };
    };
    const { o, n } = verify(script);
    if (c.grid) { seen.design++; seen.tried += n; }
    else { seen.fault++; seen.readings += n; positions.push(Array.from(o.causes).findIndex(x => x.correct)); }
    for (const m of changed(script, c)) {
        let noticed = false;
        try { verify(m.script); } catch { noticed = true; }
        if (!m.format) seen.changes++;
        if (!noticed && !m.format) unnoticed.push(`${c.id}: ${m.was} in "${m.near}"`);
    }
}
assert.deepEqual(unnoticed, [], 'these numbers could be wrong without this test noticing');
assert(seen.changes > 40 * cases.length, 'only ' + seen.changes + ' numbers were changed');
assert(new Set(positions).size > positions.length / 2, 'the right cause is too often at the same place: ' + positions);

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
const first = places.filter(p => p === 0).length;
assert(first <= places.length / 3, `the right cause comes first in ${first} of ${places.length} fault exercises`);
assert(without.length <= WITHOUT_CASE, `${without.length} exercises have no case, and ${WITHOUT_CASE} are allowed: ${without.join(', ')}`);
console.log(`PASS - ${seen.design} design tasks and ${seen.fault} fault exercises agree with their circuits: ${seen.tried} designs tried, ${seen.readings} readings solved, and each of ${seen.changes} numbers was changed once and noticed. The reasons in words are compared only where a case quotes them. ${names.size} exercise names, all different. ${without.length} older exercises have no case yet.`);

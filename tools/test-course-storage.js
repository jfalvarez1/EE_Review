'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const { create } = require('../assets/course-storage');

function backend(seed = {}) {
    const records = new Map(Object.entries(seed));
    return { records, get length() { return records.size; },
        key: i => Array.from(records.keys())[i], getItem: key => records.get(key) ?? null,
        setItem: (key, value) => records.set(key, value), removeItem: key => records.delete(key) };
}

function framework(storage) {
    const context = vm.createContext({ window: { CourseStorage: storage }, console });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/ad-framework.js'), 'utf8'), context);
    return context.window.AD;
}

// Valid legacy records survive. Broken JSON and valid JSON of the wrong shape do not break navigation.
for (const raw of ['{', 'null', '[]', '7', '"text"', '{"lessons":null,"exercises":[]}',
    '{"lessons":{"m1l1":true},"exercises":{"x":{"attempts":-4,"solved":"yes"}}}']) {
    const saved = backend({ 'AD_course_v1.progress': raw });
    const AD = framework(create(() => saved));
    assert.doesNotThrow(() => AD.isLessonDone(1, 1));
    assert.doesNotThrow(() => AD.toggleLessonDone(1, 2));
    assert.equal(AD.isLessonDone(1, 2), true);
    assert.equal(AD.incrementExerciseAttempts('x'), 1);
}
const saved = backend({ 'AD_course_v1.progress': '{"lessons":{"m1l1":true},"exercises":{"x":{"attempts":3,"solved":true}},"checklists":{"a-b":true}}',
    'design:one': '{"passed":true}', unrelated: 'keep', 'AD_course_v2.future': 'keep' });
const storage = create(() => saved);
const AD = framework(storage);
assert.equal(AD.isLessonDone(1, 1), true);
assert.equal(AD.getExerciseState('x').attempts, 3);
assert.equal(AD.isChecklistItemDone('a', 'b'), true);
assert.equal(storage.exportData().records['design:one'], '{"passed":true}');
assert.throws(() => storage.write('unrelated', 'overwrite'));
assert.equal(storage.clear().complete, true);
assert.deepEqual(Array.from(saved.records.keys()), ['unrelated', 'AD_course_v2.future']);

// Quota/private mode: edits remain usable within this page, and failed deletion is reported.
const unavailable = create(() => { throw new Error('SecurityError'); });
let warned = 0;
unavailable.subscribe(() => { warned++; });
const volatileAD = framework(unavailable);
volatileAD.toggleLessonDone(2, 3);
assert.equal(volatileAD.isLessonDone(2, 3), true);
assert.equal(volatileAD.incrementExerciseAttempts('trial'), 1);
assert.equal(volatileAD.incrementExerciseAttempts('trial'), 2);
assert.equal(unavailable.exportData().storageAccessFailed, true);
assert(warned > 0);
assert.equal(unavailable.clear().complete, false);
assert.equal(volatileAD.isLessonDone(2, 3), false);

const full = backend();
full.setItem = () => { throw new Error('QuotaExceededError'); };
const quota = create(() => full);
assert.equal(quota.write('design:answer', '<img src=x onerror=alert(1)>'), false);
assert.equal(quota.exportData().records['design:answer'], '<img src=x onerror=alert(1)>');
assert.equal(quota.readObject('design:answer').constructor, Object);

const poisoned = create(() => backend({ 'AD_course_v1.progress': '{"lessons":{"__proto__":{"polluted":true}},"exercises":{"constructor":{"attempts":5}}}' }));
assert.equal(Object.keys(framework(poisoned).getProgress().lessons).length, 0);
assert.equal({}.polluted, undefined);
// Exercise actual widget rendering with saved strings that try to escape an input attribute.
const injection = '4" autofocus onfocus="window.injected=1';
const widgetStorage = create(() => backend({
    'design:test': JSON.stringify({ values: { R: injection }, attempts: '<img src=x>' }),
    'design:sim:test': JSON.stringify({ values: { v: injection } }),
    'design:fault:test': JSON.stringify({ solved: true, probesUsed: '<img src=x onerror=alert(1)>' })
}));
const widgets = vm.createContext({ window: { CourseStorage: widgetStorage }, console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/design-brief.js'), 'utf8'), widgets);
function host() {
    return { innerHTML: '', classList: { toggle() {} },
        querySelector: () => ({ addEventListener() {} }), querySelectorAll: () => [] };
}
const designHost = host();
const design = new widgets.window.DesignBriefWidget(designHost, { id: 'test', inputs: [{ id: 'R' }] });
assert.equal(design.state.attempts, 0);
assert(designHost.innerHTML.includes('value="4&quot; autofocus onfocus=&quot;window.injected=1"'));
const simHost = host();
new widgets.window.SimCheckWidget(simHost, { id: 'test', probes: [{ id: 'v' }] });
assert(simHost.innerHTML.includes('value="4&quot; autofocus onfocus=&quot;window.injected=1"'));
const faultHost = host();
new widgets.window.FaultFindWidget(faultHost, { id: 'test' });
assert(!faultHost.innerHTML.includes('<img'));
assert(faultHost.innerHTML.includes('Solved with no readings'));
// The message under a lab table counts only what the reader filled in. An empty row is not a miss.
{
    widgets.window.AD = framework(create(() => backend()));
    const said = (filled, change = {}) => {
        const nodes = {}, node = () => ({ innerHTML: '', addEventListener() {}, classList: { toggle() {} } });
        const page = { innerHTML: '', classList: { toggle() {} }, querySelectorAll: () => [],
            querySelector: s => { const row = /^\.sc-input\[data-probe="(\w+)"\]$/.exec(s); return row ? { value: filled[row[1]] || '', addEventListener() {} } : nodes[s] ??= node(); } };
        const v = { expect: '2', unit: 'V', tol: 0.1 };
        new widgets.window.SimCheckWidget(page, { id: 'said', experiments: [{ action: 'A', expect: 'B' }, { action: 'C', expect: 'D' }], probes: [{ id: 'a', record: true, unit: 'V' }, { id: 'b', ...v }, { id: 'c', ...v }, { id: 'd', ...v }], ...change }).compare();
        return nodes['.sc-verdict'].innerHTML.replace(/<[^>]+>/g, '');
    };
    const model = ' With another part model or other run settings you may read different values.', rest = ' Fill in the empty rows, then try the changes.';
    assert.match(said({}), /^Enter at least one measurement/);
    assert.equal(said({ a: '5' }), 'Your reading is saved. This page does not check it.' + rest);
    assert.equal(said({ b: '2' }), 'No mismatch so far. You filled in 1 of the 3 checked rows, and it is within its limits.' + model + rest);
    assert.equal(said({ a: '5', b: '2', c: '2.05' }), 'No mismatch so far. You filled in 2 of the 3 checked rows, and they are within their limits.' + model + ' Fill in the empty row, then try the changes.');
    assert.equal(said({ a: '5', b: '2', c: '2.05', d: '1.95' }), 'All 3 checked values are within their limits.' + model + ' Now try the changes.');
    assert.equal(said({ b: '2' }, { experiments: [], probes: [{ id: 'b', expect: '2', unit: 'V', tol: 0.1 }] }), 'The checked value is within its limits.' + model);
    assert.match(said({ b: '2', c: '3' }), /^1 measurement does not match\./);
    const single = { experiments: [{ action: 'A', expect: 'B' }], probes: [{ id: 'b', ...{ expect: '2', unit: 'V', tol: 0.1 } }, { id: 'c', ...{ expect: '2', unit: 'V', tol: 0.1 } }] };
    assert.equal(said({ b: '2', c: '2' }, single), 'Both checked values are within their limits.' + model + ' Now try the change.');
    // With a single change there is no next step to read.
    const lead = change => { const h = host(); new widgets.window.SimCheckWidget(h, { id: 'lead', probes: [{ id: 'b' }], experiments: change }); return /sc-exp-lead">([^<]*)/.exec(h.innerHTML)[1]; };
    assert.equal(lead([{ action: 'A', expect: 'B' }]), 'Say what you expect from the change before you read what happens.');
    assert.match(lead([{ action: 'A', expect: 'B' }, { action: 'C', expect: 'D' }]), /Then read the next step\./);
}
// A fault exercise comes back as the reader left it: the readings taken, the causes tried, and the answer once it is found.
{
    const { FaultFindWidget } = widgets.window, made = () => ({ innerHTML: '', className: '', children: [], attributes: {}, classes: new Set(), appendChild(x) { this.children.push(x); }, addEventListener() {}, focus() {},
        setAttribute(k, v) { this.attributes[k] = v; }, get classList() { const all = this.classes; return { add: c => all.add(c), contains: c => all.has(c), toggle: (c, on) => on ? all.add(c) : all.delete(c) }; } });
    const drive = backend({});
    widgets.window.CourseStorage = create(() => drive);
    widgets.document = { createElement: made };
    const options = { id: 'kept', notes: 'after', order: [{ probe: 'b', why: 'It splits the causes.' }],
        probes: [{ id: 'a', label: 'A', reading: '1 V' }, { id: 'b', label: 'B', reading: '2 V', note: 'Half.' }, { id: 'c', label: 'C', reading: '3 V' }],
        causes: [{ id: 'x', text: 'X', why: 'No.' }, { id: 'y', text: 'Y', correct: true, why: 'Yes.' }, { id: 'z', text: 'Z', why: 'No.' }] };
    const visit = (change = {}, badge = null) => {
        const nodes = {}, node = s => nodes[s] ??= Object.assign(made(), { parentNode: made() }), causes = options.causes.map(made);
        const page = { classList: { toggle() {} }, querySelector: s => /:checked/.test(s) ? node.picked : s === '.ff-badge' ? badge : node(s), querySelectorAll: s => s === '.ff-cause' ? causes : [] };
        const w = new FaultFindWidget(page, { ...options, ...change });
        return { w, html: () => page.innerHTML, taken: () => (change.probes || options.probes).filter((p, i) => node('.ff-probe[data-probe="' + i + '"]').classes.has('ff-taken')).map(p => p.reading), said: () => node('.ff-said').innerHTML, tried: i => node('.ff-cause input[value="' + i + '"]').disabled === true, verdict: () => node('.ff-verdict').innerHTML,
            pick(i) { node.picked = { value: String(i) }; w.commit(); } };
    };
    const first = visit();
    first.w.takeReading(2); first.w.takeReading(0); first.w.takeReading(2); first.pick(2);
    assert.deepEqual(first.taken(), ['1 V', '3 V']);
    // Each button holds its own reading. A new one is said aloud, and the ones of an earlier visit are not.
    assert.deepEqual([...first.html().matchAll(/data-probe="(\d)"><span class="ff-probe-what">([^<]*)<\/span><span class="ff-reading"><span class="ff-reading-val">([^<]*)</g)].map(m => m.slice(1)), [['0', 'A', '1 V'], ['1', 'B', '2 V'], ['2', 'C', '3 V']], 'a button without its reading');
    assert.equal(first.said(), 'A: 1 V. ');
    const second = visit();
    assert.deepEqual(second.taken(), ['1 V', '3 V'], 'the readings are gone after a reload');
    assert.equal(second.said(), '', 'an old reading is said aloud after a reload');
    assert.deepEqual([0, 1, 2].map(second.tried), [false, false, true], 'the wrong try is gone after a reload');
    assert.equal(second.verdict(), '', 'a wrong try must not show the answer after a reload');
    // The lesson may put its test points and causes in another order later.
    const moved = visit({ probes: options.probes.slice().reverse(), causes: options.causes.slice().reverse() });
    assert.deepEqual(moved.taken(), ['3 V', '1 V']);
    assert.deepEqual([0, 1, 2].map(moved.tried), [true, false, false]);
    second.w.takeReading(1); second.pick(1);
    const third = visit();
    assert(third.html().includes('Solved with 3 readings'));
    assert(third.verdict().includes('Yes.'), 'the answer is gone after a reload');
    third.w.startAgain();
    const fourth = visit();
    assert.deepEqual(fourth.taken(), []);
    assert.equal(fourth.verdict(), '');
    assert(fourth.html().includes('Solved with 3 readings'), 'the badge has to stay after Start again');
    // The text under a wrong answer follows the readings, and after the right one a look at another reading does not count.
    fourth.w.takeReading(0); fourth.pick(0);
    assert(fourth.verdict().includes('are 2 readings that you have not taken yet') && !fourth.verdict().includes('2 V'), fourth.verdict());
    fourth.w.takeReading(1);
    assert(fourth.verdict().includes('is one reading that you have not taken yet') && fourth.verdict().includes('2 V'), 'the text under a wrong answer is out of date');
    fourth.pick(1);
    assert(/One reading is enough.*You took 2 readings\./.test(fourth.verdict()), fourth.verdict());
    assert.equal(fourth.verdict().split('2 V').length, 2, 'a reading of the good order is explained twice');
    fourth.w.takeReading(2);
    assert.deepEqual(fourth.taken(), ['1 V', '2 V', '3 V']);
    // The first published version saved how many readings it took, but not which ones.
    drive.setItem('design:fault:first', JSON.stringify({ solved: true, probesUsed: 2, at: '2026-12-01' }));
    const kept = made(), early = visit({ id: 'first' }, kept);
    assert(early.html().includes('Solved with 2 readings') && kept.textContent === 'Solved with 2 readings', 'an early record lost its count: ' + kept.textContent);
    const fifth = visit();
    assert(fifth.html().includes('Solved with 2 readings') && fifth.verdict().includes('You took 2 readings.'), 'the badge and the text count differently');
    assert.deepEqual(fifth.taken(), ['1 V', '2 V']);
}
// One question name in several lessons. Each lesson keeps its own answer, and an old record still counts.
{
    const old = backend({ 'AD_course_v1.progress': '{"exercises":{"q7":{"attempts":2,"solved":true}}}' });
    const mine = framework(create(() => old));
    assert.equal(mine.getExerciseState('m29l1:q7').solved, true);
    assert.equal(mine.incrementExerciseAttempts('m29l1:q7'), 3);
    assert.equal(mine.getExerciseState('m29l1:q7').solved, true);
    mine.setExerciseSolved('m29l1:ex1');
    assert.equal(mine.getExerciseState('m29l1:ex1').solved, true);
    assert.equal(mine.getExerciseState('m29l2:ex1').solved, false);
    assert.equal(mine.getExerciseState('ex1').solved, false);

    // The widgets have to ask with the lesson in the name, for every kind of question and for both answers.
    const calls = [], box = { value: '5', style: {}, innerHTML: '' };
    const page = vm.createContext({ window: {}, console, document: { getElementById: () => box }, AD: {
        checkAnswerText: typed => ({ ok: typed === '5', msg: 'no' }), getExerciseState: id => { calls.push(id); return { solved: false, attempts: 0 }; },
        setExerciseSolved: id => calls.push(id), incrementExerciseAttempts: id => { calls.push(id); return 1; } } });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/widgets.js'), 'utf8'), page);
    for (const name of ['ExerciseWidget', 'CircuitExerciseWidget']) for (const lesson of [1, 2]) {
        const attributes = { 'data-module': '29', 'data-lesson': String(lesson) };
        const inside = { closest: s => s === '[data-module][data-lesson]' ? { getAttribute: a => attributes[a] } : null,
            querySelector: s => /:checked/.test(s) ? { value: box.pick } : box };
        const Widget = page.window[name], w = Object.assign(Object.create(Widget.prototype), { container: inside, exerciseId: 'ex1', explanation: '', hint: '',
            solution: '', unit: '', expected: 5, tolerance: 0.05, waveformChoices: [{ correct: true }, { correct: false }], choices: [], showSolvedState() {} });
        const press = (type, value, pick) => { calls.length = 0; Object.assign(box, { value, pick }); w.type = type; w.choices = type === 'choice' ? [{ correct: true }, { correct: false }] : []; w.checkAnswer(); return [...calls]; };
        const want = ['m29l' + lesson + ':ex1'];
        const kinds = [['numeric', '5', '0'], ['numeric', '6', '1'], ['choice', '', '0'], ['choice', '', '1'], ...(name === 'CircuitExerciseWidget' ? [['waveform', '', '0'], ['waveform', '', '1']] : [])];
        for (const [type, value, pick] of kinds) assert.deepEqual(press(type, value, pick), want, name + ' ' + type + ' ' + value + pick);
    }
    assert.equal((fs.readFileSync(path.join(__dirname, '../assets/widgets.js'), 'utf8').match(/getExerciseState\(this\.progressKey\(\)\)/g) || []).length, 2);
    // Every lesson says which one it is. Without that the questions fall back to the shared name.
    const lessons = path.join(__dirname, '../lessons');
    for (const module of fs.readdirSync(lessons)) for (const file of fs.readdirSync(path.join(lessons, module))) {
        const head = /class="lesson-content" data-module="(\d+)" data-lesson="(\d+)"/.exec(fs.readFileSync(path.join(lessons, module, file), 'utf8'));
        assert(head && +head[1] === +module.slice(7) && +head[2] === +file.slice(7, -5), module + '/' + file + ' does not name itself');
    }
}
console.log('PASS - legacy/malformed records, blocked storage, scoped deletion and stored-markup injection regressions.');

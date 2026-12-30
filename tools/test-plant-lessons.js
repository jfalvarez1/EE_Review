#!/usr/bin/env node
'use strict';

// Lessons 32-35, 32-36 and 3-18: what happens in a plant between the last wire and the first normal day.
//
//   32-35  the Stop button in every state. The way from 24 V to the input is followed over the drawn parts and wires;
//          the five signals after every group of readings, each with every answer, against a second model of the four errors;
//          the fault bands at each of the 241 currents of the slider; the case with the two doors;
//          the 34 incidents, whose numbers stay hidden until the reader has guessed.
//   32-36  the two contactors after every row of up to five presses, again followed over the drawn parts and wires;
//          without the bridge, Stop can only fail after two welds in one run; the rod with its two contacts.
//   3-18   the sticking valve at each of the 99 settings against a second simulation that is written in another way;
//          the three loops: the curves are read back, and from them the test works out which answers each test allows;
//          the valve that the reader moves by hand, after every row of up to eight presses and after a long one,
//          against a second model. The flow never stops at the target, and the drawing shows what the sentence says.
//   all    the practice questions with the usual wrong answers, the results that stand in the page before a script runs,
//          and the sentences about safety, sources and limits.
//
//   --browser   opens the lessons in a window as small as a phone (390 by 664). After "Next signal", the line of the screen
//          that gives the answer has to be in view, and so do the bars after a guess and the valve with its sentence
//          after each press.
//
// No check here can see whether a sentence about a real plant is true.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const SIGNALS = 'lessons/module-32/lesson-35.html', WELD = 'lessons/module-32/lesson-36.html', VALVE = 'lessons/module-03/lesson-18.html';
const SYMBOLS = read('assets/component-models.js');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>/g)].map(m => m[0]).filter(t => attr(t, 'data-mark') === name);
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0]; };
const texts = svg => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => ({ tag: m[0], words: m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }));
const labelled = (svg, name) => { const all = texts(svg).filter(t => attr(t.tag, 'data-mark') === name); assert.equal(all.length, 1, `${all.length} labels are marked "${name}"`); return all[0].words; };
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const close = (a, b, gap = 1e-6) => Math.abs(a - b) <= gap;
function points(tag) {
    if (/^<line/.test(tag)) return [[num(tag, 'x1'), num(tag, 'y1')], [num(tag, 'x2'), num(tag, 'y2')]];
    const v = (attr(tag, 'd') || attr(tag, 'points')).match(/-?[\d.]+/g).map(Number);
    return Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]);
}

function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], circuits = [], shows = {}, focused = [], scrolled = [];
    new vm.Script(SYMBOLS).runInContext(context);
    applyControlDefaults(html, document);
    // The test document knows no text of the page. Two labs read their first sentence from it.
    for (const m of html.matchAll(/<p class="lab-result"[^>]*id="([^"]+)"[^>]*>([^<]*)</g)) document.getElementById(m[1]).textContent = m[2];
    // It has no layout either. So keep what the script asks for when it moves the page.
    document.getElementById('loop35-signal').parentElement = { style: {}, scrollIntoView: how => scrolled.push(how) };
    // These two are names of the scripts and not of the window.
    context.keepTask = spec => asked.push(spec);
    context.keepCircuit = spec => circuits.push(spec);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); }; { const draw = ComponentModels.diagram; ComponentModels.diagram = spec => { keepCircuit(spec); return draw(spec); }; }', context);
    const { steps, panels } = context.GridArt;
    context.GridArt.steps = (host, list, o) => { shows[host] = list; return steps(host, list, o); };
    context.GridArt.panels = (host, list, o) => { shows[host] = list; return panels(host, list, o); };
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    // The test document invents an element for every id, so look in the page whether it is there.
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { el(id).focus = () => focused.push(id); const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id), preventDefault() {} })); };
    return {
        html, asked, shows, el, focused, scrolled, pressed: id => el(id).getAttribute('aria-pressed') === 'true', lit: id => el(id).getAttribute('data-on') === 'true', circuit: () => circuits[circuits.length - 1], pins: (key, p) => vm.runInContext('ComponentModels', context).draw(key, p).pins,
        press: id => fire(id, 'click'), set: (id, value, type = 'input') => { el(id).value = String(value); fire(id, type); },
        // The sentence in the HTML is there before any script runs, so it has to be the sentence of the starting state.
        starts: id => { const m = new RegExp(`id="${id}"[^>]*>([^<]+)<`).exec(html); assert(m, `no first sentence in #${id}`); assert.equal(el(id).textContent, m[1], `#${id}: the page begins with another sentence`); }
    };
}

// ---------- Following a drawn circuit ----------
const CLOSED = { switch_spst: held => held, pushbutton: held => held, pushbutton_nc: held => !held };
/* Is there a closed way from one point of the drawing to another? Wires and closed contacts lead on, and everything else does not. */
function leads(page, from, to) {
    const spec = page.circuit(), ways = spec.wires.map(w => w.map(p => [...p]));
    for (const p of spec.parts) if (CLOSED[p.key] && CLOSED[p.key](!!p.pressed)) ways.push(Object.values(page.pins(p.key, p)).map(q => [q.x, q.y]));
    const reached = [from];
    for (let i = 0; i < reached.length; i++) for (const way of ways) if (way.some(q => close(q[0], reached[i][0]) && close(q[1], reached[i][1]))) for (const q of way) if (!reached.some(r => close(r[0], q[0]) && close(r[1], q[1]))) reached.push(q);
    return reached.some(r => close(r[0], to[0]) && close(r[1], to[1]));
}
const column = (page, x) => {
    const spec = page.circuit(), here = list => list.filter(p => p.x === x), top = here(spec.blocks).sort((a, b) => b.y - a.y)[0], source = spec.parts.find(p => p.key === 'vcc' && p.x === x);
    const from = source ? Object.values(page.pins('vcc', source)).map(q => [q.x, q.y])[0] : (b => [x, b.y + b.h / 2])(here(spec.blocks).sort((a, b) => a.y - b.y)[0]);
    return { block: top, live: leads(page, from, [x, top.y - top.h / 2]), arrows: here(spec.arrows).length, texts: spec.texts.filter(t => Math.abs(t.x - x) < 60).map(t => t.text) };
};

// ---------- 32-35, the Stop button ----------
function stop(html) {
    const page = open(html), result = () => page.el('stop35-result').textContent;
    page.starts('stop35-result');
    const states = { '': [false, false], p: [true, false], pc: [true, true], c: [false, true] };
    for (const [row, [held, cut]] of Object.entries(states)) {
        page.press('stop35-reset');
        for (const key of row) page.press(key === 'p' ? 'stop35-press' : 'stop35-cut');
        const sides = [...new Set(page.circuit().parts.filter(p => p.key === 'vcc').map(p => p.x))].sort((a, b) => a - b).map(x => ({ x, ...column(page, x), key: page.circuit().parts.find(p => p.x === x && /pushbutton/.test(p.key)).key }));
        assert.deepEqual(sides.map(s => s.key), ['pushbutton', 'pushbutton_nc'], 'the open contact stands on the left and the closed one on the right');
        const stops = sides.map(s => {
            const at = `${s.key}, ${held ? 'pressed' : 'at rest'}, wire ${cut ? 'broken' : 'whole'}`, normallyClosed = s.key === 'pushbutton_nc';
            const current = !cut && (normallyClosed ? !held : held);
            assert.equal(s.live, current, `${at}: the drawn way to the input is ${s.live ? 'closed' : 'open'}`);
            assert.equal(s.block.sub, `reads ${current ? 1 : 0}`, at);
            assert.equal(s.arrows, current ? 1 : 0, `${at}: the arrow of the current`);
            assert.equal(s.texts.includes('broken'), cut, `${at}: the word at the break`);
            const halts = normallyClosed ? !current : current;
            assert(s.texts.includes(halts ? 'motor stops' : 'motor may run') && !s.texts.includes(halts ? 'motor may run' : 'motor stops'), `${at}: the words at the motor`);
            return halts;
        });
        assert.deepEqual(stops, [held && !cut, held || cut], `the two motors after "${row}"`);
        const wanted = { '': /Both motors may run/, p: /Both motors stop/, c: /right motor stops at once\. On the left, nothing shows/, pc: /left motor keeps running\. The right one has already stopped/ }[row];
        assert.match(result(), wanted, `the sentence after "${row}"`);
        assert.deepEqual([page.lit('stop35-press'), page.lit('stop35-cut')], [held, cut], `the lit buttons after "${row}"`);
    }
    page.press('stop35-reset');
    page.starts('stop35-result');
    assert.equal(page.el('stop35-press').textContent, 'Press Stop');
}

// ---------- 32-35, the five signals ----------
/* The second model: true value, current and screen at 0%, 50% and 100%, worked out by hand from the story. */
const READINGS = {
    0: { unit: 'm', name: 'Tank level', error: 'reversed', rows: [[0, 20, 5], [2.5, 12, 2.5], [5, 4, 0]], also: null },
    1: { unit: 'bar', name: 'Pressure A', error: 'channel', rows: [[0, 4, 0], [5, 12, 0], [10, 20, 0]], also: [2, 0, 5, 10] },
    2: { unit: 'bar', name: 'Pressure B', error: 'channel', rows: [[0, 4, 0], [5, 12, 0], [10, 20, 0]], also: [1, 0, 5, 10] },
    3: { unit: 'L/min', name: 'Flow', error: 'range', rows: [[0, 4, 0], [100, 12, 80], [200, 20, 160]], also: null },
    4: { unit: '°C', name: 'Water', error: 'broken', rows: [[0, 0, 0], [25, 0, 0], [50, 0, 0]], also: null }
};
const REST = ['4 m', '0 bar', '0 bar', '0 L/min', '0 °C'], KEYS = ['low', 'mid', 'high'], CLAIMS = ['reversed', 'range', 'channel', 'broken'];
const SPOKEN = { reversed: 'a reversed device', range: 'a wrong range', channel: 'a wrong channel', broken: 'a broken wire' };
/* Can this error, alone, give these readings? */
function possible(claim, i, taken) {
    const { rows, also } = READINGS[i], top = rows[2][0], r = taken.map(k => ({ share: k / 2, truth: rows[k][0], amps: rows[k][1], shown: rows[k][2], elsewhere: also ? also[k + 1] : 0 }));
    const right = x => close(x.amps, 4 + 16 * x.share);
    if (claim === 'broken') return r.every(x => x.amps === 0);
    if (claim === 'reversed') return r.every(x => close(x.amps, 20 - 16 * x.share) && close(x.shown, top - x.truth));
    if (claim === 'channel') return r.every(x => right(x) && (x.share === 0 ? x.shown === 0 : x.elsewhere !== 0));
    // A wrong range multiplies every true value by one factor that is not 1 and not 0.
    return r.every(x => right(x) && (x.share === 0 ? x.shown === 0 : x.shown > 0 && !close(x.shown, x.truth) && !x.elsewhere));
}
function signals(html) {
    const page = open(html), say = () => page.el('loop35-result').textContent, choose = i => page.set('loop35-signal', i, 'change');
    page.starts('loop35-result');
    // The sentence at the start names the level in the tank and on the screen. The drawing has to show the same.
    const begin = /The tank holds (\S+) m of water, and the screen shows (\S+) m\./.exec(say()), first = page.el('loop35-view').innerHTML;
    assert(begin && texts(first).some(t => t.words === `true value ${begin[1]} m`) && labelled(first, 'line 0') === `${begin[2]} m` && Number(begin[1]) + Number(begin[2]) === 5, `the first sentence: "${say()}"`);
    const groups = [[], [0], [1], [2], [0, 1], [0, 2], [1, 2], [2, 0], [0, 1, 2]];
    let judged = 0;
    for (const [i, s] of Object.entries(READINGS)) for (const taken of groups) for (const claim of CLAIMS) {
        page.press('loop35-reset'); choose(i);
        const at = `${s.name} after ${taken.map(k => KEYS[k]).join(', ') || 'no reading'}`;
        for (const k of taken) {
            page.press('loop35-' + KEYS[k]);
            const [truth, amps, shown] = s.rows[k], svg = page.el('loop35-view').innerHTML, said = say();
            assert(said.startsWith(`${s.name}: true value ${truth} ${s.unit}, current ${amps} mA, screen ${shown} ${s.unit}.`), `${at}: "${said}"`);
            assert.equal(labelled(svg, 'amps'), `current ${amps} mA`, at);
            const screen = REST.map((_, j) => labelled(svg, 'line ' + j)), wanted = [...REST];
            wanted[i] = `${shown} ${s.unit}`;
            if (s.also) wanted[s.also[0]] = `${s.also[k + 1]} bar`;
            assert.deepEqual(screen, wanted, `${at}: the screen`);
            assert.equal(/ on the screen changed to /.test(said), !!(s.also && s.also[k + 1]), `${at}: the other line of the screen`);
            const yellow = REST.map((_, j) => j).filter(j => attr(texts(svg).find(t => attr(t.tag, 'data-mark') === 'line ' + j).tag, 'fill') === '#fbbf24');
            assert.deepEqual(yellow, s.also && s.also[k + 1] ? [s.also[0]] : [], `${at}: the yellow line of the screen`);
        }
        const cells = [...page.el('loop35-table').innerHTML.matchAll(/<td>([^<]*)<\/td>/g)].map(m => m[1]);
        assert.deepEqual(cells, s.rows.flatMap(([truth, amps, shown], k) => [`${truth} ${s.unit}`, ...(taken.includes(k) ? [`${amps} mA`, `${shown} ${s.unit}`] : ['?', '?'])]), `${at}: the table`);
        page.press('loop35-' + claim);
        const said = say(), left = CLAIMS.filter(c => possible(c, i, taken)), normal = taken.every(k => close(s.rows[k][1], 4 + 8 * k) && s.rows[k][2] === s.rows[k][0]);
        const about = `${at}, answer "${claim}": "${said}"`;
        judged++;
        if (!taken.length) assert.match(said, /Without a reading, this is a guess/, about);
        else if (!left.includes(claim)) {
            // The reason has to name a reading that the reader took and that this error cannot give.
            assert.doesNotMatch(said, /^Found|^Your readings fit/, about);
            const named = taken.filter(k => new RegExp(`At ${s.rows[k][0]} ${s.unit}[, ]`).test(said) || said.includes(`stayed at ${s.rows[k][2]} ${s.unit}`));
            assert(named.some(k => !possible(claim, i, [k])), `${about} names no reading that speaks against it`);
            const amps = [...said.matchAll(/([\d.]+) mA/g)].map(m => Number(m[1])), k = named.find(n => !possible(claim, i, [n])), would = { reversed: 20 - 8 * k, range: 4 + 8 * k, channel: 4 + 8 * k, broken: 0 }[claim];
            for (const v of amps) assert([s.rows[k][1], would].includes(v), `${about}: where do ${v} mA come from?`);
        }
        else if (left.length > 1) {
            assert.match(said, /^Your readings fit .*Take another reading\.$/, about);
            for (const c of CLAIMS) assert.equal(said.includes(SPOKEN[c]), left.includes(c), `${about}: ${SPOKEN[c]}`);
        }
        else if (normal) assert.match(said, /^Every reading so far is right/, about);
        else {
            assert.match(said, /^Found\. .*You have found 1 of 4 errors\.$/, about);
            assert.equal(claim, s.error, about);
            page.press('loop35-' + CLAIMS.find(c => c !== claim));
            assert(say().includes(`already found. It was ${SPOKEN[claim]}`), `${at}: a second answer`);
        }
    }
    assert.equal(judged, 5 * groups.length * 4);
    // All four errors one after the other, and what the drawing shows after each.
    page.press('loop35-reset');
    const over = () => texts(page.el('loop35-view').innerHTML).map(t => t.words).filter(w => /^devices/.test(w)).join();
    const find = (i, claim, ...keys) => { choose(i); keys.forEach(k => page.press('loop35-' + k)); page.press('loop35-' + claim); return say(); };
    assert.match(find(0, 'reversed', 'high'), /found 1 of 4/);
    assert.match(find(3, 'range', 'high'), /20 mA at 200 L\/min.*20 mA stands for 160 L\/min.*20% too low.*found 2 of 4/);
    assert(close(160 / 200, 1 - 0.2));
    assert(page.el('loop35-view').innerHTML.includes('20 mA = 160'), 'the wrong range is not written at the program');
    const before = marked(page.el('loop35-view').innerHTML, 'to channel').filter(t => !close(...points(t).map(p => p[0]))).length;
    assert.equal(over(), 'devices, drawn as planned', 'no error in the wires is found yet');
    assert.match(find(1, 'channel', 'high'), /found 3 of 4/);
    assert.equal(over(), 'devices, errors in yellow', 'two wires cross now');
    const crossed = marked(page.el('loop35-view').innerHTML, 'to channel').map(points).filter(([a, b]) => !close(a[0], b[0])).sort((p, q) => p[0][0] - q[0][0]);
    assert.equal(before, 0, 'the wires cross before the error is found');
    assert(crossed.length === 2 && close(crossed[0][0][0], crossed[1][1][0]) && close(crossed[1][0][0], crossed[0][1][0]), 'the two wires do not change places');
    assert.equal(page.el('loop35-next').hidden, false, 'one error is still open');
    // Pressure A and pressure B share one error, and the tank and the flow are done. So the water is next, and after it nothing.
    page.press('loop35-next');
    assert.deepEqual([page.el('loop35-signal').value, say()], ['4', 'Water: set a true value.'], 'the button "Next signal"');
    assert.equal(page.focused[page.focused.length - 1], 'loop35-signal', 'the list does not get the focus');
    assert.deepEqual(page.scrolled.map(how => how.block), ['start'], 'the page does not move the list to the top');
    assert.match(find(4, 'broken', 'mid'), /You have found all four errors\.$/);
    assert.equal(page.el('loop35-next').hidden, true, 'there is no next signal after the last error');
    assert.equal(marked(page.el('loop35-view').innerHTML, 'break').length, 1, 'the broken wire is not drawn');
    // The true value is also drawn. It has to be twice as much at 100% as at 50%.
    const size = { 0: ['water', t => num(t, 'height')], 4: ['column', t => num(t, 'y')] };
    for (const [i, [name, get]] of Object.entries(size)) {
        choose(i);
        const v = KEYS.map(k => { page.press('loop35-' + k); return get(one(page.el('loop35-view').innerHTML, name)); });
        assert(close(v[1] - v[0], v[2] - v[1]) && !close(v[0], v[2], 20), `${READINGS[i].name}: the drawn values are ${v.join(', ')}`);
    }
    page.press('loop35-reset');
    page.starts('loop35-result');
    assert.equal(marked(page.el('loop35-view').innerHTML, 'break').length, 0, 'the reset keeps the found errors');
    page.press('loop35-next');
    assert.equal(page.el('loop35-signal').value, '1', 'after the first signal comes the second one');
    // The three steps in their order. The sentence stands right below the drawing and above the last buttons, so a phone shows it after a tap on any button. The table comes last.
    const order = ['1. Choose a signal.', '2. Set the true value.', 'id="loop35-view"', 'id="loop35-result"', '3. What is wrong with this signal?', 'id="loop35-reversed"', 'id="loop35-next"', 'id="loop35-table"'].map(k => html.indexOf(k));
    assert(order.every((v, i) => v > (order[i - 1] || 0)), `the order of the lab: ${order.join(', ')}`);
}

// ---------- 32-35, the fault bands ----------
function bands(html) {
    const page = open(html), slider = /<input[^>]*id="band35-amps"[^>]*>/.exec(html)[0], [min, max, step] = ['min', 'max', 'step'].map(k => num(slider, k));
    page.starts('band35-result');
    assert.deepEqual([min, max, step], [0, 24, 0.1], 'the slider');
    const agree = [];
    for (let n = 0; n <= 240; n++) {
        const amps = String(n / 10), at = `${amps} mA`;
        page.set('band35-amps', amps);
        const svg = page.el('band35-view').innerHTML, said = page.el('band35-result').textContent, low = labelled(svg, 'first program'), high = labelled(svg, 'second program');
        // In tenths of a milliampere, 40 to 200 are 0 to 50 °C, so one tenth is 0.3125 °C.
        const degrees = v => `${String(Math.round(v * 10 + (v < 0 ? -1e-9 : 1e-9)) / 10).replace('-', '−')} °C`, value = (n - 40) * 0.3125, kind = n <= 36 || n >= 210 ? 'fault' : n >= 38 && n <= 205 ? 'value' : 'unclear';
        assert.equal(low, degrees(n < 40 ? 0 : n > 200 ? 50 : value), `${at}: the first program`);
        assert.equal(high, kind === 'value' ? degrees(value) : kind, `${at}: the second program`);
        assert(said.startsWith(`${at}: the first program shows ${low}. The second one ${kind === 'value' ? 'shows ' + high : kind === 'fault' ? 'reports a fault' : 'shows neither a value nor a fault, because NE 43 gives this current no meaning'}.`), `${at}: "${said}"`);
        if (low === high) agree.push(n);
        // The arrow stands in the band that the words name.
        const x = points(one(svg, 'current'))[0][0], [a, b, c] = ['fault low', 'values', 'fault high'].map(k => one(svg, k)), inside = t => x >= num(t, 'x') - 1e-6 && x <= num(t, 'x') + num(t, 'width') + 1e-6;
        assert.deepEqual([inside(a) || inside(c), inside(b)], [kind === 'fault', kind === 'value'], `${at}: the arrow stands in another band`);
    }
    assert.equal(agree[0], 40, 'the lowest current at which both programs agree');
    // The two buttons go through the same 241 currents and stop at both ends.
    page.press('band35-reset'); page.press('band35-less');
    assert.equal(Number(page.el('band35-amps').value), 0, 'below 0 mA');
    for (let n = 1; n <= 241; n++) { page.press('band35-more'); assert.equal(Number(page.el('band35-amps').value), Math.min(n, 240) / 10); assert(page.el('band35-result').textContent.startsWith(`${Math.min(n, 240) / 10} mA: `)); }
    page.press('band35-less');
    assert.equal(page.el('band35-amps').value, '23.9');
    assert.match(plain(html), /Check your answer It is 4 mA\./);
    assert.match(plain(html), /limits of NE 43, 3\.6 and 21 mA for a fault, 3\.8 and 20\.5 mA for a value/);
}

// ---------- 32-35, the case and the incidents ----------
function story(html) {
    const page = open(html), pictures = page.shows['case35-steps'], doors = ['outer door', 'inner door'];
    // HSG238, page 28: the fault in the keys was there from the beginning, and the commissioning missed it twice.
    // The door program came only with the changes. It never worked, so it cannot be green in the first two pictures.
    const PLAN = [['open', 'closed', 'hidden fault', 'not there yet', 'works'], ['open', 'open', 'still faulty', 'not there yet', 'works'], ['closed', 'closed', 'still faulty', 'has an error', 'works'], ['closed', 'closed', 'still faulty', 'has an error', 'switched off'], ['open', 'open', 'still faulty', 'has an error', 'switched off']];
    const LAMPS = { 'not there yet': '#9fb0c0', works: '#34d399', 'hidden fault': '#fbbf24', 'still faulty': '#fbbf24', 'has an error': '#fb7185', 'switched off': '#fb7185' };
    assert.equal(pictures.length, PLAN.length);
    pictures.forEach(({ svg, title }, i) => {
        const [outer, inner, ...states] = PLAN[i], seen = doors.map(d => ['open', 'closed'].filter(s => marked(svg, `${d} ${s}`).length).join());
        assert.deepEqual(seen, [outer, inner], `picture ${i + 1}: the doors`);
        const words = texts(svg).map(t => t.words).filter(w => w in LAMPS);
        assert.deepEqual(words, states, `picture ${i + 1}: the three protections`);
        assert.deepEqual(marked(svg, 'protection').map(t => attr(t, 'fill')), states.map(s => LAMPS[s]), `picture ${i + 1}: the colors of the three protections`);
        assert.equal(marked(svg, 'container').length, i === 4 ? 1 : 0, `picture ${i + 1} (${title}): the container`);
    });
    assert.match(pictures[0].text, /the keys can be taken out when they should be locked in\. The commissioning does not find this design fault\.$/);
    assert.match(pictures[0].text, /The PLC adds a crane link\. It ties the position of the crane to the inner door, and it should keep containers out while both doors are open\./, 'picture 1: the guide does not say what the link does with one open door');
    pictures.slice(0, 2).forEach(({ text }, i) => assert.doesNotMatch(text, /door program/, `picture ${i + 1} speaks of a program that is not there yet`));
    assert.match(pictures[2].text, /^The PLC also gets a door program\. Like the crane link, it should keep containers out while both doors are open\. The change is not tested,/);
    assert.match(pictures[1].text, /commissioned again, and the old fault is missed a second time\.$/);
    assert.match(plain(html), /34 incidents are too few/);
}
/* Table 2 of HSG238. The reader guesses first, so nothing on the page may give the numbers away before that. */
function incidents(html) {
    const page = open(html), GROUPS = [['spec', 'Specification', 15], ['design', 'Design', 5], ['install', 'Installation and commissioning', 2], ['run', 'Operation and maintenance', 5], ['later', 'Later changes', 7]];
    const view = () => page.el('cause35-view').innerHTML, said = () => page.el('cause35-result').textContent, counts = svg => texts(svg).filter(t => attr(t.tag, 'data-mark') === 'count').map(t => Number(t.words));
    const hidden = when => {
        page.starts('cause35-result');
        assert.equal(marked(view(), 'incidents').length + counts(view()).length + (/\d/.test(texts(view()).map(t => t.words).join()) ? 1 : 0), 0, `${when}: a number is shown before the guess`);
        assert.deepEqual(texts(view()).map(t => t.words), GROUPS.flatMap(g => [g[1], '?']), `${when}: the five groups`);
        assert(GROUPS.every(([key]) => !page.pressed('cause35-' + key)), `${when}: a button is lit`);
    };
    hidden('at the start');
    assert.doesNotMatch(plain(html), /wrong or incomplete specification|(?:15|7) of the 34/, 'the text gives the answer away');
    assert.equal(GROUPS.reduce((sum, g) => sum + g[2], 0), 34);
    for (const [key, name, n] of GROUPS) {
        page.press('cause35-' + key);
        const svg = view(), bars = marked(svg, 'incidents'), at = `after the guess "${name}"`;
        assert.deepEqual(counts(svg), GROUPS.map(g => g[2]), `${at}: the numbers of table 2`);
        bars.forEach((t, i) => assert(close(num(t, 'width') / GROUPS[i][2], num(bars[0], 'width') / 15), `${at}: bar ${i + 1} has another scale`));
        assert.deepEqual(bars.map(t => attr(t, 'fill') === '#fbbf24'), GROUPS.map(g => ['install', 'later'].includes(g[0])), `${at}: the yellow bars`);
        const row = word => num(texts(svg).find(t => t.words === word).tag, 'y');
        assert.equal(row('your guess'), row(name), `${at}: the words "your guess" stand at another group`);
        assert.deepEqual(GROUPS.filter(g => page.pressed('cause35-' + g[0])).map(g => g[0]), [key], `${at}: the lit button`);
        assert(said().startsWith(key === 'spec' ? 'Right. 15 of the 34 had a wrong or incomplete specification.' : `${n} of the 34 began `) && /15/.test(said()) && /A signal check cannot find that\.$/.test(said()), `${at}: "${said()}"`);
    }
    page.press('cause35-reset');
    hidden('after the reset');
}

// ---------- 32-36, the two contactors ----------
function contactors(html) {
    const page = open(html), KEY = { s: 'start', x: 'stop', 1: 'k1', 2: 'k2', w: 'bridge' }, result = () => page.el('weld36-result').textContent;
    page.starts('weld36-result');
    let rows = 0;
    const check = row => {
        page.press('weld36-reset');
        // The second model keeps a list of facts and never looks at the page.
        let coils = false, bridged = false, runs = 0;
        const welds = {};
        let refused = false;
        for (const key of row) {
            refused = false;
            if (key === 'w') bridged = !bridged;
            if (key === 's' && !coils) { if (!bridged && Object.keys(welds).length) refused = true; else { coils = true; runs++; } }
            if (key === 'x') coils = false;
            if ((key === '1' || key === '2') && coils && !(key in welds)) welds[key] = runs;
            page.press('weld36-' + KEY[key]);
        }
        const at = `after ${[...row].map(k => KEY[k]).join(', ') || 'nothing'}`, said = result(), stuck = ['1', '2'].map(k => k in welds), last = row[row.length - 1];
        const spec = page.circuit(), xs = [...new Set(spec.parts.filter(p => p.key === 'switch_spst').map(p => p.x))].sort((a, b) => a - b), [motor, relay] = xs.map(x => column(page, x));
        const running = coils || (stuck[0] && stuck[1]), back = !coils && !stuck[0] && !stuck[1];
        assert.equal(motor.live, running, `${at}: the way from the supply to the motor`);
        assert.equal(relay.live, back || bridged, `${at}: the way of the feedback`);
        assert.equal(spec.arrows.filter(a => a.x > 245).length, bridged ? 1 : 0, `${at}: the arrow at the bridge`);
        assert.equal(spec.texts.some(t => t.text === 'bridge'), bridged, `${at}: the word at the bridge`);
        const spoken = /feedback (?:reads|at) (\d)/.exec(said);
        if (spoken) assert.equal(Number(spoken[1]), back || bridged ? 1 : 0, `${at}: "${said}"`);
        assert.deepEqual([page.lit('weld36-k1'), page.lit('weld36-k2'), page.lit('weld36-bridge')], [...stuck, bridged], `${at}: the lit buttons`);
        assert.deepEqual([motor.block.label, motor.block.sub, motor.arrows], ['motor', running ? 'runs' : 'stands still', running ? 1 : 0], at);
        assert.deepEqual([relay.block.label, relay.block.sub, relay.arrows], ['safety relay', bridged ? 'feedback bridged' : `feedback ${back ? 1 : 0}`, back ? 1 : 0], at);
        for (const i of [0, 1]) {
            const pair = xs.map(x => spec.parts.filter(p => p.key === 'switch_spst' && p.x === x).sort((a, b) => a.y - b.y)[i]);
            assert.equal(!!pair[0].pressed, coils || stuck[i], `${at}: the main contact of K${i + 1}`);
            assert.notEqual(!!pair[0].pressed, !!pair[1].pressed, `${at}: both contacts of K${i + 1} are ${pair[0].pressed ? 'closed' : 'open'}`);
            assert.equal(pair[0].y, pair[1].y);
            assert.equal(spec.texts.filter(t => t.text === 'welded' && Math.abs(t.y - pair[0].y) < 20).length, stuck[i] ? 1 : 0, `${at}: the word "welded" at K${i + 1}`);
        }
        assert.equal(spec.texts.filter(t => t.text === (coils ? 'coil on' : 'coil off')).length, 2, `${at}: the coils`);
        assert.equal(/^Start is refused/.test(said), refused, `${at}: "${said}"`);
        if (refused) for (const i of [0, 1]) assert.equal(said.includes(`K${i + 1}`), stuck[i], `${at}: "${said}"`);
        if (last === 'x') {
            assert.equal(/motor keeps running/.test(said), running, `${at}: "${said}"`);
            assert.equal(/feedback reads 0/.test(said) && !running, /opens, and the motor stops/.test(said) && !bridged, `${at}: "${said}"`);
        }
        if (last === 's' && !refused && /^The motor starts/.test(said)) assert.equal(said.includes('already stuck'), true, at);
        // The sentence of the lesson: without the bridge, only two welds in one run defeat Stop.
        if (!row.includes('w') && running && !coils) assert.equal(welds[1], welds[2], `${at}: Stop failed although a check came in between`);
        assert.equal(page.el('weld36-bridge').textContent, bridged ? 'Remove the bridge' : 'Bridge the feedback', at);
        rows++;
    };
    const grow = (row, left) => { check(row); if (left) for (const key of Object.keys(KEY)) grow(row + key, left - 1); };
    grow('', 5);
    assert.equal(rows, 3906);
    // The two rows of presses that the lesson asks for.
    const go = row => { page.press('weld36-reset'); for (const k of row) page.press('weld36-' + KEY[k]); return result(); };
    assert.match(go('s1xs'), /^Start is refused\. The linked contact of K1 is open/);
    assert.match(go('ws1xs'), /already stuck, and nobody noticed/);
    assert.match(go('ws1xs2x'), /The motor keeps running\.$/);
    page.press('weld36-reset');
    page.starts('weld36-result');
}
function rod(html) {
    const pictures = open(html).shows['linked36-steps'], PLAN = [[false, true, 1], [true, false, 1], [true, false, 1], [true, true, 0]], gaps = [];
    assert.equal(pictures.length, 4);
    pictures.forEach(({ svg }, i) => {
        const bar = n => points(one(svg, n))[0][1], half = num(one(svg, 'main bar'), 'stroke-width') / 2, pads = [...svg.matchAll(/<rect\b[^>]*>/g)].map(m => m[0]).filter(t => num(t, 'width') === 16).map(t => num(t, 'y'));
        const [upper, lower] = [Math.min(...pads), Math.max(...pads) + 6], main = bar('main bar') + half >= upper, small = bar('small bar') - half <= lower, [wantMain, wantSmall, linked] = PLAN[i];
        assert.deepEqual([main, small], [wantMain, wantSmall], `picture ${i + 1}: the bars touch the wrong contacts`);
        assert.deepEqual(['main contact', 'small contact'].map(n => { const t = texts(svg).map(x => x.words); return t[t.indexOf(n) + 1]; }), [main, small].map(v => v ? 'closed' : 'open'), `picture ${i + 1}: the words at the contacts`);
        assert.equal(marked(svg, 'own rod').length, linked ? 0 : 1, `picture ${i + 1}: the link`);
        assert.equal(marked(svg, 'weld').length, i > 1 ? 2 : 0, `picture ${i + 1}: the welds`);
        assert.equal(texts(svg).some(t => t.words === 'coil on'), i === 1, `picture ${i + 1}: the coil`);
        gaps.push(bar('small bar') - bar('main bar'));
        // One rod carries both bars, so it has to reach both.
        const [top, foot] = points(one(svg, 'rod')).map(p => p[1]);
        assert.equal(top < bar('main bar') && foot > bar('small bar'), !!linked, `picture ${i + 1}: the rod`);
    });
    assert(close(gaps[0], gaps[1]) && close(gaps[1], gaps[2]) && !close(gaps[2], gaps[3]), `on one rod the two bars keep their distance: ${gaps.join(', ')}`);
}

// ---------- 3-18 ----------
/* The two panels of a chart as rows of [time, value]. The scales are read from the frames and from the numbers beside them. */
function curves(svg, end) {
    const frames = [...svg.matchAll(/<rect\b[^>]*>/g)].map(m => m[0]).filter(t => num(t, 'width') > 200), out = {};
    assert.equal(frames.length, 2, 'a chart has two panels');
    const numbers = frames.map(f => texts(svg).filter(t => /^\d+$/.test(t.words) && num(t.tag, 'x') < num(f, 'x') && num(t.tag, 'y') > num(f, 'y') - 2 && num(t.tag, 'y') < num(f, 'y') + num(f, 'height') + 8).map(t => Number(t.words)));
    for (const [name, panel] of [['flow', 0], ['command', 1], ['stem', 1]]) {
        const all = marked(svg, name);
        if (!all.length) continue;
        assert.equal(all.length, 1, name);
        const f = frames[panel], [x, y, w, h] = ['x', 'y', 'width', 'height'].map(k => num(f, k)), low = Math.min(...numbers[panel]), high = Math.max(...numbers[panel]);
        out[name] = points(all[0]).map(([px, py]) => {
            assert(px >= x - 0.1 && px <= x + w + 0.1 && py >= y - 0.1 && py <= y + h + 0.1, `the curve "${name}" leaves its axes`);
            return [(px - x) / w * end, high - (py - y) / h * (high - low)];
        });
    }
    out.scale = JSON.stringify(numbers);
    return out;
}
/* Height of a swing and its time, from the moments of the highest points. */
function measure(rows, a, b) {
    const part = rows.filter(r => r[0] >= a && r[0] <= b), v = part.map(r => r[1]), low = Math.min(...v), high = Math.max(...v), falls = [];
    for (let i = 1; i < part.length; i++) if (v[i - 1] >= (low + high) / 2 && v[i] < (low + high) / 2) falls.push(part[i][0]);
    return { height: high - low, time: falls.length > 1 ? (falls[falls.length - 1] - falls[0]) / (falls.length - 1) : 0 };
}
/* The second simulation. It works with deviations from the target, takes ten steps where the page takes one, and keeps the delay in a list of moments. */
function second(stick, gain) {
    const dt = 0.02, moves = [];
    let flow = -(stick / 2 || 1.5), stem = flow, integral = flow + gain * flow, seen = stem;
    const rows = [];
    for (let i = 0; i * dt <= 300; i++) {
        const t = i * dt;
        integral -= gain * flow / 4 * dt;
        const command = integral - gain * flow;
        if (Math.abs(command - stem) >= stick) { stem = command; moves.push([t + 2, stem]); }
        while (moves.length && moves[0][0] <= t) seen = moves.shift()[1];
        flow += (seen - flow) * dt / 4;
        if (i % 10 === 0) rows.push([t, flow]);
    }
    return rows;
}
/* The valve that the reader moves. The second model counts in half percents: the stem waits until the command is six of them away.
   The air is under the disc and the spring above it. A higher command needs more air, so the air pushes up. On the way down the spring pushes. */
function drive(html) {
    const page = open(html), said = () => page.el('stem18-result').textContent, discs = {}, levels = new Set(), HALF = v => String(v / 2);
    const [low, high] = /LOW = (\d+), HIGH = (\d+)/.exec(html).slice(1).map(Number);
    assert.deepEqual([low, high], [47, 53], 'the scale');
    let rows = 0;
    const check = row => {
        page.press('stem18-reset');
        let command = 97, stem = 97, passes = 0, from = 97, wanted = 'Stem and command are both at 48.5%. The flow is 1.5 L/min too low.';
        for (const key of row) {
            page.press(key === '+' ? 'stem18-more' : 'stem18-less');
            const next = command + (key === '+' ? 1 : -1); from = stem;
            if (next < 94 || next > 106) { wanted = `The scale of this lab ends at ${HALF(command)}%. The flow is still too ${stem > 100 ? 'high' : 'low'}.`; continue; }
            command = next;
            const gap = command - stem;
            if (Math.abs(gap) === 6) {
                stem = command; passes++;
                assert((from - 100) * (stem - 100) < 0, 'the second model has not passed the target');
                wanted = (gap > 0 ? 'At a difference of 3%, the air wins. A moving stem rubs less than one at rest, so it goes all the way to 51.5%. Now the flow is too high.' : 'At a difference of 3%, the spring wins. The stem goes all the way down to 48.5%. Now the flow is too low.') + (passes === 1 ? '' : passes === 2 ? ' You have passed 50 L/min twice.' : ` You have passed 50 L/min ${passes} times.`);
            } else wanted = !gap ? `The command is back at ${HALF(command)}%, where the stem is. The air and the spring are in balance.` : `The command is at ${HALF(command)}%, ${HALF(Math.abs(gap))}% ${gap > 0 ? 'above' : 'below'} the stem. The ${gap > 0 ? 'air pushes the stem up' : 'spring pushes the stem down'}, but the packing holds it. The flow has not changed.`;
        }
        const at = `after "${row}"`, svg = page.el('stem18-view').innerHTML, words = texts(svg).map(t => t.words), jump = stem - from, pushes = [null, 'air pushes', 'spring pushes'].at(Math.sign(jump || command - stem));
        assert.equal(said(), wanted, at);
        // The arrows at the scale are read from their places and not from their labels.
        const [[, top], [, foot]] = points(one(svg, 'scale')), level = name => high - (points(one(svg, name))[0][1] - top) / (foot - top) * (high - low);
        assert(close(level('stem at'), stem / 2, 0.01) && close(level('command at'), command / 2, 0.01) && close(level('target line'), 50, 0.01), `${at}: the arrows stand at ${level('stem at').toFixed(2)} and ${level('command at').toFixed(2)}`);
        assert.equal(labelled(svg, 'flow value'), `flow ${HALF(stem)} L/min`, at);
        const dashed = marked(svg, 'jump').map(t => points(t).map(p => p[1]));
        assert.equal(dashed.length, jump ? 1 : 0, `${at}: the dashed arrow of the jump`);
        for (const [a, b] of dashed) assert(close(high - (a - top) / (foot - top) * (high - low), from / 2, 0.01) && close(high - (b - top) / (foot - top) * (high - low), stem / 2, 0.3), `${at}: the dashed arrow does not go from the old place to the new one`);
        const holds = !jump && command !== stem;
        assert(marked(svg, 'packing').length === 2 && marked(svg, 'packing').every(t => (attr(t, 'stroke') === '#fbbf24') === holds), `${at}: the packing ${holds ? 'holds the stem and is not yellow' : 'is yellow and holds nothing'}`);
        const disc = points(one(svg, 'disc'))[0][1], air = one(svg, 'air'), spring = points(one(svg, 'spring')).map(p => p[1]), rod = points(one(svg, 'stem')).map(p => p[1]);
        assert(close(num(air, 'y'), disc) && num(air, 'height') > 20, `${at}: the air is not below the disc`);
        assert(Math.max(...spring) <= disc && Math.min(...spring) < disc - 30, `${at}: the spring is not above the disc`);
        // Too long or too short a way of the stem would push the disc out of its housing.
        assert(disc > 20 && disc < 90, `${at}: the disc stands at ${disc}`);
        assert(close(rod[0], disc) && rod[1] > disc, `${at}: the stem does not hang on the disc`);
        for (const name of ['air pushes', 'spring pushes']) {
            const arrows = marked(svg, name).map(t => points(t).map(p => p[1]));
            assert.equal(arrows.length, name === pushes ? 2 : 0, `${at}: ${name}`);
            for (const [from, to] of arrows) assert(name === 'air pushes' ? from > to && to > disc : from < to && to < disc, `${at}: the arrow of "${name}" points the wrong way`);
        }
        for (const need of ['stem', 'command', 'spring', 'disc', 'air', 'packing', 'green: target 50%', `${HALF(stem)}%`, `${HALF(command)}%`]) assert(words.includes(need), `${at}: the word "${need}" is missing`);
        discs[stem] = discs[stem] || disc; levels.add(HALF(stem));
        assert.equal(disc, discs[stem], `${at}: the disc stands at another place than before`);
        rows++;
    };
    const grow = (row, left) => { check(row); if (left) for (const key of '+-') grow(row + key, left - 1); };
    grow('', 8);
    // Up and down through the whole scale, further than any row of eight presses.
    const long = '+'.repeat(11) + '-'.repeat(14) + '+'.repeat(13) + '-+'.repeat(3) + '-'.repeat(9);
    for (let n = 9; n <= long.length; n++) check(long.slice(0, n));
    assert.equal(rows, 511 + long.length - 8);
    assert.deepEqual([...levels].sort(), ['48.5', '51.5'], 'the stem rests at other places than the answer says');
    assert(discs[103] < discs[97] - 10, `the disc stands at ${discs[97]} and ${discs[103]}`);
    assert.match(plain(html), /Is there a way to stop at 50 L\/min\? No\. The stem rests at 48\.5% or at 51\.5%, and no command in this lab stops it in between\./);
    page.press('stem18-reset');
    page.starts('stem18-result');
    assert.match(plain(html), /presses on a wide disc from below and lifts the stem against a spring\. With less air, the spring pushes the stem down again\./);
    // The question about the integral part comes before the figure that answers it.
    assert(html.indexOf('What does the integral part of the controller do?') < html.indexOf('id="stem18-view"'), 'the figure answers the question above it');
}
/* A loose valve with a gap of `gap` percent, first at the upper end of the gap. Three steps of 1% up and one back. */
function play(html) {
    const back = gap => {
        let command = 50, stem = 50; const at = [];
        for (const step of [1, 1, 1, -1]) { command += step; stem = Math.max(command - gap / 2, Math.min(command + gap / 2, stem)); at.push(stem); }
        return { up: at[2] - at[1], back: at[2] - at[3] };
    };
    assert.deepEqual([0.5, 1, 1.5].map(gap => back(gap).up), [1, 1, 1], 'the stem does not follow the steps up');
    assert(back(0.5).back > 0 && back(0.5).back < 1 && back(1).back === 0 && back(1.5).back === 0, 'the step back');
    assert.match(plain(html), /It follows the steps up once the gap is closed\. After a step back, it returns only part of the way\. If the gap is larger than the step, it does not move at all\./);
}
function sticking(html) {
    const page = open(html), said = () => page.el('stick18-result').textContent, seen = {};
    page.starts('stick18-result');
    let scale = null;
    for (let n = 0; n <= 10; n++) for (let g = 2; g <= 10; g++) {
        const stick = n / 2, gain = g / 10, at = `stickiness ${stick}%, gain ${gain}`;
        page.set('stick18-stick', stick); page.set('stick18-gain', gain);
        const c = curves(page.el('stick18-view').innerHTML, 300), want = measure(second(stick, gain), 60, 300), m = /swings by ([\d.]+) L\/min and repeats every (\d+) s/.exec(said());
        scale = scale || c.scale;
        assert.equal(c.scale, scale, `${at}: the scale of the chart changed`);
        if (!n) { assert.match(said(), /reaches the target and stays there/, at); assert(want.height < 0.1 && measure(c.flow, 60, 300).height < 0.1, at); continue; }
        assert(m, `${at}: "${said()}"`);
        const [height, time] = [Number(m[1]), Number(m[2])], drawn = measure(c.flow, 60, 300);
        assert(Math.abs(height - want.height) < 0.12 && Math.abs(time - want.time) < 1, `${at}: ${height} L/min and ${time} s, and the second simulation gives ${want.height.toFixed(2)} and ${want.time.toFixed(1)}`);
        assert(Math.abs(height - drawn.height) < 0.12 && Math.abs(time - drawn.time) < 1.2, `${at}: the curve shows ${drawn.height.toFixed(2)} L/min and ${drawn.time.toFixed(1)} s`);
        // The height of the swing is the height of the jump, and at a high gain a little less.
        assert(height <= stick + 0.05 && height >= 0.9 * stick, `${at}: a swing of ${height}`);
        const stem = measure(c.stem, 60, 300).height;
        assert(Math.abs(stem - stick) < 0.35, `${at}: the stem jumps by ${stem.toFixed(2)}`);
        (seen[gain] = seen[gain] || []).push(time);
        if (stick === 3) seen['3 ' + gain] = [height, time];
    }
    for (let g = 2; g <= 10; g++) assert(Math.max(...seen[g / 10]) - Math.min(...seen[g / 10]) <= 1, `gain ${g / 10}: the stickiness changes the time of the swing: ${seen[g / 10].join(', ')}`);
    for (let g = 3; g <= 10; g++) assert(seen[g / 10][0] < seen[(g - 1) / 10][0], `gain ${g / 10} does not bring the jumps closer together`);
    assert.deepEqual([seen['3 0.4'], seen['3 0.2']], [[3, 48], [3, 88]], 'the two settings of the task');
    assert.match(plain(html), /The height stays at 3 L\/min\. The time grows from 48 s to 88 s\./);
    page.press('stick18-reset');
    page.starts('stick18-result');
}
function causes(html) {
    const page = open(html), said = () => page.el('cause18-result').textContent, TESTS = ['half', 'manual', 'steps'], ANSWERS = ['gain', 'valve', 'outside'];
    page.starts('cause18-result');
    /* What a test shows, read from the curves alone. The test begins at 180 s. */
    const look = test => {
        const c = curves(page.el('cause18-view').innerHTML, 480), before = measure(c.flow, 0, 180), after = measure(c.flow, 300, 480), mark = marked(page.el('cause18-view').innerHTML, 'test');
        assert(mark.length === 2 && mark.every(t => close(points(t)[0][0], 40 + 288 * 180 / 480, 0.1)), 'the line at the beginning of the test');
        if (test === 'half') { assert(close(measure(c.command, 0, 180).height > 0.5, true)); return after.height < 0.2 ? 'stops' : after.time > 1.5 * before.time ? 'slower' : close(after.time, before.time, 1) ? 'goes on' : '?'; }
        const held = c.command.filter(r => r[0] > 181);
        if (test === 'manual') { assert(held.every(r => close(r[1], held[0][1], 0.02)), 'in manual the command moves'); return after.height < 0.2 ? 'stops' : close(after.time, before.time, 1) ? 'goes on' : '?'; }
        // In each full minute: how much moves in its last 30 s, and what the flow gained since the minute before.
        const minutes = [180, 240, 300, 360, 420].map(t => { const v = c.flow.filter(r => r[0] > t + 30 && r[0] < t + 59).map(r => r[1]); return { ripple: Math.max(...v) - Math.min(...v), end: v[v.length - 1] }; }), gained = minutes.slice(1).map((m, i) => m.end - minutes[i].end);
        const command = [200, 260, 320, 380, 440].map(t => held.find(r => r[0] >= t)[1]);
        command.slice(1).forEach((v, i) => assert(close(v - command[i], 1, 0.03), `the command does not rise by 1% every minute: ${command.join(', ')}`));
        if (minutes.some(m => m.ripple > 1)) return 'goes on';
        return gained.every(g => close(g, 1, 0.15)) ? 'follows' : gained.some(g => Math.abs(g) < 0.05) && gained.some(g => g > 2) ? 'jumps' : '?';
    };
    const shown = {}, first = {};
    for (const i of [0, 1, 2]) {
        page.press('cause18-reset'); page.set('cause18-loop', i, 'change');
        first[i] = said(); shown[i] = {};
        const c = curves(page.el('cause18-view').innerHTML, 480), m = /swings by ([\d.]+) L\/min and repeats every (\d+) s/.exec(first[i]), drawn = measure(c.flow, 0, 180);
        assert(m && Math.abs(Number(m[1]) - drawn.height) < 0.1 && Math.abs(Number(m[2]) - drawn.time) < 1, `loop ${i + 1}: "${first[i]}", and the curve shows ${drawn.height.toFixed(2)} L/min and ${drawn.time.toFixed(1)} s`);
        for (const t of TESTS) {
            page.press('cause18-' + t);
            const what = shown[i][t] = look(t), words = said();
            if (t !== 'steps') assert.equal(/into the test: no swing/.test(words), what === 'stops', `loop ${i + 1}, ${t}: "${words}"`);
        }
    }
    // Every loop has one cause. Its curves say which one, and this order is the only thing taken from the lesson.
    const CAUSE = ['outside', 'valve', 'gain'], TABLE = Object.fromEntries(CAUSE.map((c, i) => [c, shown[i]]));
    assert.deepEqual(TABLE, { gain: { half: 'stops', manual: 'stops', steps: 'follows' }, valve: { half: 'slower', manual: 'stops', steps: 'jumps' }, outside: { half: 'goes on', manual: 'goes on', steps: 'goes on' } });
    /* With half the gain, a swing that goes on does not rule out the gain. The loop with ti = tau swings on by itself above the gain
       pi x tau / (2 x dead), and half of a gain that is a little more than twice as large is still above it. */
    const own = /cause: 'gain', gain: ([\d.]+), ti: (\d+), tau: (\d+), dead: (\d+)/.exec(html).slice(1).map(Number), edge = Math.PI * own[2] / (2 * own[3]);
    assert(own[1] === own[2] && own[0] < edge && own[0] / 2 < edge && 2.05 * edge / 2 > edge, `loop 3 has the gain ${own[0]}, and the limit is ${edge.toFixed(2)}`);
    const fits = (t, claim, actual) => TABLE[claim][t] === TABLE[actual][t] || (t === 'half' && claim === 'gain' && TABLE[actual].half === 'goes on');
    const REASON = {
        half: { stops: /died out/, slower: /slower/, 'goes on': /goes on in the same rhythm|keeps its rhythm/ }, manual: { stops: /stopped/, 'goes on': /goes on/ },
        steps: { follows: /followed every one|stopped/, jumps: /stood still|stopped/, 'goes on': /goes on/ }
    }, FULL = { gain: 'a gain that is too large', valve: 'a sticking valve', outside: 'a swing from outside' };
    const orders = [[], ...TESTS.map(t => [t]), ...TESTS.flatMap(a => TESTS.filter(b => b !== a).map(b => [a, b])), TESTS];
    for (const i of [0, 1, 2]) for (const row of orders) for (const claim of ANSWERS) {
        page.press('cause18-reset'); page.set('cause18-loop', i, 'change'); row.forEach(t => page.press('cause18-' + t)); page.press('cause18-' + claim);
        const actual = CAUSE[i], words = said(), about = `loop ${i + 1} after ${row.join(', ') || 'no test'}, answer "${claim}": "${words}"`;
        const against = row.filter(t => !fits(t, claim, actual)), left = ANSWERS.filter(c => row.every(t => fits(t, c, actual)));
        if (!row.length) assert.match(words, /Do a test first/, about);
        else if (against.length) { assert.doesNotMatch(words, /^Right/, about); assert(against.some(t => REASON[t][TABLE[actual][t]].test(words)), about); }
        else if (left.length > 1) { assert.match(words, /^Your tests fit .*Do another test\.$/, about); for (const c of ANSWERS) assert.equal(words.includes(FULL[c]), left.includes(c), about); assert.equal(/about twice what the loop can take, or more, the swing also goes on after the cut/.test(words), left.includes('gain') && left.includes('outside'), about); }
        else { assert.equal(claim, actual, about); assert.match(words, /^Right\..*You have solved 1 of 3 loops\.$/, about); }
    }
    // The question under the lab: which test alone never leaves two causes open?
    assert.deepEqual(TESTS.filter(t => CAUSE.every(a => ANSWERS.filter(c => fits(t, c, a)).length === 1)), ['steps']);
    assert.match(plain(html), /Which test alone can tell all three causes apart\? Small steps\./);
    /* The part of a slow swing that the controller of loop 1 leaves over is 1 / |1 + L|, with L = gain (1 + 1 / (s ti)) e^(-s dead) / (1 + s tau). */
    const [gain, ti, tau, dead] = /cause: 'outside', gain: ([\d.]+), ti: (\d+), tau: (\d+), dead: (\d+)/.exec(html).slice(1).map(Number), w = 2 * Math.PI / 600;
    const size = gain * Math.hypot(1, 1 / (w * ti)) / Math.hypot(1, w * tau), turn = -Math.atan(1 / (w * ti)) - w * dead - Math.atan(w * tau), over = 1 / Math.hypot(1 + size * Math.cos(turn), size * Math.sin(turn));
    assert(Math.abs(over - 0.1) < 0.02, `at ten minutes, ${(100 * over).toFixed(1)}% of the swing is left over`);
    assert.match(plain(html), /repeats every ten minutes, the controller of loop 1 removes about nine tenths of it/);
    page.press('cause18-reset');
    page.starts('cause18-result');
}

// ---------- All three ----------
function numbers(want, wrong) {
    return html => {
        const { asked } = open(html);
        assert.equal(asked.length, want.length);
        asked.forEach((q, i) => {
            const near = v => Math.abs(v - q.expected) <= Math.abs(q.expected) * q.tolerance;
            assert(near(want[i]) && Math.abs(want[i] - q.expected) < 0.05, `${q.id}: ${q.expected} instead of ${want[i]}`);
            assert(q.tolerance <= 0.05, `${q.id}: the allowed error`);
            for (const v of wrong[i]) assert(!near(v), `${q.id} accepts ${v}`);
        });
    };
}
const NEVER = /licensed to|processes 3\(2\)|\b(?:climb|unscrew|jumper|crowbar)\b|remove the cover|open the (?:panel|cabinet)/i;
function says(...needs) {
    return html => { const all = plain(html); for (const need of needs) assert(all.includes(need), `the lesson no longer says "${need}"`); assert.doesNotMatch(html, NEVER); };
}
const CHECKS = {
    stop: [SIGNALS, stop], signals: [SIGNALS, signals], bands: [SIGNALS, bands], story: [SIGNALS, story], incidents: [SIGNALS, incidents],
    tasks35: [SIGNALS, numbers([150 / 250 * 200, 4 - 3.2, (0 - 4) / 16 * 10], [[187.5, 150], [3.2], [0, 2.5]])],
    words35: [SIGNALS, says('an ordinary PLC input is not enough for an emergency stop', 'its most likely faults lead to the safe state', 'A test that only shows that everything works does not find such a fault. With the room empty, the team also has to try what the design forbids.', 'The guide does not say which change came first, so the order of the pictures is our choice.', 'reviewed the hazard assessment before each change.', 'The specification is the document that says what a plant has to do.', 'a missing ground connection stayed hidden for six years after the commissioning', 'opened on a command that was meant for another output card', 'If the test only shows that the machine stops, another protection may have stopped it.', 'the owner decides who may do this and when', 'Contains public sector information published by the Health and Safety Executive and licensed under OGL v3.0', 'at least twice as accurate')],
    contactors: [WELD, contactors], rod: [WELD, rod],
    words36: [WELD, says('It is not a guide for building one.', 'it must not be the only thing that protects people', 'If its two wires touch each other, they do the same as the bridge in the lab.', 'one short circuit in the motor can weld them both at once', 'it should not be the only protection', 'The standard itself was not read for this lesson.', 'What a machine needs is decided by the people who are responsible for its safety.', 'If both contacts weld during the same run, no check comes in between.', 'back at 1 within 250 ms', 'After a short circuit, both contactors have to be checked.', 'how a matched fuse limits the damage')],
    drive: [VALVE, drive], play: [VALVE, play], sticking: [VALVE, sticking], causes: [VALVE, causes],
    tasks18: [VALVE, numbers([3 / (0.4 * 1.5 / 4), (52.4 - 46) / 1.6, 118 / 168 * 100], [[2.5, 5], [6.4, 10.24], [29.8]])],
    words18: [VALVE, says('the operators decide whether a loop may go to manual', 'his slides do not say when the audit took place', 'This is one industry', 'The steps have to be smaller than the swing.', 'Look at the valve first.', 'A higher command means more air under the disc.', 'this is the valve that you moved by hand. It jumps between 48.5% and 51.5%.', 'If it is set too wide, the valve behaves as if it were stuck', 'If the deadband is fine, the valve needs repair')]
};
const PAGES = Object.fromEntries([SIGNALS, WELD, VALVE].map(f => [f, read(f)]));
for (const [file, check] of Object.values(CHECKS)) check(PAGES[file]);

const PLANTED = [
    ['stop', 'the pressed button does not count', '[80, pressed && !cut], [225, !pressed && !cut]', '[80, pressed && !cut], [225, !cut]'],
    ['stop', 'a wire that is whole in the drawing and broken in the words', 'cut ? [[[x,110],[x,130]], [[x,152],[x,175]]]', 'cut ? [[[x,110],[x,175]]]'],
    ['stop', 'the open contact on both sides', "key: x === 80 ? 'pushbutton' : 'pushbutton_nc'", "key: 'pushbutton'"],
    ['stop', 'a 1 always means stop', '[225, pressed || cut]', '[225, !pressed && !cut]'],
    ['stop', 'the button and the break show each other', '() => stopView(1, 0), () => stopView(0, 1)', '() => stopView(0, 1), () => stopView(1, 0)'],
    ['stop', 'the break is noticed on the left too', 'On the left, nothing shows that anything is wrong.', 'The left motor stops too.'],
    ['stop', 'the wrong button is lit', "setAttribute('data-on', state.pressed)", "setAttribute('data-on', !state.pressed)"],
    ['signals', 'the other line stays gray', 'color = other ? K.warn :', 'color ='],
    ['signals', 'the next signal is one that is solved', '.find(i => !solved(i))', '.find(i => true)'],
    ['signals', 'the list stays in the middle of the window', "label.scrollIntoView({ block: 'start' });", ''],
    ['signals', 'the wires are called right after two of them have crossed', "drawnWrong ? 'devices, errors in yellow' : 'devices, drawn as planned'", "'devices, drawn as planned'"],
    ['signals', 'the reversed device gives the right current', "s.error === 'reversed' ? 20 - 16 * t", "s.error === 'reversed' ? 4 + 16 * t"],
    ['signals', 'another range than the text', 'programTop: 160', 'programTop: 150'],
    ['signals', 'one pressure on both lines', "error: 'channel', channel: 1", "error: 'channel', channel: 2"],
    ['signals', 'a guess is enough', "if (!readings.length) return 'Set a true value first. Without a reading, this is a guess.';", ''],
    ['signals', 'zero proves the wrong range', '(r.t === 0 ? same(r.shown, 0) : r.moved < 0 && r.shown > 0', '(r.t === 0 ? false : r.moved < 0 && r.shown > 0'],
    ['signals', 'the reason names another current', 'a reversed device would send ${plain(20 - 16 * r.t)} mA', 'a reversed device would send ${plain(24 - 16 * r.t)} mA'],
    ['signals', 'the reset keeps the errors that were found', 'taken = {}; found = new Set();', 'taken = {};'],
    ['signals', 'the water stands too high', 'const top = 108 - 54 * t;', 'const top = 108 - 54 * t * t;'],
    ['bands', 'the lower fault band is too narrow', "i <= 3.6 || i >= 21 ? 'fault'", "i <= 3.5 || i >= 21 ? 'fault'"],
    ['bands', 'the upper band begins at 20 mA in the drawing', "bar(21, 24, K.hot, 'fault high')", "bar(20.2, 24, K.hot, 'fault high')"],
    ['bands', 'the first program shows values below zero', 'Math.max(0, Math.min(50, value(i)))', 'Math.min(50, value(i))'],
    ['bands', 'the small step is ten times too large', "['more', 1]", "['more', 10]"],
    ['bands', 'another answer', '<p>It is 4 mA.', '<p>It is 3.8 mA.'],
    ['incidents', 'an incident too many', "['Design', 5, ", "['Design', 6, "],
    ['incidents', 'the bars are there before the guess', "(guess === null ? A.text(14, y + 18, '?'", "(false ? A.text(14, y + 18, '?'"],
    ['incidents', 'the text below gives the answer away', '<p>The guide warns that 34 incidents', '<p>The largest group had a wrong or incomplete specification. The guide warns that 34 incidents'],
    ['incidents', 'the largest group is another one', "guess === 'spec' ? 'Right.", "guess === 'later' ? 'Right."],
    ['incidents', 'one bar has another scale', 'A.rect(14, y + 6, 18 * n, 13,', 'A.rect(14, y + 6, 18 * n + 6, 13,'],
    ['incidents', 'the reset keeps the numbers', "get('cause35-reset').addEventListener('click', () => { guess = null;", "get('cause35-reset').addEventListener('click', () => {"],
    ['incidents', 'the guess is marked at another group', "(k === guess ? A.text(316, y, 'your guess'", "(i === 0 ? A.text(316, y, 'your guess'"],
    ['story', 'the container comes in while the inner door is closed', '{ outer: true, inner: true, load: true }', '{ outer: true, inner: false, load: true }'],
    ['story', 'the crane link still works at the end', 'load: true }, [faulty, wrong, off]', 'load: true }, [faulty, wrong, works]'],
    ['story', 'more than the guide says about the crane link', 'it should keep containers out while both doors are open. But', 'it keeps containers out while the inner door is open. But'],
    ['story', 'the keys worked in the beginning', '{ outer: true, inner: false }, [hidden, none, works]', '{ outer: true, inner: false }, [works, none, works]'],
    ['story', 'the door program works before it is there', '{ outer: true, inner: true }, [faulty, none, works]', '{ outer: true, inner: true }, [faulty, works, works]'],
    ['story', 'the hidden fault is green', "hidden = ['hidden fault', HIDDEN]", "hidden = ['hidden fault', GOOD]"],
    ['story', 'the commissioning finds the fault in the keys', 'The commissioning does not find this design fault.', 'The commissioning finds this design fault.'],
    ['tasks35', 'the range of the device', 'expected: 120', 'expected: 187.5'],
    ['tasks35', 'the sign is lost', 'expected: -2.5', 'expected: 2.5'],
    ['words35', 'the lesson of the case is gone', ' A test that only shows that everything works does not find such a fault.', ''],
    ['words35', 'no word about safety', 'an ordinary PLC input is not enough for an emergency stop', 'an ordinary PLC input is simple'],
    ['words35', 'people stand in the room during the test', 'With the room empty, the team also', 'The team also'],
    ['words35', 'no credit', ' Contains public sector information published by the Health and Safety Executive and licensed under OGL v3.0, an open license of the British government.', ''],
    ['contactors', 'a welded contact opens', 'closed = i => on || stuck[i]', 'closed = i => on'],
    ['contactors', 'the feedback follows the coil', 'linked = i => !closed(i)', 'linked = i => !on'],
    ['contactors', 'the drawn linked contact follows the coil', 'pressed: !shut', 'pressed: !coil'],
    ['contactors', 'one of the 16 pictures is wrong', "'0110': () => weldView(0, 1, 1, 0, 1, 0, 0, 0)", "'0110': () => weldView(0, 1, 1, 0, 0, 0, 0, 0)"],
    ['contactors', 'the relay never refuses', 'if (!feedback()) return', 'if (false) return'],
    ['contactors', 'the bridge has no effect', 'feedback = () => bridged || (linked(0) && linked(1))', 'feedback = () => linked(0) && linked(1)'],
    ['contactors', 'the bridge opens the feedback', 'feedback = () => bridged || (linked(0) && linked(1))', 'feedback = () => !bridged && linked(0) && linked(1)'],
    ['contactors', 'the drawn bridge does not reach the second end', '[312,232],[245,232]]]', '[312,232],[250,232]]]'],
    ['contactors', 'the box does not name the bridge', "sub: bridge ? 'feedback bridged' : both", 'sub: both'],
    ['contactors', 'a contact welds while it is open', "if (!on) return 'In this model, a contact can weld only while it is closed. Start the motor first.';", ''],
    ['contactors', 'one weld is enough for the motor', 'runs = () => closed(0) && closed(1)', 'runs = () => closed(0) || closed(1)'],
    ['contactors', 'a gap in the feedback path', '[[245,125],[245,165]]', '[[245,125],[245,160]]'],
    ['contactors', 'the word at the wrong contactor', "[['K1', 100, weld1], ['K2', 190, weld2]]", "[['K1', 100, weld2], ['K2', 190, weld1]]"],
    ['rod', 'the small contact closes beside a welded main contact', '{ coil: false, main: true, small: false, welded: true }', '{ coil: false, main: true, small: true, welded: true }'],
    ['rod', 'the rod ends above the small contact', 'link ? 146 + a : 60 + a', '60 + a'],
    ['rod', 'the last picture keeps the link', 'welded: true, link: false }', 'welded: true }'],
    ['words36', 'a guide for building', ' It is not a guide for building one.', ''],
    ['words36', 'the everyday stop is enough', 'but it must not be the only thing that protects people', 'and that is enough'],
    ['words36', 'the limit of the feedback is hidden', 'If both contacts weld during the same run, no check comes in between.', 'The feedback finds every weld.'],
    ['drive', 'the air pushes from above', 'A.rect(68, disc, 84, 96 - disc,', 'A.rect(68, 8, 84, disc - 8,'],
    ['drive', 'the arrow of the air points down', 'push > 0 ? A.line(x, 93, x, disc + 7,', 'push > 0 ? A.line(x, disc + 7, x, 93,'],
    ['drive', 'the air also pushes on the way down', 'push = Math.sign(jumped || command - stem)', 'push = Math.abs(Math.sign(jumped || command - stem))'],
    ['drive', 'the stem stops at the target', 'stem = command; passes += 1;', 'stem = 50; passes += 1;'],
    ['drive', 'the stem jumps too early', 'STICK = 3;', 'STICK = 2.5;'],
    ['drive', 'the drawn flow follows the command', '`flow ${one(stem)} L/min`', '`flow ${one(command)} L/min`'],
    ['drive', 'the dashed arrow points back', 'A.line(252, Y(from), 252, Y(stem) + 5 * push,', 'A.line(252, Y(stem), 252, Y(from) + 5 * push,'],
    ['drive', 'the packing holds the stem while it jumps', 'holds = push !== 0 && !jumped', 'holds = push !== 0'],
    ['drive', 'the sentence says above when the command is below', '% below the stem. The spring', '% above the stem. The spring'],
    ['drive', 'the target is passed and not counted', 'stem = command; passes += 1;', 'stem = command;'],
    ['drive', 'the command leaves the scale', 'command + change > HIGH', 'false'],
    ['drive', 'the answer says that it can be done', '<p>No. The stem rests at 48.5%', '<p>Yes. The stem rests at 48.5%'],
    ['drive', 'the target line stands at another value', 'A.line(262, Y(50), 286, Y(50),', 'A.line(262, Y(51), 286, Y(51),'],
    ['play', 'a large gap returns part of the way', 'If the gap is larger than the step, it does not move at all.', 'If the gap is larger than the step, it returns half of the way.'],
    ['sticking', 'the valve never sticks', 'if (Math.abs(u - x) >= stick) x = u;', 'x = u;'],
    ['sticking', 'the stem moves only to the edge', 'if (Math.abs(u - x) >= stick) x = u;', 'if (Math.abs(u - x) >= stick) x += (u - x) / 2;'],
    ['sticking', 'steps so coarse that the stem jumps too far', 'DT = 0.05', 'DT = 0.4'],
    ['sticking', 'the delay is left out', 'const pushed = stem[Math.max(0, stem.length - 1 - late)]', 'const pushed = x'],
    ['sticking', 'another time in the answer', 'from 48 s to 88 s', 'from 48 s to 96 s'],
    ['sticking', 'the first sentence of the page is old', 'id="stick18-result">The flow swings by 3 L/min and repeats every 48 s.', 'id="stick18-result">The flow swings by 3 L/min and repeats every 45 s.'],
    ['causes', 'the gain is not cut', 'k = gain / 2;', 'k = gain;'],
    ['causes', 'manual goes on correcting', "if (test !== 'half') held", "if (test === 'steps') held"],
    ['causes', 'larger steps than the text says', 'Math.floor((t - at) / every + 1e-9)', '2 * Math.floor((t - at) / every + 1e-9)'],
    ['causes', 'the table says that a sticking valve goes on in manual', "manual: { gain: 'stops', valve: 'stops', outside: 'goes on' }", "manual: { gain: 'stops', valve: 'goes on', outside: 'goes on' }"],
    ['causes', 'a loop with another cause', "{ cause: 'gain', gain: 3.12,", "{ cause: 'gain', gain: 2,"],
    ['causes', 'another test under the lab', 'can tell all three causes apart?</summary><p>Small steps.', 'can tell all three causes apart?</summary><p>Manual.'],
    ['causes', 'half the gain rules out the gain', " || (test === 'half' && cause === 'gain' && SHOWS.half[actual] === 'goes on')", ''],
    ['causes', 'a slow swing is removed completely', 'removes about nine tenths of it', 'removes all of it'],
    ['causes', 'a wrong reason', 'This swing died out.', 'This swing goes on.'],
    ['tasks18', 'half the answer', 'expected: 20,', 'expected: 10,'],
    ['tasks18', 'an allowed error that lets anything pass', 'expected: 4, tolerance: 0.02', 'expected: 4, tolerance: 0.9'],
    ['words18', 'anybody switches to manual', 'the operators decide whether a loop may go to manual, because', 'manual is easy to use, but']
];
for (const [check, what, from, to] of PLANTED) {
    const [file, run] = CHECKS[check], html = PAGES[file];
    assert.equal(html.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
    assert.throws(() => run(html.replace(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
}
console.log(`PASS - 32-35, 32-36 and 3-18: Stop in 4 states, 180 answers about five signals, 241 currents, 5 guesses, 3906 rows of presses at two contactors, 556 rows of presses at a sticking valve, 99 settings of its loop and 99 answers about three loops. ${PLANTED.length} planted mistakes are noticed.`);

// ---------- What a reader sees on a phone ----------
/* An answer that appears below the edge of the window is lost, because nothing tells the reader to scroll. */
async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    let plant = null;
    const server = http.createServer((q, a) => {
        const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        if (plant && f === path.join(ROOT, plant[0])) { plant[3] = true; a.end(read(plant[0]).replace(plant[1], () => plant[2])); } else fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    let looked = 0;
    const visit = async (file, act) => {
        const [, module, lesson] = /module-(\d+)\/lesson-(\d+)/.exec(file).map(Number), page = await app.newPage({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block' }), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-${module}/lesson-${lesson}`);
            await page.waitForSelector(`.lesson-content[data-module="${module}"][data-lesson="${lesson}"] .lab-drawing svg`); await page.waitForTimeout(600);
            const press = id => page.click('#' + id), top = id => page.evaluate(id => document.getElementById(id).closest('.response-lab').scrollIntoView({ block: 'start', behavior: 'instant' }), id);
            /* Each of these has to lie in the window as a whole, and nothing of the page may cover it. */
            const seen = async (where, ...what) => {
                await page.waitForTimeout(120);
                const hidden = await page.evaluate(what => what.filter(selector => {
                    const all = [...document.querySelectorAll(selector)]; if (!all.length) return true;
                    return all.some(e => {
                        const r = e.getBoundingClientRect(), lab = e.closest('.response-lab'), free = y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return hit && lab.contains(hit); };
                        return !r.height || r.top < 0 || r.bottom > innerHeight || !free(r.top + 1) || !free(r.bottom - 1);
                    });
                }), what);
                assert.deepEqual(hidden, [], `${where}: out of view`); looked++;
            };
            await act({ page, press, top, seen, read: async selector => (await page.textContent(selector)).replace(/[\s\u2060]+/g, ' ').trim() }); assert.deepEqual(errors, [], file);
        } finally { await page.close(); }
    };
    const LOOKS = {
        next: [SIGNALS, async ({ press, seen, read }) => {
            // Solve the tank level first, as a reader does, and go on with the button.
            for (const key of ['low', 'high', 'reversed', 'next']) await press('loop35-' + key);
            await seen('after "Next signal"', '#loop35-signal', '#loop35-low', '#loop35-high', '#loop35-view svg');
            await press('loop35-high');
            assert.equal(await read('#loop35-view [data-mark="line 2"]'), '10 bar', 'pressure B does not change');
            await seen('pressure A at 100%', '#loop35-high', '#loop35-view [data-mark="amps"]', '#loop35-view [data-mark="line 1"]', '#loop35-view [data-mark="line 2"]');
        }],
        guess: [SIGNALS, async ({ press, top, seen }) => {
            await top('cause35-view'); await seen('before the guess', '#cause35-later', '#cause35-view svg', '#cause35-result');
            for (const key of ['later', 'install', 'run', 'design', 'spec']) { await press('cause35-' + key); await seen(`after the guess "${key}"`, '#cause35-' + key, '#cause35-view [data-mark="count"]', '#cause35-view [data-mark="guess"]', '#cause35-result'); }
        }],
        valve: [VALVE, async ({ page, press, top, seen, read }) => {
            await top('stem18-view'); await seen('at the start', '#stem18-more', '#stem18-view svg', '#stem18-result');
            const place = () => page.evaluate(() => document.getElementById('stem18-more').getBoundingClientRect().top), first = await place();
            for (const [n, key] of [...'++++++------'].entries()) {
                await press(key === '+' ? 'stem18-more' : 'stem18-less');
                await seen(`press ${n + 1}`, '#stem18-more', '#stem18-less', '#stem18-view svg', '#stem18-view [data-mark="flow value"]', '#stem18-result');
                assert.equal(await place(), first, `press ${n + 1}: the buttons move away from the finger`);
            }
            assert.match(await read('#stem18-result'), /You have passed 50 L\/min twice\.$/);
        }]
    };
    const HIDES = [
        ['next', 'the list stays in the middle of the window', "label.scrollIntoView({ block: 'start' });", ''],
        ['guess', 'the five names stand below each other', 'repeat(auto-fit,minmax(130px,1fr))">\n                <button type="button" id="cause35-spec"', '1fr">\n                <button type="button" id="cause35-spec"'],
        ['valve', 'the drawing pushes the sentence out of the window', 'A.svg(340, 230, title,', 'A.svg(340, 420, title,'],
        ['valve', 'the sentence stands above the buttons and moves them', '<p>Bring the flow to 50 L/min.</p>', '<p>Bring the flow to 50 L/min.</p><p id="stem18-copy"></p><script>new MutationObserver(() => { document.getElementById("stem18-copy").textContent = document.getElementById("stem18-result").textContent; }).observe(document.getElementById("stem18-result"), { childList: true });</script>']
    ];
    try {
        for (const [file, act] of Object.values(LOOKS)) await visit(file, act);
        const good = looked;
        for (const [name, what, from, to] of HIDES) {
            const [file, act] = LOOKS[name];
            assert.equal(PAGES[file].split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
            plant = [file, from, to, false];
            await assert.rejects(visit(file, act), e => e.code === 'ERR_ASSERTION', `not noticed in the browser: ${what}`);
            assert(plant[3], `the browser never got the page with "${what}"`); plant = null;
        }
        console.log(`PASS - in a window of 390 by 664, the answer is in view after each of ${good} looks. ${HIDES.length} planted mistakes are noticed.`);
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

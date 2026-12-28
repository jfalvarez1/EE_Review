#!/usr/bin/env node
'use strict';

// Lessons 37-1 to 37-4: the power system of a building, from the list of loads to the settings of a breaker.
//
//   37-1  the panel after each of the 66 swaps of two circuits, and after the three swaps that the text names. The neutral
//         current is added up from three arrows. The bars are read from their own axis. The demand and the size window.
//   37-2  the one-line diagram in all 128 states of its six breakers and the utility. A second model decides which panel is on
//         and whether the generator runs: it runs exactly when the side of F3 is dead. The broad band has to lie on
//         every live part and on no dead one. E1 is the only single breaker that turns off the servers and nothing else.
//   37-3  the fault current at both boards at each of the 17 steps of the slider, worked out in per unit. The six parts of a study.
//   37-4  both trip curves with their settings and six currents. The curves and the dots are read back from the chart, and a
//         second model takes the heat that a cable may get. The drawn breakers have to be open where the sentence says so,
//         nothing below an open breaker may be drawn live, and each button has to lie on its place in the drawing.
//   all   the practice questions, the results that stand in the page before a script runs, and the sentences about the owner's rules.
//
//   --browser   opens the lessons in a window as small as a phone (390 by 664). After each tap the drawing, the button and the
//          sentence have to be in view together, no button may lie under the round arrow, and a tap on a drawn breaker has to work.
//
// No check here can see whether a sentence about a real building is true.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const PANEL = 'lessons/module-37/lesson-01.html', LINE = 'lessons/module-37/lesson-02.html', STUDY = 'lessons/module-37/lesson-03.html', TRIP = 'lessons/module-37/lesson-04.html';
const SYMBOLS = read('assets/component-models.js');

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|polyline|rect|circle|text)\b[^>]*>/g)].map(m => m[0]).filter(t => attr(t, 'data-mark') === name);
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0]; };
const texts = svg => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => ({ tag: m[0], x: num(m[0], 'x'), y: num(m[0], 'y'), words: m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }));
const label = (svg, words) => { const all = texts(svg).filter(t => t.words === words); assert.equal(all.length, 1, `the drawing says "${words}" ${all.length} times`); return all[0]; };
const says = (svg, words) => texts(svg).some(t => t.words === words);
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const comma = x => Math.round(x).toLocaleString('en-US'), sum = list => list.reduce((a, b) => a + b, 0);
/* The points of a line, a polygon or a path. A path can have several parts, so each M begins a new one. */
function pieces(tag) {
    if (/^<line/.test(tag)) return [[[num(tag, 'x1'), num(tag, 'y1')], [num(tag, 'x2'), num(tag, 'y2')]]];
    return (attr(tag, 'd') || 'M' + attr(tag, 'points')).split('M').filter(p => p.trim()).map(p => { const v = p.match(/-?[\d.]+/g).map(Number); return Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]); });
}
/* A scale from two or more labels of an axis. Returns the value at a place. */
function scaleOf(pairs, log) {
    const f = log ? Math.log10 : x => x, back = log ? x => 10 ** x : x => x, [[p0, v0], [p1, v1]] = [pairs[0], pairs.at(-1)], per = (f(v1) - f(v0)) / (p1 - p0);
    for (const [p, v] of pairs) near(f(v0) + (p - p0) * per, f(v), 0.02 * Math.abs(f(v1) - f(v0)), 'an axis label stands at the wrong place');
    return p => back(f(v0) + (p - p0) * per);
}

function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], shows = {}, hosts = new Set();
    new vm.Script(SYMBOLS).runInContext(context);
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec);
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    const { steps, roomFor } = context.GridArt, rooms = [], real = document.getElementById.bind(document);
    context.GridArt.steps = (host, list, o) => { shows[host] = Array.from(list); return steps(host, list, o); };
    context.GridArt.roomFor = (lab, say, list) => { rooms.push(Array.from(list())); return roomFor(lab, say, list); };
    document.getElementById = id => { hosts.add(id); return real(id); };
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    // The test document invents an element for every id. So look for it in the page and in what the scripts have written.
    const exists = id => html.includes(`id="${id}"`) || [...hosts].some(h => String(real(h).innerHTML || '').includes(`id="${id}"`));
    const el = id => { assert(exists(id), `there is no element #${id}`); return real(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return {
        html, words: plain(html), asked, shows, rooms, el, press: id => fire(id, 'click'), set: (id, value) => { el(id).value = String(value); fire(id, 'input'); }, pressed: id => el(id).getAttribute('aria-pressed') === 'true', text: id => plain(el(id).textContent || el(id).innerHTML),
        // The sentence in the HTML is there before any script runs, so it has to be the sentence of the starting state.
        starts: id => { const m = new RegExp(`id="${id}"[^>]*>([^<]+)<`).exec(html); assert(m, `no first sentence in #${id}`); assert.equal(el(id).textContent, m[1], `#${id}: the page begins with another sentence`); }
    };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const task = (page, id, value) => { const t = page.asked.find(a => a.id === id); assert(t, `no question ${id}`); near(t.expected, value, 0.002 * value, id); assert(t.tolerance <= 0.05, id + ' accepts too much'); };
/* The sentence never needs more room than the page has kept for it. */
const room = (page, longest) => assert(page.rooms.some(list => list.some(t => t.length >= longest)), `the page keeps no room for ${longest} letters`);

// ---------- 37-1 ----------
const CIRCUITS = 'Copier 1800, Kitchen 1500, Outlets east 1200, Lights east 900, Fan 600, Lights west 900, Outlets west 1200, Screens 900, Printers 900, Network 600, Door openers 600, Lights outside 600'.split(', ').map(t => [t.replace(/ \d+$/, ''), +/\d+$/.exec(t)[0]]);
const ON = 'AABBCCAABBCC';      // the phase of each place
function panelOf(order) {
    const va = [...'ABC'].map(p => sum(order.map((c, i) => ON[i] === p ? c[1] : 0))), mean = sum(va) / 3, sorted = [...va].sort((a, b) => a - b);
    // Three arrows, each a third of a turn after the one before. What is left over flows in the neutral.
    const [x, y] = [Math.cos, Math.sin].map(f => sum(va.map((v, k) => v / 120 * f(k * 2 * Math.PI / 3))));
    return { va, mean, off: Math.max(mean - sorted[0], sorted[2] - mean) / mean * 100, neutral: Math.hypot(x, y), total: sum(va) };
}
function panel(html) {
    const page = open(html), say = () => page.el('panel37-say').textContent, tap = place => page.press(`panel37-${place + 1}`);
    page.starts('panel37-say');
    const verify = (order, where, same) => {
        const now = panelOf(order), svg = page.el('panel37-bars').innerHTML, first = panelOf(CIRCUITS);
        assert.equal(say(), `${same ? `Both are on phase ${same}, so nothing changes. ` : ''}Imbalance ${now.off.toFixed(1)}%. Neutral ${now.neutral.toFixed(1)} A. Panel total ${comma(now.total)} VA.`, where);
        order.forEach(([name, va], place) => { const b = page.el(`panel37-${place + 1}`); assert.equal(plain(b.innerHTML), `${place + 1} ${name} ${comma(va)}`, `${where}: place ${place + 1}`); assert.equal(b.getAttribute('aria-label'), `Place ${place + 1} on phase ${ON[place]}: ${name}, ${va} VA`, where); });
        const value = scaleOf([0, 2000, 4000, 6000].map(v => [label(svg, comma(v)).x, v]));
        [...'ABC'].forEach((p, k) => {
            const bar = one(svg, 'phase-' + p), old = marked(svg, 'before')[k];
            near(value(num(bar, 'x')), 0, 1, `${where}: bar ${p} begins at 0`); near(value(num(bar, 'x') + num(bar, 'width')), now.va[k], 2, `${where}: bar ${p}`); near(value(num(old, 'x') + num(old, 'width')), first.va[k], 2, `${where}: the outline of ${p}`);
            assert.equal(num(bar, 'y'), num(old, 'y'), where); assert(texts(svg).some(t => t.words === (now.va[k] / 120).toFixed(1) + ' A' && Math.abs(t.y - num(bar, 'y') - 14) < 1), `${where}: the current of ${p}`);
        });
        assert.equal(marked(svg, 'share').length, 0, where + ': a part of a bar stays bright');
        const band = one(svg, 'band'); near(value(num(band, 'x')), now.mean * 0.95, 2, where + ': the band'); near(value(num(band, 'x') + num(band, 'width')), now.mean * 1.05, 2, where + ': the band');
        const edges = marked(svg, 'edge').map(e => value(num(e, 'x1'))); assert.equal(edges.length, 2); near(edges[0], now.mean * 0.95, 2, where + ': the edge of the band'); near(edges[1], now.mean * 1.05, 2, where + ': the edge of the band');
        return now;
    };
    const start = verify(CIRCUITS, 'at the start'); let swaps = 0;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
        const order = [...CIRCUITS]; [order[i], order[j]] = [order[j], order[i]];
        tap(i); assert.equal(say(), `Place ${i + 1} is marked. The bright part of bar ${ON[i]} is its ${comma(CIRCUITS[i][1])} VA. Tap the circuit to swap it with.`); assert(page.pressed(`panel37-${i + 1}`), `place ${i + 1} is not lit`);
        {   // The bright part ends where the bar of its phase ends, and it is as long as the circuit is large.
            const svg = page.el('panel37-bars').innerHTML, value = scaleOf([0, 2000, 4000, 6000].map(v => [label(svg, comma(v)).x, v])), part = one(svg, 'share'), bar = one(svg, 'phase-' + ON[i]), to = value(num(part, 'x') + num(part, 'width'));
            assert.equal(num(part, 'y'), num(bar, 'y'), `the bright part of place ${i + 1} is in another bar`); near(to, start.va['ABC'.indexOf(ON[i])], 2, `the end of the bright part of place ${i + 1}`); near(to - value(num(part, 'x')), CIRCUITS[i][1], 2, `the length of the bright part of place ${i + 1}`);
        }
        tap(j); assert(!page.pressed(`panel37-${i + 1}`) && !page.pressed(`panel37-${j + 1}`), 'a place stays lit'); verify(order, `after ${i + 1} and ${j + 1}`, ON[i] === ON[j] ? ON[i] : '');
        if (swaps++ % 2) page.press('panel37-reset'); else { tap(j); tap(i); }
        near(panelOf(CIRCUITS).off, start.off, 0, 'the start'); assert.match(say(), /Imbalance 38\.5%/, `back after ${i + 1} and ${j + 1}`);
    }
    // The way that the text describes.
    const order = [...CIRCUITS], steps = [[2, 5], [1, 3], [9, 11]].map(([i, j]) => { tap(i - 1); tap(j - 1); [order[i - 1], order[j - 1]] = [order[j - 1], order[i - 1]]; return verify(order, `the way of the text, ${i} and ${j}`); });
    near(steps[1].off, 7.7, 0.05, 'after the second swap'); assert.deepEqual(steps[2].va, [3900, 3900, 3900]); near(steps[2].neutral, 0, 1e-9, 'the neutral');
    tells(page, 'swap 2 with 5, then 1 with 3, then 9 with 11.', 'the imbalance is still 7.7%.', `The current in phase A falls from ${(start.va[0] / 120).toFixed(1)} A to ${(3900 / 120).toFixed(1)} A, and the neutral falls from ${start.neutral.toFixed(1)} A to 0.`, `At the start, the mean of ${start.va.map(comma).join(', ').replace(/, (?=[^,]*,?\d*$)/, ', ')}`.replace(/, ([\d,]+)$/, ' and $1') + ' VA is 3,900 VA.');
    room(page, 80);

    // The demand of the building and the sizes that fit.
    const loads = { Lighting: [30, 75], 'Outlets, small appliances': [60, 25], 'Air conditioning': [110, 70], 'Elevator motor': [25, 30], 'Water heaters': [20, 80], 'Data room': [15, 100] }, figure = page.el('demand37-figure').innerHTML, all = sum(Object.values(loads).map(l => l[0])), demand = sum(Object.values(loads).map(l => l[0] * l[1])) / 100;
    assert.deepEqual([all, demand], [260, 153]); label(figure, `${demand} of ${all} kVA`);
    const wide = marked(figure, 'listed'), used = marked(figure, 'counts'), unit = num(wide[2], 'width') / 110;
    Object.entries(loads).forEach(([name, [kva, percent]], i) => { label(figure, name); label(figure, `${kva} × ${percent}% = ${kva * percent / 100} kVA`); near(num(wide[i], 'width') / unit, kva, 0.2, name); near(num(used[i], 'width') / unit, kva * percent / 100, 0.2, name); });
    const sizes = page.el('sizes37-figure').innerHTML, kva = scaleOf([0, 150, 225, 300, 500].map(v => [label(sizes, String(v)).x, v])), fits = one(sizes, 'allowed');
    near(kva(num(fits, 'x')), demand * 1.15, 1, 'the lower end of the window'); near(kva(num(fits, 'x') + num(fits, 'width')), 240, 1, 'the upper end of the window');
    for (const v of [150, 225, 300, 500]) assert(texts(sizes).some(t => t.words === (v < 176 ? 'too small' : v > 240 ? 'too large' : 'fits') && Math.abs(t.x - label(sizes, String(v)).x) < 1), `the word below ${v} kVA`);
    const amps = volts => 225000 / 3 / (volts / Math.sqrt(3));
    tells(page, 'about 1,860 m²', '153 × 1.15 = 175.95, so about 176 kVA', 'that is 120 to 200 kVA', '20,000 × 12 = 240,000 VA, or 240 kVA', '0.70 × 260 = 182 kVA', `{\\sqrt{3} \\times 480\\ \\text{V}} = ${amps(480).toFixed(1)}\\ \\text{A}`, `At 208 V, the current would be ${amps(208).toFixed(1)} A`, `the demand is ${(demand / all * 100).toFixed(1)}% of the listed power`, `would give 153 × 1.15 × 1.15 × 1.15 = ${(demand * 1.15 ** 3).toFixed(1)} kVA, and 225 kVA would look too small.`); assert(demand * 1.15 ** 3 > 225 && demand * 1.15 < 225, 'only the spare counted three times makes 225 kVA look too small');
    near(20000 * 0.3048 ** 2, 1860, 5, 'the floor in square meters');
    task(page, 'study-37-1-p1', panelTask([4800, 4200, 3600])); task(page, 'study-37-1-p2', 80 * 0.75 + 40 * 0.8);
}
const panelTask = va => { const mean = sum(va) / 3; return Math.max(...va.map(v => Math.abs(v - mean))) / mean * 100; };

// ---------- 37-2 ----------
const NAMES = ['M', 'F1', 'F2', 'F3', 'GB', 'E1', 'U'];
/* The second model is a set of sentences and does not look at the drawing. */
function building(s) {
    const bus = s.U && s.M, feeder = bus && s.F3, runs = !feeder, second = runs && s.GB, load = feeder || second;
    return { bus, feeder, runs, second, side: second ? 'G' : 'F3', load, T2: bus && s.F1, LP: bus && s.F1, MP: bus && s.F2, EM: load && s.E1 };
}
function sentence(s) {
    const b = building(s), off = ['LP', 'MP', 'EM'].filter(n => !b[n]), list = off.length === 1 ? off[0] + ' is' : off.join(' and ') + ' are';
    const first = off.length === 0 ? 'All three panels are on.' : off.length === 3 ? 'All three panels are off.' : list + ' off.';
    return first + ' ' + (b.EM ? b.side === 'G' ? 'EM takes its power from the generator, which has started.' : 'EM takes its power from F3.' : b.feeder ? 'The generator stays off, because F3 still has power.' : `The generator runs, but ${s.GB ? 'E1' : 'GB'} is open.`);
}
const onWay = (ways, [x, y]) => ways.some(way => way.slice(1).some(([x1, y1], k) => { const [x0, y0] = way[k], long = Math.hypot(x1 - x0, y1 - y0), t = ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / long ** 2; return t >= -1e-6 && t <= 1 + 1e-6 && Math.hypot(x0 + t * (x1 - x0) - x, y0 + t * (y1 - y0) - y) < 0.6; }));
function line(html) {
    const page = open(html), say = () => page.el('line37-say').textContent, svg = () => page.el('line37-view').innerHTML, alone = [];
    page.starts('line37-say');
    let s = Object.fromEntries(NAMES.map(n => [n, true])); const seen = new Set();
    const verify = () => {
        const b = building(s), where = `open: ${NAMES.filter(n => !s[n]).join(' ') || 'none'}`, view = svg(), ways = pieces(one(view, 'way'));
        assert.equal(b.runs, !b.feeder, where); assert.equal(say(), sentence(s), where); assert(attr(/<svg\b[^>]*>/.exec(view)[0], 'aria-label').endsWith(sentence(s)), where + ': the description of the drawing');
        for (const n of NAMES) assert.equal(page.el('line37-' + n).textContent, n === 'U' ? `Utility ${s.U ? 'on' : 'off'}` : `${n} ${s[n] ? 'closed' : 'open'}`, where);
        for (const [n, x] of [['LP', 90], ['MP', 155], ['EM', 240]]) assert(texts(view).some(t => t.words === (b[n] ? 'on' : 'off') && t.x === x && t.y > 340), `${where}: the word in ${n}`);
        assert.equal(texts(view).filter(t => t.words === (b.runs ? 'runs' : 'off') && t.x === 283).length, 1, where + ': the word at the generator'); assert.equal(says(view, 'to G'), b.side === 'G', where); assert.equal(says(view, 'to F3'), b.side === 'F3', where); assert.equal(says(view, 'no voltage'), !s.U, where);
        assert.equal(texts(view).filter(t => t.words === 'open').length, NAMES.filter(n => n !== 'U' && !s[n]).length, where + ': the word "open"');
        // Each place of the drawing, and whether it has voltage.
        const places = { 'the utility': [[90, 40], s.U], 'the high side of T1': [[90, 50], s.U], 'the low side of T1': [[90, 110], s.U], 'the high side of T2': [[90, 225], b.T2], 'the low side of T2': [[90, 285], b.T2], 'above M': [[90, 118], s.U], 'below M': [[90, 160], b.bus], 'the bus': [[180, 165], b.bus], 'below F1': [[90, 212], b.T2], LP: [[90, 310], b.LP], 'below F2': [[155, 212], b.MP], MP: [[155, 300], b.MP], 'above F3': [[220, 172], b.bus], 'below F3': [[220, 212], b.feeder],
            'the generator': [[260, 167], b.runs], 'above GB': [[260, 172], b.runs], 'below GB': [[260, 212], b.second], 'the side of F3': [[220, 225], b.feeder], 'the side of G': [[260, 225], b.second], 'the arm to F3': [[230, 245], b.load && b.side === 'F3'], 'the arm to G': [[250, 245], b.load && b.side === 'G'], 'above E1': [[240, 272], b.load], 'below E1': [[240, 315], b.EM] };
        for (const [n, [at, live]] of Object.entries(places)) assert.equal(onWay(ways, at), !!live, `${where}: ${n} has ${live ? 'voltage, and the band is missing' : 'no voltage, and the band lies on it'}`);
        for (const n of NAMES.slice(0, 6)) { const [x, y] = { M: [90, 140], F1: [90, 195], F2: [155, 195], F3: [220, 195], GB: [260, 195], E1: [240, 295] }[n]; if (!s[n]) assert(!onWay(ways, [x, y]), `${where}: the band goes through the open ${n}`); }
        seen.add(NAMES.map(n => +s[n]).join(''));
    };
    verify();
    // One tap leads from each state to the next, so that all 128 are visited.
    for (let i = 1; i < 128; i++) { const n = NAMES[Math.log2(i & -i)]; page.press('line37-' + n); s = { ...s, [n]: !s[n] }; verify(); }
    assert.equal(seen.size, 128); page.press('line37-reset'); s = Object.fromEntries(NAMES.map(n => [n, true])); verify();
    for (const n of NAMES) { page.press('line37-' + n); if (say().startsWith('EM is off.')) alone.push(n); page.press('line37-' + n); }
    assert.deepEqual(alone, ['E1'], 'the only breaker that turns off the servers and nothing else'); room(page, Math.max(...Array.from({ length: 128 }, (_, i) => sentence(Object.fromEntries(NAMES.map((n, k) => [n, !(i >> k & 1)]))).length)));
    const none = building({ M: true, F1: true, F2: true, F3: true, E1: true, GB: false, U: false }); assert(none.runs && !none.LP && !none.MP && !none.EM, 'the choice question');
    assert.match(html, /data-kind="choose" data-answer="d"[\s\S]*?<li data-k="d">None of them/); tells(page, 'Which single breaker turns the servers off?', 'Only E1. When M or F3 opens, the generator takes over. When E1 opens, the generator does not even start', 'A real generator takes some time to start, and EM is dark until then.');

    // The six reading steps. Each of them lights its own parts and shows no state.
    const steps = page.shows['read37-steps'], lit = [['Utility', 'Generator'], ['T1', 'T2'], ['MSB', 'M'], ['F1', 'T2', 'LP', 'F2', 'MP', 'F3'], ['ATS', 'E1', 'EM', 'F3', 'GB', 'Generator'], ['Utility', 'T1', 'M', 'MSB', 'F1', 'F2', 'F3', 'Generator', 'GB', 'T2', 'ATS', 'E1', 'LP', 'MP', 'EM']];
    assert.equal(steps.length, 6);
    steps.forEach((step, i) => {
        assert.equal(marked(step.svg, 'way').length, 0, `step ${i + 1} shows a band`); assert(!says(step.svg, 'on') && !says(step.svg, 'off'), `step ${i + 1} shows a state`);
        for (const n of lit[5]) if (!['LP', 'MP', 'EM'].includes(n)) assert.equal(!/#5d6f86/.test(label(step.svg, n).tag), lit[i].includes(n), `step ${i + 1}: ${n} is ${lit[i].includes(n) ? 'pale' : 'lit'}`);
    });
    const current = (kva, volts) => kva * 1000 / 3 / (volts / Math.sqrt(3));
    assert(steps[2].text.includes(`The full current of T1 is ${comma(current(1500, 480))} A.`) && current(1500, 480) < 2000);
    tells(page, `= ${comma(current(1500, 480)).replace(',', '{,}')}\\ \\text{A}`, `At 75 kVA, it carries ${current(75, 480).toFixed(1)} A on the 480 V side and ${current(75, 208).toFixed(1)} A on the 208 V side.`);
    task(page, 'study-37-2-p1', current(112.5, 208)); task(page, 'study-37-2-p2', 3 * 480 / Math.sqrt(3) * 2);
}

// ---------- 37-3 ----------
/* In per unit: the voltage and the full current of the transformer are 1. The feeder is divided by the base impedance. Amperes at MSB and DP. */
function boards(percent) {
    const base = 480 ** 2 / 1.5e6, amps = 1.5e6 / 3 / (480 / Math.sqrt(3)), z = percent / 100, angle = Math.atan(6), r = z * Math.cos(angle) + 0.0060 / base, x = z * Math.sin(angle) + 0.0025 / base;
    return [amps / z, amps / Math.hypot(r, x)];
}
const RATED = [35000, 22000];
function study(html) {
    const page = open(html), say = () => page.el('fault37-say').textContent, first = boards(5.75), both = [];
    page.starts('fault37-say'); page.starts('fault37-z-val');
    const control = /<input[^>]*id="fault37-z"[^>]*>/.exec(html)[0]; assert.deepEqual(['min', 'max', 'step', 'value'].map(a => num(control, a)), [3, 7, 0.25, 5.75]);
    for (let z = 3; z <= 7; z += 0.25) {
        page.set('fault37-z', z);
        const svg = page.el('fault37-view').innerHTML, now = boards(z), over = now.map((a, i) => a > RATED[i]), where = z.toFixed(2) + '%', value = scaleOf([0, 20, 40, 60].map(v => [label(svg, String(v)).x, v]));
        assert.equal(page.el('fault37-z-val').textContent, where); label(svg, 'impedance ' + where);
        ['MSB', 'DP'].forEach((n, i) => {
            const bar = one(svg, 'bar-' + n), old = one(svg, 'before-' + n), limit = one(svg, 'rating-' + n);
            near(value(num(bar, 'x')), 0, 0.01, n); near(value(num(bar, 'x') + num(bar, 'width')), now[i] / 1000, 0.05, `${where}: the bar of ${n}`); near(value(num(old, 'x') + num(old, 'width')), first[i] / 1000, 0.05, `${where}: the outline of ${n}`); near(value(num(limit, 'x1')), RATED[i] / 1000, 0.05, `${where}: the rating of ${n}`);
            const written = /<text\b[^>]*data-mark="reads-[^>]*>/.exec(svg) && texts(svg).find(t => attr(t.tag, 'data-mark') === 'reads-' + n).words; assert.equal(written, `${(now[i] / 1000).toFixed(1)} kA, ${over[i] ? 'above' : 'below'} the rating`, where); label(svg, `rating ${RATED[i] / 1000} kA`);
        });
        assert.equal(over[0], over[1], where + ': one board alone is above its rating, and no sentence says so');
        assert.equal(say(), over[0] ? 'Both boards get more than they are rated for.' : 'Both boards are within their ratings.', where);
        if (!over[0] && !over[1]) both.push(z);
    }
    assert.equal(both[0], 5.25, 'the lowest impedance at which both boards are fine'); assert.equal(both.length, 8);
    const four = boards(4), kA = a => (a / 1000).toFixed(1); assert.deepEqual([kA(first[0]), kA(first[1]), kA(four[0]), kA(four[1])], ['31.4', '20.6', '45.1', '25.0']); near(four[0] / first[0], 1.44, 0.01, 'almost half more'); near(four[1] / first[1], 1.21, 0.01, 'about a fifth more');
    tells(page, `MSB sees ${kA(four[0])} kA and DP ${kA(four[1])} kA. In this model, both are within their ratings at 5.25% and above. But at 5.25%, MSB has only about ${((RATED[0] - boards(5.25)[0]) / 1000).toFixed(1)} kA left`, 'the current at MSB rises by almost half, and the one at DP only by about a fifth', 'it is 1,804 A ÷ 0.04 = 45,100 A', `about ${kA(first[1])} kA`);
    // The answer does not stand in front of the question.
    const [before, after] = page.words.split('Check your answer'); assert(!/45\.1|45,100|25\.0 kA/.test(before) && /45\.1/.test(after), 'the result stands before the question');

    // The two impedances as arrows: r to the right, x up.
    const walk = page.el('walk37-figure').innerHTML, ends = n => pieces(one(walk, n))[0], [t0, t1] = ends('transformer'), [f0, f1] = ends('feeder'), [b0, b1] = ends('both'), z = 480 ** 2 / 1.5e6 * 0.0575 * 1000, r = z / Math.sqrt(37), unit = (t0[1] - t1[1]) / (6 * r);
    for (const [a, b, what] of [[t1, f0, 'the feeder begins where T1 ends'], [t0, b0, 'both begin at 0'], [f1, b1, 'both end at one place']]) near(Math.hypot(a[0] - b[0], a[1] - b[1]), 0, 0.2, what);
    near((t1[0] - t0[0]) / unit, r, 0.05, 'the resistance of T1'); near((f1[0] - f0[0]) / unit, 6, 0.05, 'the resistance of the feeder'); near((f0[1] - f1[1]) / unit, 2.5, 0.05, 'the reactance of the feeder');
    const direct = Math.hypot(r + 6, 6 * r + 2.5); label(walk, z.toFixed(2) + ' mΩ'); label(walk, direct.toFixed(2) + ' mΩ'); label(walk, `feeder, ${Math.hypot(6, 2.5).toFixed(1)} mΩ`);
    tells(page, `With 5.75% of it, ${(0.0575 * 480 / Math.sqrt(3)).toFixed(2)} V, the current is 1,804 A.`, `or ${z.toFixed(2)} mΩ.`, `That splits the ${z.toFixed(2)} mΩ into ${r.toFixed(2)} mΩ and ${(6 * r).toFixed(2)} mΩ, because`, `The sum is ${(r + 6).toFixed(2)} mΩ to the right and ${(6 * r + 2.5).toFixed(2)} mΩ up, and the straight line is ${direct.toFixed(2)} mΩ long.`, `${z.toFixed(2)} + 6.5 = ${(z + 6.5).toFixed(2)} mΩ and only ${(480 / Math.sqrt(3) / (z + 6.5)).toFixed(1)} kA`);

    const steps = page.shows['study37-steps']; assert.equal(steps.length, 6); assert.deepEqual(steps.map(s => /model|normal|fault currents|Set|arc flash|report/.exec(s.title)[0]), ['model', 'normal', 'fault currents', 'Set', 'arc flash', 'report']);
    label(steps[2].svg, kA(first[0]) + ' kA'); label(steps[2].svg, kA(first[1]) + ' kA');
    const loads = texts(steps[1].svg).map(t => /^load ([\d,]+) A, (?:bus|feeder) ([\d,]+) A$/.exec(t.words)).filter(Boolean).map(m => m.slice(1).map(v => +v.replace(',', ''))); assert.equal(loads.length, 2); assert(loads.every(([load, most]) => load < most) && loads[1][0] < loads[0][0] && loads[0][0] < first[0] * 0.0575, 'the normal loads of step 2'); assert.match(steps[2].text, /between all three phases, between two of them, and from one phase to ground\. The highest and the lowest value both count/);
    tells(page, 'the author of the study is a registered professional engineer', 'The department\'s rules name all three.', 'for systems of up to 225 A');
    const amps = 1e6 / 3 / (480 / Math.sqrt(3)); task(page, 'study-37-3-p1', amps / 0.0575 / 1000); task(page, 'study-37-3-p2', amps / 22000 * 100);
}

// ---------- 37-4 ----------
/* A cable may take the same heat, current squared times seconds, at each current of the long-time part. */
const DEVICES = {
    feeder: { shipped: { from: 400, heat: 0.5 * 2400 ** 2, fault: 2400, wait: 0, now: 600 }, study: { from: 400, heat: 4 * 2400 ** 2, fault: 2400, wait: 0.1, now: 4000 } },
    main: { shipped: { from: 1600, heat: 8 * 9600 ** 2, fault: 6400, wait: 0.3, now: 3200 }, study: { from: 1600, heat: 8 * 9600 ** 2, fault: 6400, wait: 0.3 } }
};
function waits(d, amps) {
    if (amps <= d.from) return Infinity;
    if (d.now && amps >= d.now) return 0.02;
    return amps >= d.fault ? Math.max(0.02, d.wait) : d.heat / amps ** 2;
}
const BUS = 25000, LOOK = [1080, 3000, 5000, 8000, 20000, BUS], WAYS = ['shipped', 'study'], secs = t => +t.toPrecision(4) + ' s';
function after(f, m, amps) {
    if (amps === BUS) return `The fault on the bus is 25,000 A. The feeder does not carry it. The main opens after ${secs(m)}, and the whole building is dark.`;
    const first = amps === 1080 ? 'The motor start is 1,080 A.' : `The fault in the cable is ${comma(amps)} A.`;
    if (amps === 1080 && f > 10) return `${first} The feeder would open after ${secs(f)}. By then the start is over, so both stay closed.`;
    assert(f <= m, 'the main is faster than the feeder');
    return f === m ? `${first} Both breakers open after ${secs(f)}, and the whole building is dark.` : `${first} The feeder opens after ${secs(f)}, and the main stays closed.${m === Infinity ? '' : ` It would need ${secs(m)}.`}`;
}
const axes = svg => [scaleOf([[100, '100 A'], [1000, '1 kA'], [10000, '10 kA']].map(([v, t]) => [label(svg, t).x, v]), true), scaleOf([[1000, '1,000'], [100, '100'], [10, '10'], [1, '1'], [0.1, '0.1'], [0.01, '0.01']].map(([v, t]) => [label(svg, t).y - 4.5, v]), true)];
/* Reads a drawn curve at a current: the height of its lowest point there, back in seconds. */
function readCurve(svg, name, amps) {
    const [toAmps, toSecs] = axes(svg), points = pieces(one(svg, name))[0].map(([x, y]) => [Math.log10(toAmps(x)), Math.log10(toSecs(y))]), at = Math.log10(amps);
    if (at < points[0][0] - 1e-3) return Infinity;
    const k = points.findIndex(([x], i) => i && points[i - 1][0] <= at + 1e-9 && x >= at - 1e-9 && x > points[i - 1][0]); assert(k > 0, `the curve ${name} does not reach ${amps} A`);
    const [[x0, y0], [x1, y1]] = [points[k - 1], points[k]]; return 10 ** (y0 + (at - x0) / (x1 - x0) * (y1 - y0));
}
/* The one-line diagram beside the curves. The sentence says which breakers are open, and the drawing has to show the same. */
function oneLine(svg, sentence, amps, where) {
    const both = /Both breakers open/.test(sentence), open = { main: both || /The main opens after/.test(sentence), feeder: both || /The feeder opens after/.test(sentence) };
    const [mainAt, feederAt] = [...svg.matchAll(/<g class="cm-symbol cm-breaker" transform="translate\(27 ([\d.]+)\)[^>]*>(.*?)<\/g>/g)].map((m, i) => { const name = ['main', 'feeder'][i], y = +m[1]; assert.equal(m[2].split('<line').length - 1, open[name] ? 2 : 3, `${where}: the ${name} is drawn ${open[name] ? 'closed' : 'open'}`); near(label(svg, name).y, y + 5, 1, `${where}: the name ${name}`); return y; });
    const ways = [...svg.matchAll(/<path d="M 27 ([\d.]+) L 27 ([\d.]+)" fill="none" stroke="([^"]+)"/g)].map(m => [+m[1], +m[2], m[3]]); assert.equal(ways.length, 3, where);
    for (const [from, , color] of ways) assert.equal(color === '#5d6f86', open.main && from > mainAt || open.feeder && from > feederAt, `${where}: the wire that begins at ${from}`);
    const chosen = marked(svg, 'fault'), free = marked(svg, 'place'); assert.equal(chosen.length, amps === 1080 ? 0 : 1, where + ': the flash'); assert.equal(chosen.length + free.length, LOOK.length - 1, where + ': the places');
    // From the switchboard to the fans, every place is lower and its current is smaller.
    const places = [...LOOK].reverse().map(a => label(svg, comma(a) + ' A').y); assert.deepEqual(places, [...places].sort((a, b) => a - b), where + ': the order of the places');
    const marks = [...chosen, ...free].map(c => num(c, 'cy')).sort((a, b) => a - b); marks.forEach((y, i) => near(places[i], y, 13, `${where}: the current beside place ${i + 1}`)); assert(marks[0] > mainAt && marks[0] < feederAt && marks[1] > feederAt, where + ': the first place is on the bus');
    if (chosen.length) near(num(chosen[0], 'cy'), marks[LOOK.length - 1 - LOOK.indexOf(amps)], 0, where + ': the flash stands at another place');
    return marks;
}
/* The name of the feeder stands left of its own curve. Its 13 px letters are 39 units wide. */
function nameBeside(svg, where) {
    const { x: right, y } = label(svg, 'feeder'), left = right - 39, points = pieces(one(svg, 'feeder'))[0], axis = label(svg, '100 A').x, amps = num(one(svg, 'amps'), 'x1'), near = [];
    for (let i = 1; i < points.length; i++) { const [[x0, y0], [x1, y1]] = [points[i - 1], points[i]]; for (let h = y - 10; h <= y; h++) if (y1 > y0 && h >= y0 && h <= y1) near.push(x0 + (h - y0) / (y1 - y0) * (x1 - x0)); }
    assert(near.length, where + ': the curve of the feeder does not pass its name'); const gap = Math.min(...near) - right; assert(gap >= 2.5 && gap <= 8, `${where}: the name of the feeder is ${gap.toFixed(1)} units from its curve`);
    assert(left - axis >= 3, `${where}: the name of the feeder touches the axis`); assert(amps < left - 3 || amps > right + 3, `${where}: the line of the current runs through the name of the feeder`);
}
function trip(html) {
    const page = open(html), say = () => page.el('trip37-say').textContent, dark = [], longest = [];
    page.starts('trip37-say');
    for (const feeder of WAYS) for (const main of WAYS) for (const amps of LOOK) {
        for (const id of ['feeder-' + feeder, 'main-' + main, 'amps-' + amps]) page.press('trip37-' + id);
        const whole = page.el('trip37-view').innerHTML, [left, svg] = whole.split('<g data-part="curves"'), [F, M] = [DEVICES.feeder[feeder], DEVICES.main[main]], f = amps === BUS ? Infinity : waits(F, amps), m = waits(M, amps), where = `feeder ${feeder}, main ${main}, ${amps} A`, [toAmps, toSecs] = axes(svg);
        assert.equal(say(), after(f, m, amps), where); longest.push(say().length); if (m <= f && m < Infinity) dark.push(`${feeder} ${main} ${amps}`);
        const marks = oneLine(left, say(), amps, where), high = +/viewBox="0 0 340 ([\d.]+)"/.exec(left)[1], rows = [...page.el('trip37-places').innerHTML.matchAll(/top:([\d.]+)%;height:([\d.]+)%[^>]*aria-label="([^"]+)" id="trip37-amps-(\d+)"/g)];
        assert.deepEqual(rows.map(r => +r[4]), [...LOOK].reverse(), where + ': the buttons on the drawing'); marks.forEach((y, i) => near((+rows[i][1] + rows[i][2] / 2) / 100 * high, y, 1, `${where}: the button of ${rows[i][3]}`)); assert.deepEqual(rows.map(r => r[3]), [...LOOK].reverse().map(a => `${a === BUS ? 'Short circuit on the bus' : a === 1080 ? 'Start of the fan' : 'Short circuit in the cable'}, ${comma(a)} A`));
        for (const [row, on] of [['feeder', feeder], ['main', main], ['amps', amps]]) for (const v of { feeder: WAYS, main: WAYS, amps: LOOK }[row]) assert.equal(page.pressed(`trip37-${row}-${v}`), v === on, `${where}: the button ${v}`);
        near(toAmps(num(one(svg, 'amps'), 'x1')) / amps, 1, 0.01, where + ': the line of the current'); label(svg, comma(amps) + ' A');
        nameBeside(svg, where);
        for (const [name, d, t] of [['feeder', F, f], ['main', M, m]]) {
            const dot = marked(svg, 'dot-' + name); assert.equal(dot.length, t === Infinity ? 0 : 1, `${where}: the dot of the ${name}`); if (dot.length) { near(toAmps(num(dot[0], 'cx')) / amps, 1, 0.01, where); near(toSecs(num(dot[0], 'cy')) / t, 1, 0.03, `${where}: the height of the dot of the ${name}`); }
            // The curve at 60 currents. Right at a corner, both heights are drawn, so stay away from it.
            for (let e = 2.025; e < 5; e += 0.05) { const a = 10 ** e, t = waits(d, a), corner = [d.from, d.fault, d.now].some(c => c && Math.abs(Math.log10(c) - e) < 0.01); if (corner) continue; const got = readCurve(svg, name, a); if (t === Infinity) assert.equal(got, Infinity, `${where}: the ${name} at ${comma(a)} A`); else near(got / t, 1, 0.04, `${where}: the curve of the ${name} at ${comma(a)} A`); }
        }
    }
    assert.deepEqual(dark, WAYS.flatMap(f => [...LOOK.slice(2).map(a => `${f} shipped ${a}`), `${f} study ${BUS}`]), 'the states in which the whole building is dark'); room(page, Math.max(...longest));
    assert(waits(DEVICES.main.shipped, 3000) > 80, 'at 3,000 A, the main as shipped looks fine'); assert.deepEqual(WAYS.map(w => waits(DEVICES.main[w], BUS)), [0.02, 0.3]);

    // The curve, part by part.
    const steps = page.shows['read37-curve'], parts = [null, [400, 2400], [2400, 4000], [4000, 100000]]; assert.equal(steps.length, 4);
    steps.forEach((step, i) => {
        const [toAmps] = axes(step.svg); near(readCurve(step.svg, 'curve', 1200) / waits(DEVICES.feeder.study, 1200), 1, 0.03, `step ${i + 1}: the curve`); if (!parts[i]) { assert.equal(marked(step.svg, 'part').length, 0); return; }
        const xs = pieces(one(step.svg, 'part'))[0].map(p => toAmps(p[0])); near(Math.min(...xs) / parts[i][0], 1, 0.01, `step ${i + 1}: where the part begins`); near(Math.max(...xs) / parts[i][1], 1, 0.02, `step ${i + 1}: where the part ends`); assert(step.text.includes(comma(parts[i][0]) + ' A'), `step ${i + 1}`);
    });
    // The table of the study beside the breaker.
    const way = page.shows['way37-steps'], rows = d => ['400 A', d.heat / 2400 ** 2 + ' s', '2,400 A', d.wait ? d.wait + ' s' : 'none', comma(d.now) + ' A'], side = (svg, right) => texts(svg).filter(t => /^(?:[\d,.]+ (?:A|s)|none)$/.test(t.words) && (t.x > 175) === right).map(t => t.words); assert.equal(way.length, 4);
    way.forEach((step, i) => { assert.deepEqual(side(step.svg, false), rows(DEVICES.feeder.study), `picture ${i + 1}: the table`); assert.deepEqual(side(step.svg, true), rows(i ? DEVICES.feeder.study : DEVICES.feeder.shipped), `picture ${i + 1}: the breaker`); assert.equal(says(step.svg, 'arc flash label'), i === 3); });
    const differ = rows(DEVICES.feeder.study).filter((v, i) => v !== rows(DEVICES.feeder.shipped)[i]).length; assert.equal(differ, 3); assert.match(way[0].text, /Three of them differ/);
    const start = d => (d.heat / 1080 ** 2).toFixed(2); tells(page, `= ${start(DEVICES.feeder.study)}\\ \\text{s}`, `With the 0.5 s from the factory it would be ${start(DEVICES.feeder.shipped)} s.`, `A fault on the bus now lasts ${Math.round(0.3 / 0.02)} times as long.`, 'That takes 0.02 s as shipped and 0.3 s with the study.', 'Many switchboards are tested for only 0.05 s, and not every breaker lets you switch the instantaneous part off.', 'For 400 A that is 600 A, and the start takes 1,080 A.', 'Our curve is simplified and has straight parts.', 'We assume two things: the breaker needs 0.02 s to open, and the long-time delay is the waiting time at six times the pickup.', 'The other delays already include the time to open.', 'lists a 400 A sensor for this family, and a third one explains the 80%.');
    task(page, 'study-37-4-p1', 8 * 9600 ** 2 / 4000 ** 2); task(page, 'study-37-4-p2', 9 * 1200 ** 2 / 2400 ** 2);
}

/* Each lesson says once, early and in plain words, whose rules these are. */
function owner(html) {
    const start = plain(html.split('data-kind="predict"')[0]); assert.equal(start.split('U.S. Department of Defense').length, 2, 'the owner of the rules is not named once before the first question');
    assert.match(start, /the local electrical code/); assert.match(start, /the rules of one owner/); assert.match(start, /invented/); assert(!/\b(?:NEC|NFPA|IEEE)\b/.test(plain(html)), 'a number or a name from a standard that nobody here has read');
}

const CHECKS = { panel: [PANEL, panel], line: [LINE, line], study: [STUDY, study], trip: [TRIP, trip], owner1: [PANEL, owner], owner2: [LINE, owner], owner3: [STUDY, owner], owner4: [TRIP, owner] }, PAGES = Object.fromEntries([PANEL, LINE, STUDY, TRIP].map(f => [f, read(f)]));
const PLANTED = [
    ['panel', 'places 1 and 2 are on two phases', 'PHASES[Math.floor(place / 2) % 3]', 'PHASES[place % 3]'],
    ['panel', 'the neutral is the sum of the currents', '- a * b - b * c - c * a', '+ a * b + b * c + c * a'],
    ['panel', 'the imbalance counts from the smallest phase', 'Math.max(...va.map(v => Math.abs(v - mean)))', 'Math.min(...va.map(v => Math.abs(v - mean)))'],
    ['panel', 'a swap inside one phase is not named', "same = phase(place);", "same = '';"],
    ['panel', 'the bars have another scale than the axis', 'A.text(X(v), 124, comma(v)', 'A.text(X(v * 1.1), 124, comma(v)'],
    ['panel', 'the outline follows the bar', 'X(BEFORE.va[i]) - X(0)', 'X(v) - X(0)'],
    ['panel', 'the page begins with an old result', 'id="panel37-say">Imbalance 38.5%', 'id="panel37-say">Imbalance 35.8%'],
    ['panel', 'the demand counts the outlets in full', "['Outlets, small appliances', 60, 25]", "['Outlets, small appliances', 60, 100]"],
    ['panel', 'the spare is left out', 'SPARE = 1.15, PER_FOOT', 'SPARE = 1, PER_FOOT'],
    ['panel', 'the bright part stands in the bar of another phase', 'phase(marked) === PHASES[i]) {', 'i === 0) {'],
    ['panel', 'the bright part is as long as the circuit that was there first', 'const part = LOADS[order[marked]][1]; out', 'const part = LOADS[0][1]; out'],
    ['panel', 'the edges of the band are drawn too wide', '1 + k * LIMIT / 100)), 18,', '1 + k * LIMIT / 50)), 18,'],
    ['line', 'the generator runs all the time', "runs = !follow(sheet(s, 'F3'), utility)('ATS', 'normal'),", 'runs = true,'],
    ['line', 'the generator starts only without the utility', "runs = !follow(sheet(s, 'F3'), utility)('ATS', 'normal'),", 'runs = !s.U,'],
    ['line', 'the transfer switch goes over to a dead side', "side = runs && follow(sheet(s, 'F3'), sources)('ATS', 'standby') ? 'G' : 'F3'", "side = runs ? 'G' : 'F3'"],
    ['line', 'an open breaker carries voltage', "if (p.key === 'breaker' && !p.open) join(q.a, q.b);", "if (p.key === 'breaker') join(q.a, q.b);"],
    ['line', 'the band is missing below T2', "if (p.key === 'xfmr_dy' && any) go([x, y - 35], [x, y + 35]);", "if (p.key === 'xfmr_dy' && any) go([x, y - 35], [x, y]);"],
    ['line', 'the word at the generator does not change', "runs ? 'runs' : 'off', { color: runs ? ON : SOFT }", "'off', { color: runs ? ON : SOFT }"],
    ['line', 'the feeder F2 begins behind F1', '[[155, 165], [155, 170]]', '[[155, 220], [155, 170]]'],
    ['line', 'a reading step lights the wrong part', "[['MSB', 'M'], 'Find the bus.'", "[['MSB', 'F1'], 'Find the bus.'"],
    ['line', 'the current of T1 is worked out for one phase', '= 1{,}804\\ \\text{A} \\]', '= 3{,}125\\ \\text{A} \\]'],
    ['study', 'the impedances are added as lengths', 't.phase / Math.hypot(t.r + FEEDER.r, t.x + FEEDER.x)];', 't.phase / (t.z + Math.hypot(FEEDER.r, FEEDER.x))];'],
    ['study', 'resistance and reactance are swapped', 'return { phase, z, r, x: r * XR };', 'return { phase, z, r: r * XR, x: r };'],
    ['study', 'the rating of DP is drawn at another place', "['DP', 22]", "['DP', 25]"],
    ['study', 'the sentence compares with another rating', 'a > BOARDS[i][1] * 1000', 'a > BOARDS[i][1] * 1100'],
    ['study', 'the outline follows the slider', 'before = faults(START)', 'before = faults(percent)'],
    ['study', 'the result stands before the question', '<p>Set the slider to 4%.', '<p>With 4%, MSB sees 45.1 kA. Set the slider to 4%.'],
    ['study', 'the feeder begins at zero', 'A.line(X(mr), Y(mx), X(mr + fr), Y(mx + fx), { color: K.violet', 'A.line(X(0), Y(0), X(fr), Y(fx), { color: K.violet'],
    ['study', 'the ohms of T1 do not fit its percent', 'With 5.75% of it, 15.93 V,', 'With 5.75% of it, 27.60 V,'],
    ['study', 'the load of the feeder is above its rating', "used(180, 300, 400, 'feeder')", "used(180, 500, 400, 'feeder')"],
    ['trip', 'the feeder carries the fault on the bus', "amps === BUS && name === 'feeder' ? Infinity : time(d, amps)", 'time(d, amps)'],
    ['trip', 'the open main is drawn closed', 'scale: 0.8, open: o.main,', 'scale: 0.8, open: false,'],
    ['trip', 'the bus is live behind an open main', 'on = [true, !o.main, !o.main,', 'on = [true, true, true,'],
    ['trip', 'the highest current is at the far end of the cable', 'FAULTS = [20000, 8000, 5000, 3000]', 'FAULTS = [3000, 5000, 8000, 20000]'],
    ['trip', 'the flash stands at another place', 'amps === s.amps ? A.circle(27, y, 10', 'amps === 3000 && s.amps !== START ? A.circle(27, y, 10'],
    ['trip', 'the buttons lie beside their places', '((y - TALL / 2 + 1) / HIGH * 100)', '((y - TALL / 2 + 11) / HIGH * 100)'],
    ['trip', 'the time falls with the current and not with its square', 'd.tr * (6 * d.Ir / amps) ** 2', 'd.tr * (6 * d.Ir / amps)'],
    ['trip', 'the study leaves the instantaneous part of the main on', 'study: { Ir: 1600, tr: 8, Isd: 6400, tsd: 0.3, Ii: Infinity }', 'study: { Ir: 1600, tr: 8, Isd: 6400, tsd: 0.3, Ii: 12800 }'],
    ['trip', 'the shipped feeder waits for the start', 'shipped: { Ir: 400, tr: 0.5, Isd: 2400, tsd: 0, Ii: 600 }', 'shipped: { Ir: 400, tr: 0.5, Isd: 2400, tsd: 0, Ii: 1200 }'],
    ['trip', 'the chart is drawn higher than its axis', 'points.map(([amps, s]) => [X(amps), Y(s)])', 'points.map(([amps, s]) => [X(amps), Y(s) - 6])'],
    ['trip', 'the short-time step of the curve is missing', 'if (d.Isd < d.Ii && d.Ii < Infinity) points.push([d.Ii, time(d, d.Isd)]);', ''],
    ['trip', 'a dot without a trip', 'if (t < Infinity) out.push(A.circle(x, Y(t)', 'out.push(A.circle(x, Y(Math.min(t, 1000))'],
    ['trip', 'the table and the breaker already agree', "sheet(RIGHT, 'breaker', shipped, false, true)", "sheet(RIGHT, 'breaker', study, false, true)"],
    ['trip', 'the name of the feeder stands far from its curve', "s.feeder === 'study' ? [X(630), 117]", 'false ? [X(630), 117]'],
    ['trip', 'the name of the feeder touches the axis', '[X(600) - 4, Y(0.3) + 4]', '[X(600) - 7.5, Y(0.3) + 4]'],
    ['trip', 'the wrong part of the curve is lit', 'c.slice(2, 5), c.slice(4)', 'c.slice(1, 4), c.slice(4)'],
    ['owner3', 'the owner of the rules is not named', 'come from manuals of the U.S. Department of Defense.', 'come from the usual manuals.'],
    ['owner2', 'a rule of a standard that nobody has read', 'A real building has to meet the local electrical code.', 'A real building has to meet the local electrical code, which is the NEC.']
];
for (const [file, check] of Object.values(CHECKS)) check(PAGES[file]);
for (const [name, what, from, to] of PLANTED) {
    const [file, check] = CHECKS[name], html = PAGES[file];
    assert.equal(html.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
    assert.throws(() => check(html.replace(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
}

// ---------- In a browser ----------
/* Each look opens a lesson in a small window, brings the top of the lab to the top and taps. */
const LOOKS = {
    line: [LINE, 'line37-lab', async ({ press, tapDrawn, seen, read }) => {
        for (const id of ['line37-F3', 'line37-E1', 'line37-U', 'line37-GB', 'line37-reset']) { await press(id); await seen('after ' + id, '#line37-view svg', '#' + id, '#line37-say'); }
        await tapDrawn('#line37-view svg', 240, 295); assert.equal(await read('#line37-say'), 'EM is off. The generator stays off, because F3 still has power.', 'a tap on the drawn breaker E1'); await seen('after a tap on E1', '#line37-view svg', '#line37-say');
        await tapDrawn('#line37-view svg', 90, 20); assert.equal(await read('#line37-U'), 'Utility off', 'a tap on the drawn utility');
    }],
    panel: [PANEL, 'panel37-lab', async ({ press, seen, read }) => {
        await seen('at the start', '#panel37-1', '#panel37-12', '#panel37-bars svg', '#panel37-say');
        for (const id of ['panel37-2', 'panel37-5', 'panel37-1', 'panel37-3', 'panel37-9', 'panel37-11']) { await press(id); await seen('after ' + id, '#' + id, '#panel37-bars svg', '#panel37-say'); }
        assert.equal(await read('#panel37-say'), 'Imbalance 0.0%. Neutral 0.0 A. Panel total 11,700 VA.');
    }],
    study: [STUDY, 'fault37-lab', async ({ slide, seen, read }) => {
        for (const z of [4, 5.25, 7, 3]) { await slide('fault37-z', z); await seen(`at ${z}%`, '#fault37-view svg', '#fault37-z', '#fault37-z-val', '#fault37-say'); }
        assert.equal(await read('#fault37-say'), 'Both boards get more than they are rated for.');
    }],
    trip: [TRIP, 'trip37-lab', async ({ press, tapDrawn, seen, read }) => {
        for (const id of ['trip37-feeder-study', 'trip37-amps-5000', 'trip37-main-study', 'trip37-amps-20000', 'trip37-amps-1080']) { await press(id); await seen('after ' + id, '#trip37-view svg', '#' + id, '#trip37-say'); }
        // A tap on the drawing itself, at the height of each place.
        for (const [y, start] of [[93, 'The fault on the bus is 25,000 A.'], [165, 'The fault in the cable is 20,000 A.'], [210, 'The fault in the cable is 8,000 A.'], [255, 'The fault in the cable is 5,000 A.'], [300, 'The fault in the cable is 3,000 A.'], [345, 'The motor start is 1,080 A.']]) { await tapDrawn('#trip37-view svg', 27, y); assert((await read('#trip37-say')).startsWith(start), `a tap at ${y} of the drawing`); await seen('after a tap at ' + y, '#trip37-view svg', '#trip37-say'); }
    }]
};
const HIDES = [
    ['line', 'the buttons stand below each other', 'repeat(auto-fit,minmax(max(70px,25% - 5px),1fr))', '1fr'],
    ['line', 'the symbols of the drawing do not answer a tap', 'flip(key);\n        const whole', 'const whole'],
    ['panel', 'the circuits stand in one column', 'grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr)', 'grid-template-columns:1fr'],
    ['study', 'the drawing pushes the sentence out of the window', 'width: 340, height: 369, title:', 'width: 340, height: 620, title:'],
    ['trip', 'the places on the drawing are too small for a finger', 'TALL = 45,', 'TALL = 38,'],
    ['trip', 'the buttons do not lie on the drawing', '<div style="position:relative;max-width:430px;', '<div style="position:relative;padding-top:40px;max-width:430px;']
];
const once = ([name, what, from]) => assert.equal(PAGES[LOOKS[name][0]].split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
HIDES.forEach(once);      // also without a browser, so that a changed page does not break the browser part unnoticed
console.log(`PASS - lessons 37-1 to 37-4: 66 swaps in the panel, 128 states of the one-line diagram, 17 impedances at two boards, 24 states of two trip curves and the one-line diagram beside them, and every practice answer against a second calculation. ${PLANTED.length} planted mistakes are noticed.`);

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
    const visit = async ([file, lab, act]) => {
        const [, module, lesson] = /module-(\d+)\/lesson-(\d+)/.exec(file).map(Number), page = await app.newPage({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block' }), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-${module}/lesson-${lesson}`);
            await page.waitForSelector(`.lesson-content[data-module="${module}"][data-lesson="${lesson}"] #${lab} svg`); await page.waitForTimeout(600);
            const top = () => page.evaluate(lab => document.getElementById(lab).scrollIntoView({ block: 'start', behavior: 'instant' }), lab); await top(); await page.waitForTimeout(200);
            /* Each of these has to lie in the window as a whole, and nothing of the page may cover it. */
            const seen = async (where, ...what) => {
                await page.waitForTimeout(120);
                const hidden = await page.evaluate(([what, lab]) => what.filter(selector => {
                    const e = document.querySelector(selector); if (!e) return true;
                    const r = e.getBoundingClientRect(), box = document.getElementById(lab), free = y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return hit && box.contains(hit); };
                    return !r.height || r.top < 0 || r.bottom > innerHeight || !free(r.top + 1) || !free(r.bottom - 1);
                }), [what, lab]);
                assert.deepEqual(hidden, [], `${where}: out of view`);
                // Every button that is in view is free and large enough for a finger.
                const small = await page.evaluate(lab => [...document.querySelectorAll(`#${lab} button`)].filter(b => {
                    const r = b.getBoundingClientRect(); if (r.top < 0 || r.bottom > innerHeight) return false;
                    return r.height < 43.5 || r.width < 43.5 || [[0.1, 0.2], [0.9, 0.2], [0.5, 0.5], [0.1, 0.8], [0.9, 0.8]].some(([x, y]) => !b.contains(document.elementFromPoint(r.left + x * r.width, r.top + y * r.height)));
                }).map(b => b.id), lab); assert.deepEqual(small, [], `${where}: covered or too small`); looked++;
            };
            const tapDrawn = async (selector, x, y) => { const at = await page.evaluate(([selector, x, y]) => { const m = document.querySelector(selector).getScreenCTM(); return [m.a * x + m.e, m.d * y + m.f]; }, [selector, x, y]); await page.mouse.click(...at); await page.waitForTimeout(80); };
            const slide = (id, value) => page.evaluate(([id, value]) => { const e = document.getElementById(id); e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, value]);
            await act({ press: id => page.click('#' + id), tapDrawn, slide, seen, read: async selector => (await page.textContent(selector)).replace(/[\u00a0\u202f]/g, ' ').replace(/\u2060/g, '').replace(/\s+/g, ' ').trim() }); assert.deepEqual(errors, [], file);
        } finally { await page.close(); }
    };
    try {
        for (const look of Object.values(LOOKS)) await visit(look);
        const good = looked;
        for (const [name, what, from, to] of HIDES) {
            plant = [LOOKS[name][0], from, to, false];
            await assert.rejects(visit(LOOKS[name]), e => e.code === 'ERR_ASSERTION', `not noticed in the browser: ${what}`);
            assert(plant[3], `the browser never got the page with "${what}"`); plant = null;
        }
        console.log(`PASS - in a window of 390 by 664, drawing, button and sentence are in view together after each of ${good} taps. ${HIDES.length} planted mistakes are noticed.`);
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

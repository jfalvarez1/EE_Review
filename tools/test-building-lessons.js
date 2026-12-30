#!/usr/bin/env node
'use strict';

// Lessons 37-1 to 37-5: the power system of a building, from the list of loads to the settings of a breaker, and a ghost voltage.
//
//   37-1  the panel after each of the 66 swaps of two circuits, and after the two swaps that the text names. The neutral
//         current is added up from three arrows. The bars are read from their own axis. The demand and the size window.
//         Every load is worked out from the values of its data sheet or document, and the table of sources has to show them.
//   37-2  the one-line diagram in all 128 states of its six breakers and the utility. A second model decides which panel is on
//         and whether the generator runs: it runs exactly when the side of F3 is dead. The broad band has to lie on
//         every live part and on no dead one. E1 is the only single breaker that turns off the servers and nothing else.
//   37-3  the fault current at both boards at each of the 71 steps of the slider, worked out in per unit from the heat of the
//         transformer and the ohms of the cable maker. From 5.2% down, the panel is above its rating, and the switchboard never is.
//         The correction for the ratio of reactance to resistance changes no result of the lab. The six parts of a study.
//   37-4  both trip curves with their settings and six currents. The currents follow from the losses and the impedance of the
//         transformer and from the ohms of the cable. The curves and the dots are read back from the chart, and a
//         second model takes the heat that a cable may get. The drawn breakers have to be open where the sentence says so,
//         nothing below an open breaker may be drawn live, and each button has to lie on its place in the drawing.
//   37-5  the voltages of the text and of the table, from the admittances of the cable and of the meter. tools/test-meter-panel.js
//         checks the two figures. The lesson says what is assumed and what "Take C2 out" means.
//         Nothing on the page, and nothing in the interview case about it, may take a low reading or a dark light for a dead
//         wire: the lesson shows the live wire behind a broken ground, and each such reading ends with a wire that counts as live.
//   all   the practice questions, the results that stand in the page before a script runs, and the sentences about the owner's rules.
//
//   --browser   opens the lessons in a window as small as a phone (390 by 664). After each tap the drawing, the button and the
//          sentence have to be in view together, no button may lie under the round arrow, and a tap on a drawn breaker has to work.
//
// No check here can see whether a sentence about a real building is true.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const PANEL = 'lessons/module-37/lesson-01.html', LINE = 'lessons/module-37/lesson-02.html', STUDY = 'lessons/module-37/lesson-03.html', TRIP = 'lessons/module-37/lesson-04.html', GHOST = 'lessons/module-37/lesson-05.html';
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
/* What the data sheets and the documents say. Each value stands in the table of the lesson with a link to its source. */
const SHEET = {
    light: 0.60, led: 40, outside: 83.4, outlets: 2.50, room: 65.06, main: { outlets: 1.30, room: 50.18 }, open: 3.25, tons: [90, 30000], band: [400, 520, 150000], unit: { tons: 25, volts: 460, amps: 51.8 }, lift: { volts: 460, amps: 65 }, fan: 92.6, heater: 4500,
    dishwasher: [208, 30.5], copier: 1800, microwave: [120, 13.4], refrigerator: [115, 6.3], coffee: [120, 12.1], computer: 2.4, screen: 0.58, network: 660
};
const SOURCES = [
    ['Lighting of an office', '0.60 W/ft²', 'www.energy.ca.gov/sites/default/files/2025-07/CEC-400-2025-010'], ['Lithonia CPX', '40 W, 120 V', 'lowes.com'], ['RAB WPLED80Y', '83.4 W', 'cloudapp.azure.com'], ['Outlets of an enclosed office', '2.50 W/ft²', 'wbdg.org'], ['Data room', '65.06 W/ft²', 'wbdg.org'],
    ['Cooling of an office', '90 tons for 30,000 ft²', 'Mechanical_Space_Allocations.pdf'], ['LENNOX LCT302H5', '25 tons, 460 V, 51.8 A', 'lennox.com'], ['Elevator for 2,500 lb', '460 V, 65 A', 'tarrantcountytx.gov'], ['Greenheck SQ-95', '92.6 W', 'greenheck.com'],
    ['Rheem ELD52', '4,500 W', 'thdstatic.com'], ['Hobart LXeR', '208 V, 30.5 A', 'hobartcorp.com'], ['Canon DX C5870i', '1,800 W', 'oip.manual.canon/'], ['Panasonic NE-1054', '120 V, 13.4 A', 'webstaurantstore.com'], ['True T-23DT', '115 V, 6.3 A', 'truemfg.com'],
    ['Bunn CW15-APS', '120 V, 12.1 A', 'shopify.com'], ['Computer and screen', '2.4 A and 0.58 A, voltage not given', 'ufs_3_501_01_2026.pdf'], ['UniFi USW-Pro-48-PoE', '660 W', 'ui.com']
];
const times = ([volts, amps]) => volts * amps, three = m => Math.sqrt(3) * m.volts * m.amps, whole = x => Math.round(x + 1e-9), desk = 120 * (SHEET.computer + 2 * SHEET.screen);
const CIRCUITS = [
    ['Copier', SHEET.copier], ['Microwave', times(SHEET.microwave)], ['Lights east', 30 * SHEET.led], ['Desks west', 3 * desk], ['Refrigerator', times(SHEET.refrigerator)], ['Lights west', 20 * SHEET.led],
    ['Coffee', times(SHEET.coffee)], ['Desks east', 3 * desk], ['Desks north', 2 * desk], ['Lights outside', 10 * SHEET.outside], ['Network', SHEET.network], ['Exhaust fans', 4 * SHEET.fan]
].map(([name, va]) => [name, whole(va)]);
/* The number of rooftop units follows from the floor. */
const unitsFor = feet => Math.ceil(feet * SHEET.tons[0] / SHEET.tons[1] / SHEET.unit.tons);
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
        // The four largest circuits can meet on one phase, and that bar has to end before the axis does.
        const axis = [...svg.matchAll(/<line\b[^>]*>/g)].map(m => m[0]).filter(t => num(t, 'y1') === 105 && num(t, 'y2') === 105); assert.equal(axis.length, 1); assert(value(num(axis[0], 'x2')) >= sum(CIRCUITS.map(c => c[1]).sort((a, b) => b - a).slice(0, 4)), where + ': the axis is too short for the longest bar');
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
    const start = verify(CIRCUITS, 'at the start'); let swaps = 0, best = 100;
    for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
        const order = [...CIRCUITS]; [order[i], order[j]] = [order[j], order[i]];
        tap(i); assert.equal(say(), `Place ${i + 1} is marked. The bright part of bar ${ON[i]} is its ${comma(CIRCUITS[i][1])} VA. Tap the circuit to swap it with.`); assert(page.pressed(`panel37-${i + 1}`), `place ${i + 1} is not lit`);
        {   // The bright part ends where the bar of its phase ends, and it is as long as the circuit is large.
            const svg = page.el('panel37-bars').innerHTML, value = scaleOf([0, 2000, 4000, 6000].map(v => [label(svg, comma(v)).x, v])), part = one(svg, 'share'), bar = one(svg, 'phase-' + ON[i]), to = value(num(part, 'x') + num(part, 'width'));
            assert.equal(num(part, 'y'), num(bar, 'y'), `the bright part of place ${i + 1} is in another bar`); near(to, start.va['ABC'.indexOf(ON[i])], 2, `the end of the bright part of place ${i + 1}`); near(to - value(num(part, 'x')), CIRCUITS[i][1], 2, `the length of the bright part of place ${i + 1}`);
        }
        tap(j); assert(!page.pressed(`panel37-${i + 1}`) && !page.pressed(`panel37-${j + 1}`), 'a place stays lit'); best = Math.min(best, verify(order, `after ${i + 1} and ${j + 1}`, ON[i] === ON[j] ? ON[i] : '').off);
        if (swaps++ % 2) page.press('panel37-reset'); else { tap(j); tap(i); }
        near(panelOf(CIRCUITS).off, start.off, 0, 'the start'); assert.match(say(), /Imbalance 43\.2%/, `back after ${i + 1} and ${j + 1}`);
    }
    assert(best > 5, 'one swap is enough'); tells(page, 'One swap is not enough.');
    // The way that the text describes.
    const order = [...CIRCUITS], steps = [[1, 6], [7, 11]].map(([i, j]) => { tap(i - 1); tap(j - 1); [order[i - 1], order[j - 1]] = [order[j - 1], order[i - 1]]; return verify(order, `the way of the text, ${i} and ${j}`); });
    const [middle, end] = steps, and = va => `${comma(va[0])}, ${comma(va[1])} and ${comma(va[2])} VA`, ends = end.va.map(v => Math.abs(v - end.mean) / end.mean * 100); assert(middle.off > 5 && ends.every(off => off <= 5), 'the way of the text does not end in the band');
    tells(page, 'swap 1 with 6, then 7 with 11.', `The first swap moves ${comma(CIRCUITS[0][1] - CIRCUITS[5][1])} VA from phase A to phase C, and the imbalance is then ${middle.off.toFixed(1)}%.`, `After the second, the phases carry ${and(end.va)}. The imbalance is ${end.off.toFixed(1)}%`, `The total is ${comma(start.total)} VA after every swap.`,
        `The current in phase A falls from ${(start.va[0] / 120).toFixed(1)} A to ${(end.va[0] / 120).toFixed(1)} A, and the neutral falls from ${start.neutral.toFixed(1)} A to ${end.neutral.toFixed(1)} A.`, `At the start, the mean of ${and(start.va)} is ${comma(start.mean)} VA.`,
        `Phase A is ${comma(start.va[0] - start.mean)} VA above it. That gives ${comma(start.va[0] - start.mean)} ÷ ${comma(start.mean)} = ${(start.off / 100).toFixed(3)}, or ${start.off.toFixed(1)}%.`, `The one called Desks west has three desks with two screens each.`, `At 120 V, that is 3 × 120 V × (2.4 A + 2 × 0.58 A) = ${comma(3 * desk)} VA`, 'Can you make all three bars end in the green band'); near(start.va[0] - start.mean, start.off / 100 * start.mean, 1e-6, 'phase A is the farthest from the mean');
    room(page, 80);

    // The demand of the building and the sizes that fit.
    const FLOOR = 20000, k = x => whole(x / 1000), units = unitsFor(FLOOR), each = k(three(SHEET.unit)), small = 2 * (SHEET.copier + times(SHEET.microwave) + times(SHEET.refrigerator) + times(SHEET.coffee)), lift = three(SHEET.lift);
    const loads = {
        Lighting: [k(SHEET.light * FLOOR + 10 * SHEET.outside), 75], 'Outlets, small appliances': [k(SHEET.outlets * FLOOR + small), 25], 'Air conditioning': [units * each, 70], 'Elevator, fans': [k(lift + 4 * SHEET.fan), 30],
        'Water heaters, dishwasher': [k(2 * SHEET.heater + times(SHEET.dishwasher)), 80], 'Data room': [k(SHEET.room * 200), 100]
    }, figure = page.el('demand37-figure').innerHTML, all = sum(Object.values(loads).map(l => l[0])), demand = sum(Object.values(loads).map(l => l[0] * l[1])) / 100, spare = demand * 1.15;
    assert.equal(marked(figure, 'listed').length, 6); label(figure, `${demand} of ${all} kVA`);
    // How the text gets from the floor to the list. The count of units has to hold for the whole band of the chart.
    const need = FLOOR * SHEET.tons[0] / SHEET.tons[1], [low, high] = SHEET.band.slice(0, 2).map(t => t * FLOOR / SHEET.band[2]); for (const t of [low, need, high]) assert.equal(Math.ceil(t / SHEET.unit.tons), units, `the units for ${t} tons`);
    tells(page, `That gives ${SHEET.light * FLOOR / 1000} kW, or ${SHEET.light * FLOOR / SHEET.led} LED panels of 40 W. With ten lights of ${Math.round(SHEET.outside)} W outside, the line has ${loads.Lighting[0]} kVA`, `That is ${SHEET.outlets * FLOOR / 1000} kW. A desk with a computer and two screens takes ${Math.round(desk)} VA, so this is enough for ${Math.floor(SHEET.outlets * FLOOR / desk)} desks.`, `add ${k(small)} kVA, so this line has ${loads['Outlets, small appliances'][0]} kVA`,
        `the same agency plans ${Math.round(SHEET.room)} W for each square foot. Ours has 200 square feet, which takes ${loads['Data room'][0]} kVA`, `One ton carries away about 3.5 kW of heat.`, `Our 20,000 square feet then need ${need} tons.`, `${need} ÷ 25 = ${need / 25}, so the building gets three.`, `√3 × 460 V × 51.8 A = ${comma(three(SHEET.unit))} VA, or about ${each} kVA. Together, the units take 3 × ${each} = ${units * each} kVA.`, `25 × 3.5 = ${25 * 3.5} kW`, `from ${Math.round(low)} to ${Math.round(high)} tons. Three units have ${units * SHEET.unit.tons} tons and cover all of it.`,
        `draws 65 A at 460 V while it runs. It uses three phases too, so that is √3 × 460 V × 65 A = ${comma(lift)} VA, or ${(lift / 1000).toFixed(1)} kVA`, `the line has ${loads['Elevator, fans'][0]} kVA`, 'Where a source gives only watts, we count 1 W as 1 VA.',
        `For the main equipment of the building, the agency plans ${SHEET.main.outlets.toFixed(2)} W and ${Math.round(SHEET.main.room)} W. In an open office, it plans ${SHEET.open} W instead of ${SHEET.outlets.toFixed(2)} W.`, 'Each choice leads to the same transformer.', `a dishwasher of ${(times(SHEET.dishwasher) / 1000).toFixed(1)} kVA make ${loads['Water heaters, dishwasher'][0]} kVA`, `The list adds up to ${all} kVA.`); assert.equal(units, 3);
    // Whichever of the values for outlets and data rooms counts, the same size is the smallest that is large enough, and it stays below the limits. One ton is 12,000 Btu in an hour, and one Btu is 1,055.06 J.
    for (const w of [SHEET.outlets, SHEET.open, SHEET.main.outlets]) for (const r of [SHEET.room, SHEET.main.room]) { const need = 1.15 * (demand - (loads['Outlets, small appliances'][0] - k(w * FLOOR + small)) * 0.25 - (loads['Data room'][0] - k(r * 200))); assert(need > 150 && need <= 225, `with ${w} W and ${r} W, another size fits`); }
    near(12000 * 1055.06 / 3600 / 1000, 3.5, 0.05, 'one ton in kilowatts');
    // The table of sources: every value above, and a link behind each.
    const rows = [...html.matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => m.slice(1)); assert.equal(rows.length, SOURCES.length, 'the rows of the table of sources');
    for (const [part, value, host] of SOURCES) { const row = rows.filter(r => plain(r[0]).startsWith(part)); assert.equal(row.length, 1, `the row "${part}"`); assert.equal(plain(row[0][1]), value, part); const link = /<a href="(https:\/\/[^"]+)" target="_blank" rel="noopener">/.exec(row[0][2]); assert(link && link[1].includes(host), `the link of ${part}`); }
    const wide = marked(figure, 'listed'), used = marked(figure, 'counts'), unit = num(wide[2], 'width') / loads['Air conditioning'][0];
    Object.entries(loads).forEach(([name, [kva, percent]], i) => { label(figure, name); label(figure, `${kva} × ${percent}% = ${kva * percent / 100} kVA`); near(num(wide[i], 'width') / unit, kva, 0.2, name); near(num(used[i], 'width') / unit, kva * percent / 100, 0.2, name); });
    const sizes = page.el('sizes37-figure').innerHTML, kva = scaleOf([0, 150, 225, 300, 500].map(v => [label(sizes, String(v)).x, v])), fits = one(sizes, 'allowed');
    near(kva(num(fits, 'x')), spare, 1, 'the lower end of the window'); near(kva(num(fits, 'x') + num(fits, 'width')), 240, 1, 'the upper end of the window');
    for (const v of [150, 225, 300, 500]) assert(texts(sizes).some(t => t.words === (v < spare ? 'too small' : v > 12 * FLOOR / 1000 || v >= 300 && v > 0.7 * all ? 'too large' : 'fits') && Math.abs(t.x - label(sizes, String(v)).x) < 1), `the word below ${v} kVA`);
    const amps = volts => 225000 / 3 / (volts / Math.sqrt(3));
    tells(page, 'about 1,860 m²', `${demand} × 1.15 = ${+spare.toFixed(3)}, so about ${Math.round(spare)} kVA`, 'that is 120 to 200 kVA', '20,000 × 12 = 240,000 VA, or 240 kVA', `0.70 × ${all} = ${+(0.7 * all).toFixed(1)} kVA`, `the building needs ${Math.round(spare)} kVA`, `needs up to ${Math.round(demand)} kVA at one time`, `is ${Math.round(spare)} kVA and the transformer is rated for 225 kVA, that leaves ${225 - Math.round(spare)} kVA`, `{\\sqrt{3} \\times 480\\ \\text{V}} = ${amps(480).toFixed(1)}\\ \\text{A}`, `At 208 V, the current would be ${amps(208).toFixed(1)} A`, `the demand is ${(demand / all * 100).toFixed(1)}% of the listed power`, `would give ${demand} × 1.15 × 1.15 × 1.15 = ${(demand * 1.15 ** 3).toFixed(1)} kVA, and 225 kVA would look too small.`); assert(spare > 120 && spare < 200 && 150 < demand && 300 > 240 && 300 > 0.7 * all && 300 > all && 500 < 2 * all, 'a reason under the first question is not true'); assert(demand * 1.15 ** 3 > 225 && demand * 1.15 < 225, 'only the spare counted three times makes 225 kVA look too small');
    near(FLOOR * 0.3048 ** 2, 1860, 5, 'the floor in square meters');
    task(page, 'study-37-1-p1', panelTask([4800, 4200, 3600])); task(page, 'study-37-1-p2', (200 * SHEET.led * 0.75 + 2 * SHEET.heater * 0.8) / 1000);
}
const panelTask = va => { const mean = sum(va) / 3; return Math.max(...va.map(v => Math.abs(v - mean))) / mean * 100; };

// ---------- 37-2 ----------
/* The table at the end of a lesson. Each row has a part, a value and a link to the place where the value stands. */
function fromSources(page, rows) {
    const end = page.html.split('<h3>Where the numbers come from</h3>'); assert.equal(end.length, 2, 'no table with the sources'); assert(!/<h[23]\b|class="card"/.test(end[1].split('<script>')[0]), 'the lesson does not end with the sources');
    const found = [...end[1].split('</table>')[0].matchAll(/<tr><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><td>([\s\S]*?)<\/td><\/tr>/g)].map(m => m.slice(1)); assert.equal(found.length, rows.length, 'the rows of the table with the sources');
    rows.forEach(([part, value, host], i) => { assert.equal(plain(found[i][0]).trim(), part); assert.equal(plain(found[i][1]).trim(), value, part); assert.equal((/<a href="https:\/\/([^/"]+)\//.exec(found[i][2]) || [])[1], host, part + ': the link'); });
    assert(!/our own example|example values?/.test(page.words), 'the lesson calls a value its own example');
}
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
        // The data sheet of T2 names 4.8%. Its label stands between the size and the voltage of T2, left of the symbol.
        const [size, percent, volts] = ['75 kVA', '4.8%', '208Y/120 V'].map(w => label(view, w)); assert(size.x === percent.x && percent.x === volts.x && size.y < percent.y && percent.y < volts.y && volts.x < 90, where + ': the labels of T2'); label(view, '1,500 kVA, 5.75%');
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
    // The data sheet of T2 has 90 A and 208 A.
    assert.deepEqual([current(75, 480), current(75, 208)].map(Math.round), [90, 208]); assert(steps[1].text.includes('its size and its impedance'));
    // What is missing: the drawing has no short-circuit current, no ampere beside a breaker and no 480 V beside T2.
    const drawn = texts(svg()).map(t => t.words); assert(!drawn.some(w => /\bkA\b|\bft\b|kcmil/.test(w))); assert.deepEqual(drawn.filter(w => /\d A$/.test(w)), ['480 V, 2,000 A']); assert.deepEqual(drawn.filter(w => /\d V\b/.test(w)), ['12.47 kV to 480Y/277 V', '480 V, 2,000 A', '208Y/120 V']);
    tells(page, 'The 5.75% beside T1 and the 4.8% beside T2 are their impedances.', 'The first, the second and the last one are missing.', 'The third one is almost complete. Only the 480 V on the upper side of T2 is not written beside it.', 'The fourth one is incomplete, because MP and EM have no voltage beside them.', 'We chose the 1,500 kVA of T1 and the 2,000 A of the bus for this exercise.');
    fromSources(page, [['T1, impedance', '5.75%', 'www.smu.edu'], ['T1, voltage of the utility', '12.47 kV', 'www.smu.edu'], ['T2', '75 kVA, 480 V to 208Y/120 V, 4.8%, 90 A and 208 A', 'www.fptonline.com']]);
    task(page, 'study-37-2-p1', current(112.5, 208)); task(page, 'study-37-2-p2', 3 * 480 / Math.sqrt(3) * 2);
}

// ---------- 37-3 ----------
/* The data of the sources: the heat of the transformer at full load in watts, the ohms for 1,000 ft of the cable, and the ratings of the boards in amperes. */
const HEAT = 8590, CABLE = { r: 0.062, x: 0.041, feet: 55 }, RATED = [65000, 25000], BASE = 480 ** 2 / 1.5e6;
/* In per unit: the voltage, the current and the power of the transformer at full load are 1. So its resistance is the share of the power that turns into heat. The feeder is divided by the base impedance. */
const inUnits = (percent, heat = HEAT, ohms = CABLE.r) => { const z = percent / 100, r = heat / 1.5e6; return { z, r, x: Math.sqrt(z ** 2 - r ** 2), fr: ohms / 1000 * CABLE.feet / BASE, fx: CABLE.x / 1000 * CABLE.feet / BASE }; };
/* Amperes at MSB and DP. */
function boards(percent, heat, ohms) {
    const amps = 1.5e6 / 3 / (480 / Math.sqrt(3)), p = inUnits(percent, heat, ohms);
    return [amps / p.z, amps / Math.hypot(p.r + p.fr, p.x + p.fx)];
}
/* Reactance divided by resistance at MSB and DP. */
const ratios = (percent, heat) => { const p = inUnits(percent, heat); return [p.x / p.r, (p.x + p.fx) / (p.r + p.fr)]; };
/* Paper TP-6 of the Defense Department: a molded-case breaker for more than 20 kA is tested at a ratio of 4.9. At a higher ratio, the current counts as this much more. Its Table 3 gives 1.133 for a ratio of 9.95 and 1.215 for 19.98. */
const TESTED = 4.9, swing = ratio => 1 + Math.exp(-Math.PI / ratio), factor = ratio => Math.max(1, swing(ratio) / swing(TESTED));
near(factor(9.95), 1.133, 0.0005, 'Table 3 of the paper'); near(factor(19.98), 1.215, 0.0005, 'Table 3 of the paper');
/* Copper has less resistance when it is cooler. The table of the cable maker is for 75 degrees. */
const COOL = CABLE.r * (234.5 + 25) / (234.5 + 75);
function study(html) {
    const page = open(html), say = () => page.el('fault37-say').textContent, first = boards(5.75), both = [], single = [];
    page.starts('fault37-say'); page.starts('fault37-z-val');
    const control = /<input[^>]*id="fault37-z"[^>]*>/.exec(html)[0]; assert.deepEqual(['min', 'max', 'step', 'value'].map(a => num(control, a)), [3.5, 7, 0.05, 5.75]);
    for (let step = 70; step <= 140; step++) {
        const z = step / 20;
        page.set('fault37-z', z);
        const svg = page.el('fault37-view').innerHTML, now = boards(z), over = now.map((a, i) => a > RATED[i]), where = z.toFixed(2) + '%', value = scaleOf([0, 20, 40, 60].map(v => [label(svg, String(v)).x, v]));
        assert.deepEqual(now.map((a, i) => a * factor(ratios(z)[i]) > RATED[i]), over, `${where}: the correction for the ratio changes a result of the lab`);
        assert.equal(page.el('fault37-z-val').textContent, where); label(svg, 'impedance ' + where);
        ['MSB', 'DP'].forEach((n, i) => {
            const bar = one(svg, 'bar-' + n), old = one(svg, 'before-' + n), limit = one(svg, 'rating-' + n);
            near(value(num(bar, 'x')), 0, 0.01, n); near(value(num(bar, 'x') + num(bar, 'width')), now[i] / 1000, 0.05, `${where}: the bar of ${n}`); near(value(num(old, 'x') + num(old, 'width')), first[i] / 1000, 0.05, `${where}: the outline of ${n}`); assert(num(bar, 'x') + num(bar, 'width') <= 340, `${where}: the bar of ${n} leaves the picture`); near(value(num(limit, 'x1')), RATED[i] / 1000, 0.05, `${where}: the rating of ${n}`);
            const written = /<text\b[^>]*data-mark="reads-[^>]*>/.exec(svg) && texts(svg).find(t => attr(t.tag, 'data-mark') === 'reads-' + n).words;
            assert.equal(written, `${(now[i] / 1000).toFixed(1)} kA, ${over[i] ? 'above' : 'below'} the rating`, where); assert.equal(parseFloat(written) > RATED[i] / 1000, over[i], `${where}: the printed number of ${n} is on the other side of the rating`); label(svg, `rating ${RATED[i] / 1000} kA`);
        });
        assert(!over[0], where + ': the switchboard is above its rating'); assert.equal(say(), over[1] ? 'Only DP gets more than it is rated for.' : 'Both currents are below the ratings.', where);
        if (over[1]) single.push(z); else both.push(z);
    }
    assert.equal(both[0], 5.25, 'the lowest impedance at which both boards are fine'); assert.equal(both.length, 36); assert.equal(single.at(-1), 5.2, 'the highest impedance at which DP is above its rating');
    const five = boards(5), least = boards(5.25), lowest = boards(3.6), low = boards(5.75 * (1 - 0.075)), beside = boards(5.3), cool = boards(5.75, HEAT / 2), kA = a => (a / 1000).toFixed(1), left = (now, i) => ((RATED[i] - now[i]) / 1000).toFixed(1); assert.deepEqual([...first, ...five, ...lowest, ...low].map(kA), ['31.4', '23.4', '36.1', '25.7', '50.1', '31.4', '33.9', '24.7']);
    // Two utilities print the current for 1,500 kVA and 480 V.
    near(five[0], 36101, 20, 'the table of SNOPUD for 5%'); near(lowest[0], 50119, 5, 'the table of PVREA for 3.6%');
    near(five[0] / first[0], 1.15, 0.001, '15% more'); near(five[1] / first[1], 1.10, 0.001, '10% more'); assert(low[0] < RATED[0] && low[1] < RATED[1]); assert(lowest[1] > RATED[1] && lowest[1] < 35000 && lowest[0] < RATED[0]);
    const step = (heat, ohms) => Array.from({ length: 71 }, (_, i) => (70 + i) / 20).find(z => boards(z, heat, ohms)[1] <= RATED[1]);      // the lowest step of the slider that DP can take
    tells(page, `The switchboard can handle a short-circuit current of ${RATED[0] / 1000} kA, and the panel ${RATED[1] / 1000} kA.`, `are made for ${RATED[0] / 1000} kA. We assume that its breakers were chosen to match, so MSB is rated for ${RATED[0] / 1000} kA.`, `The breakers of DP can interrupt ${RATED[1] / 1000} kA.`, 'As a rule, it is the rating of its weakest part.', 'metal touches metal without an arc',
        `At 5%, only DP is above its rating. MSB sees ${kA(five[0])} kA and DP ${kA(five[1])} kA. In this model, both currents are below the ratings at 5.25% and above. But at 5.25%, DP has only about ${left(least, 1)} kA left, and running motors or a cooler cable can use that up.`, 'the current at MSB rises by 15%, and the one at DP only by 10%', 'With 5%, it is 1,804 A ÷ 0.05 = 36,080 A.', `about ${kA(first[1])} kA`,
        `MSB then sees ${kA(lowest[0])} kA, still below its ${RATED[0] / 1000} kA. DP sees ${kA(lowest[1])} kA. It would need breakers for 35 kA`, `5.75 × 0.925 = ${(5.75 * 0.925).toFixed(2)}%. In this model, MSB then sees ${kA(low[0])} kA and DP ${kA(low[1])} kA. Both are below the ratings, but DP only by ${left(low, 1)} kA.`, `At 5.30% it shows almost the same, ${kA(beside[0])} kA and ${kA(beside[1])} kA.`,
        `With half of it, the current would be ${kA(cool[1])} kA.`, `At 25 °C, it has less resistance, and the current would be ${kA(boards(5.75, HEAT, COOL)[1])} kA.`, `the lowest impedance for DP would rise from ${both[0]}% to ${step(HEAT / 2)}% with half the heat and to ${step(HEAT, COOL)}% with the cooler cable.`, 'In the lab, DP is above its rating at 5.2%, and MSB is far below its own.', 'so its currents are too low.', 'The 55 ft, the breakers of MSB and the loads in the study are our assumptions.');
    // The correction for the ratio. A switchboard for 35 kA passes the simple comparison and fails with the factor.
    const [high, small] = ratios(5.75), adjusted = first[0] * factor(high); assert(first[0] < 35000 && adjusted > 35000 && adjusted < RATED[0] && small < TESTED); assert(ratios(5.75, HEAT / 2)[0] > high && boards(3.5)[0] * factor(ratios(3.5, HEAT / 2)[0]) < RATED[0], 'MSB has no room for a transformer with less heat'); near(factor(high), 1.133, 0.0005, 'the factor for MSB'); near(high, 10, 0.05, 'the ratio at MSB');
    tells(page, `this ratio is ${TESTED} if the rating is above 20 kA`, `= ${small.toFixed(2)}, so nothing changes`, `= ${high.toFixed(2)}. For a ratio of about 10, the factor is ${factor(high).toFixed(3)}, and ${kA(first[0])} × ${factor(high).toFixed(3)} = ${kA(adjusted)} kA.`, `A switchboard for 35 kA would look good enough next to ${kA(first[0])} kA, but it would not be.`, 'In the lab, the correction changes no result.'); assert(page.asked.find(a => a.id === 'study-37-3-p2').question.endsWith(', without the correction for the ratio of reactance to resistance?'), 'the question for the lowest impedance does not say which currents count');
    // The answer does not stand in front of the question.
    const [before, after] = page.words.split('Check your answer'); assert(!/36\.1|36,\d\d\d|25\.7|5\.25|5\.2%/.test(before) && /36\.1/.test(after), 'the result stands before the question');

    // The two impedances as arrows: r to the right, x up.
    const walk = page.el('walk37-figure').innerHTML, ends = n => pieces(one(walk, n))[0], [t0, t1] = ends('transformer'), [f0, f1] = ends('feeder'), [b0, b1] = ends('both'), u = inUnits(5.75), [z, r, x, fr, fx] = [u.z, u.r, u.x, u.fr, u.fx].map(v => v * BASE * 1000), unit = (t0[1] - t1[1]) / x, mm = v => v.toFixed(3);
    for (const [a, b, what] of [[t1, f0, 'the feeder begins where T1 ends'], [t0, b0, 'both begin at 0'], [f1, b1, 'both end at one place']]) near(Math.hypot(a[0] - b[0], a[1] - b[1]), 0, 0.2, what);
    near((t1[0] - t0[0]) / unit, r, 0.05, 'the resistance of T1'); near((f1[0] - f0[0]) / unit, 3.41, 0.05, 'the resistance of the feeder'); near((f0[1] - f1[1]) / unit, 2.255, 0.05, 'the reactance of the feeder');
    const direct = Math.hypot(r + fr, x + fx), long = Math.hypot(fr, fx), volt = 480 / Math.sqrt(3); label(walk, mm(z) + ' mΩ'); label(walk, mm(direct) + ' mΩ'); const name = label(walk, `feeder, ${mm(long)} mΩ`); assert(name.x > t0[0] || name.x < t0[0] - 95, 'the name of the feeder crosses the axis'); near(volt / direct * 1000, first[1], 1, 'ohms and per unit agree');
    tells(page, `is ${volt.toFixed(2)} V. With 5.75% of it, ${mm(0.0575 * volt)} V, the current is 1,804.2 A.`, `or ${mm(z)} mΩ.`, `no more than ${comma(HEAT)} W at full load`, `= ${mm(r)}\\ \\text{m}\\Omega`, `The reactance of T1 is then ${mm(x)} mΩ, because`, `${mm(x + fx)} ÷ ${mm(r + fr)} =`, `${mm(x)} ÷ ${mm(r)} =`, `0.062 × 55 = ${fr.toFixed(2)} mΩ`, `0.041 × 55 = ${mm(fx)} mΩ`, `The sum is ${mm(r + fr)} mΩ to the right and ${mm(x + fx)} mΩ up, and the straight line is ${mm(direct)} mΩ long.`, `= ${comma(first[1])} A, about`, `${mm(z)} + ${mm(long)} = ${mm(z + long)} mΩ and only ${(volt / (z + long)).toFixed(1)} kA`);

    const steps = page.shows['study37-steps']; assert.equal(steps.length, 6); assert.deepEqual(steps.map(s => /model|normal|fault currents|Set|arc flash|report/.exec(s.title)[0]), ['model', 'normal', 'fault currents', 'Set', 'arc flash', 'report']);
    label(steps[2].svg, kA(first[0]) + ' kA'); label(steps[2].svg, kA(first[1]) + ' kA');
    const marks = texts(steps[2].svg).filter(t => t.words === 'rating').map(t => t.x - 120); assert.equal(marks.length, 2); near(marks[0] / marks[1], RATED[0] / RATED[1], 0.01, 'the two ratings in step 3');
    // The bar of each board in step 3 has the scale of its rating.
    const bars = [...steps[2].svg.matchAll(/<rect\b[^>]*>/g)].map(m => m[0]).filter(t => num(t, 'x') === 120 && num(t, 'height') === 18).map(t => num(t, 'width')); assert.equal(bars.length, 2); bars.forEach((w, i) => near(w / marks[i], first[i] / RATED[i], 0.01, 'a bar in step 3'));
    fromSources(page, [['T1, impedance', '5.75%, with 7.5% more or less accepted', 'www.smu.edu'], ['The offer', '5% and 36,101 A', 'www.snopud.com'], ['Lowest impedance', '3.6% and 50,119 A', 'pvrea.coop'], ['Heat of T1', '8,590 W at most', 'www.clarkpublicutilities.com'], ['Feeder, copper 4/0', '0.062 Ω and 0.041 Ω for 1,000 ft', 'cabletechsupport.southwire.com'], ['Breakers for a panel', '25 kA and 35 kA at 480Y/277 V', 'cache.industry.siemens.com'], ['Bus bars of MSB', '65 kA', 'www.iemfg.com'], ['Correction for the ratio', '4.9 in the test, factor 1.133', 'www.wbdg.org']]); tells(page, 'The ohms of the feeder are for 75 °C and a conduit that is not magnetic.');
    const loads = texts(steps[1].svg).map(t => /^load ([\d,]+) A, (?:bus|feeder) ([\d,]+) A$/.exec(t.words)).filter(Boolean).map(m => m.slice(1).map(v => +v.replace(',', ''))); assert.equal(loads.length, 2); assert(loads.every(([load, most]) => load < most) && loads[1][0] < loads[0][0] && loads[0][0] < first[0] * 0.0575, 'the normal loads of step 2'); assert.match(steps[2].text, /between all three phases, between two of them, and from one phase to ground\. The highest and the lowest value both count/);
    tells(page, 'the author of the study is a registered professional engineer', 'The department\'s rules name all three.', 'for systems of up to 225 A');
    const amps = 1e6 / 3 / (480 / Math.sqrt(3)); task(page, 'study-37-3-p1', amps / 0.0575 / 1000); task(page, 'study-37-3-p2', amps / RATED[1] * 100);
}

// ---------- 37-4 ----------
/* The source data. The transformer has 1,500 kVA, 5.75% and at most 8,590 W of load loss. The cable has 0.025 ohm of resistance and 0.039 ohm of reactance in 1,000 ft. The motor and the main breaker are from their data sheet and catalog. */
const T1 = { va: 1.5e6, volts: 480, percent: 5.75, loss: 8590 }, FAN_CABLE = { r: 0.025, x: 0.039 }, MOTOR = { runs: 170, starts: 1120, locked: 27 }, MAIN = { amps: 1600, at3: 36, top: 15 }, OPENS = 0.03, PLACES = [25, 100, 200, 300];
/* The fault current behind so many feet of cable, rounded to 100 A. */
function faultAt(feet) {
    const phase = T1.volts / Math.sqrt(3), full = T1.va / 3 / phase, r = T1.loss / 3 / full ** 2, x = Math.sqrt((T1.percent / 100 * phase / full) ** 2 - r ** 2);
    return Math.round(phase / Math.hypot(r + FAN_CABLE.r * feet / 1000, x + FAN_CABLE.x * feet / 1000) / 100) * 100;
}
/* A cable may take the same heat, current squared times seconds, at each current of the long-time part. */
const mainHeat = MAIN.at3 * (3 * MAIN.amps) ** 2, DEVICES = {
    feeder: { shipped: { from: 400, heat: 0.5 * 2400 ** 2, fault: 2400, wait: 0, now: 600 }, study: { from: 400, heat: 4 * 2400 ** 2, fault: 2400, wait: 0.1, now: 4000 } },
    main: { shipped: { from: MAIN.amps, heat: mainHeat, fault: 4 * MAIN.amps, wait: 0.3, now: MAIN.top * MAIN.amps }, study: { from: MAIN.amps, heat: mainHeat, fault: 4 * MAIN.amps, wait: 0.3 } }
};
function waits(d, amps) {
    if (amps <= d.from) return Infinity;
    if (d.now && amps >= d.now) return OPENS;
    return amps >= d.fault ? Math.max(OPENS, d.wait) : d.heat / amps ** 2;
}
const BUS = faultAt(0), LOOK = [MOTOR.starts, ...[...PLACES].reverse().map(faultAt), BUS], feetOf = amps => PLACES.find(ft => faultAt(ft) === amps), WAYS = ['shipped', 'study'], secs = t => +t.toPrecision(4) + ' s';
function after(f, m, amps) {
    if (amps === BUS) return `The fault on the bus is ${comma(BUS)} A. The feeder does not carry it. The main opens after ${secs(m)}, and the whole building is dark.`;
    const first = amps === MOTOR.starts ? `The motor start is ${comma(MOTOR.starts)} A.` : `The fault ${feetOf(amps)} ft from the switchboard is ${comma(amps)} A.`;
    if (amps === MOTOR.starts && f > 10) return `${first} The feeder would open after ${secs(f)}. The start is over by then, so both stay closed.`;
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
    const chosen = marked(svg, 'fault'), free = marked(svg, 'place'); assert.equal(chosen.length, amps === MOTOR.starts ? 0 : 1, where + ': the flash'); assert.equal(chosen.length + free.length, LOOK.length - 1, where + ': the places');
    // From the switchboard to the fans, every place is lower and its current is smaller.
    const places = [...LOOK].reverse().map(a => label(svg, comma(a) + ' A').y); assert.deepEqual(places, [...places].sort((a, b) => a - b), where + ': the order of the places');
    const marks = [...chosen, ...free].map(c => num(c, 'cy')).sort((a, b) => a - b); marks.forEach((y, i) => near(places[i], y, 13, `${where}: the current beside place ${i + 1}`)); assert(marks[0] > mainAt && marks[0] < feederAt && marks[1] > feederAt, where + ': the first place is on the bus');
    // The length of the cable stands right above the current that belongs to it, beside the same place.
    PLACES.forEach((ft, i) => { const y = label(svg, ft + ' ft').y, below = label(svg, comma(faultAt(ft)) + ' A').y - y; assert(below >= 13 && below <= 18, `${where}: ${ft} ft and its current are ${below} units apart`); near(y, marks[i + 1], 13, `${where}: the length beside place ${i + 2}`); });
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
        assert.deepEqual(rows.map(r => +r[4]), [...LOOK].reverse(), where + ': the buttons on the drawing'); marks.forEach((y, i) => near((+rows[i][1] + rows[i][2] / 2) / 100 * high, y, 1, `${where}: the button of ${rows[i][3]}`)); assert.deepEqual(rows.map(r => r[3]), [...LOOK].reverse().map(a => `${a === BUS ? 'Short circuit on the bus' : a === MOTOR.starts ? 'Start of the fan' : `Short circuit in the cable after ${feetOf(a)} ft`}, ${comma(a)} A`));
        for (const [row, on] of [['feeder', feeder], ['main', main], ['amps', amps]]) for (const v of { feeder: WAYS, main: WAYS, amps: LOOK }[row]) assert.equal(page.pressed(`trip37-${row}-${v}`), v === on, `${where}: the button ${v}`);
        near(toAmps(num(one(svg, 'amps'), 'x1')) / amps, 1, 0.01, where + ': the line of the current'); label(svg, comma(amps) + ' A');
        nameBeside(svg, where);
        for (const [name, d, t] of [['feeder', F, f], ['main', M, m]]) {
            const dot = marked(svg, 'dot-' + name); assert.equal(dot.length, t === Infinity ? 0 : 1, `${where}: the dot of the ${name}`); if (dot.length) { near(toAmps(num(dot[0], 'cx')) / amps, 1, 0.01, where); near(toSecs(num(dot[0], 'cy')) / t, 1, 0.03, `${where}: the height of the dot of the ${name}`); }
            // The curve at 60 currents. Right at a corner, both heights are drawn, so stay away from it.
            for (let e = 2.025; e < 5; e += 0.05) { const a = 10 ** e, t = waits(d, a), corner = [d.from, d.fault, d.now].some(c => c && Math.abs(Math.log10(c) - e) < 0.01); if (corner) continue; const got = readCurve(svg, name, a); if (t === Infinity) assert.equal(got, Infinity, `${where}: the ${name} at ${comma(a)} A`); else near(got / t, 1, 0.04, `${where}: the curve of the ${name} at ${comma(a)} A`); }
        }
    }
    // Before the study, the main is wrong only close to the board. From 100 ft on it looks fine.
    assert.deepEqual(dark, WAYS.flatMap(f => [`${f} shipped ${faultAt(25)}`, `${f} shipped ${BUS}`, `${f} study ${BUS}`]), 'the states in which the whole building is dark'); room(page, Math.max(...longest));
    assert.deepEqual(PLACES.map(ft => waits(DEVICES.main.shipped, faultAt(ft))), [OPENS, 0.3, 0.3, 0.3], 'the main before the study at the four places'); assert.deepEqual(WAYS.map(w => waits(DEVICES.main[w], BUS)), [OPENS, 0.3]);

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
    const start = d => (d.heat / MOTOR.starts ** 2).toFixed(2), full = T1.va / Math.sqrt(3) / T1.volts; assert(MOTOR.locked > +start(DEVICES.feeder.study) && MAIN.amps < full);
    tells(page, `= ${start(DEVICES.feeder.study)}\\ \\text{s}`, `With the 0.5 s from the factory, the breaker would wait only ${start(DEVICES.feeder.shipped)} s.`, `The data sheet allows that for ${MOTOR.locked} s when the motor is warm. The breaker opens after ${(+start(DEVICES.feeder.study)).toFixed(1)} s, so it is fast enough.`, `A solid short circuit on the bus now lasts ${Math.round(0.3 / OPENS)} times as long.`, `That takes ${OPENS} s before the study and 0.3 s after it.`,
        `The breaker is made for 400 A. The fan has a motor of 150 horsepower (HP), which is about ${Math.round(150 * 0.7457)} kW at its shaft. It needs ${MOTOR.runs} A.`, `The main breaker is made for ${comma(MAIN.amps)} A. This is less than the ${comma(full)} A of the transformer, so the main limits what the building can draw.`, `Its instantaneous part still stands at the highest value, ${MAIN.top} times ${comma(MAIN.amps)} A, or ${comma(MAIN.top * MAIN.amps)} A.`,
        `The current there is ${comma(faultAt(25))} A, and the instantaneous part of the main begins at ${comma(MAIN.top * MAIN.amps)} A.`, `At 200 ft, with ${comma(faultAt(200))} A, the main stays closed before the study.`, `Here it is ${OPENS} s for both breakers.`, 'The cable, its length, the settings of the study, the setting of the main before the study and the 0.03 s of the feeder breaker are our own choice.', 'copper conductors of 600 kcmil, about 304 mm²', 'Many switchboards are tested for only 0.05 s, and not every breaker lets you switch the instantaneous part off.', `For 400 A that is 600 A, and the start takes ${comma(MOTOR.starts)} A.`, 'Our curve is simplified and has straight parts.', 'We take the long-time delay as the waiting time at six times the pickup.', 'The other delays already include it.', 'All of them are solid ones, without an arc,',
        `with ${MAIN.at3} s at three times its pickup. That is at 3 × ${comma(MAIN.amps)} = ${comma(3 * MAIN.amps)} A. At half of it, ${comma(1.5 * MAIN.amps)} A, the main waits four times as long, 4 × ${MAIN.at3} = ${mainHeat / (1.5 * MAIN.amps) ** 2} s.`, 'lists a 400 A sensor for this family, and a third one explains the 80%.');
    // An arc on the bus draws less than a solid short circuit. The first formula is the one in the guide that the table names, and it gives the lowest value, for 480 V in a box with gaps of 25 and 32 mm. Its own example is 16.761 kA for 30 kA. The upper value is from the newer formulas, worked out outside of this file.
    const arc = (kA, gap) => 10 ** (-0.097 + 0.662 * Math.log10(kA) + 0.0966 * 0.48 + 0.000526 * gap + 0.5588 * 0.48 * Math.log10(kA) - 0.00304 * gap * Math.log10(kA)), ARC = [16, 25], opensAt = MAIN.top * MAIN.amps / 1000; near(arc(30, 25), 16.761, 0.001, 'the example of the guide');
    assert.equal(Math.round(arc(BUS / 1000, 32)), ARC[0]); assert(ARC[0] < opensAt && opensAt < ARC[1] && ARC[1] < BUS / 1000, 'the arc can be on both sides of the instantaneous part');
    tells(page, `For this bus, the usual formulas give about ${ARC[0]} to ${ARC[1]} kA. If the arc stays below ${comma(opensAt * 1000)} A, the main waited 0.3 s for it before the study too. If it is above, its heat grows by a factor of about ${Math.round(0.3 / OPENS)}`, 'If the current of the arc is above this pickup, the breaker opens at once.', 'An arc that would have reached the old instantaneous pickup now burns longer and releases more heat.');
    task(page, 'study-37-4-p1', mainHeat / 4000 ** 2); task(page, 'study-37-4-p2', 9 * 1200 ** 2 / 2400 ** 2);
    // The table of the sources: each value stands in a row with its document. Only the ABB catalog has no link.
    const table = /<h3>Where the numbers come from<\/h3>\s*<table[\s\S]*?<tbody>([\s\S]*?)<\/tbody>/.exec(html), sources = table[1].split('</tr>').slice(0, -1).map(r => r.split('</td>').slice(0, -1)); assert(sources.every(r => r.length === 3));
    const SOURCES = [['static.raptorsupplies.com', '150 HP', `${MOTOR.runs} A`, `${comma(MOTOR.starts)} A`, `${MOTOR.locked} s`], ['www.se.com', '400 A', '0.5 s', '2,400 A', '600 A'], ['1SDC200023D0204', `${comma(MAIN.amps)} A`, `${MAIN.at3} s at three times the pickup`], ['ABB catalog', `${comma(4 * MAIN.amps)} A`, '0.3 s', `${comma(MAIN.top * MAIN.amps)} A`], ['ABB catalog, page 3/38', `${OPENS} s`], ['brainfiller.com', '16 to 25 kA, our calculation'], ['www.smu.edu', `${T1.percent}%`], ['www.clarkpublicutilities.com', `${comma(T1.loss)} W`], ['cabletechsupport.southwire.com', `${FAN_CABLE.r} Ω`, `${FAN_CABLE.x} Ω`, '1,000 ft']]; tells(page, 'The ohms of the cable are for 75 °C and a conduit that is not magnetic.');
    assert.equal(sources.length, SOURCES.length); SOURCES.forEach(([from, ...values], i) => { const cell = sources[i][2].replace(/<wbr>/g, ''); assert(cell.includes(from), `row ${i + 1} of the sources: ${from}`); assert.equal(cell.includes('<a href="https://'), from.includes('.'), `row ${i + 1}: the link`); for (const v of values) assert(plain(sources[i][1]).includes(v), `row ${i + 1} of the sources does not say ${v}`); });
    const old = /\b(?:1,080|180|25,000|20,000|8,000|5,000|3,000|3,200) A\b|\b0\.02 s\b|as shipped has an|our own example|0\.03 s at most|of another make/.exec(page.words + html.split('<script>')[1]); assert(!old, 'a value from before the sources is still there: ' + old);
}

/* Each lesson says once, early and in plain words, whose rules these are. */
function owner(html) {
    const start = plain(html.split('data-kind="predict"')[0]); assert.equal(start.split('U.S. Department of Defense').length, 2, 'the owner of the rules is not named once before the first question');
    assert.match(start, /the local electrical code/); assert.match(start, /the rules of one owner/); assert.match(start, /invented/); assert(!/\b(?:NEC|NFPA|IEEE)\b/.test(plain(html)), 'a number or a name from a standard that nobody here has read');
}

/* The voltage at an open wire: the current through C1, divided by everything that leads from the wire to ground. */
function ghost(html) {
    const page = open(html), W = 2 * Math.PI * 60, volts = ({ feet, per = 20, grounded = true, ratio = 1, leak = Infinity, loz = false }) => { const c = feet * per * 1e-12, [ohms, farads] = loz ? [3e3, 500e-12] : [5e6, 100e-12]; return 120 * Math.hypot(1 / leak, W * c) / Math.hypot(1 / leak + 1 / ohms, W * (c + (grounded ? ratio * c : 0) + farads)); };
    const words = page.words, v = volts({ feet: 50 }), low = volts({ feet: 50, loz: true }), most = 120 * W * 1000e-12;
    tells(page, `the meter shows ${v.toFixed(2)} V on AC volts and ${low.toFixed(1)} V on LoZ. With S1 closed, it shows 120.0 V on both. After the break, it shows ${v.toFixed(2)} V and ${low.toFixed(1)} V again, but now the wire is live.`, `With C2 out, a good ground and S1 open, AC volts shows ${volts({ feet: 50, grounded: false }).toFixed(1)} V.`, `The lab sets it to zero, so ${volts({ feet: 50, grounded: false }).toFixed(1)} V is the most that 50 ft of this cable can make in this lab.`, `= ${(low * 1000).toFixed(1)} mV`, `= ${(most * 1e6).toFixed(2)} µA`, 'The display still says ' + low.toFixed(1) + ' V, but the wire has 120.0 V now.', '120 V ÷ 3 kΩ = 40 mA');
    for (const [per, feet] of [[10, 25], [20, 50], [40, 100]]) { near(volts({ feet: 50, per }), volts({ feet }), 1e-9, 'the slider stands for another cable'); tells(page, `${per} pF ${comma(50 * per)} pF ${feet} ft ${volts({ feet }).toFixed(2)} V ${volts({ feet, loz: true }).toFixed(1)} V`); }
    // Flat cable with an assumed ratio of 4, a leak of 1 MΩ, the error of the display near zero (2% and 3 steps of 0.1 V), and a GFCI against the 40 mA.
    tells(page, `20 pF, flat cable C1 1,000 pF, C2 4,000 pF not in the lab ${volts({ feet: 50, ratio: 4 }).toFixed(2)} V ${volts({ feet: 50, ratio: 4, loz: true }).toFixed(1)} V`, 'For the last row, we assume a C2 four times as large as C1.', `give ${volts({ feet: 50, leak: 1e6 }).toFixed(0)} V on AC volts and ${volts({ feet: 50, leak: 1e6, loz: true }).toFixed(1)} V on LoZ. So the comparison does not prove that a cable is good.`);
    tells(page, `a real meter may show ${Math.max(0, low - 0.02 * low - 0.3).toFixed(1)} V or ${(1.02 * low + 0.3).toFixed(1)} V where the table says ${low.toFixed(1)} V`, 'opens if about 5 mA are missing', 'The trip follows from the two currents. We did not test it.', 'warns against LoZ in circuits that 3 kΩ could damage');
    assert(html.includes('href="#module-27/lesson-34"') && /about 5 mA/.test(plain(read('lessons/module-27/lesson-34.html'))), 'the 5 mA do not stand in Lesson 27-34');
    near(Number(/= (\d+\.\d+)\\ \\text\{V\}/.exec(html)[1]), v, 0.005, 'the worked example');
    // A low reading or a dark light is no proof. The page says so before the first lab, below it and in the list of mistakes.
    assert.match(first(html), /A live wire can give a low reading too/);
    tells(page, 'A low reading never proves that a wire is dead.', 'Whatever the display shows, treat the wire as live and do not touch it.', 'So a dark light never proves that a wire is dead, and the manual says so too. The wire still counts as live.', 'A live wire can show 0.1 V on LoZ, and the detector can stay dark beside it.', 'Whatever we read, we treat the wire as live.', 'After the break, LoZ shows no mark although the wire is live.', 'before the measurement and again after it', 'It reports only AC.', 'a DC voltage or a wire without a voltage give the same result', 'Damaged insulation can look almost like a ghost voltage.', 'We assume that C3 is as large as C1, so 1,000 pF at 50 ft.');
    tells(page, 'So the cut wire is dangerous as well. On AC volts, it is not on ground either.', 'It is the high sensitivity, for outlets with contacts deep inside.');
    // How a wire is shown to be dead: off, locked, tested, with a lesson for each part. A proven meter is no proof of the ground, so the other wires count too. Both lessons have to teach what the page says about them.
    const RULE = 'Only a qualified person can show that it is dead, by switching the power off, locking it off and then testing the wire. Lesson 27-14 has the steps for a power line, and Lesson 27-19 the checks for a meter.', rule = html.split('<p>').find(p => p.includes('Only a qualified person can show that it is dead')) || '';
    tells(page, RULE, 'Lesson 27-19 calls this live, dead, live. It proves the meter, but not the ground at the black probe. So that lesson also measures each wire against every other wire.');
    for (const n of [14, 19]) assert(rule.includes(`<a href="#module-27/lesson-${n}">Lesson 27-${n}</a>`), 'the rule has no link to Lesson 27-' + n);
    const steps = plain(read('lessons/module-27/lesson-14.html')), checks = plain(read('lessons/module-27/lesson-19.html').replace(/&ndash;/g, '-')); assert(/Test before touch\. Test every phase conductor/.test(steps) && /lock/i.test(steps), 'the steps do not stand in Lesson 27-14'); assert(/live, dead, live/i.test(checks) && /test every conductor to earth and to every other conductor, prove the meter again/i.test(checks), 'the checks do not stand in Lesson 27-19');
    // The rule stands right below the first lab, and the word "safe" only where the page takes it back.
    const below = plain(html.slice(html.indexOf('id="ghost37-meter"'), html.indexOf('<h3>Why can a live wire read 0.1 V?</h3>'))); for (const rule of ['A low reading never proves that a wire is dead.', 'treat the wire as live and do not touch it. ' + RULE]) assert(below.includes(rule), 'the rule is not right below the first lab: ' + rule);
    assert.match(first(html), /So a low reading never means that a wire is safe to touch\./); assert.doesNotMatch(words.replace('never means that a wire is safe to touch', '').replace('It is safe if a second try gives 0.1 V again', ''), /\bsafe(?:ly)?\b|harmless/i, 'words that sound like safe to touch');
    // The question about both readings. Its right option does not stand out, and every option has a reason.
    const quiz = /data-answer="(\w)">\s*<p class="cp-q">On a wire, a meter shows 55 V on AC volts and 0\.1 V on LoZ\.[^<]*<\/p>([\s\S]*?)<\/ol>/.exec(html); assert(quiz, 'the question about both readings is missing');
    const options = [...quiz[2].matchAll(/<li data-k="(\w)">([^<]*)<div class="cp-why">([^<]*)<\/div>/g)].map(m => ({ k: m[1], text: m[2].trim(), why: m[3] })), right = options.find(o => o.k === quiz[1]), sizes = options.map(o => o.text.length); assert.equal(options.length, 4);
    assert.match(right.text, /^It can be open or live\. The meter cannot tell$/, 'the right option does not say that the wire can be live'); assert.doesNotMatch(right.text, /ghost|nothing feeds|safe|\bbut\b|because/i, 'the right option'); assert(options.every(o => o.why.length > 40), 'an option without a reason');
    assert(Math.max(...sizes) - Math.min(...sizes) <= 8 && right.text.length < Math.max(...sizes) && right.text.length > Math.min(...sizes), 'the length of an option gives the answer away: ' + sizes); assert.match(options.find(o => /ghost voltage/.test(o.text)).why, /a live wire with a broken ground gives the same two numbers/);
    for (const wrong of [/until the cause is clear/i, /only says that nothing feeds/i, /it was a ghost voltage/i, /(?<!that a |that the )wire is dead(?!\. A live)/i, /calling a wire live/i, /has to decide/i, /\bdefinitely dead\b/i]) assert.doesNotMatch(words.replace(/Calling a wire dead because/, ''), wrong, 'a low reading as a proof');
    task(page, 'ghost-37-5-p1', 120 * W * 1600e-12 * 1e6); task(page, 'ghost-37-5-p2', 120 * W * 1600e-12 * 3e3 * 1000); task(page, 'ghost-37-5-p3', volts({ feet: 30, grounded: false }));
    const before = html.slice(0, html.indexOf('id="ghost37-meter"'));
    assert(before.length < html.indexOf('id="near37-detector"') && !/<svg|<img|<input/.test(before), 'the meter is not the first figure');
    assert.match(first(html), /Everything here is a simulation/); assert.match(first(html), /Tests in a real building are for qualified people/); assert.match(words, /"Take C2 out" does not remove a part\. It stands for another cable, one without a grounded wire\. The line on the right is then a ground outside the cable\./); assert.match(first(html), /its other end is open too/);
    assert(html.includes("meter.mount('ghost37-meter')") && html.includes("meter.detector.mount('near37-detector')"), 'a figure is missing');
    tells(page, 'The 20 pF for each foot is an assumption.', 'about 10 to 40 pF for each foot', 'Fluke did not make or endorse this drawing.', 'The manual does not explain how the detector works. In our lab, we assume');
    assert.match(words, /And someone can close S1 a second later/);
    tells(page, 'The manual calls the detector VoltAlert.'); for (const link of ['https://static.rapidonline.com/pdf/85-3564.pdf', 'https://www.nema.org/docs/default-source/technical-document-library/phantom-voltages_rev_aug_2020.pdf']) assert(html.includes(link), 'the source is missing: ' + link); assert(!/blog\.se\.com/.test(html));
    assert(!/\b(?:NEC|NFPA|IEEE|IEC)\b/.test(words), 'a standard that nobody here has read');
}
/* The text above the first figure. */
function first(html) { return plain(html.slice(0, html.indexOf('id="ghost37-meter"'))); }
/* The interview case about the spare wire: 58 V, 0.3 V on LoZ, and a wire that counts as live whatever the display shows. */
function spare(code) {
    const at = code.indexOf('["A spare wire shows 58 volts"'), answer = [...code.slice(at, code.indexOf(']', at)).matchAll(/"((?:[^"\\]|\\.)*)"/g)][3][1], W = 2 * Math.PI * 60, c = W * 2000e-12;
    assert(at > 0, 'the case is missing'); near(120 * c / Math.hypot(1 / 5e6, 2 * c + W * 100e-12), 58, 0.1, 'the 58 V'); near(120 * c / Math.hypot(1 / 3e3, 2 * c + W * 500e-12), 0.3, 0.05, 'the 0.3 V');
    assert.match(answer, /about 0\.3 V\. A live wire can read that low too, if the ground at the black probe is broken\. So treat the wire as live, whatever the display shows\.$/, 'the first answer of the case does not end with the live wire');
}
const STUDY_JS = 'assets/study.js';

const CHECKS = { ghost: [GHOST, ghost], spare: [STUDY_JS, spare], panel: [PANEL, panel], line: [LINE, line], study: [STUDY, study], trip: [TRIP, trip], owner1: [PANEL, owner], owner2: [LINE, owner], owner3: [STUDY, owner], owner4: [TRIP, owner] }, PAGES = Object.fromEntries([PANEL, LINE, STUDY, TRIP, GHOST, STUDY_JS].map(f => [f, read(f)]));
const PLANTED = [
    ['ghost', 'the table belongs to another cable', '<td>49.13 V</td>', '<td>54.13 V</td>'],
    ['ghost', 'the worked example forgets the resistance', '= 55.40\\ \\text{V}', '= 57.14\\ \\text{V}'],
    ['ghost', 'the answer of the third question forgets the 5 MΩ', 'expected: 81.97,', 'expected: 102.9,'],
    ['ghost', 'the 20 pF look like a fact', 'The 20 pF for each foot is an assumption.', 'Building cable has 20 pF for each foot.'],
    ['ghost', 'C2 looks like a part that someone installed', 'does not remove a part. It stands for another cable, one without a grounded wire.', 'removes the lower capacitor.'],
    ['ghost', 'a dark light as a proof', 'So a dark light never proves that a wire is dead', 'So a dark light proves that a wire is dead'],
    ['ghost', 'the lesson does not say that it is a simulation', 'Everything here is a simulation.', 'You can try this at home.'],
    ['ghost', 'a low reading as a proof', 'A low reading never proves that a wire is dead.', 'So the wire is dead.'],
    ['ghost', 'a low reading on LoZ that calls every wire dead', 'a ghost voltage is the likely cause', 'it was a ghost voltage'],
    ['ghost', 'the reader does not hear of it before the first lab', 'A live wire can give a low reading too.', ''],
    ['ghost', 'a measurement that decides alone', 'but a broken ground can fool it too', 'and it has to decide'],
    ['ghost', 'the row for flat cable belongs to another ratio', '<td>23.40 V</td>', '<td>37.61 V</td>'],
    ['ghost', 'the ratio of 4 looks like a fact', 'For the last row, we assume a C2 four times as large as C1.', 'In flat cable, C2 is four times as large as C1.'],
    ['ghost', 'a leak that looks harmless', '89 V on AC volts and 0.4 V on LoZ', '55 V on AC volts and 0.4 V on LoZ'],
    ['ghost', 'the detector sounds as if it could find DC', 'It reports only AC.', 'It reports every voltage.'],
    ['ghost', 'the test on a known voltage comes only once', 'before the measurement and again after it', 'before the measurement'],
    ['ghost', 'the trip looks like a test that somebody made', 'We did not test it.', ''],
    ['ghost', 'the rule for every reading is missing', ' Whatever the display shows, treat the wire as live and do not touch it.', ''],
    ['ghost', 'the rule below the first lab does not say "do not touch"', 'treat the wire as live and do not touch it.', 'treat the wire as live.'],
    ['ghost', 'the rule ends when somebody has found a cause', 'treat the wire as live and do not touch it.', 'treat the wire as live and do not touch it until the cause is clear.'],
    ['ghost', 'the rule stands only in the list of mistakes', '<h3>What do the two readings tell you?</h3>', '<h3>Why can a live wire read 0.1 V?</h3>'],
    ['ghost', 'a low reading that sounds safe', 'So a low reading never means that a wire is safe to touch.', 'So a low reading means that a wire is safe to touch.'],
    ['ghost', 'the ghost voltage is the right answer', '<li data-k="b">It can be open or live. The meter cannot tell', '<li data-k="b">It is a ghost voltage, so nothing feeds it'],
    ['ghost', 'the letter of the ghost voltage is the right one', 'data-answer="b">\n            <p class="cp-q">On a wire, a meter shows', 'data-answer="a">\n            <p class="cp-q">On a wire, a meter shows'],
    ['ghost', 'the right option is by far the longest', 'It can be open or live. The meter cannot tell', 'It can be open or live. The meter cannot tell, and the two readings alone do not help you'],
    ['ghost', 'the right option is as long as the longest one', 'because the 55 V need a source', 'because 55 V needs a source'],
    ['ghost', 'the rule leaves out the test', 'locking it off and then testing the wire.', 'and locking it off.'],
    ['ghost', 'the rule leaves out the lock', 'by switching the power off, locking it off and then testing', 'by switching the power off and then testing'],
    ['ghost', 'the rule leaves out the switch', 'by switching the power off, locking it off and then testing', 'by locking it off and then testing'],
    ['ghost', 'the steps for a power line look like steps for a building', 'has the steps for a power line, and', 'has the steps, and'],
    ['ghost', 'the rule has no link to the checks for a meter', '<a href="#module-27/lesson-19">Lesson 27-19</a> the checks', 'Lesson 27-19 the checks'],
    ['ghost', 'a proven meter looks like a proof of the ground', ' It proves the meter, but not the ground at the black probe.', ''],
    ['ghost', 'the test against the other wires is missing', ' So that lesson also measures each wire against every other wire.', ''],
    ['ghost', 'the 98.3 V look like the limit of a real meter', 'can make in this lab.', 'can make on this meter.'],
    ['ghost', 'the cut wire looks grounded on AC volts', ' On AC volts, it is not on ground either.', ''],
    ['ghost', 'Hi without the word sensitivity', 'It is the high sensitivity, for outlets', 'It is the setting for outlets'],
    ['spare', 'the case takes a low reading for a dead wire', 'So treat the wire as live, whatever the display shows.', 'Until then, the wire counts as live.'],
    ['ghost', 'the drawing looks like one from the maker', 'Fluke did not make or endorse this drawing.', ''],
    ['panel', 'places 1 and 2 are on two phases', 'PHASES[Math.floor(place / 2) % 3]', 'PHASES[place % 3]'],
    ['panel', 'the neutral is the sum of the currents', '- a * b - b * c - c * a', '+ a * b + b * c + c * a'],
    ['panel', 'the imbalance counts from the smallest phase', 'Math.max(...va.map(v => Math.abs(v - mean)))', 'Math.min(...va.map(v => Math.abs(v - mean)))'],
    ['panel', 'a swap inside one phase is not named', "same = phase(place);", "same = '';"],
    ['panel', 'the bars have another scale than the axis', 'A.text(X(v), 124, comma(v)', 'A.text(X(v * 1.1), 124, comma(v)'],
    ['panel', 'the outline follows the bar', 'X(BEFORE.va[i]) - X(0)', 'X(v) - X(0)'],
    ['panel', 'the page begins with an old result', 'id="panel37-say">Imbalance 43.2%', 'id="panel37-say">Imbalance 42.3%'],
    ['panel', 'the demand counts the outlets in full', "['Outlets, small appliances', 61, 25]", "['Outlets, small appliances', 61, 100]"],
    ['panel', 'the list has two rooftop units', "['Air conditioning', 123, 70]", "['Air conditioning', 82, 70]"],
    ['panel', 'a circuit does not fit its data sheet', "['Microwave', 1608]", "['Microwave', 1500]"],
    ['panel', 'the table names another current than the data sheet', '120 V, 13.4 A', '120 V, 14.3 A'],
    ['panel', 'the axis is too short for the longest bar', "A.line(X(0), 105, X(7000), 105", "A.line(X(0), 105, X(6000), 105"],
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
    ['line', 'T2 has the impedance of T1', "t('T2', 74, 267, '4.8%', { anchor: 'end' })", "t('T2', 74, 267, '5.75%', { anchor: 'end' })"],
    ['line', 'the impedance of T2 is called missing', 'Only the 480 V on the upper side of T2 is not written beside it.', 'The impedance of T2 is not given.'],
    ['line', 'a value has no link to its source', '<td>12.47 kV</td><td><a href="https://www.smu.edu/', '<td>12.47 kV</td><td><a href="#module-37/'],
    ['study', 'the impedances are added as lengths', 't.phase / Math.hypot(t.r + FEEDER.r, t.x + FEEDER.x)];', 't.phase / (t.z + Math.hypot(FEEDER.r, FEEDER.x))];'],
    ['study', 'resistance and reactance are swapped', 'return { phase, z, r, x: Math.sqrt(z * z - r * r) };', 'return { phase, z, r: Math.sqrt(z * z - r * r), x: r };'],
    ['study', 'the resistance of T1 is not taken from its heat', 'r = HEAT / (3 * full * full);', 'r = z / Math.hypot(1, 6);'],
    ['study', 'the heat of T1 is counted for one phase', 'r = HEAT / (3 * full * full);', 'r = HEAT / (full * full);'],
    ['study', 'the feeder has the ohms of 1,000 ft for each 100 ft', 'FEET / 1000 * v', 'FEET / 100 * v'],
    ['study', 'the rating of MSB is the old one', "['MSB', 65]", "['MSB', 35]"],
    ['study', 'the rating of MSB is the old one in step 3', 'fault(118, msb, 65)', 'fault(118, msb, 35)'],
    ['study', 'the breakers of MSB may be weaker than its bus bars', 'We assume that its breakers were chosen to match, so MSB is rated for 65 kA.', 'Its breakers are made for 35 kA.'],
    ['study', 'the factor of the correction belongs to another ratio', 'the factor is 1.133, and 31.4 × 1.133 = 35.6 kA', 'the factor is 1.062, and 31.4 × 1.062 = 33.3 kA'],
    ['study', 'the table names another ratio of the test', '4.9 in the test, factor', '6.6 in the test, factor'],
    ['study', 'the correction is left out where a rating is asked', ', without the correction for the ratio of reactance to resistance?', '?'],
    ['study', 'the sentence names no board', "`Only ${over[0]} gets more than it is rated for.`", "'One board gets more than it is rated for.'"],
    ['study', 'a number above the rating is rounded down to it', 'print = kA => kA.toFixed(1)', 'print = kA => kA.toFixed(0)'],
    ['study', 'the rating of DP is an old one in step 3', 'fault(180, dp, 25)', 'fault(180, dp, 22)'],
    ['study', 'the loads of step 2 look like facts', ', the breakers of MSB and the loads in the study are our assumptions', ' and the breakers of MSB are our assumptions'],
    ['study', 'a source says something else than the lesson', '<td>8,590 W at most</td>', '<td>10,000 W at most</td>'],
    ['study', 'the rating of DP is drawn at another place', "['DP', 25]]", "['DP', 22]]"],
    ['study', 'the sentence compares with another rating', 'now[i] > rating * 1000', 'now[i] > rating * 1100'],
    ['study', 'the outline follows the slider', 'before = faults(START)', 'before = faults(percent)'],
    ['study', 'the result stands before the question', '<p>Set the slider to 5%.', '<p>With 5%, MSB sees 36.1 kA. Set the slider to 5%.'],
    ['study', 'the feeder begins at zero', 'A.line(X(mr), Y(mx), X(mr + fr), Y(mx + fx), { color: K.violet', 'A.line(X(0), Y(0), X(fr), Y(fx), { color: K.violet'],
    ['study', 'the ohms of T1 do not fit its percent', 'With 5.75% of it, 15.935 V,', 'With 5.75% of it, 27.600 V,'],
    ['study', 'the load of the feeder is above its rating', "used(180, 150, 225, 'feeder')", "used(180, 250, 225, 'feeder')"],
    ['trip', 'every arc gets 10 times the heat', 'If the arc stays below 24,000 A, the main waited 0.3 s for it before the study too. If it is above, its heat', 'The heat of an arc'],
    ['trip', 'an arc draws as much as a solid short circuit', 'about 16 to 25 kA. If', 'about 31.4 kA. If'],
    ['trip', 'the maintenance switch helps against every arc', 'If the current of the arc is above this pickup, the breaker opens at once.', 'The breaker opens at once.'],
    ['trip', 'the feeder carries the fault on the bus', "amps === BUS && name === 'feeder' ? Infinity : time(d, amps)", 'time(d, amps)'],
    ['trip', 'the open main is drawn closed', 'scale: 0.8, open: o.main,', 'scale: 0.8, open: false,'],
    ['trip', 'the bus is live behind an open main', 'on = [true, !o.main, !o.main,', 'on = [true, true, true,'],
    ['trip', 'the highest current is at the far end of the cable', 'FAULTS = [28100, 21100, 15700, 12500]', 'FAULTS = [12500, 15700, 21100, 28100]'],
    ['trip', 'the currents leave out the reactance of the cable', 'FAULTS = [28100, 21100, 15700, 12500]', 'FAULTS = [31100, 29400, 26200, 22800]'],
    ['trip', 'the lengths stand at the wrong currents', 'FEET = [25, 100, 200, 300]', 'FEET = [25, 200, 100, 300]'],
    ['trip', 'the cable has the ohms of another size', '0.025 Ω', '0.062 Ω'],
    ['trip', 'the flash stands at another place', 'amps === s.amps ? A.circle(27, y, 10', 'amps === 15700 && s.amps !== START ? A.circle(27, y, 10'],
    ['trip', 'the buttons lie beside their places', '((y - TALL / 2 + 0.5) / HIGH * 100)', '((y - TALL / 2 + 10.5) / HIGH * 100)'],
    ['trip', 'the time falls with the current and not with its square', 'd.tr * (6 * d.Ir / amps) ** 2', 'd.tr * (6 * d.Ir / amps)'],
    ['trip', 'the study leaves the instantaneous part of the main on', 'study: { Ir: 1600, tr: 9, Isd: 6400, tsd: 0.3, Ii: Infinity }', 'study: { Ir: 1600, tr: 9, Isd: 6400, tsd: 0.3, Ii: 24000 }'],
    ['trip', 'the main opens at once at every place before the study', 'tsd: 0.3, Ii: 24000 }', 'tsd: 0.3, Ii: 3200 }'],
    ['trip', 'the delay of the main counts at six times the pickup', 'shipped: { Ir: 1600, tr: 9,', 'shipped: { Ir: 1600, tr: 36,'],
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
        for (const id of ['panel37-3', 'panel37-4', 'panel37-3', 'panel37-4', 'panel37-1', 'panel37-6', 'panel37-7', 'panel37-11']) { await press(id); await seen('after ' + id, '#' + id, '#panel37-bars svg', '#panel37-say'); }
        assert.equal(await read('#panel37-say'), 'Imbalance 2.8%. Neutral 1.5 A. Panel total 12,867 VA.');
    }],
    study: [STUDY, 'fault37-lab', async ({ slide, seen, read }) => {
        for (const [z, sentence] of [[5, 'Only DP gets more than it is rated for.'], [5.2, 'Only DP gets more than it is rated for.'], [5.25, 'Both currents are below the ratings.'], [7, 'Both currents are below the ratings.'], [3.5, 'Only DP gets more than it is rated for.']]) { await slide('fault37-z', z); await seen(`at ${z}%`, '#fault37-view svg', '#fault37-z', '#fault37-z-val', '#fault37-say'); assert.equal(await read('#fault37-say'), sentence, `at ${z}%`); }
    }],
    trip: [TRIP, 'trip37-lab', async ({ press, tapDrawn, seen, read }) => {
        for (const id of ['trip37-feeder-study', 'trip37-amps-15700', 'trip37-main-study', 'trip37-amps-28100', 'trip37-amps-1120']) { await press(id); await seen('after ' + id, '#trip37-view svg', '#' + id, '#trip37-say'); }
        // A tap on the drawing itself, at the height of each place.
        for (const [y, start] of [[89, 'The fault on the bus is 31,400 A.'], [161, 'The fault 25 ft from the switchboard is 28,100 A.'], [208, 'The fault 100 ft from the switchboard is 21,100 A.'], [255, 'The fault 200 ft from the switchboard is 15,700 A.'], [302, 'The fault 300 ft from the switchboard is 12,500 A.'], [349, 'The motor start is 1,120 A.']]) { await tapDrawn('#trip37-view svg', 27, y); assert((await read('#trip37-say')).startsWith(start), `a tap at ${y} of the drawing`); await seen('after a tap at ' + y, '#trip37-view svg', '#trip37-say'); }
    }]
};
const HIDES = [
    ['line', 'the buttons stand below each other', 'repeat(auto-fit,minmax(max(70px,25% - 5px),1fr))', '1fr'],
    ['line', 'the symbols of the drawing do not answer a tap', 'flip(key);\n        // The page enlarges', '// The page enlarges'],
    ['panel', 'the circuits stand in one column', 'grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr)', 'grid-template-columns:1fr'],
    ['study', 'the drawing pushes the sentence out of the window', 'width: 340, height: 369, title:', 'width: 340, height: 620, title:'],
    ['trip', 'the places on the drawing are too small for a finger', 'TALL = 47,', 'TALL = 38,'],
    ['trip', 'the buttons do not lie on the drawing', '<div style="position:relative;max-width:min(430px,', '<div style="position:relative;padding-top:40px;max-width:min(430px,']
];
const once = ([name, what, from]) => assert.equal(PAGES[LOOKS[name][0]].split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
HIDES.forEach(once);      // also without a browser, so that a changed page does not break the browser part unnoticed
console.log(`PASS - lessons 37-1 to 37-5: 66 swaps in the panel, 128 states of the one-line diagram, 71 impedances at two boards, 24 states of two trip curves and the one-line diagram beside them, the ghost voltages of five cables, a live wire that reads like one of them, and every practice answer against a second calculation. ${PLANTED.length} planted mistakes are noticed.`);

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

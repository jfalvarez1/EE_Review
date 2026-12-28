'use strict';
// Module 35, lessons 3 to 10: from the button to the screen, the worn stick, the key matrix, the mouse, the reports of both, the wires of USB and its cables, and what shakes in a controller.
// 1. The delay lab of 35-3 at all 2,880 settings, against 4,000 single presses that go from tick to tick. Every bar is measured. VRR never saves more than half a refresh.
// 2. One press on three clocks: the clocks are read from the drawing, and the press is walked through them again at all 33 positions.
// 3. The two lamps: the late lamp never lights early, the printed time is the drawn one, and the blind test counts right answers only, for the delay that the screen drew.
// 4. The stick of 35-4: codes from a converter that tries one bit after the other. The worn stick at every setting of its three sliders.
//    The character walks as fast as the page says and never leaves its frame. The worn track is added up from a thousand slices.
// 5. The key matrix of 35-5 with all 512 sets of keys, each column, with and without diodes. The keys that the chip reads come from the wires that the low column pulls down, round by round.
//    Without diodes, the voltages of all wires also come from a network of resistors. A ghost key is marked in every column of the scan, for all 84 sets of three keys.
//    The dots run on wires that carry current, and in the right direction. The two circuits are solved from their wires, and every arrow has to point the way of the current.
// 6. The mouse of 35-6 at all 25 moves, matched again from the gray values in the drawing. The line of pixels, the rays through the lens, the counts of the hand and the pointer one by one at all 16 settings.
//    The pointer at every place of the hand, before and after twice the counts at half the speed.
// 7. The reports of 35-7: the 8 bytes of the keyboard for all 4,096 sets of keys, the three bytes of the mouse, and the two reports of the last question.
// 8. The wires of 35-8: all 256 bytes are read back from the two drawn lines. The bit times on the page come from the messages of the player.
// 9. The three cables of 35-9 with three devices: each contact, wire and dot against the tables of the standard. The copy is followed to its end, and its time is compared with both limits at all 2,000 settings.
// 10. The motor of 35-10: every place of its weight, the pull at every speed, each pulse against a simulation in small steps, and the weight on springs against a swing that starts from rest.
// 11. The other pictures, the wiring of the circuits, tables, links, answers, and the right option of each choice question.
// Planted mistakes have to be refused.
// node tools/test-pc-lessons.js --browser also uses the labs in a real browser at three widths.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const { pinsOf } = require('./check-diagram-nets');

const ROOT = path.join(__dirname, '..'), lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-35/lesson-${String(n).padStart(2, '0')}.html`), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);
/* Lengths in a drawing. The drawing kit rounds them to hundredths. */
const drawn = (a, b, why) => assert(Math.abs(a - b) < 0.02, `${why}: drawn at ${a}, not ${b}`);
const three = v => String(Number(v.toPrecision(3))), tenth = v => String(Number(v.toFixed(1)));

// ---------------------------------------------------------------- the page
function open(html) {
    const { context, document } = createLessonContext(html), tasks = {}, shown = {}, circuits = [], frames = [], host = id => document.getElementById(id), chance = { next: () => 0.25 };
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const el = host(/ id="([^"]+)"/.exec(tag)[1]); el.value = el.defaultValue = / value="([^"]+)"/.exec(tag)[1]; }
    Object.assign(context, { keepTask: (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; }, keepSteps: (id, list) => { shown[id] = list; }, keepCircuit: spec => circuits.push(spec), chance });
    context.requestAnimationFrame = fn => frames.push(fn);
    const lists = []; for (const [id] of html.matchAll(/study-35-\d+-d1(?="><\/div>)/g)) host(id).querySelectorAll = what => { if (what !== 'select') return []; const own = [...host(id).innerHTML.matchAll(/<select[\s\S]*?<\/select>/g)].map(([tag]) => { const words = [...tag.matchAll(/<option[^>]*>([^<]*)</g)].map((m, i) => i ? m[1] : ''); return { words, selectedIndex: 0, get value() { return this.words[this.selectedIndex]; } }; }); lists.push(...own); return own; };
    vm.runInContext(`ExerciseWidget = function (id, o) { keepTask(id, o); }; Math.random = () => chance.next();
        { const steps = GridArt.steps, diagram = ComponentModels.diagram; GridArt.steps = (host, list, o) => { keepSteps(host, list); return steps(host, list, o); }; ComponentModels.diagram = spec => { keepCircuit(spec); return diagram(spec); }; }`, context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    let now = 1000;
    return {
        tasks, shown, circuits, host, chance, frames, lists, run: code => vm.runInContext(code, context),
        picture: id => host(id).innerHTML, said: id => host(id).textContent, click: (id, type = 'click', more = {}) => host(id).dispatchEvent({ type, target: host(id), ...more }),
        set(id, value) { const el = host(id); el.value = String(value); el.dispatchEvent({ type: 'input', target: el }); },
        /* One new picture of the screen, a given time after the last one. */
        tick(ms = 1000 / 60) { now += ms; for (const fn of frames.splice(0)) fn(now); }
    };
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
const marked = (svg, name, tag) => [...svg.matchAll(new RegExp(`<${tag}\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]);
const numbers = (keys, tags) => tags.map(t => Object.fromEntries(keys.map(k => [k, Number(attr(t, k))])));
const boxes = (svg, name) => numbers(['x', 'y', 'width', 'height'], marked(svg, name, 'rect')), lines = (svg, name) => numbers(['x1', 'y1', 'x2', 'y2'], marked(svg, name, 'line')), circles = (svg, name) => numbers(['cx', 'cy', 'r'], marked(svg, name, 'circle'));
const words = (svg, name) => [...svg.matchAll(new RegExp(`<text\\b[^>]*data-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
const pathPoints = tag => [...attr(tag, 'd').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
/* Nothing of a drawing may lie outside its frame. A symbol from the parts library counts as a circle around it. */
function inside(svg, where) {
    svg = svg.replace(/<g class="cm-symbol[^>]*translate\(([\d.]+) ([\d.]+)\)[^>]*scale\(([\d.]+)\)[\s\S]*?<\/g>/g, (_, x, y, size) => `<circle cx="${x}" cy="${y}" r="${25 * size}"/>`);
    const [, W, H] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
    for (const [tag] of svg.matchAll(/<(?:rect|line|circle)\b[^>]*>/g)) {
        const v = k => Number(attr(tag, k) || 0), r = v('r');
        const [xs, ys] = tag.startsWith('<line') ? [[v('x1'), v('x2')], [v('y1'), v('y2')]] : tag.startsWith('<circle') ? [[v('cx') - r, v('cx') + r], [v('cy') - r, v('cy') + r]] : [[v('x'), v('x') + v('width')], [v('y'), v('y') + v('height')]];
        assert(Math.min(...xs) >= -0.01 && Math.max(...xs) <= W + 0.01 && Math.min(...ys) >= -0.01 && Math.max(...ys) <= H + 0.01, `${where}: a part leaves the drawing: ${tag}`);
    }
}
/* The axes of a chart, read from its own lines and numbers between two heights of the drawing. Returns what a place on the paper stands for. */
function axes(svg, low, high, where) {
    const all = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"/g)].map(m => m.slice(1).map(Number)).filter(l => l[1] >= low && l[1] <= high), names = [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>(−?\d+)(?: V|%| ms)?</g)].map(m => ({ x: Number(m[1]), y: Number(m[2]), v: Number(m[3].replace('−', '-')) }));
    const rows = all.filter(l => l[1] === l[3] && l[2] - l[0] > 200).map(l => [l[1], names.find(t => t.x < l[0] && Math.abs(t.y - 4 - l[1]) < 0.6)]).filter(p => p[1]).map(p => [p[0], p[1].v]), columns = all.filter(l => l[0] === l[2] && l[3] - l[1] === 5).map(l => [l[0], names.find(t => Math.abs(t.x - l[0]) < 0.6 && t.y > l[3] && t.y < l[3] + 20)]).filter(p => p[1]).map(p => [p[0], p[1].v]);
    const straight = pairs => { assert(pairs.length > 2, where + ': an axis without numbers'); const [a, b] = pairs[0], [c, d] = pairs.at(-1), k = (d - b) / (c - a); for (const [at, v] of pairs) assert(Math.abs(b + k * (at - a) - v) <= Math.abs(k) * 0.02, `${where}: the number ${v} on an axis`); return at => b + k * (at - a); };
    return { y: straight(rows), x: columns.length ? straight(columns) : null, unit: Math.abs((rows.at(-1)[0] - rows[0][0]) / (rows.at(-1)[1] - rows[0][1])) };
}
/* The groups of pins that the wires of a circuit connect, as names like "R1.wiper". A point on a wire belongs to it. */
function nets(spec) {
    const on = ([x, y], [[a, b], [c, d]]) => Math.abs((c - a) * (y - b) - (d - b) * (x - a)) < 1e-6 && x >= Math.min(a, c) && x <= Math.max(a, c) && y >= Math.min(b, d) && y <= Math.max(b, d);
    const pieces = spec.wires.flatMap(w => w.slice(1).map((p, i) => [w[i], p])), group = pieces.map((_, i) => i), root = i => group[i] === i ? i : root(group[i]);
    pieces.forEach((a, i) => pieces.forEach((b, k) => { if (i < k && (a.some(p => on(p, b)) || b.some(p => on(p, a)))) group[root(i)] = root(k); }));
    const out = new Map();
    for (const p of spec.parts) for (const pin of pinsOf(p)) { const at = pieces.findIndex(w => on([pin.x, pin.y], w)); assert(at >= 0, `${p.label || p.key} has a pin without a wire`); const net = root(at); out.set(net, [...(out.get(net) || []), `${p.label || p.key}.${pin.name}`]); }
    return [...out.values()].map(list => [...new Set(list)].sort().join(' ')).sort();
}

// ---------------------------------------------------------------- 35-3: single presses on three clocks
const LIST = { poll: [10, 8, 4, 2, 1, 0.125], game: [30, 60, 120, 240], display: [60, 120, 240], hold: [0, 1, 2, 3], row: [0, 0.25, 0.5, 0.75, 1], vrr: [false, true] }, LOWEST = 35;
const settings = Object.entries(LIST).reduce((all, [name, list]) => all.flatMap(s => list.map(v => ({ ...s, [name]: v }))), [{}]);
/* A clock is a row of ticks without an end. This is the first tick that is not in the past. */
const tickAfter = (t, step, one) => { let n = Math.floor((t - one) / step) - 1; while (one + n * step < t - 1e-9) n++; return one + n * step; };
/* One press at the time `at`. `clock` names one tick of each of the three clocks. Returns the moments at which the press moves on. */
function follow(s, at, clock) {
    const shortest = 1000 / s.display, wish = 1000 / s.game, picture = Math.max(wish, shortest);   // a game that is too fast is held back
    const asked = tickAfter(at, s.poll, clock.ask(at)), read = tickAfter(asked, picture, clock.game(asked)), drawn = read + picture;
    // The refresh before this picture. A display with VRR started it together with the last picture of the game. That works only if the game leaves it time for a whole refresh and is not too slow for it.
    const paced = s.vrr && wish >= shortest && wish <= 1000 / LOWEST, before = paced ? drawn - picture : tickAfter(drawn, shortest, clock.show(drawn)) - shortest;
    // No display starts a refresh earlier than one shortest refresh after the last one.
    const start = Math.max(drawn, before + shortest), light = start + s.hold * shortest;
    return [at, asked, read, drawn, start, light, light + s.row * shortest];
}
const parts = way => way.slice(1).map((v, i) => v - way[i]);
/* 4000 presses. Each one comes a fixed step later than the last one and finds every clock a fixed step further on. */
const PRESSES = 4000, press = i => ({ at: i * 7.31, clock: { ask: () => i * 5.0903, game: () => i * 11.1841, show: () => i * 9.1617 } });
const add = list => list.reduce((a, b) => a + b, 0), LUCKY = { ask: t => t, game: t => t, show: t => t }, LATE = { ask: t => t - 1e-6, game: t => t - 1e-6, show: t => t - 1e-6 }, models = new Map();
function model(s) {
    const { hold, row, ...clocks } = s, key = JSON.stringify(clocks), whole = way => way.map((v, i) => i === 4 ? hold * 1000 / s.display : i === 5 ? row * 1000 / s.display : v);
    if (!models.has(key)) {
        const mean = [0, 0, 0, 0, 0, 0], still = { ...s, hold: 0, row: 0 }; for (let i = 0; i < PRESSES; i++) { const { at, clock } = press(i); parts(follow(still, at, clock)).forEach((v, k) => { mean[k] += v / PRESSES; }); }
        models.set(key, { mean, least: parts(follow(still, 0, LUCKY)), most: parts(follow(still, 0, LATE)) });
    }
    const m = models.get(key); return { mean: whole(m.mean), least: whole(m.least), most: whole(m.most) };
}
/* The average as the page prints it, halfway between the shortest and the longest time. The 4000 presses above confirm it at every setting. */
const total = s => { const m = model({ hold: 0, row: 0.5, vrr: false, ...s }); return (add(m.least) + add(m.most)) / 2; };

// ---------------------------------------------------------------- 35-4: a converter that tries one bit after the other
/* The voltage is top/bottom of the supply. Whole numbers only, so no rounding can hide a wrong code. */
function convert(top, bottom, bits = 12) { let code = 0; for (let bit = 2 ** (bits - 1); bit >= 1; bit /= 2) if ((code + bit) * bottom <= top * 2 ** bits) code += bit; return code; }
const TILT = 34;   // degrees at the stop, in the drawings of the stick

const RIGHT = { 3: [/^about 17 ms$/, /^by 3\.5 ms$/], 4: [/^1\.65 V$/, /^It walks at 20% of full speed$/], 5: [/^Each key sits where two of the wires cross$/, /^E, D, A and Q$/], 6: [/^It moves to the left$/, /^The mouse picks up smaller movements$/], 7: [/^The letter y$/, /^Released left Shift$/], 8: [/^Counting the zeros$/, /^It drops the whole report$/], 9: [/^Fewer wires for the data$/, /^480 Mbit\/s$/], 10: [/^It drops to a quarter$/, /^It rises$/] };
const frame60 = 1000 / 60, count = { delays: 0, sticks: 0, drawings: 0, answers: 0, links: 0, lamps: 0, scans: 0, reports: 0, moves: 0, bytes: 0, cables: 0, copies: 0 };
const checks = {
    3: (page, html, quick) => {
        const { picture, said } = page, names = Object.keys(LIST), text = { poll: v => v + ' ms', game: v => v + ' pictures', display: v => v + ' Hz', hold: v => v === 1 ? '1 refresh' : v + ' refreshes', row: v => ['the top row', 'one quarter down', 'the middle', 'three quarters down', 'the bottom row'][v * 4], vrr: v => v ? 'on' : 'off' };
        assert.equal(settings.length, 2880);
        const K = 1.95, X0 = 14; let axis = null;
        for (const [i, s] of settings.entries()) {
            if (quick && i % 7) continue;
            const at = 'delay lab at ' + JSON.stringify(s), m = model(s), last = names.at(-1);
            for (const name of names) if (name !== last) page.host('light-' + name).value = String(LIST[name].indexOf(s[name])); page.set('light-' + last, LIST[last].indexOf(s[last]));
            for (const name of names) assert.equal(said(`light-${name}-val`), text[name](s[name]), at + ': the value beside a slider');
            const result = said('light-result'), svg = picture('light-view'), [, least, average, longest] = /^Shortest ([\d.]+) ms, average ([\d.]+) ms, longest ([\d.]+) ms\./.exec(result).map(Number);
            near(least, add(m.least), at + ': least', 6e-3); near(average, add(m.mean), at + ': average', 1e-2); near(longest, add(m.most), at + ': longest', 6e-3);
            const values = words(svg, 'value'); let from = X0;
            for (let k = 0; k < 6; k++) {
                const waits = m.most[k] - m.least[k] > 1e-3, [mean] = boxes(svg, 'part-' + k), [most] = boxes(svg, 'most-' + k), long = (m.least[k] + m.most[k]) / 2;
                assert.equal(!!most, waits, `${at}: bar ${k} has ${waits ? 'no' : 'a'} box for its longest wait`); near(m.mean[k], long, `${at}: the walk itself`, 0.05);
                if (long < 1e-3) assert(!mean && marked(svg, 'none-' + k, 'line').length === 1, `${at}: bar ${k} should be empty`); else { drawn(mean.x, from, `${at}: begin of bar ${k}`); drawn(mean.width, long * K, `${at}: bar ${k}`); }
                if (waits) { drawn(most.x, from, `${at}: begin of box ${k}`); drawn(most.width, m.most[k] * K, `${at}: box ${k}`); }
                // 3.125 may be printed as 3.12 or as 3.13, because the last bit decides.
                assert([1, 1 + 1e-6, 1 - 1e-6].some(f => values[k] === (waits ? `0 to ${three(m.most[k] * f)}, average ${three(long * f)}` : long < 1e-3 ? '0' : three(long * f))), `${at}: number of bar ${k}: ${values[k]}`);
                from += long * K;
            }
            drawn(lines(svg, 'least')[0].x1, X0 + add(m.least) * K, at + ': mark of the least time'); drawn(boxes(svg, 'longest')[0].width, add(m.most) * K, at + ': box of the longest time'); drawn(boxes(svg, 'average')[0].width, from - X0, at + ': bar of the average');
            assert(X0 + add(m.most) * K <= X0 + 160 * K + 1e-6, at + ': the bar leaves the axis');
            const ticks = [...svg.matchAll(/<text x="([\d.]+)" y="238"[^>]*>(\d+)</g)].map(t => t.slice(1, 3)).join(' '); assert(ticks && (axis === null || ticks === axis), at + ': the axis moves'); axis = ticks;
            if (axis === ticks && i === 0) for (const t of ticks.split(' ')) { const [x, v] = t.split(',').map(Number); drawn(x, X0 + v * K, 'number on the axis'); }
            assert.equal(/held to/.test(result), s.game > s.display, at + ': "' + result + '"'); assert.equal(/The display waits for the game/.test(result), s.vrr && m.most[3] === 0, at + ': "' + result + '"'); assert.equal(/VRR does not help here/.test(result), s.vrr && s.game > s.display, at + ': "' + result + '"'); assert.equal(/below the lowest rate/.test(result), s.vrr && s.game < LOWEST, at + ': "' + result + '"');
            if (i % 5 === 0) { assert.deepEqual(faults(svg), [], at + ': labels'); inside(svg, at); count.drawings++; }
            count.delays++;
        }
        // VRR takes away the last wait or nothing. It never saves more than half a refresh at the highest rate, and a game that is too fast for the display saves nothing.
        for (const s of settings.filter(s => s.vrr)) {
            const on = model(s), off = model({ ...s, vrr: false }), half = 500 / s.display, saved = add(off.mean) - add(on.mean), at = 'VRR at ' + JSON.stringify(s);
            assert(saved <= half * 1.01, `${at} saves ${saved} ms, more than half a refresh`); near(saved, s.game >= LOWEST && s.game <= s.display ? half : 0, at, 1e-2); if (s.game > s.display) near(on.mean[3], half, at + ': the wait for the display', 1e-2);
        }
        page.click('light-reset'); assert.equal(said('light-result'), /id="light-result">([^<]*)</.exec(html)[1], 'the first result is not in the HTML');
        assert(html.includes(`from ${three(total({ poll: 8, game: 60, display: 60 }))} to ${three(total({ poll: 8, game: 60, display: 120 }))} ms. Both together bring it to ${three(total({ poll: 8, game: 120, display: 120 }))} ms.`) && total({ poll: 8, game: 120, display: 60 }) === total({ poll: 8, game: 60, display: 60 }), 'the answer below the delay lab');
        // A game that never waits and hands only its newest picture to the display: it draws at its own rate.
        const newest = add(Array.from({ length: PRESSES }, (_, i) => { const { at, clock } = press(i), own = 1000 / 120, drawn = tickAfter(tickAfter(at, 8, clock.ask()), own, clock.game()) + own; return tickAfter(drawn, frame60, clock.show()) + frame60 / 2 - at; })) / PRESSES;
        assert(html.includes(`With 120 pictures on 60 Hz, the average then falls to ${three(4 + 1.5 * 1000 / 120 + frame60)} ms.`), 'the newest picture'); near(newest, 4 + 1.5 * 1000 / 120 + frame60, 'the newest picture', 2e-3);
        assert(html.includes(`the average falls from ${three(total({ poll: 8, game: 60, display: 60 }))} to ${three(total({ poll: 8, game: 60, display: 60, vrr: true }))} ms. At 30 pictures the wait is back, because 30 is below the lowest rate of ${LOWEST}.`) && total({ poll: 8, game: 30, display: 60 }) === total({ poll: 8, game: 30, display: 60, vrr: true }), 'the answer about VRR');

        // The pictures above the lab. Each arrow is a finished picture, and the display starts it at the left edge of a box.
        const vrr = picture('vrr-view'), ms = x => (x - 14) / 4.9, edges = y => boxes(vrr, 'refresh').filter(b => b.y === y).map(b => ms(b.x)), ready = lines(vrr, 'ready').map(l => ms(l.x1)), open = lines(vrr, 'wait').map(l => [ms(l.x1), ms(l.x2)]);
        assert.equal(ready.length, 3); edges(54).forEach((v, i) => near(v, i * frame60, 'a fixed refresh', 1e-3)); near(lines(vrr, 'ready-vrr').length, 3, 'arrows with VRR'); lines(vrr, 'ready-vrr').forEach((l, i) => { near(ms(l.x1), ready[i], 'the same three pictures', 1e-3); near(edges(146)[i], ready[i], 'a display with VRR starts at once', 1e-3); assert(!i || ready[i] - ready[i - 1] >= frame60, 'the display would have to be faster than its highest rate'); });
        open.forEach(([a, b], i) => { near(a, ready[i], 'begin of a wait', 1e-3); near(b, edges(54).find(v => v >= ready[i]), 'end of a wait', 1e-3); assert.equal(words(vrr, 'wait-text')[i], tenth(b - a) + ' ms'); }); assert(vrr.includes(`they wait ${open.map(([a, b]) => tenth(b - a)).join(', ').replace(/, ([^,]*)$/, ' and $1')} ms`), 'the words for the picture of VRR');
        const key = picture('bar-key'); near(boxes(key, 'key-mean')[0].width * 2, boxes(key, 'key-most')[0].width, 'the average in the key'); for (const word of ['shortest', 'average', 'longest']) assert(key.includes(`>${word}<`), 'the key lacks ' + word);
        assert.deepEqual(page.lists.map(l => l.value), ['8 ms', '60 pictures', '60 Hz', '2 refreshes'], 'the lists of the design task do not start with the old settings'); assert(html.includes('every 8\\u00a0ms, the game draws 60\\u00a0pictures a second, and the TV runs at 60\\u00a0Hz. It also holds each picture for 2\\u00a0refreshes.'), 'the old settings in words');

        // One press on three clocks, with the clocks as they are drawn.
        const time = x => (x - 14) / 3.9, light = [];
        for (let press = 0; press <= 32; press++) {
            page.set('press-at', press);
            const svg = picture('press-view'), at = 'a press at ' + press + ' ms', ask = lines(svg, 'ask').map(l => time(l.x1)), game = boxes(svg, 'game').slice(1).map(b => time(b.x)), show = boxes(svg, 'refresh').slice(1).map(b => time(b.x));
            for (const [list, step] of [[ask, 8], [game, 1000 / 60], [show, 1000 / 60]]) list.slice(1).forEach((v, i) => near(v - list[i], step, at + ': step of a clock', 1e-3));
            const first = (list, t) => list.find(v => v >= t - 1e-6), asked = first(ask, press), read = first(game, asked), drawn = read + 1000 / 60, start = first(show, drawn), seen = start + 500 / 60, stops = [press, asked, read, drawn, start, seen];
            ['ask', 'read', 'draw', 'start', 'row'].forEach((name, i) => { const [l] = lines(svg, 'way-' + name); near(time(l.x1), stops[i], `${at}: begin of ${name}`, 2e-3); near(time(l.x2), stops[i + 1], `${at}: end of ${name}`, 2e-3); });
            near(time(circles(svg, 'light')[0].cx), seen, at + ': the light', 2e-3); near(time(lines(svg, 'press')[0].x1), press, at + ': the press', 2e-3);
            const printed = said('press-result').match(/[\d.]+(?= ms)/g).map(Number); assert.deepEqual(printed, [...stops.slice(1).map((v, i) => v - stops[i]), seen - press].map(v => Number(tenth(v))), at + ': the numbers'); near(add(printed.slice(0, 5)), printed[5], at + ': the sum does not come out');
            assert.deepEqual(words(svg, 'total-text'), [tenth(seen - press) + ' ms'], at); assert.deepEqual(faults(svg), [], at + ': labels'); inside(svg, at); light.push([tenth(seen), tenth(seen - press)]); count.drawings++;
        }
        const group = light.slice(3, 19); assert(new Set(group.map(l => l[0])).size === 1 && light[2][0] !== group[0][0] && light[19][0] !== group[0][0] && html.includes(`From 3 to 18 ms the light stays where it is. A later press waits less, and the total falls from ${group[0][1]} to ${group[15][1]} ms.`) && html.includes(`The total jumps to ${light[19][1]} ms.`), 'the answer below the three clocks');
        page.click('press-reset'); assert.equal(said('press-result'), /id="press-result">([^<]*)</.exec(html)[1], 'the first result of the three clocks is not in the HTML');
        page.click('press-play'); let ends = 0;
        for (let i = 0; i < 400 && page.frames.length; i++) { page.tick(); const svg = picture('press-view'), done = marked(svg, 'light', 'circle').length; ends += done; if (!done) { const now = Number(/<line x1="([\d.]+)"[^>]*stroke-dasharray="3 4"/.exec(svg)[1]); for (const name of ['ask', 'read', 'draw', 'start', 'row']) for (const l of lines(svg, 'way-' + name)) assert(l.x2 <= now + 0.02, 'the film draws the future'); } if (i % 40 === 0) assert.deepEqual(faults(svg), [], 'labels of the film'); }
        assert.equal(ends, 1, 'the film has no end');

        // The two lamps on screens with 60 and 144 pictures a second.
        const lit = () => [105, 235].map(x => circles(picture('lamp-view'), 'lit').some(c => c.cx === x));
        for (const hz of [60, 144]) for (let delay = 0; delay <= 160; delay += quick ? 23 : 1) {
            page.set('lamp-delay', delay); page.click('lamp-press', 'pointerdown'); page.click('lamp-press');
            assert.equal(page.frames.length, 1, 'one press starts the lamps twice');
            let t = 0, left = null, right = null, off = null;
            for (let i = 0; i < 400 && page.frames.length; i++) { page.tick(1000 / hz); t = i * 1000 / hz; const [a, b] = lit(); if (a && left === null) left = t; if (b && right === null) right = t; if (!a && !b && right !== null && off === null) off = t; }
            assert(left === 0 && right >= delay - 1e-6 && right < delay + 1000 / hz + 1e-6 && off !== null, `the late lamp lights after ${right} ms, not ${delay}`);
            const [, asked, after] = /^Asked for (\d+) ms, drawn after (\d+) ms\.$/.exec(said('lamp-result')).map(Number); assert(asked === delay && Math.abs(after - right) < 0.51, `"${said('lamp-result')}" for a lamp that lights after ${right} ms`); count.lamps++;
        }
        /* Which lamp was late, and by how much, on a screen with the given rate. */
        const flash = hz => { page.click('lamp-press', 'pointerdown'); page.click('lamp-press'); page.tick(1000 / hz); const seen = lit(); let gap = 0; while (page.frames.length) { page.tick(1000 / hz); if (!lit().every(Boolean) && lit().some(Boolean)) gap++; else if (lit().every(Boolean)) break; } while (page.frames.length) page.tick(1000 / hz); return [seen[0] ? 'right' : 'left', (gap + 1) * 1000 / hz]; };
        for (const [wrong, rate, wish] of [[[], () => 60, 90], [[0, 4, 9], i => i % 2 ? 60 : 144, 46], [[...Array(10).keys()], () => 100, 60]]) {
            page.set('lamp-delay', wish); const gaps = [], chances = [0.1, 0.9, 0.7, 0.2, 0.4, 0.6, 0.8, 0.3, 0.55, 0.45], sides = chances.map(v => v < 0.5 ? 'left' : 'right'); page.chance.next = () => chances.shift();
            page.click('lamp-test');
            for (let round = 0; round < 10; round++) {
                assert.equal(page.host('lamp-left').disabled, true, 'an answer before the lamps'); page.click('lamp-left'); assert(said('lamp-result').includes(`Round ${round + 1} of 10. Press the button`), 'an answer before the lamps counts');
                const [late, gap] = flash(rate(round)); gaps.push(gap); assert.equal(late, sides[round], 'the late lamp of round ' + (round + 1)); assert(!said('lamp-result').includes(late + ' lamp'), 'the page tells the answer');
                const other = late === 'left' ? 'right' : 'left'; page.click('lamp-' + (wrong.includes(round) ? other : late)); assert(said('lamp-result').startsWith(wrong.includes(round) ? `No, it was the ${late} lamp.` : 'Correct.'), 'the verdict of a round');
            }
            const drew = Math.round(add(gaps) / 10); assert(said('lamp-result').endsWith(`You had ${10 - wrong.length} of 10 right` + (drew === wish ? ` at ${drew} ms.` : `. You asked for ${wish} ms, and on average your screen drew ${drew} ms.`)), `the score at ${drew} ms: ` + said('lamp-result')); assert.equal(drew === wish, wish === 60, 'the test has no round with an exact delay'); page.chance.next = () => 0.25;
        }
        page.click('lamp-test'); page.set('lamp-delay', 30); assert.equal(said('lamp-result'), 'The blind test has ended, because you moved the slider. Press the button. The right lamp lights 30 ms after the left one.'); assert.equal(said('lamp-test'), 'Start the blind test'); page.set('lamp-delay', 31); assert(!/ended/.test(said('lamp-result')), 'a test ends that was not running');
        page.click('lamp-take'); assert.equal(said('lamp-delay-val'), Math.round(total({ poll: 8, game: 60, display: 60 })) + ' ms', 'the average of the other lab'); page.click('lamp-reset'); assert.equal(said('lamp-result'), /id="lamp-result">([^<]*)</.exec(html)[1], 'the first text of the lamps is not in the HTML');
        const choose = (n, k) => k ? choose(n - 1, k - 1) * n / k : 1, luck = add([8, 9, 10].map(k => choose(10, k))) / 1024; assert.equal(Math.round(1 / luck), 18, 'the luck of a guess'); near(Math.ceil(46 / (1000 / 60)) * 1000 / 60, 50, 'the example with 46 ms');

        const clock = picture('one-clock'), questions = lines(clock, 'question').map(l => (l.x1 - 20) / 12.5), waits = lines(clock, 'wait').map(l => [(l.x1 - 20) / 12.5, (l.x2 - 20) / 12.5]);
        assert.deepEqual(questions, [0, 8, 16, 24]); assert.deepEqual(waits.map(([a, b]) => [questions.find(q => q >= a), b - a]), waits.map(([, b], i) => [b, [7, 4, 1][i]]), 'the three waits');
        [7, 4, 1].forEach(v => assert(clock.includes(`>${v} ms<`), 'number of a wait'));
        const scan = page.shown['scan-steps']; assert.equal(scan.length, 5);
        scan.forEach((s, i) => { const [screen] = boxes(s.svg, 'screen'), [drawn] = boxes(s.svg, 'drawn'), [row] = lines(s.svg, 'row'); near(row.y1, i < 4 ? drawn.y + drawn.height : drawn.y, 'the row that arrives', 1e-3); assert.deepEqual(faults(s.svg), [], 'step ' + (i + 1)); inside(s.svg, 'step ' + (i + 1)); if (i < 4) { near(drawn.height / screen.height, (i + 1) / 4, 'height of the new picture'); assert.equal(words(s.svg, 'time')[0], three(1000 / 60 * drawn.height / screen.height) + ' ms', 'time of step ' + (i + 1)); assert(s.title.includes(words(s.svg, 'time')[0])); } count.drawings++; });
        const film = picture('phone-film'), dull = boxes(film, 'dull').length, up = marked(film, 'thumb-up', 'line').length; assert.deepEqual([boxes(film, 'film').length, dull + 1, up + 1], [14, 13, 2], 'the pictures of the film');
        assert(film.includes(`${dull - up} pictures later, or ${dull - up} × 4.17 ms = ${tenth((dull - up) * 4.17)} ms`) && html.includes('1000 ms ÷ 240 = 4.17 ms'), 'the time from the film');

        const cells = [...html.matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([^<]*)</g)].map(c => c[1]));
        assert.deepEqual(cells, [...[30, 60, 120, 240].map(r => [String(r), three(1000 / r) + ' ms', three(500 / r) + ' ms']), ...[['Low speed', 10], ['Full speed', 1], ['High speed', 0.125]].map(([name, v]) => [name, v + ' ms', String(1000 / v)])], 'the two tables');
        const slow = { poll: 8, game: 60, display: 60 }; near(total(slow) - total({ ...slow, poll: 1 }), 3.5, 'the right option of the last question', 1e-5);
        return { 'study-35-3-p1': 1000 / 144, 'study-35-3-p2': add(Array.from({ length: 100 }, (_, i) => 10 - (i + 0.5) / 10)) / 100, 'study-35-3-p3': follow({ poll: 1, game: 120, display: 120, hold: 0, row: 1, vrr: false }, 0, LATE).at(-1) };
    },
    4: (page, html, quick) => {
        const { picture, said } = page, turned = v => Math.abs(v) + '%' + (v > 0 ? ' to the right' : v < 0 ? ' to the left' : '');
        /* How far the stick tilts, and how much of its track is blue, both from -100 to 100. */
        const tilt = (svg, x, y) => { const [w] = circles(svg, 'wiper'); return Math.atan2(w.cx - x, y - w.cy) * 180 / Math.PI / TILT * 100; }, blue = (svg, x, y) => { const arc = name => { const p = pathPoints(marked(svg, name, 'path')[0]), a = p.map(([u, v]) => Math.atan2(u - x, y - v) * 180 / Math.PI); return a.at(-1) - a[0]; }; return arc('track-low') / (arc('track-low') + arc('track-high')); };
        for (let thumb = -100; thumb <= 100; thumb += 5) {
            page.set('push-thumb', thumb); const svg = picture('push-view'), at = 'the stick at ' + thumb + '%', top = 100 + thumb, code = Math.min(4095, convert(top, 200)), volts = 3.3 * top / 200, text = said('push-result');
            const [, share, part, v, printed] = /^The wiper is at ([\d.]+)% of the track\. 3\.3 V × ([\d.]+) = ([\d.]+) V, and the code is (\d+)\.$/.exec(text).map(Number);
            near(share, top / 2, at); near(3.3 * part, v, at + ': the sum does not come out'); near(v, volts, at, 1e-4); assert.equal(printed, code, at + ': the code'); assert(svg.includes(`>code ${code}<`) && svg.includes(`>wiper ${v} V<`), at + ': the numbers in the drawing');
            assert(Math.abs(tilt(svg, 165, 146) - thumb) < 0.1, at + ': the tilt'); near(blue(svg, 165, 146), top / 200, at + ': the blue part of the track', 5e-3); drawn(boxes(svg, 'volts')[0].width, 270 * volts / 3.3, at + ': the bar');
            assert.deepEqual(faults(svg), [], at + ': labels'); inside(svg, at); count.drawings++;
        }
        page.click('push-reset'); assert.equal(said('push-result'), /id="push-result">([^<]*)</.exec(html)[1], 'the first result of the stick is not in the HTML');
        assert(html.includes(`It has ${Number((3.3 * 0.75).toFixed(4))} V, and the code is ${convert(3, 4)}.`) && html.includes('4096 steps between 0 V and 3.3 V. Each step is ' + three(3300 / 4096) + ' mV'), 'the text around the first lab of the stick');

        // A track of a thousand slices. The slices from 45% to 50% are worn and have four times the resistance.
        const slices = Array.from({ length: 1000 }, (_, i) => i >= 450 && i < 500 ? 4 : 1), left = add(slices.slice(0, 500)), whole = add(slices), share = left / whole, track = picture('worn-track'), pieces = boxes(track, 'piece'), at = lines(track, 'wiper-at').map(l => (l.x1 - 20) / 300);
        assert.equal(pieces.length, 6); [[45, 5, 50], [45, 20, 50]].forEach((want, k) => want.forEach((v, i) => { drawn(pieces[3 * k + i].width, 300 * v / add(want), 'a piece of the worn track'); assert.equal(words(track, 'piece-text')[3 * k + i], String(v)); }));
        near(at[0], 0.5, 'the wiper by length', 1e-3); near(at[1], share, 'the wiper by resistance', 1e-3); assert(track.includes('>wiper at 50 of 100<') && track.includes(`>wiper at ${left / 10} of ${whole / 10}<`), 'the numbers of the wiper');
        assert(html.includes(`The wiper gets ${left / 10} ÷ (${left / 10} + ${(whole - left) / 10}) = ${three(share * 100)}% of the 3.3 V. That is a reading of (${three(share * 100)} − 50) ÷ 50 = ${Math.round((share - 0.5) / 0.5 * 100)}% to the right`), 'the sum of the worn track');

        const pushes = Array.from({ length: 41 }, (_, i) => 5 * i - 100); let own = 0;
        for (let zone = 0; zone <= 30; zone++) for (let rest = 0; rest <= 30; rest++) {
            page.host('worn-zone').value = String(zone); page.host('worn-rest').value = String(rest);
            for (const thumb of pushes) {
                if (quick && thumb % 25) continue;
                page.set('worn-thumb', thumb);
                const at = `the worn stick at ${thumb}, ${rest} and ${zone}`, reading = Math.max(-100, Math.min(100, thumb + rest)), size = Math.abs(reading), code = Math.min(4095, convert(100 + reading, 200)), text = said('worn-result'), svg = picture('worn-view');
                // The speed grows evenly from 0 at the edge of the dead zone to full speed at the stop.
                const speed = size > zone ? (size - zone) / (100 - zone) * 100 : 0, [, printed] = /code (\d+)\./.exec(text);
                assert.equal(Number(printed), code, at + ': the code'); assert(svg.includes(`>code ${code}<`) && svg.includes(`>reading ${size}%${turned(reading).replace(/^\d+%/, '')}<`), at + ': the numbers in the drawing');
                if (speed) { const [, a, b, c, d, e] = /Speed \((\d+) − (\d+)\) ÷ \((\d+) − (\d+)\) = ([\d.]+)% of full speed\./.exec(text).map(Number); near(e, speed, at + ': the speed', 5e-3); near((a - b) / (c - d) * 100, e, at + ': the sum does not come out', 5e-3); } else assert(/the speed is 0|The speed is 0/.test(text), at + ': "' + text + '"');
                assert.equal(/walks by itself/.test(text), thumb === 0 && rest > zone, at + ': "' + text + '"'); if (thumb === 0) own++;
                assert(Math.abs(tilt(svg, 170, 92) - thumb) < 0.1, at + ': the tilt'); drawn(lines(svg, 'reading')[0].x1, 170 + 1.5 * reading, at + ': the reading'); assert(Math.abs(lines(svg, 'reading')[0].x1 - 20 - 300 * code / 4096) < 0.1, at + ': the scale of the codes');
                const [z] = boxes(svg, 'zone'), [bar] = boxes(svg, 'speed'); assert.equal(!!z, zone > 0); if (z) assert(Math.abs(z.width - 3 * zone) < 0.02 && Math.abs(z.x - (170 - 1.5 * zone)) < 0.02, at + ': the dead zone');
                assert.equal(!!bar, speed > 0, at + ': the bar of the speed'); if (bar) { drawn(bar.width, speed * 1.5, at + ': the bar of the speed'); drawn(reading > 0 ? bar.x : bar.x + bar.width, 170, at + ': the side of the speed'); }
                if (thumb % 50 === 0 && zone % 5 === 0 && rest % 5 === 0) { assert.deepEqual(faults(svg), [], at + ': labels'); inside(svg, at); count.drawings++; }
                count.sticks++;
            }
        }
        assert.equal(own, 31 * 31, 'settings without a thumb');
        for (const [v, words] of [[-100, 'code 0'], [0, '2048'], [100, '4095']]) { const [, x] = new RegExp(`<text x="([\\d.]+)" y="168"[^>]*>${words}<`).exec(picture('worn-view')) || [], anchor = 170 + 1.5 * v; near(Number(x), anchor, 'the number ' + words + ' on the scale', 1e-3); }

        // The character on the ground. All 60 pictures of a second are measured.
        const head = () => circles(picture('worn-walk'), 'head')[0].cx, go = (thumb, rest, zone) => { page.host('worn-thumb').value = String(thumb); page.host('worn-rest').value = String(rest); page.set('worn-zone', zone); };
        for (const [thumb, rest, zone] of [[0, 12, 8], [0, 12, 12], [0, 30, 0], [100, 0, 8], [-100, 0, 30], [-35, 12, 12], [-20, 12, 12], [-25, 12, 12], [5, 12, 12]]) {
            page.click('worn-reset'); go(thumb, rest, zone); page.tick(); const reading = Math.max(-100, Math.min(100, thumb + rest)), want = Math.abs(reading) > zone ? Math.sign(reading) * (Math.abs(reading) - zone) / (100 - zone) * 150 / 60 : 0; let x = head(), jumps = 0;
            for (let i = 0; i < 240; i++) { page.tick(); const now = head(), svg = picture('worn-walk'), move = now - x; if (Math.abs(move) > 200) jumps++; else assert(Math.abs(move - want) < 0.02, `the character moves by ${move} px, not ${want}, at ${thumb}, ${rest}, ${zone}`); inside(svg, 'the character at x = ' + now); x = now; }
            assert(Math.abs(want) < 2 || jumps > 0, 'the character never comes back into the picture');
        }
        // The answer below the lab, found with the steps of the slider.
        const step = Number(/id="worn-thumb" min="-100" max="100" step="(\d+)"/.exec(html)[1]), first = way => { for (let v = step; v <= 100; v += step) { go(way * v, 12, 12); if (!/the speed is 0/i.test(said('worn-result'))) return v; } };
        assert.equal(first(1), step); assert(html.includes(`That is ${12 + 12}%, so the character starts at the next step of the slider, at ${first(-1)}%. To the right it starts at the first step.`), 'the answer below the worn stick');
        assert(html.includes(`the example uses 7849 of 32767, or about ${Math.round(7849 / 32767 * 100)}%`), 'the dead zone as a circle');
        page.click('worn-reset'); page.tick(); page.click('worn-pause'); const still = head(); for (let i = 0; i < 30; i++) page.tick(); assert(head() === still && said('worn-pause') === 'Play', 'Pause'); page.click('worn-pause'); for (let i = 0; i < 30; i++) page.tick(); assert(head() > still && said('worn-pause') === 'Pause', 'Play');
        page.click('worn-reset'); assert.equal(said('worn-result'), /id="worn-result">([^<]*)</.exec(html)[1], 'the first result of the worn stick is not in the HTML');

        const [axis, again] = page.circuits; assert.equal(page.circuits.length, 2); assert.equal(JSON.stringify({ ...axis, title: '' }), JSON.stringify({ ...again, title: '' }), 'the exercise shows another circuit');
        assert.deepEqual(nets(axis), ['3.3 V.vcc R1.a', 'R1.b ground.gnd', 'R1.wiper converter.a'], 'the wiring of the stick');

        for (const line of [`2,000,000 ÷ 100 ÷ 60 = ${Math.floor(2e6 / 100 / 60)} hours`, `iFixit uses 80 turns per minute and gets ${Math.round(2e6 / 80 / 60)} hours`, `A field of 10 mT gives 1650 + 10 × 15 = ${1650 + 150} mV`, `9 V ÷ 10 kΩ = ${tenth(9 / 10)} mA`, `The power is 9 V × ${tenth(9 / 10)} mA = ${tenth(81 / 10)} mW`, `Code: 2.475 ÷ 3.3 × 4096 = ${convert(3, 4)}`, `(50 − 8) ÷ (100 − 8) = ${three(42 / 92 * 100)}%`, `(28 − 10) ÷ (100 − 10) = ${three(18 / 90 * 100)}%`]) assert(html.includes(line), 'not on the page: ' + line);
        // The bench: plus to the left pin, minus to the right pin, the meter between the middle pin and minus.
        const bench = picture('bench-wires'), pins = lines(bench, 'pin').map(l => [l.x1, l.y2]), ways = marked(bench, 'bench', 'path').map(tag => { let x = 0, y = 0; return [...attr(tag, 'd').matchAll(/([MHV])([\d.]+)(?: ([\d.]+))?/g)].map(([, c, a, b]) => { if (c === 'M') { x = +a; y = +b; } else if (c === 'H') x = +a; else y = +a; return [x, y]; }); });
        assert.equal(pins.length, 3); assert.deepEqual([ways[0].at(-1), ways[2][0], ways[1].at(-1)], pins, 'the wires at the pins'); assert.deepEqual([ways[0][0], ways[1][0]], [[44, 140], [44, 192]], 'the wires at the battery'); assert(ways[3].at(-1)[1] === ways[1][1][1] && ways[3][0][0] === pins[1][0], 'the meter does not reach the minus side'); assert(/ y="134"[^>]*>\+</.test(bench) && / y="208"[^>]*>−</.test(bench), 'the signs of the battery');

        const worn = convert(1815, 3300), reading = Math.round((worn - 2048) / 2048 * 1e4) / 100, hall = convert(1650 + 20 * 15, 3300);
        return { 'study-35-4-p1': 3.3 / 10, 'study-35-4-p2': worn, 'study-35-4-p3': Math.round((reading - 5) / 95 * 1e4) / 100, 'study-35-4-p4': hall };
    },
    5: (page, html, quick) => {
        const { picture, said } = page, ROWS = ['QWE', 'ASD', 'ZXC'], KEYS = ROWS.join(''), three3 = [0, 1, 2], named = (list, last = 'and') => list.length > 1 ? list.slice(0, -1).join(', ') + ` ${last} ` + list.at(-1) : list[0] || 'no key', first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1];
        const press = (host, name) => { const b = page.host(host).children.find(x => (x.textContent || x.getAttribute('aria-label')) === name); assert(b, 'no button ' + name); b.dispatchEvent({ type: 'click', target: b }); return b; };
        /* The wires that the column at 0 V pulls down, each with the round in which it is reached. Wires 0 to 2 are the rows, 3 to 5 the columns. With a diode at every key, a column can pull a row down, and a row can never pull a column down. */
        const reach = (set, column, diodes) => {
            const round = new Map([[3 + column, 0]]);
            for (let n = 1, before = 0; before !== round.size; n++) { before = round.size; for (const k of set) { const r = Math.floor(KEYS.indexOf(k) / 3), c = 3 + KEYS.indexOf(k) % 3; for (const [from, to] of diodes ? [[c, r]] : [[c, r], [r, c]]) if (round.get(from) < n && !round.has(to)) round.set(to, n); } }
            return round;
        };
        const readAt = (set, column, diodes) => { const round = reach(set, column, diodes); return three3.filter(r => round.has(r)).map(r => ROWS[r][column]); }, readAll = (set, diodes) => { const got = three3.map(c => readAt(set, c, diodes)); return [...KEYS].filter((k, i) => got[i % 3].includes(k)); };
        // The same without a rule: 10 kΩ to 3.3 V at each row, 1 Ω for each closed contact, and 1 GΩ to 3.3 V at a column that is open.
        const volts = (set, column) => {
            const G = Array.from({ length: 6 }, (_, w) => { const row = Array(7).fill(0), g = w < 3 ? 1e-4 : 1e-9; row[w] = g; row[6] = 3.3 * g; return row; });
            for (const k of set) { const r = Math.floor(KEYS.indexOf(k) / 3), c = 3 + KEYS.indexOf(k) % 3; G[r][r]++; G[c][c]++; G[r][c]--; G[c][r]--; }
            G[3 + column] = Array.from({ length: 7 }, (_, w) => w === 3 + column ? 1 : 0);
            for (let i = 0; i < 6; i++) { const p = G.slice(i).reduce((m, r) => Math.abs(r[i]) > Math.abs(m[i]) ? r : m); G.splice(G.indexOf(p), 1); G.splice(i, 0, p); for (const r of G) if (r !== p) { const f = r[i] / p[i]; if (f) for (let j = i; j < 7; j++) r[j] -= f * p[j]; } }
            return G.map((r, i) => r[6] / r[i]);
        };
        if (!quick) for (let n = 0; n < 512; n++) for (const column of three3) { const set = [...KEYS].filter((_, i) => n >> i & 1), round = reach(set, column, false); volts(set, column).forEach((v, w) => assert(round.has(w) ? v < 0.01 : v > 3.29, `${set}, column ${column + 1}: wire ${w} is at ${v} V`)); }
        const distinct = list => [...new Set(list)].sort((a, b) => a - b), onLine = ([x, y], l, eps = 0.03) => { const dx = l.x2 - l.x1, dy = l.y2 - l.y1, d = Math.hypot(dx, dy), t = ((x - l.x1) * dx + (y - l.y1) * dy) / d; return Math.abs((x - l.x1) * dy - (y - l.y1) * dx) / d < eps && t > -eps && t < d + eps; };
        /* One drawing of the matrix with its dots. Returns the dots and the way on which each of them has to move. */
        const look = (svg, flow, set, column, diodes, where) => {
            const round = reach(set, column, diodes), free = reach(set, column, false), now = readAt(set, column, diodes), scan = readAll(set, diodes), held = three3.filter(r => free.has(r) && !round.has(r));
            const caps = ['down', 'up', 'ghost'].flatMap(kind => boxes(svg, kind).map(b => ({ ...b, kind }))), xs = distinct(caps.map(c => c.x)), ys = distinct(caps.map(c => c.y)); assert.deepEqual([caps.length, xs.length, ys.length], [9, 3, 3], where + ': the nine keys');
            const wires = new Map(), links = [], blocked = [];
            for (const b of caps) {
                const r = ys.indexOf(b.y), c = xs.indexOf(b.x), k = ROWS[r][c], [, x, y] = new RegExp(`<text x="([\\d.]+)" y="([\\d.]+)"[^>]*>${k}<`).exec(svg).map(Number); assert(x > b.x && x < b.x + b.width && y > b.y && y < b.y + b.height, `${where}: the letter ${k} is not on its key`);
                assert.equal(b.kind, set.has(k) ? 'down' : scan.includes(k) ? 'ghost' : 'up', `${where}: the key ${k}`); const says = words(svg, 'says-' + k); if (says[0] === 'blocked') blocked.push(k); else assert.deepEqual(says, now.includes(k) ? [set.has(k) ? 'read' : 'wrong'] : [], `${where}: the word at ${k}`);
                for (const tag of marked(svg, 'link', 'line')) { const [l] = numbers(['x1', 'y1', 'x2', 'y2'], [tag]); if (l.x1 > b.x - 1 && l.x1 < b.x + b.width && l.y1 > b.y - 1 && l.y1 < b.y + b.height) { links.push({ ...l, r, c, k }); assert.equal(attr(tag, 'stroke') === '#6ee7ff', round.has(r) && round.has(3 + c), `${where}: the color of the contact ${k}`); } }
            }
            assert.deepEqual(links.map(l => l.k).sort(), [...set].sort(), where + ': the closed contacts');
            // The symbol of a diode points along its x axis. Turned by 45 degrees, it points from the row down to the column.
            const signs = [...svg.matchAll(/cm-diode" transform="translate\(([\d.]+) ([\d.]+)\) rotate\((\d+)\)/g)].map(m => m.slice(1).map(Number)); assert(signs.length === (diodes ? 9 : 0) && signs.every(([x, y, turn], i) => { const b = caps.find(q => x > q.x && x < q.x + q.width && y > q.y && y < q.y + q.height); return turn === 45 && b && signs.findIndex(s => s[0] === x && s[1] === y) === i; }), where + ': the diodes at the keys');
            for (const r of three3) { const [low] = lines(svg, 'low-r' + r); assert.equal(!!low, round.has(r), `${where}: the color of row ${r + 1}`); assert.deepEqual(words(svg, 'volts-' + r), [round.has(r) ? diodes ? '0.6 V' : '0 V' : '3.3 V'], `${where}: the voltage of row ${r + 1}`); if (low) wires.set(r, low); }
            for (const c of three3) { const [low] = lines(svg, 'low-c' + c); if (low) wires.set(3 + c, low); assert.equal(!!low, round.has(3 + c), `${where}: the color of column ${c + 1}`); }
            // A diode stops the current of a row where it would go from a column back to a row.
            const stops = held.map(r => links.filter(a => a.r === r).flatMap(a => links.filter(b => b.c === a.c && b.r !== r && free.get(b.r) === free.get(r) - 2 && free.get(3 + a.c) === free.get(r) - 1)).map(b => b.k));
            assert(stops.every(list => list.some(k => blocked.includes(k))) && blocked.every(k => stops.some(list => list.includes(k))), `${where}: blocked at ${blocked}`); assert.equal(marked(svg, 'stopped', 'path').length, held.length, where + ': the ways that end at a diode');
            // Every dot is on a wire or a contact that carries current. Each wire leads to the key through which it was pulled down.
            const exit = w => links.find(l => w < 3 ? l.r === w && round.get(3 + l.c) === round.get(w) - 1 : l.c === w - 3 && round.get(l.r) === round.get(w) - 1);
            const dots = circles(flow, 'dot').map(({ cx, cy }) => {
                const ways = []; for (const [w, l] of wires) if (onLine([cx, cy], l)) { const out = exit(w); ways.push(w === 3 + column ? [0, -1, cy - l.y1] : w < 3 ? [Math.sign(out.x1 - cx), 0, Math.abs(out.x1 - cx)] : [0, Math.sign(out.y2 - cy), Math.abs(out.y2 - cy)]); }
                for (const l of links) if (onLine([cx, cy], l) && round.has(l.r) && round.has(3 + l.c) && (!diodes || l.c === column)) { const left = Math.hypot(l.x2 - cx, l.y2 - cy), down = round.get(l.r) > round.get(3 + l.c) ? 1 : -1; ways.push([down * Math.SQRT1_2, down * Math.SQRT1_2, down > 0 ? left : Math.hypot(l.x1 - cx, l.y1 - cy)]); }
                assert(ways.length, `${where}: a dot at ${cx}, ${cy} is not on the way of the current`); return { at: [cx, cy], ways };
            });
            for (const r of three3) assert.equal(dots.some(d => wires.has(r) && Math.abs(d.at[1] - wires.get(r).y1) < 0.03 && d.at[0] < links[0]?.x1 + 200), round.has(r), `${where}: the current of row ${r + 1}`);
            // A column that is low without a current has no dots. A dot that only crosses it runs along a row.
            for (const c of three3) if (c !== column && wires.has(3 + c) && !three3.some(r => round.get(r) === round.get(3 + c) + 1)) assert(dots.every(d => !onLine(d.at, wires.get(3 + c)) || three3.some(r => wires.has(r) && onLine(d.at, wires.get(r)))), `${where}: dots in column ${c + 1}, where no current flows`);
            return dots;
        };
        const lab = (id, diodes) => {
            const set = new Set(['Q', 'W', 'S']); let column = 0, wrong = 0, bad = 0, safe = 0; page.click(id + '-reset'); assert.equal(said(id + '-result'), first(id + '-result'), id + ': the first result is not in the HTML'); look(picture(id + '-view'), picture(id + '-flow'), set, 0, false, id + ': the start');
            if (diodes) { page.host(id + '-diodes').checked = true; page.click(id + '-diodes', 'change'); } for (const k of [...set]) { press(id + '-keys', k); set.delete(k); }
            for (let g = 0; g < 512; g++) {
                if (g) { const k = KEYS[Math.log2(g & -g)], b = press(id + '-keys', k); if (!set.delete(k)) set.add(k); assert.equal(b.getAttribute('aria-pressed'), String(set.has(k)), 'the state of the button ' + k); }
                const all = readAll(set, diodes), ghosts = all.filter(k => !set.has(k)), corners = [...KEYS].filter((k, i) => !set.has(k) && [...set].some(a => [...set].some(b => { const p = KEYS.indexOf(a), q = KEYS.indexOf(b); return p !== i && q !== i && Math.floor(p / 3) === Math.floor(i / 3) && q % 3 === i % 3 && set.has(KEYS[Math.floor(q / 3) * 3 + p % 3]); })));
                assert.equal(ghosts.length > 0, !diodes && corners.length > 0, 'the rule of the rectangle for ' + [...set]); if (ghosts.length) wrong++;
                if (set.size === 3 && !diodes) { const cols = distinct([...set].map(k => KEYS.indexOf(k) % 3)).length, rows = distinct([...set].map(k => Math.floor(KEYS.indexOf(k) / 3))).length; if (ghosts.length) { bad++; assert.deepEqual([rows, cols, ghosts], [2, 2, corners], 'three corners and the fourth one'); } else { safe++; assert(rows !== 2 || cols !== 2, 'a safe set'); } }
                if (quick && g % 5 && (set.size !== 3 || g % 3)) continue;
                for (let i = 0; i < 3; i++) {
                    const where = `${id}: keys ${[...set].join('') || 'none'}, column ${column + 1}${diodes ? ', diodes' : ''}`, now = readAt(set, column, diodes), free = reach(set, column, false), held = three3.filter(r => free.has(r) && !reach(set, column, diodes).has(r)).map(r => r + 1);
                    assert.equal(said(id + '-result'), !set.size ? 'No key is pressed. All rows stay at 3.3 V.' : `Column ${column + 1} is at 0 V, and the chip reads ${named(now)}.${held.length ? ` ${held.length > 1 ? 'Rows' : 'Row'} ${named(held)} ${held.length > 1 ? 'stay' : 'stays'} at 3.3 V, because a diode blocks the detour.` : ''} One full scan reads ${named(all)}.${ghosts.length ? ` Nobody pressed ${named(ghosts, 'or')}.` : ''}`, where);
                    if (set.size === 3) assert.deepEqual([boxes(picture(id + '-view'), 'ghost').length, / Nobody pressed \w\.$/.test(said(id + '-result'))], ghosts.length ? [1, true] : [0, false], where + ': the mark of the ghost key');
                    const dots = look(picture(id + '-view'), picture(id + '-flow'), set, column, diodes, where);
                    if (set.size <= 3) {
                        assert.deepEqual(faults(picture(id + '-view')), [], where + ': labels'); inside(picture(id + '-view'), where); inside(picture(id + '-flow'), where); count.drawings++;
                        // One picture of the screen later, each dot is a little farther on its way.
                        page.tick(); const a = look(picture(id + '-view'), picture(id + '-flow'), set, column, diodes, where); page.tick(); const step = 40 / 60, b = circles(picture(id + '-flow'), 'dot');
                        for (const { at, ways } of a) assert(ways.some(([dx, dy, left]) => left < step + 0.05 || b.some(p => Math.hypot(p.cx - at[0] - dx * step, p.cy - at[1] - dy * step) < 0.03)), `${where}: the dot at ${at} goes the wrong way`); assert(dots.length === 0 || a.length > 0, where);
                    }
                    page.click(id + '-next'); column = (column + 1) % 3; count.scans++;
                }
            }
            assert.deepEqual(diodes ? [wrong] : [wrong, bad, safe], diodes ? [0] : [384, 36, 48], id + ': the number of bad sets');
        };
        lab('matrix', false); lab('diode', true); if (!quick) lab('diode', false);
        page.click('matrix-reset'); press('matrix-keys', 'W'); assert(!/A/.test(said('matrix-result')) && html.includes('Without W, the chip no longer reads A.'), 'the answer below the first matrix');
        page.click('diode-reset'); assert.equal(page.host('diode-diodes').checked, false, 'Reset keeps the diodes'); page.host('diode-diodes').checked = true; page.click('diode-diodes', 'change'); assert(words(picture('diode-view'), 'says-W')[0] === 'blocked' && words(picture('diode-view'), 'volts-1')[0] === '3.3 V' && html.includes('The detour ends at the diode next to W. Row 2 stays at 3.3 V, and the chip no longer reads A.'), 'the answer below the second matrix');
        page.click('matrix-pause'); page.tick(); const rest = picture('matrix-flow'), moving = picture('diode-flow'); for (let i = 0; i < 5; i++) page.tick(); assert(picture('matrix-flow') === rest && picture('diode-flow') !== moving && said('matrix-pause') === 'Play', 'Pause'); page.click('matrix-pause'); for (let i = 0; i < 5; i++) page.tick(); assert(picture('matrix-flow') !== rest && said('matrix-pause') === 'Pause', 'Play');
        const scan = page.shown['scan-steps']; assert.equal(scan.length, 3); scan.forEach((s, i) => { look(s.svg, s.svg, new Set(['S']), i, false, 'step ' + (i + 1)); assert.equal(s.title, `Column ${i + 1} is at 0 V.`); assert.equal(/The chip reads S/.test(s.text), i === 1); });

        // The two circuits. Each diode is tried on and off, and the state that agrees with itself counts.
        const settle = spec => {
            const spots = spec.parts.flatMap(p => pinsOf(p).map(q => [q.x, q.y])), touch = spots.filter((a, i) => spots.some((b, k) => k > i && a[0] === b[0] && a[1] === b[1])), groups = nets({ ...spec, wires: [...spec.wires, ...touch.map(p => [p, p])] }), net = pin => { const i = groups.findIndex(g => `  ${g} `.includes(` ${pin} `)); assert(i >= 0, 'no net for ' + pin); return i; }, N = groups.length, parts = spec.parts.map(p => ({ ...p, name: p.label || p.key })), diodes = parts.filter(p => p.key === 'diode');
            for (let state = 0; state < 2 ** diodes.length; state++) {
                const G = Array.from({ length: N }, () => Array(N + 1).fill(0)), join = (a, b, g, emf = 0) => { G[a][a] += g; G[b][b] += g; G[a][b] -= g; G[b][a] -= g; G[a][N] += g * emf; G[b][N] -= g * emf; }; for (let i = 0; i < N; i++) G[i][i] += 1e-12;
                for (const p of parts) if (p.key === 'resistor') join(net(p.name + '.a'), net(p.name + '.b'), 1 / (parseFloat(p.value) * 1000)); else if (p.key === 'pushbutton' && p.value === 'pressed') join(net(p.name + '.a'), net(p.name + '.b'), 1e3);
                diodes.forEach((p, k) => { if (state >> k & 1) join(net(p.name + '.anode'), net(p.name + '.cathode'), 1e3, 0.6); }); for (const [pin, v] of [['9 V.vcc', 9], ['ground.gnd', 0]]) { const i = net(pin); G[i].fill(0); G[i][i] = 1; G[i][N] = v; }
                for (let i = 0; i < N; i++) { const p = G.slice(i).reduce((m, r) => Math.abs(r[i]) > Math.abs(m[i]) ? r : m); G.splice(G.indexOf(p), 1); G.splice(i, 0, p); for (const r of G) if (r !== p) { const f = r[i] / p[i]; if (f) for (let k = i; k <= N; k++) r[k] -= f * p[k]; } }
                const V = G.map((r, i) => r[N] / r[i]), drop = p => V[net(p.name + '.anode')] - V[net(p.name + '.cathode')]; if (!diodes.every((p, k) => state >> k & 1 ? drop(p) > 0.6 - 1e-9 : drop(p) < 0.6 + 1e-9)) continue;
                // The current into a part at one of its pins.
                const into = (p, pin) => { const [a, b] = p.key === 'diode' ? ['anode', 'cathode'] : ['a', 'b'], u = V[net(p.name + '.' + a)] - V[net(p.name + '.' + b)], i = p.key === 'resistor' ? u / parseFloat(p.value) / 1000 : p.key === 'pushbutton' ? p.value === 'pressed' ? u * 1e3 : 0 : state >> diodes.indexOf(p) & 1 ? (u - 0.6) * 1e3 : 0; return pin === a ? i : -i; };
                return { V: pin => V[net(pin)], into, parts };
            }
            assert.fail('no state of the diodes agrees with itself');
        };
        const [bare, safe] = page.circuits, UNIT = { E: [1, 0], W: [-1, 0], S: [0, 1], N: [0, -1] }; assert.equal(page.circuits.length, 3);
        for (const [spec, one, other] of [[bare, 0, 0], [safe, 0.6, 9]]) {
            const real = settle(spec), pins = real.parts.flatMap(p => pinsOf(p).map(q => ({ p, pin: q.name, at: [q.x, q.y] }))), where = spec.title.slice(0, 30), texts = spec.texts.map(t => t.text); near(real.V('R1.b') + 1, one + 1, where + ': row 1', 1e-3); near(real.V('R2.b') + 1, other + 1, where + ': row 2', 1e-3); assert.equal(real.V('Q.a'), real.V('W.a')); near(real.V('ground.gnd') + 1, 1, where + ': 0 V'); assert(texts.includes(`row 1: ${one} V`) && texts.includes(`row 2: ${other} V`), where + ': the voltages in the drawing');
            assert.equal(spec.parts.filter(p => p.key === 'pushbutton').map(p => p.label + ' ' + p.value).join(), 'Q pressed,W pressed,A open,S pressed', where); assert.equal(spec.arrows.length, spec === bare ? 8 : 3, where + ': the arrows');
            // From each arrow, go along the wire in both directions to the next pin or dot. At a pin, the current has to go the way of the arrow.
            for (const w of spec.arrows) {
                const [dx, dy] = UNIT[w.dir]; let ends = 0;
                for (const way of [1, -1]) {
                    let at = [w.x, w.y], [ux, uy] = [dx * way, dy * way], stop = null;
                    for (let hop = 0; hop < 6 && !stop; hop++) {
                        const ahead = [...pins.map(q => ({ at: q.at, q })), ...spec.dots.map(d => ({ at: d, dot: true })), ...spec.wires.flat().map(c => ({ at: c, corner: true }))].filter(s => { const d = (s.at[0] - at[0]) * ux + (s.at[1] - at[1]) * uy; return d > 0 && Math.abs((s.at[0] - at[0]) * uy - (s.at[1] - at[1]) * ux) < 1e-6; }).sort((a, b) => Math.hypot(a.at[0] - at[0], a.at[1] - at[1]) - Math.hypot(b.at[0] - at[0], b.at[1] - at[1]))[0]; assert(ahead, where + ': an arrow beside the wires');
                        const same = [...spec.dots.map(d => ({ at: d, dot: true })), ...pins.map(q => ({ at: q.at, q }))].find(s => s.at[0] === ahead.at[0] && s.at[1] === ahead.at[1]); if (same) { stop = same; break; }
                        const wire = spec.wires.find(l => l.some(c => c[0] === ahead.at[0] && c[1] === ahead.at[1])), i = wire.findIndex(c => c[0] === ahead.at[0] && c[1] === ahead.at[1]), turn = [wire[i - 1], wire[i + 1]].filter(Boolean).find(c => (c[0] - ahead.at[0]) * ux + (c[1] - ahead.at[1]) * uy === 0); if (!turn) break; at = ahead.at; [ux, uy] = [Math.sign(turn[0] - at[0]), Math.sign(turn[1] - at[1])];
                    }
                    if (stop && stop.q && stop.q.p.key !== 'ground' && stop.q.p.key !== 'vcc') { ends++; assert(real.into(stop.q.p, stop.q.pin) * way > 1e-6, `${where}: the arrow at ${w.x}, ${w.y} points against the current of ${stop.q.p.name}`); }
                    else if (stop && stop.q && stop.q.p.key === 'ground') { ends++; assert.equal(way, 1, where + ': an arrow comes out of 0 V'); }
                }
                assert(ends > 0, `${where}: no part near the arrow at ${w.x}, ${w.y}`);
            }
        }
        const without = settle({ ...bare, parts: bare.parts.map(p => p.label === 'W' ? { ...p, value: 'open' } : p) }); near(without.V('R2.b'), 9, 'row 2 without the wire for W', 1e-3); near((9 - 0) / 10e3 * 1000, 0.9, 'the current at the bench');
        const turned = new Set('EDA'), option = key => new RegExp(`<li data-k="${key}">([^<]*)`).exec(html.slice(html.indexOf('data-kind="choose"')))[1].trim(); assert.deepEqual(option('c').split(/, | and /).sort(), readAll(turned, false).sort(), 'the last question'); assert.deepEqual(option('a').split(/, | and /).sort(), [...turned].sort());

        const pinsFor = keys => Math.min(...Array.from({ length: keys }, (_, i) => i + 1 + Math.ceil(keys / (i + 1))));
        for (const line of [`That makes 6 + 17 = ${6 + 17} pins and 6 × 17 = ${6 * 17} crossings`, `with 23 pins, some pins would serve ${['no', 'one', 'two', 'three', 'four', 'five'][Math.ceil(102 / 23)]} keys. Five keys form ${2 ** 5} sets`, `reads ${8 * 10} keys with ${8 + 10} pins, because its 8 rows and 10 columns cross at ${8 * 10} places`, `0.3 × 3.3 V = ${three(0.99)} V`, `9 V ÷ 10 kΩ = ${tenth(9 / 10)} mA`, `With 4 rows you need ${64 / 4} columns, which makes ${4 + 64 / 4} pins`, `With 7 rows you need ${Math.ceil(64 / 7)} columns, and that is already ${7 + Math.ceil(64 / 7)} pins`]) assert(html.includes(line), 'not on the page: ' + line);
        return { 'study-35-5-p1': pinsFor(64) };
    },
    6: (page, html) => {
        const { picture, said } = page, first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1];
        // The mouse from the side. The ray through the middle of the lens has to be straight, and all rays from the red dot have to meet on the chip.
        const views = Array.from(page.shown['side-steps'], s => s.svg), rays = views.map(svg => marked(svg, 'ray', 'path').map(pathPoints)), chips = views.map(svg => boxes(svg, 'chip')[0]), dot = views.map(svg => circles(svg, 'point')[0]); assert.deepEqual([...rays.map(r => r.length)], [0, 3, 3]); assert.equal(dot[1].cx, dot[2].cx, 'the red dot leaves its place on the desk');
        for (const i of [1, 2]) {
            const [a, lens, b] = rays[i][1], [image] = circles(views[i], 'image'), middle = chips[i].x + chips[i].width / 2; assert(Math.abs((lens[0] - a[0]) * (b[1] - lens[1]) - (b[0] - lens[0]) * (lens[1] - a[1])) < 0.6, 'the ray through the middle of the lens is bent'); near(lens[0], middle, 'the lens under the chip'); for (const r of rays[i]) assert.deepEqual([r[0], r[2]], [a, b], 'the rays do not meet');
            assert(image.cx === b[0] && b[0] > chips[i].x && b[0] < chips[i].x + chips[i].width && b[1] === chips[i].y + chips[i].height, 'the picture is not on the chip'); if (i === 2) assert(chips[2].x > chips[1].x && image.cx > middle, 'the third step');
        }
        for (const svg of views) { const [beam] = lines(svg, 'beam'), [lit] = marked(svg, 'lit', 'path').map(pathPoints), [chip] = boxes(svg, 'chip'), at = beam.x1 + (142 - beam.y1) / (beam.y2 - beam.y1) * (beam.x2 - beam.x1), middle = chip.x + chip.width / 2; assert(beam.x2 > lit[0][0] && beam.x2 < lit[1][0] && Math.abs(at - middle) < 20, 'the light does not go through the window'); }

        // One line of pixels at four moves. Every number is read from the drawing.
        const shade = v => `rgb(${[0, 0, 0].map(() => Math.round(28 + v / 15 * 212)).join()})`, fits = Array.from(page.shown['fit-steps'], (s, move) => {
            const [one, two] = ['one', 'two'].map(name => boxes(s.svg, name).map((b, i) => { const v = Number(words(s.svg, name + '-value')[i]); assert.equal(attr(marked(s.svg, name, 'rect')[i], 'fill'), shade(v), `try ${move + 1}: the gray of ${v}`); return { x: b.x, v }; })), both = one.flatMap(a => two.filter(b => b.x === a.x).map(b => Math.abs(a.v - b.v))), sum = add(both);
            assert.deepEqual([one.length, two.length, both.length], [8, 8, 8 - move], `try ${move + 1}: the pixels`); assert.deepEqual(words(s.svg, 'gap').map(Number), both, `try ${move + 1}: the differences`); assert(Number.isInteger(sum / both.length), 'an average that is hard to follow');
            assert(sum ? s.text.endsWith(`add up to ${sum}, and the average is ${sum} ÷ ${both.length} = ${sum / both.length}.`) : s.text === `All ${both.length} differences are 0, so the average is 0 too. This move fits.`, `try ${move + 1}: ${s.text}`); assert(new RegExp(move ? `moved ${move} pixels? to the right` : 'stayed in its place').test(s.title)); return sum / both.length;
        });
        assert.deepEqual(fits.map(v => v === 0), [false, false, true, false], 'the move that fits');

        // The mouse. The gray values are read back from the squares, and the shift is looked for point by point on the desk.
        const grays = (svg, name) => marked(svg, name, 'rect').map(tag => { const v = (Number(/fill="rgb\((\d+),/.exec(tag)[1]) - 28) / 212 * 15; assert(Math.abs(v - Math.round(v)) < 0.04, 'a gray value of ' + v); return { x: Number(attr(tag, 'x')), y: Number(attr(tag, 'y')), v: Math.round(v) }; }), place = (v, a, b) => v ? `${Math.abs(v)} ${v > 0 ? a : b}` : ''; let lowest = Infinity;
        for (const glass of [false, true]) for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) {
            page.host('mouse-glass').checked = glass; page.click('mouse-glass', 'change'); page.set('mouse-side', dx); page.set('mouse-up', dy); const svg = picture('mouse-view'), map = picture('mouse-map'), where = `the mouse at ${dx}, ${dy}${glass ? ' on glass' : ''}`;
            const desk = grays(svg, 'desk'), one = grays(svg, 'first'), next = grays(svg, 'second'), [a] = boxes(svg, 'window-1'), [b] = boxes(svg, 'window-2'), unit = desk[1].x - desk[0].x, at = (w, i, j) => desk.find(d => d.x === w.x + i * unit && d.y === w.y + j * unit).v; assert.deepEqual([desk.length, one.length, next.length], [256, 64, 64]);
            assert.deepEqual([(b.x - a.x) / unit, (a.y - b.y) / unit], [dx, dy], where + ': the frames on the desk'); assert.deepEqual([a.width, b.width], [8 * unit, 8 * unit]); for (const [w, shot] of [[a, one], [b, next]]) shot.forEach((p, k) => assert.equal(p.v, at(w, k % 8, Math.floor(k / 8)), where + ': a picture does not show its piece of the desk'));
            // Point (x, y) of the desk is seen in both pictures. If the mouse had moved by (u, v), it would be u to the left and v farther down in the second one.
            const cells = []; for (let v = 2; v >= -2; v--) for (let u = -2; u <= 2; u++) { const both = []; for (let p = 0; p < 64; p++) { const x = p % 8 + u, y = (p >> 3) - v; if (x >= 0 && x < 8 && y >= 0 && y < 8) both.push(Math.abs(next[p].v - one[y * 8 + x].v)); } cells.push({ u, v, d: add(both) / both.length }); }
            const shown = words(map, 'cell').map(Number); assert.equal(shown.length, 25); cells.forEach((c, i) => assert(Math.abs(shown[i] - c.d) < 0.00501, `${where}: the difference at ${c.u}, ${c.v}`)); const best = boxes(map, 'best'), zero = cells.filter(c => c.d === 0), others = cells.filter(c => c.d > 0).map(c => c.d);
            assert.deepEqual(faults(svg), [], where); assert.deepEqual(faults(map), [], where); inside(svg, where); inside(map, where); count.drawings += 2;
            if (glass) { assert.deepEqual([zero.length, best.length, boxes(svg, 'patch-1').length], [25, 0, 0], where); assert.equal(said('mouse-result'), 'The difference is 0 for every move. The sensor cannot tell whether the mouse has moved.'); continue; }
            assert(zero.length === 1 && zero[0].u === dx && zero[0].v === dy && best.length === 1, where + ': the best fit'); lowest = Math.min(lowest, ...others);
            for (const [name, axis] of [[place(dx, 'right', 'left'), 'x'], [place(dy, 'up', 'down'), 'y']]) if (name) { const v = Number(new RegExp(`<text x="([\\d.]+)" y="([\\d.]+)"[^>]*>${name}<`).exec(map)[axis === 'x' ? 1 : 2]); assert(v > best[0][axis] && v < best[0][axis] + best[0][axis === 'x' ? 'width' : 'height'], `${where}: the frame in the table is not at ${name}`); }
            const [p1] = boxes(svg, 'patch-1'), [p2] = boxes(svg, 'patch-2'), size = one[1].x - one[0].x, spot = (p, shot) => shot.filter(q => q.x > p.x - 1 && q.x < p.x + p.width - 1 && q.y > p.y - 1 && q.y < p.y + p.height - 1).map(q => q.v); assert.equal(spot(p1, one).length, 9); assert.deepEqual(spot(p2, next), spot(p1, one), where + ': the yellow frames'); assert.deepEqual([Math.round((p2.x - next[0].x - p1.x + one[0].x) / size) + 0, Math.round((p2.y - next[0].y - p1.y + one[0].y) / size) + 0], [-dx + 0, dy], where + ': the move of the yellow frame');
            const way = [place(dx, 'right', 'left'), place(dy, 'up', 'down')].filter(Boolean).join(' and '), [, printed] = /at least ([\d.]+) for all other moves\.$/.exec(said('mouse-result')); assert(said('mouse-result').startsWith(`The pictures fit best ${way ? 'at ' + way : 'without a move'}. The difference is 0 there`), where + ': ' + said('mouse-result')); assert(Math.abs(printed - Math.min(...others)) < 0.00501, where + ': the next best shift');
        }
        assert(lowest > 4, 'two shifts fit almost equally well'); assert(html.includes('The frame has moved 2 pixels to the left and 1 pixel down') && html.includes('is at 2 right and 1 up'), 'the answer below the mouse'); page.click('mouse-reset'); assert.equal(said('mouse-result'), first('mouse-result'), 'the first result of the mouse is not in the HTML');

        // Hand and pointer: the counts one by one until the pointer has crossed the screen.
        const CPI = [400, 800, 1600, 3200], STEP = [0.25, 0.5, 1, 2], walk = (screen, step) => { let n = 0; for (let x = 0; x < screen; x += step) n++; return n; }; assert.equal(said('way-result'), first('way-result'), 'the first result of the hand is not in the HTML');
        CPI.forEach((cpi, i) => STEP.forEach((step, j) => {
            page.set('way-cpi', i); page.set('way-px', j); const svg = picture('way-view'), where = `${cpi} counts per inch, ${step} pixels`, hand = walk(1920, step) / cpi, [bar] = boxes(svg, 'hand'), [scale] = lines(svg, 'scale'), stop = boxes(svg, 'stop'), all = [...stop, ...boxes(svg, 'skip')].sort((a, b) => a.x - b.x), ticks = lines(svg, 'count');
            drawn(bar.width, hand * (scale.x2 - scale.x1) / 20, where + ': the bar of the hand'); assert.equal(bar.x, scale.x1); assert.deepEqual(faults(svg), [], where); inside(svg, where); count.drawings++; count.moves++; assert.equal(all.length, 12);
            const pixelAt = x => all.findIndex(p => x > p.x && x < p.x + p.width); assert.deepEqual(ticks.map(t => pixelAt(t.x1)), Array.from({ length: Math.ceil(12 / step) }, (_, n) => Math.floor(n * step)), where + ': the counts above the pixels'); assert.deepEqual([...new Set(ticks.map(t => pixelAt(t.x1)))], stop.map(p => all.findIndex(q => q.x === p.x)), where + ': the places where the pointer can stop'); ticks.slice(1).forEach((t, n) => drawn(t.x1 - ticks[n].x1, step * all[0].width, where + ': the way of one count'));
            assert.equal(said('way-result'), `Your hand moves ${three(hand)} inches, or ${three(hand * 25.4)} mm, while the pointer crosses the screen. ` + (step === 2 ? 'Each count moves the pointer by 2 pixels, so it skips every other pixel.' : `The pointer needs ${walk(1, step)} count${step < 1 ? 's' : ''} for 1 pixel.`), where); assert.deepEqual([said('way-cpi-val'), said('way-px-val')].map(String), [cpi, step].map(String));
        }));
        assert(html.includes(`At 1600 cpi, your hand moves only ${three(walk(1920, 1) / 1600)} inches. With 0.25 pixels for each count, it moves ${three(walk(1920, 0.25) / 1600)} inches again. But now the pointer needs ${walk(1, 0.25)} counts for 1 pixel.`) && walk(1920, 0.25) / 1600 === walk(1920, 1) / 400, 'the answer below the hand');
        page.set('way-px', 3); { const svg = picture('way-view'), dark = boxes(svg, 'skip').map(b => b.x), all = [...boxes(svg, 'stop').map(b => b.x), ...dark].sort((a, b) => a - b); assert.deepEqual(all.filter((_, i) => i % 2), dark.sort((a, b) => a - b), 'every other pixel is dark'); } page.click('way-reset');
        // The places of the pointer while the hand goes one inch, in steps of 1/6400 inch. With twice the counts and half the pixels, they change only where the pointer skipped pixels.
        const places = (cpi, step) => Array.from({ length: 6400 }, (_, h) => Math.floor(Math.floor(h * cpi / 6400) * step)), stops = (cpi, step) => new Set(places(cpi, step)).size;
        for (const cpi of [400, 800, 1600]) for (const step of [0.5, 1, 2]) { const was = places(cpi, step), is = places(2 * cpi, step / 2); if (step <= 1) assert.deepEqual(is, was, 'the pointer after the change'); else assert(stops(2 * cpi, step / 2) === 2 * stops(cpi, step), 'finer steps after pixels were skipped'); assert.equal(was.at(-1) <= is.at(-1) && is.at(-1) - was.at(-1) <= 1, true, 'the pointer goes as far as before'); }
        assert(html.includes('The steps of the pointer get finer only if it skipped pixels before.') && html.includes('On the screen, the steps get finer only if the pointer skipped pixels before.'), 'the steps of the pointer');

        const speed = 40 * 25.4 / 6469;
        for (const line of [`the mouse moves 40 × 25.4 mm ÷ 6469 = ${three(speed)} mm from one picture to the next`, `25.4 mm ÷ 1600 = ${three(25.4 / 1600)} mm`, `your hand has to move 1920 ÷ 400 = ${1920 / 400} inches`, `3840 ÷ 0.5 = ${walk(3840, 0.5)} counts`]) assert(html.includes(line), 'not on the page: ' + line);
        assert.equal(page.circuits.length, 1);
        return { 'study-35-6-p1': Math.round(50 / 25.4 * 1600 / 10) * 10, 'study-35-6-p2': walk(3840, 0.5) / 800 };
    },
    7: (page, html, quick) => {
        const { picture, said } = page, KEYS = 'QWEASDZXC', named = list => list.length > 1 ? list.slice(0, -1).join(', ') + ' and ' + list.at(-1) : list[0] || 'no key', first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1];
        const press = (host, name) => { const b = page.host(host).children.find(x => x.textContent === name); assert(b, 'no button ' + name); b.dispatchEvent({ type: 'click', target: b }); return b; };
        // The report. The code of a letter is its place in the alphabet, and A has the code 4.
        const MORE = { 'left Shift': 2, 'left Ctrl': 1, 'right Alt': 64 }, offer = [...Object.keys(MORE), ...KEYS], two = v => v.toString(16).toUpperCase().padStart(2, '0'), codeOf = k => 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.indexOf(k) + 4; let held = ['E', 'left Shift'];
        const report = where => {
            const letters = held.filter(k => k.length === 1), others = held.filter(k => k.length > 1), high = add(others.map(k => MORE[k])), bytes = [high, 0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 6; i++) bytes[2 + i] = letters.length > 6 ? 1 : letters[i] ? codeOf(letters[i]) : 0;
            const svg = picture('report-view'); bytes.forEach((v, i) => { assert.deepEqual(words(svg, 'byte-' + i), [two(v)], `${where}: byte ${i + 1}`); if (i > 1) assert.deepEqual(words(svg, 'under-' + i), [letters.length > 6 ? '?' : letters[i - 2] || 'free'], `${where}: the word under byte ${i + 1}`); }); for (let bit = 0; bit < 8; bit++) assert.deepEqual(words(svg, 'bit-' + bit), [String(high >> bit & 1)], `${where}: bit ${bit}`);
            for (const [side, bits] of [['right', high >> 4], ['left', high & 15]]) assert(svg.includes(`>${side} keys: digit ${'0123456789ABCDEF'[bits]}<`), `${where}: the digit on the ${side}`);
            assert.equal(said('report-result'), `The keyboard sends ${bytes.map(two).join(' ')}. ` + (letters.length > 6 ? `${letters.length} letters are down, and there are only 6 places.` : held.length ? `${named([...letters, ...others])} ${held.length > 1 ? 'are' : 'is'} down.` : 'No key is down.'), where); count.reports++;
        };
        page.click('report-reset'); report('the start of the report'); assert.equal(said('report-result'), first('report-result'), 'the first report is not in the HTML');
        for (let g = 1; g < (quick ? 1024 : 4096); g++) { const name = offer[Math.log2(g & -g)], b = press(name.length === 1 ? 'report-letters' : 'report-others', name); held = held.includes(name) ? held.filter(k => k !== name) : [...held, name]; assert.equal(b.getAttribute('aria-pressed'), String(held.includes(name)), 'the state of the button ' + name); if (!quick || g % 5 === 0) report('the report with ' + held); }
        {
            const svg = picture('report-view'), place = list => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)</g)].filter(m => list.includes(m[3])).map(m => [Number(m[1]), m[3], Number(m[2])]), under = place(['GUI', 'Alt', 'Shift', 'Ctrl']).sort((a, b) => a[0] - b[0]), bitX = Array.from({ length: 8 }, (_, bit) => Number(/ x="([\d.]+)"/.exec(marked(svg, 'bit-' + bit, 'text')[0])[1])), [right, left] = ['right', 'left'].map(side => Number(new RegExp(`<text x="([\\d.]+)"[^>]*>${side} keys: digit`).exec(svg)[1]));
            assert.deepEqual(bitX.map((x, bit) => [under.find(u => Math.abs(u[0] - x) < 1)[1], Math.abs(x - right) < Math.abs(x - left) ? 'right' : 'left']), ['left', 'right'].flatMap(s => ['Ctrl', 'Shift', 'Alt', 'GUI'].map(k => [k, s])), 'the names of the bits');
        }
        assert(html.includes(`With left Shift down, the two groups of four bits are ${[2 >> 4, 2 & 15].map(v => v.toString(2).padStart(4, '0')).join(' and ')}, so the first byte is ${two(MORE['left Shift'])}.`) && html.includes(`The code of E is ${two(codeOf('E'))}.`), 'the example of a byte');
        assert(html.includes(`The key to the right of T has the code ${two(codeOf('Y'))} on an American and on a German keyboard.`) && html.includes(`so ${two(codeOf('Y'))} is 1 × 16 + 12 = ${codeOf('Y')}.`) && html.includes(`sends the code ${two(codeOf('Y'))} both times`), 'the code of the key to the right of T');
        // The picture of the two keyboards: the framed key is the third in both rows, right of T, and both arrows end at its code.
        { const svg = picture('one-code'), letters = words(svg, 'letter'), same = boxes(svg, 'same-key'); assert.deepEqual([letters.slice(0, 4).join(''), letters.slice(4).join('')], ['RTYU', 'RTZU'], 'the two rows of keys'); assert(same.length === 2 && same[0].x === same[1].x && same.every(k => boxes(svg, 'key').filter(b => b.y === k.y && b.x < k.x).length === 2), 'the framed keys'); assert.deepEqual(words(svg, 'code'), [two(codeOf('Y'))], 'the code in the picture'); }
        assert(html.includes(`Its Z is in the bottom row and has the code ${two(codeOf('Z'))}.`) && html.includes(`It sits next to T, so its code is ${two(codeOf('Y'))}.`), 'the two keys with a Z');
        { const four = [MORE['left Shift'], MORE['left Ctrl']], sum = add(four); assert(html.includes(`the last four bits are ${sum.toString(2).padStart(4, '0')}, and ${four.join(' + ')} = ${sum}. So the first byte is ${two(sum)}.`) && html.includes(`So 0010 is ${0b0010}, and 1100 is 8 + 4 = ${0b1100}, or ${(0b1100).toString(16).toUpperCase()}.`), 'bits as a digit'); }
        assert(html.includes('The code of E is 08 for a small e and for a capital E.') && html.includes(`so 10 stands for ${0x10}.`), 'the mistakes');

        // The three reports. A processor reads the bytes, and the arrow has to point the way that they say.
        const signed = v => String(v).replace('-', '−'), reports = Array.from(page.shown['bytes-steps'], s => { const [buttons, ...rest] = words(s.svg, 'byte').map(b => parseInt(b, 16)), [x, y] = Int8Array.from(rest), arrows = lines(s.svg, 'move'); assert.deepEqual(words(s.svg, 'number'), [x, y].map(signed), s.title); assert.equal(marked(s.svg, 'pressed', 'path').length, buttons & 1, s.title); assert.equal(arrows.length, [x, y].filter(Boolean).length, s.title); for (const a of arrows) assert.deepEqual([Math.sign(a.x2 - a.x1), Math.sign(a.y2 - a.y1)], [Math.sign(x), Math.sign(y)], s.title + ' The arrow'); const tips = [...s.svg.matchAll(/<polygon points="([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)].map(m => m.slice(1).map(Number)), far = [x, y].filter(Boolean); assert.equal(tips.length, far.length); tips.forEach((t, i) => assert.equal(Math.sign(x && !i ? t[0] - t[2] : t[1] - t[3]), Math.sign(far[i]), s.title + ' The head')); return { s, buttons, x, y }; });
        reports.forEach(({ s, buttons, x, y }) => { const way = x ? `${Math.abs(x)} counts to the ${x > 0 ? 'right' : 'left'}` : `${Math.abs(y)} count ${y > 0 ? 'down' : 'up'}`; assert(s.title.includes(way) && s.title.startsWith(buttons ? 'The left button is down' : 'The mouse has moved'), 'a report: ' + s.title); });
        const byte = v => (new Uint8Array([v])[0]).toString(16).toUpperCase().padStart(2, '0'); assert(html.includes(`The positive numbers end at ${byte(127)}, which is ${parseInt(byte(127), 16)}.`) && html.includes(`count down from ${byte(-1)}, the largest byte. ${byte(-1)} stands for −1, ${byte(-2)} for −2, and so on down to ${byte(-127)} for −127`), 'the negative numbers'); assert(reports[1].s.text === `Left is negative. ${byte(-1)} is −1 and ${byte(-2)} is −2, so ${byte(-3)} is −3.` && /is −1, or FF\.$/.test(reports[2].s.text) && /^The second byte is 05\./.test(reports[0].s.text), 'the words beside the reports');

        // The last question. The two reports are read, and the key that is only in one of them is the answer.
        const NAMES = ['left Ctrl', 'left Shift', 'left Alt', 'left GUI', 'right Ctrl', 'right Shift', 'right Alt', 'right GUI'], sets = /A keyboard sends ((?:[0-9A-F]{2} ?){8})\. Its next report is ((?:[0-9A-F]{2} ?){8})\./.exec(html).slice(1).map(s => { const [mods, , ...rest] = s.split(' ').map(b => parseInt(b, 16)); return [...NAMES.filter((_, i) => mods >> i & 1), ...rest.filter(Boolean).map(v => `the ${String.fromCharCode(61 + v)} key`)]; });
        const gone = sets[0].filter(k => !sets[1].includes(k)), come = sets[1].filter(k => !sets[0].includes(k)); assert.deepEqual([sets[0].length, gone.length, come.length], [2, 1, 0], 'the two reports of the last question');
        const options = [...html.slice(html.indexOf('data-kind="choose"')).matchAll(/<li data-k="(\w)">([^<]*)/g)].map(m => [m[1], m[2].trim()]); assert.equal(options.find(o => o[1] === 'Released ' + gone[0])[0], /data-kind="choose" data-answer="(\w)"/.exec(html)[1], 'the key that was released');

        const up = -new Int8Array([0xFC])[0], right = new Int8Array([0x07])[0];
        for (const line of [`The byte is ${two(2 + 16)}, or 0x${two(2 + 16)}. As a decimal number, that is 1 × 16 + 2 = ${2 + 16}.`, `There are 1000 ÷ 8 = ${1000 / 8} reports in one second`, `${1000 / 8} reports × 127 counts = ${125 * 127} counts per second`, `if the computer asks for a report every 8 ms, it gets only ${1000 / 8} reports per second`, `it has also moved ${right} counts to the right`, `<td>Length</td><td>${[1, 1, 1, 1, 1, 1, 1, 1].length} bytes</td><td>${words(page.shown['bytes-steps'][0].svg, 'byte').length} bytes</td>`]) assert(html.includes(line), 'not on the page: ' + line);
        assert.equal(page.tasks['study-35-7-p1'].hex, true, 'the box for the byte does not read hexadecimal digits'); assert.equal(page.circuits.length, 0);
        return { 'study-35-7-p1': 2 + 16, 'study-35-7-p2': up, 'study-35-7-p3': 127 / 0.008 / 1600 };
    },
    8: (page, html, quick) => {
        const { picture, said } = page, first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1], two = v => v.toString(16).toUpperCase().padStart(2, '0'), svgs = id => [...picture(id).matchAll(/<svg[\s\S]*?<\/svg>/g)].map(m => m[0]);
        // A receiver reads the bits from the two drawn lines. It knows only the rule: a swap is a 0, no swap is a 1, and the 0 after six ones is thrown away.
        const wire = (svg, name) => { const pts = pathPoints(marked(svg, name, 'path')[0]), top = Math.min(...pts.map(p => p[1])); return x => { const at = pts.slice(1).map((p, i) => [pts[i], p]).filter(([a, b]) => a[1] === b[1] && a[0] < x && x < b[0]); assert.equal(at.length, 1, `${name} has no single level at ${x}`); return at[0][0][1] === top ? 1 : 0; }; };
        const read = (svg, places) => { const plus = wire(svg, 'D\\+'), minus = wire(svg, 'D−'), levels = [places[0] - 30, ...places].map(x => { assert.notEqual(plus(x), minus(x), 'the two wires are not opposite'); return plus(x); }); return levels.slice(1).map((v, i) => v === levels[i] ? 1 : 0); };
        const without = bits => { const out = [], extra = []; let ones = 0; bits.forEach((b, i) => { if (ones === 6) { assert.equal(b, 0, 'no extra 0 after six ones'); extra.push(i); ones = 0; return; } out.push(b); ones = b ? ones + 1 : 0; }); assert(ones < 6, 'the extra 0 at the end is missing'); return { out, extra }; }, value = bits => bits.reduce((sum, b, i) => sum + b * 2 ** i, 0);
        const NAMES = [...[...'ABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890'].map((k, i) => [i + 4, k]), ...Array.from({ length: 12 }, (_, i) => [58 + i, 'F' + (i + 1)])], keyOf = new Map(NAMES), textX = (svg, name) => marked(svg, name, 'text').map(t => Number(attr(t, 'x')));
        const look = (byte, where) => {
            const svg = picture('byte-view'), bits = read(svg, textX(svg, 'word')), { out, extra } = without(bits), swaps = bits.filter(b => !b).length;
            assert.deepEqual([out.length, value(out)], [8, byte], `${where}: the byte on the wires`); assert.deepEqual([...svg.matchAll(/>(\d+)<\/text>/g)].map(m => Number(m[1])).filter(v => v > 1).sort((a, b) => a - b), [2, 4, 8, 16, 32, 64, 128], where + ': what the bits are worth'); assert.deepEqual(words(svg, 'bit'), out.map(String), where + ': the bits below the wires'); assert.equal(words(svg, 'extra').length, extra.length, where + ': the extra 0'); assert.deepEqual(words(svg, 'word'), bits.map(b => b ? 'stay' : 'swap'), where + ': swap or stay');
            assert.equal(said('byte-result'), `The byte is ${two(byte)}${keyOf.has(byte) ? ', the code of ' + keyOf.get(byte) : ''}. The levels swap ${swaps === 1 ? 'once' : swaps + ' times'}.` + (extra.length ? ' One 0 is extra.' : ''), where); assert.deepEqual(faults(svg), [], where); inside(svg, where); count.bytes++; return swaps;
        };
        const buttons = page.host('byte-bits').children, flip = i => buttons[i].dispatchEvent({ type: 'click', target: buttons[i] }); page.click('byte-reset'); look(8, 'the start of the byte'); assert.equal(said('byte-result'), first('byte-result'), 'the first byte is not in the HTML'); assert.deepEqual(Array.from(buttons, b => Number(b.textContent)), Array.from({ length: 8 }, (_, i) => 2 ** i));
        const seen = {}; let byte = 8; for (let g = 1; g <= 256; g++) { const i = Math.min(7, Math.log2(g & -g)); flip(i); byte ^= 2 ** i; if (!quick || keyOf.has(byte) || byte === 0 || byte === 255) seen[byte] = look(byte, 'the byte ' + two(byte)); assert.equal(buttons[i].getAttribute('aria-pressed'), String(!!(byte >> i & 1)), 'the state of button ' + 2 ** i); }
        assert(html.includes(`With eight zeros, the levels swap ${seen[0]} times. With eight ones, they swap ${seen[255] === 1 ? 'once' : seen[255] + ' times'}, and the extra 0 after the sixth one makes them swap.`), 'the answer below the byte');

        // The two clocks. Reading n of the slow clock comes after n − 0.5 of its own bits, and each of them is 1.5% longer.
        svgs('drift-view').forEach((svg, k) => { const start = [1, 37][k], zero = boxes(svg, 'zero'), arrows = lines(svg, 'read'); assert.deepEqual([zero.length, arrows.length], [4, 4]); arrows.forEach((a, i) => { const n = start + i, t = start - 1 + (a.x1 - zero[0].x) / zero[0].width; assert(Math.abs(t - (n - 0.5) * 1.015) < 0.001, 'the time of reading ' + n); assert.equal(Math.ceil(t), k ? n + 1 : n, 'the zero that reading ' + n + ' hits'); }); assert.deepEqual([...svg.matchAll(/<text[^>]*>(\d+)</g)].map(m => Number(m[1])).sort((a, b) => a - b), [0, 0, 1, 1, 2, 2, 3, 3].map(i => start + i), 'the numbers of the zeros'); });
        assert(html.includes(`about 40 × 1.5% = ${tenth(40 * 0.015)} of a bit late`) && /runs 1\.5% slower/.test(html), 'how late the computer is');

        // The messages of the player. Their bit times are counted, and the extra zeros apart from them.
        // A button lays its preset over the settings that the page gives the player at the start.
        const start = /BusPlayer\.mount\('usb-player', \{ protocol: 'usb', inputs: ([^\]]+\])/.exec(html)[1], PRESETS = page.run('BusPlayer.PRESETS.usb'), cells = name => Array.from(page.run(`BusPlayer.build('usb', Object.assign({}, BusPlayer.DEFAULTS.usb, ${start}, BusPlayer.PRESETS.usb[${JSON.stringify(name)}]))`).bits), all = cells('Question, answer, receipt'), sizes = [0, 1, 2].map(k => all.filter(c => c.packet === k).length);
        const parts = [...html.matchAll(/<tr><td>([^<]+)<\/td><td>(\d+)<\/td>/g)].map(m => [m[1], Number(m[2])]), kind = c => c.part === 'start' ? 'Start pattern' : /^DATA/.test(c.part) ? 'Name' : /^b\d$/.test(c.part) ? 'Report' : c.part === 'check16' ? 'Check bits' : 'End', shiftE = cells('Left Shift and E').filter(c => c.by);
        assert.deepEqual(parts, ['Start pattern', 'Name', 'Report', 'Check bits', 'End'].map(name => [name, shiftE.filter(c => !c.stuff && kind(c) === name).length]), 'the table of the parts'); const bare = add(parts.map(p => p[1])); assert.equal(shiftE.length, sizes[1]);
        // The 7.5 bit times run from the moment when D− goes high at the end of a message, and the end part already has one of them.
        const pauses = sum => { const each = 7.5 - 1, most = sum + 2 * each; return [`which take ${sum} ÷ 1.5 = ${three(sum / 1.5)} µs`, `each pause adds at most ${each}. The total is at most ${sum} + ${2 * each} = ${most} bit times, or ${most} ÷ 1.5 = ${three(most / 1.5)} µs`, ...[sum, most].map(n => `busy for about ${Math.round(n / 1.5 / 10000 * 100)}% of the time`), `adds only ${tenth(3 / 1.5 / 1000 * 100)}%`, `take up to 0.3 µs, which is ${Math.round(0.3 * 1.5 * 100)}% of a bit time`]; };
        const sum = add(sizes); for (const line of [`The parts add up to ${bare} bit times`, `so ${sizes[1]} bit times take ${sizes[1]} ÷ 1.5 = ${three(sizes[1] / 1.5)} µs`, `The three messages have ${sizes.join(' + ')} = ${sum} bit times`, ...pauses(sum)]) assert(html.includes(line), 'not on the page: ' + line);
        const extra = cells('The F6 key').filter(c => c.stuff && /^b\d$/.test(c.part)); assert.deepEqual(extra.map(c => [c.part, c.n]), [['b3', 5]], 'the extra 0 of F6'); assert(html.includes(`It comes in the ${['', 'first', 'second', 'third', 'fourth'][extra[0].part[1]]} byte`) && html.includes(`In bits, 3F is ${[3, 15].map(v => v.toString(2).padStart(4, '0')).join(' ')}.`) && keyOf.get(0x3F) === 'F6', 'the answer about F6');
        for (const [, name] of html.matchAll(/data-player="usb-player" data-preset="([^"]+)"/g)) assert(PRESETS[name] && html.includes(`'${name}'`), 'no preset ' + name);

        // The flat plug against its drawing and its table in the standard (USB 2.0, p. 99 and 94): places from the middle and lengths in millimeters, contact 4 on the left.
        for (const id of ['flat-plug', 'bench-plug']) {
            const [svg] = svgs(id), [shell] = boxes(svg, 'shell'), mm = shell.width / 12, middle = shell.x + shell.width / 2, metal = boxes(svg, 'contact').sort((a, b) => a.x - b.x), names = [...svg.matchAll(/<text x="([\d.]+)"[^>]*data-mark="contact-name"[^>]*>([^<]*)</g)].map(m => [m[2], Number(m[1])]).sort((a, b) => a[1] - b[1]);
            assert.deepEqual(names.map(n => n[0]), ['ground', 'D+', 'D−', '5 V'], id + ': the order of the contacts'); assert.equal(metal.length, 4);
            metal.forEach((c, i) => { const at = c.x + c.width / 2; near(at, names[i][1], id + ': a name beside its contact'); near((at - middle) / mm, [-3.5, -1, 1, 3.5][i], id + ': the place of a contact'); near(c.width / mm, 1, id + ': the width of a contact'); near(c.height / mm, [7.41, 6.41, 6.41, 7.41][i], id + ': the length of a contact'); });
        }

        // The recording, read like the wires above, and the two sums.
        const [svg] = svgs('wire-recording'), places = [...svg.matchAll(/<text x="([\d.]+)"[^>]*>([1-8])</g)].map(m => Number(m[1])), got = without(read(svg, places)).out; assert.equal(places.length, 8);
        const task = page.tasks['study-35-8-p1']; assert.equal(task.hex, true); assert(task.solution.includes(`The bits arrive as ${got.join(', ')}.`) && task.solution.includes(`The byte is ${two(value(got))}, the code of ${keyOf.get(value(got))}.`), 'the words below the recording');
        let long = 0, ones = 0; for (let i = 0; i < 16; i++) { long++; if (++ones === 6) { long++; ones = 0; } }
        return { 'study-35-8-p1': value(got), 'study-35-8-p2': long, 'study-35-8-p3': bare / 12 };
    },
    9: (page, html, quick) => {
        const { picture, said } = page, first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1], at = (svg, word) => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([^<]*)</g)].filter(m => m[3] === word).map(m => Number(m[1]));
        // What stays for the file. USB 2.0, Table 5-10: 13 packets of 512 bytes in each of 8,000 parts of a second. At 5 Gbit/s, a byte travels as 10 bits.
        const PART = 13 * 512, seconds = { old: bytes => Math.ceil(bytes / PART) / 8000, fast: bytes => bytes * 10 / 5e9 }, clock = s => { const all = Math.round(s), rest = all % 60, m = (all - rest) / 60; return !m ? rest + ' s' : m + ' min' + (rest ? ` ${rest} s` : ''); };
        // The standard for the plug (Release 2.0, 2019): Table 3-6 has 15 wires, a cable for USB 2.0 leaves out the numbers 6 to 15 (p. 71), and a plug for power has CC, VBUS and GND (p. 31).
        const ALL = ['power', 'power', 'power', 'D+', 'D−', '1', '1', '2', '2', '3', '3', '4', '4', 'side', 'side'], HAS = { 1: ALL, 2: ALL.slice(0, 5), 3: ALL.slice(0, 3) };
        // One lane of the fast part has a pair for each direction (USB 3.2, p. 18). A picture takes all four pairs, and its slow line takes the side wires.
        const NEEDS = { drive: has => has.includes('1') ? ['1', '2'] : has.includes('D+') ? ['D+', 'D−'] : [], controller: has => has.includes('D+') ? ['D+', 'D−'] : [], monitor: has => has.includes('1') ? ['1', '2', '3', '4', 'side'] : [] }, DEVICES = Object.keys(NEEDS);
        const SAYS = { drive: { 1: '5 Gbit/s', 2: '480 Mbit/s', 3: 'no data' }, controller: { 1: 'works', 2: 'works', 3: 'no data' }, monitor: { 1: 'picture', 2: 'no picture', 3: 'no picture' } }, SIZE = 50e9, QUICKER = 20, FLOW = 'cable-flow', run = (n, ms = 100) => { for (let i = 0; i < n; i++) page.tick(ms); };
        const places = svg => { const rows = new Map(); for (const [mark, there] of [['contact', true], ['open', false]]) for (const b of boxes(svg, mark)) { const y = b.y + b.height / 2; rows.set(y, [...(rows.get(y) || []), { x: b.x + b.width / 2, y, there }]); } return [...rows].sort((a, b) => a[0] - b[0]).map(([, row]) => row.sort((a, b) => a.x - b.x)); };
        const wiresOf = (svg, where) => {
            const [top, bottom] = places(svg); assert.deepEqual([places(svg).length, top.length, bottom.length], [2, 15, 15], where + ': two rows with 15 contacts'); top.forEach((c, i) => drawn(bottom[i].x, c.x, where + ': the rows'));
            // The words above the contacts say which wire is which.
            drawn(at(svg, 'D+')[0], top[3].x, where + ': D+'); drawn(at(svg, 'D−')[0], top[4].x, where + ': D−'); for (const p of [1, 2, 3, 4]) drawn(at(svg, String(p))[0], (top[3 + 2 * p].x + top[4 + 2 * p].x) / 2, `${where}: the number of pair ${p}`); drawn(at(svg, 'power and')[0], top[1].x, where + ': power'); drawn(at(svg, 'side')[0], (top[13].x + top[14].x) / 2, where + ': side');
            const lead = ['busy', 'quiet'].flatMap(mark => lines(svg, mark).map(l => ({ ...l, busy: mark === 'busy' })));
            return { top, bottom, wires: top.map((c, i) => { const own = lead.filter(l => Math.abs(l.x1 - c.x) < 0.1); assert(own.length <= 1 && own.every(l => l.x1 === l.x2 && Math.abs(l.y1 - top[i].y) <= 5.1 && Math.abs(l.y2 - bottom[i].y) <= 5.1), where + ': a wire ends beside its contact'); return { name: ALL[i], x: c.x, contacts: [c.there, bottom[i].there], line: own.length, busy: own.some(l => l.busy) }; }), count: lead.length };
        };
        // From one picture to the next, every dot moves a little along its wire. Returns 1 for a way to the device, −1 for a way to the computer.
        const ways = (where, wires, top, bottom) => {
            const before = circles(picture(FLOW), 'dot'); page.tick(20); const now = circles(picture(FLOW), 'dot'), out = new Map();
            for (const d of now) assert(wires.some(w => w.busy && Math.abs(w.x - d.cx) < 0.1) && d.cy > top[0].y && d.cy < bottom[0].y, `${where}: a dot beside the wires in use`);
            for (const [i, w] of wires.entries()) { const [a, b] = [before, now].map(all => all.filter(d => Math.abs(d.cx - w.x) < 0.1).map(d => d.cy)); if (!a.length || !b.length) continue; const moves = [1, -1].filter(s => a.some(y => b.some(z => Math.abs(z - y - s * 0.72) < 0.03 || Math.abs(z - y - s * 1.8) < 0.03))); if (!moves.length && /^(?:D|side)/.test(w.name)) continue;   // the ends change over in this very picture
                assert.equal(moves.length, 1, `${where}: the dots of wire ${i + 1}`); out.set(i, moves[0]); }
            return out;
        };
        const plugged = (cable, device) => {
            page.click('cable-' + device); page.click('cable-' + cable); const where = `cable ${cable} with the ${device}`, svg = picture('cable-view'), has = HAS[cable], needs = NEEDS[device](has), { top, bottom, wires, count: lines } = wiresOf(svg, where);
            wires.forEach((w, i) => { const there = has.includes(w.name) && i < has.length; assert.deepEqual(w.contacts, [there, there], `${where}: contact ${i + 1}`); assert.equal(w.line, there ? 1 : 0, `${where}: wire ${i + 1}`); assert.equal(w.busy, there && (w.name === 'power' || needs.includes(w.name)), `${where}: wire ${i + 1} in use`); }); assert.equal(lines, has.length, where + ': the wires');
            assert.deepEqual(words(svg, 'says'), [SAYS[device][cable]], where + ': the word at the device'); const tone = new RegExp('<text[^>]*data-mark="says"[^>]*>').exec(svg)[0], bad = /^no |480/.test(SAYS[device][cable]); assert.equal(attr(tone, 'fill') === '#fbbf24', bad, where + ': the color of the word'); assert(said('cable-result').startsWith(`Cable ${cable} has ${has.length} wires. `), where); for (const id of [1, 2, 3, ...DEVICES]) assert.equal(page.host('cable-' + id).getAttribute('aria-pressed'), String(id === cable || id === device), `${where}: the button ${id}`);
            // The ways of the dots, watched for four seconds.
            const seen = new Map(); for (let i = 0; i < (quick ? 8 : 16); i++) { run(2); for (const [k, way] of ways(where, wires, top, bottom)) seen.set(k, [...(seen.get(k) || []), way]); } const always = k => new Set(seen.get(k)).size === 1 ? seen.get(k)[0] : 0, sum = k => (seen.get(k) || []).reduce((a, b) => a + b, 0);
            assert.deepEqual([always(0), always(1), seen.has(2)], [1, -1, false], where + ': power goes there and back, and the control wire has no dots');
            wires.forEach((w, i) => { if (i < 3) return; if (!w.busy) return assert(!seen.has(i), `${where}: dots on wire ${i + 1}`); if (/^[1-4]$/.test(w.name)) assert.equal(always(i), device === 'drive' && w.name === '2' ? -1 : 1, `${where}: the way on fast pair ${w.name}`); else assert(quick || always(i) === 0, `${where}: the ends take turns on ${w.name}`); });
            if (wires[3].busy && !quick) { assert.deepEqual(seen.get(3), seen.get(4), where + ': D+ and D− go together'); assert(device === 'controller' ? sum(3) < 0 : sum(3) > 0, where + ': the main way on D+ and D−'); }
            assert.deepEqual(faults(svg), [], where); assert.deepEqual(faults(picture(FLOW)), [], where + ', the moving layer'); inside(svg, where); inside(picture(FLOW), where); count.cables++; return has;
        };
        // The copy, step by step. One second of the drawing is 20 seconds of the copy.
        const copy = (cable, kind) => {
            page.click('cable-drive'); page.click('cable-' + cable); page.tick(0); const total = seconds[kind](SIZE), room = boxes(picture('cable-view'), 'room')[0], where = 'the copy with cable ' + cable; assert(said('cable-result').endsWith(`and takes at least ${clock(total)}.`), where + ': ' + said('cable-result'));
            for (let t = 0.1; t < total / QUICKER + 2; t += 0.1) {
                run(1); const flow = picture(FLOW), share = Math.min(1, t * QUICKER / total), bar = boxes(flow, 'file')[0]; assert(Math.abs(bar.width - room.width * share) < 0.05 && bar.x === room.x && bar.y === room.y && bar.height === room.height, `${where}: the bar after ${t.toFixed(1)} s is ${bar.width} long`);
                assert(Math.abs(Number(/^([\d.]+) of 50 GB$/.exec(words(flow, 'copied')[0])[1]) - SIZE / 1e9 * share) < 0.051, `${where}: the size after ${t.toFixed(1)} s`); const after = words(flow, 'after')[0]; assert([0, 1e-6, -1e-6].some(e => after === 'after ' + clock(Math.min(total, t * QUICKER) + e)), `${where}: ${after} at ${t.toFixed(1)} s`);
                const data = circles(flow, 'dot').some(d => d.cx > 80); if (Math.abs(share - 1) > 1e-6) assert(data, where + ': the data stand still'); else if (t > total / QUICKER + 0.05) assert(!data, where + ': data after the end');
            }
            return total;
        };
        // On a short phone, a reader sees what stands above the button, so each answer comes before its buttons and sliders.
        for (const list of [['cable-view', 'cable-result', 'cable-1', 'cable-drive'], ['limit-view', 'limit-result', 'limit-size', 'limit-time']]) { const at = list.map(id => html.indexOf('id="' + id + '"')); assert(at.every((p, i) => p > (i ? at[i - 1] : 0)), 'the answer does not stand above the controls: ' + list.join(', ')); }
        {   // At the start, three closed cables that differ in nothing but their number.
            const svg = picture('cable-view'), y = lines(svg, 'jacket').map(l => l.y1), near1 = [...svg.matchAll(/<(?:rect|line)\b[^>]*>/g)].map(m => m[0]).filter(t => { const v = Number(attr(t, 'y') || attr(t, 'y1')) + Number(attr(t, 'height') || 0) / 2; return y.some(z => Math.abs(z - v) < 1); });
            assert.equal(y.length, 3); const shape = k => near1.filter(t => Math.abs(Number(attr(t, 'y') || attr(t, 'y1')) - y[k]) < 15).map(t => t.replace(/ (y|y1|y2)="([\d.]+)"/g, (_, n, v) => ` ${n}="${(Number(v) - y[k]).toFixed(2)}"`)); assert(shape(0).length === 5, 'the parts of a closed cable'); assert.deepEqual(shape(1), shape(0)); assert.deepEqual(shape(2), shape(0));
            assert.deepEqual([said('cable-result'), marked(svg, 'busy', 'line').length + marked(svg, 'quiet', 'line').length, circles(picture(FLOW), 'dot').length], [first('cable-result'), 0, 0], 'the start'); assert.deepEqual([page.host('cable-pause').style.visibility, words(svg, 'jacket').length, [1, 2, 3].map(n => at(svg, 'Cable ' + n).length)], ['hidden', 0, [1, 1, 1]], 'the start: the button and the names'); assert(places(svg).flat().every(c => c.there), 'a contact is missing before a cable is plugged in');
        }
        for (const device of DEVICES) for (const cable of [1, 2, 3]) plugged(cable, device);
        const fast = copy(1, 'fast'), slow = copy(2, 'old'); page.click('cable-3'); run(5); assert.deepEqual([boxes(picture(FLOW), 'file').length, words(picture(FLOW), 'copied')[0]], [0, 'The computer does not see the drive.']);
        // The stick is seen in the computer only if D+ and D− are there.
        for (const cable of [1, 2, 3]) { page.click('cable-controller'); page.click('cable-' + cable); run(7); const flow = picture(FLOW), own = circles(flow, 'stick')[0], seen = circles(flow, 'seen'); assert.equal(seen.length, cable < 3 ? 1 : 0, 'the stick with cable ' + cable); if (seen.length) { drawn(seen[0].cx - 240, own.cx - 100, 'the stick in the computer'); drawn(seen[0].cy, own.cy, 'the stick in the computer'); } page.click('cable-monitor'); assert.equal(circles(picture(FLOW), 'sun').length, cable === 1 ? 1 : 0, 'the picture with cable ' + cable); }
        page.click('cable-reset'); assert.equal(said('cable-result'), first('cable-result'), 'Reset of the cables'); assert.equal(page.host('cable-drive').getAttribute('aria-pressed'), 'true');
        assert(html.includes(`The four fast pairs and the two side wires are missing, ${ALL.length - HAS[2].length} of the ${ALL.length} wires.`), 'the answer about cable 2');

        // The time of a copy beside the two limits.
        const limits = (size, minutes) => {
            page.host('limit-size').value = String(size); page.set('limit-time', minutes); const where = `${size} GB in ${minutes} min`, svg = picture('limit-view'), took = minutes * 60, old = seconds.old(size * 1e9), quickest = seconds.fast(size * 1e9), axis = [...svg.matchAll(/<line x1="([\d.]+)" y1="160"/g)].map(m => Number(m[1])), long = s => (axis[4] - axis[0]) * s / 1200;
            assert.equal(axis.length, 5, where); for (const [mark, s] of [['old', old], ['fast', quickest], ['yours', took], ['limit', old]]) { const [b] = boxes(svg, mark); drawn(b.x, axis[0], `${where}: ${mark}`); drawn(b.width, long(s), `${where}: ${mark}`); }
            assert.deepEqual([said('limit-size-val'), said('limit-time-val')], [size + ' GB', clock(took)], where); assert(svg.includes(`>Over D+ and D−, at least ${clock(old)}<`) && svg.includes(`>Over a fast pair at 5 Gbit/s, at least ${clock(quickest)}<`) && svg.includes(`>Your copy, ${clock(took)}<`), where + ': the words above the bars');
            const verdict = took > old || clock(took) === clock(old) ? 'Your copy was not faster, so it does not tell you which cable you have.' : took >= quickest ? 'Your copy was faster, so this cable has the fast pairs.' : 'Your copy was faster than 5 Gbit/s allows, so this cable carries more.';
            const tone = new RegExp('<rect[^>]*data-mark="yours"[^>]*>').exec(svg)[0]; assert.equal(attr(tone, 'stroke') === '#fbbf24', verdict.startsWith('Your copy was not'), where + ': the color of your copy');
            assert.equal(said('limit-result'), `Over D+ and D−, ${size} GB takes at least ${clock(old)}. ${verdict}`, where); if (size % 7 === 1) { assert.deepEqual(faults(svg), [], where); inside(svg, where); } count.copies++; return { old, took, quickest };
        };
        assert.equal(said('limit-result'), first('limit-result'), 'the first copy is not in the HTML'); const start = limits(50, 20); assert.equal(said('limit-result'), first('limit-result')); assert(start.took > start.old);
        for (let size = 1; size <= 50; size++) for (let t = 1; t <= 40; t++) if (!quick || (size * 41 + t) % 37 === 0) limits(size, t / 2);
        const box = limits(50, 4), film = limits(8, 3); page.click('limit-reset'); assert.equal(said('limit-result'), first('limit-result'), 'Reset of the copy');
        assert(box.took < box.old / 2 && box.old > 15 * 60 && html.includes(`D+ and D− need more than 15 minutes for this file, so the file must have used the fast pairs. The limit of a fast pair is ${clock(box.quickest)}, so another part, perhaps the drive, was slower than the cable.`) && box.took > 50e9 / 450e6, 'the answer about the first copy'); assert(film.took > film.old && html.includes(`No. D+ and D− can carry 8 GB in ${clock(film.old)}, so`), 'the answer about the film');

        // The sums in the text and the table, against Table 3-1 of the standard for the plug (p. 37).
        const left = PART * 8000 / 1e6, ten = 10e9 * 128 / 132 / 8e6; assert(html.includes(`leaves at most ${left} MB per second for it.`) && html.includes(`every byte travels as 10 bits, so at most ${5e9 / 10 / 1e6} MB per second is left.`) && html.includes(`so ${480} Mbit/s would be ${480 / 8} MB per second. But not every bit`), 'what is left for the file');
        near(fast, 100, 'the fast copy'); assert(html.includes(`50,000 ÷ 500 = ${Math.round(fast)} s.`) && html.includes(`50,000 ÷ ${left} = ${Math.round(slow)} s, which is more than 15 minutes.`) && slow > 15 * 60, 'the sums above the copy');
        assert.deepEqual([...html.matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([\d,]+) MB per second<\/td><td>up to (\d) m<\/td><\/tr>/g)].map(m => m.slice(1, 5)), [['D+ and D− only', '480 Mbit/s', String(Math.floor(left)), '4'], ['all pairs', '5 Gbit/s', '500', '2'], ['all pairs', '10 Gbit/s', Math.floor(ten).toLocaleString('en-US'), '1']], 'the table of the cables');
        assert(html.includes('132 bits on the wires carry 128 bits of data. At 5 Gbit/s, only 8 of 10 bits are data. So at 10 Gbit/s, the file gets almost two and a half times the rate that it gets at 5 Gbit/s.') && ten / 500 > 2.4 && ten / 500 < 2.5, 'the two rates');
        // With packets, the standard expects 450 MB per second or less (USB 3.2, p. 49). That has to lie below the limit of the coding.
        assert(html.includes('The standard expects 450 MB per second or less.') && 450e6 < 5e9 / 10, 'what the packets leave');
        // The test of a cable by a division. Measured copies over D+ and D− reach 39 and 43.8 MB per second (Infineon AN61345, p. 20, and AN4053, p. 14), and the limit itself must not pass for a fast pair either.
        const least = Number(/More than (\d+) MB per second is possible only over the fast pairs\./.exec(html)[1]); assert(html.includes(`A copy with more than ${least} MB per second used the fast pairs.`) && [39, 43.8].every(v => v < least) && Math.floor(left) === least, 'the test by a division'); assert(html.includes(`100 W says how much power the cable can carry. That is 5 A at ${100 / 5} V, and every cable in the table exists for 5 A,`) && html.includes('Divide by 8 first, because a byte has 8 bits.'), 'the sums in the last part');
        // The first page says 4 and 20 minutes. Only the slow copy fits on D+ and D−.
        assert(/the copy takes 4 minutes\. With a cable from a drawer, it takes 20 minutes\./.test(html) && 4 * 60 < slow && 20 * 60 > slow);
        return { 'study-35-9-p1': 64e9 / (PART * 8000) / 60, 'study-35-9-p2': 12e9 / 40 / 1e6, 'study-35-9-p3': 8000 / Math.min(ten, 250) };
    },
    10: (page, html, quick) => {
        const { picture, said } = page, first = id => new RegExp(`id="${id}">([^<]*)<`).exec(html)[1], TURN = 2 * Math.PI;
        for (const [list, name] of [[['turn-side', 'turn-front', 'turn-result', 'turn-angle'], 'turn'], [['spin-view', 'spin-wave', 'spin-result', 'spin-speed'], 'spin'], [['pulse-view', 'pulse-result', 'pulse-share', 'pulse-still'], 'pulse'], [['swing-view', 'swing-chart', 'swing-result', 'swing-rate'], 'swing']]) {
            const at = list.map(id => html.indexOf('id="' + id + '"')); assert(at.every((p, i) => p > (i ? at[i - 1] : 0)), 'the answer does not stand above the controls: ' + name); assert.equal(said(name + '-result'), first(name + '-result'), 'the first answer is not in the HTML: ' + name);
        }
        /* The half disk, read from its path. Its round side begins at the first point and goes with the clock. Returns the direction of its middle, with up as plus. */
        const half = svg => { const [, x, y, r] = /d="M([\d.]+) ([\d.]+) A([\d.]+) [\d.]+ 0 0 1 [\d.]+ [\d.]+ Z"[^>]*data-mark="weight"/.exec(svg).map(Number), [hub] = circles(svg, 'shaft'), from = Math.atan2(y - hub.cy, x - hub.cx); near(Math.hypot(x - hub.cx, y - hub.cy), r, 'the flat side of the weight goes through the shaft', 1e-3); return { r, x: Math.cos(from + Math.PI / 2), y: -Math.sin(from + Math.PI / 2), from }; };

        // One turn by hand. The arrow and the weight point the same way, the words follow the arrow, and the side view is as high as the half disk.
        for (let degrees = 0; degrees <= 360; degrees += 15) {
            page.set('turn-angle', degrees); const where = `the weight at ${degrees}°`, front = picture('turn-front'), side = picture('turn-side'), disk = half(front), [pull] = lines(front, 'pull'), long = Math.hypot(pull.x2 - pull.x1, pull.y2 - pull.y1), way = [(pull.x2 - pull.x1) / long, (pull.y1 - pull.y2) / long];
            near(way[0], -Math.sin(degrees * TURN / 360), where + ': the pull', 1e-3); near(way[1], Math.cos(degrees * TURN / 360), where + ': the pull', 1e-3); near(disk.x, way[0], where + ': the pull and the weight', 1e-3); near(disk.y, way[1], where + ': the pull and the weight', 1e-3);
            const names = [Math.abs(way[1]) < 0.01 ? '' : way[1] > 0 ? 'up' : 'down', Math.abs(way[0]) < 0.01 ? '' : way[0] > 0 ? 'to the right' : 'to the left'].filter(Boolean), at = { up: 'at the top', down: 'at the bottom', 'to the left': 'on the left', 'to the right': 'on the right' };
            assert.equal(said('turn-result'), names.length === 2 ? `The weight pulls the motor ${names[0]} and ${names[1]}.` : `The weight is ${at[names[0]]} and pulls the motor ${names[0]}.`, where); assert.equal(said('turn-angle-val'), degrees + '°', where);
            const [block] = boxes(side, 'block'), [rod] = lines(side, 'rod'), rim = Array.from({ length: 721 }, (_, i) => disk.r * Math.sin(disk.from + i * Math.PI / 720)); assert(Math.abs(rod.y1 - block.y - Math.max(0, -Math.min(...rim))) < 0.05 && Math.abs(block.y + block.height - rod.y1 - Math.max(0, ...rim)) < 0.05, where + ': the height from the side');
            // Seen from the side, the right of the front view is the far side. A weight there lies behind the shaft, so it is drawn first.
            if (Math.abs(way[0]) > 0.01) assert.equal(side.indexOf('data-mark="block"') < side.indexOf('data-mark="rod"'), way[0] > 0, where + ': before or behind the shaft');
            const name = Number(/<text x="[\d.]+" y="([\d.]+)"[^>]*>weight</.exec(side)[1]); assert(name < block.y ? block.y - name < 16 : name - block.y - block.height < 20, where + ': the name of the weight'); assert.deepEqual([...faults(front), ...faults(side)], [], where); inside(front, where); inside(side, where); count.drawings += 2;
        }
        page.click('turn-reset'); assert.equal(said('turn-result'), first('turn-result'), 'Reset of the turn');

        // The pull. The maker measures 7 g from peak to peak on a block of 100 g at 230 turns a second. That gives the way of the block, and the same weight pulls less at a lower speed.
        const SHAKE = 3.5 * 9.81, way = SHAKE / (TURN * 230) ** 2, force = turns => 0.1 * way * (TURN * turns) ** 2; let longest = 0;
        for (let speed = 230; speed >= 40; speed -= 5) {
            if (quick && speed < 230 && speed % 3) continue; page.set('spin-speed', speed); const where = `the pull at ${speed} turns`, f = force(speed), svg = picture('spin-wave'), scale = axes(svg, 0, 196, where), wave = pathPoints(marked(svg, 'wave', 'path')[0]);
            assert.equal(said('spin-result'), `At ${speed} turns a second, the pull is ${three(f)} N. That is enough to hold up ${three(f / 9.81 * 1000)} g.`, where); assert.equal(said('spin-speed-val'), String(speed));
            assert(wave.length > 300 && wave.every(([x, y]) => Math.abs(scale.y(y) - f * Math.cos(TURN * speed * scale.x(x) / 1000)) < 0.003 + f * TURN * speed * 1e-6), where + ': the curve'); near(scale.x(wave.at(-1)[0]), 25, where + ': the end of the curve', 1e-3);
            const arrow = () => { const [l] = lines(picture('spin-view'), 'pull'); return [l.x2 - l.x1, l.y1 - l.y2]; }, start = Math.hypot(...arrow()), round = Math.max(1, Math.floor(speed * 0.025 + 1e-9)) / speed * 1000; longest = longest || start; near(start / longest, f / force(230), where + ': the length of the arrow', 2e-3);
            assert.deepEqual([...faults(svg), ...faults(picture('spin-view'))], [], where); inside(svg, where); inside(picture('spin-view'), where); count.drawings++;
            // The picture moves 400 times slower, and the dot on the curve belongs to the arrow.
            page.tick(20); const dot = () => ['cx', 'cy'].map(k => Number(page.host('spin-dot').getAttribute(k))), before = scale.x(dot()[0]);
            for (let i = 1; i <= 12; i++) { page.tick(50); const [x, y] = dot(), [ax, ay] = arrow(), disk = half(picture('spin-view')); near((scale.x(x) - before + round) % round, 50 * i / 400, where + ': 400 times slower', 2e-3); assert(Math.abs(ax / longest * force(230) - scale.y(y)) < 0.003, where + ': the dot and the arrow'); if (f > 0.3) { near(ax / Math.hypot(ax, ay), disk.x, where + ': the arrow and the weight', 3e-3); near(ay / Math.hypot(ax, ay), disk.y, where + ': the arrow and the weight', 3e-3); } }
        }
        // The motor never stops and never jumps: over more than one round of the dot, each step turns the weight by the same angle, also when the dot goes back. A new speed does not move the weight either.
        const place = () => { const disk = half(picture('spin-view')); return Math.atan2(disk.y, disk.x); }, turn = (a, b) => ((b - a) % TURN + 1.5 * TURN) % TURN - TURN / 2, dotAt = svg => Number(page.host('spin-dot').getAttribute('cx'));
        for (const speed of quick ? [230] : [230, 165, 115, 45, 40]) {
            const old = place(); page.set('spin-speed', speed); assert(Math.abs(turn(old, place())) < 2e-3, `the weight jumps when the speed becomes ${speed}`);
            const step = turn(0, TURN * speed * 0.05 / 400), whole = axes(picture('spin-wave'), 0, 196, 'the dot'); let last = place(), back = 0, before = dotAt(), far = 0;
            for (let i = 0; i < 230; i++) { page.tick(50); const now = place(), x = dotAt(); assert(Math.abs(turn(last, now) - step) < 3e-3, `the weight jumps or stops at ${speed} turns`); if (x < before) back++; far = Math.max(far, whole.x(x)); last = now; before = x; }
            assert(back >= 1 && far <= 25.001 && far > 12, `the dot at ${speed} turns: ${back} times back, up to ${far.toFixed(1)} ms`);
        }
        page.click('spin-reset'); assert.equal(said('spin-result'), first('spin-result'), 'Reset of the speed');
        assert(force(160) < force(230) / 2 && force(165) > force(230) / 2 && html.includes(`At 115 turns a second, the pull is ${three(force(115))} N, a quarter of the full pull. Between 160 and 165 turns a second, it is half of the full pull. That is about ${Math.round(Math.sqrt(0.5) * 10) * 10}% of 230`) && html.includes(`about ${tenth(force(230) / 2)} N.</p>`), 'the answer about half the pull'); assert(html.includes(`the block of 100 g moves only about ${(2000 * way).toFixed(2)} mm back and forth`), 'the way of the block'); assert(html.includes(`that takes a pull of 0.1 × 3.5 × 9.81 = ${three(0.1 * SHAKE)} N.`) && three(0.1 * SHAKE) === three(force(230)), 'the pull from the data sheet');

        // The voltages of the motor at rest and at full speed.
        const OHMS = 5.7, bars = picture('own-voltage').match(/<svg[\s\S]*?<\/svg>/g), volt = svg => { const x = [...svg.matchAll(/<text x="([\d.]+)" y="95"/g)].map(m => Number(m[1])); assert.equal(x.length, 4); return (x[3] - x[0]) / 3; }, long = (svg, mark) => boxes(svg, mark).reduce((a, b) => a + b.width, 0) / volt(svg);
        near(long(bars[0], 'wire'), 3, 'the wire of a motor at rest', 1e-3); assert.equal(boxes(bars[0], 'own').length, 0); near(long(bars[1], 'own') + long(bars[1], 'wire'), 3, 'the two voltages', 1e-3); assert(0.12 < 3 / OHMS / 4 && html.includes('less than a quarter as large'), 'the current at full speed'); assert(Math.abs(long(bars[1], 'wire') - 0.12 * OHMS) < 0.05, 'the voltage of the wire'); assert(bars[0].includes(`current ${Math.round(3000 / OHMS)} mA`) && html.includes(`3 ÷ 5.7 = ${three(3 / OHMS)} A`), 'the current at rest');

        // The circuit. The motor and the diode share both of their nets, and the diode points away from the switch.
        const wired = nets(page.circuits[0]); assert.equal(page.circuits.length, 1); assert.deepEqual(wired, ['3 V.minus ground.gnd', '3 V.plus D1.cathode M1.a', 'D1.anode M1.b Q1.collector', 'Q1.base R1.b', 'Q1.emitter ground.gnd', 'R1.a pulses.a'], 'the wiring of the motor');

        // The pulses, in steps of a tenth of a microsecond: coil, wire and the voltage of the turning motor. The needed current is my own reading of the maker's chart on p. 1, in mA for turns a second.
        const COIL = 55, READ = [[0, 0], [40, 13], [88, 28], [134, 46], [176, 70], [212, 101], [230, 122.8]], needed = turns => { let i = 0; while (i < READ.length - 2 && READ[i + 1][0] < turns) i++; const [a, b] = READ[i], [c, d] = READ[i + 1]; return b * (c - turns) / (c - a) + d * (turns - a) / (c - a); };
        const period = (on, own, whole = 1000) => {   // microseconds and volts, the current in mA
            const STEP = 0.1, flow = [0], volts = [], slope = (i, u) => (u - own - OHMS * i / 1000) / COIL * 1000; let i = 0, charge = 0, area = 0;
            for (let k = 0; k < whole / STEP; k++) { const t = (k + 0.5) * STEP, u = t < on ? 3 : i > 0 ? 0 : own, middle = i + slope(i, u) * STEP / 2, next = Math.max(0, i + slope(middle, u) * STEP); charge += (i + next) / 2 * STEP; area += u * STEP; i = next; flow.push(i); volts.push(u); }
            return { flow: t => flow[Math.min(flow.length - 1, Math.round(t / STEP))], volts: t => volts[Math.min(volts.length - 1, Math.floor(t / STEP))], top: Math.max(...flow), mean: charge / whole, average: area / whole };
        }, turnsAt = new Map(); let average = 0;
        for (const still of [false, true]) {
            page.host('pulse-still').checked = still; page.host('pulse-still').dispatchEvent({ type: 'change', target: page.host('pulse-still') });
            for (let share = 5; share <= 100; share++) {
                if (quick && share % 10 && ![12, 13, 25].includes(share)) continue; page.set('pulse-share', share); const where = `pulses of ${share}%` + (still ? ', the motor stands still' : ''), svg = picture('pulse-view'), up = axes(svg, 0, 130, where), down = axes(svg, 140, 270, where), room = 280, bar = boxes(svg, 'speed')[0], turns = bar ? bar.width / room * 230 : 0, own = turns / 100, on = share * 10;
                turnsAt.set(share + (still ? ' still' : ''), turns); const full = share === 100, model = full ? { flow: () => (3 - own) / OHMS * 1000, volts: () => 3, top: (3 - own) / OHMS * 1000, mean: (3 - own) / OHMS * 1000 } : period(on, own);
                if (still) assert.equal(turns, 0, where); else assert(Math.abs(model.mean - needed(turns)) < 0.02 * needed(turns) + 0.2, `${where}: ${turns.toFixed(1)} turns need ${needed(turns).toFixed(1)} mA, but the pulses bring ${model.mean.toFixed(1)} mA`);
                const time = down.x, current = pathPoints(marked(svg, 'current', 'path')[0]), voltage = pathPoints(marked(svg, 'volts', 'path')[0]);
                for (const [x, y] of current) { const t = time(x) * 1000 % 1000, i = down.y(y); assert(i > -0.5 && [t - 0.4, t, t + 0.4].some(v => Math.abs(model.flow(Math.max(0, v)) - i) < 5) || full || t < 0.5 || t > 999.5, `${where}: ${i.toFixed(0)} mA at ${t.toFixed(1)} µs, not ${model.flow(t).toFixed(0)}`); }
                // The voltage between two corners is level, so one place in the middle of each level part is enough.
                voltage.slice(1).forEach(([x, y], i) => { const [a, b] = voltage[i]; if (Math.abs(b - y) > 1e-6 || x - a < 0.3) return; const t = (time(x) + time(a)) / 2 * 1000 % 1000; assert(Math.abs(model.volts(t) - up.y(y)) < 0.03, `${where}: ${up.y(y).toFixed(2)} V at ${t.toFixed(0)} µs, not ${model.volts(t)}`); });
                near(voltage[0][1], voltage.filter(p => Math.abs(time(p[0]) - 1) < 1e-3).at(-1)[1], where + ': both periods begin alike', 1e-3);
                const says = said('pulse-result'), number = re => { const m = re.exec(says); assert(m, `${where}: ${says}`); return Number(m[1]); };
                if (still) near(number(full ? /^The motor stands still and makes no voltage\. The current is ([\d.]+) mA\.$/ : /^The motor stands still and makes no voltage\. Each pulse reaches ([\d.]+) mA\.$/), model.top, where, 8e-3);
                else { assert(Math.abs(number(/^The motor turns (\d+) times a second/) - turns) <= 0.51 && Math.abs(number(/which is (\d+)% of its full speed\./) - turns / 2.3) <= 0.51, where + ': the speed'); near(number(full ? /Q1 never opens, and the current is ([\d.]+) mA\.$/ : /Between two pulses, the voltage across it is ([\d.]+) V\.$/), full ? model.top : own, where + ': the last number', 8e-3); }
                if (share === 25 && !still) average = model.average; if (share % 7 === 0 || share > 98) { assert.deepEqual(faults(svg), [], where); inside(svg, where); count.drawings++; }
            }
        }
        page.click('pulse-reset'); assert.equal(said('pulse-result'), first('pulse-result'), 'Reset of the pulses'); assert.equal(page.host('pulse-still').checked, false, 'Reset of the box');
        assert(turnsAt.get('12') < 115 && turnsAt.get('13') > 115 && html.includes('Between 12% and 13% of the time is enough for half. While Q1 is open, the voltage across the motor is still about 1.15 V'), 'the answer about half the speed'); { const part = Math.round(turnsAt.get('25') / 2.3); assert(html.includes(`At 25%, the motor reaches ${part}% of its full speed.`) && html.includes(`and the motor reaches ${part}%.</li>`) && average > 0.25 * 3 * 1.5, 'the speed at 25%: ' + part); }
        // The same pulses at 20,000 a second, one period of 50 microseconds. The motor settles where they bring the current that it needs.
        { let low = 1, high = 230; for (let i = 0; i < 30; i++) { const turns = (low + high) / 2; if (period(12.5, turns / 100, 50).mean > needed(turns)) low = turns; else high = turns; } const one = period(12.5, low / 100, 50); assert(one.flow(49) === 0 && one.top < 0.8 * (3 - low / 100) / OHMS * 1000, 'the current in a pulse of 12.5 microseconds'); assert(html.includes(`or higher. With 20,000, pulses for 25% of the time would give about ${Math.round(low / 2.3)}% of the full speed`), 'the speed at 20,000 pulses a second: ' + low / 2.3); }
        // Pulses of 5% bring a motor that stands still only as much current as a steady 0.15 V. The data sheet gives 0.35 V as the typical start voltage (p. 4).
        { const steady = period(50, 0).mean / 1000 * OHMS; near(steady, 0.15, 'the shortest pulses as a steady voltage', 0.005); assert(steady < 0.35 && html.includes('Very short pulses keep a turning motor going, but they may not start one that stands still.'), 'the start with very short pulses'); }

        // The weight on springs, pushed from rest by a force that is equally strong at every frequency, in 60 steps for each swing. The case feels the acceleration of the weight.
        const BEST = 175, SHARP = 30.85, own = TURN * BEST, swing = f => {
            const w = TURN * f, h = 1 / f / 60, pull = (x, v, t) => Math.sin(w * t) - own / SHARP * v - own * own * x, rounds = Math.ceil(24 * SHARP / own * f); let x = 0, v = 0, sums = [0, 0, 0, 0];
            for (let k = 0; k < (rounds + 1) * 60; k++) {
                const t = k * h, a1 = pull(x, v, t); if (k >= rounds * 60) [a1, x].forEach((q, i) => { sums[2 * i] += q * Math.cos(w * t) / 30; sums[2 * i + 1] += q * Math.sin(w * t) / 30; });
                const v2 = v + a1 * h / 2, a2 = pull(x + v * h / 2, v2, t + h / 2), v3 = v + a2 * h / 2, a3 = pull(x + v2 * h / 2, v3, t + h / 2), v4 = v + a3 * h, a4 = pull(x + v3 * h, v4, t + h); x += (v + 2 * v2 + 2 * v3 + v4) * h / 6; v += (a1 + 2 * a2 + 2 * a3 + a4) * h / 6;
            }
            return { shake: Math.hypot(sums[0], sums[1]), far: Math.hypot(sums[2], sums[3]) };
        }, top = swing(BEST); page.set('swing-rate', BEST); const wide = lines(picture('swing-view'), 'far')[0], reach = (wide.x2 - wide.x1) / 2;
        for (let f = 160; f <= 190; f += 0.5) {
            if (quick && f % 5 && f !== 172.5 && f !== 177.5) continue; page.set('swing-rate', f); const where = `${f} Hz`, real = swing(f), chart = picture('swing-chart'), scale = axes(chart, 0, 196, where), [here] = circles(chart, 'here'), [far] = lines(picture('swing-view'), 'far'), part = 100 * real.shake / top.shake;
            near(Number(/^At [\d.]+ Hz, the shaking is at ([\d.]+)% of its full strength\.$/.exec(said('swing-result'))[1]), part, where + ': the strength', 6e-3); assert.equal(said('swing-rate-val'), f + ' Hz'); near(scale.x(here.cx), f, where + ': the place on the chart', 1e-4); assert(Math.abs(scale.y(here.cy) - part) < 0.05, where + ': the height on the chart');
            assert(Math.abs((far.x2 - far.x1) / 2 - reach * real.far / top.far) < 0.05, where + ': how far it swings'); if (f === 160) for (const [x, y] of pathPoints(marked(chart, 'curve', 'path')[0]).filter((_, i) => i % 10 === 0)) assert(Math.abs(scale.y(y) - 100 * swing(scale.x(x)).shake / top.shake) < 0.1, 'the curve at ' + scale.x(x).toFixed(1) + ' Hz');
            assert.deepEqual([...faults(chart), ...faults(picture('swing-view'))], [], where); inside(chart, where); inside(picture('swing-view'), where); count.drawings++;
        }
        const left = f => three(100 * swing(f).shake / top.shake); assert(html.includes(`It swings best at 175 Hz. At 172.5 Hz, ${left(172.5)}% is left, and at 177.5 Hz it is ${left(177.5)}%. So 2.5 Hz is enough to lose about a quarter.`), `the answer about the springs: ${left(172.5)} and ${left(177.5)}`); assert(Math.abs((Number(left(172.5)) + Number(left(177.5))) / 2 - 75) < 1, 'a quarter less at 2.5 Hz');
        // The weight swings 400 times slower, and the springs stay fixed to it.
        page.set('swing-rate', 170); page.tick(20); { const mid = () => { const svg = picture('swing-view'), [m] = boxes(svg, 'magnet'), springs = marked(svg, 'spring', 'path').map(pathPoints); near(springs[0].at(-1)[0], m.x, 'the left spring', 1e-3); near(springs[1][0][0], m.x + 2 * m.width, 'the right spring', 1e-3); return m.x + m.width - 150; }, [l] = lines(picture('swing-view'), 'far'), wideNow = (l.x2 - l.x1) / 2, from = Math.asin(Math.max(-1, Math.min(1, mid() / wideNow))), seen = []; for (let i = 1; i <= 120; i++) { page.tick(50); seen.push(mid()); } assert([from, Math.PI - from].some(a => seen.every((x, i) => Math.abs(x - wideNow * Math.sin(a + TURN * 170 / 400 * 0.05 * (i + 1))) < 0.3)), 'the weight on springs does not swing 400 times slower'); }
        page.click('swing-reset'); assert.equal(said('swing-result'), first('swing-result'), 'Reset of the springs');
        return { 'study-35-10-p1': 3 - 0.08 * 10, 'study-35-10-p2': 3 / 10 * 1000, 'study-35-10-p3': force(92) };
    }
};

function check(n, html = lesson(n), quick = false) {
    const page = open(html);
    for (const id of new Set([...html.matchAll(/<div (?:class="[^"]*" )?id="([^"]+)"><\/div>/g)].map(m => m[1]))) for (const [svg] of page.host(id).innerHTML.matchAll(/<svg[\s\S]*?<\/svg>/g)) { if (!/class="ga"/.test(svg)) continue; assert.deepEqual(faults(svg), [], `35-${n}: a label in ${id}`); inside(svg, `35-${n}: ${id}`); count.drawings++; }
    const answers = checks[n](page, html, quick);
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(answers).sort(), `35-${n}: questions and checks do not match`);
    for (const [id, value] of Object.entries(answers)) { near(page.tasks[id].expected, value, id, 5e-4); assert(html.includes(`id="${id}"`), id + ' has no place on the page'); count.answers++; }
    const questions = [...html.matchAll(/<div class="checkpoint" data-kind="\w+" data-answer="(\w)">([\s\S]*?)<\/ol>/g)];
    assert.equal(questions.length, 2, `35-${n}: choice questions`);
    questions.forEach(([, key, body], i) => { const right = new RegExp(`<li data-k="${key}">([^<]*)`).exec(body)[1].trim(); assert(RIGHT[n][i].test(right), `35-${n}: the right option of question ${i + 1} is "${right}"`); });
    for (const [, m, l, name] of html.matchAll(/href="#module-(\d+)\/lesson-(\d+)">([^<]*)</g)) { assert(fs.existsSync(path.join(ROOT, `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`)) && name === `Lesson ${m}-${l}`, `35-${n}: the link ${name}`); count.links++; }
}
module.exports = { open, nets, check, lesson };
if (require.main !== module) return;

for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) check(n);
const all = { ...count };

let refused = 0;
const broken = (n, from, to, why) => { const html = lesson(n); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, html.replace(from, () => to), true), why, 'accepted: ' + to); refused++; };
broken(3, 'average: least + waits / 2,', 'average: least + waits,', /average/);
broken(3, 'const rate = Math.min(s.game, s.display), one = 1000 / rate,', 'const rate = Math.min(s.game, s.display), one = Math.round(1000 / rate),', /delay lab/);
broken(3, "['wait until the game looks', 0, one]", "['wait until the game looks', 0, sync ? 0 : one]", /delay lab/);
broken(3, 's.row * refresh, 0]', 's.row * one, 0]', /delay lab/);
broken(3, 'const rate = Math.min(s.game, s.display), one', 'const rate = s.game, one', /delay lab/);
broken(3, 'k = 1.95, X = t => x0 + t * k;', 'k = 1.9, X = t => x0 + t * k;', /bar 0/);
broken(3, "0, sync ? 0 : refresh]", "0, s.vrr ? 0 : refresh]", /delay lab/);
broken(3, 's.game <= s.display && rate >= 35;', 'rate >= 35;', /delay lab/);
broken(3, "s.game > s.display ? ' VRR does not help here", "s.game > 120 ? ' VRR does not help here", /delay lab|settings/);
broken(3, 'the average then falls to 33.2 ms', 'the average then falls to 37.3 ms', /the newest picture/);
broken(3, 'At 30 pictures the wait is back, because 30 is below the lowest rate of 35.', 'At 30 pictures the wait is back, because 30 is below the lowest rate of 40.', /answer about VRR/);
broken(3, 'ready = [8, 28, 46], END', 'ready = [8, 20, 46], END', /faster than its highest rate|refresh/);
broken(3, "+ A.text(X(t) + 6, y - 9, tenth(next(t) - t) + ' ms'", "+ A.text(X(t) + 6, y - 9, tenth(next(t) - t + 1) + ' ms'", /ms/);
broken(3, 'A.rect(20, 24, 90, 16,', 'A.rect(20, 24, 120, 16,', /the average in the key/);
broken(3, 'if (!list.value) list.selectedIndex = 1;', '', /design task/);
broken(3, 'const drawn = Math.round(test.drawn.reduce((a, b) => a + b) / ROUNDS);', 'const drawn = delay();', /the score/);
broken(3, 'if (running) say(', 'if (false) say(', /The blind test has ended|lamp/);
broken(3, 'Shortest 25 ms, average 45.7 ms, longest 66.3 ms.</p>', 'Shortest 25 ms, average 45.7 ms, longest 65 ms.</p>', /first result/);
broken(3, 'from 45.7 to 37.3 ms. Both', 'from 45.7 to 41.3 ms. Both', /answer below the delay lab/);
broken(3, 'data-kind="choose" data-answer="a"', 'data-kind="choose" data-answer="b"', /the right option of question 2/);
broken(3, 'start = next(drawn, SHOW, frame), light', 'start = next(drawn, SHOW, frame) - frame, light', /a press at|labels|label/);
broken(3, 'ASK = 2.5,', 'ASK = 3.5,', /first result|three clocks|sum/);
broken(3, 'if (second === null && time - first >= wanted)', 'if (second === null && time - first >= wanted - 16)', /late lamp/);
broken(3, "press.addEventListener('click', () => { if (!handled) flash(); handled = false; });", "press.addEventListener('click', () => { run++; busy = false; flash(); });", /starts the lamps twice/);
broken(3, 'if (right) test.score++;', 'test.score++;', /the score/);
broken(3, "['lamp-left', 'lamp-right'].forEach(id => { get(id).disabled = !(test && test.seen && !busy); });", "['lamp-left', 'lamp-right'].forEach(id => { get(id).disabled = !test; });", /before the lamps/);
broken(3, 'const to = Math.ceil(p / 8) * 8;', 'const to = Math.ceil(p / 8) * 8 - 1;', /three waits/);
broken(3, 'at = part => three(part * frame)', 'at = part => three(part * 16)', /time of step/);
broken(3, 'DOWN = 2, CHANGE = 13,', 'DOWN = 2, CHANGE = 12,', /film/);
broken(3, '<td>120</td><td>8.33 ms</td><td>4.17 ms</td>', '<td>120</td><td>8.33 ms</td><td>8.33 ms</td>', /two tables/);
broken(3, 'expected: 34.33,', 'expected: 26,', /study-35-3-p3/);
broken(4, '100 * (size - zone) / (100 - zone)', 'size', /the speed/);
broken(4, 'size <= zone ? 0', 'size < 0 ? 0', /the speed|worn stick/);
broken(4, 'Math.floor((0.5 + percent / 200) * STEPS + 1e-9)', 'Math.round((0.5 + percent / 200) * STEPS)', /the code/);
broken(4, 'Math.min(STEPS - 1, ', 'Math.min(STEPS, ', /the code/);
broken(4, 'MIDDLE = 2048;', 'MIDDLE = 2047;', /number 2048|scale/);
broken(4, 'said = three(share) + ', "said = Math.round(share) + ", /the speed/);
broken(4, "+ (thumb ? '' : ' The character walks by itself.')", "+ ' The character walks by itself.'", /the worn stick/);
broken(4, 'place += speed * FULL * seconds;', 'place += Math.sign(speed) * FULL * seconds;', /the character moves/);
broken(4, 'RIGHT = 318;', 'RIGHT = 345;', /leaves the drawing/);
broken(4, 'stick(170, 92, 46, 70, thumb)', 'stick(170, 92, 46, 70, reading)', /the tilt/);
broken(4, 'TIMES = [1, 4, 1]', 'TIMES = [1, 3, 1]', /worn track/);
broken(4, 'at = x0 + wide * left / all', 'at = x0 + wide / 2', /wiper by resistance/);
broken(4, '÷ (65 + 50) = 56.5%', '÷ (65 + 50) = 53.5%', /worn track/);
broken(4, 'max="100" step="5" value="0"></div>\n                <div><label for="worn-rest">', 'max="100" step="10" value="0"></div>\n                <div><label for="worn-rest">', /answer below the worn stick/);
broken(4, "wire('M174 184 V218')", "wire('M174 184 V200')", /minus side/);
broken(4, "wire('M44 140 V118 H120 V100')", "wire('M44 140 V118 H174 V100')", /wires at the pins/);
broken(4, '= 333 hours', '= 300 hours', /not on the page/);
broken(4, '1650 + 10 × 15 = 1800 mV', '1650 + 10 × 15 = 1700 mV', /not on the page/);
broken(4, 'expected: 5.22,', 'expected: 9.96,', /study-35-4-p3/);
broken(4, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="a"', /the right option of question 1/);
broken(5, 'return !!way && (!diodes || way.length === 2); };', 'return !!way && way.length === 2; };', /the start|matrix/);
broken(5, 'return !!way && (!diodes || way.length === 2); };', 'return !!way; };', /diode/);
broken(5, 'ghost = scan.includes(key) && !down;', 'ghost = read.includes(key) && !down;', /the key|the mark of the ghost key/);
broken(5, 'low = lowWires(pressed, column, diodes);', "low = new Set(['c' + column, ...open.flat()]);", /the color of (?:column|the contact)/);
broken(5, 'else if (at === row && !diodes) low.add(other);', 'else if (at === row) low.add(other);', /the color of (?:row|column|the contact)|the voltage of row/);
broken(5, "on = down && low.has('r' + r) && low.has('c' + c),", "on = down && low.has('r' + r),", /the color of the contact/);
broken(5, "list(ghosts.map(letter), 'or')", 'list(ghosts.map(letter))', /diode|matrix/);
broken(5, 'ghosts = all.filter(key => !pressed.has(key)), blocked', 'ghosts = now.filter(key => !pressed.has(key)), blocked', /matrix/);
broken(7, 'hex: true,', '', /hexadecimal digits/);
broken(7, 'so the first byte is 02.', 'so the first byte is 20.', /example of a byte/);
broken(7, 'hex(first)[0]', 'hex(first)[1]', /the digit on the right/);
broken(7, "['R', 'T', 'Z', 'U']", "['R', 'Z', 'T', 'U']", /the two rows of keys/);
broken(7, "85, '1C', {", "85, '1D', {", /the code in the picture/);
broken(7, 'bottom row and has the code 1D', 'bottom row and has the code 1C', /two keys with a Z/);
broken(7, 'So the first byte is 03.', 'So the first byte is 30.', /bits as a digit/);
broken(7, 'end at 7F, which is 127', 'end at 80, which is 128', /the negative numbers/);
broken(5, "LETTERS = ['QWE', 'ASD', 'ZXC']", "LETTERS = ['QWE', 'ASD', 'ZCX']", /the letter|matrix/);
broken(5, "button.setAttribute('aria-label', letter(key));", "button.setAttribute('aria-label', letter(keyAt(c, r)));", /matrix|the state of the button/);
broken(5, 'y: y + 22.5, rotate: 45,', 'y: y + 22.5, rotate: 225,', /the diodes at the keys/);
broken(5, 'const pts = points(way, way.length), color', 'const pts = points(way, way.length).reverse(), color', /goes the wrong way/);
broken(5, 'const flows = s => ALL.map(r => wayOf(s.pressed, r, s.column)).filter(way => way && (!s.diodes || way.length === 2));', 'const flows = s => ALL.map(r => wayOf(s.pressed, r, s.column)).filter(way => way && way.length === 2);', /row 2|blocked at W/);
broken(5, 'keyAt(way[2][1], way[1][1])', 'keyAt(way[0][1], way[1][1])', /blocked/);
broken(5, "low.has('r' + r) ? diodes ? '0.6 V' : '0 V' : '3.3 V'", "low.has('r' + r) ? '0 V' : '3.3 V'", /the voltage of row/);
broken(5, 's.column = (s.column + 1) % 3;', 's.column = (s.column + 1) % 2;', /matrix/);
broken(5, 'if (box) box.checked = false;', '', /Reset keeps the diodes/);
broken(5, 'id="matrix-result">Column 1 is at 0 V, and the chip reads Q and A.', 'id="matrix-result">Column 1 is at 0 V, and the chip reads Q.', /first result/);
broken(5, 'only(1) },', 'only(0) },', /step 2/);
broken(7, "BITS = ['left Ctrl', 'left Shift',", "BITS = ['left Shift', 'left Ctrl',", /start of the report/);
broken(7, "'right Shift', 'right Alt', 'right GUI']", "'right Alt', 'right Shift', 'right GUI']", /the report with|names of the bits/);
broken(7, 'full = letters.length > PLACES,', 'full = letters.length > PLACES + 1,', /the report with/);
broken(7, 'const bytes = [first, 0,', 'const bytes = [0, first,', /byte 1/);
broken(7, 'Z: 0x1D,', 'Z: 0x1C,', /the report with/);
broken(7, "under = i === 0 ? ['first', 'byte']", "under = i === 2 ? 'W' : i === 0 ? ['first', 'byte']", /the word under byte 3/);
broken(6, 'desk(FROM + dx + i, FROM - dy + j)', 'desk(FROM + dx + i, FROM + dy + j)', /its piece of the desk/);
broken(6, 'A.rect(X0 + (best[0].u + FAR) * CW,', 'A.rect(X0 + (FAR - best[0].u) * CW,', /the frame in the table/);
broken(6, 'frame(P2 + (3 - dx) * P,', 'frame(P2 + (3 + dx) * P,', /yellow frame|label|leaves/);
broken(6, '% 65537) % 16);', '% 65537) % 16 % 2);', /two shifts fit almost equally well/);
broken(6, 'if (a >= 0 && b >= 0 && a < SIZE && b < SIZE)', 'if (a >= 0 && b >= 1 && a < SIZE && b < SIZE)', /the difference at/);
broken(6, 'image = X(SPOT) + dx * (LENS', 'image = X(SPOT) - dx * (LENS', /the lens is bent|the third step/);
broken(6, '[SPOT, DESK], [X(SPOT) + at, LENS]', '[X(SPOT), DESK], [X(SPOT) + at, LENS]', /the lens is bent/);
broken(6, 'two = LINE.slice(WENT, WENT + SIZE)', 'two = LINE.slice(1, 1 + SIZE)', /try \d|the move that fits|hard to follow/);
broken(6, 'Math.abs(v - two[i])', 'v - two[i]', /the differences/);
broken(6, 'cells(two, move, 56,', 'cells(two, move + 1, 56,', /the pixels|leaves the drawing|a label in/);
broken(6, 'hand = SCREEN / step / cpi', 'hand = SCREEN * step / cpi', /first result of the hand|the bar of the hand/);
broken(6, 'A.rect(X0, 26, hand * k, 18,', 'A.rect(X0, 26, hand * 14, 18,', /the bar of the hand/);
broken(6, 'stops.add(Math.floor(n * step));', 'stops.add(n);', /where the pointer can stop/);
broken(6, '(n * step + Math.min(1, step) / 2) * PIXEL', '(n * step + 1) * PIXEL', /the counts above the pixels/);
broken(6, '${1 / step} count', '${step} count', /pixels/);
broken(7, 'x > 0 ? 118 : 42, 100, x > 0 ? 136 : 24, 100', 'x < 0 ? 118 : 42, 100, x < 0 ? 136 : 24, 100', /The arrow/);
broken(7, 'A.head(80, y > 0 ? 158 : 8, 0, y,', 'A.head(80, y > 0 ? 158 : 8, 0, -y,', /The head/);
broken(7, 'svg: report(true, 0, -1)', 'svg: report(true, 0, 1)', /a report/);
broken(7, 'svg: report(true, 0, -1)', 'svg: report(false, 0, -1)', /a report/);
broken(7, 'down to 81 for −127', 'down to 80 for −127', /the negative numbers/);
broken(5, "{ key: 'diode', x: 225, y: 145, rotate: 90, label: 'D2'", "{ key: 'diode', x: 225, y: 145, rotate: 270, label: 'D2'", /row 2|against the current|agrees with itself/);
broken(5, "{ x: 225, y: 135, dir: 'N' }", "{ x: 225, y: 135, dir: 'S' }", /points against the current of W/);
broken(5, "{ x: 172, y: 70, dir: 'W' }", "{ x: 172, y: 70, dir: 'E' }", /points against the current of W/);
broken(5, "{ key: 'pushbutton', x: 225, y: 225, rotate: 90, label: 'S', value: 'pressed', labelPos: 'left' },\n                { key: 'ground', x: 80, y: 180 }".replace(/ {16}/, '            '), "{ key: 'pushbutton', x: 225, y: 225, rotate: 90, label: 'S', value: 'open', labelPos: 'left' },\n            { key: 'ground', x: 80, y: 180 }", /row 2/);
broken(5, '[[225,120],[225,200]]', '[[225,130],[225,200]]', /without a wire/);
broken(7, 'expected: 0x12, tolerance', 'expected: 0x21, tolerance', /study-35-7-p1/);
broken(6, '÷ 6469 = 0.157 mm', '÷ 6469 = 0.517 mm', /not on the page/);
broken(6, '1 pixel down, because', '1 pixel up, because', /answer below the mouse/);
broken(6, 'expected: 3150,', 'expected: 1240,', /study-35-6-p1/);
broken(7, 'expected: 4, tolerance', 'expected: 252, tolerance', /study-35-7-p2/);
broken(6, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="c"', /the right option of question 1/);
broken(5, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="b"', /the right option of question 2/);
broken(6, 'STEP = [0.25, 0.5, 1, 2], SCREEN', 'STEP = [0.25, 0.5, 1, 1.5], SCREEN', /pixels/);
broken(7, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="d"', /the key that was released/);
broken(7, 'Its next report is 00 00 08', 'Its next report is 02 00 00', /the key that was released|the two reports/);
broken(7, 'the code 1C on an American', 'the code 1D on an American', /right of T/);
broken(7, 'expected: 9.92,', 'expected: 79.4,', /study-35-7-p3/);
broken(7, '<td>8 bytes</td><td>3 bytes</td>', '<td>8 bytes</td><td>4 bytes</td>', /not on the page/);
broken(8, 'const LIMIT = 6;', 'const LIMIT = 5;', /extra 0|the byte on the wires/);
broken(8, 'const LIMIT = 6;', 'const LIMIT = 7;', /no extra 0|the extra 0|the byte on the wires/);
broken(8, 'levels.push(b.v ? levels[levels.length - 1] : 1 - levels[levels.length - 1]);', 'levels.push(b.v);', /no single level|the byte on the wires|extra 0/);
broken(8, 'const v = byte >> i & 1;', 'const v = byte >> 7 - i & 1;', /the byte on the wires/);
broken(8, '((row ? 1 - v : v) ? HIGH : LOW)', '(v ? HIGH : LOW)', /not opposite/);
broken(8, "b.v ? 'stay' : 'swap'", "b.v ? 'swap' : 'stay'", /swap or stay/);
broken(8, 'String.fromCharCode(61 + v)', 'String.fromCharCode(60 + v)', /the start of the byte/);
broken(8, "'F' + (v - 0x39)", "'F' + (v - 0x3A)", /the byte 3/);
broken(8, 'String((v - 0x1D) % 10)', 'String(v - 0x1D)', /the byte 27/);
broken(8, 'SLOW = 1.015,', 'SLOW = 1.0015,', /the time of reading/);
broken(8, 'svg: view(37)', 'svg: view(36)', /the time of reading/);
broken(8, 'about 40 × 1.5% = 0.6', 'about 40 × 1.5% = 0.06', /how late/);
broken(8, 'The levels swap 7 times.</p>', 'The levels swap 8 times.</p>', /not in the HTML/);
broken(8, '<td>Check bits</td><td>16</td>', '<td>Check bits</td><td>5</td>', /the table of the parts/);
broken(8, '35 + 100 + 19 = 154', '35 + 99 + 19 = 153', /not on the page/);
broken(8, 'It comes in the third byte', 'It comes in the fourth byte', /the answer about F6/);
broken(8, 'data-preset="The F6 key"', 'data-preset="The key F6"', /no preset/);
broken(8, 'at most 154 + 13 = 167 bit times', 'at most 154 + 15 = 169 bit times', /not on the page/);
broken(8, "in the middle.', svg: A.flatPlug()", "in the middle.', svg: A.flatPlug().replace('>D+<', '>D−<')", /the order of the contacts/);
broken(8, "in the middle.', svg: A.flatPlug()", "in the middle.', svg: A.flatPlug().replace('height=\"111.15\"', 'height=\"96.15\"')", /the length of a contact/);
broken(8, "b.extra ? 'extra' : String(b.worth)", "b.extra ? 'extra' : String(129 - b.worth)", /what the bits are worth/);
broken(8, 'expected: 8.25, tolerance: 0.007', 'expected: 8.33, tolerance: 0.007', /study-35-8-p3/);
broken(8, 'onWire([0x17])', 'onWire([0x16])', /the words below the recording/);
broken(8, 'expected: 0x17, tolerance', 'expected: 0xE8, tolerance', /study-35-8-p1/);
broken(8, 'expected: 18, tolerance', 'expected: 19, tolerance', /study-35-8-p2/);
broken(8, 'expected: 8.25,', 'expected: 5.33,', /study-35-8-p3/);
broken(8, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="c"', /the right option of question 1/);
broken(8, 'data-kind="choose" data-answer="d"', 'data-kind="choose" data-answer="b"', /the right option of question 2/);
broken(9, "2: ['power', 'D'], 3: ['power'] }", "2: ['power', 'D', 'side'], 3: ['power'] }", /contact 14/);
broken(9, "3: ['power'] }", "3: ['power', 'D'] }", /cable 3/);
broken(9, "s.device === 'drive' && w.pair <= 2,", "s.device === 'drive',", /wire 10 in use/);
broken(9, "D: s.device === 'controller' || s.device === 'drive' && !has('fast'),", "D: s.device !== 'monitor',", /wire 4 in use/);
broken(9, "side: s.device === 'monitor' }", 'side: false }', /wire 14 in use/);
broken(9, "s.device === 'drive' && w.pair === 2 ? -1 : 1;", '1;', /the way on fast pair 2/);
broken(9, "['power', 40, -1]", "['power', 40, 1]", /power goes there and back/);
broken(9, "['power', 59, 0]", "['power', 59, 1]", /power goes there and back/);
broken(9, "const OLD = 53.248,", 'const OLD = 60,', /the copy with cable 2|the copy|not in the HTML/);
broken(9, 'FAST = 500;', 'FAST = 625;', /the copy|cable 1|not in the HTML/);
broken(9, 'QUICKER = 20,', 'QUICKER = 10,', /the bar after/);
broken(9, '300 * done / GB, 16,', '290 * done / GB, 16,', /the bar after/);
broken(9, 'over = done >= GB,', 'over = false,', /data after the end/);
broken(9, 'works() ? A.circle(240 + x,', 'has(\'power\') ? A.circle(240 + x,', /the stick with cable 3/);
broken(9, 'out.push(A.line(w.x, FROM, w.x, TO, busy(w)', 'out.push(A.line(w.x, FROM + 20, w.x, TO, busy(w)', /ends beside its contact/);
broken(9, 'const change = next => { Object.assign(s, next, { t: still ? STILL : 0 }); draw(); };', 'const change = next => { Object.assign(s, next); draw(); };', /the bar after|the copy/);
broken(9, "'no data' : good ? 'picture' : 'no picture';", "'no data' : 'picture';", /the word at the device/);
broken(9, 'id="cable-result">No cable is plugged in.</p>', 'id="cable-result">Cable 1 is plugged in.</p>', /the start/);
broken(9, 'are missing, 10 of the 15 wires.', 'are missing, 8 of the 15 wires.', /the answer about cable 2/);
broken(9, 'const quick = Math.round(took) < Math.round(old),', 'const quick = took < 2 * old,', /not in the HTML|min/);
broken(9, 'const quick = Math.round(took) < Math.round(old),', 'const quick = took < old,', /8 GB in 2\.5 min|16 GB in 5 min/);
broken(9, 'More than 53 MB per second', 'More than 40 MB per second', /the test by a division/);
broken(9, 'expects 450 MB per second', 'expects 550 MB per second', /what the packets leave/);
broken(9, 'would be 60 MB per second. But', 'would be 48 MB per second. But', /what is left for the file/);
broken(9, 'The limit of a fast pair is 1 min 40 s', 'The limit of a fast pair is 1 min 20 s', /the answer about the first copy/);
broken(9, 'almost two and a half times', 'a little more than two times', /the two rates/);
broken(9, "s.cable ? '' : 'hidden'", "''", /the button and the names/);
broken(9, 'X(took) - LEFT, 16,', 'X(took), 16,', /: yours/);
broken(9, "A.rect(LEFT, 123, X(old) - LEFT, 26,", "A.rect(LEFT, 123, X(fast) - LEFT, 26,", /: limit/);
broken(9, 'took < fast ?', 'took < 2 * fast ?', /GB in/);
broken(9, 'takes at least 15 min 39 s. Your copy was not faster', 'takes at least 13 min 53 s. Your copy was not faster', /not in the HTML/);
broken(9, 'can carry 8 GB in 2 min 30 s', 'can carry 8 GB in 2 min 13 s', /the answer about the film/);
broken(9, '50,000 ÷ 53.248 = 939 s', '50,000 ÷ 53.248 = 833 s', /the sums above the copy/);
broken(9, '<td>500 MB per second</td><td>up to 2 m</td>', '<td>500 MB per second</td><td>up to 3 m</td>', /the table of the cables/);
broken(9, '<td>1,212 MB per second</td>', '<td>1,250 MB per second</td>', /the table of the cables/);
broken(9, 'That is 5 A at 20 V,', 'That is 3 A at 20 V,', /the sums in the last part/);
broken(9, 'expected: 20.03,', 'expected: 17.78,', /study-35-9-p1/);
broken(9, 'expected: 300,', 'expected: 2400,', /study-35-9-p2/);
broken(9, 'expected: 32, tolerance', 'expected: 6.6, tolerance', /study-35-9-p3/);
broken(9, 'data-kind="predict" data-answer="c"', 'data-kind="predict" data-answer="a"', /the right option of question 1/);
broken(9, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="a"', /the right option of question 2/);
broken(9, "&& !(s.device === 'drive' && !has('fast')) ? K.ok", '? K.ok', /the color of the word/);
check(10, lesson(10), true);   // the short form that the planted mistakes use has to accept the lesson as it is
broken(10, 'const up = s > -1e-9 ? HIGH : HIGH * Math.abs(c),', 'const up = HIGH * Math.abs(c),', /the height from the side/);
broken(10, 'c < -1e-9 ? shaft + block : block + shaft', 'block + shaft', /before or behind the shaft/);
broken(10, '150 + 64 * c, Y - 64 * s', '150 - 64 * c, Y - 64 * s', /the pull/);
broken(10, "flat(c) ? '' : c > 0 ? 'to the right' : 'to the left'", "flat(c) ? '' : c < 0 ? 'to the right' : 'to the left'", /the weight at 15°/);
broken(10, "s > -1e-9 ? 24 : 127, 'weight'", "24, 'weight'", /the name of the weight/);
broken(10, 'M${at(-q * s, -q * c)}', 'M${at(q * s, q * c)}', /the pull and the weight/);
broken(10, 'MOST = 0.1 * 3.5 * 9.81', 'MOST = 0.1 * 3.4 * 9.81', /the first answer|the pull at/);
broken(10, '(speed / FULL) ** 2', '(speed / FULL)', /the pull at/);
broken(10, 'Y(f * Math.cos(TURN * speed * t))', 'Y(f * Math.cos(TURN * FULL * t))', /the curve/);
broken(10, 'time + seconds / SLOWER)', 'time + seconds / 200)', /400 times slower/);
broken(10, 'Y(f * Math.cos(angle)).toFixed(2)', 'Y(f * Math.sin(angle)).toFixed(2)', /the dot and the arrow/);
broken(10, 'about 0.03 mm back and forth', 'about 0.3 mm back and forth', /the way of the block/);
broken(10, '0.1 × 3.5 × 9.81 = 3.43 N', '0.1 × 7 × 9.81 = 6.87 N', /the pull from the data sheet/);
broken(10, 'Between 160 and 165 turns', 'Between 110 and 115 turns', /half the pull/);
broken(10, 'the pull is 0.858 N, a', 'the pull is 1.72 N, a', /half the pull/);
broken(10, 'Math.floor(speed * END + 1e-9)', 'speed * END', /400 times slower|the weight jumps or stops/);
broken(10, 'time = turned / speed % loop();', 'time = 0;', /the weight jumps when the speed/);
broken(10, 'END = 0.025,', 'END = 0.02,', /the end of the curve/);
broken(10, "bar(2.3, 'The motor turns", "bar(2, 'The motor turns", /the voltage of the wire/);
broken(10, "{ key: 'diode', x: 200, y: 90, rotate: 270,", "{ key: 'diode', x: 200, y: 90, rotate: 90,", /the wiring of the motor/);
broken(10, 'FADE = 55 / OHMS', 'FADE = 550 / OHMS', /pulses of|the first answer/);
broken(10, 'pulse(on, turns / 100).mean > needs(turns)', 'pulse(on, turns / 130).mean > needs(turns)', /pulses of|the first answer/);
broken(10, 'volts.push([off, 0], [done, 0], [done, own]', 'volts.push([off, own], [done, own], [done, own]', / V at /);
broken(10, 'turns = still ? 0 : settle(on),', 'turns = settle(on),', /stands still/);
broken(10, '(p.top + p.back) * Math.exp(-t / FADE) - p.back)', 'p.top * Math.exp(-t / FADE))', /mA at/);
broken(10, 'Between 12% and 13% of the time', 'Between 49% and 50% of the time', /half the speed/);
broken(10, 'and the motor reaches 69%.', 'and the motor reaches 64%.', /the speed at 25%/);
broken(10, 'would give about 57% of', 'would give about 69% of', /20,000 pulses/);
broken(10, 'but they may not start one', 'and they also start one', /the start with very short pulses/);
broken(10, 'strength = f => f / BEST / Math.hypot(', 'strength = f => 1 / Math.hypot(', /the first answer|the strength/);
broken(10, 'SHARP = 30.85', 'SHARP = 25', /the first answer|the strength/);
broken(10, '* (BEST / rate) ** 2, x =', ', x =', /how far it swings/);
broken(10, 'TURN * rate / SLOWER * seconds', 'TURN * rate / 200 * seconds', /does not swing 400 times slower/);
broken(10, 'At 172.5 Hz, 73.7% is left', 'At 172.5 Hz, 75% is left', /the answer about the springs/);
broken(10, 'expected: 2.2,', 'expected: 0.8,', /study-35-10-p1/);
broken(10, 'expected: 300,', 'expected: 80,', /study-35-10-p2/);
broken(10, 'expected: 0.549,', 'expected: 1.372,', /study-35-10-p3/);
broken(10, 'data-kind="predict" data-answer="c"', 'data-kind="predict" data-answer="b"', /the right option of question 1/);
broken(10, 'data-kind="choose" data-answer="b"', 'data-kind="choose" data-answer="a"', /the right option of question 2/);

// ---------------------------------------------------------------- a real browser
async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }); let sliders = 0, presses = 0;
    /* A lesson scrolls in a pane of its own, so the document alone never gets wider. No drawing may stick out of its card either. */
    const sideways = page => page.evaluate(() => { const root = document.querySelector('.lesson-content'); let pane = root; while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement; pane = pane || document.scrollingElement;
        return Math.max(pane.scrollWidth - pane.clientWidth, document.documentElement.scrollWidth - innerWidth, ...[...root.querySelectorAll('.card svg')].map(s => Math.floor(s.getBoundingClientRect().right - s.closest('.card').getBoundingClientRect().right))); });
    /* Every drawing on the page: letters of 9 pixels, and no letter outside its drawing. */
    const drawings = (page, where) => page.evaluate(() => [...document.querySelectorAll('.lesson-content svg')].filter(s => s.viewBox.baseVal && s.viewBox.baseVal.width && s.getBoundingClientRect().width).flatMap(s => { const box = s.getBoundingClientRect(); return [...s.querySelectorAll('text')].filter(t => t.textContent.trim()).flatMap(t => { const r = t.getBoundingClientRect(), high = parseFloat(getComputedStyle(t).fontSize) * box.width / s.viewBox.baseVal.width; return high < 9 ? [t.textContent + ' is ' + high.toFixed(1) + ' px high'] : r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1 ? [t.textContent + ' stands outside its drawing'] : []; }); })).then(bad => assert.deepEqual(bad, [], where));
    /* A short phone of 390 by 664 pixels: the reader scrolls only until a control is in view, taps it, and sees the whole drawing and the whole answer. The list holds the control and all that has to be in view. */
    const shortPhone = async (page, where, list) => {
        const { width, height } = page.viewportSize(); await page.setViewportSize({ width, height: 664 });
        for (const [id, seen] of list) {
            await page.evaluate(id => { const e = document.getElementById(id); let p = e; while (p && !(/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 5)) p = p.parentElement; p = p || document.scrollingElement; p.scrollTop = 0; for (let i = 0; i < 4000; i++) { const r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.bottom - 2); if (r.bottom <= innerHeight - 4 && hit && e.contains(hit)) break; p.scrollTop += 20; } }, id); await page.waitForTimeout(200); await page.click('#' + id); presses++;
            const hidden = await page.evaluate(list => list.filter(id => { const e = document.getElementById(id), r = e.getBoundingClientRect(); return [0.01, 0.5, 0.99].some(k => { const y = r.top + r.height * k, t = document.elementFromPoint(r.left + r.width / 2, y); return y < 0 || y > innerHeight || !t || !e.contains(t) && !t.contains(e); }); }), seen); assert.deepEqual(hidden, [], where + ', a short phone: not in view after a tap on ' + id);
        }
        await page.setViewportSize({ width, height });
    };
    /* A control stays where it is in its lab, whatever the answer above it says. */
    const stays = async (page, where, id, tries) => { const at = []; for (const go of tries) { await go(); at.push(await page.evaluate(id => { const e = document.getElementById(id); return Math.round(e.getBoundingClientRect().top - e.closest('.response-lab').getBoundingClientRect().top); }, id)); } assert.equal(new Set(at).size, 1, where + ': ' + id + ' moves, ' + at.join(', ')); };
    const slide = (page, id, v) => page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, v]);
    try {
        for (const width of [390, 1043, 1280]) for (const n of [3, 4, 5, 6, 7, 8, 9, 10]) {
            const page = await app.newPage({ viewport: { width, height: 844 } }), where = `35-${n} at ${width} px`, errors = []; page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-35/lesson-${n}`);
            await page.waitForSelector({ 3: '#light-view svg', 4: '#worn-walk svg', 5: '#diode-view svg', 6: '#way-view svg', 7: '#report-view svg', 8: '#usb-player svg', 9: '#cable-view svg', 10: '#swing-view svg' }[n]); await page.waitForTimeout(500);
            assert(await sideways(page) <= 0, where + ': the page scrolls sideways'); await drawings(page, where);
            // Every slider at both ends.
            for (const id of await page.evaluate(() => [...document.querySelectorAll('.lesson-content input[type=range]')].map(e => e.id))) {
                for (const end of ['min', 'max', 'defaultValue']) { await page.evaluate(([id, end]) => { const e = document.getElementById(id); e.value = e[end]; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, end]); await drawings(page, `${where}, ${id} at its ${end}`); }
                assert(await sideways(page) <= 0, `${where}: ${id} makes the page scroll sideways`); sliders++;
            }
            if (n === 3) {
                // The lamps are watched in every picture of the screen while a real mouse or a real key presses.
                await page.evaluate(() => { window.seen = []; const watch = t => { window.seen.push([t, document.querySelectorAll('#lamp-view [data-mark="lit"]').length]); requestAnimationFrame(watch); }; requestAnimationFrame(watch); });
                for (const [delay, how] of [[46, 'mouse'], [0, 'mouse'], [160, 'key']]) {
                    await page.evaluate(v => { const e = document.getElementById('lamp-delay'); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); window.seen.length = 0; }, String(delay));
                    if (how === 'mouse') await page.click('#lamp-press'); else { await page.focus('#lamp-press'); await page.keyboard.press('Enter'); }
                    await page.waitForFunction(() => /drawn after/.test(document.getElementById('lamp-result').textContent));
                    const { text, list } = await page.evaluate(() => ({ text: document.getElementById('lamp-result').textContent.replace(/\s/g, ' '), list: window.seen })), [, asked, after] = /^Asked for (\d+) ms, drawn after (\d+) ms\.$/.exec(text).map(Number), one = list.find(s => s[1] > 0)[0], two = list.find(s => s[1] === 2)[0];
                    assert(asked === delay && after >= delay && after < delay + 120, `${where}: ${text}`); assert(Math.abs(two - one - after) <= 35, `${where}: ${text} The screen showed ${(two - one).toFixed(1)} ms`); presses++;
                }
                // The design task starts with the old settings, and one change is enough.
                const lists = page.locator('#study-35-3-d1 select'); assert.deepEqual(await lists.evaluateAll(all => all.map(s => s.value)), ['8 ms', '60 pictures', '60 Hz', '2 refreshes'], where + ': the lists'); await lists.nth(3).selectOption('0 refreshes'); await page.click('#study-35-3-d1 .db-check'); assert(/This design works/.test(await page.textContent('#study-35-3-d1 .db-results')), where + ': one change is not enough');
                await page.click('#press-play'); await page.waitForTimeout(700); assert.equal(await page.locator('#press-view [data-mark="light"]').count(), 0, where + ': the film is over at once'); await page.waitForSelector('#press-view [data-mark="light"]', { timeout: 9000 });
            } else if (n === 5) {
                // A real mouse clicks on each key where the drawing shows it. The invisible button there has to be the right one.
                const down = (id, k) => page.getAttribute(`#${id}-key-${k}`, 'aria-pressed'), dots = id => page.evaluate(id => document.getElementById(id + '-flow').innerHTML, id), rest = () => page.waitForTimeout(500), text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id);
                for (const id of ['matrix', 'diode']) {
                    await page.locator(`#${id}-board`).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await rest();
                    if (id === 'diode') { await page.click('label[for="diode-diodes"]'); assert(/Row 2 stays at 3\.3 V, because a diode blocks the detour\./.test(await text('diode-result')), where + ': the switch for the diodes'); }
                    for (const k of 'QWEASDZXC') {
                        const [x, y] = await page.evaluate(([id, k]) => { const svg = document.querySelector(`#${id}-view svg`), t = [...svg.querySelectorAll('text')].find(t => t.textContent === k).getBoundingClientRect(), cap = [...svg.querySelectorAll('[data-mark="up"],[data-mark="down"],[data-mark="ghost"]')].map(r => r.getBoundingClientRect()).find(r => t.left > r.left && t.right < r.right && t.top > r.top - 2 && t.bottom < r.bottom); return [(cap.left + cap.right) / 2, (cap.top + cap.bottom) / 2]; }, [id, k]);
                        const was = await down(id, k); await page.mouse.click(x, y); assert.notEqual(await down(id, k), was, `${where}: a click on ${k} in ${id}`); presses++;
                    }
                    await drawings(page, where + ', ' + id); await page.click(`#${id}-reset`); const a = await dots(id); await rest(); assert.notEqual(await dots(id), a, `${where}: the dots of ${id} stand still`);
                    await page.click(`#${id}-pause`); const b = await dots(id); await rest(); assert.equal(await dots(id), b, `${where}: Pause of ${id}`); await page.click(`#${id}-pause`); await rest(); assert.notEqual(await dots(id), b, `${where}: Play of ${id}`);
                }
                await page.evaluate(() => document.querySelector('.lesson-content h2').scrollIntoView({ behavior: 'instant' })); await rest(); const still = await dots('diode'); await rest(); assert.equal(await dots('diode'), still, where + ': the dots move while nobody sees them');
                await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await drawings(page, where + ', the bench'); assert(await sideways(page) <= 0, where + ': the open bench scrolls sideways');
                const places = page.locator('#study-35-5-d1 select'); await places.nth(0).selectOption({ label: '6' }); await places.nth(1).selectOption({ label: '9' }); await page.click('#study-35-5-d1 .db-check'); assert(/This design works/.test(await page.textContent('#study-35-5-d1 .db-results')), where + ': places 6 and 9'); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else if (n === 6) {
                const text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id);
                for (const [host, steps] of [['side-steps', 3], ['fit-steps', 4]]) for (let i = 1; i < steps; i++) { await page.click(`#${host} .ga-step-next`); await drawings(page, `${where}, ${host} ${i + 1}`); presses++; }
                await page.click('label[for="mouse-glass"]'); assert(/The sensor cannot tell/.test(await text('mouse-result')), where + ': the glass'); await drawings(page, where + ', the glass');
                // The keyboard reaches every setting of the two lists of values.
                await page.focus('#way-px'); await page.keyboard.press('Home'); await page.focus('#way-cpi'); await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight'); assert(/^Your hand moves 4\.8 inches, or 122 mm, .* The pointer needs 4 counts for 1 pixel\.$/.test(await text('way-result')), where + ': the settings of the hand');
                const lists = page.locator('#study-35-6-d1 select'); await lists.nth(0).selectOption({ label: '1600' }); await lists.nth(1).selectOption({ label: '0.25' }); await page.click('#study-35-6-d1 .db-check'); assert(/This design works/.test(await page.textContent('#study-35-6-d1 .db-results')), where + ': 1600 and 0.25'); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else if (n === 7) {
                const text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id);
                for (const k of 'QWASDX') await page.click('#report-key-' + k); assert(/^The keyboard sends 02 00 01 01 01 01 01 01\. 7 letters are down/.test(await text('report-result')), where + ': seven letters'); await drawings(page, where + ', the full report');
                // A byte may be typed in several ways. A wrong one is shown in bits.
                for (const [typed, says] of [['21', /21 stands for the bits 0010 0001\./], ['0001 0010', /Type two hexadecimal digits/], ['12 hex', /Correct!/]]) { await page.fill('#study-35-7-p1-answer', typed); await page.click('#study-35-7-p1 .exercise-check'); const got = await text('study-35-7-p1-feedback'); assert(says.test(got), `${where}: ${typed} gives ${got}`); }
                for (let i = 1; i < 3; i++) { await page.click('#bytes-steps .ga-step-next'); await drawings(page, `${where}, bytes-steps ${i + 1}`); presses++; }
                assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else if (n === 8) {
                const text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id);
                for (const i of [0, 1, 2, 4, 5, 6, 7]) { await page.click('#byte-bit-' + i); presses++; } assert.equal(await text('byte-result'), 'The byte is FF. The levels swap once. One 0 is extra.', where + ': eight ones'); await drawings(page, where + ', eight ones');
                // The two buttons in the text change the player, and it shows every step.
                for (const [name, says] of [['The F6 key', /The keyboard sends 00 00 3F 00 00 00 00 00\. F6 is pressed\./], ['Question, answer, receipt', /The keyboard sends 02 00 08 00 00 00 00 00\. Left Shift and E are pressed\./]]) {
                    await page.click(`button[data-player="usb-player"][data-preset="${name}"]`); await page.waitForTimeout(700); assert(says.test(await text('usb-player')), where + ': ' + name);
                    const next = page.locator('#usb-player button', { hasText: /^Next$/ }); const steps = Number(/Step 1 of (\d+)/.exec(await text('usb-player'))[1]); let shown = 1; while (await next.isEnabled()) { await next.click(); shown++; assert(shown < 60); } assert(steps > 8 && shown === steps, `${where}: ${name} has ${shown} steps and says ${steps}`); await drawings(page, where + ', ' + name); presses += shown;
                }
                await page.fill('#study-35-8-p1-answer', '17'); await page.click('#study-35-8-p1 .exercise-check'); assert(/Correct!/.test(await text('study-35-8-p1-feedback')), where + ': the byte 17');
                await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await drawings(page, where + ', everything open'); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else if (n === 9) {
                const text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id), rest = () => page.waitForTimeout(500), flow = () => page.evaluate(() => document.getElementById('cable-flow').innerHTML), done = () => page.evaluate(() => Number((document.querySelector('#cable-flow [data-mark="file"]') || { getAttribute: () => 0 }).getAttribute('width')));
                await page.locator('#cable-board').evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
                for (const device of ['controller', 'monitor', 'drive']) for (const cable of [1, 2, 3]) {
                    await page.click('#cable-' + device); await page.click('#cable-' + cable); presses++; await drawings(page, `${where}, cable ${cable} with the ${device}`);
                    // The moving layer lies exactly on the drawing below it.
                    const off = await page.evaluate(() => { const [a, b] = ['cable-view', 'cable-flow'].map(id => document.querySelector(`#${id} svg`).getBoundingClientRect()); return Math.max(Math.abs(a.left - b.left), Math.abs(a.top - b.top), Math.abs(a.width - b.width), Math.abs(a.height - b.height)); }); assert(off < 1, `${where}: the moving layer is off by ${off} px`);
                }
                assert.equal(await text('cable-result'), 'Cable 3 has 3 wires. None of them carries data, so the computer does not see the drive.', where + ': cable 3');
                await page.click('#cable-1'); await rest(); const a = await done(); await rest(); const b = await done(); assert(b > a && a >= 0, `${where}: the copy goes from ${a} to ${b}`); await page.click('#cable-pause'); const c = await flow(); await rest(); assert.equal(await flow(), c, where + ': Pause'); await page.click('#cable-pause'); await rest(); assert.notEqual(await flow(), c, where + ': Play');
                await page.evaluate(() => document.querySelector('.lesson-content h2').scrollIntoView({ behavior: 'instant' })); await rest(); if (width === 390) { const d = await flow(); await rest(); assert.equal(await flow(), d, where + ': the copy goes on while nobody sees it'); }
                if (width === 390) { await shortPhone(page, where, [...['1', '2', '3', 'drive', 'controller', 'monitor'].map(k => ['cable-' + k, ['cable-board', 'cable-result']]), ['limit-size', ['limit-view', 'limit-result']], ['limit-time', ['limit-view', 'limit-result']]]); await page.click('#limit-reset'); }
                // The longest answers leave the controls where they are.
                await stays(page, where, 'cable-1', ['drive', 'controller', 'monitor'].flatMap(d => [1, 2, 3].map(c => async () => { await page.click('#cable-' + d); await page.click('#cable-' + c); })));
                await stays(page, where, 'limit-time', [[50, 0.5], [50, 4], [50, 20], [33, 10.5], [1, 0.5]].map(([a, b]) => () => page.evaluate(([a, b]) => { for (const [id, v] of [['limit-size', a], ['limit-time', b]]) { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }, [a, b]))); await page.click('#limit-reset');
                await page.focus('#limit-time'); for (let i = 0; i < 32; i++) await page.keyboard.press('ArrowLeft'); assert.equal(await text('limit-result'), 'Over D+ and D−, 50 GB takes at least 15 min 39 s. Your copy was faster, so this cable has the fast pairs.', where + ': a copy in 4 minutes');
                for (const i of [1, 2, 3]) await page.locator('#study-35-9-d1 .ff-probe').nth(i).click(); await page.locator('#study-35-9-d1 .ff-cause').nth(3).click(); await page.click('#study-35-9-d1 .ff-commit'); assert(/The copy reaches 400 MB per second only when both are replaced/.test((await page.textContent('#study-35-9-d1 .ff-verdict')).replace(/[\s\u2060]+/g, ' ')), where + ': the cable and the port');
                await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await drawings(page, where + ', everything open'); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else if (n === 10) {
                const rest = () => page.waitForTimeout(500), view = id => page.evaluate(id => document.getElementById(id).innerHTML, id), text = id => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' '), id);
                for (const id of ['spin', 'swing']) {
                    await page.locator(`#${id}-view`).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await rest(); const a = await view(id + '-view'); await rest(); assert.notEqual(await view(id + '-view'), a, `${where}: the drawing of ${id} stands still`);
                    await page.click(`#${id}-pause`); const b = await view(id + '-view'); await rest(); assert.equal(await view(id + '-view'), b, `${where}: Pause of ${id}`); await page.click(`#${id}-pause`); await rest(); assert.notEqual(await view(id + '-view'), b, `${where}: Play of ${id}`);
                }
                await page.evaluate(() => document.querySelector('.lesson-content h2').scrollIntoView({ behavior: 'instant' })); await rest(); const c = await view('swing-view'); await rest(); assert.equal(await view('swing-view'), c, where + ': the weight swings while nobody sees it');
                if (width === 390) await shortPhone(page, where, [['turn-angle', ['turn-side', 'turn-front', 'turn-result']], ['spin-speed', ['spin-view', 'spin-wave', 'spin-result']], ['pulse-share', ['pulse-view', 'pulse-result']], ['pulse-still', ['pulse-view', 'pulse-result']], ['swing-rate', ['swing-view', 'swing-chart', 'swing-result']]]);
                for (const id of ['turn', 'spin', 'pulse', 'swing']) await page.click(`#${id}-reset`);
                await stays(page, where, 'turn-angle', Array.from({ length: 25 }, (_, i) => () => slide(page, 'turn-angle', i * 15))); await stays(page, where, 'spin-speed', [40, 45, 160, 225, 230].map(v => () => slide(page, 'spin-speed', v))); await stays(page, where, 'swing-rate', [160, 172.5, 175, 187.5, 190].map(v => () => slide(page, 'swing-rate', v)));
                await stays(page, where, 'pulse-share', [false, true].flatMap(on => [5, 13, 25, 99, 100].map(v => async () => { await page.locator('#pulse-still').setChecked(on); await slide(page, 'pulse-share', v); }))); await drawings(page, where + ', the motor at rest'); await page.click('#pulse-reset');
                await page.click('#turn-reset'); await page.focus('#turn-angle'); for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight'); assert.equal(await text('turn-result'), 'The weight is on the left and pulls the motor to the left.', where + ': a quarter of a turn with the keyboard');
                await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await drawings(page, where + ', everything open'); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            } else {
                const head = () => page.evaluate(() => Number(document.querySelector('#worn-walk [data-mark="head"]').getAttribute('cx'))), rest = () => page.waitForTimeout(700);
                await page.locator('#worn-walk').scrollIntoViewIfNeeded(); await rest(); const a = await head(); await rest(); const b = await head(); assert(b > a && b - a < 40, `${where}: the character moves from ${a} to ${b}`);
                await page.click('#worn-pause'); const c = await head(); await rest(); assert.equal(await head(), c, where + ': Pause'); await page.click('#worn-pause'); await rest(); assert(await head() > c, where + ': Play');
                // Out of sight, nothing is drawn.
                await page.evaluate(() => document.querySelector('.lesson-content h2').scrollIntoView({ behavior: 'instant' })); await rest(); const d = await head(); await rest(); assert.equal(await head(), d, where + ': the character walks while nobody sees it');
            }
            assert.deepEqual(errors, [], where); await page.close();
        }
        const calm = await app.newPage({ viewport: { width: 1043, height: 844 }, reducedMotion: 'reduce' });
        await calm.goto(`http://127.0.0.1:${server.address().port}/index.html#module-35/lesson-4`); await calm.waitForSelector('#worn-walk svg'); await calm.locator('#worn-walk').scrollIntoViewIfNeeded(); await calm.waitForTimeout(600);
        const x = () => calm.evaluate(() => document.querySelector('#worn-walk [data-mark="head"]').getAttribute('cx')), still = await x(); await calm.waitForTimeout(600);
        assert.deepEqual([await x(), await calm.textContent('#worn-pause')], [still, 'Play'], 'a reader who asked for less motion sees a moving picture');
        await calm.click('#worn-pause'); await calm.waitForTimeout(600); assert(Number(await x()) > Number(still), 'Play after less motion');
        // A reader who asked for less motion sees a finished copy, and nothing moves before Play.
        await calm.goto(`http://127.0.0.1:${server.address().port}/index.html#module-35/lesson-9`); await calm.waitForSelector('#cable-view svg'); await calm.locator('#cable-board').scrollIntoViewIfNeeded(); await calm.click('#cable-1'); await calm.waitForTimeout(400);
        const layer = () => calm.evaluate(() => document.getElementById('cable-flow').innerHTML), copied = await layer(); await calm.waitForTimeout(400); assert(await layer() === copied && /50\.0 of 50 GB/.test(copied) && await calm.textContent('#cable-pause') === 'Play', 'the copy moves for a reader who asked for less motion');
        await calm.click('#cable-pause'); await calm.waitForTimeout(500); assert(/>[0-9]\.\d of 50 GB/.test(await layer()), 'Play does not start the finished copy again');
        await calm.goto(`http://127.0.0.1:${server.address().port}/index.html#module-35/lesson-10`); await calm.waitForSelector('#swing-view svg');
        for (const id of ['spin', 'swing']) { await calm.locator(`#${id}-view`).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' })); await calm.waitForTimeout(400); const seen = () => calm.evaluate(id => document.getElementById(id + '-view').innerHTML, id), rest = await seen(); await calm.waitForTimeout(400); assert(await seen() === rest && await calm.textContent(`#${id}-pause`) === 'Play', `35-10: ${id} moves for a reader who asked for less motion`); await calm.click(`#${id}-pause`); await calm.waitForTimeout(400); assert.notEqual(await seen(), rest, `35-10: Play of ${id} after less motion`); }
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser at 3 widths: ${sliders} sliders moved to both ends, ${presses} presses watched, the character and the dots start, pause and stop out of sight.`);
}

console.log(`PASS - lessons 35-3 to 35-10: ${all.delays} settings of the delay lab, ${all.sticks} of the worn stick, ${all.lamps} delays of the lamps, ${all.scans} scans of the key matrix, ${all.reports} reports, ${all.moves} settings of the hand, ${all.bytes} bytes read back from two wires, ${all.cables} plugged cables, ${all.copies} copies, ${all.drawings} drawings, ${all.answers} answers worked out again, ${all.links} links. ${refused} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

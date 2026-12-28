'use strict';
// Module 35, lessons 3 and 4: from the button to the screen, and the worn stick.
// 1. The delay lab of 35-3 at all 2,880 settings, against 4,000 single presses that go from tick to tick. Every bar is measured. VRR never saves more than half a refresh.
// 2. One press on three clocks: the clocks are read from the drawing, and the press is walked through them again at all 33 positions.
// 3. The two lamps: the late lamp never lights early, the printed time is the drawn one, and the blind test counts right answers only, for the delay that the screen drew.
// 4. The stick of 35-4: codes from a converter that tries one bit after the other. The worn stick at every setting of its three sliders.
//    The character walks as fast as the page says and never leaves its frame. The worn track is added up from a thousand slices.
// 5. The other pictures, the wiring of the circuits, tables, links, answers, and the right option of each choice question.
// Planted mistakes have to be refused.
// node tools/test-pc-lessons.js --browser also uses the labs in a real browser at three widths.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const { pinsOf } = require('./check-diagram-nets');

const ROOT = path.join(__dirname, '..'), lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-35/lesson-0${n}.html`), 'utf8').replace(/\r/g, '');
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
    const lists = []; for (const [id] of html.matchAll(/study-35-\d-d1(?="><\/div>)/g)) host(id).querySelectorAll = what => { if (what !== 'select') return []; const own = [...host(id).innerHTML.matchAll(/<select[\s\S]*?<\/select>/g)].map(([tag]) => { const words = [...tag.matchAll(/<option[^>]*>([^<]*)</g)].map((m, i) => i ? m[1] : ''); return { words, selectedIndex: 0, get value() { return this.words[this.selectedIndex]; } }; }); lists.push(...own); return own; };
    vm.runInContext(`ExerciseWidget = function (id, o) { keepTask(id, o); }; Math.random = () => chance.next();
        { const steps = GridArt.steps, diagram = ComponentModels.diagram; GridArt.steps = (host, list, o) => { keepSteps(host, list); return steps(host, list, o); }; ComponentModels.diagram = spec => { keepCircuit(spec); return diagram(spec); }; }`, context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    let now = 1000;
    return {
        tasks, shown, circuits, host, chance, frames, lists,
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
/* Nothing of a drawing may lie outside its frame. */
function inside(svg, where) {
    const [, W, H] = /viewBox="0 0 ([\d.]+) ([\d.]+)"/.exec(svg).map(Number);
    for (const [tag] of svg.matchAll(/<(?:rect|line|circle)\b[^>]*>/g)) {
        const v = k => Number(attr(tag, k) || 0), r = v('r');
        const [xs, ys] = tag.startsWith('<line') ? [[v('x1'), v('x2')], [v('y1'), v('y2')]] : tag.startsWith('<circle') ? [[v('cx') - r, v('cx') + r], [v('cy') - r, v('cy') + r]] : [[v('x'), v('x') + v('width')], [v('y'), v('y') + v('height')]];
        assert(Math.min(...xs) >= -0.01 && Math.max(...xs) <= W + 0.01 && Math.min(...ys) >= -0.01 && Math.max(...ys) <= H + 0.01, `${where}: a part leaves the drawing: ${tag}`);
    }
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

const RIGHT = { 3: [/^about 17 ms$/, /^by 3\.5 ms$/], 4: [/^1\.65 V$/, /^It walks at 20% of full speed$/] };
const frame60 = 1000 / 60, count = { delays: 0, sticks: 0, drawings: 0, answers: 0, links: 0, lamps: 0 };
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

for (const n of [3, 4]) check(n);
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
    try {
        for (const width of [390, 1043, 1280]) for (const n of [3, 4]) {
            const page = await app.newPage({ viewport: { width, height: 844 } }), where = `35-${n} at ${width} px`, errors = []; page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-35/lesson-${n}`);
            await page.waitForSelector(n === 3 ? '#light-view svg' : '#worn-walk svg'); await page.waitForTimeout(500);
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
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser at 3 widths: ${sliders} sliders moved to both ends, ${presses} presses watched, the character starts, pauses and stops out of sight.`);
}

console.log(`PASS - lessons 35-3 and 35-4: ${all.delays} settings of the delay lab, ${all.sticks} of the worn stick, ${all.lamps} delays of the lamps, ${all.drawings} drawings, ${all.answers} answers worked out again, ${all.links} links. ${refused} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

'use strict';
// Module 11, lessons 17 to 20: the oven that breaks, the fault tree, the test interval and the three ages of a part.
// 1. The oven of 11-17 in all 64 combinations of its faults, with two sensors and with one. The page moves the oven in small steps.
//    This test jumps from event to event with logarithms. Temperatures, switches, texts and the drawn curve have to agree at every minute.
//    The current is also followed over the drawn wires and contacts, so a drawing that shows another circuit than the text is refused.
// 2. The fault tree of 11-18: every set of faults runs through the oven of 11-17 again. The smallest combinations come from trying all sets.
//    The numbers of the three designs with every choice of better parts are added up here from these sets, and the exact result comes from all states.
// 3. The test interval of 11-19: the oven under test moves in small steps here. Each average comes from another method than on the page,
//    a sum of many days where the page has a formula, and a formula where the page has a sum.
// 4. The 100 fans of 11-20: the share that has failed is added up from the failure rate. The best line comes from the normal equations,
//    the heights of the dots from the exact median of the ordered failures, and the spread of the shape from tests with random numbers.
// Planted mistakes have to be refused.
// node tools/test-safety-lessons.js --browser also uses the labs in a real browser at three widths. With --browser 18 it opens this lesson only.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
process.chdir(path.join(__dirname, '..'));
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults: figureFaults } = require('./test-grid-figures');
const { pinsOf } = require('./check-diagram-nets');

const ROOT = path.join(__dirname, '..'), LESSONS = [17, 18, 19, 20];
const lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-11/lesson-${n}.html`), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Number.isFinite(a) && Math.abs(a - b) <= eps, `${why}: ${a}, not ${b}`);
const three = v => String(Number(v.toPrecision(3)));
const all = { states: 0, minutes: 0, circuits: 0, trees: 0, sums: 0, answers: 0, drawings: 0, points: 0 };

// ---------------------------------------------------------------- the page
function open(html) {
    const { context, document } = createLessonContext(html), tasks = {}, circuits = [], frames = [], made = new Map(), host = id => made.get(id) || document.getElementById(id);
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const el = host(/ id="([^"]+)"/.exec(tag)[1]); el.value = el.defaultValue = / value="([^"]+)"/.exec(tag)[1]; }
    const create = document.createElement.bind(document); let fresh = [];
    document.createElement = tag => { const el = create(tag); fresh.push(el); return el; };
    Object.assign(context, { keepTask: (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; }, keepCircuit: spec => circuits.push(JSON.parse(JSON.stringify(spec))) });
    context.requestAnimationFrame = fn => frames.push(fn);
    vm.runInContext(`ExerciseWidget = function (id, o) { keepTask(id, o); };
        { const diagram = ComponentModels.diagram; ComponentModels.diagram = spec => { keepCircuit(spec); return diagram(spec); }; }`, context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    for (const el of fresh) if (el.id) made.set(el.id, el);
    let now = 1000;
    const page = {
        tasks, circuits, host, frames,
        picture: id => host(id).innerHTML, said: id => host(id).textContent.replace(/\s+/g, ' ').trim(), click: id => host(id).dispatchEvent({ type: 'click', target: host(id) }),
        set(id, value) { const el = host(id); el.value = String(value); el.dispatchEvent({ type: 'input', target: el }); },
        check(id, on) { const el = host(id); el.checked = on; el.dispatchEvent({ type: 'change', target: el }); },
        /* One new picture of the screen, a given time after the last one. */
        tick(ms) { now += ms; for (const fn of frames.splice(0)) fn(now); },
        /* The words that the HTML shows before any script has run. */
        opening: id => { const m = new RegExp(` id="${id}"[^>]*>([^<]*)<`).exec(html); assert(m, id + ' is not in the HTML'); return m[1]; }
    };
    for (const [, id] of html.matchAll(/class="(?:lab-result|range-value)"[^>]* id="([^"]+)"/g)) assert.equal(page.said(id), page.opening(id), `${id}: the page opens with another text than the HTML`);
    return page;
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
const marked = (svg, name, tag) => [...svg.matchAll(new RegExp(`<${tag}\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]);
const one = (svg, name, tag) => { const list = marked(svg, name, tag); assert.equal(list.length, 1, `${list.length} marks ${name}`); return list[0]; };
const words = (svg, name) => [...svg.matchAll(new RegExp(`<text\\b[^>]*data-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
const allWords = svg => [...svg.matchAll(/<text\b([^>]*)>([^<]*)</g)].map(m => ({ x: Number(attr(m[1], 'x')), y: Number(attr(m[1], 'y')), words: m[2].trim() })).filter(t => t.words);
const pathPoints = tag => [...attr(tag, 'd').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]);
const plain = html => html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const has = (text, part) => assert(text.includes(part), `not on the page: ${part}`);
/* A scale from two known places: [place, value], [place, value]. */
const scale = ([p, v], [q, w]) => at => v + (at - p) * (w - v) / (q - p);
/* The drawings of a page: labels inside, apart and clear of lines. */
function tidy(svg, where) { const list = figureFaults(svg); assert.deepEqual(list, [], where + ': ' + list.join(' | ')); all.drawings++; }

/* Is a contact drawn closed? Its two dots are then joined by one straight line. The setting in the lesson alone proves nothing, because the shared renderer may not know it. */
const drawnShut = (svg, key) => [...svg.matchAll(new RegExp(`<g class="cm-symbol cm-${key}"[^>]*>([\\s\\S]*?)</g>`, 'g'))].map(([, inside]) => {
    const dots = [...inside.matchAll(/<circle [^>]*>/g)].map(m => attr(m[0], 'cx') + ' ' + attr(m[0], 'cy')).sort(); assert.equal(dots.length, 2, key + ': dots of the contact');
    return [...inside.matchAll(/<line [^>]*>/g)].some(m => [attr(m[0], 'x1') + ' ' + attr(m[0], 'y1'), attr(m[0], 'x2') + ' ' + attr(m[0], 'y2')].sort().join() === dots.join());
});

/* The nets of a drawn circuit. at(part, pin) and near(x, y) name the net of a pin or a place. */
function wiring(spec) {
    const on = ([x, y], [[a, b], [c, d]]) => Math.abs((c - a) * (y - b) - (d - b) * (x - a)) < 1e-6 && x >= Math.min(a, c) && x <= Math.max(a, c) && y >= Math.min(b, d) && y <= Math.max(b, d);
    const pieces = spec.wires.flatMap(w => w.slice(1).map((p, i) => [w[i], p])), group = pieces.map((_, i) => i), root = i => group[i] === i ? i : root(group[i]);
    pieces.forEach((a, i) => pieces.forEach((b, k) => { if (i < k && (a.some(p => on(p, b)) || b.some(p => on(p, a)))) group[root(i)] = root(k); }));
    const net = (x, y) => { const i = pieces.findIndex(w => on([x, y], w)); return i < 0 ? null : root(i); };
    /* Two wires touch at an unwanted contact, so current passes there as in a closed switch. */
    spec.parts.filter(p => p.key === 'stray_contact').forEach(p => { const [a, b] = pinsOf(p).map(pin => net(pin.x, pin.y)); assert(a !== null && b !== null && a !== b, 'an unwanted contact joins nothing'); group[root(a)] = root(b); });
    const pins = new Map(); spec.parts.forEach((p, i) => { for (const pin of pinsOf(p)) { const n = net(pin.x, pin.y); pins.set(i + '.' + pin.name, n === null ? `loose ${i}.${pin.name}` : n); } });
    const find = (key, nth = 0) => { const list = spec.parts.map((p, i) => [p, i]).filter(([p]) => p.key === key); assert(list[nth], `no ${key} ${nth + 1} in the circuit`); return list[nth][1]; };
    const grounds = new Set(spec.parts.flatMap((p, i) => p.key === 'ground' ? [pins.get(i + '.gnd')] : []));
    /* The wires that end on the left or on the right edge of a block. */
    const edge = (label, side) => { const b = spec.blocks.find(b => b.label === label), x = b.x + side * b.w / 2, ends = spec.wires.flatMap(w => [w[0], w[w.length - 1]]).filter(p => p[0] === x && Math.abs(p[1] - b.y) <= b.h / 2); assert(ends.length >= 1, `no wire at ${label}`); return ends.map(p => net(...p)); };
    /* Does a current flow from the supply through the heater to ground? contacts: pairs of nets that a closed switch joins. */
    const heats = contacts => {
        const heater = find('resistor'), [a, b] = ['a', 'b'].map(pin => pins.get(heater + '.' + pin)), reach = from => { const seen = new Set([from]); for (const n of seen) for (const [p, q] of contacts) { if (p === n) seen.add(q); if (q === n) seen.add(p); } return seen; };
        const hot = reach(pins.get(find('vcc') + '.vcc')), cold = new Set([...grounds].flatMap(g => [...reach(g)]));
        assert(![...hot].some(n => cold.has(n)), 'the supply is shorted');
        return hot.has(a) && cold.has(b) || hot.has(b) && cold.has(a);
    };
    return { pins, find, grounds, edge, heats, pin: (key, nth, name) => pins.get(find(key, nth) + '.' + name) };
}

// ---------------------------------------------------------------- the oven, from event to event
const OVEN = { tau: 40, room: 20, hot: 220, low: 55, high: 65, limit: 90, fire: 120, fault: 30, end: 120 }, FAULTS = ['s1', 'k1', 's2', 'out', 'k2', 'wire'];
/* Minutes until the oven gets from one temperature to another while it moves toward a goal. */
const need = (from, to, goal) => { const k = (goal - from) / (goal - to); return k >= 1 ? OVEN.tau * Math.log(k) : Infinity; };
function truth(faults, shared) {
    let t = 0, T = 60, want = false, open = false, events = 0; const pieces = [], when = {};
    while (t < OVEN.end - 1e-9) {
        assert(++events < 200, 'the oven of the test does not come to an end');
        const bad = key => t >= OVEN.fault - 1e-9 && faults.includes(key), blind = shared ? bad('s1') : bad('s2');
        if (bad('s1')) want = true;
        const coil = (!open || bad('out')) && !bad('wire'), k1 = want || bad('k1'), k2 = coil || bad('k2'), heat = k1 && k2, goal = heat ? OVEN.hot : OVEN.room;
        const next = [[OVEN.end - t, () => {}]]; if (t < OVEN.fault - 1e-9) next.push([OVEN.fault - t, () => {}]);
        const reach = (level, act) => { const d = need(T, level, goal); if (d > 1e-9 && d < Infinity) next.push([d, act]); };
        if (heat && want && !bad('s1')) reach(OVEN.high, () => { want = false; });
        if (!heat && !want) reach(OVEN.low, () => { want = true; });
        if (heat && !open && !blind) reach(OVEN.limit, () => { open = true; if (!bad('k2') && !bad('out')) when.trip = t - OVEN.fault; });
        if (heat) reach(OVEN.fire, () => { when.fire = t - OVEN.fault; });
        const [d, act] = next.reduce((a, b) => b[0] < a[0] ? b : a);
        pieces.push({ from: t, to: t + d, T, goal, want, coil, k1, k2, heat }); T = goal + (T - goal) * Math.exp(-d / OVEN.tau); t += d; act();
    }
    return { pieces, when, at: t => { const p = pieces.find(p => t >= p.from - 1e-9 && t <= p.to + 1e-9); return { ...p, temp: p.goal + (p.T - p.goal) * Math.exp(-(t - p.from) / OVEN.tau), calm: Math.min(t - p.from, p.to > OVEN.end - 1e-9 ? Infinity : p.to - t) }; } };
}
/* The page moves the oven in steps, so each switch comes a moment late, and these moments add up. Half a minute is allowed in time, and nothing in temperature. */
const LATE = 0.5;
function follows(r, t, temp, why, eps) {
    const list = []; for (let i = -10; i <= 10; i++) list.push(r.at(Math.min(OVEN.end, Math.max(0, t + LATE * i / 10))).temp); for (const p of r.pieces) if (Math.abs(p.from - t) <= LATE) list.push(p.T);
    assert(temp >= Math.min(...list) - eps && temp <= Math.max(...list) + eps, `${why}: ${temp}, not between ${Math.min(...list).toFixed(2)} and ${Math.max(...list).toFixed(2)}`);
}
/* What a person standing in front of the oven could say about these faults. */
function story(faults, shared) {
    const { when } = truth(faults, shared);
    return when.fire !== undefined ? 'fire' : when.trip !== undefined ? 'stopped' : faults.includes('wire') && !faults.includes('k2') ? 'cold' : faults.length ? 'hidden' : 'fine';
}
const subsets = list => list.reduce((sets, key) => sets.concat(sets.map(set => [...set, key])), [[]]);

function check17(html) {
    const page = open(html), text = plain(html);
    const TOLD = { fire: /Nothing switches the heater off\. The oven passes 120 °C about (\d+) minutes after the fault\.$/, stopped: /\. About (\d+) minutes later, the limiter opens K2 at 90 °C\. The oven goes cold, and somebody notices\.$/, cold: /K2 opens at once, and the oven goes cold\. That is easy to notice\.$/, hidden: /The oven works as before, and nobody notices anything\. But the limiter can no longer switch the heater off\.$/, fine: /^No part is broken\. The oven stays between 55 °C and 65 °C\.$/ };
    const NAMED = { s1: /(?:^S|(?:,|and) s)ensor 1 is stuck at 20 °C/, k1: /K1 is welded/, s2: /(?:^S|(?:,|and) s)ensor 2 is stuck at 20 °C/, out: /(?:^T|(?:,|and) t)he output of the limiter stays on/, k2: /K2 is welded/, wire: /(?:^T|(?:,|and) t)he wire to coil K2 is broken/ };
    const SHORT = { fire: 'The oven passes 120 °C.', stopped: 'The limiter stopped the heater.', cold: 'The oven goes cold.', hidden: 'Nobody notices.', fine: 'No part is broken.' }, short = id => words(page.picture(id + '-circuit'), 'verdict')[0];
    assert.deepEqual(FAULTS.map(key => page.host('oven-' + key).getAttribute('aria-label')), ['Break sensor 1', 'Weld K1', 'Break sensor 2', 'Break the limiter', 'Weld K2', 'Break the wire to coil K2'], 'the names of the buttons');
    /* The lab at one minute, against the oven of this test. */
    function moment(id, faults, shared, r, minute) {
        const where = `${id}, ${faults.join('+') || 'no fault'}${shared ? ', one sensor' : ''}, minute ${minute}`, s = r.at(minute), spec = page.circuits[page.circuits.length - 1], svg = page.picture(id + '-circuit'), chart = page.picture(id + '-chart'), live = key => minute > OVEN.fault && faults.includes(key);
        // The curve ends at the present temperature.
        const X = scale([Number(attr(one(chart, 'fire-level', 'line'), 'x1')), 0], [Number(attr(one(chart, 'fire-level', 'line'), 'x2')), OVEN.end]), Y = scale([Number(attr(one(chart, 'fire-level', 'line'), 'y1')), OVEN.fire], [Number(attr(one(chart, 'limit-level', 'line'), 'y1')), OVEN.limit]);
        const now = one(chart, 'now', 'circle'), curve = pathPoints(one(chart, 'oven', 'path')); near(X(Number(attr(now, 'cx'))), minute, where + ': the dot stands at another minute', 0.05); follows(r, minute, Y(Number(attr(now, 'cy'))), where + ': temperature', 0.1);
        near(X(curve[curve.length - 1][0]), minute, where + ': the curve ends', 0.05);
        if (minute === OVEN.end) for (const [x, y] of curve) { const t = X(x); follows(r, t, Y(y), `${where}: the curve at minute ${t.toFixed(1)}`, 0.1); }
        const level = t => allWords(chart).find(w => w.words === String(t) && w.x < 36); for (const v of [0, 60, 120, 180, 240]) near(Y(level(v).y - 4.5), v, `the label ${v} of the scale`, 0.2);
        // Switches, words and current. Close to a change, the small steps of the page may be a moment late.
        all.minutes++; if (s.calm < LATE) return;
        const relays = spec.parts.filter(p => p.key === 'relay'), w = wiring(spec), [supply, limiter] = [0, 1];
        assert.deepEqual(relays.map(p => p.pressed), [s.k1, s.k2], where + ': the contacts in the drawing'); assert.deepEqual(drawnShut(svg, 'relay'), [s.k1, s.k2], where + ': the drawn arms of the contacts');
        const contacts = relays.flatMap((p, i) => p.pressed ? [[w.pin('relay', i, 'common'), w.pin('relay', i, 'no')]] : []);
        assert.equal(w.heats(contacts), s.heat, where + ': the drawn circuit heats differently');
        assert(w.edge('controller', 1).includes(w.pin('relay', supply, 'coil1')), where + ': the controller does not move K1'); assert.equal(w.edge('limiter', 1).includes(w.pin('relay', limiter, 'coil1')), !live('wire'), where + ': the wire to coil K2');
        for (const i of [0, 1]) assert(w.grounds.has(w.pin('relay', i, 'coil2')), where + ': a coil has no way back to ground');
        assert(w.edge('controller', -1).includes(w.pin('thermistor', 0, 'a')), where + ': the controller reads no sensor'); assert.equal(words(svg, 'stays-on').length, +live('out'), where + ': the words under the limiter'); assert.equal(allWords(svg).filter(t => t.words === 'coil').length, 2, where + ': the coils have no name'); assert(w.edge('limiter', -1).includes(w.pin('thermistor', shared ? 0 : 1, 'a')), where + ': the limiter reads another sensor'); assert.equal(w.edge('limiter', -1)[0] === w.edge('controller', -1)[0], shared, where + ': the sensors');
        assert.equal(marked(svg, 'flow-heater', 'g').length, s.heat ? 2 : 0, where + ': arrows at the heater'); assert.equal(marked(svg, 'flow-1', 'g').length, +s.want, where + ': arrow at coil K1'); assert.equal(marked(svg, 'flow-2', 'g').length, +s.coil, where + ': arrow at coil K2');
        assert.deepEqual(['is-k1', 'is-k2', 'is-heater'].map(m => words(svg, m)[0]), [live('k1') ? 'welded' : s.k1 ? 'closed' : 'open', live('k2') ? 'welded' : s.k2 ? 'closed' : 'open', s.heat ? 'on' : 'off'], where + ': words in the drawing');
        for (const [mark, wrong] of [['reads-1', live('s1')], ['reads-2', shared ? live('s1') : live('s2')]]) { const read = Number(/^reads (\d+) °C$/.exec(words(svg, mark)[0])[1]); if (wrong) assert.equal(read, 20, where + ': ' + mark); else follows(r, minute, read, where + ': ' + mark, 0.6); }
        all.circuits++;
    }
    for (const id of ['oven', 'shared']) for (const shared of id === 'oven' ? [false] : [false, true]) for (const faults of subsets(FAULTS)) {
        if (shared && faults.includes('s2')) continue;
        page.click(id + '-reset'); if (shared) page.check(id + '-one', true);
        for (const key of faults) page.click(`${id}-${key}`);
        const where = `${id}, ${faults.join('+') || 'no fault'}${shared ? ', one sensor' : ''}`, r = truth(faults, shared), kind = story(faults, shared);
        // The clock runs from minute 30 to the end in five seconds.
        if (faults.length) {
            assert.equal(page.host(id + '-t').value, '30', where + ': the clock starts at minute 30'); page.tick(16); page.tick(2500); near(Number(page.host(id + '-t').value), 75, where + ': the clock after half of the time', 1);
            moment(id, faults, shared, r, 75); page.tick(2600); assert.equal(page.frames.length, 0, where + ': the clock does not stop');
        }
        assert.equal(page.host(id + '-t').value, '120', where + ': the last minute'); moment(id, faults, shared, r, 120);
        const said = page.said(id + '-result'), m = TOLD[kind].exec(said); assert(m, `${where} is ${kind}, but the page says: ${said}`);
        assert.equal(short(id), SHORT[kind], where + ': the words in the drawing'); if (m[1]) near(Number(m[1]), kind === 'fire' ? r.when.fire : r.when.trip, where + ': minutes', 0.5);
        for (const key of FAULTS) { assert.equal(NAMED[key].test(said), faults.includes(key), `${where}: ${key} in the text`); assert.equal(page.host(`${id}-${key}`).getAttribute('aria-pressed'), String(faults.includes(key)), where + ': the frame of ' + key); }
        const chart = page.picture(id + '-chart'); assert.equal(marked(chart, 'fire', 'circle').length, +(kind === 'fire'), where + ': the dot at 120 °C'); assert.equal(marked(chart, 'trip', 'circle').length, +(r.when.trip !== undefined), where + ': the dot at 90 °C');
        if (id === 'oven' || shared) for (const minute of [10, 29, 33, 36, 41, 48, 55, 97]) {
            page.set(id + '-t', minute); moment(id, faults, shared, r, minute); const now = page.said(id + '-result');
            if (faults.length && minute <= 30) { assert.equal(now, (faults.length > 1 ? 'The parts with a red frame break' : 'The part with a red frame breaks') + ' at minute 30. Until then the oven works.', where); assert.equal(short(id), 'The oven still works.', where); }
            const after = kind === 'fire' ? r.when.fire : kind === 'stopped' ? r.when.trip : null;
            if (after !== null && minute > 30) { assert.equal(/The heater stays on, and the oven gets hotter\.$/.test(now), minute - 30 < after, `${where}, minute ${minute}: ${now}`); assert.equal(short(id), minute - 30 < after ? 'The oven gets hotter.' : SHORT[kind], `${where}, minute ${minute}`); }
        }
        tidy(page.picture(id + '-chart'), where); all.states++;
    }
    // The answers under the labs.
    const single = FAULTS.filter(key => story([key], false) === 'hidden'), pairs = subsets(FAULTS).filter(set => set.length === 2 && story(set, false) === 'fire');
    assert.deepEqual(single, ['s2', 'out', 'k2']); assert.equal(pairs.length, 6); has(text, 'Nobody notices a stuck sensor 2, a limiter whose output stays on, or a welded K2.'); has(text, 'So there are six dangerous pairs.');
    for (const key of ['s1', 'k1']) assert.deepEqual(pairs.filter(p => p.includes(key)).map(p => p.find(k => k !== key)), ['s2', 'out', 'k2'], 'the partners of ' + key);
    assert.deepEqual(FAULTS.filter(key => key !== 's2' && story([key], true) === 'fire'), ['s1']); has(text, 'Check your answer Sensor 1. When it is stuck at 20 °C');
    // K1 is open four fifths of the time, so a test at any moment would mostly prove nothing.
    { const heat = need(OVEN.low, OVEN.high, OVEN.hot), cool = need(OVEN.high, OVEN.low, OVEN.room); near(cool / (heat + cool), 0.8, 'the share of the time with K1 open', 0.005); has(text, 'K1 is open about four fifths of the time, and then the heater is off even when K2 is welded.'); }
    // The strips of months.
    const strips = page.picture('hidden-panels').split('<figure').slice(1); assert.equal(strips.length, 2);
    strips.forEach((svg, tested) => {
        const axis = allWords(svg).filter(w => /^(0|12|24|36)$/.test(w.words)), M = scale([axis[0].x, 0], [axis[3].x, 36]); near(M(axis[1].x), 12, 'the axis of months', 0.01);
        const bars = name => marked(svg, name, 'rect').map(t => [M(Number(attr(t, 'x'))), M(Number(attr(t, 'x')) + Number(attr(t, 'width')))].map(v => Number(v.toFixed(1)))), end = M(allWords(svg).find(w => /^(fire|heater off)$/.test(w.words)).x);
        assert.deepEqual([bars('works-limiter'), bars('broken-limiter'), bars('works-controller'), bars('broken-controller')], tested ? [[[0, 8], [12, 36]], [[8, 12]], [[0, 30]], [[30, 36]]] : [[[0, 8]], [[8, 36]], [[0, 30]], [[30, 36]]], 'the bars of the months'); near(end, 30, 'the end of the story', 0.1);
        const works = bars('works-limiter').some(([a, b]) => a <= 30 && b >= 30); assert.equal(words(svg, 'end')[0], works ? 'heater off' : 'fire'); assert.deepEqual(marked(svg, 'test', 'line').map(t => Math.round(M(Number(attr(t, 'x1'))))), tested ? [12, 24] : []); tidy(/<svg[\s\S]*?<\/svg>/.exec(svg)[0], 'months');
    });
    // Both by chance, and through a common cause.
    near(1 / 1000 / 1000, 1 / 1000000, 'by chance'); near((1 / 1000 / 100) / (1 / 1000000), 10, 'common cause', 1e-9); has(text, 'Look at 1,000,000 ovens on one day. In 1,000 of them, the limiter is broken, and in 1,000 the controller.'); has(text, 'Then only 1 of the 1,000 ovens with a broken limiter has a broken controller too.'); near(1000 * 1000 / 1e6, 1, 'one of the broken limiters'); near(1000 / 10, 100, 'one of ten'); has(text, 'about 1 of 10 failures. With that share, common causes would add 100 ovens.'); has(text, '1 of 100 broken limiters has a cause that also breaks the controller. That adds 10 ovens, ten times as many');
    { const field = page.picture('cause-field'), count = name => marked(field, name, 'rect').length; assert.deepEqual([count('oven') + count('cause') + count('chance'), count('cause'), count('chance')], [1000, 1000 / 100, 1000 / 1000], 'the field of ovens'); const at = [...marked(field, 'oven', 'rect'), ...marked(field, 'cause', 'rect'), ...marked(field, 'chance', 'rect')].map(t => attr(t, 'x') + ' ' + attr(t, 'y')); assert.equal(new Set(at).size, 1000, 'two ovens in one place'); tidy(/<svg[\s\S]*?<\/svg>/.exec(field)[0], 'the field of ovens'); }
    answers(page, { 'study-11-17-p1': 90 + 3 * 4, 'study-11-17-p2': 1e6 * 2 / 1000 * 0.05, 'study-11-17-p3': 100 * 2 / 10 });
    assert.equal(/data-kind="choose" data-answer="(\w)"/.exec(html)[1], 'c'); assert.equal(/data-kind="predict" data-answer="(\w)"/.exec(html)[1], 'b');
}
function answers(page, right) {
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(right).sort(), 'the tasks of the page');
    for (const [id, value] of Object.entries(right)) { const o = page.tasks[id]; near(o.expected, value, id, Math.abs(value) * 0.002); assert(o.solution.replace(/,(?=\d{3})/g, '').includes(String(o.expected)), id + ': the solution does not name the answer'); all.answers++; }
}

// ---------------------------------------------------------------- 11-18, the fault tree
/* The oven gets too hot: in the design as built and with one sensor, this is asked of the oven above. */
const tooHot = {
    built: set => set.includes('w') || story(set.filter(k => k !== 'w'), false) === 'fire',
    one: set => set.includes('w') || story(set.filter(k => k !== 'w'), true) === 'fire',
    // The heater between the switches: a stray wire has the same effect as a welded switch.
    split: set => story([...new Set(set.map(k => ({ w1: 'k1', w2: 'k2' })[k] || k))], false) === 'fire'
};
const EVENTS = { built: ['s1', 'k1', 's2', 'out', 'k2', 'w'], one: ['s1', 'k1', 'out', 'k2', 'w'], split: ['s1', 'k1', 'w1', 's2', 'out', 'k2', 'w2'] };
const smallest = Object.fromEntries(Object.entries(EVENTS).map(([name, keys]) => { const bad = subsets(keys).filter(set => tooHot[name](set)); return [name, bad.filter(set => set.every(key => !tooHot[name](set.filter(k => k !== key))))]; }));

function check18(html) {
    const page = open(html), text = plain(html), KEYS = EVENTS.built;
    // Every set of broken parts, once in every order that matters for the counter: the counter only grows.
    let found = 0; const seen = new Set();
    for (const set of subsets(KEYS)) {
        for (const key of KEYS) if ((page.host('tree-' + key).getAttribute('aria-pressed') === 'true') !== set.includes(key)) { page.click('tree-' + key); const now = KEYS.filter(k => page.host('tree-' + k).getAttribute('aria-pressed') === 'true'), i = smallest.built.findIndex(s => s.length === now.length && s.every(k => now.includes(k))); if (i >= 0) seen.add(i); }
        found = seen.size; const svg = page.picture('tree-view'), said = page.said('tree-result'), hot = tooHot.built(set), where = 'tree with ' + (set.join('+') || 'nothing'), lit = name => marked(svg, 'on-' + name, '(?:rect|path)').length === 1;
        const sides = [['s1', 'k1'], ['s2', 'out', 'k2']].map(side => side.some(k => set.includes(k)));
        assert.equal(lit('top'), hot, where + ': the top box'); assert.equal(lit('gate-top'), hot, where + ': the top gate'); assert.deepEqual([lit('side-0'), lit('side-1'), lit('gate-0'), lit('gate-1')], [...sides, ...sides], where + ': the sides'); assert.equal(lit('both'), sides[0] && sides[1], where + ': both'); assert.equal(lit('gate-both'), sides[0] && sides[1], where + ': the AND gate');
        for (const key of KEYS) assert.equal(lit(key), set.includes(key), where + ': the box of ' + key);
        const least = smallest.built.some(s => s.length === set.length && s.every(k => set.includes(k)));
        const want = !set.length ? /^Nothing is broken\. The oven stays below 120 °C\./ : !hot ? /The AND gate needs a fault on the other side too, so the oven stays below 120 °C\./ : !least ? /The oven gets too hot, but fewer faults would do\./ : set.length === 1 ? /The oven gets too hot\. This fault is enough by itself\./ : /The oven gets too hot\. You cannot leave out either fault\./;
        assert(want.test(said), `${where}: ${said}`); assert(said.endsWith(` You have found ${found === 7 ? 'all 7' : found + ' of 7'} combinations.`), `${where}, ${found} found: ${said}`); tidy(svg, where); all.trees++;
    }
    assert.equal(smallest.built.length, 7); assert.deepEqual(smallest.built.filter(s => s.length === 1), [['w']]); assert.equal(found, 7); has(text, 'There are seven.'); has(text, 'The stray wire is enough by itself. The other six are pairs'); page.click('tree-reset'); has(page.said('tree-result'), 'found 0 of 7');

    // The numbers, for each design and each choice of better parts.
    const P = { s1: 0.02, k1: 0.01, s2: 0.02, out: 0.01, k2: 0.01, w: 0.003, w1: 0.003, w2: 0.003 }, PARTS = ['s1', 'k1', 's2', 'out', 'k2', 'w'], result = {};
    const NAMES = { s1: 'sensor 1', k1: 'K1', s2: 'sensor 2', out: 'the output of the limiter', k2: 'K2', w: 'the stray wire', w1: 'a stray wire around K1', w2: 'a stray wire around K2' }, DESIGN = { built: '', one: 'one sensor for both', split: 'the heater between K1 and K2' };
    for (const design of ['built', 'one', 'split']) for (const better of subsets(PARTS)) {
        if (design === 'one' && better.includes('s2')) continue;
        page.click('odds-reset'); page.click('odds-' + design); for (const key of better) page.click('odds-' + key);
        const p = key => P[key] / (better.includes(key[0] === 'w' ? 'w' : key) ? 10 : 1), chance = set => set.reduce((v, k) => v * p(k), 1), sets = smallest[design], sum = list => list.reduce((v, s) => v + chance(s), 0), total = sum(sets), where = `${design}, better: ${better.join('+') || 'nothing'}`;
        // The exact result, from every state of all parts. The sum is a little too large, never too small.
        const exact = subsets(EVENTS[design]).filter(tooHot[design]).reduce((v, set) => v + EVENTS[design].reduce((q, k) => q * (set.includes(k) ? p(k) : 1 - p(k)), 1), 0);
        assert(total >= exact && total < exact * 1.04, `${where}: the sum ${total} is far from the exact ${exact}`);
        const said = page.said('odds-result'), m = /^(.*), about ([\d.]+) of 1,000 ovens get too hot in a year\.(?: As built, it was ([\d.]+)\.)? (?:The most likely cause is (.*)|The yellow boxes are the same sensor\. It takes out both sides at once, so you may not multiply here)\.$/.exec(said); assert(m, said); assert.equal(m[2], three(1000 * total), where);
        const changed = design !== 'built' || better.length > 0; assert.equal(m[1], !changed ? 'As built' : !better.length ? 'With ' + DESIGN[design] : (better.length === 1 ? 'With the better part' : 'With the better parts') + (DESIGN[design] && ' and ' + DESIGN[design]), where + ': the start of the sentence'); assert.equal(m[3], changed ? three(1000 * (0.03 * 0.04 + 0.003)) : undefined, where + ': the oven as built');
        const top = Math.max(...sets.map(chance)), causes = sets.filter(s => chance(s) > top * 0.999999).map(s => s.length === 1 ? NAMES[s[0]] + ' alone' : NAMES[s[0]] + ' together with ' + NAMES[s[1]]); assert(design === 'one' ? !m[4] : causes.includes(m[4]), `${where}: ${m[4]}, not ${causes.join(' or ')}`);
        // The numbers in the boxes stand in the last line of each box.
        const svg = page.picture('odds-view'), boxes = [...svg.matchAll(/<rect\b[^>]*data-mark="off-([\w-]+)"[^>]*>/g)].map(b => { const v = k => Number(attr(b[0], k)), inside = allWords(svg).filter(t => t.x > v('x') && t.x < v('x') + v('width') && t.y > v('y') && t.y < v('y') + v('height')); return [b[1], inside[inside.length - 1].words]; });
        const both = sets.filter(s => !(s.length === 1 && s[0] === 'w')), side = i => EVENTS[design].filter(k => k !== 'w' && (i ? /2|out/ : /1/).test(k)).concat(design === 'one' && i ? ['s1'] : []);
        for (const [name, number] of boxes) assert.equal(number, three(name === 'top' ? total : name === 'both' ? sum(both) : name === 'side-0' ? sum(side(0).map(k => [k])) : name === 'side-1' ? sum(side(1).map(k => [k])) : p(name)), `${where}: the box ${name}`);
        assert.equal(boxes.length, { built: 10, one: 10, split: 10 }[design], where + ': boxes');
        // Yellow is the sensor that is on both sides, and nothing else.
        assert.deepEqual([...svg.matchAll(/<rect\b[^>]*stroke="#fbbf24"[^>]*>/g)].map(b => attr(b[0], 'data-mark')), design === 'one' ? ['off-s1', 'off-s1'] : [], where + ': the yellow boxes');
        // The chart: a step of ten has the same width everywhere.
        const chart = page.picture('odds-chart'), ticks = allWords(chart).filter(w => /^[\d.]+$/.test(w.words)); assert.deepEqual(ticks.map(t => t.words), ['0.01', '0.1', '1', '10', '100']); const L = scale([ticks[0].x, -2], [ticks[4].x, 2]);
        [sets.filter(s => s.length === 1), sets.filter(s => s.length === 2), sets].forEach((list, i) => { const v = 1000 * sum(list); if (!v) { assert.deepEqual(words(chart, 'none-' + i), ['none'], where); return; } near(10 ** L(Number(attr(one(chart, 'now-' + i, 'circle'), 'cx'))) / v, 1, `${where}: the dot of row ${i + 1}`, 0.002); });
        [3, 1.2, 4.2].forEach((v, i) => near(10 ** L(Number(attr(one(chart, 'start-' + i, 'circle'), 'cx'))) / v, 1, `${where}: the circle of row ${i + 1}`, 0.002)); if (better.length < 2) { tidy(svg, where); tidy(chart, where); }
        result[design + ':' + better.join('+')] = { total, exact }; all.sums++;
    }
    const thousand = key => three(1000 * result[key].total);
    has(text, `brings ${thousand('built:')} down to ${thousand('built:w')}. The next best part is sensor 1, and it only gets the number down to ${thousand('built:s1')}.`); for (const key of ['k1', 's2', 'out', 'k2']) assert(result['built:' + key].total > result['built:s1'].total, key + ' is better than sensor 1');
    has(text, `no part has to be better, and the number is ${thousand('split:')}. One sensor for both is the worst design, with ${thousand('one:')}.`); has(text, `The exact result for the oven as built is ${result['built:'].exact.toFixed(5)} instead of 0.0042.`); has(text, `Your fault tree says that ${thousand('split:')} of 1,000 ovens`);
    // The numbers of the parts stand before the first formula. A year in small steps shows how many ovens lose the limiter first, and the tree gives more.
    has(text, 'The probability is 0.02 for a stuck sensor and 0.003 for the stray wire. A welded K1, a welded K2 and a limiter whose output stays on have 0.01 each.'); assert.deepEqual([P.s1, P.s2, P.k1, P.k2, P.out, P.w], [0.02, 0.02, 0.01, 0.01, 0.01, 0.003]);
    { const a = -Math.log(1 - 0.03), b = -Math.log(1 - 0.04), n = 20000; let first = 0; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; first += (1 - Math.exp(-b * t)) * a * Math.exp(-a * t) / n; } near(first, 0.0006, 'the limiter fails first', 0.00002); assert(first + 0.003 < result['built:'].total); has(text, 'So the tree gives about 4.2 of 1,000 ovens in a year. This is an upper estimate. It also counts the ovens in which the controller fails before the limiter. In such ovens, the limiter stops the heater'); }
    // A common cause for 1 of 10 failures of the controller would turn the first answer around, so the question rules it out.
    { const both = c => c * 0.03 + (0.03 - c * 0.03) * (0.04 - c * 0.03); assert(both(0) < 0.003 && both(0.1) > 0.003); near(0.1 * 0.03, P.w, 'as much as the stray wire', 1e-12); has(text, 'The two have no common cause.'); has(text, 'That gives 0.1 × 0.03 = 0.003, as much as the stray wire.'); }
    near(0.01 + 2 * 0.01 ** 2, 0.0102, 'five parts', 1e-12); near(0.01 + 0.01 ** 2 + 0.01 * 0.001, 0.01011, 'a better part E', 1e-12); has(text, 'the total would fall from 0.0102 to only 0.01011.');
    near(0.02 + 0.01 * (0.01 + 0.01), 0.0202, 'one sensor'); assert.equal(Math.round(0.0202 / 0.0012), 17); has(text, 'This is about 17 times as much as 0.0012.'); has(html, '0.02 + 0.01 \\times (0.01 + 0.01) = 0.0202'); has(html, '0.03 \\times 0.04 = 0.0012'); has(html, '0.0012 + 0.003 = 0.0042');
    // The two circuits. Both switches are open. The stray wire touches the other wire at an unwanted contact. Without the contact, nothing leads around a switch.
    const pair = page.circuits.filter(c => c.parts.some(p => p.key === 'stray_contact')); assert.equal(pair.length, 2, 'two drawings with an unwanted contact'); has(text, 'The flash marks the place where the two wires touch.');
    pair.forEach((spec, i) => {
        const w = wiring(spec), gap = n => [w.pin('switch_spst', n, 'a'), w.pin('switch_spst', n, 'b')], touch = spec.parts.filter(p => p.key === 'stray_contact'), clean = wiring({ ...spec, parts: spec.parts.filter(p => p.key !== 'stray_contact') }), cleanGap = n => [clean.pin('switch_spst', n, 'a'), clean.pin('switch_spst', n, 'b')];
        assert.equal(w.heats([]), i === 0, `the circuit ${i + 1} with both switches open`); assert.equal(clean.heats([]), false); assert.equal(clean.heats([cleanGap(0), cleanGap(1)]), true); assert.equal(clean.heats([cleanGap(0)]), false); assert.equal(clean.heats([cleanGap(1)]), false);
        if (i) { assert.equal(w.heats([gap(1)]), true, 'K2 alone holds the heater off'); assert.equal((spec.arrows || []).length, 0); } else { assert.equal(spec.arrows.length, 3); assert.deepEqual(spec.arrows.map(a => [a.dir, a.y === touch[0].y ? Math.sign(a.x - touch[0].x) : 'heater']), [['E', -1], ['E', 1], ['E', 'heater']], 'the arrows before and after the unwanted contact'); }
        assert.deepEqual(touch.map(p => p.label), ['stray wire'], 'the name of the unwanted contact');
    });
    // The list of faults. "Enough" and "shows" follow from the oven.
    const rows = [...html.matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([^<]*)</g)].map(c => c[1])), ROW = { 'Sensor 1 stuck at 20 °C': 's1', 'Sensor 2 stuck at 20 °C': 's2', 'Wire to coil K2 touches the 24 V supply': 'out', 'Wire to coil K2 broken': 'wire', 'Stray wire around K1 and K2': 'w', 'Sensor 1 stuck at 200 °C': 'high' };
    assert.equal(rows.length, 6); has(text, 'Here are six rows for the oven as built:'); has(text, 'the box “limiter stays on” also covers the wire that touches 24 V'); for (const [name, does, shows, enough] of rows) { const key = ROW[name]; assert(key, name); const kind = key === 'w' ? 'fire' : key === 'high' ? 'cold' : story([key], false); assert.equal(enough, kind === 'fire' ? 'Yes' : 'No', name); assert.equal(shows, kind === 'hidden' ? 'No' : kind === 'fire' ? 'Yes, too late' : 'Yes', name); assert.equal(does, { fire: 'Keeps heating', stopped: 'Heats until the limiter opens K2', hidden: 'Works as before', cold: key === 'high' ? 'Stays cold' : 'Goes cold' }[kind], name); }
    // The question at the start and the alarms.
    has(text, 'That happens in 0.03 × 0.04 = 0.0012 of the ovens, or 1.2 of 1,000.'); assert(1.2 / 3 < 0.5); const silent = 1 - 0.95 * 0.99; near(silent, 0.0595, 'one alarm, exact', 1e-9); has(page.tasks['study-11-18-p1'].solution, 'The exact value is 0.0595.');
    answers(page, { 'study-11-18-p1': 0.05 + 0.01, 'study-11-18-p2': 0.06 ** 2, 'study-11-18-p3': 0.05 + 0.01 ** 2 }); near(0.0501 / 0.0036, 14, 'about 14 times', 0.1);
    assert.equal(/data-kind="choose" data-answer="(\w)"/.exec(html)[1], 'a'); assert.equal(/data-kind="predict" data-answer="(\w)"/.exec(html)[1], 'b');
}

// ---------------------------------------------------------------- 11-19, the test interval
/* The oven in steps of a thousandth of a minute, with no fault. It starts at 60 °C with K1 open. */
const STEPS = (() => { const list = []; let T = 60, on = false; for (let i = 0; i <= 36000; i++) { list.push({ T, on }); T += ((on ? OVEN.hot : OVEN.room) - T) / OVEN.tau / 1000; if (T >= OVEN.high) on = false; if (T <= OVEN.low) on = true; } return list; })();
/* The mean of f from a to b, from many points. */
const average = (f, a, b, n = 4000) => { let s = 0; for (let i = 0; i < n; i++) s += f(a + (i + 0.5) * (b - a) / n); return s / n; };
/* The labels of an axis: words to a number, and the place across or up. */
const labelled = (svg, from, to) => { const list = allWords(svg), a = list.find(from), b = list.find(to); assert(a && b, 'a label of the axis is missing'); return [a, b]; };

function check19(html) {
    const page = open(html), text = plain(html);
    // Three ovens, one bad switch: every minute and every oven.
    const passed = new Set(); let found = false;
    for (const meter of [false, true]) for (let minute = 0; minute <= 36; minute++) for (const oven of ['a', 'b', 'c']) {
        page.set('hunt-t', minute); page.click(meter ? 'hunt-k2' : 'hunt-heater'); has(page.said('hunt-result'), minute === 0 && oven === 'a' && !meter ? 'You have not tested an oven yet.' : 'Choose a minute and an oven for the next test.'); assert.deepEqual(words(page.picture('hunt-circuit'), 'verdict'), ['No test yet.']); assert.deepEqual(words(page.picture('hunt-circuit'), 'is-k2'), ['?']);
        assert.deepEqual(['hunt-heater', 'hunt-k2'].map(id => page.host(id).getAttribute('aria-pressed')), [String(!meter), String(meter)]);
        /* The welded switch of oven C lets the current through while K1 is closed. The linked contact finds it at every minute, because it is closed only while the main contact is open. */
        page.click('hunt-' + oven); const s = STEPS[1000 * minute], where = `oven ${oven}, minute ${minute}${meter ? ', meter' : ''}`, welded = oven === 'c', heats = s.on && welded, fails = meter ? welded : heats, svg = page.picture('hunt-circuit'), said = page.said('hunt-result'), spec = page.circuits[page.circuits.length - 1], w = wiring(spec); if (fails) found = true; else passed.add(oven);
        assert(said.startsWith(`Oven ${oven.toUpperCase()}, minute ${minute}. ${meter ? welded ? 'The linked contact is open, so K2 is still closed.' : 'The linked contact is closed, so K2 is open.' : heats ? 'The heater stays on, although sensor 2 is hot.' : s.on ? 'K1 is closed, and the heater is off.' : 'The heater is off.'} This oven ${fails ? 'fails' : 'passes'}.`), `${where}: ${said}`); assert.equal(/What is wrong with this test\?$/.test(said), !meter && !s.on && passed.size === 3 && !found, where + ': the hint'); assert.deepEqual(words(svg, 'is-k2'), [meter ? welded ? 'closed' : 'open' : '?'], where + ': the box of K2');
        assert.deepEqual(words(svg, 'verdict'), [`Oven ${oven.toUpperCase()} ${fails ? 'fails' : 'passes'}.`], where); assert.deepEqual([words(svg, 'is-k1')[0], words(svg, 'is-heater')[0]], [s.on ? 'closed' : 'open', heats ? 'on' : 'off'], where + ': the words in the drawing');
        assert.equal(words(svg, 'reads-2')[0], 'reads 95 °C', where); near(Number(/\d+/.exec(words(svg, 'reads-1')[0])[0]), s.T, where + ': sensor 1', 0.6); assert.equal(marked(svg, 'flow-heater', 'g').length, heats ? 2 : 0, where + ': arrows at the heater');
        // The drawn circuit: K1 leads to the closed box of K2, and the box leads to the heater.
        const relay = spec.parts.find(p => p.key === 'relay'), box = spec.blocks.find(b => b.label === 'K2'), ends = dy => spec.wires.flatMap(l => [l[0], l[l.length - 1]]).some(p => p[0] === box.x && p[1] === box.y + dy * box.h / 2); assert.equal(relay.pressed, s.on, where + ': K1 in the drawing'); assert.deepEqual(drawnShut(svg, 'relay'), [s.on], where + ': the drawn arm of K1'); assert(ends(-1) && ends(1), 'a wire misses the box of K2');
        assert(w.edge('controller', 1).includes(w.pin('relay', 0, 'coil1')) && w.grounds.has(w.pin('relay', 0, 'coil2')), 'the coil of K1'); assert(w.edge('limiter', -1).includes(w.pin('thermistor', 1, 'a')) && w.edge('limiter', 1).includes(w.edge('K2', -1)[0]), 'the limiter');
        // The linked contact has two wires of its own. They lead to the meter and to nothing else.
        const ohm = ['a', 'b'].map(pin => w.pin('meter', 0, pin)), used = [...w.pins].filter(([name]) => !name.startsWith(spec.parts.findIndex(p => p.key === 'meter') + '.')).filter(([name]) => !spec.parts[+name.split('.')[0]].key.startsWith('switch')).map(([, net]) => net);
        assert.notEqual(ohm[0], ohm[1]); for (const net of ohm) assert(typeof net === 'number' && !used.includes(net) && !w.edge('K2', -1).includes(net) && !w.edge('limiter', 1).includes(net), where + ': the meter is wired to the oven'); assert.equal(spec.parts.find(p => p.key === 'meter').letter, 'Ω');
        const small = spec.parts.filter(p => p.key === 'switch_spst'); assert.equal(small.length, +meter, where + ': the linked contact'); if (meter) { assert.equal(small[0].pressed, !welded, where + ': the linked contact shows the wrong state'); assert.deepEqual(drawnShut(svg, 'switch_spst'), [!welded], where + ': the drawn arm of the linked contact'); assert.deepEqual(['a', 'b'].map(pin => w.pin('switch_spst', 0, pin)), ohm, where + ': the meter misses the linked contact'); } else assert(spec.blocks.some(b => b.label === '?'), where + ': the linked contact gives its state away');
        assert.deepEqual(words(svg, 'is-linked'), meter ? [welded ? 'open' : 'closed'] : [], where + ': the words at the linked contact'); assert.deepEqual(words(svg, 'name-linked'), ['linked contact']); { const end = Number(attr(one(svg, 'rod', 'line'), 'x2')); assert(!meter || Math.abs(end - (welded ? 223.5 : 217)) <= 2, where + ': the rod misses the contact'); }
        if (oven !== 'b') { tidy(svg, where); all.circuits++; }
        const chart = page.picture('hunt-chart'), [x0, x1] = labelled(chart, t => t.words === '0' && t.y > 170, t => t.words === '36'), [y0, y1] = labelled(chart, t => t.words === '50', t => t.words === '70'), X = scale([x0.x, 0], [x1.x, 36]), Y = scale([y0.y - 4.5, 50], [y1.y - 4.5, 70]), dot = one(chart, 'now', 'circle');
        near(X(Number(attr(dot, 'cx'))), minute, where + ': the dot', 0.02); near(Y(Number(attr(dot, 'cy'))), s.T, where + ': the dot', 0.06);
        if (minute === 0 && oven === 'a' && !meter) { tidy(chart, where); for (const [x, y] of pathPoints(one(chart, 'oven', 'path'))) near(Y(y), STEPS[Math.round(1000 * X(x))].T, 'the curve of the oven at minute ' + X(x).toFixed(2), 0.06); const bands = marked(chart, 'closed', 'rect').map(r => [X(Number(attr(r, 'x'))), X(Number(attr(r, 'x')) + Number(attr(r, 'width')))]); for (let i = 0; i < 360; i++) assert.equal(bands.some(([a, b]) => i / 10 > a && i / 10 < b), STEPS[100 * i].on, 'the bands of K1 at minute ' + i / 10); all.points += 360; }
    }
    page.click('hunt-reset'); for (const oven of ['a', 'b', 'c']) page.click('hunt-' + oven); has(page.said('hunt-result'), 'Now all three have passed, but one K2 is welded.'); assert(STEPS[19000].on); has(text, 'The heater shows it only while K1 is closed, for example at minute 19.'); assert.equal(page.host('hunt-heater').getAttribute('aria-pressed'), 'true');
    { const on = STEPS.slice(7850, 7850 + 12551).filter(s => s.on).length / 12551; near(on, 0.2, 'the share of the time with K1 closed', 0.005); has(text, 'K1 is closed for only about one fifth of the time, so a look at the heater misses a welded K2 in about four of five cases.'); let long = 0, run = 0; for (const s of STEPS) { run = s.on ? run + 1 : 0; long = Math.max(long, run); } near(long / 1000, 2.5, 'the longest time with K1 closed', 0.01); has(text, 'Even with a welded K2, the heater goes off after 2.5 minutes at the latest, because the controller opens K1.'); near(40 * Math.log((220 - 55) / (220 - 65)), 2.5, 'the way from 55 to 65 °C with the heater on', 0.01); }
    has(text, 'is closed only while the main contact is open.'); has(text, 'It is oven C. The linked contact shows this at every minute.'); assert(/id="hunt-k2"[^>]*>Measure the linked contact</.test(html), 'the button does not name the linked contact');

    // From test to test. The chance is worked out day by day, or by a formula where the page adds up.
    const chance = (t, T, rate, finds) => 1 - Math.exp(-rate * (finds * (t - T * Math.floor(t / T + 1e-12)) + (1 - finds) * t));
    function mean(T, rate, finds) {
        if (finds === 1) return average(t => 1 - Math.exp(-rate * t), 0, T);
        let alive = 0; for (let from = 0; from < 12 - 1e-9; from += T) { const long = Math.min(T, 12 - from); alive += Math.exp(-rate * (1 - finds) * from) * (1 - Math.exp(-rate * long)) / rate; } return 1 - alive / 12;
    }
    const sawAxes = svg => { const [x0, x1] = labelled(svg, t => t.words === '0' && t.y > 205, t => t.words === '12'), [y0, y1] = labelled(svg, t => t.words === '0' && t.x < 42, t => t.words === '0.25'); return [scale([x0.x, 0], [x1.x, 12]), scale([y0.y - 4.5, 0], [y1.y - 4.5, 0.25])]; };
    for (let T = 0.5; T <= 4; T += 0.5) for (const rate of [0.01, 0.02, 0.03, 0.04, 0.05]) for (const bad of [false, true]) {
        page.set('saw-t', T); page.set('saw-l', rate); page.check('saw-bad', bad); const finds = bad ? 0.9 : 1, where = `every ${T} years, ${rate} per year${bad ? ', 9 of 10 found' : ''}`, said = page.said('saw-result'), svg = page.picture('saw-chart'), [X, Y] = sawAxes(svg), avg = mean(T, rate, finds);
        const m = /^The (?:highest )?peak is ([\d.]+), and the average (?:over 12 years )?is ([\d.]+)\. In a year, about ([\d.]+) of 1,000 ovens get too hot\.$/.exec(said); assert(m, said); let top = 0; for (let t = 0.0005; t < 12; t += 0.0005) top = Math.max(top, chance(t - 1e-7, T, rate, finds)); assert(Math.abs(Number(m[1]) / top - 1) < 0.006, `${where}: peak ${m[1]}, not ${top}`); assert(Math.abs(Number(m[2]) / avg - 1) < 0.006, `${where}: average ${m[2]}, not ${avg}`); assert(Math.abs(Number(m[3]) / (30 * avg) - 1) < 0.006, `${where}: ovens ${m[3]}`);
        near(Y(Number(attr(one(svg, 'mean', 'line'), 'y1'))), avg, where + ': the line of the average', 0.0005); const points = pathPoints(one(svg, 'teeth', 'path')).map(([x, y]) => [X(x), Y(y)]); assert(points.length >= 9 * Math.floor(12 / T));
        points.forEach(([t, p], i) => { assert(p <= 0.25 && p >= -1e-9, where + ': the curve leaves its axes'); const before = chance(Math.max(0, t - 1e-3), T, rate, finds), after = chance(t + 1e-3, T, rate, finds); assert(Math.min(Math.abs(p - before), Math.abs(p - after)) < 0.0006, `${where}: the curve at year ${t.toFixed(2)} is ${p.toFixed(4)}`); all.points++; });
        for (const [x, y] of pathPoints(one(svg, 'start', 'path'))) { const t = X(x); assert(Math.min(...[-1e-3, 1e-3].map(d => Math.abs(Y(y) - chance(Math.max(0, t + d), 1, 0.04, 1)))) < 0.0006, where + ': the curve of the start'); } tidy(svg, where); all.sums++;
    }
    page.click('saw-reset'); const [year, two] = [mean(1, 0.04, 1), mean(2, 0.04, 1)]; near(two / year, 2, 'twice the interval', 0.03); has(text, `The average doubles, from ${three(year)} to ${three(two)}, and so does the number`); has(text, 'With the box checked, each peak is higher than the last.'); for (let k = 1; k < 12; k++) assert(chance(k + 1 - 1e-6, 1, 0.04, 0.9) > chance(k - 1e-6, 1, 0.04, 0.9) && Math.abs(chance(k + 1 - 1e-6, 1, 0.04, 1) - chance(k - 1e-6, 1, 0.04, 1)) < 1e-6); assert(chance(1 - 1e-6, 1, 0.04, 1) > 0.039 && chance(1 - 1e-6, 1, 0.04, 1) < 0.04); has(text, 'After a year it reaches its peak, almost 0.04.'); near(0.03 * 0.02, 0.0006, 'ovens', 1e-12); has(html, '0.03 \\times 0.02 = 0.0006'); near(0.0012 / 0.0006, 2, 'half', 1e-9);
    has(text, `it says 0.1, and the exact average is ${three(mean(4, 0.05, 1))}.`); near(0.05 * 4 / 2, 0.1, 'the formula at 0.2');

    // One limiter or two: the averages of λt, of its square and of the common part over one interval.
    const lone = T => average(t => 0.04 * t, 0, T), pairOf = (T, b) => average(t => ((1 - b) * 0.04 * t) ** 2 + b * 0.04 * t, 0, T, 20000);
    for (let T = 0.5; T <= 2.5; T += 0.5) for (let b = 0; b <= 20; b++) {
        page.set('pair-t', T); page.set('pair-b', b); const where = `two limiters, ${b}%, every ${T} years`, v = pairOf(T, b / 100), m = /^One limiter: ([\d.]+)\. Two limiters: ([\d.]+), which is ([\d.]+) times better\. Of this, ([\d.]+) comes from common causes\.$/.exec(page.said('pair-result')), svg = page.picture('pair-chart'); assert(m, page.said('pair-result'));
        [[m[1], lone(T)], [m[2], v], [m[3], lone(T) / v], [m[4], b / 100 * lone(T)]].forEach(([a, c], i) => assert(Math.abs(Number(a) - c) <= Math.abs(c) * 0.006, `${where}: number ${i + 1} is ${a}, not ${c}`));
        const [x0, x1] = labelled(svg, t => t.words === '0' && t.y > 215, t => t.words === '2.5'), [y0, y1] = labelled(svg, t => t.words === '0.0001', t => t.words === '0.1'), X = scale([x0.x, 0], [x1.x, 2.5]), L = scale([y0.y - 4.5, -4], [y1.y - 4.5, -1]);
        for (const [name, f] of [['one', lone], ['apart', t => pairOf(t, 0)], ['both', t => pairOf(t, b / 100)]]) { const dot = one(svg, 'dot-' + name, 'circle'); near(X(Number(attr(dot, 'cx'))), T, where + ': the dot ' + name, 0.01); near(10 ** L(Number(attr(dot, 'cy'))) / f(T), 1, where + ': the dot ' + name, 0.01); if (T === 1 && b % 5 === 0) for (const [x, y] of pathPoints(one(svg, name, 'path')).filter((_, i) => i % 10 === 0)) { near(10 ** L(y) / f(X(x)), 1, `${where}: the line ${name} at ${X(x).toFixed(2)} years`, 0.02); all.points++; } }
        if (b % 5 === 0) tidy(svg, where); all.sums++;
    }
    has(text, 'more than 37 times better than one limiter'); assert(lone(1) / pairOf(1, 0) > 37 && lone(1) / pairOf(1, 0) < 38); const most = Array.from({ length: 21 }, (_, b) => b).filter(b => lone(1) / pairOf(1, b / 100) >= 20).pop(); has(text, `It has to be ${most}% or less. At ${most + 1}%, two limiters are only ${three(lone(1) / pairOf(1, (most + 1) / 100))} times better.`);
    has(html, `\\frac{0.04^2}{3} \\approx ${three(pairOf(1, 0))}`); has(text, `(0.9 × 0.04)² / 3 = ${three(average(t => (0.036 * t) ** 2, 0, 1))}`); has(text, 'the second part is 0.1 × 0.04 / 2 = 0.002. Together, this is 0.00243.'); assert(0.1 * lone(1) > 0.5 * pairOf(1, 0.1));
    // Why not 0.02 squared: the mean of a square is larger than the square of the mean. And how far off the formula is, from the state of both limiters without any short cut.
    near(lone(1) ** 2, 0.0004, 'the square of the mean', 1e-9); assert(pairOf(1, 0) > lone(1) ** 2); has(text, 'This is more than 0.02 × 0.02 = 0.0004.');
    { const over = b => { const f = (0.1 * (1 - b)) ** 2 / 3 + b * 0.1 / 2, exact = average(x => 1 - Math.exp(-b * x) * (1 - (1 - Math.exp(-(1 - b) * x)) ** 2), 0, 0.1); return 100 * (f / exact - 1); }; has(text, `At 0.1 it is about ${Math.round(over(0.1))}% too high with a share of 10%, and about ${Math.round(over(0))}% too high without common causes.`); assert(over(0.1) > 2.5 && over(0.1) < 3.5 && over(0) > 7.5 && over(0) < 8.5); }
    // Answers that are right have to pass, and the usual mistake must not.
    { const passes = (id, v) => { const o = page.tasks[id]; assert.equal(o.tolerance, 0.02, id + ': the tolerance'); return Math.abs(v / o.expected - 1) <= o.tolerance; }; assert(passes('study-11-19-p1', 0.0124)); assert(passes('study-11-19-p3', 0.0015)); assert(!passes('study-11-19-p3', Number((0.04 ** 2 / 3 + 0.05 * 0.04 / 2).toFixed(5)))); }
    // The question at the start: a fault on any day of the year, found at the end of it.
    near(average(day => 1 - day, 0, 1), 0.5, 'the wait'); answers(page, { 'study-11-19-p1': average(t => 0.05 * t, 0, 0.5), 'study-11-19-p2': 12 * 2 * 0.01 / 0.04, 'study-11-19-p3': Number(average(t => (0.95 * 0.02 * t) ** 2 + 0.05 * 0.02 * t, 0, 2).toFixed(5)) });
    { const own = average(t => (0.95 * 0.02 * t) ** 2, 0, 2); assert.equal(three(own), '0.000481'); near(0.001 / own, 2, 'the common part', 0.1); }
    assert.equal(/data-kind="choose" data-answer="(\w)"/.exec(html)[1], 'b'); assert.equal(/data-kind="predict" data-answer="(\w)"/.exec(html)[1], 'b');
}

// ---------------------------------------------------------------- 11-20, early, by chance or from wear
/* The share that has failed, added up from the failure rate γ/α·(t/α)^(γ−1). The steps get finer toward zero, because the rate can be endless there. */
function gone(t, shape, life) { if (!t) return 0; const n = 4000; let sum = 0; for (let i = 0; i < n; i++) { const a = t * (i / n) ** 6, b = t * ((i + 1) / n) ** 6, m = (a + b) / 2; sum += (b - a) * shape / life * (m / life) ** (shape - 1); } return 1 - Math.exp(-sum); }
/* The height at which failure i of n stands: half of all tests have a smaller share there. */
function middle(i, n) { const below = p => { let s = 0; for (let k = i; k <= n; k++) { let c = 1; for (let j = 0; j < k; j++) c = c * (n - j) / (j + 1); s += c * p ** k * (1 - p) ** (n - k); } return s; }; let a = 0, b = 1; for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (below(m) < 0.5) a = m; else b = m; } return (a + b) / 2; }
/* The line y = shape · x + c with the smallest squares, from the two normal equations. */
function bestLine(points) { let n = 0, x = 0, y = 0, xx = 0, xy = 0; for (const [a, b] of points) { n++; x += a; y += b; xx += a * a; xy += a * b; } const det = n * xx - x * x, k = (n * xy - x * y) / det, c = (y * xx - x * xy) / det; return { k, life: Math.exp(-c / k) }; }
const up = F => Math.log(-Math.log(1 - F));

function check20(html) {
    const page = open(html), text = plain(html), SHAPES = [0.5, 1, 1.5, 2, 2.5, 3], next = (t, k) => 1 - (1 - gone(t + 1, k, 10)) / (1 - gone(t, k, 10)), pc = v => (100 * v).toFixed(1) + '%';
    for (const k of SHAPES) for (let t = 0; t <= 12; t++) {
        page.set('fans-k', k); page.set('fans-t', t); const where = `shape ${k}, year ${t}`, svg = page.picture('fans-view'), said = page.said('fans-result'), dead = 100 * gone(t, k, 10);
        const crosses = marked(svg, 'failed', 'g').length, circles = marked(svg, 'works', 'circle').length; assert.equal(crosses + circles, 100, where + ': the fans'); near(crosses, dead, where + ': the crosses', 0.51);
        const m = t ? /^After (\d+) years?, (\d+) of 100 fans (?:has|have) failed\. For a fan that still works, the chance of failing within the next year is ([\d.]+)%\. For a new fan, it is ([\d.]+)%( too)?\.$/.exec(said) : /^All 100 fans are new\. For each of them, the chance of failing within the first year is (([\d.]+))%\.$/.exec(said); assert(m, said);
        if (t) { assert.deepEqual([Number(m[1]), Number(m[2])], [t, crosses], where); near(Number(m[3]), 100 * next(t, k), where + ': the used fan', 0.06); near(Number(m[4]), 100 * next(0, k), where + ': the new fan', 0.06); assert.equal(Boolean(m[5]), m[3] === m[4], where); } else near(Number(m[1]), 100 * next(0, k), where, 0.06);
        const [x0, x1] = labelled(svg, w => w.words === '0' && w.y > 275, w => w.words === '12'), [y0, y1] = labelled(svg, w => w.words === '0%', w => w.words === '40%'), X = scale([x0.x, 0], [x1.x, 12]), Y = scale([y0.y - 4.5, 0], [y1.y - 4.5, 0.4]), dot = name => { const d = one(svg, name, 'circle'); return [X(Number(attr(d, 'cx'))), Y(Number(attr(d, 'cy')))]; };
        /* Two dots with their words: the fan of this age and a new one. */
        for (const [name, age] of t ? [['fresh', 0], ['now', t]] : [['fresh', 0]]) { const [x, y] = dot(name); near(x, age, `${where}: the dot ${name}`, 0.01); near(y, next(age, k), `${where}: the dot ${name}`, 0.001); } assert.deepEqual([...words(svg, 'name-new'), ...words(svg, 'name-used')], t ? ['new', 'used'] : ['new'], where + ': the words at the dots'); assert.equal(marked(svg, 'now', 'circle').length, +(t > 0));
        for (const [name, word] of t ? [['fresh', 'name-new'], ['now', 'name-used']] : [['fresh', 'name-new']]) { const d = one(svg, name, 'circle'), w = one(svg, word, 'text'), [cx, cy, x, y] = [attr(d, 'cx'), attr(d, 'cy'), attr(w, 'x'), attr(w, 'y')].map(Number); assert(Math.max(cx - x - 31, x - cx, 0) <= 10 && Math.abs(y - 5 - cy) <= 36, `${where}: ${word} stands far from its dot`); }
        if (t === 4) for (const [name, shape] of [['next', k], ['start', 1]]) for (const [x, y] of pathPoints(one(svg, name, 'path')).filter((_, i) => i % 8 === 0)) { assert(Y(y) <= 0.4, where + ': the curve leaves its axes'); near(Y(y), next(X(x), shape), `${where}: the curve ${name} at ${X(x).toFixed(1)}`, 0.001); all.points++; }
        tidy(svg, where); all.states++;
    }
    page.click('fans-reset'); has(text, `The old fan has a ${pc(next(8, 3))} chance of failing within a year. For a new one, it is ${pc(next(0, 3))}.`); has(text, 'The failure rate counts only the parts that still work. It says how fast they fail. In the lab with shape 1, the rate is 10% per year. Only 9.5% fail in the first year, because fewer and fewer fans are left.'); assert.equal(pc(next(0, 1)), '9.5%'); page.set('fans-t', 0); page.set('fans-k', 1); has(page.said('fans-result'), 'the chance of failing within the first year is 9.5%'); page.click('fans-reset'); near(1e4 * (1 - (1 - gone(4 + 1e-4, 1, 10)) / (1 - gone(4, 1, 10))), 0.1, 'the failure rate at shape 1', 0.001); has(text, `with ${pc(next(0, 0.5))} instead of ${pc(next(8, 0.5))}`); near(next(8, 1), next(0, 1), 'shape 1', 1e-6); for (const k of SHAPES) near(gone(10, k, 10), 0.632, 'the characteristic life', 0.0005); has(text, 'At this age, 63.2% of the parts have failed');
    // The bathtub with its three changes. Here each year is a sum that somebody could write down: the area under each curve in closed form. The page adds up 200 small pieces.
    {
        const TUB = { '': [0, 0, 1], run: [1, 0, 1], swap: [0, 8, 1], cool: [0, 0, 0.5] }, OPENING = { '': 'As built', run: 'With the run before the sale', swap: 'With a new part every 8 years', cool: 'With less heat and voltage' }, asBuilt = [17, 4, 20];
        const E = (a, b) => 0.22 * 0.8 * (Math.exp(-a / 0.8) - Math.exp(-b / 0.8)), W = (a, b) => 0.2 * 12 / 7 * ((b / 12) ** 7 - (a / 12) ** 7), result = {};
        const year = (n, [aged, fresh, left]) => { const from = n - 1 + aged, old = fresh ? from % fresh : from; return Math.round(100 * (E(from, from + 1) + 0.04 * left + W(old, old + 1))); };
        const lines = {}; for (const id of ['', 'run', 'swap', 'cool', 'cool', 'run']) {
            // The last two presses: the same button again takes the change back, and another button replaces it.
            const again = lines.cool && id === 'cool'; page.click(id ? 'tub-' + id : 'tub-reset'); const now = again ? '' : id, where = 'the bathtub, ' + (now || 'as built'), svg = page.picture('tub-view'), said = page.said('tub-result');
            assert.deepEqual(['run', 'swap', 'cool'].filter(k => page.host('tub-' + k).getAttribute('aria-pressed') === 'true'), now ? [now] : [], where + ': the pressed button');
            const numbers = [1, 5, 12].map(n => year(n, TUB[now])); if (!now) assert.deepEqual(numbers, asBuilt); assert(said.startsWith(`${OPENING[now]}, 100 products have about ${numbers[0]} failures in the first year, ${numbers[1]} in year 5 and ${numbers[2]} in year 12.${now ? ` As built, the numbers were ${asBuilt[0]}, ${asBuilt[1]} and ${asBuilt[2]}. ` : ''}`), `${where}: ${said}`); if (!now) assert(said.endsWith('in year 12.')); result[now] = numbers;
            const [x0, x1] = labelled(svg, w => w.words === '0' && w.y > 175, w => w.words === '12'), [y0, y1] = labelled(svg, w => w.words === '0' && w.x < 45, w => w.words === '0.4'), X = scale([x0.x, 0], [x1.x, 12]), Y = scale([y0.y - 4.5, 0], [y1.y - 4.5, 0.4]), line = name => pathPoints(one(svg, name, 'path')).map(([x, y]) => [X(x), Y(y)]), c = Object.fromEntries(['early', 'chance', 'wear', 'sum', 'start'].map(name => [name, line(name)])); lines[now] = c;
            const [aged, fresh, left] = TUB[now]; c.sum.forEach(([t, v], i) => { const old = fresh ? Math.round(10 * (t + aged)) % (10 * fresh) / 10 : t + aged; near(c.early[i][1], 0.22 * Math.exp(-(t + aged) / 0.8), `${where}: early failures at year ${t.toFixed(1)}`, 0.0007); near(c.chance[i][1], 0.04 * left, where + ': random failures', 0.0007); near(c.wear[i][1], 0.2 * (old / 12) ** 6, `${where}: wear at year ${t.toFixed(1)}`, 0.0009); near(v, c.early[i][1] + c.chance[i][1] + c.wear[i][1], `${where}: the sum of the three curves at year ${t.toFixed(1)}`, 0.001); assert(v <= 0.4 && v > 0, where + ': the curve leaves its axes'); all.points++; });
            c.start.forEach(([, v], i) => near(v, lines[''].sum[i][1], where + ': the dashed curve is not the start', 1e-9)); tidy(svg, where); all.sums++;
        }
        // What the text says about the three changes.
        const { '': built, run, swap, cool } = result; assert(run[0] < built[0] / 2 && run[2] > built[2]); assert(swap[0] === built[0] && swap[2] < built[2] / 4); assert(cool[1] === built[1] / 2 && cool[0] > 0.8 * built[0]); has(text, `the first year has about ${run[0]} failures instead of ${built[0]}. The price is one year of life.`); assert(/most early failures happen at the factory/.test(html) && E(0, 1) > 0.7 * E(0, 40));
        const { early, chance, wear } = lines[''], cross = wear.find(([, v], i) => v > chance[i][1] + early[i][1])[0]; near(cross, 9, 'wear is the main cause', 0.3); assert(early[0][1] > chance[0][1] && chance[50][1] > 10 * (early[50][1] + wear[50][1]), 'the middle'); has(text, 'From about year 9 on, wear is the main cause.'); assert(built[0] - cool[0] <= 2 && built[0] - swap[0] === 0, 'the other two hardly help'); has(text, 'The other two changes hardly help in the first months.'); page.click('tub-reset');
    }
    // Ten parts on a Weibull plot.
    const NAMES = { fans: 'Fans', boards: 'Boards', switches: 'Switches' }, best = {};
    for (const id of Object.keys(NAMES)) {
        page.click('plot-reset'); page.click('plot-' + id); const first = page.picture('plot-view'), [x0, x1] = labelled(first, w => w.words === '10', w => w.words === '1,000'), X = scale([x0.x, 1], [x1.x, 3]), [y0, y1] = labelled(first, w => w.words === '5%', w => w.words === '99%'), Y = scale([y0.y - 4.5, up(0.05)], [y1.y - 4.5, up(0.99)]);
        for (const F of [10, 20, 50, 90]) near(Y(allWords(first).find(w => w.words === F + '%').y - 4.5), up(F / 100), `the label ${F}%`, 0.03); assert.deepEqual(Object.keys(NAMES).filter(k => page.host('plot-' + k).getAttribute('aria-pressed') === 'true'), [id]);
        const dots = marked(first, 'part', 'circle').map(d => [Math.log(10) * X(Number(attr(d, 'cx'))), Y(Number(attr(d, 'cy')))]); assert.equal(dots.length, 10); dots.forEach(([, y], i) => near(1 - Math.exp(-Math.exp(y)), middle(i + 1, 10), `${id}: the height of dot ${i + 1}`, 0.004)); const fit = best[id] = bestLine(dots);
        for (let k10 = 4; k10 <= 50; k10++) for (const life of k10 % 6 === 0 ? Array.from({ length: 27 }, (_, i) => 400 + 100 * i) : [900, 1200, 2100]) {
            const k = k10 / 10, where = `${id}, shape ${k}, ${life} hours`; page.set('plot-k', k); page.set('plot-a', life); const said = page.said('plot-result'), svg = page.picture('plot-view');
            const want = k < fit.k / 1.2 ? /: the line is too flat for these dots\.$/ : k > 1.2 * fit.k ? /: the line is too steep for these dots\.$/ : life < fit.life / 1.15 ? /too far to the left\.$/ : life > 1.15 * fit.life ? /too far to the right\.$/ : /: the line fits\. The shape is about ([\d.]+), and the characteristic life is about ([\d,]+) hours\.$/; const m = want.exec(said); assert(m && said.startsWith(NAMES[id] + ':'), `${where}: ${said}`); if (m[1]) assert.deepEqual([Number(m[1]), Number(m[2].replace(',', ''))], [k, life]);
            for (const [name, a, b] of [['yours', k, life], ['start', 1, 1000]]) { const l = one(svg, name, 'line'), p = [[Number(attr(l, 'x1')), Number(attr(l, 'y1'))], [Number(attr(l, 'x2')), Number(attr(l, 'y2'))]].map(([x, y]) => [Math.log(10) * X(x), Y(y)]); near((p[1][1] - p[0][1]) / (p[1][0] - p[0][0]), a, `${where}: the slope of the line ${name}`, 0.02 * a); for (const [x, y] of p) { near(y, a * (x - Math.log(b)), `${where}: the line ${name}`, 0.06); assert(x > Math.log(10) - 0.01 && x < Math.log(10000) + 0.01 && y > up(0.03) - 0.05 && y < up(0.99) + 0.05, where + ': the line leaves the chart'); } }
            const mark = one(svg, 'life', 'circle'); near(X(Number(attr(mark, 'cx'))), Math.log10(life), where + ': the mark of the life', 0.005); near(Y(Number(attr(mark, 'cy'))), 0, where + ': the level of 63%', 0.03); if (life === 2100) tidy(svg, where); all.sums++;
        }
    }
    has(text, `Only the fans. Their shape is about ${best.fans.k.toFixed(1)} with a characteristic life of about 2,100 hours`); near(best.fans.life, 2100, 'fans', 50); near(best.boards.k, 1, 'boards', 0.05); near(best.boards.life, 1200, 'boards', 50); has(text, 'The boards have a shape of about 1 at 1,200 hours. This fits failures by chance'); has(text, 'The dashed line has shape 1. A steeper line means wear-out, and a flatter one means early failures.'); assert(allWords(page.picture('plot-view')).some(w => w.words === 'shape 1'), 'the dashed line has no name'); near(best.switches.life, 900, 'switches', 50); has(text, `The switches have a shape of about ${best.switches.k.toFixed(1)} at 900 hours`);
    has(text, `this is 0.7 / 10.4 = ${pc(0.7 / 10.4)}, and for the last one 9.7 / 10.4 = ${pc(9.7 / 10.4)}`);
    // The spread of the shape: many tests with ten, 20 and 100 parts that fail only by chance.
    if (!check20.spread) { let seed = 20261228; const random = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, many = (size, runs) => { const ys = Array.from({ length: size }, (_, i) => up((i + 0.7) / (size + 0.4))), list = []; for (let n = 0; n < runs; n++) list.push(bestLine(Array.from({ length: size }, () => Math.log(-Math.log(1 - random() * 0.9999999))).sort((a, b) => a - b).map((x, i) => [x, ys[i]])).k); list.sort((a, b) => a - b); return [list[runs / 20], list[runs * 19 / 20]]; }; check20.spread = many(10, 40000); check20.more = [many(20, 40000), many(100, 10000)]; }
    near(check20.spread[0], 0.55, 'the lower end of the spread', 0.02); near(check20.spread[1], 1.55, 'the upper end of the spread', 0.03); has(text, 'In 9 of 10 tests, the best line had a shape between about 0.55 and 1.55.'); assert(best.fans.k > 2 * check20.spread[1] && best.switches.k > check20.spread[0]);
    { const [[a, b], [c, d]] = check20.more; near(a, 0.65, '20 parts, the lower end', 0.025); near(b, 1.35, '20 parts, the upper end', 0.025); near(c, 0.8, '100 parts, the lower end', 0.025); near(d, 1.15, '100 parts, the upper end', 0.025); has(text, 'With 20 parts, the range is about 0.65 to 1.35. With 100 parts, it is still 0.8 to 1.15.'); }
    { const [low, high] = [best.boards.k / check20.spread[1], best.boards.k / check20.spread[0]]; near(low, 0.6, 'the boards, the lower end', 0.05); near(high, 1.8, 'the boards, the upper end', 0.05); has(text, 'The true shape of the boards could be anything from about 0.6 to 1.8.'); }
    // The table: the mean life is the area under the curve of the survivors.
    const rows = [...html.matchAll(/<tr><td>([\d.]+)<\/td><td>([\d.]+)<\/td><td>([\d.]+)%<\/td><td>([\d.]+)%<\/td><\/tr>/g)].map(m => m.slice(1).map(Number)); assert.deepEqual(rows.map(r => r[0]), [0.5, 1, 3]);
    for (const [k, life, before, first] of rows) { let area = 0; const n = 60000, end = 10 * 40 ** (1 / k); for (let i = 0; i < n; i++) { const a = end * (i / n) ** 3, b = end * ((i + 1) / n) ** 3; area += (b - a) * Math.exp(-(((a + b) / 20) ** k)); } near(life, area, `the mean life at shape ${k}`, 0.006); near(before, 100 * gone(area, k, 10), `before the mean at shape ${k}`, 0.06); near(first, 100 * gone(1, k, 10), `the first year at shape ${k}`, 0.06); }
    // The question at the start, the interview and the tasks.
    near(1e6 / 8760, 114, 'years', 0.2); assert.equal(Math.round(1000 * 8760 / 1e6), 9); assert.equal(Math.round(1000 * gone(8760, 1, 1e6)), 9); has(text, 'In a year, 1,000 fans run for 8,760,000 hours together.'); near(1000 / 24 / 7, 6, 'six weeks', 0.06);
    answers(page, { 'study-11-20-p1': 500 * 8760 / 200000, 'study-11-20-p2': Number((100 * gone(5, 3, 10)).toFixed(1)), 'study-11-20-p3': Number((270 / 15.4).toFixed(1)) }); near(100 * middle(3, 15), 17.5, 'the third of fifteen', 0.3);
    assert.equal(/data-kind="choose" data-answer="(\w)"/.exec(html)[1], 'c'); assert.equal(/data-kind="predict" data-answer="(\w)"/.exec(html)[1], 'b');
}

// ---------------------------------------------------------------- run, and plant mistakes
const CHECKS = { 17: check17, 18: check18, 19: check19, 20: check20 };
for (const n of LESSONS) CHECKS[n](lesson(n));
const DONE = { ...all };
let refused = 0;
function broken(n, from, to, why) {
    const html = lesson(n); assert.equal(html.split(from).length, 2, `lesson 11-${n} has ${html.split(from).length - 1} times: ${from}`);
    let message = null; try { CHECKS[n](html.replace(from, () => to)); } catch (e) { message = e.message; }
    assert(message !== null, `a planted mistake in 11-${n} was not found: ${to}`); assert(why.test(message), `11-${n}, ${to}: refused for another reason: ${message.slice(0, 300)}`); refused++;
}
broken(17, 'const TAU = 40,', 'const TAU = 44,', /temperature|curve/);
broken(17, 'WARM = 65,', 'WARM = 68,', /curve|temperature|dot/);
broken(17, 'if (second >= LIMIT) open = true;', 'open = second >= LIMIT;', /curve|contacts|is stopped|temperature/);
broken(17, 'second = one ? first : ', 'second = ', /one sensor/);
broken(17, "k2 = coil || bad('k2');", 'k2 = coil;', /k2/);
broken(17, '{ key: \'relay\', x: 235, y: 80, pressed: !!k1 }', '{ key: \'relay\', x: 235, y: 80, pressed: !!k2 }', /contacts in the drawing/);
broken(17, '[[270,100],[270,165]]', '[[270,28],[270,60]]', /heats differently/);
broken(17, '...(one ? [[[62,60],[62,165],[70,165]]]', '...(one ? [[[62,60],[62,165],[64,165]]]', /limiter/);
broken(17, "(!open || bad('out')) &&", '!open &&', /out/);
broken(17, "s2: 'sensor 2 is stuck", "s2: 'Sensor 2 is stuck", /s2 in the text/);
broken(17, ": end === null ? 'Nobody notices.'", ": end === null ? 'The oven goes cold.'", /words in the drawing/);
broken(17, "out: 'Break the limiter'", "out: 'The limiter is broken'", /names of the buttons/);
broken(17, 'CAUSE = 10;', 'CAUSE = 12;', /field of ovens/);
broken(17, '...(cut ? [[[154,165],[168,165]], [[188,165],[200,165]]]', '...(cut ? [[[154,165],[168,165]], [[168,165],[200,165]]]', /wire to coil K2/);
broken(17, 'if (s.coil) flow(', 'if (s.k2) flow(', /arrow at coil K2/);
broken(17, 'about ${Math.round(r.fire)} minutes', 'about ${Math.round(r.fire + FAULT)} minutes', /minutes/);
broken(17, 'The oven works as before, and nobody notices anything.', 'The oven works as before, and somebody notices.', /is hidden/);
broken(17, 'So there are six dangerous pairs.', 'So there are four dangerous pairs.', /six dangerous pairs/);
broken(17, '/ 5000 * (END - FAULT)', '/ 2500 * (END - FAULT)', /clock/);
broken(17, 'bar(26, 8, 12, \'broken\', \'\');', 'bar(26, 8, 20, \'broken\', \'\');', /bars of the months/);
broken(17, 'That adds 10 ovens, ten times', 'That adds 100 ovens, ten times', /adds 10 ovens/);
broken(17, 'about four fifths of the time', 'about one fifth of the time', /four fifths/);
broken(17, 'expected: 102,', 'expected: 78,', /p1/);
broken(17, 'expected: 100,', 'expected: 4,', /p2/);
broken(17, 'id="oven-result">No part is broken.', 'id="oven-result">All parts work.', /opens with another text/);
broken(18, "{ key: 'stray_contact', x: 110,", "{ key: 'switch_spst', x: 110,", /two drawings with an unwanted contact/);
broken(18, "x: 70, y: 65, label: 'stray wire'", "x: 70, y: 65, label: 'K3'", /name of the unwanted contact/);
broken(18, "{ x: 160, y: 65, dir: 'E' }", "{ x: 160, y: 65, dir: 'W' }", /arrows before and after/);
broken(18, 'const failed = (design, on) => { const sides = design.sides.map(side => side.some(', 'const failed = (design, on) => { const sides = design.sides.map(side => side.every(', /top box|sides/);
broken(18, "top: sides[0] && sides[1] || design", "top: sides[0] || sides[1] || design", /top box/);
broken(18, 'other.length < set.length && other.every(', 'other.length > set.length && other.every(', /one, better/);
broken(18, "one: { sides: [['s1', 'k1'], ['s1', 'out', 'k2']]", "one: { sides: [['s1', 'k1'], ['s2', 'out', 'k2']]", /one, better/);
broken(18, 'k2: 0.01, w: 0.003, w1', 'k2: 0.01, w: 0.002, w1', /opens with another text/);
broken(18, 'A.circle(X(v), y, 4.5,', 'A.circle(X(v * 1.1), y, 4.5,', /dot of row/);
broken(18, 'better.has(key[0] === \'w\' ? \'w\' : key) ? p / 10', 'better.has(key[0] === \'w\' ? \'w\' : key) ? p / 5', /built, better: s1/);
broken(18, '[[95,65],[115,65],[115,105]]', '[[95,65],[270,65],[270,105]]', /shorted|circuit 2/);
broken(18, '<tr><td>Wire to coil K2 touches the 24 V supply</td><td>Works as before</td><td>No</td>', '<tr><td>Wire to coil K2 touches the 24 V supply</td><td>Works as before</td><td>Yes</td>', /touches the 24 V supply/);
broken(18, 'shared(mark) ? K.warn : bare', 'bare', /yellow boxes/);
broken(18, 'As built, it was ${round(START[2])}.', 'As built, it was ${round(rows[2])}.', /the oven as built/);
broken(18, "better.size > 1 ? 's' : ''", "better.size > 2 ? 's' : ''", /the start of the sentence/);
broken(18, '0.1 × 0.03 = 0.003, as much', '0.1 × 0.03 = 0.0003, as much', /as much as the stray wire/);
broken(18, 'from 0.0102 to only 0.01011', 'from 0.0102 to only 0.0111', /0\.01011/);
broken(18, 'the number is 1.42. One', 'the number is 1.24. One', /1\.42/);
broken(18, 'result for the oven as built is 0.00417', 'result for the oven as built is 0.00414', /0\.00417/);
broken(18, 'expected: 0.0501,', 'expected: 0.0036,', /p3/);
broken(18, 'data-kind="choose" data-answer="a"', 'data-kind="choose" data-answer="b"', /'a'|"a"|a/);
broken(18, 's2: 0.02, out: 0.01,', 's2: 0.02, out: 0.02,', /opens with another text/);
broken(19, "WELDED = 'c'", "WELDED = 'b'", /oven b/);
broken(19, 'const TAU = 40, ROOM = 20, HOT = 220, LOW = 55', 'const TAU = 40, ROOM = 20, HOT = 220, LOW = 57', /oven a|curve of the oven/);
broken(19, "s.on && (!test || test === WELDED)", 's.on', /words in the drawing/);
broken(19, 'pressed: linked === 1', 'pressed: linked === 2', /shows the wrong state/);
broken(19, '[[177,182],[217,182]]', '[[177,182],[177,167]]', /wired to the oven/);
broken(19, "test === WELDED ? 2 : 1, heat", "test === WELDED ? 1 : 2, heat", /linked contact|box of K2/);
broken(19, "linked === 1 ? 'open' : 'closed') : '?'", "linked === 1 ? 'closed' : 'open') : '?'", /box of K2/);
broken(19, 'aria-pressed="false">Measure the linked contact', 'aria-pressed="false">Measure K2', /name the linked contact/);
broken(19, 'about 8% too high without', 'about 5% too high without', /too high/);
broken(19, 'expected: 0.00148, tolerance: 0.02,', 'expected: 0.00148, tolerance: 0.04,', /tolerance/);
broken(19, 'test === WELDED && (meter || s.on)', 'test === WELDED && s.on', /meter|K2 is still closed/);
broken(19, "passed.size === 3 && !found ?", "passed.size === 3 ?", /the hint/);
broken(19, '[[278,100],[278,155]]', '[[278,100],[278,145]]', /misses the box/);
broken(19, '1 - (1 - Math.exp(-rate * T)) / (rate * T)', 'rate * T', /another text|average/);
broken(19, 'get(\'saw-bad\').checked ? 0.9 : 1', 'get(\'saw-bad\').checked ? 0.8 : 1', /peak/);
broken(19, 'old = (1 - finds) * t;', 'old = 0;', /the curve at year/);
broken(19, 'RATE * T) ** 2 / 3', 'RATE * T) ** 2 / 4', /another text|number 2/);
broken(19, "curve(t => apart(t, 0), {", "curve(t => apart(t, 0.1), {", /the line apart/);
broken(19, 'It has to be 2% or less.', 'It has to be 3% or less.', /It has to be 2%/);
broken(19, 'exact average is 0.0937', 'exact average is 0.0907', /0\.0937/);
broken(19, 'about four of five cases', 'about one of five cases', /four of five/);
broken(19, 'expected: 0.0125,', 'expected: 0.15,', /p1/);
broken(19, 'expected: 0.00148,', 'expected: 0.000533,', /p3/);
broken(20, 'const LIFE = 10,', 'const LIFE = 11,', /another text|crosses/);
broken(20, 'next = (t, k) => 1 - alive(t + 1, k) / alive(t, k);', 'next = (t, k) => 1 - alive(t + 1, k);', /used fan|another text/);
broken(20, 'fresh = Y(next(0, k)), taken', 'fresh = Y(next(1, k)), taken', /the dot fresh/);
broken(20, "name('used', X(t), y, 31", "name('used', X(t), y - 60, 31", /far from its dot|words at the dots/);
broken(20, 'curve(t => sum(c, t), {', 'curve(t => early(c, t) + wear(c, t), {', /sum of the three/);
broken(20, 'curve(t => sum(CHANGES.none, t), {', 'curve(t => sum(c, t), {', /dashed curve is not the start/);
broken(20, 'run: { run: 1, swap: Infinity, left: 1,', 'run: { run: 0.5, swap: Infinity, left: 1,', /the bathtub, run/);
broken(20, 'swap: { run: 0, swap: 8, left: 1,', 'swap: { run: 0, swap: 10, left: 1,', /the bathtub, swap/);
broken(20, 'swap: Infinity, left: 0.5,', 'swap: Infinity, left: 0.7,', /the bathtub, cool/);
broken(20, "choice = choice === id ? 'none' : id;", 'choice = id;', /pressed button|the bathtub, as built/);
broken(20, 'As built, the numbers were ${was[0]}, ${was[1]}', 'As built, the numbers were ${a}, ${was[1]}', /the bathtub, run/);
broken(20, 'about 8 failures instead of 17. The price', 'about 4 failures instead of 17. The price', /about 8 failures/);
broken(20, 'about 0.65 to 1.35', 'about 0.85 to 1.15', /0\.65 to 1\.35/);
broken(20, 'from about 0.6 to 1.8', 'from about 0.9 to 1.1', /0\.6 to 1\.8/);
broken(20, "key(190, 276, 'shape 1',", "key(190, 276, 'as at the start',", /has no name/);
broken(20, '(i + 1 - 0.3) / 10.4', '(i + 1) / 10.5', /height of dot/);
broken(20, 'Their shape is about 3.6', 'Their shape is about 2.6', /Only the fans/);
broken(20, 'hours: [95, 210, 260,', 'hours: [35, 110, 200,', /boards/);
broken(20, 'if (k < b.k / 1.2)', 'if (k < b.k / 1.5)', /shape/);
broken(20, 'Y(share(to, k, a)), o); }', 'Y(share(to, k, a * 1.2)), o); }', /the slope of the line/);
broken(20, 'between about 0.55 and 1.55', 'between about 0.85 and 1.15', /0\.55 and 1\.55/);
broken(20, '<td>75.7%</td>', '<td>63.2%</td>', /before the mean at shape 0\.5/);
broken(20, '<td>8.93</td>', '<td>10</td>', /mean life at shape 3/);
broken(20, 'with 27.1% instead of 5.3%', 'with 5.3% instead of 27.1%', /27\.1% instead/);
broken(20, 'expected: 11.8,', 'expected: 12.5,', /p2/);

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
    const drawings = async (page, where) => { const bad = await page.evaluate(() => [...document.querySelectorAll('.lesson-content .card svg')].filter(s => s.viewBox.baseVal && s.viewBox.baseVal.width && s.getBoundingClientRect().width).flatMap(s => { const box = s.getBoundingClientRect(); return [...s.querySelectorAll('text')].filter(t => t.textContent.trim()).flatMap(t => { const r = t.getBoundingClientRect(), high = parseFloat(getComputedStyle(t).fontSize) * box.width / s.viewBox.baseVal.width; return high < 9 ? [`${t.textContent} is ${high.toFixed(1)} pixels high`] : r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1 ? [`${t.textContent} leaves its drawing`] : []; }); })); assert.deepEqual(bad, [], where); };
    /* A button that lies over a part of a drawing: it covers the words that belong to this part. */
    const text = (page, id) => page.evaluate(id => document.getElementById(id).textContent.replace(/[\s\u2060]+/g, ' ').trim(), id);
    const tap = async (page, id) => { await page.locator('#' + id).scrollIntoViewIfNeeded(); await page.waitForTimeout(60); const box = await page.locator('#' + id).boundingBox(), over = await page.evaluate(id => { const e = document.getElementById(id), b = e.getBoundingClientRect(), top = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return !top ? 'the edge of the window' : e.contains(top) ? '' : top.tagName + ' ' + top.id; }, id); assert.equal(over, '', `${id} lies under ${over}`); assert(box.width >= 40 && box.height >= 40, `${id} is only ${box.width.toFixed(0)} by ${box.height.toFixed(0)} pixels`); await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2); presses++; };
    const show = (page, id) => page.locator('#' + id).evaluate(e => e.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const ONLY = process.argv.map(Number).filter(n => LESSONS.includes(n)), READY = { 17: '#shared-chart svg', 18: '#odds-chart svg', 19: '#pair-chart svg', 20: '#plot-view svg' };
    try {
        for (const width of [390, 1043, 1280]) for (const n of LESSONS.filter(n => !ONLY.length || ONLY.includes(n))) {
            const page = await app.newPage({ viewport: { width, height: 844 } }), where = `11-${n} at ${width} px`, errors = []; page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-11/lesson-${n}`); await page.waitForSelector(READY[n]); await page.waitForTimeout(500);
            assert(await sideways(page) <= 0, where + ': the page scrolls sideways'); await drawings(page, where);
            for (const id of await page.evaluate(() => [...document.querySelectorAll('.lesson-content input[type=range]')].map(e => e.id))) {
                for (const end of ['min', 'max', 'defaultValue']) { await page.evaluate(([id, end]) => { const e = document.getElementById(id); e.value = e[end]; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, end]); await drawings(page, `${where}, ${id} at its ${end}`); }
                assert(await sideways(page) <= 0, `${where}: ${id} makes the page scroll sideways`); sliders++;
            }
            if (n === 17) {
                await show(page, 'oven-board'); await page.waitForTimeout(300); await tap(page, 'oven-s1'); await page.waitForTimeout(300); const early = Number(await text(page, 'oven-t-val')); assert(early > 30 && early < 60, `${where}: the clock stands at ${early}`); assert(/The heater stays on, and the oven gets hotter\.$|the limiter opens K2/.test(await text(page, 'oven-result')), where);
                await page.waitForFunction(() => document.getElementById('oven-t').value === '120', null, { timeout: 9000 }); assert(/About 9 minutes later, the limiter opens K2 at 90 °C/.test(await text(page, 'oven-result')), where + ': sensor 1'); await tap(page, 'oven-k2'); await page.waitForFunction(() => document.getElementById('oven-t').value === '120', null, { timeout: 9000 }); assert(/passes 120 °C about 20 minutes/.test(await text(page, 'oven-result')), where + ': sensor 1 and K2'); await drawings(page, where + ', fire');
                await page.click('#oven-reset'); for (const id of ['oven-k1', 'oven-s2', 'oven-out', 'oven-wire']) { await show(page, 'oven-board'); await tap(page, id); assert.equal(await page.getAttribute('#' + id, 'aria-pressed'), 'true', `${where}: a tap on ${id}`); }
                await page.click('label[for="shared-one"]'); assert.equal(await page.locator('#shared-s2').isVisible(), false, where + ': sensor 2 is still there'); await show(page, 'shared-board'); await tap(page, 'shared-s1'); await page.waitForFunction(() => document.getElementById('shared-t').value === '120', null, { timeout: 9000 }); assert(/passes 120 °C/.test(await text(page, 'shared-result')), where + ': one sensor'); await drawings(page, where + ', one sensor');
                // The keyboard reaches a part too.
                await page.focus('#shared-s1'); await page.keyboard.press('Enter'); assert.equal(await text(page, 'shared-result'), 'No part is broken. The oven stays between 55 °C and 65 °C.', where + ': the keyboard');
            } else if (n === 18) {
                await show(page, 'tree-board'); await tap(page, 'tree-w'); assert(/enough by itself\. You have found 1 of 7/.test(await text(page, 'tree-result')), where + ': the stray wire'); await tap(page, 'tree-w'); await tap(page, 'tree-s1'); await tap(page, 'tree-k2'); assert(/either fault\. You have found 2 of 7/.test(await text(page, 'tree-result')), where + ': the pair'); await drawings(page, where + ', the pair');
                for (const id of ['odds-one', 'odds-split', 'odds-s1', 'odds-w']) { await page.click('#' + id); presses++; await drawings(page, `${where}, ${id}`); } assert(/^With the better parts and the heater between K1 and K2, about 0\.\d+ of 1,000 ovens get too hot in a year\. As built, it was 4\.2\. /.test(await text(page, 'odds-result')), where + ': the numbers');
            } else if (n === 19) {
                /* On a phone the circuit stands between the buttons and the sentence, and the chart is last. Side by side, the drawings come first. */
                const place = await page.evaluate(() => Object.fromEntries(['look', 'ovens', 'circuit', 'result', 'slider', 'chart'].map(name => { const r = document.getElementById('hunt-' + name).getBoundingClientRect(); return [name, [r.left, r.top, r.right, r.bottom]]; }))), under = names => names.forEach((name, i) => i && assert(place[name][1] >= place[names[i - 1]][3] - 1, `${where}: ${name} does not stand under ${names[i - 1]}`));
                if (width === 390) { under(['look', 'ovens', 'circuit', 'result', 'slider', 'chart']); assert(place.slider[3] - place.look[1] < 580, `${where}: from the buttons to the slider it is ${(place.slider[3] - place.look[1]).toFixed(0)} pixels`); } else { under(['circuit', 'slider', 'ovens', 'look', 'result']); assert(place.chart[0] >= place.circuit[2] - 1 && Math.abs(place.chart[1] - place.circuit[1]) < 2, where + ': the two drawings are not side by side'); }
                await show(page, 'hunt-circuit'); for (const id of ['hunt-a', 'hunt-b', 'hunt-c']) await tap(page, id); assert(/What is wrong with this test\?$/.test(await text(page, 'hunt-result')), where + ': three ovens pass'); await drawings(page, where + ', three ovens');
                await page.focus('#hunt-t'); for (let i = 0; i < 7; i++) await page.keyboard.press('ArrowRight'); await tap(page, 'hunt-c'); assert(/^Oven C, minute 19\. .*This oven fails/.test(await text(page, 'hunt-result')), where + ': the bad oven'); await tap(page, 'hunt-k2'); await tap(page, 'hunt-a'); assert(/The linked contact is closed, so K2 is open\. This oven passes\.$/.test(await text(page, 'hunt-result')), where + ': the meter'); await drawings(page, where + ', the meter');
                await page.click('label[for="saw-bad"]'); presses++; assert(/^The highest peak is/.test(await text(page, 'saw-result')), where + ': the check box'); await drawings(page, where + ', the check box'); await page.click('#saw-reset'); assert.equal(await page.isChecked('#saw-bad'), false, where);
            } else if (n === 20) {
                await page.focus('#fans-k'); await page.keyboard.press('End'); await page.focus('#fans-t'); await page.keyboard.press('End'); assert(/^After 12 years, 82 of 100 fans have failed\./.test(await text(page, 'fans-result')), where + ': the fans'); await drawings(page, where + ', the fans');
                await show(page, 'tub-view'); for (const [id, start] of [['tub-swap', /^With a new part every 8 years, .* 4 in year 12\./], ['tub-cool', /^With less heat and voltage, /], ['tub-run', /^With the run before the sale, 100 products have about 8 failures in the first year/]]) { await tap(page, id); assert(start.test(await text(page, 'tub-result')), `${where}: ${id}`); await drawings(page, `${where}, ${id}`); assert(await sideways(page) <= 0, `${where}: ${id} makes the page scroll sideways`); }
                await show(page, 'plot-view'); for (const id of ['plot-boards', 'plot-switches', 'plot-fans']) { await tap(page, id); await drawings(page, `${where}, ${id}`); } for (const [id, value] of [['plot-k', '3.6'], ['plot-a', '2100']]) await page.evaluate(([id, value]) => { const e = document.getElementById(id); e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, value]); assert(/^Fans: the line fits\./.test(await text(page, 'plot-result')), where + ': the line');
            }
            await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); assert(await sideways(page) <= 0, where + ': the used page scrolls sideways');
            assert.deepEqual(errors, [], where); await page.close();
        }
        if (ONLY.length && !ONLY.includes(17)) return console.log(`PASS - in a browser, lesson ${ONLY.join(', ')} only.`);
        const calm = await app.newPage({ viewport: { width: 1043, height: 844 }, reducedMotion: 'reduce' }); await calm.goto(`http://127.0.0.1:${server.address().port}/index.html#module-11/lesson-17`); await calm.waitForSelector(READY[17]); await calm.waitForTimeout(400);
        await show(calm, 'oven-board'); await tap(calm, 'oven-s1'); assert.equal(await text(calm, 'oven-t-val'), '120', 'a reader who asked for less motion sees the clock run');
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser at 3 widths: ${sliders} sliders moved to both ends, ${presses} taps on parts and buttons, the clock runs, and it jumps for readers who asked for less motion.`);
}

console.log(`PASS - lessons 11-17 to 11-${LESSONS[LESSONS.length - 1]}: ${DONE.states} states of the oven at ${DONE.minutes} minutes, ${DONE.circuits} drawn circuits followed by their wires, ${DONE.trees} sets of faults in the tree, ${DONE.sums} sums, ${DONE.drawings} drawings, ${DONE.points} points on curves, ${DONE.answers} answers worked out again. ${refused} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

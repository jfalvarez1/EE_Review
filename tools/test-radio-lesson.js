#!/usr/bin/env node
'use strict';

// Lesson 21-18: software-defined radio. The test has a receiver of its own and never uses the formulas of the page.
//
//   arrow   the arrow and the wave of figure 1. Size and phase are read back from the drawn wave over a whole cycle.
//   mix     a wave at 98.1 MHz is multiplied over time. The drawn products, their middle lines and the arrow have to agree with it.
//   turn    a wave above, on and below the oscillator, multiplied by the cosine and by the minus sine and averaged over time. The drawn
//           arrow has to point where this receiver points, at all 11 places of the slider. Without Q, both sides give the same picture.
//   sound   AM and FM at 11 volumes. A separate demodulator works out the length and the turning speed from pairs of its own.
//   band    15 places of the oscillator, with and without Q. Each station is folded by counting its turn from one pair to the
//           next. The drawn humps have to stand there and nowhere else. The samples of the page are compared with samples made here.
//   bits    the noise of 8-bit numbers, measured by rounding pairs made here.
//   stick   what a real stick adds: the intermediate frequency by the steps of the open driver, the image, the speed of the converter, the
//           filter from the numbers in the driver, the noise in two widths, AM beyond 100%, the formulas of the fold, the rules on listening.
//   words   the practice questions, the data rate, the length of the text. The interview case in assets/study.js is read as well.
//
//   --browser   opens the lesson in a window of 390 by 664. After each tap the drawing, the control and the sentence have to be in view.
//               Nothing moves before the first tap, and with reduced motion the arrow moves only by a step.
//
// No check here can see whether a real stick behaves like the drawings.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const LESSON = 'lessons/module-21/lesson-18.html', SYMBOLS = read('assets/component-models.js'), TURN = 2 * Math.PI;

const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|polyline|rect|circle|text)\b[^>]*>/g)].map(m => m[0]).filter(t => attr(t, 'data-mark') === name);
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0]; };
const texts = svg => [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)].map(m => ({ tag: m[0], x: num(m[0], 'x'), y: num(m[0], 'y'), words: m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() }));
const label = (svg, words) => { const all = texts(svg).filter(t => t.words === words); assert.equal(all.length, 1, `the drawing says "${words}" ${all.length} times`); return all[0]; };
const says = (svg, words) => texts(svg).some(t => t.words === words);
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const range = (from, to, step) => Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Number((from + i * step).toFixed(6)));
const points = tag => { const v = (attr(tag, 'd') || attr(tag, 'points')).match(/-?[\d.]+/g).map(Number); return Array.from({ length: v.length / 2 }, (_, i) => [v[2 * i], v[2 * i + 1]]); };
const ends = tag => [[num(tag, 'x1'), num(tag, 'y1')], [num(tag, 'x2'), num(tag, 'y2')]];
/* A scale from two marked lines or two labels. */
const scale = (p0, v0, p1, v1) => p => v0 + (p - p0) * (v1 - v0) / (p1 - p0);
const degrees = (x, y) => Math.atan2(y, x) * 360 / TURN, apart = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
const db = p => 10 * Math.log10(p);

function open(html, calm = false) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [], hosts = new Set(), frames = [];
    new vm.Script(SYMBOLS).runInContext(context);
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); context.kept = {}; context.keep = (name, value) => { context.kept[name] = value; };
    context.matchMedia = query => ({ matches: calm && /reduced-motion: reduce/.test(query), addEventListener() {} });
    context.requestAnimationFrame = f => { frames.push(f); return frames.length; };
    vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    const real = document.getElementById.bind(document);
    document.getElementById = id => { hosts.add(id); return real(id); };
    for (const script of extractScripts(html)) { new vm.Script(script.replace('const STATIONS =', 'keep("samples", samples); const STATIONS =')).runInContext(context); runQueuedTasks(); }
    const exists = id => html.includes(`id="${id}"`) || [...hosts].some(h => String(real(h).innerHTML || '').includes(`id="${id}"`));
    const el = id => { assert(exists(id), `there is no element #${id}`); return real(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    let clock = 1000;
    return {
        html, words: plain(html), asked, frames, el, context, press: id => fire(id, 'click'), set: (id, value) => { el(id).value = String(value); fire(id, 'input'); },
        tick: (id, on) => { el(id).checked = on; fire(id, 'input'); }, say: id => plain(el(id).textContent || el(id).innerHTML),
        run: seconds => { for (let left = Math.round(seconds * 50); left >= 0; left--) { const now = frames.splice(0); now.forEach(f => f(clock)); clock += 20; } },
        starts: id => { const m = new RegExp(`id="${id}"[^>]*>([^<]+)<`).exec(html); assert(m, `no first sentence in #${id}`); assert.equal(el(id).textContent, m[1], `#${id}: the page begins with another sentence`); }
    };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };

// ---------- A receiver of its own ----------
const OSCILLATOR = 98.1e6, START = 4;   // figure 3 shows the arrow this many microseconds after the start
/* A steady wave at the station, multiplied by the cosine and by the minus sine of the oscillator, and averaged over 2 microseconds around the time. The average is soft at both ends, as in a real low-pass filter. */
function receive(offset, micro, phase = 0) {
    const fine = 16 * OSCILLATOR, n = Math.round(1e-6 * fine); let i = 0, q = 0;
    for (let k = -n; k < n; k += 1) {
        const t = micro * 1e-6 + (k + 0.5) / fine, wave = (1 + Math.cos(Math.PI * (k + 0.5) / n)) * Math.cos(TURN * (OSCILLATOR + offset * 1e3) * t + phase);
        i += wave * Math.cos(TURN * OSCILLATOR * t); q += wave * -Math.sin(TURN * OSCILLATOR * t);
    }
    return [i / n / 2, q / n / 2];
}
/* The chain of a real stick, over time: one multiplication with an oscillator above the station, then the two multiplications at the intermediate frequency. */
function chain(offset, micro) {
    const middle = 1.815e6, fine = 16 * OSCILLATOR, n = Math.round(2e-6 * fine); let i = 0, q = 0;
    for (let k = -n; k < n; k++) {
        const t = micro * 1e-6 + (k + 0.5) / fine, tuner = Math.cos(TURN * (OSCILLATOR + offset * 1e3) * t) * Math.cos(TURN * (OSCILLATOR + middle) * t) * (1 + Math.cos(Math.PI * (k + 0.5) / n));
        i += tuner * Math.cos(TURN * middle * t); q += tuner * -Math.sin(TURN * middle * t);
    }
    return [i, q];
}
/* The signs, without the page. A station above the oscillator turns the arrow against the clock, and one below turns it with the clock. */
function signs() {
    const turned = offset => { const a = degrees(...receive(offset, 1)), b = degrees(...receive(offset, 2)); return ((b - a) % 360 + 540) % 360 - 180; };
    near(turned(100), 36, 0.5, 'a station 100 kHz above turns the arrow by this angle in a microsecond'); near(turned(-100), -36, 0.5, 'a station 100 kHz below'); near(turned(0), 0, 0.01, 'a station on the oscillator');
    const [i, q] = receive(0, 5, Math.PI / 3); near(i, 0.25, 0.001, 'half of cos 60°'); { const [a, b] = [chain(100, 3), chain(100, 4)].map(p => degrees(...p)); near(((b - a) % 360 + 540) % 360 - 180, -36, 0.5, 'with an oscillator above the station, the arrow turns the wrong way'); } near(q, Math.sqrt(3) / 4, 0.001, 'half of sin 60°');
    // The image: a wave 2 × 1.815 MHz above the station comes out as strong as the station and stands still too. One in between is filtered away.
    const [own, image, between] = [0, 3630, 2630].map(offset => [chain(offset, 3), chain(offset, 4)].map(p => [Math.hypot(...p), degrees(...p)])); near(image[0][0], own[0][0], 0.001 * own[0][0], 'the image is as strong as the station'); assert(apart(image[0][1], image[1][1]) < 0.5, 'the image stands still'); assert(between[0][0] < 0.01 * own[0][0], 'a wave between the two');
}

// ---------- 1. One arrow ----------
function arrow(html) {
    const page = open(html), view = () => page.el('radio-wave').innerHTML;
    const verify = (size, phase) => {
        const svg = view(), [[cx, cy], [tx, ty]] = ends(one(svg, 'arrow')), [[a, y0], [b]] = ends(one(svg, 'cycle')), cycle = Math.abs(b - a), [[, zero]] = ends(one(svg, 'zero'));
        assert.equal(y0, ends(one(svg, 'cycle'))[1][1]);
        const middle = (a + b) / 2, full = points(one(svg, 'reference')), top = zero - Math.min(...full.map(p => p[1])), where = `size ${size}%, phase ${phase}°`;
        // The dashed wave has its peak in the middle of the marked cycle.
        near(full.reduce((m, p) => Math.abs(p[0] - middle) < Math.abs(m[0] - middle) ? p : m)[1], zero - top, 0.05, 'the peak of the dashed wave');
        const whole = points(one(svg, 'wave')).filter(p => p[0] >= a - 1e-6 && p[0] < b - 1e-6); let i = 0, q = 0;
        for (const [x, y] of whole) { const turn = TURN * (x - middle) / cycle, v = (zero - y) / top; i += 2 * v * Math.cos(turn) / whole.length; q -= 2 * v * Math.sin(turn) / whole.length; }
        near(Math.hypot(i, q), size / 100, 0.02, where + ', the size of the wave'); assert(apart(degrees(i, q), phase) < 1.5, `${where}: the wave has the phase ${degrees(i, q)}`);
        near(Math.hypot(tx - cx, ty - cy) / top, size / 100, 0.01, where + ', the arrow is as long as the wave is high'); assert(apart(degrees(tx - cx, cy - ty), phase) < 1, `${where}: the arrow points to ${degrees(tx - cx, cy - ty)}`);
        const said = page.say('radio-say'); assert(said.includes(`${size}%`), said);
        if (phase === 0) assert(said.includes('at the same time'), said); else if (Math.abs(phase) === 180) assert(said.includes('half a cycle'), said); else assert(said.includes(`${Math.abs(phase)}° ${phase > 0 ? 'earlier' : 'later'}`), said);
        if (phase && Math.abs(phase) < 180) { const [[from], [to]] = ends(one(svg, 'shift')); near((from - to) / cycle * 360, phase, 1, where + ', the violet arrow'); }
    };
    verify(80, 45);
    for (const size of range(20, 100, 10)) { page.set('radio-size', size); verify(size, 45); }
    for (const phase of range(-180, 180, 15)) { page.set('radio-phase', phase); verify(100, phase); }
    page.press('radio-reset'); verify(80, 45); page.starts('radio-say');   // after Reset, and last, so that the checks above speak first
}

// ---------- 2. Two multiplications ----------
function mix(html) {
    const page = open(html), view = () => page.el('mix-view').innerHTML;
    const verify = phase => {
        const svg = view(), where = `phase ${phase}°`, drawn = {};
        for (const [name, sign, ref] of [['i', 1, Math.cos], ['q', -1, Math.sin]]) {
            const [[x0, zero], [x1]] = ends(one(svg, 'zero-' + name)), [[, top]] = ends(one(svg, 'one-' + name)), value = y => (zero - y) / (zero - top), curve = points(one(svg, 'product-' + name));
            near(curve[0][0], x0, 0.1, 'the curve begins on its axis'); near(curve.at(-1)[0], x1, 0.1, 'the curve ends on its axis');
            // Two cycles of the wave lie on the axis.
            for (const [x, y] of curve) { const turn = 2 * TURN * (x - x0) / (x1 - x0); near(value(y), Math.cos(turn + phase * TURN / 360) * sign * ref(turn), 0.02, `${where}, the product for ${name.toUpperCase()}`); }
            const mean = curve.slice(1).reduce((s, [, y], k) => s + (value(y) + value(curve[k][1])) / 2 / (curve.length - 1), 0), [[, my], [, my2]] = ends(one(svg, 'middle-' + name));
            assert.equal(my, my2); near(value(my), mean, 0.01, `${where}, the middle line for ${name.toUpperCase()}`); drawn[name] = value(my); drawn.unit = zero - top;
        }
        const [i, q] = receive(0, 3, phase * TURN / 360); near(drawn.i, i, 0.01, where + ', I'); near(drawn.q, q, 0.01, where + ', Q');
        const [[cx, cy], [tx, ty]] = ends(one(svg, 'arrow')); near((tx - cx) / drawn.unit, 2 * i, 0.02, where + ', the arrow to the right'); near((cy - ty) / drawn.unit, 2 * q, 0.02, where + ', the arrow up');
        const said = page.say('mix-say'), show = v => (Math.abs(v) < 0.005 ? '0.00' : v.toFixed(2)).replace('-', '−'); assert(said.includes(`I is ${show(2 * i)}`) && said.includes(`Q is ${show(2 * q)}`), `${where}: ${said}`);
    };
    verify(60); for (const phase of range(-180, 180, 15)) { page.set('mix-phase', phase); verify(phase); } page.press('mix-reset'); verify(60); page.starts('mix-say');
    const flow = page.el('mix-flow').innerHTML; for (const words of ['oscillator', 'cosine', '−sine', 'I', 'Q']) label(flow, words);
    assert(label(flow, 'I').y < label(flow, 'Q').y && label(flow, 'cosine').y < label(flow, '−sine').y, 'I belongs to the cosine and Q to the minus sine');
}

// ---------- 3. The arrow turns ----------
function turn(html) {
    const page = open(html), view = () => page.el('turn-view').innerHTML, drawing = () => view().replace(/aria-label="[^"]*"/, '');
    const place = svg => { const left = label(svg, '−100 kHz'), right = label(svg, '+100 kHz'); return scale(left.x, -100, right.x, 100); };
    const tip = () => { const [[cx, cy], [tx, ty]] = points(one(view(), 'arrow')); return [tx - cx, cy - ty]; };
    /* Without Q there is no arrow, only a ball at the tip. */
    const ball = () => { const dial = one(view(), 'dial'), [, x, y, r] = /M(-?[\d.]+) (-?[\d.]+)a([\d.]+)/.exec(attr(one(view(), 'ball'), 'd')).map(Number); return [x + r - num(dial, 'cx'), num(dial, 'cy') - y]; };
    const verify = (offset, micro) => {
        const svg = view(), [x, y] = tip(), [i, q] = receive(offset, micro), where = `${offset} kHz after ${micro} µs`;
        assert(apart(degrees(x, y), degrees(i, q)) < 1, `${where}: the arrow points to ${degrees(x, y).toFixed(1)}° and the receiver to ${degrees(i, q).toFixed(1)}°`);
        const radius = num(one(svg, 'dial'), 'r'); near(Math.hypot(x, y), radius, 0.1, where + ', the length of the arrow');
        const bar = name => { const [a, b] = points(one(svg, 'bar-' + name)); return [b[0] - a[0], a[1] - b[1]]; }; near(bar('i')[0], x, 0.05, where + ', the bar of I'); near(bar('i')[1], 0, 0.01, where); near(bar('q')[1], y, 0.05, where + ', the bar of Q'); near(bar('q')[0], 0, 0.01, where);
        const at = marked(svg, 'place').map(t => place(svg)(num(t, 'cx'))); assert.equal(at.length, 1); near(at[0], offset, 0.5, where + ', the station on the ruler');
        // The curved arrow points the way the receiver turns, and it is longer for a faster turn.
        const way = marked(svg, 'way'), said = page.say('turn-say'); assert.equal(way.length, offset ? 1 : 0, where + ', the curved arrow');
        if (offset) {
            const [cx, cy] = points(one(svg, 'arrow'))[0], nums = attr(way[0], 'd').match(/-?[\d.]+/g).map(Number), from = degrees(nums[0] - cx, cy - nums[1]), to = degrees(nums.at(-2) - cx, cy - nums.at(-1)), swept = ((to - from) % 360 + 540) % 360 - 180;
            const later = receive(offset, micro + 1), step = ((degrees(...later) - degrees(i, q)) % 360 + 540) % 360 - 180; assert.equal(Math.sign(swept), Math.sign(step), where + ', the curved arrow points the wrong way'); near(Math.abs(swept), 0.8 * Math.abs(offset), 0.5, where + ', the length of the curved arrow');
            assert(said.includes(`${Math.abs(offset)} kHz ${offset > 0 ? 'above' : 'below'}`) && said.includes(step > 0 ? ' counterclockwise' : ' clockwise') && said.includes(`every ${Number((360 / Math.abs(step)).toPrecision(3))} µs`), `${where}: ${said}`);
        } else assert(said.includes('stands still'), said);
        // One dot for each of the last microseconds, where the tip was.
        const dots = [...attr(one(svg, 'dots'), 'd').matchAll(/M(-?[\d.]+) (-?[\d.]+)a([\d.]+)/g)].map(m => [Number(m[1]) + Number(m[3]), Number(m[2])]), [cx, cy] = points(one(svg, 'arrow'))[0];
        dots.forEach(([dx, dy], k) => { const [a, b] = receive(offset, Math.floor(micro) - k); assert(apart(degrees(dx - cx, cy - dy), degrees(a, b)) < 1, `${where}: dot ${k} lies at the wrong place`); }); assert(dots.length >= 4, 'too few dots');
    };
    assert.equal(page.frames.length, 0, 'the arrow moves before anybody has touched the figure'); verify(100, START);
    for (const offset of range(-100, 100, 20)) { page.set('turn-offset', offset); verify(offset, START); }
    // Without Q, the two sides cannot be told apart. The whole drawing is the same, and it shows both places.
    const sides = q => range(20, 100, 20).map(offset => { page.tick('turn-q-off', q); return [offset, -offset].map(o => { page.set('turn-offset', o); return [drawing(), page.say('turn-say')]; }); });
    for (const [above, below] of sides(true)) { assert.equal(above[0], below[0], 'without Q, the two sides are drawn differently'); assert.equal(above[1], below[1], 'without Q, the two sentences differ'); }
    for (const [above, below] of sides(false)) assert.notEqual(above[0], below[0], 'with Q, the two sides look the same');
    page.tick('turn-q-off', true); page.set('turn-offset', 60); assert.equal(marked(view(), 'arrow').length, 0); { const [x, y] = ball(), [i, q] = receive(60, START), radius = num(one(view(), 'dial'), 'r'); near(y, 0, 0.01, 'without Q, the tip leaves the line'); near(x / radius, i / Math.hypot(i, q), 0.01, 'without Q, the tip lies at I'); const at = marked(view(), 'place').map(t => Math.round(place(view())(num(t, 'cx')))).sort((a, b) => a - b); assert.deepEqual(at, [-60, 60], 'without Q, both places are possible'); assert.equal(marked(view(), 'way').length, 0); assert.equal(marked(view(), 'bar-q').length, 0, 'the bar of Q is still there'); assert(page.say('turn-say').includes('60 kHz above or 60 kHz below')); assert.equal(marked(view(), 'ball').length, 1); }
    page.set('turn-offset', 0); assert.equal(marked(view(), 'place').length, 1);
    page.press('turn-reset'); verify(100, START); assert.equal(marked(view(), 'ball').length, 0); assert.equal(page.el('turn-q-off').checked, false); page.starts('turn-say');
    // The movement: only after the button or the slider, as slow as the page says, and it stops again.
    const slower = Number(/([\d,]+) times slower/.exec(page.words)[1].replace(/,/g, '')), fresh = open(html), arm = p => { const [[cx, cy], [tx, ty]] = points(` d="${p.el('turn-arrow').getAttribute('d')}"`); return degrees(tx - cx, cy - ty); };
    assert.equal(fresh.say('turn-play'), 'Play'); fresh.press('turn-play'); assert.equal(fresh.say('turn-play'), 'Pause'); fresh.run(1);
    { const micro = START + 1 / slower * 1e6, [i, q] = receive(100, micro); assert(apart(arm(fresh), degrees(i, q)) < 4, `after one second the arrow points to ${arm(fresh)}° and not to ${degrees(i, q)}°`); }
    fresh.press('turn-play'); { const stood = arm(fresh); fresh.run(1); assert.equal(arm(fresh), stood, 'the arrow turns on after Pause'); assert.equal(fresh.frames.length, 0); }
    fresh.set('turn-offset', -40); assert.equal(fresh.say('turn-play'), 'Pause', 'the slider starts the arrow'); fresh.run(0.5); { const [i, q] = receive(-40, START + 0.5 / slower * 1e6); assert(apart(arm(fresh), degrees(i, q)) < 2); }
    const calm = open(html, true); assert.equal(calm.say('turn-play'), 'One step'); calm.set('turn-offset', 60); assert.equal(calm.frames.length, 0, 'the arrow moves although the device asks for less motion');
    calm.press('turn-play'); assert.equal(calm.frames.length, 0); { const [i, q] = receive(60, START + 1); assert(apart(arm(calm), degrees(i, q)) < 1, 'one step is one microsecond'); }
}

// ---------- 4. From the arrow to sound ----------
const RATE = 2.4e6;
/* Pairs of a station with one tone of 1 kHz. The phase of FM is added up step by step. */
function tone(kind, volume, seconds) {
    const n = Math.round(RATE * seconds), out = []; let phase = 0;
    for (let k = 0; k <= n; k++) {
        const s = Math.sin(TURN * 1000 * k / RATE); const size = kind === 'am' ? 1 + volume * s : 1; out.push([size * Math.cos(phase), size * Math.sin(phase)]);
        if (kind === 'fm') phase += TURN * 75000 * volume * Math.sin(TURN * 1000 * (k + 0.5) / RATE) / RATE;
    }
    return out;
}
function sound(html) {
    const page = open(html), view = () => page.el('sound-view').innerHTML;
    const verify = (kind, percent) => {
        const svg = view(), pairs = tone(kind, percent / 100, 0.002), where = `${kind.toUpperCase()} at ${percent}%`, said = page.say('sound-say');
        const axis = (low, v0, high, v1) => { const [[x0, y0], [x1]] = ends(one(svg, low)), [[, y1]] = ends(one(svg, high)); return { x: scale(x0, 0, x1, 0.002), y: scale(y0, v0, y1, v1) }; };
        const long = axis('length-0', 0, 'length-2', 2), fast = axis('speed-0', 0, 'speed-100', 100), at = t => Math.min(pairs.length - 2, Math.max(1, Math.round(t * RATE)));
        const lengths = points(one(svg, 'length')), speeds = points(one(svg, 'speed')); assert(lengths.length > 100 && speeds.length > 100);
        for (const [x, y] of lengths) near(long.y(y), Math.hypot(...pairs[at(long.x(x))]), 0.02, where + ', the length');
        for (const [x, y] of speeds) {
            // The turn from one pair to the next, from the cross product and the dot product of the two arrows.
            const k = at(fast.x(x)), [i0, q0] = pairs[k - 1], [i1, q1] = pairs[k], size = Math.hypot(i0, q0) * Math.hypot(i1, q1); if (size < 1e-3) continue;
            near(fast.y(y), Math.atan2(i0 * q1 - q0 * i1, i0 * i1 + q0 * q1) / TURN * RATE / 1000, 0.6, where + ', the turning speed in kHz');
        }
        const flat = list => Math.max(...list.map(p => p[1])) - Math.min(...list.map(p => p[1])) < 0.5; assert.equal(flat(lengths), kind === 'fm' || !percent, where); assert.equal(flat(speeds), kind === 'am' || !percent, where);
        // The word stands beside the curve that carries the sound.
        const words = texts(svg).filter(t => t.words === 'the sound'), none = texts(svg).filter(t => t.words === 'flat, silent'); assert.equal(words.length, percent ? 1 : 0, where); assert.equal(none.length, percent ? 1 : 2, where);
        if (percent) { const [[, l2]] = ends(one(svg, 'length-2')), [[, s1]] = ends(one(svg, 'speed-100')), beside = kind === 'am' ? l2 : s1; assert(Math.abs(words[0].y - beside) < Math.abs(none[0].y - beside), where + ', the word stands at the wrong curve'); }
        const show = v => Number(v.toFixed(2)); if (percent && kind === 'am') assert(said.includes(`between ${show(1 - percent / 100)} and ${show(1 + percent / 100)}`), said); if (percent && kind === 'fm') assert(said.includes(`up to ${Number((0.75 * percent).toFixed(1))} kHz`), said);
        // The path of the tip: a line for AM, a circle for FM.
        const tip = one(svg, 'tip'); if (percent) assert.equal(/^<circle/.test(tip), kind === 'fm', where + ', the path of the tip');
    };
    const choose = kind => page.tick('sound-' + kind, true);
    verify('fm', 80);
    for (const kind of ['am', 'fm']) { page.el('sound-am').checked = kind === 'am'; page.el('sound-fm').checked = kind === 'fm'; choose(kind); for (const v of range(0, 100, 10)) { page.set('sound-volume', v); verify(kind, v); } }
    page.press('sound-reset'); verify('fm', 80); page.starts('sound-say');
}

// ---------- 5. A slice of the band ----------
const FM = { A: 97.5, B: 98.1, C: 99.1 };
/* Where a station shows up. An arrow that turns this much from one pair to the next looks like one that took the shorter way. */
function seen(at, oscillator) {
    const step = TURN * (at - oscillator) * 1e6 / RATE, a = [1, 0], b = [Math.cos(step), Math.sin(step)];
    return Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]) / TURN * RATE / 1e6;
}
function humps(oscillator, off) {
    const list = [];
    for (const [name, at] of Object.entries(FM)) { const f = seen(at, oscillator), all = off ? [f, -f] : [f]; for (const p of all) { list.push([name, p]); if (Math.abs(Math.abs(p) - 1.2) < 0.05) list.push([name, -p]); } }
    return list;
}
function band(html) {
    const page = open(html), view = () => page.el('band-view').innerHTML;
    const verify = (oscillator, off) => {
        const svg = view(), where = `${oscillator} MHz${off ? ' without Q' : ''}`, said = page.say('band-say'), f1 = v => v.toFixed(1), expected = humps(oscillator, off);
        const ticks = marked(svg, 'air-tick').map(t => num(t, 'x1')), named = [97, 98, 99, 100].map(v => label(svg, v + ' MHz')), air = scale(named[0].x, 97, named.at(-1).x, 100); named.forEach((t, i) => { near(air(t.x), 97 + i, 0.01, 'an axis label of the band'); assert(ticks.some(x => Math.abs(x - t.x) < 0.1)); });
        const window = one(svg, 'window'); near(air(num(window, 'x')), oscillator - 1.2, 0.01, where + ', the left edge of the slice'); near(air(num(window, 'x') + num(window, 'width')), oscillator + 1.2, 0.01, where + ', the right edge of the slice');
        const high = (curve, x) => { const k = curve.findIndex(p => p[0] >= x); return k < 0 ? curve.at(-1)[1] : curve[k][1]; };
        const above = points(one(svg, 'air')), base = Math.max(...above.map(p => p[1])), tall = base - Math.min(...above.map(p => p[1])), x = f => named[0].x + (f - 97) * (named.at(-1).x - named[0].x) / 3;
        for (const at of Object.values(FM)) assert(base - high(above, x(at)) > 0.6 * tall, where + ': a station is missing in the air'); for (const at of [96.5, 97.8, 98.6, 99.6]) assert(base - high(above, x(at)) < 0.02 * tall, `${where}: there is a station at ${at} MHz`);
        const slice = points(one(svg, 'slice')), [[left, foot], [right]] = ends(one(svg, 'slice-axis')), X = f => left + (f + 1.2) / 2.4 * (right - left), up = foot - Math.min(...slice.map(p => p[1])), marks = marked(svg, 'slice-tick').map(t => num(t, 'x1'));
        for (const f of [-1, 0, 1]) { const t = texts(svg).filter(t => t.words === f1(oscillator + f) && Math.abs(t.x - X(f)) < 0.1); assert.equal(t.length, 1, `${where}: the lower axis has no ${f1(oscillator + f)} at its place`); assert(marks.some(m => Math.abs(m - X(f)) < 0.1)); }
        for (const [name, f] of expected) for (const d of [-0.05, 0, 0.05]) if (Math.abs(f + d) < 1.18) assert(foot - high(slice, X(f + d)) > 0.55 * up, `${where}: ${name} is missing at ${f.toFixed(1)} MHz from the oscillator`);
        for (const f of range(-1.19, 1.19, 0.01)) if (expected.every(([, p]) => Math.abs(p - f) > 0.13)) assert(foot - high(slice, X(f)) < 0.05 * up, `${where}: something stands at ${f} MHz from the oscillator, where no station is`);
        // Each hump has its letter above it.
        const letters = marked(svg, 'letter').map(t => ({ x: num(t, 'x') })), names = texts(svg).filter(t => attr(t.tag, 'data-mark') === 'letter'); assert(letters.length);
        for (const [name, f] of expected) assert(names.some(t => t.words.includes(name) && Math.abs(t.x - X(f)) < 0.06 * (right - left)), `${where}: no letter ${name} at ${f.toFixed(2)}`); for (const t of names) for (const c of t.words.replace(/[^ABC]/g, '')) assert(expected.some(([name, f]) => name === c && Math.abs(t.x - X(f)) < 0.06 * (right - left)), `${where}: a letter ${c} without its station`);
        if (off) { assert(said.includes('1.2 MHz'), said); return; }
        assert(said.includes(`from ${f1(oscillator - 1.2)} to ${f1(oscillator + 1.2)} MHz`), said);
        const outside = Object.entries(FM).filter(([, at]) => Math.abs(at - oscillator) > 1.25), edge = Object.entries(FM).filter(([, at]) => Math.abs(Math.abs(at - oscillator) - 1.2) < 0.05);
        for (const [name, at] of outside) assert(said.includes(`${name} is outside, at ${f1(at)} MHz, and shows up at ${f1(oscillator + seen(at, oscillator))} MHz`), said); if (!outside.length) assert(!said.includes('outside'), said); for (const [name] of edge) assert(said.includes(`${name} lies on the edge`), said);
    };
    verify(98.1, false);
    for (const off of [false, true]) { page.tick('band-q-off', off); for (const oscillator of range(97.5, 98.9, 0.1)) { page.set('band-oscillator', oscillator); verify(oscillator, off); } }
    page.set('band-oscillator', 98.3); assert(page.say('band-say').includes('A and C lie on top of each other'), page.say('band-say')); page.press('band-reset'); verify(98.1, false); page.starts('band-say');
    // The pairs themselves. A station 1.6 MHz above the oscillator and one 0.8 MHz below it give the same steps.
    const { samples } = page.context.kept; assert(samples, 'the lesson has no function samples()');
    const made = samples(97.5, 4800, 2400, [{ at: 99.1, size: 0.5, tones: [[1000, 1]] }]); assert.equal(made.i.length, 2400);
    for (let k = 0; k < 2400; k++) { const t = (4800 + k) / RATE, phase = TURN * 1.6e6 * t + 75 * (1 - Math.cos(TURN * 1000 * t)); near(made.i[k], 0.5 * Math.cos(phase), 1e-6, 'I of the pairs'); near(made.q[k], 0.5 * Math.sin(phase), 1e-6, 'Q of the pairs'); }
}

// ---------- 6. Eight bits ----------
/* Two FM stations that together fit into the range, once exact and once rounded to 256 steps. The difference is the noise. Its part inside the
   channel of the weak station is measured with 100 single frequencies, each over 4 ms. */
function rounding(gap) {
    const n = 9600, weak = 10 ** (-gap / 20), strong = 1 / (1 + weak), step = 2 / 256, error = [];
    for (let k = 0; k < n; k++) {
        const t = k / RATE, a = -TURN * 5e5 * t + 60 * (1 - Math.cos(TURN * 1250 * t)) + 0.3, b = TURN * 5e5 * t + 90 * (1 - Math.cos(TURN * 750 * t)), i = 0.992 * strong * (Math.cos(a) + weak * Math.cos(b)), q = 0.992 * strong * (Math.sin(a) + weak * Math.sin(b));
        error.push([Math.round(i / step) * step - i, Math.round(q / step) * step - q]);
    }
    let inside = 0; for (let f = 400e3 + 125; f < 600e3; f += 250) { let re = 0, im = 0; for (let k = 0; k < n; k++) { const w = TURN * f * k / RATE, c = Math.cos(w), s = Math.sin(w); re += error[k][0] * c + error[k][1] * s; im += error[k][1] * c - error[k][0] * s; } inside += (re * re + im * im) / n / n; }
    return { noise: db(inside), weak: 20 * Math.log10(0.992 * strong * weak) };
}
let NOISE = null;
function bits(html) {
    const page = open(html), view = () => page.el('bits-view').innerHTML; NOISE = NOISE || new Map(range(30, 70, 10).map(gap => [gap, rounding(gap)]));
    for (const { noise } of NOISE.values()) near(noise, -(6.02 * 8 + 1.76) - db(12), 0.8, 'the noise in one channel, measured');
    const verify = gap => {
        const svg = view(), where = `neighbor ${gap} dB stronger`, bars = marked(svg, 'bar'), [[, top]] = ends(one(svg, 'level-0')), [[, low]] = ends(one(svg, 'level-80')), level = scale(top, 0, low, -80); assert.equal(bars.length, 12, 'the slice has 12 channels');
        const high = bars.map(b => level(num(b, 'y'))), said = page.say('bits-say'), own = NOISE.get(gap), over = gap > 58 ? null : Math.round(-gap + 60.7); assert.equal(high.indexOf(Math.max(...high)), 3); near(high[3], 0, 0.4, where + ', the strong station');
        if (own) { near(high[8], db(10 ** (own.weak / 10) + 10 ** (own.noise / 10)), 0.8, where + ', the weak station'); high.forEach((v, k) => { if (k !== 3 && k !== 8) near(v, own.noise, 1.2, `${where}, the noise in channel ${k + 1}`); }); }
        const told = /(\d+) dB (above|below)/.exec(said); assert(told, said); const value = (told[2] === 'below' ? -1 : 1) * told[1]; near(value, 60.7 - gap, 1, where + ', the sentence'); if (over !== null) assert.equal(told[2], 'above');
        assert.equal(/lost, and its bar is mostly noise/.test(said), 10 ** (-gap / 10) < 10 ** -6.07, said); assert.equal(/lost/.test(said), gap >= 65, said); near(num(bars[0], 'y') + num(bars[0], 'height'), low, 0.1, 'the bars stand on the axis');
        const nine = label(svg, 'weak'), four = label(svg, 'strong'); near(nine.x, num(bars[8], 'x') + num(bars[8], 'width') / 2, 12, 'the word "weak"'); near(four.x, num(bars[3], 'x') + num(bars[3], 'width') / 2, 12, 'the word "strong"');
    };
    verify(40); for (const gap of range(30, 70, 5)) { page.set('bits-neighbor', gap); verify(gap); } page.press('bits-reset'); verify(40); page.starts('bits-say');
}

// ---------- 7. The words ----------
/* The steps of the open driver, tuner_r82xx.c, for a slice of this width in Hz. */
function intermediate(width) {
    const LOW = [1700000, 1600000, 1550000, 1450000, 1200000, 900000, 700000, 550000, 450000, 350000], HP1 = 350000, HP2 = 380000; if (width > LOW[0] + HP1 + HP2) return { at: 3570000 };
    let at = 2300000, real = 0; if (width > LOW[0] + HP1) { width -= HP2; at += HP2; real += HP2; } if (width > LOW[0]) { width -= HP1; at += HP1; real += HP1; }
    let k = LOW.findIndex(v => width > v); if (k < 0) k = LOW.length; real += LOW[k - 1]; return { at: at - real / 2, real };
}
/* The second filter of the stick, from librtlsdr.c: 32 numbers at the clock of the crystal, the second half a mirror of the first. The part of the power that it lets through at a distance from the oscillator, in Hz. */
const CRYSTAL = 28800000, FIR = [-54, -36, -41, -40, -32, -14, 14, 53, 101, 156, 215, 273, 327, 372, 404, 421];
function through(hertz) {
    let sum = 0; FIR.forEach((c, k) => { sum += 2 * c * Math.cos(TURN * hertz * (15.5 - k) / CRYSTAL); }); return (sum / 2 / FIR.reduce((s, c) => s + c, 0)) ** 2;
}
/* The noise of 8 bits in several narrow channels beside the strong station, measured like the wide one. */
function narrow() {
    const n = 19200, step = 2 / 256, i = new Float64Array(n), q = new Float64Array(n), powers = [];
    for (let k = 0; k < n; k++) { const t = k / RATE, a = -TURN * 5e5 * t + 60 * (1 - Math.cos(TURN * 1250 * t)) + 0.3, x = 0.992 * Math.cos(a), y = 0.992 * Math.sin(a); i[k] = Math.round(x / step) * step - x; q[k] = Math.round(y / step) * step - y; }
    for (const middle of [100e3, 400e3, 700e3, 1000e3]) { let sum = 0; for (let f = middle - 6250 + 62.5; f < middle + 6250; f += 125) { let re = 0, im = 0; for (let k = 0; k < 19200; k++) { const w = TURN * f * k / RATE, c = Math.cos(w), s = Math.sin(w); re += i[k] * c + q[k] * s; im += q[k] * c - i[k] * s; } sum += (re * re + im * im) / 19200 / 19200; } powers.push(sum); }
    return db(powers.reduce((s, p) => s + p, 0) / powers.length);
}
/* The sound of the weak station, a tone of 1 kHz, beside a strong one in 8-bit numbers: how far it lies above everything else up to 15 kHz, in dB. */
function audible(gap) {
    const n = 26400, weak = 10 ** (-gap / 20), full = (1 - 2 / 256) / (1 + weak), soft = (cut, half) => Array.from({ length: 2 * half + 1 }, (_, k) => { const m = k - half; return (m ? Math.sin(TURN * cut / RATE * m) / (Math.PI * m) : 2 * cut / RATE) * (0.5 + 0.5 * Math.cos(Math.PI * m / (half + 1))); });
    const pass = (x, h) => Float64Array.from({ length: x.length - h.length + 1 }, (_, k) => { let s = 0; for (let j = 0; j < h.length; j++) s += h[j] * x[k + j]; return s; }), i = new Float64Array(n), q = new Float64Array(n), eight = v => Math.round(v * 128) / 128;
    for (let k = 0; k < n; k++) { const t = k / RATE, a = -TURN * 5e5 * t + 60 * (1 - Math.cos(TURN * 1250 * t)), b = TURN * 5e5 * t + 60 * (1 - Math.cos(TURN * 1000 * t)), x = eight(full * (Math.cos(a) + weak * Math.cos(b))), y = eight(full * (Math.sin(a) + weak * Math.sin(b))), c = Math.cos(TURN * 5e5 * t), s = Math.sin(TURN * 5e5 * t); i[k] = x * c + y * s; q[k] = y * c - x * s; }
    const h = soft(100e3, 100), I = pass(i, h), Q = pass(q, h), speed = I.slice(1).map((v, k) => Math.atan2(I[k] * Q[k + 1] - Q[k] * v, I[k] * v + Q[k] * Q[k + 1])), out = pass(speed, soft(15e3, 400)), m = Math.floor(out.length / 2400) * 2400;
    let mean = 0, c = 0, s = 0, all = 0; for (let k = 0; k < m; k++) mean += out[k] / m; for (let k = 0; k < m; k++) { const v = out[k] - mean; all += v * v / m; c += 2 * v * Math.cos(TURN * 1000 * k / RATE) / m; s += 2 * v * Math.sin(TURN * 1000 * k / RATE) / m; } const tone = (c * c + s * s) / 2; return db(tone / (all - tone));
}
let SLOW = null;
/* The things that a real stick does and the drawings do not. Every number is worked out here and then looked for in the text. */
function stick(html) {
    const page = open(html), { at, real } = intermediate(2400000), mhz = v => String(Number((v / 1e6).toFixed(3))), two = v => v.toFixed(2), items = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => plain(m[1])); assert.equal(at, 1815000); assert.equal(real, 2430000); assert.equal(intermediate(2560000).at, 3570000);
    // The oscillator, the image and the drawing of the three.
    tells(page, `${mhz(at)} MHz`, `98.1 + ${mhz(at)} = ${mhz(98.1e6 + at)} MHz`, 'slices wider than 2.43 MHz', '3.57 MHz', 'This is our reading', 'every arrow turns the wrong way', `${mhz(98.1e6 + at)} + ${mhz(at)} = ${mhz(98.1e6 + 2 * at)} MHz`); assert(98.1e6 + 1.2e6 < 98.1e6 + at, 'the whole slice lies below the oscillator');
    const strip = page.el('image-view').innerHTML, place = name => { const t = one(strip, name); return /^<circle/.test(t) ? num(t, 'cx') : num(t, 'x1'); }, spots = [['station', 98.1e6], ['oscillator', 98.1e6 + at], ['image', 98.1e6 + 2 * at]], X = scale(98.1e6, place('image-station'), 98.1e6 + at, place('image-oscillator'));
    for (const [name, f] of spots) { near(place('image-' + name), X(f), 0.1, `the ${name} in the drawing`); near(label(strip, name).x, X(f), 0.1, `the word "${name}"`); near(label(strip, mhz(f) + ' MHz').x, X(f), 0.1, `the frequency of the ${name}`); } assert.equal(texts(strip).filter(t => t.words === mhz(at) + ' MHz').length, 2, 'the two distances');
    // The converter runs at the crystal. The filter and the folding come after it.
    assert.equal(CRYSTAL / RATE, 12); assert(items.some(t => t.startsWith('One converter') && t.includes(`${CRYSTAL / 1e6} million numbers a second`)), 'the speed of the converter'); assert(items.some(t => t.includes('arithmetic') && /filters the result and thins it out to 2\.4 million pairs/.test(t) && /a station beyond the edge folds/.test(t)), 'the folding belongs to the arithmetic');
    assert(!/in front of the converter|before the converter/.test(page.words), 'the page puts the filter for the folding in front of the converter'); assert(says(page.el('stick-view').innerHTML, `${CRYSTAL / 1e6} million numbers a second`), 'the drawing of the stick');
    const part = v => ({ 2: 'half', 3: 'a third', 7: 'a seventh' })[Math.round(1 / v)]; near(through(0), 1, 1e-9, 'the filter in the middle'); near(1 / through(1.2e6), 2, 0.02, 'the filter at the edge'); near(1 / through(1.6e6), 7, 0.3, 'the filter at station C');
    tells(page, 'ideal edge', `lets ${part(through(1.2e6))} of the power through at the edge`, `With the oscillator at 97.5 MHz, it lets ${part(through(1.6e6))} of the power of C through`);
    const most = [...page.words.matchAll(/up to ([\d.]+)\s?MHz/g)].map(m => Number(m[1])); assert(most.length && most.every(v => v <= 3.2), `the page speaks of slices up to ${most} MHz`);
    // The noise, against a station that fills the range: an arrow of length 1 in steps of 2/256, for I and for Q.
    const whole = 6.02 * 8 + 1.76, exact = -db((2 / 256) ** 2 / 6), wide = db(12), voice = db(2.4e6 / 12.5e3); near(whole, exact, 0.01, 'the sum for 8 bits'); assert.equal(2.4e6 / 12.5e3, 192);
    tells(page, `6.02 × 8 + 1.76 = ${two(whole)} dB`, `${two(whole)} + ${two(wide)} = ${two(whole + wide)} dB`, `${two(whole)} + ${two(voice)} = ${two(whole + voice)} dB`, '1/192', `In one channel of 200 kHz, the rounding noise lies ${(exact + wide).toFixed(1)} dB below a station that fills the range`, `In a channel of 12.5 kHz, enough for a voice, the noise lies ${(exact + voice).toFixed(1)} dB below a station that fills the range`);
    SLOW = SLOW || { narrow: narrow(), sound: [50, 55, 60].map(audible) }; near(SLOW.narrow, -exact - voice, 1.5, 'the noise in 12.5 kHz, measured');
    assert(SLOW.sound[0] > 30 && SLOW.sound[1] < 27 && SLOW.sound[1] > 12 && SLOW.sound[2] < 10, `the sound of the weak station: ${SLOW.sound}`); tells(page, 'its sound is good at 50 dB, noisy at 55 dB and hardly usable at 60 dB');
    // AM beyond 100%. The length bounces at zero, and a part of the sound is no longer the tone. The figure ends where this begins.
    const am = volume => { const n = 2400, v = Array.from({ length: n }, (_, k) => Math.hypot(1 + volume * Math.sin(TURN * k / n), 0)), mean = v.reduce((s, x) => s + x / n, 0), all = v.reduce((s, x) => s + (x - mean) ** 2 / n, 0), tone = 2 * v.reduce((s, x, k) => s + x * Math.sin(TURN * k / n) / n, 0); return { low: Math.min(...v), rest: 1 - tone * tone / 2 / all }; };
    assert(am(1).rest < 1e-9 && am(1.3).rest > 0.02 && am(1.3).low >= 0); assert.equal(num(/<input[^>]*id="sound-volume"[^>]*>/.exec(html)[0], 'max'), 100, 'the volume goes beyond 100%'); tells(page, 'The length cannot go below zero, so it bounces, and the tone sounds distorted', 'no more than 100% downward');
    // An oscillator that misses the station by 1 kHz.
    for (const kind of ['am', 'fm']) { const good = tone(kind, 0.8, 0.001), off = good.map(([i, q], k) => { const w = TURN * 1000 * k / RATE; return [i * Math.cos(w) - q * Math.sin(w), i * Math.sin(w) + q * Math.cos(w)]; }), speed = (p, k) => Math.atan2(p[k][0] * p[k + 1][1] - p[k][1] * p[k + 1][0], p[k][0] * p[k + 1][0] + p[k][1] * p[k + 1][1]) / TURN * RATE; for (let k = 0; k < 2400; k += 37) { near(Math.hypot(...off[k]), Math.hypot(...good[k]), 1e-9, 'the length'); near(speed(off, k) - speed(good, k), 1000, 1e-3, 'the extra turns'); } }
    tells(page, 'The arrow then makes 1,000 extra turns a second. Its length stays the same');
    // The three formulas of the fold, read from the page and worked out at many angles.
    const js = s => s.replace(/\\begin\{aligned\}|\\end\{aligned\}|\\\\|&|\\quad/g, ' ').replace(/\\tfrac\{A\}\{2\}/g, '(A/2)').replace(/\\(cos|sin)\s*\\(theta|varphi)/g, 'Math.$1($2)').replace(/\\(cos|sin)\(/g, 'Math.$1(').replace(/\\(theta|varphi)/g, '$1').replace(/2theta/g, '2*theta').replace(/([AIQ)])\s*(?=Math)/g, '$1*');
    const sums = [...html.matchAll(/<div class="eq">\\\[([\s\S]*?)\\\]<\/div>/g)].map(m => js(m[1])).filter(s => /theta/.test(s)); assert.equal(sums.length, 3, 'the fold has three formulas');
    for (const s of sums) { const [l, r] = s.split('=').map(e => new Function('A', 'I', 'Q', 'theta', 'varphi', `return ${e.trim()};`)); for (let k = 0; k < 60; k++) { const A = 0.2 + k / 60, phi = k * 0.7; near(l(A, A * Math.cos(phi), A * Math.sin(phi), k * 1.3, phi), r(A, A * Math.cos(phi), A * Math.sin(phi), k * 1.3, phi), 1e-9, 'a formula of the fold: ' + s); } }
    // The rules on listening: three short sentences, no list of services and no number.
    const law = /<h3>You may not listen to everything<\/h3>\s*<p>([\s\S]*?)<\/p>/.exec(html); assert(law, 'the part about the rules'); assert(plain(law[1]).split(/\.(?:\s|$)/).filter(Boolean).length <= 3 && !/\d/.test(plain(law[1])), plain(law[1])); tells(page, 'In the US, listening to some other transmissions is against the law, even if you tell nobody', 'differ from country to country'); assert(html.includes('/uscode/text/18/2511'));
}
/* The interview case in assets/study.js. The station that it hides is worked out from both rates. */
function interview(text) {
    const at = text.indexOf('["A station that is not there"'), said = text.slice(at, text.indexOf('"]', at)); assert(at > 0); const fold = (f, rate) => { const step = TURN * (f - 98.1) / rate; return 98.1 + Math.atan2(Math.sin(step), Math.cos(step)) / TURN * rate; };
    near(fold(99.5, 2.4), 97.1, 1e-9, 'at 2.4 million'); near(fold(99.5, 2), 97.5, 1e-9, 'at 2.0 million'); assert(said.includes('97.1 + 2.4 = 99.5 MHz') && said.includes('97.5 + 2.0 = 99.5 MHz') && said.includes('Where is the station really'));
    assert(!/After the converter|in front of the converter/.test(said) && /filter has to act before the stick thins its numbers out to 2\.4 million pairs/.test(said), 'the case puts the folding into the converter');
}
function words(html) {
    const page = open(html);
    tells(page, '2.4 million × 2 × 8 = 38.4 million bits', '360° × 75/2,400 = 11.25°', '500 kHz to 1.766 GHz'); near(2.4 * 2 * 8, 38.4, 1e-9, 'the data rate'); near(360 * 75 / 2400, 11.25, 1e-9, 'the turn'); near(360 * 1.6 / 2.4, 240, 1e-9, 'the long way round');
    tells(page, 'turns by 240° from one pair to the next', '120° the other way', '0.8 MHz below'); near(seen(99.1, 97.5), -0.8, 1e-9, 'station C seen from 97.5 MHz');
    tells(page, 'examples', 'We found no public', 'A real converter adds noise of its own'); assert(!/CONFIDENTIAL|R820T_datasheet/i.test(html), 'the lesson links a confidential data sheet');
    const task = (id, value, wrong) => { const t = page.asked.find(a => a.id === id); assert(t, `no question ${id}`); near(t.expected, value, 1e-6 * value, id); for (const w of wrong) assert(Math.abs(w - value) > (t.tolerance ?? 0.05) * value, `${id} accepts ${w}`); assert((t.tolerance ?? 0.05) <= 0.05); };
    task('study-21-18-p1', 18 / 360 * 1200, [18 * 1.2, 120, 30]); task('study-21-18-p2', 101.7 - 2.4, [101.7, 98.5, 100.1, 99.1]); near(100.1 + seen(101.7, 100.1), 99.3, 1e-9, 'the folded station of the second question');
    // What a reader sees without opening anything, and the longest way from one figure to the next.
    const view = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<details>[\s\S]*?<summary>([\s\S]*?)<\/summary>[\s\S]*?<\/details>/g, ' $1 ').replace(/<div class="cp-why">[\s\S]*?<\/div>/g, ' '), count = s => plain(s).split(' ').filter(w => /[A-Za-z0-9]/.test(w)).length;
    const total = count(view); assert(total <= 1920, `${total} words in view`); for (const part of view.split(/id="(?:radio-wave|mix-flow|mix-view|turn-view|sound-view|band-view|stick-view|image-view|bits-view)"/)) assert(count(part) <= 1000, 'more than 1,000 words between two figures');
    assert(!/[—;–]/.test(plain(html).replace(/&[a-z]+;/g, '')), 'a dash or a semicolon in the text'); return total;
}

const CHECKS = { arrow, mix, turn, sound, band, bits, stick, words }, page = read(LESSON);
const PLANTED = [
    ['arrow', 'a positive phase comes later', 'Math.cos((2 * u - 1) * TURN + turned)', 'Math.cos((2 * u - 1) * TURN - turned)'],
    ['arrow', 'the arrow is longer than the wave is high', 'tip = [cx + R * size * Math.cos(phase), cy - R * size * Math.sin(phase)]', 'tip = [cx + R * Math.cos(phase), cy - R * Math.sin(phase)]'],
    ['arrow', 'earlier and later are exchanged', "degrees > 0 ? 'earlier' : 'later'", "degrees > 0 ? 'later' : 'earlier'"],
    ['mix', 'the sign of Q', 't => -Math.sin(t)', 't => Math.sin(t)'],
    ['mix', 'the middle line of Q lies on the other side', 'q = Math.sin(phase) / 2,', 'q = -Math.sin(phase) / 2,'],
    ['mix', 'the arrow is not doubled', 'const tx = cx + 2 * i * U, ty = cy - 2 * q * U;', 'const tx = cx + i * U, ty = cy - q * U;'],
    ['mix', 'I and Q are exchanged in the block diagram', "way(34, 'I', K.wire), way(142, 'Q', K.ok)", "way(34, 'Q', K.wire), way(142, 'I', K.ok)"],
    ['turn', 'the arrow turns the wrong way', 'off ? CY : CY - R * Math.sin(angle)', 'off ? CY : CY + R * Math.sin(angle)'],
    ['turn', 'the curved arrow points the wrong way', 'way = Math.sign(offset),', 'way = -Math.sign(offset),'],
    ['turn', 'the words name the wrong direction', "The arrow turns ${offset > 0 ? 'counterclockwise' : 'clockwise'}, once", "The arrow turns ${offset > 0 ? 'clockwise' : 'counterclockwise'}, once"],
    ['turn', 'without Q, the drawing still gives the side away', 'places = off && offset ? [-Math.abs(offset), Math.abs(offset)] : [offset],', 'places = [offset],'],
    ['turn', 'without Q, the tip still goes up and down', 'off ? CY : CY - R * Math.sin(angle)', 'CY - R * Math.sin(angle)'],
    ['turn', 'the arrow turns half as fast as the station needs', 'const angle = TURN * offset * t / 1000;', 'const angle = TURN * offset * t / 2000;'],
    ['turn', 'the page names another slow motion than it shows', '200,000 times slower than real', '100,000 times slower than real'],
    ['turn', 'the arrow moves by itself', 'offset = 100, off = false, time = START, running = false,', 'offset = 100, off = false, time = START, running = true,'],
    ['turn', 'a wish for less motion is ignored', 'last = null; running = !calm; draw();', 'last = null; running = true; draw();'],
    ['turn', 'the dots lie ahead of the arrow', 'tip(Math.floor(t) - k)', 'tip(Math.floor(t) + k)'],
    ['sound', 'AM and FM are exchanged', "const am = get('sound-am').checked,", "const am = !get('sound-am').checked,"],
    ['sound', 'the word stands beside the wrong curve', 'says(20, am && loud)', 'says(20, !am && loud)'],
    ['sound', 'the deviation is twice as large', 'turned({ tones: [[1000, volume]] }, t)', 'turned({ tones: [[1000, 2 * volume]] }, t)'],
    ['sound', 'the turning speed has the wrong sign', 'step / TURN * RATE / 1000]', '-step / TURN * RATE / 1000]'],
    ['band', 'the slice is half as wide', 'const L = X(at - HALF), R = X(at + HALF);', 'const L = X(at - HALF / 2), R = X(at + HALF / 2);'],
    ['band', 'a station is folded to the wrong side', 'f = far - 2 * HALF * Math.round(far / (2 * HALF)),', 'f = Math.abs(far) > HALF ? 2 * HALF * Math.sign(far) - far : far,'],
    ['band', 'the pairs turn the wrong way', 'q[n] += s.size * Math.sin(angle);', 'q[n] -= s.size * Math.sin(angle);'],
    ['band', 'Q stays on', 'if (off) pairs.q.fill(0);', ''],
    ['band', 'the lower axis names other frequencies', 'f1(at + v), { size: 13', 'f1(at - v), { size: 13'],
    ['band', 'the picture has the rate of one side only', 'const RATE = 2.4e6,', 'const RATE = 1.2e6,'],
    ['bits', 'the numbers have 10 bits', 'STEP = 2 / 256,', 'STEP = 2 / 1024,'],
    ['bits', 'the numbers are not rounded', 'list[n] = Math.round(list[n] / STEP) * STEP;', 'list[n] = list[n];'],
    ['bits', 'the sentence counts the noise of the whole slice', 'NOISE = db(1 / (6 * 2 ** 14) / 12);', 'NOISE = db(1 / (6 * 2 ** 14));'],
    ['stick', 'the intermediate frequency of another width', '98.1 + 1.815 = 99.915 MHz', '98.1 + 3.57 = 101.67 MHz'],
    ['stick', 'the image lies one intermediate frequency above the station', '99.915 + 1.815 = 101.73 MHz', '98.1 + 1.815 = 99.915 MHz'],
    ['stick', 'the image is drawn at the oscillator', "[250, '101.73 MHz', 'image'", "[200, '101.73 MHz', 'image'"],
    ['stick', 'the converter runs at the rate of the pairs', 'turns this wave into 28.8 million numbers a second', 'turns this wave into 2.4 million numbers a second'],
    ['stick', 'the station folds at the converter', 'In this step, a station beyond the edge folds.', 'A station beyond the edge folds in the converter.'],
    ['stick', 'the filter lets everything through up to the edge', 'lets half of the power through at the edge', 'lets all of the power through at the edge'],
    ['stick', 'another part of station C', 'it lets a seventh of the power of C through', 'it lets a third of the power of C through'],
    ['stick', 'the noise in 200 kHz without its bandwidth', 'the rounding noise lies 60.7 dB below', 'the rounding noise lies 49.9 dB below'],
    ['stick', 'the noise in 12.5 kHz from rounded parts', 'the noise lies 72.8 dB below', 'the noise lies 72.7 dB below'],
    ['stick', 'the weak station sounds good until its bar is gone', 'noisy at 55 dB and hardly usable at 60 dB', 'good at 55 dB and noisy at 60 dB'],
    ['stick', 'AM beyond 100% stays clean', 'so it bounces, and the tone sounds distorted', 'so it stops there, and the tone stays clean'],
    ['stick', 'the volume goes beyond 100%', 'id="sound-volume" min="0" max="100"', 'id="sound-volume" min="0" max="130"'],
    ['stick', 'the way back has the wrong sign', 'I\\cos\\theta - Q\\sin\\theta', 'I\\cos\\theta + Q\\sin\\theta'],
    ['stick', 'listening alone looks allowed everywhere', 'listening to some other transmissions is against the law, even if you tell nobody', 'passing on some other transmissions is against the law'],
    ['stick', 'our reading looks like a fact', 'This is our reading of the open-source driver', 'This is the open-source driver'],
    ['words', 'the ideal numbers look like the real stick', 'A real converter adds noise of its own.', 'The converter adds nothing.'],
    ['words', 'the folding question accepts the station itself', 'expected: 99.3, unit: \'MHz\', tolerance: 0.0005', 'expected: 99.3, unit: \'MHz\', tolerance: 0.05'],
    ['words', 'the first answer belongs to another rate', "expected: 60, unit: 'kHz'", "expected: 120, unit: 'kHz'"]
];
signs();
let total = 0; const only = process.argv.filter(a => a in CHECKS);
for (const [name, check] of Object.entries(CHECKS)) if (!only.length || only.includes(name)) { const n = check(page); if (name === 'words') total = n; }
for (const [name, what, from, to] of PLANTED) {
    if (only.length && !only.includes(name)) continue;
    assert.equal(page.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
    assert.throws(() => CHECKS[name](page.replace(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
}
{ const text = read('assets/study.js'), good = 'The filter has to act before the stick thins its numbers out to 2.4 million pairs a second.'; interview(text); assert.equal(text.split(good).length, 2); assert.throws(() => interview(text.replace(good, 'The filter has to sit in front of the converter.')), e => e.code === 'ERR_ASSERTION', 'not noticed: the case folds in the converter'); }
{ const entry = /title: 'How can one cheap stick receive so many kinds of radio\?',\s*description: '([^']*)'/.exec(read('assets/curriculum.js')); assert(entry && /software-defined radio/i.test(entry[1]) && /\bSDR\b/.test(entry[1]), 'a search for software-defined radio or SDR does not find the lesson'); }
console.log(`PASS - lesson 21-18: ${only.length ? only.join(', ') : `34 places of two sliders for the arrow, 11 places of a station against a receiver of its own, 22 sounds, 30 slices of the band, 9 strengths of a neighbor and ${total} words in view`}. ${PLANTED.length} planted mistakes are noticed.`);

// ---------- In a browser ----------
/* What the page has to hide or to do wrong, so that the look at it fails. */
const HIDES = [
    ['turn', 'the drawing pushes the sentence out of the window', 'view.innerHTML = A.svg(320, 256,', 'view.innerHTML = A.svg(320, 560,'],
    ['turn', 'the arrow moves by itself', 'offset = 100, off = false, time = START, running = false,', 'offset = 100, off = false, time = START, running = true,'],
    ['calm', 'a wish for less motion is ignored', "matchMedia('(prefers-reduced-motion: reduce)').matches;", 'false;'],
    ['band', 'the drawing pushes the switch out of the window', 'A.svg(320, 276, `Above, three stations', 'A.svg(320, 600, `Above, three stations']
];
async function browser() {
    const { chromium } = require('playwright'), http = require('http'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    let plant = null, looked = 0;
    const server = http.createServer((q, a) => {
        const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        if (plant && f === path.join(ROOT, LESSON)) { plant.used = true; a.end(read(LESSON).replace(plant.from, () => plant.to)); } else fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] });
    const visit = async (name, act, reducedMotion = 'no-preference') => {
        const page = await app.newPage({ viewport: { width: 390, height: 664 }, serviceWorkers: 'block', reducedMotion }), errors = []; page.on('pageerror', e => errors.push(e.message));
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-21/lesson-18`); await page.waitForSelector('.lesson-content[data-module="21"][data-lesson="18"] #bits-view svg'); await page.waitForTimeout(600);
            await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'start', behavior: 'instant' }), name + '-lab'); await page.waitForTimeout(300);
            const seen = async (where, ...what) => {
                await page.waitForTimeout(100); const hidden = await page.evaluate(([what, lab]) => what.filter(selector => {
                    const e = document.querySelector(selector); if (!e) return true; const r = e.getBoundingClientRect(), box = document.getElementById(lab), free = y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return hit && box.contains(hit); };
                    return !r.height || r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !free(r.top + 1) || !free(r.bottom - 1);
                }), [what, name + '-lab']); assert.deepEqual(hidden, [], `${where}: out of view`); looked++;
            };
            const slide = (id, value) => page.evaluate(([id, value]) => { const e = document.getElementById(id); e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); }, [id, value]);
            const arm = () => page.evaluate(() => (document.getElementById('turn-arrow') || document.getElementById('turn-ball')).getAttribute('d')), wait = ms => page.waitForTimeout(ms);
            await act({ seen, slide, arm, wait, press: id => page.click('#' + id), say: async id => (await page.textContent('#' + id)).replace(/[\u00a0\u202f]/g, ' ').replace(/\u2060/g, '').trim() }); assert.deepEqual(errors, []);
        } finally { await page.close(); }
    };
    const LOOKS = {
        radio: ['radio', async ({ seen, slide }) => { for (const v of [-180, 0, 90]) { await slide('radio-phase', v); await seen('phase ' + v, '#radio-wave svg', '#radio-phase', '#radio-say'); } }],
        mix: ['mix', async ({ seen, slide }) => { for (const v of [-180, 90]) { await slide('mix-phase', v); await seen('phase ' + v, '#mix-view svg', '#mix-phase', '#mix-say'); } }],
        turn: ['turn', async ({ seen, slide, press, arm, wait, say }) => {
            const all = ['#turn-view svg', '#turn-offset', '#turn-say', '#turn-q-off', '#turn-play'], first = await arm(); await wait(400); assert.equal(await arm(), first, 'the arrow moves before anybody has touched it');
            await press('turn-play'); await wait(400); assert.notEqual(await arm(), first, 'Play does not move the arrow'); await press('turn-play'); const stood = await arm(); await wait(300); assert.equal(await arm(), stood, 'Pause does not stop the arrow');
            for (const v of [100, 20, 0, -60, -100]) { await slide('turn-offset', v); await seen(`station ${v} kHz`, ...all); } await press('turn-q-off'); await seen('without Q', ...all); assert.match(await say('turn-say'), /100 kHz above or 100 kHz below/); await slide('turn-offset', 100); await seen('without Q, above', ...all);
        }],
        calm: ['turn', async ({ slide, press, arm, wait, say }) => { assert.equal(await say('turn-play'), 'One step'); await slide('turn-offset', 60); const at = await arm(); await wait(400); assert.equal(await arm(), at, 'the arrow moves although the device asks for less motion'); await press('turn-play'); const next = await arm(); assert.notEqual(next, at); await wait(300); assert.equal(await arm(), next); }, 'reduce'],
        sound: ['sound', async ({ seen, slide, press }) => { const all = ['#sound-view svg', '#sound-say', '#sound-am', '#sound-fm', '#sound-volume']; for (const v of ['sound-am', 'sound-fm']) { await press(v); await seen(v, ...all); } await slide('sound-volume', 0); await seen('volume 0', ...all); }],
        band: ['band', async ({ seen, slide, press }) => { const all = ['#band-view svg', '#band-say', '#band-oscillator', '#band-q-off']; for (const v of [97.5, 97.9, 98.9]) { await slide('band-oscillator', v); await seen(v + ' MHz', ...all); } await slide('band-oscillator', 98.3); await press('band-q-off'); await seen('without Q', ...all); }],
        bits: ['bits', async ({ seen, slide }) => { for (const v of [30, 70]) { await slide('bits-neighbor', v); await seen(v + ' dB', '#bits-view svg', '#bits-say', '#bits-neighbor'); } }]
    };
    try {
        for (const look of Object.values(LOOKS)) await visit(...look); const good = looked;
        for (const [name, what, from, to] of HIDES) { assert.equal(page.split(from).length, 2, `"${what}" has to replace a text that occurs once`); plant = { from, to, used: false }; await assert.rejects(visit(...LOOKS[name]), e => e.code === 'ERR_ASSERTION', `not noticed in the browser: ${what}`); assert(plant.used); plant = null; }
        console.log(`PASS - in a window of 390 by 664, drawing, control and sentence are in view together at each of ${good} looks, and the arrow moves only when it is asked to. ${HIDES.length} planted mistakes are noticed.`);
    } finally { await app.close(); server.close(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error(e.message || e); process.exitCode = 1; });

#!/usr/bin/env node
'use strict';

// Lesson 38-3: the metal detector.
//
// The test knows the measured peaks, the resistivities and the data of the search head. It works everything else out by itself:
//   finder  the first figure. A ring is integrated over time, step by step, until it has settled. The phase of its answer comes from
//           two sums over one period. The field beside the middle of the coil comes from elliptic integrals, and a second time from a
//           sum over the wire. The iron ball has no face, so it answers to the sideways field too. The arrow never moves with the depth
//           or the place of the head, and the scale of the bar never moves at all.
//   loop    the two waves and the two parts of the answer of the gold ring, against the same integration.
//   coins   the six measured peaks, read back from the axis, and the six arrows.
//   ring    R, L, peak and arrow at every position of the sliders for all three alloys. L comes from an integral over the ring.
//   circuit the whole circuit over time: coils, target, amplifier, both switches and both capacitors. X, Y and the arrow have to
//           agree with the drawing and with the first figure.
//   iron    both balls. The equation for the field inside a ball is integrated from its center to its surface.
//   depth   the curves at every depth and radius, against a sum over the wire of the coil.
//   words   every number of the text that comes from a calculation, and the practice questions. Among them are a coin on its edge, the
//           ground that moves the arrow, the delay and the DC offset of a real op-amp (over time), and a large iron ball at 114 degrees.
// The angle is the lag behind a target that is only magnetic: 0 for magnetite, 90 for a pure loss, 180 for a perfect conductor.
//
//   --browser   tools/lab-tour.js uses each lab in two windows. Picture, control and sentence are in view together, and no height jumps.
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');
const ROOT = path.dirname(__dirname), FILE = 'lessons/module-38/lesson-03.html', HTML = fs.readFileSync(path.join(ROOT, FILE), 'utf8').replace(/\r\n/g, '\n');

// ---------- What the test knows ----------
const PI = Math.PI, U0 = 4e-7 * PI, F = 8170;                                         // Svatos and others, page 818
const COINS = { half: [30.61, 1.0], dollar: [26.49, 1.2], quarter: [24.26, 1.4], dime: [17.91, 2.4], cent: [19.05, 5.0], nickel: [21.21, 18] };   // mm, kHz: Davidson and others, Tables 1 and 9
const RHO = { pure: 2.214e-8, silver: 10.34e-8, copper: 14.09e-8 }, CU = 1.678e-8, FE = 9.61e-8, CUNI = 31.35e-8;   // Ho and others, at 293 K
const HEAD = { turns: [17, 190], rest: 0.1e-6, amps: 0.1, gain: 101, R: 100e3, C: 1e-6, a: 0.125 };
/* The inductance of a thin ring: the flux of its own current through a circle that ends at the wire, plus the part inside the wire. The integral is
   Neumann's formula for two circles a distance apart that stands for an even current in a round wire, a times e^(-1/4). */
function inductance(r, a) { const g = a * Math.exp(-0.25), N = 40000; let s = 0; for (let n = 0; n < N; n++) { const u = (n + 0.5) / N, q = PI * u * u, c = Math.cos(q); s += c / Math.sqrt(2 * r * r * (1 - c) + g * g) * 2 * PI * u / N; } return U0 * r * r * s; }
/* The peak of the ring, by looking for the frequency with the largest loss in a sweep of the two-winding circuit. */
const ringOf = (rho, r, a) => ({ R: rho * 2 * PI * r / (PI * a * a), L: inductance(r, a) });
/* A ring in a field of 1 T that swings as sin(wt), integrated until it has settled. Returns the parts of the voltage in a receiving loop: beside and a quarter period after magnetite. */
function settle(R, L, area, w) {
    const N = 720, h = 2 * PI / w / N, tau = L / R, periods = Math.ceil(12 * tau / (2 * PI / w)) + 2; let i = -area / L * 0, t = 0, re = 0, im = 0;
    const slope = (t, i) => (-area * w * Math.cos(w * t) - R * i) / L;
    for (let p = 0; p < periods; p++) { re = im = 0; for (let n = 0; n < N; n++, t += h) { const k1 = slope(t, i), k2 = slope(t + h / 2, i + h / 2 * k1), k3 = slope(t + h / 2, i + h / 2 * k2), k4 = slope(t + h, i + h * k3), v = slope(t, i) * area; re += v * Math.cos(w * t); im += v * Math.sin(w * t); i += h / 6 * (k1 + 2 * k2 + 2 * k3 + k4); } }
    return { re: 2 * re / N / w, loss: 2 * im / N / w };                               // v = w (re cos + loss sin)
}
/* Every coin is a ring with its outer diameter, one tenth as thick as its mean radius, with the measured peak. */
const memory = new Map(), once = (key, f) => { if (!memory.has(key)) memory.set(key, f()); return memory.get(key); };
const asRing = (mm, kHz) => { const r = mm / 2200, L = once('L' + mm, () => inductance(r, r / 10)); return { area: PI * r * r, L, R: 2 * PI * kHz * 1000 * L }; };
/* The field inside a ball: with u = r f'/f, the equation of the field becomes r u' = 2 + k^2 r^2 - u - u^2. It is integrated from the center outward. */
function ball(radius, rho, mu, hz) {
    const skin = Math.sqrt(rho / (PI * hz * U0 * mu)), s = 2 * (radius / skin) ** 2, N = Math.max(4000, Math.ceil(30 * radius / skin)), h = 1 / N; let u = [1, 0];
    const slope = (q, [x, y]) => q < 1e-9 ? [0, 0] : [(2 - x - x * x + y * y) / q, (s * q * q - y - 2 * x * y) / q], step = (a, b, k) => [a[0] + k * b[0], a[1] + k * b[1]];
    for (let n = 4; n < N; n++) { const q = n * h; if (n === 4) u = [1, s * q * q / 5]; const a = slope(q, u), b = slope(q + h / 2, step(u, a, h / 2)), c = slope(q + h / 2, step(u, b, h / 2)), d = slope(q + h, step(u, c, h)); u = [0, 1].map(i => u[i] + h / 6 * (a[i] + 2 * b[i] + 2 * c[i] + d[i])); }
    // At the surface f and (1/mu)(f + r f') continue. Outside f = r/2 + d/r^2 in units of the radius: (1 + u)/mu (1/2 + d) = 1 - d.
    const w = [(1 + u[0]) / mu, u[1] / mu], top = [1 - w[0] / 2, -w[1] / 2], low = [1 + w[0], w[1]], n = low[0] ** 2 + low[1] ** 2;
    return { re: (top[0] * low[0] + top[1] * low[1]) / n, loss: -(top[1] * low[0] - top[0] * low[1]) / n };
}
const angle = v => Math.atan2(v.loss, v.re) * 180 / PI;
/* What a target sends back at f, for one tesla at its place. The ball: a dipole of 4 pi a^3 d H. */
const target = (key, hz = F) => once(key + hz, () => {
    if (key === 'ball') { const v = ball(5e-3, FE, 200, hz), k = 4 * PI * 125e-9 / U0; return { re: v.re * k, loss: v.loss * k }; }
    const t = key === 'ring' ? Object.assign({ area: PI * 1e-4 }, ringOf(RHO.copper, 0.01, 0.001)) : asRing(...COINS[key]); return settle(t.R, t.L, t.area, 2 * PI * hz);
});
/* The upright field of a round coil beside its middle, with complete elliptic integrals from means. In tesla for one ampere and one turn. */
function field(a, x, z) {
    const m = 4 * a * x / ((a + x) ** 2 + z * z); let p = 1, q = Math.sqrt(1 - m), c = Math.sqrt(m), s = c * c / 2, two = 1; for (let n = 0; n < 40 && Math.abs(c) > 1e-15; n++) { const next = (p + q) / 2; c = (p - q) / 2; q = Math.sqrt(p * q); p = next; s += two * c * c; two *= 2; }
    const Kk = PI / 2 / p, Ee = Kk * (1 - s); return U0 / (2 * PI) / Math.sqrt((a + x) ** 2 + z * z) * (Kk + (a * a - x * x - z * z) / ((a - x) ** 2 + z * z) * Ee);
}

/* The same field in both directions, as a sum over short pieces of the wire (Biot and Savart). A ball has no face, so it answers to the upright and to the sideways part. */
const wire = (a, x, z) => once(`wire${a}/${x}/${z}`, () => { const N = 3600; let up = 0, side = 0; for (let n = 0; n < N; n++) { const p = 2 * PI * (n + 0.5) / N, d = [-Math.sin(p), Math.cos(p)], r = [x - a * Math.cos(p), -a * Math.sin(p), -z], c = Math.hypot(...r) ** 3; up += (d[0] * r[1] - d[1] * r[0]) / c; side += d[1] * r[2] / c; } return { up: up * U0 * a / 2 / N, side: side * U0 * a / 2 / N }; });
const reaches = (key, x, z) => { const w = wire(HEAD.a, x, z), up = field(HEAD.a, x, z); near(w.up / field(HEAD.a, 0, z), up / field(HEAD.a, 0, z), 1e-6, 'two ways to the upright field'); return key === 'ball' ? w.up ** 2 + w.side ** 2 : up ** 2; };

// ---------- Reading the page ----------
const near = (a, b, gap, what) => assert(Math.abs(a - b) <= gap, `${what}: ${a} and not ${b}`);
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; }, num = (tag, name) => Number(attr(tag, name));
const plain = s => s.replace(/<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|[\u00a0\u202f]/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim(), value = s => Number(s.replace('−', '-').replace(/[,%]/g, ''));
const marked = (svg, name) => [...svg.matchAll(/<(?:path|line|polygon|rect|circle|text)\b[^>]*>(?:([^<]*)<\/text>)?/g)].filter(m => attr(m[0], 'data-mark') === name).map(m => ({ tag: m[0], words: m[1] }));
const one = (svg, name) => { const all = marked(svg, name); assert.equal(all.length, 1, `${all.length} shapes are marked "${name}"`); return all[0]; };
const points = tag => (attr(tag, 'd').match(/-?[\d.]+ -?[\d.]+/g) || []).map(p => p.split(' ').map(Number));
/* The scale of an axis from its labels. All of them have to stand at their place. */
function scale(svg, name, side, read = value) {
    const all = marked(svg, name).map(t => [num(t.tag, side) - (side === 'y' ? 4 : 0), read(t.words)]); assert(all.length > 2, `the axis "${name}" has ${all.length} labels`);
    const [[p0, v0], [p1, v1]] = [all[0], all.at(-1)], per = (v1 - v0) / (p1 - p0); for (const [p, v] of all) near(v0 + (p - p0) * per, v, 0.02 * Math.abs(v1 - v0), `label of the axis "${name}"`);
    return p => v0 + (p - p0) * per;
}
const log = s => Math.log10(value(s)), axis = (svg, name) => marked(svg, name).map(t => t.tag + t.words).join();
/* The direction of a drawn arrow. 0 is right, 90 is up, 180 is left. */
const points180 = tag => Math.atan2(num(tag, 'y1') - num(tag, 'y2'), num(tag, 'x2') - num(tag, 'x1')) * 180 / PI;
function open(html) {
    const { context, document, runQueuedTasks } = createLessonContext(html), asked = [];
    applyControlDefaults(html, document);
    context.keepTask = spec => asked.push(spec); vm.runInContext('ExerciseWidget = function (host, spec) { keepTask(spec); };', context);
    for (const script of extractScripts(html)) { new vm.Script(script).runInContext(context); runQueuedTasks(); }
    const el = id => { assert(html.includes(`id="${id}"`), `there is no element #${id}`); return document.getElementById(id); };
    const fire = (id, type) => { const all = el(id)._listeners.get(type); assert(all && all.length, `#${id} does not listen for ${type}`); all.forEach(f => f({ type, target: el(id) })); };
    return { html, words: plain(html), asked, el, press: id => fire(id, 'click'), set: (id, v) => { el(id).value = String(v); fire(id, 'input'); }, text: id => plain(el(id).textContent || el(id).innerHTML), svg: id => el(id).innerHTML };
}
const tells = (page, ...lines) => { for (const line of lines) assert(page.words.includes(line), `the lesson does not say: ${line}`); };
const told = (page, sentence) => { const m = sentence.exec(page.words); assert(m, `the lesson does not say: ${sentence.source}`); return m.slice(1).map(value); };
const heard = (page, id, sentence) => { const m = sentence.exec(page.text(id)); assert(m, `#${id} says: ${page.text(id)}`); return m.slice(1).map(s => s === undefined ? s : /^−?[\d.,]+$/.test(s) ? value(s) : s); };
const starts = (page, ...ids) => { for (const id of ids) { const m = new RegExp(`id="${id}"[^>]*>([^<]*)<`).exec(page.html); assert.equal(page.text(id), plain(m[1]), `#${id}: the page begins with another text`); } };
const pressed = (page, lab, keys, on) => { for (const k of keys) assert.equal(page.el(`${lab}-${k}`).getAttribute('aria-pressed'), String(k === on), `${lab}-${k}: pressed`); };

// ---------- The first figure ----------
const ALL = ['cent', 'nickel', 'dime', 'quarter', 'half', 'dollar', 'ring', 'ball'], NAMES = { cent: 'Cent', nickel: 'Nickel', dime: 'Dime', quarter: 'Quarter', half: 'Half dollar', dollar: 'Dollar', ring: 'Gold ring', ball: 'Iron ball' };
function finder(html) {
    const page = open(html), svg = () => page.svg('det38-view'); starts(page, 'det38-say', 'det38-x-val', 'det38-z-val'); pressed(page, 'det38', ALL, 'nickel');
    const size = v => Math.hypot(v.re, v.loss), full = size(target('quarter')) * field(0.125, 0, 0.05) ** 2, labels = axis(svg(), 'bar-axis'), X = scale(svg(), 'bar-axis', 'x', log); let looks = 0;
    for (const key of ALL) {
        page.press(`det38-${key}`); pressed(page, 'det38', ALL, key); const t = target(key), right = angle(t);
        for (const [x, z] of [[0, 5], [0, 10], [0, 17], [0, 30], [6, 10], [-6, 10], [11, 8], [14, 5], [-14, 10], [20, 10], [-20, 5], [20, 30]]) {
            page.set('det38-x', x); page.set('det38-z', z); const where = `${key}, ${x} cm beside, ${z} cm deep`;
            near(points180(one(svg(), 'arrow').tag), right, 0.6, `${where}: arrow`); near(value(one(svg(), 'angle').words.replace('°', '')), right, 0.55, `${where}: number at the arrow`);
            const part = size(t) * reaches(key, Math.abs(x) / 100, z / 100) / full, bar = one(svg(), 'bar').tag, end = 10 ** X(num(bar, 'x') + num(bar, 'width'));
            if (part > 1.3e-4) near(end / 100 / part, 1, 0.05, `${where}: bar`); else assert(end / 100 < 1.5e-4, `${where}: the bar shows a signal that is not there`);
            const [name, deep, deg, shows] = heard(page, 'det38-say', /^(.+), (\d+) cm deep: the arrow points to (\d+)°\. (?:The bar shows ([\d.]+)%\.|The signal is too weak for the bar\.)/); assert.equal(name, NAMES[key]); assert.equal(deep, z); near(deg, right, 0.55, `${where}: angle in the sentence`); if (shows !== undefined) near(shows / 100 / part, 1, 0.06, `${where}: strength in the sentence`);
            const head = one(svg(), 'head').tag, middle = num(head, 'x') + num(head, 'width') / 2; near((middle - 106) / 3.2, x, 0.2, `${where}: place of the head`); assert.equal(page.text('det38-say').includes('beside it'), x !== 0, where);
            assert.equal(axis(svg(), 'bar-axis'), labels, 'the scale of the bar has moved'); looks++;
        }
    }
    return looks;
}

// ---------- One ring ----------
const SWEEP = [0.5, 1, 2, 4, 8.17, 13.6, 25, 50, 100, 200, 500];
function loop(html) {
    const page = open(html), svg = () => page.svg('loop38-view'), t = ringOf(RHO.copper, 0.01, 0.001), area = PI * 1e-4, most = area * area / t.L; starts(page, 'loop38-say', 'loop38-f-val');
    const X = scale(svg(), 'kHz-axis', 'x', log), Y = scale(svg(), 'part-axis', 'y'), labels = axis(svg(), 'kHz-axis') + axis(svg(), 'part-axis'), V = y => (58 - y) / 34, T = x => (x - 34) / 148;
    let top = [0, 0]; for (const [x, y] of points(one(svg(), 'loss').tag)) if (Y(y) > top[1]) top = [10 ** X(x), Y(y)]; near(top[0] / (t.R / 2 / PI / t.L / 1000), 1, 0.06, 'peak of the loss'); near(10 ** X(num(one(svg(), 'peak').tag, 'x1')) / (t.R / 2 / PI / t.L / 1000), 1, 0.02, 'line at the peak');
    SWEEP.forEach((f, i) => {
        page.set('loop38-f', i); assert.equal(page.text('loop38-f-val'), `${f} kHz`); const v = settle(t.R, t.L, area, 2 * PI * f * 1000), re = v.re / most, loss = v.loss / most;
        for (const [name, right] of [['now-push', -re], ['now-loss', loss]]) { const c = one(svg(), name).tag; near(10 ** X(num(c, 'cx')) / f, 1, 0.02, `${name}: frequency`); near(Y(num(c, 'cy')), right, 0.012, `${name} at ${f} kHz`); }
        for (const [name, right] of [['push', -re], ['loss', loss]]) near(Y(points(one(svg(), name).tag).reduce((a, b) => Math.abs(X(b[0]) - Math.log10(f)) < Math.abs(X(a[0]) - Math.log10(f)) ? b : a)[1]), right, 0.03, `curve "${name}" at ${f} kHz`);
        for (const [x, y] of points(one(svg(), 'ring-field').tag)) near(V(y), re * Math.cos(2 * PI * T(x)) + loss * Math.sin(2 * PI * T(x)), 0.015, `wave of the ring at ${f} kHz`); for (const [x, y] of points(one(svg(), 'coil-field').tag)) near(V(y), Math.cos(2 * PI * T(x)), 0.015, 'wave of the coil');
        near((T(num(one(svg(), 'late').tag, 'x1')) - 1) * 360, angle(v), 0.8, 'line at the peak of the ring'); const [deg, share] = heard(page, 'loop38-say', /lags by (\d+)°\. It has reached (\d+)%/); near(deg, angle(v), 0.55, `lag at ${f} kHz`); near(share, 100 * Math.hypot(re, loss), 0.6, `size at ${f} kHz`);
        assert.equal(axis(svg(), 'kHz-axis') + axis(svg(), 'part-axis'), labels, 'a scale has moved');
    });
}

// ---------- Six coins ----------
const WORKS = [1, 1.5, 2, 3, 5, 8.17, 12, 20, 30], turnAngle = (f, peak) => angle(once(`turn${f}/${peak}`, () => settle(2 * PI * peak, 1, 1, 2 * PI * f)));
function coins(html) {
    const page = open(html), svg = () => page.svg('coin38-view'); starts(page, 'coin38-say', 'coin38-f-val');
    WORKS.forEach((f, i) => {
        page.set('coin38-f', i); assert.equal(page.text('coin38-f-val'), `${f} kHz`); const X = scale(svg(), 'coin-axis', 'x', log), at = {};
        for (const [key, [, peak]] of Object.entries(COINS)) { near(10 ** X(num(one(svg(), `peak-${key}`).tag, 'cx')) / peak, 1, 0.02, `peak of the ${key}`); at[key] = turnAngle(f, peak); near(points180(one(svg(), `arrow-${key}`).tag), at[key], 0.4, `arrow of the ${key} at ${f} kHz`); }
        near(10 ** X(num(one(svg(), 'detector').tag, 'x1')) / f, 1, 0.02, 'line of the detector'); const [one1, few, two] = heard(page, 'coin38-say', /^Nickel and quarter are (\d+)° apart\. Quarter and half dollar are (?:(less than 5)|(\d+))° apart\.$/), gap = at.half - at.quarter; near(one1, at.quarter - at.nickel, 0.55, 'nickel and quarter'); if (few) assert(gap < 5.05, `quarter and half dollar are ${gap}° apart`); else { near(two, gap, 0.55, 'quarter and half dollar'); assert(gap > 4.95, 'below 5° the measured peaks do not give a number'); }
    });
}

// ---------- The ring ----------
function ring(html) {
    const page = open(html), svg = () => page.svg('ring38-view'); starts(page, 'ring38-say', 'ring38-a-val', 'ring38-r-val'); let count = 0;
    for (const alloy of Object.keys(RHO)) {
        page.press(`ring38-${alloy}`); pressed(page, 'ring38', Object.keys(RHO), alloy);
        for (const mm of [1, 1.4, 2, 2.4, 3]) for (const mean of [8, 10, 11]) {
            page.set('ring38-a', mm); page.set('ring38-r', mean); const t = once(`ring${alloy}${mm}/${mean}`, () => ringOf(RHO[alloy], mean / 1000, mm / 2000)), peak = t.R / 2 / PI / t.L / 1000, X = scale(svg(), 'coin-axis', 'x', log), where = `${alloy}, ${mm} mm, ${mean} mm`, deg = 90 + Math.atan(2 * PI * F * t.L / t.R) * 180 / PI;
            near(value(/R = ([\d.]+) mΩ/.exec(one(svg(), 'res').words)[1]) / t.R / 1000, 1, 0.006, `${where}: R`); near(value(/L = ([\d.]+) nH/.exec(one(svg(), 'ind').words)[1]) / t.L / 1e9, 1, 0.012, `${where}: L`);
            near(10 ** X(points(one(svg(), 'ring-peak').tag)[0][0]) / peak, 1, 0.03, `${where}: mark on the axis`); const [p, a, name, coin] = heard(page, 'ring38-say', /^Peak at ([\d.]+) kHz\. At 8\.17 kHz, the arrow points to (\d+)°\. The nearest coin is the (.+) at (\d+)°\.$/); near(p / peak, 1, 0.02, `${where}: peak`); near(a, deg, 0.8, `${where}: arrow`);
            const best = Object.entries(COINS).map(([key, c]) => [NAMES[key].toLowerCase(), turnAngle(8.17, c[1])]).sort((u, v) => Math.abs(u[1] - deg) - Math.abs(v[1] - deg)); assert(name === best[0][0] || Math.abs(Math.abs(best[0][1] - deg) - Math.abs(best[1][1] - deg)) < 1, `${where}: the nearest coin is the ${best[0][0]} and not the ${name}`); near(coin, best.find(b => b[0] === name)[1], 0.55, `${where}: angle of the coin`);
            const gold = one(svg(), 'gold').tag; near(num(gold, 'stroke-width') / num(gold, 'r'), mm / mean, 0.01, `${where}: the drawn ring`); count++;
        }
    }
    return count;
}

// ---------- The circuit ----------
/* Everything over time. Volts of L2, amplifier, two switches with a resistor and a capacitor. The capacitors begin near their end value, because they need thousands of periods. */
function run(key, offset = 0) {
    const w = 2 * PI * F, N = 1440, h = 2 * PI / w / N, b = HEAD.turns.map(n => n * field(HEAD.a, 0, 0.1)), v = key === 'none' ? { re: 0, loss: 0 } : target(key), wave = t => HEAD.gain * offset + HEAD.gain * HEAD.amps * w * ((HEAD.rest + b[0] * b[1] * v.re) * Math.cos(w * t) + b[0] * b[1] * v.loss * Math.sin(w * t));
    const cap = [0, 0], shut = [t => Math.cos(w * t) > 0, t => Math.sin(w * t) > 0];
    for (let c = 0; c < 2; c++) { let gate = 0, sum = 0; for (let n = 0; n < N; n++) { const t = (n + 0.5) * h; if (shut[c](t)) { gate++; sum += wave(t); } } cap[c] = 0.9 * sum / gate; }
    for (let p = 0; p < 9000; p++) for (let c = 0; c < 2; c++) if (p < 1) for (let n = 0; n < N; n++) { const t = (n + 0.5) * h; if (shut[c](t)) cap[c] += (wave(t) - cap[c]) * h / HEAD.R / HEAD.C; } else { /* A period is linear in the start voltage: two runs give all later ones. */ const go = v0 => { let v1 = v0; for (let n = 0; n < N; n++) { const t = (n + 0.5) * h; if (shut[c](t)) v1 += (wave(t) - v1) * h / HEAD.R / HEAD.C; } return v1; }; if (p === 1) { const q = go(0), g = go(1) - q; let v1 = cap[c]; for (let k = 0; k < 9000; k++) v1 = q + g * v1; cap[c] = v1; } }
    return { X: cap[0], Y: cap[1], wave };
}
/* The lag of an amplifier with a limited gain-bandwidth product, over time: its output runs after the difference of its inputs until it has settled. */
function delay(product, gain) { const w = 2 * PI * F, N = 4000, h = 2 * PI / w / N, k = 2 * PI * product; let v = 0, c = 0, s = 0; for (let p = 0; p < 12; p++) { c = s = 0; for (let n = 0; n < N; n++) { const t = (p * N + n) * h, g = 1 - k / gain * h / 2; v = (v * g + k * h * Math.cos(w * (t + h / 2))) / (2 - g); c += v * Math.cos(w * (t + h)); s += v * Math.sin(w * (t + h)); } } return Math.atan2(s, c) * 180 / PI; }
const PUT = ['none', 'nickel', 'quarter', 'ball'];
function circuit(html) {
    const page = open(html), plan = () => page.svg('circ38-view'), chart = () => page.svg('circ38-chart'); starts(page, 'circ38-say'); pressed(page, 'circ38', PUT, 'none');
    const mv = s => value(/^[XY] (−?[\d.]+) mV$/.exec(s)[1]), empty = once('run none', () => run('none')), labels = axis(chart(), 'mv-axis'), first = open(html);
    for (const key of [...PUT.slice(1), 'none']) {
        page.press(`circ38-${key}`); pressed(page, 'circ38', PUT, key); const o = once(`run ${key}`, () => run(key)); near(mv(one(plan(), 'x').words), 1000 * o.X, 0.12, `${key}: X`); near(mv(one(plan(), 'y').words), 1000 * o.Y, 0.12, `${key}: Y`);
        const V = scale(chart(), 'mv-axis', 'y'), T = scale(chart(), 'us-axis', 'x'); near(T(330), 1e6 / F, 0.5, 'one period on the axis'); for (const [x, y] of points(one(chart(), 'amp').tag)) near(V(y), 1000 * o.wave((x - 44) / 286 / F), 0.1, `${key}: output of the amplifier`);
        for (const [mark, f] of [['s1', Math.cos], ['s2', Math.sin]]) { const bars = marked(chart(), mark).map(b => [num(b.tag, 'x'), num(b.tag, 'x') + num(b.tag, 'width')]); for (let n = 1; n < 40; n++) { const x = 44 + 286 * (n + 0.3) / 40; assert.equal(bars.some(([p, q]) => x > p && x < q), f(2 * PI * F * T(x) / 1e6) > 0, `${mark} at ${T(x)} µs`); } }
        assert.equal(axis(chart(), 'mv-axis'), labels, 'the scale has moved');
        if (key === 'none') { near(value(heardText(page, /X shows (−?[\d.]+) mV/)), 1000 * o.X, 0.06, 'rest'); assert.equal(marked(plan(), 'arrow').length, 0, 'an arrow without a target'); continue; }
        const dx = o.X - empty.X, dy = o.Y - empty.Y, deg = Math.atan2(dy, dx) * 180 / PI; near(points180(one(plan(), 'arrow').tag), deg, 0.7, `${key}: arrow`);
        const [name, sx, sy, sd] = heard(page, 'circ38-say', /^(.+), 10 cm away: X changes by (−?[\d.]+) mV and Y by (−?[\d.]+) mV\. The arrow points to (\d+)°\.$/); assert.equal(name, NAMES[key]); near(sx, 1000 * dx, 0.12, `${key}: change of X`); near(sy, 1000 * dy, 0.12, `${key}: change of Y`); near(sd, deg, 0.6, `${key}: angle`);
        first.press(`det38-${key}`); near(value(one(first.svg('det38-view'), 'angle').words.replace('°', '')), sd, 0, `${key}: the first figure and the circuit disagree`);
    }
    for (const part of ['R1 1 kΩ', 'R2 100 kΩ', 'R3 100 kΩ', 'R4 100 kΩ', 'C1 1 µF', 'C2 1 µF', 'V1 8.17 kHz']) assert(plan().replace(/&nbsp;/g, ' ').includes('>' + part + '<'), `${part} is not in the drawing`);
}
const heardText = (page, sentence) => { const m = sentence.exec(page.text('circ38-say')); assert(m, page.text('circ38-say')); return m[1]; };

// ---------- Iron ----------
const IRON = [1, 3, 8.17, 20, 50, 100, 200, 500, 1000, 3000], MU = [50, 100, 200, 500, 1000];
const zero = mu => once('zero' + mu, () => { let low = 1e3, high = 1e7; for (let k = 0; k < 18; k++) { const m = Math.sqrt(low * high); if (ball(5e-3, FE, mu, m).re > 0) low = m; else high = m; } return low / 1000; });
function iron(html) {
    const page = open(html), svg = () => page.svg('iron38-view'); starts(page, 'iron38-say', 'iron38-f-val', 'iron38-u-val');
    const X = scale(svg(), 'iron-axis', 'x', log), Y = scale(svg(), 'pull-axis', 'y'), labels = axis(svg(), 'iron-axis') + axis(svg(), 'pull-axis'), at = (name, f) => Y(points(one(svg(), name).tag).reduce((a, b) => Math.abs(X(b[0]) - Math.log10(f)) < Math.abs(X(a[0]) - Math.log10(f)) ? b : a)[1]);
    MU.forEach((mu, m) => { page.set('iron38-u', m); assert.equal(value(page.text('iron38-u-val')), mu);
        IRON.forEach((f, i) => {
            page.set('iron38-f', i); assert.equal(value(page.text('iron38-f-val').replace(' kHz', '')), f); const v = once(`fe${mu}/${f}`, () => ball(5e-3, FE, mu, f * 1000)), cu = once(`cu${f}`, () => ball(5e-3, CU, 1, f * 1000)), where = `permeability ${mu}, ${f} kHz`;
            near(Y(num(one(svg(), 'iron-dot').tag, 'cy')), v.re, 0.012, `${where}: iron`); near(Y(num(one(svg(), 'copper-dot').tag, 'cy')), cu.re, 0.012, `${where}: copper`); near(at('iron', f), v.re, 0.03, `${where}: curve of the iron`); near(at('copper', f), cu.re, 0.03, `${where}: curve of the copper`); near(X(num(one(svg(), 'iron-now').tag, 'x1')), Math.log10(f), 0.01, 'line of the frequency');
            const [does, deg, level] = heard(page, 'iron38-say', /^The iron ball (pulls the field in|pushes the field out)\. Its arrow points to (\d+)°\. The two effects balance near ([\d,]+) kHz\.$/); assert.equal(does, v.re > 0 ? 'pulls the field in' : 'pushes the field out', where); near(deg, angle(v), 0.6, `${where}: arrow`); near(level / zero(mu), 1, 0.04, `${where}: balance`);
            // The outermost line on the right: where it passes the ball, it is closer than far away if the iron pulls.
            const lines = marked(svg(), 'field').map(l => points(l.tag)).filter(l => l.length > 60 && l[0][0] > 62), far = lines.reduce((a, b) => b[0][0] > a[0][0] ? b : a), middle = far[far.length >> 1][0] - far[0][0]; if (Math.abs(v.re) > 0.08) assert(v.re > 0 ? middle < -0.3 : middle > 0.3, `${where}: the lines of the field bend the wrong way (${middle})`);
            assert.equal(axis(svg(), 'iron-axis') + axis(svg(), 'pull-axis'), labels, 'a scale has moved');
        }); });
}

// ---------- Depth ----------
const RADII = [7.5, 10, 12.5, 15, 20, 25], sent = (a, z) => { let s = 0; for (let n = 0; n < 360; n++) { const c = Math.cos(2 * PI * n / 360), dx = a * c, dy = a * Math.sin(2 * PI * n / 360), r = Math.hypot(dx, dy, z); s += a / r ** 2 * (Math.hypot(dx, dy) / r); } return (s / 360) ** 2; };
function depth(html) {
    const page = open(html), svg = () => page.svg('deep38-view'); starts(page, 'deep38-say', 'deep38-z-val', 'deep38-a-val'); const X = scale(svg(), 'cm-axis', 'x'), Y = scale(svg(), 'deep-axis', 'y', log), labels = axis(svg(), 'deep-axis') + axis(svg(), 'cm-axis'), unit = sent(12.5, 10), part = (a, z) => sent(a, z) / unit, height = tag => 10 ** (Y(num(tag, 'cy')) - 2);
    RADII.forEach((a, i) => { page.set('deep38-a', i); assert.equal(page.text('deep38-a-val'), `${a} cm`); assert.equal(marked(svg(), 'other').length, a === 12.5 ? 0 : 1, 'the curve of the 12.5 cm coil');
        for (const [name, f] of [['deep', z => part(a, z)], ['rule', z => a ** 4 / z ** 6 / unit], ...(a === 12.5 ? [] : [['other', z => part(12.5, z)]])]) for (const [x, y] of points(one(svg(), name).tag)) near(10 ** (Y(y) - 2) / f(X(x)), 1, 0.04, `curve "${name}" at ${X(x)} cm`);
        for (const z of [5, 10, 23, 40, 59, 66, 100]) { page.set('deep38-z', z); near(X(num(one(svg(), 'deep-dot').tag, 'cx')), z, 0.2, 'depth of the dot'); near(height(one(svg(), 'deep-dot').tag) / part(a, z), 1, 0.03, `dot at ${z} cm`); const [is, far] = heard(page, 'deep38-say', /^The strength is ([\d.]+)%\. The sixth power alone (?:would give ([\d.]+)%|is far too high here)\.$/), rule = a ** 4 / z ** 6 / unit; near(is / 100 / part(a, z), 1, 0.06, `${a} cm at ${z} cm`); if (far === undefined) assert(rule > 10, `${a} cm at ${z} cm: the sixth power gives ${rule}`); else { near(far / 100 / rule, 1, 0.06, 'sixth power'); assert(rule < 10.01, 'a value above the end of the scale'); } assert.equal(axis(svg(), 'deep-axis') + axis(svg(), 'cm-axis'), labels, 'a scale has moved'); }
    });
}

// ---------- The text ----------
function words(html) {
    const page = open(html), g = once('worked', () => ringOf(RHO.copper, 0.01, 0.001)), x = 2 * PI * F * g.L / g.R, tau = g.L / g.R, V2 = 2 * PI * F * HEAD.amps;
    near(told(page, /with about (\d+) times the resistivity of pure copper/)[0], CUNI / CU, 0.5, 'alloy of the nickel'); const [lo, hi] = [RHO.silver / RHO.pure, RHO.copper / RHO.pure]; const [withSilver, withCopper] = told(page, /With 25% silver, the resistivity is ([\d.]+) times that of pure gold\. With 25% copper, it is ([\d.]+) times\./); near(withSilver, lo, 0.05, 'resistivity with silver'); near(withCopper, hi, 0.05, 'resistivity with copper');
    const all = f => Object.fromEntries(Object.entries(COINS).map(([k, c]) => [k, turnAngle(f, c[1])])); const wide = f => all(f).half - all(f).dime; tells(page, 'these three arrows lie within 10° of each other. The arrow of the dollar lies between them. At 1 kHz, near their peaks, they move apart.', 'stays where it is as long as the ground gives no answer'); assert(wide(8.17) < 10 && wide(1) > 2 * wide(8.17), 'the three arrows at 1 kHz'); assert(all(8.17).dollar > all(8.17).dime && all(8.17).dollar < all(8.17).half, 'the arrow of the dollar');
    // On its edge: Davidson, Table 9, second column. The strength from two limits without resistance (a thin disc across the field, a thin plate along it), each with its own peak.
    { const a = COINS.quarter[0] / 2000, thick = 1.75e-3, q = thick / 2 / a, e = Math.sqrt(1 - q * q), along = (1 - (1 - q / e * Math.asin(e)) / e / e) / 2, share = peak => { const v = settle(2 * PI * peak, 1, 1, 2 * PI * 8.17); return Math.hypot(v.re, v.loss); };
      const [peak, points, nickel, weaker] = told(page, /On its edge, a quarter has its peak at (\d+) kHz\. Its arrow would then point to (\d+)°, below the (\d+)° of the nickel, and its answer would be about (\d+) times weaker/); assert.equal(peak, 30); near(points, turnAngle(8.17, 30), 0.5, 'quarter on its edge'); near(nickel, turnAngle(8.17, 18), 0.5, 'flat nickel'); near(weaker / (8 / 3 * a ** 3 * share(1.4) / (PI * a * a * thick / (1 - along) * share(30))), 1, 0.15, 'strength on its edge'); }
    // The ground: soil 4, target 2 and 1 from Minelab, page 10 of the file. For a coin, the part at 0 degrees is negative.
    { const [x1, y1, d1, soil, x2, y2, d2] = told(page, /A coin alone gives X = (−\d+) and Y = (\d+), so the arrow points to (\d+)°\. The ground adds (\d+) to X\. Now X = (\d+) and Y = (\d+), and the arrow points to (\d+)°/); assert.deepEqual([x1, y1, soil, x2, y2], [-2, 1, 4, 2, 1]); near(d1, angle({ re: x1, loss: y1 }), 0.5, 'coin without the ground'); near(d2, angle({ re: x1 + soil, loss: y1 }), 0.5, 'coin over the ground'); }
    { const [silver, copper, zinc] = told(page, /the ring holds (\d+)% silver, (\d+)% copper and (\d+)% zinc/); [[silver, 49], [copper, 43], [zinc, 8]].forEach(([is, part]) => near(is, part / 4, 0.5, 'alloy for casting')); near(told(page, /Below (\d+) °C, the atoms/)[0], 683 - 273.15, 1, 'ordered pattern'); }
    near(told(page, /÷ 0\.001² = ([\d.]+) mΩ/)[0], g.R * 1000, 0.003, 'R'); near(told(page, /× 0\.01 × 2\.632 = ([\d.]+) nH/)[0] / g.L / 1e9, 1, 0.003, 'L'); near(told(page, /÷ \(2π × 33\.08 nH\) = ([\d.]+) kHz/)[0], 1 / (2 * PI * tau) / 1000, 0.08, 'peak');
    const [ratio, turn, arrow] = told(page, /8\.17 ÷ 13\.56 = ([\d.]+), and arctan 0\.603 = ([\d.]+)°\. The arrow points to ([\d.]+)°/); near(ratio, x, 0.002, 'f / peak'); near(turn, Math.atan(x) * 180 / PI, 0.08, 'arctan'); near(arrow, angle(target('ring')), 0.12, 'worked angle');
    const [t, period, again] = told(page, /33\.08 nH ÷ 2\.818 mΩ = ([\d.]+) µs\. One period at 8\.17 kHz lasts ([\d.]+) µs\. Then 2π × 11\.74 ÷ 122\.4 = ([\d.]+)/); near(t, tau * 1e6, 0.06, 'L/R'); near(period, 1e6 / F, 0.05, 'period'); near(again, x, 0.002, 'second way');
    near(told(page, /it reaches about ([\d.]+) mm deep/)[0], 1000 * Math.sqrt(RHO.pure / (PI * F * U0)), 0.004, 'skin depth of gold');
    near(told(page, /× 100 mA = ([\d.]+) mV/)[0], V2 * HEAD.rest * 1000, 0.005, 'rest in L2'); near(told(page, /With nothing below the head, ([\d.]+) mV is left in L2/)[0], V2 * HEAD.rest * 1000, 0.005, 'rest in view'); near(told(page, /current of 100 mA in L1, for which V1 has to supply (\d+) V/)[0], HEAD.amps * Math.hypot(1.2, 2 * PI * F * 0.774e-3), 0.05, 'voltage of V1'); near(told(page, /shared their whole field, L2 would give ([\d.]+) V/)[0], V2 * Math.sqrt(0.774e-3 * 3.35e-3), 0.05, 'full coupling');
    const q = once('run quarter', () => run('quarter')), n = once('run none', () => run('none')), b = HEAD.turns.map(k => k * field(HEAD.a, 0, 0.1)), coin = V2 * b[0] * b[1] * Math.hypot(target('quarter').re, target('quarter').loss), deeper = (field(HEAD.a, 0, 0.1) / field(HEAD.a, 0, 0.3)) ** 2;
    const [mx, my, md] = told(page, /A quarter 10 cm away moves X by (−[\d.]+) mV and Y by \+([\d.]+) mV\. With an ideal A1, the arrow points to (\d+)°, as in the first figure/); near(mx, 1000 * (q.X - n.X), 0.12, 'X of the quarter'); near(my, 1000 * (q.Y - n.Y), 0.12, 'Y of the quarter'); near(md, angle(target('quarter')), 0.5, 'its angle');
    const [small, less, micro] = told(page, /The signal of a quarter 10 cm away is only ([\d.]+) mV, less than what the balance leaves\. At 30 cm, it is (\d+) times smaller, about (\d+) µV/); near(small, 1000 * coin, 0.006, 'quarter in L2'); near(less, deeper, 0.6, 'at 30 cm'); near(micro, 1e6 * coin / deeper, 0.5, 'at 30 cm');
    const mean = (() => { let s = 0; const N = 20000; for (let k = 0; k < N; k++) s += Math.cos(-PI / 2 + PI * (k + 0.5) / N); return s / N; })(); near(told(page, /the mean at the capacitor is ([\d.]+) times the peak/)[0], mean, 0.0006, 'mean of half a wave');
    // A real op-amp, over time.
    { const [product, gain, late, fast, left] = told(page, /has a gain-bandwidth product of ([\d.]+) MHz\. At a gain of (\d+), it would delay our signal by (\d+)°, and a nickel would point where the cent belongs\. With (\d+) MHz, (\d+)° are left/); assert.deepEqual([product, gain], [1.2, HEAD.gain]); near(late, delay(product * 1e6, gain), 0.55, 'delay of the LM358B'); near(left, delay(fast * 1e6, gain), 0.55, 'delay with 10 MHz'); near(angle(target('nickel')) + delay(product * 1e6, gain), angle(target('cent')), 1, 'the nickel with the delay and the cent'); }
    tells(page, 'Ferrite is magnetic but hardly conducts, so its arrow should stand at 0°'); near(angle(ball(5e-3, 1, 1000, F)), 0, 0.1, 'a magnetic ball that hardly conducts');
    { const [at, adds] = told(page, /An offset of (\d+) mV at the input of A1 adds (\d+) mV to X and to Y/), dc = once('run none dc', () => run('none', at / 1000)), dq = once('run quarter dc', () => run('quarter', at / 1000)); near(adds, 1000 * (dc.X - n.X), 0.5, 'offset in X'); near(adds, 1000 * (dc.Y - n.Y), 0.5, 'offset in Y'); near(1000 * (dq.X - dc.X), mx, 0.12, 'change of X with an offset'); near(1000 * (dq.Y - dc.Y), my, 0.12, 'change of Y with an offset'); }
    const spread = MU.map(mu => angle(ball(5e-3, FE, mu, F))), [least, most] = told(page, /stays between (\d+)° and (\d+)° at 8\.17 kHz/); near(least, Math.min(...spread), 0.51, 'smallest angle of iron'); near(most, Math.max(...spread), 0.51, 'largest angle of iron');
    const S = (a, z) => sent(a, z); near(S(12.5, 10) / S(12.5, 20), 10, 0.3, '10 to 20 cm'); tells(page, 'From 10 to 20 cm, its signal falls to about one tenth'); { const [radii, cm] = told(page, /The sixth power alone is good to 10% from about ([\d.]+) coil radii on, here (\d+) cm/); let z = 12.5; while (12.5 ** 4 / z ** 6 / S(12.5, z) > 1.1) z += 0.05; near(cm, z, 1, 'sixth power within 10%'); near(radii, z / 12.5, 0.06, 'sixth power in coil radii'); }
    near(told(page, /this coil gets ([\d.]+) times as much/)[0], S(25, 40) / S(12.5, 40), 0.06, '25 cm coil'); assert(S(25, 10) < S(12.5, 10), 'a large coil at 10 cm'); let best = [0, 0]; for (let a = 1; a < 2; a += 0.002) { const v = S(a, 1); if (v > best[1]) best = [a, v]; } near(told(page, /the best radius is ([\d.]+) times the depth/)[0], best[0], 0.05, 'best radius');
    near(1.12 ** 6, 2, 0.03, '12% deeper'); near(told(page, /belongs to a peak of 8\.17 kHz ÷ tan 24° = (\d+) kHz/)[0], 8.17 / Math.tan(24 * PI / 180), 0.5, 'peak from the angle');
    // The marked answer of the first choice question may not promise a peak, because a large iron ball points there too, with another peak.
    { const [wide38] = told(page, /even an iron ball about (\d+) cm wide points here/), same = once('iron at 114', () => { let low = 5e-3, high = 0.2; for (let k = 0; k < 16; k++) { const m = (low + high) / 2; if (angle(ball(m, FE, 200, F)) < 114.4) low = m; else high = m; } return low; }); near(wide38, 200 * same, 0.5, 'iron ball that points like a nickel'); assert(ball(same, FE, 200, 1300).loss > 1.5 * ball(same, FE, 200, 18000).loss, 'the peak of this ball'); assert(!page.words.includes('and its peak is near'), 'the marked answer promises a peak'); }
    const [mid, a2, a3, apart, late] = told(page, /√\(2 × 3\) = ([\d.]+) kHz\. There, the angles are ([\d.]+)° and ([\d.]+)°, so they are ([\d.]+)° apart\. At 20 kHz.*?only ([\d.]+)° apart/), gap = f => Math.atan(f / 2) - Math.atan(f / 3); let top = 0; for (let f = 1; f < 9; f += 0.001) if (gap(f) > gap(top)) top = f; near(mid, top, 0.006, 'best frequency'); near(a2, turnAngle(mid, 2), 0.5, 'part 1'); near(a3, turnAngle(mid, 3), 0.5, 'part 2'); near(apart, gap(mid) * 180 / PI, 0.5, 'difference'); near(apart, a2 - a3, 1e-9, 'the difference of the two printed angles'); near(late, gap(20) * 180 / PI, 0.5, 'at 20 kHz');
    const s = ringOf(RHO.silver, 0.01, 0.0007), [sp, sa] = told(page, /The peak is at ([\d.]+) kHz, almost that of the nickel, and the arrow points to about (\d+)°/); near(sp / (s.R / 2 / PI / s.L / 1000), 1, 0.006, 'ring with silver'); near(sa, 90 + Math.atan(2 * PI * F * s.L / s.R) * 180 / PI, 0.55, 'its arrow'); const p = ringOf(RHO.pure, 0.01, 0.001), [pa, da] = told(page, /A ring of pure gold with a wire of 2 mm points to (\d+)°, next to the dime at (\d+)°/); near(pa, 90 + Math.atan(2 * PI * F * p.L / p.R) * 180 / PI, 0.55, 'ring of pure gold'); near(da, turnAngle(8.17, 2.4), 0.55, 'dime');
    const task = (k, right) => { const t1 = page.asked.find(t2 => t2.id === `study-38-3-p${k}`); assert(t1, `question ${k} is missing`); near(t1.expected / right, 1, 0.004, `answer ${k}`); assert(t1.tolerance <= 0.05 && t1.hint && t1.solution, `question ${k}`); };
    task(1, 2e-3 / (2 * PI * 40e-9) / 1000); task(2, turnAngle(12, 6)); task(3, S(10, 20) / S(10, 30)); assert.equal(page.asked.length, 3);
}

const PARTS = { finder, loop, coins, ring, circuit, iron, depth, words };
const PLANTS = [
    ['coins', 'a wrong peak for the cent', "'Cent', 19.05, 5.0", "'Cent', 19.05, 6.0"],
    ['finder', 'a wrong peak for the nickel in the first figure', "'Nickel', 21.21, 18", "'Nickel', 21.21, 15"],
    ['finder', 'the angle changes with the depth', "degrees = lag(v), part =", "degrees = lag(v) + (z - 10) / 5, part ="],
    ['finder', 'the angle changes with the place of the head', "degrees = lag(v), part =", "degrees = lag(v) - Math.abs(x) / 4, part ="],
    ['finder', 'the field is counted one way only', "(over(x, z) ** 2 + (key === 'ball' ? aside(x, z) ** 2 : 0)) / full", 'over(x, z) * over(0, 5) / full'],
    ['finder', 'the iron ball beside the head answers to the upright field only', "(key === 'ball' ? aside(x, z) ** 2 : 0)", '0'],
    ['finder', 'a flat coin answers to the sideways field like a ball', "(key === 'ball' ? aside(x, z) ** 2 : 0)", 'aside(x, z) ** 2'],
    ['coins', 'more digits than the measured peaks have', "v < 5 ? 'less than 5' : v.toFixed(0)", 'v.toFixed(1)'],
    ['finder', 'the strength forgets the size of the coin', '(Math.PI * t.r ** 2) ** 2 / ringL(t.r, t.r / 10)', '(Math.PI * 0.011 ** 2) ** 2 / ringL(0.011, 0.0011)'],
    ['finder', 'iron points like copper', "ball(BALL, IRON, 200, kHz).map", "ball(BALL, COPPER, 1, kHz).map"],
    ['loop', 'loss and push are exchanged', 'const turn = x => [-x * x / (1 + x * x), -x / (1 + x * x)]', 'const turn = x => [-x / (1 + x * x), -x * x / (1 + x * x)]'],
    ['loop', 'the ring leads and does not lag', 'const turn = x => [-x * x / (1 + x * x), -x / (1 + x * x)]', 'const turn = x => [-x * x / (1 + x * x), x / (1 + x * x)]'],
    ['ring', 'the thickness of the wire is taken for its radius', 'a = wire / 2000', 'a = wire / 1000'],
    ['ring', 'the inductance forgets the inside of the wire', '- 1.75)', '- 2)'],
    ['ring', 'the resistivity of gold from memory', 'pure: 2.214e-8', 'pure: 2.44e-8'],
    ['ring', 'the peak without 2 pi', 'R / (2 * Math.PI * L) / 1000', 'R / L / 1000'],
    ['circuit', 'the two channels are exchanged', 'X: HOLD * peak * (REST + re), Y: HOLD * peak * -im', 'X: HOLD * peak * -im, Y: HOLD * peak * (REST + re)'],
    ['circuit', 'the switches let through a full wave', 'HOLD = 2 / Math.PI', 'HOLD = 1'],
    ['circuit', 'the balance is perfect', 'REST = 0.1e-6', 'REST = 0'],
    ['circuit', 'the gain of an inverting amplifier', 'GAIN = 1 + 100 / 1', 'GAIN = 100 / 1'],
    ['circuit', 'the second switch closes together with the first one', "[[0, 0.5]], 's2'", "[[0, 0.25], [0.75, 1]], 's2'"],
    ['circuit', 'another resistor in the drawing', 'R2 100 kΩ', 'R2 10 kΩ'],
    ['iron', 'iron without its permeability', 'v = ball(BALL, IRON, mu, f)', 'v = ball(BALL, IRON, 1, f)'],
    ['iron', 'the lines of the field bend the wrong way', 'fieldLine(from, v[0])', 'fieldLine(from, -v[0] / 2)'],
    ['iron', 'the resistivity of copper for the iron', 'IRON = 9.61e-8', 'IRON = 1.678e-8'],
    ['depth', 'the third power in place of the sixth', 'a ** 4 / (a * a + z * z) ** 3', 'a ** 2 / (a * a + z * z) ** 1.5'],
    ['depth', 'the simple rule falls with the fifth power', 'a ** 4 / z ** 6', 'a ** 4 / z ** 5'],
    ['words', 'a wrong L in the worked example', '2.632 = 33.1 nH', '2.632 = 36.1 nH'],
    ['words', 'a wrong rest in the text', '100 mA = 0.51 mV', '100 mA = 5.1 mV'],
    ['words', 'the angle without its 90 degrees', 'expected: 153.43', 'expected: 63.43'],
    ['words', 'a coin on its edge points like a flat one', 'then point to 105°', 'then point to 170°'],
    ['words', 'a coin on its edge answers almost as strongly', 'about 20 times weaker', 'about 2 times weaker'],
    ['words', 'the ground does not move the arrow', 'the arrow points to 27°', 'the arrow points to 153°'],
    ['words', 'an op-amp without delay', 'delay our signal by 35°', 'delay our signal by 3°'],
    ['words', 'the switches average the offset like a wave', 'adds 101 mV to X', 'adds 64 mV to X'],
    ['words', 'the sixth power five radii away', 'here 70 cm', 'here 62 cm'],
    ['words', 'the voltage of V1 without the inductance', 'to supply 4 V', 'to supply 1 V'],
    ['words', 'a small iron ball points like a nickel', 'about 9 cm wide', 'about 3 cm wide'],
    ['words', 'the marked answer promises a peak', 'It conducts, and that is almost all', 'It conducts, and its peak is near 18 kHz'],
];
if (require.main === module) {
    const looks = finder(HTML); loop(HTML); coins(HTML); const rings = ring(HTML); circuit(HTML); iron(HTML); depth(HTML); words(HTML);
    for (const [part, what, from, to] of PLANTS) {
        assert(HTML.split(from).length >= 2, `the planted mistake "${what}" finds nothing to replace`);
        assert.throws(() => PARTS[part](HTML.replaceAll(from, () => to)), e => e.code === 'ERR_ASSERTION', `not noticed: ${what}`);
    }
    console.log(`PASS - lesson 38-3: ${looks} places of the search head over ${ALL.length} targets, one ring at ${SWEEP.length} frequencies, six coins at ${WORKS.length}, ${rings} rings, the circuit over time with ${PUT.length} targets, ${IRON.length * MU.length} states of the balls, ${RADII.length} coils and the numbers of the text. ${PLANTS.length} planted mistakes are noticed.`);
    if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

function browser() { return require('./lab-tour')({
    root: ROOT, file: FILE, html: HTML, hash: '#module-38/lesson-3',
    labs: [['det38', ['view'], ALL, [['x', -20], ['x', 12], ['z', 5], ['z', 30]]], ['loop38', ['view'], [], [['f', 0], ['f', 10]]], ['coin38', ['view'], [], [['f', 0], ['f', 8]]], ['ring38', ['view'], Object.keys(RHO), [['a', 1], ['r', 11]]], ['circ38', ['view', 'chart'], PUT, []], ['iron38', ['view'], [], [['f', 9], ['u', 0]]], ['deep38', ['view'], [], [['z', 100], ['a', 0], ['a', 5]]]],
    plants: [
        ['the eight targets stand in three rows', '<button type="button" class="ga-step-button" style="min-width:min-content;padding-inline:2px" id="det38-ring"', '</div><div class="lc-row lc-toggles"><button type="button" class="ga-step-button" style="min-width:min-content;padding-inline:2px" id="det38-ring"', 'out of view'],
        ['a name is wider than its button', 'class="ga-step-button" style="min-width:min-content;padding-inline:2px" id="det38-half"', 'class="ga-step-button" style="min-width:0;padding-inline:2px;white-space:nowrap" id="det38-half"', 'a button is too small'],
        ['the angle below the dial makes the picture higher', "A.text(CX, CY + 15, ", "A.text(CX, CY + 19, ", 'the height jumps'],
        ['a name stands among the numbers of the depth axis', "label(58, 14, 'coil of 12.5 cm'", "label(150, 205, 'coil of 12.5 cm'", 'a row of names is torn apart']
    ]
}); }

#!/usr/bin/env node
'use strict';

// Module 27, lessons 02, 15, 16, 17, 18 and 20: overhead lines.
// 1. The shared model is compared with published tables and with calculations
//    written separately here (US-unit heat balance, exact catenary, phasors).
// 2. The figures printed in the lessons are read back and recalculated. A
//    figure that cannot be found is a failure, so rewording cannot hide it.
// 3. Each lesson's own script is run with its own controls.
// 4. The old wrong values must be gone.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const M = require('../assets/grid-line-model');
const ART = fs.readFileSync(path.join(__dirname, '../assets/grid-art.js'), 'utf8');
const SYMBOLS = fs.readFileSync(path.join(__dirname, '../assets/component-models.js'), 'utf8');
const root = path.dirname(__dirname);
const read = n => fs.readFileSync(path.join(root, 'lessons/module-27', `lesson-${n}.html`), 'utf8');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<sup>\s*([^<]*?)\s*<\/sup>/g, '^$1').replace(/<[^>]+>/g, ' ')
    .replace(/&minus;|−/g, '-').replace(/&times;/g, '×').replace(/&nbsp;/g, ' ').replace(/&deg;/g, '°').replace(/&Omega;/g, 'Ω')
    .replace(/&ndash;/g, '–').replace(/&mdash;/g, '—').replace(/&asymp;/g, '≈').replace(/&radic;/g, '√').replace(/&ge;/g, '≥')
    .replace(/&middot;/g, '·').replace(/&sup2;/g, '²').replace(/&rarr;/g, '→').replace(/\s+/g, ' ');
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
let checked = 0;
const wrong = [];
const attempt = (name, fn) => { try { fn(); } catch (e) { wrong.push(`${name}: ${e.message}`); } };
const number = s => Number(s.replace(/,/g, ''));

/* Each captured number must equal the calculated one at the precision printed. */
function figures(where, text, pattern, ...want) {
    const found = pattern.exec(text);
    if (!found) { wrong.push(`${where}: not found ${pattern}`); return; }
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => {
        const shown = found[i + 1].replace(/,/g, ''), places = (shown.split('.')[1] || '').length;
        checked++;
        if (Math.abs(Number(shown) - value) > 0.5001 * 10 ** -places) wrong.push(`${where}: printed ${shown}, calculated ${value} in ${pattern}`);
    });
}
const gone = (where, text, ...patterns) => patterns.forEach(p => { checked++; if (p.test(text)) wrong.push(`${where}: old text is back, ${p}`); });
const has = (where, text, ...patterns) => patterns.forEach(p => { checked++; if (!p.test(text)) wrong.push(`${where}: missing ${p}`); });

/* Run a lesson's script against its own controls. Returns the text it shows. */
function run(html, change = {}, width = 720) {
    const values = {}, shown = {}, drawn = [], ops = [], watch = [], view = { width };
    for (const m of html.matchAll(/<input [^>]*id="([\w-]+)"[^>]*value="([^"]*)"/g)) values[m[1]] = m[2];
    for (const m of html.matchAll(/<select id="([\w-]+)">([\s\S]*?)<\/select>/g)) values[m[1]] = /value="([^"]*)" selected/.exec(m[2])[1];
    const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'fillText') drawn.push(String(a[0])); ops.push({ does: k, a, font: t.font, align: t.textAlign, stroke: t.strokeStyle }); }, set: (t, k, v) => { t[k] = v; return true; } });
    const els = {}, canvas = new Set([...html.matchAll(/<canvas id="([\w-]+)"/g)].map(m => m[1])), ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
    const el = id => ids.has(id) ? els[id] = els[id] || {
        get value() { return values[id]; }, set value(v) { values[id] = String(v); },
        set textContent(t) { shown[id] = t; }, set innerHTML(t) { shown[id] = t; }, get innerHTML() { return shown[id] || ''; },
        width: 720, height: 300, get clientWidth() { return view.width; }, on: {}, addEventListener(k, f) { (this.on[k] = this.on[k] || []).push(f); },
        querySelector: () => null, setAttribute() {}, getContext: canvas.has(id) ? () => ctx : undefined
    } : null;
    const AD = {
        TEK_COLORS: {}, num: id => { assert(id in values, 'no control ' + id); return Number(values[id]); },
        setText: (id, t) => { assert(ids.has(id), 'no element ' + id); shown[id] = t; },
        fmt: (x, d = 3) => x >= 1e6 ? (x / 1e6).toFixed(d) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(d) + 'k' : x.toFixed(d),
        fmtInt: x => Math.round(x).toLocaleString('en-US')
    };
    const sandbox = { document: { getElementById: el }, AD, GridLine: M, console, ResizeObserver: class { constructor(f) { watch.push(f); } observe() {} } };
    sandbox.window = sandbox;
    vm.createContext(sandbox); vm.runInContext(SYMBOLS, sandbox); vm.runInContext(ART, sandbox);
    // The steps of a figure are kept as a list, so that their order can be checked.
    sandbox.GridArt.steps = (host, list) => { assert(ids.has(host), 'no element ' + host); shown[host] = list; return () => {}; };
    for (const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(s[1], sandbox);
    const set = (id, v) => { ops.length = 0; values[id] = String(v); for (const f of els[id].on.change || els[id].on.input) f(); };
    for (const [id, v] of Object.entries(change)) set(id, v);
    return { shown, values, drawn, ops, set, resize: w => { ops.length = 0; view.width = w; watch.forEach(f => f()); } };
}

/* The last drawing on a chart, read back: its labels with their boxes, its lines,
   its point and its frame. Letters are taken as 0.52 of their size wide, a little
   more than the widest measured label of the two charts. */
function chart(page) {
    const ops = page.ops.slice(page.ops.map(o => o.does).lastIndexOf('fillRect')), words = [], lines = [], dots = []; let path = [], at = null;
    for (const { does, a, font, align, stroke } of ops) {
        if (does === 'beginPath') path = []; else if (does === 'moveTo') path.push([a]); else if (does === 'lineTo') path[path.length - 1].push(a);
        else if (does === 'arc') dots.push(a); else if (does === 'stroke') path.forEach(pts => lines.push({ pts, grid: stroke === 'rgba(0,255,0,0.15)' }));
        else if (does === 'translate') at = a; else if (does === 'restore') at = null;
        else if (does === 'fillText') { const size = Number(/([\d.]+)px/.exec(font)[1]), w = 0.52 * size * String(a[0]).length, x = a[1] - w * { left: 0, center: 0.5, right: 1 }[align];
            words.push({ text: String(a[0]), size, x: a[1], y: a[2], box: at ? [at[0] - 0.75 * size, at[1] - w / 2, at[0] + 0.2 * size, at[1] + w / 2] : [x, a[2] - 0.75 * size, x + w, a[2] + 0.2 * size] }); }
    }
    const grid = lines.filter(l => l.grid).flatMap(l => l.pts), span = i => [Math.min(...grid.map(p => p[i])), Math.max(...grid.map(p => p[i]))], [x1, x2] = span(0), [y1, y2] = span(1);
    return { words, lines: lines.filter(l => !l.grid), dots, frame: [x1, y1, x2, y2] };
}
function chartFaults(page, width) {
    const { words, lines, dots, frame: F } = chart(page), out = [], far2 = (b, x, y) => Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3]));
    words.forEach(({ text, size, box: b }, i) => {
        if (size * width / 720 < 9.5) out.push(`"${text}" is ${(size * width / 720).toFixed(1)} px`);
        if (b[0] < 0 || b[1] < 0 || b[2] > 720 || b[3] > 300) out.push(`"${text}" leaves the chart`);
        const inside = b[0] > F[0] + 1 && b[2] < F[2] - 1 && b[1] > F[1] + 1 && b[3] < F[3] - 1, outside = b[2] < F[0] - 1 || b[0] > F[2] + 1 || b[3] < F[1] - 1 || b[1] > F[3] + 1;
        if (!inside && !outside) out.push(`"${text}" touches the frame`);
        for (const { text: other, box: c } of words.slice(i + 1)) if (b[0] < c[2] + 2 && c[0] < b[2] + 2 && b[1] < c[3] + 2 && c[1] < b[3] + 2) out.push(`"${text}" touches "${other}"`);
        if (lines.some(l => l.pts.slice(1).some((q, j) => { const p = l.pts[j], n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 3) || 1; for (let s = 0; s <= n; s++) if (far2(b, p[0] + (q[0] - p[0]) * s / n, p[1] + (q[1] - p[1]) * s / n) < 2) return true; return false; }))) out.push(`"${text}" touches a line`);
        if (dots.some(d => far2(b, d[0], d[1]) < d[2] + 1)) out.push(`"${text}" touches the point`);
    });
    return out;
}
/* Try every combination of settings at the width of a phone, at a middle width and at full size; report each kind of fault once. */
function chartSweep(where, html, settings) {
    const seen = new Set();
    for (const width of [340, 480, 720]) { const page = run(html, {}, width), ids = Object.keys(settings);
        const walk = i => { if (i === ids.length) { checked++; for (const f of chartFaults(page, width)) { const kind = f.replace(/[\d.,]+/g, '#'); if (!seen.has(kind)) { seen.add(kind); wrong.push(`${where} chart ${width} px wide, ${ids.map(id => page.values[id]).join(' ')}: ${f}`); } } return; }
            for (const v of settings[ids[i]]) { page.set(ids[i], v); walk(i + 1); } };
        walk(0); }
    // It is drawn again when its width changes, and at full size it keeps the sizes and margins it always had.
    const page = run(html), big = JSON.stringify(chart(page)); page.resize(340); assert(page.ops.length, where + ' chart is not drawn again on a phone'); equal(where + ' chart drawn again', chartFaults(page, 340), []); page.resize(720); equal(where + ' chart back at full size', JSON.stringify(chart(page)) === big, true);
    return chart(run(html));
}
const first = s => number(/-?[\d,]+(?:\.\d+)?/.exec(s)[0]);

/* Reading a drawing back: the elements that carry a mark, with their own
   coordinates; the captioned pictures of a row; the labels of a picture. */
const marked = (svg, name) => [...svg.matchAll(new RegExp(`<(rect|line|path|circle|text)\\b[^>]*\\sdata-mark="${name}"[^>]*>`, 'g'))].map(m => {
    const out = { tag: m[1] };
    for (const a of m[0].matchAll(/\s([a-z][a-z0-9-]*)="([^"]*)"/g)) out[a[1]] = a[2] !== '' && isFinite(a[2]) ? Number(a[2]) : a[2];
    if (out.d) out.pts = [...out.d.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(p => [Number(p[1]), Number(p[2])]);
    return out;
});
const mark = (svg, name) => { const m = marked(svg, name); assert.strictEqual(m.length, 1, `${m.length} elements marked ${name}`); return m[0]; };
const cards = html => html.split('<figure').slice(1);
const words = svg => [...svg.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(m => m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'));
const symbols = (svg, key) => (svg.match(new RegExp(`class="cm-symbol cm-${key}"`, 'g')) || []).length;
/* Open breakers: an empty box laid over the breaker symbol, as in lessons 07 to 10. */
const openAt = (where, svg, spots) => { equal(where + ', open breakers', marked(svg, 'open').map(b => [b.x + b.width / 2, b.y + b.height / 2]), spots); for (const [x, y] of spots) has(where, svg, new RegExp(`cm-breaker" transform="translate\\(${x} ${y}\\)`), />open</); };
const equal = (where, got, want) => { checked++; if (JSON.stringify(got) !== JSON.stringify(want)) wrong.push(`${where}: ${JSON.stringify(got)} instead of ${JSON.stringify(want)}`); };
const drawnAt = (where, got, want, tol) => { checked++; if (!(Math.abs(got - want) <= tol)) wrong.push(`${where}: drawn at ${got}, should be ${want}`); };

// ==================== Calculations written separately ====================
const W60 = 2 * Math.PI * 60, C_MI = 186282, MI = 1609.344;
/* Constants from mu0 and e0, not from the rounded ones in the model. */
const X10 = W60 * 2e-7 * Math.LN10 * MI, B10 = W60 * 2 * Math.PI * 8.8541878e-12 / Math.LN10 * MI;
/* Bundle radius as the geometric mean of the distances from one conductor to all the others. */
const bundle = (n, r, d) => {
    const R = d / (2 * Math.sin(Math.PI / n)); let p = r;
    for (let k = 1; k < n; k++) p *= 2 * R * Math.sin(Math.PI * k / n);
    return n === 1 ? r : Math.pow(p, 1 / n);
};
const line = (kv, spacing, n, d = 1.5) => {
    const D = spacing * Math.cbrt(2), x = X10 * Math.log10(D / bundle(n, 0.0375, d)), b = B10 / Math.log10(D / bundle(n, 1.108 / 24, d));
    return { D, x, b, zc: Math.sqrt(x / b), sil: kv * kv / Math.sqrt(x / b) };
};
/* Manufacturer's table: diameter (in), AC ohm/kft at 25 and 75 degC, catalogue amps at 25 degC ambient. */
const TABLE = { partridge: [0.642, 0.0647, 0.0774, 460], hawk: [0.858, 0.0363, 0.0434, 660], drake: [1.108, 0.0219, 0.0262, 910], cardinal: [1.196, 0.0187, 0.0230, 990], bluejay: [1.259, 0.0164, 0.0200, 1075], bittern: [1.345, 0.0145, 0.0176, 1165] };
/* USDA RUS Bulletin 1724E-200 Table D-1, summer: 104 degF ambient, 2 ft/s, conductor at 167 and 212 degF. */
const RUS = { partridge: [364, 484], hawk: [522, 701], drake: [718, 972], cardinal: [800, 1086], bittern: [944, 1289] };
const ohm = (name, t) => { const [, a, b] = TABLE[name]; return (a + (b - a) * (t - 25) / 50) * 5.28; };
/* IEEE 738 heat balance in US units: W/ft, inches, ft/h, lb. */
function heat(name, ts, ta, wind, sun = 1000) {
    const [D] = TABLE[name], tf = (ts + ta) / 2, dT = ts - ta;
    const rho = 0.0807 / (1 + 0.00367 * tf), mu = 0.00353 * Math.pow(tf + 273, 1.5) / (tf + 383.4), k = 0.00739 + 2.279e-5 * tf - 1.343e-9 * tf * tf;
    const re = D * rho * wind * 3600 / mu;
    const qc = Math.max(wind ? (1.01 + 0.371 * re ** 0.52) * k * dT : 0, wind ? 0.1695 * re ** 0.6 * k * dT : 0, 0.283 * Math.sqrt(rho) * D ** 0.75 * dT ** 1.25);
    const qr = 0.138 * D * 0.5 * (((ts + 273) / 100) ** 4 - ((ta + 273) / 100) ** 4), qs = 0.5 * sun * 0.3048 ** 2 * D / 12;
    return { wind: qc, radiated: qr, sun: qs, current: qc + qr - qs };                // W/ft
}
const amps = (name, ts, ta, wind, sun) => Math.sqrt(heat(name, ts, ta, wind, sun).current / (ohm(name, ts) / 5280));
const DRAKE = { w: 1.094, d: 1.108, rts: 31500, EA: 11.2e6 * 0.7264, a: 19e-6 };
const loaded = (ice, wind = 0, extra = 0) => Math.hypot(DRAKE.w + 1.2441 * ice * (DRAKE.d + ice), wind * (DRAKE.d + 2 * ice) / 12) + extra;
/* Exact catenary: the unstretched length of the conductor is the same in every state. */
function hang(span, T1, t2, w2 = DRAKE.w) {
    const free = (T, w, t) => { const S = 2 * T / w * Math.sinh(w * span / (2 * T)); return S / (1 + (T / DRAKE.EA)) / (1 + DRAKE.a * t); };
    const want = free(T1, DRAKE.w, 15); let lo = 200, hi = 60000;
    for (let i = 0; i < 100; i++) { const T = (lo + hi) / 2; if (free(T, w2, t2) > want) lo = T; else hi = T; }
    return { T: lo, sag: lo / w2 * (Math.cosh(w2 * span / (2 * lo)) - 1) };
}
const toGround = kv => 1.05 * kv / Math.sqrt(3), clear = (base, kv) => base + 0.4 * (toGround(kv) - 22) / 12;
const CURVE = { 50: 3, 100: 2, 150: 1.6, 200: 1.3, 250: 1.15, 300: 1 };
const curve = mi => { if (mi <= 50) return 3; if (mi > 300) return Math.sin(W60 / C_MI * 300) / Math.sin(W60 / C_MI * mi); const a = Math.floor((mi - 1e-9) / 50) * 50; return CURVE[a] + (CURVE[a + 50] - CURVE[a]) * (mi - a) / 50; };
const current = (mw, kv, pf = 1) => mw * 1e6 / (Math.sqrt(3) * kv * 1e3 * pf);

// ==================== The shared model ====================
attempt('model', () => {
    for (const [name, [d, , , catalogue]] of Object.entries(TABLE)) {
        const c = M.CONDUCTORS[name];
        close(c.diameter, d, 1e-9, name); close(M.resistance(c, 50), ohm(name, 50), 1e-9, name + ' resistance');
        close(M.ampacity(c, { ambient: 25 }) / catalogue, 1, 0.01, `${name} against the catalogue rating`);
        for (const [temp, ta, wind] of [[75, 40, 2], [100, 40, 2], [75, 40, 0], [75, 10, 10], [75, -20, 15]]) close(M.ampacity(c, { temp, ambient: ta, wind }) / amps(name, temp, ta, wind), 1, 0.006, `${name} at ${temp}/${ta}/${wind}`);
        if (RUS[name]) [75, 100].forEach((temp, i) => close(M.ampacity(c, { temp }) / RUS[name][i], 1, 0.03, `${name} against the USDA rating at ${temp}`));
    }
    const D = M.CONDUCTORS.drake;
    close(M.ampacity(D, { temp: M.conductorTemperature(D, 800), ambient: 40 }), 800, 0.01, 'settling temperature');
    for (const [n, d] of [[1, 1.5], [2, 1.5], [3, 1.5], [4, 1.5], [6, 1.25]]) for (const r of [0.0375, 0.0462]) close(M.bundleRadius(n, r), bundle(n, r, d), 1e-9, `bundle of ${n}`);
    for (const [kv, s, n, d] of [[138, 14, 1, 1.5], [345, 28, 2, 1.5], [500, 34, 3, 1.5], [765, 45, 4, 1.5], [765, 45, 6, 1.25]]) {
        const a = M.lineConstants({ spacing: s, n }), b = line(kv, s, n, d);
        close(a.x / b.x, 1, 5e-4, 'X'); close(a.b / b.b, 1, 5e-4, 'B'); close(a.zc / b.zc, 1, 5e-4, 'Zc');
        const speed = W60 / Math.sqrt(a.x * a.b) / C_MI;
        assert(speed < 1 && speed > 0.97, `waves on the ${kv} kV line travel at ${speed} of light speed`);
        close(M.chargingFromZc(kv, a.zc, 1) / M.charging(kv, a.b, 1), 1, 0.025, 'charging from Zc');
    }
    close(M.sil(765, M.lineConstants({ spacing: 45, n: 6 }).zc), 2380, 20, "AEP's published loading for six conductors");
    for (let mi = 5; mi <= 400; mi += 5) close(M.loadability(mi), curve(mi), 1e-9, `loadability at ${mi}`);
    for (const mi of [200, 300]) close(M.stabilityLimit(mi) / M.loadability(mi), 1, 0.07, `lossless-line limit at ${mi} miles`);
    close(M.stabilityLimit(400) / M.loadability(400), 1, 0.06, 'lossless-line limit at 400 miles');
    for (const [span, pct, t, ice, wind, extra] of [[1000, 0.2, 100, 0, 0, 0], [900, 0.2, 50, 0, 0, 0], [900, 0.2, 180, 0, 0, 0], [400, 0.2, 100, 0, 0, 0], [1800, 0.2, 100, 0, 0, 0], [900, 0.2, 0, 1.5, 0, 0], [1000, 0.2, -17.8, 0.5, 4, 0.3]]) {
        const w = M.conductorLoad(D, { ice, wind, extra }), T1 = pct * 31500, T = M.tension(D, span, { tension: T1, load: D.weight, temp: 15 }, { temp: t, load: w });
        const exact = hang(span, T1, t, loaded(ice, wind, extra));
        close(w / loaded(ice, wind, extra), 1, 0.001, 'load per foot'); close(T / exact.T, 1, 0.008, `tension at ${span} ft, ${t} degC`); close(M.sag(w, span, T) / exact.sag, 1, 0.012, `sag at ${span} ft, ${t} degC`);
    }
    close(M.conductorLoad(D, M.NESC_HEAVY), 2.5086, 0.001, 'USDA resultant load for Drake in the Heavy district');
    for (const [kv, road] of [[138, 23.1], [161, 23.5], [230, 24.9]]) close(M.clearance(18.5, kv) + 2.5, road, 0.051, `USDA Table 4-1, road, ${kv} kV`);
    // Receiving-end support, checked with phasors.
    const r = 6.36, x = 51.6, b = 5.86e-4, Q = M.receivingSupport({ kv: 345, mw: 900, mvar: 183, r, x, b }), v = 0.95 * 345 / Math.sqrt(3);
    const q = (183 - Q - b * (0.95 * 345) ** 2 / 2) / 3 / v, p = 300 / v;                // kA, with q positive when lagging
    close(Math.hypot(v + r * p + x * q, x * p - r * q) * Math.sqrt(3), 345, 0.01, 'sending voltage with the calculated support');
});

// ==================== Lesson 02 ====================
attempt('02', () => {
    const html = read('02'), t = plain(html), sil = (kv, z) => kv * kv / z, perMile = (kv, z) => sil(kv, z) * W60 / C_MI;
    for (const [kv, lo, hi] of [[138, 380], [230, 400], [345, 366, 280], [500, 275], [765, 265, 245]]) {
        const row = new RegExp(`${kv} kV ~([\\d–]+) Ω ~([\\d,–]+) MW ~([\\d.–]+) MVAr/mi`).exec(t);
        if (!row) { wrong.push(`02: row for ${kv} kV`); continue; }
        const z = row[1].split('–').map(number), s = row[2].split('–').map(number), q = row[3].split('–').map(number);
        z.sort((a, b) => b - a).forEach((zc, i) => {
            checked++;
            assert.strictEqual(zc, i ? hi : lo, `${kv} kV impedance`); close(s[i] / sil(kv, zc), 1, 0.015, `${kv} kV SIL`);
            close(q[i] / perMile(kv, zc), 1, 0.03, `${kv} kV charging`);
        });
    }
    figures('02', t, /\(765\/345\)² = ([\d.]+)/, (765 / 345) ** 2);
    figures('02', t, /([\d,]+)\/([\d,]+) = ([\d.]+)\. AEP/, sil(765, 255), sil(345, 297), sil(765, 255) / sil(345, 297));
    // Feeder: 4 MW at 0.9 pf over 5 miles, 5 ft equivalent spacing, 50 degC.
    const xf = X10 * Math.log10(5 / 0.0375), I = current(4, 12.47, 0.9), rr = 5 * ohm('drake', 50), xx = 5 * xf, s = Math.sin(Math.acos(0.9)), drop = I * (rr * 0.9 + xx * s), vln = 12470 / Math.sqrt(3);
    figures('02', t, /log ?10 ?\(5\/0\.0375\) = ([\d.]+) Ω\/mi/, xf);
    figures('02', t, /× 0\.9\) = ([\d.]+) A\. Z = 5\(([\d.]+) \+ j([\d.]+)\) = ([\d.]+) \+ j([\d.]+) Ω/, I, rr / 5, xf, 0.635, xx);
    figures('02', t, /= 205\.8\(([\d.]+) \+ ([\d.]+)\) = (\d+) V per phase.*?= ([\d,]+) V, so ([\d.]+)%/, 0.635 * 0.9, xx * s, drop, vln, 100 * drop / vln);
    figures('02', t, /reactive term is (\d+)% of the drop.*?A ([\d.]+) MVAr capacitor bank.*?falls to (\d+) A and the drop to about ([\d.]+)%/, 100 * xx * s / (rr * 0.9 + xx * s), 4 * Math.tan(Math.acos(0.9)), current(4, 12.47), 100 * current(4, 12.47) * rr / vln);
    figures('02', t, /about ([\d]+) MW at 365 Ω and ([\d]+) MW for a twin Drake bundle, so 700 MW is ([\d.]+) to ([\d.]+)× SIL/, sil(345, 365), line(345, 28, 2).sil, 700 / line(345, 28, 2).sil, 700 / sil(345, 365));
    // ERCOT Nodal Protocols 3.22.1.2 to 3.22.1.4: the test counts line outages, not distance.
    const pics = run(html).shown;
    has('02', pics['tl-notes'], />fewer than 14 for a generator or battery</, />six or fewer for a large load</, /December 2026/, /10&ndash;70%/, /a separate rating for interrupting it/, /reactive current times X makes the drop, and it is controlled with VArs, not with bigger conductor/, />checked if the outages it takes are:</); gone('02', html, /how close each new/, /detailed study/i);
    gone('02', html, /0\.259/, /0\.734/, /427 V/, /5\.9%/, /154\.5/, /every new interconnection/, /three or four 345/, /mine-mouth/, /CHARGING/, /0\.89/, /0\.13 MVAr/, /AD\.fmt\([^)]*, 0\)/, /0\.85\]/);
    const base = run(html).shown;
    figures('02 page', base['tl-sil'], /([\d,]+) MW/, sil(138, 380)); figures('02 page', base['tl-limit'], /([\d.]+)× SIL \(([\d,]+) MW\)/, curve(80), curve(80) * sil(138, 380));
    figures('02 page', base['tl-charge'], /([\d.]+) MVAr/, 80 * perMile(138, 380));
    for (const kv of [69, 138, 230, 345, 500, 765]) {
        const r = run(html, { 'tl-v': kv }), z = first(r.shown['tl-zc-val']), range = { 69: [366, 400], 138: [366, 405], 230: [365, 405], 345: [280, 366], 500: [233, 294], 765: [245, 266] }[kv];
        checked++; assert(z >= range[0] && z <= range[1], `02: ${kv} kV menu gives ${z} ohm`);
        assert.strictEqual(Number(r.values['tl-zc']), z, 'the slider moves with the menu'); figures('02 page', r.shown['tl-sil'], /([\d,]+) MW/, sil(kv, z));
    }
    { const full = chartSweep('02', html, { 'tl-v': [69, 138, 765], 'tl-zc': [230, 420], 'tl-len': [5, 10, 25, 40, 80, 200, 300, 350, 375, 400], 'tl-load': [0, 10, 20, 30, 50, 100, 400, 1500, 2500, 3000] });
      equal('02 chart at full size', [full.frame, [...new Set(full.words.map(w => w.size))], full.words.filter(w => /SIL$|mi|St/.test(w.text)).map(w => [w.x, w.y])], [[60, 26, 700, 258], [12], [[380, 290], [380, 16], [0, 0], [66, 258 - 232 / 3.2 - 6]]]);
      // The reader's own line is named at its point, and a point that does not fit on the scale gives its real value.
      for (const width of [340, 480, 720]) for (const len of [5, 30, 80, 200, 400]) for (const mw of [0, 20, 50, 100, 150, 1000, 3000]) {
          const c = chart(run(html, { 'tl-len': len, 'tl-load': mw }, width)), own = c.words.filter(w => /^your line/.test(w.text)), times = mw / sil(138, 380), [x, y] = c.dots[0]; equal(`02 your line at ${len} mi, ${mw} MW, ${width} px`, own.length, 1); if (own.length !== 1) continue;
          if (times > 3.2) figures('02 your line, off the scale', own[0].text, /^your line: ([\d.]+)× SIL, off the scale$/, times); else equal('02 your line', own[0].text, 'your line');
          const b = own[0].box, gap = Math.hypot(Math.max(b[0] - x, 0, x - b[2]), Math.max(b[1] - y, 0, y - b[3])), led = c.lines.some(l => l.pts.length === 2 && Math.hypot(l.pts[0][0] - x, l.pts[0][1] - y) < 8 && Math.hypot(Math.max(b[0] - l.pts[1][0], 0, l.pts[1][0] - b[2]), Math.max(b[1] - l.pts[1][1], 0, l.pts[1][1] - b[3])) < 8);
          checked++; assert(gap < 22 * 720 / width || led, `02: "your line" is ${gap.toFixed(0)} from its point at ${len} mi, ${mw} MW, ${width} px, with no line between them`);
      } }
    const own = run(html, { 'tl-v': 765, 'tl-zc': 300 }); assert.strictEqual(first(own.shown['tl-zc-val']), 300, 'the reader can still move Zc');
    // ---- The pictures ----
    // Which model: the circuits differ only in their shunt capacitors.
    const models = cards(pics['tl-models']); equal('02 models', models.length, 4);
    // Each symbol and each axis is named in the picture where it first appears.
    has('02 ends of the line', models[0], />Vs<[\s\S]*>Vr</, />sending end</, />receiving end</); has('02 profile axis', pics['tl-profile'], />voltage, pu</); has('02 Ferranti', cards(pics['tl-ferranti'])[0], /B is the line's shunt susceptance: Y = jB/);
    has('02 curve axis', pics['tl-curve'], />load the line can carry, × SIL</); has('02 whose figures', t, /squares are figures that American Electric Power \(AEP\), a large US utility, has published for its 345 kV lines/i);
    has('02 long names', t, /extra-high-voltage \(EHV\) lines, 345 kV and above/, /ACSR \(aluminum conductor, steel-reinforced; kcmil is its size, in thousands of circular mils\)/); has('02 long names', pics['tl-notes'], /Electric Reliability Council of Texas/, /Ampacity, the current a conductor can carry without overheating/);
    { const of = n => mark(pics['tl-classes'], n).fill; equal('02 key of the bars', [of('key-low'), of('key-high')], [of('low765'), of('high765')]); has('02 key of the bars', pics['tl-classes'], />lowest typical value</, />highest</); }
    gone('02 bare device numbers', pics['tl-diagram'], />52</); equal('02 both red bars are named', words(cards(pics['tl-notes'])[0]).filter(w => w === 'R').length, 2);
    equal('02 shunts in each model', models.slice(0, 3).map(c => symbols(c, 'capacitor')), [0, 2, 3]);
    // Two pieces, each with half of its own y at either end: y/2, y and y/2, which add up to 2y.
    { const of = (c, p) => words(c).filter(w => p.test(w)); equal('02 shunts of the pi model', of(models[1], /^Y/), ['Y/2', 'Y/2']); const y = of(models[2], /^y/); equal('02 shunts of two pieces in a row', y, ['y/2', 'y', 'y/2']); equal('02 two pieces hold 2y', y.reduce((s, w) => s + (w === 'y' ? 1 : 0.5), 0), symbols(models[2], 'resistor')); }
    close(80 / 1.609344, 50, 0.5, '80 km in miles'); close(250 / 1.609344, 155, 0.5, '250 km in miles'); has('02 lengths in miles as well', pics['tl-models'], /under 80 km \(50 mi\)/, /80&ndash;250 km \(50&ndash;155 mi\)/, /over 250 km \(155 mi\)/);
    equal('02 the hot conductor hangs from insulators', marked(cards(pics['tl-limits'])[0], 'clamp').length, 2);
    has('02 whose loading the squares are', pics['tl-curve'], />AEP, 345 kV,</, />per circuit</); has('02 the square above the heat limit', t, /the one at 50 miles assumes conductors that can take it/);
    equal('02 every series impedance has its resistance', models.slice(0, 3).map(c => [symbols(c, 'resistor'), symbols(c, 'inductor')]), [[1, 1], [1, 1], [2, 2]]);
    figures('02 models', models[0], /under (\d+) km \((\d+) mi\)/, 80, 50); figures('02 models', models[1], /(\d+)&ndash;(\d+) km/, 80, 250); figures('02 models', models[2], /over (\d+) km/, 250);
    // One medium line worked as three matrices must give the A, B and C that the caption prints.
    { const Z = 0.2, Y = 0.3, mul = (p, q) => [p[0] * q[0] + p[1] * q[2], p[0] * q[1] + p[1] * q[3], p[2] * q[0] + p[3] * q[2], p[2] * q[1] + p[3] * q[3]], m = mul(mul([1, 0, Y / 2, 1], [1, Z, 0, 1]), [1, 0, Y / 2, 1]);
      close(m[0], 1 + Z * Y / 2, 1e-12, 'A'); close(m[1], Z, 1e-12, 'B'); close(m[2], Y * (1 + Z * Y / 4), 1e-12, 'C'); has('02 models', models[1], /A = D = 1 \+ ZY\/2, B = Z, C = Y\(1 \+ ZY\/4\)/); }
    // A lossless line at p x SIL and unity power factor, in closed form. The page adds it up in small pieces.
    const twin = line(345, 28, 2), far = (p, mi) => { const a = Math.sqrt(twin.x * twin.b) * mi, v2 = (1 + Math.sqrt(1 - (p * Math.sin(2 * a)) ** 2)) / 2 / Math.cos(a) ** 2, i2 = p * p / v2, c = a / 2 + Math.sin(2 * a) / 4, s = a / 2 - Math.sin(2 * a) / 4;
        return { v: Math.sqrt(v2), made: twin.sil * (v2 * c + i2 * s), used: twin.sil * (i2 * c + v2 * s) }; };
    close(far(1.2, 200).v ** 2 * Math.cos(0.41) ** 2 + 1.44 / far(1.2, 200).v ** 2 * Math.sin(0.41) ** 2, 1, 0.01, 'sending end at 1.00');
    [0.5, 1, 1.2].forEach((p, i) => {
        const c = cards(pics['tl-balance'])[i], w = far(p, 200), where = `02 balance at ${p}`, curve = mark(c, 'profile').pts, made = mark(c, 'made'), used = mark(c, 'used');
        figures(where, c, />capacitance makes (\d+) MVAr</, w.made); figures(where, c, />inductance uses (\d+) MVAr</, w.used); figures(where, c, />([\d.]+)<\/text><text[^>]*>far end</, w.v);
        near2(where + ' bars', made.width / used.width, w.made / w.used, 0.01); drawnAt(where + ' curve', curve[0][1] - curve[curve.length - 1][1], 300 * (w.v - 1), 0.1);
    });
    for (const [name, p] of [['none', 0], ['sil', 1], ['over', 1.2]]) { const c = mark(pics['tl-profile'], name).pts; drawnAt(`02 profile ${name}`, (c[0][1] - c[c.length - 1][1]) / 950 + 1, far(p, 200).v, 0.0005); }
    figures('02 profile', pics['tl-profile'], />([\d.]+)<\/text><text[^>]*>no load</, far(0, 200).v); figures('02 profile', pics['tl-profile'], />([\d.]+)<\/text><text[^>]*>1\.2 × SIL</, far(1.2, 200).v);
    { const c = cards(pics['tl-ferranti']), half = twin.x * twin.b * 200 ** 2 / 2, vr = mark(c[1], 'vr'), vs = mark(c[1], 'vs'), drop = mark(c[1], 'drop'), ic = mark(c[1], 'ic');
      near2('02 Ferranti phasors', (vr.x2 - vr.x1) / (vs.x2 - vs.x1), 1 / (1 - half), 0.002); drawnAt('02 X times Ic starts at the tip of Vr', drop.x1, vr.x2, 0.05); drawnAt('02 X times Ic ends at the tip of Vs', drop.x2, vs.x2, 0.05);
      checked++; assert(ic.x1 === ic.x2 && ic.y2 < ic.y1, 'the charging current leads by 90 degrees');
      for (const mi of [100, 200, 300]) { const rise = 100 * (1 / Math.cos(Math.sqrt(twin.x * twin.b) * mi) - 1); figures('02 Ferranti growth', c[2], new RegExp(`>([\\d.]+)%</text><text[^>]*>${mi} mi`), rise); drawnAt(`02 rise at ${mi} miles`, mark(c[2], 'rise' + mi).height, 5 * rise, 0.1); }
      figures('02 exact bars, approximate formula', plain(c[2]), /bars are exact.*?approximate: at 300 miles it gives ([\d.]+)%/, 100 * (1 / (1 - twin.x * twin.b * 300 ** 2 / 2) - 1)); }
    { // Where the voltage picture meets the curve: the load, in SIL, at which a 200-mile line without support is 5% low.
      let lo = 1, hi = 1.3; for (let i = 0; i < 50; i++) { const p = (lo + hi) / 2; if (far(p, 200).v > 0.95) lo = p; else hi = p; }
      figures('02 curve against the voltage picture', t, /strong system at both ends that supplies VArs.*?supplies none.*?5% limit sooner, at about ([\d.]+)× SIL over 200 miles instead of ([\d.]+)×/, lo, curve(200)); }
    for (const [kv, z1, z2] of [[138, 380, 380], [230, 400, 400], [345, 366, 280], [500, 275, 275], [765, 265, 245]]) { near2(`02 bar at ${kv} kV`, mark(pics['tl-classes'], 'low' + kv).width / mark(pics['tl-classes'], 'low500').width, sil(kv, z1) / sil(500, 275), 0.002); near2(`02 bar at ${kv} kV, top`, mark(pics['tl-classes'], 'high' + kv).width / mark(pics['tl-classes'], 'low500').width, sil(kv, z2) / sil(500, 275), 0.002); }
    { // The planning curve, its three regions and AEP's own three points (Transmission Facts, questions 2 and 11).
      const svg = pics['tl-curve'], ax = mark(svg, 'axis').pts, X = x => (x - ax[1][0]) / 1.28, Y = y => (ax[1][1] - y) / 64, pts = mark(svg, 'curve').pts;
      pts.slice(1).forEach(p => drawnAt(`02 curve at ${X(p[0])} miles`, Y(p[1]), curve(X(p[0])), 0.01));
      equal('02 readings', marked(svg, 'reading').map(c => [Math.round(X(c.cx)), Math.round(10 * Y(c.cy)) / 10]), [[50, 3], [100, 2], [200, 1.3], [300, 1]]);
      equal('02 AEP points', marked(svg, 'aep').map(c => [Math.round(X(c.x + c.width / 2)), Math.round(10 * Y(c.y + c.height / 2)) / 10]), [[50, 3.8], [110, 1.9], [300, 1]]);
      for (const [name, from, to] of [['thermal', 0, 50], ['voltage', 50, 200], ['stability', 200, 350]]) { const r = mark(svg, name); drawnAt('02 region ' + name, X(r.x), from, 0.1); drawnAt('02 region ' + name, X(r.x + r.width), to, 0.1); assert((M.bindingLimit(to) + ' ').startsWith(name), name); } }
    { const c = cards(pics['tl-limits']), s = mark(c[2], 'vs').pts || [[mark(c[2], 'vs').x1, mark(c[2], 'vs').y1], [mark(c[2], 'vs').x2, mark(c[2], 'vs').y2]]; drawnAt('02 angle across a long line', Math.atan2(s[0][1] - s[1][1], s[1][0] - s[0][0]) * 180 / Math.PI, 35, 0.2); has('02 limits', c[2], />35°</, /30&ndash;35&deg; across the line, or about 45&deg; counting the systems at both ends \(a 30% margin\)/); close(1 - Math.sin(Math.PI / 4), 0.3, 0.01, 'margin at 45 degrees'); has('02 limits', c[1], />0\.95</); }
    { const c = cards(pics['tl-diagram']); equal('02 compensation', c.map(x => [symbols(x, 'breaker'), symbols(x, 'disconnect'), symbols(x, 'capacitor'), symbols(x, 'inductor'), symbols(x, 'ground')]), [[4, 0, 1, 1, 1], [4, 0, 1, 1, 1]]); has('02 compensation', c[0], />closed</); openAt('02 light load', c[0], [[160, 120]]); openAt('02 heavy load', c[1], [[160, 120], [300, 140]]);
      // The reactor hangs on the receiving bus, not on the line, and the series capacitor has a bypass.
      for (const x of c) has('02 reactor on the bus, bypass round the capacitor', x, /cm-busbar" transform="translate\(300 75\)/, /cm-breaker" transform="translate\(300 140\)/, /cm-inductor" transform="translate\(300 190\)/, />bypass,</, />receiving bus</); has('02 compensation', c[1], />40%</, /40% of the line's reactance/); }
    { const c = cards(pics['tl-notes']), ratio = (kv, s, n, d) => { const a = line(kv, s, n, d); return a.x / (ohm('drake', 50) / n); };
      figures('02 triangles', c[0], />X = ([\d.]+) × R</, ratio(345, 28, 2)); figures('02 triangles', c[0], />X = (\d+) × R</, ratio(765, 45, 6, 1.25)); for (const [kv, s, n, d] of [[345, 28, 2], [765, 45, 6, 1.25]]) near2(`02 triangle ${kv}`, mark(c[0], 'x' + kv).height / mark(c[0], 'r' + kv).width, ratio(kv, s, n, d), 0.02);
      drawnAt('02 measured gains', mark(c[1], 'most').width / mark(c[1], 'fixed').width, 1.7, 0.005); drawnAt('02 measured gains', mark(c[1], 'least').width / mark(c[1], 'fixed').width, 1.1, 0.005);
      const q = 345 ** 2 * twin.b * 100; figures('02 switching', c[3], /(\d+) MVAr, or (\d+) A/, q, q * 1e3 / Math.sqrt(3) / 345); equal('02 one way out left', [symbols(c[2], 'breaker'), symbols(c[2], 'disconnect'), symbols(c[2], 'capacitor'), (c[2].match(/>open</g) || []).length], [2, 0, 1, 2]);
      equal('02 switching is done by breakers', [symbols(c[3], 'breaker'), symbols(c[3], 'disconnect')], [2, 0]); has('02 switching', c[3], />closed</); openAt('02 switching', c[3], [[250, 60]]); openAt('02 two lines out of service', c[2], [[190, 95], [190, 130]]);
      has('02 the letter in the generator stands upright', c[2], /cm-generator" transform="translate\([^)]*\)"/); }
    for (const [mi, word] of [[40, /thermal/], [60, /voltage drop/], [200, /voltage drop/], [220, /stability/]]) has('02 verdict', run(html, { 'tl-len': mi, 'tl-load': 3000 }).shown['tl-verdict'], word);
});

// ==================== Lesson 15 ====================
attempt('15', () => {
    const html = read('15'), t = plain(html), A = n => amps(n, 75, 40, 2);
    for (const name of Object.keys(TABLE)) {
        const N = name[0].toUpperCase() + name.slice(1);
        figures('15 table', t, new RegExp(`${N} [\\d.]+ kcmil \\d+/7 ([\\d.]+) Ω/mi ([\\d.]+) Ω/mi ([\\d,]+) A`), ohm(name, 25), ohm(name, 50), M.ampacity(M.CONDUCTORS[name]));
        close(M.ampacity(M.CONDUCTORS[name]), A(name), 0.006 * A(name), 'table rating');
    }
    const near = (pattern, value, tol) => { const m = pattern.exec(t); checked++; if (!m || Math.abs(number(m[1]) / value - 1) > tol) wrong.push(`15: ${pattern} should be about ${value}`); };
    // ---- The pictures ----
    const pics = run(html).shown, sky = cards(pics['cd-weather']);
    [[/Still, sunny 40&nbsp;&deg;C afternoon/, 40, 0, 1000, 0.01], [/2 ft\/s breeze/, 40, 2, 1000, 0.005], [/Windy 10&nbsp;&deg;C night/, 10, 10, 0, 0.01]].forEach(([name, ta, wind, sun, tol], i) => {
        const q = heat('drake', 75, ta, wind, sun), where = `15 weather ${i + 1}`, shown = {};
        has(where, sky[i], name); near2(where, number((/>about ([\d,]+) A</.exec(sky[i]) || [0, '0'])[1]), amps('drake', 75, ta, wind, sun), tol);
        // Without wind the warm air that rises carries the heat away, and the label must say so.
        const air = wind ? 'wind' : 'rising air', other = wind ? 'rising air' : 'wind'; has(where, sky[i], new RegExp(`Out: ${air} [\\d.]+ and radiation`)); gone(where, sky[i], new RegExp(`${other} [\\d.]+`)); has(where + ', units', sky[i], />current [\d.]+ W\/ft</);
        for (const part of sun ? ['current', 'sun', 'wind', 'radiated'] : ['current', 'wind', 'radiated']) {
            shown[part] = Number((new RegExp(`>${part === 'wind' ? air : part} ([\\d.]+) W/ft<`).exec(sky[i]) || [0, NaN])[1]);
            drawnAt(`${where}, ${part}`, shown[part], q[part], 0.012 * q[part] + 0.06); drawnAt(`${where}, bar for ${part}`, mark(sky[i], part).width / 3.2, shown[part], 0.06);
        }
        { const p = mark(sky[i], 'air-arrow').pts, dx = p[3][0] - (p[0][0] + p[6][0]) / 2, dy = p[3][1] - (p[0][1] + p[6][1]) / 2; checked++; assert(wind ? dx > 20 && Math.abs(dy) < 0.1 : dy < -20 && Math.abs(dx) < 0.1, where + ': wind blows sideways, warm air rises'); }
        equal(where + ': heat in equals heat out', Math.round(10 * (shown.current + (shown.sun || 0))), Math.round(10 * (shown.wind + shown.radiated)));
        const bar = n => mark(sky[i], n); drawnAt(where + ': both bars end together', bar(sun ? 'sun' : 'current').x + bar(sun ? 'sun' : 'current').width, bar('radiated').x + bar('radiated').width, 0.05);
    });
    // Strand counts and diameters (in) from the manufacturer's table; 88 units to the inch.
    const STRANDS = { partridge: ['266.8', 26, 0.1013, 0.0788], hawk: ['477', 26, 0.1354, 0.1053], drake: ['795', 26, 0.1749, 0.1360], cardinal: ['954', 54, 0.1329, 0.1329], bluejay: ['1113', 45, 0.1573, 0.1049], bittern: ['1272', 45, 0.1681, 0.1121] };
    for (const [name, [size, al, da, ds]] of Object.entries(STRANDS)) {
        const a = marked(pics['cd-sizes'], 'al-' + name), s = marked(pics['cd-sizes'], 'st-' + name), all = [...a, ...s], c = s[0], N = name[0].toUpperCase() + name.slice(1);
        equal(`15 strands of ${name}`, [a.length, s.length], [al, 7]); drawnAt(name + ' aluminium strand', a[0].r / 44, da, 0.0003); drawnAt(name + ' steel strand', s[0].r / 44, ds, 0.0003);
        drawnAt(name + ' outside diameter', Math.max(...all.map(p => 2 * (Math.hypot(p.cx - c.cx, p.cy - c.cy) + p.r))) / 88, TABLE[name][0], 0.004);
        checked++; assert(all.every((p, i) => all.slice(i + 1).every(q => Math.hypot(p.cx - q.cx, p.cy - q.cy) > p.r + q.r - 0.03)), name + ': strands overlap');
        close(al * (1000 * da) ** 2 / 1000 / Number(size), 1, 0.004, name + ': its size is the area of its aluminium in thousands of circular mils');
        const label = new RegExp(`>${N}</text><text[^>]*>${size} kcmil, (\\d+)/7</text><text[^>]*>([\\d,]+) A<`); figures('15 sizes', pics['cd-sizes'], label, al, M.ampacity(M.CONDUCTORS[name]));
    }
    // What the size and the 26/7 mean. A circular mil is the area of a circle 0.001 in across.
    figures('15 key to the sizes', pics['cd-sizes'], />1 kcmil \(1,000 circular mils\) = ([\d.]+) mm² of aluminum</, 1000 * Math.PI / 4 * 0.0254 ** 2); has('15 key to the sizes', pics['cd-sizes'], />26\/7: 26 aluminum strands round 7 of steel</);
    has('15 full names', plain(pics['cd-families']), /Aluminum conductor, steel-reinforced\./, /all-aluminum conductor/i, /all-aluminum-alloy conductor/i, /Aluminum conductor, steel-supported\./, /Aluminum conductor, composite core/, /aluminum conductor, composite-reinforced/i, /new wire on the old structures/);
    equal('15 what each part of the conductor does', words(pics['cd-families']).filter(w => /^carries the/.test(w)), ['carries the tension', 'carries the current', 'carries the tension']);
    has('15 named in the pictures', pics['cd-bundles'], />spacer</); has('15 named in the pictures', cards(pics['cd-notes'])[1], />temperature</); has('15 named in the pictures', cards(pics['cd-field'])[0], /lines are the electric field/, /flat row 28 ft apart/, /an outer phase/);
    has('15 rating conditions in the picture', pics['cd-sizes'], />amps: 40 °C air, 2 ft\/s wind, full sun, 75 °C conductor</); has('15 rating conditions of the chart', t, /conductor is at 75 °C in full sun/);
    equal('15 ACCR has no ring round its core', marked(cards(pics['cd-families'])[3], 'ring').length + (cards(pics['cd-families'])[3].match(/<circle[^>]*r="21\.2"/g) || []).length, 0);
    has('15 what the amber figures are', words(pics['cd-bundles']).join(' '), /amber: radius of the single conductor it acts like/, /Drake\. Twin, triple and quad: 18 in between neighbors/);
    equal('15 the wires hang from insulators', marked(cards(pics['cd-notes'])[0], 'clamp').length, 2);
    has('15 terms', t, /GMR is the geometric mean radius of one conductor \(Lesson 17\)/, /The dot is the ampacity at the chosen air temperature/, /ACSR Drake, a common aluminum conductor with a steel core \(next section\)/);
    // Bundles to scale, 60 units to the foot, and the radius of the single conductor each one acts like.
    for (const [n, d] of [[1, 1.5], [2, 1.5], [3, 1.5], [4, 1.5], [6, 1.25]]) {
        const svg = pics['cd-bundles'], subs = marked(svg, 'sub' + n), req = bundle(n, 1.108 / 24, d); equal(`15 bundle of ${n}`, subs.length, n); drawnAt('15 equivalent radius', mark(svg, 'acts' + n).r / 60, req, 0.0003); figures('15 bundles', svg, new RegExp(`data-mark="inches${n}"[^>]*>([\\d.]+) in<`), 12 * req);
        if (n > 1) subs.forEach(p => drawnAt(`15 spacing in a bundle of ${n}`, Math.min(...subs.filter(q => q !== p).map(q => Math.hypot(p.cx - q.cx, p.cy - q.cy))) / 60, d, 0.0005));
    }
    has('15 the spacing of the six is an assumption', pics['cd-bundles'], />18 in</, />15 in apart,</, />assumed</);
    { const side = n => marked(pics['cd-bundles'], 'sub' + n).map(p => p.cx); [[1, 2], [2, 3], [3, 4], [4, 6]].forEach(([a, b]) => { checked++; assert(Math.min(...side(b)) - Math.max(...side(a)) >= 12, `15 bundles of ${a} and ${b} must stand apart`); }); }
    { // Average field at the surface: phase voltage over n r ln(GMD / equivalent radius).
      const c = cards(pics['cd-field']), r = 1.108 / 24, D = 28 * Math.cbrt(2), log = n => Math.log(D / bundle(n, r, 1.5)), field = n => 345 / Math.sqrt(3) / (n * r * 30.48 * log(n));
      [1, 2].forEach((n, i) => { figures('15 field', c[i], />(\d+) kV\/cm rms</, field(n)); equal('15 conductors', marked(c[i], 'conductor').length, n); });
      // Both conductors are at one voltage, so no field line runs between them: each one leaves the picture.
      marked(c[1], 'field').forEach(f => { const [x, y] = f.pts[f.pts.length - 1]; checked++; assert(x < 20 || x > 280 || y < 18 || y > 180, '15 field: a line ends between the two conductors'); });
      equal('15 field lines follow the charge', [marked(c[0], 'field').length, marked(c[1], 'field').length], [16, Math.round(16 * log(1) / log(2))]); figures('15 field', c[1], /holds (\d+)% more charge/, 100 * (log(1) / log(2) - 1)); }
    const notes = cards(pics['cd-notes']);
    for (const [name, minutes] of [['fast', 10], ['slow', 15]]) { const p = mark(notes[1], name).pts, at = p.find(q => (p[0][1] - q[1]) / 100 >= 1 - Math.exp(-1) - 1e-3); drawnAt('15 heating curve, ' + name, (at[0] - p[0][0]) / 4, minutes, 0.6); }
    has('15 notes', notes[0], /1,200 A/, /800 A/); has('15 notes', notes[1], /normal rating, a 2-hour emergency rating and a 15-minute rating/, /clearances must still hold/, /more sag and some loss of strength/); has('15 source of the kinds of rating', t, /Nodal Protocols, section 2/);
    has('15 notes', notes[2], /may lose strength/, /depending on how long/, /does not come back/, /75&nbsp;&deg;C/, /200&nbsp;&deg;C/); drawnAt('15 thermometers', mark(notes[2], 'acsr').height / mark(notes[2], 'acss').height, 75 / 200, 0.005); has('15 notes', notes[3], /can double capacity/, /right-of-way, permits or towers/);
    figures('15', t, /= ([\d,]+) A at unity power factor/, current(800, 345));
    // Heating time of Drake, from its own metal: heat stored per degree over heat lost per degree.
    const alu = 795e3 * Math.PI / 4 * 1e-6, steel = 0.7264 - alu, stored = 6.4516e-4 * (alu * 2700 * 900 * 1.02 + steel * 7780 * 480);
    const lost = T => amps('drake', T, 40, 2) ** 2 * ohm('drake', T) / MI, minutes = stored / ((lost(76) - lost(74)) / 2) / 60;
    checked++; assert(minutes > 10 && minutes < 15, `Drake time constant ${minutes} min`); has('15', notes[1], /Drake needs roughly 10&ndash;15 minutes/);
    has('15', t, /names do not follow the order of size/, /10–70%/);
    gone('15', html, /in ascending size/, /20&ndash;30%/, /catenary arithmetic/, /4-hour/, /much past/);
    near(/Two-conductor bundle gives about ([\d,]+) A/, 2 * A('drake'), 0.005); near(/at (\d+)% of its rating/, 100 * current(800, 345) / (2 * A('drake')), 0.01);
    near(/Cardinal, about ([\d,]+) A, brings that down/, 2 * A('cardinal'), 0.005); near(/brings that down to (\d+)%/, 100 * current(800, 345) / (2 * A('cardinal')), 0.01);
    const R = 0.127 * 40, loss = 3 * 700 ** 2 * R / 1e6;
    figures('15', t, /0\.127 Ω\/mi × 40 = ([\d.]+) Ω per phase/, R); figures('15', t, /× 5\.08 = ([\d.]+) MW/, loss); figures('15', t, /roughly \$([\d.]+)M a year/, loss * 8760 * 40 / 1e6);
    gone('15', html, /0\.129/, /0\.385/, /1,200 A<\/td>/, /~900/, /near 900/, /1,800 A/, /works comfortably/, /windTerm/, /in spirit/, /base: \d/, /AD\.fmt\([^)]*, ?0\)/);
    { const some = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + 10 * Math.round((b - a) * i / n / 10));
      const full = chartSweep('15', html, { 'cd-cond': ['partridge', 'bittern'], 'cd-bundle': [1, 2, 4, 6], 'cd-kv': [69, 345, 765], 'cd-wind': [0, 15], 'cd-mw': some(10, 4000, 42), 'cd-amb': [-20, 10, 50] });
      equal('15 chart at full size', [full.frame, [...new Set(full.words.map(w => w.size))], full.words.filter(w => /Amb|amp|Amps/.test(w.text)).map(w => [w.x, w.y])], [[62, 28, 698, 256], [11, 12], [[360, 17], [380, 288], [0, 0]]]); }
    const page = c => run(html, c).shown;
    for (const [c, want] of [[{}, A('drake')], [{ 'cd-wind': 0 }, amps('drake', 75, 40, 0)], [{ 'cd-wind': 15 }, amps('drake', 75, 40, 15)], [{ 'cd-amb': -20 }, amps('drake', 75, -20, 2)], [{ 'cd-cond': 'bittern', 'cd-bundle': 4 }, 4 * A('bittern')], [{ 'cd-bundle': 6 }, 6 * A('drake')]])
        near2('15 page', first(page(c)['cd-amp']), want, 0.006);
    figures('15 page', page()['cd-i'], /([\d,]+) A/, current(600, 345)); figures('15 page', page()['cd-loss'], /([\d.]+) MW\/mi/, 3 * current(600, 345) ** 2 * ohm('drake', 50) / 1e6);
    has('15 page', page({ 'cd-mw': 4000, 'cd-kv': 69 })['cd-mw-val'], /4,000 MW/); has('15 page', page()['cd-note'], /OVER AMPACITY/);
    for (const [kv, n, few] of [[345, 1, true], [345, 2, false], [500, 2, true], [500, 3, false], [765, 1, true], [765, 3, true], [765, 4, false], [765, 6, false], [230, 1, false]]) {
        checked++; assert.strictEqual(/corona down/.test(page({ 'cd-kv': kv, 'cd-bundle': n, 'cd-mw': 100 })['cd-note']), few, `15: corona note at ${kv} kV with ${n}`);
    }
});
function near2(where, got, want, tol) { checked++; if (Math.abs(got / want - 1) > tol) wrong.push(`${where}: ${got} against ${want}`); }

// ==================== Lesson 16 ====================
attempt('16', () => {
    const html = read('16'), t = plain(html);
    const base = { 'Roads, streets, driveways': 18.5, 'Open land traversed by vehicles': 18.5, 'Pedestrians only': 14.5, 'Water, no sailboats': 17, 'Railroad track': 26.5 };
    for (const [name, b] of Object.entries(base)) figures('16 table', t, new RegExp(`${name} ([\\d.]+) ft ([\\d.]+) ft ([\\d.]+) ft`), b, clear(b, 138), clear(b, 138) + 2.5);
    // USDA Bulletin 1724E-200, Table 4-1: row 7 runs from under 20 acres to over 2,000 acres. Notes A, C and E.
    figures('16 table', t, /Water with sailboats, by area ([\d.]+)–([\d.]+) ft ([\d.]+)–([\d.]+) ft ([\d.]+)–([\d.]+) ft/, 20.5, 40.5, clear(20.5, 138), clear(40.5, 138), clear(20.5, 138) + 2.5, clear(40.5, 138) + 2.5);
    has('16', t, /Army Corps of Engineers/, /rider on a horse/, /0 °F \(-18 °C\) in the Heavy district/);
    gone('16', html, /non-navigable/, /goes slack/, /real sag is greater/, /tends to read slightly high/, /Lower tension helps more/, /tallest thing the rule allows/, /every picture uses/, /round again until/);
    // From the second review: the example's own tension on the coldest day, creep, and what the symbols mean.
    // 25.8% is an as-strung tension: inside 35% initial; the 25% final limit needs creep, which the tool leaves out (NESC Rule 261H; RUS Table 9-3).
    figures('16', t, /pulled to 20% at 15 °C, which becomes ([\d.]+)% at -18 °C as strung: inside the 35% limit for a new wire/, 100 * hang(900, 6300, -18).T / DRAKE.strength);
    has('16 creep', t, /Whether it stays under 25% once years of load have stretched it needs the creep this calculator leaves out/); gone('16 dampers', t, /so in the Heavy district it needs dampers/);
    figures('16', t, /red zone is the ([\d.]+) ft that a road needs at 138 kV plus a ([\d.]+) ft design margin/, clear(18.5, 138), 2.5);
    has('16', t, /conductor of area A and elastic modulus E, going from state 1 to state 2/, /Since 2012 the NESC applies them at that temperature, unless dampers/);
    { const notes = run(html).shown['sag-notes'], wave = /<(?:polyline|path)[^>]*data-mark="wave"/.exec(notes), stem = /<line x1="([\d.]+)" y1="([\d.]+)" x2="\1" y2="[\d.]+"[^>]*data-mark="stem"/.exec(notes); checked++;
      assert(wave && stem, '16: the damper or the wave is not marked');
      const pts = [...(/(?:points|d)="([^"]+)"/.exec(wave[0]) || [])[1].matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]);
      const i = pts.findIndex(p => p[0] >= +stem[1]), [a, b] = [pts[Math.max(0, i - 1)], pts[i]], y = a[1] + (b[1] - a[1]) * (+stem[1] - a[0]) / ((b[0] - a[0]) || 1);
      close(+stem[2], y, 1, '16: the damper hangs from the conductor'); }
    has('16 page', run(html, { 'sg-span': 2000, 'sg-tension': 35, 'sg-ice': 1.5, 'sg-att': 180 }).shown['sg-verdict'], /CONDUCTOR BREAKS/);
    has('16 page', run(html).shown['sg-note'], /Creep is left out/);
    figures('16', t, /which is ([\d.]+) kV to ground, so a road crossing needs 18\.5 \+ 0\.4\(83\.7 - 22\)\/12 = ([\d.]+) ft/, toGround(138), clear(18.5, 138));
    figures('16', t, /adds roughly ([\d.]+) ft of length/, 1000 * 19e-6 * 100);
    figures('16', t, /half an inch of ice gives ([\d.]+) ft at 0 °C, against ([\d.]+) ft bare at 100 °C/, hang(900, 6300, 0, loaded(0.5)).sag, hang(900, 6300, 100).sag);
    figures('16', t, /48,000 = ([\d.]+) ft/, 1.094 * 800 ** 2 / 48000); figures('16', t, /so 4×: ([\d.]+) ft/, 1.094 * 1600 ** 2 / 48000);
    gone('16', html, /0&ndash;750 V/, /15\.5 ft/, /~23 ft|~31 ft|~20 ft/, /\* 0\.35/, /2\.3 ft/, /23&times;10/, /Math\.max\(500/, /AD\.fmt\([^)]*, ?0\)/);
    // The calculator works with one span. Between two anchors, spans of different length share one tension, that of the ruling span.
    has('16 single span', t, /treats the span as a line of its own\. In a row of shorter spans, the same span sags more when the wire is hot\./);
    for (const others of [1, 4, 40]) for (const hot of [50, 100]) {
        const ruling = Math.sqrt((others * 500 ** 3 + 1000 ** 3) / (others * 500 + 1000)), alone = hang(1000, 6300, hot).sag, row = 1.094 * 1000 ** 2 / (8 * hang(ruling, 6300, hot).T);
        checked++; if (!(row > alone + 0.5)) wrong.push(`16 single span: ${row} ft in a row of ${others} against ${alone} ft alone`);
    }
    has('16', t, /over 750 V to 22 kV/, /line-to-line voltage by mistake/);
    const page = c => run(html, c).shown;

    // The pictures. Heights are read back off the drawing, in feet, and compared
    // with Table 4-1 and note F (basic clearance = tallest load + 4.5 ft).
    const rectOf = (svg, name) => { const m = new RegExp(`<rect x="[-\\d.]+" y="([-\\d.]+)" width="[-\\d.]+" height="([-\\d.]+)"[^>]*data-mark="${name}"`).exec(svg); assert(m, '16: no ' + name + ' in the stack'); return { top: Number(m[1]), bottom: Number(m[1]) + Number(m[2]) }; };
    const reference = [14, 10, 12.5, null, 22];
    for (const kv of [69, 138, 230, 345, 500, 765]) for (const lake of [20.5, 28.5, 34.5, 40.5]) {
        const out = page({ 'cl-kv': kv, 'cl-lake': lake }), cards = out['cl-scene'].split('<figure').slice(2);
        assert.strictEqual(cards.length, 5, '16: five crossings');
        cards.forEach((card, i) => {
            const b = [18.5, 14.5, 17, lake, 26.5][i], ground = Number(/<line x1="36" y1="([\d.]+)"[^>]*data-mark="ground"/.exec(card)[1]), ft = y => (ground - y) / 3.4, where = `16 crossing ${i + 1} at ${kv} kV`;
            const part = n => rectOf(card, n), hung = /data-mark="conductor"/.test(card) && /<path d="M 56 ([\d.]+) Q [\d.]+ ([\d.]+) 206 [\d.]+"[^>]*data-mark="conductor"/.exec(card);
            close(ft(part('load').bottom), 0, 0.02, where + ': starts at the ground'); close(ft(part('load').top), reference[i] || lake - 4.5, 0.02, where + ': tallest load');
            close(ft(part('base').top), b, 0.02, where + ': basic clearance'); close(ft(part('adder').top), clear(b, kv), 0.02, where + ': minimum'); close(ft(part('margin').top), clear(b, kv) + 2.5, 0.02, where + ': design height');
            assert(hung, where + ': no conductor'); close(ft((Number(hung[1]) + Number(hung[2])) / 2), clear(b, kv) + 2.5, 0.02, where + ': lowest point of the conductor');
            figures(where, card, /= <b>([\d.]+) ft<\/b> minimum, <b>([\d.]+) ft<\/b>/, clear(b, kv), clear(b, kv) + 2.5);
            const art = /data-height="([\d.]+)"/.exec(card); close(Number(art[1]) / 3.4, [14, 6, 12.5, lake - 4.5, 16][i], 0.02, where + ': height of the vehicle');
        });
        const why = out['cl-why'];
        figures(`16 voltage picture ${kv}`, why, />(\d+) kV<\/text>/, 1.05 * kv); figures(`16 voltage picture ${kv}`, why, />([\d.]+) kV<\/text><text[^>]*>to ground/, toGround(kv));
        checked++; assert.strictEqual(/so this applies/.test(why), toGround(kv) > 98, `16: 5 mA rule at ${kv} kV`); assert(/120 °F \(49 °C\)/.test(why) && /5 mA or less/.test(why));
    }
    {
        const svg = page()['sag-diagram'], q = n => { const m = new RegExp(`<path d="M ([\\d.]+) ([\\d.]+) Q [\\d.]+ ([\\d.]+) ([\\d.]+)[^>]*data-mark="${n}"`).exec(svg); return (Number(m[3]) - Number(m[2])) / 2 / 3.5; };
        close(q('hot'), hang(900, 6300, 100).sag, 0.4, '16: hot sag as drawn'); close(q('cold'), hang(900, 6300, -18).sag, 0.2, '16: cold sag as drawn');
        figures('16 span', svg, />sag ([\d.]+) ft</, hang(900, 6300, 100).sag);
        figures('16 span', svg, />([\d.]+) ft needed here</, clear(18.5, 138) + 2.5);
        const trade = page()['sag-tradeoffs'], bare = (L, p) => 1.094 * L * L / (8 * p * 31500);
        figures('16 tradeoffs', trade, />25% of strength: ([\d.]+) ft</, bare(900, 0.25)); figures('16 tradeoffs', trade, />12%: ([\d.]+) ft</, bare(900, 0.12)); figures('16 tradeoffs', trade, />([\d.]+) ft<\/text><text[^>]*>([\d.]+) ft<\/text><text[^>]*>450 ft/, bare(450, 0.2), bare(900, 0.2));
        // NESC unloaded limits (Southwire, 2012 changes) and USDA Table 9-3.
        const limits = [...page()['sag-limits'].matchAll(/>([\d.]+)%<\/text><text[^>]*>([a-z ]+)</g)].map(m => m[1] + ' ' + m[2]);
        checked++; assert.deepStrictEqual(limits, ['25 final', '35 initial', '60 ice and wind', '25 final', '33.3 initial', '50 ice and wind'], '16: tension limits');
        figures('16 notes', page()['sag-notes'], /like one span of ([\d,]+) ft/, Math.sqrt((700 ** 3 + 900 ** 3 + 1100 ** 3) / 2700));
    }
    for (const [c, sag] of [[{}, hang(900, 6300, 50).sag], [{ 'sg-temp': 100 }, hang(900, 6300, 100).sag], [{ 'sg-temp': 180 }, hang(900, 6300, 180).sag], [{ 'sg-ice': 1.5 }, hang(900, 6300, 0, loaded(1.5)).sag], [{ 'sg-temp': -20, 'sg-ice': 0.5 }, hang(900, 6300, -20, loaded(0.5)).sag], [{ 'sg-span': 2000 }, hang(2000, 6300, 50).sag]])
        near2('16 page', first(page(c)['sg-sag']), sag, 0.015);
    near2('16 page tension', first(page()['sg-tn']), hang(900, 6300, 50).T, 0.008);
    assert(first(page({ 'sg-ice': 1.5 })['sg-tn']) > first(page({ 'sg-temp': 0 })['sg-tn']), 'ice must raise the tension'); has('16 page', page({ 'sg-ice': 0.5 })['sg-note'], /0 °C/);
    has('16 page', page({ 'sg-temp': 120 })['sg-note'], /compression/, /leaves that out\./, /loses strength/); has('16 page', page({ 'sg-temp': 80 })['sg-note'], /loses strength/);
    gone('16 page', page({ 'sg-temp': 70 })['sg-note'], /loses strength/, /compression/);
});

// ==================== Lesson 17 ====================
attempt('17', () => {
    const html = read('17'), t = plain(html), one = line(345, 28, 1), two = line(345, 28, 2);
    has('17', t, /B = 14\.66×10 ?\^-6/); close(14.66e-6 / B10, 1, 1e-3, 'susceptance constant');
    figures('17', t, /= ([\d.]+) ft , which is the 1\.26/, two.D); figures('17', t, /× 2\.974 = ([\d.]+) Ω\/mi/, 0.2794 * Math.log10(35.3 / 0.0375));
    figures('17', t, /cuts reactance here by (\d+)%.*?raises SIL by (\d+)%/, 100 * (1 - two.x / one.x), 100 * (two.sil / one.sil - 1));
    // ---- The pictures ----
    const pics = run(html).shown, mean3 = p => Math.cbrt([[0, 1], [1, 2], [2, 0]].reduce((s, [a, b]) => s * Math.hypot(p[a].cx - p[b].cx, p[a].cy - p[b].cy), 1));
    { const c = cards(pics['li-geometry']), p = marked(c[0], 'phase'); drawnAt('17 spacing', (p[1].cx - p[0].cx) / 4, 28, 0.01); drawnAt('17 GMD', mean3(p) / 4, two.D, 0.02); figures('17 geometry', c[0], /= ([\d.]+) ft/, two.D);
      drawnAt('17 GMR', mark(c[1], 'gmr').r / 1100, 0.0375, 1e-4); drawnAt('17 radius', mark(c[1], 'radius').r / 1100, 1.108 / 24, 1e-4); figures('17 geometry', c[1], />r = ([\d.]+) ft</, 1.108 / 24);
      const speed = W60 / Math.sqrt(two.x * two.b); near2('17 wave speed', number(/>([\d,]+) mi\/s, this line</.exec(c[2])[1]), speed, 0.002); drawnAt('17 speed bars', mark(c[2], 'wave').width / mark(c[2], 'light').width, speed / C_MI, 0.002); assert(mark(c[2], 'wave').width < mark(c[2], 'light').width, 'slower than light'); }
    { // Front views at 1.35 units to the foot: distances between phases, clear air, string length and shielding.
      const c = cards(pics['struct-diagram']), k = 1.35, want = [two.D, 28, two.D, two.D];
      equal('17 phases on each structure', c.map(x => marked(x, 'phase').length), [3, 3, 3, 6]);
      { // Low-reactance phasing: the second circuit in the opposite order. At this geometry it must lower the reactance of each circuit.
        const at = marked(c[3], 'phase'), name = marked(c[3], 'name'), said = [...c[3].matchAll(/data-mark="name"[^>]*>([abc])</g)].map(m => m[1]), column = s => at.map((p, i) => ({ ...p, i })).filter(p => Math.sign(p.cx - 150) === s).sort((p, q) => p.cy - q.cy).map(p => said[name.map((n, i) => [Math.hypot(n.x - p.cx, n.y - 4 - p.cy), i]).sort((a, b) => a[0] - b[0])[0][1]]);
        equal('17 letters on the double circuit', said.length, 6); const [left, right] = said.length === 6 ? [column(-1), column(1)] : [[], []]; equal('17 one circuit in the opposite order', [...left].reverse(), right);
        const reach = order => { const all = [0, 1, 2, ...order], xy = [-14, 14].flatMap(x => [126, 98, 70].map(y => [x, y])), turn = 2 * Math.PI / 3; let sum = 0; for (let a = 0; a < 3; a++) all.forEach((ph, j) => { sum -= X10 / 3 * Math.cos(turn * (ph - all[a])) * Math.log10(j === a ? Math.sqrt(0.0375 * 1.5) : Math.hypot(xy[a][0] - xy[j][0], xy[a][1] - xy[j][1])); }); return sum; };
        checked++; assert(reach([2, 1, 0]) < 0.9 * reach([0, 1, 2]), 'the opposite order gives the lower reactance'); has('17 low-reactance phasing', plain(c[3]), /low-reactance phasing, with one circuit in the opposite order/); has('17 table', t, /low-reactance phasing \(one circuit in the opposite order, top to bottom\)/, /Nourai/); }
      c.forEach((x, i) => {
          const p = marked(x, 'phase'), g = marked(x, 'shield'), ground = mark(x, 'ground').y1, steel = marked(x, 'steel'), where = `17 structure ${i + 1}`;
          drawnAt(where + ' GMD', mean3(i === 3 ? p.filter(q => q.cx < 150) : p) / k, want[i], 0.03); if (i < 3) figures(where, x, /([\d.]+) ft\.?<\/b>/, want[i]);
          drawnAt(where + ' lowest conductor', (ground - Math.max(...p.map(q => q.cy))) / k, 70, 0.02);
          // USDA Bulletin 1724E-200, section 8.7.2 and Table 8-3: 30 degrees, down to 21 degrees on a structure of 116 ft.
          const tall = (ground - Math.min(...g.map(q => q.cy))) / k, most = tall <= 92 ? 30 : tall <= 99 ? 26 : 21;
          for (const q of p.filter(q => i || Math.abs(q.cx - 150) > 1)) { const a = Math.min(...g.map(s => Math.atan2(Math.abs(q.cx - s.cx), q.cy - s.cy) * 180 / Math.PI)); checked++; assert(a <= most + 0.05, `${where}: shield angle ${a} on ${tall} ft`); }
          for (const q of p) for (const s of steel) for (let j = 1; j < s.pts.length; j++) { const [ax, ay] = s.pts[j - 1], [bx, by] = s.pts[j], u = Math.max(0, Math.min(1, ((q.cx - ax) * (bx - ax) + (q.cy - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2))), gap = Math.hypot(q.cx - ax - u * (bx - ax), q.cy - ay - u * (by - ay)) / k; checked++; assert(gap > 8, `${where}: a conductor is ${gap} ft from the steel`); }
      }); }
    { // Each phase must spend a third of the route in each position.
      const svg = pics['li-transpose'], rows = ['a', 'b', 'c'].map(n => { const p = mark(svg, 'phase-' + n).pts; return [p[0][1], p[2][1], p[4][1]]; });
      rows.forEach((r, i) => equal('17 phase ' + i + ' takes every position', [...r].sort((a, b) => a - b), [50, 95, 140])); [0, 1, 2].forEach(i => equal('17 positions in section ' + i, rows.map(r => r[i]).sort((a, b) => a - b), [50, 95, 140])); }
    { // Disc counts (lower count to 230 kV from USDA Table 8-1), 13 units to the foot, 5 3/4 in to a disc.
      const svg = pics['li-strings']; has('17 nobody may read a height above ground here', words(svg).join(' '), /height above the ground is not to scale: real conductors hang far higher/);
      for (const [kv, lo, hi, ft] of [[69, 4, 6, 3], [138, 8, 10, 5], [230, 12, 14, 7], [345, 18, 20, 10], [500, 24, 28, 14], [765, 32, 36, 18]]) {
          checked++; assert(hi * 5.75 / 12 <= ft, `17: ${hi} discs do not fit in ${ft} ft`);
          const d = marked(svg, 'disc' + kv), hung = mark(svg, 'wire' + kv), arm = mark(svg, 'arm').y1; equal(`17 discs at ${kv} kV`, d.length, hi); checked++; assert((hi * 5.75 / 12) > 0.94 * ft, `17: ${hi} discs fill most of ${ft} ft`); drawnAt(`17 pitch at ${kv} kV`, (d[1].y1 - d[0].y1) / 13 * 12, 5.75, 0.01); drawnAt(`17 disc width at ${kv} kV`, (d[0].x2 - d[0].x1) / 13 * 12, 10, 0.05);
          drawnAt(`17 string at ${kv} kV`, (hung.cy - arm) / 13, ft, 0.02); has('17 strings', svg, new RegExp(`>${lo}\\u2013${hi} discs</text><text[^>]*>~${ft} ft<`)); has('17 table', t, new RegExp(`${kv} kV ${lo}–${hi} ~${ft} ft`));
      } }
    { const c = cards(pics['li-disc']); drawnAt('17 disc shape', mark(c[0], 'across').x2 - mark(c[0], 'across').x1, 10 / 5.75 * (mark(c[0], 'pitch').y2 - mark(c[0], 'pitch').y1), 0.1); has('17 disc', c[0], />10 in</, />5¾ in</);
      // USDA Table 8-1: dry 485 and wet 335 kV for eight discs, dry 590 kV for ten.
      for (const [name, kv] of [['works', 138 / Math.sqrt(3)], ['wet8', 335], ['dry8', 485], ['dry10', 590]]) drawnAt('17 flashover bar ' + name, mark(c[1], name).width / 0.4, kv, 0.2);
      figures('17 disc', c[1], /On average that is about (\d+) kV per disc dry, against about (\d+) kV per disc in service/, 60, 138 / Math.sqrt(3) / 8); gone('17 disc', c[1], /adds roughly/); assert((590 - 485) / 2 < 55, 'one more disc adds less than the average'); close(485 / 8, 60, 1, 'dry flashover per disc'); close(590 / 10, 60, 1, 'dry flashover per disc');
      has('17 disc', c[2], />rain</, />dirt</, />switching surges</, />lightning</, /coastal salt, industrial, agricultural dust/, /altitude, where air density is lower/); }
    { // The spacing is measured from one disc to the next of a coupled pair.
      const c = cards(pics['li-disc'])[0], cap = marked(c, 'cap').map(p => Math.min(...p.pts.map(q => q[1]))), p = mark(c, 'pitch'); equal('17 two discs coupled', cap.length, 2); drawnAt('17 spacing from disc to disc', cap[1] - cap[0], p.y2 - p.y1, 0.1); has('17 disc', c, /from one disc to the next/); }
    { // The fault runs from the steel along the string to the wire, and the wire hangs clear of the steel.
      const c = cards(pics['li-shield'])[1], arm = marked(c, 'arm-end'), wire = mark(c, 'faulted'), arc = mark(c, 'fault').pts; equal('17 an arm end at each structure', arm.length, 3); checked += 2; assert(arc[0][1] <= arm[2].y + arm[2].height + 1 && Math.abs(arc[arc.length - 1][1] - wire.y1) < 2, '17: the fault bridges the string'); assert(wire.y1 - arm[0].y - arm[0].height > 15, '17: a string between steel and wire');
      has('17 where the current returns', words(c).join(' '), /neutral grounded/); }
    { const c = cards(pics['li-geometry'])[2]; has('17 the speed test', c, /At 60 Hz/, /&Omega;\/mi/, /S\/mi/, />twin Drake, 18 in apart</); }
    has('17 delta', pics['struct-diagram'], /its reactances balance without transposition/); gone('17 delta', html, /Naturally balanced/); has('17 live bundle', pics['li-scene'], />Drake, 18 in apart</); gone('17 live bundle', run(html, { 'li-bundle': 1 }).shown['li-scene'], /in apart</); has('17 live bundle', run(html, { 'li-bundle': 6 }).shown['li-scene'], />Drake, 15 in apart</);
    equal('17 shield wires on every structure', cards(pics['li-structures']).map(c => marked(c, 'shield').length), [2, 1, 2, 1]); has('17 wood', pics['li-structures'], /transmission up to 230 kV/);
    { const c = cards(pics['li-shield']), v = mark(c[0], 'vertical'), s = mark(c[0], 'slope'); close(Math.atan2(s.x2 - s.x1, s.y2 - s.y1) * 180 / Math.PI, 30, 0.1, '17 shield angle'); equal('17 the angle is measured from the vertical', v.x1, v.x2); has('17 shield', c[0], />30°</, /30&deg; or less/); has('17 shield', c[1], /zero-sequence impedance/); has('17 shield', words(c[1]).join(' '), /fault current/); }
    { const list = pics['li-backflash']; equal('17 back-flashover in order', list.map(s => s.title), ['Lightning hits the shield wire.', 'The current runs down the steel.', 'The footing raises the voltage of the whole structure.', 'The insulators flash over backward.', 'The cure: a better footing.']);
      for (const s of list) has('17 the footing has a name from the first step on', s.svg, />footing</);
      for (const s of list) equal('17 an eight-disc string, as the text says', ((/<g data-art="insulator">(.*?)<\/g>/.exec(s.svg) || [0, ''])[1].match(/<line/g) || []).length - 1, 8);
      { const tips = [...list[3].svg.matchAll(/<polygon points="([-\d.]+),([-\d.]+) /g)].map(m => Math.hypot(m[1] - 182, m[2] - 135)); checked++; assert(Math.min(...tips) < 9, '17: the arc points at the phase'); }
      has('17 only part of the strike', list[1].text, /30 kA flows down this structure/); has('17 an estimate', list[2].text, /simple estimate/i); has('17 an estimate', t, /simple estimate/i);
      figures('17 back-flashover', list[1].svg, />(\d+) kA</, 30); figures('17 back-flashover', list[2].svg, />(\d+) Ω<[\s\S]*>(\d+) kV</, 30, 30 * 30); figures('17 back-flashover', list[4].svg, />(\d+) Ω<[\s\S]*>(\d+) kV</, 10, 30 * 10); has('17 back-flashover', list[4].text, /10&ndash;25 &Omega;/, /counterpoise/i);
      // USDA Bulletin 1724E-200 Table C-1, impulse flashover, positive and negative: 8 discs 780 and 760 kV, 18 discs 1585 and 1615 kV.
      figures('17 which string flashes over', plain(list[3].text), /(\d+) kV is enough for an eight-disc 138 kV string, which flashes over at about (\d+) kV\. A 345 kV string of 18 discs needs far more, about ([\d,]+) kV/, 900, 10 * Math.round((780 + 760) / 20), (1585 + 1615) / 2); has('17 source of the impulse figures', t, /Table C-1/);
      // No part of the arc may come near the word beside the conductor.
      for (const s of list) { const tag = /<text\b[^>]*>(?=phase<)/.exec(s.svg)[0], of = a => (new RegExp(`\\s${a}="([^"]*)"`).exec(tag) || [])[1], wide = 40, left = Number(of('x')) - (of('text-anchor') === 'middle' ? wide / 2 : of('text-anchor') === 'end' ? wide : 0), y = Number(of('y'));
        for (const d of s.svg.matchAll(/<path\b[^>]*\sd="(M [^"]*)"/g)) for (const p of d[1].matchAll(/([-\d.]+) ([-\d.]+)/g)) { checked++; assert(!(Number(p[1]) > left - 10 && Number(p[1]) < left + wide + 10 && Number(p[2]) > y - 18 && Number(p[2]) < y + 10), `17: a line of "${s.title}" touches the word phase`); } } }
    has('17 structures', pics['li-structures'], /long spans and heavy loading/, /narrow right-of-way and faster construction/, /where corrosion is severe/);
    for (const [config, s, want] of [['flat', 28, 28 * Math.cbrt(2)], ['delta', 60, 60], ['vert', 6, 6 * Math.cbrt(2)], ['vert', 60, 60 * Math.cbrt(2)]]) { const svg = run(html, { 'li-config': config, 'li-spacing': s }).shown['li-scene']; drawnAt(`17 live picture, ${config} at ${s} ft`, mean3(marked(svg, 'phase')) / 1.8, want, 0.03); }
    for (const n of [1, 2, 3, 4, 6]) { const svg = run(html, { 'li-bundle': n }).shown['li-scene']; equal('17 live bundle', marked(svg, 'sub').length, n); drawnAt('17 live GMR', mark(svg, 'acts').r / 55, bundle(n, 0.0375, n === 6 ? 1.25 : 1.5), 0.001); }
    has('17 disc', pics['li-disc'], />metal pin</, />eight discs, wet: flash over at 335 kV</, />eight discs, dry: flash over at 485 kV</, /an arc bridges the whole string/); has('17 geometry', pics['li-geometry'], /A quick test of X and B/);
    has('17 live picture', words(pics['li-scene']).join(' '), /acts like one conductor this size/); gone('17 a single conductor acts like itself', run(html, { 'li-bundle': 1 }).shown['li-scene'], /acts like/); gone('17 spelled out', html, /\bROW\b/);
    gone('17', html, /5\.79/, /0\.129/, /<strong>15 kV/, /by the same proportion/, /AD\.fmt\([^)]*, ?0\)/, /function bundleGMR/);
    const page = c => run(html, c).shown;
    figures('17 page', page()['li-zc'], /(\d+) Ω/, two.zc); figures('17 page', page()['li-sil'], /([\d,]+) MW/, two.sil); figures('17 page', page()['li-charge'], /([\d.]+) MVAr/, 345 ** 2 * two.b * 100);
    assert.strictEqual(first(page()['li-zc']), 297); assert.strictEqual(first(page()['li-sil']), 401);
    figures('17 page', page()['li-xr'], /([\d.]+)/, two.x / (ohm('drake', 50) / 2)); figures('17 page', page({ 'li-config': 'delta' })['li-gmd'], /([\d.]+) ft/, 28);
    for (const [kv, n, few] of [[345, 1, true], [345, 2, false], [500, 2, true], [500, 3, false], [765, 2, true], [765, 4, false], [230, 1, false]]) {
        checked++; assert.strictEqual(/corona down/.test(page({ 'li-kv': kv, 'li-bundle': n, 'li-spacing': 45 })['li-note']), few, `17: corona note at ${kv} kV with ${n}`);
    }
    has('17 page', page({ 'li-kv': 765, 'li-spacing': 6, 'li-bundle': 6 })['li-note'], /usually about 45 ft/); gone('17 page', page()['li-note'], /usually about/);
    for (const [kv, ft] of [[138, 14], [230, 22], [345, 28], [500, 34], [765, 45]]) gone(`17 page ${kv} kV`, page({ 'li-kv': kv, 'li-spacing': ft })['li-note'], /usually about/);
    near2('17 page', first(page({ 'li-bundle': 6, 'li-kv': 765, 'li-spacing': 45 })['li-sil']), 2380, 0.01);
});

// ==================== Lesson 18 ====================
attempt('18', () => {
    const html = read('18'), t = plain(html), L = line(345, 28, 2), R1 = ohm('drake', 100) / 2, Rt = R1 * 85, Xt = L.x * 85;
    const pics = run(html).shown, pic = id => cards(pics[id]), say = (id, i) => plain(pic(id)[i]);
    const I = current(900, 345, 0.98), limit = curve(85) * L.sil, rating = 2 * M.ampacity(M.CONDUCTORS.drake, { temp: 100 }), cold = 2 * M.ampacity(M.CONDUCTORS.drake);
    close(rating / (2 * amps('drake', 100, 40, 2)), 1, 0.006, 'rating at 100 degC');
    // The design must pass every one of its own checks at one conductor temperature.
    const low = I / 0.95; assert(cold < I && rating > 1.2 * low, 'the 75 degC rating fails and the 100 degC rating passes, at 0.95 pu as well'); assert(limit > 900, 'one circuit out against loadability');
    figures('18 step 1', t, /SIL = 345²\/297 ≈ (\d+) MW → 2\.3 × 401 ≈ (\d+) MW per circuit/, L.sil, limit); figures('18 step 1', say('sp-step1', 1), /about (\d+)% of that limit/, 100 * 900 / limit);
    figures('18 step 1', say('sp-step1', 2), /about (\d+) MVAr of capacitive support/, 10 * Math.round(M.receivingSupport({ kv: 345, mw: 900, mvar: 900 * Math.tan(Math.acos(0.98)), r: Rt, x: Xt, b: L.b * 85 }) / 10));
    figures('18 step 2', t, /× 0\.98\) = ([\d,]+) A/, I); figures('18 step 2', t, /with two circuits: (\d+) A/, I / 2);
    const near = (p, v, tol, text = t) => { const m = p.exec(text); checked++; if (!m || Math.abs(number(m[1]) - v) > tol) wrong.push(`18: ${p} should be about ${v}`); };
    const fits = say('sp-step2', 1);
    near(/Drake, 75 °C: ([\d,]+) A/, cold, 3, fits); near(/about (\d+)% short/, 100 * (1 - cold / I), 0.5, fits); near(/Drake, 100 °C: ([\d,]+) A/, rating, 6, fits); near(/At 100 °C it is (\d+)% above the contingency current/, 100 * (rating / I - 1), 0.6, fits);
    near(/, and (\d+)% above it at 0\.95 pu/, 100 * (rating / low - 1), 0.6, fits); near(/At the 0\.95 pu of step 1 it is about (\d+)% higher/, 100 * (low / I - 1), 0.5, say('sp-step2', 0)); near(/higher, about ([\d,]+) A/, low, 5, say('sp-step2', 0)); has('18 step 2', say('sp-step2', 0), /1,537 A is at nominal voltage/);
    figures('18 step 2', t, /1,537 \/ 0\.95 ≈ ([\d,]+) A/, 1537 / 0.95); gone('18 step 2', html, /Cardinal would do/, /Cardinal at 75 degrees and Drake at 100 degrees are enough/); has('18 step 2', fits, /at 0\.95 pu, where twin Cardinal at 75 °C is just short/); has('18 step 2', say('sp-step2', 2), /In the rating weather, the/); has('18 step 2', words(pic('sp-step2')[2]).join(' '), /40 °C air, 2 ft\/s wind, full sun/); has('18 step 2', t, /Corona at 345 kV requires a bundle anyway/); assert(2 * amps('cardinal', 75, 40, 2) < low && 2 * amps('cardinal', 75, 40, 2) > I, 'twin Cardinal between the two currents');
    near(/to only about (\d+) °C/, M.conductorTemperature(M.CONDUCTORS.drake, low / 2), 0.6, say('sp-step2', 2)); has('18 one voltage state', say('sp-step2', 2), /1,620 A at 0\.95 pu/); has('18 step 2', say('sp-step2', 0), /0\.98 power factor/);
    figures('18 step 3', t, /0\.237\) = ([\d.]+) Ω\/mi/, L.x); figures('18 step 3', t, /R at 100 °C = 0\.1497 \/ 2 = ([\d.]+) Ω\/mi \(X\/R = ([\d.]+)\)/, R1, L.x / R1); figures('18 step 3', t, /Z = ([\d.]+) \+ j([\d.]+) Ω/, Rt, Xt);
    const hot = hang(1000, 6300, 100), heavy = hang(1000, 6300, -17.8, loaded(0.5, 4, 0.3));
    figures('18 step 4', t, /= ([\d.]+) ft at 15 °C/, 1.094 * 1e6 / (8 * 6300)); near(/sag grows to ([\d.]+) ft/, hot.sag, 0.15);
    figures('18 step 4', t, /18\.5 \+ 0\.4\(([\d.]+) - 22\)\/12 = ([\d.]+) ft/, toGround(345), clear(18.5, 345)); figures('18 step 4', t, /31\.4 \+ 24\.7 ≈ (\d+) ft/, 31.4 + 24.7);
    near(/tension rises to about ([\d,]+) lb/, heavy.T, 120); near(/([\d.]+)% of rated strength, inside/, 100 * heavy.T / 31500, 0.6);
    // Unloaded tension at the Heavy district's own temperature, where the code's 25% applies (2012 edition on).
    const still = hang(1000, 6300, -17.8).T;
    near(/At -18 °C with no ice or wind it is about ([\d,]+) lb/, still, 15); near(/lb, or ([\d.]+)%, as strung/, 100 * still / 31500, 0.06); has('18 tension limits', t, /allows 35% as strung and 25% once years of load have stretched the wire/, /about 20% in cold weather unless something damps the vibration/);
    gone('18', html, /extra sag/, /code limit is 25%/);
    const each = 85 * 5280 / 1000;
    figures('18 step 4', say('sp-checks', 2), /about (\d+) spans, so about (\d+) structures for each line and (\d+) for the two/, Math.ceil(each), Math.ceil(each) + 1, 2 * (Math.ceil(each) + 1));
    const n1 = 3 * I ** 2 * Rt / 1e6, normal = n1 / 2;
    // ---- The pictures ----
    const need = clear(18.5, 345), twinCardinal = 2 * amps('cardinal', 75, 40, 2);
    { // Each step hands its result to the next: a result is shown from its own step on, never before.
      const results = [/>2 circuits<\/text><text[^>]*>345 kV</, /twin Drake/, new RegExp(`${Rt.toFixed(1)} \\+ j${Xt.toFixed(1)} Ω`), />70 ft</, new RegExp(`${normal.toFixed(1)} MW`)];
      for (let at = 1; at <= 5; at++) results.forEach((r, i) => { checked++; assert.strictEqual(r.test(pics['sp-path' + at]), i < at, `18 ribbon of step ${at}, result ${i + 1}`); }); }
    { const [a, b, c] = pic('sp-step1'), p = mark(a, 'at'); drawnAt('18 curve, miles', (p.cx - 44) / 0.8, 85, 0.05); drawnAt('18 curve, times SIL', (140 - p.cy) / 34, curve(85), 0.01);
      drawnAt('18 one circuit, normal', marked(b, 'each').map(r => r.width / 0.24)[0], 450, 0.1); equal('18 circuits in service', marked(b, 'each').length, 2); drawnAt('18 one circuit out', mark(b, 'all').width / 0.24, 900, 0.1);
      drawnAt('18 limit', (mark(b, 'limit').x1 - 20) / 0.24, limit, 1); figures('18 limit', b, />limit (\d+) MW</, limit); equal('18 support', ['breaker', 'capacitor', 'ground'].map(k => symbols(c, k)), [3, 1, 1]); has('18 the capacitor bank has a breaker', c, /cm-breaker" transform="translate\(255 140\)/); }
    equal('18 wires hang from insulators', [marked(pics['sp-brief'], 'clamp').length, marked(pics['sp-step4'], 'clamp').length, marked(pic('sp-checks')[2], 'clamp').length, marked(pic('sp-left')[3], 'clamp').length, marked(pics['sp-scene'], 'clamp').length], [2, 2, 6, 1, 2]);
    { const [a, b, c] = pic('sp-step2'); figures('18 currents', plain(a), /(\d+) A (\d+) A .*?([\d,]+) A/, I / 2, I / 2, I);
      const tall = n => { const ys = marked(a, n).map(q => q.pts.map(v => v[1])); return ys.map(y => y[6] - y[0]); }; drawnAt('18 arrows follow the current', tall('out')[0] / tall('in')[0], 2, 0.01);
      for (const [name, amp] of [['drake75', 2 * amps('drake', 75, 40, 2)], ['cardinal75', twinCardinal], ['drake100', 2 * amps('drake', 100, 40, 2)]]) near2('18 bar ' + name, mark(b, name).width / 0.115, amp, 0.006);
      drawnAt('18 needed', (mark(b, 'needed').x1 - 20) / 0.115, I, 1); drawnAt('18 needed at 0.95 pu', (mark(b, 'needed95').x1 - 20) / 0.115, low, 1); near(/Cardinal, 75 °C: ([\d,]+) A/, twinCardinal, 12, plain(b));
      drawnAt('18 thermometer', mark(c, 'now').height / 1.15, M.conductorTemperature(M.CONDUCTORS.drake, low / 2), 0.3); for (const at of [75, 100]) drawnAt('18 thermometer', (150 - mark(c, 'at' + at).y1) / 1.15, at, 0.05); }
    { const [a, b, c] = pic('sp-step3'), p = marked(a, 'phase'); drawnAt('18 spacing', (p[1].cx - p[0].cx) / 4, 28, 0.01); drawnAt('18 spacing', (p[2].cx - p[0].cx) / 4, 56, 0.01); figures('18 GMD', plain(a), /GMD = ([\d.]+) ft/, L.D);
      const s = marked(b, 'sub'); drawnAt('18 bundle', (s[1].cx - s[0].cx) / 90, 1.5, 0.002); drawnAt('18 bundle GMR', mark(b, 'acts').r / 90, bundle(2, 0.0375, 1.5), 0.0005); figures('18 bundle GMR', plain(b), /GMR = ([\d.]+) ft/, bundle(2, 0.0375, 1.5));
      figures('18 impedance', plain(c), /([\d.]+) Ω .*?j([\d.]+) Ω/, Rt, Xt); equal('18 impedance', [symbols(c, 'resistor'), symbols(c, 'inductor')], [1, 1]); has('18 impedance', c, />jX</, />R at 100 °C\. Line capacitance not drawn</); }
    { // The span: 2.7 units to a foot of height, 0.39 to a foot of length.
      const svg = pics['sp-step4'], y0 = mark(svg, 'ground').y1, cool = mark(svg, 'cool').pts, warm = mark(svg, 'hot').pts, tallness = n => Math.abs(mark(svg, n).y2 - mark(svg, n).y1) / 2.7;
      figures('18 says how far the heights are stretched', plain(svg), /heights drawn about (\d+) times larger than lengths/, 2.7 / ((warm[warm.length - 1][0] - warm[0][0]) / 1000));
      drawnAt('18 attachment', (y0 - cool[0][1]) / 2.7, 70, 0.02); drawnAt('18 span', (cool[2][0] - cool[0][0]) / 0.39, 1000, 0.1); drawnAt('18 cool sag', (cool[1][1] - cool[0][1]) / 2 / 2.7, 1.094 * 1e6 / (8 * 6300), 0.02); drawnAt('18 hot sag', (warm[1][1] - warm[0][1]) / 2 / 2.7, hot.sag, 0.15);
      drawnAt('18 clearance', tallness('need'), need, 0.02); drawnAt('18 in hand', tallness('spare'), 70 - need - hot.sag, 0.15); drawnAt('18 sag', tallness('sag'), hot.sag, 0.15); drawnAt('18 heights add up', tallness('need') + tallness('spare') + tallness('sag'), 70, 0.02);
      { const said = words(svg).filter(w => /3\d\.\d ft/.test(w)); equal('18 the hot sag is printed once', said.length, 1); near(/^sag ([\d.]+) ft$/, hot.sag, 0.15, said[0]); figures('18 the cool sag', words(svg).join(' '), /sag at 15 °C: ([\d.]+) ft/, 1.094 * 1e6 / (8 * 6300)); has('18 hot curve', svg, />at 100 °C</); } near(/(\d+) ft in hand/, 70 - need - hot.sag, 0.6, plain(svg)); figures('18 clearance', plain(svg), /([\d.]+) ft needed/, need); equal('18 the stretch is said once', (t.match(/times larger than lengths/g) || []).length, 0); }
    { const [a, , c] = pic('sp-checks'), part = n => mark(a, n).width / 4, limitAt = n => (mark(a, n).x1 - 20) / 4; drawnAt('18 strung', part('strung'), 20, 0.05); drawnAt('18 cold', part('bare'), 100 * still / 31500, 0.08); drawnAt('18 iced', part('iced'), 100 * heavy.T / 31500, 0.5);
      equal('18 tension limits', [limitAt('limit25'), limitAt('limit35'), limitAt('limit50')], [25, 35, 50]); has('18 tension limits', words(a).join(' '), /limits: 25% final, 35% as strung/); assert(part('bare') < 25 && part('iced') < 50, '18: tension inside its limits');
      const x = marked(c, 'support').map(q => q.cx); drawnAt('18 supports', (x[1] - x[0]) / 0.048, 1000, 0.3); drawnAt('18 mile', (mark(c, 'mile').x2 - mark(c, 'mile').x1) / 0.048, 5280, 1); }
    { const [a, b, c] = pic('sp-step5'); drawnAt('18 loss bar', mark(a, 'both').width / 5, normal, 0.03); drawnAt('18 loss bar', mark(a, 'one').width / 5, n1, 0.03); figures('18 loss', plain(a), /([\d.]+) MW, ([\d.]+)% .*?([\d.]+) MW, ([\d.]+)%/, normal, 100 * normal / 900, n1, 100 * n1 / 900);
      figures('18 cost', plain(b), /([\d.]+) MW lost .*?([\d,]+) h a year .*?([\d.]+) loss factor .*?\$(\d+) per MWh .*?\$([\d.]+)M a year/, normal, 8760, 0.35, 40, normal * 8760 * 0.35 * 40 / 1e6);
      equal('18 four factors', words(b).filter(w => w === '×').length, 3);
      const cooler = ohm('drake', 50) / ohm('drake', 100); drawnAt('18 cooler wire', mark(c, 'r50').width / mark(c, 'r100').width, cooler, 0.002); figures('18 cooler wire', plain(c), /(\d+)% lower/, 100 * (1 - cooler)); }
    // Axes, circuits and arrows are named in the pictures; the breakers carry no bare device numbers.
    has('18 step 1 axes', pic('sp-step1')[0], />limit, in multiples of SIL</, />line length, miles</); for (const id of ['sp-step1', 'spec-diagram']) gone('18 bare device numbers', pics[id], />52</); has('18 the two circuits', pic('spec-diagram')[0], />circuit 1, twin Drake</, />circuit 2, twin Drake</); has('18 the two circuits', pic('spec-diagram')[1], />circuit 1</, />circuit 2</);
    has('18 checks', pic('sp-checks')[0], />tension, as a share of rated strength</); has('18 checks', words(pic('sp-checks')[1]).join(' '), /current to ground: 5 mA limit/); has('18 left out', words(pic('sp-left')[3]).join(' '), /crossed circuit, seen end-on/); has('18 left out', pic('sp-left')[2], />electric field</);
    has('18 key to the design so far', t, /outlined box is the present step, and dashed boxes are still to come/); gone('18 spelled out', JSON.stringify(pics) + t, /\bRTS\b/); for (const span of [400, 1000, 1800]) has('18 live span', run(html, { 'sp-span': span }).shown['sp-scene'], new RegExp(`>span ${span.toLocaleString('en-US')} ft<`));
    { const [a, b] = pic('spec-diagram'); equal('18 finished line', ['busbar', 'breaker', 'inductor', 'ground', 'capacitor'].map(k => symbols(a, k)), [2, 5, 1, 1, 0]); has('18 finished line, reactor on the Sub B bus', a, /cm-busbar" transform="translate\(285 110\)/, /cm-breaker" transform="translate\(285 175\)/, /cm-inductor" transform="translate\(285 225\)/, /breaker of its own/, /on the Sub B bus/); has('18 finished line', b, /gap between the two lines is not specified/);
      const p = marked(b, 'phase'), y0 = mark(b, 'ground').y1; equal('18 finished structures', p.length, 6); p.forEach(q => drawnAt('18 finished height', (y0 - q.cy) / 1.5, 70, 0.02)); [0, 3].forEach(i => drawnAt('18 finished spacing', (p[i + 1].cx - p[i].cx) / 1.5, 28, 0.02));
      p.filter((q, i) => i % 3 !== 1).forEach(q => { const a = Math.min(...marked(b, 'shield').map(s => Math.atan2(Math.abs(q.cx - s.cx), q.cy - s.cy) * 180 / Math.PI)); checked++; assert(a <= 26, '18: shield angle ' + a); }); }
    { const c = pic('sp-left'), from = marked(c[2], 'field').map(f => f.pts[0]), wire = marked(c[2], 'phase'); equal('18 field lines', [from.length, wire.length], [9, 3]); equal('18 three field lines from each phase', wire.map(w => from.filter(p => Math.hypot(w.cx - p[0], w.cy - p[1]) < 1).length), [3, 3, 3]); drawnAt('18 permits', mark(c[0], 'least').width / 34, 3, 0.01); drawnAt('18 permits', mark(c[0], 'most').width / 34, 7, 0.01); has('18 left out', c[0], /3&ndash;7 years/, /longer than engineering and construction combined/); has('18 left out', c[1], /geotechnical/, /rock/, /swamp/); has('18 left out', c[2], /whether or not they are a regulatory limit/); has('18 left out', c[3], /cannot be built at a reasonable cost is not a design/); }
    { // The live picture: 1.2 units to a foot of height, 0.17 to a foot of span, 2.4 to a percent. The rating is used at 0.95 pu, like the loadability.
      const live = (c, kv, span, carried, lim, amp, kept) => { const svg = run(html, c).shown['sp-scene'], h = n => Math.abs(mark(svg, n).y2 - mark(svg, n).y1) / 1.2; drawnAt('18 live margin', h('spare'), 70 - clear(18.5, 345) - hot.sag, 0.2); has('18 live margin', svg, />14 ft in hand</); has('18 one voltage state', svg, />rating used, at 0\.95 pu</); drawnAt('18 live clearance', h('clearance'), clear(18.5, kv), 0.05); near2('18 live sag', h('sag'), hang(span, 6300, 100).sag, 0.013);
        figures('18 live scene says how far the heights are stretched', plain(svg), /heights drawn about (\d+) times larger than lengths/, 1.2 / (Math.abs(mark(svg, 'span').x2 - mark(svg, 'span').x1) / span));
          drawnAt('18 live span', (mark(svg, 'span').x2 - mark(svg, 'span').x1) / 0.17, span, 0.2); near2('18 live loadability', mark(svg, 'load').width / 2.4, 100 * carried / lim, 0.01); near2('18 live rating', mark(svg, 'heat').width / 2.4, 100 * amp / 0.95 / rating, 0.01); figures('18 live', plain(svg), /with one out, (\d+)/, kept); };
      live({}, 345, 1000, 900, limit, I, 1); const k = Math.ceil(3000 / limit); live({ 'sp-mw': 3000, 'sp-span': 1800 }, 345, 1800, 3000 / k, limit, current(3000, 345, 0.98) / k, k); live({ 'sp-span': 400, 'sp-mw': 100 }, 345, 400, 100, limit, current(100, 345, 0.98), 1); }
    figures('18 step 5', t, /Both circuits in service: 2 × 3 × 768² × 6\.36 = ([\d.]+) MW, or ([\d.]+)%/, normal, 100 * normal / 900); figures('18 step 5', t, /One circuit out: 3 × 1537² × 6\.36 = ([\d.]+) MW, or ([\d.]+)%/, n1, 100 * n1 / 900);
    figures('18 step 5', t, /× 8,760 × 0\.35 × \$40 ≈ \$([\d.]+)M a year/, normal * 8760 * 0.35 * 40 / 1e6);
    figures('18 answer', t, /= ([\d.]+) MW , about ([\d.]+)% of the 900 MW/, n1, 100 * n1 / 900);
    gone('18', html, /685/, /1,800 A/, /15% margin/, /29\.3/, /60\.3/, /2\.1&times;/, /326 MW/, /39\.0 MW/, /19\.5 MW/, /5\.5 ?(\+|Ω)/, /0\.129/, /5\.79/, /\* 1\.45/, /\(NESC\)/, /365/, /900 ?\* ?sub/, /AD\.fmt\([^)]*, ?0\)/);
    const page = c => { const r = run(html, c).shown, cells = {}; for (const m of r['sp-tbody'].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)) cells[m[1]] = m[2]; return { ...r, cells }; };
    const d = page();
    figures('18 note', d['sp-note'], /at (\d+)% of that limit and, at 0\.95 pu, (\d+)% of the conductor rating/, 100 * 900 / limit, 100 * low / rating); has('18 page', d.cells['Min attachment height'], /14 ft more in this design/);
    figures('18 page', d['sp-n'], /(\d+) circuits/, 2); figures('18 page', d['sp-i'], /([\d,]+) A/, I); figures('18 page', d['sp-str'], /(\d+) \((\d+) per line\)/, 900, 450);
    figures('18 page', d['sp-z'], /([\d.]+) \+ j([\d.]+) Ω/, Rt, Xt); figures('18 page', d['sp-loss'], /([\d.]+) MW \(([\d.]+)%\)/, normal, 100 * normal / 900);
    figures('18 page', d['sp-cost'], /\$([\d.]+)M\/yr/, normal * 8760 * 0.35 * 40 / 1e6); figures('18 page', d['sp-charge'], /(\d+) MVAr/, 2 * 345 ** 2 * L.b * 85);
    figures('18 sheet', d.cells['Surge impedance loading'], /(\d+) MW/, L.sil); near2('18 sheet', first(d.cells['Ampacity per phase']), rating, 0.001); has('18 sheet', d.cells['Ampacity per phase'], /100 °C conductor/);
    // Other settings: independent of the page's own loop.
    const big = page({ 'sp-mw': 3000 }), left = Math.ceil(3000 / limit), Ib = current(3000, 345, 0.98);
    figures('18 page 3000 MW', big['sp-n'], /(\d+) circuits/, left + 1); figures('18 page 3000 MW', big['sp-i'], /([\d,]+) A/, Ib / left); figures('18 page 3000 MW', big['sp-loss'], /([\d.]+) MW/, 3 * Ib ** 2 * Rt / (left + 1) / 1e6);
    figures('18 sheet 3000 MW', big.cells['Full-load loss'], /([\d.]+) MW normal, ([\d.]+) MW with one circuit out/, 3 * Ib ** 2 * Rt / (left + 1) / 1e6, 3 * Ib ** 2 * Rt / left / 1e6);
    for (const span of [400, 800, 950, 1000, 1200, 1800]) {
        const cold = 100 * hang(span, 6300, -17.8).T / 31500, p = page({ 'sp-span': span }), shown = /([\d.]+)% at −18 °C \(code limits: 35% as strung, 25% final\)/.exec(p.cells['Tension, no ice or wind']);
        checked += 2; assert(shown && Math.abs(Number(shown[1]) - cold) < 0.1, `18: cold tension at ${span} ft, ${cold}`);
        if (Math.abs(cold - 25) > 0.1) assert.strictEqual(/vibration dampers/.test(p['sp-note']), cold > 25, `18: cold tension warning at ${span} ft`);
    }
    // Reactors are judged on one circuit's charging, as in Lesson 17.
    for (const [kv, mw, mi] of [[138, 3000, 300], [345, 900, 85], [765, 3000, 300], [765, 900, 50]]) {
        const p = page({ 'sp-kv': kv, 'sp-mw': mw, 'sp-mi': mi }), one = first(p['sp-charge']) / first(p['sp-n']); checked++;
        if (Math.abs(one - 300) > 5) assert.strictEqual(/shunt reactors/.test(p['sp-note']), one > 300, `18: reactor message at ${kv} kV over ${mi} mi, ${one} Mvar each`);
    }
    for (const [kv, more] of [[138, false], [230, true], [345, true], [500, true], [765, true]]) { checked++; assert.strictEqual(/5 mA/.test(page({ 'sp-kv': kv }).cells['Min attachment height']), more, `18: induced-current caveat at ${kv} kV`); }
    for (const span of [400, 1800]) near2(`18 hot sag at ${span} ft`, number(page({ 'sp-span': span }).cells['Sag at 15 °C / 100 °C'].split('/')[1].trim().split(' ')[0]), hang(span, 6300, 100).sag, 0.012);
    for (const [kv, s] of [[138, 18.5], [765, 18.5]]) { const c = page({ 'sp-kv': kv }).cells; near2(`18 height at ${kv} kV`, first(c['Min attachment height']), hot.sag + clear(s, kv), 0.004); }
    for (const kv of [138, 230, 345, 500, 765]) for (const mw of [100, 900, 3000]) for (const mi of [5, 85, 300]) {
        const c = page({ 'sp-kv': kv, 'sp-mw': mw, 'sp-mi': mi }); checked++;
        assert(first(c['sp-i']) / 0.95 <= first(c.cells['Ampacity per phase']) + 1, `18: over its rating at ${kv} kV, ${mw} MW, ${mi} mi`); assert(!/NaN|undefined|Infinity/.test(JSON.stringify(c)), `18: bad output at ${kv} kV, ${mw} MW, ${mi} mi`);
    }
});

// ==================== Lesson 20 ====================
attempt('20', () => {
    const html = read('20'), t = plain(html);
    figures('20', html, /\\frac\{765\^2\}\{255\} \\approx (\d+)/, 765 ** 2 / 255); figures('20', html, /\\frac\{345\^2\}\{297\} \\approx (\d+)/, 345 ** 2 / 297);
    figures('20', t, /a ratio of ([\d.]+)/, (765 ** 2 / 255) / (345 ** 2 / 297)); figures('20', t, /can rise about (\d+)%/, 100 * (1 / Math.cos(W60 / C_MI * 200) - 1));
    figures('20', t, /total ([\d,]+) MW, about ([\d.]+)% of the record peak of ([\d,]+) MW/, 600 + 220 + 100 + 300, 100 * 1220 / 91155, 91155);
    has('20', t, /the most the transformer alone can deliver/, /motors/i, /from the stronger end with the reactors in service/); has('03', read('03').replace(/\s+/g, ' '), /the most the transformer alone can deliver/);
    gone('20', t, /conservative number/, /close the remote end first/); gone('03', read('03'), /reasonable worst case/);
    // ---- The pictures ----
    const pics = run(html).shown, pic = id => cards(pics[id]), len = l => Math.hypot(l.x2 - l.x1, l.y2 - l.y1), dir = l => Math.atan2(l.y1 - l.y2, l.x2 - l.x1) * 180 / Math.PI, turn = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);
    const rated = 20e6 / (Math.sqrt(3) * 13.8e3), fault = rated / 0.08, Q1 = 500 * Math.tan(Math.acos(0.75)), Q2 = 500 * Math.tan(Math.acos(0.95)), amp = pf => 500 / pf / (Math.sqrt(3) * 0.48);
    { const p = ['va', 'vb', 'vc'].map(n => mark(pics['iv-q1'], n)); [[0, 1], [1, 2], [2, 0]].forEach(([i, j]) => drawnAt('20 phases 120 degrees apart', turn(dir(p[i]), dir(p[j])), 120, 0.1)); gone('20 question 1 keeps its answer', pics['iv-q1'], /√3|1\.73/);
      // The waves start at the instant that the phasors show: each height is the phasor's own.
      ['a', 'b', 'c'].forEach((n, i) => drawnAt('20 the waves start where the phasors stand, ' + n, (90 - mark(pics['iv-q1'], 'w' + n).pts[0][1]) / 44, Math.sin(dir(p[i]) * Math.PI / 180), 0.01));
      // One phase sequence on the whole page: b is always 120 degrees behind a, and c 120 degrees ahead of it.
      const signed = (a, b) => ((b - a + 540) % 360) - 180, [volts, power, amp3] = pic('iv-a1');
      for (const [where, svg, names] of [['question', pics['iv-q1'], ['va', 'vb', 'vc']], ['subtraction', volts, ['va', 'vb', 'vc']], ['currents', amp3, ['ia', 'ib', 'ic']]]) { const d = names.map(n => dir(mark(svg, n))); drawnAt(`20 sequence, ${where}, b`, signed(d[0], d[1]), -120, 0.1); drawnAt(`20 sequence, ${where}, c`, signed(d[0], d[2]), 120, 0.1); }
      const w = ['wa', 'wb', 'wc'].map(n => mark(pics['iv-q1'], n).pts), p3 = ['pa', 'pb', 'pc'].map(n => mark(power, n).pts);
      for (let i = 0; i + 20 < 61; i++) { drawnAt('20 sequence, waves, b', w[1][i + 20][1], w[0][i][1], 0.05); drawnAt('20 sequence, waves, c', w[2][i + 20][1], w[1][i][1], 0.05); }
      for (let i = 0; i + 24 < 73; i++) { drawnAt('20 sequence, power, b', p3[1][i + 24][1], p3[0][i][1], 0.05); drawnAt('20 sequence, power, c', p3[2][i + 24][1], p3[1][i][1], 0.05); } }
    { // A question card on a phone 390 px wide leaves 260 px for a drawing (measured in the browser).
      for (const [host, out] of Object.entries(pics)) for (const svg of String(out).matchAll(/<svg\b[^>]*viewBox="0 0 ([\d.]+) [\d.]+"[\s\S]*?<\/svg>/g)) for (const m of svg[0].matchAll(/<text\b[^>]*font-size="([\d.]+)"[^>]*>([^<]*)</g)) { checked++; const px = Number(m[1]) * Math.min(1, 260 / Number(svg[1])); if (px < 9.5) wrong.push(`20 ${host}: "${m[2]}" is ${px.toFixed(1)} px on a phone`); } }
    has('20 angle agrees with lesson 02', t, /under about 30–35° across the line, or about 45° counting the systems at both ends \(a 30% margin\)/);
    { const [a, b, c, d] = pic('iv-a1'), va = mark(a, 'va'), vb = mark(a, 'vb'), vab = mark(a, 'vab'); drawnAt('20 root 3', len(vab) / len(va), Math.sqrt(3), 0.002); drawnAt('20 equal phases', len(vb), len(va), 0.02); drawnAt('20 angle', turn(dir(va), dir(vb)), 120, 0.1);
      equal('20 Vab runs from the tip of Vb to the tip of Va', [vab.x1, vab.y1, vab.x2, vab.y2], [vb.x2, vb.y2, va.x2, va.y2]);
      const one = ['pa', 'pb', 'pc'].map(n => mark(b, n).pts), sum = mark(b, 'sum').pts; sum.forEach((q, i) => drawnAt('20 the three powers add up to a constant', one.reduce((s, w) => s + 150 - w[i][1], 0), 150 - q[1], 0.05)); drawnAt('20 steady total', sum[0][1], sum[17][1], 0.001);
      const tri = ['ia', 'ib', 'ic'].map(n => mark(c, n)); tri.forEach((l, i) => { const m = tri[(i + 1) % 3]; drawnAt('20 the currents close on themselves', Math.hypot(l.x2 - m.x1, l.y2 - m.y1), 0, 0.02); }); drawnAt('20 copper', mark(d, 'three').width / mark(d, 'single').width, 0.75, 0.001); }
    { const q = pics['iv-q2']; has('20 question 2', q, />20 MVA, 8%</, />138 kV</, />13\.8 kV</); gone('20 question 2 keeps its answer', q, /837|10\.5/); equal('20 question 2', [symbols(q, 'xfmr_2w'), symbols(q, 'ground')], [1, 0]); has('20 question 2', q, />three-phase short:</, />\? kA</, /One-line diagram: one line stands for all three phases/); equal('20 question 2 shows its fault', marked(q, 'fault').length, 1); gone('20 question 2', q, /One phase/);
      const [a, b] = pic('iv-a2'); drawnAt('20 eight percent', mark(a, 'part').width / mark(a, 'full').width, 0.08, 0.001); figures('20 fault', plain(a), /8% of the voltage: (\d+) A .*?all of it: ([\d.]+) kA/, rated, fault / 1e3); drawnAt('20 half the impedance', mark(b, 'z4').width / mark(b, 'z8').width, 2, 0.001); figures('20 fault', plain(b), /8%: ([\d.]+) kA .*?4%: (\d+) kA/, fault / 1e3, 2 * fault / 1e3); }
    { const [a, b, c] = pic('iv-a3'); equal('20 transformers disappear', [symbols(a, 'xfmr_2w'), symbols(b, 'xfmr_2w'), symbols(b, 'inductor')], [2, 0, 3]); 
      // IS 2026 (Part 5): 2011, Table 1, recognized minimum impedance in percent by rated power in kVA; the standard is based on IEC 60076-5.
      const least = kva => [[630, 4], [1250, 5], [2500, 6], [6300, 7], [25000, 8], [40000, 10], [63000, 11], [Infinity, 12.5]].find(([top]) => kva <= top)[1];
      for (const [name, kva] of [['small', 630], ['middle', 20000], ['large', 63001]]) drawnAt('20 minimum impedance, ' + name, mark(c, name).width / 16, least(kva), 0.02); has('20 minimum impedance', c, />up to 630 kVA: 4%</, />6\.3 to 25 MVA: 8%</, />above 63 MVA: 12\.5%</, /Minimum values/);
      figures('20 minimum impedance', plain(c), /(\d+) times the size, about (\d+) times the impedance/, 63000 / 630, Math.round(12.5 / 4)); figures('20 minimum impedance', t, /minimum values in the short-circuit standard run from (\d+)% up to 630 kVA to ([\d.]+)% above 63 MVA/, least(630), least(63001)); has('20 source of the minimum impedance', t, /IS 2026 \(Part 5\): 2011/); gone('20 no source supports one range for every transformer', html, /5&ndash;10% impedance|nearly all|regardless of size/i); }
    { gone('20 question 4 keeps its answer', pics['iv-q4'], /sin|cos/); const [a, b] = pic('iv-a4'); mark(a, 'p').pts.forEach(q => drawnAt('20 P against angle', (140 - q[1]) / 100, Math.sin((q[0] - 40) / 2.6 * Math.PI / 180), 0.002)); mark(a, 'small').pts.forEach(q => drawnAt('20 small angles', (140 - q[1]) / 100, (q[0] - 40) / 2.6 * Math.PI / 180, 0.002));
      drawnAt('20 Q follows the difference', mark(b, 'gap').height, mark(b, 'v1').height - mark(b, 'v2').height, 0.02); }
    { const [a, b, c] = pic('iv-a5'); drawnAt('20 loss', mark(a, 'at765').width / mark(a, 'at345').width, (345 / 765) ** 2, 0.001); drawnAt('20 SIL', mark(b, 'sil765').width / 0.1, 765 ** 2 / 255, 1); drawnAt('20 SIL', mark(b, 'sil345').width / 0.1, 345 ** 2 / 297, 1); figures('20 SIL', plain(b), /765 kV: ([\d,]+) MW .*?345 kV: (\d+) MW/, 765 ** 2 / 255, 345 ** 2 / 297);
      equal('20 one for six, three conductors on each', [marked(c, 'one').length, marked(c, 'six').length], [3, 3 * Math.round((765 ** 2 / 255) / (345 ** 2 / 297))]); }
    { const q = pics['iv-q6']; has('20 question 6', q, />500 kW</, />power factor</, />0\.75 lagging</, />480 V</, /One-line diagram: one line stands for all three phases/); gone('20 question 6 keeps its answer', q, /277|300|441|One phase/); equal('20 question 6', [symbols(q, 'capacitor'), symbols(q, 'ground')], [1, 1]);
      const [a, b, c, d] = pic('iv-a6'), base = mark(a, 'p'), cap = mark(a, 'cap'), left = mark(a, 'left'); drawnAt('20 power triangle', len(base) / 0.4, 500, 0.1); drawnAt('20 capacitor', len(cap) / 0.4, Q1 - Q2, 0.1); drawnAt('20 vars left', len(left) / 0.4, Q2, 0.1); equal('20 the capacitor takes the top', [cap.x2, cap.y2], [left.x2, left.y2]); has('20 the target', plain(a), /Corrected to 0\.95/); has('20 the target', plain(b), /at 0\.95/);
      // One scale up and across: the angles in the picture are the angles in the labels.
      drawnAt('20 triangle before', Math.atan2(len(cap) + len(left), len(base)) * 180 / Math.PI, Math.acos(0.75) * 180 / Math.PI, 0.05); drawnAt('20 triangle after', Math.atan2(len(left), len(base)) * 180 / Math.PI, Math.acos(0.95) * 180 / Math.PI, 0.05);
      figures('20 power triangle', plain(a), /(\d+) kVAr at first/, Q1); figures('20 power triangle', plain(a), /(\d+) kVAr from the bank/, Q1 - Q2); figures('20 power triangle', plain(a), /(\d+) kVAr left/, Q2); figures('20 power triangle', plain(a), /([\d.]+)° before ([\d.]+)° after/, ...[0.75, 0.95].map(f => Math.acos(f) * 180 / Math.PI));
      figures('20 current', plain(b), /before: (\d+) A .*?after: (\d+) A/, amp(0.75), amp(0.95)); drawnAt('20 current', mark(b, 'after').width / mark(b, 'before').width, 0.75 / 0.95, 0.001); figures('20 current', plain(b), /(\d+)% less current, (\d+)% less line loss/, 100 * (1 - 0.75 / 0.95), 100 * (1 - (0.75 / 0.95) ** 2));
      equal('20 the bank does not follow the load', mark(c, 'capnight').width, mark(c, 'capday').width); assert(mark(c, 'loadnight').width < mark(c, 'capnight').width && mark(c, 'loadday').width > mark(c, 'capday').width, '20: leading only at light load'); for (const [n, h] of [['h5', 5], ['h7', 7], ['tuned', 4.2]]) drawnAt('20 harmonic ' + n, (mark(d, n).x1 - 20) / 30, h, 0.005); }
    { gone('20 question 7 keeps its answer', pics['iv-q7'], /capacit|reactor|1\.09/i); for (const [svg, y] of [[pics['iv-q7'], 65], [pic('iv-a7')[1], 60]]) { equal('20 the far end is opened by a breaker', [symbols(svg, 'breaker'), symbols(svg, 'disconnect')], [2, 0]); has('20 question 7', svg, />closed</); openAt('20 question 7', svg, [[240, y]]); } const [a, b] = pic('iv-a7'), b200 = W60 / C_MI * 200; mark(a, 'v').pts.forEach(q => { const mi = (q[0] - 40) / 1.1; drawnAt('20 voltage along the open line', 1 + (130 - q[1]) / 800, Math.cos(b200 - W60 / C_MI * mi) / Math.cos(b200), 0.0002); }); figures('20 open end', plain(a), /voltage 1\.00 .*?voltage ([\d.]+)/, 1 / Math.cos(b200)); equal('20 reactor to ground', [symbols(b, 'inductor'), symbols(b, 'ground')], [1, 1]); has('20 reactor at the far end, on the line side', b, /cm-inductor" transform="translate\(205 110\)/, /cm-breaker" transform="translate\(240 60\)/, />at the far end</); }
    { const svg = pics['iv-a8'], r = ['heat', 'voltage', 'stability'].map(n => mark(svg, n)); equal('20 regions in order', r.map(q => Math.round((q.x - 40) / 0.85)), [0, 50, 200]); mark(svg, 'curve').pts.forEach(q => drawnAt('20 loadability', (218 - q[1]) / 50, curve((q[0] - 40) / 0.85), 0.01)); drawnAt('20 one third at 300 miles', (218 - mark(svg, 'far').cy) / (218 - mark(svg, 'near').cy), 1 / 3, 0.002); has('20 axis', svg, />limit, in multiples of SIL</); }
    { const svg = pics['iv-a9']; drawnAt('20 DC ties', mark(svg, 'ties').width / mark(svg, 'peak').width, 1220 / 91155, 0.0002); figures('20 DC ties', plain(svg), /([\d,]+) MW .*?([\d,]+) MW, about ([\d.]+)%/, 91155, 1220, 122000 / 91155); has('20 DC ties', words(svg).join(' '), /three DC ties and one variable-frequency transformer: 1,220 MW/); has('20 DC ties', t, /three DC ties and one variable-frequency transformer/, /Grid Insights/); gone('20 DC ties', html, /four DC/); }
    has('20 named in the pictures', pic('iv-a1')[0], />Vc</); has('20 named in the pictures', pic('iv-a6')[2], />plant VArs</, />bank VArs</); has('20 named in the pictures', pics['iv-a9'], />ERCOT record peak demand: 91,155 MW</);
    equal('20 both pairs of arrows are named', words(pic('iv-five-a')[1]).filter(w => w === 'two voltages').length, 2); has('20 named in the pictures', pic('iv-five-b')[0], />the areas show V²</); has('20 named in the pictures', pic('iv-five-b')[2], />5th harmonic</);
    has('20 roles', plain(pics['iv-a10']), /PUC \(Public Utility Commission of Texas\)/, /TDU .*wires/, /sells the energy/, /sets delivery rates/, /customer chooses/, /monthly bill/); has('20 who sends the bill', t, /sends the customer the monthly bill/); has('20 who sends the bill', html, /16 TAC &sect;25\.479/);
    has('20 magnitudes', pic('iv-a1')[0], />\|Vab\| = √3 × \|Va\|</); has('20 balanced', pic('iv-a1')[2], /Balanced currents/); figures('20 surge impedances', plain(pic('iv-a5')[1]), /lower Z ?c : (\d+) against (\d+) Ω/, 255, 297);
    { const a = pic('iv-five-a'), b = pic('iv-five-b'); equal('20 five things', a.length + b.length, 5); drawnAt('20 fault current', mark(a[0], 'fault').width / mark(a[0], 'rated').width, 1 / 0.08, 0.02); has('20 five things', a[0], /One division, and it is the most-used calculation there is/); has('20 five things', a[1], /VArs do not travel and voltage problems are local/);
      drawnAt('20 squares', mark(b[0], 's765').width ** 2 / mark(b[0], 's345').width ** 2, (765 / 345) ** 2, 0.01); has('20 five things', b[0], /Loss falls and SIL rises as V&sup2;/, /about six at 345 kV/); gone('20 five things', b[0], /Everything scales/); has('20 five things', b[1], /Thermal, then voltage drop, then stability/, /mainly fixes the first/); equal('20 length', ['l0', 'l50', 'l200'].map(n => (mark(b[1], n).x - 20) / 0.85), [0, 50, 200]); has('20 five things', b[2], /Check it before ordering, detune if it lands near the 5th/); drawnAt('20 fifth harmonic', (mark(b[2], 'h5').x1 - 20) / 30, 5, 0.005); }
    has('20', t, /75% of the copper/, /four or six/, /one third of its thermal/, /six single-circuit/, /22 July 2026/);
    gone('20', html, /\{400\}/, /≈ 400 Ω/, /1460/, /half the copper/, /bundle of six conductors/, /10% or/, /half its thermal/, /five 345 kV/i, /work of five/, /5 to 20/, /around 80 GW/, /a few hundred/);
});

// ==================== Across lessons ====================
attempt('dollars', () => {
    for (let i = 0; i <= 20; i++) {
        const id = String(i).padStart(2, '0');
        const open = read(id).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<(p|ul)\b[^>]*\bno-mathjax\b[^>]*>[\s\S]*?<\/\1>/g, '').replace(/\$\$[\s\S]*?\$\$/g, '');
        for (const block of open.split(/<(?!\/?w?br\b)[^>]+>/)) { checked++; if ((block.match(/\$/g) || []).length > 1) wrong.push(`${id}: needs class no-mathjax: ${block.replace(/\s+/g, ' ').trim().slice(0, 70)}`); }
    }
});
attempt('agreement', () => {
    // One spelling of reactive power: VAr, kVAr, MVAr. Code may still call a function vars.
    for (const id of ['02', '15', '17', '18', '20']) gone(id + ' reactive power is written VAr', plain(read(id)) + JSON.stringify(run(read(id)).shown), /\b[kMm]?(?:VAR|[Vv]ar)s?\b(?!\()/);
    // One way to draw an open breaker in the whole module.
    const hollow = id => (/const hollow = [^\r\n]*/.exec(read(id)) || ['none in lesson ' + id])[0]; for (const id of ['02', '20']) equal('open breaker as in lesson 07', hollow(id), hollow('07'));
    // The 45 degrees counted from system to system has a source in both lessons that use it.
    for (const id of ['02', '20']) has(id + ' source of the 45 degrees', read(id), /HICSS_2013\.pdf"[^>]*>On Computing Power System Steady-State Stability Using Synchrophasor Data<\/a>[^\r\n]*45&deg;/);
    has('02', run(read('02')).shown['tl-notes'], /3&ndash;10&times; R up to 345 kV/); has('20', plain(read('20')), /3 to 10 up to 345 kV/);
    const ratio = (c, s, n, d) => { const r = TABLE[c], gmr = { hawk: 0.0288, drake: 0.0375 }[c]; return X10 * Math.log10(s * Math.cbrt(2) / bundle(n, gmr, d)) / (ohm(c, 50) / n); };
    close(ratio('hawk', 8, 1), 3.4, 0.1, 'X/R at 69 kV'); close(ratio('drake', 28, 2, 1.5), 9.6, 0.1, 'X/R at 345 kV'); close(ratio('drake', 45, 6, 1.25), 23, 1, 'X/R at 765 kV');
    for (const [file, what] of [['index.html', /<script src="assets\/grid-line-model\.js\?v=\w+"><\/script>/], ['tools/build-standalone.js', /'assets\/grid-line-model\.js'/], ['tools/validate-schematics.js', /'grid-line-model\.js'/]]) has(file, fs.readFileSync(path.join(root, file), 'utf8'), what);
});

if (wrong.length) { console.error(`FAIL - ${wrong.length} problems:\n  ` + wrong.join('\n  ')); process.exit(1); }
console.log(`PASS - grid lines: ${checked} figures and statements in lessons 27-02, 15 to 18 and 20 match the recalculation.`);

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
function run(html, change = {}) {
    const values = {}, shown = {}, drawn = [];
    for (const m of html.matchAll(/<input [^>]*id="([\w-]+)"[^>]*value="([^"]*)"/g)) values[m[1]] = m[2];
    for (const m of html.matchAll(/<select id="([\w-]+)">([\s\S]*?)<\/select>/g)) values[m[1]] = /value="([^"]*)" selected/.exec(m[2])[1];
    const ctx = new Proxy({}, { get: (t, k) => k in t ? t[k] : (...a) => { if (k === 'fillText') drawn.push(String(a[0])); }, set: (t, k, v) => { t[k] = v; return true; } });
    const els = {}, canvas = new Set([...html.matchAll(/<canvas id="([\w-]+)"/g)].map(m => m[1])), ids = new Set([...html.matchAll(/id="([\w-]+)"/g)].map(m => m[1]));
    const el = id => ids.has(id) ? els[id] = els[id] || {
        get value() { return values[id]; }, set value(v) { values[id] = String(v); },
        set textContent(t) { shown[id] = t; }, set innerHTML(t) { shown[id] = t; }, get innerHTML() { return shown[id] || ''; },
        width: 720, height: 300, on: {}, addEventListener(k, f) { (this.on[k] = this.on[k] || []).push(f); },
        querySelector: () => null, getContext: canvas.has(id) ? () => ctx : undefined
    } : null;
    const AD = {
        TEK_COLORS: {}, num: id => { assert(id in values, 'no control ' + id); return Number(values[id]); },
        setText: (id, t) => { assert(ids.has(id), 'no element ' + id); shown[id] = t; },
        fmt: (x, d = 3) => x >= 1e6 ? (x / 1e6).toFixed(d) + 'M' : x >= 1e3 ? (x / 1e3).toFixed(d) + 'k' : x.toFixed(d),
        fmtInt: x => Math.round(x).toLocaleString('en-US')
    };
    const sandbox = { document: { getElementById: el }, AD, GridLine: M, console };
    sandbox.window = sandbox;
    vm.createContext(sandbox);
    for (const s of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(s[1], sandbox);
    for (const [id, v] of Object.entries(change)) { values[id] = String(v); for (const f of els[id].on.change || els[id].on.input) f(); }
    return { shown, values, drawn };
}
const first = s => number(/-?[\d,]+(?:\.\d+)?/.exec(s)[0]);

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
function amps(name, ts, ta, wind, sun = 1000) {
    const [D] = TABLE[name], tf = (ts + ta) / 2, dT = ts - ta;
    const rho = 0.0807 / (1 + 0.00367 * tf), mu = 0.00353 * Math.pow(tf + 273, 1.5) / (tf + 383.4), k = 0.00739 + 2.279e-5 * tf - 1.343e-9 * tf * tf;
    const re = D * rho * wind * 3600 / mu;
    const qc = Math.max(wind ? (1.01 + 0.371 * re ** 0.52) * k * dT : 0, wind ? 0.1695 * re ** 0.6 * k * dT : 0, 0.283 * Math.sqrt(rho) * D ** 0.75 * dT ** 1.25);
    const qr = 0.138 * D * 0.5 * (((ts + 273) / 100) ** 4 - ((ta + 273) / 100) ** 4), qs = 0.5 * sun * 0.3048 ** 2 * D / 12;
    return Math.sqrt((qc + qr - qs) / (ohm(name, ts) / 5280));
}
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
    has('02', t, /fewer than 14 for a generator or battery/, /six or fewer for a large load/); gone('02', html, /how close each new/);
    gone('02', html, /0\.259/, /0\.734/, /427 V/, /5\.9%/, /154\.5/, /every new interconnection/, /three or four 345/, /mine-mouth/, /CHARGING/, /0\.89/, /0\.13 MVAr/, /AD\.fmt\([^)]*, 0\)/, /0\.85\]/);
    const base = run(html).shown;
    figures('02 page', base['tl-sil'], /([\d,]+) MW/, sil(138, 380)); figures('02 page', base['tl-limit'], /([\d.]+)× SIL \(([\d,]+) MW\)/, curve(80), curve(80) * sil(138, 380));
    figures('02 page', base['tl-charge'], /([\d.]+) MVAr/, 80 * perMile(138, 380));
    for (const kv of [69, 138, 230, 345, 500, 765]) {
        const r = run(html, { 'tl-v': kv }), z = first(r.shown['tl-zc-val']), range = { 69: [366, 400], 138: [366, 405], 230: [365, 405], 345: [280, 366], 500: [233, 294], 765: [245, 266] }[kv];
        checked++; assert(z >= range[0] && z <= range[1], `02: ${kv} kV menu gives ${z} ohm`);
        assert.strictEqual(Number(r.values['tl-zc']), z, 'the slider moves with the menu'); figures('02 page', r.shown['tl-sil'], /([\d,]+) MW/, sil(kv, z));
    }
    const own = run(html, { 'tl-v': 765, 'tl-zc': 300 }); assert.strictEqual(first(own.shown['tl-zc-val']), 300, 'the reader can still move Zc');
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
    near(/near (\d+) A on a still, sunny 40 °C afternoon/, amps('drake', 75, 40, 0), 0.01);
    near(/about (\d+) A with the 2 ft\/s breeze/, A('drake'), 0.005);
    near(/about ([\d,]+) A on a windy 10 °C night/, amps('drake', 75, 10, 10, 0), 0.01);
    figures('15', t, /= ([\d,]+) A at unity power factor/, current(800, 345));
    // Heating time of Drake, from its own metal: heat stored per degree over heat lost per degree.
    const alu = 795e3 * Math.PI / 4 * 1e-6, steel = 0.7264 - alu, stored = 6.4516e-4 * (alu * 2700 * 900 * 1.02 + steel * 7780 * 480);
    const lost = T => amps('drake', T, 40, 2) ** 2 * ohm('drake', T) / MI, minutes = stored / ((lost(76) - lost(74)) / 2) / 60;
    checked++; assert(minutes > 10 && minutes < 15, `Drake time constant ${minutes} min`); has('15', t, /Drake needs roughly 10–15 minutes/);
    has('15', t, /names do not follow the order of size/, /10–70%/, /limited time/, /may lose strength/);
    gone('15', html, /in ascending size/, /20&ndash;30%/, /catenary arithmetic/, /4-hour/, /much past/);
    near(/Two-conductor bundle gives about ([\d,]+) A/, 2 * A('drake'), 0.005); near(/at (\d+)% of its rating/, 100 * current(800, 345) / (2 * A('drake')), 0.01);
    near(/Cardinal, about ([\d,]+) A, brings that down/, 2 * A('cardinal'), 0.005); near(/brings that down to (\d+)%/, 100 * current(800, 345) / (2 * A('cardinal')), 0.01);
    const R = 0.127 * 40, loss = 3 * 700 ** 2 * R / 1e6;
    figures('15', t, /0\.127 Ω\/mi × 40 = ([\d.]+) Ω per phase/, R); figures('15', t, /× 5\.08 = ([\d.]+) MW/, loss); figures('15', t, /roughly \$([\d.]+)M a year/, loss * 8760 * 40 / 1e6);
    gone('15', html, /0\.129/, /0\.385/, /1,200 A<\/td>/, /~900/, /near 900/, /1,800 A/, /works comfortably/, /windTerm/, /in spirit/, /base: \d/, /AD\.fmt\([^)]*, ?0\)/);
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
    has('16', t, /Army Corps of Engineers/, /rider on a horse/, /98 kV to ground/, /5 mA/, /0 °F \(-18 °C\) in the Heavy district/);
    figures('16', t, /\((\d+) °C\), must be 5 mA or less/, (120 - 32) / 1.8);
    gone('16', html, /non-navigable/, /goes slack/, /real sag is greater/);
    figures('16', t, /which is ([\d.]+) kV to ground, so a road crossing needs 18\.5 \+ 0\.4\(83\.7 - 22\)\/12 = ([\d.]+) ft/, toGround(138), clear(18.5, 138));
    figures('16', t, /adds roughly ([\d.]+) ft of length/, 1000 * 19e-6 * 100);
    figures('16', t, /half an inch of ice gives ([\d.]+) ft at 0 °C, against ([\d.]+) ft bare at 100 °C/, hang(900, 6300, 0, loaded(0.5)).sag, hang(900, 6300, 100).sag);
    figures('16', t, /48,000 = ([\d.]+) ft/, 1.094 * 800 ** 2 / 48000); figures('16', t, /so 4×: ([\d.]+) ft/, 1.094 * 1600 ** 2 / 48000);
    gone('16', html, /0&ndash;750 V/, /15\.5 ft/, /~23 ft|~31 ft|~20 ft/, /\* 0\.35/, /2\.3 ft/, /23&times;10/, /Math\.max\(500/, /AD\.fmt\([^)]*, ?0\)/);
    has('16', t, /line-to-ground/i, /over 750 V to 22 kV/, /50%/);
    const page = c => run(html, c).shown;
    for (const [c, sag] of [[{}, hang(900, 6300, 50).sag], [{ 'sg-temp': 100 }, hang(900, 6300, 100).sag], [{ 'sg-temp': 180 }, hang(900, 6300, 180).sag], [{ 'sg-ice': 1.5 }, hang(900, 6300, 0, loaded(1.5)).sag], [{ 'sg-temp': -20, 'sg-ice': 0.5 }, hang(900, 6300, -20, loaded(0.5)).sag], [{ 'sg-span': 2000 }, hang(2000, 6300, 50).sag]])
        near2('16 page', first(page(c)['sg-sag']), sag, 0.015);
    near2('16 page tension', first(page()['sg-tn']), hang(900, 6300, 50).T, 0.008);
    assert(first(page({ 'sg-ice': 1.5 })['sg-tn']) > first(page({ 'sg-temp': 0 })['sg-tn']), 'ice must raise the tension'); has('16 page', page({ 'sg-ice': 0.5 })['sg-note'], /0 °C/);
    has('16 page', page({ 'sg-temp': 120 })['sg-note'], /compression/, /slightly high/, /loses strength/); has('16 page', page({ 'sg-temp': 80 })['sg-note'], /loses strength/);
    gone('16 page', page({ 'sg-temp': 70 })['sg-note'], /loses strength/, /compression/);
});

// ==================== Lesson 17 ====================
attempt('17', () => {
    const html = read('17'), t = plain(html), one = line(345, 28, 1), two = line(345, 28, 2);
    has('17', t, /B = 14\.66×10 ?\^-6/); close(14.66e-6 / B10, 1, 1e-3, 'susceptance constant');
    figures('17', t, /= ([\d.]+) ft , which is the 1\.26/, two.D); figures('17', t, /× 2\.974 = ([\d.]+) Ω\/mi/, 0.2794 * Math.log10(35.3 / 0.0375));
    figures('17', t, /cuts reactance here by (\d+)%.*?raises SIL by (\d+)%/, 100 * (1 - two.x / one.x), 100 * (two.sil / one.sil - 1));
    figures('17', t, /roughly (\d+) kV of dry flashover each .*?\((\d+) kV for eight, (\d+) kV for ten\)/, 60, 485, 590); close(485 / 8, 60, 1, 'dry flashover per disc'); close(590 / 10, 60, 1, 'dry flashover per disc');
    figures('17', t, /about (\d+) kV per disc in service/, 138 / Math.sqrt(3) / 8);
    gone('17', html, /5\.79/, /0\.129/, /<strong>15 kV/, /by the same proportion/, /AD\.fmt\([^)]*, ?0\)/, /function bundleGMR/);
    const page = c => run(html, c).shown;
    figures('17 page', page()['li-zc'], /(\d+) Ω/, two.zc); figures('17 page', page()['li-sil'], /([\d,]+) MW/, two.sil); figures('17 page', page()['li-charge'], /([\d.]+) Mvar/, 345 ** 2 * two.b * 100);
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
    const I = current(900, 345, 0.98), limit = curve(85) * L.sil, rating = 2 * M.ampacity(M.CONDUCTORS.drake, { temp: 100 }), cold = 2 * M.ampacity(M.CONDUCTORS.drake);
    close(rating / (2 * amps('drake', 100, 40, 2)), 1, 0.006, 'rating at 100 degC');
    // The design must pass every one of its own checks at one conductor temperature.
    assert(cold < I && rating > 1.2 * I, 'the 75 degC rating fails and the 100 degC rating passes'); assert(limit > 900, 'one circuit out against loadability');
    figures('18 step 1', t, /SIL = 345²\/297 ≈ (\d+) MW → 2\.3 × 401 ≈ (\d+) MW per circuit/, L.sil, limit); figures('18 step 1', t, /about (\d+)% of that limit/, 100 * 900 / limit);
    figures('18 step 1', t, /about (\d+) MVAr of capacitive support/, 10 * Math.round(M.receivingSupport({ kv: 345, mw: 900, mvar: 900 * Math.tan(Math.acos(0.98)), r: Rt, x: Xt, b: L.b * 85 }) / 10));
    figures('18 step 2', t, /× 0\.98\) = ([\d,]+) A/, I); figures('18 step 2', t, /with two circuits: (\d+) A/, I / 2);
    const near = (p, v, tol) => { const m = p.exec(t); checked++; if (!m || Math.abs(number(m[1]) - v) > tol) wrong.push(`18: ${p} should be about ${v}`); };
    near(/a twin bundle carries ([\d,]+) A/, cold, 3); near(/about (\d+)% short/, 100 * (1 - cold / I), 0.5); near(/same bundle carries about ([\d,]+) A/, rating, 6); near(/, (\d+)% above the contingency current/, 100 * (rating / I - 1), 0.6);
    near(/to only about (\d+) °C/, M.conductorTemperature(M.CONDUCTORS.drake, I / 2), 0.6);
    figures('18 step 3', t, /0\.237\) = ([\d.]+) Ω\/mi/, L.x); figures('18 step 3', t, /R at 100 °C = 0\.1497 \/ 2 = ([\d.]+) Ω\/mi \(X\/R = ([\d.]+)\)/, R1, L.x / R1); figures('18 step 3', t, /Z = ([\d.]+) \+ j([\d.]+) Ω/, Rt, Xt);
    const hot = hang(1000, 6300, 100), heavy = hang(1000, 6300, -17.8, loaded(0.5, 4, 0.3));
    figures('18 step 4', t, /= ([\d.]+) ft at 15 °C/, 1.094 * 1e6 / (8 * 6300)); near(/sag grows to ([\d.]+) ft/, hot.sag, 0.15);
    figures('18 step 4', t, /18\.5 \+ 0\.4\(([\d.]+) - 22\)\/12 = ([\d.]+) ft/, toGround(345), clear(18.5, 345)); figures('18 step 4', t, /31\.4 \+ 24\.7 ≈ (\d+) ft/, 31.4 + 24.7);
    near(/tension rises to about ([\d,]+) lb/, heavy.T, 120); near(/([\d.]+)% of rated strength, inside/, 100 * heavy.T / 31500, 0.6);
    // Unloaded tension at the Heavy district's own temperature, where the code's 25% applies (2012 edition on).
    const still = hang(1000, 6300, -17.8).T;
    near(/At -18 °C with no ice or wind it is about ([\d,]+) lb/, still, 15); near(/lb, or ([\d.]+)%, just inside/, 100 * still / 31500, 0.06);
    gone('18', html, /extra sag/, /code limit is 25%/);
    const each = 85 * 5280 / 1000;
    figures('18 step 4', t, /about (\d+) structures for each line, and (\d+) for the two/, Math.ceil(each), 2 * Math.ceil(each));
    const n1 = 3 * I ** 2 * Rt / 1e6, normal = n1 / 2;
    figures('18 step 5', t, /Both circuits in service: 2 × 3 × 768² × 6\.36 = ([\d.]+) MW, or ([\d.]+)%/, normal, 100 * normal / 900); figures('18 step 5', t, /One circuit out: 3 × 1537² × 6\.36 = ([\d.]+) MW, or ([\d.]+)%/, n1, 100 * n1 / 900);
    figures('18 step 5', t, /× 8,760 × 0\.35 × \$40 ≈ \$([\d.]+)M a year/, normal * 8760 * 0.35 * 40 / 1e6);
    figures('18 answer', t, /= ([\d.]+) MW , about ([\d.]+)% of the 900 MW/, n1, 100 * n1 / 900);
    gone('18', html, /685/, /1,800 A/, /15% margin/, /29\.3/, /60\.3/, /2\.1&times;/, /326 MW/, /39\.0 MW/, /19\.5 MW/, /5\.5 ?(\+|Ω)/, /0\.129/, /5\.79/, /\* 1\.45/, /\(NESC\)/, /365/, /900 ?\* ?sub/, /AD\.fmt\([^)]*, ?0\)/);
    const page = c => { const r = run(html, c).shown, cells = {}; for (const m of r['sp-tbody'].matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)) cells[m[1]] = m[2]; return { ...r, cells }; };
    const d = page();
    figures('18 page', d['sp-n'], /(\d+) circuits/, 2); figures('18 page', d['sp-i'], /([\d,]+) A/, I); figures('18 page', d['sp-str'], /(\d+) \((\d+) per line\)/, 898, 449);
    figures('18 page', d['sp-z'], /([\d.]+) \+ j([\d.]+) Ω/, Rt, Xt); figures('18 page', d['sp-loss'], /([\d.]+) MW \(([\d.]+)%\)/, normal, 100 * normal / 900);
    figures('18 page', d['sp-cost'], /\$([\d.]+)M\/yr/, normal * 8760 * 0.35 * 40 / 1e6); figures('18 page', d['sp-charge'], /(\d+) Mvar/, 2 * 345 ** 2 * L.b * 85);
    figures('18 sheet', d.cells['Surge impedance loading'], /(\d+) MW/, L.sil); near2('18 sheet', first(d.cells['Ampacity per phase']), rating, 0.001); has('18 sheet', d.cells['Ampacity per phase'], /100 °C conductor/);
    // Other settings: independent of the page's own loop.
    const big = page({ 'sp-mw': 3000 }), left = Math.ceil(3000 / limit), Ib = current(3000, 345, 0.98);
    figures('18 page 3000 MW', big['sp-n'], /(\d+) circuits/, left + 1); figures('18 page 3000 MW', big['sp-i'], /([\d,]+) A/, Ib / left); figures('18 page 3000 MW', big['sp-loss'], /([\d.]+) MW/, 3 * Ib ** 2 * Rt / (left + 1) / 1e6);
    figures('18 sheet 3000 MW', big.cells['Full-load loss'], /([\d.]+) MW normal, ([\d.]+) MW with one circuit out/, 3 * Ib ** 2 * Rt / (left + 1) / 1e6, 3 * Ib ** 2 * Rt / left / 1e6);
    for (const span of [400, 800, 950, 1000, 1200, 1800]) {
        const cold = 100 * hang(span, 6300, -17.8).T / 31500, p = page({ 'sp-span': span }), shown = /([\d.]+)% at −18 °C \(code limit 25%\)/.exec(p.cells['Tension, no ice or wind']);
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
        assert(first(c['sp-i']) <= first(c.cells['Ampacity per phase']) + 1, `18: over its rating at ${kv} kV, ${mw} MW, ${mi} mi`); assert(!/NaN|undefined|Infinity/.test(JSON.stringify(c)), `18: bad output at ${kv} kV, ${mw} MW, ${mi} mi`);
    }
});

// ==================== Lesson 20 ====================
attempt('20', () => {
    const html = read('20'), t = plain(html);
    figures('20', html, /\\frac\{765\^2\}\{255\} \\approx (\d+)/, 765 ** 2 / 255); figures('20', html, /\\frac\{345\^2\}\{297\} \\approx (\d+)/, 345 ** 2 / 297);
    figures('20', t, /a ratio of ([\d.]+)/, (765 ** 2 / 255) / (345 ** 2 / 297)); figures('20', t, /can rise about (\d+)%/, 100 * (1 / Math.cos(W60 / C_MI * 200) - 1));
    figures('20', t, /total ([\d,]+) MW, about ([\d.]+)% of the record peak of ([\d,]+) MW/, 600 + 220 + 100 + 300, 100 * 1220 / 91155, 91155);
    has('20', t, /the most the transformer alone can deliver/, /motors/i, /from the stronger end with the reactors in service/); has('03', plain(read('03')), /the most the transformer alone can deliver/);
    gone('20', t, /conservative number/, /close the remote end first/); gone('03', read('03'), /reasonable worst case/);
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
    has('02', plain(read('02')), /3–10× R up to 345 kV/); has('20', plain(read('20')), /3 to 10 up to 345 kV/);
    const ratio = (c, s, n, d) => { const r = TABLE[c], gmr = { hawk: 0.0288, drake: 0.0375 }[c]; return X10 * Math.log10(s * Math.cbrt(2) / bundle(n, gmr, d)) / (ohm(c, 50) / n); };
    close(ratio('hawk', 8, 1), 3.4, 0.1, 'X/R at 69 kV'); close(ratio('drake', 28, 2, 1.5), 9.6, 0.1, 'X/R at 345 kV'); close(ratio('drake', 45, 6, 1.25), 23, 1, 'X/R at 765 kV');
    for (const [file, what] of [['index.html', /<script src="assets\/grid-line-model\.js\?v=\w+"><\/script>/], ['tools/build-standalone.js', /'assets\/grid-line-model\.js'/], ['tools/validate-schematics.js', /'grid-line-model\.js'/]]) has(file, fs.readFileSync(path.join(root, file), 'utf8'), what);
});

if (wrong.length) { console.error(`FAIL - ${wrong.length} problems:\n  ` + wrong.join('\n  ')); process.exit(1); }
console.log(`PASS - grid lines: ${checked} figures and statements in lessons 27-02, 15 to 18 and 20 match the recalculation.`);

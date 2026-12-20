#!/usr/bin/env node
'use strict';

// Power lessons 27-00, 01, 03, 04 and 05: AC power, per unit, transformers,
// faults and voltage. Every expected value is worked out here from the physics,
// by a different route from the page where there is one, and the page's own
// calculators are run and compared with it. A figure that cannot be found is a
// failure too, so rewording a sentence cannot hide it.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

process.chdir(path.dirname(__dirname));
const file = n => `lessons/module-27/lesson-0${n}.html`;
const read = n => fs.readFileSync(file(n), 'utf8');
const ENTITIES = { nbsp: ' ', mdash: '—', ndash: '–', times: '×', minus: '−', deg: '°', Omega: 'Ω', amp: '&', lt: '<', gt: '>', middot: '·', radic: '√', asymp: '≈', parallel: '∥', sup2: '²', Phi: 'Φ', rarr: '→', Prime: '″', prime: '′' };
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<(\/?)(sub|sup)>/g, '').replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+);/g, (m, k) => ENTITIES[k] || m).replace(/−/g, '-').replace(/\s+/g, ' ');
const text = (lesson, id) => lesson.document.getElementById(id).textContent;
const number = s => { const m = /-?[\d,]*\.?\d+/.exec(String(s)); assert(m, `no number in "${s}"`); return Number(m[0].replace(/,/g, '')); };
const close = (got, want, tol, what) => { checked++; assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`); };
let checked = 0;

/* Set several controls, then fire the handler of each one. */
function set(lesson, values) {
    for (const [id, v] of Object.entries(values)) lesson.document.getElementById(id).value = String(v);
    for (const id of Object.keys(values)) {
        const el = lesson.document.getElementById(id);
        const listeners = el._listeners.get('input') || el._listeners.get('change') || [];
        assert(listeners.length, `${id} has no handler`);
        for (const fn of listeners) fn();
    }
}
/* Each captured number must equal the calculated one at the precision printed. */
function figures(body, pattern, ...want) {
    const found = pattern.exec(body);
    assert(found, `not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => {
        const shown = found[i + 1].replace(/,/g, ''), places = (shown.split('.')[1] || '').length;
        checked++;
        assert.strictEqual(Number(shown), Number(value.toFixed(places)), `${pattern} figure ${i + 1}: printed ${shown}, calculated ${value}`);
    });
}
const gone = (body, patterns, where) => patterns.forEach(p => assert.doesNotMatch(body, p, `${where} still says ${p}`));
const deg = Math.PI / 180, ROOT3 = Math.sqrt(3);

// ---------- 27-00: AC power ----------
{
    const html = read(0), t = plain(html);
    figures(t, /12\.47 kV distribution feeder reaches ([\d.]+) kV between two phases at the crest, and ([\d.]+) kV from one phase to neutral/,
        12.47 * Math.SQRT2, 12.47 * Math.SQRT2 / ROOT3);

    // An average-responding meter shows the mean rectified value times the sine's form factor.
    const N = 20000, meter = wave => {
        let avg = 0, sq = 0;
        for (let i = 0; i < N; i++) { const v = wave((i + 0.5) / N); avg += Math.abs(v) / N; sq += v * v / N; }
        return 100 * (avg * Math.PI / (2 * Math.SQRT2) / Math.sqrt(sq) - 1);
    };
    close(meter(x => Math.sin(2 * Math.PI * x)), 0, 1e-6, 'meter on a sine');
    const square = meter(x => x < 0.5 ? 1 : -1), triangle = meter(x => 1 - 4 * Math.abs(x - 0.5));
    figures(t, /reads (\d+)% high on the square wave, (\d+)% low on the triangle/, square, -triangle);
    assert(meter(x => x % 0.5 < 0.1 ? Math.sign(0.5 - x) : 0) < -40, 'narrow pulses should read far too low');

    // Copper for the same line-to-line voltage, power and loss.
    const line3 = 1 / ROOT3, area3 = 3 * line3 ** 2 / 2;         // 2·I²·R1 = 3·I3²·R3, area goes as 1/R
    figures(t, /three-phase needs three carrying ([\d.]+)% of it/, 100 * line3);
    figures(t, /that takes ([\d.]+)% of the copper/, 100 * 3 * area3 / 2);
    close(area3, 0.5, 1e-12, 'each three-phase conductor needs half the area');
    assert(/each of the three conductors can have half the area/.test(t));

    figures(t, /releases (\d+) kW of capacity from a transformer/, 1000 * 0.98 - 1000 * 0.80);
    assert(/1000 \\times 0\.80 = 800/.test(t), 'problem 3 must say where the 180 kW starts');
    assert(/5 W threshold for lighting equipment/.test(t) && /cdn\.standards\.iteh\.ai\/samples\/22247/.test(html), 'IEC 61000-3-2 threshold and its source');
    gone(t, [/17\.6 kV line-to-neutral/, /will read low/, /half the copper/, /releases 80 kW/, /75 W/, /is the most common way/], '27-00');

    const page = render(file(0));
    close(number(text(page, 'pf-s1')), 100 / 0.7, 0.05, 'power triangle: S');
    close(number(text(page, 'pf-loss')), 100 * (0.7 / 0.95) ** 2, 0.5, 'power triangle: loss');
}

// ---------- Wording that a review found wrong ----------
gone(read(0), [/transformer hums at 120/, /restrict the airflow/], '27-00');
gone(read(1), [/BIL are all sized against/], '27-01');
assert.match(plain(read(1)), /BIL, though, is set by lightning and switching surges/);
gone(read(4), [/Its presence <em>is<\/em>/, /Zero in a healthy system/], '27-04');
assert.match(plain(read(4)), /unbalanced single-phase load/i);

// ---------- 27-01: three phase and per unit ----------
{
    const html = read(1), t = plain(html), page = render(file(1));
    figures(t, /line peaks at ([\d.]+) kV per conductor/, 345 * Math.SQRT2 / ROOT3);
    const show = (S, V, z) => {
        set(page, { 'pu-sbase': S, 'pu-vbase': V, 'pu-z': z });
        const amps = S * 1e6 / (ROOT3 * V * 1e3) / z;
        close(number(text(page, 'pu-ifault')), amps, 0.51, `fault current ${S} MVA, ${V} kV, ${z} pu`);
        close(number(text(page, 'pu-mva')), S / z, 0.51, 'fault duty');
        assert(/MVA$/.test(text(page, 'pu-mva')) && !/k/.test(text(page, 'pu-mva')), 'fault duty must be in plain MVA');
        return { kA: amps / 1000, note: text(page, 'pu-note') };
    };
    // The same 20 GVA is a hard duty at 138 kV and an easy one at 765 kV.
    const hard = show(1000, 138, 0.05), easy = show(1000, 765, 0.04), mid = show(1000, 345, 0.03), top = show(1000, 345, 0.04);
    assert(hard.kA > 63 && /above 63 kA/i.test(hard.note), '138 kV, 20 GVA should warn');
    assert(easy.kA < 40 && !/above 63 kA/i.test(easy.note) && /A 40 kA breaker covers it/.test(easy.note), '765 kV, 25 GVA should not warn');
    assert(mid.kA > 50 && mid.kA < 63 && /needs a 63 kA breaker/.test(mid.note));
    assert(top.kA > 40 && top.kA < 50 && /needs a 50 kA breaker/.test(top.note));
    close(show(100, 138, 0.355).kA * 1000, 1179, 1, 'worked example');
    figures(text(page, 'pu-note'), /up to ([\d.]+) pu/, 40000 / (100e6 / (ROOT3 * 138e3)));
    gone(html, [/Above about 20 GVA/, /mva > 20000/, /single most common/, /Every utility short-circuit model/], '27-01');
}

// ---------- 27-03: transformers ----------
{
    const html = read(3), t = plain(html), page = render(file(3));
    // Vector group from the winding connection. ANSI: each LV phase sits 30 degrees behind its HV phase.
    // Clock hour n puts the LV phasor n × 30 degrees behind the HV one.
    const behind = clock => ((clock * 30 + 180) % 360) - 180;
    close(behind(1), 30, 1e-9, 'Dyn1: LV lags, so HV leads by 30 degrees');
    close(behind(11), -30, 1e-9, 'Dyn11: LV leads');
    assert(/Dyn1 — delta HV, wye-grounded LV, HV leading LV by 30°/.test(t), 'Dyn1 is the group whose HV leads');
    assert(/Dyn11 is the opposite: there the LV leads/.test(t));
    assert(/YNd1/.test(t), 'step-up unit group');
    assert(/high-side breaker, Dyn1 transformer/.test(t), 'caption');
    assert(/text: 'Dyn1'/.test(html) && /text: 'HV leads LV by 30°'/.test(html), 'drawing label');
    assert.strictEqual((html.match(/Dyn11/g) || []).length, 1, 'Dyn11 may appear once, as the opposite case');
    assert(/Not drawn: the CT on the transformer's neutral/.test(t), 'the caption must not point at a CT that is not drawn');

    const gap = 2 * Math.sin(15 * deg);
    figures(t, /2 sin 15° = ([\d.]+) pu of voltage .*? two equal (\d+)% units .*? about ([\d.]+) times rated current/, gap, 8, gap / 0.16);

    const faa = dT => Math.exp(15000 / 383 - 15000 / (383 + dT));   // C57.91-2011 ageing equation
    close(faa(14), 4, 0.05, 'ageing rule');
    assert(/hottest spot by 14 °C consumes 22 = 4 hours/.test(t));
    assert(/C57\.91-2025/.test(t) && /March 2026/.test(t), 'current edition');

    const RATINGS = [12.5, 16, 20, 25, 31.5, 40, 50, 63];           // IEEE C37.04-2018 tables 8, 12 and 16
    for (const [mva, z, lv] of [[20, 8, 12.47], [30, 8, 12.47], [40, 8, 12.47], [50, 8, 12.47], [65, 8, 12.47], [80, 8, 12.47], [100, 8, 12.47], [130, 8, 12.47], [400, 5, 12.47]]) {
        set(page, { 'tx-mva': mva, 'tx-z': z, 'tx-lv': lv, 'tx-src': 20000 });
        const kA = 100 / (ROOT3 * lv) / (100 / 20000 + z / 100 * 100 / mva), want = RATINGS.find(r => kA <= r);
        close(number(text(page, 'tx-ifault')), kA * 1000, 0.51, `fault at ${mva} MVA`);
        const said = /covers this: (above )?([\d.]+) kA/.exec(text(page, 'tx-note'));
        assert(said, text(page, 'tx-note'));
        if (want) assert(!said[1] && Number(said[2]) === want, `${kA.toFixed(1)} kA: said ${said[0]}, expected ${want} kA`);
        else assert(said[1], `${kA.toFixed(1)} kA is above every rating in the list`);
        checked++;
    }
    set(page, { 'tx-src': 2000 });
    assert.strictEqual(text(page, 'tx-src-val'), '2,000 MVA');
    figures(t, /\(1\/0\.45\) × 4,630 = ([\d.]+) kA/, 100 / (ROOT3 * 12.47) / 0.45);
    gone(t, [/dead short/, /HV leading LV by 30°\. The near-universal/, /20% overload/], '27-03');
}

// ---------- 27-04: faults ----------
const C = {
    add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]],
    mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]],
    div: (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; },
    abs: a => Math.hypot(a[0], a[1])
};
/* Solved in phase quantities, with no sequence network formula: V = E − Z·I with the fault's own conditions. */
function faults(x1, x2, x0, r) {
    const A = [-0.5, ROOT3 / 2], A2 = [-0.5, -ROOT3 / 2], R = [r, 0], third = v => [v[0] / 3, v[1] / 3];
    const j = x => [0, x], sum = (...v) => v.reduce(C.add);
    const self = third(sum(j(x0), j(x1), j(x2)));
    // Current in phase c alone has I1 = a²/3 and I2 = a/3, so its drop in phase b is (Z0 + a·Z1 + a²·Z2)/3.
    const Zbc = third(sum(j(x0), C.mul(A, j(x1)), C.mul(A2, j(x2)))), Zcb = third(sum(j(x0), C.mul(A2, j(x1)), C.mul(A, j(x2))));
    const Ea = [1, 0], Eb = A2, Ec = A;
    const slg = C.abs(C.div(Ea, C.add(self, R)));
    const balanced = C.abs(C.div(Ea, C.add(j(x1), R)));
    // Line to line: Ic = −Ib and Vb − Vc = R·Ib.
    const ll = C.abs(C.div(C.sub(Eb, Ec), C.add(C.sub(C.add(self, self), C.add(Zbc, Zcb)), R)));
    // Double line to ground: Vb = Vc = R·(Ib + Ic).
    const m11 = C.add(self, R), m12 = C.add(Zbc, R), m21 = C.add(Zcb, R), m22 = m11;
    const det = C.sub(C.mul(m11, m22), C.mul(m12, m21));
    const Ib = C.div(C.sub(C.mul(Eb, m22), C.mul(m12, Ec)), det), Ic = C.div(C.sub(C.mul(m11, Ec), C.mul(m21, Eb)), det);
    return { '3p': balanced, slg, ll, dlg: Math.max(C.abs(Ib), C.abs(Ic)), dlgg: C.abs(C.add(Ib, Ic)) };
}
{
    const html = read(4), t = plain(html), page = render(file(4));
    const bolted = faults(0.25, 0.25, 0.15, 0);
    close(bolted['3p'], 4, 1e-9, 'solver: three-phase'); close(bolted.slg, 3 / 0.65, 1e-9, 'solver: line to ground');
    close(bolted.ll, ROOT3 / 0.5, 1e-9, 'solver: line to line'); close(bolted.dlg, 4.41, 0.005, 'solver: double line, phase'); close(bolted.dlgg, 5.45, 0.005, 'solver: double line, ground');
    close(faults(0.25, 0.25, 0.15, 0.25)['3p'], 2.83, 0.005, 'resistance adds at right angles');

    for (const [z1, z2, z0, zf] of [[0.25, 0.25, 0.15, 0], [0.25, 0.25, 0.15, 0.25], [0.25, 0.5, 0.2, 0], [0.1, 0.3, 1.5, 0.4], [0.02, 0.02, 0.01, 1], [1, 1, 2, 0.05], [0.5, 0.2, 0.7, 0], [0.5, 0.2, 0.7, 0.3], [0.2, 0.2, 0.2, 0.1]]) {
        set(page, { 'sc-z1': z1, 'sc-z2': z2, 'sc-z0': z0, 'sc-zf': zf, 'sc-base': 418 });
        const want = faults(z1, z2, z0, zf), label = JSON.stringify([z1, z2, z0, zf]);
        for (const k of Object.keys(want)) {
            const shown = text(page, 'sc-' + k);
            close(number(shown), want[k], 0.0051, `${k} at ${label}`);
            close(number(/\((.*)\)/.exec(shown)[1]), want[k] * 418, 0.51, `${k} amps at ${label}`);
        }
        // The note must tell the truth about the two faults it compares, with or without resistance.
        const note = text(page, 'sc-note'), gapPu = want.slg - want['3p'];
        const says = /larger than the three-phase/.test(note) ? 1 : /smaller than the three-phase/.test(note) ? -1 : /equal to the three-phase/.test(note) ? 0 : NaN;
        assert.strictEqual(says, Math.abs(gapPu) < 1e-9 ? 0 : Math.sign(gapPu), `${label}: "${note}" but SLG − 3Φ = ${gapPu}`);
        assert.strictEqual(Math.sign(Math.round((2 * z1 - z2 - z0) * 1e9)), says, `Z0 against 2·Z1 − Z2 at ${label}`);
        checked++;
    }
    set(page, { 'sc-z1': 0.25, 'sc-z2': 0.25, 'sc-z0': 0.15, 'sc-zf': 0 });
    figures(t, /I1 = 1\/\(0\.25 \+ 0\.25 ∥ 0\.15\) = ([\d.]+) pu\. The phase current is ([\d.]+) pu, or ([\d,]+) A, and the ground current is ([\d.]+) pu, or ([\d,]+) A/,
        1 / (0.25 + 0.25 * 0.15 / 0.40), bolted.dlg, bolted.dlg * 418, bolted.dlgg, bolted.dlgg * 418);
    figures(t, /= 3\/0\.65 = ([\d.]+) pu → ([\d,]+) A/, 3 / 0.65, 3 / 0.65 * 418);
    assert((t.match(/Z0 < 2Z1 - Z2/g) || []).length >= 2, 'the general condition belongs in the text and in the answer');
    assert(/Z0 \+ 3Zf/.test(t) && /Z2 \|\| \(Z0 \+ 3Zf\)/.test(html), 'ground impedance goes, times three, in the zero-sequence branch');
    // X″d of 0.125 to 0.2 pu gives the 5 to 8 times that the text quotes.
    figures(t, /1\/X″d, or (\d)–(\d) times rated current for a reactance of 0\.125–0\.2 pu/, 1 / 0.2, 1 / 0.125);
    assert(/1\.2–1\.5 times/.test(t) && /osti\.gov\/servlets\/purl\/3011876/.test(html), 'inverter current limit and its source');
    figures(t, /about (\d+) Ω on reinforced concrete/, 95);
    close(12500 / ROOT3 / 95, 75, 2, '95 ohm matches about 75 A at 12.5 kV');
    gone(html, [/z1 \+ zf\b/, /the ground fault beats the three-phase/, /can be tens of ohms/, /1\.1&ndash;1\.2/, /fmt\(pu \* base, 0\)/], '27-04');
    gone(t, [/When Z0 < Z1, which happens/], '27-04');
}

// ---------- 27-05: power flow and voltage ----------
{
    const html = read(5), t = plain(html), page = render(file(5));
    assert(/0\.95–1\.05 pu before a contingency and 0\.90–1\.05 pu after one/.test(t), 'ERCOT limits');
    assert(/TPL-001 does not set the numbers/.test(t) && /AEP plans its ERCOT system to 0\.92 pu/.test(t));
    assert(/more than 8%/.test(t) && /ercot\.com\/files\/docs\/2026\/11\/30\/December-1-2026-Planning-Guide\.pdf/.test(html) && /TPL-001-5\.1\.pdf/.test(html));
    gone(html, [/under NERC TPL-001/, /floor in NERC/, /TPL-001 post-contingency/, /mandatory engineering/, /P <= 8/, /pMax = 8/, /far more margin than this/], '27-05');

    // Nose by a separate route: the power-angle equation with the load's power factor gives V = cos δ − tan φ · sin δ.
    const nose = (X, pf) => {
        const tan = Math.tan(Math.acos(pf)), P = d => (Math.cos(d) - tan * Math.sin(d)) * Math.sin(d) / X;
        let lo = 0, hi = Math.PI / 2;
        for (let i = 0; i < 200; i++) { const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3; if (P(a) < P(b)) lo = a; else hi = b; }
        return P(lo);
    };
    const volts = (P, X, pf) => {       // upper branch, by bisection on the angle below the nose
        const tan = Math.tan(Math.acos(pf)), V = d => Math.cos(d) - tan * Math.sin(d), top = (Math.PI / 2 - Math.acos(pf)) / 2;
        let lo = 0, hi = top;
        for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (V(m) * Math.sin(m) / X < P) lo = m; else hi = m; }
        return V(lo);
    };
    close(nose(0.25, 0.95), 1.448, 0.0005, 'solver: default nose'); close(nose(0.05, 1), 10, 1e-9, 'solver: shortest line');

    const opened = { v: text(page, 'pv-v'), status: text(page, 'pv-status') };
    assert.notStrictEqual(opened.v, 'no solution', 'the calculator must open on a load the line can carry');
    assert.strictEqual(opened.status, 'stable');

    const seen = new Set();
    for (const X of [0.05, 0.1, 0.11, 0.25, 0.4, 0.8]) for (const pf of [0.8, 0.85, 0.95, 1]) for (const load of [0, 0.1, 0.45, 0.5, 0.75, 1, 1.4, 1.45, 2, 3, 4, 4.9, 5]) {
        set(page, { 'pv-x': X, 'pv-pf': pf, 'pv-load': load });
        const top = nose(X, pf), where = `X ${X}, pf ${pf}, load ${load}`, status = text(page, 'pv-status'), note = text(page, 'pv-note');
        close(number(text(page, 'pv-pmax')), top, 0.0051, `nose at ${where}`);
        seen.add(status);
        if (Math.abs(load - top) < 1e-6) continue;          // exactly on the tip
        if (load > top) { assert.strictEqual(status, 'VOLTAGE COLLAPSE', where); continue; }
        const v = volts(load, X, pf);
        close(number(text(page, 'pv-v')), v, 0.00051, `voltage at ${where}`);
        const want = load * 1.05 >= top ? 'at the nose' : v < 0.90 ? 'voltage below limit' : v < 0.95 ? 'low for normal operation' : 'stable';
        assert.strictEqual(status, want, `${where}: ${v.toFixed(3)} pu`);
        if (want === 'voltage below limit') assert(/below 0\.90 pu/.test(note), note);
        assert.doesNotMatch(note, /0\.92 pu|TPL/);
    }
    assert.strictEqual(seen.size, 5, `every message should be reachable, saw ${[...seen].join(', ')}`);
    assert(/Y\(0\.95\)/.test(html) && /Y\(0\.90\)/.test(html), 'both limits should be drawn');

    // The two lines drawn and the axis must hold every nose the sliders can reach.
    const axis = new Function(`${/function axisFor\(X\) \{[\s\S]*?\n {4}\}/.exec(html)[0]}; return axisFor;`)();
    for (let X = 0.05; X < 0.805; X += 0.01) {
        const a = axis(X);
        assert(a.max >= 1.2 / (2 * X) - 1e-9, `axis ${a.max} is too short for X = ${X.toFixed(2)}`);
        assert.strictEqual(a.max / a.divisions % 0.5, 0, 'round tick labels'); checked++;
    }
    figures(t, /= 5 × 0\.342 = ([\d.]+) pu/, 5 * Math.sin(20 * deg));

    // Power-angle messages: 90 degrees is the limit itself, and the model has no line charging.
    set(page, { 'pa-v1': 1, 'pa-v2': 0.98, 'pa-x': 0.2, 'pa-d': 90 });
    assert.match(text(page, 'pa-note'), /^At 90° .* limit/); assert.doesNotMatch(text(page, 'pa-note'), /past/);
    set(page, { 'pa-v1': 0.9, 'pa-v2': 1.1, 'pa-x': 0.2, 'pa-d': 10 });
    assert(0.9 < 1.1 * Math.cos(10 * deg) && number(text(page, 'pa-q')) < 0, 'sending-end Q should be negative here');
    assert.match(text(page, 'pa-note'), /cos δ is larger than V₁/); checked += 3;
    gone(html, [/lightly loaded line generating/, /At and beyond 90/], '27-05');
}

console.log(`PASS - ${checked} figures and calculator results in lessons 27-00, 01, 03, 04 and 05 match separate calculations.`);

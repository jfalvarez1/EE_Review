#!/usr/bin/env node
'use strict';

// Technical errors that were live in the lessons and that no other check could
// see: every sum evaluated as written, but the formula, the rule or the source
// was wrong. Expected values here are derived again from the physics, not
// copied from the lesson, so a lesson and its test cannot be wrong together.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const read = f => fs.readFileSync(path.join(ROOT, 'lessons', f), 'utf8');
const text = (lesson, id) => lesson.document.getElementById(id).textContent.replace(/\u00a0/g, ' ');
// Text that must not come back counts with and without a space before the unit.
const glue = s => s.replace(/(\d)(?:\s|&nbsp;)+(?=[A-Za-zµμΩ&])/g, '$1');
const number = s => parseFloat(String(s).replace('−', '-'));
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
function change(lesson, id, value, event = 'input') {
    const el = lesson.document.getElementById(id);
    el.value = String(value);
    const listeners = el._listeners.get(event) || [];
    assert(listeners.length, `${id} has no ${event} handler`);
    for (const fn of listeners) fn();
}
const deg = rad => rad * 180 / Math.PI;

// 25-16. Rebuild the loop phase from the zeros and poles the page shows, with
// the power stage as a complex transfer function, and recover the phase margin.
const comp = render('lessons/module-25/lesson-16.html');
function loopPhaseMargin(fcKhz, lUh, cUf, esrMohm) {
    const w = 2 * Math.PI * fcKhz * 1e3, l = lUh * 1e-6, c = cUf * 1e-6, esr = esrMohm * 1e-3;
    // H = (1 + jwRC) / (1 - w²LC + jw·2RC), the lesson's Q with DCR = ESR.
    const num = [1, w * esr * c], den = [1 - w * w * l * c, w * 2 * esr * c];
    const re = num[0] * den[0] + num[1] * den[1], im = num[1] * den[0] - num[0] * den[1];
    const plant = deg(Math.atan2(im, re));
    close(number(text(comp, 'comp-plant')), plant, 0.51, 'power-stage phase');
    const fz = number(text(comp, 'comp-fz')), fp = number(text(comp, 'comp-fp'));
    assert(fz < fcKhz && fp > fcKhz, `zeros ${fz} kHz and poles ${fp} kHz must straddle ${fcKhz} kHz`);
    return 180 + plant - 90 + 2 * deg(Math.atan(fcKhz / fz) - Math.atan(fcKhz / fp));
}
close(loopPhaseMargin(50, 10, 100, 10), 52, 1, 'phase margin at the defaults');
change(comp, 'comp-pm', 60);
close(loopPhaseMargin(50, 10, 100, 10), 60, 1, 'phase margin after the target changes');
change(comp, 'loop-esr', 1);
close(loopPhaseMargin(50, 10, 100, 1), 60, 1, 'phase margin after the power stage changes');

// 13-07. Control-to-output gain has units of V/V only if R is divided by Ri.
const loop = read('module-13/lesson-07.html');
assert.match(loop, /Gvc\(s\) ≈ \(R\/Ri\)/);
assert.doesNotMatch(loop, /Vin × Ri/);

// 05-11. One-collector CMRR from the two small-signal gains.
const pair = render('lessons/module-05/lesson-11.html', undefined, true);
assert(pair.figures.get('dp-equivalent')?.svg, 'Missing compensation capacitor equivalent');
const cmrrDb = (icMa, rtail) => {
    const re = 26 / icMa, rc = 1000;
    return 20 * Math.log10((rc / (2 * re)) / (rc / (2 * rtail + re)));
};
close(number(text(pair, 'cmrr-result')), cmrrDb(1, 100e3), 0.1, 'CMRR calculator');
const pairSource = read('module-05/lesson-11.html');
const answer = id => number(new RegExp(`id: '${id}'[\\s\\S]*?expected: ([\\d.]+)`).exec(pairSource)[1]);
close(answer('M1L3-L3b'), cmrrDb(0.5, 1e3), 0.3, 'resistor-tail exercise');
close(answer('M1L3-L4b'), cmrrDb(0.5, 500e3), 0.3, 'Wilson-tail exercise');
assert.doesNotMatch(pairSource, /2\s*\*\s*gm|2gm|2g<sub>m/);

// 01-05 and 01-09. The 10 °C doubling is FET leakage, not bipolar base current.
const dc = render('lessons/module-01/lesson-05.html');
const ibError = (type, temp) => {
    change(dc, 'dc-type', type, 'change');
    change(dc, 'dc-temp', temp);
    return text(dc, 'dc-err-ib');
};
assert.equal(ibError('bjt', 85), ibError('bjt', 25), 'bipolar bias current must not follow the FET rule');
// 50 pA × 2^6 × 10 kΩ × gain of 10 = 320 µV
assert.match(ibError('jfet', 85), /^320(\.0+)?\s*[µu]V$/);
const bias = read('module-01/lesson-09.html');
const ib = /JFET-input op-amp has IB = 50(?:\s|&nbsp;)?pA at 25(?:\s|&nbsp;)?°C[\s\S]*?answer: ([\d.]+)[\s\S]*?unit: "nA"/.exec(bias);
assert(ib, 'the bias-current exercise must ask about a FET input');
close(number(ib[1]), 50e-3 * Math.pow(2, (85 - 25) / 10), 0.01, 'bias-current exercise');

// 10-08. Knee frequency is 0.5/tr; 0.35/tr is the -3 dB bandwidth.
const emi = render('lessons/module-10/lesson-08.html');
assert.match(text(emi, 'emi-bw'), /^500(\.0+)?\s*MHz$/);

// 11-14. Two independent 1% resistors, each with a sensitivity of one half.
const rss = /RSS: ±([\d.]+)%/.exec(read('module-11/lesson-14.html'));
close(number(rss[1]), Math.hypot(0.5, 0.5), 0.005, 'RSS tolerance of an equal divider');

// 22-02. Self-resonance of each listed range at the stated 1 nH.
const emc = read('module-22/lesson-02.html');
const scale = { p: 1e-12, n: 1e-9, 'μ': 1e-6 };
const rows = [...emc.matchAll(/\(([\d.]+)(?: ([pnμ])F to |-)([\d.]+) ([pnμ])F\):<\/span><span class="kv-value">SRF ([\d.]+)-([\d.]+) MHz/g)];
assert.equal(rows.length, 4, 'all four capacitor ranges must state their SRF');
for (const [row, lo, loUnit, hi, hiUnit, srfLo, srfHi] of rows) {
    const srf = (value, unit) => 1e-6 / (2 * Math.PI * Math.sqrt(1e-9 * value * scale[unit]));
    const low = srf(hi, hiUnit), high = srf(lo, loUnit || hiUnit);
    close(number(srfLo), low, low * 0.06, `low end of ${row}`);
    close(number(srfHi), high, high * 0.06, `high end of ${row}`);
}

// 10-03. Jitter-limited SNR for 1 ps at a 100 MHz input.
const layout = read('module-10/lesson-03.html');
const snr = /1 ps RMS of jitter, a 100 MHz input cannot do better than about (\d+) dB/.exec(layout);
assert(snr, 'the jitter limit must be tied to input frequency');
close(number(snr[1]), -20 * Math.log10(2 * Math.PI * 100e6 * 1e-12), 0.5, 'jitter-limited SNR');
assert.match(layout, /Hot loop:<\/strong> Minimize area of input cap → high-side switch → low-side switch/);

// 10-01. One bit per transfer on each pin.
for (const [, rate, perPin] of read('module-10/lesson-01.html').matchAll(/Up to (\d+) MT\/s \(([\d.]+) Gbps\/pin\)/g)) {
    close(number(perPin), rate / 1000, 0.001, `per-pin rate at ${rate} MT/s`);
}

// Statements and citations that were wrong, and must not come back.
for (const [file, pattern, why] of [
    ['module-10/lesson-06.html', /Capacitive \(FEXT\)|Inductive \(NEXT\)/, 'both couplings act at both ends'],
    ['module-22/lesson-06.html', /3(?:\s|&nbsp;)?dB per Octave/, 'a loop rises 12 dB per octave and a cable 6 dB'],
    ['module-05/lesson-24.html', /60(?:\s|&nbsp;)?V\/µs/, '40 V in 5 ns is 8000 V/µs'],
    ['module-01/lesson-08.html', /LT1028 \(compensated\)/, 'the LT1128 is the unity-gain-stable part'],
    ['module-10/lesson-02.html', /SLVA458/, 'SLVA458 is an inverting-supply note, not current sensing'],
    ['module-10/lesson-03.html', /SLVA458|SLVA372|AN-1368/, 'these notes do not cover the cited topic'],
    ['module-25/lesson-03.html', /Revision 3\.1/, 'USB PD 3.1 is not the current revision']
]) assert.doesNotMatch(read(file), pattern, `${file}: ${why}`);
assert.match(layout, /JESD209-5 \(LPDDR5\)/);

// 03-04. Damping and overshoot for a two-pole loop. With phase margin PM,
// zeta = sin(PM) / (2 sqrt(cos PM)), the closed form of the relation the page
// solves by bisection.
const margin = read('module-03/lesson-04.html');
const zeta = pm => Math.sin(pm / 180 * Math.PI) / (2 * Math.sqrt(Math.cos(pm / 180 * Math.PI)));
const overshoot = z => z >= 1 ? 0 : 100 * Math.exp(-Math.PI * z / Math.sqrt(1 - z * z));
const damping = [...margin.matchAll(/<td>(\d+)&deg;<\/td>\s*<td>([\d.]+)<\/td>\s*<td>(\d+)%<\/td>/g)];
assert(damping.length >= 4, `03-04: read only ${damping.length} rows of the damping table`);
for (const [, pm, z, os] of damping) {
    close(+z, zeta(+pm), 0.02, `03-04 damping ratio at ${pm} degrees`);
    close(+os, overshoot(zeta(+pm)), 1, `03-04 overshoot at ${pm} degrees`);
}
assert.doesNotMatch(margin, /tan\(PM\) \/ 2/, '03-04: tan(PM)/2 is not the damping ratio');
// Two poles, GBW and the second pole in MHz: where the loop gain really is 1.
const crossover = (gbw, p2) => Math.sqrt(p2 * p2 * (Math.sqrt(1 + 4 * gbw * gbw / (p2 * p2)) - 1) / 2);
const realMargin = (gbw, p2) => 90 - deg(Math.atan(crossover(gbw, p2) / p2));
const exercise = (src, start) => +new RegExp(start + '[\\s\\S]*?answer: ([\\d.]+)').exec(src)[1];
close(exercise(margin, 'An op-amp has 60'), overshoot(zeta(60)), 0.5, '03-04 exercise: overshoot at 60 degrees');
close(exercise(margin, 'GBW = 10 MHz and two poles at 100 Hz and 5 MHz'), realMargin(10, 5), 0.5, '03-04 exercise: phase margin');
const buffer = /crossover down to ([\d.]+) MHz\. There the phase margin is (\d+)&deg;, which gives about (\d+)% overshoot/.exec(margin);
assert(buffer, '03-04: the worked buffer must state its real crossover');
close(+buffer[1], crossover(1, 1), 0.01, '03-04 buffer crossover');
close(+buffer[2], realMargin(1, 1), 0.5, '03-04 buffer phase margin');
close(+buffer[3], overshoot(zeta(realMargin(1, 1))), 0.5, '03-04 buffer overshoot');

// 05-12. A Wilson mirror reaches beta*ro/2, half of a cascode, as the
// comparison table and the plot on the same page say.
const mirrors = read('module-05/lesson-12.html');
const wilson = /A Wilson current mirror operates at Iref = 100(?:\s|&nbsp;)?µA with β = 150 and VA = 100(?:\s|&nbsp;)?V[\s\S]*?expected: ([\d.]+)/.exec(mirrors);
close(+wilson[1], 150 * (100 / 100e-6) / 2 / 1e6, 0.5, '05-12 Wilson output resistance');
assert.doesNotMatch(mirrors, /Both achieve β×r/, '05-12: a Wilson mirror does not reach the cascode figure');
const [, ofWilson, ofCascode] = [.../<td>Output Impedance<\/td>([\s\S]*?)<\/tr>/.exec(mirrors)[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)]
    .map(m => m[1].replace(/<[^>]+>|\s/g, ''));
assert.equal(ofWilson, '≈β×ro/2', '05-12 table: Wilson output impedance');
assert.equal(ofCascode, '≈β×ro/2', '05-12 table: cascode output impedance');
// The calculator at its defaults: ro = 100 V / 100 µA = 1 MΩ and β = 150.
const mirrorPage = render('lessons/module-05/lesson-12.html');
for (const [type, megohms] of [['simple', 1], ['wilson', 75], ['cascode', 75]]) {
    change(mirrorPage, 'cm-type', type, 'change');
    const shown = text(mirrorPage, 'cm-rout');
    assert.match(shown, /M/, `05-12 calculator, ${type}: ${shown} should be in megohms`);
    close(number(shown), megohms, megohms * 0.01, `05-12 calculator, ${type}`);
}
// Minimum output voltage. In the self-biased cascode as drawn, the top bases
// sit at 2 VBE, so the output device's emitter is at VBE and it needs VCE(sat)
// above that: the same VBE + VCE(sat) as a Wilson. A bipolar cascode with its
// bases held still stops at beta*ro, because r_pi loads the upper emitter;
// gm*ro^2 is the MOSFET result. In the four-transistor mirror the bases are not
// held: Q4's base current returns through the diodes Q3 and Q1, and Q2 copies it,
// so half is left. Every table row about a mirror has to agree.
/** Output resistance of the four-transistor mirror from its small-signal model. */
function mirrorRout(beta, ro, gm, held) {
    const G = [0, 1, 2, 3].map(() => [0, 0, 0, 0, 0]);          // nodes a, x, b, out, and the driven side
    const put = (i, j, g) => { if (i !== null && j !== null) G[i][j] += g; };
    const resistor = (i, j, g) => { put(i, i, g); put(j, j, g); put(i, j, -g); put(j, i, -g); };
    const npn = (b, c, e) => {
        resistor(b, e, gm / beta); resistor(c, e, 1 / ro);
        put(c, b, gm); put(c, e, -gm); put(e, b, -gm); put(e, e, gm);
    };
    const [a, x, b, out] = [0, 1, 2, 3];
    npn(a, a, null); npn(a, x, null); npn(b, b, a); npn(b, out, x);
    if (held) { put(a, a, 1e6); put(b, b, 1e6); }
    G[out][4] = 1;                                                 // one ampere into the output
    for (let i = 0; i < 4; i++) {
        const p = G.slice(i).reduce((best, _, k) => Math.abs(G[i + k][i]) > Math.abs(G[best][i]) ? i + k : best, i);
        [G[i], G[p]] = [G[p], G[i]];
        for (let r = 0; r < 4; r++) if (r !== i) { const f = G[r][i] / G[i][i]; for (let k = i; k < 5; k++) G[r][k] -= f * G[i][k]; }
    }
    return G[out][4] / G[out][out];
}
for (const beta of [100, 150, 200]) {
    const ro = 1e6, gm = 100e-6 / 0.025;
    close(mirrorRout(beta, ro, gm, false) / (beta * ro), 0.5, 0.03, `05-12: four-transistor cascode mirror at β = ${beta}`);
    close(mirrorRout(beta, ro, gm, true) / (beta * ro), 1, 0.06, `05-12: cascode with its bases held, at β = ${beta}`);
}
// Its base currents: Q3 and Q4 take one each from Iref, Q1 and Q2 take theirs through Q3, and Q4 loses one more on the way out.
for (const beta of [100, 150, 200]) {
    const ie3 = 1 + 2 / beta, iref = ie3 + 1 / (beta + 1), iout = beta / (beta + 1);
    close((1 - iout / iref) * beta, 4, 0.15, `05-12: base-current error of the cascode mirror at β = ${beta}`);
}
assert.match(mirrors, /<td>β Error<\/td>\s*<td>2\/β<\/td>\s*<td>2\/β²[^<]*<\/td>\s*<td>4\/β/, '05-12 table: base-current errors');
const VBE = 0.65, stacked = VBE + 0.2;
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&beta;/g, 'β').replace(/&asymp;/g, '≈').replace(/&middot;/g, '·').replace(/\s+/g, ' ').trim();
let resistances = 0, voltages = 0;
for (const [, row] of mirrors.matchAll(/<tr>([\s\S]*?)<\/tr>/g)) {
    const [name, ...cells] = [...row.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(m => plain(m[1]));
    if (!/^(Wilson|Cascode|Wide-swing Cascode)$/.test(name || '')) continue;
    for (const cell of cells) {
        if (/\bro\b|ro[²·]|× ro/.test(cell)) {
            assert.match(cell, /β/, `05-12 table, ${name}: ${cell}`);
            assert.doesNotMatch(cell, /gm|²/, `05-12 table, ${name}: ${cell}`);
            assert.equal(/\/ ?2/.test(cell), name !== 'Wide-swing Cascode', `05-12 table, ${name}: ${cell}`);
            resistances++;
        }
        const volts = /([\d.]+)(?:\s|&nbsp;)?V(?![A-Z(])/.exec(cell);
        if (volts) {
            if (name !== 'Wide-swing Cascode') close(+volts[1], stacked, 0.06, `05-12 table, ${name}: ${cell}`);
            assert.doesNotMatch(cell, /2 ?VBE/, `05-12 table, ${name}: ${cell} is not 2 VBE`);
            voltages++;
        }
    }
}
assert(resistances >= 5 && voltages >= 5, `05-12: read only ${resistances} resistances and ${voltages} voltages`);
for (const type of ['wilson', 'cascode']) {
    change(mirrorPage, 'cm-type', type, 'change');
    close(number(text(mirrorPage, 'cm-vmin')), stacked, 0.11, `05-12 calculator minimum voltage, ${type}`);
}
const starts = /does not start working until ([\d.]+) V/.exec(text(mirrorPage, 'cmp-note'));
assert(starts, '05-12: the comparison plot must state the cascode minimum voltage');
close(+starts[1], stacked, 0.01, '05-12 plot: cascode minimum voltage');
// At 1 V out every mirror is already working, so each copies about 100 µA less what the bases take.
const b = 150, left = { simple: b / (b + 2), wilson: (b * b + 2 * b) / (b * b + 2 * b + 2), cascode: b * b / (b * b + 4 * b + 2) };
change(mirrorPage, 'cmp-vout', 1);
for (const [type, k] of Object.entries(left)) close(number(text(mirrorPage, 'cmp-i-' + type)), 100 * k, 0.4, `05-12 plot: ${type} current at 1 V`);
// The first calculator, 5 V out. The table beside it gives the cascode an error of 4/β, so it cannot read 99.9%.
for (const [type, k] of Object.entries(left)) {
    change(mirrorPage, 'cm-type', type, 'change');
    const share = k * (type === 'simple' ? 1 + (5 - VBE) / 100 : 1 + (5 - stacked) / (100 * b / 2));
    close(number(text(mirrorPage, 'cm-iout')), 100 * share, 0.06, `05-12 calculator: ${type} output current`);
    close(number(text(mirrorPage, 'cm-accuracy')), 100 * (1 - Math.abs(share - 1)), 0.02, `05-12 calculator: ${type} accuracy`);
}

// A lab must describe the circuit it draws. 05-10: RE is bypassed, and a shorted CB takes the base to 0 V.
const cascodeLab = read('module-05/lesson-10.html');
assert.ok(cascodeLab.includes(String.raw`R_E = 600\,\Omega\) bypassed`), '05-10 lab');
assert.match(cascodeLab, /label: 'CE'/, '05-10 draws the capacitor across RE');
assert.doesNotMatch(cascodeLab, /change the DC voltage at all/, '05-10: a shorted CB does change the DC voltage');
// 05-02: the drawn divider has to give the 1 mA the example starts from.
const ce = read('module-05/lesson-02.html'), kohm = name => +new RegExp(`label: '${name}', value: '(\\d+) kΩ'`).exec(ce)[1] * 1e3;
{
    const r1 = kohm('R1'), r2 = kohm('R2'), rth = r1 * r2 / (r1 + r2);
    close(150 * (10 * r2 / (r1 + r2) - 0.675) / (rth + 151 * kohm('RE')) * 1e3, 1, 0.05, '05-02 collector current in mA');
}
// 05-11: 2% between the load resistors, read between the two collectors.
{
    let lo = 0, hi = 5; const vt = 25.85;
    for (let i = 0; i < 60; i++) { const v = (lo + hi) / 2, i1 = 1 / (1 + Math.exp(v / vt)); i1 * 5.1 < (1 - i1) * 5 ? hi = v : lo = v; }
    const said = /input offset voltage of 50&nbsp;mV\/97 = ' \+\s*'([\d.]+)&nbsp;mV/.exec(read('module-05/lesson-11.html'));
    assert(said, '05-11: offset voltage'); close(+said[1], lo, 0.02, '05-11: offset voltage in mV');
}
// 14-06 is a flyback, so the secondary starts at ground. 14-12: the gate supply is not the rail that M1 discharges.
// T1 lists P1, P2, S1, S2. S1 at ground turns the secondary round. LK and LM are the coupled primary, in series.
{
    const page = read('module-14/lesson-06.html'), mono = s => '<span class="mono">' + s + '</span>';
    for (const [name, connect] of [['T1', `pins ${mono('pri')}, ${mono('sw')}, ground, ${mono('sec_a')}`], ['LK', `between ${mono('in')} and ${mono('pri')}`], ['LM', `between ${mono('pri')} and ${mono('sw')}`]]) {
        const row = page.split('\n').find(l => l.includes('<td class="mono">' + name + '</td>'));
        assert(row && row.includes('<td>' + connect + '</td>'), '14-06 secondary polarity: ' + name);
    }
}
// Circuit Toy's Real Op-Amp has no bandwidth, slew rate or offset. A page may only warn about it.
for (const f of fs.readdirSync(path.join(ROOT, 'lessons'), { recursive: true }).map(String).filter(f => f.endsWith('.html')))
    for (const m of read(f).matchAll(/[^.>']*Real Op-Amp[^.<']*/g)) assert.match(m[0], /The part called Real Op-Amp has no (?:bandwidth setting|speed settings), so do not use it here/, f + ': Real Op-Amp');
// 05-16: emitter resistance divides HD2 by the square of 1 + gm RE when the input stays the same. Checked against the exponential itself.
{
    const VT = 0.02585, file = 'module-05/lesson-16.html', html = read(file), page = render('lessons/' + file);
    const exact = (peak, ic, re) => { // harmonics of ic exp(u/VT) with u + (i - ic) re = v and the mean current held at ic
        const N = 2048, i = []; let I0 = ic;
        for (let pass = 0; pass < 60; pass++) {
            let sum = 0;
            for (let k = 0; k < N; k++) { const v = peak * Math.sin(2 * Math.PI * k / N); let lo = -1, hi = 1; for (let n = 0; n < 60; n++) { const u = (lo + hi) / 2; if (u + (I0 * Math.exp(u / VT) - ic) * re > v) hi = u; else lo = u; } i[k] = I0 * Math.exp((lo + hi) / 2 / VT); sum += i[k]; }
            if (Math.abs(sum / N / ic - 1) < 1e-12) break; I0 *= ic * N / sum;
        }
        const h = n => { let c = 0, s = 0; for (let k = 0; k < N; k++) { c += i[k] * Math.cos(2 * Math.PI * n * k / N); s += i[k] * Math.sin(2 * Math.PI * n * k / N); } return Math.hypot(c, s); };
        return [h(2) / h(1), h(3) / h(1)];
    };
    const box = id => parseFloat(page.document.getElementById(id).textContent);
    for (const [ma, mv, re] of [[1, 5, 0], [1, 5, 10], [1, 10, 100], [2, 20, 50], [0.5, 10, 500]]) {
        for (const [id, value] of [['dist-ic', ma], ['dist-vin', mv], ['dist-re', re]]) page.document.getElementById(id).value = String(value);
        page.document.getElementById('dist-re')._listeners.get('input').forEach(fn => fn());
        const [hd2, hd3] = exact(mv / 1e3, ma / 1e3, re), what = '05-16 at ' + ma + ' mA, ' + mv + ' mV, ' + re + ' ohm: ';
        close(box('dist-hd2-re'), 100 * hd2, Math.max(0.0006, 2 * hd2), what + 'HD2'); close(box('dist-hd3-re'), 100 * hd3, Math.max(0.00006, 4 * hd3), what + 'HD3');
    }
    const bessel = (n, x) => { let sum = 0; for (let k = 0; k < 30; k++) { let term = 1; for (let j = 1; j <= k; j++) term *= x / 2 / j; for (let j = 1; j <= n + k; j++) term *= x / 2 / j; sum += term; } return sum; };
    for (const [mv, estimate, real] of [[26, 25, 24], [52, 50, 43]]) { const x = mv / 26; close(x / 4 * 100, estimate, 0.5, '05-16: the estimate at ' + mv + ' mV'); close(100 * bessel(2, x) / bessel(1, x), real, 0.5, '05-16: the exact HD2 at ' + mv + ' mV'); }
    assert(html.includes('the estimate gives HD2 = 25% at V<sub>in</sub> = 26&nbsp;mV, where the exact value is 24%. At 52&nbsp;mV it gives 50%, where the exact value is 43%.'), '05-16 does not compare the estimate with the exact value');
    assert.doesNotMatch(html, /THD &darr; by factor|by what factor does THD reduce|&minus;34&nbsp;dBc|−14 dBc/, '05-16 still divides by 1 + gm RE once');
    assert.match(html, /HD2 &divide; \(1 \+ g<sub>m<\/sub>R<sub>E<\/sub>\)&sup2; at the same input/, '05-16: the rule and its condition');
    const lab = html.slice(html.indexOf('new SimCheckWidget'));
    for (const said of ['&minus;48&nbsp;dBc', '&minus;27&nbsp;dBc (4.5%)', '&minus;21&nbsp;dBc', '&minus;84&nbsp;dBc', 'decibels relative to the carrier']) assert(lab.includes(said), '05-16 lab does not say ' + said);
    close(20 * Math.log10(exact(0.01, 1.05e-3, 100)[0]), -48, 0.6, '05-16: 10 mV'); close(20 * Math.log10(exact(0.1, 1.05e-3, 100)[0]), -27, 0.7, '05-16: 100 mV');
    close(20 * Math.log10(exact(0.01, 1.05e-3, 1e-3)[0]), -21, 0.9, '05-16: RE1 shorted'); assert(20 * Math.log10(exact(0.01, 1.05e-3, 920)[0]) < -80, '05-16: CE removed');
}
// Promised results of older labs, measured with the parts as Circuit Toy places them (experiments, so check-sim-values does not reach them).
for (const [file, says, never] of [
    ['module-02/lesson-04.html', ['It switches between about 0&nbsp;V and <strong>2.5&nbsp;V</strong>', 'from 50% to about <strong>73%</strong>', 'set VIN to 1 Hz', 'Put a 30 mV sine at 1 kHz in series with VIN', 'burst of about ten transitions'], /Noise Source ' \+|XCOMP|sits near ' \+\s*'ground for the whole run|about <strong>27%/],
    ['module-05/lesson-05.html', ['about <strong>0.90&nbsp;mA</strong>', 'about <strong>7.8&nbsp;V</strong>', '<strong>4.8&nbsp;V</strong>', '<strong>2.0&nbsp;mA</strong> with the 2N3904', '<strong>1.0&nbsp;mA</strong> with the plain NPN', 'At &beta; = 300 it would be 2.6&nbsp;mA'], /roughly 1\.5 mA\. Now|37% bias error|having watched it/],
    ['module-05/lesson-07.html', ['about &minus;0.24&nbsp;V', 'about 0.6&nbsp;V', '&minus;0.84&nbsp;V to +0.94&nbsp;V', '<strong>33&nbsp;&Omega;</strong>', 'about 3%'], /The clipping goes away|and now yours by measurement|nearly ' \+\s*'\+0\.9 V/],
    ['module-05/lesson-08.html', ['41&nbsp;MHz', '7&nbsp;MHz', 'its gain falls from 94 ', 'about 9&nbsp;&Omega; of resistance inside the 2N3904'], /often ten times or more/],
    ['module-05/lesson-15.html', ['481&nbsp;kHz to about 350&nbsp;kHz'], /models that give it 416/],
    ['module-05/lesson-24.html', ['the bandwidth grows only about 1.6 times, not 1.7 times'], /models that give it 416/],
    ['module-01/lesson-03.html', ['Put RF_DC back. Then change VIN1'], /action: 'Change VIN1/],
    ['module-05/lesson-09.html', ['The model has no breakdown', 'In a real ' ], /four cents|the only path left ' \+\s*'is avalanche/],
    ['module-07/lesson-02.html', ['Circuit Toy gives about 3.7&nbsp;mA', 'idle at only 0.14&nbsp;mA'], /Whatever it is, it is/],
    ['module-06/lesson-07.html', ['W/L = 100', 'from <strong>0.88</strong> at 1&nbsp;V to <strong>0.96</strong> at 3.3&nbsp;V', 'Delete RS1 and RD2.', 'reads about <strong>1.16&nbsp;V</strong>', 'about <strong>1.10&nbsp;V</strong>', 'from 0.94 to about 0.80', 'Its plus side goes to in', 'For the 0.21&nbsp;V from the table above', 'about <strong>0.20&nbsp;V</strong>', 'falls by 0.275&nbsp;V'], /around 0\.85 to 0\.95|ten times heavier|between 0\.91 and 0\.96|they stay matched|falls to about 0\.69/],
    ['module-06/lesson-09.html', ['until it reads SPICE', '(5 − Vout)/24.5 kΩ', 'V(nout1) reads about 0.19&nbsp;V and V(nout2) about 0.22&nbsp;V', '196.5&nbsp;&micro;A', '195.1&nbsp;&micro;A', 'to about <strong>0.17&nbsp;V</strong>'], /simple mirror keeps working|something like 5–15%|Set Model to Real/],
    ['module-06/lesson-10.html', ['94&nbsp;ps to about 460&nbsp;ps', 'Run 2 ns in steps of 10 ps', 'I(VDD)', '20&nbsp;pJ', '2&nbsp;pJ'], /roughly <strong>fifty times|13&nbsp;ps|crowbar current for ten times/],
    ['module-09/lesson-02.html', ['<strong>0.57&nbsp;V</strong>', '420&nbsp;k&Omega;', 'pulse 0&nbsp;A to 1&nbsp;mA, width 1&nbsp;&micro;s', 'about <strong>37%</strong> higher', 'After about 7&nbsp;ms', 'between out and inn, one in each direction'], /settles at about ' \+\s*'1 V|3\.3% bigger|rounded corners|anti-parallel/],
    ['module-05/lesson-07.html', ['Keep RL at 100 Ω and change RE from 2.2 kΩ to 470 Ω', 'measure the output impedance again, as in step 3'], /action: 'Raise the bias to fix it: change/],
    ['module-07/lesson-04.html', ['Change RSENSE from 1 Ω to 100 mΩ'], /Put RSENSE back/],
    ['module-07/lesson-02.html', ['the efficiency is about 33%', 'I(Q1:C)', 'it is only about 12%'], /label: 'Efficiency, P<sub>out/],
    ['module-01/lesson-03.html', ['Put a 5 mV sine at 100 kHz in series with VIN2', 'about <strong>0.08&nbsp;V</strong>', 'about <strong>0.5&nbsp;V</strong>'], /square wave is <strong>buried|5 mV Noise Source/],
    ['module-05/lesson-09.html', ['Connect the anode of the diode to 3, join the two cathodes, and connect the anode of the Zener to 1', 'While Q1 is on, the coil'], /diode, cathode to cathode/],
    ['module-05/lesson-08.html', ['Keep the name 5 at VIN', 'This is the circuit of the last drawing, with a load RL of 10&nbsp;k&Omega;.'], /between VIN and CIN\.',/],
    ['module-02/lesson-02.html', ['Set VIN_P and VIN_M both to 0 V', 'from 2.5125 to 2.5075&nbsp;V', 'about 48&nbsp;mV'], /sweep the common mode|common-mode sweep/],
    ['module-02/lesson-04.html', ['M1 works as a switch', '<span class="mono">V(ref)</span>.</p>'], /M1 pulls the output down, as/],
    ['module-02/lesson-01.html', ['above the flat part'], /grows a peak of about/],
    ['module-09/lesson-04.html', ['Circuit&nbsp;Toy has a ready-made part called 555', 'about 20 points in a cycle', 'The high time halves', '&frac23;V<sub>CC</sub>/100&nbsp;&Omega; = 33&nbsp;mA', 'at 100&nbsp;kHz or below'], /There is no 555 part|The old 100|barely moves, from|50&nbsp;mA|sub-100/],
    ['module-05/lesson-05.html', ['Now click the Part row of Q1 until it reads [generic]', 'divider version by only 3%.'], /Then change Q1 from the 2N3904/],
    ['module-05/lesson-16.html', ['THD of V(col), from the FFT view', 'Open the Analysis tab and press FFT', 'V_B = 1.62', 'I_C = 1.03', 'V_C = 7.15', 'so the same output needs a smaller input', 'it gives 3.9%, and the simulation gives 4.5%', '<strong>about 22&nbsp;dB</strong>'], /Green: Ideal linear|Record what the FFT gives|V_C = 7\.(?:14|06)|smaller signal swing relative|bias barely moves/],
    ['module-07/lesson-02.html', ['33% against 2%', 'on each V<sub>BE</sub>', 'The two diodes set the voltage between the two bases', 'over whole cycles', 'The NPN must read 2N3904, the PNP 2N3906 and each Diode 1N4148.'], /twenty-five times the efficiency|a 25&nbsp;mV error changes it|D1 and ' \+\s*'Q1 work like a current mirror|two halves mirror each other/],
    ['module-05/lesson-08.html', ['about twice the collector load, 3.75&nbsp;k&Omega; against 1.80&nbsp;k&Omega;', 'The 9&nbsp;&Omega; inside the base slows both stages by the same amount', 'the source does not have to charge C<sub>&mu;</sub> through its own resistance', '32&nbsp;MHz with an ideal source and 11&nbsp;MHz with 50&nbsp;&Omega;'], /hides most of the effect|The rest is the missing Miller|hides the Miller effect completely|has no voltage gain across it/],
    ['module-01/lesson-04.html', ['a triangle of only about <strong>1.2&nbsp;V</strong>', 'the output hardly changes', '0.5&nbsp;V/&micro;s &times; 2.5&nbsp;&micro;s = 1.25&nbsp;V'], /Halve the amplitude and the triangle turns back|keeps the amplitude roughly/],
    ['module-05/lesson-15.html', ['moves up about twenty times, to about <strong>10&nbsp;MHz</strong>', 'from about 400&nbsp;pF to 11&nbsp;pF', 'the upper corner frequency moves up to about 23&nbsp;MHz', 'leave its Part row at [generic]'], /general part called NPN BJT|seen from the other end|disappears from the sweep|never rolls off|sixty times smaller: /],
    ['module-06/lesson-09.html', ['more than 100&nbsp;M&Omega;', 'about five hundred times', 'Below about 0.25&nbsp;V M2C leaves saturation too', 'V<sub>BIAS</sub> = 1.1&nbsp;V'], /tens of megohms|two-order-of-|loses its lead|wide-swing cascode biasing instead/],
    ['module-09/lesson-02.html', ['less than 0.2%', '3.4%', 'Its distortion is about 3.4%, as in the table above', 'SLOA060'], /The FFT still shows|two plain Diode|<td>0\.003%|<td>0\.01%|It is a clean sine|'< 0\.01%'/],
    ['module-02/lesson-04.html', ['the opposite of the drawing', '60&nbsp;mV of peak-to-peak noise'], /94 against 30 is/],
    ['module-02/lesson-02.html', ['If all four resistors are 1% off in the worst directions, it is only 34&nbsp;dB', 'about &plusmn;9.9&nbsp;V'], /1% parts cap you/],
    ['module-02/lesson-16.html', ['does not simulate the thermal noise of resistors', '11 mV', '100 mV', 'AC current source', 'All readings below are amplitudes', 'Take out the sine and connect the + input to ground', 'Take out the current source.', 'Run 5 ms in steps of 5 µs', 'With 10 kΩ, the resistors and the current noise add even more', 'it gives 22 nV/√Hz'], /has 6 dB more noise|differ by 6 dB in output noise|buffer is 6 dB worse|sum of three sine waves|The calculator above adds all three|Inject a noise source|the checkpoint above, measured/],
    ['module-14/lesson-06.html', ['adds almost 200&nbsp;V'], /adds about 190/],
    ['module-05/lesson-09.html', ['rises to about <strong>37 V</strong>', 'with a period of 10 ms and a width of 5 ms'], /about <strong>36 V|Keep the 10 ms period/],
    ['module-01/lesson-04.html', ['Run 3 ms in steps of 1 µs.', 'It is not 1&nbsp;V, because 100&nbsp;kHz is also'], /Go down to 0\.1/],
    ['module-06/lesson-07.html', ['Imitate the threshold shift. Set VIN to 2 V.'], /by hand\. Since/],
    ['module-06/lesson-10.html', ['Replace VIN with a Pulse part', 'Run 120 ns in steps of 0.1 ns', '3.3&nbsp;V times the area under the current curve'], /Set VIN to a pulse/],
    ['module-05/lesson-16.html', ['Place the probe on <span class="mono">col</span> first', 'THD in the corner means total harmonic distortion', 'itself at about &minus;20&nbsp;dB on this screen'], /is too small to see in the first run/],
    ['module-05/lesson-24.html', ['leave its Part row at [generic]'], /general part called NPN BJT/],
    ['module-08/lesson-03.html', ['<li>The third goes to both 1NO and 2NC.</li>', '<li>The fourth goes to both 1NC and 2NO.</li>'], /1NO joined to 2NC/],
    ['module-17/lesson-15.html', ['The third name in the table goes to the common pin C.'], /^$/],
    ['module-17/lesson-17.html', ['The third name in the table goes to the common pin C.'], /^$/],
    ['module-02/lesson-04.html', ['This is called a wired-OR.', 'const noiseVal = (Math.random() - 0.5) * noise;'], /Tie several of them|0\.5\) \* noise \* 2/],
    ['module-06/lesson-07.html', ['near 0.82'], /near 0\.81\b/],
    ['module-24/lesson-02.html', ['Circuit Toy reads 18.0 V with the Zener Diode at [Ideal], as it starts. At [Real] it reads 18.2 V.'], /rises about 0\.1 V above/],
    ['module-18/lesson-02.html', ['V(prot) reads about 30.3 V, as the straight-line calculator does. With the Zener Diode set to [Real] it reads 30.5 V.'], /reads 30\.4 V where/],
    ['module-09/lesson-04.html', ['TI gives a typical maximum of <strong>2.1&nbsp;MHz</strong> for the TLC555 and guarantees 1.2&nbsp;MHz'], /specifies the TLC555 to/],
    ['module-07/lesson-02.html', ['Part of that is the larger swing, 10&nbsp;V peak here and 3&nbsp;V there.'], /^$/],
    ['module-05/lesson-15.html', ['481&nbsp;kHz to about 350&nbsp;kHz'], /about 360&nbsp;kHz/],
    ['module-01/lesson-03.html', ['a ripple with an amplitude of about <strong>0.08&nbsp;V</strong>'], /carries a ripple of about|Noise Source in Circuit Toy has/],
    ['module-12/lesson-11.html', ['NPN BJT, &beta; = 200', 'until it reads Ideal', "expect: '3.4207'", "expect: '0.0637'"], /Q2N2222|0\.03956|Is = 1\.4e-14/]
]) { const html = read(file), joined = html.replace(/'\s*\+\s*'/g, ''); for (const s of says) assert(html.includes(s) || joined.includes(s), file + ' does not say: ' + s); assert.doesNotMatch(html, never, file + ' keeps an old result'); assert.doesNotMatch(joined, never, file + ' keeps an old result'); }
// The heading of a lab experiment is printed as plain text: a code such as &nbsp; or a tag would show on the page.
{
    const HEADING = /\{\s*action:\s*((?:(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")(?:\s*\+\s*)?)+)/g;
    const coded = html => [...html.matchAll(HEADING)].map(m => m[1]).filter(s => /&#?[a-z0-9]+;|<\/?[a-z]/i.test(s));
    let headings = 0;
    for (const folder of fs.readdirSync(path.join(ROOT, 'lessons'))) for (const f of fs.readdirSync(path.join(ROOT, 'lessons', folder)).filter(n => n.endsWith('.html'))) {
        const html = read(folder + '/' + f), found = [...html.matchAll(HEADING)].length, bad = coded(html);
        assert.equal(found, (html.match(/\baction:/g) || []).length, folder + '/' + f + ': an experiment heading this check cannot read');
        assert(!bad.length, folder + '/' + f + ' shows codes in the heading: ' + (bad[0] || '').slice(0, 160)); headings += found;
    }
    assert(headings >= 233, 'experiment headings read: ' + headings);
    assert(coded("{ action: 'Set VIN to 1&nbsp;Hz.' + 'x',").length === 1 && coded('{ action: "Set R to 1 k" + "&Omega;",').length === 1 && !coded("{ action: 'Set VIN to 1 Hz.',").length, 'the search for codes in a heading');
}
// A new MOSFET in Circuit Toy is ideal and ignores lambda, so a table that gives lambda has to say how to switch the model.
for (const folder of fs.readdirSync(path.join(ROOT, 'lessons'))) for (const f of fs.readdirSync(path.join(ROOT, 'lessons', folder)).filter(n => n.endsWith('.html'))) { const html = read(folder + '/' + f); if (/<td[^>]*>[^<]*MOSFET[^<]*<\/td><td>(?:(?!<\/td>).)*(?:&lambda;|λ) = /.test(html)) assert(/click its Model row until it reads SPICE/i.test(html), folder + '/' + f + ' gives a MOSFET lambda and leaves its model ideal'); }
// Rules for every lab. A reader follows the page literally, so each part and setting has to exist under the name the page gives it.
{
    // The presets in Circuit Toy's Part row that a table may name (src/component.c, g_parts). A plain NPN, PNP or Diode reads [generic].
    const PRESET = /<td>[^<]*(?:BJT|diode|Diode|MOSFET|Zener|[Oo]p-[Aa]mp)[^<]*<\/td><td>(?:<span class="mono">)?(2N3904|BC547B|2N3906|1N4148|1N4001|1N4733A|2N7000|IRF540N|IRF9540N|IRLZ44N|LM358|LM741|TL072|MCP6001|OPA197)\b/, BIPOLAR = /<td>[^<]*(?:BJT|bipolar)[^<]*<\/td><td>(?:<span class="mono">)?((?:Q?2N|BC|MPSA?|PN|TIP|BD)\d+[A-Z]*)/g;
    const smallest = t => [...t.matchAll(/(?:steps? of|with|in)\s+([\d.]+)(?:&nbsp;|\s)*([pfn])s(?:\s+(?:or smaller\s+)?steps)?/g)].filter(m => /step/.test(m[0]) && Number(m[1]) * { f: 1e-15, p: 1e-12, n: 1e-9 }[m[2]] < 0.999e-11).map(m => m[0]);
    let named = 0, controlled = 0;
    for (const folder of fs.readdirSync(path.join(ROOT, 'lessons'))) for (const f of fs.readdirSync(path.join(ROOT, 'lessons', folder)).filter(n => n.endsWith('.html'))) {
        const html = read(folder + '/' + f), at = folder + '/' + f;
        if (PRESET.test(html)) { named++; assert.match(html, /\bPart row\b|\brow called Part\b/, at + ' names a part preset and never says how to pick it'); }
        for (const m of html.matchAll(BIPOLAR)) assert(['2N3904', '2N3906', 'BC547B'].includes(m[1]), at + ' asks for a transistor Circuit Toy does not have: ' + m[1]);
        if (/<td>VCVS<\/td>/.test(html)) { controlled++; assert(html.includes('VCVS means voltage-controlled voltage source. It reads the voltage between its pins C+ and C&minus;.') && html.indexOf('VCVS means') < html.indexOf('<td>VCVS</td>'), at + ' uses VCVS and does not explain its pins before the table'); }
        assert.doesNotMatch(html, /<td>Controlled source<\/td>/, at + ' names a source without its kind');
        assert.doesNotMatch(html, /(?:NMOS|PMOS|MOSFET|NPN|PNP|BJT)[^.<]{0,80}Model[^.<]{0,30}\bReal\b/, at + ': the Model row of a transistor reads Ideal or SPICE, never Real');
        assert.deepEqual(smallest(html), [], at + ' asks for a time step below 10 ps, the smallest in Circuit Toy');
    }
    // A list of steps asks the reader to put things back, so a step that starts from the one before has to say so at its start.
    for (const n of ['01', '03', '05', '06', '07', '08', '16', '23']) assert(read('module-05/lesson-' + n + '.html').includes('Q1 is the part called NPN. Place it and select it. The Properties panel then has a row called Part, which reads [generic]. Click that word until it reads 2N3904.'), '05-' + n + ' does not say where the Part row is');
    assert(named >= 13 && controlled >= 25, 'labs read for presets and controlled sources: ' + named + ', ' + controlled);
    assert.deepEqual([smallest('Run 10 ns with 5 ps steps.').length, smallest('in steps of 5&nbsp;ps').length, smallest('in steps of 10 ps').length, smallest('with 1 ns steps').length], [1, 1, 0, 0], 'the search for small steps');
    assert(PRESET.test('<td>Transistor (BJT)</td><td><span class="mono">2N3904</span></td>') && PRESET.test('<td>Op-amp</td><td>LM358</td>') && !PRESET.test('<td>General purpose</td><td>LM741</td>'), 'the search for part presets');
    const brief = fs.readFileSync(path.join(ROOT, 'assets/design-brief.js'), 'utf8').replace(/'\s*\+\s*'/g, '');
    assert(brief.includes('Say what you expect from a change before you read what happens. Then read the next step. If it does not build on your change, put the circuit back as it was.'), 'the lab box does not say to undo a step');
}
// The numbers behind the second beginner audit, worked out here and not copied from the pages.
{
    const VT = 0.025852, solve = (f, lo, hi) => { for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
    // 09-02: a gain of 3.1 around a network that divides by 3. The amplitude grows as exp(t/tau).
    const RC = 1e4 * 1e-8, tau = 2 * RC / (1 + 21 / 10 - 3), start = 0.4245;
    close(tau, 2e-3, 1e-9, '09-02 growth time constant'); close(Math.exp(2 * Math.PI * RC / tau), 1.37, 0.005, '09-02 growth in one cycle'); close(tau * Math.log(15 / start), 7.13e-3, 0.1e-3, '09-02 time to the limit');
    // Its diodes stand in for 420 kOhm. Averaged over a sine of peak v, an exponential diode carries 2 IS I1(v/VT) at the fundamental.
    const I1 = x => { let s = 0, n = 400; for (let k = 0; k < n; k++) { const a = Math.PI * (k + 0.5) / n; s += Math.exp(x * Math.cos(a)) * Math.cos(a) / n; } return s; }, peak = solve(v => 4 * 1e-12 * I1(v / VT) / v - 1 / 420e3, 0.1, 0.7);
    close(peak * 1.5, 0.57, 0.01, '09-02 amplitude with the diodes');
    // 06-07: square law, 110 uA/V2 and W/L 100, Vth 0.7 V.
    const K = 110e-6 * 100, follow = (vin, R) => solve(s => s / R - K / 2 * Math.max(0, vin - s - 0.7) ** 2, 0, vin), slope = (a, b, R) => (follow(b, R) - follow(a, R)) / (b - a), loaded = 1 / (1 / 1e4 + 1 / 1e3);
    close(slope(0.995, 1.005, 1e4), 0.88, 0.005, '06-07 slope at 1 V'); close(slope(3.29, 3.3, 1e4), 0.96, 0.005, '06-07 slope at 3.3 V'); close(slope(1.9, 2, 1e4), 0.94, 0.005, '06-07 slope near 2 V'); close(slope(1.9, 2, loaded), 0.8, 0.008, '06-07 slope with the load');
    close(follow(2, 1e4), 1.16, 0.006, '06-07 V(s1)'); close(follow(2, loaded), 0.88, 0.006, '06-07 V(s1) with the load'); assert(3.3 - 2e3 * follow(2, loaded) / loaded > 2 - 0.7 && 3.3 - 2e3 * follow(2.1, loaded) / loaded < 2.1 - 0.7, '06-07: M1 leaves saturation between 2.0 and 2.1 V');
    const top = low => 1.3 - Math.sqrt(2 * low / 1e4 / K), lower = solve(low => low / 1e4 - K * ((1.3 - low) * (top(low) - low) - (top(low) - low) ** 2 / 2), 0.5, 1.15);
    close(lower, 1.10, 0.005, '06-07 stacked V(s2)'); close(top(lower), 1.16, 0.005, '06-07 stacked V(s1)');
    // 06-10: the NMOS (1.1 mA/V2) discharges CL from 3.3 V to 1.65 V, first in saturation, then in the triode region.
    const kn = 1.1e-3, ohm = 0.7 / (kn / 2 * 2.6 ** 2) + Math.log((5.2 - 1.65) / 1.65) / (kn * 2.6); close(ohm * 1e-12, 460e-12, 8e-12, '06-10 delay with 1 pF'); close(ohm * 0.2e-12, 94e-12, 4e-12, '06-10 delay with 0.2 pF');
    // 01-03: the differentiator at 100 kHz, 5 mV in.
    const f = 1e5, corner = 1 / (2 * Math.PI * 1e4 * 1e-9), gain = n => 2 * Math.PI * f * 1e4 * 1e-7 / Math.hypot(1, f / corner) ** n; close(5e-3 * gain(2), 0.08, 0.004, '01-03 ripple with CF'); close(5e-3 * gain(1), 0.5, 0.02, '01-03 ripple without CF');
    // 02-02: the difference stage with one resistor 1% high, and with 1 kOhm in the reference lead.
    const stage = (cm, r5, r7) => { const plus = cm + (2.5 - cm) * 1e4 / (1e4 + r7); return plus * (1 + r5 / 1e4) - cm * r5 / 1e4; }; close(stage(0, 10100, 1e4), 2.5125, 1e-6, '02-02 at 0 V'); close(stage(1, 10100, 1e4), 2.5075, 1e-6, '02-02 at 1 V'); close(stage(0, 1e4, 11e3), 2.381, 0.001, '02-02 with 1k, 0 V'); close(stage(1, 1e4, 11e3) - stage(0, 1e4, 11e3), 0.048, 0.0005, '02-02 with 1k, change');
    // 05-08: with ideal sources only the collector load sets the corner. The runs give 32 MHz here and 16 MHz in lesson 6.
    const load = (a, b) => a * b / (a + b); close(load(2200, 1e4), 1.80e3, 5, '05-08 load'); close(load(6e3, 1e4), 3.75e3, 1, '05-06 load'); close(load(6e3, 1e4) / load(2200, 1e4), 32 / 16, 0.1, '05-08 the loads explain the corners');
    // 01-04: the largest triangle a slew rate allows, and the full-power bandwidth at 10 V.
    close(0.5e6 / 1e5 / 4, 1.25, 1e-9, '01-04 triangle'); close(0.5e6 / (2 * Math.PI * 10), 8e3, 50, '01-04 full-power bandwidth');
    // 05-15: the Miller capacitance with and without CE.
    close(4 * (1 + 98), 396, 1e-9, '05-15 with CE'); close(4 * (1 + 1800 / 1018), 11, 0.1, '05-15 without CE');
    // 06-09: output resistances at 200 uA with lambda 0.02 and an overdrive of 0.2 V. 09-04: the capacitor starts at two thirds of 5 V.
    const ro = 1 / (0.02 * 200e-6), gmm = 2 * 200e-6 / 0.2; close(ro, 250e3, 1, '06-09 simple'); close(gmm * ro * ro, 125e6, 1e3, '06-09 cascode'); close(gmm * ro, 500, 1e-6, '06-09 improvement'); close(5 * 2 / 3 / 100, 33e-3, 0.5e-3, '09-04 discharge current');
    // 02-02: a difference stage with gain 1. Every resistor at its worst end of 1%.
    const four = (a, b, c, d) => d / (c + d) * (1 + b / a) - b / a; let worst = 0; for (let i = 0; i < 16; i++) worst = Math.max(worst, Math.abs(four(...[1, 2, 4, 8].map(k => i & k ? 1.01 : 0.99)))); close(-20 * Math.log10(worst), 33.9, 0.05, '02-02 four resistors'); close(-20 * Math.log10(Math.abs(four(1, 1.01, 1, 1))), 46, 0.1, '02-02 one resistor');
    // 05-16: the bias point with the 2N3904 that Circuit Toy places (IS 4.67e-15, BF 219, VAF 74), and the estimate of the second harmonic.
    { const Vth = 12 * 7.5 / 54.5, Rth = 47e3 * 7.5e3 / 54.5e3, icq = solve(i => { const ve = i * 920 * (1 + 1 / 219), vc = 12 - 4700 * i, vb = Vth - Rth * i / 219 / (1 + (vc - ve - 0.67) / 74); return i - 4.67e-15 * Math.exp((vb - ve) / VT) * (1 + (vc - vb) / 74); }, 1e-4, 2.4e-3);
        close(icq, 1.03e-3, 0.01e-3, '05-16 collector current'); close(12 - 4700 * icq, 7.15, 0.05, '05-16 V(col)'); close(icq * 920 * (1 + 1 / 230), 0.95, 0.01, '05-16 V(emitter)');
        const gm = 1.03e-3 / 0.02585, h2 = v => v / (4 * 0.02585); close(4700 / (100 + 1 / gm), 37.6, 0.1, '05-16 gain'); close(100 * h2(0.01) / (1 + 100 * gm) ** 2, 0.39, 0.005, '05-16 HD2 at 10 mV'); close(100 * h2(0.1) / (1 + 100 * gm) ** 2, 3.9, 0.05, '05-16 HD2 at 100 mV'); close(20 * Math.log10(h2(0.01) / (1 + 920 * gm) ** 2), -83.2, 0.3, '05-16 HD2 without CE'); }
    // 05-16: Circuit Toy's FFT divides by the number of points and uses a Hann window, so a sine of amplitude A reads A/4.
    close(20 * Math.log10(0.376 / 4), -20.5, 0.1, '05-16 the 1 kHz line on the screen'); assert(-20.5 - 48 < -60, '05-16: the 2 kHz line would be on the screen');
    // 24-02 and 18-02: the Zener laws of Circuit Toy's window, 1 mA times exp((V - VZ)/VS) with VS 2 mV at [Ideal] and 25 mV at [Real].
    const clamp = (supply, series, RZ, VZ, VS) => solve(v => (1e-3 * Math.exp(Math.min(60, (v - (supply - v) / series * RZ - VZ) / VS)) - (supply - v) / series), VZ, supply);
    close(clamp(60, 10, 0.31, 16.7, 0.002), 18.0, 0.05, '24-02 at [Ideal]'); close(clamp(60, 10, 0.31, 16.7, 0.025), 18.2, 0.02, '24-02 at [Real]');
    // 02-16: 10 kOhm twice, 4 nV and 1 pA per root hertz, 300 K. 07-02: a class A follower at the swing of the class AB lab. 05-08: C_mu against the load alone and against the load and 9.2 Ohm in the base.
    const hot = 4 * 1.380649e-23 * 300 * 1e4, buffer = Math.sqrt((2 * 4e-9) ** 2 + 2 * hot + (1e-12 * 1e4) ** 2); close(buffer * 1e9, 22.3, 0.05, '02-16 inverting buffer'); close(20 * Math.log10(buffer / 4e-9), 14.9, 0.05, '02-16 against the follower');
    close(100 * (10 * 10 / 240) / (30 * 10 / 120), 16.7, 0.05, '07-02 class A at 10 V'); close(1 / (2 * Math.PI * 1.88e-12 * (1800 + 9.2 * 98)) / 1e6, 32, 1.5, '05-08 corner with an ideal source');
    // 02-16: one source at a time in an inverting stage. The voltage noise sees 1 + Rf/R1, the current noise sees Rf.
    for (const [r1, rf, en, inn] of [[1e3, 1e4, 11, 10], [1e4, 1e5, 11, 100], [1e4, 1e4, 2, 10]]) { close(1e-3 * (1 + rf / r1) * 1e3, en, 1e-9, '02-16 voltage'); close(1e-6 * rf * 1e3, inn, 1e-9, '02-16 current'); }
    // 07-02: R1 and R2 each carry about 14 mA from a 15 V supply. The output power and the current of the pair come from a run in Circuit Toy's solver.
    close((15 - 0.72) / 1e3, 14e-3, 0.4e-3, '07-02 resistor current'); close(0.4033 / (0.7873 + 0.4292) * 100, 33, 0.3, '07-02 efficiency with the resistors'); close(0.4102 / (1.399 + 2.135) * 100, 12, 0.5, '07-02 efficiency at 200 ohm with the resistors');
    // 12-11: an ideal NPN with beta 200, IS 1e-14 A and a reverse gain of 1, which is what Circuit Toy places.
    const vbe = solve(v => 1e-14 * Math.exp(v / VT) - 200 * (5 - v) / 1e5, 0.5, 0.8), ib = (5 - 0.724) / 3300, ic = (12 - 0.064) / 1e3; close(12 - 1e3 * 200 * (5 - vbe) / 1e5, 3.4207, 0.002, '12-11 collector'); close(VT * Math.log((2 + ic / ib) / (1 - ic / ib / 200)), 0.0637, 0.001, '12-11 saturated collector');
}
// Circuit Toy's transistors have no breakdown, and its ideal op-amps and gates no delay.
assert.match(read('module-05/lesson-09.html'), /V\(3\) jumps to <strong>thousands of volts<\/strong> each time Q1/, '05-09 without D1');
assert.match(read('module-09/lesson-04.html'), /thousand times, to <strong>481&nbsp;kHz<\/strong>\. A real 555 falls short of that\./, '09-04 with 100 pF');
// 07-02: a 2N3904 may carry 200 mA (onsemi 2N3903/D, Rev. 9, August 2021), and the output swings to 10 V.
{
    const page = read('module-07/lesson-02.html'), load = Number(/<td class="mono">RLOAD<\/td><td>Resistor<\/td><td>([\d.]+)&nbsp;&Omega;/.exec(page)[1]);
    assert(10 / load <= 0.2, '07-02: the load takes more than a 2N3904 may carry'); assert.match(page, /2N3904/, '07-02 part');
    const power = Number(/id: 'pout'[\s\S]*?expect: '([\d.]+)'/.exec(page)[1]); close(power, 9.9 ** 2 / 2 / load, 0.005, '07-02 output power');
}
// Circuit Toy's ideal Op-Amp stops at V+ and V-, and they start at 15 V.
assert.doesNotMatch(read('module-01/lesson-02.html') + read('module-02/lesson-02.html'), /20&nbsp;V amplitude sine|ideal op-amp supplies it|model contains no supply/, 'the ideal op-amp has a supply');
// 01-03: the run starts with V(int_out) at its limit, so it must last several times RF_DC x CINT = 0.1 s.
{
    const run = /transient run<\/strong> of (\d+)&nbsp;ms in steps of 10&nbsp;&micro;s\. Read the integrator in the last two periods/.exec(read('module-01/lesson-03.html'));
    assert(run && +run[1] >= 6 * 100, '01-03: the run is too short for the integrator to settle');
}
assert.doesNotMatch(read('module-14/lesson-12.html'), /pulls the gate of M1 up to V_RAIL/, '14-12 gate supply');
// A high-side N-channel FET with a low gate is a follower. It is not hard off.
for (const f of ['module-06/lesson-26.html', 'module-19/lesson-11.html']) assert.doesNotMatch(read(f), /hard off|Hard off/, f + ': high-side N-channel');
// 02-03: with equal capacitors a unity-gain Sallen-Key lowpass cannot pass Q = 0.5.
assert.doesNotMatch(read('module-02/lesson-03.html'), /Butterworth lowpass at fc = 1(?:\s|&nbsp;)?kHz with C1 = C2/, '02-03 exercise');

// 01-04 and 01-07. LM358 figures from TI's datasheets: SLOS068AB (October 2024), section 5.7, for the
// LM358; SNOSBT3J (March 2022) for the older LM358-N. Neither guarantees a CMRR or PSRR better than 65 dB,
// and only the LM358A has a maximum drift (20 µV/°C).
const slew = read('module-01/lesson-04.html');
const row358 = /<td>LM358<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>/.exec(slew);
assert(row358, '01-04: no LM358 row');
assert.deepEqual(row358.slice(1), ['0.3 V/µs', '0.7 MHz', '0.35 mA'], '01-04: LM358 slew rate, bandwidth and current per amplifier');
assert(/LM358 \(0\.35 mA per amplifier\)/.test(slew) && !/0\.5(?:\s|&nbsp;)?mA/.test(slew), '01-04: selection guide current');
const sheet = read('module-01/lesson-07.html'), lm358 = /name: 'LM358 class',([\s\S]*?)\}/.exec(sheet);
assert(lm358, '01-07: no LM358 class');
const lmPair = k => new RegExp(k + ':\\s*\\[([^\\]]+)\\]').exec(lm358[1])[1].split(',').map(Number);
assert.deepEqual([lmPair('cmrr'), lmPair('psrr')], [[85, 65], [100, 65]], '01-07: LM358-N CMRR and PSRR, typical and minimum');
assert(/driftNote: '[^']*LM358A[^']*'/.test(lm358[1]) && /P\.driftNote/.test(sheet), '01-07: the worst-case drift must say it is the LM358A figure');
assert(/<td>250 nA<\/td><td>85 typ \/ 65 min dB<\/td>/.test(sheet), '01-07: table CMRR of the LM358 class');

// 05-11 Lab 4. The build table has to bias and amplify. At each level of its input pulse the output must
// settle at 1 + RF/RI times that level, with every loop transistor out of saturation.
{
    const N = require('./netlist'), OP = require('./solve-op');
    const rows = N.tablesIn(read('module-05/lesson-11.html')).find(t => t.some(r => r[0] === 'ITAIL1') && t.some(r => r[0] === 'Q7'));
    assert(rows, '05-11 Lab 4: no build table');
    const drive = rows.find(r => r[0] === 'VIN+');
    const levels = /pulse (-?[\d.]+) V to \+?(-?[\d.]+) V/.exec(drive[2].replace(/−/g, '-'));
    assert(levels, '05-11 Lab 4: the input must be a pulse, or a transient run shows no slewing');
    const ohms = part => N.magnitude(rows.find(r => r[0] === part)[2]);
    const gain = 1 + ohms('RF') / ohms('RI');
    for (const level of levels.slice(1).map(Number)) {
        const p = N.parse(rows.map(r => r === drive ? [r[0], r[1], level + ' V DC', r[3]] : r), 'op');
        assert(!p.error, '05-11 Lab 4: ' + p.error);
        const r = OP.operatingPoint(p.parts, N.nodeIndex(p.parts));
        assert(r && !OP.absurdity(p.parts, r.v), `05-11 Lab 4 has no usable operating point at ${level} V in`);
        close(r.v.out, gain * level, 0.05, `05-11 Lab 4 output at ${level} V in`);
        for (const line of OP.devices(p.parts, r.v)) if (/^\s*Q[1-5]\s/.test(line)) assert(!/saturated|\[off\]/.test(line), '05-11 Lab 4: ' + line.trim());
    }
}

// Six older lessons with a calculator, a worked example and a typed question each. Every number is
// worked out again here from the values in the text, and each calculator runs with its own defaults
// and with the changed values that the page asks for.
{
    const words = file => read(file).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    const holds = (file, ...lines) => { const t = words(file); for (const l of lines) assert(t.includes(l), file + ' does not say: ' + l); };
    const typed = (file, id) => {
        const block = read(file).split("id: '" + id + "'")[1];
        assert(block, file + ' has no question ' + id);
        return Number(/(?:expected|correctAnswer): (-?[\d.]+),/.exec(block.split('explanation:')[0])[1]);
    };
    const set = (page, values) => { for (const [id, v] of Object.entries(values)) page.document.getElementById(id).value = String(v); };
    const shown = (page, id) => page.document.getElementById(id).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const near = (got, want, what) => close(got, want, Math.abs(want) * 0.005, what);
    // The number that the page prints after a label, in base units.
    const scale = { p: 1e-12, n: 1e-9, 'µ': 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
    const printed = (page, id, label) => {
        const rest = shown(page, id).split(label)[1];
        assert(rest !== undefined, id + ' does not print: ' + label);
        const m = /^[^\d−-]*([\d.]+) ?([pnµmkMG]?)(?=[A-Za-zΩ°%])/.exec(rest);
        assert(m, id + ' prints no number after: ' + label);
        return Number(m[1]) * (scale[m[2]] || 1);
    };

    // 19-03. The time from 30% to 70% of an RC edge is ln(0.7/0.3) RC, from 10% to 90% it is ln(9) RC.
    {
        const file = 'module-19/lesson-03.html', page = render('lessons/' + file);
        const max = (t, c, a = 0.3) => t / (Math.log((1 - a) / a) * c);
        near(max(300e-9, 120e-12), 2950, '19-03 largest pull-up');
        near((3.3 - 0.4) / 3e-3, 967, '19-03 smallest pull-up');
        near(0.8473 * 2200 * 120e-12, 224e-9, '19-03 edge with 2.2 kΩ');
        near(0.8473 * 1e4 * 120e-12, 1017e-9, '19-03 edge with 10 kΩ');
        near(2.9 / 2200, 1.32e-3, '19-03 current when low');
        near(max(300e-9, 400e-12), 885, '19-03 largest pull-up at 400 pF');
        near(typed(file, 'pullup-max'), max(1e-6, 250e-12), '19-03 typed answer');
        near(printed(page, 'od-results', 'Smallest Rp (sink current):'), 2.9 / 3e-3, '19-03 printed minimum');
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 120e-12), '19-03 printed maximum');
        near(printed(page, 'od-results', 'Middle of the range:'), Math.sqrt(2.9 / 3e-3 * max(300e-9, 120e-12)), '19-03 printed middle');
        assert.match(shown(page, 'od-results'), /Any value between/, '19-03 defaults');
        set(page, { 'od-span': '10' });
        page.context.calculatePullUp();
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 120e-12, 0.1), '19-03 with 10% to 90%');
        set(page, { 'od-span': '30', 'od-cbus': '400pF' });
        page.context.calculatePullUp();
        near(printed(page, 'od-results', 'Largest Rp (rise time):'), max(300e-9, 400e-12), '19-03 printed at 400 pF');
        assert.match(shown(page, 'od-results'), /Middle of the range: none.*No resistor fits/, '19-03 at 400 pF');
        holds(file, '0.7 × 3.3 = 2.31 V', '(3.3 − 0.4) / 3 mA = 967 Ω', '300 ns / (0.8473 × 120 pF) = 2.95 kΩ', '0.8473 × 2.2 kΩ × 120 pF = 224 ns', 'At 400 pF the largest resistor would be 885 Ω.', 'two boards each bring a pull-up of 1.5 kΩ, they act as one of 750 Ω',
            'Stay away from both limits, because the supply and the resistor have tolerances.', 'At 100 kHz and 400 kHz the I²C rules allow at most 400 pF on one bus.',
            'NXP wants a high line to stay above 0.9 × the supply.', '0.33 V / 80 µA = 4.1 kΩ', 'I also measure the low level, because every board may bring its own pull-up.', 'If the low level is too high, I remove some of the pull-ups.');
        // NXP UM10204, table 10: 10 µA for each pin, a high from 0.7 of the supply, and a margin of 0.2 on top.
        near((1 - 0.7 - 0.2) * 3.3 / (8 * 10e-6), 4125, '19-03 pull-up for eight chips');
        assert(max(1e-6, 50e-12) > 4125 && max(1e-6, 100e-12) > 4125, '19-03 the leakage limit comes first on a short, slow bus');
        assert.doesNotMatch(read(file), /Any value between the (two )?limits works/, '19-03 has a third limit');
    }

    // 07-07. Charge that leaves the bootstrap capacitor in one period, and ten times the gate capacitance.
    {
        const file = 'module-07/lesson-07.html', page = render('lessons/' + file);
        const charge = (qg, leak, iq, f, d) => qg + leak * d / f + iq / f;
        const q = charge(80e-9, 20e-6, 100e-6, 20e3, 0.9);
        near(q, 85.9e-9, '07-07 charge');
        near(q / 0.5, 172e-9, '07-07 capacitor for the droop');
        near(10 * 80e-9 / 11.4, 70.2e-9, '07-07 rule of ten');
        near(q / 220e-9, 0.39, '07-07 droop with 220 nF');
        near(3 * 2.2 * 220e-9, 1.45e-6, '07-07 charging time');
        near(220e-9 * 0.5 / 120e-6, 0.92e-3, '07-07 one long pulse');
        near(typed(file, 'bs-size'), charge(45e-9, 10e-6, 200e-6, 10e3, 0.8) / 0.3 * 1e9, '07-07 typed answer');
        for (const [label, want] of [['Leakage while the switch is on', 0.9e-9], ['Charge for the driver', 5e-9], ['Total charge per period', q], ['Smallest Cboot for this droop', q / 0.5], ['Ten times the gate capacitance', 800e-9 / 11.4],
            ['Highest charging current, first charge', 11.4 / 2.2], ['Three time constants to charge', 3 * 2.2 * q / 0.5], ['Shortest time that the lower switch is on', 5e-6]]) near(printed(page, 'bs-results', label), want, '07-07 ' + label);
        assert.match(shown(page, 'bs-results'), /11\.4 V and 10\.9 V/, '07-07 voltages');
        assert.doesNotMatch(shown(page, 'bs-results'), /too short a time/, '07-07 defaults need no warning');
        set(page, { 'bs-qg': '50nC' });
        page.context.calculateBootstrap();
        near(printed(page, 'bs-results', 'Charge for the gate'), 50e-9, '07-07 with 50nC typed');
        near(printed(page, 'bs-results', 'Smallest Cboot for this droop'), charge(50e-9, 20e-6, 100e-6, 20e3, 0.9) / 0.5, '07-07 capacitor with 50nC typed');
        set(page, { 'bs-qg': '80n', 'bs-duty': '0.99' });
        page.context.calculateBootstrap();
        assert.match(shown(page, 'bs-results'), /too short a time/, '07-07 at 99% duty');
        set(page, { 'bs-duty': '1' });
        page.context.calculateBootstrap();
        assert.match(text(page, 'bs-results'), /duty cycle must lie between 0 and 1/, '07-07 at 100% duty');
        assert.doesNotMatch(read(file), /Voltage rating: > Vbus/, '07-07 the capacitor does not see the bus');
        holds(file, 'the gate needs 59 V', '220 nF × 0.5 V / 120 µA = 0.92 ms', 'Together 85.9 nC.', 'C = Q / V = 85.9 nC / 0.5 V = 172 nF', 'The lower switch must come on first', 'The diode has to block the bus while the upper switch is on',
            'After three time constants 95% of the missing charge is back.', 'For the TI driver UCC27710 this limit is 8.3 V at most.', 'a droop of 3.1 V would already reach it', 'Silicon Schottky diodes end at about 200 V.',
            'check in the data sheet that the part still has 172 nF at 11.4 V', 'The capacitor charges only while VS is low.', '5.2 A in the example below, for about a microsecond. The average is less than 2 mA');
        near(1 - Math.exp(-3), 0.95, '07-07 three time constants');
        near(12 - 0.6 - 8.3, 3.1, '07-07 droop that reaches the lockout');
        assert(q * 20e3 < 2e-3, '07-07 average current of the diode');
        assert.match(shown(page, 'bs-results') + read(file), /is above the undervoltage limit of your driver/, '07-07 names the lockout');
        assert.doesNotMatch(read(file), /< 0\.5(?:\s|&nbsp;)?V|1-10(?:\s|&nbsp;)?A typical|10-1000nC|Schottky preferred/, '07-07 figures without a source');
    }

    // 17-12. Speed gives the largest Cf. The flat response of a second-order loop, Q = 0.707, gives the other one.
    {
        const file = 'module-17/lesson-12.html', page = render('lessons/' + file);
        const flat = Math.sqrt(100e-12 / (Math.PI * 5e3 * 50e6));
        const largest = 8e-6 / Math.log(65536) / 5e3;
        near(10 / 65536, 152.6e-6, '17-12 one step');
        near(Math.log(65536), 11.09, '17-12 time constants');
        near(largest, 144e-12, '17-12 largest Cf');
        near(flat, 11.3e-12, '17-12 Cf for a flat response');
        // Q from the loop itself: P1 = 1/(2π Rf Cf) and F0 = √(GBP/(2π Rf Cs)).
        near((1 / (2 * Math.PI * 5e3 * flat)) / Math.sqrt(50e6 / (2 * Math.PI * 5e3 * 100e-12)), Math.SQRT1_2, '17-12 Q');
        near(Math.log(65536) * 5e3 * 22e-12, 1.22e-6, '17-12 settling with 22 pF');
        near(typed(file, 'dout4'), 2e-6 / Math.log(2 * 4096) / 2500 * 1e12, '17-12 typed answer');
        assert(read(file).includes('A 12-bit DAC works into Rf = 2.5 kΩ with Cf across it. The output settles like a charging capacitor, with the time constant Rf × Cf. In the 2 µs after a full-scale step it must come within half an LSB of its final value.'), '17-12 the question gives the model and all numbers');
        const out = shown(page, 'dout-results');
        near(printed(page, 'dout-results', 'Largest Cf that still settles in time:'), largest, '17-12 printed largest Cf');
        near(printed(page, 'dout-results', 'Cf for a flat response:'), flat, '17-12 printed Cf for a flat response');
        near(printed(page, 'dout-results', 'with a bandwidth of'), Math.sqrt(50e6 / (2 * Math.PI * 5e3 * 100e-12)), '17-12 printed bandwidth');
        assert.match(out, /more than 1\.25 V\/µs\. This is the bare minimum\. Add the time for slewing to the time for settling/, '17-12 slew rate');
        close(10 / (8e-6 - Math.log(65536) * 5e3 * 22e-12) / 1e6, 1.5, 0.05, '17-12 slew rate with 22 pF');
        near(100e-9 * 5e3 / (10 / 65536), 3.28, '17-12 steps of error from the input current');
        // The noise of a resistor behind one pole is √(kT/C).
        near(number(/Noise of Rf alone, with the largest Cf: ([\d.]+)/.exec(out)[1]), Math.sqrt(1.38e-23 * 300 / largest) * 1e6, '17-12 noise');
        assert.match(out, /Choose a value between/, '17-12 has a range');
        set(page, { 'dout-rate': '5M' });
        page.context.calculateDACOutput();
        assert.match(shown(page, 'dout-results'), /No capacitor fits/, '17-12 at 5 MSPS');
        holds(file, '10 V / 65,536 = 152.6 µV', '8 µs / 11.09 = 721 ns', '√(100 pF / (π × 5 kΩ × 50 MHz)) = 11.3 pF', '11.09 × 110 ns = 1.2 µs', 'use an amplifier that is stable at a gain of 1',
            '10 V / 6.8 µs = 1.5 V/µs. Take several times more.', '100 nA × 5 kΩ = 0.5 mV, more than three steps', 'The capacitance of many DACs changes with the code', 'Output = Vref × code / 2N, for N bits');
        for (const bad of [{ 'dout-cs': '0' }, { 'dout-rate': '0' }, { 'dout-bits': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateDACOutput();
            assert.match(text(other, 'dout-results'), /^Enter positive values/, '17-12 with ' + JSON.stringify(bad));
        }
    }

    // 19-07. A straight line through the two loads of the SN74HC245 data sheet (4.5 V, 25 °C, longest delay).
    {
        const file = 'module-19/lesson-07.html', page = render('lessons/' + file);
        const delay = (c, a = 21, b = 27) => a + (c - 50) * (b - a) / 100;
        near(delay(20 * 5 + 20), 25.2, '19-07 delay');
        near(delay(120, 26, 34), 31.6, '19-07 delay over temperature');
        near(typed(file, 'fanout-delay'), delay(12 * 6 + 28), '19-07 typed answer');
        assert.match(shown(page, 'fo-results'), /Fan-out by current alone: 6000 loads.*Load of 20 inputs: 120 pF.*25\.2 ns\. /, '19-07 defaults');
        assert.doesNotMatch(shown(page, 'fo-results'), /rough guess/, '19-07 defaults lie between the two loads');
        // 50 pF and 150 pF are the two loads of the data sheet, so neither is outside.
        for (const [n, trace, load, ns] of [['10', '0', '50', '21\\.0'], ['6', '20pF', '50', '21\\.0'], ['26', '20pF', '150', '27\\.0'], ['30', '0', '150', '27\\.0']]) {
            const two = render('lessons/' + file);
            set(two, { 'fo-n': n, 'fo-ctrace': trace });
            two.context.calculateFanOut();
            assert.match(shown(two, 'fo-results'), new RegExp('Load of ' + n + ' inputs: ' + load + ' pF.*' + ns + ' ns\\. '), '19-07 with ' + n + ' inputs');
            assert.doesNotMatch(shown(two, 'fo-results'), /rough guess/, '19-07: ' + load + ' pF is a load of the data sheet');
        }
        set(page, { 'fo-n': '60' });
        page.context.calculateFanOut();
        assert.match(shown(page, 'fo-results'), /Load of 60 inputs: 320 pF.*37\.2 ns.*rough guess/, '19-07 with 60 inputs');
        assert.doesNotMatch(read(file), /40(?:\s|&nbsp;)?µA for IIL|>4 loads|24(?:\s|&nbsp;)?mA\+/, '19-07 figures without a source');
        holds(file, '20 × 5 pF + 20 pF = 120 pF', '21 ns + 70 × 0.06 ns = 25.2 ns', '26 ns and 34 ns, and the same steps give 31.6 ns', 'the data sheet gives at most 50 ns, with a load of 50 pF', 'A bus pin such as A1 may draw 5 µA. That still allows 1,200.', 'at most 12 ns at 50 pF and 42 ns at 150 pF', 'Strong driver with a series resistor');
        assert.equal(6e-3 / 5e-6, 1200, '19-07 bus pins');
        assert.doesNotMatch(read(file).replace(/SN74HC245/g, ''), /74HC245/, '19-07 the numbers belong to the TI part');
    }

    // Key statements of the six pages, word for word. A changed meaning has to change the test too.
    for (const [file, ...lines] of [
        ['module-07/lesson-06.html', 'The two switches of one leg must never be on together, because they would short the supply to ground.', 'With all gates off, the motor current still flows for a moment, through two diodes and back into the supply.', 'Q1 and Q4 apply positive voltage from left to right. Q3 and Q2 reverse it.',
            'the switching loss at ' + (12 * 8 * 50e-9 * 20e3 * 1e3).toFixed(0) + ' mW for 12 V, 8 A and 20 kHz', 'The gap must cover the real turn-off time and the difference between the delays of the two switches.', 'At standstill only the resistance of the winding is left.', 'The switching loss and the share of the dead time both grow with the frequency.', 'because a half-open MOSFET has a high resistance', 'The supply needs a capacitor that can take this energy.', 'One leg then turns its upper and its lower switch on in turn, ' + (20e3).toLocaleString('en-US') + ' times per second at 20 kHz. The other leg stays as it is.', 'The share of each period in which the motor gets the supply voltage is the duty cycle.', 'Each MOSFET also has a diode inside that conducts from source to drain.', 'That is 12 V × 8 A × 50 ns × 20 kHz.', 'Hot, each switch has 1.5 × 15 = ' + 1.5 * 15 + ' mΩ.'],
        ['module-07/lesson-07.html', 'The more current the gate driver gives, the faster that goes. An upper N-channel MOSFET also needs a gate voltage above the supply of the bridge', 'With a bus of 48 V and a gate drive of 11 V, the gate needs ' + (48 + 11) + ' V.', 'About 1 ms at most. The time is C × V / I = 220 nF × 0.5 V / 120 µA = ' + (220e-9 * 0.5 / 120e-6 * 1e3).toFixed(2) + ' ms. This leaves out the charge for the gate. With the 80 nC of the box below, only ' + ((220e-9 * 0.5 - 80e-9) / 120e-6 * 1e3).toFixed(2) + ' ms are left.', 'works only while the bridge keeps switching',
            'With a duty cycle of 100% it is never refilled. Then you need a charge pump or an isolated supply.', 'It turns the upper switch off when VB − VS gets too low, even if the input says on.', 'Many ceramic capacitors lose capacitance when a DC voltage is across them', 'nothing refills it while the upper switch is on', 'The capacitor sits between VB and VS and moves up and down with them. It sees about 12 V in normal operation.',
            'Silicon Schottky diodes end at about 200 V. Above that use an ultrafast diode', 'To turn QH on, it connects HO to VB. To turn QH off, it connects HO to VS. LO drives QL, the lower switch.', 'Cboot keeps its voltage, so VB rises with VS.', 'A charge pump has its own oscillator, so it supplies VB even when the bridge does not switch.', 'The diode leaves 12 − 0.6 = ' + (12 - 0.6).toFixed(1) + ' V for the capacitor.', 'The nearly flat section is the Miller plateau. The drain voltage changes during this time.', 'Turns the switch off when its gate drive gets too low', 'usually gives less than that on the plateau, so the real edge takes longer'],
        ['module-09/lesson-09.html', 'The later edge runs through the faster chain and catches up by ' + (30 - 20) + ' ps in each cell.', 'takes two edges that overlap in time and mixes them', 'Then the line takes exactly one period.', 'The input clock goes to the phase detector and into the delay line. The two arrows between the boxes carry only the correction.', 'Count the cells until it has caught up. Each one stands for ' + (30 - 20) + ' ps.', 'so the shift is 416 / 1,250 × 360° = ' + (416 / 1250 * 360).toFixed(1) + '°', 'An output edge always comes after the input edge that caused it.', 'Many PLLs use a ring of such cells as their oscillator.', 'It is not a delay line, because it does not delay every frequency by the same time.', 'The phase detector compares the edge that comes out with the edge that goes in.', 'If it also includes ' + 2 * 1e9 / 100e6 + ' ns, the loop may settle there. That is a false lock.', 'steers only a delay, so its output has the same frequency as its input', 'the jitter of the input clock passes through',
            'No chip may ever reach two periods, or 2,500 / 64 = 39 ps per cell. Otherwise the line could settle there.', 'The edges line up again, but every step is twice as large as planned.', 'it makes the line ever shorter, down to its limit', 'The loop only sets the sum of all cells. If single cells differ, the 90° output is off even in lock.', 'It does not clean it.', 'so the noise of its cells does not build up from period to period', 'A simple DLL cannot make a new frequency'],
        ['module-17/lesson-12.html', 'The time constant is Rf × Cf. A large Cf is slow. A Cf that is too small lets the amplifier ring', 'In each time constant the error shrinks to ' + (100 / Math.E).toFixed(0) + '%. It has to shrink to 1/65,536, and ln(65,536) = ' + Math.log(65536).toFixed(2) + '.', 'only then does it settle like a charging capacitor. So add both times.', 'A larger Cf lets less noise through, but it leaves less time for slewing.', 'The formula for the flat response needs Cs much larger than Cf.',
            'One LSB at 16 bits is ' + (100 / 65536).toFixed(4) + '% of full scale. If the data sheet stops at a larger error, measure.', 'Cf makes it lower and wider, but does not remove it.', 'Then the offset voltage of the amplifier makes a different error at each code.', 'The calculator shows only ' + (10 / 8).toFixed(2) + ' V/µs, because it gives all 8 µs to the slewing.', 'The switches in the DAC do not all change at the same moment, so for a moment the output belongs to a wrong code.', 'The logarithm works because 37% is 1/e.', 'It is called Cs, and the drawing does not show it.', 'The time constant is 5 kΩ × 22 pF = ' + 5 * 22 + ' ns', 'At 1.5 V/µs almost nothing is left over.', 'The DAC capacitance and the amplifier bandwidth set how small Cf may be.', 'Their area in nV·s is called glitch energy', 'The output can supply only a limited current'],
        ['module-19/lesson-03.html', 'can only pull the line low, and a resistor pulls it up again. That is slower, but several outputs can share one line.', 'If the resistor is too small, the driver cannot pull the line low enough. If it is too large, the line rises too slowly', 'The edge takes 0.8473 × 10 kΩ × 120 pF = ' + Math.round(Math.log(7 / 3) * 1200).toLocaleString('en-US') + ' ns', 'needs ' + Math.log(0.7 / 0.3).toFixed(4) + ' × R × C to go from 30% to 70%. The number is ln(0.7 / 0.3).',
            'From 10% to 90% the same edge takes ' + Math.log(9).toFixed(1) + ' × R × C.', 'A smaller resistor gives faster edges. A larger one saves power.', 'The line goes high only when all four let go.', 'The bus is high only if all three let go. This is called a wired AND. If a low bus means a request, any one of them can make it. This is called a wired OR.', 'The part that is still missing shrinks from 70% to 30%.', 'An input needs only 0.7 × the supply, and the rest is a margin against noise.', 'The rising edge. Each device and its wiring add capacitance, so the same pull-up needs longer.', 'I lower the resistor, but not below the value that the weakest driver can pull low.', 'No (one can drive high while another drives low)'],
        ['module-19/lesson-07.html', 'An open-drain output needs a pull-up resistor.', '10, because 10 × 5 pF = ' + 10 * 5 + ' pF. So the capacitance counts long before the current does.', 'More inputs make the edge later.', 'Far outside them it is only a rough guess.', 'A trace counts as long when the edge takes less time than the signal needs there and back.', 'It already shows on a somewhat shorter trace, so lesson 10-6 starts to check at two thirds of this length.', 'It can still destroy the buffer, so check the largest output current in its data sheet', 'An LED or a resistor to ground needs current all the time.', 'I switch the first one off, wait for its longest disable time, and only then switch the second one on.',
            'Hi-Z means that the output lets go of the line. A transceiver connects two buses and drives in one direction at a time.', 'Fan-out is the number of inputs that one output can drive.', 'Between two supply voltages use a buffer with two supplies.', 'The output of a buffer always changes a little later than its input.', 'Output current when high (IOH)', 'Current of one input when low (IIL)', 'Against reflections slower edges also help']
    ]) holds(file, ...lines);

    // 07-06. Losses of the bridge, and the time in which the diodes conduct.
    {
        const file = 'module-07/lesson-06.html', page = render('lessons/' + file);
        const diode = (v, i, t, f) => 2 * v * i * t * f;
        near(2 * 64 * 0.015, 1.92, '07-06 cold'); near(1.92 * 1.5, 2.88, '07-06 hot');
        near(2 * 8 * 0.0225, 0.36, '07-06 drop'); near(12 - 0.36, 11.64, '07-06 motor voltage');
        close(diode(0.8, 8, 200e-9, 20e3), 0.051, 0.0005, '07-06 diode loss');
        near(2 * 200e-9 * 20e3, 0.008, '07-06 dead time'); near(2 * 200e-9 * 200e3, 0.08, '07-06 dead time at 200 kHz');
        near((12 / 0.5) ** 2 / 8 ** 2, 9, '07-06 heat at standstill');
        near(typed(file, 'hb4'), diode(0.7, 10, 150e-9, 25e3) * 1e3, '07-06 typed answer');
        const loss = 2 * 25 * 0.01 + 24 * 5 * 20e3 * 50e-9;
        assert(shown(page, 'hb-results').includes('Efficiency (at 50% duty) ' + (60 / (60 + loss) * 100).toFixed(1) + '%'), '07-06 efficiency counts every loss it shows');
        assert.doesNotMatch(read(file), /regenerative braking|Turn both high-side switches on/, '07-06 brake question');
        holds(file, '12 V / 30 mΩ = 400 A', '2 × 0.8 V × 8 A × 200 ns × 20 kHz = 51 mW', 'With 12 V and 0.5 Ω that is 24 A', 'back into the supply until the winding has given up its energy',
            'Only one leg switches, and the other one stays as it is. In each period there are two pauses.', 'With both lower switches on, the current only circulates.', 'or when the duty cycle suddenly drops. Then the motor feeds energy back into the supply.',
            'current at standstill, or the current limit of the driver', 'because the other causes grow with the motor current, and here it is small', 'Use this value and the switching loss for the heat sink.');
        assert.match(read(file), /question: 'Only one leg of a bridge switches, at 25 kHz/, '07-06 the question says which legs switch');
        assert.doesNotMatch(read(file), /2 × Im|idRating|stack complementary|Rail-to-rail swing/, '07-06 a rating below its own standstill current');
        // Running at 8 A the motor makes 11.64 V - 8 A × 0.5 Ω. Shorted, it drives more than 8 A. At 6 V it drives current back.
        const emf = 11.64 - 8 * 0.5;
        assert(emf / (0.5 + 2 * 0.0225) > 8 && (6 - emf) / 0.5 < 0, '07-06 braking');
        for (const bad of [{ 'hb-im': '0' }, { 'hb-rds': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateHBridge();
            assert.match(text(other, 'hb-results'), /^Enter positive values/, '07-06 with ' + JSON.stringify(bad));
        }
    }

    // 09-09. Delay as a part of the period, and the range of a line that must span exactly one period.
    {
        const file = 'module-09/lesson-09.html', page = render('lessons/' + file);
        const shift = (ps, f) => ps * 1e-12 * f * 360;
        near(shift(16 * 20, 800e6), 92.2, '09-09 nominal'); near(shift(16 * 14, 800e6), 64.5, '09-09 fast');
        near(shift(16 * 26, 800e6), 119.8, '09-09 slow'); near(shift(20, 800e6), 5.76, '09-09 one cell');
        near(shift(16 * 1250 / 64, 800e6), 90, '09-09 quarter tap');
        const cell = 1250 / 64;
        close(cell / 14 - 1, 0.40, 0.006, '09-09 the fast chip needs longer cells'); close(1 - cell / 26, 0.25, 0.006, '09-09 the slow chip needs shorter cells');
        close(2500 / 64, 39, 0.1, '09-09 two periods'); assert(26 * 1.4 < 2500 / 64, '09-09 the slow chip with the same 40% stays below two periods');
        near(typed(file, 'dly4'), shift(40 * 35, 250e6), '09-09 typed answer');
        near(printed(page, 'dly-results', 'Longest delay, all stages'), 1600e-12, '09-09 longest delay');
        near(printed(page, 'dly-results', 'Lowest clock that the line can delay by one full period'), 1 / 1600e-12, '09-09 lowest clock');
        set(page, { 'dly-base': '26', 'dly-stages': '16', 'dly-target': '416', 'dly-freq': '800M' });
        page.context.calculateDelay();
        assert.match(shown(page, 'dly-results'), /Actual delay 416\.0 ps.*Phase shift 119\.8°/, '09-09 the guess');
        assert.match(read(file), /A smaller step can come closer to the target\./, '09-09: the error can already be zero with a coarse step');
        assert.doesNotMatch(read(file), /Max supported frequency/, '09-09 a longer line does not limit the clock');
        holds(file, '312.5 / 20 = 15.6. Take 16 cells. They give 320 ps, or 92.2°.', 'so its delay must grow by 40%', 'so its delay must shrink by 25%', '2,500 / 64 = 39 ps per cell', 'One cure is to ignore the first input edge.', 'start the loop from the shortest delay and ignore the first input edge', 'Vernier delay line has two chains', 'or VCDL');
        assert.doesNotMatch(read(file), /896 ps/, '09-09 the spread between chips is not the range of one chip');
        for (const bad of [{ 'dly-base': '0' }, { 'dly-stages': '0' }, { 'dly-freq': '0' }]) {
            const other = render('lessons/' + file);
            set(other, bad);
            other.context.calculateDelay();
            assert.match(text(other, 'dly-results'), /^Enter positive values/, '09-09 with ' + JSON.stringify(bad));
        }
    }

    // Corrections from the review of the thin lessons. Each value is worked out again here.
    const question = (file, id) => {
        const block = read(file).split("id: '" + id + "'")[1];
        assert(block, file + ' has no question ' + id);
        return block.split(/\n\s*\},?\n/)[0];
    };
    const asks = (file, id, ...parts) => { for (const p of parts) assert(question(file, id).includes(p), file + ' ' + id + ' does not say: ' + p); };

    // Three questions that refused the right answer.
    {
        near(typed('module-02/lesson-08.html', 'M3L8-1'), 50 * 100e-12 * 12 * Math.LN2 * 1e9, '02-08 acquisition time in ns');
        near(typed('module-02/lesson-08.html', 'M3L8-2'), 10e-9 / 100e-12, '02-08 droop in V/s');
        asks('module-02/lesson-08.html', 'M3L8-2', "unit: 'V/s'", 'That is 0.1 mV in each µs.');
        // I2C Fast-mode: 300 ns from 30% to 70% of the supply.
        near(typed('module-07/lesson-08.html', 'ls1'), 300e-9 / (Math.log(0.7 / 0.3) * 50e-12) / 1e3, '07-08 pull-up in kΩ');
        asks('module-07/lesson-08.html', 'ls1', '30% to 70%', '300 ns', 'tr = 0.8473 × R × C');
    }

    // 07-08. The standard value must not exceed the largest resistor that is fast enough.
    {
        const page = render('lessons/module-07/lesson-08.html');
        const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
        for (const [f, c] of [['400k', '50p'], ['1M', '100p'], ['100k', '400p'], ['10M', '15p'], ['159.0909091k', '100p']]) {
            set(page, { 'ls-freq': f, 'ls-cload': c });
            page.context.calculateLevelShift();
            const max = printed(page, 'ls-results', 'Largest pull-up'), std = printed(page, 'ls-results', 'Standard value (E24)');
            const num = s => parseFloat(s) * ({ p: 1e-12, k: 1e3, M: 1e6 })[s.slice(-1)];
            near(max, 0.35 / num(f) / (2.2 * num(c)), '07-08 largest pull-up');
            assert(std <= max * 1.001 && std > max / 1.12, '07-08 ' + std + ' Ω is not the next E24 value below ' + max + ' Ω');
            const lead = std / Math.pow(10, Math.floor(Math.log10(std) + 1e-9) - 1);
            assert(E24.some(v => Math.abs(v - lead) < 0.01), '07-08 ' + std + ' Ω is not an E24 value');
            near(printed(page, 'ls-results', 'Highest frequency with the standard value'), 0.35 / (2.2 * std * num(c)), '07-08 frequency with the standard value');
        }
        holds('module-07/lesson-08.html', 'An I2C bus is stricter. At 400 kHz the edge may take 300 ns from 30% to 70%, and that time is 0.8473 × R × C.');
    }

    // 09-13. The timer must reach the resolution that was asked for whenever the clock allows it.
    {
        const page = render('lessons/module-09/lesson-13.html');
        assert.match(shown(page, 'pwm-results'), /Prescaler \(divides the timer clock\) 3 .*10\.2 bits \( ?1200 steps\)/, '09-13 defaults');
        for (const mode of ['edge', 'center']) for (const bits of [8, 10, 12, 16]) for (const f of [20, 333, 1e3, 20e3, 70e3]) {
            set(page, { 'pwm-fclk': '72M', 'pwm-fpwm': String(f), 'pwm-bits': String(bits), 'pwm-mode': mode });
            page.context.calculatePWM();
            const out = shown(page, 'pwm-results'), steps = +/\( ?(\d+) steps/.exec(out)[1], pre = +/Prescaler \(divides the timer clock\) (\d+)/.exec(out)[1];
            const ticks = 72e6 / f / (mode === 'center' ? 2 : 1), what = '09-13 ' + [mode, bits, f].join(' ');
            assert(steps <= 65536, what + ': a 16-bit counter cannot hold ' + steps);
            assert(+/Max bits at [\d.]+ ?k?Hz ([\d.]+) bits/.exec(out)[1] <= 16, what + ': promises more than 16 bits');
            if (ticks >= 2 ** bits && bits < 16) assert(steps >= 2 ** bits, what + ': only ' + steps + ' steps');
            assert(Math.abs(steps * pre / ticks - 1) < 0.02, what + ': wrong frequency');
        }
    }

    {
        const page = render('lessons/module-09/lesson-13.html');
        set(page, { 'pwm-fclk': '72M', 'pwm-fpwm': '100', 'pwm-bits': '18', 'pwm-mode': 'edge' });
        page.context.calculatePWM();
        assert.match(shown(page, 'pwm-results'), /Max frequency at 18-bit Not possible with a 16-bit counter Max bits at 100 Hz 16\.0 bits/, '09-13 beyond the counter');
        holds('module-09/lesson-13.html', 'The calculator assumes a timer with a 16-bit counter. It counts 65,536 steps at most.');
    }

    // 16-08. The 2 V that the transistors keep costs efficiency too.
    {
        const page = render('lessons/module-16/lesson-08.html');
        assert.match(shown(page, 'pa-results'), new RegExp('Efficiency at full output, leaving out the quiescent current ' + (Math.PI / 4 * 33 / 35 * 100).toFixed(1) + '%'));
        set(page, { 'pa-vcc': '20' });
        page.context.calculatePowerAmp();
        assert(shown(page, 'pa-results').includes((Math.PI / 4 * 18 / 20 * 100).toFixed(1) + '%'), '16-08 efficiency at ±20 V');
    }

    // 09-14. One box, two meanings, so the label and the result name both.
    {
        const page = render('lessons/module-09/lesson-14.html');
        holds('module-09/lesson-14.html', 'N periods, or gate time in ms for direct counting:');
        set(page, { 'icap-method': 'direct', 'icap-gate': '250' });
        page.context.calculateCapture();
        assert.match(shown(page, 'icap-results'), /Input edges counted 250 .*8\.0 bits/, '09-14 250 ms of 1 kHz');
        set(page, { 'icap-method': 'average' });
        page.context.calculateCapture();
        assert.match(shown(page, 'icap-results'), /Timer counts per measurement/, '09-14 the other methods count the timer');
        set(page, { 'icap-method': 'direct' });
        set(page, { 'icap-fin': '1' });
        page.context.calculateCapture();
        assert.match(shown(page, 'icap-results'), /Less than half an input period fits into this gate time, so the count rounds to zero\. Use a longer gate\./, '09-14 no edge');
        assert.doesNotMatch(shown(page, 'icap-results'), /Infinity|NaN/);
    }

    // 16-09. One RC after a DAC: 1 dB at 20 kHz, and almost nothing at the first image.
    {
        const page = render('lessons/module-16/lesson-09.html'), loss = (f, fc) => 10 * Math.log10(1 + (f / fc) ** 2);
        const db = label => +new RegExp(label + ' ([\\d.]+) dB').exec(shown(page, 'dac-results'))[1];
        for (const [fs, hz] of [['44.1k', 44.1e3], ['192k', 192e3]]) {
            set(page, { 'dac-fs': fs });
            page.context.calculateDacInterface();
            const fc = printed(page, 'dac-results', 'Cutoff of one RC, chosen for about 1 dB of loss at 20 kHz');
            assert(fc > 20e3, '16-09 the cutoff lies inside the audio band');
            close(db('Loss at 20 kHz'), loss(20e3, fc), 0.006, '16-09 loss at 20 kHz');
            assert(db('Loss at 20 kHz') <= 1 && db('Loss at 20 kHz') > 0.9, '16-09 the label says about 1 dB');
            assert.equal(/One RC removes too little/.test(shown(page, 'dac-results')), hz < 96e3, '16-09 advice at ' + fs);
            assert.equal(/far above 20 kHz here, so a simple analog filter can be enough/.test(shown(page, 'dac-results')), hz > 96e3, '16-09 advice at ' + fs);
            near(printed(page, 'dac-results', 'First image starts at'), hz - 20e3, '16-09 image');
            close(db('Loss at the first image'), loss(hz - 20e3, fc), 0.06, '16-09 loss at the image');
            near(printed(page, 'dac-results', 'C ='), 1 / (2 * Math.PI * fc * 1e3), '16-09 capacitor');
        }
        set(page, { 'dac-fs': '32k' });
        page.context.calculateDacInterface();
        assert.equal(text(page, 'dac-results'), 'This sample rate cannot carry 20 kHz. Enter more than 40 kHz.');
        holds('module-16/lesson-09.html', 'DAC Output Current (RMS):');
    }

    // 11-14. The temperature is compared with a junction limit, and only for an IC.
    {
        holds('module-11/lesson-14.html', 'Junction temperature (used for an IC only):');
        const page = render('lessons/module-11/lesson-14.html');
        set(page, { 'dr-comp': 'ic', 'dr-rated': '150', 'dr-temp': '0' });
        page.context.calculateDerating();
        assert.match(shown(page, 'dr-results'), /Junction temperature \(0(?:\s|&nbsp;)?°C\) is within limits/, '11-14 zero degrees is a temperature');
        const limit = +/Max operating value ([\d.]+) °C/.exec(shown(page, 'dr-results'))[1];
        assert(limit < 150, '11-14 the margin lowers the limit');
        set(page, { 'dr-temp': String(limit + 1) });
        page.context.calculateDerating();
        assert.match(shown(page, 'dr-results'), /exceeds derated limit/, '11-14 between the derated limit and the rating');
    }

    // 02-10. With hysteresis the output depends on where the input came from.
    {
        const page = render('lessons/module-02/lesson-10.html');
        const at = v => { change(page, 'win-vin', v); return text(page, 'win-status') + ' ' + text(page, 'win-out'); };
        const walk = [[3, 'IN WINDOW HIGH'], [1.96, 'IN WINDOW HIGH'], [1.94, 'BELOW LOW'], [2.04, 'BELOW LOW'], [2.05, 'IN WINDOW HIGH'], [4.04, 'IN WINDOW HIGH'], [4.06, 'ABOVE LOW'], [3.96, 'ABOVE LOW'], [3.95, 'IN WINDOW HIGH']];
        for (const [v, want] of walk) assert.equal(at(v), want, '02-10 at ' + v + ' V');
        change(page, 'win-hyst', 0);
        for (const [v, want] of [[1.99, 'BELOW LOW'], [2.01, 'IN WINDOW HIGH'], [4.01, 'ABOVE LOW'], [3.99, 'IN WINDOW HIGH']]) assert.equal(at(v), want, '02-10 without hysteresis at ' + v + ' V');
        holds('module-02/lesson-10.html', 'The output goes high at 2.05 V. Now move back down. It goes low at 1.95 V.');
    }

    // 06-15. The body diode carries the current in both dead times of each period.
    {
        const page = render('lessons/module-06/lesson-15.html');
        const sync = (i, r, d, td, vsd, f) => i * i * r * (d - 2 * td * f) + vsd * i * 2 * td * f;
        close(number(text(page, 'sr-psync')), sync(10, 0.01, 0.5, 50e-9, 0.9, 300e3), 0.006, '06-15 defaults');
        change(page, 'sr-dt', 0);
        close(number(text(page, 'sr-psync')), 0.5, 0.006, '06-15 without dead time');
        change(page, 'sr-dt', 100);
        change(page, 'sr-fsw', 500);
        close(number(text(page, 'sr-psync')), sync(10, 0.01, 0.5, 100e-9, 0.9, 500e3), 0.006, '06-15 long dead time');
        change(page, 'sr-vsd', 0.7);
        close(number(text(page, 'sr-psync')), sync(10, 0.01, 0.5, 100e-9, 0.7, 500e3), 0.006, '06-15 body diode drop');
        close(number(text(page, 'sr-saved')), 2 - sync(10, 0.01, 0.5, 100e-9, 0.7, 500e3), 0.011, '06-15 saved');
    }

    // 05-19, 05-33, 05-38: what the numbers belong to.
    {
        holds('module-05/lesson-19.html', 'Gain of each stage', 'A low collector current lowers the noise only when the source resistance is high');
        assert(!words('module-05/lesson-19.html').includes('Stage 1 Gain'), '05-19: the slider sets every stage');
        holds('module-05/lesson-33.html', 'BWf = BW(1+A&beta;) for an amplifier with one pole', 'If the loop gain crosses 1 only once, any positive margin is stable. Aim for 60&deg; and do not go below 45&deg;.', 'Aim for 10 dB or more where the phase shift reaches 180&deg;');
        assert(!/Need > 45/.test(words('module-05/lesson-33.html')));
        const beta = 100;
        close(100 / (beta + 1), 1, 0.02, '05-38 one transistor loses 1%');
        close(100 / (beta * beta + 2 * beta + 1), 0.01, 0.0005, '05-38 a Darlington loses 0.01%');
        holds('module-05/lesson-38.html', 'With one BJT of &beta; = 100 the load gets 1% less than the resistor current, because the base takes that part. This is ten times the limit');
        close(20 - 0.9 - 1.024, 18, 0.1, '05-38 compliance');
        const slider = /<input[^>]*id="cs-vref"[^>]*>/.exec(read('module-05/lesson-38.html'))[0], at = name => Number(new RegExp(' ' + name + '="([^"]+)"').exec(slider)[1]);
        const steps = (at('value') - at('min')) / at('step');
        close(steps, Math.round(steps), 1e-6, '05-38 the slider can stand on its own start value');
        const page = render('lessons/module-05/lesson-38.html');
        close(number(text(page, 'cs-rsense')), 102.4, 0.01, '05-38 sense resistor');
        close(number(text(page, 'cs-compliance')), 20 - 0.9 - 1.024, 0.06, '05-38 calculator compliance');
        close(number(text(page, 'cs-pbjt')), (20 - 1.024) * 10, 0.05, '05-38 a shorted load heats the transistor most');
    }

    // 02-06. One formula on the whole page, and a temperature that does something.
    {
        const file = 'module-02/lesson-06.html', page = render('lessons/' + file);
        holds(file, 'Vout = k × log10(Vin/Vref)', 'Here k is the scale factor in volts per decade.');
        assert(!/k × ln\(/.test(words(file)), '02-06: the card and the quiz use different logarithms');
        assert(!read(file).includes('log-dr'), '02-06: a constant shown as a result');
        close(number(text(page, 'log-out10')), 1, 0.001, '02-06 at 25 °C');
        change(page, 'log-temp', 125);
        close(number(text(page, 'log-keff')), 398.15 / 298.15, 0.006, '02-06 scale factor at 125 °C');
        close(number(text(page, 'log-out10')), 398.15 / 298.15, 0.006, '02-06 output at 125 °C');
    }

    // 11-08. A fourth-order Butterworth low-pass delays slow signals by 1/(ωc sin(π/8)), whatever the sample rate.
    {
        const file = 'module-11/lesson-08.html', page = render('lessons/' + file), analog = (n, fc) => 1 / (2 * Math.PI * fc * Math.sin(Math.PI / 2 / n));
        const row = () => { const m = /Delay of slow signals ([\d.]+) ?([mµn]?)s ([\d.]+) ?([mµn]?)s ([\d.]+) ?([mµn]?)s/.exec(shown(page, 'fi-results')); assert(m, '11-08 no delay row'); return [1, 3, 5].map(i => m[i] * (scale[m[i + 1]] || 1)); };
        close(analog(4, 1) * 2 * Math.PI, 2.613, 0.001, '11-08 factor for order 4');
        for (const [n, fc, fs] of [[4, 100, 48e3], [8, 20, 48e3], [4, 10e3, 100e3], [4, 10e3, 1e6], [2, 1e3, 48e3], [1, 5e3, 50e3]]) {
            set(page, { 'fi-order': n, 'fi-fc': fc, 'fi-fs': fs });
            page.context.compareImplementations();
            const [a, iir, fir] = row();
            near(a, analog(n, fc), '11-08 analog delay');
            // Bilinear transform with the cutoff kept at fc.
            near(iir, 1 / (2 * fs * Math.tan(Math.PI * fc / fs) * Math.sin(Math.PI / 2 / n)), '11-08 IIR delay');
            const taps = Math.max(2, Math.round(0.7 * n * fs / fc));
            near(fir, (taps - 1) / 2 / fs, '11-08 FIR delay');
            assert(shown(page, 'fi-results').includes('(R+C) ' + 5 * Math.ceil(n / 2) + ' ' + taps + ' '), '11-08 coefficients for order ' + n);
        }
        set(page, { 'fi-order': 4, 'fi-fc': '60k', 'fi-fs': '100k' });
        page.context.compareImplementations();
        assert.match(shown(page, 'fi-results'), /A digital filter needs a cutoff below half the sample rate\./);
        near(typed(file, 'ad3'), analog(4, 1e3) * 1e6, '11-08 typed answer');
        asks(file, 'ad3', 'fourth-order Butterworth low-pass', 'cutoff at 1 kHz');
        holds(file, 'as long as the cutoff lies far below half the sample rate. Then the cutoff sets this delay, not the sample rate.', 'the delay is 2.613/(2π × fc)', '(taps − 1)/2 samples', 'takes 0.7 × order × fs/fc taps');
        asks(file, 'ad3', 'Delay = 2.613 / (2π × fc)');
        for (const [n, perRatio] of [[2, 1.6], [3, 1.95], [4, 2.8], [5, 3.2], [6, 4.05], [7, 4.87], [8, 5.25]]) assert(Math.abs(0.7 * n / perRatio - 1) < 0.14, '11-08: the rule for the taps misses the trial fit of order ' + n);
        assert(!/N\/fs seconds|Perfect \(stored\)|5N coefficients/.test(words(file)), '11-08 old table cells');
    }

    // 17-14, 07-10, 12-04, 02-11, 02-13.
    {
        assert(read('module-17/lesson-14.html').includes("'Low INL and DNL'"), '17-14: INL and DNL are errors');
        const page = render('lessons/module-07/lesson-10.html');
        near(printed(page, 'cd-results', 'Input resistance'), 2 * 100 * 100 * 0.026 / 0.1, '07-10 both transistors count');
        asks('module-07/lesson-10.html', 'cd3', 'The voltage across Q2 cannot fall below the VBE of Q2 plus the saturation voltage of Q1');
        holds('module-07/lesson-10.html', 'The input resistance is 2 × β1 × β2 × VT / IC, half of it from each transistor.');
        near(typed('module-12/lesson-04.html', 'P4-1'), 0.8473 * 705, '12-04 rise time');
        asks('module-12/lesson-04.html', 'P4-1', '705 ns = 597 ns');
        close(2 * Math.log(1.5 / 0.5), 2.2, 0.005, '02-11 factor for R1 = R2');
        holds('module-02/lesson-11.html', 'With R1 = R2, k is 0.5 and the formula becomes f ≈ 1/(2.2RC). Both formulas need a high output that is as far above this middle voltage as the low output is below it. The duty cycle is then 50%.', 'f = 1 / (2RC × ln((1+k)/(1-k))) where k = R2/(R1+R2)');
        asks('module-02/lesson-13.html', 'M3L13-2', 'What is the difference frequency?', "unit: 'kHz'");
    }

    // 05-32. Size of the boost at 20 Hz with Av = 0.99, R1 ∥ R2 = 20 kΩ and RB = 100 kΩ.
    {
        const boost = c => { // node between RB, Cboot and R1 ∥ R2
            const y = 2 * Math.PI * 20 * c, g = 1 / 100e3 + 1 / 20e3, nr = 1 / 100e3, ni = 0.99 * y, d = g * g + y * y;
            return 1 / Math.hypot(1 - (nr * g + ni * y) / d, -(ni * g - nr * y) / d);
        };
        const m = /the right side of the rule is 200 &Omega;\. 100 &mu;F has XC = 80 &Omega; and makes RB look about (\d+) times larger\. 10 &mu;F has XC = 800 &Omega; and makes it look only about (\d+) times larger\. The limit is 100 times\./.exec(words('module-05/lesson-32.html'));
        assert(m, '05-32 does not size the capacitor');
        close((1 - 0.99) * 20e3, 200, 1e-6, '05-32 right side of the rule'); close(1 / (2 * Math.PI * 20 * 100e-6), 80, 0.5, '05-32 reactance');
        close(+m[1], boost(100e-6), 0.6, '05-32 with 100 µF');
        close(+m[2], boost(10e-6), 0.6, '05-32 with 10 µF');
    }

    // 02-12, 02-14, 10-10: questions that need their condition.
    {
        asks('module-02/lesson-12.html', 'M3L12-4', 'What does a lower loop bandwidth improve', 'It also corrects less of the noise of the VCO and locks more slowly.');
        asks('module-02/lesson-14.html', 'M3L14-3', 'The compliance voltage is the largest voltage that the transmitter can put across the loop. 20 mA through 500 Ω needs 10 V, so the compliance voltage here is about 10 V.');
        assert(!/~20 ?V/.test(question('module-02/lesson-14.html', 'M3L14-3')));
        asks('module-10/lesson-10.html', 'M4L10-2', '50 mVpp', 'linear regulator', 'The table on this page expects less than 10 mVpp.');
    }

    // 05-18. The straight line gives −1.85 mV/°C. The term it leaves out brings it to −2.1.
    {
        const vt = 1.380649e-23 * 298.15 / 1.602176634e-19;
        close((1.2 - 0.65) / 298.15 * 1e3, 1.85, 0.006, '05-18 slope of the line');
        close((1.2 - 0.65 + 3 * vt) / 298.15 * 1e3, 2.1, 0.01, '05-18 slope with the extra term');
        holds('module-05/lesson-18.html', 'the bracket is 0.55 V, so the line falls by 0.55 V / 298 K = 1.85 mV/°C.', 'about 3 × 26 mV = 78 mV', 'Then 0.628 V / 298 K gives the fall of 2.1 mV/°C used on this page.');
    }

    // 06-14. Turn-on and turn-off pull different currents at the plateau.
    {
        const page = render('lessons/module-06/lesson-14.html');
        close(number(text(page, 'gd-trise')), 10 * 50 / (12 - 5), 0.06, '06-14 turn-on');
        close(number(text(page, 'gd-tfall')), 10 * 50 / 5, 0.06, '06-14 turn-off');
        holds('module-06/lesson-14.html', 'Time to charge the gate', 'Time to discharge the gate', 'The drain voltage moves only during the Miller charge Qgd, so it changes in less time.');
        change(page, 'gd-vdrv', 4);
        assert.equal(text(page, 'gd-trise'), 'Driver voltage too low', '06-14 a driver below the plateau');
    }

    // 06-21, 28-03, 12-01.
    {
        const hall = /<td>Hall Effect<\/td>([\s\S]*?)<\/tr>/.exec(read('module-06/lesson-21.html'))[1];
        assert.match(hall, /Low \(conductor resistance\)/, '06-21: the conductor still dissipates heat');
        const rms = 13.5 / Math.SQRT2, dbu = 20 * Math.log10(rms / Math.sqrt(0.6));
        const m = /For a sine wave that is Vclip = ([\d.]+) V RMS, or \+([\d.]+) dBu\. With a working level Vnominal of \+4 dBu this leaves ([\d.]+) dB of headroom, just short of the usual 18 dB\./.exec(words('module-28/lesson-03.html'));
        assert(m, '28-03 has no worked headroom');
        close(+m[1], rms, 0.006, '28-03 RMS'); close(+m[2], dbu, 0.06, '28-03 dBu'); close(+m[3], dbu - 4, 0.06, '28-03 headroom');
        // The network of 12-01 as drawn: Cin 10 µF, R1 56 kΩ, R2 10 kΩ, RE 1 kΩ, CE 100 µF, RC 4.7 kΩ, β = 100, re = 26 Ω.
        const gain = (f, cin = 10e-6) => {
            const w = 2 * Math.PI * f, y = [1 / 1000, w * 100e-6], d = y[0] ** 2 + y[1] ** 2;
            const ze = [26 + y[0] / d, -y[1] / d], zb = ze.map(v => 101 * v), q = zb[0] ** 2 + zb[1] ** 2;
            const yin = [zb[0] / q + 1 / 56e3 + 1 / 10e3, -zb[1] / q], p = yin[0] ** 2 + yin[1] ** 2, zin = [yin[0] / p, -yin[1] / p];
            return 4700 * 100 / 101 / Math.hypot(...ze) * Math.hypot(...zin) / Math.hypot(zin[0], zin[1] - 1 / (w * cin));
        };
        const corner = cin => { let lo = 20, hi = 1000; for (let i = 0; i < 60; i++) { const f = (lo + hi) / 2; if (gain(f, cin) < gain(1e5, cin) / Math.SQRT2) lo = f; else hi = f; } return lo; };
        close(corner(10e-6), 70, 2, '12-01 corner'); close(gain(20), 50, 0.5, '12-01 gain at 20 Hz');
        assert(corner(1) < corner(10e-6) && corner(1) > 0.85 * corner(10e-6), '12-01: CE sets most of the corner, Cin adds a little');
        holds('module-12/lesson-01.html', 'that means well above 70 Hz. At 70 Hz the gain is still 3 dB below its full value, mostly because CE is not yet a short. Cin takes away a little more. At 20 Hz the size of the gain is only about 50.');
    }

    // 05-25. Gain at low current. Measured parts lose about three times from peak to 1 µA, not a hundred.
    {
        const file = 'module-05/lesson-25.html', page = render('lessons/' + file), beta = ua => { set(page, { 'lc-ic': ua, 'lc-beta-peak': 200, 'lc-temp': 25 }); change(page, 'lc-ic', ua); return number(text(page, 'lc-beta')); };
        const model = ua => 200 / (1 + (8 / ua) ** 0.38) / (1 + ua / 50000);
        for (const ua of [0.01, 0.1, 1, 10, 100]) close(beta(ua), model(ua), 0.06, '05-25 gain at ' + ua + ' µA');
        const loss = 200 / beta(1); assert(loss > 2.5 && loss < 4, '05-25: a 2N3906 loses about three times at 1 µA, the page says ' + loss.toFixed(1));
        assert.equal(text(page, 'lc-status'), 'OK', '05-25 status at 1 µA');
        close(200 / beta(0.1), 6, 0.35, '05-25 loss at 100 nA'); holds(file, 'about 6× at 100 nA in this model', 'At 1 µA it keeps about a third of its peak β, 62 of 171.', 'stay flat down to 1 µA');
        const src = read(file); assert.equal(src.split('Math.pow(0.008 / icMa, 0.38)').length, 2, '05-25: curve and calculator must share one model'); assert(src.split('gain(').length > 5, '05-25: the model has to be used by the curves, the dot and the calculator'); assert(!src.includes('0.1 / icMa)'), '05-25 still has the old curve');
        assert.match(src, /<input type="text" id="lc-ic" min="0\.01" max="100" value="1">/, '05-25: the current is typed, so a reader can set the values the page names');
    }

    // 11-05. An RMS noise needs an RMS signal.
    {
        const page = render('lessons/module-11/lesson-05.html'), noise = 10e-9 * Math.sqrt(10e3 * Math.PI / 2), out = 'nb-results';
        assert.match(shown(page, out), /Signal \(RMS\)/); assert.match(read('module-11/lesson-05.html'), /<label>Signal \(RMS\): <input/); assert(!/Signal [Aa]mplitude/.test(read('module-11/lesson-05.html')), '11-05 calls an RMS value an amplitude');
        const snr = /SNR (-?[\d.]+) dB/.exec(shown(page, out)); close(+snr[1], 20 * Math.log10(10e-3 / noise), 0.06, '11-05 SNR');
    }

    // Class A, converters, watchdogs, clocks: rows that disagreed with the data sheet of the part they name.
    {
        const row = (file, part) => { const m = new RegExp('<td>' + part + '</td>([\\s\\S]*?)</tr>').exec(read(file).replace(/&nbsp;/g, ' ')); assert(m, file + ' has no row ' + part); return m[1].replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').split('|').map(s => s.trim()).filter(Boolean); };
        const rows = (file, table) => { for (const [part, ...cells] of table) assert.deepEqual(row(file, part).slice(0, cells.length), cells, file + ' ' + part); };
        const gone = (file, ...parts) => { for (const p of parts) assert(!glue(read(file)).includes(glue(p)), file + ' still names ' + p); };
        holds('module-16/lesson-08.html', '25% max efficiency with a directly connected load, 50% with a transformer');
        rows('module-16/lesson-09.html', [['ES9038Q2M', '32-bit', '-120 dB', 'Current, 3.9 mA peak to peak per pin'], ['AK4490', '32-bit', '-112 dB', 'Voltage, 2.0 Vrms between two pins'], ['WM8741', '24-bit', '-100 dB (THD)', 'Voltage, 2.0 Vrms between two pins']]);
        close(0.906 * 3.3 / 774 * 1e3, 3.9, 0.05, '16-09 ES9038Q2M current'); close(2 * 2.8 / (2 * Math.SQRT2), 2, 0.05, '16-09 AK4490 output');
        gone('module-17/lesson-14.html', 'ADC3244', 'AK5397 (24-bit)');
        rows('module-09/lesson-12.html', [['MAX6369', '1 ms to 60 s', 'No', '2.5-5.5 V'], ['ADM6316', '6.3 ms, 102 ms, 1.6 s or 25.6 s', 'No'], ['TPS3813', '0.25 s, 2.5 s or set by a capacitor', 'Yes'], ['STWD100', '3.4 ms, 6.3 ms, 102 ms or 1.6 s', 'No']]);
        gone('module-09/lesson-15.html', 'ICS307', 'CY2308', 'SiT9102', 'PI6C49X0204');
        rows('module-09/lesson-15.html', [['SiT9002', 'MEMS oscillator', '±0.25 to ±2% center, or -0.5 to -4% down'], ['CDCE913', 'Programmable PLL', '±0.25 to ±2% center, or -0.25 to -2% down', '3 outputs']]);
        rows('module-09/lesson-11.html', [['PCF8523', 'Set by the external crystal'], ['MCP7940N', 'Set by the external crystal, can be trimmed'], ['RV-3028', '±1 ppm at 25 °C only'], ['DS1307', 'Set by the external crystal']]);
        assert(!/RV-3028\)|TCXO, nano/.test(read('module-09/lesson-11.html')), '09-11: the RV-3028 has no temperature compensation');
        // 09-11. One column, one kind of figure: every current is the typical one.
        assert(read('module-09/lesson-11.html').includes('<th>Current (VBAT), typical</th>') && read('module-09/lesson-11.html').includes('45 nA to about 0.9 µA in the table below'));
        for (const [part, current] of [['DS3231', '0.84 µA'], ['PCF8523', '150 nA'], ['MCP7940N', '0.9 µA'], ['RV-3028', '45 nA'], ['DS1307', '300 nA']]) assert(new RegExp('<td>' + part + '</td>\\s*<td>[^<]*</td>\\s*<td>' + current + '</td>').test(read('module-09/lesson-11.html')), '09-11 current of the ' + part);
        // Closing edits. Each sentence stays as reviewed, and each number in it is computed again.
        const page = f => read('module-' + f + '.html').replace(/\r\n/g, '\n'), keeps = (f, ...parts) => parts.forEach(p => assert(page(f).includes(p), f + ' lost: ' + p));
        keeps('07/lesson-12', '<h4>Five IGBTs Compared</h4>', '<th>Uses in the data sheet</th>', '<td>Not stated. It has the lowest Vce(sat) of the five</td>', '<td>Solar inverter, uninterruptible power supply (UPS), welder</td>', 'The 400 in SKM400GB125D is its current with the case at 25 °C. Its rated current is 300 A.');
        {
            const volts = [...page('07/lesson-12').matchAll(/<td>([A-Z0-9-]+)<\/td>\s*<td>\d+(?:\s|&nbsp;)V<\/td>\s*<td>\d+(?:\s|&nbsp;)A<\/td>\s*<td>([\d.]+)(?:\s|&nbsp;)V<\/td>/g)].map(m => [m[1], +m[2]]).sort((a, b) => a[1] - b[1]);
            assert.equal(volts.length, 5, '07-12 has five parts'); assert.equal(volts[0][0], 'IRGP4066D', '07-12 lowest voltage'); assert.deepEqual(volts.slice(3).map(v => v[0]), ['SKM400GB125D', 'CM600DU-24NFH'], '07-12 highest voltages'); assert(volts.some(v => v[0] === 'IKW40N120H3' && v[1] === 2.05));
        }
        // 06-25 sel5: the cold value, 10 + 1.5, 10 × 1.5 and 10 ÷ 1.5.
        assert(new RegExp("id: 'sel5'[\\s\\S]*?options: \\[\\s*" + [10, 10 + 1.5, 10 * 1.5, +(10 / 1.5).toFixed(1)].map(v => "'" + v + " mΩ'").join(',\\s*') + "\\s*\\],\\s*correct: 2,").test(page('06/lesson-25')), '06-25 sel5 options');
        keeps('10/lesson-11', "question: 'Which reference designator prefix do most schematics use for integrated circuits?'");
        keeps('02/lesson-06', '<p>The output of a log amplifier shifts with temperature. For two matched transistors, <a href="#module-8/lesson-4">Lesson 8-4</a> finds 59.2 mV per decade at 25 °C and 71.1 mV at 85 °C.');
        for (const [celsius, want] of [[25, 59.2], [85, 71.1]]) assert(Math.abs(1.380649e-23 * (celsius + 273.15) / 1.602177e-19 * Math.LN10 * 1e3 - want) < 0.05, '02-06 millivolts per decade at ' + celsius);
        keeps('07/lesson-10', 'calculates a cascode. The input capacitance falls from 742 pF to 18 pF, and the output resistance rises from 80 kΩ to 11.5 MΩ. The price is about 300 mV of output swing.'); keeps('05/lesson-10', '300 mV of output swing');
        keeps('02/lesson-05', '<p><a href="#module-8/lesson-7">Lesson 8-7</a> adds a second diode that keeps the op-amp out of deep saturation between peaks. It also checks whether the charging current can follow the signal.</p>');
        keeps('02/lesson-12', "{ text: 'The lock time', correct: false }", "{ text: 'The power consumption', correct: false }", "{ text: 'The output frequency range', correct: false }");
        keeps('02/lesson-08', 'compares two errors of the hold mode. With a hold capacitor of 100 pF, a charge of 0.1 pC from the switch makes a step of 1 mV. A leakage of 10 pA loses only 2 µV in 20 µs.'); assert(Math.abs(0.1e-12 / 100e-12 * 1e3 - 1) < 1e-9 && Math.abs(10e-12 * 20e-6 / 100e-12 * 1e6 - 2) < 1e-9, '02-08 step and droop');
        keeps('06/lesson-21', '<p>The figure below uses a round 0.5%/°C, which is 0.005 per °C. Then Rds at 125&nbsp;°C is 1.5 × Rds(25&nbsp;°C). With 0.011 per °C it is 2.1 × Rds(25&nbsp;°C).</p>'); assert(Math.abs(1 + 0.005 * 100 - 1.5) < 1e-9 && Math.abs(1 + 0.011 * 100 - 2.1) < 1e-9, '06-21 hot resistance');
        keeps('16/lesson-09', '<td>2.8 V peak to peak on each pin. No I/V stage needed</td>'); assert(Math.abs(2 * 2.8 / (2 * Math.SQRT2) - 2) < 0.03, '16-09: 2.8 V on each of two pins is 2.0 V RMS between them');
        keeps('10/lesson-09', '<td>Strips of adhesive copper foil serve as traces. Easy to modify</td>', 'a capacitor of about 2 to 5 pF. At 10 MHz, 5 pF has a reactance of only 3.2 kΩ. The long contacts and jumper wires add inductance.'); assert(Math.abs(1 / (2 * Math.PI * 10e6 * 5e-12) / 1e3 - 3.2) < 0.05, '10-09 reactance');
        keeps('09/lesson-11', '<td>Small memory (SRAM) kept alive by the battery. It also records when the power failed</td>'); assert(!page('09/lesson-11').includes('Use temperature-compensated crystal if environment varies'), '09-11 says the same thing twice');
        keeps('06/lesson-14', '<td>Active Miller clamp (a switch in the driver that holds the gate low), lower Rg_off,'); keeps('09/lesson-15', '<td>Boards that need up to three clocks from one chip</td>');
        // The pages have light text on a dark ground, so a light fill hides it. Only two bars without text in their light part have one.
        {
            const bright = hex => { const h = hex.length === 4 ? [...hex.slice(1)].map(c => c + c).join('') : hex.slice(1); return [0, 2, 4].reduce((sum, i, k) => sum + [0.2126, 0.7152, 0.0722][k] * (parseInt(h.slice(i, i + 2), 16) / 255) ** 2.2, 0); };
            const light = (text, name) => [...text.matchAll(/style=["']([^"']*background(?:-color)?:\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b[^"']*)/g)].filter(m => bright(m[2]) > 0.5).map(m => name + ' ' + m[2]);
            assert.deepEqual(light('<tr style="font-weight:bold; background:#e8f6e8;">', 'self-test'), ['self-test #e8f6e8']);
            const found = fs.readdirSync(path.join(ROOT, 'lessons')).filter(d => /^module-\d+$/.test(d)).flatMap(d => fs.readdirSync(path.join(ROOT, 'lessons', d)).filter(f => f.endsWith('.html')).flatMap(f => light(read(d + '/' + f), d + '/' + f)));
            assert.deepEqual(found.sort(), ['module-07/lesson-14.html #eee', 'module-16/lesson-13.html #ddd'], 'a light fill hides the light text');
        }
        // 06-19 and 06-22 say the same about GaN devices in parallel.
        assert(/<td>Paralleling GaN HEMTs without a symmetrical layout<\/td>\s*<td>Poor current sharing<\/td>\s*<td>Give each device the same small loop inductance, or use a single larger device or separate phases<\/td>/.test(read('module-06/lesson-19.html')), '06-19 GaN in parallel');
        assert(read('module-06/lesson-22.html').includes('Each device needs the same small loop inductance'), '06-22 GaN in parallel');
        // 07-12. The page names a fast type with a low voltage, so it may not say that speed always costs voltage.
        assert(/have the highest Vce\(sat\)\. Fast switching does not always cost that much\. The IKW40N120H3 is also a high-speed type, at 2\.05(?:\s|&nbsp;)?V\./.test(read('module-07/lesson-12.html')) && read('module-07/lesson-12.html').includes('about 2&nbsp;V in many types, 3&nbsp;V to 5&nbsp;V in some fast ones'), '07-12 speed and saturation voltage');
        assert(read('module-05/lesson-25.html').includes('From 1 µA to 1 mA it stays within 10% of measured values of a 2N3906, which loses gain early') && read('module-05/lesson-25.html').includes('Some parts lose gain below 1 mA, others stay flat down to 1 µA'), '05-25 range of the measured curve');
        // 11-08. The tap rule, tried with a plain least-squares fit of the whole Butterworth curve.
        const firWorst = (order, ratio, taps, edge = ratio / 2) => {
            const half = taps % 2 ? 0 : 0.5, n = Math.ceil(taps / 2), grid = Math.max(600, taps * 8), A = Array.from({ length: n }, () => new Array(n + 1).fill(0)), mag = x => 1 / Math.sqrt(1 + x ** (2 * order));
            for (let g = 0; g <= grid; g++) { const x = g / grid * edge, row = Array.from({ length: n }, (_, k) => Math.cos((k + half) * 2 * Math.PI * x / ratio)); for (let i = 0; i < n; i++) { for (let j = 0; j < n; j++) A[i][j] += row[i] * row[j]; A[i][n] += row[i] * mag(x); } }
            for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[p][i])) p = r; [A[i], A[p]] = [A[p], A[i]]; for (let r = 0; r < n; r++) if (r !== i) { const k = A[r][i] / A[i][i]; for (let c = i; c <= n; c++) A[r][c] -= k * A[i][c]; } }
            let top = 0; for (let g = 0; g <= 100; g++) { const x = g / 100; top = Math.max(top, Math.abs(20 * Math.log10(Math.abs(A.reduce((s, r, k) => s + r[n] / r[k] * Math.cos((k + half) * 2 * Math.PI * x / ratio), 0)) / mag(x)))); } return top;
        };
        for (const ratio of [5, 10, 20]) for (let order = 2; order <= 8; order++) assert(firWorst(order, ratio, Math.round(0.7 * order * ratio)) < 0.3, '11-08 tap rule at order ' + order + ', fs/fc ' + ratio);
        assert(firWorst(4, 10, 5, 1) < 0.3 && firWorst(4, 10, 14) > 0.3, '11-08: fewer taps are enough only when the rest of the curve is free');
        assert(!/better TCR/.test(read('module-11/lesson-06.html')), '11-06: a larger part has no better TCR by itself');
        // Order by voltage drop: the modules for fast switching come last.
        rows('module-07/lesson-12.html', [['IRGP4066D', '600 V', '75 A', '1.7 V'], ['FGH60N60SMD', '600 V', '60 A', '1.9 V'], ['IKW40N120H3', '1200 V', '40 A', '2.05 V'], ['SKM400GB125D', '1200 V', '300 A', '3.3 V'], ['CM600DU-24NFH', '1200 V', '600 A', '5.0 V']]);
        gone('module-07/lesson-12.html', 'Max freq', 'Traction');
        const igbt = render('lessons/module-07/lesson-12.html');
        assert.match(shown(igbt, 'igbt-results'), /Frequency where switching loss equals conduction loss 21\.88 kHz/); near(2.1 * 60 * 0.5 / 2.88e-3, 21875, '07-12 equal losses');
        const size = render('lessons/module-11/lesson-06.html'); set(size, { 'sz-pkg1': '0603', 'sz-pkg2': '0603' }); size.context.calculateSizeTrade(); assert(!/Going/.test(shown(size, 'sz-results')), '11-06: the same size is neither larger nor smaller');
    }

    // More rows checked against the data sheet or document they rest on, and claims that had no source.
    {
        const has = (file, ...parts) => { const t = read(file).replace(/\r\n/g, '\n'); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        const gone = (file, ...parts) => { const t = glue(read(file)); for (const p of parts) assert(!t.includes(glue(p)), file + ' still says: ' + p); };
        const cells = (file, first) => { const m = [...read(file).replace(/&nbsp;/g, ' ').matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, '').trim())).find(r => r[0] === first); assert(m, file + ' has no row ' + first); return m.slice(1); };

        // 05-38. The first case needs 20 V and 400 mA. The bias multiplier spans two junctions. A pair adds its noise.
        const cases = 'module-05/lesson-38.html';
        holds(cases, 'The BFR92A reaches 5 GHz but stops at 15 V and 25 mA.', 'The 2N5109 reaches 1.2 GHz and stops at 20 V and 400 mA, which leaves no margin here.', 'Check the voltage and current limits too.', 'amplifier noise below 1.5&nbsp;nV');
        assert.match(cells(cases, 'Bias (VBE multiplier)')[0], /2 &times; 0\.65 V = 1\.3 V/); assert.equal(cells(cases, 'Bias (VBE multiplier)')[1], 'R1/R2 = 1, then trim for the idle current'); close(0.65 * (1 + 1), 1.3, 1e-9, '05-38 bias');
        has(cases, 'Two transistors add their noise: 0.85 &times; &radic;2 = 1.2&nbsp;nV/&radic;Hz', '600&nbsp;&Omega; microphone: 3.2&nbsp;nV/&radic;Hz', 'SSM2212 matched pair', '0.85&nbsp;nV/&radic;Hz per transistor @ 1&nbsp;mA', 'LM4140A, 1.024 V. Its initial error is up to 0.1%, so trim the output current. TI does not recommend this part for new designs', '<td>3&nbsp;ppm/&deg;C</td>', 'A 0.1% part would use up the whole limit', 'with about 0.9 V across the Darlington', '</sub>, load shorted</div>');
        close(0.85 * Math.SQRT2, 1.2, 0.005, '05-38 pair noise'); assert(1.2 < 1.5); close(Math.sqrt(4 * 1.38e-23 * 300 * 600) * 1e9, 3.2, 0.06, '05-38 source noise');

        // 19-01. Output and input limits of one interface belong to one supply voltage.
        const levels = 'module-19/lesson-01.html', [vdd, voh, vih, vil, vol] = cells(levels, '1.8 V LVCMOS (JESD8-7)').map(number);
        close(voh, vdd - 0.45, 1e-9, '19-01 VOH'); close(vih, 0.65 * vdd, 1e-9, '19-01 VIH'); close(vil, 0.35 * vdd, 1e-9, '19-01 VIL'); close(vol, 0.45, 1e-9, '19-01 VOL');
        holds(levels, 'The high margin is ' + voh.toFixed(2) + ' − ' + vih.toFixed(2) + ' = ' + (voh - vih).toFixed(2) + ' V. The low margin is ' + vil.toFixed(2) + ' − ' + vol.toFixed(2) + ' = ' + (vil - vol).toFixed(2) + ' V.'); has(levels, '"≥ ' + voh.toFixed(2) + ' V"');

        // Parts that did not do what the table said.
        gone('module-02/lesson-10.html', 'ADM1184', 'with window detection', 'window comparator with hysteresis'); assert.equal(cells('module-02/lesson-10.html', 'MAX6381-MAX6390')[1], 'Reset IC. It detects only a supply that is too low');
        assert.equal(cells('module-02/lesson-10.html', 'LTC1042')[1], 'Dedicated window comparator. It checks the input at intervals, not all the time'); assert.equal(cells('module-02/lesson-10.html', 'ADM1185')[1], 'Watches four supplies and starts them in order');
        gone('module-02/lesson-14.html', 'MAX6816', 'LTC6244'); assert(!/\$\d/.test(read('module-02/lesson-14.html')), '02-14 prints prices without a date or a source'); has('module-02/lesson-14.html', 'LTC5507, for RF only (100 kHz to 1 GHz)', 'AD633, AD835, AD834 (500&nbsp;MHz)', 'two voltages set the center and the width', 'Discrete for audio. The capacitor sets the hold time'); gone('module-02/lesson-14.html', 'Simple and Specialized Options');
        assert.deepEqual(cells('module-10/lesson-05.html', 'Examples'), ['UNI-T UT33D+', 'UNI-T UT61E, Fluke 87V, Keysight U1282A', 'Keysight DM34461A']);
        assert.deepEqual(cells('module-10/lesson-05.html', 'Input Impedance, DC volts'), ['10 MΩ', '10 MΩ', '10 MΩ. Up to the 10 V range you can select >10 GΩ']); assert.deepEqual(cells('module-10/lesson-05.html', 'Resolution'), ['3½ digits. The display counts up to 1,999', 'The display counts up to about 20,000 to 60,000', '6½ digits. The display counts past 1,000,000']); assert.equal(cells('module-10/lesson-05.html', 'DC Accuracy (of reading)')[2], '±0.004%');
        gone('module-02/lesson-05.html', 'VU Meter', 'soft-knee'); assert.equal(cells('module-02/lesson-05.html', 'Audio level meter (peak program meter)')[1], 'Rises in 4 to 10 ms, then takes more than 1.5 s to fall by 20 dB');
        assert.equal(cells('module-10/lesson-04.html', 'Portable/USB')[0], '17-88 W, set by the supply voltage'); gone('module-10/lesson-04.html', 'medical (exempt)'); has('module-10/lesson-04.html', 'Military and space equipment, where the European lead ban (RoHS) does not apply');
        // Extra gate-to-drain capacitance raises the unwanted current Cgd × dV/dt.
        gone('module-06/lesson-14.html', 'Cgd snubber'); assert.match(cells('module-06/lesson-14.html', 'Miller turn-on').join(' '), /small capacitor from gate to source, negative off voltage/);
        gone('module-10/lesson-09.html', '25nH', 'DC - 500MHz', 'DC - 1GHz', 'DC - 100MHz', 'Frequency Range'); has('module-10/lesson-09.html', 'about 2 to 5 pF');
        gone('module-06/lesson-21.html', '0.4-0.5%/°C', 'INA180, INA293'); assert.deepEqual(cells('module-06/lesson-21.html', 'High-Side Sense Amp').slice(0, 2), ['INA180 (common-mode voltage to 26 V), INA293 (to 110 V)', 'Measure one current direction. The INA181 measures both']);
        holds('module-06/lesson-21.html', 'about 0.6%/°C for a 30 V MOSFET, 0.7%/°C for a 100 V MOSFET and 1.1%/°C for a 600 V MOSFET', 'Rds at 125&nbsp;°C is 1.5 × Rds(25&nbsp;°C). With 0.011 per °C it is 2.1 × Rds(25&nbsp;°C).'); close(1 + 0.011 * 100, 2.1, 1e-9, '06-21'); close(1 + 0.005 * 100, 1.5, 1e-9, '06-21');
        gone('module-05/lesson-17.html', '10kHz for BJTs', 'fc < 100Hz'); holds('module-05/lesson-17.html', 'fc about 200&nbsp;Hz to 2&nbsp;kHz at 1&nbsp;mA, lower at small currents', 'fc about 25&nbsp;Hz for the low-noise SSM2212'); close(10 * ((1.6 / 0.85) ** 2 - 1), 25, 0.5, '05-17 corner of the voltage noise');
        gone('module-06/lesson-22.html', 'Avoid parallel GaN', 'Typical Rds(on)', 'Typical device parameters'); has('module-06/lesson-22.html', 'Each device needs the same small loop inductance', 'Example Rds(on)', 'Switching Energy (example)', 'The switching energy does not follow the voltage or the current that you enter.', 'Example values, not from one named part');
        // 06-25 sel5. The reading of the curve is in the question, so exactly one option follows from it.
        assert.match(question('module-06/lesson-25.html', 'sel5'), /10(?:\s|&nbsp;)?mΩ at Tj=25(?:\s|&nbsp;)?°C[^']*curve reads 1\.5 at Tj=100(?:\s|&nbsp;)?°C/); has('module-06/lesson-25.html', '10 mΩ × 1.5 = 15 mΩ'); gone('module-06/lesson-25.html', '0.4-0.5%/°C');
        gone('module-10/lesson-11.html', 'IEEE/ANSI'); has('module-10/lesson-11.html', 'Some companies use "IC", so follow the list of your own company.', '<td>S or SW</td>');

        // Wording of this round that a calculation does not reach.
        has('module-09/lesson-13.html', "mode === 'center' ? 'Counts in each direction' : 'Counts per period'");
        has('module-16/lesson-09.html', 'One RC removes too little of the first image.', 'raises the sample rate inside the chip with a digital filter', 'The THD figure is for the DAC with an I/V stage behind it'); gone('module-16/lesson-09.html', 'image rejection requirements are relaxed');
        has('module-11/lesson-14.html', "Junction temperature (' + temp"); gone('module-11/lesson-14.html', 'Operating temp');
        has('module-02/lesson-10.html', 'Hysteresis, total (V)', "path(vlo - half, vhi - half, 'rgba(52, 211, 153, 0.9)', []);", "if (half > 0) path(vlo + half, vhi + half, 'rgba(251, 191, 36, 0.95)', [9, 7]);", "'Solid: input falling'", "'Dashed: input rising'", 'const markerOut = high ? 1 : 0;', 'let aboveLo = null, belowHi = null;');
        has('module-06/lesson-15.html', 'Switching Frequency (kHz)', 'Body Diode Drop (V)', 'The second comes just before the high side turns on again.');
        has('module-02/lesson-06.html', 'Set k for 25 °C.', 'The drift of the saturation current is left out.', 'Scale Factor k at 25 °C (V/decade)', 'plotResponse(vref, kT);', 'function plotResponse(vref, k) {');
        has('module-11/lesson-08.html', 'One coefficient per tap. The comparison above takes 0.7 × order × fs/fc taps'); assert.match(read('module-12/lesson-04.html'), /expected: 597,/);
        has('module-02/lesson-13.html', 'The mixer also gives the sum, 20.7 MHz.', 'intermediate-frequency (IF) signal with a 10 MHz local oscillator (LO)'); has('module-05/lesson-33.html', 'Aim for 10 dB or more where the phase shift reaches 180&deg;');
        has('module-02/lesson-12.html', "{ text: 'The suppression of reference spurs', correct: true }", 'passes less noise and weaker spurs (unwanted lines) from the reference and the phase detector'); has('module-10/lesson-10.html', 'A missing or unsuitable capacitor, or regulator oscillation');
        has('module-11/lesson-06.html', 'In this example series: less power, more current noise</li>', 'In this example series: more power, less current noise</li>', 'Real series differ, so read the TCR in the data sheet.'); gone('module-11/lesson-06.html', 'tighter TCR', 'wider TCR', 'The size does not set the TCR'); has('module-07/lesson-12.html', 'Eon at the test point:', 'Eoff at the test point:', 'id="igbt-vtest" value="400"', 'id="igbt-itest" value="60"');
    }

    // Wording after the anti-slop audit. A page may not contradict its own correction.
    {
        const has = (file, ...parts) => { const t = read(file); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        const gone = (file, ...parts) => { const t = glue(read(file)); for (const p of parts) assert(!t.includes(glue(p)), file + ' still says: ' + p); };
        // A Hall sensor still has the resistance of its conductor.
        has('module-06/lesson-21.html', 'Galvanic isolation, low loss (conductor resistance only)', 'Low (conductor resistance)'); gone('module-06/lesson-21.html', 'no insertion loss');
        has('module-07/lesson-09.html', '<td>Low (conductor resistance)</td>', 'gives isolation and needs no sense resistor?'); gone('module-07/lesson-09.html', 'isolation without power loss');
        has('module-11/lesson-08.html', 'No drift. The number of bits sets the accuracy', 'Set by the number of bits that store it', 'Take a slow signal, one far below the cutoff. The copy delays it by almost the same time as the analog filter', 'With a cutoff closer to half the sample rate, the copy has a shorter delay than the analog filter.',  'Each stored input with its coefficient is one tap.', 'The converters and the processor add their own delay', 'const firTaps = Math.max(2, Math.round(0.7 * order * fs / fc));'); gone('module-11/lesson-08.html', 'exact coefficients');
        has('module-02/lesson-11.html', 'R2 goes from that input to a middle voltage, often ground.', 'as far above this middle voltage as the low output is below it.');
        has('module-02/lesson-10.html', 'With 0.1 V of hysteresis, a rising input switches 0.05 V above the threshold. A falling input switches 0.05 V below it.', 'Window Comparator and Supply Supervisor ICs');
        has('module-02/lesson-06.html', 'the output goes more negative as the input rises', 'the k is a different number, the Boltzmann constant'); has('module-02/lesson-12.html', 'at which the noise of the reference and phase detector equals the noise of the VCO.', "'The lock time', correct: false");
        has('module-07/lesson-08.html', 'that time is 0.8473 × R × C. The 7.5 kΩ found for the starting values is too large for that.'); assert(7.5e3 > 300e-9 / (Math.log(7 / 3) * 50e-12), '07-08 I2C limit'); close(Math.log(7 / 3), 0.8473, 5e-5, '07-08 factor');
        has('module-07/lesson-10.html', 'The voltage across Q2 cannot fall below the VBE of Q2 plus the saturation voltage of Q1'); has('module-05/lesson-33.html', 'each harmonic falls by (1+A&beta;). Take A&beta; at the frequency of that harmonic', 'Aim for 60&deg; and do not go below 45&deg;.');
        has('module-05/lesson-38.html', 'Darlington: base current error about 0.01%', 'Design precision current source using op-amp + Darlington'); has('module-06/lesson-15.html', 'This time starts and ends with a dead time, in which the body diode conducts. In between, the channel does.');
         has('module-28/lesson-03.html', 'just short of the usual 18 dB.'); gone('module-12/lesson-01.html', '63 Hz'); gone('module-11/lesson-14.html', 'Ensure adequate heatsinking');
        // The links say what the target adds. Their numbers must still stand in the target.
        for (const [from, said, to, there] of [
            ['module-02/lesson-06', '59.2 mV per decade at 25 °C and 71.1 mV at 85 °C', 'module-08/lesson-04', ['59.16 mV', '71.1 mV']],
            ['module-02/lesson-08', 'a charge of 0.1 pC from the switch makes a step of 1 mV. A leakage of 10 pA loses only 2 µV in 20 µs.', 'module-08/lesson-05', ['0.1 pC produces a 1 mV step', 'At 10 pA, 100 pF and 20 µs', '2 µV']],
            ['module-07/lesson-05', '11 mV across each 0.22 Ω emitter resistor, so 50 mA', 'module-28/lesson-05', ['11\\,\\mathrm{mV}', '0.22\\,\\Omega', '50\\,\\mathrm{mA}']],
            ['module-07/lesson-10', 'from 742 pF to 18 pF, and the output resistance rises from 80 kΩ to 11.5 MΩ', 'module-05/lesson-10', ['18\\,\\mathrm{pF}', '742\\,\\mathrm{pF}', '11.5\\,\\mathrm{M}\\Omega', '80\\,\\mathrm{k}\\Omega']],
            ['module-11/lesson-10', '25% for class A and 78.5% for class B', 'module-28/lesson-02', ['25\\%', '78.5\\%']],
        ]) { has(from + '.html', said); has(to + '.html', ...there); }
    }

    // Answers, signs and numbers that the older checks did not tie to a calculation.
    {
        near(typed('module-02/lesson-13.html', 'M3L13-2'), (10.7e6 - 10e6) / 1e3, '02-13 difference in kHz');
        asks('module-02/lesson-13.html', 'M3L13-2', '10.7 MHz - 10 MHz = 0.7 MHz = 700 kHz.');
        assert.equal(typed('module-02/lesson-06.html', 'M3L6-1'), Math.log10(0.1), '02-06 answer in V');
        const has = (file, ...parts) => { const t = read(file).replace(/\r\n/g, '\n'); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        has('module-02/lesson-06.html', 'V<sub>ref</sub> × 10<sup>(V<sub>in</sub>/k)</sup>', 'recreates the original signal. The sign depends on the two circuits.', 'k can be negative.');
        close(50 * 100e-12 * 12 * Math.LN2 * 1e9, 41.6, 0.05, '02-08 acquisition'); close(10e-9 / 100e-12, 100, 1e-9, '02-08 droop');
        has('module-02/lesson-08.html', '5 ns × 12 × 0.693 = 41.6 ns', '10 nA / 100 pF = 100 V/s. That is 0.1 mV in each µs.');
        close(300e-9 / (Math.log(7 / 3) * 50e-12) / 1e3, 7.08, 0.005, '07-08 limit'); has('module-07/lesson-08.html', '300 ns / (0.8473 × 50 pF) = 7.08 kΩ. A 6.8 kΩ resistor fits.');
        const shifter = render('lessons/module-07/lesson-08.html'), rows = shown(shifter, 'ls-results');
        const std = +/Standard value \(E24\) ([\d.]+) ?kΩ/.exec(rows)[1] * 1e3, vh = shifter.context.AD.num('ls-vh'), vl = shifter.context.AD.num('ls-vl');
        near(+/Power per side ([\d.]+) ?mW/.exec(rows)[1] / 1e3, Math.max(vh, vl) ** 2 / std / 2, '07-08 power in the standard value');
        // 02-10: the solid curve is the falling input, which switches half the hysteresis lower.
        has('module-02/lesson-10.html', "path(vlo - half, vhi - half, 'rgba(52, 211, 153, 0.9)', []);", "path(vlo + half, vhi + half, 'rgba(251, 191, 36, 0.95)', [9, 7]);", "'Solid: input falling'", "'Dashed: input rising'");
        assert.equal(read('module-05/lesson-18.html').split(/-2\.1(?:e-3)?[ ;*]/).length > 4, true); has('module-05/lesson-18.html', 'const tempcoMv = -2.1;', 'const dvbe = -2.1e-3 * dt;', "'VBE, falls by 2.1 mV per °C'");
        has('module-05/lesson-38.html', '0.01% part, or trimmed. A 0.1% part would use up the whole limit');
        has('module-06/lesson-14.html', '(V<sub>drv</sub> − V<sub>plateau</sub>)/Rg for turn-on and V<sub>plateau</sub>/Rg for turn-off to 0 V. A negative off voltage makes the turn-off current larger.');
        // 06-15: the dead times cannot take more than the duty cycle.
        const rect = render('lessons/module-06/lesson-15.html'); set(rect, { 'sr-duty': 5, 'sr-dt': 1000 }); change(rect, 'sr-fsw', 500);
        close(number(text(rect, 'sr-psync')), 0.9 * 10 * 0.05, 0.006, '06-15 the diode conducts for the whole duty cycle at most');
        has('module-10/lesson-10.html', '<td>< 10&nbsp;mVpp typical</td>'); assert(!/< ?100(?:\s|&nbsp;)?mVpp/.test(words('module-10/lesson-10.html')), '10-10: the table asks for less than 10 mVpp');
    }

    // The new wording of these pages, sentence by sentence, so that an old sentence cannot come back unseen.
    for (const [file, ...parts] of [
            ['module-02/lesson-10.html', 'Hysteresis splits each threshold into two levels.', '        ctx.fillText(\'Red: VLO left, VHI right\', 400, 20);\n'],
            ['module-02/lesson-12.html', '<p><a href="#module-8/lesson-1">Lesson 8-1</a> checks whether the VCO can reach the wanted frequency at all, and shows the mean voltage of an XOR phase detector for each phase.</p>', 'The total noise is lowest when the bandwidth lies near the offset at which'],
            ['module-05/lesson-18.html', 'Many circuits have to work from −40 °C to +85 °C or beyond.'],
            ['module-05/lesson-33.html', '<p><a href="#module-3/lesson-2">Lesson 3-2</a> shows how to tell the topology of a circuit from its connections, and works out the impedances of a non-inverting amplifier.</p>'],
            ['module-05/lesson-38.html', '<p><a href="#module-5/lesson-36">Lesson 5-36</a> chooses a transistor from its datasheet step by step.</p>'],
            ['module-06/lesson-14.html', 'Switch-mode power supplies and motor drives need such drivers.', '<p><a href="#module-7/lesson-7">Lesson 7-7</a> sizes the bootstrap capacitor from the gate charge, the leakage, the driver current and the allowed droop.</p>', 'This current is (V<sub>drv</sub> − V<sub>plateau</sub>)/Rg for turn-on'],
            ['module-06/lesson-15.html', 'It matters in synchronous rectification, where MOSFETs replace Schottky diodes for higher efficiency in power converters.'],
            ['module-07/lesson-08.html', '<p><a href="#module-19/lesson-11">Lesson 19-11</a> compares six ways to drive a higher voltage from a lower one and designs one of them.</p>', 'BSS138: Vds = 50 V'],
            ['module-07/lesson-09.html', '<p><a href="#module-14/lesson-9">Lesson 14-9</a> gives the equation of the foldback curve and the average power in hiccup mode.</p>'],
            ['module-09/lesson-06.html', '<p><a href="#module-8/lesson-1">Lesson 8-1</a> shows how the time constant of the filter sets the damping, and why a control voltage within range does not yet guarantee lock.</p>'],
            ['module-10/lesson-08.html', '<p><a href="#module-22/lesson-1">Lesson 22-1</a> starts Module 22, which covers shielding, layout, chokes, surge protection and emissions.</p>'],
            ['module-11/lesson-06.html', '<p><a href="#module-10/lesson-2">Lesson 10-2</a> plots how much capacitance a ceramic capacitor keeps under DC voltage, and how much power a resistor may take when it is hot.</p>'],
            ['module-10/lesson-10.html', '<p><a href="#module-24/lesson-10">Lesson 24-10</a> gives a method with a test plan and a debug log.</p>'],
            ['module-11/lesson-08.html', '5 coefficients for each second-order section', 'The FIR column holds for symmetric coefficients. An FIR filter needs more taps when the cutoff is low compared with the sample rate.', 'The calculator takes 0.7 × order × fs/fc taps, which is a rough rule. With that many taps, a plain least-squares fit of the whole curve stays within 0.3 dB of the Butterworth curve up to the cutoff. This holds for orders 2 to 8 and a sample rate of at least 5 times the cutoff. A filter that only has to match up to the cutoff needs far fewer taps.'],
            ['module-11/lesson-13.html', '<p>This page sizes a heatsink for steady heat. <a href="#module-25/lesson-20">Lesson 25-20</a> adds short heat pulses and finds the loss of a converter from its efficiency.</p>'],
            ['module-16/lesson-08.html', '<p><a href="#module-28/lesson-5">Lesson 28-5</a> designs a whole 50 W amplifier for 8 Ω, from the ±35 V rails and the heatsink to the bias and the protection circuit.</p>'],
            ['module-16/lesson-09.html', '<p><a href="#module-17/lesson-12">Lesson 17-12</a> works out the resistor and the capacitor of the current-to-voltage stage.</p>'],
            ['module-02/lesson-06.html', 'kT.toPrecision(3) + \' V/decade\''],
        ]) { const t = read(file).replace(/\r\n/g, '\n'); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); }

    // Older pages whose topic has a fuller lesson. Each names it under its title.
    {
        const fuller = {
            'module-02/lesson-05': 'module-08/lesson-07', 'module-02/lesson-06': 'module-08/lesson-04', 'module-02/lesson-08': 'module-08/lesson-05',
            'module-02/lesson-12': 'module-08/lesson-01', 'module-05/lesson-33': 'module-03/lesson-02', 'module-05/lesson-38': 'module-05/lesson-36',
            'module-06/lesson-14': 'module-07/lesson-07', 'module-07/lesson-05': 'module-28/lesson-05', 'module-07/lesson-08': 'module-19/lesson-11',
            'module-07/lesson-09': 'module-14/lesson-09', 'module-07/lesson-10': 'module-05/lesson-10', 'module-09/lesson-06': 'module-08/lesson-01',
            'module-10/lesson-08': 'module-22/lesson-01', 'module-10/lesson-10': 'module-24/lesson-10', 'module-11/lesson-06': 'module-10/lesson-02',
            'module-11/lesson-10': 'module-28/lesson-02', 'module-11/lesson-13': 'module-25/lesson-20', 'module-16/lesson-08': 'module-28/lesson-05',
            'module-16/lesson-09': 'module-17/lesson-12',
        };
        assert.equal(Object.keys(fuller).length, 19);
        for (const [from, to] of Object.entries(fuller)) {
            const top = read(from + '.html').split('</h2>')[1].split('</div>')[0].split('<div')[0];
            assert(top.includes('href="#' + to.replace(/-0/g, '-') + '"'), from + ' does not link ' + to + ' under its title');
            assert(fs.existsSync(path.join(ROOT, 'lessons', to + '.html')));
        }
    }

    // Data converters, 17-05 to 17-10.
    // The text of a page with a space where a tag stood, so that table cells stay apart.
    const spaced = file => read(file).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const m17 = l => 'module-17/lesson-' + l + '.html', enobOf = db => (db - 1.76) / 6.02, idealSnr = n => 6.02 * n + 1.76;
    const settle = (n, extra = 1) => (n + extra) * Math.LN2;
    const says = (l, value, digits, before, after) => holds(m17(l), before + value.toFixed(digits) + after);

    // The five converter lessons that the others lean on. Sliders act through their listeners.
    const slide = (page, values) => { set(page, values); for (const id of Object.keys(values)) page.document.getElementById(id)._listeners.get('input').forEach(fn => fn()); };
    {
        const page = render('lessons/module-17/lesson-02.html');
        for (const bits of [4, 8, 12, 16]) for (const loss of [0, 3, 12.5]) {
            slide(page, { 'adc-bits': bits, 'adc-loss': loss });
            assert.equal(shown(page, 'adc-enob') || page.document.getElementById('adc-enob').textContent, enobOf(idealSnr(bits) - loss).toFixed(1) + ' bits', '17-02 effective bits ' + [bits, loss]);
        }
        holds(m17('02'), 'Faster sampling alone does not add resolution.', 'Each factor of 4 in sample rate then adds one bit.', 'ENOB = (SINAD − 1.76) / 6.02, so every 6 dB of loss costs one bit.');
        near(10 * Math.log10(4) / 6.02, 1, '17-02 averaging four samples');
        assert.doesNotMatch(read(m17('02')), /bits - 0\.5|10-1000 SPS/);
        // Codes, steps and the rounding error. 17-05, 17-08 and 17-10 send the reader here for them.
        holds(m17('02'), 'divides the range from 0 V to Vref into 2N equal steps. One step is called one LSB.', 'The code counts the whole steps in the input. It is Vin / Vref × 2N without the fraction. For 12 bits and a reference of 3.3 V one step is 0.81 mV.', 'the input can lie up to half a step away from the middle of its step. This error acts like noise of LSB/√12 RMS.');
        close(3300 / 4096, 0.81, 0.005, '17-02 one step');
        holds(m17('02'), 'The ideal value is for a sine that fills the whole range. A sine of half that size has 6 dB less.');
        const sineSnr = share => { let p = 0, e = 0; const n = 50021; for (let i = 0; i < n; i++) { const v = share * 2048 * Math.sin(2 * Math.PI * 1009 * i / n), q = Math.floor(v) + 0.5; p += v * v; e += (q - v) ** 2; } return 10 * Math.log10(p / e); };
        close(sineSnr(1), idealSnr(12), 0.2, '17-02 full sine'); close(sineSnr(1) - sineSnr(0.5), 6, 0.3, '17-02 half a sine');
    }
    {
        const page = render('lessons/module-17/lesson-03.html'), get = id => page.document.getElementById(id).textContent;
        const amount = s => { const [, n, p] = /^([\d.]+)\s?([pnµumkM]?)/.exec(s); return n * { p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6 }[p]; };
        for (const [tconv, leak] of [[1, 1], [0.1, 50], [10, 1000]]) {
            slide(page, { 'sh-ron': 100, 'sh-chold': 100, 'sh-bits': 12, 'sh-tconv': tconv, 'sh-leak': leak });
            near(amount(get('sh-fsmax')), 1 / (1e-8 * settle(12) + tconv * 1e-6), '17-03 highest rate ' + tconv);
            near(amount(get('sh-droop')), leak * 1e-12 / 1e-10, '17-03 droop ' + leak);
        }
        holds(m17('03'), 'That takes 6.2 time constants for 8 bits, 9.0 for 12 bits and 11.8 for 16 bits.', 'below 77 ps keeps the error under 1 LSB at the steepest point');
        assert.deepEqual([8, 12, 16].map(n => settle(n).toFixed(1)), ['6.2', '9.0', '11.8']);
        assert(77e-12 < 1 / (Math.PI * 1e6 * 4096) && 78e-12 > 1 / (Math.PI * 1e6 * 4096), '17-03 jitter for one step');
        holds(m17('03'), 'These 77 ps are a peak value. Data sheets give jitter in RMS, and there 12 ps already cost 0.1 bit.', 'need a timing error below 0.77 ps');
        close(Math.log2(1 + (12e-12 * 2 * Math.PI * 1e6 * 10 ** (idealSnr(12) / 20)) ** 2) / 2, 0.1, 0.006, '17-03 cost of 12 ps RMS');
        holds(m17('03'), 'The droop rate is the leakage current divided by Chold. With 1 pA and 100 pF it is 10 mV/s, so a hold of 1 µs costs only 10 nV.', 'For N bits that is 1/2N+1 of full scale.');
        for (let c = 10; c <= 1000; c += 10) { slide(page, { 'sh-chold': c }); assert.equal(get('sh-chold-val').replace(/\u00a0/g, ' '), c + ' pF', '17-03 value beside the capacitor'); }
    }
    {
        const page = render('lessons/module-17/lesson-04.html'), get = id => page.document.getElementById(id).textContent;
        // Add the shaped noise up over the signal band and compare it with a plain converter of the same step.
        const lost = L => { let sum = 0; const osr = 256, n = 20000; for (let i = 0; i < n; i++) sum += (2 * Math.sin(Math.PI * (i + 0.5) / n / 2 / osr)) ** (2 * L) / n / osr; return (L + 0.5) * Math.log2(osr) + Math.log2(sum) / 2; };
        for (const order of [1, 2, 3, 4]) for (const osr of [32, 64, 256]) {
            slide(page, { 'sd-order': order, 'sd-osr': osr });
            const gain = (order + 0.5) * Math.log2(osr) - lost(order);
            close(parseFloat(get('sd-resgain')), gain, 0.06, '17-04 bits gained ' + [order, osr]);
            close(parseFloat(get('sd-enob')), 1 + gain, 0.06, '17-04 effective bits ' + [order, osr]);
        }
        assert.deepEqual([1, 2, 3, 4].map(L => lost(L).toFixed(1)), ['0.9', '2.1', '3.6', '5.0']);
        // A one-bit loop of order 2, run step by step. The tone and the noise in the signal band are read from its bits.
        const oneBit = (amp, k) => { const N = 16384, y = []; let e1 = 0, e2 = 0; for (let i = -2048; i < N; i++) { const v = amp * Math.sin(2 * Math.PI * k * i / N + k) - 2 * e1 + e2, o = v >= 0 ? 1 : -1; e2 = e1; e1 = o - v; if (i >= 0) y.push(o * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N))); }
            let s = 0, n = 0; for (let b = 3; b <= N / 128; b++) { let re = 0, im = 0; y.forEach((x, i) => { const a = 2 * Math.PI * ((b * i) % N) / N; re += x * Math.cos(a); im += x * Math.sin(a); }); if (Math.abs(b - k) < 3) s += re * re + im * im; else n += re * re + im * im; } return 10 * Math.log10(s / n); };
        const reached = [19, 23, 29, 31, 37].map(k => oneBit(0.7, k)).sort((a, b) => a - b)[2];
        close(reached, 70, 2.5, '17-04 simulated loop of order 2'); slide(page, { 'sd-order': 2, 'sd-osr': 64 }); assert.match(get('sd-snr'), /^85\.\d dB$/);
        holds(m17('04'), 'A simulated one-bit modulator reaches about 70 dB at an OSR of 64, and this page shows 85 dB.', 'An integrator adds up the difference between the input and the output. A comparator turns that sum into the next output bit.', 'The order L is the number of integrators in the loop.');
        assert.deepEqual([...read(m17('04')).split('<th>Stability</th>')[1].split('</table>')[0].matchAll(/dB<\/td>\s*<td>(.*?)<\/td>/g)].map(m => m[1]), ['Stable up to full scale', 'Stable a little below full scale', 'Only for a smaller input', 'Only for a smaller input']);
        { const inside = u => { let a = 0.1, m = 0; for (let i = 0; i < 1e5; i++) { a += u - (a >= 0 ? 1 : -1); m = Math.max(m, Math.abs(a)); } return m; }; assert(inside(1) < 2.2 && inside(1.02) > 1000, '17-04 order 1 up to full scale'); }
        holds(m17('04'), 'costs a fixed 0.9, 2.1, 3.6 or 5.0 bits for orders 1 to 4', 'gains L + 0.5 bits for each doubling of the OSR');
        assert.match(read(m17('04')), /from 16 to 128\. How many bits[\s\S]{0,160}expected: 7\.5,/); near(2.5 * Math.log2(128 / 16), 7.5, '17-04 stored answer');
    }
    {
        const page = render('lessons/module-17/lesson-11.html');
        assert.match(shown(page, 'drv-results'), /Acquisition time 500(\.0+)? ?ns/, '17-11 default');
        for (const [fs, tacq] of [['1M', '290n'], ['100k', '290n'], ['100k', '2u']]) {
            set(page, { 'drv-fs': fs, 'drv-tacq': tacq });
            near(page.context.calculateDriver().bw, settle(16, 2) / (2 * Math.PI * { '290n': 290e-9, '2u': 2e-6 }[tacq]), '17-11 bandwidth ' + [fs, tacq]);
            assert.doesNotMatch(shown(page, 'drv-results'), /does not fit/);
        }
        set(page, { 'drv-fs': '1M', 'drv-tacq': '1u' }); page.context.calculateDriver();
        assert.match(shown(page, 'drv-results'), /The acquisition time does not fit into the sample period\./, '17-11 no time left to convert');
        assert.doesNotMatch(read(m17('11')), /< 1 nV|3-5× signal/);
        for (const [id, bad] of [['drv-tacq', '0'], ['drv-tacq', '-500n'], ['drv-csamp', '0'], ['drv-bits', '12.5']]) { const fresh = render('lessons/module-17/lesson-11.html'); set(fresh, { [id]: bad }); fresh.context.calculateDriver(); assert.equal(fresh.document.getElementById('drv-results').textContent, 'Enter positive values. The resolution must be a whole number of bits.', '17-11 accepts ' + id + ' = ' + bad); }
        { const sheet = render('lessons/module-17/lesson-11.html'); set(sheet, { 'drv-bits': 16, 'drv-csamp': '55p', 'drv-ron': '96', 'drv-tacq': '290n' }); close(sheet.context.calculateDriver().rsMax, 327, 0.5, '17-11 resistor for the ADS8860'); }
        assert(read(m17('11')).includes('For the ADS8860 this page gives 327 Ω, and its data sheet shows at most 22 Ω with a capacitor of at least 590 pF at the pin.'));
        // Every answer of the two choice questions that is marked wrong has to be wrong.
        assert.doesNotMatch(read(m17('11')), /Reduce bandwidth|Charge injection from sampling switch|RC filter with the sample cap/);
        holds(m17('11'), 'so the error must halve N + 2 times', 'At most a fifth of the noise of the converter itself, both in RMS', 'After a full-scale step that takes 18 × ln 2 = 12.48 time constants τ.', 'needs at least 290 ns'); close(18 * Math.LN2, 12.48, 0.005, '17-11 time constants');
        near(typed(m17('11'), 'drv1'), settle(14, 2), '17-11 question'); asks(m17('11'), 'drv1', 'a quarter of an LSB of a 14-bit converter', 'If you got 10.4, you stopped at half an LSB.', 'If you got 9.7, you stopped at a whole LSB.'); close(settle(14), 10.4, 0.05, '17-11 wrong answer'); close(settle(14, 0), 9.7, 0.05, '17-11 wrong answer');
    }
    {
        const page = render('lessons/module-17/lesson-13.html'), lossAt = x => Math.log2(1 + x * x) / 2;
        assert.match(shown(page, 'hs-results'), /Quantization is the larger noise\. Jitter still costs 0\.33 bits\. At 264\.\d+ ?fs the jitter is as large as the rounding noise and costs half a bit\. Below 101\.\d+ ?fs the loss stays under 0\.1 bit\. This budget counts only rounding and jitter\. The thermal noise of the converter comes on top and is often the largest part\./, '17-13 defaults');
        assert.match(shown(page, 'hs-results'), /Total jitter 200(\.0+)? ?fs rms/); assert.match(shown(page, 'hs-results'), /ENOB from these two noises 13\.67 bits/);
        holds(m17('13'), 'Total jitter (RMS):', 'Square both values, add them and take the root. 100 fs and 120 fs give 156 fs.'); close(Math.hypot(100, 120), 156, 0.5, '17-13 two jitters');
        for (const bad of ['0', '-1p']) { set(page, { 'hs-jitter': bad }); page.context.calculateHighSpeed(); assert.equal(page.document.getElementById('hs-results').textContent, 'Enter positive values. The resolution must be a whole number of bits.', '17-13 accepts a jitter of ' + bad); }
        { const q = read(m17('13')).match(/question: '([^']*for a 40 MHz input with 200 fs of RMS jitter\?)',\s*expected: ([\d.]+),/); assert(q, '17-13 jitter question'); close(+q[2], -20 * Math.log10(2 * Math.PI * 40e6 * 200e-15), 0.01, '17-13 stored answer'); assert(read(m17('13')).includes('If you got 101.9, you left out the factor 2π.')); close(-20 * Math.log10(40e6 * 200e-15), 101.9, 0.05, '17-13 wrong answer'); }
        close(lossAt(1), 0.5, 1e-9, '17-13 equal noises'); assert(lossAt(0.385) < 0.1 && lossAt(0.39) > 0.1, '17-13 a tenth of a bit');
        set(page, { 'hs-jitter': '1p' }); page.context.calculateHighSpeed();
        assert.match(shown(page, 'hs-results'), /Jitter is the larger noise\. Even a perfect quantizer would reach only 12\.1 bits with this jitter\./, '17-13 a poor clock');
        close(enobOf(-20 * Math.log10(2 * Math.PI * 30e6 * 1e-12)), 12.1, 0.05, '17-13 bits with 1 ps');
        assert.doesNotMatch(read(m17('13')), /jitter is adequate/);
    }

    // 17-4: the loop clock by clock, the sinc filter, the mains and the wait after a change.
    {
        const plain = l => words(m17(l)).replace(/&nbsp;/g, ' '), says = (l, ...lines) => { const t = plain(l); for (const s of lines) assert(t.includes(s), '17-' + l + ' does not say: ' + s); };
        const { sums } = require('./lesson-numbers');
        for (const l of ['04', '11']) sums(require('./lesson-numbers').words(read(m17(l)).split('<h3>Build it in Circuit Toy</h3>')[0]));
        const run = (u, n) => { let s = 0; return Array.from({ length: n }, () => { const before = s, out = s > -1e-9 ? 1 : -1; s += u - out; return [before, out, u - out, s]; }); };
        const table = [...read(m17('04')).split('<h3>Follow the loop for eight clocks</h3>')[1].split('</table>')[0].matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([^<]*)<\/td>/g)].map(c => Number(c[1].replace('−', '-'))));
        assert.equal(table.length, 8); run(0.25, 8).forEach((r, k) => { assert.equal(table[k][0], k + 1); r.forEach((v, c) => close(table[k][c + 1], v, 1e-9, '17-04 clock ' + (k + 1))); });
        const ones = (u, n) => run(u, n).filter(r => r[1] > 0).length, mean = (u, n) => (2 * ones(u, n) - n) / n;
        assert.deepEqual([ones(0.25, 8), mean(0.25, 8), run(0.25, 8)[7][3]], [5, 0.25, 0]); close(mean(0.25, 9), 0.333, 5e-4, '17-04 nine clocks'); close(mean(0.25, 9) - 0.25, 0.083, 5e-4, '17-04 too high'); assert.equal(mean(0.25, 16), 0.25); assert.deepEqual(run(-0.5, 4).map(r => r[1]), [1, -1, -1, -1]);
        for (let u = -0.99; u < 0.995; u += 0.01) for (const n of [1, 7, 32, 100]) assert(Math.abs(mean(u, n) - u) < 2 / n && run(u, n).every(r => Math.abs(r[3]) < 2), '17-04 the limit 2 V / n at ' + [u, n]);
        says('04', 'Then S ÷ n is the input minus the average of the outputs.', 'So the average is always less than 2 V ÷ n away from the input. After 100 clocks that is less than 0.02 V.', 'Their average is (5 − 3) × 1 V ÷ 8 = 0.25 V', 'so the average is 3 V ÷ 9 = 0.333 V. That is 0.083 V too high. At 16 clocks the average is exact again.', '+1, −1, −1 and −1. Their average is −2 V ÷ 4 = −0.5 V.', 'For any input between −1 V and +1 V, S stays between −2 V and +2 V.');
        const page = render('lessons/module-17/lesson-04.html'), P = 'study-17-4-loop-';
        for (const [u, n] of [[0.25, 8], [0.25, 9], [-0.9, 32], [0.9, 1], [0, 7], [0.6, 25], [-0.35, 13]]) {
            slide(page, { [P + 'a']: u, [P + 'b']: n });
            const t = page.document.getElementById(P + 'result').textContent.replace(/−(?=[\d.])/g, '-'), m = t.match(/^After (\d+) clocks?, (\d+) outputs? (?:was|were) \+1 V and (\d+) (?:was|were) -1 V\. The average is ([-\d.]+) V\. (?:That equals the input\.|The input is ([-\d.]+) V, so the average is ([\d.]+) V too (high|low)\.)$/);
            assert(m, '17-04 lab: ' + t); assert.deepEqual([+m[1], +m[2], +m[3]], [n, ones(u, n), n - ones(u, n)]); close(+m[4], mean(u, n), 5.1e-4, '17-04 lab average');
            if (m[5]) { assert.equal(+m[5], u); close(+m[6], Math.abs(mean(u, n) - u), 5.1e-4, '17-04 lab error'); assert.equal(m[7], mean(u, n) > u ? 'high' : 'low'); } else close(mean(u, n), u, 5e-4, '17-04 lab says that it is the input');
            const svg = page.document.getElementById(P + 'view').innerHTML; assert.equal((svg.match(/<rect/g) || []).length, 2 * n, '17-04 lab: one bar per clock in each row');
        }
        // Noise of a chain of k averages behind a modulator of order L. White steps are differentiated L times and then averaged.
        const chain = (k, M) => { let h = [1]; for (let j = 0; j < k; j++) { const o = Array(h.length + M - 1).fill(0); h.forEach((v, i) => { for (let q = 0; q < M; q++) o[i + q] += v / M; }); h = o; } return h; }, rms = (L, k, M) => { let h = chain(k, M); for (let j = 0; j < L; j++) h = [...h, 0].map((v, i, a) => v - (i ? a[i - 1] : 0)); return Math.sqrt(h.reduce((a, v) => a + v * v, 0)); }, bits = (L, k) => Math.log2(rms(L, k, 64) / rms(L, k, 128));
        close(bits(1, 1), 1, 0.01, '17-04 one average'); for (const L of [1, 2, 3]) { close(bits(L, L + 1), L + 0.5, 0.02, '17-04 sinc filter behind order ' + L); assert(bits(L, L) < L + 0.05); }
        says('04', 'With one plain average the error is less than 2 V ÷ n, as shown above. Twice the length halves this limit, which is a gain of 1 bit. The 1.5 bits of a first-order modulator take two averages, one after the other. A modulator of order L needs L + 1 of them.');
        const left = (f, sps) => { const n = 2e4; let a = 0, b = 0; for (let i = 0; i < n; i++) { const x = 2 * Math.PI * f * (i + 0.5) / n / sps; a += Math.cos(x) / n; b += Math.sin(x) / n; } return Math.hypot(a, b); };
        const mains = [...read(m17('04')).split('<th>Stops</th>')[1].split('</table>')[0].matchAll(/<tr><td>(\d+)<\/td><td>([\d.]+)&nbsp;ms<\/td><td>([\d.]+)<\/td><td>([\d.]+)<\/td><td>(.*?)<\/td><\/tr>/g)].map(m => m.slice(1)); assert.equal(mains.length, 4);
        for (const [sps, ms, five, six, removes] of mains) { close(+ms, 1000 / sps, 0.05, '17-04 length'); close(+five, 50 / sps, 0.005, '17-04 cycles'); close(+six, 60 / sps, 0.005, '17-04 cycles'); const gone = [50, 60].filter(f => left(f, +sps) < 1e-6); assert.equal(removes.replace(/&nbsp;/g, ' '), gone.length === 2 ? 'both' : gone[0] + ' Hz', '17-04 at ' + sps + ' per second'); }
        close(left(49, 10), 0.02, 0.0005, '17-04 at 49 Hz'); close(-60 * Math.log10(left(49, 10)), 102, 0.5, '17-04 three averages at 49 Hz'); close(-60 * Math.log10(0.02), 102, 0.5, '17-04 102 dB'); close(0.02 ** 3, 0.000008, 1e-12, '17-04 product');
        says('04', 'At 49 Hz an average over 100 ms covers 4.9 cycles. The halves no longer cancel completely, and 2% of the voltage is left.', 'which is 102 dB less.', 'and the data sheet then gives 88 dB.', 'The first correct value takes 3 × 100 ms = 300 ms. One round through all four sensors takes 4 × 300 ms = 1.2 s. With only one sensor the converter would give 12 results in that time.', 'The first two results are still incomplete, and the third is correct.', 'and the fourth result is the first correct one.', 'At 10 results per second it has 0.94 µV RMS, and sinc3 has 0.53 µV RMS.', 'S then grows by 0.2 V with each clock and never stops, and the average stays at 1 V.', 'At 0.25 V the pattern repeats every 8 clocks. This adds a tone at 1/8 of the clock rate. For an OSR of 64 the signal band ends at 1/128 of the clock rate', 'An input of 0.005 V gives +1 V and −1 V in turn. Only about once in 200 clocks +1 V comes twice in a row. This adds a tone at 1/200 of the clock rate, and its calculated amplitude is 0.01 V, twice the input.', 'The clock inside the chip can be off by 1.5%');
        // An input that is too large, and the tones of a pattern that repeats.
        const over = run(1.2, 100); assert(over.every(r => r[1] === 1)); close(over[99][3], 20, 1e-6, '17-04 S at 1.2 V'); assert.equal(1 / 128, 1 / (2 * 64));
        const repeats = u => { const o = run(u, 1200).map(r => r[1]); for (let p = 1; ; p++) if (o.every((v, k) => k < p || v === o[k - p])) return p; }, tone = (u, period) => { const o = run(u, 1200).map(r => r[1]); let a = 0, b = 0; o.forEach((v, k) => { a += v * Math.cos(2 * Math.PI * k / period); b += v * Math.sin(2 * Math.PI * k / period); }); return Math.hypot(a, b) * 2 / o.length; };
        assert.equal(repeats(0.25), 8); assert.equal(repeats(0.005), 400); assert(tone(0.25, 8) > 0.05); close(tone(0.005, 200), 0.01, 5e-4, '17-04 idle tone'); assert(tone(0.005, 400) < 0.001); { const o = run(0.005, 4000).map(r => r[1]), twice = o.map((v, k) => v === o[k - 1] ? k : 0).filter(Boolean); assert(twice.every(k => o[k] === 1)); close(4000 / twice.length, 200, 11, '17-04 +1 V twice in a row'); } close(-60 * Math.log10(left(49 / 1.015, 10)), 88, 0.5, '17-04 at 49 Hz with a clock that is 1.5% fast');
        close(49 * 0.1, 4.9, 1e-9, '17-04 cycles at 49 Hz'); assert.equal(Math.round(4 * 0.3 * 10), 12);
        // A chain of three averages, a jump, and the first result that no longer contains the old input.
        const first = late => { const M = 50, h = chain(3, M), x = i => i >= late ? 1 : 0; for (let r = 1; ; r++) { let y = 0; h.forEach((v, i) => { y += v * x(r * M - 1 - i); }); if (Math.abs(y - 1) < 1e-9) return r; } }; assert.equal(first(0), 3); for (const late of [5, 20, 49]) assert.equal(first(late), 4, '17-04 a jump inside a period');
        const q = id => { const s = read(m17('04')).split("id: '" + id + "'")[1]; return [Number(s.match(/expected: ([\d.]+),/)[1]), s.match(/solution: '(.*?)'\n/)?.[1] || s.match(/solution: '(.*?)'\r?\n/)[1]]; };
        close(q('m17l04-share')[0], ones(0.6, 1000) / 10, 0.1, '17-04 share'); close(0.6 - 0.4, 0.2, 1e-9, '17-04 wrong share'); assert(q('m17l04-share')[1].includes('If you got 60, check it: 60 outputs of +1 V and 40 of −1 V average to 0.2 V.')); close(q('m17l04-round')[0], 3 * 3 * 1000 / 20, 1e-9, '17-04 round'); assert(q('m17l04-round')[1].includes('If you got 150 ms, you counted only one result for each sensor, or only one sensor.')); assert.equal(3 * 1000 / 20, 150);
    }
    // 17-11: the switch closes on an empty capacitor of 16 pF. The two capacitors are followed in small steps.
    {
        const V = 3.3, Cs = 16, Ron = 50, quarter = V / 2 ** 16, plain = words(m17('11')).replace(/&nbsp;/g, ' '), says = (...lines) => { for (const s of lines) assert(plain.includes(s), '17-11 does not say: ' + s); };
        const follow = (R, C, limit) => { let p = V, s = 0, t = 0, low = V; const h = 0.01, dip = {}; while (limit ? t < limit : Math.max(V - p, V - s) > quarter) { const f = (p, s) => [((V - p) / R - (p - s) / Ron) / C * 1e3, (p - s) / Ron / Cs * 1e3], a = f(p, s), b = f(p + h * a[0] / 2, s + h * a[1] / 2); p += h * b[0]; s += h * b[1]; t += h; low = Math.min(low, p); dip[Math.floor(t + 1e-6)] ??= V - p; } return { t, low: (V - low) * 1e3, dip, s: V - s, p }; };
        const shared = (C, v = V) => v * Cs / (C + Cs) * 1e3, count = C => Math.log(shared(C) / 1e3 / quarter), good = follow(33, 330), estimate = 33 * 0.346 * count(330);
        close(shared(330), 153, 0.5, '17-11 dip'); close(3.3 * 330 / 346, 3.147, 5e-4, '17-11 shared voltage'); close(33 * 0.346, 11.42, 0.005, '17-11 time constant'); close(V / 2 ** 14 * 1e6, 201, 0.5, '17-11 one LSB'); close(quarter * 1e6, 50.4, 0.06, '17-11 a quarter of an LSB'); close(count(330), 8.02, 0.005, '17-11 count'); close(estimate, 92, 0.5, '17-11 time'); close(8.02 * 11.42, 92, 0.5, '17-11 time from the printed numbers'); close(good.t, 93, 0.5, '17-11 whole time'); close(follow(33, 330 * 1.05).t, 97, 0.5, '17-11 a large CFLT'); close(follow(22, 330).t, 63, 0.5, '17-11 with 22 Ω'); assert(good.t < 95 && good.low < shared(330));
        close((33 + Ron) * Cs / 1e3 * 16 * Math.LN2, 15, 0.5, '17-11 no capacitor'); assert.equal(20 * Cs, 320); close(follow(33, 680).t, 170, 0.5, '17-11 the parts of TI'); close(good.low, 125, 1, '17-11 plot with 330 pF'); close(follow(33, 100).low, 307, 1, '17-11 plot with 100 pF'); assert(300 / (33 * 0.33) > 17 * Math.LN2, '17-11 the pin settles during the conversion of 300 ns');
        let most = 0; for (let k = 0; k < 1000; k++) { const a = 2 * Math.PI * k / 1000, step = 2 * Math.PI * 1e5 / 2.5e6; most = Math.max(most, Math.abs(1.65 * (Math.sin(a + step) - Math.sin(a)))); } close(most, 0.41, 0.005, '17-11 move between two samples'); close(0.41 * 16 / 696 * 1e3, 9.4, 0.05, '17-11 dip of the slow signal'); const share = follow(33, 680, 95).s / V; close(share * 100, 0.04, 0.001, '17-11 share of a step'); close(share * most * 1e3, 0.16, 0.005, '17-11 what is missing'); close(33 * 0.696, 23, 0.05, '17-11 time constant of TI'); close(95 / 23, 4.1, 0.05, '17-11 count at 95 ns'); close(Math.exp(-4.1) * 100, 1.7, 0.05, '17-11 what is left of the dip'); close(9.4 * 0.017, 0.16, 0.005, '17-11 left from the printed numbers'); close(0.16 / 0.201, 0.8, 0.005, '17-11 LSB from the printed numbers'); close(0.16 / 410 * 100, 0.04, 0.005, '17-11 share from the printed numbers'); close(share * most / (V / 2 ** 14), 0.8, 0.02, '17-11 in LSB'); close((74.9 - 1.76) / 6.02, 12.1, 0.05, '17-11 bits from 74.9 dB'); close(99.7 / 6.96, 14, 0.5, '17-11 time constants at 10 kSPS'); close(V / 2 / Math.SQRT2, 1.17, 0.005, '17-11 sine');
        const corner = 1 / (2 * Math.PI * 33 * 330e-12); close(corner / 1e6, 14.6, 0.05, '17-11 corner'); close(1.57 * corner / 1e6, 23, 0.1, '17-11 noise bandwidth'); close(4 * corner / 1e6, 58, 0.5, '17-11 bandwidth of the amplifier'); const slow = V * Math.sin(Math.PI * 100 / 5e5); close(slow * 1e3, 2, 0.1, '17-11 step of 100 Hz'); assert(slow * 16 / 696 < quarter, '17-11 dip at 100 Hz'); close(2 * 16 / 696, 0.046, 5e-4, '17-11 dip at 100 Hz from the printed numbers'); close(11 * 1e4 * 680e-12 * 1e6, 75, 0.5, '17-11 the rule in the note'); close(4.6e-9 * Math.sqrt(1.57 * corner) * 1e6, 22, 0.1, '17-11 amplifier noise'); const own = V / 2 / Math.SQRT2 / 10 ** (74.9 / 20) * 1e6; close(own, 210, 0.5, '17-11 converter noise'); assert(22 < own / 5); close(22 / own, 0.1, 0.01, '17-11 a tenth'); close(1e4 * 696e-12 * 1e6, 7, 0.05, '17-11 10 kΩ'); assert.equal(1e6 / 500e3, 2);
        says('The voltage falls from 3.3 V to 3.3 V × 330 ÷ 346 = 3.147 V, so the dip is at most 153 mV.', 'In the plot the pin drops by only 125 mV.', 'so one time constant is 33 Ω × 346 pF = 11.42 ns.', '= 201 µV, and a quarter of it is 50.4 µV.', 'ln(153 mV ÷ 50.4 µV) = 8.02. The pin needs 8.02 × 11.42 ns = 92 ns.', 'The 50 Ω of the switch makes it about 93 ns. S stays closed for 95 ns', 'because 33 Ω, 50 Ω and 16 pF settle in 15 ns', 'The data sheet asks for at least 20 times Cs, which is 320 pF here.', 'If CFLT is 5% too large, it needs about 97 ns. With 22 Ω for RFLT it would need only about 63 ns', 'at least four times the corner of this filter. The corner of 33 Ω and 330 pF is at 14.6 MHz, so that is 58 MHz.', 'at 1.57 times its corner, 23 MHz.', 'It has 4.6 nV/√Hz and adds 22 µV RMS.', 'has an amplitude of 1.65 V. Without its offset it has 1.17 V RMS, which is 1.65 V ÷ √2. The noise of the converter is 74.9 dB lower, about 210 µV RMS. So the amplifier adds about a tenth of it, and the data sheet recommends less than a fifth.', 'After a jump of 3.3 V these parts would need about 170 ns.', 'which moves by at most 0.41 V from one sample to the next. If Cs still holds the last sample, the pin drops by at most 0.41 V × 16 ÷ 696 = 9.4 mV.', 'One time constant is 33 Ω × 696 pF = 23 ns, so 95 ns are 4.1 time constants.', '= 1.7% of the dip is left, which is 0.16 mV, or 0.8 LSB. This is 0.04% of the 0.41 V.', 'It got 12.05 bits at 10 kSPS, close to the 12.1 bits that 74.9 dB allows. At 100 kSPS it got 10.99 bits, and at 500 kSPS only 8.00 bits.', 'One time constant is 10 kΩ × 696 pF = 7 µs. At 10 kSPS S stays closed for almost 100 µs, about 14 time constants, so the pin recovers. At 500 kSPS a whole sample period lasts only 2 µs', 'moves by only 2 mV in this time. If Cs still held the last sample, the dip would be at most 2 mV × 16 ÷ 696 = 0.046 mV, less than a quarter of an LSB.', 'It leaves Cs out and gets 11 × 10 kΩ × 680 pF = 75 µs.');
        // The two curves of the plot are read back from the drawing.
        const page = render('lessons/module-17/lesson-11.html'), svg = page.document.getElementById('study-17-11-2-2').innerHTML;
        for (const [k, C] of [[0, 330], [1, 100]]) { const line = svg.match(new RegExp('<[^>]*trace-' + k + '[^>]*>'))[0], xy = [...line.matchAll(/(-?[\d.]+)[ ,]+(-?[\d.]+)/g)].map(m => [+m[1], +m[2]]).filter(([x, y]) => x >= 47.9 && x <= 292.1 && y >= 39.9 && y <= 174.1), truth = follow(33, C, 100).dip; assert(xy.length > 200, '17-11 curve ' + C); for (const t of [5, 20, 50, 90]) { const [, y] = xy.reduce((a, b) => Math.abs(b[0] - (48 + 2.44 * t)) < Math.abs(a[0] - (48 + 2.44 * t)) ? b : a); close((174 - y) / 134 * 400, truth[t] * 1e3, 3, '17-11 plot of ' + C + ' pF at ' + t + ' ns'); } }
    }

    // The two labs. A buffer feeds its output back, and an integrator has its capacitor from output to minus input.
    {
        const parts = l => new Map([...read(m17(l)).matchAll(/<tr><td class="mono">(\w+)<\/td><td>[^<]*<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)].map(m => [m[1], [m[2], m[3]].map(s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&minus;/g, '−'))]));
        assert.equal(parts('02').get('U1')[1], '+ input hold, − input out, output out', '17-02 the op-amp is a buffer');
        assert(['02', '03', '04'].every(l => !parts(l).has('VCC') && !parts(l).has('VEE')), 'the op-amp of Circuit Toy has no supply pins');
        // A pulse source of Circuit Toy starts with a width of 500 µs. A table that names only the period leaves the switch closed.
        assert.equal(parts('02').get('VS')[0].replace(/&micro;/g, 'µ'), 'pulse 0 V to 5 V, width 5 µs, period 10 µs', '17-02 pulse');
        assert.equal(parts('03').get('VCTRL')[0].replace(/&micro;/g, 'µ'), 'pulse 0 V to 5 V, width 5 µs, period 10 µs', '17-03 pulse');
        assert.deepEqual(parts('03').get('CGS'), ['1 pF', 'between ctrl and hold']); assert.equal(parts('03').get('CHOLD')[0], '100 pF');
        close(5 * 1 / 101 * 1e3, 50, 1, '17-03 step'); close(5 * 1 / 1001 * 1e3, 5, 0.01, '17-03 step with 1 nF');
        { const input = t => 1.65 + 1.5 * Math.sin(2 * Math.PI * 1e3 * t); close((input(505e-6) - input(510e-6)) * 1e3, 47, 0.5, '17-02 fall during one hold');
          const ron = 1 / (110e-6 * 10 * (5 - 1.65 - 0.7)); close(ron, 340, 5, '17-02 switch'); close(ron * 1e-8 * 1e6, 3.4, 0.05, '17-02 time constant with 10 nF'); }
        const lab = parts('04'), where = id => lab.get(id)[1];
        assert.equal(where('U1'), '+ input ground, − input sum, output int'); assert.equal(where('CINT'), 'between sum and int', '17-04 the integrator'); assert.equal(where('RIN'), 'between in and sum'); assert.equal(where('RFB'), 'between comp and sum');
        assert.equal(where('U2'), '+ input plus, − input ground, output comp'); assert.equal(where('R1'), 'between int and plus'); assert.equal(where('R2'), 'between comp and plus');
        assert.deepEqual(['VIN', 'RIN', 'RFB', 'CINT', 'R1', 'R2'].map(id => lab.get(id)[0].replace('&Omega;', 'Ω')), ['500 mV DC', '10 kΩ', '10 kΩ', '1 nF', '10 kΩ', '50 kΩ']);
        const cycle = v => { const rc = 1e4 * 1e-9, high = 2 * 0.5 * rc / (2.5 + v), low = 2 * 0.5 * rc / (2.5 - v); return { share: high / (high + low), f: 1 / (high + low) }; };
        close(2.5 * 10 / 50, 0.5, 1e-9, '17-04 switching level'); close(cycle(0.5).share, 0.4, 1e-9, '17-04 share for 0.5 V'); close(cycle(0.5).f, 120e3, 1, '17-04 frequency'); close(cycle(1).share, 0.3, 1e-9, '17-04 share for 1 V');
        const told = (l, ...lines) => { const t = words(m17(l)).replace(/&nbsp;/g, ' ').replace(/&minus;/g, '−').replace(/&micro;/g, 'µ').replace(/&Omega;/g, 'Ω').replace(/&times;/g, '×'); for (const s of lines) assert(t.includes(s), '17-' + l + ' does not say: ' + s); };
        told('04', 'at about 120 kHz and is high for 40% of the time. Its average is 0.4 × 2.5 − 0.6 × 2.5 = −0.5 V.', '30%. The average must be −1 V, and 0.3 × 2.5 − 0.7 × 2.5 = −1 V.', 'enter 2.5 V for V+ and −2.5 V for V−');
        told('02', 'While sample is at 5 V, V(hold) follows the input. While it is at 0 V, V(hold) stays where it was.', 'There V(hold) is flat for 5 µs while the input falls by about 47 mV.', 'With 10 nF that gives a time constant of 3.4 µs, and the switch is closed for only 5 µs.', 'Near 0.5 ms it is still about 48 mV above the input when the switch opens.');
        told('03', 'When ctrl falls to 0 V, V(hold) drops to about 1.45 V and stays there.', 'so the step is 5 V × 1 / (1 + 100) = 50 mV. This is charge injection.', '5 V × 1 / (1 + 1,000) = 5 mV.');
        for (const L of [1, 2, 3, 4]) assert(spaced(m17('04')).includes((L + 0.5) + ' ' + Math.round((L + 0.5) * 6.02) + ' dB '), '17-04 row of order ' + L);
        const rows = [...read(m17('02')).split('<h3>ADC Architectures</h3>')[1].split('</table>')[0].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<t[hd]>(.*?)<\/t[hd]>/g)].map(c => c[1]));
        assert.deepEqual(rows, [['Architecture', 'Speed and bits', 'Used for'], ['Flash', 'Above 1 GSPS, 6 to 8 bits', 'Oscilloscopes, video'], ['SAR', 'Mostly up to 10 MSPS, 10 to 20 bits', 'Data acquisition, sensors, patient monitors'], ['Pipeline', '10 MSPS to about 3 GSPS, 10 to 16 bits', 'Radio receivers, image sensors, ultrasound'],
            ['Sigma-delta (ΣΔ)', 'From about 10 SPS for scales to 192 kSPS for audio, 16 to 24 bits', 'Audio, precision sensors'], ['Dual-slope', '1 to 100 SPS, 12 to 22 bits', 'Digital multimeters']], '17-02 table of converters');
        assert(spaced(m17('04')).includes('Order Bits for 2 × OSR SNR for 2 × OSR Stability'), '17-04 head of the table');
        told('04', '+1.5 bits for each doubling of the OSR (1st order)', 'Effective bits, upper limit', 'The decimation filter delays every result.', 'A real modulator checks its comparator once per clock. Here U1 and CINT are the integrator and U2 is the comparator. R1 and R2 give U2 hysteresis instead of a clock. U2 switches when V(int) reaches +0.5 V or −0.5 V.');
        assert(read(m17('04')).includes('128 / 16 = 8, which is three doublings. 3 × 2.5 = 7.5 bits.'), '17-04 solution');
        told('11', 'To a quarter of an LSB, so the error must halve N + 2 times.', 'Acquisition time, from the data sheet:');
        told('06', 'The table compares the good comparator with the late one.');
        // New sentences with a number or a fact, each next to its own calculation.
        const jitterDb = (f, s) => -20 * Math.log10(2 * Math.PI * f * s), source = (l, ...lines) => { for (const s of lines) assert(read(m17(l)).includes(s), '17-' + l + ' source does not say: ' + s); };
        told('02', 'The slider sets how far it lies below the ideal SNR.', 'MSPS is a million and GSPS is a billion samples per second.', 'A signal above half the sample rate, the Nyquist frequency, shows up at a lower frequency. 1 kHz sampled at 800 SPS appears at 200 Hz', 'M1 is the switch. Leave the settings of U1 as they are.', 'Noise shaping in a sigma-delta converter adds 3 bits or more for each factor of 4.', 'Quantization step, one LSB');
        assert.equal(Math.abs(1000 - 800), 200); close(1.5 * Math.log2(4), 3, 1e-9, '17-02 noise shaping of order 1'); source('02', 'The 12-bit ADS7042 in lesson 17-5 has a SINAD of 69.5 dB.'); assert(spaced(m17('05')).includes('69.5 dB at 2 kHz'));
        told('03', 'A full-scale sine of 1 MHz moves by one 12-bit step in less than 80 ps at its steepest point.', 'a transient run of 20 µs in steps of 1 ns.', 'The ideal transistor model leaves it out, so CGS stands for it here.', 'In a real switch the charge of its channel adds to the step.', 'Wait at least (N + 1) × ln 2 time constants'); assert(1e12 / (Math.PI * 1e6 * 4096) < 80);
        told('04', 'The green line marks the end of the signal band. The digital filter removes the noise to the right of it.', 'Then only one of many results is kept, which is called decimation.', 'In its simplest form it gets only one bit from each sample.');
        source('04', 'If you got 17.5, you counted all seven doublings from 1 to 128. If you got 4.5, you used the 1.5 bits of a 1st-order modulator.'); assert.equal(7 * 2.5, 17.5); assert.equal(3 * 1.5, 4.5);
        told('05', 'as in the drawing called Sample above'); assert(read(m17('05')).includes('<strong>Sample</strong>'));
        told('08', 'gives an initial error of 5% to 10%', 'Thermal hysteresis is 30 ppm, long-term drift is 25 ppm and noise is 5 ppm.', 'For the REF34 family that is 0.1 µF to 10 µF.');
        told('11', 'For 12 bits and an error of a quarter of an LSB that takes 9.7 time constants.', '10 pF and a 5 V step need 50 pC for each sample', 'A capacitor at the ADC input can leave the amplifier too little phase margin', 'The converter draws a short current pulse when it samples', 'Amplifier noise above half the sample rate folds down below it', 'Input offset voltage, and the noise from 0.1 Hz to 10 Hz'); close(settle(12, 2), 9.7, 0.05, '17-11 opening'); close(10 * 5, 50, 1e-9, '17-11 charge');
        { const page = render('lessons/module-17/lesson-11.html'); assert.match(page.document.getElementById('drv-results').innerHTML, /Required settling<\/td><td>1\/2<sup>18<\/sup> of full scale/); assert.match(shown(page, 'drv-results'), /Mean ramp rate for a 5 V step: 10\.0 V\/µs/);
          set(page, { 'drv-csamp': '10n' }); page.context.calculateDriver(); assert.match(shown(page, 'drv-results'), /Less than 10 Ω is left for the series resistor\. Allow a longer acquisition time or choose a converter with a smaller sampling capacitor\./); }
        told('13', 'With 1 ps RMS of clock jitter, a 20 MHz sine cannot do better than 78.0 dB of SNR, or 12.7 bits.', 'Jitter this small is given in femtoseconds. 1,000 fs are 1 ps.', 'Here f is the input frequency and σt is the RMS jitter. At 50 MHz with 500 fs RMS jitter the ceiling is about 76.1 dB. At 100 MHz with 1 ps it is about 64.0 dB.', 'The shaded band is a timing offset of 0.5 ps. It gives a voltage error of about 0.157 mV.', 'The bypass capacitors are not drawn. Each one belongs close to its supply pin, between the pin and the ground plane.', 'For 14 bits and a 30 MHz input, 102 fs costs 0.1 bit and 265 fs costs half a bit', '50 Ω, or the value that the data sheet names');
        close(jitterDb(20e6, 1e-12), 78, 0.05, '17-13 opening'); close(enobOf(jitterDb(20e6, 1e-12)), 12.7, 0.05, '17-13 opening in bits'); close(jitterDb(50e6, 5e-13), 76.1, 0.05, '17-13 ceiling'); close(jitterDb(100e6, 1e-12), 64, 0.05, '17-13 second ceiling'); close(2 * Math.PI * 50e6 * 5e-13 * 1e3, 0.157, 0.0005, '17-13 late sample');
        { const equal = 1 / (2 * Math.PI * 30e6 * 10 ** (idealSnr(14) / 20)) * 1e15; close(equal, 265, 0.5, '17-13 equal noises in the table'); close(0.385 * equal, 102, 0.5, '17-13 a tenth of a bit in the table'); }
        assert.match(read(m17('13')), /options: \['100 fs', '1 ps', '3 ps', '10 ps'\],\s*correct: 1,/); assert.match(read(m17('13')), /options: \['The signal moves further[^\]]*\],\s*correct: 0,/); assert.match(read(m17('11')), /'Jitter of the sampling clock', 'A short current pulse at the input when the converter samples', 'Drift of the reference'\],\s*correct: 2,/);
        source('13', '1 ps gives 64.0 dB, which is 10.3 bits. 3 ps gives only 54.5 dB, or 8.8 bits.', "options: ['The signal moves further during the same time error',"); close(enobOf(jitterDb(100e6, 1e-12)), 10.3, 0.05, '17-13 with 1 ps'); close(enobOf(jitterDb(100e6, 3e-12)), 8.8, 0.05, '17-13 with 3 ps');
        // The caption of a drawing and the text for a screen reader say the same.
        for (const [l, name] of [['11', 'Settle within acquisition'], ['13', 'A late sample'], ['13', 'Jitter ceiling']]) { const text = read(m17(l)), caption = text.match(new RegExp('<strong>' + name + '</strong>([^<]*)<')); assert(caption && text.includes('"' + name + '. ' + caption[1] + '"'), '17-' + l + ' caption and description differ: ' + name); }
        // The value beside each new slider has to follow the slider.
        for (const [l, id, unit] of [['02', 'adc-loss', ' dB'], ['03', 'sh-tconv', ' µs']]) {
            assert.match(read(m17(l)), new RegExp('<input type="range" id="' + id + '"'), '17-' + l + ' has no slider ' + id);
            const page = render('lessons/' + m17(l)); slide(page, { [id]: 7 });
            assert.equal(page.document.getElementById(id + '-val').textContent, '7' + unit, '17-' + l + ' value beside ' + id);
        }
        const { AD } = render('lessons/module-17/lesson-13.html').context;
        for (const [x, unit, decimals, want] of [[2e-13, 's', , '200 fs'], [1e-12, 's', , '1 ps'], [5e-16, 's', , '5e-16 s'], [10e6, 'Hz', , '10 MHz'], [1591.549, 'Hz', , '1.592 kHz'], [10.004e6, 'Hz', 3, '10.004 MHz'], [10e6, 'Hz', 3, '10.000 MHz'],
            [999.96, 'Hz', , '1 kHz'], [999.94, 'Hz', , '999.9 Hz'], [999.9996, 'V', 3, '1.000 kV'], [608e3, 'Hz', 0, '608 kHz'], [-999.96, 'V', , '-1 kV'], [21874.999999999996, 'Hz', , '21.88 kHz'], [1.0005, 'V', , '1.001 V'], [10 * 5e-12, 'F', , '50 pF'], [-0.0123456, 'V', , '-12.35 mV'], [0, 'V', , '0 V'], [Infinity, 'V', , '—'], [NaN, 'V', , '—'], [123456, '', , '123.5k']])
            assert.equal(AD.fmtUnit(x, unit, decimals), want.replace(' ', '\u00a0'), 'fmtUnit of ' + x + ' ' + unit);
        assert.equal(AD.fmt(4700), '4.7k'); assert.equal(AD.formatValue(3.3, 'V'), '3.3\u00a0V'); assert.equal(AD.formatValue(0.00321), '3.21m');
    }

    // 17-10. One data sheet, read line by line (ADS8860, SBAS569B, section 7.5).
    {
        const file = m17('10'), lsb = 5 / 65536;
        says('10', lsb * 1e6, 1, '5 V / 65,536 = ', ' µV. That is 15.26 ppm of full scale.');
        near(1e6 / 65536, 15.26, '17-10 ppm of one step');
        holds(file, 'DNL: −0.99 to +1 LSB. The narrowest code is 0.01 LSB wide and the widest is 2 LSB wide.', 'no code is missing');
        holds(file, '2 × 76.3 µV = 152.6 µV, or 30.5 ppm of full scale'); near(2 * lsb * 1e6, 152.6, '17-10 INL'); near(2e6 / 65536, 30.5, '17-10 INL in ppm');
        holds(file, '4 mV / 76.3 µV = 52 LSB'); close(4e-3 / lsb, 52, 0.5, '17-10 offset in steps');
        holds(file, '0.01% of 5 V is 0.5 mV, or 6.6 LSB'); close(0.5e-3 / lsb, 6.6, 0.05, '17-10 gain error in steps');
        holds(file, '4 + 0.5 + 0.153 = 4.65 mV, which is 0.093% of 5 V.', 'The INL is still there: 0.153 mV, or 0.003%.', 'Drift with temperature comes on top, and so does noise. So does the error of the reference', 'gets 895 ppm, or 0.09%. That is as much as this whole sum.', 'This step is called one LSB. Below, each static error'); close(895 / 1e4, 0.09, 0.0006, '17-10 the reference of 17-08'); close(4.65 / 50, 895 / 1e4, 0.004, '17-10 as much as the reference');
        close(4 + 0.5 + 2 * lsb * 1e3, 4.65, 0.005, '17-10 sum of the static errors'); close(4.65 / 50, 0.093, 0.0005, '17-10 the sum in percent'); close(2 * lsb / 5 * 100, 0.003, 0.0001, '17-10 the INL in percent');
        holds(file, '92.9 dB typical and 90.5 dB at least. That is 15.1 effective bits typical and (90.5 − 1.76) / 6.02 = 14.7 bits guaranteed.');
        close(enobOf(92.9), 15.1, 0.05, '17-10 typical bits'); close(enobOf(90.5), 14.7, 0.05, '17-10 guaranteed bits');
        holds(file, 'The harmonics lie 15 dB below the noise, so noise sets the limit.', '−10 × log(10−9.3 + 10−10.8) = 92.9 dB, the printed SINAD.');
        close(-10 * Math.log10(10 ** -9.3 + 10 ** -10.8), 92.9, 0.05, '17-10 noise and harmonics together'); assert.equal(108 - 93, 15);
        holds(file, 'the sheet prints only a typical SINAD, 88.2 dB or 14.4 bits. So it does not guarantee 14 bits there.', '15.1 bits at 1 kHz and 14.4 bits at 100 kHz', '14.7 guaranteed bits are more than 14, so the part fits. This holds for a signal that uses the full range.', 'A sine of half that size has about 6 dB less, which is one bit.'); close(20 * Math.log10(2) / 6.02, 1, 0.001, '17-10 half the size costs one bit'); close(enobOf(88.2), 14.4, 0.05, '17-10 bits at 100 kHz');
        holds(file, 'ENOB = (92.9 − 1.76) / 6.02 = 15.14 bits.', 'The ideal SNR of 16 bits is 98.1 dB, so this converter is 5.2 dB below it and loses 0.86 bits.');
        close(enobOf(92.9), 15.14, 0.005, '17-10 guess'); close(idealSnr(16), 98.1, 0.05, '17-10 ideal'); close(idealSnr(16) - 92.9, 5.2, 0.05, '17-10 below ideal'); close(16 - enobOf(92.9), 0.86, 0.005, '17-10 lost bits');
        holds(file, 'It also treats the rounding error as random.', 'That figure is smaller for the same part.', 'It can still skip a code');
        holds(file, '4.096 V / 4,096 = 1.000 mV.');
        near(typed(file, 'spec4'), 1.5 * 4.096e6 / 16384, '17-10 question'); close(4.096e6 / 16384, 250, 1e-6, '17-10 one step'); close(1.5 * 4.096e6 / 4096, 1500, 1e-6, '17-10 with 12 bits');
        asks(file, 'spec4', 'A 14-bit converter has a 4.096 V reference. Its INL is ±1.5 LSB at most.', 'If you got 250, you took only one step.', 'If you got 750, you counted ±1.5 as three steps.', 'If you got 1,500, you used 12 bits.'); holds(file, 'It runs from the moment the DAC takes the new code until the output remains within a small band around the final value. The band is usually ±1 LSB.', 'A 4-bit R-2R DAC that goes from 1000 to 0111 changes all four switches for a step of only one LSB.', 'Choose both inputs inside the range, not at 0 V and not at full scale.'); assert.equal((0b1000 ^ 0b0111).toString(2), '1111'); near(5 / 4096 * 2e6, 2441, '17-10 wrong answer'); near(4 * lsb * 1e6, 305, '17-10 wrong answer');
        const page = render('lessons/' + file), res = () => shown(page, 'spec-results');
        near(printed(page, 'spec-results', 'One step (LSB)'), 4.096 / 4096, '17-10 step at the start'); assert.match(res(), /1 mV, 244\.1 ppm of full scale/);
        assert.match(res(), /ENOB 11\.34 bits/); assert.match(res(), /Below the ideal SNR 4\.0 dB/);
        set(page, { 'spec-bits': 16, 'spec-sinad': 92.9, 'spec-vref': 5 }); page.context.calculateSpecs();
        assert.match(res(), /ENOB 15\.14 bits/); assert.match(res(), /0\.86 bits/); assert.match(res(), /5\.2 dB/); near(printed(page, 'spec-results', 'One step (LSB)'), lsb, '17-10 step of the part');
        assert(!/Excellent|Good|Fair|Poor/.test(res()), '17-10 gives no verdict without a source');
        set(page, { 'spec-bits': 8 }); page.context.calculateSpecs(); assert.match(res(), /above the ideal value for 8 bits/);
        set(page, { 'spec-bits': 0 }); page.context.calculateSpecs(); assert.match(text(page, 'spec-results'), /Enter positive values/);
        assert(!read(file).includes('spec-fin'), '17-10: the box that changed nothing is gone');
    }

    // 17-05. The search, and the time that the input needs.
    {
        const file = m17('05'), search = (v, vref, n) => { let code = 0; for (let b = n - 1; b >= 0; b--) if ((code + 2 ** b) * vref / 2 ** n <= v) code += 2 ** b; return code; };
        assert.equal(search(3.3, 5, 4).toString(2), '1010'); assert.equal(search(3.3, 5, 12), 2703); assert.equal((2703).toString(2), '101010001111');
        holds(file, 'The trials are 1000 (2.5 V, keep), 1100 (3.75 V, clear), 1010 (3.125 V, keep) and 1011 (3.4375 V, clear).', 'from 3.125 V up to 3.4375 V', '1010 1000 1111, which is 2,703');
        [[8, 2.5], [12, 3.75], [10, 3.125], [11, 3.4375]].forEach(([c, v]) => assert.equal(c * 5 / 16, v));
        // The same search on the capacitors: hold −Vin, then add Vref/2, Vref/4 and so on. A trial stays when VC is below 0 V.
        const vc = [], kept = []; let held = -3.3; for (let i = 1; i <= 4; i++) { const v = held + 5 / 2 ** i; vc.push(v); if (v < 0) { held = v; kept.push(1); } else kept.push(0); }
        assert.equal(kept.join(''), '1010'); [-0.8, 0.45, -0.175, 0.1375].forEach((v, i) => close(vc[i], v, 1e-9, '17-05 capacitor trial ' + (i + 1)));
        holds(file, 'parts of 1/2, 1/4, 1/8, 1/16 and one more 1/16 of CS', 'so VC jumps to −3.30 V.', 'so VC rises by 5 / 2 = 2.50 V to −0.80 V. That is below 0 V, so the bit is 1', '−0.80 + 1.25 = +0.45 V. That is above 0 V, so the bit is 0', '−0.80 + 0.625 = −0.175 V. The bit is 1.', '−0.175 + 0.3125 = +0.1375 V. The bit is 0. The code is 1010, as before.'); close(1 / 2 + 1 / 4 + 1 / 8 + 1 / 16 + 1 / 16, 1, 1e-12, '17-05 the parts add up to CS');
        holds(file, 'at most 22 Ω in series with the pin and a capacitor of at least 590 pF', 'For the ADS8860 that is 10 µF or more.', 'Their lower side is the shared side, and it is connected to ground now. R stands for the source and the switch.', 'so VC starts at −Vin. Switching the largest part to Vref lifts it by Vref/2. The bit is 1 when VC is still below 0 V.');
        holds(m17('03'), '(N + 1) × ln 2 × τ (to settle within half an LSB)');
        holds(file, '710 + 290 = 1,000 ns', 'each has 44.4 ns', 'The even split is an assumption'); close(710 / 16, 44.4, 0.05, '17-05 one decision');
        holds(file, '96 Ω × 55 pF = 5.28 ns', '17 × ln 2 = 11.78 time constants', '11.78 × 5.28 ns = 62 ns'); close(96 * 0.055, 5.28, 1e-9, '17-05 time constant'); close(settle(16), 11.78, 0.005, '17-05 time constants'); close(settle(16) * 5.28, 62, 0.5, '17-05 shortest time');
        holds(file, '290 ns / (11.78 × 55 pF) = 447.6 Ω. The switch takes 96 Ω, so 351.6 Ω are left for the source.'); close(290e-9 / (settle(16) * 55e-12), 447, 0.6, '17-05 largest resistance'); assert.equal(447 - 96, 351);
        holds(file, '11.78 × 10,096 Ω × 55 pF = 6.5 µs'); close(settle(16) * 10096 * 55e-12 * 1e6, 6.5, 0.05, '17-05 a sensor with 10 kΩ');
        holds(file, 'asks for a quarter of a step, which needs (N + 2) × ln 2 time constants');
        assert(spaced(file).includes('Part ADS7042 ADS8860 Bits 12 16 Fastest rate 1 MSPS 1 MSPS SINAD, typical 69.5 dB at 2 kHz 92.9 dB at 1 kHz Effective bits 11.3 15.1 Acquisition, at least 200 ns 290 ns'), '17-05 table of two parts'); close(enobOf(69.5), 11.3, 0.06, '17-05 bits of the ADS7042');
        near(typed(file, 'sar4'), settle(12) * 15, '17-05 question'); asks(file, 'sar4', 'If you got 125, you used 12 in place of 13.', 'If you got 195, you left out ln 2.', 'If you got 15, you took only one time constant.'); close(12 * Math.LN2 * 15, 125, 0.5, '17-05 wrong answer'); assert.equal(13 * 15, 195);
        const page = render('lessons/' + file), res = () => shown(page, 'sar-results');
        near(printed(page, 'sar-results', 'Time constant'), 5.28e-9, '17-05 calculator time constant');
        near(printed(page, 'sar-results', 'Shortest acquisition time'), settle(12) * 5.28e-9, '17-05 calculator acquisition');
        near(printed(page, 'sar-results', 'Left for 12 decisions'), 1e-6 - settle(12) * 5.28e-9, '17-05 calculator rest');
        assert.match(res(), /Time constants needed 9\.01/); assert(!/DNL|INL|Conversion time/.test(res()), '17-05 prints no constant as a result');
        set(page, { 'sar-bits': 16, 'sar-rs': 447 }); page.context.calculateSAR(); near(printed(page, 'sar-results', 'Shortest acquisition time'), 290e-9, '17-05 the example fills 290 ns');
        set(page, { 'sar-rs': '10k' }); page.context.calculateSAR(); assert.match(res(), /Nothing\. Lower the sample rate or the resistance\./);
    }

    // 17-06. One input through four 1.5-bit stages, with a good and a spoiled comparator.
    {
        const file = m17('06'), run = (v, upper) => { const d = [], r = []; for (let i = 0; i < 4; i++) { const k = v > (i ? 0.25 : upper) ? 1 : v < -0.25 ? -1 : 0; d.push(k); v = 2 * v - k; r.push(v); } return { d, r, sum: d.reduce((s, k, i) => s + k / 2 ** (i + 1), 0) }; };
        const good = run(0.3, 0.25), late = run(0.3, 0.35);
        assert.deepEqual(good.d, [1, -1, 0, 1]); assert.deepEqual(late.d, [0, 1, 0, 1]);
        [-0.4, 0.2, 0.4, -0.2].forEach((v, i) => close(good.r[i], v, 1e-9, '17-06 residue ' + (i + 1))); [0.6, 0.2, 0.4, -0.2].forEach((v, i) => close(late.r[i], v, 1e-9, '17-06 residue with a late comparator ' + (i + 1)));
        for (const s of [good, late]) { close(s.sum, 0.3125, 1e-9, '17-06 sum'); close(s.sum + s.r[3] / 16, 0.3, 1e-9, '17-06 nothing is lost'); }
        const cell = 'Input (V) Decision d Residue (V) 1 +0.30 +1 0.60 − 1 = −0.40 2 −0.40 −1 −0.80 + 1 = +0.20 3 +0.20 0 +0.40 4 +0.40 +1 0.80 − 1 = −0.20';
        const rows = spaced(file);
        assert(rows.includes(cell), '17-06 first table'); assert(rows.includes('Input (V) Decision d Residue (V) 1 +0.30 0 +0.60 2 +0.60 +1 1.20 − 1 = +0.20 3 +0.20 0 +0.40 4 +0.40 +1 0.80 − 1 = −0.20'), '17-06 second table');
        holds(file, '1/2 − 1/4 + 0/8 + 1/16 = 0.3125', '0/2 + 1/4 + 0/8 + 1/16 = 0.3125', '−0.20 / 16 = −0.0125 V. 0.3125 − 0.0125 = 0.3000 V.');
        holds(file, 'at 0.60 V, which is 0.35 V too late', 'a residue of 1.10 V', 'With d = 0 the residue reaches 1 V at an input of 0.50 V. That is 0.25 V above the threshold, so a comparator may be off by Vref/4 = 0.25 V at most.'); assert.equal(2 * 0.5, 1); assert.equal(0.5 - 0.25, 0.25);
        // The logic: codes 00, 01 and 10 with the weights 8, 4, 2 and 1.
        const code = s => s.d.map((d, i) => (d + 1) * 2 ** (3 - i)), total = s => code(s).reduce((a, b) => a + b, 0);
        assert.deepEqual(code(good), [16, 0, 2, 2]); assert.deepEqual(code(late), [8, 8, 2, 2]); assert.equal(total(good), 20); assert.equal(total(late), 20); assert.equal((20).toString(2), '10100'); assert.equal(8 + 4 + 2 + 1, 15); close((20 - 15) / 16, 0.3125, 1e-12, '17-06 code to fraction');
        assert(rows.includes('Stage Weight Good Late 1 8 +1 is code 2, so 16 0 is code 1, so 8 2 4 −1 is code 0, so 0 +1 is code 2, so 8 3 2 0 is code 1, so 2 0 is code 1, so 2 4 1 +1 is code 2, so 2 +1 is code 2, so 2 Sum 20, or 10100 20, or 10100'), '17-06 table of the codes');
        holds(file, '00 for −1, 01 for 0 and 10 for +1', 'If all four stages decide d = 0, each code is 1 and the sum is 8 + 4 + 2 + 1 = 15. So 15 stands for 0 V. (20 − 15) / 16 = 0.3125, as before.');
        // A gain of 2.02 in stage 1 only. The level is subtracted before the multiplication, as in the drawing.
        const tilted = 0.5 + 2.02 * (0.3 - 0.5) / 2; close(tilted, 0.298, 1e-9, '17-06 reading with a gain of 2.02'); close((0.3 - tilted) / (2 / 4096), 4, 0.15, '17-06 error in steps of 12 bits'); holds(file, 'With 2.02 in the first stage, 0.300 V reads 0.298 V. That is 4 steps of a 12-bit converter with a range of ±1 V.', 'A stage needs 2R+1 − 2 comparators, so these two need 2 and 6.'); close(2 * 0.55, 1.1, 1e-9, '17-06 out of range');
        holds(file, 'A gain of 2.02 in place of 2 goes straight into the result', 'forgives a comparator offset of only Vref/8', 'Other designs give it half a clock.');
        near(typed(file, 'pipe4'), 2 * -0.55 + 1, '17-06 question'); asks(file, 'pipe4', 'Its input is −0.55 V.', 'If you got −1.10, you forgot the DAC level.', 'If you got −0.05, you added Vref/2 but did not double.', 'If you got −2.10, you used d = +1.'); close(-0.55 + 0.5, -0.05, 1e-9, '17-06 wrong answer'); close(2 * -0.55 - 1, -2.1, 1e-9, '17-06 wrong answer');
        const page = render('lessons/' + file), res = () => shown(page, 'pipe-results');
        assert.match(res(), /Number of stages \(estimate\) 6 /); assert.match(res(), /Comparators per stage 6 /); assert.match(res(), /if each stage takes one clock 6 clocks/);
        near(printed(page, 'pipe-results', 'for an amplifier with one pole'), settle(10) / (2 * Math.PI * 5e-9), '17-06 bandwidth of the first stage'); assert.match(res(), /within half an LSB of the remaining 10 bits 7\.62/);
        set(page, { 'pipe-bits': 10, 'pipe-bps': '1.5' }); page.context.calculatePipeline(); assert.match(res(), /Number of stages \(estimate\) 10 /); assert.match(res(), /Comparators per stage 2 /); near(printed(page, 'pipe-results', '10 clocks ('), 100e-9, '17-06 age of a result');
        set(page, { 'pipe-bps': '3.5' }); page.context.calculatePipeline(); assert.match(res(), /Comparators per stage 14 /);
        assert(!/GBW/.test(res()), '17-06 prints no amplifier figure without a source');
    }

    // 17-07. Random unit errors in three DACs.
    {
        const file = m17('07'), step = units => Math.sqrt(units) * 0.01;
        const tail = z => { let s = 0; const h = 1e-4; for (let x = z; x < 8; x += h) s += Math.exp(-((x + h / 2) ** 2) / 2) * h; return s / Math.sqrt(2 * Math.PI); };
        holds(file, '2,047 units switch off and 2,048 other units switch on. 4,095 units change', '√4,095 × 1% = 0.64 LSB', 'so n units together give √n times the error of one', 'act like a source with half of the voltage at B0 behind one resistor R', '1 / 0.64 = 1.56 standard deviations', 'in about 6% of all parts');
        assert.equal(2047 + 2048, 4095); close(step(4095), 0.64, 0.001, '17-07 middle step'); close(1 / step(4095), 1.56, 0.005, '17-07 distance to a backward step'); close(tail(1 / step(4095)) * 100, 6, 0.2, '17-07 share of parts');
        holds(file, 'One segment of 16 units switches on and 15 binary units switch off. 31 units change: √31 × 1% = 0.056 LSB.', 'Binary needs 12 switches, one for each group. 8 + 4 bits need 255 + 4 = 259. Thermometer needs 4,095.', 'So the middle is off by half the difference between the errors of the lower and the upper half of the units. That is ½ × √4,096 × 1% = 0.32 LSB for all three.'); close(step(31), 0.056, 0.0005, '17-07 segment border'); close(0.5 * step(4096), 0.32, 1e-9, '17-07 INL'); assert.equal(2 ** 8 - 1 + 4, 259);
        holds(file, 'Thermometer code. Each step only adds one unit.', 'It does not straighten the curve.', '(2^M − 1) + (N − M) elements', '2^N − 1 equal ones', '6 bits need 26 − 1 = 63 equal segments, and 63 + 10 = 73.', 'A DAC with only equal elements needs 65,535.', 'It needs 256 resistors for 8 bits and 65,536 for 16 bits.', 'About two thirds of all elements lie within it.', 'Each bit further left is halved once more at every node on its way to the output.'); assert.equal(2 ** 6 - 1 + 10, 73); close(1 - 2 * tail(1), 0.6827, 0.0005, '17-07 share within one standard deviation');
        // The ladder of four bits, node by node from the left: each node takes the average of what comes from the left and its own bit.
        const ladder = c => { let v = 0; for (let b = 0; b < 4; b++) v = (v + (c >> b & 1)) / 2; return v; }; for (let c = 0; c < 16; c++) assert.equal(ladder(c), c / 16);
        near(typed(file, 'dac4'), Math.sqrt(1023) * 0.005, '17-07 question'); asks(file, 'dac4', '511 units switch off and 512 switch on', 'If you got 5.1, you added the errors without squares.', 'If you got 0.08, you took the INL at mid-scale.', 'If you got 0.005, you took the error of one unit.'); close(1023 * 0.005, 5.1, 0.05, '17-07 wrong answer'); close(0.5 * 32 * 0.005, 0.08, 1e-9, '17-07 wrong answer');
        const page = render('lessons/' + file), res = () => shown(page, 'dac-results');
        assert.equal(2 ** 8 - 1 + 8, 263); assert.match(res(), /Segmented 263 elements/); set(page, { 'dac-therm': 6 }); page.context.calculateDACArch(); assert.match(res(), /Segmented 73 elements/); assert.match(res(), /Middle step of a binary DAC 2\.56 LSB Worst step of the segmented DAC 0\.452 LSB Any step of a thermometer DAC 0\.01 LSB INL at mid-scale, all three 1\.28 LSB/);
        close(step(2 ** 11 - 1), 0.452, 0.0005, '17-07 calculator'); close(step(65535), 2.56, 0.001, '17-07 calculator');
        set(page, { 'dac-bits': 12, 'dac-therm': 8 }); page.context.calculateDACArch(); assert.match(res(), /Segmented 259 elements/); assert.match(res(), /segmented DAC 0\.0557 LSB/);
        set(page, { 'dac-bits': 8, 'dac-therm': 10 }); page.context.calculateDACArch(); assert.match(text(page, 'dac-results'), /Choose at most 8 thermometer bits/);
        set(page, { 'dac-therm': 0 }); page.context.calculateDACArch(); assert.match(text(page, 'dac-results'), /Enter positive values/);
    }

    // 17-08. The error budget of one reference (REF3425 figures from SLPY003A).
    {
        const file = m17('08'), sum = 500 + 6 * 50 + 40 * 0.5 + 15 * 1, all = sum + 30 + 25 + 5, step = n => 1e6 / 2 ** n;
        assert.equal(sum, 835); assert.equal(all, 895); holds(file, '500 + 300 + 20 + 15 = 835 ppm', 'The total is 895 ppm, or 2.24 mV of 2.5 V.', '6 ppm/°C at most × 50 °C = 300 ppm');
        close(all * 2.5e-3, 2.24, 0.005, '17-08 in millivolts'); holds(file, 'One step is 244 ppm for 12 bits and 15.26 ppm for 16 bits. So 895 ppm are 3.7 steps of 12 bits or 59 steps of 16 bits, at full scale.');
        close(step(12), 244, 0.5, '17-08 12 bits'); close(all / step(12), 3.7, 0.05, '17-08 steps of 12 bits'); close(all / step(16), 59, 0.5, '17-08 steps of 16 bits');
        holds(file, 'removes the 500 ppm. 395 ppm are left, and 300 of them come from temperature.', '895 ppm is 5.9 steps of 16 bits and not 59'); assert.equal(all - 500, 395); close(all / step(16) / 10, 5.9, 0.05, '17-08 at a tenth');
        holds(file, 'the root of the sum of their squares is a better guess for a typical part: 585 ppm'); close(Math.hypot(500, 300, 20, 15, 30, 25, 5), 585, 0.5, '17-08 root of the squares');
        holds(file, '10 × 25 = 250 ppm, and 250 / 15.26 = 16.4 steps', '1 / 2.5 × 4,096 = 1,638.4, so the code is 1,638. With 2.5025 V it is 1,636.8, so the code is 1,636.'); close(4096 / 2.5, 1638.4, 1e-9, '17-08 exact'); close(4096 / 2.5025, 1636.8, 0.05, '17-08 with the wrong reference');
        holds(file, 'With four times the typical hysteresis and long-term drift it is 835 + 4 × 55 + 5 = 1,060 ppm.', '40 ppm/mA × 0.5 mA = 20 ppm', '15 ppm/V × 1 V = 15 ppm'); assert.equal(sum + 4 * (30 + 25) + 5, 1060);
        holds(file, 'Below 10 Hz the noise is 5 µV peak to peak for each volt of output. From 10 Hz to 10 kHz it is 24 µV RMS.', 'At 2.5 V the slow noise is about 1.9 µV RMS, so the fast noise is more than ten times larger.'); close(5 * 2.5 / 6.6, 1.9, 0.05, '17-08 slow noise in RMS'); assert(24 / (5 * 2.5 / 6.6) > 10);
        holds(file, '99.9% of all values lie within a span of 6.6 times the RMS value'); { let inside = 0; for (let x = -3.3; x < 3.3; x += 1e-3) inside += Math.exp(-((x + 5e-4) ** 2) / 2) * 1e-3; close(inside / Math.sqrt(2 * Math.PI) * 100, 99.9, 0.05, '17-08 span of 6.6'); }
        holds(file, 'at most 30 ppm/mA when the part delivers current and 70 ppm/mA when the REF3425 takes current', 'a buffer amplifier and a capacitor of 10 µF or more at that pin', 'its result of 300 ppm belongs to 50 °C'); close(250 / step(16), 16.4, 0.05, '17-08 guess'); assert.equal(Math.floor(4096 / 2.5), 1638); assert.equal(Math.floor(4096 / 2.5025), 1636);
        near(typed(file, 'ref1'), 2.5e6 / 4096, '17-08 first question'); asks(file, 'ref1', 'If you got 38.1, you used 16 bits.'); close(2.5e6 / 65536, 38.1, 0.05, '17-08 first wrong answer');
        near(typed(file, 'ref4'), 320 / step(14), '17-08 question'); asks(file, 'ref4', 'One step is 61.04 ppm', 'If you got 1.31, you used 12 bits.', 'If you got 20.97, you used 16 bits.'); close(320 / step(12), 1.31, 0.005, '17-08 wrong answer'); close(320 / step(16), 20.97, 0.005, '17-08 wrong answer');
        const page = render('lessons/' + file), res = () => shown(page, 'ref-results');
        assert.match(res(), /Change at full scale for 25 °C 125 ppm = 8\.2 LSB/); set(page, { 'ref-drift': 10 }); page.context.calculateReference(); assert.match(res(), /Change at full scale for 25 °C 250 ppm = 16\.4 LSB/);
        set(page, { 'ref-dt': 40, 'ref-drift': 8, 'ref-bits': 14 }); page.context.calculateReference(); assert.match(res(), /for 40 °C 320 ppm = 5\.2 LSB/);
        assert(!/0\.1μF/.test(res()), '17-08 prescribes no capacitor'); assert(!/XFET|LTZ1000|TL431/.test(read(file)), '17-08 has no part row without a source');
    }

    // 17-09. The filter order, at half the sample rate and where the first alias starts.
    {
        const file = m17('09'), loss = (ratio, n) => 10 * Math.log10(1 + ratio ** (2 * n)), order = (ratio, db) => { let n = 1; while (loss(ratio, n) < db) n++; return n; };
        holds(file, '6.02 × 12 + 1.76 = 74 dB', 'Order 3 gives 60 dB and order 4 gives 80 dB. Take order 4.', 'Order 2 gives 51 dB there and order 3 gives 77 dB. Take order 3.');
        close(idealSnr(12), 74, 0.05, '17-09 target'); close(loss(10, 3), 60, 0.05, '17-09 order 3'); close(loss(10, 4), 80, 0.05, '17-09 order 4'); close(loss(19, 2), 51, 0.5, '17-09 at 19 kHz'); close(loss(19, 3), 77, 0.5, '17-09 at 19 kHz');
        const need = [1, 2, 4, 8, 16, 32].map(osr => { const f = 2 * osr - 1; return [osr, f, ...[12, 16].map(bits => f === 1 ? 'None' : order(f, idealSnr(bits)))].join(' '); });
        assert(spaced(file).includes('fs / (2 × BW) (fs − BW) / BW Order for 74 dB (12 bits) Order for 98 dB (16 bits) ' + need.join(' ') + ' With an oversampling ratio of 1'), '17-09 table of orders');
        holds(file, '19.5 kHz shows up at 0.5 kHz, inside the band. 12 kHz shows up at 8 kHz, outside the band', '|7 − 10| = 3');
        const corner = n => (10 ** 0.01 - 1) ** (-1 / (2 * n));
        holds(file, 'For order 4 the corner of the filter moves up to 1.60 kHz. Then only 64 dB are left at 10 kHz. Order 5 with its corner at 1.46 kHz gives 84 dB. The relaxed choice then needs order 4 instead of order 3. It gives 86 dB at 19 kHz.'); close(loss(19 / corner(4), 4), 86, 0.5, '17-09 relaxed with a flat band'); assert(loss(19 / corner(3), 3) < 74);
        holds(file, 'For this task it therefore asks for order 5 and order 4. In return an order 4 filter loses only 0.9 dB at 1 kHz and not 3 dB.'); assert.deepEqual([10 / 1.2, 19 / 1.2].map(x => order(x, idealSnr(12))), [5, 4]);
        holds(file, 'Together they cost 3 dB, or half a bit. An alias 10 dB lower costs only 0.4 dB.'); close(10 * Math.log10(2), 3, 0.02, '17-09 two equal noises'); close(3.01 / 6.02, 0.5, 0.001, '17-09 half a bit'); close(10 * Math.log10(1.1), 0.4, 0.02, '17-09 a weaker alias');
        // The held output of a DAC: sin(x)/x.
        const hold = f => -20 * Math.log10(Math.sin(Math.PI * f / 20) / (Math.PI * f / 20)), under = f => 20 * Math.log10((f / 1) * Math.abs(Math.sin(Math.PI / 20) / Math.sin(Math.PI * f / 20)));
        holds(file, 'The first two lie at 20 − 1 = 19 kHz and 20 + 1 = 21 kHz.', 'The image at 19 kHz is 25.6 dB below the tone and the one at 21 kHz is 26.4 dB below it.', '74 − 25.6 = 48.4 dB at 19 kHz. An order 2 filter with its corner at 1 kHz takes 51 dB off there.', 'by only 0.04 dB at 1 kHz but by 3.9 dB at half the sample rate', 'With its corner at 1 kHz it takes 3 dB off the tone.', 'Order 3 with its corner at 1.87 kHz takes 60 dB off the image at 19 kHz.', 'Each multiple of the sample rate has one image below it and one above it.', 'with the angle in radians'); { const drop = (n, f, fc) => 10 * Math.log10(1 + (f / fc) ** (2 * n)); close(drop(3, 1, 1.87), 0.1, 0.002, '17-09 tone after order 3'); close(drop(3, 19, 1.87), 60, 0.5, '17-09 image after order 3'); assert(drop(2, 19, 2.56) < 48.4 && drop(3, 19, 1.87) > 48.4); close(drop(2, 1, 1), 3, 0.02, '17-09 tone at the corner'); } close(under(19), 25.6, 0.05, '17-09 image at 19 kHz'); close(under(21), 26.4, 0.05, '17-09 image at 21 kHz'); close(hold(1), 0.04, 0.005, '17-09 droop at 1 kHz'); close(hold(10), 3.9, 0.05, '17-09 droop at half the rate'); assert(loss(19, 2) > 74 - under(19) && loss(19, 1) < 74 - under(19));
        holds(file, 'A band from 410 to 490 MHz sampled at 200 MS/s folds to 10 to 90 MHz.', 'With 1% resistors and 5% capacitors the corner of one RC can move by about 6%.', 'The right value is 47 kHz, because the result must lie below fs/2.'); assert.deepEqual([410, 490].map(f => f - 400), [10, 90]); assert(200 > 2 * (490 - 410)); close((1 / (0.99 * 0.95) - 1) * 100, 6, 0.4, '17-09 spread of one corner'); close(corner(4), 1.6, 0.005, '17-09 corner of order 4'); close(loss(10 / corner(4), 4), 64, 0.5, '17-09 what is left'); close(corner(5), 1.46, 0.005, '17-09 corner of order 5'); close(loss(10 / corner(5), 5), 84, 0.5, '17-09 order 5');
        holds(file, 'needs order 8 at 4 kS/s, order 5 at 8 kS/s and order 3 at 20 kS/s'); assert.deepEqual([3, 7, 19].map(r => order(r, 74)), [8, 5, 3]);
        holds(file, 'give the same samples, apart from the sign');
        for (let n = 0; n < 40; n++) close(Math.sin(2 * Math.PI * 19.5 * n / 20), -Math.sin(2 * Math.PI * 0.5 * n / 20), 1e-9, '17-09 the two tones');
        near(typed(file, 'aaf4'), loss(9, 3), '17-09 question'); asks(file, 'aaf4', 'If you got 41.9, you took the loss at 100 kHz, half the sample rate.', 'If you got 60.0, you took the loss at 200 kHz.', 'If you got 38.2, you used order 2.'); close(loss(5, 3), 41.9, 0.05, '17-09 wrong answer'); close(loss(10, 3), 60, 0.05, '17-09 wrong answer'); close(loss(9, 2), 38.2, 0.05, '17-09 wrong answer');
        const page = render('lessons/' + file), res = () => shown(page, 'aaf-results');
        assert.match(res(), /Loss at the end of the signal band 0\.9 dB/); assert.match(res(), /Target loss 98\.1 dB/); assert.match(res(), /Loss at fs\/2, 50 kHz 25\.5 dB/); assert.match(res(), /Loss at fs − BW, 80 kHz 41\.8 dB/);
        assert.match(res(), /Order needed at fs\/2 16 Order needed at fs − BW 10 /); assert.equal(order(50 / 24, idealSnr(16)), 16); assert.equal(order(80 / 24, idealSnr(16)), 10); close(loss(80 / 24, 4), 41.8, 0.05, '17-09 calculator'); close(loss(1 / 1.2, 4), 0.9, 0.05, '17-09 loss in the band');
        assert.match(res(), /would fold into the band above the target/);
        set(page, { 'aaf-order': 10 }); page.context.calculateAAF(); assert.match(res(), /Aliases in the signal band are at or below the ideal noise of 16 bits\. The range between BW and fs\/2 can still hold stronger ones/);
        set(page, { 'aaf-order': 16 }); page.context.calculateAAF(); assert.match(res(), /Everything up to fs\/2 folds back at or below the ideal noise of 16 bits/);
        set(page, { 'aaf-fs': '45k' }); page.context.calculateAAF(); assert.match(text(page, 'aaf-results'), /more than 2\.4 times the signal bandwidth/);
    }

    // The form that every upgraded lesson has.
    for (const l of ['05', '06', '07', '08', '09', '10']) {
        holds(m17(l), 'Recall first', 'Try it.', 'Check your prediction', 'Worked example', 'When do these rules not hold?', 'Interview practice', 'Further study');
        assert(/target="_blank" rel="noopener noreferrer"/.test(read(m17(l))), l + ' links no source');
    }
}

// Release P. Errors found in the older lessons while the data converter lessons were planned.
{
    const L = (m, l) => 'module-' + m + '/lesson-' + l + '.html', open = (m, l) => render('lessons/' + L(m, l));
    const strip = (html, gap) => html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, gap).replace(/\s+/g, ' '), words = file => strip(read(file), ''), spaced = file => strip(read(file), ' ');
    const set = (page, values) => { for (const [id, v] of Object.entries(values)) page.document.getElementById(id).value = String(v); };
    const shown = (page, id) => page.document.getElementById(id).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const plain = file => words(file).replace(/&nbsp;/g, ' ').replace(/&minus;/g, '−').replace(/&deg;/g, '°');
    const has = (file, ...lines) => { const t = plain(file); for (const s of lines) assert(t.includes(s), file + ' does not say: ' + s); };
    const src = (file, ...lines) => { const t = read(file); for (const s of lines) assert(t.includes(s), file + ' has no: ' + s); };
    const gone = (file, ...lines) => { const t = glue(read(file)); for (const s of lines) assert(!t.includes(glue(s)), file + ' still has: ' + s); };
    const slide = (page, values) => { set(page, values); for (const id of Object.keys(values)) page.document.getElementById(id)._listeners.get('input').forEach(fn => fn()); };
    // Text of a results box, also when the page put a second element behind it.
    const at = (page, id) => page.document.getElementById(id).textContent.replace(/\u00a0/g, ' ') || shown(page, id);
    const tolerance = (file, id) => Number(/tolerance: ([\d.]+)/.exec(read(file).split("id: '" + id + "'")[1])[1]);

    // Quiz windows. The rounded answer has to pass and the named slip has to fail.
    assert.equal(tolerance(L(23, '03'), 'm23l3-q1'), 0.005); close(3 * 1.02, 3.06, 1e-9, '23-03 rising trip'); assert(3.06 - 3 > 0.005 * 3.06 && 3.06 - 3.02 > 0.005 * 3.06, '23-03 accepts the falling trip or 20 mV');
    for (const [l, id] of [['01', 'classa-swing'], ['02', 'classab-swing']]) { const page = open('07', l); for (let v = 0; v <= 100; v += 5) { slide(page, { [id]: v }); assert.equal(at(page, id + '-val'), v + '%'); } }
    src(L(23, '03'), 'Falling trip 3.0 V and hysteresis 2% of that value.', 'expected: 3.06,', 'How wide is that 2% band at 3.0 V?', 'expected: 60,', 'starts at 20 ms and lasts 150 ms', 'expected: 170,');
    assert.equal(tolerance(L(10, '07'), 'M4L7-4'), 0.05); close((100 - 50) / 10 - 1 - 0.3, 3.7, 1e-9, '10-07 heatsink'); assert(4 - 3.7 > 0.05 * 3.7, '10-07 the answer without the case to sink part');
    assert.equal(tolerance(L('09', '07'), 'jit1'), 0.02); src(L('09', '07'), 'If you got 7, you added the two values.', '360° × 10 GHz × 1 ps = 360° × 0.01 = 3.6°.');
    src(L(16, '01'), 'Which class has no bias current at rest, so that it is efficient but shows strong crossover distortion?', 'The next larger value of the E6 series is 1 µF. It moves the corner down to 15.9 Hz.');
    assert(!/text: 'Class D'/.test(read(L(16, '01')).split("id: 'F1-1-4'")[1].split('solution:')[0]), '16-01 offers class D among the linear classes'); close(1 / (2 * Math.PI * 1e4 * 1e-6), 15.9, 0.05, '16-01 corner with 1 µF');
    src(L('07', '01'), 'The resistor carries 10 mA and each VBE is 0.65 V. What resistance is needed?', 'A plain resistor does not follow the temperature of the output transistors.', 'If you got 65, you used only one VBE.', 'the resting current heats that resistor with 2 W. The transistor takes 1 W.'); assert(tolerance(L('07', '01'), 'I1-1-5') < 65, '07-01 accepts one VBE'); close(2 * 0.65 / 0.01, 130, 1e-9, '07-01 bias string');
    src(L(14, '02'), 'How much power does it lose, in mW?', 'If you got 96, you worked out the voltage drop in mV, 1.2 A × 80 mΩ.', 'The drop of 96 mV is 2.9% of a 3.3 V rail.'); close(9.6 / 3.3, 2.9, 0.02, '14-02 share of the rail'); close(1.2 * 1.2 * 80, 115, 0.3, '14-02 bead loss'); close(1.2 * 80, 96, 1e-9, '14-02 bead drop');
    const speedup = eV => Math.exp(eV / 8.617e-5 * (1 / 328.15 - 1 / 338.15));
    close(speedup(0.7), 2.1, 0.05, '10-07 ageing with 0.7 eV'); close(speedup(0.3), 1.4, 0.05, '10-07 ageing with 0.3 eV');
    src(L(10, '07'), 'With 0.7 eV, a part at 65 °C ages about 2.1 times as fast as at 55 °C. With 0.3 eV the factor is about 1.4. Lesson 10-13 works with this equation.', 'the energy step in electronvolts (eV) that the failure has to overcome');

    // 10-07. An ambient of 0 °C is a value, not an empty box.
    {
        const page = open(10, '07'), get = id => Number(page.document.getElementById(id).value);
        slide(page, { 'therm-ta': 0 }); close(parseFloat(at(page, 'therm-tj')), get('therm-p') * (get('therm-jc') + get('therm-cs') + get('therm-sa')), 0.06, '10-07 junction at 0 °C');
        slide(page, { 'therm-ta': 25, 'therm-p': 1 }); assert.match(at(page, 'therm-margin'), /^[\d.]+ °C$/); has(L(10, '07'), 'The margin is green from 20 °C up, orange below that, and red when the junction is above its limit. The 20 °C is an example for this page, not a data sheet limit.');
    }

    // 07-01. The collector resistor drops half the supply, so 25% is reached at full swing.
    {
        const page = open('07', '01'), values = (v, i, swing) => { const R = v / (2 * i), out = (swing * v / 2) ** 2 / (2 * R); return [100 * out / (v * i), v * i - i * i * R - out]; };
        for (const [v, i, swing] of [[12, 0.1, 0.5], [12, 0.1, 1], [30, 0.5, 1]]) {
            slide(page, { 'classa-vcc': v, 'classa-ibias': i * 1000, 'classa-swing': swing * 100 }); const [eff, heat] = values(v, i, swing);
            close(parseFloat(at(page, 'classa-eff')), eff, 0.06, '07-01 efficiency'); assert.equal(at(page, 'classa-pdiss'), page.context.AD.fmtUnit(heat, 'W').replace('\u00a0', ' '));
        }
        close(values(12, 0.1, 1)[0], 25, 1e-9, '07-01 limit'); has(L('07', '01'), 'It drops half the supply at rest. Half of the supply power therefore heats this resistor even without a signal. The transistor takes the other half.', 'so its power is VCC × Ibias / 4. That is 25% of the supply power', 'At the largest output its current swings between 0 and 2 × Ibias.'); gone(L('07', '01'), 'always conducts at least', '3W is wasted');
        { const [, quiet] = values(12, 0.1, 0), [, loud] = values(12, 0.1, 1); close(quiet, 0.6, 1e-9, '07-01 half the supply power at rest'); close(loud / (12 * 0.1), 0.25, 1e-9, '07-01 transistor at full swing'); }
    }
    // 07-02. One half-sine pulse per rail and period.
    {
        const page = open('07', '02'); let sum = 0; for (let k = 0; k < 20000; k++) sum += Math.max(0, Math.sin(2 * Math.PI * k / 20000)) / 20000;
        const peak = 0.8 * 13, supply = 2 * 15 * (sum * peak / 8 + 0.02);
        slide(page, { 'classab-vcc': 15, 'classab-rload': 8, 'classab-iq': 20, 'classab-swing': 80 });
        close(parseFloat(at(page, 'classab-psupply')), supply, 0.01, '07-02 supply power'); close(parseFloat(at(page, 'classab-eff')), 100 * peak * peak / 16 / supply, 0.06, '07-02 efficiency');
        close(100 * peak * peak / 16 / supply, 51.9, 0.06, '07-02 default');
    }
    // 07-04. The largest dissipation, found again with a finer search.
    {
        const page = open('07', '04'), most = fn => { let best = 0; for (let k = 0; k <= 1e5; k++) best = Math.max(best, (1 - k / 1e5) * fn(k / 1e5)); return best; };
        for (const [mode, fold, duty, fn] of [['constant', 30, 10, () => 1], ['foldback', 30, 10, x => 0.3 + 0.7 * Math.min(1, 2 * x)], ['foldback', 100, 10, () => 1], ['foldback', 10, 10, x => 0.1 + 0.9 * Math.min(1, 2 * x)], ['hiccup', 30, 25, () => 0.25]]) {
            set(page, { 'prot-mode': mode }); slide(page, { 'prot-vsupply': 15, 'prot-ilim': 1, 'prot-fold': fold, 'prot-duty': duty, 'prot-pmax': 5 });
            close(parseFloat(at(page, 'prot-pdiss')), 15 * most(fn), 0.006, '07-04 dissipation ' + mode + ' ' + fold); assert.equal(at(page, 'prot-soa'), (15 * most(fn) <= 5 ? 'Within' : 'Above') + ' 5 W');
            close(parseFloat(at(page, 'prot-isc')), fn(0), 0.006, '07-04 short-circuit current ' + mode);
        }
        set(page, { 'prot-mode': 'foldback' }); slide(page, { 'prot-fold': 30 }); assert.equal(at(page, 'prot-note'), 'The transistor is hottest at an output of 5.9 V. There it carries 0.85 A and drops 9.1 V. In the full short it drops 15 V but carries only 0.30 A.');
        { let x = 0, top = 0; for (let k = 0; k <= 1e5; k++) { const p = (1 - k / 1e5) * (0.3 + 0.7 * Math.min(1, 2 * k / 1e5)); if (p > top) { top = p; x = k / 1e5; } } close(15 * x, 5.9, 0.05, '07-04 worst output'); close(0.3 + 1.4 * x, 0.85, 0.005, '07-04 current there'); close(15 * (1 - x), 9.1, 0.05, '07-04 drop there'); close(15 * top, 7.7, 0.05, '07-04 worst power'); close(15 * 0.3, 4.5, 1e-9, '07-04 full short'); }
        set(page, { 'prot-mode': 'hiccup' }); slide(page, { 'prot-duty': 10, 'prot-ilim': 5 }); assert.match(at(page, 'prot-note'), /During each on period the full 5\.0 A flow, and the transistor takes 75\.0 W\. Compare that pulse with the SOA curve in the data sheet\.$/); assert.equal(at(page, 'prot-isc'), '0.50 A');
    }
    // 14-02. The drawn impedance has to meet the rating at 100 MHz, where the bead is specified.
    {
        const m = /const r = rdc \+ z100 \* ([\d.]+) \* fNorm[\s\S]*?const x = z100 \* ([\d.]+) \* fNorm/.exec(read(L(14, '02')));
        close(Math.hypot(m[1] / 2, m[2] / 2), 1, 1e-9, '14-02 impedance at 100 MHz'); has(L(14, '02'), 'Insertion loss at 100 MHz, 50 Ω source and load');
    }
    // 19-02. The standard value follows the calculation.
    {
        const page = open(19, '02'); page.context.calculateDivider(); const text = at(page, 'results'), r1 = /R1 Required: ([\d.]+)\s?kΩ/.exec(text), std = /nearest E24 value is ([\d.]+)\s?kΩ\. The output is then ([\d.]+)\s?V/.exec(text);
        assert(r1 && std, '19-02 result: ' + text); assert(Math.abs(std[1] / r1[1] - 1) < 0.06, '19-02 E24 value near ' + r1[1]);
        gone(L(19, '02'), '1.8k, 2.2k, 2.7k, 3.3k', '3.4 MHz', '100+ Mbps'); has(L(19, '02'), '20 to 100 Mbps, set by the supplies', 'Standard and fast mode I²C (100 and 400 kHz)', '24 Mbps push-pull, 2 Mbps open-drain', 'A small N-channel MOSFET such as the BSS138 links the low side and the high side of one open-drain line. A second signal needs a second MOSFET. The gate stays at 3.3 V.'); gone(L(19, '02'), 'can also shift a line in both directions');
        const { e24 } = page.context.RFMatch; for (const [vin, vout] of [[5, 3.3], [5, 1.8], [12, 3.3], [3.3, 1.8]]) { set(page, { vin: vin + 'V', vout: vout + 'V' }); page.context.calculateDivider(); const now = at(page, 'results'), want = page.context.AD.num('r2') * (vin / vout - 1); assert.equal(/That is above the voltage you asked for/.test(now), e24(want) < want * (1 - 1e-9), '19-02 note for ' + vin + ' V to ' + vout + ' V: ' + now); }
    }
    // 16-11. Ohm's law replaces a shielding formula without a source.
    {
        const page = open(16, '11'), text = at(page, 'sh-results'); assert.match(text, /Resistance of the whole shield 90 mΩ Hum voltage, I × R 90 µV/); close(20 * Math.log10(0.316), -10, 0.01, '16-11 line level'); close(1e3 * Math.sqrt(1 / (Math.PI * 60 * 4e-7 * Math.PI * 5.8e7)), 8.5, 0.05, '16-11 skin depth'); has(L(16, '11'), '50/60 Hz hum: Mains current in a ground loop', '100/120 Hz buzz: Rectifier ripple', 'The 1 mA and the 30 mΩ per meter are assumed.', 'Coverage is the share of the cable surface that the shield closes.'); close(20 * Math.log10(90e-6 / 0.316), -70.9, 0.05, '16-11 hum'); assert.match(text, /-70\.9 dB/); assert.match(text, /60 dB CMRR 90 nV/);
        set(page, { 'sh-current': '2m', 'sh-length': 10 }); page.context.calculateShielding(); assert.match(at(page, 'sh-results'), /I × R 600 µV/);
        gone(L(16, '11'), 'skinDepth', 'seDb', 'lengthFactor');
    }
    // 05-26. The emission coefficient approaches 2 and never reaches it.
    { const page = open('05', '26'); slide(page, { 'hc-ic': 500, 'hc-ic-peak': 10 }); assert.equal(at(page, 'hc-n'), '1.98'); slide(page, { 'hc-ic': 10, 'hc-ic-peak': 50 }); assert.equal(at(page, 'hc-n'), '1.17'); }
    // 06-10. Switching point of the sketch and of the square law.
    { const at4 = [(4 * 0.7 + 2.6) / 5, (2 * 0.7 + 2.6) / 3]; close(at4[0], 1.08, 0.001, '06-10 without the square root'); close(at4[1], 1.34, 0.01, '06-10 square law'); has(L('06', '10'), 'Vm is the switching point, where the output voltage equals the input voltage.', 'At Vm both transistors carry the same current, and it grows with the square of the gate voltage above the threshold.', 'down to 1.34 V'); }

    // Statements and tables.
    has(L(11, '02'), 'Highest gm/I', 'Relative noise voltage', 'The noise voltage is compared with the one at a bias current of 100 µA.', 'Weak inversion (subthreshold)'); { const page = open(11, '02'); for (const v of [1, 100, 333, 1000]) { slide(page, { 'pwr-ibias': v }); assert.equal(at(page, 'pwr-ibias-val'), v + ' µA'); } } gone(L(11, '02'), 'Lowest gm/I');
    assert.match(spaced(L(11, '04')), /Own noise Noise at the ADC input Sensor 1× e sensor G₁ × e sensor Preamp G₁ e amp G₁ × e amp Filter 1× e filter e filter ADC — e adc e adc /);
    has(L(11, '04'), 'Early gain amplifies the signal and the sensor noise alike. Their ratio stays the same.', 'Referred to the input, the noise of every later stage is divided by this gain. In the circuit below the first gain is 100, so the 10 µV of noise after that stage count as 0.1 µV at the input.', 'What gain cannot do'); close(1 + 99 / 1, 100, 1e-9, '11-04 first gain'); close(Math.hypot(2, 1, 0.5), 2.29, 0.005, '11-04 quiz'); close(Math.hypot(2, 1), 2.24, 0.005, '11-04 without the third'); src(L(11, '04'), 'expected: 2.29,', 'tolerance: 0.01,', 'If you got 3.5, you added the three values.'); assert(2.29 - 2.24 > 0.01 * 2.29, '11-04 accepts two sources');
    has(L(11, '03'), 'The prices are round numbers for practice, not quotes.', 'an assumed op-amp error of 0.01% (precision), 0.1% (standard) or 0.5% (basic)', 'At the start that is √(1² + 0.1²) = 1.00%, so the resistor decides.'); assert.equal(at(open(11, '03'), 'cost-acc'), '±1.00%'); gone(L(11, '03'), 'Expected Accuracy', 'LM358: $0.10');
    has(L('05', '14'), 'βtotal ≈ β₁ × β₂'); has(L('05', '27'), 'Transit-time limit of fT'); gone(L('05', '27'), 'Level 1-4');
    has(L('05', '26'), 'More base current lowers VCE(sat) but slows the turn-off', 'fT falls once IC passes IC,peak', 'β falls at high IC');
    { const page = open('05', 26); for (const [ic, peak, n, gm] of [[10, 50, 7 / 6, 0.01 / (7 / 6 * 0.026)], [500, 10, 101 / 51, 0.5 / (101 / 51 * 0.026)], [100, 50, 5 / 3, 0.1 / (5 / 3 * 0.026)]]) { slide(page, { 'hc-ic': ic, 'hc-ic-peak': peak }); close(parseFloat(at(page, 'hc-n')), n, 0.005, '05-26 n at ' + ic + ' mA'); const shown = at(page, 'hc-gm'), value = parseFloat(shown) * (/mS$/.test(shown) ? 1e-3 : 1); close(value, gm, gm * 1e-3, '05-26 gm at ' + ic + ' mA: ' + shown); } }
    src(L('03', '04'), 'The loop gain |A\\u03B2| is \\u221210 dB at the frequency where its phase is \\u2212180\\u00B0. What is the gain margin?', 'If the loop gain were +10 dB at this phase, the margin would be \\u221210 dB. A loop whose gain crosses 0 dB only once would then oscillate.');
    has(L('02', 14), 'OPA380, LTC6268-10'); src(L('02', 14), 'LTC6268-10 (4 GHz GBW, stable only at a noise gain of 10 or more)', 'Offset 25 µV at most, very low drift, good for DC');
    has(L('07', '04'), 'A limiter that starts earlier heats the transistor less.'); { const peak = knee => { let top = 0; for (let k = 0; k <= 1e4; k++) top = Math.max(top, 15 * (1 - k / 1e4) * (0.3 + 0.7 * Math.min(1, k / 1e4 / knee))); return top; }; close(peak(0.5), 7.74, 0.01, '07-04 half the supply'); assert(peak(0.8) < 6 && peak(1) < peak(0.8), '07-04 earlier foldback'); }
    has(L(11, '02'), 'For a MOSFET of fixed size in strong inversion the noise falls by only 1.2×.', 'It counts white noise only.'); close(2 ** 0.25, 1.2, 0.02, '11-02 strong inversion'); close(2 ** 0.5, 1.4, 0.02, '11-02 weak inversion');
    has(L(14, '02'), 'The impedance of a real bead falls again at still higher frequencies, so use the curve in its data sheet.', 'The calculation treats the bead as a pure resistance.');
    has(L(19, '02'), 'which can be as high as 1.5 V for the BSS138.', 'For push-pull signals only, not for I²C'); src(L('07', '01'), 'if its transistor sits on the same heatsink.');
    src(L(16, 11), 'Hum left after a balanced input with 60 dB CMRR', 'Half the cable length or half the shield resistance halves the voltage. A balanced input with 60 dB CMRR leaves a thousandth of it.', 'At 60 Hz the skin depth of copper is about 8.5 mm, far more than the thickness of a cable shield.'); close(10 ** (60 / 20), 1000, 1e-9, '16-11 CMRR');
    has(L(19, '05'), 'The fast transient in Lesson 22-4 is 50 ns wide', 'The voltage drop of that current, steady or at mains frequency'); has(L('07', '04'), 'Low stress in the safe operating area (SOA), can latch');
    src(L(11, '04'), 'A system has three uncorrelated error sources: 2%, 1% and 0.5%.'); src(L(16, '01'), 'Class AB spends a little power on a bias current at rest. Its crossover distortion is small.');
    src(L(23, '03'), '3.0 V multiplied by 1.02 gives 3.06 V. If you got 3.02, you added 2% as if it were 20 mV.', '0.02 × 3.0 V = 0.06 V, or 60 mV.', '20 ms + 150 ms = 170 ms. The delay counts from the crossing, not from zero.');
    { const table = read(L(11, 13)).split('θsa (°C/W)')[1].split('</table>')[0], rows = table.match(/<tr>[\s\S]*?<\/tr>/g); assert(rows.length >= 6, '11-13 heatsink table'); for (const row of rows) assert.equal(row.match(/<td/g).length, 3, '11-13 heatsink row: ' + row.replace(/\s+/g, ' ')); assert(!/[$$]\s*\d|cost/i.test(table), '11-13 states a cost'); src(L(11, 13), 'A cooler junction usually lasts longer. How much longer depends on the failure mechanism and the temperatures.'); }
    { const page = open(11, 13); set(page, { 'th-jc': 0 }); page.context.calculateThermal(); const zero = at(page, 'th-results'); set(page, { 'th-jc': 2 }); page.context.calculateThermal(); assert.notEqual(at(page, 'th-results'), zero, '11-13 replaces a typed zero for the part'); } has(L('06', '16'), 'Localized thermal runaway (hot spots)');
    has(L(16, '07'), 'The two outputs of LR2 (12 dB/octave) are 180° apart at every frequency. One driver then has to be connected with reversed polarity.');
    has(L(12, '10'), 'Z0 is the wave impedance of free space, 377 Ω. Zs is the sheet resistance of the shield, 1/(σ × t).', 'The formula above holds for a shield thinner than δ. A thicker one also absorbs the wave, by 8.7 × t/δ in dB.'); close(8.7 * 0.5 / 0.082, 53, 0.1, '12-10 absorption');
    has(L(19, '05'), 'Kilovolts, over in less than a microsecond', 'A voltage that rises until something conducts', 'The full voltage of the wrong wire, for as long as it stays connected'); close(0.5 * 150e-12 * 4000 ** 2 * 1e3, 1.2, 1e-9, '19-05 stored energy'); close(2000 / 2, 1000, 1e-9, '19-05 surge'); gone(L(19, '05'), '±200-500V', '×10-100 VCC', '±50-500V');
    has(L(19, '06'), 'with a 4.5 V supply it is at least 0.4 V, typically 0.9 V'); has(L(10, '02'), 'Rule of thumb for aluminum capacitors with a liquid electrolyte: Life doubles for every 10 °C', '2000 h at 105 °C becomes 8000 h at 85 °C and 32,000 h at 65 °C.', 'so this part would have to stay at 50 °C or below'); const life = t => 2000 * 2 ** ((105 - t) / 10); assert.deepEqual([life(85), life(65)], [8000, 32000]); assert(life(50) >= 87600 && life(51) < 87600 && 10 * 8760 === 87600, '10-02 ten years');
    has(L('07', '04'), 'Foldback, short-circuit current (% of Ilimit)', 'Hiccup, share of time on (%)', 'Allowed dissipation (W)', 'Largest dissipation', 'Against the allowed dissipation', 'a full short puts 15 W into the output device. Foldback to 30% of the limit cuts that to 4.5 W. The worst case is then an output of 5.9 V, with 7.7 W.', 'In this model foldback lowers the limit once the output falls below half the supply.');
    for (const id of ['prot-fold', 'prot-duty', 'prot-pmax']) assert(read(L('07', '04')).includes('<input type="range" id="' + id + '"'), '07-04 has no slider ' + id);
    src(L('07', '04'), 'const iout = limitAt(m, i / N, ilim'); assert(fs.readFileSync(path.join(ROOT, 'assets/lesson-plots.js'), 'utf8').includes("const fold=number('prot-fold')/100,duty=number('prot-duty')/100;"), '07-04 the plot has to follow the two sliders');
    has(L(11, '03'), 'Resistors, example prices0.1%: $0.10, 1%: $0.01'.replace('prices0', 'prices 0')); has(L('05', '26'), 'It follows β = βscale / (1 + IC / IC,peak), so β has fallen to half at IC,peak.', 'It is 1 at low current, 1.5 at the knee and approaches 2 far above it.'); src(L(11, '04'), 'Without the 0.5% source the total would still be 2.24%.');
    src(L(12, '10'), 'This meets the requirement with no margin. For the usual 6 dB of margin the filter would need 46 dB.', 'This is only the absorption. The reflection loss comes on top.'); has(L(19, '01'), 'The noise margin is the interference voltage a link can take before a level is misread');
    has(L(19, '05'), 'Lesson 25-14 finds the energy stored before an ESD, 1.2 mJ for 150 pF at 4 kV.', 'There 2 kV behind 2 Ω drive 1 kA into a short.'); assert(spaced(L(19, '05')).includes('Threat Source What reaches the input'), '19-05 table head');
    src(L('07', '01'), "hint: 'The resistor has to drop two VBE.'", 'R = 1.3 V / 10 mA = 130 Ω.'); src(L(14, '02'), "hint: 'P = I² × R'");
    // Prices without a date or a source are gone. A rank stays true for longer.
    for (const file of [L(11, 13), L('07', '08')]) { assert(!/<td>\$[\d.]/.test(read(file)), file + ' states a price without a date'); }
    has(L('07', '08'), 'Relative cost'); has(L(11, 13), 'The rows usually run from the cheapest to the most expensive.');
    { const page = open(11, 13); set(page, { 'th-ta': 0, 'th-cs': 0 }); page.context.calculateThermal(); const text = at(page, 'th-results'); assert.match(text, /Ambient temperature 0 °C/, '11-13 replaces a typed zero'); assert.match(text, /Max total θja 25\.0 °C\/W Required θsa 23\.0 °C\/W/); }
    gone(L('02', 14), 'low cost)');
}

// The header comment in curriculum.js must match the catalogue below it.
const catalogue = fs.readFileSync(path.join(ROOT, 'assets/curriculum.js'), 'utf8');
const CURRICULUM = new Function('window', 'document', 'localStorage',
    catalogue + '\n;return window.CURRICULUM;')({}, undefined, undefined);
// Release Q: timers, watchdogs, clocks, pins, debouncing and terminations. Every printed number is worked out again here.
{
    const plain = s => s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&micro;/g, 'µ').replace(/\s+/g, ' ');
    const spaced = file => plain(read(file).replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<\/?(?:sub|sup|strong|a|em)\b[^>]*>/g, '').replace(/<[^>]+>/g, ' '));
    const says = (file, ...parts) => { const text = spaced(file); for (const p of parts) assert(text.includes(p), file + ' does not say: ' + p); };
    const block = (file, id) => { const t = read(file), i = t.indexOf("id: '" + id + "'"); assert(i > 0, file + ' has no question ' + id); const end = t.indexOf('\n            }', i); return t.slice(i, end); };
    const answer = (file, id) => +block(file, id).match(/(?:expected|correctAnswer): (-?[\d.]+)/)[1];
    const asks = (file, id, ...parts) => { for (const p of parts) assert(block(file, id).includes(p), file + ' ' + id + ' does not say: ' + p); };
    const near = (value, exact, rel, name) => assert(Math.abs(value - exact) <= rel * Math.abs(exact), name + ': ' + value + ' is not ' + exact);
    const out = (page, id) => { const el = page.document.getElementById(id); return plain(el.innerHTML.replace(/<[^>]+>/g, ' ')); };
    const put = (page, fn, values) => { for (const [id, v] of Object.entries(values)) page.document.getElementById(id).value = String(v); page.context[fn](); };
    const { log, log2, exp, tanh } = Math;

    { // 9-13
        const f = 'module-09/lesson-13.html', page = render('lessons/' + f), go = v => { put(page, 'calculatePWM', v); return out(page, 'pwm-results'); };
        assert.equal(16e6 / 20e3, 800); near(9.64, log2(800), 5e-4, '9-13 edge'); near(8.65, log2(401), 1e-3, '9-13 center'); near(6.64, log2(16e6 / 8 / 20e3), 1e-3, '9-13 prescaler 8');
        assert.equal(16e6 / 50, 320000); assert.equal(16e6 / 8 / 50, 40000); near(6.25e-3, 5 / (4 * 20e3 * 0.01), 1e-9, '9-13 ripple'); near(6.25e-3, 5 / 800, 1e-9, '9-13 step'); near(7.38, log(1600), 1e-3, '9-13 settling'); near(4.69e-3, 5 * 0.25 * 0.75 / (20e3 * 0.01), 1e-3, '9-13 ripple at 25%'); near(6.25e-3, 5 * 0.5 * 0.5 / (20e3 * 0.01), 1e-9, '9-13 ripple at 50%'); near(8, 0.01 * 800, 1e-9, '9-13 supply'); near(9, 100 * (1 - 100 / 110), 0.02, '9-13 load');
        [62.5e3, 7.81e3, 977, 244, 61].forEach((v, i) => near(v, 16e6 / 256 / [1, 8, 64, 256, 1024][i], 2e-3, '9-13 fixed TOP')); assert.equal(4096 * 100e3, 409.6e6); near(3.9e3, 16e6 / 4096, 2e-3, '9-13 interview');
        says(f, 'So TOP = 799.', 'So TOP = 400. The number that sets the duty cycle can be anything from 0 to 400. That makes 401 duty cycles, or log₂(401) = 8.65 bits, and one step is 0.25%.', 'With 8 only 100 counts are left in a period, or 6.64 bits. So use the smallest prescaler that fits. Switch back to edge-aligned and ask for 6 bits to see this setting.', 'It is V × D × (1 − D) / (f × RC), where D is the duty cycle.', 'A supply 1% high makes the output 1% high. Near full scale that is 8 steps.', 'With R = 10 kΩ a load of 100 kΩ lowers it by 9%.', 'This is called shoot-through.', 'A sample taken in the middle of the period gives its average, not a peak or a valley.', 'Both have the same frequency here.', 'It goes down by about one bit.', '16 MHz / 50 Hz = 320,000 counts are too many for 16 bits.', '5 V / (4 × 20 kHz × 10 ms) = 6.25 mV peak to peak.', 'That takes ln(1,600) = 7.38 time constants, or 74 ms.', 'The ripple falls to 0.625 mV, and the settling time grows to 738 ms.', 'From 16 MHz the edge-aligned ones are 62.5 kHz, 7.81 kHz, 977 Hz, 244 Hz and 61 Hz.', 'At 25% the formula gives 4.69 mV here.', '4,096 counts in each period, 100,000 periods each second: 409.6 MHz.', 'An assumed 500 ns is 1% of a 50 µs period, and there are two gaps in each period.');
        let t = go({ 'pwm-fclk': '16M', 'pwm-presc': 'list' }); assert.match(t, /Prescaler \(divides the timer clock\) 1 .*9\.6 bits \( ?800 steps\).*One step of the average voltage 6\.25 mV Ripple at 50% duty, peak to peak 6\.25 mV Time to settle within half a step 73\.78 ms/);
        assert.match(go({ 'pwm-bits': '6' }), /clock\) 8 Counts per period 100 counts .*6\.6 bits/); go({ 'pwm-bits': '10' }); assert.match(go({ 'pwm-mode': 'center' }), /Counts in each direction 400 counts .*8\.6 bits \( ?400 steps/); assert.match(go({ 'pwm-mode': 'edge', 'pwm-fpwm': '50', 'pwm-bits': '15' }), /clock\) 8 Counts per period 40000 counts/);
        t = go({ 'pwm-fpwm': '20k', 'pwm-bits': '10', 'pwm-c': '10u' }); assert.match(t, /peak to peak 625 µV Time to settle within half a step 737\.8 ms/);
        for (const p of [1, 8, 64, 256, 1024]) { const fpwm = 16e6 / p / 1200; assert.match(go({ 'pwm-fpwm': fpwm, 'pwm-c': '1u' }), new RegExp('clock\\) ' + p + ' Counts per period 1200 '), '9-13 prescaler ' + p); }
        near(5 * tanh(1 / (4 * 50 * 0.01)), 2.311, 1e-3, '9-13 short RC'); put(page, 'calculatePWM', { 'pwm-fpwm': '0.1' }); assert.equal(page.document.getElementById('pwm-results').textContent, 'No prescaler in this list is large enough for this frequency. Use a slower timer clock.');
        put(page, 'calculatePWM', { 'pwm-fpwm': '0' }); assert.equal(page.document.getElementById('pwm-results').textContent, 'Enter positive values. The resolution must be a whole number of bits.');
        near(answer(f, 'pwm4'), log2(8e6 / 25e3), 1e-3, 'pwm4'); near(7.32, log2(160), 1e-3, 'pwm4 slip'); asks(f, 'pwm4', 'If you got 9, you gave the size of a register that can hold 320.', 'If you got 7.32, you used the center-aligned count of 160.');
    }
    { // 9-14
        const f = 'module-09/lesson-14.html', page = render('lessons/' + f), go = v => { put(page, 'calculateCapture', v); return out(page, 'icap-results'); };
        near(32.8e-3, 65536 / 2e6, 2e-3, '9-14 overflow'); near(30.5, 2e6 / 65536, 2e-3, '9-14 slowest'); assert.equal(200000 - 3 * 65536, 3392); near(262e-3, 65536 * 64 / 16e6, 2e-3, '9-14 prescaler 64'); near(3.8, 16e6 / 64 / 65536, 5e-3, '9-14 lower limit'); assert.equal(16 / 2.5, 6.4); assert.equal(4 / 16e6 * 1e9, 250); assert.equal(0.02 * 1000 / 0.5, 40); near(4.1e-3, 65536 / 16e6, 2e-3, '9-14 no prescaler'); near(244, 16e6 / 65536, 2e-3, '9-14 no prescaler, limit'); near(20, 0.01 / (1 / 1e-3) / 0.5e-6, 1e-9, '9-14 trigger error'); assert.deepEqual([0.02 / 100e-6, 0.02 / 10e-6].map(Math.round), [200, 2000]);
        { const caught = w => { const seen = new Set(); for (let x = 1; x <= 1000; x++) seen.add(Math.floor((x / 16 + w) / 62.5) - Math.ceil(x / 16 / 62.5) + 1); return [Math.min(...seen), Math.max(...seen)]; }; assert(caught(187)[1] < 4 && caught(251)[0] >= 4 && caught(200)[0] < 4 && caught(200)[1] >= 4, '9-14 noise filter'); }
        says(f, 'One tick more or less is 1/2,000 = 0.05%, or 0.5 Hz.', 'One tick is now 5 ppm, or 0.005 Hz.', '200,000 ticks are 3 × 65,536 and 3,392 more. The counter starts over 3 times on the way, or 4 times when it starts close to its end.', 'One edge more or less is 1%, or 10 Hz.', 'good to ±2% at 3 V and 25 °C, and to ±14% over supply and temperature.', 'The internal RC oscillator of this part runs at 8 MHz.', 'That is 40 times the 0.5 Hz of step 2. Enter 20000 ppm, without a comma, to see it.', 'One period must end before the counter comes back to the same count, if you do not count overflows: 1 / 32.8 ms = 30.5 Hz.', '10 mV of noise on an edge that rises 1 V in 1 ms move it by 10 µs, or 20 ticks of 0.5 µs.', 'A pulse shorter than three clock cycles is never seen. One longer than four always passes.', 'One run lasts 65,536 / 16 MHz = 4.1 ms, so 244 Hz.', 'One step is then 64 times coarser.', 'so it is 200 to 2,000 times better.', 'Section 16.3 gives the limit for an external clock.', 'Choose the larger count', 'so one tick is 5 ppm of the result, or 0.0005%.', 'The difference is right as long as fewer than 65,536 ticks lie between them.', 'which delays each edge by four clock cycles, 250 ns at 16 MHz.', 'which is 6.4 MHz here.', 'Then a tick is 4 µs, a run lasts 262 ms and the limit is 3.8 Hz.');
        let t = go({ 'icap-fclk': '2M', 'icap-clkppm': '20000' }); assert.match(t, /per measurement 2,000 .*±0\.05% , or ±0\.5 Hz Error of the timer clock adds up to ±20 Hz/); assert(!/What to watch/.test(t), '9-14 shows an empty list');
        assert.match(go({ 'icap-method': 'average' }), /200,000 .*±0\.0005% , or ±0\.005 Hz.*starts over at least 3 times in this run/); assert.match(go({ 'icap-method': 'direct' }), /counted 100 .*±1% , or ±10 Hz/); assert.match(go({ 'icap-method': 'period', 'icap-fclk': '72M' }), /starts over at least once in this run/);
        put(page, 'calculateCapture', { 'icap-fin': '0' }); assert.equal(page.document.getElementById('icap-results').textContent, 'Enter positive values. The number of periods must be a whole number.');
        near(answer(f, 'icap4'), 2000 / (4e6 / 2e3), 1e-9, 'icap4'); asks(f, 'icap4', 'If you got 0.05, you gave the step in percent. If you got 2,000, you gave the counts. If you got 250, you gave the tick in nanoseconds.');
    }
    { // 9-12
        const f = 'module-09/lesson-12.html', page = render('lessons/' + f), go = v => { put(page, 'calculateWDT', v); return out(page, 'wdt-results'); };
        near(2.25, 0.9 / 0.4, 1e-9, '9-12 margin'); near(2.8, 2.5 + 0.3, 1e-9, '9-12 restart'); near(0.36, 131072 / 180e3 / 2, 0.02, '9-12 kick'); near(1.02, 131072 / 128e3, 5e-3, '9-12 nominal'); near(0.728, 131072 / 180e3, 1e-3, '9-12 fast'); near(1.725, 131072 / 76e3, 1e-3, '9-12 slow'); near(56, 90 / 1.6, 0.005, '9-12 shortest'); near(156, 250 / 1.6, 0.005, '9-12 longest');
        says(f, 'The data sheet gives 0.9 s at least, 1.6 s typical and 2.5 s at most. These limits hold at 25 °C. The table gives none for other temperatures.', 'At 25 °C you can promise 2.5 s.', 'I would kick at least every 0.36 s, which leaves a factor of 2. I can promise a reset 1.725 s after the last kick.', 'An output that the hung software left on stays on until the reset, here for up to 2.5 s. During the reset pulse of up to 0.3 s, and until the software sets them up again, the pins of an ATmega328P float, so a load needs a resistor that holds it off.', 'A TPS3823 with an open input waits until the software drives the pin.', 'It is active-low, which means that a low level resets the processor.', 'So the processor starts again 2.8 s after the hang at the latest.', 'so the timeout lies between 0.728 s and 1.725 s.', 'accepts a kick between 9.46 ms and 200 ms after the last one', 'If the start-up code then needs longer than the shortest timeout before its first kick, the system resets again and again.', 'The TPS3823 turns its watchdog off when its input WDI is open.', '1.6 s typical (0.9 s to 2.5 s)');
        assert.match(go({ 'wdt-window': 'yes' }), /Fastest pass of the loop 5 ms Slowest pass of the loop 15 ms .*needed 30 ms .*at least 53\.6 ms .*below 5 ms, its spread included .*Soonest, when it hangs just before a kick 15 ms Latest, when it hangs right after a kick 83\.6 ms/); assert.match(go({ 'wdt-window': 'no', 'wdt-loop': '400', 'wdt-var': '0', 'wdt-margin': '2.25' }), /needed 900 ms .*at least 1610 ms .*before a kick 500 ms .*after a kick 2510 ms/); assert(!/time-out/i.test(read(f)), '9-12 spells timeout in two ways');
        assert(!/Recommended kick/.test(read(f)), '9-12 still recommends a kick time'); put(page, 'calculateWDT', { 'wdt-var': '150' }); assert.match(page.document.getElementById('wdt-results').textContent, /^Enter a positive loop time/);
        near(answer(f, 'wdt4'), 32768 / 180, 1e-3, 'wdt4'); near(256, 32768 / 128, 1e-9, 'wdt4 nominal'); near(431, 32768 / 76, 1e-3, 'wdt4 slowest'); asks(f, 'wdt4', 'If you got 256, you used the nominal 128 kHz. If you got 431, you used the slowest oscillator');
    }
    { // 9-11
        const f = 'module-09/lesson-11.html', page = render('lessons/' + f), go = v => { put(page, 'calculateRTC', v); return out(page, 'rtc-results'); }, slow = d => 0.035 * d * d, day = 0.0864;
        near(14, slow(20), 1e-9, '9-11 20 °C away'); near(1.73, 20 * day, 2e-3, '9-11 fast'); near(51.8, 20 * day * 30, 1e-3, '9-11 fast month'); near(2.94, 34 * day, 1e-3, '9-11 slow'); near(88.1, 34 * day * 30, 1e-3, '9-11 slow month'); near(148, slow(65), 1e-3, '9-11 outdoors'); near(12.8, slow(65) * day, 2e-3, '9-11 outdoors a day');
        near(19.68, 17 / 0.864, 3e-4, '9-11 loss'); near(1.017, 2e6 / (32768 * 60), 1e-3, '9-11 trim step'); near(19.33, 19 * 1.01725, 3e-4, '9-11 trim'); near(0.9, (17 / 0.864 - 19 * 1.01725) * day * 30, 0.02, '9-11 rest'); near(187500, 225e3 / 1.2, 1e-9, '9-11 cell'); near(21, 187500 / 8766, 0.02, '9-11 years'); near(4.5, 0.02 * 225, 1e-9, '9-11 self-discharge'); near(10.5, 1.2e-3 * 8766, 2e-3, '9-11 chip'); near(15, 225 / (4.5 + 10.5), 1e-9, '9-11 both'); { const c = 0.0385, at = t => 11 + c * 25 - c * (t - 20) ** 2; near(59, -at(50) * day * 30, 5e-3, '9-11 spread of the curve'); near(11, at(25), 1e-9, '9-11 trimmed at 25 °C'); }
        near(13, 0.9 * slow(20), 0.04, '9-11 least at 0 °C'); near(35, 1.1 * slow(30), 0.015, '9-11 most at 0 °C'); near(23, 60 / 2.592, 0.01, '9-11 a minute'); near(41.9, 20 + slow(25), 1e-3, '9-11 logger'); near(109, (20 + slow(25)) * 2.592, 5e-3, '9-11 logger month'); near(28, 11 * 2.592, 0.02, '9-11 logger trimmed');
        says(f, 'So temperature never makes this clock fast.', 'It is slow both times, and by the same amount: 0.035 × 20² = 14 ppm, about 1.2 s a day.', '+20 ppm is 1.73 s a day, or 51.8 s in 30 days. −34 ppm is 2.94 s a day, or 88.1 s in 30 days.', 'So 19 steps correct 19.33 ppm. The other 0.35 ppm cost 0.9 s in 30 days', '225 mAh / 1.2 µA = 187,500 h, or 21 years.', 'Its data sheet gives 2% a year at 20 °C. That is 4.5 mAh a year, next to 10.5 mAh for the chip, so the sum falls to 15 years. The sheet promises only 5 years of shelf life, and that in storage near 20 °C.', 'With the turnover at 20 °C and a coefficient 10% high, the clock still loses 59 s in 30 days at 50 °C.', 'trim the clock so that it runs fast at 25 °C by half of its largest loss.', '±2 ppm from 0 °C to 40 °C', 'At 0 °C that means a loss between 13 ppm and 35 ppm.', 'With the tolerance it is 41.9 ppm, or 109 s.');
        assert.match(go({ 'rtc-age': '0' }), /Error \+20\.0 ppm −34\.0 ppm In a day \+1\.73 s −2\.94 s In 30 days \+51\.8 s −88\.1 s/); assert.match(go({ 'rtc-xtal': '0', 'rtc-time': '1' }), /Error \+0\.0 ppm −14\.0 ppm In a day \+0\.00 s −1\.21 s/); put(page, 'calculateRTC', { 'rtc-temp': '0' }); assert.match(page.document.getElementById('rtc-results').textContent, /^Enter a positive number of days\. The other values may be zero, but not all of them/);
        assert.match(go({ 'rtc-xtal': '20', 'rtc-temp': '20', 'rtc-age': '3', 'rtc-time': '30' }), /within 1 s Every 7\.5 hours To stay within 1 min Every 18 days/);
        for (const [xtal, temp] of [[20, 0], [5, 3], [100, 60], [1, 0], [37, 11]]) { const t = go({ 'rtc-xtal': xtal, 'rtc-temp': temp, 'rtc-age': '0' }), loss = (xtal + slow(temp)) * day, hours = [...t.matchAll(/Every ([\d.]+) (hours|days)/g)].map(m => m[1] * (m[2] === 'days' ? 24 : 1)); [1, 60].forEach((limit, i) => { const off = hours[i] / 24 * loss; assert(off <= limit * (1 + 1e-9) && off > 0.88 * limit, '9-11 interval for ' + xtal + ' ppm: ' + off + ' s of ' + limit); }); }
        near(answer(f, 'rtc1'), 50 * day, 1e-9, 'rtc1');
        near(answer(f, 'rtc4'), slow(40), 1e-9, 'rtc4'); near(1.4, 0.035 * 40, 1e-9, 'rtc4 no square'); near(7.9, slow(15), 5e-3, 'rtc4 15 °C'); near(3.5, slow(10), 1e-9, 'rtc4 10 °C'); asks(f, 'rtc4', 'If you got 1.4, you forgot the square. If you got 7.9, you used 15 °C as the distance. If you got 3.5, you subtracted 15 from 25.');
    }
    { // 9-10
        const f = 'module-09/lesson-10.html', mtbf = (T, t, T0, clk = 25e6) => exp(T * t) / (clk * 1e4 * T0), more = (T, T0) => exp(T * 25) / (25e6 * T0), year = 3.156e7;
        near(7.2e10, exp(25), 1e-3, '9-10 e^25'); near(33100, mtbf(1, 25, 8.7e-6), 2e-3, '9-10 ALS'); near(2.6, mtbf(0.55, 25, 1.46e-6), 0.02, '9-10 HC'); near(936600, exp(13.75), 1e-3, '9-10 HC exponent'); near(9.1e22, mtbf(2.8, 25, 1.1e-4), 0.01, '9-10 AC'); near(3e15, mtbf(2.8, 25, 1.1e-4) / year, 0.05, '9-10 AC years');
        near(3.3e8, more(1, 8.7e-6), 0.01, '9-10 ALS factor'); near(350000, mtbf(1, 25, 8.7e-6) * more(1, 8.7e-6) / year, 0.02, '9-10 ALS years'); near(25700, more(0.55, 1.46e-6), 2e-3, '9-10 HC factor'); near(18, mtbf(0.55, 25, 1.46e-6) * more(0.55, 1.46e-6) / 3600, 0.02, '9-10 HC hours'); near(2e39, mtbf(0.55, 185, 1.46e-6, 5e6), 0.07, '9-10 HC at 5 MHz'); near(0.25, 10 / 40, 1e-9, '9-10 short pulse'); near(218, 25e6 * 8.7e-6, 3e-3, '9-10 two rules'); near(1 / 500, 1 - exp(-7 / 3652.5), 0.05, '9-10 first week'); near(2.3, log(10), 2e-3, '9-10 ten times');
        const gray = n => (n ^ (n >> 1)).toString(2).padStart(4, '0'); assert.deepEqual([gray(3), gray(4)], ['0010', '0110']);
        says(f, 'The MTBF is 33,100 s, about 9 hours.', 'gives 2.6 s.', 'gives 9.1 × 10²² s, about 3 × 10¹⁵ years.', 'so 9 hours become about 350,000 years. For HC it is 25,700, so 2.6 s become 18 hours.', 'The HC flip-flop then reaches 2 × 10³⁹ s.', 'From 3 to 4 binary changes three bits, 0011 to 0100. Gray code changes one, 0010 to 0110.', 'Twice the data rate halves the MTBF, but twice the settling time squares eT × t.', 'Two flip-flops give one interval, three give two. It adds up all intervals.', 'A flip-flop is a one-bit memory. At each rising clock edge it copies its input to its output and holds it until the next edge.', 'With the ALS constants this product is 218, so that would give a result 218 times larger.', 'The product is then below 1, and its result is smaller than that of TI. With three flip-flops at the starting values it is 50 times smaller.', 'Drop the digit that sticks out on the right. Where the two rows differ, the Gray code has a 1. An empty place counts as 0.', 'With an MTBF of ten years, about 1 unit in 500 fails in the first week.', 'meets a clock edge in only 25% of all cases.', 'so every extra 2.3 τ makes it ten times longer.', 'So it may stop too early, but it never overwrites a word.', 'So it may wait too long, but it never reads a word that is not there.', 'TI counts them from the clock edge, so the delay of the flip-flop is already inside.', 'TI uses the frequency of the signal.', 'That is still more than one failure a day.');
        { const page = render('lessons/' + f); put(page, 'calculateMTBF', {}); assert.match(out(page, 'cdc-results'), /settling time ≈ 4900 ps in 1 interval\./); const two = page.context.calculateMTBF(); page.document.getElementById('cdc-nff').value = '3'; near(4900 / 50 / Math.LN10, page.context.calculateMTBF() - two, 1e-9, '9-10 third flip-flop in the calculator'); assert.match(out(page, 'cdc-results'), /9800 ps in 2 intervals\./); }
        near(answer(f, 'cdc4'), exp(5), 5e-3, 'cdc4'); asks(f, 'cdc4', 'If you got 5, you took the growth as linear. If you got 32, you used 2 as the base. If you got 100,000, you used 10.');
    }
    for (const [f, ...parts] of [
        ['module-09/lesson-10.html', 'The shaded window spans setup and hold around the rising clock edge.', 'tw is the window, a short time around the clock edge in which a change does harm.', 'its window must be shorter than one clock period. Here T0 is 1.46 µs and the period is 40 ns.', 'The code must come straight from flip-flops. And the delays of its wires must differ by less than one clock period of the sending side.', 'It is not a time that you could see on a scope. For the 74AS family it is 1,400 s.', 'Where the two rows differ, the Gray code has a 1.', 'Equations 15 and 16 in section 5 use the same clock and data rate. The list above them prints 10 MHz and 25 ns, which does not fit.'],
        ['module-09/lesson-11.html', 'DS3231 ±2 ppm from 0 °C to 40 °C', 'Can be trimmed. Load capacitors for the crystal are built in', 'The upper pin, VCC, takes the main supply. The lower pin, VBAT, takes the coin cell.', 'Suppose a test shows that another clock loses 17 s in 10 days.', 'To check, enter a crystal accuracy of 0, an aging of 0 and 1 day.'],
        ['module-09/lesson-12.html', 'Enter 400 ms, 0% and a margin of 2.25 to follow along.', 'A timer interrupt is a short piece of code that the hardware starts at fixed times, even while the main loop hangs. When it does the kick, nobody notices the hang.'],
        ['module-09/lesson-13.html', 'so it hides the smallest change of the duty cycle. The two are equal only for this RC of 10 ms.', 'Call the output settled when it is within half a step of its final value. After a jump over the whole range that is 1/1,600 of the range.', 'Its list is the one of Timer1.', 'Section 4.1 measures the average motor current in the middle of a center-aligned period.'],
        ['module-09/lesson-14.html', 'The 3,000 counts between two captures give 3 ms with a 1 MHz timer.', 'Choose Period (N average) and then Direct counting, and leave the 100 as it is.', 'Too many overflows. One does no harm.'],
        ['module-19/lesson-04.html', 'In is a signal from outside, and Rs is a resistor that you add. The two diodes sit inside the chip at its pin.', 'D1 conducts from the pin to the positive supply. D2 conducts from ground to the pin.', 'A signal on the pin of a chip without supply can also feed its supply line through D1.', 'An absolute maximum is not a working value.', 'Six LEDs sit on six pins of one group, called C0 to C5, and take 20 mA each.'],
        ['module-19/lesson-08.html', 'the overshoot reaches its full size. A shorter trace rings too, only less. So check the receiver when the time one way is more than a fifth of the edge.', 'trise is the whole edge, from 0% to 100%. A rise time from 10% to 90% is shorter, so multiply it by 1.25 first.', 'Both rows are for a board with εr = 4.6.', 'A microstrip is faster because a part of its field runs through the air.', 'Table 2 gives the delay of the stripline and of two narrow microstrips, 5.8 and 5.9 ns/m. A wider trace of 50 Ω is a little slower.', 'The driver runs from 3.3 V and has an output resistance of 25 Ω. The trace is a microstrip of 50 Ω and 150 mm.'],
        ['module-19/lesson-09.html', 'The threshold itself can lie anywhere in a range of 1.55 V, so 33 mV do not matter.', 'Its supply current also rises meanwhile, by up to several milliamperes.'],
    ]) says(f, ...parts);
    asks('module-09/lesson-12.html', 'wdt3', 'A fault stops the whole microcontroller. Which advantage of an external watchdog chip counts now?', 'It does not depend on the microcontroller'); asks('module-09/lesson-14.html', 'icap3', "'Frequency and duty cycle'"); asks('module-19/lesson-04.html', 'led-resistor', 'If you got 220, you left out the voltage of the LED.'); asks('module-19/lesson-08.html', 'series-calc', 'If you got 50, you left out the driver.'); asks('module-19/lesson-09.html', 'rc-debounce', 'If you got 2,000, you used 10 Ω and not 10 kΩ. If you got 0.000002, you gave the answer in farads.');
    for (const label of ['Count edges for 1 s', 'Time one period, 125 ms']) assert(read('module-09/lesson-14.html').includes('"' + label + '"'), '9-14 drawing: ' + label);
    assert(/"Time since the last service"[^]*line\(18, 112, 302, 112[^]*"timeout"/.test(read('module-09/lesson-12.html')), '9-12 drawing shows where the timer runs out');
    for (const [label, half] of [['Clock', 20], ['Asynchronous data', 62], ['Possible output', 54]]) { const at = new RegExp('text\\((\\d+), \\d+, "' + label + '"').exec(read('module-09/lesson-10.html')); assert(at && at[1] - half > 154 && +at[1] + half < 320, '9-10 label on the edge of the window: ' + label); }
    assert(read('module-09/lesson-12.html').includes('text(41, 107, "timeout"'), '9-12 label touches the ramp');
    { // 19-4
        const f = 'module-19/lesson-04.html', page = render('lessons/' + f), go = v => { put(page, 'calculateGPIO', v); return out(page, 'gpio-results'); };
        near(45, 0.9 / 0.02, 1e-9, '19-4 high side'); near(40, 0.8 / 0.02, 1e-9, '19-4 low side'); near(8.7e-3, 3 / 345, 1e-3, '19-4 worst'); near(70, (3 - 2.3) / 0.01, 1e-9, '19-4 at 3 V'); near(5.9e-3, 1 / 170, 5e-3, '19-4 worst at 3 V'); assert.equal(6 * 20, 120); assert.equal(6 * 16, 96); near(3.3, 0.6 * 5.5, 1e-9, '19-4 5.5 V'); near(1.98, 0.6 * 3.3, 1e-9, '19-4 3.3 V supply'); near(1.2, 3.2 - 1.98, 0.02, '19-4 3.3 V margin'); near(0.07, 7 / 100, 1e-9, '19-4 clamp current'); near(220, 3.3 / 0.015, 1e-9, 'led slip'); near(answer(f, 'led-resistor'), 1.5 / 0.015, 1e-9, 'led-resistor'); near(0.25e-3, 5 / 20e3, 1e-9, '19-4 pull-up'); near(5e-6, 50e3 * 100e-12, 1e-9, '19-4 line'); near(0.05, 1e-6 * 50e3, 1e-9, '19-4 leakage');
        says(f, 'It loses at most 0.9 V, as if up to 0.9 V / 20 mA = 45 Ω sat inside the pin.', 'In the worst case 1 V / 170 Ω = 5.9 mA flow.', 'In the worst case I = 3 V / (300 + 45) Ω = 8.7 mA. That is 13% low', 'The worst case is 1 V / 170 Ω = 5.9 mA, 41% low.', 'the data sheet allows only 100 mA for this group. With 16 mA each the sum is 96 mA.', 'The margin is 0.2 V.', 'With a 3.0 V supply the gate gives 2.9 V, and the margin is −0.1 V.', 'At least 4.1 V at 20 mA (5 V supply), 2.3 V at 10 mA (3 V supply)', 'At most 0.8 V at 20 mA (5 V supply), 0.5 V at 5 mA (3 V supply)', 'At least 0.6 × VCC', 'Do not do this with a GPIO pin. If the software makes it an output by mistake, a large current flows.', 'The data sheet names 1 mA through it as the absolute maximum at 5 V.', 'because (12 − 5) V / 100 kΩ = 0.07 mA.', 'its input needs only 1.98 V and the margin is 1.2 V.', 'gives up to several milliamperes for each input.', 'enter 3 V, 2.0 V, 10 mA, 70 Ω and 10 mA.', '40 mA for one pin, 200 mA through the supply pins');
        assert.match(out(page, 'gpio-results'), /ideal pin: 300 Ω Current with the worst-case pin: 8\.696 mA, 13% less than you want .*30 mW/); assert.match(go({ 'gpio-vcc': '3V', 'gpio-rpin': '70' }), /100 Ω Current with the worst-case pin: 5\.882 mA, 41% less/); asks(f, 'led-resistor', 'Treat the pin as ideal.'); assert.match(go({ 'gpio-iled': '30mA' }), /promises an output voltage only up to 20 mA\. Use a transistor/); assert.match(go({ 'gpio-vf': '3.2' }), /so it stays dark/);
        near(answer(f, 'pin-resistance'), (3.3 - 2.4) / 0.004, 1e-9, 'pin-resistance'); near(600, 2.4 / 0.004, 1e-9, 'pin slip'); near(825, 3.3 / 0.004, 1e-9, 'pin slip'); asks(f, 'pin-resistance', 'If you got 600, you divided the output voltage and not the loss. If you got 825, you divided the supply voltage.');
    }
    { // 19-9
        const f = 'module-19/lesson-09.html', page = render('lessons/' + f), go = v => { put(page, 'calculateDebounce', v); return out(page, 'db-results'); }, fall = v => log(4.5 / v), rise = v => log(4.5 / (4.5 - v));
        near(0.608, fall(2.45), 1e-3, '19-9 press'); near(0.422, rise(1.55), 1e-3, '19-9 release'); near(32.9, 20 / fall(2.45), 1e-3, '19-9 RC'); near(47.4, 20 / rise(1.55), 1e-3, '19-9 sum'); [20.1, 34.1, 53.1].forEach((v, i) => near(v, 33 * fall([2.45, 1.6, 0.9][i]), 2e-3, '19-9 press spread')); [20.3, 38.9, 57.1].forEach((v, i) => near(v, 48 * rise([1.55, 2.5, 3.13][i]), 2e-3, '19-9 release spread'));
        near(0.61, fall(2.45), 4e-3, '19-9 try it, earliest'); near(1.61, fall(0.9), 2e-3, '19-9 try it, latest'); near(1.55, 2.45 - 0.9, 1e-9, '19-9 threshold range'); near(14.4, 20 / rise(1.55) - 33, 5e-3, '19-9 Rp'); near(14.5, 20 / rise(1.55) - 20 / fall(2.45), 5e-3, '19-9 Rp in the calculator'); near(0.6, fall(2.45), 0.02, '19-9 drawing, earliest'); near(2.4, 2 * rise(3.13), 0.01, '19-9 drawing, latest'); near(16, 0.8 * 33 * fall(2.45), 5e-3, '19-9 low capacitor'); near(2.6, fall(0.9) / fall(2.45), 0.02, '19-9 factor');
        says(f, 'the output follows after 0.6 ms to 2.4 ms.', 'For 20 ms RC must be at least 32.9 ms. Choose 33 kΩ and 1 µF.', '20.1 ms at the earliest, 34.1 ms typical and 53.1 ms at the latest.', 'With R = 33 kΩ, Rp is at least 14.4 kΩ. The calculator shows 14.5 kΩ, because it takes off the smallest R of 32.9 kΩ. Choose 15 kΩ.', 'No. RC is 1 ms. Take the strict case, a contact that stays closed from the first touch.', 'The bounce lasts 2 ms, so the filter fails the rule for every chip.', '0.61 ms at the earliest and 1 ms × ln(4.5 / 0.9) = 1.61 ms at the latest.', 'Ganssle advises 20 ms, and 17 of his 18 switches stayed below that.', 'the chip with the highest VT− switches first.', 'The slowest release of the example, 57.1 ms, lies between them.', '20.3 ms at the earliest, 38.9 ms typical and 57.1 ms at the latest.', 'Accept a new level when five readings in a row agree, because five readings span 20 ms.', '16 of them bounced for 1.6 ms on average and for 6.2 ms at most.', 'brings the earliest delay down to 16 ms.');
        assert.match(out(page, 'db-results'), /31 samples .*at least 49\.34 kΩ .*at least 71\.04 kΩ\. With the smallest R, Rp is at least 21\.7 kΩ/); assert.match(go({ 'db-margin': '0', 'db-tpoll': '5ms' }), /5 samples .*at least 32\.9 kΩ .*at least 47\.36 kΩ/); assert.match(go({ 'db-tbounce': '2ms', 'db-c': '100nF' }), /at least 32\.9 kΩ/); go({ 'db-tbounce': '20ms', 'db-c': '1uF' }); asks(f, 'rc-debounce', 'It is not the delay of the gate, which also depends on the thresholds.'); assert.match(go({ 'db-vtp': '5' }), /Both thresholds must be below the supply/);
        near(answer(f, 'rc-threshold'), 10 * log(5 / 1.7), 2e-3, 'rc-threshold'); near(4.2, 10 * log(5 / 3.3), 0.02, 'rc slip'); near(6.6, 10 * (1 - 1.7 / 5), 1e-9, 'rc slip'); asks(f, 'rc-threshold', 'If you got 10, you stopped at one time constant. If you got 4.2, you used the formula for charging. If you got 6.6, you drew a straight line.');
    }
    { // 19-8
        const f = 'module-19/lesson-08.html', page = render('lessons/' + f), go = v => { put(page, 'calculateTermination', v); return out(page, 'term-results'); };
        const far = [], source = (25 - 50) / 75; for (let v = 0, w = 3.3 * 50 / 75, k = 0; k < 5; k++, w *= source) far.push(v += 2 * w); [4.4, 2.93, 3.42, 3.26, 3.31].forEach((v, i) => near(v, far[i], 2e-3, '19-8 arrival ' + i)); near(-0.73, 2.2 * source, 5e-3, '19-8 second wave');
        near(-1.47, 2 * 2.2 * source, 5e-3, '19-8 first change'); near(0.92, 0.15 * 6.1, 0.01, '19-8 delay'); near(1.83, 0.3 * 6.1, 1e-9, '19-8 round trip'); near(82, 1000 / (2 * 6.1), 5e-3, '19-8 length'); near(139, 2000 / (2 * 7.2), 2e-3, '19-8 stripline'); near(56, 400 / 7.2, 0.01, '19-8 stripline, first check'); near(44, 3300 / 75, 1e-9, '19-8 parallel'); near(2.2, 0.044 * 50, 1e-9, '19-8 loaded high'); near(97, 44 ** 2 * 50 / 1000, 3e-3, '19-8 resistor power'); near(22, 1650 / 75, 1e-9, '19-8 split driver'); near(2.75, 3.3 - 0.022 * 25, 1e-9, '19-8 split high'); near(0.55, 0.022 * 25, 1e-9, '19-8 split low');
        { // Overshoot of a straight 1 ns edge against the length of the trace, all reflections added up.
            const peak = mm => { const td = mm * 6.1e-3; let top = 0; for (let t = 0; t < 12; t += 0.002) { let v = 0; for (let n = 0; n < 40; n++) v += 4.4 * source ** n * Math.min(Math.max(t - (2 * n + 1) * td, 0), 1); top = Math.max(top, v); } return 100 * (top / 3.3 - 1); };
            close(peak(82), 33, 0.5, '19-8 overshoot at 82 mm'); close(peak(150), 33, 0.5, '19-8 overshoot at 150 mm'); close(peak(60), 20, 2, '19-8 overshoot at 60 mm'); close(peak(35), 10, 1, '19-8 overshoot at 35 mm'); }
        { // Delay of a microstrip, Hammerstad and Jensen 1980 with a 35 µm trace. It has to give both rows of TI before it is used for 50 Ω.
            const free = u => 376.73 / (2 * Math.PI) * log((6 + (2 * Math.PI - 6) * exp(-((30.666 / u) ** 0.7528))) / u + Math.sqrt(1 + (2 / u) ** 2)), er = 4.6;
            const field = u => (er + 1) / 2 + (er - 1) / 2 * (1 + 10 / u) ** -((1 + log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) / 49 + log(1 + (u / 18.1) ** 3) / 18.7) * 0.564 * ((er - 0.9) / (er + 3)) ** 0.053);
            const line = (w, h) => { const u = w / h, T = 0.035 / h, d = T / Math.PI * log(1 + 4 * Math.E * tanh(Math.sqrt(6.517 * u)) ** 2 / T), ur = u + 0.5 * (1 + 1 / Math.cosh(Math.sqrt(er - 1))) * d, e = field(ur); return [free(ur) / Math.sqrt(e), Math.sqrt(e) * free(u + d) / free(ur) / 0.299792458]; };
            near(5.817, line(0.5, 1.5)[1], 2e-3, '19-8 TI row 1'); near(5.931, line(1, 1.5)[1], 2e-3, '19-8 TI row 2'); near(105, line(0.5, 1.5)[0], 5e-3, '19-8 TI impedance');
            for (const h of [0.1, 0.2, 1.5]) { let lo = 0.05 * h, hi = 8 * h; for (let i = 0; i < 80; i++) { const m = (lo + hi) / 2; if (line(m, h)[0] > 50) lo = m; else hi = m; } const delay = line(lo, h)[1]; assert(delay > 5.95 && delay < 6.2, '19-8 delay of a 50 Ω trace at ' + h + ' mm: ' + delay); } } near(22.9, 0.55 / 0.024, 2e-3, '19-8 low'); near(29.2, 0.7 / 0.024, 2e-3, '19-8 high'); near(3.79, 2 * 3.3 * 50 / 87, 1e-3, '19-8 wrong Rs'); near(16.5, 3300 / 200, 1e-9, '19-8 split');
        says(f, 'The divider sends 3.3 × 50 / 75 = 2.2 V down the line.', 'It sends −0.73 V down the line again.', 'The first one brings −1.47 V, so the level falls from 4.4 V to 2.93 V, then 3.42 V, 3.26 V and 3.31 V.', 'The far end dips to −1.1 V.', '150 mm at 6.1 ps per mm take 0.92 ns one way and 1.83 ns there and back.', 'The two times are equal at 82 mm.', '3.3 V / (25 + 50) Ω = 44 mA flow all the time. The high level is then only 2.2 V, and the resistor takes 97 mW.', 'The driver then gives or takes 22 mA, high is 2.75 V and low is 0.55 V.', 'In the example it is 33% from 82 mm on, about 20% at 60 mm and about 10% at 35 mm.', 'A stripline delays 7.2 ps per mm, so for a 2 ns edge that is from 139 mm on.', 'here from 56 mm on.', 'This is called series termination.', 'This is called parallel termination.', 'The wave reaches the receiver after one delay', 'The driver then launches 1.65 V.', 'or 22.9 Ω, and 0.7 V when high, or 29.2 Ω.', 'Then the first step at the far end is 3.79 V and not 3.3 V.', 'But two of 100 Ω draw 16.5 mA even when nothing drives the line.', '6.0 to 6.2 ns/m, calculated', 'trise < 5 × tprop: check the receiver', 'trise < 2 × tprop: the overshoot reaches its full size');
        assert.match(go({ 'term-rout': '25' }), /One way: 915 ps\. There and back: 1\.83 ns Check: The edge is shorter than the round trip\. .*open far end: 4\.4 V .*25\.0 Ω .*high: 44 mA from the driver, 2\.2 V at the receiver and 96\.8 mW in the resistor .*16\.5 mA and 54\.45 mW .*22 mA out of it or into it, high at 2\.75 V and low at 550 mV/); assert.match(go({ 'term-len': '80' }), /The edge is longer than the round trip\..*Check the receiver all the same\./); assert(!/Check the receiver/.test(go({ 'term-len': '20' })), '19-8 sends a short trace to the receiver check'); assert.match(go({ 'term-rout': '60' }), /not possible, because Rout is larger than Z0/);
        near(answer(f, 'series-calc'), 50 - 18, 1e-9, 'series-calc'); near(answer(f, 'open-end'), 2 * 1.8 * 50 / 60, 1e-9, 'open-end'); asks(f, 'open-end', 'If you got 1.5, you left out the reflection. If you got 1.8, you took the final value. If you got 3.6, you doubled the supply.');
    }
}

const stated = /(\d+) Modules, (\d+) Lessons/.exec(catalogue);
assert.deepEqual([+stated[1], +stated[2]],
    [CURRICULUM.modules.length, CURRICULUM.modules.reduce((n, m) => n + m.lessons.length, 0)]);

// Some lessons keep their questions in a list and copy the fields to the widget one by one.
// An explanation that is written in the list but not copied never reaches the page.
{
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'lessons');
    let copied = 0;
    for (const m of fs.readdirSync(root)) for (const l of fs.readdirSync(path.join(root, m)).filter(f => f.endsWith('.html'))) {
        const text = fs.readFileSync(path.join(root, m, l), 'utf8'), by = /\b(?:answer|expected|correctAnswer): *(\w+)\.(?:answer|expected|correctAnswer)\b/.exec(text);
        if (!by) continue;
        copied++;
        for (const field of ['solution', 'explanation']) if (new RegExp('\\b' + field + ': *["\'`]').test(text)) assert(new RegExp('\\b' + field + ': *' + by[1] + '\\.' + field + '\\b').test(text), m + '/' + l + ' writes a ' + field + ' that it never shows');
    }
    assert(copied >= 13, 'only ' + copied + ' lessons with a list of questions found');
}

// A label of a timing drawing stands beside the shaded band or inside it, never across its edge.
// The width of a letter is measured: "High-side command" was 129 units wide at size 14.
{
    const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'lessons'), wrong = [];
    let bands = 0;
    for (const m of fs.readdirSync(root)) for (const l of fs.readdirSync(path.join(root, m)).filter(f => f.endsWith('.html'))) {
        for (const drawing of fs.readFileSync(path.join(root, m, l), 'utf8').split(/\bsvg\(/).slice(1).map(s => s.split('})();')[0])) {
            for (const r of drawing.matchAll(/rect\((\d+), (\d+), (\d+), (\d+), \{"fill":c\.earth,"color":c\.faint/g)) {
                const [x, y, w, h] = r.slice(1).map(Number);
                if (h <= 100) continue;
                bands++;
                for (const s of drawing.matchAll(/text\((\d+), (\d+), "([^"]+)", \{"size":(\d+)/g)) {
                    const half = s[3].length * s[4] * 0.271, at = +s[1];
                    if (+s[2] > y && +s[2] < y + h && [x, x + w].some(edge => at - half < edge && at + half > edge)) wrong.push(m + '/' + l + ' "' + s[3] + '"');
                }
            }
        }
    }
    assert(bands >= 6, 'only ' + bands + ' shaded bands found');
    assert.deepEqual(wrong, [], 'labels across the edge of a shaded band');
}

// Answers to the closing check of the synchronizer, clock and timer lessons.
{
        // 200 MHz and a window of 100 ps: one more flip-flop counts 1 / (200 MHz x 100 ps) = 50 times more in the rule of TI.
    assert.ok(Math.abs(1 / (200e6 * 100e-12) - 50) < 1e-9 && Math.round(25e6 * 8.7e-6) === 218, '9-10: the factors 50 and 218');
    const source = fs.readFileSync(path.join(__dirname, '..', 'lessons/module-09/lesson-10.html'), 'utf8');
    assert.ok(/id="cdc-fclk" value="200M"/.test(source) && /id="cdc-tw" value="100"/.test(source), '9-10: the starting values behind the factor 50');
    for (let n = 0; n < 16; n++) { const g = n ^ (n >> 1), next = (n + 1) ^ ((n + 1) >> 1); assert.equal([...(g ^ next).toString(2)].filter(c => c === '1').length, 1, 'Gray code'); }
    assert.ok(/In ' \+ days \+ \(days === 1 \? ' day' : ' days'\)/.test(fs.readFileSync(path.join(__dirname, '..', 'lessons/module-09/lesson-11.html'), 'utf8')), '9-11 says "1 day"');
    assert.ok(fs.readFileSync(path.join(__dirname, '..', 'lessons/module-09/lesson-11.html'), 'utf8').includes('A primary cell, such as the CR2032, must not be charged.'), '9-11: which cell must not be charged');
}

// A typed 0 either counts, or the page says which number it uses instead. AD.num(...) || 12 did neither.
{
    const root = path.join(__dirname, '..', 'lessons'), plain = s => String(s).replace(/<svg[\s\S]*?<\/svg>/g, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    // These boxes take a 0: no loss, no idle current, 0 °C, an ideal part.
    const COUNTS = { '06/18': ['th-power', 'th-rcs', 'th-rsa', 'th-tamb', 'hs-tamb', 'hs-rjc', 'hs-rcs'], '06/25': ['sel-iout', 'sel-rds', 'sel-qg', 'sel-tr', 'sel-tf'], '07/09': ['cl-iop'],
        '07/12': ['igbt-vce', 'igbt-eon', 'igbt-eoff', 'igbt-duty', 'igbt-rth'], '07/14': ['th-power', 'th-cs', 'th-sa', 'th-ta'], '11/12': ['rc-bom', 'rc-repair'], '16/08': ['pa-iq'], '16/14': ['meas-v2', 'meas-v3'] };
    let replaced = 0, counted = 0;
    for (const d of fs.readdirSync(root)) for (const f of fs.readdirSync(path.join(root, d))) {
        const file = path.join(root, d, f), key = d.slice(7) + '/' + f.slice(7, 9), html = fs.readFileSync(file, 'utf8');
        assert(!/AD\.num\((?:[^()]|\([^()]*\))*\)(?: *[*\/] *[\d.e+-]+)? *\|\|/.test(html), key + ' replaces a typed 0 without a word. Write AD.num(id, number).');
        for (const [lesson, wrong] of [['01/12', 'never opens it'], ['07/06', 'which does no harm'], ['01/12', 'would rail negative'], ['07/13', 'not in the linear region'], ['17/12', 'needs a supply beyond 10 V to get there'], ['01/06', 'which is in radians per second. Divide it']])
            assert(lesson !== key || !html.includes(wrong), key + ' says again: ' + wrong);
        // Each of these corrects a statement that was wrong or lacked its condition.
        for (const [lesson, right] of [
            ['01/12', 'The op-amp output then runs to the positive rail'], ['01/13', 'Over a small part of that range the drift can be steeper.'],
            ['03/02', 'The 100 Ω is seen at the minus input.'], ['05/35', 'so its VBE is 20 mV lower'], ['05/35', 'when the two VBE differ by 20&nbsp;mV'],
            ['06/08', 'Give its sign too.'], ['07/06', 'so the switches must be able to carry it'], ['07/12', 'capacitance between collector and gate'],
            ['07/14', 'Phase change material without an insulating film'], ['09/12', 'An internal watchdog can have its own clock too'],
            ['11/08', 'An analog filter has only the delay of the filter itself.'], ['11/08', 'To keep everything up to 100 MHz'], ['13/12', 'Another chip can ask for another order.'],
            ['13/14', 'With a counter alone it changes in steps of one clock period.'], ['16/07', 'In an LR2 they are 180° apart'],
            ['16/12', 'because 0 dBu is 0.775 V and 0 dBV is 1 V'], ['16/13', 'After its attack time, an ideal limiter'],
            ['17/05', 'Some settle within one result'], ['17/08', 'for an input near full scale'], ['17/14', '24-bit SAR converters exist too'],
            ['05/05', 'a tenth of β × RE is 15 kΩ. RTH is below that'], ['05/35', 'This difference must be at most 10% of the drop.'], ['06/08', 'if the capacitance at the gate sets the limit'],
            ['10/13', 'That is why high-temperature life tests'], ['10/13', 'Acceleration Factor at 0.7eV'], ['20/03', 'when the receiver subtracts them'],
            ['20/07', 'has its own 2.2 kΩ pullup'], ['20/13', '√(100 nH × 100 pF) = 3.162 ns'], ['24/08', 'so it is the third harmonic'],
            ['02/08', 'to settle to within 1 LSB of 12 bits'], ['05/35', 'and its junction may reach 150 °C'],
            ['07/07', 'Count the driver current for the whole period.'], ['20/04', 'two buffered RC stages, each with 1.59 kΩ and 10 nF'],
            ['20/08', 'and are read one full period later'], ['23/02', 'How long until the voltage has fallen to 10% of its start value?'],
            ['26/08', 'What is the smallest dead time that keeps the two from conducting together, before you add margin?']
        ]) assert(lesson !== key || html.includes(right), key + ' no longer says: ' + right);
        const glued = html.match(/(?:explanation|solution|hint): *(?:"[^"\n]*?|'[^'\n]*?)[a-z]{3}\.[A-Z][a-z]{2}/);
        assert(!glued, key + ' has no space between two sentences: ' + (glued || [''])[0].slice(-40));
        for (const [, id] of html.matchAll(/(?:parseInt|parseFloat|Number)\(document\.getElementById\('([^']+)'\)\.value[^)]*\) *\|\|/g)) {
            const box = (html.match(new RegExp('<(?:input|select)[^>]*id="' + id + '"[^>]*>')) || [''])[0];
            assert(/type="range"|^<select/.test(box), key + ' ' + id + ' replaces a typed 0 without a word. Read it with AD.num(id, number).');
        }
        const boxes = [...html.matchAll(/AD\.num\('([^']+)', ([\d.e+-]+)\)/g)].map(m => [m[1], m[2], m.index]);
        const zeros = (COUNTS[key] || []).map(id => [id, null, html.indexOf("AD.num('" + id + "')")]);
        for (const [id, instead, at] of [...boxes, ...zeros]) {
            assert(at > 0, key + ' does not read ' + id);
            // The calculator is the nearest named function above the place. Labs that hide theirs are covered by the unit test of AD.num.
            const page = render(file), names = [...html.slice(0, at).matchAll(/function +(\w+) *\(/g)].map(m => m[1]).reverse(), fn = names.find(n => typeof page.context[n] === 'function');
            if (!fn) { assert(instead !== null, key + ' ' + id + ': no calculator found'); continue; }
            const run = typed => { page.document.getElementById(id).value = typed; page.context[fn](); return [...page.document._byId.values()].map(el => plain(el.innerHTML || el.textContent || '')).join('|'); };
            const start = run(page.document.getElementById(id).value), zero = run('0');
            assert(!/NaN|Infinity|undefined/.test(zero), key + ' ' + id + ': a typed 0 gives ' + (/.{0,60}(?:NaN|Infinity|undefined)/.exec(zero) || [''])[0]);
            if (instead === null) { assert.notEqual(zero, start, key + ' ' + id + ': a typed 0 has to count'); counted++; }
            else { assert.equal(zero, run(instead), key + ' ' + id + ': a typed 0 has to give the result for ' + instead); replaced++; }
        }
    }
    assert(replaced >= 65 && counted === Object.values(COUNTS).flat().length, 'typed zeros: ' + replaced + ' replaced, ' + counted + ' counted');
    // A sensible rounding of the result is a right answer too.
    for (const [file, id, typed] of [['module-05/lesson-17', 'M1L13-3', 4], ['module-11/lesson-12', 'rc1', 0.9]]) {
        const html = fs.readFileSync(path.join(root, file + '.html'), 'utf8'), [, want, slack] = new RegExp("id: '" + id + "'[\\s\\S]*?expected: ([\\d.]+),\\s*tolerance: ([\\d.]+)").exec(html).map(Number);
        const part = render('lessons/' + file + '.html').context.window.ExerciseWidget.toleranceFraction(want, slack);
        assert(Math.abs(typed - want) <= part * want, file + ' ' + id + ' refuses ' + typed);
    }
    // A negative number gave NaN in these boxes.
    for (const [key, ids] of Object.entries({ '07/08': ['ls-freq', 'ls-cload'], '10/06': ['si-er', 'si-w', 'si-h'], '11/05': ['nb-en', 'nb-bw', 'nb-sig'], '11/09': ['rs-fsig'], '16/10': ['vc-vin'], '16/14': ['meas-v1', 'meas-noise'] }))
        for (const id of ids) assert(new RegExp('<input[^>]*id="' + id + '"[^>]* min="0"').test(fs.readFileSync(path.join(root, 'module-' + key.slice(0, 2) + '/lesson-' + key.slice(3) + '.html'), 'utf8')), key + ' ' + id + ' has no lower limit');
    // 10-13: the Arrhenius factors for 0.7 eV, from the equation above the table.
    {
        const html = fs.readFileSync(path.join(root, 'module-10/lesson-13.html'), 'utf8'), factor = (use, test) => Math.exp(0.7 / 8.617e-5 * (1 / (use + 273.15) - 1 / (test + 273.15)));
        const rows = [...html.matchAll(/<td>(\d+)(?:\s|&nbsp;)?°C<\/td>\s*<td>(\d+)(?:\s|&nbsp;)?°C<\/td>\s*<td>~(\d+)×<\/td>/g)]; assert.equal(rows.length, 3, '10-13: three rows');
        for (const [, test, use, says] of rows) assert(Math.abs(says / factor(+use, +test) - 1) < 0.02, '10-13: ' + test + ' °C against ' + use + ' °C is ' + factor(+use, +test).toFixed(0) + ', the table says ' + says);
        assert(html.includes('about 29 years at 40&nbsp;°C') && Math.abs(1000 * factor(40, 125) / 8760 - 29) < 0.5, '10-13: 1000 hours in years');
    }
    // 5-35: the ballast drop that keeps two currents within 10% when the junctions differ by 10 °C.
    {
        const html = fs.readFileSync(path.join(root, 'module-05/lesson-35.html'), 'utf8'); let x = 0.05;
        for (let i = 0; i < 60; i++) x = (20 - 26 * Math.log((1 + x / 2) / (1 - x / 2))) / 200;
        assert(x > 0.085 && x < 0.092 && html.includes('With that the difference is about 9%.') && html.includes('One junction may be 10 °C hotter'), '5-35: 200 mV leave ' + (100 * x).toFixed(1) + '%');
    }
    // The delay slider goes down to 0 ms, and 0 ms has to mean 0 ms.
    assert(/id="seq-delay"[^>]* min="0"/.test(fs.readFileSync(path.join(root, 'module-14/lesson-10.html'), 'utf8')) && fs.readFileSync(path.join(root, 'module-14/lesson-10.html'), 'utf8').includes("const delay = AD.num('seq-delay');"), '14-10: the delay of 0 ms');
}

// The question box shows the result and the button that leads to it, and it accepts the result of its own solution.
{
    const AD = render('lessons/module-20/lesson-13.html').context.AD, vm = require('vm'), box = vm.createContext({ window: {}, console, document: { getElementById: () => null },
        AD: Object.assign({}, AD, { getExerciseState: () => ({ solved: false, attempts: 0 }) }) });
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../assets/widgets.js'), 'utf8'), box);
    const EW = box.window.ExerciseWidget, make = q => { const host = { id: 'host', innerHTML: '', querySelector: () => null }; const w = new EW(host, Object.assign({ id: 'q' }, q)); return [w.solution, host.innerHTML, w]; };
    for (const [q, want] of [
        [{ expected: 11.5, unit: 'kHz', tolerance: 0.01, solution: 'Add 1.5 kHz.' }, '11.5 kHz. Add 1.5 kHz.'], [{ expected: 11.5, unit: 'kHz', tolerance: 0.01, solution: 'It is 11.5 kHz.' }, 'It is 11.5 kHz.'],
        [{ expected: 5, unit: 'V', explanation: 'Only 5 V are left.' }, '5 V.'], [{ expected: -173.975, unit: 'dBm/Hz', tolerance: 0.05, solution: 'Convert to milliwatts.' }, '−174 dBm/Hz. Convert to milliwatts.'],
        [{ expected: 86.603, unit: 'Ω', tolerance: 0.05, solution: 'Take the square root of 7500.' }, '86.6 Ω. Take the square root of 7500.'], [{ expected: 60, unit: '%', tolerance: 0.1, solution: 'Only 0.4 V is left.' }, '60%. Only 0.4 V is left.'],
        [{ expected: 5.4e-10, unit: 'J', tolerance: 1.5e-10, solution: 'It is 5.45e-10 J.' }, 'It is 5.45e-10 J.'], [{ expected: 2048, unit: '', solution: 'It is 2,048.' }, 'It is 2,048.'],
        [{ choices: [{ text: 'a' }, { text: 'b', correct: true }], explanation: 'Because.' }, 'b'], [{ choices: [{ text: 'a' }, { text: 'b', correct: true }], solution: 'Take b.' }, 'Take b.'], [{ problem: 'Think.', answer: 'Done.' }, 'Done.']
    ]) assert.equal(make(Object.assign({ question: 'Q' }, q))[0], want, 'the solution shown for ' + JSON.stringify(q));
    assert(/<button class="exercise-solution" style="">Show Solution<\/button>/.test(make({ question: 'Q', expected: 5, unit: 'V', explanation: 'Because.' })[1]), 'the button of a question with only an explanation');

    // These solutions describe the way and give no number that the box accepts. Each stored answer was calculated a second time by hand.
    const METHOD_ONLY = new Set(('M5L10-1 m8l1-q2 m8l1-q4 m8l2-q1 m8l2-q2 m8l2-q3 m8l3-q3 m8l4-q1 m8l4-q3 m8l4-q4 m8l5-q2 m8l5-q4 m8l6-q1 m8l6-q3 m8l6-q4 m8l7-q3 m8l7-q4 m8l8-q1 m8l8-q4 m8l9-q1 m8l10-q2 m8l10-q3 m8l10-q4 vrm3 SC9-3 ' +
        'm21l1-q1 m21l1-q2 m21l1-q3 m21l1-q4 m21l2-q1 m21l2-q3 m21l3-q1 m21l3-q2 m21l3-q3 m21l3-q4 m21l4-q3 m21l5-q1 m21l5-q2 m21l6-q1 m21l6-q2 m21l6-q4 m21l7-q1 m21l7-q2 m21l7-q4 m21l8-q2 m21l8-q4 m21l9-q3 m21l10-q3 m21l10-q4 m21l11-q1 m21l11-q2 m21l11-q3 m21l11-q4 m21l12-q3 m21l12-q4 ' +
        'm23l1-q1 m23l1-q3 m23l2-q3 m23l4-q1 m23l4-q3 m23l5-q1 m23l5-q3 m23l6-q2 m23l7-q1 m23l10-q1 m24l3-q2 m24l7-q2 m24l8-q1 m24l10-q3 m24l11-q3 m24l14-q1 m26l1-q1 m26l3-q1 m26l3-q4 m26l4-q2 m26l5-q1 m26l5-q3 m26l7-q1 ' +
        'study-27-26-pe study-31-2-fe study-31-7-pe study-32-1-pe study-32-2-fe study-32-2-pe study-32-4-fe study-32-5-fe study-32-7-fe study-32-7-pe study-32-8-pe').split(' '));
    // Wide on purpose: the text gives a hand value and a simulator value, or a shortcut that the lesson teaches.
    const WIDE = { 'SIM-M1L1-4': 0.163, 'SIM-M1L2-4': 0.121, st1: 0.121 };
    // The near number is also a fair answer (25 mV / 5 mA, RC / RE, about 10 cycles) or a part value with another unit.
    const COPIED = { 'SIM-M1L2-2': 1, 'SIM-M1L2-5': 1, 'M1L1-2': 1, 'SIM-M11L1-3': 1 };
    const root = path.join(__dirname, '..', 'lessons'); let numbers = 0, named = 0;
    for (const d of fs.readdirSync(root)) for (const f of fs.readdirSync(path.join(root, d))) {
        const file = path.join(root, d, f), key = d.slice(7) + '/' + f.slice(7, 9);
        if (!/new ExerciseWidget\(/.test(fs.readFileSync(file, 'utf8'))) continue;
        const page = render(file, s => s.replaceAll('new ExerciseWidget(', 'keepQuestion(').replace('<script>', '<script>\nwindow.kept=[];function keepQuestion(host,q){(q.exercises||[q]).forEach(e=>window.kept.push(e));}\n'));
        for (const raw of page.context.window.kept || []) {
            const q = EW.normalise(raw); if (q.expected === undefined || (q.choices || []).length) continue;
            const w = make(q)[2]; numbers++;
            w.solution = q.solution || ''; w.explanation = q.explanation || '';
            // The box must refuse a wrong result: no window above 10%, no number copied from the question, no mistake that the text names.
            const want = Number(q.expected), part = EW.toleranceFraction(want, q.tolerance), words = s => String(s || '').replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/(\d),(?=\d{3}\b)/g, '$1');
            assert(part <= 0.101 || part <= WIDE[q.id], key + ' ' + q.id + ': the box accepts ' + (part * 100).toFixed(1) + '% off');
            const copied = (words(q.question || q.problem).match(/[−-]?\d+(?:\.\d+)?/g) || []).map(s => Number(s.replace('−', '-'))).find(x => Math.abs(x - want) > Math.abs(want) * 0.0051 && Math.abs(x - want) <= Math.abs(want) * part);
            assert(copied === undefined || COPIED[q.id], key + ' ' + q.id + ': the answer is ' + want + ', but the box also takes ' + copied + ' from the question');
            for (const [, wrong] of words(q.solution + ' ' + q.explanation).matchAll(/If you got ([−-]?\d+(?:\.\d+)?(?: ?[a-zA-ZµΩ%°][^\s,.]*)?)/g)) { named++;
                assert(!AD.checkAnswerText(wrong, q.unit, want, part).ok && !AD.checkAnswerText(String(parseFloat(wrong.replace('−', '-'))), q.unit, want, part).ok, key + ' ' + q.id + ' calls ' + wrong + ' a mistake and accepts it'); }
            assert(w.namesResult() || METHOD_ONLY.has(q.id), key + ' ' + q.id + ': the box wants ' + q.expected + ' ' + (q.unit || '') + ', but its own text says: ' + (w.solution + ' ' + w.explanation).slice(0, 160));
        }
    }
    assert(named >= 45, 'named mistakes: ' + named);
    assert(numbers >= 1062, 'numeric questions: ' + numbers);
    const stored = (file, id) => { const page = render('lessons/' + file, s => s.replaceAll('new ExerciseWidget(', 'keepQuestion(').replace('<script>', '<script>\nwindow.kept=[];function keepQuestion(host,q){(q.exercises||[q]).forEach(e=>window.kept.push(e));}\n')); return page.context.window.kept.find(q => q.id === id); };
    close(stored('module-20/lesson-13.html', 'm20l13-q1').expected, 1 / (2 * Math.PI * Math.sqrt(100e-9 * 100e-12)) / 1e6, 1e-3, '20-13: the natural frequency');
    close(stored('module-06/lesson-08.html', 'D1-3-L3a').expected, -10e-3 * 2000 / (1 + 10e-3 * 200), 5e-3, '6-8: the gain with its sign');
    // Two labs of 5-6: the hand value without base current, the simulated value, and the hand value with β = 100 and VBE = 0.65 V.
    for (const [id, V, R1, R2, RC, RE, simulated, wrong] of [['SIM-M1L2-1', 12, 47e3, 10e3, 4.7e3, 1e3, 5.5, [4.7, 6, 12]], ['SIM-M1L2-5', 15, 56e3, 12e3, 3.3e3, 680, 1.83, [2.65, 1.5, 3]]]) {
        const q = stored('module-05/lesson-06.html', id), part = EW.toleranceFraction(q.expected, q.tolerance), VB = V * R2 / (R1 + R2);
        const IB = (VB - 0.65) / (R1 * R2 / (R1 + R2) + 101 * RE), collector = id === 'SIM-M1L2-1';
        const simple = collector ? V - (VB - 0.6) / RE * RC : VB - 0.6, loaded = collector ? V - 100 * IB * RC : 101 * IB * RE;
        for (const good of [simple, simulated, loaded]) assert(AD.checkAnswerText(good.toFixed(2), 'V', q.expected, part).ok, '5-6 ' + id + ' refuses ' + good.toFixed(2) + ' V');
        for (const bad of wrong) assert(!AD.checkAnswerText(String(bad), 'V', q.expected, part).ok, '5-6 ' + id + ' accepts ' + bad + ' V');
    }
}

// Every practice question has a name of its own, so its solved mark is kept, and a text that explains the answer.
{
    const root = path.join(__dirname, '..', 'lessons'); let questions = 0;
    for (const d of fs.readdirSync(root)) for (const f of fs.readdirSync(path.join(root, d))) {
        const file = path.join(root, d, f), key = d.slice(7) + '/' + f.slice(7, 9), html = fs.readFileSync(file, 'utf8');
        if (!/new ExerciseWidget\(/.test(html)) continue;
        const page = render(file, s => s.replaceAll('new ExerciseWidget(', 'keepQuestion(').replace('<script>', '<script>\nwindow.kept=[];function keepQuestion(host,q){(q.exercises||[q]).forEach((e,i)=>window.kept.push(q.exercises&&!e.id?Object.assign({},e,{id:(q.id||(host&&host.id)||host)+String.fromCharCode(45)+i}):e));}\n')), names = new Set();
        for (const q of page.context.window.kept || []) {
            const type = q.type || (q.expected !== undefined || q.choices ? 'numeric' : 'worked'), name = key + ' ' + (q.id || String(q.question || q.problem).slice(0, 60));
            questions++;
            assert(q.id, name + ': without a fixed name its solved mark is lost'); assert(!names.has(q.id), name + ': the name is used twice in this lesson'); names.add(q.id);
            const own = (q.choices || q.options || []).some(o => o && o.explanation);
            assert(String(q.explanation || q.solution || (type === 'worked' ? q.answer : '') || '').length > 15 || own, name + ': nothing explains the answer');
        }
    }
    assert(questions >= 1583, 'practice questions: ' + questions);
}

// Seven short lessons that gained a worked example. The expected values are worked out here again.
{
    const axisNumbers = (page, id, wanted, what) => { const ops = page.document.getElementById(id).getContext('2d').operations.map(o => /^fillText\(([^,]+),([^,]+),([^,)]+)\)$/.exec(o)).filter(Boolean); for (const [n, y] of Object.entries(wanted)) assert(ops.some(o => o[1].trim() === n && Number(o[2]) < 60 && Math.abs(Number(o[3]) - y) < 0.5), what + ': the vertical axis has no ' + n + ' at its height'); };
    const open = (m, l) => render('lessons/module-' + m + '/lesson-' + l + '.html');
    const slide = (page, values) => { set(page, values); for (const id of Object.keys(values)) page.document.getElementById(id)._listeners.get('input').forEach(fn => fn()); };
    const at = (page, id) => { const t = page.document.getElementById(id).textContent; assert(t, id + ' is empty'); return t.replace(/\u00a0/g, ' '); };
    const si = s => { const m = /^([−-]?[\d.]+) ?([pnµmkMG]?)(?:Hz|A|V|S|Ω|W)$/.exec(s); assert(m, 'not a value with a unit: ' + s); return Number(m[1].replace('−', '-')) * ({ p: 1e-12, n: 1e-9, µ: 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 }[m[2]] || 1); };
    const set = (page, values) => { for (const [id, v] of Object.entries(values)) page.document.getElementById(id).value = String(v); };
    const shown = (page, id) => page.document.getElementById(id).innerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
    const says = (m, l, ...lines) => { const t = read('module-' + m + '/lesson-' + l + '.html').replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' '); for (const s of lines) assert(t.includes(s), m + '-' + l + ' does not say: ' + s); };
    const gone = (m, l, ...lines) => { const t = glue(read('module-' + m + '/lesson-' + l + '.html')); for (const s of lines) assert(!t.includes(glue(s)), m + '-' + l + ' still has: ' + s); };
    const row = (page, id, label, unit) => { const t = shown(page, id), at = t.indexOf(label); assert(at >= 0, id + ' has no row: ' + label); const hit = /^\s*([−-]?[\d.,]+) ?([a-zA-ZµΩ%°]*)/.exec(t.slice(at + label.length)); assert(hit, id + ': no number after ' + label); assert.equal(hit[2], unit, id + ' ' + label + ': unit'); return parseFloat(hit[1].replace('−', '-').replace(/,/g, '')); };
    const stored = (m, l, id) => { const page = render('lessons/module-' + m + '/lesson-' + l + '.html', s => s.replaceAll('new ExerciseWidget(', 'keepQuestion(').replace('<script>', '<script>\nwindow.kept=[];function keepQuestion(host,q){(q.exercises||[q]).forEach(e=>window.kept.push(e));}\n')), q = page.context.window.kept.find(x => x.id === id); assert(q, m + '-' + l + ' has no question ' + id); return q; };

    // 16-12. The full bridge of a receiver with four equal resistors R, fed by Vcm through unequal output resistors.
    {
        const bridge = (hot, cold, R) => { const plus = R / (hot + 2 * R); return -20 * Math.log10(Math.abs(plus - (1 - plus) * R / (cold + R))); };
        const page = open('16', '12'), out = 'bl-cmrr-results', worst = (dB, rx) => -20 * Math.log10(10 ** (-dB / 20) + 10 ** (-rx / 20));
        for (const [hot, cold, rx] of [[101, 99, 90], [100, 0, 90], [100.1, 99.9, 90], [100, 110, 74], [0, 47, 120]]) {
            set(page, { 'bl-rs1': hot, 'bl-rs2': cold, 'bl-rx': rx }); page.context.calculateHum();
            const alone = bridge(hot, cold, 25e3), both = worst(alone, rx);
            close(row(page, out, 'Rejection set by the mismatch', 'dB'), alone, 0.1, '16-12 mismatch ' + hot + '/' + cold);
            close(row(page, out, 'Both errors added', 'dB'), both, 0.1, '16-12 both errors ' + hot + '/' + cold);
            close(row(page, out, 'Hum at the receiver output', 'µV'), 1e5 * 10 ** (-both / 20), 1e5 * 10 ** (-both / 20) * 0.01, '16-12 hum');
            close(row(page, out, 'Hum below the signal', 'dB'), both + 20 * Math.log10(0.775 * 10 ** 0.2 / 0.1), 0.1, '16-12 hum below the signal');
        }
        set(page, { 'bl-rs1': 100, 'bl-rs2': 100, 'bl-rx': 90 }); page.context.calculateHum();
        assert.match(shown(page, out), /No mismatch\. The receiver alone sets the rejection\./); close(row(page, out, 'Both errors added', 'dB'), 90, 0.05, '16-12 equal resistors');
        set(page, { 'bl-vcm': 0 }); page.context.calculateHum(); assert(!/NaN|Infinity/.test(shown(page, out)), '16-12 with no ground voltage');
        says('16', '12', 'CMRR ≈ 20 log (Zcm / ΔRs)', '20 log (50,000 / 2) = 88.0 dB', 'If the two errors add, the hum is 7.2 µV. That is 82.9 dB below 100 mV.', 'It rises by only 6 dB, from 82.9 dB to 89.0 dB.', '20 log (50,000 / 10) = 74.0 dB');
        gone('16', '12', 'Opposite phase cancels', '40-80 dB', 'cableIndPerm', 'universally', 'Portable balanced');
        close(stored('16', '12', 'bl4').expected, 20 * Math.log10(20e3 / 7), 0.05, '16-12 bl4');
    }

    // 11-05. White noise through one pole, the time it costs, and the 1/f noise that stops the trade.
    {
        const page = open('11', '05'), out = 'nb-results';
        for (const bw of [10e3, 637, 100]) {
            set(page, { 'nb-bw': bw }); page.context.calculateNoiseBW();
            close(row(page, out, 'SNR', 'dB'), 20 * Math.log10(10e-3 / (10e-9 * Math.sqrt(bw * Math.PI / 2))), 0.06, '11-05 SNR at ' + bw);
            const t = row(page, out, 'Settling to 0.1% (6.9 time constants)', bw > 5e3 ? 'µs' : 'ms') * (bw > 5e3 ? 1e-6 : 1e-3); close(Math.exp(-2 * Math.PI * bw * t), 1e-3, 1e-5, '11-05 settling at ' + bw);
        }
        // The noise curve of the TLV9062 data sheet (Hz, nV/√Hz), straight between its points in a log-log plot, through one pole.
        const curve = [[10, 105], [100, 38.5], [1e3, 15.9], [1e4, 10]], density = f => { if (f >= 1e4) return 10; const i = curve.findIndex(p => p[0] > f), a = curve[i - 1], b = curve[i]; return a[1] * (f / a[0]) ** (Math.log(b[1] / a[1]) / Math.log(b[0] / a[0])); };
        const best = fc => { let s = (4.77e-6 / 6.6) ** 2; for (let x = 1.0005; x < 7; x += 1e-3) { const f = 10 ** x; s += (density(f) * 1e-9) ** 2 / (1 + (f / fc) ** 2) * f * Math.LN10 * 1e-3; } return 20 * Math.log10(10e-3 / Math.sqrt(s)); };
        close(best(637), 79, 0.5, '11-05 SNR at 637 Hz with 1/f noise'); close(best(1e4), 75, 0.5, '11-05 SNR at 10 kHz with 1/f noise'); close(best(637) - best(1e4), 4, 0.3, '11-05 gain of the narrower filter'); close(20 * Math.log10(10e-3 / (4.77e-6 / 6.6)), 83, 0.3, '11-05 the band below 10 Hz alone');
        close(Math.PI / 4 / Math.sqrt(Math.SQRT2 - 1), 1.22, 0.005, '11-05 two equal RC sections'); {
            // Wired directly, the second section loads the first: H = 1 / (1 + 3jx - x²). Its noise bandwidth is π/6 against a corner of 0.374.
            const corner = Math.sqrt((-7 + Math.sqrt(53)) / 2); close((1 - corner ** 2) ** 2 + 9 * corner ** 2, 2, 1e-9, '11-05 corner of two RC sections'); close(Math.PI / 6 / corner, 1.40, 0.005, '11-05 two RC sections wired directly');
        }
        says('02', '16', 'These values are for a Butterworth filter. Two equal RC sections with a buffer between them give 1.22. Without the buffer it is 1.40.');
        const gain = every => { const r = Math.exp(-2 * Math.PI / every); let s = 10; for (let k = 1; k < 10; k++) s += 2 * (10 - k) * r ** k; return 10 * Math.log10(100 / s); };
        close(gain(10), 5.5, 0.05, '11-05 ten close samples'); close(gain(2), 9.7, 0.05, '11-05 ten samples at twice the corner');
        says('11', '05', '1.57 × f-3dB for one pole', 'reaches only about 79 dB and not 90 dB. At 10 kHz it had about 75 dB, so the narrower filter gains 4 dB and not 12 dB.', 'the band from 0.1 Hz to 10 Hz alone allows only 83 dB', 'the average gains 5.5 dB and not 10 dB. At 2 times that frequency it gains 9.7 dB.', 'costs a settling time of 1.73 ms', 'Average N independent samples', 'gives 1.11 for two poles, 1.05 for three and 1.025 for four. These hold for a Butterworth filter. Two equal RC sections with a buffer between them give 1.22. Without the buffer it is 1.40.');
        assert.match(shown(page, out), /one pole, × 1\.57/); assert.match(shown(page, out), /for a full-scale sine/); assert.match(shown(page, out), /White noise only\./);
        gone('11', '05', 'Often ≈ 1.57', '+40-60 dB');
        close(stored('11', '05', 'nb4').expected, (2e-3 / 1e4 / 20e-9) ** 2 / (Math.PI / 2), 0.05, '11-05 nb4');
    }

    // 07-12. One IGBT at the test point of its data sheet, hot. The calculator must reproduce the worked example.
    {
        const page = open('07', '12'), out = 'igbt-results', ic = 60, v = 2.1, e = 2.1e-3 + 0.78e-3, at = shown(page, out);
        for (const old of ['Estimated efficiency', 'IGBT preferred', 'Junction temp rise', 'suitable']) assert(!at.includes(old), '07-12 result still says ' + old);
        set(page, { 'igbt-ic': ic, 'igbt-vce': v, 'igbt-vbus': 400, 'igbt-fsw': '20k', 'igbt-eon': '2.1m', 'igbt-eoff': '0.78m', 'igbt-vtest': 400, 'igbt-itest': 60, 'igbt-duty': 0.5, 'igbt-rth': 0.25 }); page.context.calculateIGBT();
        const total = v * ic * 0.5 + e * 20e3;
        close(row(page, out, 'Total device losses', 'W'), total, 0.01, '07-12 total loss'); close(total, 120.6, 0.01, '07-12 total by hand');
        close(row(page, out, 'Rise from case to junction', '°C'), total * 0.25, 0.06, '07-12 junction rise');
        close(row(page, out, 'Frequency where switching loss equals conduction loss', 'kHz'), v * ic * 0.5 / e / 1e3, 0.01, '07-12 equal losses');
        close(row(page, out, 'Vce(sat) / Ic =', 'mΩ'), 35, 0.01, '07-12 equal on-resistance');
        set(page, { 'igbt-fsw': '40k' }); page.context.calculateIGBT(); close(row(page, out, 'Total device losses', 'W') / total, 1.48, 0.005, '07-12 prediction');
        // Half the voltage and half the current of the test point give a quarter of the energy.
        set(page, { 'igbt-fsw': '20k', 'igbt-vbus': 200, 'igbt-ic': 30 }); page.context.calculateIGBT(); close(row(page, out, 'Total switching losses', 'W'), e * 20e3 / 4, 0.01, '07-12 scaling');
        set(page, { 'igbt-itest': 0, 'igbt-vtest': 0 }); page.context.calculateIGBT(); assert(!/NaN|Infinity/.test(shown(page, out)), '07-12 with an empty test point');
        set(page, { 'igbt-eon': 0, 'igbt-eoff': 0 }); page.context.calculateIGBT(); assert.match(shown(page, out), /No switching loss/);
        says('07', '12', 'Worked example: the losses of one IGBT at 60 A and 20 kHz', 'The total is 120.6 W, 32% more.', '63 W / 2.88 mJ = 21.9 kHz', 'its on-resistance is 2.1 V / 60 A = 35 mΩ', '178.2 W, which is 48% more');
        gone('07', '12', '100A+ per device', 'Typically &lt;50kHz', '6.5kV', 'They dominate');
        close(stored('07', '12', 'igbt4').expected, e * 16e3, 0.05, '07-12 igbt4');
    }

    // 05-19. Bias, gain and loading of the two stages, worked out again from the parts.
    {
        const par = (a, b) => a * b / (a + b), RB = par(47e3, 10e3), IE = (12 * 10 / 57 - 0.65) / (1470 + RB / 101), re = 0.026 / IE, gain = 4700 / (re + 470);
        const share = beta => { const rin = par((beta + 1) * (re + 470), RB); return rin / (4700 + rin); };
        close(IE * 1e3, 0.94, 0.005, '05-19 emitter current'); close(re, 27.7, 0.05, '05-19 re'); close(gain, 9.4, 0.05, '05-19 gain of a stage'); close(share(100), 0.60, 0.005, '05-19 share kept'); close(share(400), 0.63, 0.005, '05-19 share kept with β = 400');
        close(gain * gain * share(100), 53, 0.7, '05-19 total'); close(1e6 / (2 * Math.PI * (4700 + 7080) * 20), 0.68, 0.005, '05-19 coupling capacitor');
        const page = open('05', '19'), at = id => text(page, id).trim();
        close(parseFloat(at('ms-gain-loaded')), 400 * 7.08 / 11.78, 1, '05-19 defaults with loading'); assert.equal(at('ms-gain'), '400');
        const tune = (id, v) => change(page, id, v);
        tune('ms-n', 2); tune('ms-a1', 9.4); tune('ms-rout', '4.7k'); tune('ms-rin', '7.08k');
        assert.equal(at('ms-keep'), '60.1%'); close(parseFloat(at('ms-gain')), 88.4, 0.05, '05-19 without loading'); close(parseFloat(at('ms-gain-loaded')), 9.4 * 9.4 * 7.08 / 11.78, 0.05, '05-19 with loading');
        tune('ms-n', 3); close(parseFloat(at('ms-gain-loaded')), 9.4 ** 3 * (7.08 / 11.78) ** 2, 0.5, '05-19 three stages have two dividers');
        tune('ms-n', 1); close(parseFloat(at('ms-gain-loaded')), 9.4, 0.01, '05-19 one stage has no divider'); assert.equal(at('ms-keep'), 'Only one stage');
        assert.match(read('module-05/lesson-19.html'), /<input type="text" id="ms-a1" min="1" max="100" value="20">/);
        says('05', '19', 'Worked example: two stages that should give 88 and give 53', 'Each gain is measured in place, with the next stage connected', '6 V / 26 mV = 231', 'at 0.64 × 2 MHz = 1.28 MHz');
        gone('05', '19', 'impractical', 'ms-gbw', 'Critical between stages');
        close(stored('05', '19', 'M5L19-4').expected, 50 * 2.5 / 12.5 * 20, 1e-9, '05-19 M5L19-4');
    }

    // 05-26. The knee model, worked out from its two equations: IC (1 + IC/IKF) = IS exp(VBE/VT) and IB = IS exp(VBE/VT) / βF.
    {
        const VT = 0.026, IS = 1e-14, model = (ic, ikf, bf) => { const drive = ic * (1 + ic / ikf); return { beta: ic / (drive / bf), vbe: VT * Math.log(drive / IS) }; };
        const page = open('05', '26');
        for (const [ic, beta] of [[100, 40], [10, 100], [50, 60]]) {
            slide(page, { 'hc-ic': ic, 'hc-ic-peak': 50, 'hc-beta-peak': 120 }); close(parseFloat(at(page, 'hc-beta')), beta, 0.05, '05-26 β at ' + ic + ' mA'); close(model(ic / 1e3, 0.05, 120).beta, beta, 1e-9, '05-26 β from the equations');
            const n = 1 / VT * (model(ic / 1e3 * 1.0001, 0.05, 120).vbe - model(ic / 1e3, 0.05, 120).vbe) / Math.log(1.0001); close(parseFloat(at(page, 'hc-n')), n, 0.006, '05-26 n is the slope of the same curve');
        }
        for (let ic = 0.1; ic <= 500; ic += 24.9) for (let peak = 10; peak <= 200; peak += 10) { slide(page, { 'hc-ic': ic.toFixed(1), 'hc-ic-peak': peak }); const n = parseFloat(at(page, 'hc-n')); assert(n >= 1 && n < 2, '05-26 n = ' + n); }
        // Two rows of the data sheet fix the model, and the third shows its limit.
        const ikf = (50 * 60 - 10 * 100) / (100 - 60), top = 100 * (1 + 10 / ikf); close(ikf, 50, 1e-9, '05-26 IKF'); close(top, 120, 1e-9, '05-26 βmax'); close(top / (1 + 100 / ikf), 40, 1e-9, '05-26 third row');
        const source = read('module-05/lesson-26.html'); assert(source.includes('betaPeak / (1 + i / icPeak)')); assert(!/icPeak\)\*\*2\)/.test(source), '05-26 keeps the square');
        says('05', '26', 'Worked example: what 100 mA costs in a 2N3904', 'knee current', 'IKF = 50 mA and βmax = 120', 'The sheet guarantees only 30.', 'gm = 2.31 S', 'A third. β = βmax / (1 + 2)', 'n is 1.67');
        gone('05', '26', 'Operate near IC,peak for best fT', 'Hot spots', 'Current Crowding', 'Changing the β scale affects only');
        close(stored('05', '26', 'M5L26-2').expected, 6000 / (200 / (1 + 6 / 2)), 1e-9, '05-26 M5L26-2');
    }

    // 05-25. A stage at 10 µA. fT follows gm / (2π (gm τF + Cj)) with 12 pF and 300 MHz at 10 mA, the data sheet values.
    {
        const VT = 0.026, cj = 12e-12, tau = 1 / (2 * Math.PI * 300e6) - cj * VT / 10e-3, ft = ic => 1 / (2 * Math.PI * (tau + cj * VT / ic)), beta = (ua, top) => top / (1 + (8 / ua) ** 0.38) / (1 + ua / 50000);
        const page = open('05', '25');
        for (const [ua, mhz] of [[1, 0.51], [10, 5.02], [100, 44.0]]) { slide(page, { 'lc-ic': ua, 'lc-beta-peak': 290, 'lc-temp': 25, 'lc-leak25': '15n', 'lc-double': 10 }); close(si(at(page, 'lc-ft')) / 1e6, mhz, mhz * 0.01, '05-25 fT at ' + ua + ' µA'); close(ft(ua * 1e-6) / 1e6, mhz, mhz * 0.01, '05-25 fT from the formula'); close(parseFloat(at(page, 'lc-beta')), beta(ua, 290), 0.06, '05-25 β'); }
        slide(page, { 'lc-ic': 10 }); assert.equal(at(page, 'lc-gm'), '384.6 µS'); assert.equal(at(page, 'lc-re'), '2.6 kΩ'); assert.equal(at(page, 'lc-leak-ratio'), '0.15%'); assert.equal(at(page, 'lc-status'), 'OK'); assert.equal(at(page, 'lc-power'), '30 µW');
        slide(page, { 'lc-temp': 125, 'lc-double': 12.4 }); close(si(at(page, 'lc-icbo')), 15e-9 * 2 ** (100 / 12.4), 5e-9, '05-25 hot leakage'); assert.equal(at(page, 'lc-leak-ratio'), '40.16%'); assert.equal(at(page, 'lc-status'), 'Leakage dominated!');
        slide(page, { 'lc-double': 0, 'lc-temp': 25 }); assert.equal(at(page, 'lc-icbo'), '15 nA', '05-25 with a doubling step of 0'); slide(page, { 'lc-temp': 35 }); assert.equal(at(page, 'lc-icbo'), '60 nA', '05-25 uses 5 °C, the lowest step the box allows');
        // The worked example, from the current, the supply and the sheet.
        const ic = 10e-6, rc = 1.5 / ic; close(ic / VT * rc, 58, 0.5, '05-25 gain'); close(ic / 150 * 1e9, 67, 0.5, '05-25 base current'); close(ic / 290 * 1e9, 34, 0.5, '05-25 base current from the wrong row'); close(150 * VT / ic, 390e3, 1, '05-25 rπ'); close(1 / (2 * Math.PI * rc * 10e-12), 106e3, 200, '05-25 pole'); close(100 / Math.log2(4e-6 / 15e-9), 12.4, 0.02, '05-25 degrees for one doubling'); close(15e-9 / 0.01, 1.5e-6, 1e-12, '05-25 1% cold'); close(4e-6 / 0.01, 400e-6, 1e-9, '05-25 1% hot');
        says('05', '25', 'Worked example: a gain stage at 10 µA', 'It is the 1.5 V divided by 26 mV.', 'IB = 10 µA / 150 = 67 nA', '1 / (2π × 150 kΩ × 10 pF) = 106 kHz', 'At 125 °C it allows 4 µA, which is 40% of IC.', 'one doubling every 12.4 °C', 'The 2N5088 guarantees 300 at 100 µA', 'with the base tied to the emitter', 'about 6× at 100 nA in this model');
        gone('05', '25', 'practical minimum', 'Use Darlington, accept lower β', 'parallel devices', 'Guard rings', 'Math.min(1, icMa / 0.1)', '~1nA', 'mismatch increases at low');
        assert.match(read('module-05/lesson-25.html'), /id="lc-temp" min="-20" max="125"/);
        close(stored('05', '25', 'M5L25-3').expected, 15e-9 * 2 ** 6 / 5e-6 * 100, 1e-9, '05-25 M5L25-3');
        // The left scale of the β plot: 1, 10 and 100 at their logarithmic heights. The caption compares 1 µA with the peak.
        axisNumbers(page, 'lc-beta-curve', Object.fromEntries([1, 10, 100].map(v => [v, 295 - 275 * Math.log(v) / Math.log(500) + 4])), '05-25');
        const top = Math.max(...Array.from({ length: 5000 }, (_, i) => beta(100 + i * 2, 200))); close(beta(1, 200), 62, 0.5, '05-25 β at 1 µA'); says('05', '25', 'about a third of its peak β, 62 of ' + Math.round(top) + '.'); close(beta(1, 200) / top, 1 / 3, 0.04, '05-25 a third');
    }

    // 05-30. Two sources, two transistors. The source resistance decides.
    {
        const VT = 0.026, page = open('05', '30'), gm = 1e-3 / VT, ib = 1e-3 / 350, rpi = 350 / gm;
        slide(page, { 'cmp-id': 1, 'cmp-vov': 200, 'cmp-beta': 350, 'cmp-rs': '150' });
        close(si(at(page, 'cmp-gm-bjt')), gm, gm * 5e-4, '05-30 BJT gm'); close(si(at(page, 'cmp-gm-mos')), 2e-3 / 0.2, 1e-9, '05-30 MOSFET gm'); close(si(at(page, 'cmp-same-gm')), 1e-3 * gm / 10e-3, 2e-6, '05-30 current for the same gm');
        close(si(at(page, 'cmp-ib')), ib, 1e-9, '05-30 base current'); close(si(at(page, 'cmp-drop')), ib * 150, 1e-6, '05-30 drop at 150 Ω'); assert.equal(at(page, 'cmp-keep'), '98.38%'); close(100 * rpi / (rpi + 150), 98.38, 0.005);
        slide(page, { 'cmp-rs': '10M' }); close(si(at(page, 'cmp-drop')), 28.57, 0.01, '05-30 drop at 10 MΩ'); assert.equal(at(page, 'cmp-keep'), '0.09%'); close(100 * rpi / (rpi + 1e7), 0.0909, 0.0001);
        slide(page, { 'cmp-beta': 0 }); assert.equal(at(page, 'cmp-ib'), '1 mA', '05-30 uses 1, the lowest β the box allows'); slide(page, { 'cmp-beta': 350, 'cmp-rs': 0 }); assert.equal(at(page, 'cmp-keep'), '100.00%', '05-30 with a source of 0 Ω');
        axisNumbers(page, 'gm-comparison-canvas', { 0: 189, 100: 149, 200: 109, 300: 69, 400: 29 }, '05-30');
        // Noise of the two inputs in 10 MΩ, and the noise of the resistor itself.
        const q = 1.602e-19, noise = Math.sqrt(2 * q * ib); close(noise * 1e12, 0.96, 0.005, '05-30 base noise current'); close(noise * 1e7 * 1e6, 9.6, 0.05, '05-30 base noise voltage'); close(23e-15 * 1e7 * 1e6, 0.23, 1e-9, '05-30 CMOS noise voltage'); close(Math.sqrt(4 * 1.381e-23 * 298 * 1e7) * 1e6, 0.41, 0.005, '05-30 resistor noise'); close(350 * VT / 100e6, 91e-9, 1e-12, '05-30 current for 100 MΩ');
        says('05', '30', 'Worked example: which transistor for which source?', 'overdrive voltage', '4 to 20 mS for a VOV of 500 to 100 mV', 'At the same VOV the MOSFET needs 3.85 mA for the same gm, and it must be 3.85 times as wide.', '2.9 µA × 10 MΩ = 29 V', '0.5 pA × 10 MΩ = 5 µV', 'At the same VOV: linear with ID.', 'The two would be equal at VOV = 52 mV.');
        gone('05', '30', '~2-5 mS', 'Square root with', 'Lower shot noise', 'cmp-winner', 'nfinite DC input impedance', 'nfinite input impedance', '5-20mV', 'LDMOS', '&gt;100MΩ', '>100MΩ');
        assert.equal(stored('05', '30', 'M1L30-1').tolerance, 0.02); close(stored('05', '30', 'M1L30-1').expected, 2 / 0.026, 0.1); close(stored('05', '30', 'M5L30-3').expected, 100e-6 / 250 * 2e6, 1e-9, '05-30 M5L30-3');
    }

    // The three audits of the seven short lessons: what they found wrong, worked out from the inputs.
    {
        const VT = 0.026, dB = x => 20 * Math.log10(x);
        // 05-19. The base divider seen from the emitter, the resistance into the base, and a DC shift through a DC gain.
        close(8250 / 101, 82, 0.5, '05-19 divider seen from the emitter'); close(101 * (27.7 + 470) / 1e3, 50.3, 0.05, '05-19 into the base');
        says('05', '19', 'built like the stage of Lesson 5-6, but its emitter resistor is split in two', 'counts as only 8250 Ω / 101 = 82 Ω', 'becomes 100 mV at the second if that stage has a DC gain of 10', 'with a resistor as load cannot give that', 'With a current source as load instead of a resistor, one stage can exceed 1000.');
        // 05-25. The Miller effect at the input, and a curve that is only as good as its fit. The points are read from curve 3 of The Art of Electronics, Figure 8.39.
        const fit = ma => 200 / (1 + (0.008 / ma) ** 0.38) / (1 + ma / 50); for (const [ma, measured] of [[0.0014, 71], [0.01, 104], [0.1, 143], [1, 182]]) close(fit(ma) / measured, 1, 0.1, '05-25 curve at ' + ma + ' mA');
        close(fit(10), 156, 0.5, '05-25 curve at 10 mA'); assert(fit(10) / 210 < 0.8, '05-25: above 1 mA the curve is too low, and the page must say so');
        const gain = 1.5 / VT, rpi = 150 * VT / 10e-6, cin = 10e-12 + 1.7e-12 * (1 + gain); close(1.7 * (1 + gain), 100, 1, '05-25 Miller capacitance'); close(1 / (2 * Math.PI * (1e5 * rpi / (1e5 + rpi)) * cin), 18e3, 500, '05-25 corner at the input'); close(1e-5 / (8.617333e-5 * 398.15) * 1e6, 288, 6, '05-25 hot gm');
        says('05', '25', 'has at most 106 kHz of bandwidth', 'Its β peaks at 210 near 10 mA, where this curve shows 156.', 'limits the stage to about 18 kHz', 'stay flat down to 1 µA at 25 °C', 'Leakage (ICES), base tied to the emitter'); gone('05', '25', 'I<sub>CBO</sub>', 'β (peak)', 'lc-ic-val');
        const labelled = (l, id) => { const page = open('05', l), label = new RegExp('<label for="' + id + '">([^\\n]*?)</label>\\s*<input type="text" id="' + id + '"').exec(read('module-05/lesson-' + l + '.html')); assert(label, '05-' + l + ' has no label right before ' + id); page.document.getElementById(id).previousElementSibling = { tagName: 'LABEL', textContent: label[1].replace(/<[^>]+>/g, '') }; return page; };
        const low = labelled('25', 'lc-ic'); slide(low, { 'lc-ic': '10 µA', 'lc-beta-peak': 290, 'lc-temp': 25 }); assert.equal(at(low, 'lc-gm'), '384.6 µS', '05-25 reads a typed unit');
        slide(low, { 'lc-temp': 125 }); close(si(at(low, 'lc-gm')) * 1e6, 288, 6, '05-25 hot gm on the page');
        // 05-26. What the junction model leaves out, and how the current is typed.
        close(0.1 / 0.15, 0.7, 0.05, '05-26 gm from the curve'); close(100 / 40, 2.5, 1e-9, '05-26 base current of the model');
        says('05', '26', 'So the real gm is only about 0.1 A / 0.15 V = 0.7 S.', 'each with its own small emitter resistor', 'The model alone would have promised 100 mA / 40 = 2.5 mA.', 'IC,peak is the knee current IKF of step 3');
        const high = labelled('26', 'hc-ic'); slide(high, { 'hc-ic': '100 mA', 'hc-ic-peak': 50, 'hc-beta-peak': 120 }); close(parseFloat(at(high, 'hc-beta')), 40, 0.05, '05-26 reads a typed unit'); assert.match(read('module-05/lesson-26.html'), /<input type="text" id="hc-ic" min="0\.1" max="500" value="10">/);
        // 05-30. The same MOSFET, not a wider one, follows a square law. A 5 V supply behind 10 MΩ.
        const factor = (1 / VT) / (2 / 0.2); close(factor ** 2, 14.8, 0.05, '05-30 the same MOSFET'); close((5 - 0.65) / 10, 0.44, 0.006, '05-30 base current behind 10 MΩ'); close((5 - 0.65) / 1e7 * 350 * 1e3, 0.15, 0.005, '05-30 collector current behind 10 MΩ'); close(15 / 91 * 100, 16, 0.6, '05-30 leakage at 91 nA');
        says('05', '30', 'The same transistor would need 3.85² × 1 mA = 14.8 mA.', '10 MΩ = 0.44 µA. That gives about 0.15 mA', 'A source of 9.1 kΩ already halves the signal', 'MOSFET current for the same gm, at the same VOV'); gone('05', '30', 'Key Trade-offs Summary', 'the transistor stays off');
        const two = open('05', '30'); assert.equal(at(two, 'cmp-gm-bjt'), '38.46 mS'); assert.equal(at(two, 'cmp-gm-mos'), '10 mS'); assert.equal(at(two, 'cmp-drop'), '428.6 µV'); slide(two, { 'cmp-rs': 350 * VT / 1e-3 }); assert.equal(at(two, 'cmp-keep'), '50.00%', '05-30 half the signal'); slide(two, { 'cmp-rs': '10M' }); assert.equal(at(two, 'cmp-drop'), '28.57 V');
        // 06-06. Weak inversion is the ceiling of gm / ID. The two laws meet where 2 / VOV reaches it, at 2n VT.
        const square = open('06', '06');
        for (const n of [1, 1.4, 2]) for (const mv of [-100, 5, 20, 40, 50, 60, 80, 120, 200, 400]) { slide(square, { 'sq-vov': mv / 1000, 'sq-n': n }); const r = parseFloat(at(square, 'sq-gmid')), top = 1 / (n * VT); assert(r <= top + 0.06, '06-06 at ' + mv + ' mV and n = ' + n + ': ' + r + ' is above the ceiling ' + top.toFixed(1)); close(r, mv < 2000 * n * VT ? top : 2000 / mv, 0.06, '06-06 gm / ID at ' + mv + ' mV and n = ' + n); }
        for (const mv of [71, 72, 73, 74]) { slide(square, { 'sq-vov': mv / 1000, 'sq-n': 1.4 }); close(parseFloat(at(square, 'sq-err')), 0, 0.1, '06-06: the current must not jump where the two laws meet, at ' + mv + ' mV'); }
        slide(square, { 'sq-vov': 0.05 }); assert.equal(at(square, 'sq-region'), 'subthreshold'); assert(!/gives no current here/.test(at(square, 'sq-note')), '06-06: with a small positive overdrive the square law does not say off'); slide(square, { 'sq-vov': -0.05 }); assert.match(at(square, 'sq-note'), /The square law gives no current here, but the device conducts /);
        // 07-12. The loss grows more slowly than in a MOSFET, and the scaling is too kind above the test current.
        close(1.9 * 60 / (1.45 * 30), 2.6, 0.03, '07-12 loss at twice the current'); close(1.71 * 2, 3.4, 0.05, '07-12 scaled to 120 A');
        const igbt = open('07', '12'); close(row(igbt, 'igbt-results', 'Total device losses', 'W'), 120.6, 0.01, '07-12 starts with the worked example');
        set(igbt, { 'igbt-ic': 120, 'igbt-eon': '1.26m', 'igbt-eoff': '0.45m' }); igbt.context.calculateIGBT(); close(row(igbt, 'igbt-results', 'Total switching losses', 'W') / 20, 3.42, 0.005, '07-12 energy at 120 A in mJ');
        says('07', '12', 'about 2.6 times the loss, not four times', 'it gives 3.4 mJ at 120 A. The curves of the sheet show about 5.7 mJ.', 'The voltages and energies above are typical ones.'); gone('07', '12', 'made up and belong to no real part', 'roughly doubles');
        // 16-12. The guaranteed chip, not only the typical one, and the capacitance of the cable.
        const link = chip => 0.1 / 10 ** (chip / 20) + 4e-6; close(dB(0.1 / link(74)), 72.4, 0.05, '16-12 with the guaranteed 74 dB'); close(link(74) * 1e6, 24, 0.1, '16-12 hum with 74 dB'); close(dB(1 / Math.hypot(1 / 5e4, 2 * Math.PI * 1e4 * 3e-9) / 2), 68, 0.5, '16-12 with 3 nF at 10 kHz'); close(dB(5e4 / 100), 54, 0.05, '16-12 without the resistor in the cold wire');
        says('16', '12', 'The data sheet guarantees only 74 dB for the chip. With such a chip the link rejects 72.4 dB, and 24 µV of hum are left.', 'the 88 dB fall to about 68 dB at 10 kHz', 'its data sheet gives a typical 84 dB', 'Usually T=Send, R=Return, S=Ground', 'would raise the rejection from about 54 dB to 82.9 dB'); gone('16', '12', 'Worst case with the receiver', 'in the worst case', '<strong>Worst case.', 'worst-case rejection', 'would be worth 29 dB');
        const hum = open('16', '12'); set(hum, { 'bl-rx': 74 }); hum.context.calculateHum(); close(row(hum, 'bl-cmrr-results', 'Both errors added', 'dB'), 72.4, 0.06, '16-12 the page shows 72.4 dB with 74 dB'); close(row(hum, 'bl-cmrr-results', 'Hum at the receiver output', 'µV'), 24, 0.1, '16-12 the page shows 24 µV');
        // Pages that showed a bare exercise box now name it.
        for (const [m, l] of [['07', '12'], ['11', '05'], ['16', '12']]) assert(/<h3>Practice Exercises<\/h3>\s*<div id="exercise-container">/.test(read('module-' + m + '/lesson-' + l + '.html')), m + '-' + l + ' has exercises without a heading');
        // The shared panel of 5-9 and 5-26 starts above the floor, so lowering Rb shows the low level reach it.
        const panel = fs.readFileSync(path.join(__dirname, '../assets/practical-schematics.js'), 'utf8'), rb = /Base drive and saturation[\s\S]*?\[\['Rb \(kΩ\)',(\d+),(\d+),(\d+),(\d+)\],\['Forward β',\d+,\d+,\d+,(\d+)\]\]/.exec(panel); assert(rb, 'base drive panel not found');
        const lowLevel = r => Math.max(0.2, 5 - 4.3 * rb[5] / r); assert(lowLevel(+rb[4]) > 1, 'the panel must start out of saturation'); assert.equal(lowLevel(+rb[1]), 0.2, 'the panel must be able to saturate'); assert(panel.includes("'Base drive and saturation','Lower Rb until the low level stops falling.'"), 'the instruction must match the start');
    }
}

// 2-1, 2-3, 2-4, 3-7 and 4-1. The circuits are solved here again, and the page has to show the same.
{
    const page = (m, l) => render(`lessons/module-${m}/lesson-${l}.html`), html = (m, l) => read(`module-${m}/lesson-${l}.html`);
    const says = (m, l, ...all) => { const t = html(m, l).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' '); for (const s of all) assert(t.includes(s), `${m}-${l} does not say: ${s}`); };
    const gone = (m, l, ...all) => { const t = glue(html(m, l).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' ')); for (const s of all) assert(!t.includes(glue(s)), `${m}-${l} still says: ${s}`); };
    const put = (lesson, values) => { for (const [id, v] of Object.entries(values)) lesson.document.getElementById(id).value = String(v); };
    const unit = s => { const m = /^(-?[\d.]+)\s*([GMkmµnpf]?)(?:Hz|V|A)$/.exec(s); assert(m, 'cannot read ' + s); return m[1] * { G: 1e9, M: 1e6, k: 1e3, '': 1, m: 1e-3, 'µ': 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 }[m[2]]; };
    // Complex numbers as [re, im].
    const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], abs = a => Math.hypot(a[0], a[1]);
    const div = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; }, par = (a, b) => div(mul(a, b), add(a, b));
    const dB = x => 20 * Math.log10(x);
    const cap = (f, c) => [0, -1 / (2 * Math.PI * f * c)];
    // The frequency where a falling function passes a level, and the phase margin of a loop gain.
    const falls = (fn, level) => { let f = 1; while (fn(f) > level) f *= 1.0005; return f; };
    const margin = loop => { const f = falls(x => abs(loop(x)), 1); let phase = 0, last = null; for (let x = 1; ; x = Math.min(f, x * 1.01)) { const v = loop(x), p = deg(Math.atan2(v[1], v[0])); if (last !== null) phase += ((p - last + 540) % 360) - 180; else phase = p; last = p; if (x === f) break; } return 180 + phase; };

    // 2-1. The transimpedance from the impedances and an op-amp gain of GBW / jf.
    const tia = (rf, cf, cpd, gbw) => f => { const zf = par([rf, 0], cap(f, cf)), beta = div(cap(f, cpd), add(cap(f, cpd), zf)), loop = mul([0, -gbw / f], beta); return abs(mul(zf, div(loop, add([1, 0], loop)))) / rf; };
    const one = page('02', '01');
    for (const [rf, cf, cpd, gbw] of [[1e6, 1e-12, 10e-12, 10e6], [1e6, 0.1e-12, 10e-12, 10e6], [1e6, 0.4e-12, 10e-12, 10e6], [1e6, 3e-12, 10e-12, 10e6], [1e5, 2.2e-12, 100e-12, 50e6]]) {
        put(one, { 'tia-rf': rf, 'tia-cf': cf, 'tia-cpd': cpd, 'tia-gbw': gbw }); change(one, 'tia-freq', 4);
        const real = falls(tia(rf, cf, cpd, gbw), Math.SQRT1_2); close(unit(text(one, 'tia-bw')) / real, 1, 0.006, `2-1 bandwidth with ${rf} ohm and ${cf} F`);
        for (const log of [4, 5.5, 7]) { change(one, 'tia-freq', log); close(unit(text(one, 'tia-vout')) / (1e-6 * rf * tia(rf, cf, cpd, gbw)(10 ** log)), 1, 0.002, '2-1 output at 10^' + log + ' Hz'); }
    }
    { let most = 0; for (let cf = 0.2; cf < 3; cf += 0.02) most = Math.max(most, falls(tia(1e6, cf * 1e-12, 10e-12, 10e6), Math.SQRT1_2) * 2 * Math.PI * 1e6 * cf * 1e-12); close(most, 1.4, 0.04, '2-1: more bandwidth than the formula'); }
    close(falls(tia(1e6, 0.5e-12, 10e-12, 10e6), Math.SQRT1_2) / 1e3, 430, 5, '2-1 question 1 with a real op-amp');
    const q = 1.602177e-19, kT = 1.380649e-23 * 300; close(Math.sqrt(2 * q * 1e-6) * 1e6 * 1e9, 566, 1, '2-1 shot noise'); close(Math.sqrt(4 * kT * 1e6) * 1e9, 129, 1, '2-1 noise of 1 MΩ'); close(4 * kT / 1e6 / (2 * q) * 1e9, 50, 3, '2-1 equal noise'); close(25 + 10 * Math.log2(100 / 2), 80, 2, '2-1 hot photodiode'); close(deg(Math.atan(15.9e3 / Math.sqrt(15.9e3 * 1e6))), 7, 0.3, '2-1 without CF');
    // The calculator and the exercise ask for the same phase margin, and a very low bandwidth is not cut off.
    for (const [cf, want] of [[1.5e-12, 'About 48°: OK'], [2.2e-12, 'About 62°: OK'], [1e-12, 'About 35°: raise Cf']]) { put(one, { 'tia-rf': 1e5, 'tia-cf': cf, 'tia-cpd': 20e-12, 'tia-gbw': 10e6 }); change(one, 'tia-freq', 4); assert.equal(text(one, 'tia-stable'), want, '2-1 with ' + cf + ' F'); }
    put(one, { 'tia-rf': 1e6, 'tia-cf': 1e-6, 'tia-cpd': 10e-12 }); change(one, 'tia-freq', 4); close(unit(text(one, 'tia-bw')), 0.159, 0.001, '2-1 bandwidth below 1 Hz');
    // Both plots number every decade and every 20 dB, so no sentence has to give the size of a box. tools/test-chart-curves.js checks the places.
    for (const [l, id, hertz, dB] of [['01', 'tia-canvas', '1 10 100 1k 10k 100k 1M 10M 100M', '80 60 40 20 0 −20 −40'], ['03', 'filt-canvas', '10 100 1k 10k 100k', '0 −20 −40 −60']]) { const words = render(`lessons/module-02/lesson-${l}.html`).document.getElementById(id).getContext('2d').operations.map(o => /^fillText\((.*),[^,]+,[^,]+\)$/.exec(o)).filter(Boolean).map(m => m[1]); for (const n of (hertz + ' ' + dB).split(' ')) assert(words.includes(n), `2-${l} has no ${n} on its axes`); assert(words.includes('Frequency (Hz)') && words.includes('Gain (dB)'), `2-${l} axis names`); gone('02', l, 'One box is'); }
    says('02', '01', 'With 1&nbsp;MΩ, the shot noise is the larger of these two', 'With an ideal op-amp, R<sub>F</sub> and C<sub>F</sub> set it and nothing else does'); gone('02', '01', 'All I<sub>pd</sub> flows through');
    says('02', '01', 'use the largest R<sub>f</sub> that the bandwidth and the output swing allow', '566&nbsp;nV/√Hz, and R<sub>f</sub> adds 129&nbsp;nV/√Hz', '2&nbsp;nA typical and 30&nbsp;nA maximum', 'about 7&deg; of phase margin', 'What is the −3 dB bandwidth with an ideal op-amp?', "'Transimpedance / Rf'"); gone('02', '01', 'smallest R<sub>f</sub>', 'leaks this much or more', 'the circuit will be stable', 'no margin at all', 'can never be fast');

    // 2-3. The build of the lesson, solved at its two nodes. The buffer copies n2.
    const [R, C1, C2] = [11250, 20e-9, 10e-9], y = (f, c) => [0, 2 * Math.PI * f * c];
    const sallen = ({ c1 = C1, c2 = C2, toOut = false, source }) => f => {
        const g = [1 / R, 0], up = div(add(g, toOut ? [0, 0] : y(f, c2)), g), into = source ? source(f) : [0, 0]; // n1 = up x n2
        const sum = add(add(mul(up, add(g, into)), mul(add(up, [-1, 0]), add(g, y(f, c1)))), [0, 0]);
        return abs(div(source ? into : g, sum));
    };
    close(dB(sallen({})(1e4)), -40, 0.1, '2-3 at 10 kHz'); close(dB(sallen({ c1: 0 })(1e4)), -23, 0.2, '2-3 without C1'); close(dB(sallen({ c2: 0 })(1e4)), 0, 1e-6, '2-3 without C2'); close(dB(sallen({ toOut: true })(1e4)), 0, 1e-6, '2-3 with C2 to the output');
    const through = sallen({ source: f => y(f, 100e-12) }), peak = [...Array(600)].map((_, i) => 10 * 10 ** (i / 200)).reduce((a, f) => through(f) > through(a) ? f : a, 10);
    close(0.1 * through(peak) * 1e3, 0.5, 0.01, '2-3 peak in mV'); close(peak, 1000, 15, '2-3 peak frequency'); close(dB(through(100) / through(10)), 20, 0.2, '2-3 below the peak'); close(dB(through(1e5) / through(1e4)), -20, 0.2, '2-3 above the peak');
    const behind = sallen({ source: () => [1e-6, 0] }); assert(behind(10) > behind(1000) && behind(1000) > behind(1e4), '2-3: a source behind a resistor gives a lowpass');
    { const seen = { f0: [], q: [], amp: [] }; for (let c = 0; c < 64; c++) { const t = i => c >> i & 1 ? 1.05 : 0.95, r = Math.sqrt(t(0) * t(1) * t(2) * t(3)); seen.f0.push(1 / r); seen.q.push(2 * r / (t(3) * (t(0) + t(1)))); const k = 1 + (2 - 1 / 1.3) * t(4) / t(5); seen.amp.push(r / (t(0) * t(3) + t(1) * t(3) + t(0) * t(2) * (1 - k))); }
        close(Math.max(...seen.f0), 1.11, 0.006, '2-3 f0 with 5% parts'); close(Math.max(...seen.q), 1.05, 0.006, '2-3 Q with 5% parts'); close(Math.min(...seen.amp), 0.9, 0.05, '2-3 lowest Q with gain'); close(Math.max(...seen.amp), 2.5, 0.06, '2-3 highest Q with gain'); }
    says('02', '03', 'If you read about &minus;23&nbsp;dB, C<sub>1</sub> is missing', 'through a 100 pF capacitor', 'move Q by about 5% and f<sub>0</sub> by up to 11%', 'anywhere from 0.9 to 2.5'); gone('02', '03', 'not a lowpass', 'if you read &minus;20&nbsp;dB', 'Sensitivity Warning');

    // 2-4. No false glitch at the start, and hysteresis equal to the noise is not enough.
    const four = page('02', '04');
    for (const noise of [0, 50, 90]) for (let i = 0; i < 25; i++) { change(four, 'cmp-noise', noise); assert.equal(text(four, 'cmp-glitches'), '0', '2-4 counts a glitch with 100 mV of hysteresis and ' + noise + ' mV of noise'); assert.equal(text(four, 'cmp-status'), 'Clean switching'); }
    change(four, 'cmp-noise', 100); assert.equal(text(four, 'cmp-status'), 'Hysteresis too small!'); put(four, { 'cmp-hyst': 0, 'cmp-freq': 1000 }); { let seen = 0; for (let i = 0; i < 20; i++) { change(four, 'cmp-noise', 200); seen += +text(four, 'cmp-glitches') > 0; } assert(seen > 10, '2-4 no longer shows glitches without hysteresis'); }
    // Late positive feedback does not oscillate. A ground shift larger than the gap does.
    const flips = (lag, shift) => { let out = 1, plus = 2.5 + 2.5 * 10 / 114.7, n = 0, seen = [1, 1]; const dt = 1e-7, k = 1 - Math.exp(-dt / lag), N = 5e4; for (let i = 0; i < N; i++) { plus += ((out ? 2.5 + 2.5 * 10 / 114.7 : 2.5 * 100 / 110) - plus) * k; seen.push(2 + i / N < plus + (out ? 0 : shift) ? 1 : 0); const next = seen.shift(); if (next !== out) { out = next; n++; } } return n; };
    for (const lag of [1e-8, 1e-6, 1e-5]) assert.equal(flips(lag, 0), 1, '2-4: a lag of ' + lag + ' s'); assert(flips(4.5e-8, 0.46) > 100, '2-4: a ground shift larger than the gap'); close((2.5 - 0.0625) * 4, 9.75, 1e-9); close((2.5 + 0.0625) * 4, 10.25, 1e-9);
    says('02', '04', "{ text: 'Output current that shifts the ground or supply at the comparator', correct: true }", 'In a non-inverting trigger the output goes HIGH when the input rises above VTH', 'The output now changes at 9.75 V falling and 10.25 V rising', 'In a real design use about twice the noise'); gone('02', '04', 'too much delay', 'Never use an op-amp', 'Always use a real comparator', 'Ground bounce from output switching');

    // 5-9. The standard resistor is the next E12 value below RB, so the base current is at least the designed one. 6-11. Only a low-side switch switches the return of the load.
    { const five = page('05', '09'), E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82], ohms = id => { const m = /^([\d.]+)\s?Ω$/.exec(text(five, id)); assert(m, '5-9 ' + id + ' shows ' + text(five, id)); return +m[1]; };
      for (const vcc of [5, 12, 24]) for (const rc of [10, 40, 100, 330, 1000]) for (const beta of [20, 50, 200]) for (const odf of [2, 5, 10]) for (const vin of [3.3, 5, 12]) {
        put(five, { 'sw-vcc': vcc, 'sw-rc': rc, 'sw-beta': beta, 'sw-odf': odf }); change(five, 'sw-vin', vin); const rb = (vin - 0.7) / ((vcc - 0.2) / rc * odf / beta);
        const below = Math.max(...[-1, 0, 1, 2, 3, 4].flatMap(p => E12.map(e => e * 10 ** p)).filter(x => x <= rb * 1.0001)); close(ohms('sw-rb-std') / below, 1, 1e-9, `5-9 standard value below ${rb.toFixed(2)} ohm`);
      } }
    { const row = /Load return<\/td>([\s\S]*?)<\/tr>/.exec(html('06', '11'))[1].match(/>[^<>\s][^<>]*</g).map(c => c.slice(1, -1)); assert.deepEqual(Array.from(row), ['Switched by NMOS', 'Always at ground', 'Always at ground'], '6-11 load return'); }

    says('02', '04', 'The gap between them is called hysteresis', 'with the cathode at the supply', 'Such a diode is called a flyback diode'); gone('02', '04', 'answers late');

    // 3-7. Loop gains with a resistive Zo. The second op-amp pole gives 60 degrees without a load.
    const buffer = ({ gbw = 20e6, second = 27e6, zo = 75, cl = 115e-12, riso = 0, after = false, cs = 0, rs = 0 }) => f => {
        const a = div([0, -gbw / f], [1, second ? f / second : 0]), branch = cs ? par(cap(f, cl), add([rs, 0], cap(f, cs))) : cap(f, cl), all = add([riso, 0], branch);
        return mul(a, div(after ? branch : all, add([zo, 0], all)));
    };
    close(margin(buffer({})), 25, 1, '3-7 without Riso'); close(margin(buffer({ riso: 150 })), 54, 1, '3-7 with Riso'); assert(margin(buffer({ riso: 150, after: true })) < margin(buffer({})) - 10, '3-7: feedback after Riso alone is worse than no Riso');
    close(margin(buffer({ second: 0 })), 50, 0.5, '3-7 one-pole op-amp'); close(margin(buffer({ second: 0, riso: 150 })) - margin(buffer({ second: 0 })), 30, 1, '3-7 margin that comes back');
    close(falls(f => abs(buffer({ second: 0 })(f)), 1) / 1e6, 15.4, 0.05, '3-7 crossover with the load'); close(falls(f => abs(buffer({ second: 0, riso: 150 })(f)), 1) / 1e6, 14.5, 0.1, '3-7 crossover with Riso');
    { const load = { gbw: 10e6, second: 13.5e6, zo: 50, cl: 500e-12 }, none = margin(buffer(load)), old = margin(buffer({ ...load, cs: 500e-12, rs: 32 })), now = margin(buffer({ ...load, cs: 5e-9, rs: 25 })), large = margin(buffer({ ...load, cs: 5e-9, rs: 5000 })); assert(old - none < 5 && now - none > 25 && Math.abs(large - none) < 2, `3-7 snubber: ${none}, ${old}, ${now}, ${large}`); }
    close(1 / (2 * Math.PI * 150 * 115e-12) / 1e6, 9.2, 0.05, '3-7 lowpass of Riso'); close(1 / (Math.PI * 10e6 * 200e-12), 159, 0.5, '3-7 exercise 3'); close(1 / (50 * 100e-12) / 10e6 / 10, 2, 1e-9, '3-7 a tenth of a wavelength');
    // The rule of thumb needs the crossover with the load when CL is large. The words quote these numbers.
    { const load = { gbw: 10e6, second: 0, zo: 50, cl: 5e-9 }, fc = falls(f => abs(buffer(load)(f)), 1), rule = f => 1 / (Math.PI * f * 5e-9); close(fc / 1e6, 2.48, 0.01, '3-7 crossover with 5 nF'); close(rule(10e6), 6.4, 0.05); close(rule(fc), 26, 0.5); close(margin(buffer({ ...load, riso: rule(10e6) })), 39, 0.5, '3-7 rule with the GBW'); close(margin(buffer({ ...load, riso: rule(fc) })), 78, 0.6, '3-7 rule with the loaded crossover'); }
    // Start values of the snubber: good for a load pole at the crossover, bad for one more than twice as high. Rs = Zo/2 lowers the pole.
    for (const second of [0, 15e6]) { const change = k => { const load = { gbw: 10e6, second, zo: 50, cl: 1 / (2 * Math.PI * 50 * k * 10e6) }; return margin(buffer({ ...load, cs: 10 * load.cl, rs: 25 })) - margin(buffer(load)); }; assert(change(1) > 10 && change(2.5) < 0, '3-7 snubber start values'); }
    close((16 - Math.sqrt(256 - 20)) / 10 * 11, 0.7, 0.01, '3-7 pole of the snubber');
    // Cf across Rf, gain of 2.
    for (const [cf, want] of [[1e-18, 45], [2e-12, 59], [20e-12, 37]]) close(margin(f => div(buffer({ second: 0, cl: 300e-12 })(f), add([1, 0], div(par([1e4, 0], cap(f, cf)), [1e4, 0])))), want, 0.5, `3-7 with a Cf of ${cf} F`);
    { const at = c => falls(f => abs(buffer({ second: 30e6, cl: c })(f)), 1), lag = f => deg(Math.atan(f / 30e6)); close(margin(buffer({ second: 30e6, cl: 1e-18 })), 60, 0.1); close(lag(at(1e-18)) - lag(at(115e-12)), 5, 0.6, '3-7 the op-amp takes less at the lower crossover'); }
    // The calculator shows what the text says it shows. The correction for a real op-amp is tried on one with a second pole at 1.5 times the GBW, which has 60° on its own.
    { const first = page('03', '07'), shows = values => { put(first, values); first.context.updateCapLoad(); return first.document.getElementById('cap-load-result').innerHTML.replace(/<[^>]+>/g, '').replace(/\s+/g, ' '); };
      const large = shows({ gbw: 10, zo: 50, cl: 5000, 'noise-gain': 1 }), two = shows({ gbw: 20, zo: 75, cl: 300, 'noise-gain': 2 }); assert(/With CL: fc = 2\.48\sMHz, PM = 14\.4°/.test(large), '3-7 calculator with 5 nF: ' + large); assert(/With CL: fc = [\d.]+\sMHz, PM = 45\.0°/.test(two), '3-7 calculator with a gain of 2: ' + two);
      close(margin(buffer({ gbw: 10e6, second: 15e6, cl: 1e-18 })), 60, 0.3);
      for (const cl of [10, 100, 1000, 5000]) for (const ng of [1, 3, 10]) { const m = /With CL: fc = ([\d.]+)\s?(M|k)Hz, PM = (-?[\d.]+)°.*Take about 30° × fc ÷ GBW off each phase margin/.exec(shows({ gbw: 10, zo: 50, cl, 'noise-gain': ng })); assert(m, '3-7 does not say how to correct the phase margin'); close(m[3] - 30 * m[1] * (m[2] === 'M' ? 1e6 : 1e3) / 10e6, margin(f => div(buffer({ gbw: 10e6, second: 15e6, zo: 50, cl: cl * 1e-12 })(f), [ng, 0])), 3, `3-7 corrected phase margin with ${cl} pF and a gain of ${ng}`); } }
    // With the loaded crossover the rule holds, also when the result is less than half of Zo.
    for (const cl of [5e-9, 12.7e-9, 30e-9, 100e-9]) { const load = { gbw: 10e6, second: 0, zo: 50, cl }, fc = falls(f => abs(buffer(load)(f)), 1), riso = 1 / (Math.PI * fc * cl); assert(margin(buffer({ ...load, riso })) > 70, '3-7 rule with the loaded crossover and ' + cl); assert(cl < 6e-9 || riso < 25); }
    const seven = page('03', '07'), E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], next = v => { for (let p = -3; ; p++) for (const x of E24) if (x * 10 ** p >= v * (1 - 1e-9)) return x * 10 ** p; };
    for (const [fc, cl] of [[5, 500], [50, 200], [20, 115], [10, 200], [5, 10000], [5, 10], [0.1, 10]]) {
        put(seven, { 'fc-iso': fc, 'cl-iso': cl }); seven.context.calcIsoResistor(); const want = 1 / (Math.PI * fc * cl * 1e-6), shown = text(seven, 'iso-result') || seven.document.getElementById('iso-result').innerHTML, m = /E24\):<\/strong> ([\d.]+) Ω/.exec(shown); assert(m, '3-7 shows no standard value'); close(m[1] / next(want), 1, 1e-6, `3-7 standard value for ${fc} MHz and ${cl} pF`); assert.equal(/so small that its pole/.test(shown), want > 1000); assert.equal(/is less than half of Z.*Enter it here.*is right too/.test(shown), want <= 1000);
    }
    for (const [r, l, c, dominates] of [[50, 0, 10, false], [1000, 1, 10, false], [10000, 0, 150, true], [100, 0, 500, true], [100, 0, 0, false]]) { put(seven, { 'load-r': r, 'load-l': l, 'load-c': c, 'gbw-rlc': 10 }); seven.context.updateRLCLoad(); assert.equal(/The capacitor dominates/.test(seven.document.getElementById('rlc-result').innerHTML), dominates, `3-7 load of ${r} ohm, ${l} uH, ${c} pF`); assert.equal(/has no capacitor/.test(seven.document.getElementById('rlc-result').innerHTML), c === 0); }
    put(seven, { 'load-r': 1000, 'load-l': 1, 'load-c': 253.3, 'gbw-rlc': 10 }); seven.context.updateRLCLoad(); assert(/near crossover/.test(seven.document.getElementById('rlc-result').innerHTML), '3-7 a resonance at the crossover');
    put(seven, { gbw: 20, zo: 75, cl: 115, 'noise-gain': 1 }); seven.context.updateCapLoad(); { const shown = seven.document.getElementById('cap-load-result').innerHTML; assert(/f<sub>c<\/sub> = 20\.0\sMHz/.test(shown) && /f<sub>c<\/sub> = 15\.4\sMHz/.test(shown), '3-7 crossovers: ' + shown); assert(shown.includes('A real one has less. If its data sheet says 60°, the op-amp loses 30° when the crossover is at the GBW'), '3-7 does not say what the calculator leaves out'); }
    says('03', '07', 'shows a crossover of 2.48&nbsp;MHz and a phase margin of only 14°', '6.4&nbsp;Ω, and that raises the phase margin only to 39°', 'With 2.48&nbsp;MHz the rule gives 26&nbsp;Ω, and the phase margin is 78°', 'is about half of Z<sub>o</sub> or more, keep it', 'with a noise gain of 2, and it shows a phase margin of 45°', 'about 59° with 2&nbsp;pF and about 37° with 20&nbsp;pF', 'about 30% lower than the formula above says', 'If the pole is more than twice as high as the crossover, the start values below take phase margin away', 'At 15.4 MHz that is about 5° less than at 20 MHz', 'At 10&nbsp;MHz one wavelength is then 20&nbsp;m, so the limit is 2&nbsp;m');
    says('03', '07', 'Do not take the feedback after R<sub>iso</sub> on its own', 'when R<sub>s</sub> is much smaller than Z<sub>o</sub>', 'Start with C<sub>s</sub> ≈ 10 × C<sub>L</sub>', 'a lowpass filter at 9.2 MHz', 'a pole at Z<sub>o</sub>/(2πL)', 'shorter than about a tenth of a wavelength', 'input >= 150 && input <= 180'); gone('03', '07', 'increases with frequency!', '>> Z<sub>o</sub>', '5-meter cable', 'Feedback Factor (1/β)');

    // 4-1. The calculator against the law of section 4, at every temperature it offers.
    const junction = page('04', '01'), volt = t => 1.380649e-23 * (t + 273.15) / 1.602176634e-19;
    const drop = (is25, n, t, i) => { const is = is25 * ((t + 273.15) / 298.15) ** (3 / n) * Math.exp(1.12 / n * (1 / volt(25) - 1 / volt(t))); return n * volt(t) * Math.log(i / is + 1); };
    for (const [log, n, i] of [[-8.6, 1.8, -3], [-12, 1, -3], [-9, 1.4, -5]]) for (const t of [-40, 0, 25, 27, 100, 125]) {
        put(junction, { 'pn-is': log, 'pn-n': n, 'pn-i': i }); change(junction, 'pn-t', t); const v = x => drop(10 ** log, n, x, 10 ** i);
        close(number(text(junction, 'pn-vd')), v(t), 0.0006, `4-1 drop at ${t} C`); close(number(text(junction, 'pn-tc')), (v(t + 0.5) - v(t - 0.5)) * 1e3, 0.02, `4-1 tempco at ${t} C`); const note = text(junction, 'pn-note'); assert.equal(/lower/.test(note), t > 25, note); assert.equal(/higher/.test(note), t < 25, note);
    }
    close(drop(10 ** -8.6, 1.8, 25, 1e-3), 0.62, 0.03, '4-1 the calculator starts near the 1N4148 of its table'); assert(/id="pn-is"[^>]*value="-8\.6"/.test(html('04', '01')));
    put(junction, { 'pn-is': -15, 'pn-n': 1 }); change(junction, 'pn-t', 25); assert.equal(text(junction, 'pn-is-val'), '1 fA');
    put(junction, { 'pn-n': 1.8, 'pn-i': -3 }); change(junction, 'pn-t', 100); { const note = text(junction, 'pn-note'); assert(/higher/.test(note) && /ignore this result/.test(note) && !/the drop falls/.test(note), '4-1 above 1.2 V: ' + note); }
    for (const log of [-15, -12, -8.6]) for (const n of [1, 1.55, 1.8, 2]) for (const i of [-6, -3.55, -2.15, -1]) for (const t of [-40, 0, 60, 125]) { put(junction, { 'pn-is': log, 'pn-n': n, 'pn-i': i }); change(junction, 'pn-t', t); const note = text(junction, 'pn-note'), v = number(text(junction, 'pn-vd')); if (/the drop falls/.test(note)) assert(t > 25 ? /lower/.test(note) : /higher/.test(note), '4-1 note contradicts itself: ' + note); else assert(/ignore this result/.test(note) && v > 1.15, '4-1 note at ' + v + ' V: ' + note); }
    close(100 * Math.exp(-4), 2, 0.2, '4-1 the -1 at 4nVT'); close(4 * 1.8 * 25.85, 190, 5, '4-1 4nVT with n = 1.8'); close(Math.exp(5 / 25.85) - 1, 0.21, 0.005, '4-1 5 mV'); close(5e22 / 1e10 / 1e12, 5, 1e-9, '4-1 atoms'); close(0.0259 / 250e-6, 103.6, 0.05, '4-1 rd'); close(25 + 150 / 1.83, 107, 0.1, '4-1 thermometer'); close(0.400 / (1.87 * 0.0259) / Math.LN10, 3.6, 0.03, '4-1 decades below'); close(Math.log10(9.3e-3 / 0.96e-6), 4, 0.03, '4-1 decades of the lab');
    { const n = 1.752 * 0.02585, sheet = 2.52e-9, solve = (r, meter) => { let v = 0.3; for (let k = 0; k < 400; k++) v += 0.3 * (n * Math.log(Math.max(1e-12, (10 - v) / r - v / meter) / sheet + 1) - v); return v; }, bare = solve(1e7, 1e15); close((bare - solve(1e7, 1e7)) * 1e3, 1.3, 0.4, '4-1 a 10 MΩ meter'); close((bare - solve(1e7, 1e6)) * 1e3, 14, 1, '4-1 a 1 MΩ meter'); close(bare / 1e7 * 1e6, 0.03, 0.005, '4-1 current of the meter'); }
    says('04', '01', '0.27 V at 1 µA, 0.62 V at 1 mA and 0.9 V at 100 mA', '<strong>~0.15&nbsp;V</strong>', 'for one or two microseconds', 'about \\(0.45\\,\\mathrm{V}\\) lower', 'Two silicon diodes with \\(n = 1\\) are in parallel'); gone('04', '01', 'Lab 27', 'as Lab 1', 'similar slope', 'in the thousands', 'steals a comparable current', '0.45 V; at 100 mA');
}

// 5-5, 5-6, 5-7, 5-9, 6-3 and 6-11. The circuits are solved here again, and the pages have to show the same.
{
    const page = (m, l) => render(`lessons/module-${m}/lesson-${l}.html`), html = (m, l) => read(`module-${m}/lesson-${l}.html`).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' ');
    const says = (m, l, ...all) => { const t = html(m, l); for (const s of all) assert(t.includes(s), `${m}-${l} does not say: ${s}`); };
    const gone = (m, l, ...all) => { const t = glue(html(m, l)); for (const s of all) assert(!t.includes(glue(s)), `${m}-${l} still says: ${s}`); };
    const put = (lesson, values) => { for (const [id, v] of Object.entries(values)) change(lesson, id, v); };
    const unit = s => { const m = /^(-?[\d.,]+)\s*([kMmµ]?)(?:Ω|V|A|W|×|%)?$/.exec(s); assert(m, 'cannot read ' + s); return m[1].replace(/,/g, '') * { M: 1e6, k: 1e3, '': 1, m: 1e-3, 'µ': 1e-6 }[m[2]]; };
    const halve = (f, lo, hi) => { for (let k = 0; k < 200; k++) { const x = (lo + hi) / 2; if (f(x) > 0) lo = x; else hi = x; } return lo; };   // f falls
    const VT = 0.02585, IS = 4.67e-15, par = (a, b) => a * b / (a + b), vbe = i => VT * Math.log(i / IS + 1);
    // Collector current of a stage with a divider and an emitter resistor, with a junction and with base current.
    const stage = (vcc, r1, r2, re, beta) => halve(ic => vcc * r2 / (r1 + r2) - ic / beta * par(r1, r2) - vbe(ic) - ic * (1 + 1 / beta) * re, 0, 1);

    // 5-5. The divider that the calculator suggests is stiff at every setting, and no resistor is negative.
    const five = page('05', '05');
    for (const vcc of [5, 12, 24]) for (const ic of [0.1, 1, 10]) for (const vce of [1, 6, 10]) for (const beta of [50, 150, 400]) {
        put(five, { 'bias-vcc': vcc, 'bias-ic': ic, 'bias-vce': vce, 'bias-beta': beta });
        const r1 = unit(text(five, 'calc-r1')), r2 = unit(text(five, 'calc-r2')), re = unit(text(five, 'calc-re')), what = `5-5 with ${vcc} V, ${ic} mA, ${vce} V and β ${beta}`;
        assert(par(r1, r2) < 0.1 * beta * re, what + ': the divider fails the check in the text');
        const rc = (vcc - 1.5 - vce) / ic * 1e3;
        if (rc <= 0) assert.equal(text(five, 'calc-rc'), 'Not possible. Lower VCE.', what); else close(unit(text(five, 'calc-rc')) / rc, 1, 0.001, what + ': RC');
    }
    { const at = beta => stage(12, 47e3, 10e3, 1e3, beta) * 1e3; change(five, 'sens-method', 'vdiv', 'change');
      for (const beta of [100, 200, 300]) close(number(text(five, 'sens-ic' + beta)) / at(beta), 1, 0.02, '5-5 stiff divider at β ' + beta);
      close(number(text(five, 'sens-var').slice(1)), 100 * (at(400) - at(50)) / (at(400) + at(50)), 1, '5-5 spread of the stiff divider'); }
    says('05', '05', 'I<sub>C</sub> = (2.1 V − 0.7 V) / (1000 Ω + 8250 Ω/150) = 1.33 mA. Without it you would calculate 1.4 mA.'); close((2.1 - 0.7) / (1000 + 8250 / 150) * 1e3, 1.33, 0.005, '5-5 example'); close(12 * 10 / 57, 2.1, 0.01, '5-5 example'); close(par(47, 10), 8.25, 0.005, '5-5 example');
    // The dot stands on the load line and on the curve of the chosen base current.
    for (const [vcc, rc, re, ib] of [[12, 3, 0.5, 10], [12, 3, 0.5, 50], [20, 0.5, 0, 50], [5, 10, 2, 5], [5, 10, 2, 50], [12, 3, 0.5, 23]]) {
        put(five, { 'll-vcc': vcc, 'll-rc': rc, 'll-re': re, 'll-ib': ib });
        const m = /VCE = ([\d.]+) V and IC = ([\d.]+\s?[mµ]?)A\./.exec(text(five, 'll-note')); assert(m, '5-5 load line without a note');
        const v = +m[1], i = unit(m[2] + 'A'), ideal = 150 * ib * 1e-6;
        close((vcc - v) / ((rc + re) * 1e3) / i, 1, 0.01, `5-5 load line at ${ib} µA: off the line`); if (v < 0.3) close(v, 0.3 * i / ideal, 0.006, `5-5 load line at ${ib} µA: off the curve`); else close(i / ideal / (1 + v / 100), 1, 0.002, `5-5 load line at ${ib} µA: off the curve`); assert.equal(/saturated/.test(text(five, 'll-note')), v < 0.3, '5-5 load line: saturated or not');
    }
    // S of the collector feedback, from two solutions with a little leakage.
    { const ic = (beta, rc, rb, leak) => halve(i => beta * (12 - (i + ib(i, beta, leak)) * rc - 0.65 - ib(i, beta, leak) * rb), -1, 1), ib = (i, beta, leak) => (i - (beta + 1) * leak) / beta;
      const s = (ic(150, 4.7e3, 22e3, 1e-9) - ic(150, 4.7e3, 22e3, 0)) / 1e-9; says('05', '05', 'S = (β+1)/(1 + β×RC/(RC+RB))'); close(151 / (1 + 150 * 4.7 / 26.7), s, 0.02, '5-5 S'); }
    { const s = (rth, re, beta) => (beta + 1) * (1 + rth / re) / (beta + 1 + rth / re); close(s(0.1 * 150, 1, 150), 15, 0.7, '5-5 S at the limit of the stiffness check'); }
    // The model answer of the design task holds for every β it names.
    says('05', '05', 'In E24 parts: 750, 3k0, 39k and 9k1.', 'With &beta; = 100 it is 1.89&nbsp;mA, and with &beta; = 300 it is 2.02&nbsp;mA.', 'at &beta; = 100 that is 7.5&nbsp;k&Omega;', '12&nbsp;V / 48.8&nbsp;k&Omega; = 246&nbsp;&micro;A, which is 12%');
    close(stage(12, 39e3, 9.1e3, 750, 100) * 1e3, 1.89, 0.03, '5-5 answer at β 100'); close(stage(12, 39e3, 9.1e3, 750, 300) * 1e3, 2.02, 0.03, '5-5 answer at β 300'); assert(par(39, 9.1) <= 0.1 * 100 * 0.75 && 12 / 48.1 <= 0.4, '5-5 answer is not stiff');
    { const at = b => b * (12 * 9.1 / 48.1 - 0.7) / (par(39, 9.1) + (b + 1) * 0.75); close(at(100), 1.89, 0.005, '5-5 answer with 0.7 V at β 100'); close(at(300), 2.02, 0.005, '5-5 answer with 0.7 V at β 300'); }
    { const vb = 12 * 9.1 / 48.1, ic = (vb - 0.7) / 0.75; close(vb, 2.27, 0.005, '5-5 VB'); close(ic, 2.09, 0.005, '5-5 IC'); close(12 - 3 * ic, 5.7, 0.05, '5-5 VC'); }
    { const lost = part => 100 * part / (1 + part); says('05', '05', 'costs you about 9% of the collector current. At half the limit it costs about 5%.'); close(lost(0.1), 9, 0.2, '5-5 at the limit'); close(lost(0.05), 5, 0.3, '5-5 at half the limit'); }
    says('05', '05', 'down before saturation and 6&nbsp;V up', 'can swing about 3.4&nbsp;V'); gone('05', '05', 'under a percent or so', '+11%', 'BETA = 150', '56k and 12k', 'thermal runaway)', 'S approaches 1.', 'about 4&nbsp;V down');

    // 5-6. A bias point that cannot hold gets no green light.
    const six = page('05', '06');
    for (const [vcc, gain, says] of [[12, 10, 'No clipping'], [12, 100, 'Bias not stable · lower target gain'], [5, 100, 'Bias not stable · lower target gain'], [12, 18, null], [12, 19, 'Bias not stable · lower target gain']]) {
        put(six, { 'ce-vcc': vcc, 'ce-gain': gain, 'ce-vin': 1 }); if (says) assert.equal(text(six, 'ce-status'), says, `5-6 at ${vcc} V and a gain of ${gain}`); else assert.notEqual(text(six, 'ce-status'), 'Bias not stable · lower target gain', `5-6 at ${vcc} V and a gain of ${gain}`);
    }
    { put(six, { 'ce-vcc': 12, 'ce-gain': 100 }); const r1 = unit(text(six, 'ce-r1')), r2 = unit(text(six, 'ce-r2')), re = unit(text(six, 'ce-re')) + 1e-9, at = shift => halve(i => 12 * r2 / (r1 + r2) - i / 150 * par(r1, r2) - (0.6 + shift) - i * re, -1, 1); assert(at(0.02) < 0.6 * at(0), '5-6: 20 mV of VBE should change this bias a lot'); }
    says('05', '06', 'A transistor that gets no collector current takes far more base current and pulls the base down too.', 'can rise only about 3.6&nbsp;V', 'Z<sub>in(base)</sub> ≈ 150×26&nbsp;Ω', 'a few tens of pF at 1 mA (estimate)', 'If V<sub>CE</sub> is only one or two tenths of a volt, the transistor is saturated.', "'10M', '100M'"); close(0.963 * par(6, 10), 3.6, 0.02, '5-6 swing');
    gone('05', '06', 'the first node that is wrong is at or after the fault', '~30-50pF');
    // An open RC: the emitter current has to come through the base.
    { const i = halve(i => 12 * 5.6 / 52.6 - i * par(47e3, 5.6e3) - vbe(i) - i * 600, 0, 1); assert(12 * 5.6 / 52.6 - i * par(47e3, 5.6e3) < 0.8, '5-6: an open RC should pull the base down'); }

    // 5-7. No emitter above its supply, and the distortion of the dead zone from its harmonics.
    const seven = page('05', '07');
    for (const [vcc, ie, re] of [[12, 2, 2.2], [12, 10, 10], [5, 2, 2.2], [24, 10, 2], [12, 0.5, 0.5], [12, 5, 2.2]]) {
        put(seven, { 'ef-vcc': vcc, 'ef-ie': ie, 'ef-re': re, 'ef-beta': 150, 'ef-rs': 10 }); const ve = ie * re, fits = ve + 0.65 < vcc;
        for (const [id, value] of [['ef-ve', ve], ['ef-vb', ve + 0.65], ['ef-swing', Math.min(ve, vcc - ve - 0.65)]]) if (fits) close(number(text(seven, id).replace('±', '')), value, 0.051, `5-7 ${id} with ${ie} mA and ${re} kΩ`); else assert.equal(text(seven, id), 'Not possible', `5-7 ${id} with ${ie} mA and ${re} kΩ`);
        // RE lies in parallel with what the emitter shows. A bias point that cannot exist has no signal values either.
        const small = 26 / ie, into = small + 10e3 / 150, out = into * re * 1e3 / (into + re * 1e3);
        if (!fits) { for (const id of ['ef-re-prime', 'ef-zin', 'ef-zout', 'ef-av', 'ef-ratio']) assert.equal(text(seven, id), 'Not possible', `5-7 ${id} with ${ie} mA and ${re} kΩ`); continue; }
        close(unit(text(seven, 'ef-zout')) / out, 1, 0.01, '5-7 output impedance'); assert(unit(text(seven, 'ef-zout')) < re * 1e3, '5-7: RE in parallel must keep Zout below RE');
        close(unit(text(seven, 'ef-ratio')) / (150 * (small + re * 1e3) / out), 1, 0.05, '5-7 impedance ratio');
    }
    for (const [bias, amp] of [[0, 2], [0, 5], [0.5, 2], [0.55, 2], [1, 0.5], [0.3, 1], [1.2, 2]]) {
        put(seven, { 'bias-voltage': bias, 'signal-amp': amp }); const half = (1.2 - bias) / 2, N = 4096, y = k => { const v = amp * Math.sin(2 * Math.PI * k / N); return Math.abs(v) > half ? v - Math.sign(v) * half : 0; };
        const harmonic = n => { let a = 0; for (let k = 0; k < N; k++) a += y(k) * Math.sin(2 * Math.PI * n * k / N) * 2 / N; return a; }; let rest = 0; for (let n = 3; n < 200; n += 2) rest += harmonic(n) ** 2;
        close(number(text(seven, 'thd-val')), 100 * Math.sqrt(rest) / harmonic(1), 0.2, `5-7 distortion at ${bias} V of bias and ${amp} V`); close(number(text(seven, 'dead-zone')), 1.2 - bias, 0.0051, '5-7 dead zone');
    }
    put(seven, { 'bias-voltage': 0, 'signal-amp': 0.5 }); assert.equal(text(seven, 'thd-val'), 'no output', '5-7: 0.5 V does not turn on either transistor');
    says('05', '07', 'const fLog = i / 100 * 6;', 'I<sub>E</sub> &times; (R<sub>E</sub>&nbsp;||&nbsp;R<sub>L</sub>)', '2.34&nbsp;mA &times; 96&nbsp;&Omega; = 0.22&nbsp;V', 'the total would be about 46&nbsp;&Omega;', 'This is <strong>thermal runaway</strong>', 'peak, if the driver reaches the supply'); close(2.34 * par(2200, 100) / 1e3, 0.22, 0.005, '5-7 largest negative peak'); close(11 + 5238 / 151, 46, 0.5, '5-7 output impedance');
    gone('05', '07', 'negative slew', 'essential for impedance matching', '≈ 1.2V', 'VCC - 2VBE');

    // 5-9. A warning for each limit, and the power card with its own duty.
    const nine = page('05', '09');
    for (const [rc, beta, odf, vin] of [[100, 50, 5, 5], [100, 200, 2, 5], [30, 50, 5, 5], [1000, 100, 10, 3.3], [100, 60, 5, 5]]) {
        put(nine, { 'sw-vcc': 12, 'sw-rc': rc, 'sw-beta': beta, 'sw-odf': odf, 'sw-vin': vin }); const ic = 11.8 / rc * 1e3, t = text(nine, 'sw-note');
        assert.deepEqual([/forced β is above 10/.test(t), /too much for a 2N3904/.test(t), /too much for most logic pins/.test(t)], [beta / odf > 10, ic > 200, ic * odf / beta > 20], `5-9 warnings with ${rc} Ω, β ${beta} and overdrive ${odf}`);
    }
    put(nine, { freq: 10, 'ic-sw': 100, 'vcc-sw': 12 }); close(number(text(nine, 'p-cond')), 0.2 * 100 / 2, 0.05, '5-9 conduction loss'); close(number(text(nine, 'p-switch')), 2 * 0.5 * 12 * 100 * 100e-9 * 1e4, 0.05, '5-9 switching loss');
    says('05', '09', 'The switch is on half of the time. Each edge lasts 100 ns', 'The load turns on and cannot be switched off', 'Needs an extra NPN when VCC is above the MCU supply', 'shows about 0.4&nbsp;V at this current, so expect 50 to 60&nbsp;mW', 'A saturated switch shows about 0.2 V between collector and emitter.', 'more than twenty times as much'); close(0.4 * 118 + 11, 58, 1, '5-9 heat in a real part'); assert(1400 / 60 > 20, '5-9: the coil against the transistor');
    gone('05', '09', 'Better protection', 'Inverting or level shift', 'clamp at 60&nbsp;V');

    // 6-3. Drain current and drain voltage in both regions, from Newton steps.
    const three = page('06', '03'), fet = (k, rs, rd, vth, vg) => { let i = 0; const next = i => { const over = Math.max(0, vg - i * rs - vth), v = 12 - i * (rd + rs); return v < over ? k * (over * v - v * v / 2) : k * over * over / 2; };
        for (let n = 0; n < 400; n++) { const e = i - next(i), slope = 1 - (next(i + 1e-9) - next(i - 1e-9)) / 2e-9; i -= 0.5 * e / slope; } return { id: i, vd: 12 - i * rd, triode: 12 - i * (rd + rs) < vg - i * rs - vth }; };
    for (const [vth, rs, rd, k] of [[2, 1000, 1500, 25], [2.1, 1000, 1500, 25], [1.5, 1000, 1500, 25], [0.8, 0, 1500, 25], [2, 0, 1500, 25], [2.5, 1000, 1500, 25], [1, 1000, 10000, 100], [3, 3000, 100, 1], [0.8, 0, 10000, 100], [0.8, 1000, 6000, 25]]) {
        put(three, { 'cs-vth': vth, 'cs-rs': rs, 'cs-rd': rd, 'cs-k': k }); const own = fet(k / 1e3, rs, rd, vth, 3.26), fixed = fet(k / 1e3, 0, rd, vth, 2.283), what = `6-3 with Vth ${vth} V, RS ${rs}, RD ${rd} and k ${k}`;
        close(number(text(three, 'cs-id')), own.id * 1e3, 0.0051, what + ': drain current'); close(number(text(three, 'cs-vd')), own.vd, 0.0051, what + ': drain voltage'); close(number(text(three, 'cs-id0')), fixed.id * 1e3, 0.051, what + ': fixed gate voltage'); assert(own.vd > 0, what);
        assert.equal(text(three, 'cs-region'), own.id <= 0 ? 'cut off' : own.triode ? 'triode, hardly any gain' : 'saturation ✓', what + ': region');
        // In triode the formulas for the gain mean nothing, so the boxes stay empty there.
        const gain = Math.sqrt(2 * k / 1e3 * own.id) * rd, seen = ['cs-av', 'cs-avdeg'].map(id => text(three, id)); if (own.triode) assert.deepEqual(seen, ['—', '—'], what + ': a gain in triode'); else { close(number(seen[0].replace('−', '-')), -gain, 0.051, what + ': gain'); close(number(seen[1].replace('−', '-')), -gain / (1 + gain / rd * rs), 0.0051, what + ': gain without CS'); }
        const ratio = fixed.id / own.id, note = text(three, 'cs-note'); assert(note.endsWith(rs === 0 ? 'no feedback in either circuit.' : own.triode && fixed.triode ? 'both circuits are in triode here, so the drain resistor sets most of the current.' : ratio > 1.5 ? `, ${ratio.toFixed(1)} times as much.` : ratio < 0.1 ? 'the stage is almost off.' : ratio < 0.67 ? 'too little, so the gain drops.' : 'happens to match the design.'), what + ': ' + note);
    }
    { const f = fet(0.025, 0, 1500, 1.5, 2.283); says('06', '03', 'The real current is a little lower, 7.5 mA. The drain sits at about 0.7 V'); close(f.id * 1e3, 7.54, 0.02, '6-3 fixed gate voltage'); close(f.vd, 0.7, 0.03, '6-3 drain voltage'); }
    { const pole = r => 1 / (2 * Math.PI * par(r, 597e3) * 78e-12); says('06', '03', 'With 20 pF the gate has 78 pF.', 'A 10 k&Omega; source gives a pole at 207 kHz. A 1 M&Omega; sensor gives 5.5 kHz. With the 597 k&Omega; input it forms a divider, and only 37% of its signal reaches the gate.'); close(pole(1e4) / 1e3, 207, 1, '6-3 pole'); close(pole(1e6) / 1e3, 5.5, 0.05, '6-3 pole'); close(597 / 1597, 0.37, 0.005, '6-3 divider');
      says('06', '03', 'makes 124 &Omega;. So with a 10 &micro;F capacitor the corner is at about 130 Hz.'); close(par(141.4, 1000), 124, 0.2, '6-3 source resistance'); close(1 / (2 * Math.PI * 1e-5 * par(141.4, 1000)), 130, 2, '6-3 corner'); close(1 / (2 * Math.PI * 1e-5 * 1000), 16, 0.1, '6-3 corner with RS alone');
      says('06', '03', 'So the output clips 1.5 V above its rest voltage.', 'At R<sub>D</sub> = 5.3 k&Omega; both have the same room, 5.3 V.', 'The output can fall to about 1.7 V.', 'At that point the current is 6.8 mA and the overdrive has grown to 0.74 V, while C<sub>S</sub> still holds the source at 1.0 V.'); const edge = rd => halve(v => 11 - v - 12.5 * v * v * rd, 0, 3); close(edge(1.5), 0.74, 0.001, '6-3 overdrive at the edge'); close(12.5 * edge(1.5) ** 2, 6.8, 0.05, '6-3 current at the edge'); let best = 0, most = 0; for (let rd = 1; rd < 10; rd += 0.05) { const swing = Math.min(rd, 11 - rd - edge(rd)); if (swing > most) { most = swing; best = rd; } } close(best, 5.3, 0.06, '6-3 best RD'); }
    gone('06', '03', 'halves the available output swing', 'the same gate voltage with a source', '4.6 kHz', '113 Hz', 'stays near the target');

    // 6-11.
    says('06', '11', 'so 0.2 V at 0.1 A acts like 2 Ω', 'Do this in the simulator only.', 'On the bench the source normally follows the gate. But if the 12&nbsp;V supply is off, the source stays at 0&nbsp;V, and the full 20&nbsp;V is between gate and source.', 'Divide the drain voltage by the drain current. If the result is far above the R<sub>DS(on)</sub> in the data sheet, the MOSFET is only partly on.'); gone('06', '11', 'VCE(sat)/IC ≈ 50mΩ');
    // The words around these numbers.
    says('05', '05', 'ID ≈ 15×IB, which makes the divider stiff. With 12 V and 10×IB the stiffness check below just fails.', 'The β of a 2N3904 is about 50% higher at 125 °C than at 25 °C.', 'What holds the current when it gets warm', 'It passes less base current when V<sub>C</sub> falls', 'This small stage only drifts.', '(R<sub>E</sub> + R<sub>TH</sub>/β)', 'Emitter bias is drawn without base current, so its line is flat.', 'has an S of about 15. For S < 10, keep R<sub>TH</sub> at 9 × R<sub>E</sub> or less.', 'is +8% on V<sub>B</sub>', 'The bottom of R<sub>E</sub> now sits at 0.5&nbsp;V', "placeholder: 'e.g. 100k'", 'A real collector stops 0.1&nbsp;V to 0.2&nbsp;V above the emitter');
    // The stability factor of the page, S = (1 + β)(1 + r) ÷ (1 + β + r), with r = RTH ÷ RE.
    { const S = (beta, r) => (1 + beta) * (1 + r) / (1 + beta + r); for (const beta of [100, 150, 300]) assert(S(beta, 9) < 10, '5-5: S with 9 × RE'); close(S(150, 15), 14.6, 0.1, '5-5: S of a divider that just passes'); }
    { const zin = r => 1 / (1 / 47 + 1 / 5.6 + 1 / r); says('05', '06', '47 kΩ and 5.6 kΩ, as in the build below, make 5 kΩ. The whole stage then has about 4.8 kΩ without the bypass and 2.2 kΩ with it.', 'changes the current by about a sixth', 'If the supply current is zero, R1 is open.'); gone('05', '06', 'An open R1 alone does this'); close(zin(1e9), 5, 0.01, '5-6 divider'); close(zin(154), 4.85, 0.01, '5-6 input without the bypass'); close(zin(3.9), 2.19, 0.01, '5-6 input with the bypass'); }
    { const rise = (11 / 58) / (10 / 57); close(100 * (rise - 1), 8, 0.2, '5-5 divider with 11 kΩ'); close(100 * ((12 * 11 / 58 - 0.68) / (12 * 10 / 57 - 0.68) - 1), 12, 0.5, '5-5 emitter with 11 kΩ'); }
    { const ve = gain => 1e-3 * (6000 / gain - 26); says('05', '06', 'a gain above about 18 leaves less than 0.3 V across R<sub>E</sub>'); assert(ve(18) > 0.3 && ve(19) < 0.3, '5-6: gain and emitter voltage'); }
    says('05', '07', 'Output swing, no load', 'Between the two red lines neither transistor conducts. The width of this dead zone is 1.2&nbsp;V minus the bias voltage', 'The sliders above do not change this chart.', '2 × VBE ≈ 1.3&nbsp;V'); says('05', '09', 'The calculator uses V<sub>CE(sat)</sub> = 0.2 V. That fits a 2N3904 up to about 50 mA.', 'either fully on or fully off', 'It needs a current limit');
    // The power card shows the same numbers before and after its script runs.
    { const fresh = page('05', '09'); for (const id of ['p-cond', 'p-switch', 'p-total', 'eff']) says('05', '09', 'id=\"' + id + '\">' + text(fresh, id).replace(' ', '&nbsp;') + '</div>'); }
}

// 13-1, 13-2, 14-8, 14-9 and 14-12. Every curve and number is worked out here again.
{
    const page = (m, l) => render(`lessons/module-${m}/lesson-${l}.html`), html = (m, l) => read(`module-${m}/lesson-${l}.html`).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' ');
    const says = (m, l, ...all) => { const t = html(m, l); for (const s of all) assert(t.includes(s), `${m}-${l} does not say: ${s}`); };
    const gone = (m, l, ...all) => { const t = glue(html(m, l)); for (const s of all) assert(!t.includes(glue(s)), `${m}-${l} still says: ${s}`); };
    // What the canvas did since the last call: paths as points, and words with their place.
    const drawing = (lesson, id) => {
        const ops = lesson.document.getElementById(id).getContext('2d').operations, from = drawing.seen.get(lesson) || 0, paths = [], words = []; drawing.seen.set(lesson, ops.length);
        for (const o of ops.slice(from)) {
            const m = /^(\w+)\((.*)\)$/s.exec(o); if (!m) continue; const a = m[2].split(',');
            if (m[1] === 'moveTo') paths.push([a.map(Number)]); else if (m[1] === 'lineTo' && paths.length) paths[paths.length - 1].push(a.map(Number));
            else if (m[1] === 'arc') paths.push([a.slice(0, 2).map(Number), 'dot']); else if (m[1] === 'fillText') words.push({ text: a.slice(0, -2).join(',').trim(), x: +a[a.length - 2], y: +a[a.length - 1] });
        }
        return { paths, curves: paths.filter(p => p.length > 100), dots: paths.filter(p => p[1] === 'dot').map(p => p[0]), words };
    };
    drawing.seen = new Map();
    const put = (lesson, values) => { const ids = Object.keys(values); for (const id of ids) lesson.document.getElementById(id).value = String(values[id]); change(lesson, ids[ids.length - 1], values[ids[ids.length - 1]]); };

    // 14-8. The charge under the drawn current has to be the charge on the drawn capacitor. Box, status and curve agree.
    const soft = page('14', '08'); drawing(soft, 'ss-canvas');
    for (const method of ['voltage', 'current', 'duty']) for (const [uF, vout, ms, lim] of [[1000, 5, 10, 2], [1000, 5, 1, 2], [10000, 24, 0.5, 0.5], [100, 12, 5, 10], [4700, 3.5, 20, 1], [8020, 5, 20, 2], [1000, 1, 10, 9], [10, 1, 50, 2]]) {
        put(soft, { 'ss-cout': uF, 'ss-vout': vout, 'ss-tss': ms, 'ss-ilim': lim, 'ss-method': method });
        const C = uF * 1e-6, ask = C * vout / ms * 1e3, held = method === 'current' || ask > lim, amps = held ? lim : ask, full = C * vout / amps, what = `14-8 ${method}, ${uF} µF, ${vout} V, ${ms} ms, ${lim} A`;
        { const box = text(soft, 'ss-icharge'); close(number(box) / (/mA$/.test(box) ? 1e3 : 1) / amps, 1, 0.012, what + ': charging current'); close(number(text(soft, 'ss-energy')) / (C * vout * vout * 500), 1, 0.01, what + ': energy'); }
        const status = soft.document.getElementById('ss-status').innerHTML; assert.equal(/Within current limit/.test(status), !held, what + ': status');
        if (held) close(number(/([\d.]+) ms\./.exec(status)[1]), full * 1e3, 0.051, what + ': time to full output');
        if (held && method === 'current') assert.match(status, /Charges at the current limit\..* This method does not use the soft start time\./, what);
        else if (held) { const [, needs, allows] = /This ramp needs ([\d.]+) A\. The limit allows ([\d.]+) A/.exec(status); close(+needs, ask, 0.051, what + ': current of the ramp'); assert(+needs > +allows, what + ': ' + status); assert.equal(+allows, lim, what); }
        const { curves, words, paths } = drawing(soft, 'ss-canvas'), [volts, current] = curves.slice(-2), mark = (label, right) => words.filter(w => w.text === label && (w.x > 400) === right)[0];
        const peak = vout / 0.12, above = peak > 1.2 * Math.max(amps, lim), spike = paths.filter(p => p.length === 3 && p[0][0] > 400).pop(); close((160 - spike[1][1]) / (peak / (1.2 * Math.max(amps, lim)) * (160 - 40)), 1, 0.005, what + ': height of the peak without soft start'); assert.equal(spike[1][1] < 40, above, what + ': a peak off the scale leaves the chart at the top');
        assert(words.some(w => w.x > 400 && w.text === `Without soft start: ${peak.toFixed(0)} A${above ? ', off the scale' : ''}`) && mark('With soft start', true) && mark('With soft start', false), what + ': both curves are named in both charts');
        const size = p => 160 - p[1], topV = 160 - (mark(vout + ' V', false).y - 3), topI = 160 - (mark(lim.toFixed(1) + ' A', true).y - 3);
        close(Math.max(...volts.map(size)) / topV, 1, 0.01, what + ': the voltage label is at the height of the final value'); close(Math.max(...current.map(size)) / topI, amps / lim, 0.01, what + ': the current label is at the height of the limit');
        const across = Math.max(ms / 1e3, full) * 2, charge = current.reduce((a, p) => a + size(p) / topI * lim, 0) * across / (current.length - 1);
        if (full / across * current.length > 20) close(charge / (C * vout), 1, 0.03, what + ': charge under the drawn current');
        for (const p of [0.1, 0.25, 0.4, 0.5]) { const k = Math.round(p * (volts.length - 1)); close(size(volts[k]) / topV, Math.min(1, p * across / full), 0.02, what + ': drawn voltage'); }
    }
    { const start = load => { let v = 0, t = 0; for (; v < 5 && t < 0.1; t += 1e-6) v += (2 - load) / 1e-3 * 1e-6; return t; }; close(start(0) * 1e3, 2.5, 0.01, '14-8 start without a load'); close(start(1) * 1e3, 1e-3 * 5 / (2 - 1) * 1e3, 0.01, '14-8 start with a load of 1 A'); assert(start(2) >= 0.0999, '14-8: a load as large as the limit never starts'); }
    says('14', '08', 'Tss = Cout × Vout / (Ilimit - Iload)', 'It does not limit the current into the input capacitors when you plug the supply in.', 'The peak without soft start assumes 0.1&nbsp;Ω in the source and 0.02&nbsp;Ω in the capacitor.', 'Energy stored in Cout', 'MOSFET in saturation, holding the current', 'An NTC thermistor is a resistor whose resistance falls as it heats up.', 'With 5&nbsp;V, 0.02&nbsp;Ω and 0.1&nbsp;Ω this is 42&nbsp;A. Holds for a source connected straight to the capacitor.', 'In a buck converter the current limit sets the peak.', 'in addition to V(out)/5&nbsp;&Omega;. L1 and Cout can also ring at the start and add to this.', 'Cout × Vout / Tss, up to the current limit');
    { // A buck converter without soft start or limit: the upper switch stays on until the output reaches 5 V. The inductor does not keep the peak below the box.
        const peak = L => { let i = 0, v = 0, top = 0; for (let t = 0; t < 2e-3; t += 1e-8) { const out = v + i * 0.02; if (out >= 5) break; i += (12 - i * 0.1 - out) / L * 1e-8; v += i / 1e-3 * 1e-8; top = Math.max(top, i); } return top; }; assert(peak(1e-5) > 1.2 * 5 / 0.12, '14-8: peak with 10 µH is ' + peak(1e-5)); }
    gone('14', '08', 'Soft start prevents inrush current', 'faster soft start than minimum', 'MOSFET in linear region', 'no SS', '10-100×', 'the inductor and the current limit keep the peak lower');

    // 14-9. A linear regulator never makes power, and the marked point lies on the limit and on the load line.
    const limit = page('14', '09'), most = number(/id="cl-vout"[^>]*max="([\d.]+)"/.exec(html('14', '09'))[1]); assert(most < 15, '14-9: the output has to stay below the 15 V input'); drawing(limit, 'cl-canvas');
    for (const mode of ['constant', 'foldback', 'hiccup']) for (const v of [3, 5, 12, most]) for (const r of [0.1, 1, 4, 20]) for (const lim of [0.5, 3, 10]) {
        put(limit, { 'cl-vout': v, 'cl-rload': r, 'cl-ilim': lim, 'cl-foldback': 0.3, 'cl-mode': mode });
        const over = v / r > lim, isc = 0.3 * lim, i = !over ? v / r : mode === 'foldback' ? isc / (1 - (lim - isc) * r / v) : lim, share = over && mode === 'hiccup' ? 0.1 : 1, what = `14-9 ${mode}, ${v} V, ${r} Ω, ${lim} A`;
        const op = /^([\d.]+)\s?V, ([\d.]+)\s?A( while it is on)?$/.exec(text(limit, 'cl-op')); assert.equal(!!op[3], share < 1, what); close(+op[1], i * r, 0.051, what + ': voltage'); close(+op[2], i, 0.0051, what + ': current');
        const heat = number(text(limit, 'cl-power')); close(heat, share * (15 - i * r) * i, 0.051, what + ': heat'); assert(heat >= 0, what + ' makes power'); assert.equal(/average/.test(text(limit, 'cl-power')), share < 1, what);
        const { curves, dots } = drawing(limit, 'cl-canvas'), [x, y] = dots[dots.length - 1], curve = curves[curves.length - 1]; const near = curve.reduce((a, p) => Math.min(a, Math.hypot(p[0] - x, p[1] - y)), 1e9);
        if (mode !== 'foldback') { const top = Math.min(...curve.map(p => p[1])); assert(curve.every(p => Math.abs(p[1] - top) < 0.5), what + ': the limit is flat down to 0 V'); }
        if (over) assert(near < 4, `${what}: the marked point is ${near.toFixed(0)} pixels away from the limit curve`);
    }
    says('14', '09', 'The input is 15&nbsp;V. The regulator is linear', 'In a buck, the output current stops below the limit by half of the inductor ripple', 'Set the load to 1&nbsp;Ω to go past the limit', 'The limit then falls to almost half.', 'Flat limit at Ilim, also called brick-wall', 'Stays off until you restart it', 'Power Dissipation During Limit (linear regulator):', 'Itrip &minus; ΔI<sub>L</sub>/2', 'In a boost converter, whose switch sits at ground as in this drawing, only the part 1&nbsp;&minus;&nbsp;D of the average reaches the output.');
    gone('14', '09', 'Average may exceed limit', 'Hard shutdown', '(1 + 0.004×ΔT)', 'the rest of the voltage into heat');
    { put(limit, { 'cl-vout': number(/id="cl-vout"[^>]*value="([\d.]+)"/.exec(html('14', '09'))[1]), 'cl-rload': 1, 'cl-ilim': number(/id="cl-ilim"[^>]*value="([\d.]+)"/.exec(html('14', '09'))[1]), 'cl-mode': 'hiccup' }); assert.match(text(limit, 'cl-status'), /10% of the time/, '14-9: a load of 1 Ω goes past the limit at the starting values'); }

    // 14-12. Both examples, the corners and the wording around the 400 V bus.
    const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1], below = x => { const d = 10 ** Math.floor(Math.log10(x)); return d * Math.max(...E24.filter(e => e <= x / d + 1e-9)); };
    { const most = 5 / (564e-6 * Math.log(400 / 60)), r = below(most); close(most, 4670, 5, '14-12 largest resistor for the bus'); assert.equal((2.636 / 564e-6 / 1e3).toFixed(2), '4.67'); assert.equal((5 / 1.897).toFixed(3), '2.636'); assert.equal(40 / 5, 8); close(r, 4300, 1e-6, '14-12 resistor for the bus'); close(r * 564e-6 * Math.log(400 / 60), 4.6, 0.01, '14-12 time on the bus'); close(400 * 400 / r, 37.2, 0.05, '14-12 power on the bus'); close(0.5 * 564e-6 * 16e4, 45.1, 0.05, '14-12 energy on the bus'); close(400 / r * 1e3, 93, 0.1, '14-12 current on the bus');
      says('14', '12', '\\frac{2.636}{564\\times10^{-6}} = 4.67', '\\textbf{4.3 k}\\Omega', 'It takes 4.6 s with the largest capacitor.', '= 37.2\\,\\mathrm{W}', '= 45.1\\,\\mathrm{J}', '= 93.0\\,\\mathrm{mA}', 'takes up to <strong>37 W</strong>'); }
    { const t = (r, c) => r * c * Math.log(6) * 1e3; close(t(12, 2640e-6), 57, 0.3, '14-12 first design at +20%'); close(t(9.1, 2640e-6), 43, 0.05, '14-12 9.1 Ω at +20%'); close(t(9.1, 2200e-6), 35.9, 0.05, '14-12 9.1 Ω at the printed value'); close(50 / (2640e-6 * Math.log(6)) / 1e3, 10.6, 0.05, '14-12 limit at +20%'); close(t(10, 2640e-6), 47.3, 0.05, '14-12 10 Ω at +20%'); assert(50 - t(10, 2640e-6) < 3); close(50 - t(9.1, 2640e-6), 7, 0.1, '14-12 room at +20%'); assert.equal(below(50 / (2640e-6 * Math.log(6)) / 1e3), 10); assert.equal(E24[E24.indexOf(1) + 23], 9.1); close(1200 / 9.1, 132, 0.2, '14-12 peak current'); close(1440 / 9.1, 158, 0.5, '14-12 standing power');
      says('14', '12', 'its 47 ms become 57 ms and miss the 50 ms deadline', 'The limit is then 10.6 Ω for the whole path', 'The next E24 value down is 10 Ω. It needs 47.3 ms, and that leaves less than 3 ms', 'to 9.1 Ω. It needs 43.0 ms and leaves 7 ms.', 'With 12 Ω the worst-case test in section 6 fails. With 9.1 Ω it passes. Use 9.1 Ω on a real board.', 'The 12 Ω of example A fails here with 57 ms.', 'That is 8 W on average, eight times the rating.', 'it takes 35.9 ms', 'from 100 mA to 132 mA', 'from 120 mW to 158 mW', 'Electrolytic &plusmn;20%', 'C at +20%, board at maximum ambient', 'Size R for the printed value plus 20%. Then test it hot.', 'This example is for paper only.'); }
    says('14', '12', 'A <strong>larger R is a smaller hole</strong>', 'A 400 V bus can kill, even some time after the power is off.', 'Never test a part with your finger.', 'This lesson uses 60 V within 5 s as its example.', 'because M1 is off while the rail is up');
    gone('14', '12', 'or a fingertip', '80%;', '+80%', '376 W', 'typically 5 seconds', 'The <strong>hole size is R', 'a low-side FET already placed', 'opens within a second or two', 'at \\(C_{min}\\) is still', 'opposite conclusion', 'one binds', 'leaves 16%', 'time to spread', 'derated value for ceramics', 'technician must still measure', 'keep the low-side FET off until');
    says('14', '12', 'For a ceramic part too, use the printed value plus its tolerance. The lost capacitance comes back as the voltage falls.', 'A discharge circuit can fail, so nobody may rely on it alone.', 'describes it in section 7.3.6', 'The sliders start at the numbers of example A.', '\\frac{5}{1.897} = 2.636\\,\\mathrm{s}', 'Rounding down to E24 can leave almost no room. Check the time with the largest resistor.', 'maker of test equipment</a> lists these numbers for the pins of a mains plug that has just been pulled out.', 'TI TPS54620, section 7.3.6</a>', 'Vishay D/CRCW e3</a>', 'Vishay NFR25</a>', 'Its full text is not free, so this lesson does not quote it.');
    // Two results in one line are wider than a phone.
    gone('14', '12', '(E24, rounded DOWN)', '\\quad t_{actual}', '\\qquad E =', 'if left permanently connected'); gone('14', '13', 'sinks current to pull its output down', 'nowhere to send it');
    { // 100 µF printed, 40 µF left at 12 V, through 100 Ω to 2 V. The time lies far above the one for the 40 µF, and below the one for the printed value.
        let v = 12, t = 0; for (; v > 2; t += 1e-7) v -= v / 100 / (100e-6 / (1 + 1.5 * (v / 12) ** 2)) * 1e-7; assert(t > 1.8 * 100 * 40e-6 * Math.log(6) && t < 100 * 100e-6 * Math.log(6), '14-12 ceramic capacitor: ' + t); }
    { // The sliders reach both examples, and the page starts at the first one.
        const slider = id => { const a = new RegExp(`id="${id}" min="([\\d.-]+)" max="([\\d.-]+)" step="([\\d.]+)" value="([\\d.-]+)"`).exec(html('14', '12')).slice(1).map(Number); return { step: a[2], start: a[3], near: x => a[0] + Math.round((x - a[0]) / a[2]) * a[2], reach: x => x >= a[0] && x <= a[1] }; };
        for (const [id, wanted] of [['dis-v0', [1.2, 400].map(Math.log10)], ['dis-c', [2200, 564, 2640].map(Math.log10)], ['dis-t', [0.05, 5].map(Math.log10)]]) { const s = slider(id); for (const x of wanted) assert(s.reach(x) && Math.abs(10 ** (s.near(x) - x) - 1) < 0.0015, `14-12: ${id} does not reach ${10 ** x}`); assert(Math.abs(10 ** (s.start - wanted[0]) - 1) < 0.0015 && Math.abs(s.near(s.start) - s.start) < 1e-9, '14-12: start of ' + id); }
        const s = slider('dis-vf'); assert(Math.abs(s.near(s.start) - s.start) < 1e-9 && Math.abs(s.start - 100 / 6) < 0.05 && Math.abs(s.near(15) - 15) < 1e-9, '14-12: target slider'); }
    // The calculator: rounded down it always meets the deadline, and its advice follows the power the resistor sees.
    const rail = page('14', '12'), si = s => { const m = /^([\d.]+)\s*([mkMµn]?)/.exec(s); return m[1] * { '': 1, m: 1e-3, k: 1e3, M: 1e6, 'µ': 1e-6, n: 1e-9 }[m[2]]; };
    for (const v0 of [0.079, 0.7, 1.38, 2.6]) for (const c of [1, 2.67, 3.342, 3.67]) for (const pct of [5, 16.5, 40]) for (const t of [-2, -0.5, 1]) {
        put(rail, { 'dis-v0': v0, 'dis-c': c, 'dis-vf': pct, 'dis-t': t }); const shown = x => +x.toPrecision(3), V = shown(10 ** v0), C = shown(10 ** c) * 1e-6, T = shown(10 ** t), ln = Math.log(V / shown(V * pct / 100)), r = below(T / (C * ln)), what = `14-12 with ${V.toFixed(1)} V, ${(C * 1e6).toFixed(0)} µF, ${pct}% and ${T.toFixed(2)} s`;
        close(si(text(rail, 'dis-r')) / r, 1, 0.01, what + ': resistor'); assert(si(text(rail, 'dis-tact')) <= T * 1.005, what + ' misses the deadline'); const p = V * V / r, e = 0.5 * C * V * V, note = text(rail, 'dis-note');
        assert.equal(/Switch it with a FET/.test(note), p > 1, what + ': ' + note); assert.equal(/Choose one rated for about twice that/.test(note), p <= 1 && e > 1, what + ': ' + note); assert(!/wirewound/.test(note), what);
        assert.equal(/may stay connected/.test(note), p <= 1 && e <= 1, what + ': ' + note);
        // The note works out the capacitor that holds 20% more. One E24 step is smaller than that, so the deadline is missed every time.
        const slow = 1.2 * r * C * ln, said = /This resistor would then take ([\d.]+ [mµnk]?)s and miss the deadline, so enter the printed value plus 20%\./.exec(note); assert(said, what + ': ' + note);
        close(si(said[1]) / slow, 1, 0.006, what + ': time at +20%'); assert(slow > T, what + ': ' + note); assert(!/Comfortable/.test(note), what);
        close(+/met with (\d+)% to spare/.exec(note)[1], (1 - r * C * ln / T) * 100, 0.51, what + ': room');
    }

    { // The lesson says that the calculator predicts the 47.3 ms of example A, so the opening settings have to show them.
        const start = Object.fromEntries(['dis-v0', 'dis-c', 'dis-vf', 'dis-t'].map(id => [id, +new RegExp(`id="${id}"[^>]* value="([\\d.-]+)"`).exec(html('14', '12'))[1]])); put(rail, start);
        says('14', '12', 'against the 47.3&nbsp;ms the calculator predicted', 't_{actual} = 26.4 \\times 1.792 = 47.3'); assert.deepEqual(['dis-v0-val', 'dis-c-val', 'dis-t-val', 'dis-r', 'dis-tact'].map(id => text(rail, id)), ['1.2 V', '2200 µF', '50 ms', '12 Ω', '47.3 ms'], '14-12: the calculator does not start with example A'); }
    { assert(Math.max(...E24.map((e, k) => (E24[k + 1] || 10) / e)) < 1.16, 'one E24 step'); put(rail, { 'dis-v0': 2.602, 'dis-c': 2.751, 'dis-vf': 15, 'dis-t': 0.699 }); close(si(text(rail, 'dis-r')), 4300, 1, '14-12: example B with its 20% entered gives the resistor of the lesson'); }

    // 13-1 and 13-2.
    says('13', '01', 'A low-dropout regulator (LDO) is a linear regulator that needs only a small voltage between input and output.', '<td>Current Limit</td>', '<td>Thermal Shutdown</td>', '1 µF to 47 µF ceramic', '5 - 150 µV<sub>rms</sub>, for all noise between 10 Hz and 100 kHz', 'that is 4.35&nbsp;W, and the load gets only 1.65&nbsp;W.'); gone('13', '01', 'Linear regulators (LDOs', 'Power consumed with no load', 'Low current (&lt;100mA)', 'Both are simple', 'Minimum ESR');
    says('13', '02', 'ΔVout = ΔIL / (8 × fsw × C)', '= 2 / (1 + √(1 + 4K/D²))', 'about I<sub>out</sub> × √(D(1 − D)) RMS. For small ripple that is at most half of the load current.', 'the inductor feeds the load without the input.', 'That takes an inductor of 5 to 10 times the boundary value.', '1&nbsp;A / (8 × 500&nbsp;kHz × 47&nbsp;µF) = 5.3&nbsp;mV'); gone('13', '02', 'Complex function of L, f, load');
    { // Discontinuous mode, one cycle after the other, against the formula in the table.
        const Vin = 12, D = 0.4, L = 2e-6, f = 5e5, R = 20, C = 47e-6, n = 200, dt = 1 / f / n, K = 2 * L * f / R; let v = 8, i = 0; for (let k = 0; k < 8000; k++) for (let j = 0; j < n; j++) { i = Math.max(0, i + ((j < D * n ? Vin : 0) - v) / L * dt); v += (i - v / R) / C * dt; }
        close(v, Vin * 2 / (1 + Math.sqrt(1 + 4 * K / D / D)), 0.03, '13-2 output in discontinuous mode'); }
    { // Ripple of the triangle current in an ideal capacitor, and the pulse current of the input capacitor.
        const d = 0.6, f = 5e5, C = 1e-5, D = 3.3 / 12, n = 20000; let q = 0, lo = 0, hi = 0, mean = 0, square = 0; for (let k = 0; k < n; k++) { const x = (k + 0.5) / n; q += (x < D ? d * (x / D - 0.5) : d * (0.5 - (x - D) / (1 - D))) / f / n; lo = Math.min(lo, q); hi = Math.max(hi, q); const i = x < D ? 2 + d * (x / D - 0.5) : 0; mean += i / n; square += i * i / n; }
        close((hi - lo) / C / (d / (8 * f * C)), 1, 0.005, '13-2 ripple formula'); close(Math.sqrt(square - mean * mean) / (2 * Math.sqrt(D * (1 - D))), 1, 0.02, '13-2 input capacitor current'); }
    { const buck = page('13', '02'); put(buck, { 'buck-vin': 48, 'buck-vout': 1, 'buck-iout': 1, 'buck-fsw': 2000 }); assert.match(text(buck, 'buck-state'), /On-time 10 ns\. Compare it with the minimum on-time in the data sheet of the controller\. If it is shorter, lower fsw\./); put(buck, { 'buck-vin': 12, 'buck-vout': 5, 'buck-fsw': 500 }); close(number(/Ripple ≈ ([\d.]+)/.exec(text(buck, 'buck-state'))[1]), 5.3, 0.05, '13-2 ripple at the starting values'); assert(!/On-time/.test(text(buck, 'buck-state')), '13-2: 833 ns is no short pulse'); }
}
{   // Release AI. Trace width and the debugging lessons.
    const page = (m, l) => render(`lessons/module-${m}/lesson-${l}.html`), html = (m, l) => read(`module-${m}/lesson-${l}.html`).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' ');
    const says = (m, l, ...all) => { const t = html(m, l); for (const s of all) assert(t.includes(s), `${m}-${l} does not say: ${s}`); };
    const gone = (m, l, ...all) => { const t = glue(html(m, l)); for (const s of all) assert(!t.includes(glue(s)), `${m}-${l} still says: ${s}`); };
    const put = (lesson, values) => { for (const [id, v] of Object.entries(values)) change(lesson, id, v); };

    // Melting, once by Onderdonk's equation and once by heating the copper in small steps without cooling.
    const melts = (mm2, amps) => { let T = 25, t = 0; const a = mm2 * 1e-6, dt = 1e-5; for (; T < 1083; t += dt) T += amps * amps * 1.72e-8 * (1 + 0.00393 * (T - 20)) / a / (8960 * 385 * a) * dt; return t; };
    const circular = mm2 => mm2 / (Math.PI / 4 * 0.0254 ** 2), onderdonk = (mm2, amps) => circular(mm2) ** 2 * Math.log10(1 + (1083 - 25) / (234 + 25)) / 33 / amps ** 2;
    close(circular(1) * Math.sqrt(Math.log10(1 + 1058 / 259) / 33), 289, 0.5, '29-5 constant of the melting equation');
    for (const [w, amps, t] of [[1.37, 40, 0.12], [2, 50, 0.16]]) { close(onderdonk(w * 0.035, amps), t, 0.005, '29-5 melting time'); close(melts(w * 0.035, amps), t, 0.005, '29-5 melting time, step by step'); }
    close(289 * 1.37 * 0.035, 14, 0.2, '29-5 current for one second, 1.37 mm'); close(289 * 2 * 0.035, 20, 0.3, '29-5 current for one second, 2 mm');
    close(1 / 0.44, 2.27, 0.005, '29-5 exponent'); close(10 * 2 ** (1 / 0.44), 48, 0.5, '29-5 rise at twice the current'); close(2500 * 0.0147 * (1 + 0.00393 * 180), 63, 0.5, '29-5 power at 200 °C');
    const barrel = Math.PI * 0.3 * 0.025, perWatt = mm => mm * 1e-3 / (390 * barrel * 1e-6); close(barrel / 0.035, 0.67, 0.005, '29-5 via as a trace'); close(perWatt(0.2), 20, 3, '29-5 via to a near plane'); close(perWatt(1.6), 170, 6, '29-5 via through the board');
    close((289 * 0.048 / 40) ** 2, 0.12, 0.005, '29-5 melting example'); close(1.37 * 0.035, 0.048, 0.0005, '29-5 cross-section of the example'); close(2 ** 2.27, 4.8, 0.05, '29-5 twice the current'); close(14.7 * (1 + 0.00393 * 180), 25.1, 0.05, '29-5 resistance at 200 °C'); close(700 * 0.0254 ** 2, 0.45, 0.005, '29-5 end of the chart');
    // The published test: the equation alone gives less than a second at 8.5 A, and the trace took 30 minutes. So the page may not promise the equation at every short result.
    close(onderdonk(0.508 * 0.0525, 8.5), 0.8, 0.03, '29-5 published test by the equation'); close((1 / 0.85) ** (1 / 0.725), 1.25, 0.005, '29-5 width for 15% less current'); close((10 / (0.048 * 20 ** 0.44)) ** (1 / 0.725), 256, 0.5, '29-5 old chart at 10 A and 20 °C');
    says('29', '05', 't \\approx \\left(\\frac{289 \\times A}{I}\\right)^2', '(289 &times; 0.048 &divide; 40)&sup2; = 0.12 s', 'For copper that starts at 25 &deg;C it is', 'At 40 A the equation gives', 'Read the result as the shortest possible time.', 'The trace lasts longer, often much longer, and it may not melt at all.', 'the equation gives 0.8 s. That trace lasted about 30 minutes.', 'and on a real board it needs more.', 'This is the shortest possible time, because the equation lets no heat get away.', 'only to a fault of one second without any cooling', 'At 8.5 A the trace took about 30 minutes to melt, and flames came out of it.', 'flames came out at one point of the trace', 'A few amperes are enough to start a fire. In the published test a trace burned at 8.5 A.', 'Never use a PCB trace as the fuse.', 'NBS Report 4283', 'The boards had different thicknesses, and some had copper on the back, but the chart draws one line through all of them.', 'The chart allows them half the current.', 'they ran about as warm as outer traces of the same size, or a little cooler', 'Too narrow for outer traces on a board without planes, even at the usual thickness of 1.6 mm.', 'has 256 square mils. The new chart asks for about 500.', 'About 500 square mils for 10 A and 20 &deg;C', 'The contents pages of revisions B and C no longer list it.', 'Many others still use the old chart.', 'In a 3 A path a single via carries three times that current.', '~20 &deg;C/W to a plane 0.2 mm below, ~170 &deg;C/W through a 1.6 mm board', 'may take to open at several overloads', 'Here they are for reading. Build and measure only on a circuit that runs from a 9 V battery.', 'The chart ends at a width of 0.4 inch (10 mm), at a cross-section of 700 square mils (0.45 mm²) and, for inner layers, at a rise of 45 °C. For inner layers it has no line for 0.5 oz copper.', 'in 1.5 oz copper, carried 8.3 A for more than two hours at about 213 &deg;C. At 8.5 A the same trace melted after about 30 minutes.', 'the trace needs at least 0.12 s to melt. On a board it lasts longer.', 'needs at least 14 A to melt within one second', 'goes with \\(I^{2.27}\\)', '= 4.8 times the rise', 'becomes about 48 &deg;C', 'at about 73 &deg;C', '= 25.1 mOhm', 'This lesson calls it the old chart.', '= (289 x 0.07 / 50)^2 = 0.16 s', '289 x 0.07 = 20 A', 'already about 63 W',
        'The table below is calculated, except for one published test. Do not try any of it.', 'This is a calculation. Do not try it.', 'Nobody measured traces inside a board.', 'Figure 6-4', 'one 0.3 mm via is worth about 0.67 mm', '186 mil (4.72 mm)', '6% larger, 91 mV', '15% less current on a board 1/32 inch (0.8 mm) thick or thinner, and the same for 3 oz copper.');
    assert(read('../assets/lesson-plots.js').includes('"29-5-tw-canvas": "Width needed"'), '29-5 title of the plot');
    gone('29', '05', '1954', 'I^{1.7}', 'roughly 60 A', 'roughly 100 A', '20-30x', 'IPC-2221B', 'suspended', 'conservative, not wrong', 'does not fit in an online calculator', 'sits there', 'What is done to it', '0.68 mm of 1 oz', 'specified to a few percent', 'Use it only up to about one second', 'has no time to cool', 'opens almost at once', 'tens of amperes', 'thermally fine', 'nobody measured it', 'the old chart knows');
    { // The calculator: what it says about the 2% drop has to agree with the drop that it shows, and it has to know where the chart ends.
        const trace = page('29', '05'), start = text(trace, 'tw-bind'); assert.match(start, /^IR drop  \(2% drop needs 0\.79 mm\)$/); assert.match(text(trace, 'tw-ir'), /= 2\.02% of 3\.3 V/); let outside = 0, seen = 0;
        for (const i of [1, 20, 55, 100, 200]) for (const dT of [10, 45, 46, 60]) for (const oz of [0.5, 1, 3]) for (const layer of ['ext', 'int']) for (const len of [5, 50, 300]) for (const v of ['1.0', '3.3', '48']) {
            for (const [id, x] of [['tw-oz', oz], ['tw-layer', layer], ['tw-v', v]]) change(trace, id, x, 'change'); put(trace, { 'tw-i': i, 'tw-dt': dT, 'tw-len': len }); const what = '29-5 calculator ' + [i / 10, dT, oz, layer, len, v];
            const mils2 = (i / 10 / ((layer === 'ext' ? 0.048 : 0.024) * dT ** 0.44)) ** (1 / 0.725), mm = mils2 / 1.378 / oz * 0.0254, drop = i / 10 * 1.72e-8 / (oz * 35e-6) * len / mm * (1 + 0.00393 * (dT + 5)), share = drop / v;
            if (Math.abs(share - 0.02) > 1e-9) assert.equal(/^IR drop/.test(text(trace, 'tw-bind')), share > 0.02, what + ': ' + text(trace, 'tw-bind') + ' at ' + (share * 100).toFixed(3) + '%');
            close(number(text(trace, 'tw-w')) / mm, 1, mm < 0.1 ? 0.06 : 0.051, what + ': width'); assert(number(text(trace, 'tw-w')) > 0, what);
            const off = mm > 10.16 || mils2 > 700 || (layer === 'int' && (dT > 45 || oz < 1)); assert.equal(/outside the old chart/.test(text(trace, 'tw-w')), off, what); const note = text(trace, 'tw-note'), wide = text(trace, 'tw-w').split(' mm')[0] + ' mm', twoPercent = text(trace, 'tw-bind').match(/needs (.+ mm)\)/)[1], budget = /^IR drop/.test(text(trace, 'tw-bind')); assert.equal(/^This point is outside the old chart/.test(note), off, what);
            assert.equal(/do not build from it/.test(note), off, what); assert.equal(note.includes('a trace of ' + wide + ' stays within the rise of ' + dT + ' °C'), budget && !off, what + ': ' + note); assert.equal(note.includes('A 2% budget needs ' + twoPercent + '.'), budget && !off, what + ': ' + note); assert.equal(/at least half of the 2% budget/.test(note), !budget && !off && share > 0.01, what); assert.equal(/well inside the 2% budget/.test(note), !budget && !off && share <= 0.01, what);
            assert.equal(/15% less current in 3 oz copper\. The width for the temperature is then 25% larger than shown\./.test(note), !off && oz === 3, what + ': ' + note);
            assert.equal(/smallest width/.test(note), Math.max(number(wide), number(twoPercent)) < 0.1, what + ': ' + note); assert(!/ 0\.00 mm|NaN|undefined|—/.test(note), what + ': ' + note); outside += off; seen++;
        }
        assert(outside > 100 && outside < seen - 100, '29-5 calculator: ' + outside + ' of ' + seen + ' outside'); assert.match(html('29', '05'), /id="tw-dt" min="10"/); }

    // 24-4, 24-6 and 24-7. Scope, numbers in the boxes and answers that no longer pass by accident.
    says('24', '04', 'Do these checks only on a circuit that runs from a 9 V battery and makes no voltage above 9 V.', 'The 12 V circuits and the boost converter on this page are for paper and simulation.', 'Before you measure resistance or continuity, take the battery off.', 'Never open a supply that plugs into the wall, even when it is unplugged.', 'Its capacitors can hold a dangerous voltage for a long time.', 'Hold a 1 kΩ resistor across the input capacitor for a few seconds, and then across the output capacitor.', 'Check with the voltmeter that both voltages are gone.', 'What does a converter do in overload?', 'In all four the output is below its set value, so FB is below the reference.', 'SLVA477C, buck');
    says('24', '06', 'Never open equipment that plugs into the wall, and never remove its protective earth.', 'only on a circuit that runs from one 9 V battery', '"On a 9 V battery circuit, measure across the common section"', '"Never remove protective earth"', '"Verify the fix with all signal cables connected"');
    says('17', '02', '10 MSPS to about 3 GSPS, 10 to 16 bits');
    says('24', '07', 'Do every test on this page only on a circuit that runs from a 9 V battery. Never open equipment that plugs into the wall.', 'Never touch a part to feel how hot it is.', 'at about 180 °C and switches on again at about 160 °C', 'the data sheet allows this part at most 125 °C', 'TI gives 0.5 to 2 °C/W as typical for plastic packages. At 5 W the junction is then up to 10 °C hotter than the top.', 'the temperature of the top plus ΨJT × P. This does not hold with a heat sink on the package.', 'That is hotter than boiling water.');
    says('29', '05', 'The drop is 1.7% of 5 V');
    gone('24', '04', 'extra-low-voltage', 'discharge stored energy', 'source enters current limit', 'justified current limit'); gone('24', '07', 'Outside 125', 'without touching live parts');
    { const p = page('24', '04'); assert.deepEqual(['fb', 'setpoint', 'deviation'].map(id => text(p, id)), ['0.800 V', '4.80 V', '0 mV']); put(p, { 'ps-vout': 4.2, 'ps-low': 2.35 }); assert.equal(text(p, 'fb'), '0.799 V'); assert.equal(text(p, 'deviation'), '-1 mV'); }
    { const p = page('24', '06'); assert.equal(text(p, 'hum'), '10 mV peak'); put(p, { 'gl-rgnd': 1, 'gl-inoise': 1, 'gl-gain': 1 }); assert.equal(text(p, 'hum'), '0.001 mV peak'); assert(number(text(p, 'demand')) > 0); }
    { const p = page('24', '07'); assert.equal(text(p, 'junction'), '145 °C, outside the 125 °C budget'); assert.deepEqual(['margin', 'maxPower', 'reduction'].map(id => text(p, id)), ['-20 °C', '1.667 W', '0.333 W']);
      put(p, { 'th-power': 2, 'th-rthja': 50, 'th-ambient': 25 }); assert.equal(text(p, 'junction'), '125 °C'); assert.equal(text(p, 'margin'), '0 °C'); }
    for (const [l, answer] of [['06', 100], ['06', 50], ['07', 165], ['07', 82.5]]) assert(html('24', l).includes('expected: ' + answer + ', tolerance: 0.01'), '24-' + l + ' accepts answers 10% off for ' + answer);
    { const p = page('17', '09'), out = v => { for (const [id, x] of Object.entries(v)) p.document.getElementById(id).value = String(x); p.context.calculateAAF(); return p.document.getElementById('aaf-results').innerHTML; };
      assert.match(out({ 'aaf-fs': '100k', 'aaf-bw': '5k', 'aaf-bits': 1, 'aaf-order': 1 }), /Everything up to fs\/2 folds back at or below the ideal noise of 1 bit\./); assert.match(out({ 'aaf-fs': '100k', 'aaf-bw': '20k', 'aaf-bits': 1, 'aaf-order': 1 }), /Aliases in the signal band are at or below the ideal noise of 1 bit\./); const tight = out({ 'aaf-fs': '100k', 'aaf-bw': '41k', 'aaf-bits': 16, 'aaf-order': 4 }); assert.match(tight, /Order needed at fs\/2<\/td><td>\d{3,}, too high to build/); assert.match(tight, /above the target\. Raise the sample rate\./); assert.match(out({ 'aaf-fs': '100k', 'aaf-bw': '20k', 'aaf-bits': 16, 'aaf-order': 4 }), /above the target\. Raise the order or the sample rate\./); assert.match(out({ 'aaf-fs': '100k', 'aaf-bw': '20k', 'aaf-bits': 16, 'aaf-order': 4 }), /Order needed at fs\/2<\/td><td>16<\/td>/); }

    const seen = { nbsp: ' ', deg: '°', micro: 'µ', plusmn: '±', mdash: '—', times: '×', Omega: 'Ω' }, shows = (m, l, ...all) => { const t = html(m, l).replace(/<[^>]*>/g, '').replace(/&(\w+);/g, (x, name) => seen[name] ?? x).replace(/\s+/g, ' '); for (const s of all) assert(t.includes(s), `${m}-${l} does not show: ${s}`); };
    // 29-6. Two capacitors with equal inductance: the peak is where the loop of both resonates, and not at the mean of their own resonances.
    { const L = 2e-9, Ca = 100e-9, Cb = 1e-9, net = f => { const w = 2 * Math.PI * f, x = C => w * L - 1 / (w * C); return 1 / x(Ca) + 1 / x(Cb); }; let lo = 20e6, hi = 110e6; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (net(mid) * net(lo) > 0) lo = mid; else hi = mid; }
      close(lo / 1e6, 80.0, 0.05, '29-6 anti-resonance'); says('29', '06', '1/(2 pi sqrt(4e-9 x 0.990e-9)) = 80.0 MHz'); gone('29', '06', '35.7 MHz'); }
    // 29-3. The delay per millimeter belongs to a trace of 50 Ω. Hammerstad and Jensen here, a shorter formula in the calculator of the page.
    { const line = (u, er) => { const a = 1 + Math.log((u ** 4 + (u / 52) ** 2) / (u ** 4 + 0.432)) / 49 + Math.log(1 + (u / 18.1) ** 3) / 18.7, b = 0.564 * ((er - 0.9) / (er + 3)) ** 0.053, e = (er + 1) / 2 + (er - 1) / 2 * (1 + 10 / u) ** (-a * b), f = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528)); return { e, z: 60 / Math.sqrt(e) * Math.log(f / u + Math.sqrt(1 + (2 / u) ** 2)), ps: 3.33564 * Math.sqrt(e) }; };
      let lo = 0.5, hi = 5; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (line(mid, 4.3).z > 50) lo = mid; else hi = mid; }
      const own = line(lo, 4.3), inner = 3.33564 * Math.sqrt(4.3), high = line(lo * 0.2 / 0.36, 4.3).z, one = v => v.toFixed(1); close((high - 50) / (high + 50), 0.16, 0.005, '29-3 reflection'); close(inner - own.ps, 0.9, 0.05, '29-3 difference');
      shows('29', '03', 'About ' + one(own.e) + ' for 50 Ω on FR4', one(own.ps) + ' ps/mm for 50 Ω, faster', 'The stripline bits take ' + one(inner) + ' ps/mm and the microstrip bits ' + one(own.ps) + ' ps/mm.', 'about 50 Ω becomes about ' + high.toFixed(0) + ' Ω', '= 0.16\\) at both transitions', 'the error is about 0.9 ps/mm', '= 90\\) ps', '54 ps of skew');
      says('29', '03', 'The skew is 50 ps', '50 / 625 = 8%', '= 8.3 mm');
      gone('29', '03', '5.8 ps/mm', '66 ps', '61 ps', '1.1 ps/mm');
      const p = page('29', '03'); for (const [id, v] of [['im-h', 20], ['im-w', 39], ['im-er', 43]]) change(p, id, v); assert.match(p.document.getElementById('im-tpd').textContent.replace(/\u00a0/g, ' '), /^6\.0\d ps\/mm/, '29-3 calculator'); }
    // The choice questions of the first semester. Their numbers are calculated again, those of 13-15 are compared with its example.
    { const loop = (A, b) => A / (1 + A * b), cutoff = R => 1 / (2 * Math.PI * R * Math.sqrt(40e-9 * 20e-9)), deg = 180 / Math.PI;
      close(1.5 / (10 / 12), 1.8, 1e-9, '1-1 sensor'); close(1.5 / (2 / 12), 9, 1e-9, '1-1 with the resistances swapped'); close(12 / 0.2, 60, 1e-9, '1-3 time to 12 V'); shows('01', '01', '10 / (2 + 10) = 0.833', '1.5 V / 0.833 = 1.8 V');
      close(1e-3 / (1e4 * 100e-9), 1, 1e-9, '1-3 drift'); close(2e-3 / (1e4 * 1e-6) * 1e3, 200, 1e-9, '1-3 exercise'); shows('01', '03', '1 mV / (10 kΩ × 100 nF) = 1 V/s'); says('01', '03', 'expected: 200, tolerance: 0.02, unit: \'mV/s\'');
      close(2 * Math.PI * 50e3 * 5 / 1e6, 1.57, 0.005, '1-4 at 5 V'); close(2 * Math.PI * 50e3 * 2.5 / 1e6, 0.785, 0.0005, '1-4 at 2.5 V'); shows('01', '04', '2π × 50 kHz × 5 V = 1.57 V/µs', 'it needs 0.785 V/µs');
      close((1e-3 + 0.3e-3) / (1e5 * 10e-12 + 0.3e-3), 4.3, 0.05, '1-5 error with 100 kΩ'); shows('01', '05', '10 nA × 100 Ω = 1 µV', 'would add 1 mV, and the error with B would be about 4 times smaller');
      close(20e-3 / 10 ** (100 / 20) * 1e6, 0.2, 1e-9, '1-6 at DC'); close(20e-3 / 10 ** (40 / 20) * 1e3, 0.2, 1e-9, '1-6 at 500 kHz'); shows('01', '06', '20 mV / 100,000 = 0.2 µV', 'If 40 dB is left at 500 kHz, the output shows 0.2 mV.');
      close(1 / (2 * Math.PI * 1e6 * 100e-12), 1600, 10, '2-1 resistor alone'); close(1 / (2 * Math.PI * 1e6 * 2e-12), 80e3, 500, '2-1 TIA'); shows('02', '01', 'its signal gets smaller above 1.6 kHz', '(GBW) of 100 MHz, this limit is about 80 kHz');
      { const p = page('02', '01'); put(p, { 'tia-rf': '1M', 'tia-cpd': '100p', 'tia-cf': '2p', 'tia-gbw': '100M' }); assert.equal(text(p, 'tia-bw').replace('\u00a0', ' '), '82.9 kHz', '2-1 calculator'); }
      close(cutoff(1e4), 563, 0.5, '2-3 with 10 kΩ'); close(cutoff(2e4), 281, 0.5, '2-3 with 20 kΩ'); close(Math.sqrt(40 / 20) / 2, Math.SQRT1_2, 1e-9, '2-3 Butterworth'); shows('02', '03', 'Its cutoff is at 563 Hz', 'so it falls to 281 Hz');
      close(loop(2e5, 0.05), 19.998, 5e-4, '3-1 before'); close(loop(1e5, 0.05), 19.996, 5e-4, '3-1 after'); close((1 - loop(1e5, 0.05) / loop(2e5, 0.05)) * 100, 0.01, 1e-4, '3-1 change'); close(50 / 0.01, 5000, 1e-6, '3-1 ratio'); close(50 / (1 + 1e4), 0.005, 1e-5, '3-1 formula'); shows('03', '01', 'The gain goes from 19.998 to 19.996.', 'which is 5,000 times less', 'With A&beta; = 10,000 it would give 0.005%.');
      close(Math.atan(0.5) * deg, 26.6, 0.05, '3-3 phase'); close(45 * (1 + Math.log10(0.5)), 31, 0.5, '3-3 straight lines'); close(20 * Math.log10(Math.hypot(1, 0.5)), 1, 0.05, '3-3 magnitude'); shows('03', '03', 'arctan(100 / 200) = 26.6°', 'gives 31°, which is a little too much', 'only 1 dB lower at 100 kHz');
      close(10 ** (0.06 / (Math.LN10 * 0.02585)), 10, 0.4, '4-1 current');
      // 4-2: a full bridge without drops, 17 V peak, 50 Hz, 1 A. With a winding resistance the capacitor is filled in small steps.
      const peak = C => { const p = page('04', '02'); put(p, { 'rc-i': 1, 'rc-c': C }); return text(p, 'rc-ipk'); };
      const real = C => { const dt = 1e-6; let v = 15, most = 0; for (let n = 0; n < 4e5; n++) { const i = Math.max(0, (17 * Math.abs(Math.sin(100 * Math.PI * n * dt)) - v) / 0.5); v += (i - 1) * dt / C; if (n > 3e5) most = Math.max(most, i); } return most; };
      assert.deepEqual([peak(4700), peak(9400)], ['12.2 A', '17.5 A'], '4-2 calculator'); close(real(4700e-6), 4.5, 0.05, '4-2 with 0.5 Ω'); close(real(9400e-6), 4.5, 0.05, '4-2 with 0.5 Ω and 9400 µF'); shows('04', '02', 'it goes from 12.2 A to 17.5 A', 'With 0.5 Ω in the winding it would stay close to 4.5 A');
      // What the questions give, and which option is right.
      for (const [m, l, letter, ...lines] of [
          ['01', '01', 'b', 'source resistance of 2 MΩ', 'input resistance of 10 MΩ. It shows 1.5 V.', '1.8 V The two', '9 V This swaps'],
          ['01', '03', 'a', 'R = 10 kΩ and C = 100 nF, and no Rf across C. The supplies are ±12 V', 'after about 10 s', 'differ by 2 mV', 'With supplies of ±12 V the output gets stuck after about 60 s.'],
          ['01', '04', 'b', 'a slew rate of 1 V/µs', 'a sine of 5 V peak at 50 kHz', 'Half the output amplitude The steepest'],
          ['01', '05', 'a', 'Vos = 0.3 mV and Ib = 10 nA. Op-amp B has the same Vos and an Ib of only 10 pA. Your source has a resistance of 100 Ω', 'Vos is 300 µV in both op-amps. With a source of 100 kΩ and still 100 Ω at the other input', 'Hardly at all The bias'],
          ['01', '06', 'c', 'gives a PSRR of 100 dB. The op-amp works', 'by 20 mV at 500 kHz', '0.2 µV 100 dB is', 'Much more than 0.2 µV PSRR falls'], ['01', '07', 'b', 'You want to run it from 5 V.', 'These two phrases do not tell you The input common-mode range'],
          ['01', '08', 'c', 'with R1 = Rf and a gain of', 'The follower, because its noise gain is lower A noise gain of 1'], ['02', '01', 'b', 'A photodiode has a capacitance of 100 pF. With a 1 MΩ', 'a Cf of 2 pF and an op-amp', 'Almost none of the signal voltage is across the photodiode The op-amp keeps'],
          ['02', '02', 'c', 'both inputs rise by 1 V together', 'Both rise by 1 V, because the voltage across RG stays the same The same'], ['02', '03', 'a', 'C1 = 40 nF, C2 = 20 nF and two resistors of 10 kΩ', 'both resistors with 20 kΩ', 'The cutoff halves, and Q stays the same With'],
          ['03', '01', 'c', 'A = 200,000 and &beta; = 0.05', 'A falls to 100,000', 'falls from 10,000 to 5,000', 'By about 0.01% The gain'], ['03', '02', 'a', 'It now needs 100 mV less', 'That is now 100 mV more', 'The current rises, because the voltage stays the same The feedback'],
          ['03', '03', 'b', 'at 100 kHz. This frequency is the crossover.', 'A second pole lies at 200 kHz', 'About 27° The phase', '45° That is its phase'], ['04', '01', 'c', 'carries 1 mA at 0.6 V. You raise its voltage to 0.66 V', 'About 10 mA Every', '1.1 mA A resistor'],
          ['04', '02', 'a', 'a load of 1 A and no resistance', 'from 4700 µF to 9400 µF', 'It rises, because the diodes conduct for a shorter time The load'], ['05', '09', 'b', 'doubles the base current while it is on', 'No, it takes longer More'],
          ['05', '30', 'b', 'runs at 1 mA', 'collector current to 2 mA', 'It halves gm'], ['06', '11', 'c', 'switches a load at 500 kHz', 'half the RDS(on)', 'Its larger gate needs more charge With'], ['13', '15', 'b', 'keep Lcommon fixed', 'It stays the same The ripple']
      ]) { shows(m, l, ...lines); says(m, l, 'data-answer="' + letter + '"'); }
      // The second semester: every number of the question worked out again, then the sentence that carries it and the right option.
      const par = (a, b) => a * b / (a + b), VT = 0.02585;
      { const ic = b => (12 * 10 / 57 - 0.7) / (1000 + par(47e3, 10e3) / b); close(ic(150) * 1e3, 1.33, 0.005, '5-5'); close(1.4 / (1 + 8.25 / 75), 1.26, 0.005, '5-5 at half the β'); close(1 - ic(75) / ic(150), 0.05, 0.003, '5-5 change'); close(ic(75) / 75 / (ic(150) / 150), 1.9, 0.01, '5-5 base current'); }
      { const direct = 1 / (1 + 10), r = par(2200, 1000), zin = 150 * (13 + r); close(direct, 0.09, 0.002, '5-7 without the follower'); close(r, 688, 0.6, '5-7 load'); close(zin / 1e3, 105, 0.5, '5-7 input'); close(zin / (zin + 10e3) * r / (r + 13), 0.9, 0.01, '5-7 with the follower'); }
      { const gm = 0.002 / 0.026; close(gm * 2200, 170, 1, '5-8 from the emitter'); close(2200 / (1000 + 1 / gm), 2.2, 0.03, '5-8 from the source'); close(6000 / 626, 9.6, 0.02, '5-6'); close(par(6000, 6000) / 626, 4.8, 0.01, '5-6 with the load'); }
      close(10 * Math.sqrt(Math.SQRT2), 11.9, 0.02, '6-2 at 2.8 mA'); close(10 * Math.SQRT2, 14.1, 0.05, '6-2 at 4 mA'); close(10 * Math.sqrt(8 / 2), 20, 1e-9, '6-2 at 8 mA');
      close(12 - 10.5, 1.5, 1e-9, '6-3 up'); close(10.5 - 1.7, 8.8, 1e-9, '6-3 down'); close((12 + 1.7) / 2, 6.9, 0.051, '6-3 middle');
      close(Math.exp(0.1 / (1.4 * VT)), 16, 0.3, '6-6 100 mV less'); close(1.4 * VT * Math.LN2 * 1e3, 25, 0.3, '6-6 half the current');
      { const cin = A => 10 + 4 * (1 + A); close(cin(182), 742, 1e-9, '5-4'); close(cin(91), 378, 1e-9, '5-4 with half the load'); close(cin(182) / cin(91), 1.96, 0.005, '5-4 bandwidth'); close(2 * (1 + 200), 402, 1e-9, '5-15'); close(2 * (1 + 9), 20, 1e-9, '5-15 equal'); }
      // With the body at ground and a constant current, the source of a follower rises by less than the gate.
      { let lo = 0, hi = 1; for (let n = 0; n < 50; n++) { const x = (lo + hi) / 2; if (x + 0.4 * (Math.sqrt(1.4 + x) - Math.sqrt(1.4)) > 1) hi = x; else lo = x; } assert(lo > 0.8 && lo < 0.95, '6-7: ' + lo); }
      for (const [m, l, letter, ...lines] of [
          ['05', '01', 'c', 'One has &beta; = 100, the other has &beta; = 300. You hold VBE of both at 0.65 V.', 'Neither, both currents are equal IS, VBE'], ['05', '02', 'a', 'This stage runs at 1 mA with a collector resistor of 5 k&Omega;. You double the current and halve the resistor.', 'It stays the same The gain is about \\(\\gm R_C\\).'],
          ['05', '05', 'b', 'the transistor with &beta; = 150 by one with &beta; = 75', 'It falls by about 5% It goes from 1.33 mA to 1.26 mA.', 'almost twice the base current'], ['05', '06', 'c', 'RC = 6 k&Omega;, RE = 600 &Omega; and no bypass capacitor. It runs at 1 mA, and its gain is about &minus;9.6. You connect a load of 6 k&Omega;', 'About &minus;4.8 For signals'],
          ['05', '07', 'a', 'a signal of 1 V and has an internal resistance of 10 k&Omega;', 'only 0.09 V', '&beta; = 150, RE = 2.2 k&Omega; and re\' = 13 &Omega;', 'About 0.9 V RE and the load', '150 × (13 &Omega; + 688 &Omega;) = 105 k&Omega;'], ['05', '08', 'b', 'IC = 2 mA and RC = 2.2 k&Omega;. Its gain from the emitter to the collector is about 170', 'an internal resistance of 1 k&Omega;', 'About 2.2 The source'],
          ['06', '01', 'c', 'Vth = 2 V. You apply VGS = 10 V and measure VDS = 0.1 V.', 'at least 8 V between drain and source', 'Triode VDS is far below'], ['06', '02', 'c', 'gm = 10 mS at 2 mA. You need 20 mS', 'only to 11.8 mS', 'gets to 14.1 mS', '8 mA gm grows with the square root'],
          ['06', '03', 'a', 'runs from 12 V. Without a signal its drain is at 10.5 V.', 'falls to about 1.7 V', 'The top The drain can rise only 1.5 V, up to the supply. It can fall by 8.8 V.', 'When the top reaches 12 V, the bottom has fallen by about 4.5 V. The square law makes the lower half larger, but it has 8.8 V of room.'], ['06', '04', 'b', 'drives a capacitor of 1 nF', 'The falling edge The MOSFET can turn off'],
          ['06', '05', 'c', 'The input at the source rises by 1 mV.', 'It rises \\(v_{gs}\\) gets smaller'], ['06', '07', 'a', 'You raise the gate by 1 V. How far does the source rise?', 'A little less than 1 V The higher source raises VSB'],
          ['06', '06', 'c', 'is 0.1 V below Vth. You lower it by another 0.1 V. Take n = 1.4 at room temperature.', 'only about 25 mV less', 'It falls to about one sixteenth The current halves'], ['05', '15', 'b', 'a gain of &minus;200. C&pi; is 20 pF, and C&mu; is only 2 pF.', 'C&mu; Its other end is at the collector', '2 pF × 201 = 402 pF', 'at a gain of &minus;9'],
          ['05', '04', 'b', 'falls from 182 to 91', 'It almost doubles The input capacitance falls from 742 pF to 378 pF.']
      ]) { shows(m, l, ...lines.map(s => s.replaceAll('&Omega;', 'Ω'))); says(m, l, 'data-answer="' + letter + '"'); }
      shows('13', '15', 'two ripples of 24 A add up to 21.3 A, and so do two ripples of 15.1 A', 'The summed ripple is 21.3 A in both cases.');
    }
    // 15-7. Peukert with 1.05 instead of 1.25.
    { const hours = 20 * (100 / (80 * 20)) ** 1.05; close(hours * 60, 65.3, 0.05, '15-7 winch'); close(hours * 80, 87, 0.5, '15-7 charge'); says('15', '07', '= 1.088 h = 65.3 minutes and delivers 80 A x 1.088 h = 87 Ah'); gone('15', '07', 'more directly', 'the instant the load goes away'); }
    // 10-2. A divider of two equal resistors moves by half the change of their ratio.
    { const out = ppm => (4.096 / (1 + 1 / (1 + ppm * 1e-6)) - 2.048) / 62.5e-6; close(out(20000), 328, 4, '10-2 thick film'); close(out(500), 8.2, 0.05, '10-2 thin film'); close(1 / out(1) / 100, 0.61, 0.01, '10-2 tracking'); close(out(2000), 33, 0.3, '10-2 separate parts'); shows('10', '02', '20.5 mV = 328 LSB', '0.512 mV = 8.2 LSB', 'would need 0.6 ppm/°C of tracking'); gone('10', '02', '655 LSB', 'you cannot buy that'); }
    // 17-17. A SAR ADC with badly matched capacitors loses codes, but its code never falls. A DAC with the same parts does step back.
    { let seed = 7; const random = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff - 0.5, bits = [32, 16, 8, 4, 2, 1]; let back = 0, missing = 0, dac = 0;
      for (let n = 0; n < 200; n++) { const w = bits.map(b => b * (1 + 0.3 * random())), codes = []; for (let v = 0; v < 64; v += 1 / 16) { let sum = 0, code = 0; bits.forEach((b, k) => { if (v >= sum + w[k]) { sum += w[k]; code += b; } }); codes.push(code); }
        if (codes.some((c, k) => k && c < codes[k - 1])) back++; if (new Set(codes).size < 60) missing++; const levels = Array.from({ length: 64 }, (_, c) => bits.reduce((s, b, k) => s + (c & b ? w[k] : 0), 0)); if (levels.some((x, k) => k && x < levels[k - 1])) dac++; }
      assert.equal(back, 0, '17-17 SAR model'); assert(missing > 50 && dac > 50, '17-17: ' + missing + ' and ' + dac);
      const p = page('17', '17'), mono = (type, level) => { change(p, 'arch-matching', level, 'change'); change(p, 'arch-type', type, 'change'); return text(p, 'arch-mono'); };
      assert.deepEqual([mono('sar', 'excellent'), mono('sar', 'poor'), mono('r2r', 'poor'), mono('sigma-delta', 'poor')], ['Yes, and no code is missing', 'Yes, but codes can go missing', 'NOT GUARANTEED', 'Guaranteed']); says('17', '17', 'Badly matched capacitors make codes go missing instead.'); gone('17', '17', 'Depends on cap matching', 'for monotonicity\'', 'This is why all 24-bit'); }
    // 9-7. What halving one source of jitter brings.
    { const total = (...ps) => Math.hypot(...ps); close(total(1.5, 2, 0.5, 1, 0.8), 2.85, 0.005, '9-7'); close(total(1.5, 1, 0.5, 1, 0.8), 2.27, 0.005, '9-7 PLL'); close(total(1.5, 2, 0.25, 1, 0.8), 2.82, 0.005, '9-7 buffer'); says('09', '07', 'from 2.85 ps to 2.27 ps', 'lowers it to 2.82 ps'); }
    // 5-14 names the pin without which the diodes do nothing. 5-9, 5-15, 13-13, 31-9 and 32-9 state their conditions.
    shows('05', '14', 'The diodes only work if you connect the COM pin to the supply of the load.'); shows('05', '15', '3.9/(1 + 3.9) = 79.6%'); says('13', '13', 'A pack with lithium cells in series needs cell balancing'); says('31', '09', 'for a stated temperature'); says('32', '09', 'that comes at a random moment in only 5 / 20 = 25% of all cases');
}
{   // Release AS. Transistor amplifiers of modules 5 and 6. A small solver works each circuit out again with all its capacitances.
    const page = (m, l) => render(`lessons/module-${m}/lesson-${l}.html`), html = (m, l) => read(`module-${m}/lesson-${l}.html`).replace(/'\s*\+\s*'/g, '').replace(/\s+/g, ' ');
    const plain = (m, l) => html(m, l).replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&minus;/g, '−').replace(/\s+/g, ' ');
    const says = (m, l, ...all) => { const t = plain(m, l); for (const s of all) assert(t.includes(s), `${m}-${l} does not say: ${s}`); };
    const gone = (m, l, ...all) => { const t = plain(m, l) + html(m, l); for (const s of all) assert(!t.includes(s), `${m}-${l} still says: ${s}`); };
    const put = (lesson, values) => { for (const [id, v] of Object.entries(values)) change(lesson, id, v); };
    const par = (a, b) => a * b / (a + b), VT = 0.02585, p = 1e-12, MHz = 1e6, si = s => { const m = /(-?[\d.]+)\s*([pnµmkM]?)/.exec(s.replace('−', '-')); assert(m, s); return +m[1] * { p: 1e-12, n: 1e-9, 'µ': 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6 }[m[2]]; };

    // R and C lie between two nodes. G drives gm·(v+ − v−) from its first node to its second. Node 'in' has 1 V, node 0 is ground.
    const solve = (parts, f) => {
        const names = [...new Set(parts.flatMap(q => q[0] === 'G' ? q.slice(1, 5) : q.slice(1, 3)))].filter(n => n !== 0 && n !== 'in'), N = names.length, at = n => names.indexOf(n);
        const mul = (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], over = (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; };
        const M = names.map(() => Array.from({ length: N + 1 }, () => [0, 0])), add = (row, col, y, sign) => { if (at(row) < 0 || col === 0) return; const cell = M[at(row)][col === 'in' ? N : at(col)], s = col === 'in' ? -sign : sign; cell[0] += s * y[0]; cell[1] += s * y[1]; };
        for (const [kind, a, b, x, y, g] of parts) { const v = kind === 'G' ? [g, 0] : kind === 'R' ? [1 / x, 0] : [0, 2 * Math.PI * f * x], [plus, minus] = kind === 'G' ? [x, y] : [a, b]; add(a, plus, v, 1); add(a, minus, v, -1); add(b, plus, v, -1); add(b, minus, v, 1); }
        for (let i = 0; i < N; i++) { let k = i; for (let j = i; j < N; j++) if (Math.hypot(...M[j][i]) > Math.hypot(...M[k][i])) k = j; [M[i], M[k]] = [M[k], M[i]]; for (let j = 0; j < N; j++) if (j !== i) { const q = over(M[j][i], M[i][i]); for (let c = i; c <= N; c++) { const s = mul(q, M[i][c]); M[j][c] = [M[j][c][0] - s[0], M[j][c][1] - s[1]]; } } }
        return Object.fromEntries(names.map((n, i) => [n, Math.hypot(...over(M[i][N], M[i][i]))]));
    };
    const corner = (parts, out) => { const mid = solve(parts, 100)[out]; let lo = 100, hi = 1e11; for (let i = 0; i < 80; i++) { const x = Math.sqrt(lo * hi); if (solve(parts, x)[out] > mid / Math.SQRT2) lo = x; else hi = x; } return { gain: mid, f: lo }; };
    { const rc = corner([['R', 'in', 'x', 1000], ['C', 'x', 0, 1e-9]], 'x'); close(rc.f, 159155, 5, 'the solver finds the corner of an RC filter'); const cs = corner([['R', 'in', 'g', 1000], ['G', 'd', 0, 'g', 0, 0.01], ['R', 'd', 0, 2000], ['C', 'g', 0, 1 * p]], 'd'); close(cs.gain, 20, 1e-6, 'the solver finds the gain of a stage'); }
    // One bipolar transistor without ro: base, collector, emitter.
    const npn = (b, c, e, ic, { cpi = 10 * p, cu = 4 * p, vt = VT } = {}) => [['R', b, e, 150 * vt / ic], ['G', c, e, b, e, ic / vt], ['C', b, e, cpi], ['C', b, c, cu]];
    const ce = (rs, rl, extra = [], ic = 1e-3, o) => corner([['R', 'in', 'b', rs], ...npn('b', 'c', 0, ic, o), ['R', 'c', 0, rl], ...extra], 'c');
    const cascode = (rs, rl, extra = [], ic = 1e-3, o) => corner([['R', 'in', 'b', rs], ...npn('b', 'm', 0, ic, o), ...npn(0, 'c', 'm', ic, o), ['R', 'c', 0, rl], ...extra], 'c');
    const probe = n => [['C', 'c', 0, n * p]];

    // 5-1. A warm transistor carries more current at the same VBE. The page may round to four digits.
    { const one = page('05', '01'), hot = (v, t) => { const T = 273.15 + t, vt = 8.617e-5 * T; return 1e-14 * (T / 298.15) ** 3 * Math.exp(1.2 / 8.617e-5 * (1 / 298.15 - 1 / T)) * Math.exp(v / vt); };
      put(one, { 'em-is': 10 }); let last = 0;
      for (const t of [-40, 0, 25, 33, 50, 85, 125]) { put(one, { 'em-temp': t, 'em-vbe': 0.65 }); const got = si(text(one, 'em-ic')); close(got / hot(0.65, t), 1, 0.002, '5-1 collector current at ' + t + ' °C'); assert(got > last, '5-1 the current must grow with the temperature'); last = got; }
      close(hot(0.65, 33) / hot(0.65, 25), 2, 0.15, '5-1 the table says that 8 °C double the current'); put(one, { 'em-temp': 25 }); assert.match(text(one, 'em-vt'), /^25\.69 mV$/);
      close(Math.log(2) * 25.69, 18, 0.25, '5-1 doubling'); close(1.72e-8 * 0.05 / (0.15e-3 * 35e-6), 0.16, 0.005, '5-1 track'); close(0.018 / 0.1638, 0.11, 0.0005, '5-1 current in the track');
      says('05', '01', 'IC doubles every ~8 °C', 'has about 0.16 Ω. At 110 mA it drops 18 mV.', 'β = at least 40 @ IC=0.1 mA', 'about 3:1 within one type', 'IS at 25 °C (fA)'); gone('05', '01', 'offset of a cheap op-amp', '60 mV → 10', '0.02585 * (273.15', '3:1 to 6:1'); }

    // 5-2. Drift of the bias, the loads around the follower, and a chart that shows all four curves over the whole slider.
    { const drift = ve => { const at = vbe => (ve + 0.65 - vbe) / 1; return at(0.65 - 0.116) / at(0.65) - 1; }; close(drift(1), 0.1, 0.02, '5-2 drift with 1 V'); assert(drift(0.2) > 0.35, '5-2 drift with 0.2 V'); close(58 * 2, 116, 1e-9, '5-2 change of VBE');
      close(par(par(56e3, 12e3), 3878) / 1e3, 2.79, 0.006, '5-2 input with the bias resistors'); close(74.2 / 84.2, 0.881, 0.0005, '5-2 base divider'); close(0.881 * 0.979, 0.86, 0.004, '5-2 follower'); close(600 / 10600, 0.057, 0.0005, '5-2 without the follower');
      says('05', '02', 'raises \\(\\ic\\) by about 10%', 'so the signal source sees 2.79 kΩ', '74.2/(10 + 74.2) = 88.1% of the signal arrives there. The follower passes on 97.9% of that. In total 86% reaches the load.', '600/10600 = 5.7%', 'As the drive grows, \\(a/4\\) starts to predict too much.', 'The loop gain is \\(R_E/r_e\\), which is about \\(\\gm R_E\\).', 'Between parts of one type \\(\\beta\\) varies by about three to one', '10 &micro;F and 100 &micro;F electrolytic capacitors');
      gone('05', '02', 'under-predict', 'at the cost of 2%', 'two-to-one', 'remaining thirty lessons', 'with loop gain \\(1');
      const two = page('05', '02'), ops = () => two.document.getElementById('ss-canvas').getContext('2d').operations; let from = ops().length;
      for (const set of [{ 'ss-ic': -6, 'ss-va': 200, 'ss-beta': 400 }, { 'ss-ic': -2, 'ss-va': 10, 'ss-beta': 30 }, { 'ss-ic': -3, 'ss-va': 80, 'ss-beta': 150 }]) {
          from = ops().length; put(two, set); const drawn = ops().slice(from), last = drawn.slice(drawn.findLastIndex(o => o.startsWith('clearRect')));
          assert.equal(last.filter(o => o.startsWith('arc')).length, 4, '5-2 a dot is missing at ' + JSON.stringify(set)); assert.equal(last.filter(o => o.startsWith('lineTo')).length, 14 + 1 + 1 + 5 + 1 + 4 * 200 + 1, '5-2 a curve is cut off at ' + JSON.stringify(set)); } }

    // 5-3, 5-4 and 5-10. The transistor, the slow stage and the cascode.
    { const gm = 1e-3 / VT; close(gm / (2 * Math.PI * 14 * p) / MHz, 440, 1, '5-4 fT'); close(440 / 0.215, 2000, 60, '5-4 factor'); close(gm / (2 * Math.PI * 300 * MHz) / p - 4, 16, 0.6, '5-3 Cπ at fT = 300 MHz');
      const load = 4706, slow = corner([['R', 'in', 'b', 1000], ['G', 'c', 0, 'b', 0, gm], ['C', 'b', 0, 10 * p], ['C', 'b', 'c', 4 * p], ['R', 'c', 0, load]], 'c').f, stage = ce(1000, load), fast = cascode(1000, load);
      close(slow / MHz, 0.215, 0.006, '5-4 without rπ'); close(fast.f / MHz, 6, 0.2, '5-4 cascode'); close(fast.f / stage.f, 23, 0.6, '5-4 cascode against the plain stage'); close(ce(100, load).f / MHz, 1.7, 0.06, '5-4 with 100 Ω'); close(ce(1000, 20 / gm).f / MHz, 2.1, 0.03, '5-4 at a gain of 20'); close(ce(30, load).f / MHz, 3.9, 0.02, '5-4 with 30 Ω');
      close((10 + 4 * 21), 94, 1e-9, '5-4 input capacitance at a gain of 20'); close((18.1 + 18.8 + 0.3), 37.2, 1e-9, '5-4 time constants'); close(1 / (2 * Math.PI * 37.2e-9) / MHz, 4.28, 0.005, '5-4 estimate'); close(1 / (2 * Math.PI * load * 14 * p) / MHz, 2.4, 0.02, '5-4 pole with the probe');
      close(cascode(1000, load, probe(20)).f / cascode(1000, load, probe(10)).f, 0.6, 0.01, '5-4 second probe'); close(cascode(1000, load, probe(10)).f / cascode(1000, load, probe(110)).f, 8, 0.25, '5-4 with 100 pF more');
      { const zero = gm / (2 * Math.PI * 4 * p), at = solve([['G', 'c', 0, 'in', 0, gm], ['C', 'in', 'c', 4 * p], ['R', 'c', 0, load]], zero).c, without = solve([['G', 'c', 0, 'in', 0, gm], ['C', 0, 'c', 4 * p], ['R', 'c', 0, load]], zero).c; close(at / without, Math.SQRT2, 1e-6, '5-4 the zero raises the output by 3 dB'); }
      const lab = [...probe(10), ['R', 'b', 0, par(47e3, 5600)]], rs = [100, 1e3, 1e4].map(s => [ce(s, 5580, lab).f, cascode(s, 6000, lab).f]); close(rs[1][0] / MHz, 0.24, 0.006, '5-10 lab, plain stage'); close(rs[1][1] / MHz, 1.9, 0.12, '5-10 lab, cascode'); close(rs[1][1] / rs[1][0], 8, 0.4, '5-10 lab ratio'); close(rs[2][1] / rs[2][0], 17, 1.6, '5-10 lab ratio at 10 kΩ'); close(1 / (2 * Math.PI * 5580 * 14 * p) / MHz, 2, 0.05, '5-10 pole of the probe'); close(1 / (2 * Math.PI * load * 4 * p) / MHz, 8.5, 0.05, '5-10 corner of Q2');
      says('05', '03', '~16 pF at fT = 300 MHz'); says('05', '04', '= 440\\,\\mathrm{MHz}\\)', 'That is about 2000 times less, mostly because of the 4 pF of', 'is about \\(6\\,\\mathrm{MHz}\\), about 23 times more', 'gives \\(94\\,\\mathrm{pF}\\) and \\(2.1\\,\\mathrm{MHz}\\)', 'The real value is about 3.9 MHz.', 'The bandwidth falls to about 60%.', 'from 14 pF to 114 pF, so the bandwidth falls to about an eighth', 'The zero raises it by 3 dB and lowers its phase by 45&deg;.', 'Hold its base at about 3 V with \\(R_3 = 22\\,\\mathrm{k}\\Omega\\) to +10 V and', 'Section 5 promises about 6 MHz for the cascode, and you measure about 2 MHz.');
      gone('05', '04', 'the output is exactly zero', '300\\,\\mathrm{MHz}', 'the arithmetic does hold', 'physically impossible', 'factor of forty', 'unconditionally stable'); says('05', '10', 'turns a 440 MHz transistor into a 215 kHz amplifier', 'expect about 0.24 MHz for the CE stage and about 1.9 MHz for the cascode, so a ratio of about 8.', 'the ratio rises to about 17', 'That makes a second corner at 8.5 MHz.'); gone('05', '10', 'forty times', 'freely without paying', 'load-independent', '40&times;');
      // The two calculators. 5-4 is exact, 5-10 estimates from time constants and says so.
      const four = page('05', '04'); for (const [ic, rl] of [[1e-3, 5012], [1e-4, 501], [1e-2, 5012]]) { put(four, { 'cs-ic': Math.log10(ic), 'cs-rl': Math.log10(rl) }); for (const [id, make] of [['cs-f1', ce], ['cs-f2', cascode]]) close(si(text(four, id)) / make(1000, rl, [], ic).f, 1, 0.06, '5-4 ' + id + ' at ' + ic * 1e3 + ' mA and ' + rl + ' Ω'); }
      const ten = page('05', '10'); for (const cu of [0.5, 4, 10]) for (const s of [2, 3, 4]) { put(ten, { 'cb-cmu': cu, 'cb-rs': s }); const o = { cu: cu * p }, a = ce(10 ** s, 6000, [], 1e-3, o).f, b = cascode(10 ** s, 6000, [], 1e-3, o).f, shown = ['cb-fce', 'cb-fcas'].map(id => si(text(ten, id)));
          for (const [got, want, name] of [[shown[0], a, 'plain stage'], [shown[1], b, 'cascode']]) assert(got / want > 0.62 && got / want < 1.04, `5-10 ${name} with ${cu} pF and 10^${s} Ω: ${got} against ${want}`); assert.match(text(ten, 'cb-note'), /estimates from time constants\. The real values are up to about a third higher\.$/); } }

    // 5-5, 5-6, 5-7 and 5-8.
    { says('05', '05', '= (VCC - VB) / (ID + IB). R1 also carries the base current.', 'Variation, β = 50 to 400'); const five = page('05', '05'); put(five, { 'bias-vcc': 12, 'bias-ic': 1, 'bias-beta': 100 }); const vb = si(text(five, 'calc-vb')), r1 = si(text(five, 'calc-r1')), r2 = si(text(five, 'calc-r2')), rth = par(r1, r2), ve = si(text(five, 'calc-ve')); close(12 * r2 / (r1 + r2) - 0.001 / 100 * rth, vb, 0.03, '5-5 the divider gives the base voltage under load'); assert(ve < vb);
      close(3878 * 1e4 / 13878 > 0 ? 1e4 / par(1e4, 3878) : 0, 3.6, 0.03, '5-6 the pole of the page against the pole with rπ, if nothing else counts'); says('05', '06', 'so the real pole is about three times higher than in this plot');
      says('05', '07', "Example with 13 Ω of re' and 67 Ω of Rs/β, so 80 Ω at low frequency."); says('05', '08', 'Zout ≈ RC', 'in steps of 10 ns', 'A common-emitter input stage can be quieter.', '10 mA through 10 kΩ would need 100 V'); gone('05', '08', 'Base grounded minimizes noise', 'Much higher fT', 'steps of 100 ns'); }

    // 5-15. β against frequency, the gain that a bandwidth leaves, and emitter degeneration.
    { const l = page('05', '15'), o = { cpi: 20 * p, cu: 2 * p, vt: 0.026 };
      for (const [ft, b] of [[300, 150], [50, 400], [1000, 50]]) { put(l, { ft, 'beta-dc': b }); const beta = f => b / Math.hypot(1, f * b / ft); close(number(text(l, 'beta-10m')), beta(10), 0.51, '5-15 β at 10 MHz'); close(number(text(l, 'beta-100m')), beta(100), 0.051, '5-15 β at 100 MHz'); assert(number(text(l, 'beta-10m')) <= b, '5-15 β cannot rise above its DC value'); }
      for (const g of [5, 20, 100]) { put(l, { 'target-gain': g }); const bw = 1 / (2 * Math.PI * 1000 * (20 + 2 * (1 + g)) * p); close(si(text(l, 'achievable-bw')) / bw, 1, 0.002, '5-15 bandwidth at a gain of ' + g); close(si(text(l, 'gbw-product')) / bw / g, 1, 0.002, '5-15 product'); } close(number(text(l, 'gain-for-1m')), (1 / (2 * Math.PI * 1000 * 1e6 * p) - 22) / 2, 0.051, '5-15 gain for 1 MHz');
      // The Miller calculator leaves out rπ, so its circuit has none. RC × Cμ counts, most of all with a small Rs and a large RC.
      for (const [ic, rc, cu, cpi, rs] of [[2, 2.2, 2, 20, 1], [0.5, 10, 10, 5, 0.1], [10, 1, 1, 50, 10], [1, 5, 4, 20, 0.5]]) { put(l, { 'miller-ic': ic, 'miller-rc': rc, 'miller-cmu': cu, 'miller-cpi': cpi, 'miller-rs': rs }); const at = `5-15 Miller calculator at ${ic} mA, ${rc} kΩ, ${rs} kΩ`, parts = [['R', 'in', 'b', rs * 1e3], ['G', 'c', 0, 'b', 0, ic / 26], ['C', 'b', 0, cpi * p], ['C', 'b', 'c', cu * p], ['R', 'c', 0, rc * 1e3]]; close(si(text(l, 'm-fh')) / corner(parts, 'c').f, 1, 0.02, at); close(number(text(l, 'm-av')), ic / 26 * rc * 1e3, 0.51, at + ', gain'); }
      // The band chart, with the same rπ at both ends of the band. The coupling capacitors are large here, so the peak is the midband gain.
      for (const rs of [0.1, 1, 10]) { put(l, { 'cin-coupling': 10, 'ce-bypass': 100, 'rs-bode': rs }); const want = corner([['R', 'in', 'b', rs * 1e3], ...npn('b', 'c', 0, 2e-3, o), ['R', 'c', 0, 2200]], 'c'); close(si(text(l, 'f-high')) / want.f, 1, 0.02, '5-15 upper corner of the band with Rs = ' + rs + ' kΩ'); close(number(text(l, 'mid-av')), 20 * Math.log10(want.gain), 0.1, '5-15 peak gain with Rs = ' + rs + ' kΩ'); }
      let before = 0; for (const re of [0, 50, 100, 200, 500]) { put(l, { 're-degen': re }); const parts = [['R', 'in', 'b', 1000], ...npn('b', 'c', re ? 'e' : 0, 2e-3, o), ['R', 'c', 0, 2200], ...(re ? [['R', 'e', 0, re]] : [])], want = corner(parts, 'c'), got = si(text(l, 'degen-bw')); close(got / want.f, 1, 0.012, '5-15 bandwidth with RE = ' + re); close(si(text(l, 'degen-avbw')) / (want.f * want.gain), 1, 0.02, '5-15 product with RE = ' + re); assert(got > before); before = got;
        // The box in front of the product is the gain from the source, so the reader can multiply the two.
        close(number(text(l, 'degen-src')) / want.gain, 1, 0.012, '5-15 gain from the source with RE = ' + re); close(number(text(l, 'degen-src')) * si(text(l, 'degen-bw')) / si(text(l, 'degen-avbw')), 1, 0.01, '5-15 the three boxes agree at RE = ' + re); (l.product = l.product || {})[re] = si(text(l, 'degen-avbw')); }
      close(l.product[100] / l.product[0], 0.88, 0.006, '5-15 product at 100 Ω'); close(l.product[500] / l.product[0], 0.6, 0.006, '5-15 product at 500 Ω');
      { const parts = [['R', 'in', 'b', 1000], ...npn('b', 'c', 0, 2e-3, o), ['R', 'c', 0, 2200]]; close(corner(parts, 'c').f / 656e3, 1, 0.01, '5-15 with rπ'); close(1 / (2 * Math.PI * (1000 * (20 + 2 * (1 + 2200 / 13)) + 2200 * 2) * p) / 436e3, 1, 0.003, '5-15 without rπ'); close(corner(parts, 'c').gain, 112, 0.5, '5-15 gain from the source with rπ'); says('05', '15', 'This calculator leaves out rπ, which lies in parallel with Rs for the signal. At 2 mA and β = 150, rπ is 1.95 kΩ.', 'the bandwidth at the starting values rises from 436 kHz to 656 kHz, and the gain from the source falls from 169 to 112.', 'the input resistance of the stage form a divider, and 11% of the signal is lost there.'); close(150 * 13 / 1e3, 1.95, 1e-9, '5-15 rπ'); }
      close(1 / (2 * Math.PI * 12.2e3 * 1e-6), 13.05, 0.01, '5-15 output corner'); close(20 * Math.log10(1 / Math.hypot(1, 15.9 / 20)), -2.1, 0.05, '5-15 level at 20 Hz'); close(1 / (2 * Math.PI * 1e4 * 2.2e-6), 7.2, 0.05, '5-15 with 2.2 µF');
      says('05', '08', 'For CE, the capacitance at the base is 360 pF with the Miller effect. It sees 661 Ω', 'The sum is 238 ns + 4.4 ns = 242.4 ns, so f is about 660 kHz.'); { const cin = 20 + 2 * (1 + 2200 / 13), rin = par(1000, 150 * 13), t = rin * cin * 1e-3 + 2.2 * 2; close(cin, 360, 1, '5-8 CE input capacitance'); close(rin, 661, 0.5, '5-8 CE resistance'); close(t, 242.4, 0.6, '5-8 CE time'); close(1e6 / (2 * Math.PI * t), 660, 5, '5-8 CE corner'); close(1 - 1.57 / 1.77, 0.11, 0.005, '5-15 loss at the input'); }
      says('05', '15', 'R = RC + RL', 'R is the resistance that the capacitor sees.', 'the level is already 2.1 dB down. With 2.2 µF the corner moves to 7.2 Hz.', 'The last box below, "Gain from the source × BW", shows about 12% less at RE = 100 Ω than without RE, and about 40% less at 500 Ω.', 'This stage has no load. Its values are IC = 2 mA, β = 150, RC = 2.2 kΩ, Cπ = 20 pF, Cμ = 2 pF and Rs = 1 kΩ.', 'Between fβ and fT: |β| ≈ fT / f.', 'Here rπ is 1.95 kΩ, for 2 mA and β = 150.'); gone('05', '15', 'Rout = RC || RL', 'may actually increase', 'GBW (constant)', '75e6', 'provides good low-frequency response'); }

    // 5-7. Circuit Toy's sweep shows dB with two decimals. Its own solver gave −0.139 and −0.046 dB at 10 mV, and −6.035 and −5.756 dB with 10 kΩ at the input.
    { const rout = (loaded, open) => 1000 * (10 ** ((open - loaded) / 20) - 1), re = VT / 2.34e-3; close(rout(-0.139, -0.046), re, 0.35, '5-7 output impedance from the sweep'); close(rout(0, 0.09), 10.4, 0.05, '5-7 a rise of 0.09 dB'); close(rout(0, 0.1), 11.6, 0.05, '5-7 a rise of 0.10 dB'); close(rout(-6.04, -5.76), 33, 0.5, '5-7 output impedance with a weak source');
      says('05', '07', 'Set the amplitude of VIN to 10 mV and run the AC sweep.', 'R_out = RL × (10^(d/20) − 1).', 'readings with two decimals give 10 Ω to 12 Ω.'); gone('05', '07', 'to four digits'); }
    // 5-4, problem 5. The input and the output add up to one time constant. They are not two corners.
    { const inp = 30 * 742e-3, out = 4.706 * 4.02; close(inp, 22, 0.5, '5-4 time at the input'); close(out, 19, 0.2, '5-4 time at the output'); close(1e3 / (2 * Math.PI * (inp + out)), 3.9, 0.06, '5-4 bandwidth with 30 Ω'); says('05', '04', 'it adds a time constant of 19 ns to the 22 ns at the input.', 'probe at the output adds about 10 pF there and lowers the bandwidth to about 1.8 MHz.'); close(1e3 / (2 * Math.PI * (inp + out + 47.06)), 1.8, 0.02, '5-4 bandwidth with a probe at the output'); }
    // 6-2. The square law ends where weak inversion begins. No size of a MOSFET gives more than ID / (n·VT).
    { const l = page('06', '02'); let gain = Infinity; for (const mA of [0.001, 0.01, 0.03, 0.1, 1, 10]) for (const k of [5, 25, 100]) { put(l, { 'gm-id': Math.log10(mA / 1e3), 'gm-k': k }); const i = mA / 1e3, gm = Math.min(Math.sqrt(2 * k / 1e3 * i), i / 1.4 / 0.02585); const seen = [...l.document.getElementById('gm-fet').textContent.matchAll(/[\d.]+\s*[µm]?/g)][0][0]; close(si(seen) / gm, 1, 0.012, `6-2 gm at ${mA} mA and k = ${k}`); }
      const own = ma => 2 * 20 / Math.sqrt(2 * ma / 1e3 / 0.025); close(own(1), 141, 0.6, '6-2 gain at 1 mA'); close(own(10), 45, 0.3, '6-2 gain at 10 mA'); close(0.02 * 1.4 * 0.026 * 1e3, 0.73, 0.003, '6-2 smallest current for 20 mS'); close(0.01 / (4 * 0.283) * 100, 0.9, 0.02, '6-2 second harmonic');
      says('06', '02', 'The gain falls with the square root of ID. Our FET reaches 2&times;20/0.283 &asymp; 141 at 1 mA and only 45 at 10 mA.', '20 mS needs at least 0.73 mA', 'a peak of 10 mV already gives 0.9%', 'This k is twice the K of Lesson 6-1', 'For Coss the gate is shorted to the source.', 'Four times the current doubles gm and divides ro by 4'); gone('06', '02', 'Intrinsic gain does not depend', 'accept a larger device', 'does not change with bias current', 'The next lesson is entirely'); }

    // 6-3 and 6-4. The square law adds a second harmonic of v / (4·VOV), here also counted at the drain.
    { const harmonic = peak => { const n = 720, id = v => 0.5 * 0.025 * (0.28284 + v) ** 2, a = peak / (0.0070711 * 1500); let one = 0, two = 0; for (let k = 0; k < n; k++) { const x = 2 * Math.PI * k / n, i = id(a * Math.sin(x)); one += i * Math.sin(x); two += i * Math.cos(2 * x); } return Math.abs(two / one); }; close(harmonic(0.5), 0.04, 0.003, '6-3 at 0.5 V'); close(harmonic(1.5), 0.125, 0.0005, '6-3 at 1.5 V');
      close(0.25 + 2 + 2 * 0.00025 / 0.0035355, 2.391, 0.001, '6-3 gate at 0.25 mA'); close(1 + 2 + 0.28284, 3.283, 0.0005, '6-3 gate at 1 mA'); close(3.3 - 1.5 - 1, 0.8, 1e-9, '6-3 what is left');
      says('06', '03', 'With an output amplitude of 0.5 V the second harmonic is about 4%. With 1.5 V it is 12.5%.', '1.0 V + 2.0 V + 0.283 V = 3.283 V', '0.25 V + 2.0 V + 0.141 V = 2.391 V'); gone('06', '03', 'the largest clean output', '= 58 pF. This');
      close(141.4 / 142.4, 0.993, 0.0005, '6-4 gain with ro'); close(26 / 5, 5.2, 1e-9, '6-4 a few ohms'); says('06', '04', 'With \\(\\gm\\ro = 141\\) it is 0.993.', 'On most chips all NMOS sit in one common piece of silicon, the substrate.', 'Some chips also isolate single NMOS with a deep n-well, which costs area.', 'At 1 mA, \\(r_e\\) is \\(26\\,\\Omega\\), against \\(118\\,\\Omega\\) here.', 'From 2 V the edge starts twice as fast.', 'resistor at 1 mA would need 1000 V'); gone('06', '04', 'at best that is the bias current', 'you cannot: every device shares'); }

    // 6-5. The common gate with ro, with its source resistor and with the pole of its drain.
    { const g = 8.4853e-3, ro = 2e4, zin = rd => (rd + ro) / (1 + g * ro); close(zin(1500), 126, 0.2, '6-5 input'); close(zin(ro) * g, 2, 0.02, '6-5 input with RD = ro'); close(par(1 / g, 1000), 105, 0.5, '6-5 with RS'); close(1 / g / (1 / g + 1000), 0.105, 0.001, '6-5 current through RS'); close(7.0711e-3 * par(zin(2e5), ro) , 8.6, 0.06, '6-5 lower stage with a high load');
      const from = s => [corner([['R', 'in', 'g', s], ['G', 'd', 0, 'g', 0, 7.0711e-3], ['C', 'g', 0, 20 * p], ['C', 'g', 'd', 5 * p], ['R', 'd', 0, 1500]], 'd'), corner([['R', 'in', 'x', s], ['G', 'd', 'x', 0, 'x', g], ['C', 'x', 0, 20 * p], ['C', 'd', 0, 5 * p], ['R', 'd', 0, 1500]], 'd')];
      const near = from(50), far = from(1e4); close(near[1].f / near[0].f, 1.4, 0.05, '6-5 from 50 Ω'); close(far[1].f / far[0].f, 95, 5, '6-5 from 10 kΩ'); assert(far[1].gain < 0.2, '6-5 nearly nothing arrives'); close(1 / (2 * Math.PI * 1500 * 5 * p) / MHz, 21, 0.3, '6-5 drain pole');
      close(5.56 * 1.5, 8.4, 0.07, '6-5 drop'); close(1 / (2 * Math.PI * 117.85 * 22 * p) / MHz, 61, 0.5, '6-5 photodiode with 20 pF');
      says('06', '05', 'it gives \\(126\\,\\Omega\\) in the example below', 'the input impedance of the stage is \\(105\\,\\Omega\\)', 'The DC current flows the other way, so the total drain current gets smaller.', 'then drops less voltage, and the drain rises.', 'only about 1.4 times as fast', 'it is almost 100 times faster, but then nearly all of the signal is lost at its input', 'From the 50 Ω source it is 15', '= 8.4\\,\\mathrm{V}\\), so this stage needs a supply of 10 V or more', 'brings it down to 61 MHz', 'the lower gain is back at −8.6', 'The body goes to ground');
      gone('06', '05', 'fastest of the three', 'sign flips', 'transimpedance node', 'nearly every wideband', 'R_D \\ll \\gm \\ro^2', 'the next lesson follows this one', '\\gm\\ro R_S'); const l = page('06', '05'), note = rsig => { put(l, { 'cg-id': -3, 'cg-k': 25, 'cg-rd': 1500, 'cg-rsig': Math.log10(rsig) }); return text(l, 'cg-note'); }; assert.match(note(1000), /throws away 89% /); assert.match(note(118), /matches .* Half of the signal voltage arrives/); assert.match(note(50), /is above the .* so 70% of the signal arrives\.$/); }

    // 6-6 and 6-7. Where the model ends, and what a body at ground does to the lab of 6-7.
    { says('06', '06', 'It is about 3.5 mV', 'A circuit can still correct or average the error', 'Power data sheets call this linear mode. The MOSFET is in saturation there.', 'The formula holds when VDS is above about 0.1 V.', 'With n = 1.4 only about 1/1.4 = 71% of a voltage change at the gate reaches the channel.', 'about 1 &micro;m to 2 &micro;m'); gone('06', '06', 'no clever circuit', 'the maximum any MOSFET', 'long channel. It is', 'from the last lesson', 'the last two lessons');
      const shift = v => 0.4 * (Math.sqrt(0.7 + v) - Math.sqrt(0.7)), out = (vin, rs, body) => { let lo = 0, hi = vin; for (let n = 0; n < 60; n++) { const v = (lo + hi) / 2, over = Math.max(0, vin - v - 0.7 - (body ? shift(v) : 0)); if (0.5 * 0.011 * over * over > v / rs) lo = v; else hi = v; } return lo; };
      const free = out(2, 1e4), tied = out(2, 1e4, true), heavy = out(2, par(1e4, 1e3)); close(free, 1.155, 0.0006, '6-7 output'); close(tied, 0.98, 0.004, '6-7 body at ground'); close(free - tied, 0.17, 0.004, '6-7 real body'); close(free - out(2 - shift(free), 1e4), 0.2, 0.004, '6-7 with the source in the gate'); close(heavy, 0.88, 0.0006, '6-7 with 1 kΩ'); close(free - heavy, 0.275, 0.0006, '6-7 fall');
      says('06', '07', 'you change only M1 and compare it with M2.', 'V(s1) also tells you whether your simulator shows a body effect.', 'V it is 0.98 V.', 'This row checks your wiring. It says nothing about the body', 'less, by 0.17 V, because VSB falls together with the source.', 'V(s1) falls from 1.155 V to 0.880 V.', 'A discrete MOSFET has its body tied to its source', 'unless the process has a deep n-well'); gone('06', '07', 'Without a body pin, their outputs match exactly', 'Row 3 is', 'your simulator has no back gate', 'than any other single fact', 'Any time a MOSFET source is not fixed'); }

    // The two bench circuits of 5-2 and 5-4, worked out from the values in their drawings.
    { const value = (m, l, id, label) => { const t = read(`module-${m}/lesson-${l}.html`), from = t.indexOf(`getElementById('${id}').innerHTML`); assert(from > 0, id + ' is not drawn'); const hit = new RegExp(`label: '${label}', value: '([^']+)'`).exec(t.slice(from)); assert(hit, id + ' has no ' + label); return si(hit[1]); };
      const zero = (f, lo, hi) => { for (let n = 0; n < 80; n++) { const x = (lo + hi) / 2; if (f(x) > 0) lo = x; else hi = x; } return lo; };
      const [r1, r2, rc, re] = ['R1', 'R2', 'RC', 'RE'].map(x => value('05', '04', 'lab54-diagram', x)), ic = zero(i => 10 * r2 / (r1 + r2) - i / 150 * par(r1, r2) - VT * Math.log(i / 1.2e-14) - i * re * 151 / 150, 1e-6, 5e-3);
      close(ic * 1e3, 1, 0.06, '5-4 lab current'); const base = 10 * 10 / 32 - ic / 150 * par(22e3, 10e3), middle = base - 0.65; close(base, 3, 0.12, '5-4 lab base of the cascode'); assert(middle - ic * re > 1 && 10 - ic * rc - middle > 1, '5-4 lab: a transistor of the cascode saturates');
      close(par(27, re), 26.3, 0.02, '5-4 lab resistor'); close(1 / (1 + 0.03868 * par(27, re)), 0.5, 0.01, '5-4 lab half the gain'); close(0.03868 / (2 * Math.PI * 4 * p) / 1e9, 1.54, 0.003, '5-4 zero'); close(1 / (2 * Math.PI * value('05', '04', 'lab54-diagram', 'Cin') * 2790), 5.7, 0.1, '5-4 lab lower corner');
      says('05', '04', 'Take the \\(27\\,\\Omega\\) out again and build the cascode', '= 26.3\\,\\Omega\\) to ground', 'Here that is 1.54 GHz against 440 MHz', 'reaches about 2 MHz, about eight times the bandwidth of the plain stage'); gone('05', '04', 'the only question that matters', 'the whole trick', 'Midband gain \\(A', 'always a little below');
      const [load, foot, ra, rb] = ['RC', 'RE', 'Ra', 'Rb'].map(x => value('05', '02', 'lab52-diagram', x)); close((ra + rb) / rb, 101, 1e-9, '5-2 lab divider'); assert(10 - 3e-3 * (load + foot) > 1, '5-2 lab saturates at 3 mA'); close(15.3, 3 * 5.1, 1e-9, '5-2 lab with 5.1 kΩ'); close(1 + foot / 25.85, 40, 0.5, '5-2 lab without CE');
      says('05', '02', 'divide the voltage of the generator by 101', '10 V divided by 25.85 mV is 387', 'It is the peak of the generator divided by 101.'); close(10 / 0.02585, 387, 0.5, '5-2 largest gain'); }

    // Smaller facts of the second opinion.
    { says('05', '01', 'VCE(sat) at IC = 10 mA, IB = 1 mA', 'at most 0.2 V', 'fT, the frequency at which the current gain falls to 1, at 10 mA', 'at least 300 MHz', 'which here is 1 + 23 mS × 1 kΩ = 24'.replace('×', '&times;')); close(1 + 0.6 / 0.02585, 24, 0.25, '5-1 sensitivity'); gone('05', '01', 'the entire argument', 'calc-vce');
      { const five = page('05', '05'); put(five, { 'bias-vcc': 5, 'bias-vce': 6, 'bias-ic': 1 }); assert.equal(text(five, 'calc-vc'), 'Not possible'); put(five, { 'bias-vcc': 12, 'bias-vce': 5 }); assert.equal(text(five, 'calc-vc'), '6.50 V'); }
      { const l = page('05', '07'); for (const id of ['ef-ve', 'ef-vb', 'ef-swing']) assert(html('05', '07').includes(`id="${id}">${text(l, id).replace(' ', '&nbsp;')}<`), '5-7: the page starts with another ' + id + ' than its calculator, ' + text(l, id)); }
      says('05', '08', 'a Cbc of 2 pF acts like 202 pF at the input'); says('05', '15', 'Time constant at the input'); gone('05', '15', '(constant)', '>Input Pole<');
      says('06', '01', 'For a P-channel MOSFET both axes are negative.', 'Its curve starts at the upper right corner, where VGS and ID are zero, and goes down to the left.'); const one = read('module-06/lesson-01.html'); assert(/strokeStyle = 'rgba\(255, 200, 0, 0\.6\)'/.test(one) && /fillStyle = 'rgba\(251, 113, 133, 0\.95\)'/.test(one) && one.includes('Dashed yellow: V') && one.includes('Pink dot: I'), '6-1: the key names other colors than the plot'); assert(!read('../assets/lesson-plots.js').includes("'6-1-mos-canvas'"), '6-1: the shared script draws its own transfer curve again');
      const open = [['R', 'g', 0, 6e5], ['C', 'g', 'in', 20 * p], ['C', 'g', 'd', 5 * p], ['G', 'd', 0, 'g', 'in', 7.0711e-3], ['G', 'd', 0, 0, 'in', 1.4142e-3], ['R', 'd', 0, 1500]], cut = corner(open, 'd'); close(cut.f / 1e3, 3.4, 0.05, '6-5 corner without CG'); close(solve(open, 1e5).d / cut.gain, 0.11, 0.005, '6-5 at 100 kHz without CG'); says('06', '05', 'The gain is then 3 dB down at only 3.4 kHz. At 100 kHz about 11% of it is left.', 'The signal source has no resistance.', 'and the gate has 78 pF in all.'); close(5 * (1 + 7.07 * 1.5), 58, 0.1, '6-5 Cgd at the gate'); }

    // 7-15, problem 5. A motor brakes into the bus capacitor. The energies add, so the end voltage is no sum of two voltages.
    { const t = html('07', '15'), m = /E = (\d+)\\,\\mathrm\{J\},\\ C = (\d+)\\,\\mu\\mathrm\{F\}: \\quad V_\{bus\} = \\sqrt\{(\d+)\^2 \+ \\frac\{(\d+)\}\{(\d+)\\mu\}\} = (\d+)\\,\\mathrm\{V\}/.exec(t); assert(m, '7-15: the braking example is gone');
      const [, E, C, V0, twice, again, end] = m.map(Number); assert(twice === 2 * E && again === C, '7-15: the numbers of the braking example do not fit together');
      close(end, Math.sqrt(V0 ** 2 + 2 * E / (C * 1e-6)), 0.5, '7-15: bus voltage after braking'); says('07', '15', `a ${V0} V bus rises to ${end} V`); }

    // Its second round. What a calculator says has to hold at every setting, and a table needs its conditions.
    { says('05', '01', 'VBE(sat) at IC = 10 mA, IB = 1 mA', 'VCE(sat) at IC = 50 mA, IB = 5 mA', 'Cobo, collector to base, with the emitter open', 'Subtract 5 mW for each °C above that', 'can differ by a factor of three', 'IB is also fixed. When the transistor heats up, β rises and IC rises with it.'); gone('05', '01', 'Critical Warning', '50-500', 'Cibo, capacitance from base to emitter');
      says('05', '15', '(Rs || rπ) × (Cπ + Cμ × (1 + |Av|))', '(Rs || re\') × Cπ', '(Rs || Zin) × (Cμ + Cπ / (1 + RE/re\'))'); says('06', '02', 'ro = (VA + VDS)/ID');
      close(1.5 * (12.5 * (2 * 0.28284) ** 2 - 1), 4.5, 0.005, '6-3: the lower half of the wave when the upper one reaches the supply');
      // 5-4. The Miller calculator opens with the stage of its section 3. The cascode names the slower of its two time constants.
      const four = page('05', '04'); assert.equal(text(four, 'ml-rl-val'), '4.71 kΩ'); assert(text(four, 'ml-note').includes('Above the pole the two curves stay close for a long way.'), '5-4: note of the Miller calculator');
      const slow = new Set(); for (const ic of [1e-4, 1e-3, 5e-3]) for (const rl of [501, 2e3, 5e3, 2e4, 5e4]) { put(four, { 'cs-ic': Math.log10(ic), 'cs-rl': Math.log10(rl) }); const rpi = 150 * VT / ic, ratio = rl * 4 * p / (par(1e3, rpi) * 18 * p), note = text(four, 'cs-note');
        const want = ratio > 2 ? 'Cµ of the upper transistor, which lies across RL, now sets the bandwidth.' : ratio < 0.5 ? 'The input now sets the bandwidth' : 'Two things now limit the bandwidth about equally.'; assert(note.includes(want), `5-4 cascode with ${ic} A and ${rl} Ω: ${note}`); slow.add(want); } assert.equal(slow.size, 3);
      // 6-4 and 6-5. At a small current gm is ID/(n·VT) with n = 1.4. The square law alone would give two or three times as much.
      { const s = page('06', '04'), g = page('06', '05'), gm = (k, i) => Math.min(Math.sqrt(2 * k * i), i / (1.4 * 0.026)); let weak = 0;
        // What the page prints may be off by half of its last digit, and no more.
        const printed = (page, id, want, what) => { const seen = text(page, id), d = /[\d.]+/.exec(seen)[0], one = si(seen) / Number(d); close(si(seen), want, 0.501 * one * 10 ** -(d.split('.')[1] || '').length, what); };
        for (const lg of [-5, -4, -3, -2]) for (const k of [5, 25, 100]) { const i = 10 ** lg, one = gm(k / 1e3, i); if (one < 0.99 * Math.sqrt(2 * k / 1e3 * i)) weak++;
          put(s, { 'sf-rs': 3, 'sf-chi': 0.2, 'sf-id': lg, 'sf-k': k }); printed(s, 'sf-gm', one, `6-4 gm at ${i} A, k ${k}`); close(number(text(s, 'sf-av')), one / (1.2 * one + 1e-3), 0.0011, `6-4 gain at ${i} A, k ${k}`); printed(s, 'sf-zout', 1 / (1.2 * one + 1e-3), `6-4 output impedance at ${i} A, k ${k}`);
          put(g, { 'cg-id': lg, 'cg-k': k, 'cg-rd': 1500, 'cg-rsig': 1.7 }); printed(g, 'cg-gmt', 1.2 * one, `6-5 gm at ${i} A, k ${k}`); }
        assert(weak >= 4, 'the settings do not reach weak inversion'); }
      // 5-7. The two lines of the crossover plot follow the bias, and the page starts with what its calculator prints.
      const follower = page('05', '07'); for (const id of ['ef-re-prime', 'ef-zin', 'ef-zout', 'ef-av', 'ef-ratio']) assert(html('05', '07').includes(`id="${id}">${text(follower, id).replace(' ', '&nbsp;')}<`), '5-7: the page starts with another ' + id + ' than its calculator, ' + text(follower, id)); }
}
// The check on choice questions has to look at both semesters that the learning path names, and find every lesson in them.
{
    const w = {}; new Function('window', fs.readFileSync(path.join(ROOT, 'assets/learning-path.js'), 'utf8'))(w);
    const count = n => w.LEARNING_PATH.stagesFor(w.LEARNING_PATH.SEMESTERS[n].id).flatMap(s => s.steps).filter(s => s.ref).length;
    const run = require('child_process').spawnSync(process.execPath, [path.join(__dirname, 'check-choice-questions.js')], { encoding: 'utf8' });
    assert(run.stdout.includes(`All ${count(0)} lessons of the first semester and all ${count(1)} of the second have one.`), 'check-choice-questions covers other lessons than the first two semesters: ' + run.stdout.slice(0, 300));
}
// Round HW1. A current limit reduces damage and does not rule it out, a maker normally announces the end of a part, a cracked ceramic capacitor can leak,
// and an exposed pad has the net of the data sheet. The old sentences are planted first, to prove that the patterns find them.
{
    const never = [
        [/current[- ]limit\w*[^.<]{0,60}\bprotects? (?:everything|both[^.<]{0,60}damage|[^.<]{0,60}from damage)/i, ['Current limiting protects both the circuit and power supply from damage.', 'A current-limited supply protects everything;', 'Current limiting protects power supplies, loads, and wiring from damage during faults.']],
        [/catastrophic damage/i, ['This prevents catastrophic damage from shorts or design errors.']],
        [/obsolescence[^.<]{0,60}without warning|obsolete without warning/i, ['Parts go obsolete without warning.', 'Component obsolescence and supply chain issues happen without warning.']],
        [/exposed pad[^.<]{0,60}internal ground planes/i, ['a path from the exposed pad through the PCB to internal ground planes or bottom copper']],
        // USB: 75 pF belongs to full speed, a pair has 90 Ω, PD sends 300 kbit/s, and the two directions of USB 3 need no length match.
        [/high-speed mode requires (?:&lt;|<) ?75|28(?:&nbsp;| )pF × 2 lines/i, ['USB 2.0 high-speed mode requires &lt;75&nbsp;pF load capacitance per data line.', '= 28&nbsp;pF × 2 lines = failing margin']],
        [/100 ?(?:&nbsp;)?(?:ohm|Ω|&Omega;) differential USB|USB[^.<']{0,40}\b100 ?(?:&nbsp;)?(?:ohm|Ω|&Omega;) (?:differential|pair)/i, ['Boards arrive and a 100 ohm differential USB pair is measuring 118 ohm', 'a USB 3 link with a 100 Ω differential pair']],
        [/300(?:&nbsp;| )?kHz BMC|MHz for CC decode/i, ['300 kHz BMC on CC line', '≥500 MHz for CC decode']],
        [/\bTX and RX pairs should match/i, ['TX and RX pairs should match within 50 mils']]
    ];
    for (const [pattern, old] of never) for (const s of old) assert.match(s, pattern, 'the pattern misses the old sentence: ' + s);
    const files = fs.readdirSync(path.join(ROOT, 'lessons'), { recursive: true }).map(String).filter(f => f.endsWith('.html'));
    assert(files.length > 500, 'no lessons found');
    for (const f of files) { const html = read(f); for (const [pattern] of never) assert.doesNotMatch(html, pattern, f + ' has an old sentence again'); }
    const parts = read('module-10/lesson-02.html');
    assert(!/Failure mode<\/td><td>[^<]*<\/td><td>Open circuit</.test(parts), '10-2: a cracked ceramic capacitor can also leak or short');
    assert(/exposed pad[\s\S]{0,400}same net/.test(read('module-10/lesson-07.html')), '10-7 does not say that the vias need the net of the pad');
    // The numbers of the four USB places, worked out again. Impedance of the pair in 29-2: grid solution of the field, 90.6 and 106.4 Ω.
    { const near = (file, ...lines) => { const t = read(file).replace(/&nbsp;/g, ' '); for (const s of lines) assert(t.includes(s), file + ' does not say: ' + s); };
      const edge = pF => (2.2 * 22.5 * pF / 1000).toFixed(2);
      near('module-10/lesson-02.html', 'at most 10 pF per line for the transceiver chip alone', '28 pF = ' + edge(28) + ' ns', 'lasts only ' + (1000 / 480).toFixed(2) + ' ns', 'With ' + (0.5 + 5 + 3) + ' pF, the edge takes ' + edge(8.5) + ' ns');
      near('module-10/lesson-01.html', '0.35 / 300 ns = ' + (0.35 / 0.3).toFixed(2) + ' MHz');
      near('module-10/lesson-03.html', 'The TX pair and the RX pair need no length match');
      near('module-29/lesson-02.html', '106/90 is an ' + Math.round((106 / 90 - 1) * 100) + '% error', '(106-90)/(106+90) = ' + (16 / 196).toFixed(3), 'about 90 ohm over 0.10 mm of dielectric and 106 ohm over 0.16 mm'); }
    // An HBM or CDM level belongs to a chip, a level of IEC 61000-4-2 to a finished product. The old rows of 10-13 are planted first.
    const mixed = html => [...html.matchAll(/<tr>(?:(?!<\/tr>)[\s\S])*<\/tr>/g)].map(m => m[0].replace(/<[^>]+>|&nbsp;/g, ' ')).filter(t => /\dV|\d +k?V/.test(t))
        .filter(t => /Human Body Model|Charged Device Model/i.test(t) && !/\bchip\b/i.test(t) || /IEC 61000-4-2/.test(t) && !/\bproduct\b/i.test(t));
    for (const old of ['<tr><td>HBM (Human Body Model)</td><td>±2&nbsp;kV to ±8&nbsp;kV</td></tr>', '<tr><td>CDM (Charged Device Model)</td><td>±500&nbsp;V to ±2&nbsp;kV</td></tr>', '<tr><td>IEC 61000-4-2 (System level)</td><td>±8&nbsp;kV contact</td><td>Discharge gun to enclosure</td></tr>'])
        assert.equal(mixed(old).length, 1, 'the check misses the old row: ' + old);
    for (const f of files) assert.deepEqual(mixed(read(f)), [], f + ' does not say whether an ESD level belongs to a chip or to a product');

    // 10-2. The curves are read back with the scale that the numbers on the axes give.
    const page = render('lessons/module-10/lesson-02.html'), svg = id => page.document.getElementById(id).innerHTML;
    const words = s => [...s.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, a, t]) => ({ t, x: +/\bx="([-\d.]+)"/.exec(a)[1], y: +/\by="([-\d.]+)"/.exec(a)[1] }));
    const scale = (ticks, at) => { assert(ticks.length > 3, '10-2: too few numbers on an axis'); const a = ticks[0], b = ticks.at(-1); return px => a.v + (px - at(a)) / (at(b) - at(a)) * (b.v - a.v); };
    const curve = (s, mark) => { const d = new RegExp('<path d="([^"]+)"[^>]*data-mark="' + mark + '"').exec(s); assert(d, '10-2: no curve ' + mark); return [...d[1].matchAll(/[ML] ([-\d.]+) ([-\d.]+)/g)].map(m => [+m[1], +m[2]]); };
    { const s = svg('r-voltage-limit'), all = words(s), Y = scale(all.filter(w => w.x === 39).map(w => ({ ...w, v: +w.t })), w => w.y - 5);
      const ohms = { '1 kΩ': 3, '10 kΩ': 4, '100 kΩ': 5, '1 MΩ': 6 }, X = scale(all.filter(w => w.t in ohms).map(w => ({ ...w, v: ohms[w.t] })), w => w.x);
      for (const [size, watts, volts] of [['0805', 0.125, 150], ['0603', 0.1, 75], ['0402', 0.063, 50]]) {
          const points = curve(s, 'limit-' + size); assert(points.length > 200);
          for (const [x, y] of points) { const r = 10 ** X(x), v = Y(y); assert(v * v / r <= watts * 1.03 && v <= volts + 0.1, size + ' above a limit at ' + r); assert(v * v / r >= watts * 0.97 || v >= volts - 0.1, size + ' below both limits at ' + r); }
      }
      // The dashed line starts at the corner of the 0603 size and follows its power up to the top of the chart.
      const dashed = curve(s, 'power-0603').map(([x, y]) => [10 ** X(x), Y(y)]); close(dashed[0][1], 75, 0.1, '10-2 start of the dashed line'); assert(dashed.at(-1)[1] > 150, '10-2: the dashed line ends too early');
      for (const [r, v] of dashed) close(v * v / r, 0.1, 0.003, '10-2 power on the dashed line'); }

    // The sliders of 10-2. Every step gives the numbers of a separate calculation, and the dots and the ring sit at them.
    const spot = (s, mark) => { const m = new RegExp('<circle cx="([-\\d.]+)" cy="([-\\d.]+)"[^>]*data-mark="' + mark + '"').exec(s); assert(m, '10-2: no mark ' + mark); return [+m[1], +m[2]]; };
    const shown = id => page.document.getElementById(id).textContent, took = new Set();
    for (let k = 0; k <= 12; k++) {
        change(page, 'r-limit-ohms', k);
        const name = shown('r-limit-ohms-val'), r = parseFloat(name) * (/MΩ/.test(name) ? 1e6 : 1e3), s = svg('r-voltage-limit'), all = words(s), result = shown('r-limit-result').split(' · ');
        const Y = scale(all.filter(w => w.x === 39).map(w => ({ ...w, v: +w.t })), w => w.y - 5), ohms = { '1 kΩ': 3, '10 kΩ': 4, '100 kΩ': 5, '1 MΩ': 6 }, X = scale(all.filter(w => w.t in ohms).map(w => ({ ...w, v: ohms[w.t] })), w => w.x);
        assert.equal(result.length, 3, '10-2: ' + result);
        [['0402', 0.063, 50], ['0603', 0.1, 75], ['0805', 0.125, 150]].forEach(([size, watts, volts], i) => {
            let v = volts, why = 'voltage rating';
            if (volts * volts / r > watts) { why = 'power'; let low = 0; for (let n = 0; n < 60; n++) { const mid = (low + v) / 2; if (mid * mid / r > watts) v = mid; else low = mid; } }
            const m = /^(\d{4}): ([\d.]+) V, (.*)$/.exec(result[i]); assert(m, '10-2: ' + result[i]); took.add(why);
            assert.equal(m[1] + m[3], size + why, '10-2 limit at ' + name); close(+m[2], v, 0.005 * v, '10-2 voltage of ' + size + ' at ' + name);
            const [x, y] = spot(s, 'now-' + size); close(X(x), Math.log10(r), 0.01, '10-2 dot at ' + name); close(Y(y), v, 0.6, '10-2 dot of ' + size + ' at ' + name);
        });
    }
    assert.equal(took.size, 2, '10-2: the slider does not reach both limits');
}
// 10-12. The layout with the four capacitors. Distances are measured from the body of a part to the edges of the board, the break line and the head of the screw.
{
    const file = 'lessons/module-10/lesson-12.html', attr = (tag, name) => +new RegExp('\\b' + name + '="([-\\d.]+)"').exec(tag)[1];
    const layout = mutate => {
        const page = render(file, mutate), host = page.document.getElementById('flex-layout'), [pic, say, bar] = host.children.at(-1).children, [back, , next] = bar.children;
        const go = button => button._listeners.get('click').forEach(fn => fn());
        const tap = name => host._listeners.get('click').forEach(fn => fn({ type: 'click', detail: 1, target: { closest: css => css === '[data-cap]' ? { getAttribute: () => name } : null } }));
        return { pic, say, tap, next: () => go(next), back: () => go(back) };
    };
    const UNIT = 8;   // 8 units of the drawing are 1 mm, which the scale arrow of 5 mm confirms
    const spaces = svg => {
        const scale = [...svg.matchAll(/<line [^>]*>/g)].map(m => m[0]).find(t => attr(t, 'y1') === 204 && attr(t, 'y2') === 204); assert(scale && /5 mm/.test(svg)); close(attr(scale, 'x2') - attr(scale, 'x1'), 5 * UNIT, 0.01, '10-12: the arrow of 5 mm');
        const board = /<rect [^>]*>/.exec(svg)[0], [bx, by, bw, bh] = ['x', 'y', 'width', 'height'].map(k => attr(board, k)), line = [...svg.matchAll(/<line [^>]*stroke-dasharray="7 5"[^>]*>/g)][0][0], screw = [...svg.matchAll(/<circle [^>]*>/g)].map(m => m[0]).find(t => attr(t, 'r') === 24);
        return ['C1', 'C2', 'C3', 'C4'].map(name => {
            const tag = new RegExp('<rect [^>]*data-mark="' + name + '"').exec(svg)[0], [x, y, w, h] = ['x', 'y', 'width', 'height'].map(k => attr(tag, k)); close(Math.max(w, h) / UNIT, 3.2, 0.01, name + ' is 3.2 mm long');
            const near = (v, a, b) => Math.max(a - v, 0, v - b), sx = attr(screw, 'cx'), sy = attr(screw, 'cy');
            return { name, edge: Math.min(x - bx, y - by, by + bh - y - h, bx + bw - x - w) / UNIT, line: (attr(line, 'x1') - x - w) / UNIT, screw: (Math.hypot(near(sx, x, x + w), near(sy, y, y + h)) - attr(screw, 'r')) / UNIT };
        });
    };
    // What is wrong with a layout that the lesson calls good. The numbers stand in the text of the last step.
    const faults = svg => spaces(svg).flatMap(c => [c.edge < 5 && c.name + ' is ' + c.edge.toFixed(1) + ' mm from an edge', c.name !== 'C4' && c.line <= 10 && c.name + ' is ' + c.line.toFixed(1) + ' mm from the break line', c.name !== 'C4' && c.screw <= 10 && c.name + ' is ' + c.screw.toFixed(1) + ' mm from the screw', c.name === 'C4' && Math.min(c.line, c.screw) < 5 && 'C4 is in a red area']).filter(Boolean);
    const good = layout(); good.next(); good.next(); assert(/more than 10 mm away from the break line and from the head of the screw, and at least 5 mm from every edge/.test(good.say.innerHTML), '10-12: the last step names other distances');
    assert.deepEqual(faults(good.pic.innerHTML), [], '10-12: the better layout breaks its own rule');
    // The places of the first version, and two more that are planted.
    for (const [from, to, want] of [["cap(172, 141, 'C3'", "cap(172, 162, 'C3'", 'C3 is 2.5 mm from an edge'], ["cap(200, 65, 'C1'", "cap(200, 62, 'C1'", 'C1 is 4.7 mm from an edge'], ["cap(200, 100, 'C2'", "cap(205, 100, 'C2'", 'C2 is 9.8 mm from the break line'], ["cap(172, 141, 'C3'", "cap(160, 141, 'C3'", 'C3 is 9.2 mm from the screw']]) {
        const bad = layout(s => { assert(s.includes(from), from); return s.replace(from, to); }); bad.next(); bad.next(); assert.deepEqual(faults(bad.pic.innerHTML), [want], '10-12: the check misses ' + to);
    }
    // In the first layout, exactly C1, C2 and C3 lie in a red area. A tap frames a part, a second tap takes the frame away, and the second step says what was found.
    const first = spaces(layout().pic.innerHTML).filter(c => c.line < 5 || c.screw < 5).map(c => c.name); assert.deepEqual(first, ['C1', 'C2', 'C3']);
    for (let bits = 0; bits < 16; bits++) {
        const lab = layout(), set = ['C1', 'C2', 'C3', 'C4'].filter((_, i) => bits >> i & 1), framed = () => [...lab.pic.innerHTML.matchAll(/data-mark="chosen-(C\d)"/g)].map(m => m[1]).sort();
        assert.equal((lab.pic.innerHTML.match(/<g role="button" tabindex="0" data-cap=/g) || []).length, 4); set.slice().reverse().forEach(lab.tap); assert.deepEqual(framed(), set);
        for (const name of set) assert(new RegExp('data-cap="' + name + '" aria-pressed="true"').test(lab.pic.innerHTML)); assert(!set.length || /You chose /.test(lab.say.innerHTML));
        lab.next(); assert.deepEqual(framed(), set, '10-12: the frames of the second step'); assert(!/data-cap=/.test(lab.pic.innerHTML), '10-12: a part can be tapped after the answer');
        const said = lab.say.innerHTML, list = word => ((new RegExp('You ' + word + ' ([^.]*)\\.').exec(said) || [, ''])[1].match(/C\d/g) || []);
        if (!set.length) assert(!/You found|You missed/.test(said));
        else if (first.every(n => set.includes(n))) assert(/You found all three\. /.test(said) && !/You missed/.test(said));
        else { assert.deepEqual(list('found'), first.filter(n => set.includes(n))); assert.deepEqual(list('missed'), first.filter(n => !set.includes(n))); }
        assert.equal(/C4 can stay where it is/.test(said), set.includes('C4')); lab.back(); set.forEach(lab.tap); assert.deepEqual(framed(), []);
    }
}
// 19-4. A signal feeds a supply line that is off. The voltage is found by halving the interval until the current through D1 and Rs equals the current through RL.
{
    const page = render('lessons/module-19/lesson-04.html'), at = id => page.document.getElementById('back-feed-' + id), seen = new Set();
    const RS = [100, 220, 470, 1e3, 2.2e3, 4.7e3, 1e4, 2.2e4, 4.7e4, 1e5], RL = [1e3, 2.2e3, 4.7e3, 1e4, 2.2e4, 4.7e4, 1e5], name = r => r < 1e3 ? r + ' Ω' : r / 1e3 + ' kΩ';
    RS.forEach((rs, i) => RL.forEach((rl, k) => {
        change(page, 'back-feed-rs', i); change(page, 'back-feed-rl', k);
        let low = 0, high = 3.3; for (let n = 0; n < 60; n++) { const v = (low + high) / 2; if ((3.3 - 0.7 - v) / rs > v / rl) low = v; else high = v; }
        const m = /^Current: ([\d.]+) mA · Supply line: ([\d.]+) V · (.*)$/.exec(at('result').textContent), what = name(rs) + ' and ' + name(rl); assert(m, '19-4 result: ' + at('result').textContent);
        close(+m[2], low, 0.0051, '19-4 supply line with ' + what); close(+m[1], 1000 * low / rl, 0.0051 * 1000 * low / rl, '19-4 current with ' + what);
        const state = low < 1.35 ? 'held in reset' : low < 1.8 ? 'gets no reset' : 'can run'; assert(m[3].includes(state), '19-4 with ' + what + ': ' + m[3]); seen.add(state);
        assert.equal(m[3].includes('more than its 2 mA'), low / rl > 0.002, '19-4 limit of D1 with ' + what);
        const bar = /<rect\b[^>]*data-mark="rail"[^>]*>/.exec(at('rail').innerHTML)[0], ticks = [...at('rail').innerHTML.matchAll(/<text\b[^>]*\bx="([\d.]+)"[^>]*>([0-3])(?: V)?<\/text>/g)].map(t => [+t[1], +t[2]]);
        assert.equal(ticks.length, 4, '19-4: numbers of the scale'); const unit = (ticks[3][0] - ticks[0][0]) / 3;
        close(+/\bx="([\d.]+)"/.exec(bar)[1], ticks[0][0], 0.01, '19-4: the bar starts at 0 V'); close(+/\bwidth="([\d.]+)"/.exec(bar)[1] / unit, low, 0.005, '19-4: bar with ' + what);
        const drawn = at('circuit').innerHTML, words = [...drawn.matchAll(/<text\b[^>]*>([^<]*)<\/text>/g)].map(t => t[1]);
        for (const t of [name(rs), name(rl), 'Supply line: ' + m[2] + ' V', m[1] + ' mA']) assert(words.includes(t), '19-4: the circuit does not show ' + t + ' with ' + what);
        assert(drawn.includes('Rs = ' + name(rs) + '.') && drawn.includes('RL = ' + name(rl) + ' ') && drawn.includes('gets ' + m[2] + ' V'), '19-4: the title of the circuit with ' + what);
    }));
    assert.equal(seen.size, 3, '19-4: the sliders do not reach all three states');
}
// 25-17. While the switch conducts, the diode must block. So the dotted end of the primary sits at the plus of the supply, and the diode starts at the end of the secondary without a dot.
{
    const spec = render('lessons/module-25/lesson-17.html', undefined, true).figures.get('circuit-picture').spec, part = name => spec.parts.find(p => p.label === name);
    const texts = spec.texts || [], dots = texts.filter(t => t.text === '●'), sign = s => texts.find(t => t.text === s), up = (name, dot) => dot.y < part(name).y;
    assert.equal(dots.length, 2, '25-17: two winding dots'); const [first, second] = ['Lp', 'Ls'].map(n => [...dots].sort((a, b) => Math.hypot(a.x - part(n).x, a.y - part(n).y) - Math.hypot(b.x - part(n).x, b.y - part(n).y))[0]);
    assert(up('Lp', first) && !up('Ls', second), '25-17: the dots stand at opposite ends, the one of the primary at the plus of Vin');
    assert(!part('D').mirror && !part('D').rotate && part('Ls').x < part('D').x && part('D').x < part('Load').x && part('D').y < part('Load').y, '25-17: D points from the secondary to the top of the load');
    assert(sign('+').y < part('Load').y && sign('−').y > part('Load').y, '25-17: the top of the load is positive');
}
// 27-22. The highest transfer within 700 A at 131.1 kV and 60 MVAr, in whole megawatts.
{
    const amps = mw => Math.hypot(mw, 60) * 1e3 / (Math.sqrt(3) * 131.1), most = Array.from({ length: 101 }, (_, i) => 120 + i).filter(mw => amps(mw) <= 700).at(-1), html = read('module-27/lesson-22.html');
    assert(html.includes('<p>' + most + ' MW. The lower rating decides.'), '27-22: the highest transfer is ' + most + ' MW'); assert(!/will 170 MW clear both ratings/.test(html), '27-22: the question names the value for the slider');
}
// 27-22 to 27-24. The slider and its graph stand open. Only the answer is folded.
for (const n of ['22', '23', '24']) {
    const html = read('module-27/lesson-' + n + '.html').replace(/<details\b[\s\S]*?<\/details>/g, ' ');
    for (const id of ['x', 'x-val', 'answer', 'graph']) assert(html.includes('id="predict-' + n + '-' + id + '"'), '27-' + n + ': predict-' + n + '-' + id + ' is hidden in a disclosure');
    assert(read('module-27/lesson-' + n + '.html').includes('<details class="qa" id="predict-' + n + '">'), '27-' + n + ': the answer is folded');
}
// 29-2. The arrows of the return current. Every plane, every distance and every share is found again from the names of the layers.
{
    const page = render('lessons/module-29/lesson-02.html'), at = id => page.document.getElementById(id), planes = new Set();
    for (const [key, names] of Object.entries({ '4-default': 'SGPS', '4-hartley': 'SGGS', '4-bad': 'SSGP', '6-good': 'SGSSGS', '6-power': 'SGSPGS', '8-good': 'SGSGPSGS' })) for (const thick of [8, 16, 24]) for (const pre of [3, 10, 20]) {
        at('st-pick').value = key; change(page, 'st-thick', thick); change(page, 'st-pre', pre); change(page, 'st-pick', key, 'change');
        const what = '29-2 ' + key + ', ' + thick / 10 + ' mm, ' + pre / 100 + ' mm', n = names.length, svg = at('st-picture').innerHTML;
        // Heights of the copper from the top of the board, in mm: thin sheets outside, the rest in the middle.
        const middle = n / 2 - 1, core = Math.max(pre / 100, thick / 10 - 0.035 * n - (n - 2) * pre / 100), sheet = i => i === middle ? core : pre / 100;
        const distance = (i, j) => { let mm = 0; for (let k = Math.min(i, j); k < Math.max(i, j); k++) mm += sheet(k); return mm; };
        const said = [...svg.matchAll(/Return of layer (\d): ([^.]*)\./g)], signals = [...names].flatMap((c, i) => c === 'S' ? [i] : []); assert.deepEqual(said.map(m => m[1] - 1), signals, what);
        for (const [, layer, list] of said) {
            const i = layer - 1, above = names.slice(0, i).split('').findLastIndex(c => c !== 'S'), below = [...names].findIndex((c, k) => k > i && c !== 'S'), ends = [above, below].filter(k => k >= 0);
            const shares = [...list.matchAll(/(\d+)% in layer (\d)/g)].map(m => [m[2] - 1, +m[1]]); assert.deepEqual(shares.map(s => s[0]).sort(), [...ends].sort(), what + ': planes of layer ' + layer);
            for (const [k, percent] of shares) { const other = ends.find(e => e !== k), want = other === undefined ? 100 : 100 * distance(i, other) / (distance(i, k) + distance(i, other)); close(percent, want, 0.501, what + ': layer ' + layer + ' to ' + (k + 1)); planes.add(names[k]); }
        }
        const arrows = [...svg.matchAll(/data-mark="return"/g)].length; assert.equal(arrows, said.reduce((s, m) => s + m[2].split(',').length, 0), what + ': one arrow for each share');
        const printed = [...svg.matchAll(/>([\d.]+) mm<\/text>/g)].map(m => +m[1]); assert.equal(printed.length, n, what + ': distances and total');
        close(printed.at(-1), names.length * 0.035 + distance(0, n - 1), 0.0051, what + ': printed thickness');
        const bad = signals.filter(i => ![i - 1, i + 1].some(k => names[k] === 'G' && distance(i, k) <= 1.5 * pre / 100 + 1e-9)).map(i => i + 1); assert.equal(at('st-rule').textContent, bad.length ? 'FAIL: layer' + (bad.length > 1 ? 's ' : ' ') + bad.join(' and ') : 'PASS: every signal layer has ground ' + (pre / 100).toFixed(2) + ' mm away', what);
        // The box names the ground layer that is nearest to the power plane, and the capacitance belongs to this distance.
        const power = names.indexOf('P'), cap = at('st-cap').textContent.replace(/\u00a0/g, ' '), near = /^([\d.]+) (nF|pF) over 100 mm × 100 mm, ([\d.]+) mm to layer (\d)$/.exec(cap);
        if (power < 0) assert.equal(cap, 'no power plane in this stackup');
        else {
            assert(near, what + ': ' + cap); const mm = distance(power, near[4] - 1); assert.equal(names[near[4] - 1], 'G', what);
            assert([...names].every((c, k) => c !== 'G' || distance(power, k) >= mm - 1e-9), what + ': another ground layer is nearer'); close(near[3], mm, 0.0051, what); close(near[1] * (near[2] === 'nF' ? 1 : 1e-3), 8.854e-3 * 4.3 * 10 / mm, 0.006 * 8.854e-3 * 43 / mm, what + ': capacitance');
        }
        // The note says once what a large distance does, and it names the condition for every change of the plane.
        const note = at('st-note').textContent, count = t => note.split(t).length - 1;
        assert(!/arrives there/.test(note), what + ': ' + note); assert.equal(count('The field fills'), Number(/ is [\d.]+ mm from its plane/.test(note)), what + ': ' + note); assert.equal(count('from a layer next to a ground plane'), count('in the power plane'), what + ': ' + note);
    }
    assert.equal(planes.size, 2, '29-2: ground and power planes both carry return current');
    // The question names the 8 layers, so that nobody has to open the list first.
    assert(read('module-29/lesson-02.html').includes('The 8 layer stackup in the list is ' + [...'SGSGPSGS'].map(c => ({ S: 'signal', G: 'ground', P: 'power' })[c]).join(', ') + '. Which planes carry'), '29-2: the order of the 8 layers');
    // Inductance of a trace over a plane from its impedance in air (Hammerstad and Jensen). It grows more slowly than the height, and 50 Ω means the same inductance at every height.
    const inductance = (w, h) => { const u = w / h, f = 6 + (2 * Math.PI - 6) * Math.exp(-((30.666 / u) ** 0.7528)); return 60 * Math.log(f / u + Math.sqrt(1 + 4 / (u * u))) / 299.792458; };
    close(inductance(0.2, 0.71) / inductance(0.2, 0.1), 2.26, 0.01, '29-2: inductance at 0.71 mm'); close(inductance(1.4, 0.7), inductance(0.2, 0.1), 1e-9, '29-3: two traces of 50 Ω'); assert(inductance(0.2, 0.1) / inductance(0.2, 0.2) > 0.6 && inductance(20, 0.1) / inductance(20, 0.2) < 0.52, '29-1: a narrow and a wide trace');
    // 29-1, the split plane. Its loop of 45 mm by 20 mm has 57 nH. The same 45 mm over a solid plane have 12.1 nH with copper of 0.035 mm (their correction for the thickness) and 13.5 nH with the 0.30 nH per mm that the lesson uses for 50 Ω. The answer says about 13 nH, which lies between the two.
    const thick = (w, h, t) => inductance(w + t / Math.PI * Math.log(1 + 4 * Math.E * Math.tanh(Math.sqrt(6.517 * w / h)) ** 2 * h / t), h), split = 4e-7 * Math.PI * 45e-3 * 20e-3 / 20e-3 * 1e9, solid = 45 * thick(0.2, 0.1, 0.035);
    close(thick(0.2, 0.1, 0.035), 0.269, 0.002, '29-1: nH per mm'); close(solid, 12.1, 0.05, '29-1: 45 mm over a solid plane'); assert.deepEqual([split, 45 * 20 / (45 * 0.1)].map(Math.round), [57, 200], '29-1: split and solid plane');
    { const s = read('module-29/lesson-01.html'); for (const t of ['= 57 nH.', 'so its area is 200x smaller. Its inductance falls less, to about ']) assert(s.includes(t), '29-1 lost: ' + t); const said = /falls less, to about ([\d.]+) nH for a trace of 0\.2 mm\./.exec(s); assert(said && +said[1] >= solid && +said[1] <= 45 * 0.30, '29-1: the inductance over the solid plane lies between 12.1 and 13.5 nH'); assert(!s.includes('and the bounce with it'), '29-1: the bounce does not follow the area'); }
    for (const n of ['01', '02', '03']) assert(!/loop inductance (?:goes as h|and (?:the )?radiated field (?:are|with it))/i.test(read('module-29/lesson-' + n + '.html')), '29-' + +n + ': the inductance does not grow as fast as the area');
}
// The inductance of a 50 Ω line is 50 Ω times its delay. A trace on the surface of FR-4 has 0.30 nH per mm. 0.33 (8.3 nH per inch) belongs to a line inside the board. Both include the return in the plane.
{
    const perMm = eff => 50 * Math.sqrt(eff) / 299.792458, clean = s => s.replace(/&nbsp;|\u00a0/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&times;/g, '×').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
    for (const er of [4, 4.3, 4.5]) {   // Hammerstad: the width for 50 Ω, then the effective permittivity
        const eff = u => (er + 1) / 2 + (er - 1) / 2 / Math.sqrt(1 + 12 / u), ohms = u => 376.73 / Math.sqrt(eff(u)) / (u + 1.393 + 0.667 * Math.log(u + 1.444)); let lo = 1, hi = 5; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (ohms(m) > 50) lo = m; else hi = m; }
        close(lo, 2, 0.12, 'width of a 50 Ω microstrip in heights'); close(perMm(eff(lo)), 0.30, 0.01, 'nH per mm of a 50 Ω microstrip at εr ' + er);
    }
    close(perMm(4), 0.334, 0.001, 'nH per mm inside FR-4'); close(8.3 / 25.4, perMm(4), 0.01, '8.3 nH per inch belongs to a line inside FR-4'); close(50 * 6.0e-3, 0.30, 1e-9, '29-3: impedance times delay');
    // Every value per length in the course. What lies near 0.33 must say in the same breath that the line runs inside the board.
    const wrong = html => [...clean(html).matchAll(/(\d+(?:\.\d+)?) ?nH ?(?:\/|per|for (?:a|each|every)) ?(mm|millimeter|inch|in\b)(.{0,50})/g)].filter(m => { const v = m[1] / (/^in/.test(m[2]) ? 25.4 : 1); return v > 0.315 && v < 0.37 && !/^[^,.]*inside FR4|^\W*\(0\.33 nH\/mm\) inside FR4/.test(m[3]); }).map(m => m[0]);
    for (const f of fs.readdirSync(path.join(ROOT, 'lessons'), { recursive: true }).map(String).filter(f => f.endsWith('.html'))) assert.deepEqual(wrong(read(f)), [], f + ': 0.33 nH per mm is not a microstrip');
    assert.deepEqual(wrong(fs.readFileSync(path.join(ROOT, 'assets/study.js'), 'utf8')), [], 'study.js: 0.33 nH per mm is not a microstrip');
    for (const bad of ['about 0.33&nbsp;nH/mm for a microstrip', '8.3 nH per inch for a 50 Ω trace', '<strong>8.3 nH/inch</strong> (0.33 nH/mm)</td>']) assert(wrong(bad).length, 'not refused: ' + bad);
    const holds = (f, ...parts) => { const t = clean(read(f)); for (const p of parts) assert(t.includes(p), f + ' does not say: ' + p); };
    holds('module-29/lesson-01.html', 'about 0.30 nH/mm for 50 Ω microstrip, so 15 nH over 50 mm.');
    holds('module-29/lesson-03.html', '8.3 nH/inch (0.33 nH/mm) inside FR4, 7.6 nH/inch (0.30 nH/mm) for a microstrip', '3.3 pF/inch (0.13 pF/mm) inside FR4, 3.1 pF/inch (0.12 pF/mm) for a microstrip', '50 Ω × 6.0 ps/mm = 0.30 nH/mm.');
    close(perMm(3.27) * 25.4, 7.6, 0.07, '29-3: microstrip per inch'); close(perMm(3.27) / 2.5 * 25.4, 3.1, 0.05, '29-3: capacitance of a microstrip per inch');
    holds('module-22/lesson-02.html', '(0.30 nH per mm)', '50 Ω × √3.3 / c = 0.30 nH per mm');
    // The lab of 29-1, without a slot: the line over a solid plane.
    { const page = render('lessons/module-29/lesson-01.html'); for (const mm of [5, 50, 200]) { change(page, 'rc-len', mm); const said = /line: ([\d.]+) nH/.exec(text(page, 'rc-l')); assert(said, '29-1 lab: ' + text(page, 'rc-l')); close(+said[1], 0.30 * mm, 0.006 * mm, '29-1 lab at ' + mm + ' mm'); } }
    // The lab of 29-6. The trace counts once, because its return in the plane is part of the 0.30 nH per mm.
    { const page = render('lessons/module-29/lesson-06.html'), via = mm => 5.08 * mm / 25.4 * (Math.log(4 * mm / 0.3) + 1);
      // Each name in the menu says what the lab calculates with. The length of the vias comes from the slider, so no name may set it.
      const names = Object.fromEntries([...read('module-29/lesson-06.html').matchAll(/<option value="(ideal|good|ok|bad)"[^>]*>([^<]*)</g)].map(m => [m[1], m[2]]));
      assert.deepEqual(names, { ideal: 'Via-in-pad, both vias', good: 'Vias at the pads, short traces', ok: '2 mm of trace, own vias', bad: '6 mm of trace, shared ground via' }); 
      // The voltage along the loop of one capacitor, for a current of 1 from each. Its power via carries 1, and a ground via carries the sum of all that use it.
      const count = currents => 1 + currents.reduce((a, b) => a + b, 0), own = count([1]), shared = count([1, 1]); assert.equal(shared / own, 1.5); assert.equal(count([1, 0]), own, '29-6: a quiet neighbor costs nothing');
      holds('module-29/lesson-06.html', 'Two equal capacitors that work at the same moment send twice the current through it, so each of them sees ' + (own - 1) + ' + ' + (shared - 1) + ' = ' + shared + ' vias instead of ' + own + '.', 'If the other capacitor is quiet, the shared via is no worse than one of its own.');
      // What the lab leaves out: the pair formula of 22-2 for the same two vias.
      close(0.4 * 1.6 * Math.log(2 * 1 / 0.3), 1.2, 0.05, '29-6: pair of vias, as in 22-2'); close(2 * via(1.6), 2.6, 0.05, '29-6: the same pair in the lab'); holds('module-22/lesson-02.html', '0.3 mm vias 1 mm apart and 1.6 mm long: about 1.2 nH');
      holds('module-29/lesson-06.html', 'The lab and exercise 1 leave out the coupling between the vias.', 'For two vias 1 mm apart in a 1.6 mm board, Lesson 22-2 calculates about 1.2 nH. The lab counts 2.6 nH for them.');
      for (const [place, mm, vias] of [['ideal', 0, own], ['good', 0.6, own], ['ok', 2, own], ['bad', 6, shared]]) for (const h of [4, 16, 24]) {
          change(page, 'dc-h', h); change(page, 'dc-place', place, 'change'); const total = 0.6 + 0.30 * mm + vias * via(h / 10), what = '29-6 lab, ' + place + ' at ' + h / 10 + ' mm', where = /trace (\d+)%/.exec(text(page, 'dc-where'));
          close(parseFloat(text(page, 'dc-l')), total, 0.006 * total, what); close(+where[1], 100 * 0.30 * mm / total, 0.51, what + ', share of the trace');
      }
      // Its advice at every setting: placement for a long trace or a shared via, then the vias, and the package only where it is the largest part.
      const seen = {}; for (const [place, mm, vias] of [['ideal', 0, own], ['good', 0.6, own], ['ok', 2, own], ['bad', 6, shared]]) for (const esl of ['0.3', '0.45', '0.6', '0.9']) for (let h = 4; h <= 24; h++) {
          change(page, 'dc-pkg', esl, 'change'); change(page, 'dc-place', place, 'change'); change(page, 'dc-h', h); const v = via(h / 10), all = +esl + 0.30 * mm + vias * v, note = text(page, 'dc-note'), what = '29-6 advice, ' + place + ', ' + esl + ' nH, ' + h / 10 + ' mm: ' + note;
          const pads = /The trace is (\d+)% of the loop(, and the ground via is shared)?\. With its own vias at its pads, this capacitor would have a loop of ([\d.]+) nH instead of ([\d.]+) nH\./.exec(note), kind = pads ? 'place' : /The vias dominate at/.test(note) ? 'vias' : /Package ESL dominates/.test(note) ? 'package' : ''; seen[kind] = (seen[kind] || 0) + 1; assert(kind, what);
          if (place === 'bad') assert(pads && pads[2], what); if (pads) { assert(mm >= 2 && !pads[2] === (place !== 'bad'), what); close(+pads[1], 30 * mm / all, 0.51, what); close(+pads[3], +esl + 0.18 + own * v, 0.006 * all, what); close(+pads[4], all, 0.006 * all, what); assert(+pads[3] < 0.9 * pads[4], what); }
          if (kind === 'vias') assert(vias * v >= +esl - 1e-9 && vias * v > 0.30 * mm, what); if (kind === 'package') assert(mm < 2 && +esl > vias * v && +esl > 0.30 * mm, what);
      }
      assert.equal(Object.keys(seen).length, 3, '29-6: each advice appears'); assert.equal(seen.place + seen.vias + seen.package, 336);
      const f = nH => 1 / (2 * Math.PI * Math.sqrt(nH * 1e-9 * 100e-9)) / 1e6, one = 1.29, sum = 0.45 + 7 * 0.30 + shared * one, less = 0.45 + 3 * 0.30 + own * one; close(via(1.6), one, 0.011, '29-6 ex1, one via');
      close(sum, 6.42, 1e-9, '29-6 ex1'); close(f(sum), 6.3, 0.05, '29-6 ex1'); close(2 * Math.PI * 0.1 * sum, 4.0, 0.05, '29-6 ex1'); assert.deepEqual([0.45, 2.1, shared * one].map(x => Math.round(100 * x / sum)), [7, 33, 60]); close(less, 3.93, 1e-9, '29-6 ex1'); close(f(less), 8.0, 0.05, '29-6 ex1'); close(1 - less / sum, 0.39, 0.005, '29-6 ex1');
      holds('module-29/lesson-06.html', '7 x 0.30 = 2.1 nH', 'That makes 1 + 2 = 3 vias instead of 2, and 3 x 1.29 = 3.87 nH.', '0.45 + 2.1 + 3.87 = 6.42 nH. Breakdown: package 7%, trace 33%, vias 60%.', '= 6.3 MHz. Above 6.3 MHz', '6.42e-9 = 4.0 ohm', '3 x 0.30 = 0.9 nH', '2 x 1.29 = 2.58 nH', '0.45 + 0.9 + 2.58 = 3.93 nH. That is about 39% less, and the resonance moves to 8.0 MHz.', 'shared with an equal capacitor. Both work at the same moment.', 'so for each of them it counts double', 'so count each millimeter once'); assert(!/out[- ]and[- ]back/.test(read('module-29/lesson-06.html')), '29-6 counts the return twice'); }
}
console.log('PASS - loop compensation, CMRR, bias current, knee frequency, SRF, jitter, LM358 figures and corrected sources.');

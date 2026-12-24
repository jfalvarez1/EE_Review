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
const text = (lesson, id) => lesson.document.getElementById(id).textContent;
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
const ib = /JFET-input op-amp has IB = 50pA at 25°C[\s\S]*?answer: ([\d.]+)[\s\S]*?unit: "nA"/.exec(bias);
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
const rows = [...emc.matchAll(/\(([\d.]+)(?: ([pnμ])F)?-([\d.]+) ([pnμ])F\):<\/span><span class="kv-value">SRF ([\d.]+)-([\d.]+) MHz/g)];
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
    ['module-22/lesson-06.html', /3dB per Octave/, 'a loop rises 12 dB per octave and a cable 6 dB'],
    ['module-05/lesson-24.html', /60V\/µs/, '40 V in 5 ns is 8000 V/µs'],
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
const wilson = /A Wilson current mirror operates at Iref = 100µA with β = 150 and VA = 100V[\s\S]*?expected: ([\d.]+)/.exec(mirrors);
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
        const volts = /([\d.]+) ?V(?![A-Z(])/.exec(cell);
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
assert.match(read('module-14/lesson-06.html'), /<td class="mono">L2<\/td>.*between ground and <span class="mono">sec_a/, '14-06 secondary polarity');
assert.doesNotMatch(read('module-14/lesson-12.html'), /pulls the gate of M1 up to V_RAIL/, '14-12 gate supply');
// A high-side N-channel FET with a low gate is a follower. It is not hard off.
for (const f of ['module-06/lesson-26.html', 'module-19/lesson-11.html']) assert.doesNotMatch(read(f), /hard off|Hard off/, f + ': high-side N-channel');
// 02-03: with equal capacitors a unity-gain Sallen-Key lowpass cannot pass Q = 0.5.
assert.doesNotMatch(read('module-02/lesson-03.html'), /Butterworth lowpass at fc = 1kHz with C1 = C2/, '02-03 exercise');

// 01-04 and 01-07. LM358 figures from TI's datasheets: SLOS068AB (October 2024), section 5.7, for the
// LM358; SNOSBT3J (March 2022) for the older LM358-N. Neither guarantees a CMRR or PSRR better than 65 dB,
// and only the LM358A has a maximum drift (20 µV/°C).
const slew = read('module-01/lesson-04.html');
const row358 = /<td>LM358<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>\s*<td class="mono">([^<]*)<\/td>/.exec(slew);
assert(row358, '01-04: no LM358 row');
assert.deepEqual(row358.slice(1), ['0.3 V/µs', '0.7 MHz', '0.35 mA'], '01-04: LM358 slew rate, bandwidth and current per amplifier');
assert(/LM358 \(0\.35 mA per amplifier\)/.test(slew) && !/0\.5mA/.test(slew), '01-04: selection guide current');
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
        assert.doesNotMatch(read(file), /< 0\.5V|1-10A typical|10-1000nC|Schottky preferred/, '07-07 figures without a source');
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
        assert.doesNotMatch(read(file), /40µA for IIL|>4 loads|24mA\+/, '19-07 figures without a source');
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
        assert.match(shown(page, 'pwm-results'), /Max frequency at 18-bit Not possible with a 16-bit counter Max bits at 100\.000 ?Hz 16\.0 bits/, '09-13 beyond the counter');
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
        holds('module-09/lesson-14.html', 'Periods to average, or gate time in ms (how long direct counting runs):');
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
        assert.match(shown(page, 'dr-results'), /Junction temperature \(0°C\) is within limits/, '11-14 zero degrees is a temperature');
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
        close(number(text(page, 'cs-pbjt')), (20 - 1.024) * 10, 0.01, '05-38 a shorted load heats the transistor most');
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
        asks('module-12/lesson-04.html', 'P4-1', '705ns = 597ns');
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
        asks('module-02/lesson-14.html', 'M3L14-3', 'The compliance voltage is the largest voltage that the transmitter can put across the loop. 20mA through 500Ω needs 10V, so the compliance voltage here is about 10V.');
        assert(!question('module-02/lesson-14.html', 'M3L14-3').includes('~20V'));
        asks('module-10/lesson-10.html', 'M4L10-2', '50mVpp', 'linear regulator', 'The table on this page expects less than 10mVpp.');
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
        close(200 / beta(0.1), 6, 0.35, '05-25 loss at 100 nA'); holds(file, 'about 6× at 100 nA in this model', 'At 1 µA it keeps about a third of its peak β.', 'stay flat down to 1 µA');
        const src = read(file); assert.equal(src.split('Math.pow(0.008 / icMa, 0.38)').length, 3, '05-25: curve and calculator must share one model'); assert(!src.includes('0.1 / icMa)'), '05-25 still has the old curve');
        const slider = /id="lc-ic" min="([\d.]+)" max="100" step="([\d.]+)" value="1"/.exec(src); close((1 - slider[1]) / slider[2] % 1, 0, 1e-6, '05-25 slider reaches its start value');
    }

    // 11-05. An RMS noise needs an RMS signal.
    {
        const page = render('lessons/module-11/lesson-05.html'), noise = 10e-9 * Math.sqrt(10e3 * Math.PI / 2), out = 'nb-results';
        assert.match(shown(page, out), /Signal \(RMS\)/); assert.match(read('module-11/lesson-05.html'), /<label>Signal \(RMS\): <input/); assert(!/Signal [Aa]mplitude/.test(read('module-11/lesson-05.html')), '11-05 calls an RMS value an amplitude');
        const snr = /SNR (-?[\d.]+) dB/.exec(shown(page, out)); close(+snr[1], 20 * Math.log10(10e-3 / noise), 0.06, '11-05 SNR');
    }

    // Class A, converters, watchdogs, clocks: rows that disagreed with the data sheet of the part they name.
    {
        const row = (file, part) => { const m = new RegExp('<td>' + part + '</td>([\\s\\S]*?)</tr>').exec(read(file)); assert(m, file + ' has no row ' + part); return m[1].replace(/<[^>]+>/g, '|').replace(/\s+/g, ' ').split('|').map(s => s.trim()).filter(Boolean); };
        const rows = (file, table) => { for (const [part, ...cells] of table) assert.deepEqual(row(file, part).slice(0, cells.length), cells, file + ' ' + part); };
        const gone = (file, ...parts) => { for (const p of parts) assert(!read(file).includes(p), file + ' still names ' + p); };
        holds('module-16/lesson-08.html', '25% max efficiency with a directly connected load, 50% with a transformer');
        rows('module-16/lesson-09.html', [['ES9038Q2M', '32-bit', '-120 dB', 'Current, 3.9 mA peak to peak per pin'], ['AK4490', '32-bit', '-112 dB', 'Voltage, 2.0 Vrms between two pins'], ['WM8741', '24-bit', '-100 dB (THD)', 'Voltage, 2.0 Vrms between two pins']]);
        close(0.906 * 3.3 / 774 * 1e3, 3.9, 0.05, '16-09 ES9038Q2M current'); close(2 * 2.8 / (2 * Math.SQRT2), 2, 0.05, '16-09 AK4490 output');
        gone('module-17/lesson-14.html', 'ADC3244', 'AK5397 (24-bit)');
        rows('module-09/lesson-12.html', [['MAX6369', '1 ms to 60 s', 'No', '2.5-5.5V'], ['ADM6316', '6.3 ms, 102 ms, 1.6 s or 25.6 s', 'No'], ['TPS3813', '0.25 s, 2.5 s or set by a capacitor', 'Yes'], ['STWD100', '3.4 ms, 6.3 ms, 102 ms or 1.6 s', 'No']]);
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
            const volts = [...page('07/lesson-12').matchAll(/<td>([A-Z0-9-]+)<\/td>\s*<td>\d+V<\/td>\s*<td>\d+A<\/td>\s*<td>([\d.]+)V<\/td>/g)].map(m => [m[1], +m[2]]).sort((a, b) => a[1] - b[1]);
            assert.equal(volts.length, 5, '07-12 has five parts'); assert.equal(volts[0][0], 'IRGP4066D', '07-12 lowest voltage'); assert.deepEqual(volts.slice(3).map(v => v[0]), ['SKM400GB125D', 'CM600DU-24NFH'], '07-12 highest voltages'); assert(volts.some(v => v[0] === 'IKW40N120H3' && v[1] === 2.05));
        }
        // 06-25 sel5: the cold value, 10 + 1.5, 10 × 1.5 and 10 ÷ 1.5.
        assert(new RegExp("id: 'sel5'[\\s\\S]*?options: \\[\\s*" + [10, 10 + 1.5, 10 * 1.5, +(10 / 1.5).toFixed(1)].map(v => "'" + v + "mΩ'").join(',\\s*') + "\\s*\\],\\s*correct: 2,").test(page('06/lesson-25')), '06-25 sel5 options');
        keeps('10/lesson-11', "question: 'Which reference designator prefix do most schematics use for integrated circuits?'");
        keeps('02/lesson-06', '<p>The output of a log amplifier shifts with temperature. For two matched transistors, <a href="#module-8/lesson-4">Lesson 8-4</a> finds 59.2 mV per decade at 25 °C and 71.1 mV at 85 °C.');
        for (const [celsius, want] of [[25, 59.2], [85, 71.1]]) assert(Math.abs(1.380649e-23 * (celsius + 273.15) / 1.602177e-19 * Math.LN10 * 1e3 - want) < 0.05, '02-06 millivolts per decade at ' + celsius);
        keeps('07/lesson-10', 'calculates a cascode. The input capacitance falls from 742 pF to 18 pF, and the output resistance rises from 80 kΩ to 11.5 MΩ. The price is about 300 mV of output swing.'); keeps('05/lesson-10', '300 mV of output swing');
        keeps('02/lesson-05', '<p><a href="#module-8/lesson-7">Lesson 8-7</a> adds a second diode that keeps the op-amp out of deep saturation between peaks. It also checks whether the charging current can follow the signal.</p>');
        keeps('02/lesson-12', "{ text: 'The lock time', correct: false }", "{ text: 'The power consumption', correct: false }", "{ text: 'The output frequency range', correct: false }");
        keeps('02/lesson-08', 'compares two errors of the hold mode. With a hold capacitor of 100 pF, a charge of 0.1 pC from the switch makes a step of 1 mV. A leakage of 10 pA loses only 2 µV in 20 µs.'); assert(Math.abs(0.1e-12 / 100e-12 * 1e3 - 1) < 1e-9 && Math.abs(10e-12 * 20e-6 / 100e-12 * 1e6 - 2) < 1e-9, '02-08 step and droop');
        keeps('06/lesson-21', '<p>The figure below uses a round 0.5 %/°C, which is 0.005 per °C. Then Rds at 125°C is 1.5 × Rds(25°C). With 0.011 per °C it is 2.1 × Rds(25°C).</p>'); assert(Math.abs(1 + 0.005 * 100 - 1.5) < 1e-9 && Math.abs(1 + 0.011 * 100 - 2.1) < 1e-9, '06-21 hot resistance');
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
        assert(/have the highest Vce\(sat\)\. Fast switching does not always cost that much\. The IKW40N120H3 is also a high-speed type, at 2\.05V\./.test(read('module-07/lesson-12.html')) && read('module-07/lesson-12.html').includes('about 2V in many types, 3V to 5V in some fast ones'), '07-12 speed and saturation voltage');
        assert(read('module-05/lesson-25.html').includes('From 1 µA to 50 mA this curve follows measured values of a 2N3906, which loses gain early. Outside that range it only extends the fit.') && read('module-05/lesson-25.html').includes('Some parts lose gain below 1 mA, others stay flat down to 1 µA'), '05-25 range of the measured curve');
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
        rows('module-07/lesson-12.html', [['IRGP4066D', '600V', '75A', '1.7V'], ['FGH60N60SMD', '600V', '60A', '1.9V'], ['IKW40N120H3', '1200V', '40A', '2.05V'], ['SKM400GB125D', '1200V', '300A', '3.3V'], ['CM600DU-24NFH', '1200V', '600A', '5.0V']]);
        gone('module-07/lesson-12.html', 'Max freq', 'Traction');
        const igbt = render('lessons/module-07/lesson-12.html');
        assert.match(shown(igbt, 'igbt-results'), /Frequency where switching loss equals conduction loss 6\.875 ?kHz/); near(2.2 * 50 * 0.5 / 8e-3, 6875, '07-12 equal losses');
        const size = render('lessons/module-11/lesson-06.html'); set(size, { 'sz-pkg1': '0603', 'sz-pkg2': '0603' }); size.context.calculateSizeTrade(); assert(!/Going/.test(shown(size, 'sz-results')), '11-06: the same size is neither larger nor smaller');
    }

    // More rows checked against the data sheet or document they rest on, and claims that had no source.
    {
        const has = (file, ...parts) => { const t = read(file).replace(/\r\n/g, '\n'); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        const gone = (file, ...parts) => { const t = read(file); for (const p of parts) assert(!t.includes(p), file + ' still says: ' + p); };
        const cells = (file, first) => { const m = [...read(file).matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, '').trim())).find(r => r[0] === first); assert(m, file + ' has no row ' + first); return m.slice(1); };

        // 05-38. The first case needs 20 V and 400 mA. The bias multiplier spans two junctions. A pair adds its noise.
        const cases = 'module-05/lesson-38.html';
        holds(cases, 'The BFR92A reaches 5 GHz but stops at 15 V and 25 mA.', 'The 2N5109 reaches 1.2 GHz and stops at 20 V and 400 mA, which leaves no margin here.', 'Check the voltage and current limits too.', 'amplifier noise below 1.5nV');
        assert.match(cells(cases, 'Bias (VBE multiplier)')[0], /2 &times; 0\.65 V = 1\.3 V/); assert.equal(cells(cases, 'Bias (VBE multiplier)')[1], 'R1/R2 = 1, then trim for the idle current'); close(0.65 * (1 + 1), 1.3, 1e-9, '05-38 bias');
        has(cases, 'Two transistors add their noise: 0.85 &times; &radic;2 = 1.2nV/&radic;Hz', '600&Omega; microphone: 3.2nV/&radic;Hz', 'SSM2212 matched pair', '0.85nV/&radic;Hz per transistor @ 1mA', 'LM4140A, 1.024 V. Its initial error is up to 0.1%, so trim the output current. TI does not recommend this part for new designs', '<td>3ppm/&deg;C</td>', 'A 0.1% part would use up the whole limit', 'with about 0.9 V across the Darlington', '</sub>, load shorted</div>');
        close(0.85 * Math.SQRT2, 1.2, 0.005, '05-38 pair noise'); assert(1.2 < 1.5); close(Math.sqrt(4 * 1.38e-23 * 300 * 600) * 1e9, 3.2, 0.06, '05-38 source noise');

        // 19-01. Output and input limits of one interface belong to one supply voltage.
        const levels = 'module-19/lesson-01.html', [vdd, voh, vih, vil, vol] = cells(levels, '1.8V LVCMOS (JESD8-7)').map(number);
        close(voh, vdd - 0.45, 1e-9, '19-01 VOH'); close(vih, 0.65 * vdd, 1e-9, '19-01 VIH'); close(vil, 0.35 * vdd, 1e-9, '19-01 VIL'); close(vol, 0.45, 1e-9, '19-01 VOL');
        holds(levels, 'The high margin is ' + voh.toFixed(2) + ' − ' + vih.toFixed(2) + ' = ' + (voh - vih).toFixed(2) + ' V. The low margin is ' + vil.toFixed(2) + ' − ' + vol.toFixed(2) + ' = ' + (vil - vol).toFixed(2) + ' V.'); has(levels, '"≥ ' + voh.toFixed(2) + ' V"');

        // Parts that did not do what the table said.
        gone('module-02/lesson-10.html', 'ADM1184', 'with window detection', 'window comparator with hysteresis'); assert.equal(cells('module-02/lesson-10.html', 'MAX6381-MAX6390')[1], 'Reset IC. It detects only a supply that is too low');
        assert.equal(cells('module-02/lesson-10.html', 'LTC1042')[1], 'Dedicated window comparator. It checks the input at intervals, not all the time'); assert.equal(cells('module-02/lesson-10.html', 'ADM1185')[1], 'Watches four supplies and starts them in order');
        gone('module-02/lesson-14.html', 'MAX6816', 'LTC6244'); assert(!/\$\d/.test(read('module-02/lesson-14.html')), '02-14 prints prices without a date or a source'); has('module-02/lesson-14.html', 'LTC5507, for RF only (100 kHz to 1 GHz)', 'AD633, AD835, AD834 (500MHz)', 'two voltages set the center and the width', 'Discrete for audio. The capacitor sets the hold time'); gone('module-02/lesson-14.html', 'Simple and Specialized Options');
        assert.deepEqual(cells('module-10/lesson-05.html', 'Examples'), ['UNI-T UT33D+', 'UNI-T UT61E, Fluke 87V, Keysight U1282A', 'Keysight DM34461A']);
        assert.deepEqual(cells('module-10/lesson-05.html', 'Input Impedance, DC volts'), ['10MΩ', '10MΩ', '10MΩ. Up to the 10V range you can select >10GΩ']); assert.deepEqual(cells('module-10/lesson-05.html', 'Resolution'), ['3½ digits. The display counts up to 1,999', 'The display counts up to about 20,000 to 60,000', '6½ digits. The display counts past 1,000,000']); assert.equal(cells('module-10/lesson-05.html', 'DC Accuracy (of reading)')[2], '±0.004%');
        gone('module-02/lesson-05.html', 'VU Meter', 'soft-knee'); assert.equal(cells('module-02/lesson-05.html', 'Audio level meter (peak program meter)')[1], 'Rises in 4 to 10 ms, then takes more than 1.5 s to fall by 20 dB');
        assert.equal(cells('module-10/lesson-04.html', 'Portable/USB')[0], '17-88W, set by the supply voltage'); gone('module-10/lesson-04.html', 'medical (exempt)'); has('module-10/lesson-04.html', 'Military and space equipment, where the European lead ban (RoHS) does not apply');
        // Extra gate-to-drain capacitance raises the unwanted current Cgd × dV/dt.
        gone('module-06/lesson-14.html', 'Cgd snubber'); assert.match(cells('module-06/lesson-14.html', 'Miller turn-on').join(' '), /small capacitor from gate to source, negative off voltage/);
        gone('module-10/lesson-09.html', '25nH', 'DC - 500MHz', 'DC - 1GHz', 'DC - 100MHz', 'Frequency Range'); has('module-10/lesson-09.html', 'about 2 to 5 pF');
        gone('module-06/lesson-21.html', '0.4-0.5%/°C', 'INA180, INA293'); assert.deepEqual(cells('module-06/lesson-21.html', 'High-Side Sense Amp').slice(0, 2), ['INA180 (common-mode voltage to 26V), INA293 (to 110V)', 'Measure one current direction. The INA181 measures both']);
        holds('module-06/lesson-21.html', 'about 0.6 %/°C for a 30 V MOSFET, 0.7 %/°C for a 100 V MOSFET and 1.1 %/°C for a 600 V MOSFET', 'Rds at 125°C is 1.5 × Rds(25°C). With 0.011 per °C it is 2.1 × Rds(25°C).'); close(1 + 0.011 * 100, 2.1, 1e-9, '06-21'); close(1 + 0.005 * 100, 1.5, 1e-9, '06-21');
        gone('module-05/lesson-17.html', '10kHz for BJTs', 'fc < 100Hz'); holds('module-05/lesson-17.html', 'fc about 200Hz to 2kHz at 1mA, lower at small currents', 'fc about 25Hz for the low-noise SSM2212'); close(10 * ((1.6 / 0.85) ** 2 - 1), 25, 0.5, '05-17 corner of the voltage noise');
        gone('module-06/lesson-22.html', 'Avoid parallel GaN', 'Typical Rds(on)', 'Typical device parameters'); has('module-06/lesson-22.html', 'Each device needs the same small loop inductance', 'Example Rds(on)', 'Switching Energy (example)', 'The switching energy does not follow the voltage or the current that you enter.', 'Example values, not from one named part');
        // 06-25 sel5. The reading of the curve is in the question, so exactly one option follows from it.
        assert.match(question('module-06/lesson-25.html', 'sel5'), /10mΩ at Tj=25°C[^']*curve reads 1\.5 at Tj=100°C/); has('module-06/lesson-25.html', '10mΩ × 1.5 = 15mΩ'); gone('module-06/lesson-25.html', '0.4-0.5%/°C');
        gone('module-10/lesson-11.html', 'IEEE/ANSI'); has('module-10/lesson-11.html', 'Some companies use "IC", so follow the list of your own company.', '<td>S or SW</td>');

        // Wording of this round that a calculation does not reach.
        has('module-09/lesson-13.html', "mode === 'center' ? 'Counts in each direction' : 'Counts per period'");
        has('module-16/lesson-09.html', 'One RC removes too little of the first image.', 'raises the sample rate inside the chip with a digital filter', 'The THD figure is for the DAC with an I/V stage behind it'); gone('module-16/lesson-09.html', 'image rejection requirements are relaxed');
        has('module-11/lesson-14.html', "Junction temperature (' + temp"); gone('module-11/lesson-14.html', 'Operating temp');
        has('module-02/lesson-10.html', 'Hysteresis, total (V)', "path(vlo - half, vhi - half, 'rgba(52, 211, 153, 0.9)', []);", "if (half > 0) path(vlo + half, vhi + half, 'rgba(251, 191, 36, 0.95)', [9, 7]);", "'Solid: input falling'", "'Dashed: input rising'", 'const markerOut = high ? 1 : 0;', 'let aboveLo = null, belowHi = null;');
        has('module-06/lesson-15.html', 'Switching Frequency (kHz)', 'Body Diode Drop (V)', 'The second comes just before the high side turns on again.');
        has('module-02/lesson-06.html', 'Set k for 25 °C.', 'The drift of the saturation current is left out.', 'Scale Factor k at 25 °C (V/decade)', 'plotResponse(vref, kT);', 'function plotResponse(vref, k) {');
        has('module-11/lesson-08.html', 'One coefficient per tap. The comparison above takes 0.7 × order × fs/fc taps'); assert.match(read('module-12/lesson-04.html'), /expected: 597,/);
        has('module-02/lesson-13.html', 'The mixer also gives the sum, 20.7MHz.', 'intermediate-frequency (IF) signal with a 10MHz local oscillator (LO)'); has('module-05/lesson-33.html', 'Aim for 10 dB or more where the phase shift reaches 180&deg;');
        has('module-02/lesson-12.html', "{ text: 'The suppression of reference spurs', correct: true }", 'passes less noise and weaker spurs (unwanted lines) from the reference and the phase detector'); has('module-10/lesson-10.html', 'A missing or unsuitable capacitor, or regulator oscillation');
        has('module-11/lesson-06.html', 'In this example series: less power, more current noise</li>', 'In this example series: more power, less current noise</li>', 'Real series differ, so read the TCR in the data sheet.'); gone('module-11/lesson-06.html', 'tighter TCR', 'wider TCR', 'The size does not set the TCR'); has('module-07/lesson-12.html', 'Eon at 400 V, 50 A:', 'Eoff at 400 V, 50 A:');
    }

    // Wording after the anti-slop audit. A page may not contradict its own correction.
    {
        const has = (file, ...parts) => { const t = read(file); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        const gone = (file, ...parts) => { const t = read(file); for (const p of parts) assert(!t.includes(p), file + ' still says: ' + p); };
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
        asks('module-02/lesson-13.html', 'M3L13-2', '10.7MHz - 10MHz = 0.7MHz = 700kHz.');
        assert.equal(typed('module-02/lesson-06.html', 'M3L6-1'), Math.log10(0.1), '02-06 answer in V');
        const has = (file, ...parts) => { const t = read(file).replace(/\r\n/g, '\n'); for (const p of parts) assert(t.includes(p), file + ' lacks: ' + p); };
        has('module-02/lesson-06.html', 'V<sub>ref</sub> × 10<sup>(V<sub>in</sub>/k)</sup>', 'recreates the original signal. The sign depends on the two circuits.', 'k can be negative.');
        close(50 * 100e-12 * 12 * Math.LN2 * 1e9, 41.6, 0.05, '02-08 acquisition'); close(10e-9 / 100e-12, 100, 1e-9, '02-08 droop');
        has('module-02/lesson-08.html', '5ns × 12 × 0.693 = 41.6ns', '10nA / 100pF = 100 V/s. That is 0.1 mV in each µs.');
        close(300e-9 / (Math.log(7 / 3) * 50e-12) / 1e3, 7.08, 0.005, '07-08 limit'); has('module-07/lesson-08.html', '300 ns / (0.8473 × 50 pF) = 7.08 kΩ. A 6.8 kΩ resistor fits.');
        const shifter = render('lessons/module-07/lesson-08.html'), rows = shown(shifter, 'ls-results');
        const std = +/Standard value \(E24\) ([\d.]+) ?kΩ/.exec(rows)[1] * 1e3, vh = shifter.context.AD.num('ls-vh'), vl = shifter.context.AD.num('ls-vl');
        near(+/Power per side ([\d.]+) ?mW/.exec(rows)[1] / 1e3, Math.max(vh, vl) ** 2 / std / 2, '07-08 power in the standard value');
        // 02-10: the solid curve is the falling input, which switches half the hysteresis lower.
        has('module-02/lesson-10.html', "path(vlo - half, vhi - half, 'rgba(52, 211, 153, 0.9)', []);", "path(vlo + half, vhi + half, 'rgba(251, 191, 36, 0.95)', [9, 7]);", "'Solid: input falling'", "'Dashed: input rising'");
        assert.equal(read('module-05/lesson-18.html').split(/-2\.1(?:e-3)?[ ;*]/).length > 4, true); has('module-05/lesson-18.html', 'const tempcoMv = -2.1;', 'const dvbe = -2.1e-3 * dt;', "'Slope: -2.1 mV/°C'");
        has('module-05/lesson-38.html', '0.01% part, or trimmed. A 0.1% part would use up the whole limit');
        has('module-06/lesson-14.html', '(V<sub>drv</sub> − V<sub>plateau</sub>)/Rg for turn-on and V<sub>plateau</sub>/Rg for turn-off to 0 V. A negative off voltage makes the turn-off current larger.');
        // 06-15: the dead times cannot take more than the duty cycle.
        const rect = render('lessons/module-06/lesson-15.html'); set(rect, { 'sr-duty': 5, 'sr-dt': 1000 }); change(rect, 'sr-fsw', 500);
        close(number(text(rect, 'sr-psync')), 0.9 * 10 * 0.05, 0.006, '06-15 the diode conducts for the whole duty cycle at most');
        has('module-10/lesson-10.html', '<td>< 10mVpp typical</td>'); assert(!/< ?100mVpp/.test(words('module-10/lesson-10.html')), '10-10: the table asks for less than 10 mVpp');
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
            ['module-11/lesson-08.html', '5 coefficients for each second-order section', 'The FIR column holds for symmetric coefficients. An FIR filter needs more taps when the cutoff is low compared with the sample rate. The calculator takes 0.7 × order × fs/fc taps, which is a rough rule. With that many taps, a plain least-squares fit of the whole curve stays within 0.3 dB of the Butterworth curve up to the cutoff. This holds for orders 2 to 8 and a sample rate of at least 5 times the cutoff. A filter that only has to match up to the cutoff needs far fewer taps.'],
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
}

// The header comment in curriculum.js must match the catalogue below it.
const catalogue = fs.readFileSync(path.join(ROOT, 'assets/curriculum.js'), 'utf8');
const CURRICULUM = new Function('window', 'document', 'localStorage',
    catalogue + '\n;return window.CURRICULUM;')({}, undefined, undefined);
const stated = /(\d+) Modules, (\d+) Lessons/.exec(catalogue);
assert.deepEqual([+stated[1], +stated[2]],
    [CURRICULUM.modules.length, CURRICULUM.modules.reduce((n, m) => n + m.lessons.length, 0)]);

console.log('PASS - loop compensation, CMRR, bias current, knee frequency, SRF, jitter, LM358 figures and corrected sources.');

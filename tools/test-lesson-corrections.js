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

// The header comment in curriculum.js must match the catalogue below it.
const catalogue = fs.readFileSync(path.join(ROOT, 'assets/curriculum.js'), 'utf8');
const CURRICULUM = new Function('window', 'document', 'localStorage',
    catalogue + '\n;return window.CURRICULUM;')({}, undefined, undefined);
const stated = /(\d+) Modules, (\d+) Lessons/.exec(catalogue);
assert.deepEqual([+stated[1], +stated[2]],
    [CURRICULUM.modules.length, CURRICULUM.modules.reduce((n, m) => n + m.lessons.length, 0)]);

console.log('PASS - loop compensation, CMRR, bias current, knee frequency, SRF, jitter, LM358 figures and corrected sources.');

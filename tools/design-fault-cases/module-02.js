'use strict';
// INA128: Texas Instruments SBOS051 (January 2026), section 6.5: offset voltage of the best grade at most 50 µV + 500 µV ÷ gain at 25 °C.
// Module 2. The in-amp of lesson 2-2, solved with three ideal op-amps. Its gain formula is never used here.
const assert = require('node:assert/strict'), { solve } = require('../lesson-numbers'), { circuit: response, shape, size } = require('../circuit-response'), { pinsOf } = require('../check-diagram-nets');
const num = (x, n) => String(+x.toPrecision(n)), OPEN = '1000000 MΩ';
// A number close to its limit gets more digits until it stands on the right side of it.
const beside = (x, limit, n) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit)) n++; return num(x, n); };
const once = f => { const seen = new Map(); return (v, circuit) => { const k = JSON.stringify(v) + circuit.values; if (!seen.has(k)) seen.set(k, f(v, circuit)); return seen.get(k); }; };

// Lesson 2-1. 1 A of photocurrent from cathode to anode, an op-amp with a gain of 10 MHz / f, and the output at (277,160).
const tia = once((v, circuit) => {
    const c = response(circuit.spec({ Rf: v.Rf + ' kΩ', Cf: (v.Cf ? +v.Cf.toFixed(9) : 0.000001) + ' pF', ...(v.Cpd ? { Cpd: v.Cpd + ' pF' } : {}) }), { photodiode: true, ports: { Vout: null }, opamp: { gbw: 10e6 } });
    return { out: -20e-6 * c.gain(1, 277, 160)[0], margin: c.margin().degrees, band: c.bandwidth(277, 160).at / 1e3, over: () => 100 * shape(c.step(8e-6, 4e-9, [277, 160])[0].map(x => -x), 4e-9).over };
});
const byFormula = (Rf, Cf) => 1e6 / (2 * Math.PI * Rf * Cf);      // kΩ and pF give kHz

// Lesson 2-3. The gain of a two-pole lowpass is 1 / (1 − (f/f0)² + jf/(f0·Q)). So at f0 its real part is zero and its size is Q.
const lowpass = once((v, circuit) => {
    const parts = { R1: v.R1 + ' kΩ', R2: v.R2 + ' kΩ', C1: v.C1 + ' nF', C2: v.C2 + ' nF' };
    // Over frequency an op-amp with swapped inputs looks the same. At rest the solver refuses it.
    assert(Math.abs(circuit(parts, undefined, { ports: { Vin: 1, Vout: null }, capacitor: 1e18 }).at(277, 115) - 1) < 1e-6, 'the filter has no gain of 1 at 0 Hz');
    const c = response(circuit.spec(parts), { drive: 'Vin', ports: { Vout: null }, opamp: { gbw: 1e13 } }), gain = f => c.gain(f, 277, 115);
    let lo = 1, hi = 1e8;
    for (let k = 0; k < 100; k++) { const f = Math.sqrt(lo * hi); if (gain(f)[0] > 0) lo = f; else hi = f; }
    return { f0: lo / 1e3, q: size(gain(lo)) };
});
// Every pair of resistors with these capacitors is still above the limit for Q.
const hopeless = v => LIST_2_3.every(R1 => LIST_2_3.every(R2 => Math.sqrt(R1 * R2 * v.C1 * v.C2) / (v.C2 * (R1 + R2)) > 0.76)), LIST_2_3 = [1.47, 2.32, 3.16, 4.32, 4.64];
const kilohertz = x => (x < 3.3 || x > 3.5) && +x.toFixed(2) >= 3.3 && +x.toFixed(2) <= 3.5 ? x.toFixed(3) + ' kHz' : x.toFixed(2) + ' kHz';

// Lesson 2-4. The comparator switches when Vin passes the voltage at its + input. So that input is solved twice, once with the output
// held at 0.2 V and once with only Rpull at the output. The comparator itself is taken out, after a look at which way round it is.
const schmitt = once((v, circuit) => {
    const parts = { Rlower: v.Rlower + ' kΩ', Rfb: v.Rfb + ' kΩ' }, spec = circuit.spec(parts), pins = pinsOf(spec.parts.find(p => p.key === 'comparator')), [plus, minus, out] = ['in_pos', 'in_neg', 'out'].map(n => { const p = pins.find(x => x.name === n); return [p.x, p.y]; });
    const bare = p => p.key === 'comparator' ? null : p.key === 'vcc' ? { key: 'port', x: p.x + 15, y: p.y + 10, label: p.label } : p, at = Vout => circuit(parts, bare, { ports: { Vin: 1.234, Vref: 2.5, '5 V': 5, Vout } });
    const down = at(0.2), up = at(null);
    assert.equal(up.at(...minus), 1.234, 'Vin does not drive the − input');
    const low = down.at(...plus), high = up.at(...plus);
    return { low, high, width: 1e3 * (high - low), middle: (high + low) / 2, top: up.at(...out), mA: up.through.Rpull };
});
const volts = (x, n) => (x + 1e-9).toFixed(n) + ' V';
const V = { inputs: [2.505, 2.495], ref: 2.5 };

// U1's output is at (125,70), U2's at (125,250), RG is between (145,127) and (145,193), and the output is at (333,160).
const inAmp = (spec, [plus, minus] = V.inputs, ref = V.ref) => {
    const s = solve(spec, { ports: { 'V+': plus, 'V−': minus, Vref: ref, Vout: null } });
    return { inputs: 1e3 * (s.at(37, 60) - s.at(37, 260)), rg: 1e3 * (s.at(145, 127) - s.at(145, 193)), buffers: 1e3 * (s.at(125, 70) - s.at(125, 250)), ref: s.at(315, 70), out: s.at(333, 160), low: s.at(125, 250) };
};
// The current through RG also flows through the two resistors of 25 kΩ, and the output moves by the sum of the three voltages.
const moves = RG => { const amps = 5e-3 / RG; return amps * 25e3 + 5e-3 + amps * 25e3; };

const ROW = 'Output above Vref, at +5 mV';

module.exports = [
{
    lesson: '2-2', id: 'm02l02-no-gain', nearTwin: true, parts: ['V+', 'V−', 'U1', 'U2', 'R 25 kΩ', 'RG 500 Ω', 'R 25 kΩ', 'R6 10 kΩ', 'R4 10 kΩ', 'R7 10 kΩ', 'R5 10 kΩ', 'Vref', 'U3', 'Vout'], picture: ['500 ohms', '25 kilohms', '10 kilohms'],
    fault: { RG: OPEN }, right: 'rg-open',
    wrong: { 'no-signal': { inputs: [2.5, 2.5] }, 'ref-low': { ref: 1.5 }, 'r6-open': { R6: OPEN }, 'rg-large': { RG: '5 kΩ' } },
    probes: (spec, s) => { const { out, low, ...r } = inAmp(spec, s.inputs, s.ref); return Object.defineProperties(r, { out: { value: out }, low: { value: low } }); },
    print: (id, x) => id === 'ref' || id === 'out' ? x.toFixed(3) + ' V' : Math.round(x).toLocaleString('en-US') + ' mV',
    says: ({ faulty: f, working: w, others: { 'no-signal': [a], 'ref-low': [b], 'r6-open': [d], 'rg-large': [e] }, print }) => [
        `The output is only ${num(1e3 * (f.out - f.ref), 3)} mV above Vref`, `The ${print('inputs', f.inputs)} from the sensor is there.`, f.rg === w.rg && 'so this reading cannot tell you if RG is connected', `and its gain should be ${num(w.buffers / w.inputs, 4)}. The sensor puts V+ at 2.505 V and V− at 2.495 V, and Vref should be ${print('ref', w.ref)}. You expect ${print('out', w.out)} at the output, but you measure ${print('out', f.out)}.`,
        'They do that even if no current flows through RG', `The input stage passes the ${print('inputs', f.inputs)} on, but it does not amplify it.`, `Both inputs would have the same voltage, and the output would be at Vref, ${print('out', a.out)}.`, `Vref is at ${print('ref', b.ref)}.`,
        `1.500 V + 1.010 V = ${print('out', b.out)}, so Vout would be the same. But the outputs of U1 and U2 would be ${print('buffers', b.buffers)} apart.`, `${print('inputs', d.inputs)} across RG sends ${num(d.inputs / 500, 3)} mA through both resistors R. So the output of U2 is 0.02 mA × 25 kΩ = ${num(2.495 - d.low, 3)} V below V−, at ${print('out', d.low)}. That is ${(d.ref - d.low).toFixed(3)} V below Vref. With R6 open, the + input of U3 is at Vref. R4 and R5 are equal, so Vout is as far above Vref as the output of U2 is below it: 2.500 V + 0.505 V = ${print('out', d.out)}. The outputs of U1 and U2 would still be ${print('buffers', d.buffers)} apart.`, 'RG is 5 kΩ. It should be 500 Ω.',
        `The gain would be 1 + 50 kΩ ÷ 5 kΩ = ${num(e.buffers / e.inputs, 3)}. The outputs of U1 and U2 would be ${print('buffers', e.buffers)} apart, and Vout would be ${print('out', e.out)}.`, `U1 and U2 then have a gain of ${num(f.buffers / f.inputs, 3)}, and the 10 mV comes out unchanged. U3 adds it to Vref: 2.500 V + 10 mV = ${print('out', f.out)}.`,
        '10 mV goes in and 10 mV comes out, so the input stage has a gain of 1. Its gain is 1 + 50 kΩ ÷ RG. This is 1 only if RG is open.'
    ]
},
{
    lesson: '2-2', id: 'm02l02-ina-rg', unit: 'Ω', picture: ['5 mV', '2.5 V'], labels: ['sensor, ±5 mV', 'to the converter', '2.5 V, input'], values: { RG: '?' },
    grid: { RG: [61.9, 63.4, 121, 124, 127, 130, 133, 249, 255] },
    given: ['25 kΩ each', '2.5 V', '1.9 V to 2.0 V'],
    rows: v => {
        const out = moves(v.RG), print = x => x.toFixed(3) + ' V', gain = num(out / 5e-3, 4);
        return [{ name: ROW, value: out, print, pass: out >= 1.9 && out <= 2, want: '1.9 V to 2.0 V', says: [`The gain is 1 + 50 kΩ ÷ ${v.RG} Ω = ${gain}, and 5 mV × ${gain} = ${print(out)}.`, out > 2 ? 'The converter cannot measure the largest signals. A larger RG gives less gain.' : 'Part of the range stays unused. A smaller RG gives more gain.'] }];
    },
    right: [{ RG: 127 }, { RG: 130 }], model: { RG: 130 },
    traps: [124, 133, 249, 63.4].map(RG => [{ RG }, ROW]),
    says: own => [
        'RG for a ±5 mV signal', ROW, 'A bridge sensor gives −5 mV to +5 mV. The converter after the in-amp can measure 0.5 V to 4.5 V, and Vref is in the middle of that range.', 'The list shows some values of the E96 series. It has finer steps than E24 and is common for resistors with 1% tolerance.', 'The output may move by at most 2.0 V, and the signal is 5 mV. What is the largest gain?', 'The gain is 1 + 2R ÷ RG.',
        'From 2.5 V the output can move by 4.5 V − 2.5 V = 2.0 V. The signal is 5 mV in each direction, so the gain can be at most 2.0 V ÷ 5 mV = 400.', `2R is 50 kΩ, so RG has to be 50 kΩ ÷ (400 − 1) = ${num(5e4 / 399, 4)} Ω.`, `124 Ω is nearest, but the output would move by ${own({ RG: 124 })[0]}. The next two values are 127 Ω and 130 Ω.`,
        `127 Ω gives 1 + 50 kΩ ÷ 127 Ω = ${num(1 + 50e3 / 127, 4)}, and 5 mV × 394.7 = ${own({ RG: 127 })[0]}. 130 Ω gives ${own({ RG: 130 })[0]} and leaves more room for errors.`, `RG = 130 Ω. The output moves by ${own({ RG: 130 })[0]}, or by ${moves(130 * 0.99).toFixed(3)} V if the resistor is 1% too small. That leaves ${Math.round(1e3 * (2 - +moves(130 * 0.99).toFixed(3)))} mV for`,
        moves(127) >= 1.9 && moves(127) <= 2 && '127 Ω is inside the limits too.', `if it is 1% too small, the output moves by ${moves(127 * 0.99).toFixed(3)} V and only ${num(1e3 * (2 - moves(127 * 0.99)), 1)} mV is left. At this gain, an offset voltage of ${num(1e6 * (2 - moves(127 * 0.99)) / (moves(127 * 0.99) / 5e-3), 2)} µV at the input uses that up.`, 'an in-amp with the same 25 kΩ resistors', `allows about ${num(50 + 500 / (moves(130) / 5e-3), 1)} µV, even for the best grade`
    ]
},
{
    lesson: '2-1', id: 'm02l01-tia', unit: { Rf: 'kΩ', Cf: 'pF' }, picture: ['20 pF'], labels: ['Ipd'], values: { Cpd: '20 pF', Rf: '?', Cf: '?' },
    grid: { Rf: [10, 47, 100, 220], Cf: [0, 1, 1.5, 2.2, 3.3, 10] },
    given: ['1.9 V to 2.1 V', '45° or more', '700 kHz or more'],
    rows: (v, circuit) => {
        const { out, margin, band } = tia(v, circuit), print = x => num(x, 3) + ' V';
        return [
            { name: 'Size of the output at 20 µA', value: out, print, pass: out >= 1.9 && out <= 2.1, want: '1.9 V to 2.1 V', says: [`20 µA × ${v.Rf} kΩ = ${print(out)}.`, out < 1.9 ? 'Rf has to be larger.' : 'Rf has to be smaller.'] },
            { name: 'Phase margin', value: margin, print: x => beside(x, 45, 2) + '°', pass: margin >= 45, want: '45° or more', says: v.Cf ? [`the 20 pF of the photodiode delay the feedback, and ${v.Cf} pF makes up for only a part of that. A larger Cf gives more phase margin.`] : ['the 20 pF of the photodiode delay the feedback, and nothing makes up for it.'] },
            { name: 'Bandwidth', value: band, print: x => beside(x, 700, 3) + ' kHz', pass: band >= 700, want: '700 kHz or more', says: band < 700 ? ['the current flows through Cf instead of Rf', 'A smaller Cf gives more bandwidth.'] : [`1 ÷ (2π × Rf × Cf) gives ${(+num(byFormula(v.Rf, v.Cf), 3)).toLocaleString('en-US')} kHz. The check counts the op-amp as well`] }
        ];
    },
    right: [{ Rf: 100, Cf: 1.5 }, { Rf: 100, Cf: 2.2 }], model: { Rf: 100, Cf: 2.2 },
    traps: [[{ Rf: 100, Cf: 0 }, 'Phase margin'], [{ Rf: 100, Cf: 10 }, 'Bandwidth'], [{ Rf: 10, Cf: 10 }, 'Size of the output at 20 µA'], [{ Rf: 220, Cf: 1.5 }, 'Size of the output at 20 µA', 'Bandwidth']],
    says: (own, circuit) => {
        const real = Cf => tia({ Rf: 100, Cf }, circuit), first = 1e12 * Math.sqrt(20e-12 / (2 * Math.PI * 1e5 * 10e6));
        return [
            '20 µA of light current, and at least 700 kHz', 'Size of the output at 20 µA', 'At full brightness the photodiode gives 20 µA, and the output should then be about 2 V below ground. The next stage measures 0 V to −2.5 V, and the last 0.5 V is room for overshoot. The capacitance of the photodiode is 20 pF. The gain-bandwidth product (GBW) of the op-amp is 10 MHz.', [2.2, 1.5].every(Cf => 2 * (1 + real(Cf).over() / 100) < 2.5) && 'room for overshoot', 'a bandwidth of at least 700 kHz. Its phase margin should be at least 45°.', '0 pF means that you leave Cf out.',
            'All of the 20 µA flows through it.', 'Step 3 of the design procedure', 'Estimate the bandwidth with 1 ÷ (2π × Rf × Cf).',
            `2 V ÷ 20 µA = ${num(2 / 20e-6 / 1e3, 3)} kΩ.`, `Cf ≈ √(Cpd ÷ (2π × Rf × GBW)). With 20 pF, 100 kΩ and 10 MHz this is ${num(first, 3)} pF. The list has 1.5 pF and 2.2 pF.`, `With 2.2 pF the formula gives 1 ÷ (2π × 100 kΩ × 2.2 pF) = ${num(byFormula(100, 2.2), 3)} kHz`,
            `The TIA Design calculator in this lesson gives ${own({ Rf: 100, Cf: 2.2 })[1]} for 2.2 pF and ${own({ Rf: 100, Cf: 1.5 })[1]} for 1.5 pF. Both are above 45°.`, 'Rf = 100 kΩ and Cf = 2.2 pF. 1.5 pF is also right, but it is close to the limit.', `If a 1.5 pF capacitor is 0.25 pF too small, the phase margin is only ${num(real(1.25).margin, 2)}°.`,
            `With 5 pF more, 2.2 pF still gives ${num(tia({ Rf: 100, Cf: 2.2, Cpd: 25 }, circuit).margin, 2)}°, but 1.5 pF gives only ${num(tia({ Rf: 100, Cf: 1.5, Cpd: 25 }, circuit).margin, 2)}°.`, `After a sudden change to full brightness, the output goes past its final value by ${num(real(2.2).over(), 1)}% with 2.2 pF and by ${num(real(1.5).over(), 2)}% with 1.5 pF.`,
            `The bandwidth with 2.2 pF is ${own({ Rf: 100, Cf: 2.2 })[2]}, more than the ${num(byFormula(100, 2.2), 3)} kHz from the formula.`, `With Cf = 10 pF the two nearly agree: ${num(byFormula(100, 10), 3)} kHz from the formula and ${own({ Rf: 100, Cf: 10 })[2]} in the circuit.`, 'also add a few picofarads to the 20 pF.'
        ];
    }
},
{
    lesson: '2-3', id: 'm02l03-sallen-key', unit: { R1: 'kΩ', R2: 'kΩ', C1: 'nF', C2: 'nF' }, picture: [], values: { R1: '?', R2: '?', C1: '?', C2: '?' },
    grid: { R1: [1.47, 2.32, 3.16, 4.32, 4.64], R2: [1.47, 2.32, 3.16, 4.32, 4.64], C1: [4.7, 10, 22, 47], C2: [4.7, 10, 22, 47] },
    given: ['3.3 kHz to 3.5 kHz', '0.65 to 0.76'],
    rows: (v, circuit) => {
        const { f0, q } = lowpass(v, circuit);
        return [
            { name: 'f0', value: f0, print: kilohertz, pass: f0 >= 3.3 && f0 <= 3.5, want: '3.3 kHz to 3.5 kHz', says: [`f0 depends on the product R1 × R2 × C1 × C2. This product has to be ${f0 < 3.3 ? 'smaller' : 'larger'}.`] },
            { name: 'Q', value: q, print: x => (x + 1e-9).toFixed(3), pass: q >= 0.65 && q <= 0.76, want: '0.65 to 0.76', says: [`which is ${num(v.C1 / v.C2, 3)} here.`, v.C1 === v.C2 ? 'With two equal capacitors Q is never above 0.5' : v.C1 < v.C2 ? 'The larger capacitor has to be C1.' : q < 0.65 ? 'equal resistors give the largest Q.' : hopeless(v) && 'This ratio is too large. With it, no pair of resistors from the list brings Q down to 0.76. Take capacitors with a ratio close to 2.'] }
        ];
    },
    right: [{ R1: 1.47, R2: 1.47, C1: 47, C2: 22 }, { R1: 2.32, R2: 4.32, C1: 22, C2: 10 }, { R1: 3.16, R2: 3.16, C1: 22, C2: 10 }, { R1: 4.32, R2: 2.32, C1: 22, C2: 10 }], model: { R1: 3.16, R2: 3.16, C1: 22, C2: 10 },
    traps: [[{ R1: 4.64, R2: 4.64, C1: 10, C2: 10 }, 'Q'], [{ R1: 3.16, R2: 3.16, C1: 10, C2: 22 }, 'Q'], [{ R1: 3.16, R2: 3.16, C1: 47, C2: 10 }, 'f0', 'Q']],
    says: (own, circuit) => {
        const f = v => own(v)[0], q = v => +own(v)[1], best = own({ R1: 3.16, R2: 3.16, C1: 22, C2: 10 }), mean = Math.sqrt(220);
        return [
            'A Butterworth filter without a 20 nF capacitor', 'A classic telephone call carries speech only up to about 3.4 kHz, so the signal needs a lowpass with f0 = 3.4 kHz. It should be close to a Butterworth filter, which has Q = 0.707. If Q is much smaller, the filter already weakens the speech well below 3.4 kHz.', 'The design table above makes C1 twice as large as C2. With C2 = 10 nF, C1 would be 20 nF. Shops sell capacitors in steps such as 4.7, 10, 22 and 47 nF, and no two of these have a ratio of exactly 2.', LIST_2_3.every(x => [...Array(96)].some((_, k) => +(10 ** (k / 96)).toFixed(2) === x)) && 'The resistors come from the E96 series. The parts are at most 1% off.',
            'Take R1 = R2.', 'Q is then ½ × √(C1 ÷ C2). Which pairs from the list have a ratio close to 2?', 'f0 = 1 ÷ (2π × R × √(C1 × C2)), where R is the value of each resistor.',
            `22 nF ÷ 10 nF = 2.2 is close to 2. With equal resistors, Q is half of √2.2. That is ${num(Math.sqrt(2.2) / 2, 3)}.`, 'For equal resistors, R = 1 ÷ (2π × f0 × √(C1 × C2)).', `√(22 nF × 10 nF) is ${mean.toFixed(2)} nF, so R = 1 ÷ (2π × 3.4 kHz × 14.83 nF) = ${num(1e3 / (2 * Math.PI * 3.4 * mean), 3)} kΩ.`,
            `With two 3.16 kΩ resistors, 22 nF and 10 nF, f0 is ${best[0]} and Q is ${best[1]}.`, 'R1 = R2 = 3.16 kΩ, C1 = 22 nF and C2 = 10 nF.', `Two 1.47 kΩ resistors with 47 nF and 22 nF give Q = ${q({ R1: 1.47, R2: 1.47, C1: 47, C2: 22 })}.`,
            q({ R1: 4.32, R2: 2.32, C1: 22, C2: 10 }) === q({ R1: 2.32, R2: 4.32, C1: 22, C2: 10 }) && `4.32 kΩ and 2.32 kΩ, in either order, with 22 nF and 10 nF give Q = ${q({ R1: 4.32, R2: 2.32, C1: 22, C2: 10 })}.`,
            `Many capacitors are allowed to be 5% or 10% off. If both are 10% too large, f0 falls to ${f({ R1: 3.16, R2: 3.16, C1: 24.2, C2: 11 })}`
        ];
    }
},
{
    lesson: '2-4', id: 'm02l04-schmitt', unit: 'kΩ', picture: ['4.7 kilohms', '5 V', '2.5 V'], labels: ['2.5 V'], values: { Rpull: '4.7 kΩ', Rlower: '?', Rfb: '?' },
    grid: { Rlower: [0.27, 1, 2.7, 10], Rfb: [10, 39, 100, 390] },
    given: ['100 mV to 150 mV', '2.47 V to 2.53 V', '4.5 V or more'],
    rows: (v, circuit) => {
        const s = schmitt(v, circuit);
        return [
            { name: 'Hysteresis', value: s.width, print: x => num(x, 3) + ' mV', pass: s.width >= 100 && s.width <= 150, want: '100 mV to 150 mV', says: [`The thresholds are at ${volts(s.low, 3)} and ${volts(s.high, 3)}.`, s.width < 100 ? 'Rlower needs a larger share of Rlower + Rfb.' : 'Rlower needs a smaller share of Rlower + Rfb.'] },
            { name: 'Middle of the two thresholds', value: s.middle, print: x => volts(x, 3), pass: s.middle >= 2.47 && s.middle <= 2.53, want: '2.47 V to 2.53 V', says: [`The high output is only ${volts(s.top - 2.5, 2)} above Vref, because Rpull takes part of the 5 V. The low output is ${volts(2.5 - 0.2, 2)} below Vref.`, s.high - 2.5 < 2.5 - s.low && 'So the upper threshold moves less than the lower one.', 'Both come closer to Vref when Rlower has a smaller share of Rlower + Rfb.'] },
            { name: 'Output while it is high', value: s.top, print: x => volts(x, 2), pass: s.top >= 4.5, want: '4.5 V or more', says: [`A current of ${num(s.mA, 3)} mA flows from 5 V through Rpull, Rfb and Rlower to Vref. It causes ${volts(5 - s.top, 2)} across Rpull.`] }
        ];
    },
    right: [{ Rlower: 1, Rfb: 39 }, { Rlower: 2.7, Rfb: 100 }, { Rlower: 10, Rfb: 390 }], model: { Rlower: 2.7, Rfb: 100 },
    traps: [[{ Rlower: 0.27, Rfb: 10 }, 'Output while it is high'], [{ Rlower: 1, Rfb: 100 }, 'Hysteresis'], [{ Rlower: 10, Rfb: 100 }, 'Hysteresis'], [{ Rlower: 10, Rfb: 10 }, 'Hysteresis', 'Middle of the two thresholds']],
    says: (own, circuit) => {
        const s = schmitt({ Rlower: 2.7, Rfb: 100 }, circuit), share = (a, b) => 100 * a / (a + b), mA = num(s.mA, 3);
        return [
            'A signal with 50 mV of noise', 'whether a sensor signal is above or below 2.5 V. The signal carries noise of 50 mV peak to peak, so the hysteresis should be at least twice that. At 150 mV each threshold is already about 75 mV away from 2.5 V', 'The middle of the two thresholds should stay within 30 mV of 2.5 V. The comparator can only pull its output down, to 0.2 V.', 'The output should then be at 4.5 V or more. A typical 5 V logic chip reads 3.5 V as high, and the extra volt is room for noise and for a supply that is a little below 5 V.',
            'The output swings from 0.2 V to almost 5 V. What share of that swing is 100 mV, and what share is 150 mV?', 'It should be about 2% to 3%.', 'Rpull, Rfb and Rlower are in series between 5 V and Vref. They share 5 V − 2.5 V = 2.5 V. The output should be at 4.5 V or more, so Rpull may take at most 0.5 V.',
            [0.27, 1, 2.7, 10].flatMap(a => [10, 39, 100, 390].map(b => share(a, b))).filter(x => x > 2 && x < 3.2).length === 4 && 'Four pairs have about that share.',
            `The output swings by about 5 V − 0.2 V = 4.8 V. 100 mV ÷ 4.8 V = ${num(100 / 48, 2)}%, and 150 mV ÷ 4.8 V = ${num(150 / 48, 2)}%.`,
            share(10, 390).toFixed(1) === share(1, 39).toFixed(1) && share(0.27, 10).toFixed(1) === share(2.7, 100).toFixed(1) && `1 kΩ with 39 kΩ and 10 kΩ with 390 kΩ give ${share(1, 39).toFixed(1)}%. 2.7 kΩ with 100 kΩ gives ${share(2.7, 100).toFixed(1)}%, and so does 0.27 kΩ with 10 kΩ.`,
            `Between 5 V and Vref there are 2.5 V. Rpull may take at most 5 V − 4.5 V = 0.5 V of them. The other 2 V are four times as much, so Rfb and Rlower together need at least 4 × 4.7 kΩ = ${num(4.7 * 2 / 0.5, 3)} kΩ.`,
            `With 2.7 kΩ and 100 kΩ the current is (5 V − 2.5 V) ÷ (4.7 kΩ + 100 kΩ + 2.7 kΩ) = ${mA} mA. The output is at 5 V − ${mA} mA × 4.7 kΩ = ${own({ Rlower: 2.7, Rfb: 100 })[2]}. With 0.27 kΩ and 10 kΩ it reaches only ${own({ Rlower: 0.27, Rfb: 10 })[2]}.`,
            `High output: 2.5 V + ${mA} mA × 2.7 kΩ = ${volts(s.high, 3)}. Low output: 2.5 V − (2.5 V − 0.2 V) × 2.7 kΩ ÷ 102.7 kΩ = ${volts(s.low, 3)}. The hysteresis is ${num(s.width, 3)} mV.`, 'Rlower = 2.7 kΩ and Rfb = 100 kΩ. 1 kΩ with 39 kΩ and 10 kΩ with 390 kΩ are right too.',
            `gives 4.8 V × 2.7 kΩ ÷ 102.7 kΩ = ${num(4800 * 2.7 / 102.7, 3)} mV. The circuit has ${num(s.width, 3)} mV, because the output does not quite reach 5 V. The smallest pair, 0.27 kΩ with 10 kΩ, has the right share but loads Rpull too much.`, 'the small input current of the comparator flows through about 10 kΩ. It moves the thresholds more than with 1 kΩ.'
        ];
    }
}];

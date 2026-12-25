'use strict';
// INA128: Texas Instruments SBOS051 (January 2026), section 6.5: offset voltage of the best grade at most 50 µV + 500 µV ÷ gain at 25 °C.
// Module 2. The in-amp of lesson 2-2, solved with three ideal op-amps. Its gain formula is never used here.
const { solve } = require('../lesson-numbers');
const num = (x, n) => String(+x.toPrecision(n)), OPEN = '1000000 MΩ';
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
}];

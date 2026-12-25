'use strict';
// First Circuits. Every number here comes from the circuit and the limits in the task, not from the page's formulas.
const { solve } = require('../lesson-numbers');
const volts = x => (x + 1e-9).toFixed(2) + ' V', milliamps = x => +x.toPrecision(3) + ' mA', num = (x, n = 3) => String(+x.toPrecision(n));
const kilo = (v, id) => v[id] + ' kΩ';
const OPEN = '1000000 MΩ', SHORT = '0.000001 Ω';
const without = name => p => p.label === name ? null : p;

// One battery, R1 and R2: the voltages across the parts, and the current that leaves the battery.
const loop = spec => {
    const s = solve(spec), battery = spec.parts.find(p => p.key === 'battery').label;
    return { battery: parseFloat(battery), r1: s.across.R1, r2: s.across.R2, current: s.through[battery] };
};

module.exports = [
{
    lesson: '33-4', id: 'm33l04-loop-short', nearTwin: true, parts: ['9 V', 'R1 1 kΩ', 'R2 2 kΩ'], picture: ['9 V', '1 kilohm', '2 kilohms'],
    fault: { R2: SHORT }, right: 'r2-short',
    wrong: { 'r2-open': { R2: OPEN }, 'r1-open': { R1: OPEN }, 'r1-short': { R1: SHORT }, weak: [{ battery: '8 V' }, { battery: '6 V' }, { battery: '3 V' }] },
    probes: loop,
    says: ({ faulty: f, working: w, others: { 'r2-open': [a], 'r1-open': [b], 'r1-short': [d] } }) => [
        `You build the loop again with new parts: a ${num(w.battery)} V battery, R1 = 1 kΩ and R2 = 2 kΩ`, 'That happens if R2 is shorted, but also if R1 is open.', 'Either R2 is shorted, or no current flows because R1 is open.', 'If no current flows, the break is somewhere else in the loop. If current flows, that resistor is shorted.',
        `With R2 open, no current would flow, and all ${num(a.r2)} V would be across R2`, `The battery gives its ${num(f.battery)} V, so it is not the cause.`, `R1 would have ${num(b.r1)} V across it, and R2 would have ${num(b.r2)} V`,
        `${num(d.battery)} V ÷ 2 kΩ = ${num(d.current)} mA. All ${num(d.r2)} V would be across R2`,
        `On a weak battery the meter would show less than ${num(w.battery)} V, and less than ${num(w.current)} mA would flow`, `${num(f.battery)} V ÷ ${num(f.current)} mA = 1 kΩ, so the loop has only ${num(f.battery / f.current)} kΩ of resistance left`,
        `${num(f.battery)} V ÷ 1 kΩ = ${num(f.current)} mA. That is three times the normal current, so the battery runs down faster.`, `${num(f.battery)} V ÷ ${num(f.current)} mA = 1 kΩ`,
        `With an open part the current would be ${num(a.current)} mA. With R1 shorted it would be ${num(d.current)} mA`, `If the battery gives its voltage, ${num(f.r2)} V across a resistor can mean two things.`, 'R1 gets all of the battery voltage.', 'R2 gets nothing.', `${num(f.battery)} V ÷ ${num(f.current)} mA = 1 kΩ. The loop has only 1 kΩ left, and that is the value of R1. So R2 is shorted.`
    ]
},
{
    lesson: '33-7', id: 'm33l07-divider-6v', unit: 'kΩ', picture: ['9 V'],
    grid: { R1: [4.7, 10, 15, 22, 33, 47, 68, 100], R2: [4.7, 10, 15, 22, 33, 47, 68, 100] },
    given: ['5.8 V to 6.2 V', '0.15 mA or less'],
    rows: (v, circuit) => {
        const s = circuit({ R1: kilo(v, 'R1'), R2: kilo(v, 'R2') }), out = s.across.R2, mA = s.through['9 V'];
        return [
            { name: 'Output voltage', value: out, print: volts, pass: out >= 5.8 && out <= 6.2, want: '5.8 V to 6.2 V', says: [`R2 has ${v.R2} kΩ of the ${num(v.R1 + v.R2, 4)} kΩ in the loop, so it gets ${volts(out)} of the 9 V`, out < 6 ? 'R2 needs a larger share.' : 'R2 needs a smaller share.'] },
            { name: 'Battery current', value: mA, print: milliamps, pass: mA <= 0.15, want: '0.15 mA or less', says: ['The output depends only on the ratio of R1 and R2, but the current depends on their sum.', `9 V ÷ ${num(v.R1 + v.R2, 4)} kΩ = ${milliamps(mA)}`] }
        ];
    },
    right: [{ R1: 22, R2: 47 }, { R1: 33, R2: 68 }, { R1: 47, R2: 100 }], model: { R1: 33, R2: 68 },
    traps: [[{ R1: 68, R2: 33 }, 'Output voltage'], [{ R1: 4.7, R2: 10 }, 'Battery current'], [{ R1: 100, R2: 100 }, 'Output voltage']],
    says: own => [
        'From 9 V to 6 V', 'needs about 6 V, and you have a 9 V battery', 'Calculate with the marked values of the resistors.', 'So R2 has to be about twice as large as R1.', 'so it has to be about twice as large as R1.', 'R2 is about twice as large as R1. Together', 'R2 has to get 6 V of the 9 V', `9 V ÷ 0.15 mA = ${num(9 / 0.15)} kΩ. R1 and R2 together need at least that much`,
        `6 V ÷ 9 V = ${num(6 / 9)}. R2 needs two thirds`, `So R1 and R2 together need ${num(9 / 0.15)} kΩ or more`, 'With R1 = 33 kΩ and R2 = 68 kΩ', `9 V × 68 kΩ ÷ 101 kΩ = ${own({ R1: 33, R2: 68 })[0]}, and 9 V ÷ 101 kΩ = ${own({ R1: 33, R2: 68 })[1]}`,
        'R1 = 33 kΩ and R2 = 68 kΩ. Two other pairs work too: 22 kΩ with 47 kΩ, and 47 kΩ with 100 kΩ.', `When the battery has run down to 7 V, 33 kΩ with 68 kΩ gives only ${num(7 * 68 / 101, 2)} V. If an input has to stay at 6 V, a divider is not enough.`
    ]
},
{
    lesson: '33-7', id: 'm33l07-divider-75', parts: ['9 V', 'R1 20 kΩ', 'R2 10 kΩ'], picture: ['9 V', '20 kilohms', '10 kilohms', '7.5 V', '7.5 V'],
    fault: { R1: '2 kΩ' }, right: 'r1-small', worded: { swapped: 'R1 and R2 are swapped.' },
    wrong: { 'r2-large': { R2: '100 kΩ' }, 'r2-open': { R2: OPEN }, swapped: { R1: '10 kΩ', R2: '20 kΩ' }, weak: [{ battery: '8 V' }, { battery: '3 V' }] },
    probes: loop,
    says: ({ faulty: f, working: w, others: { 'r2-large': [a], 'r2-open': [b], swapped: [d] } }) => [
        `should turn ${num(w.battery)} V into ${num(w.r2)} V, but its output is at ${num(f.r2)} V`, `The output is at ${num(f.r2)} V, so 9 V − 7.5 V = ${num(f.r1)} V`,
        `R2 has 7.5 V ÷ 0.75 mA = ${num(f.r2 / f.current)} kΩ, and that is right. R1 has 1.5 V ÷ 0.75 mA = ${num(f.r1 / f.current)} kΩ, and that is too small.`, `The battery gives its ${num(f.battery)} V, so it is not the cause.`, 'It would also be at 7.5 V if R2 were 100 kΩ.',
        'R2 is 100 kΩ. It should be 10 kΩ.', `The output would be at ${num(a.r2)} V too: 9 V × 100 kΩ ÷ 120 kΩ`, `only 9 V ÷ 120 kΩ = ${num(a.current)} mA`,
        'R1 is 2 kΩ. It should be 20 kΩ.', `9 V ÷ 12 kΩ = ${num(f.current)} mA. Across R2 that makes 0.75 mA × 10 kΩ = ${num(f.r2)} V`, `With R2 open, no current would flow, and the output would be at ${num(b.r2)} V.`,
        `the 20 kΩ resistor would go to ground, and the output would be at 9 V × 20 kΩ ÷ 30 kΩ = ${num(d.r2)} V`, `A weak battery lowers the output. It cannot raise it from ${num(w.r2)} V to ${num(f.r2)} V`
    ]
},
{
    lesson: '33-8', id: 'm33l08-divider-load', unit: 'kΩ', picture: ['9 V', '10 kilohms'],
    grid: { R1: [1, 1.1, 1.2, 1.5, 1.8, 2, 2.2, 2.7, 3, 4.7, 10, 20], R2: [1, 1.1, 1.2, 1.5, 1.8, 2, 2.2, 2.7, 3, 4.7, 10, 20] },
    given: ['2.85 V to 3.15 V', '3.3 V or less', '4 mA or less'],
    rows: (v, circuit) => {
        const values = { R1: kilo(v, 'R1'), R2: kilo(v, 'R2') }, s = circuit(values), out = s.across.RL, mA = s.through['9 V'], open = circuit(values, without('RL')).across.R2;
        const inRange = out >= 2.85 && out <= 3.15;
        return [
            { name: 'Output with the load', value: out, print: volts, pass: inRange, want: '2.85 V to 3.15 V', says: [`Without the load the output is at ${volts(open)}`, `the 10 kΩ load lowers the output to ${volts(out)}`, out > 3 ? 'R2 needs a smaller share.' : open < 2.85 ? 'R2 needs a larger share.' : open > 3.3 ? 'Both resistors have to be much smaller, and R2 needs a smaller share.' : 'Both resistors have to be smaller. R2 may also need a slightly larger share.'] },
            { name: 'Output without the load', value: open, print: volts, pass: open <= 3.3, want: '3.3 V or less', says: [`R2 has ${v.R2} kΩ of the`, `so it gets ${volts(open)} of the 9 V.` + (inRange ? ' The output is right only while the load pulls it down.' : '')] },
            { name: 'Battery current with the load', value: mA, print: x => x.toFixed(1) + ' mA', pass: mA <= 4, want: '4 mA or less', says: [`= ${mA.toFixed(1)} mA`] }
        ];
    },
    right: [{ R1: 1.8, R2: 1 }, { R1: 2, R2: 1.1 }, { R1: 2.2, R2: 1.2 }, { R1: 2.7, R2: 1.5 }], model: { R1: 2, R2: 1.1 },
    traps: [[{ R1: 20, R2: 10 }, 'Output with the load', 'Output without the load'].slice(0, 2), [{ R1: 10, R2: 10 }, 'Output without the load'], [{ R1: 2, R2: 1 }, 'Output with the load']],
    says: own => [
        '3 V for a 10 kΩ load', 'needs about 3 V, and you have a 9 V battery', 'it acts like a load of 10 kΩ', 'it takes almost no current, as if there were no load. Even then it must not get more than 3.3 V', 'so aim a little above 3 V. Then R1 has to be a little less than twice as large as R2', 'The load lowers the output only a little if RS = R1 ∥ R2 is much smaller than 10 kΩ', 'R2 then has a little more than a third of the total.',
        `9 V ÷ 4 mA = ${num(9 / 4)} kΩ. With the load connected, R1 and R2 ∥ 10 kΩ together need at least that much`, 'It must stay at 3.3 V or less, and the load lowers it. So aim for about 3.2 V', 'from 3.2 V to about 3 V. Then RS has 0.2 V across it, and the load has 3 V', `RS = 10 kΩ × 0.2 V ÷ 3 V = ${num(10 * (3.2 - 3) / 3, 2)} kΩ`,
        `R1 gets 9 V − 3.2 V = ${num(9 - 3.2)} V and R2 gets 3.2 V, so R1 has to be 5.8 V ÷ 3.2 V = ${num((9 - 3.2) / 3.2, 2)} times as large as R2`, 'With R1 = 2 kΩ and R2 = 1.1 kΩ this fits, and RS is 2 kΩ × 1.1 kΩ ÷ 3.1 kΩ = 0.71 kΩ', `9 V × 1.1 kΩ ÷ 3.1 kΩ = ${own({ R1: 2, R2: 1.1 })[1]}`,
        `(0.71 kΩ + 10 kΩ) = ${own({ R1: 2, R2: 1.1 })[0]}`, `9 V ÷ (2 kΩ + 0.99 kΩ) = ${own({ R1: 2, R2: 1.1 })[2]}`, 'R1 = 2 kΩ and R2 = 1.1 kΩ. Three other pairs work too: 1.8 kΩ with 1 kΩ, 2.2 kΩ with 1.2 kΩ, and 2.7 kΩ with 1.5 kΩ.',
        'delivers about 3 mA, but the load gets only 3 V ÷ 10 kΩ = 0.3 mA. Lesson 7 gave one reason not to power something from a divider: the output drops. The wasted current is a second one.',
        `All of this holds for exactly 9 V and for resistors that have exactly the marked value. A new battery can give a little more. At 9.6 V the output without the load would be 9.6 V × 1.1 kΩ ÷ 3.1 kΩ = ${volts(9.6 * 1.1 / 3.1)}, and that is too much.`
    ]
},
{
    lesson: '33-9', id: 'm33l09-divider-meter', unit: 'kΩ', picture: ['9 V'], other: { meterV: 10e6 },
    grid: { R1: [10, 47, 100, 220, 470, 1000], R2: [10, 47, 100, 220, 470, 1000] },
    given: ['4.45 V to 4.55 V', '1% or less', '0.1 mA or less'],
    rows: (v, circuit) => {
        const values = { R1: kilo(v, 'R1'), R2: kilo(v, 'R2') }, s = circuit(values, p => p.key === 'meter' ? null : p), open = s.across.R2, mA = s.through['9 V'], shown = circuit(values).across.meter, low = 100 * (1 - shown / open);
        const group = x => x.toLocaleString('en-US') + ' kΩ', percent = x => +x.toPrecision(2) + '%';
        return [
            { name: 'Output without the meter', value: open, print: volts, pass: open >= 4.45 && open <= 4.55, want: '4.45 V to 4.55 V', says: [`R2 has ${group(v.R2)} of the ${group(v.R1 + v.R2)} in the loop, so it gets ${volts(open)} of the 9 V. For half of the voltage, it needs half of the resistance.`] },
            { name: 'Change caused by the meter', value: low, print: percent, pass: low <= 1, want: '1% or less', says: [`= ${volts(shown)}. That is ${percent(low)} less`] },
            { name: 'Battery current', value: mA, print: milliamps, pass: mA <= 0.1, want: '0.1 mA or less', says: [`9 V ÷ ${group(v.R1 + v.R2)} = ${milliamps(mA)}. Larger resistors take less current.`] }
        ];
    },
    right: [{ R1: 47, R2: 47 }, { R1: 100, R2: 100 }], model: { R1: 100, R2: 100 },
    traps: [[{ R1: 1000, R2: 1000 }, 'Change caused by the meter'], [{ R1: 220, R2: 220 }, 'Change caused by the meter'], [{ R1: 10, R2: 10 }, 'Battery current']],
    says: own => [
        'Half of 9 V, and a meter', 'divide the 9 V of a battery in half', 'That meter is a load of 10 MΩ', 'so that it lowers the voltage by 1% or less', `With ±1% resistors the output stays between ${Math.floor(9 * 99 / 2) / 100} V and ${Math.ceil(9 * 101 / 2) / 100} V. With ±5% resistors it can be anywhere from ${volts(9 * 0.95 / 2)} to ${volts(9 * 1.05 / 2)}.`, 'gives half of the 9 V', 'by about 1% if RS is a hundred times smaller', `9 V ÷ 0.1 mA = ${num(9 / 0.1)} kΩ. R1 and R2`,
        `half of 9 V, and that is ${num(9 / 2)} V`, `9 V ÷ 0.1 mA = ${num(9 / 0.1)} kΩ for both together, so each one needs at least ${num(9 / 0.1 / 2)} kΩ`, 'For a change of about 1%', '10,000 kΩ ÷ 100 = 100 kΩ', 'may have up to about 200 kΩ',
        '47 kΩ and 100 kΩ are both between these limits. Two 100 kΩ resistors take 9 V ÷ 200 kΩ = ' + own({ R1: 100, R2: 100 })[2], `the meter shows ${volts(solveMeter(100))}`,
        'Two 100 kΩ resistors. Two 47 kΩ resistors work too', 'by only ' + own({ R1: 47, R2: 47 })[1]
    ]
},
{
    // The meter is the load, so each reading is a circuit of its own, with the meter moved to that part.
    lesson: '33-9', id: 'm33l09-nothing-broken', parts: ['9 V', 'R1 2.2 MΩ', 'R2 2.2 MΩ'], picture: ['9 V', '2.2 megohms'],
    fault: { meter: 10e6 }, right: 'load',
    // Each wrong cause is given a size that explains the 4.05 V, with a meter that loads nothing.
    wrong: { 'r2-small': { R2: '1.8 MΩ' }, 'r1-large': { R1: '2.6889 MΩ' }, weak: { battery: '8.1 V' }, meter: { scale: 0.9 } },
    probes: (spec, s) => {
        const R = s.meter || 1e12, k = s.scale || 1, volt = parseFloat(spec.parts.find(p => p.key === 'battery').label), ohm = n => parseFloat(spec.parts.find(p => p.label === n).value) * 1e6;
        const across = (a, b) => volt * (a * R / (a + R)) / (a * R / (a + R) + b);
        return { battery: k * volt, r1: k * across(ohm('R1'), ohm('R2')), ohms: ohm('R2') / 1e6, small: k * across(2200, 2200) };
    },
    says: ({ faulty: f, working: w, others: { meter: [m] } }) => [
        `The meter shows ${num(f.r1)} V`, `Two 2.2 MΩ resistors divide ${num(f.battery)} V, so you expect ${num(w.r1)} V across R2`, `it shows ${num(f.r1)} V`, 'on a divider of two 2.2 kΩ resistors',
        `But ${num(f.r1)} V + ${num(f.r1)} V = 8.1 V, and the battery gives ${num(f.battery)} V`, `On a weak battery the meter would show less than ${num(f.battery)} V.`, 'An R2 that is too small would get less than half of the voltage. The meter would show less across R2 than across R1.',
        'An R1 that is too large would get more than half of the voltage. The meter would show more across R1 than across R2.', 'Both resistors get the same voltage, so they are equal. With 10 MΩ across one of them, two 2.2 MΩ resistors give this reading. So nothing is broken. The meter lowers each voltage that it measures.', `With real ±5% resistors the meter would show something between ${shown(2.31, 2.09)} and ${shown(2.09, 2.31)}.`, 'the resistors are a thousand times smaller',
        `shows ${num(100 * (1 - m.battery / f.battery))}% too little.`, `The battery gives its ${num(f.battery)} V, and the meter shows it correctly.`, `The battery gives its ${num(f.battery)} V, and the meter reads it correctly.`, `A meter like that would show ${num(100 * (1 - m.battery / f.battery))}% too little everywhere. On the battery it would show ${num(m.battery)} V`,
        `half of 2.2 MΩ, and that is ${num(2.2 / 2)} MΩ. The meter shows 4.5 V × 10 MΩ ÷ (1.1 MΩ + 10 MΩ) = ${num(f.r1)} V. Without the meter, the output is at ${num(w.r1)} V`
    ]
}
];

// What a 10 MΩ meter shows across R2.
const shown = (r1, r2) => { const p = r2 * 10 / (r2 + 10); return volts(9 * p / (r1 + p)); };

// The lesson's worked example: two equal resistors, given in kilohms, and a 10 MΩ meter across one of them.
function solveMeter(k) { const low = 1 / (1 / k + 1 / 10000); return 9 * low / (k + low); }

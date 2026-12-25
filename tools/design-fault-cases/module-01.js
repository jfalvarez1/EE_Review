'use strict';
// Module 1. Bias current of the LM358B: Texas Instruments SLOS068AB (October 2024), section 5.5: 10 nA typical and 35 nA
// at most at 25 °C, and 50 nA at most from -40 °C to 85 °C.
const TYPICAL = 10e-9, MOST = 35e-9, HOT = 50e-9, SOURCE = 47e3;
const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
const num = (x, n) => String(+x.toPrecision(n)), ohms = r => r < 1e6 ? num(r / 1e3, 4) + ' kΩ' : num(r / 1e6, 4) + ' MΩ';
const lost = r => 100 * (1 - r / (SOURCE + r)), high = (r, amps) => 1e3 * amps * r;      // % and mV
// A number close to its limit is printed with one more digit, and one more, until it stands on the right side of it.
const near = (x, limit, digits) => { for (let n = digits; ; n++) if (Math.sign(+x.toPrecision(n) - limit) * Math.sign(x - limit) > 0 || +x.toPrecision(n) <= limit && x <= limit) return num(x, n); };
// The bias current sees the sensor and the pull-down in parallel while the sensor is connected.
const error = r => 1e3 * MOST / (1 / SOURCE + 1 / r);
const inSeries = r => E24.some(s => [1e5, 1e6, 1e7].some(d => Math.abs(s * d / r - 1) < 1e-9));

module.exports = [{
    lesson: '1-1', id: 'm01l01-pulldown', unit: 'MΩ', picture: ['47 kilohms', '47 kΩ'], labels: ['sensor', '47 kΩ', 'pull-down = ?'],
    grid: { R: [...[0.1, 1, 10].flatMap(d => E24.map(s => +(s * d).toPrecision(3))), 0.25, 1.4, 2.3, 2.302, 2.304, 2.35, 3.2, 3.5, 4, 4.2, 4.28, 4.29, 5, 9.5].filter(x => x <= 20) },
    given: ['10 nA typical, 35 nA at most', '2% or less', '150 mV or less', 'an E24 value'],
    rows: v => {
        const r = v.R * 1e6, series = [1e5, 1e6, 1e7, 1e8].flatMap(d => E24.map(s => s * d)), ok = inSeries(r);
        const below = Math.max(...series.filter(x => x < r)), above = Math.min(...series.filter(x => x > r));
        return [
            { name: 'Signal lost to loading', value: lost(r), print: x => near(x, 2, 2) + '%', pass: lost(r) <= 2, want: '2% or less', says: [`47 kΩ ÷ (47 kΩ + ${ohms(r)}) = ${near(lost(r), 2, 2)}%. The pull-down has to be larger.`] },
            { name: 'Input with the sensor unplugged', value: high(r, MOST), print: x => near(x, 150, 3) + ' mV', pass: high(r, MOST) <= 150, want: '150 mV or less', quiet: high(r, MOST) <= 150 && lost(r) > 2,   // nearly all of the current goes through the sensor only if the pull-down is much larger
                says: high(r, MOST) <= 150 ? [`nearly all of the bias current flows through the 47 kΩ. That adds an error of only about ${error(r).toFixed(1)} mV`] : [`35 nA × ${ohms(r)} = ${near(high(r, MOST), 150, 3)} mV`,
                    high(r, TYPICAL) <= 150 ? `The typical 10 nA would give only ${num(high(r, TYPICAL), 3)} mV, but the design` : `Even the typical 10 nA would give ${num(high(r, TYPICAL), 3)} mV.`] },
            { name: 'An E24 value', value: r, print: ohms, pass: ok, want: 'an E24 value', says: ok ? [] : [`The nearest E24 values are ${ohms(below)} and ${ohms(above)}.`] }
        ];
    },
    right: [2.4, 2.7, 3, 3.3, 3.6, 3.9].map(R => ({ R })), model: { R: 3.3 },
    traps: [[{ R: 0.47 }, 'Signal lost to loading'], [{ R: 10 }, 'Input with the sensor unplugged'], [{ R: 4 }, 'An E24 value'], [{ R: 2.3 }, 'Signal lost to loading', 'An E24 value'], [{ R: 4.29 }, 'Input with the sensor unplugged', 'An E24 value']],
    says: own => [
        'A pull-down for a 47 kΩ sensor', 'a source resistance of 47 kΩ drives an LM358B. The wire from the output to the − input gives a gain of 1: the output has the same voltage as the + input. Lesson 1-2 shows why', 'hold the input near 0 V',
        'called E24: ' + E24.map(s => Math.round(s * 10)).join(', ').replace(/, 91$/, ' and 91') + ', and the same numbers times 10, 100, 1,000 and so on',
        'E24 has 2.2 MΩ and 2.4 MΩ, but not 2.3 MΩ', 'for example 1.5', 'Loading sets the smallest value, and the unplugged input sets the largest.', 'Nanoamperes times megohms give millivolts.', 'the divider from section 2',
        `If 2% is lost, 47 kΩ is 2% of the total. The total is then 47 kΩ ÷ 0.02 = ${(SOURCE / 0.02 / 1e6).toFixed(2)} MΩ, and 2.35 MΩ − 47 kΩ leaves ${((SOURCE / 0.02 - SOURCE) / 1e6).toFixed(3)} MΩ`,
        `150 mV ÷ 35 nA = ${num(0.15 / MOST / 1e6, 3)} MΩ. With the typical 10 nA you would allow ${num(0.15 / TYPICAL / 1e6, 3)} MΩ, and some boards would fail`,
        `3.3 MΩ is near the middle. It loses 47 kΩ ÷ 3.347 MΩ = ${own({ R: 3.3 })[0]}, and the unplugged input rises to 35 nA × 3.3 MΩ = ${own({ R: 3.3 })[1]}`,
        `The limit of 35 nA is for 25 °C. From −40 °C to 85 °C the data sheet allows 50 nA. If your circuit has to work in that range, the largest value falls to 150 mV ÷ 50 nA = ${num(0.15 / HOT / 1e6, 3)} MΩ, and you would choose 2.7 MΩ. A 3 MΩ resistor would leave no margin.`,
        '3.3 MΩ. With ±1% resistors, every E24 value from 2.4 MΩ to 3.9 MΩ meets the requirements at 25 °C'
    ]
}];

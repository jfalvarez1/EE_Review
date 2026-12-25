'use strict';
// Module 4. The LED of lesson 4-1 is a fixed 1.9 V from its anode to its cathode, whichever way round it is drawn.
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], LIST = E24.slice(0, -1).join(', ') + ' or 91.';
const num = (x, n) => String(+x.toPrecision(n)), beside = (x, limit, n) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const DECADES = [0.001, 0.01, 0.1, 1, 10], all = DECADES.flatMap(d => E24.map(x => +(x * d).toPrecision(3))), kilo = r => num(r, 3) + ' kΩ';
const current = (circuit, R, battery) => circuit({ R: R + ' kΩ' }, p => p.key === 'battery' ? { ...p, label: battery + ' V' } : p.key === 'led' ? { ...p, key: 'battery', label: p.value, value: undefined, rotate: ((p.rotate || 0) + 270) % 360 } : p).through.R;

module.exports = [{
    lesson: '4-1', id: 'm04l01-led-battery', unit: 'kΩ', picture: [], values: { R: '?', LED: '1.9 V' },
    grid: { R: [0.15, 0.51, 1, 1.18, 1.2, 1.27, 1.3, 1.4, 1.5, 1.6, 1.7, 1.75, 1.8, 2, 2.2, 3.3, 15] },
    given: ['6 mA or less', '3 mA or more', 'an E24 value'],
    rows: (v, circuit) => {
        const most = current(circuit, v.R, 9.5), least = current(circuit, v.R, 7), high = x => beside(x, 6, 3) + ' mA', low = x => beside(x, 3, 3) + ' mA';
        return [
            { name: 'Current with a new battery', value: most, print: high, pass: most <= 6, want: '6 mA or less', says: [`R gets 9.5 V − 1.9 V = 7.6 V, and 7.6 V ÷ ${kilo(v.R)} = ${high(most)}. A larger R lets less current through.`] },
            { name: 'Current just before the device switches off', value: least, print: low, pass: least >= 3 - 1e-6, want: '3 mA or more', says: [`R gets only 7 V − 1.9 V = 5.1 V, and 5.1 V ÷ ${kilo(v.R)} = ${low(least)}. A smaller R lets more current through.`] },
            { name: 'An E24 value', value: v.R, print: kilo, pass: all.some(x => Math.abs(x / v.R - 1) < 1e-9), want: 'an E24 value', says: [`The nearest E24 values are ${kilo(Math.max(...all.filter(x => x < v.R)))} and ${kilo(Math.min(...all.filter(x => x > v.R)))}.`] }
        ];
    },
    right: [1.3, 1.5, 1.6].map(R => ({ R })), model: { R: 1.5 },
    traps: [[{ R: 1.2 }, 'Current with a new battery'], [{ R: 1.8 }, 'Current just before the device switches off'], [{ R: 1.4 }, 'An E24 value']],
    says: (own, circuit) => [
        'A red LED and a 9 V battery', 'A small device has a 9 V battery', 'The LED drops 1.9 V. A new battery of this type gives 9.5 V, and the device switches off at 7 V. Choose R.', 'A larger current would empty the battery sooner.', 'The LED should stay easy to see until the battery is nearly empty.', 'for example 2.2',
        'LED current with a new battery, 9.5 V', 'LED current just before the device switches off, 7 V', 'The LED drops 1.9 V, and R gets the rest of the battery voltage.', 'Which R gives 6 mA with a new battery? Which R gives 3 mA at 7 V?', 'R has to be at least 7.6 V ÷ 6 mA and at most 5.1 V ÷ 3 mA.',
        `With a new battery R gets 9.5 V − 1.9 V = 7.6 V. 7.6 V ÷ 6 mA = ${num(7.6 / 6, 3)} kΩ.`, `At 7 V, R gets 7 V − 1.9 V = 5.1 V. 5.1 V ÷ 3 mA = ${num(5.1 / 3, 3)} kΩ.`, '1.3 kΩ, 1.5 kΩ and 1.6 kΩ are in this range.', `1.5 kΩ leaves room on both sides: 7.6 V ÷ 1.5 kΩ = ${own({ R: 1.5 })[0]} and 5.1 V ÷ 1.5 kΩ = ${own({ R: 1.5 })[1]}.`,
        'R = 1.5 kΩ. 1.3 kΩ and 1.6 kΩ are also in the range.', `If you calculate only with 9 V, 6 mA gives 7.1 V ÷ 6 mA = ${num(7.1 / 6, 3)} kΩ, and 1.2 kΩ looks right. But with a new battery 1.2 kΩ lets ${own({ R: 1.2 })[0]} flow.`,
        `A 5% resistor can also be too small. A 1.3 kΩ resistor that is 5% too small is ${num(1.3 * 0.95, 4)} kΩ, and 7.6 V ÷ 1.235 kΩ = ${num(current(circuit, 1.235, 9.5), 3)} mA.`, 'So take 1.5 kΩ, or a 1% resistor. This problem uses 1.9 V for the LED at every current. A real LED that drops 1.9 V at 10 mA drops a little less at 3 mA'
    ]
}];

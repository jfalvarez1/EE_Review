'use strict';
// Module 29. The width for the temperature is searched on the old chart's formula, and the drop is added up millimeter by millimeter from the resistivity of copper.
const assert = require('node:assert/strict');
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const operand = (x, f) => { let n = 3; while (n < 9 && f(+num(x, n)) !== f(x)) n++; return num(x, n); }, like = t => y => y.toFixed((t.split('.')[1] || '').length);
// The current that the chart allows for a cross-section in square mils and a rise in °C. The rise for a current is searched.
const amps = (k, rise, mils2) => k * rise ** 0.44 * mils2 ** 0.725, mils2 = W => W / 0.0254 * 1.378, search = (test, a, b) => { for (let n = 0; n < 80; n++) { const m = (a + b) / 2; if (test(m)) a = m; else b = m; } return (a + b) / 2; };
const rise = (W, I, k) => search(T => amps(k, T, mils2(W)) < I, 0, 5000), width = (I, T, k) => search(W => amps(k, T, mils2(W)) < I, 0.01, 100);
// The lesson's 0.49 mΩ for a square of 1 oz copper at 20 °C, and the 0.393% for each °C.
const square = T => 0.49 * (1 + 0.00393 * (T - 20)), drop = (W, long, I, T) => { let mv = 0; for (let mm = 0; mm < long; mm++) mv += I * square(T) / W; return mv; };
assert(Math.abs(1.72e-8 / 35e-6 * 1e3 - 0.49) < 0.005 && Math.abs(width(3, 10, 0.048) - 1.37) < 0.005);

module.exports = [{
    lesson: '29-5', id: 'm29l05-inner-trace', unit: 'mm', picture: ['2 A', '120 mm', '2.5 V', '2 A'], values: { Trace: '120 mm, W = ?' },
    grid: { W: [0.75, 0.78, 1.5, 2.03, 2.04, 2.05, 2.35, 2.4, 2.55, 2.6, 2.8, 2.95, 3.2, 5] }, given: ['10 °C or less', '50 mV or less', '3.0 mm or less'],
    rows: v => {
        const T = rise(v.W, 2, 0.024), mv = drop(v.W, 120, 2, 35), H = x => beside(x, 10) + ' °C', D = x => beside(x, 50) + ' mV', cold = drop(v.W, 120, 2, 20), other = Math.round(rise(v.W, 2, 0.048)), outer = `With 0.048, the constant for an outer layer, the rise would be about ${other} °C. The old formula has 0.024 for an inner layer.`, R = operand(mv / 2, y => like(D(mv).split(' ')[0])(2 * y));
        return [
            { name: 'Temperature rise', value: T, print: H, pass: T <= 10, want: '10 °C or less', says: ['A larger W keeps the trace cooler.', ...(other <= 10 && v.W < 1 ? [outer] : [])], omits: other <= 10 && v.W < 1 ? [] : ['With 0.048'] },
            { name: 'Voltage drop', value: mv, print: D, pass: mv <= 50, want: '50 mV or less', says: [`120 mm ÷ ${v.W} mm = ${operand(120 / v.W, y => like(R)(y * square(35)))} squares, and each has 0.519 mΩ.`, `2 A × ${R} mΩ = ${D(mv)}. A larger W lowers the drop.`, ...(cold <= 50 && mv > 50 ? [`With copper at 20 °C it would be ${num(cold)} mV.`] : [])], omits: cold <= 50 ? [] : ['With copper at 20'] },
            { name: 'Width', value: v.W, print: x => x + ' mm', pass: v.W <= 3, want: '3.0 mm or less', says: ['The vias leave room for 3.0 mm. A smaller W fits between them.'] }
        ];
    },
    right: [{ W: 2.55 }, { W: 2.6 }, { W: 2.8 }, { W: 2.95 }], model: { W: 2.8 }, margins: [{ W: 0.9 }],
    traps: [[{ W: 0.78 }, 'Temperature rise', 'Voltage drop'], [{ W: 2.04 }, 'Voltage drop'], [{ W: 2.4 }, 'Voltage drop'], [{ W: 3.2 }, 'Width']],
    says: own => {
        const m = own({ W: 2.8 }), least = width(2, 10, 0.024), area = mils2(least), forDrop = square(35) * 120 / 25;
        assert(rise(2.04, 2, 0.024) <= 10 && rise(2.03, 2, 0.024) > 10 && drop(2.5, 120, 2, 35) <= 50 && drop(2.49, 120, 2, 35) > 50 && 0.02 * 2500 === 50 && Math.abs(square(35) - 0.519) < 5e-4);
        return [
            '2 A through a 120 mm trace', 'A regulator feeds a load of 2 A from a 2.5 V rail. The trace to the load is 120 mm long, on an inner layer with 1 oz copper, 35 µm thick.', 'Use the old IPC-2221 formula for the temperature. Calculate the drop for copper at 35 °C, which is air at 25 °C plus a rise of 10 °C.', 'The current returns through a ground plane, and you can ignore the drop there.', 'This exercise is for paper only.', 'This is 2% of 2.5 V.', 'The vias on both sides leave no more room.', 'for example 1',
            'What is k for an inner layer?', 'How wide does the trace have to be for a rise of 10 °C?', 'The resistance of the whole trace can be 50 mV ÷ 2 A = 25 mΩ at most.', 'Copper at 35 °C has a higher resistance than at 20 °C. One square of 1 oz copper then has 0.49 mΩ × (1 + 0.00393 × 15) = 0.519 mΩ.',
            `With k = 0.024, 2 A and 10 °C, the formula gives ${num(area)} square mils. In 1 oz copper that is ${num(area / 1.378)} mil, or ${num(least, 4)} mm. So the trace needs at least 2.04 mm.`, '50 mV ÷ 2 A = 25 mΩ.', `At 35 °C one square has 0.519 mΩ. The width has to be at least 0.519 mΩ × 120 mm ÷ 25 mΩ = ${num(forDrop, 4)} mm.`, 'Any width from 2.5 mm to 3.0 mm is right.', '2.8 mm leaves room for a trace that comes out narrower than drawn.',
            `W = 2.8 mm. The trace has 0.519 mΩ × 120 mm ÷ 2.8 mm = ${num(square(35) * 120 / 2.8)} mΩ and drops ${m[1]}. By the old formula it gets ${num(rise(2.8, 2, 0.024), 2)} °C warmer.`, `The voltage drop sets the width here. 2.04 mm is enough for the temperature, but such a trace drops ${num(drop(2.04, 120, 2, 35))} mV.`,
            `2.4 mm looks right if you calculate with copper at 20 °C, because the drop is then ${num(drop(2.4, 120, 2, 20))} mV. At 35 °C it is ${own({ W: 2.4 })[1]}.`, `If the trace comes out 10% narrower than drawn, 2.8 mm still keeps the drop at ${num(drop(2.52, 120, 2, 35))} mV.`, `One board maker lists at least 24.9 µm for 1 oz copper. Even at the full width of 2.8 mm the trace then drops ${num(drop(2.8, 120, 2, 35) * 35 / 24.9)} mV, so a real design would use 2 oz copper or a copper plane here.`, 'Newer tests show that inner traces run about as warm as outer ones, or a little cooler.', 'So the 10 °C limit needs less than the 2.04 mm from the old formula.'
        ];
    }
}];

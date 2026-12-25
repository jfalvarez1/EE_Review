'use strict';
// Module 17. The steps of a converter are counted, and the filter is solved as a chain of its poles, so no formula of the page is used here.
const assert = require('node:assert/strict');
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const REFS = [1.8, 2.048, 2.5, 3, 4.096], BITS = [10, 12, 13, 14, 16];

// 17-9. The poles of a Butterworth filter lie evenly on a half circle with the radius fc. The loss is the product of the distances from jf to each pole, divided by fc to the power of n.
const loss = (f, fc, n) => {
    let db = 0;
    for (let k = 1; k <= n; k++) { const a = Math.PI * (2 * k + n - 1) / (2 * n), re = fc * Math.cos(a), im = fc * Math.sin(a); db += 20 * Math.log10(Math.hypot(re, f - im) / fc); }
    return db;
};
// The frequency range up to 100 kHz is searched for the first one that lands in the band after sampling at fs.
const folds = (fs, band) => { for (let f = fs / 2; f < fs; f += 0.5) if (Math.abs(f - fs) <= band) return f; };
const edge = (test, a, b) => { for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if (test(m)) a = m; else b = m; } return a; };
assert(Math.abs(loss(24, 24, 4) - 3.0103) < 1e-3);
// A real filter of order 4: two Sallen-Key stages, each with two resistors, two capacitors and an amplifier with the given gain. The node voltages are solved for every
// combination of parts that are off by their whole tolerance. Gives the range of the loss in dB at f.
const built = (f, fc, r, c, equal) => {
    const w = 2 * Math.PI * f, mul = ([a, b], [x, y]) => [a * x - b * y, a * y + b * x], list = [];
    for (let k = 0; k < 256; k++) {
        let db = 0;
        for (const [stage, angle] of [[0, 67.5], [1, 22.5]]) {
            const off = n => k >> 4 * stage + n & 1 ? 1 : -1, Q = 1 / (2 * Math.cos(angle * Math.PI / 180)), R = 1e4, C = 1 / (2 * Math.PI * fc * R);
            const g1 = 1 / (R * (1 + r * off(0))), g2 = 1 / (R * (1 + r * off(1))), gain = equal ? 3 - 1 / Q : 1, up = w * (equal ? 1 : 2 * Q) * C * (1 + c * off(2)), down = w * C / (equal ? 1 : 2 * Q) * (1 + c * off(3));
            // y is the second node, and the output is gain × y. (g2 + j down) y = g2 x. The first node: g1 (in - x) = g2 (x - y) + j up (x - gain y). With y = 1, in is the loss, counted from 0 Hz.
            const x = [1, down / g2], a = [g2 * (x[0] - 1), g2 * x[1]], b = mul([0, up], [x[0] - gain, x[1]]), whole = [x[0] + (a[0] + b[0]) / g1, x[1] + (a[1] + b[1]) / g1];
            db += 20 * Math.log10(Math.hypot(...whole));
        }
        list.push(db);
    }
    return [Math.min(...list), Math.max(...list)];
};
for (const f of [5, 8, 95]) for (const equal of [false, true]) for (const x of built(f, 8, 0, 0, equal)) assert(Math.abs(x - loss(f, 8, 4)) < 1e-9);

// 17-11. CFLT at 5 V and an empty Cs of 30 pF. The dip follows from the charge that both share. The time is where the error falls below a quarter of an LSB, found by walking down the curve.
// With a switch resistance the two capacitors are solved together, in small steps. `seen` is the dip that really shows at the pin.
const kick = (R, C, Ron) => {
    const V = 5, Cs = 30, quarter = V / 2 ** 18, after = V * C / (C + Cs), dip = V - after, tau = R * (C + Cs) / 1e3;
    let halvings = 0, left = dip;
    while (left / 2 > quarter) { left /= 2; halvings++; }
    const count = halvings * Math.LN2 + Math.log(left / quarter), out = { dip: dip * 1e3, tau, count, time: tau * count };
    if (!Ron) return out;
    let p = V, s = 0, t = 0, low = V;
    const slope = (p, s) => [((V - p) / R - (p - s) / Ron) / C * 1e3, (p - s) / Ron / Cs * 1e3], h = Math.min(0.02, Ron * 30 / 1e3 / 4);
    if (Ron < 1) { p = s = after; low = after; }
    while (Math.max(V - s, V - p) > quarter && t < 2e4) {
        if (Ron < 1) { p = s = V - (V - p) * Math.exp(-0.02 / tau); t += 0.02; continue; }
        const a = slope(p, s), b = slope(p + h / 2 * a[0], s + h / 2 * a[1]), c = slope(p + h / 2 * b[0], s + h / 2 * b[1]), d = slope(p + h * c[0], s + h * c[1]);
        p += h / 6 * (a[0] + 2 * b[0] + 2 * c[0] + d[0]); s += h / 6 * (a[1] + 2 * b[1] + 2 * c[1] + d[1]); t += h; low = Math.min(low, p);
    }
    return { ...out, real: t, seen: (V - low) * 1e3 };
};

module.exports = [{
    lesson: '17-2', id: 'm17l02-bits-and-reference', unit: { Vref: 'V', N: 'bits' }, picture: ['0 V', '2.0 V', '0 V', '2.0 V'], values: { Vref: '?' }, described: 'an output of 0 V to 2.0 V',
    grid: { Vref: REFS, N: BITS }, given: ['2.0 V or more', '0.3 mV or less'],
    rows: v => {
        const steps = 2 ** v.N, step = v.Vref / steps * 1e3, S = x => beside(x, 0.3) + ' mV';
        return [
            { name: 'Reference voltage', value: v.Vref, print: x => x + ' V', pass: v.Vref >= 2, want: '2.0 V or more', says: [`The sensor gives up to 2.0 V. Above ${v.Vref} V the code stays at its highest value. A larger Vref covers the whole range.`] },
            { name: 'One step', value: step, print: S, pass: step <= 0.3, want: '0.3 mV or less', quiet: step <= 0.3 && (v.N <= 13 || v.Vref < 2), remark: step <= 0.3 && v.N > 13 && v.Vref >= 2, says: step <= 0.3 ? ['With 2.048 V, 13 bits are enough for an ideal converter.'] : [`${v.Vref} V ÷ ${steps} = ${S(step)}.`, v.Vref > 2.048 ? 'A smaller Vref or a larger N gives smaller steps.' : 'A larger N gives smaller steps.'] }
        ];
    },
    right: REFS.flatMap(Vref => BITS.map(N => ({ Vref, N }))).filter(v => v.Vref > 2 && (v.N >= 14 || v.N === 13 && v.Vref === 2.048)), model: { Vref: 2.048, N: 13 },
    traps: [[{ Vref: 4.096, N: 13 }, 'One step'], [{ Vref: 2.048, N: 12 }, 'One step'], [{ Vref: 1.8, N: 14 }, 'Reference voltage'], [{ Vref: 2.5, N: 13 }, 'One step']],
    says: own => {
        const [, m] = own({ Vref: 2.048, N: 13 }), [, t] = own({ Vref: 4.096, N: 13 }), mv = parseFloat(m); assert(mv / 10 === 0.025 && 2.048 / 2 ** 11 === 0.001 && 2 / 4.096 < 0.5 && 2048 / 2 ** 12 > 0.3 && 2048 / 2 ** 13 <= 0.3);
        return [
            'A sensor with 10 mV for each °C', 'Treat the converter as ideal.', 'A sensor gives 10 mV for each °C. It measures from 0 °C to 200 °C, so its output goes from 0 V to 2.0 V.', 'The reading has to show changes of 0.03 °C.', 'The sensor gives 0.3 mV for 0.03 °C.',
            'This converter measures from 0 V up to its reference voltage, and the sensor goes up to 2.0 V.', 'The converter divides the range from 0 V to Vref into 2^N steps. If Vref is much higher than 2.0 V, the sensor uses only a part of this range.', 'Divide this Vref by 0.3 mV.', 'The sensor gives 10 mV for 1 °C, so 0.03 °C is 0.3 mV.', 'It has to be at least 2.0 V.', 'The lowest one that fits is 2.048 V, and it gives the smallest steps.',
            `2.048 V ÷ 0.3 mV = ${num(2048 / 0.3, 4)}, so you need at least ${num(2048 / 0.3, 4)} steps. 12 bits give ${2 ** 12} steps, and 13 bits give ${2 ** 13}.`,
            `Vref = 2.048 V and 13 bits. One step is 2.048 V ÷ 8192 = ${m}, or 0.025 °C.`, `With 4.096 V and 13 bits, one step is ${t}.`, `If you divide the 2.0 V of the sensor by 8192, you get ${num(2000 / 8192)} mV, which looks fine.`, 'But the 8192 steps cover all of the 4.096 V, and the sensor uses less than half of them.',
            '14 or 16 bits also meet the limit with every reference above 2.0 V in the list.', 'If one bit is lost, 13 bits are no longer enough, but 14 bits with 2.048 V still are.', 'Vref = 2.048 V also gives round steps, because the number of steps is always a power of 2.', 'With 2.048 V and 11 bits, one step would be exactly 1 mV.'
        ];
    }
},
{
    lesson: '17-9', id: 'm17l09-antialias', unit: { n: '', fc: 'kHz' }, picture: ['12 bits', '100 kS/s', '12 bits', '100 kS/s'], values: {}, described: 'a converter with 12 bits that takes 100 kS/s',
    grid: { n: [2, 3, 4, 5, 6], fc: [5, 5.8, 6.1, 6.6, 8, 8.5, 10, 11.1, 11.5, 12, 16, 18, 20, 24] }, given: ['0.5 dB or less', '74 dB or more'],
    rows: v => {
        // The order is a whole number, also where the test moves every value by 1%.
        const n = Math.round(v.n), high = folds(100, 5), near = loss(5, v.fc, n), far = loss(high, v.fc, n), tiny = x => x < 0.001 ? 'less than 0.001 dB' : null, A = x => tiny(x) || beside(x, 0.5) + ' dB', B = x => tiny(x) || beside(x, 74) + ' dB', apart = n < 4 ? `Order ${n} cannot meet both limits. Choose a higher order.` : null;
        return [
            { name: 'Loss at 5 kHz', value: near, print: A, pass: near <= 0.5, want: '0.5 dB or less', quiet: near <= 0.5 && loss(5, v.fc * 0.94, n) <= 0.5, remark: near <= 0.5 && loss(5, v.fc * 0.94, n) > 0.5,
              says: near <= 0.5 ? ['Real parts can move the corner by 6%. With a corner 6% lower, this loss would be above 0.5 dB.'] : ['A larger fc moves the corner away from the band and lowers this loss.', ...(v.fc === 5 ? ['The table in this lesson puts the corner at the end of the band too, but it allows 3 dB there.'] : [])] },
            { name: 'Loss at the first frequency that folds into the band', value: far, print: B, pass: far >= 74, want: '74 dB or more', quiet: far >= 74 && !(n > 4 && near <= 0.5) && loss(high, v.fc * 1.06, n) >= 74, remark: far >= 74 && (n > 4 && near <= 0.5 || loss(high, v.fc * 1.06, n) < 74), omits: near > 0.5 ? ['Order 4 is enough'] : [],
              says: far >= 74 ? [...(n > 4 && near <= 0.5 ? ['Order 4 is enough for this task.'] : []), ...(loss(high, v.fc * 1.06, n) < 74 ? ['Real parts can move the corner by 6%. With a corner 6% higher, this loss would be below 74 dB.'] : [])] : [`A signal at 100 kHz − 5 kHz = ${high} kHz shows up at 5 kHz. At ${high} kHz this filter takes only ${B(far)} off.`, apart || 'A smaller fc raises this loss.'] }
        ];
    },
    right: [[4, [6.6, 8, 8.5, 10, 11.1]], [5, [6.6, 8, 8.5, 10, 11.1, 11.5, 12, 16]], [6, [6.1, 6.6, 8, 8.5, 10, 11.1, 11.5, 12, 16, 18, 20]]].flatMap(([n, list]) => list.map(fc => ({ n, fc }))),
    model: { n: 4, fc: 8 }, margins: [{ fc: 0.94 }, { fc: 1.06 }],
    traps: [[{ n: 4, fc: 5 }, 'Loss at 5 kHz'], [{ n: 4, fc: 6 }, 'Loss at 5 kHz'], [{ n: 2, fc: 8.5 }, 'Loss at the first frequency that folds into the band'], [{ n: 4, fc: 20 }, 'Loss at the first frequency that folds into the band'], [{ n: 3, fc: 5 }, 'Loss at 5 kHz'], [{ n: 3, fc: 8 }, 'Loss at the first frequency that folds into the band']],
    says: own => {
        const m = own({ n: 4, fc: 8 }), low = n => edge(fc => loss(5, fc, n) > 0.5, 1, 90), high = n => edge(fc => loss(95, fc, n) >= 74, 1, 90), K = x => num(x) + ' kHz', [, most] = built(5, 8, 0.01, 0.05), [, less] = built(5, 8, 0.01, 0.02), [least] = built(95, 8, 0.01, 0.05), inside = fc => loss(5, fc, 4) <= 0.5 && loss(95, fc, 4) >= 74, at3 = own({ n: 3, fc: 5 }), calc = own({ n: 4, fc: 6 });
        assert(inside(6.51) && inside(11.2) && !inside(6.5) && !inside(11.3) && inside(8 * 0.94) && inside(8 * 1.06) && least > 83.8 && less < 0.4 && built(5, 8, 0.01, 0.02, true)[1] > 0.5 && built(95, 8, 0.01, 0.02)[0] > 83.8 && Math.abs(10 ** 0.05 - 1 - 0.122) < 5e-4 && Math.abs(low(3) - 5 / (10 ** 0.05 - 1) ** (1 / 6)) < 1e-6 && Math.abs(high(3) - 95 / (10 ** 7.4 - 1) ** (1 / 6)) < 1e-6);
        assert(low(3) > high(3) && low(4) < high(4) && Math.abs(1 - 10 ** (-0.5 / 20) - 0.06) < 0.005 && Math.abs(1 - 10 ** (-3.01 / 20) - 0.29) < 0.005 && loss(50, 5, 3) < 74);
        return [
            '100 kS/s and a signal band of 5 kHz', 'A 12-bit converter takes 100 kS/s.', 'The signal band goes from 0 Hz to 5 kHz. Unwanted signals start at 50 kHz and can be as large as the full range of the converter.', 'A loss of 0.5 dB takes about 6% off the voltage.', 'This is the ideal signal-to-noise ratio of 12 bits.', 'What is the lowest frequency above 50 kHz that shows up at 5 kHz after sampling?',
            '100 kHz − 5 kHz = 95 kHz, so 95 kHz shows up at 5 kHz.', '6.02 × 12 + 1.76 dB = 74 dB', 'takes 10 × log(1 + (f ÷ fc)^2n ) dB off', 'Loss at 5 kHz', 'for example 30', 'Frequencies from 50 kHz to 95 kHz show up above the band', 'Find the loss that 12 bits need there.', 'For a loss of exactly 0.5 dB at 5 kHz, (5 kHz ÷ fc)^6 is 10^0.05 − 1 = 0.122. What is fc? Does this filter also meet the limit at the frequency from the first hint?',
            'The signal band ends at 5 kHz.', `For 0.5 dB at 5 kHz, (5 kHz ÷ fc)^6 is 10^0.05 − 1 = 0.122, so the corner has to be at ${K(low(3))} or higher. For 74 dB at 95 kHz, (95 kHz ÷ fc)^6 is 10^7.4 − 1, so it has to be at ${K(high(3))} or lower.`, 'Now the corner can be anywhere from 6.51 kHz to 11.2 kHz. 8 kHz leaves room on both sides.', 'Start with order 3.', 'Try order 3.', 'Try order 4.',
            `Order 4 with fc = 8 kHz. The loss is ${m[0]} at 5 kHz and ${m[1]} at 95 kHz.`, 'Take two Sallen-Key stages with unity gain, ideal op-amps and 1% resistors.', 'Stages with a higher gain are more sensitive to their parts, as Lesson 2-3 explains.', `With 5% capacitors the loss at 5 kHz can reach ${num(most, 1)} dB, more than the 0.5 dB allowed here. With 2% capacitors it stays below 0.4 dB, so this filter needs them. The loss at 95 kHz is at least ${num(least)} dB in both cases.`,
            `With the corner at 5 kHz, order 3 already reaches ${at3[1]} at 95 kHz. But a signal at 5 kHz then loses ${num(loss(5, 5, 3), 2)} dB, about 29% of its voltage.`, `The calculator in this lesson puts the corner at 1.2 × 5 kHz = 6 kHz. With order 4 the signal then loses ${num(parseFloat(calc[0]), 2)} dB at 5 kHz, more than this task allows.`
        ];
    }
},
{
    lesson: '17-11', id: 'm17l11-kickback', unit: { R: 'Ω', C: 'pF' }, picture: ['30 pF'], labels: ['pin', 'amplifier'], values: { RFLT: '?', CFLT: '?', Cs: '30 pF' }, described: 'the sampling capacitor Cs, 30 pF',
    grid: { R: [10, 15, 22, 33, 47, 68, 100], C: [220, 330, 470, 680, 1000, 1500] }, given: ['250 mV or less', '250 ns or less', '20 Ω or more'],
    rows: v => {
        const { dip, time, tau, count } = kick(v.R, v.C), mV = beside(dip, 250) + ' mV', ns = x => beside(x, 250) + ' ns';
        return [
            { name: 'Largest dip at the pin', value: dip, print: x => beside(x, 250) + ' mV', pass: dip <= 250, want: '250 mV or less', says: [`5 V × 30 ÷ (${v.C} + 30) = ${mV}. A larger CFLT makes the dip smaller.`] },
            { name: 'Time to settle', value: time, print: ns, pass: time <= 250, want: '250 ns or less', says: [`One time constant is ${v.R} Ω × ${v.C + 30} pF = ${num(tau)} ns, and this dip needs ${num(count)} of them.`, 'A smaller RFLT settles sooner. A smaller CFLT does too, but it makes the dip larger.'] },
            { name: 'RFLT', value: v.R, print: x => x + ' Ω', pass: v.R >= 20, want: '20 Ω or more', says: ['CFLT takes phase margin away from the amplifier. A larger RFLT gives some of it back.'] }
        ];
    },
    right: [{ R: 22, C: 680 }, { R: 22, C: 1000 }, { R: 33, C: 680 }], model: { R: 33, C: 680 }, margins: [{ C: 0.95 }, { C: 1.05 }, { C: 1.05, R: 1.01 }],
    traps: [[{ R: 47, C: 680 }, 'Time to settle'], [{ R: 22, C: 1500 }, 'Time to settle'], [{ R: 33, C: 470 }, 'Largest dip at the pin'], [{ R: 15, C: 680 }, 'RFLT'], [{ R: 68, C: 330 }, 'Largest dip at the pin']],
    says: own => {
        const m = own({ R: 33, C: 680 }), big = own({ R: 22, C: 1500 }), k = kick(33, 680), b = kick(22, 1500), quarter = 5 / 2 ** 18 * 1e6, extra = kick(33, 680, 50).real - kick(33, 680, 1e-3).real;
        // The circuit with a switch of 50 Ω, solved without the shortcut, has to agree about every pair of values in the lists.
        for (const R of [10, 15, 22, 33, 47, 68, 100]) for (const C of [220, 330, 470, 680, 1000, 1500]) { const e = kick(R, C, 50); assert((e.time <= 250) === (e.real <= 250), `17-11: the switch changes the verdict for ${R} Ω and ${C} pF`); assert(e.real > e.time && e.real < e.time + 7 && e.seen < e.dip); }
        assert(Math.abs(extra - 3.5) < 0.3 && Math.abs(kick(33, 680, 1e-3).real - k.time) < 0.3 && 5 * 30 / (570 + 30) === 0.25 && 5 * 0.05 === 0.25);
        return [
            'Two channels and 250 ns', 'A 16-bit converter measures from 0 V to 5 V. Its sampling capacitor Cs has 30 pF, and its switch S stays closed for 250 ns.', 'A multiplexer connects two signals to the amplifier in turn, one at 0 V and one at 5 V. It switches over right after each sample, and the pin has settled before S closes again. Leave out the resistance of the switch.', 'This is 5% of the 5 V between the two channels.',
            `When S opens, the error must be below a quarter of an LSB. That is 5 V ÷ 2^18 = ${num(quarter)} µV.`, 'this amplifier can ring.', 'Cs is empty and CFLT is at 5 V.', 'The dip is at most 5 V × Cs ÷ (CFLT + Cs).', 'The time constant is RFLT × (CFLT + Cs).', `The number of time constants is ln(dip ÷ ${num(quarter)} µV).`,
            '250 mV is 1/20 of 5 V. So CFLT + Cs has to be at least 20 × 30 pF = 600 pF, and CFLT at least 570 pF. The next value in the list is 680 pF.', `5 V × 30 ÷ (680 + 30) = ${m[0]}.`, `ln(${m[0]} ÷ ${num(quarter)} µV) = ${num(k.count)}.`,
            `250 ns ÷ ${num(k.count)} = ${num(250 / k.count, 2)} ns for one time constant. ${num(250 / k.count, 2)} ns ÷ 710 pF = ${num(+num(250 / k.count, 2) / 0.71, 2)} Ω, so 22 Ω and 33 Ω fit.`,
            `680 pF with 33 Ω. The dip is at most ${m[0]}, and the error is below a quarter of an LSB after ${m[1]}. 22 Ω works with 680 pF and with 1000 pF. With 680 pF, 33 Ω keeps more distance from ringing, and 22 Ω settles sooner and adds less distortion.`, 'Calculate the dip for 680 pF.', `A 1500 pF capacitor makes the dip only ${num(parseFloat(big[0]), 2)} mV, but with 22 Ω it needs ${big[1]}. One time constant is ${num(b.tau / kick(22, 680).tau)} times as long as with 680 pF, and the number of time constants falls only from ${num(k.count)} to ${num(b.count)}.`,
            `A switch with 50 Ω makes the dip smaller, because Cs charges more slowly. It also adds about 4 ns, which leaves about ${250 - parseFloat(m[1]) - 4} ns for a real amplifier.`
        ];
    }
}];

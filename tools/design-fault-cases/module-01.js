'use strict';
// Module 1. Bias current of the LM358B: Texas Instruments SLOS068AB (October 2024), section 5.5: 10 nA typical and 35 nA
// at most at 25 °C, and 50 nA at most from -40 °C to 85 °C.
// Gain-bandwidth product and slew rate of the plain LM358: the same data sheet, sections 5.7 and 5.8: 0.7 MHz and 0.3 V/µs, both typical.
// Output of the plain LM358, section 5.7: at a supply of 5 V it reaches up to 1.5 V below the plus supply.
// LM741: Texas Instruments SNOSC25D (October 2015), section 6.5: 1 mV, 80 nA and 20 nA typical, and 5 mV at most, at 25 °C.
// LM741C, section 6.7: 2 mV typical and 6 mV at most. The order list of 10-Nov-2025 at its end names only LM741C parts.
const assert = require('node:assert/strict'), { solve } = require('../lesson-numbers'), { pinsOf } = require('../check-diagram-nets');
const TYPICAL = 10e-9, MOST = 35e-9, HOT = 50e-9, SOURCE = 47e3;
const E24 = [1, 1.1, 1.2, 1.3, 1.5, 1.6, 1.8, 2, 2.2, 2.4, 2.7, 3, 3.3, 3.6, 3.9, 4.3, 4.7, 5.1, 5.6, 6.2, 6.8, 7.5, 8.2, 9.1];
const num = (x, n) => String(+x.toPrecision(n)), ohms = r => r < 1e6 ? num(r / 1e3, 4) + ' kΩ' : num(r / 1e6, 4) + ' MΩ';
const lost = r => 100 * (1 - r / (SOURCE + r)), high = (r, amps) => 1e3 * amps * r;      // % and mV
// A number close to its limit is printed with one more digit, and one more, until it stands on the right side of it: 1.999 and not 2 for a limit of 2.
const near = (x, limit, digits) => { let n = digits; while (n < 16 && Math.sign(+x.toPrecision(n) - limit) !== Math.sign(x - limit)) n++; return num(x, n); };
// The bias current sees the sensor and the pull-down in parallel while the sensor is connected.
const error = r => 1e3 * MOST / (1 / SOURCE + 1 / r);
// Lesson 1-1, solved from its drawing. First 1,000 V from the sensor and no bias current, then no sensor and the largest bias current.
const pulldown = (circuit, R) => {
    const parts = unplugged => p => p.name === 'Rs' ? (unplugged ? null : { ...p, value: '47 kΩ' }) : p.name === 'Rpd' ? { ...p, value: R + ' MΩ' } : p.name === 'vout' ? { ...p, label: 'Vout' } : p, ports = { Vout: null };
    return { lost: 100 - circuit({}, parts(false), { source: 1000, ports }).at(300, 75) / 10, high: Math.abs(circuit({}, parts(true), { source: 1000, ports, opamp: { plus: 1e3 * MOST } }).at(300, 75)) };
};
const inSeries = r => E24.some(s => [1e5, 1e6, 1e7].some(d => Math.abs(s * d / r - 1) < 1e-9));

const OPEN = '1000000 MΩ', SHORT = '0.000001 Ω', minus = s => s.replace('-', '−'), kilo = (r, n = 4) => num(r, n) + ' kΩ', cents = x => (x + 1e-9).toFixed(2) + ' V';
const partOf = (spec, label) => parseFloat(spec.parts.find(p => p.label === label).value);
// The inverting amplifier of lessons 1-2 and 1-5: the input at (35,110), the − input at (145,110), the + input at (145,130), the output at (255,120).
const inverting = (spec, input, opamp, held) => { const s = solve(spec, { ports: { Vin: input, Vout: null }, opamp: { limit: 14, ...opamp } }, held); return { plus: s.at(145, 130), minus: s.at(145, 110), out: s.at(255, 120) }; };
// Lesson 1-5: every direction that the offset voltage and the offset current can have, and the largest output of them.
const LM741 = { offset: 1e-3, bias: 80e-9, difference: 20e-9 };
const largest = (circuit, v, part = LM741) => Math.max(...[1, -1].flatMap(a => [1, -1].map(b => 1e3 * Math.abs(circuit({ R1: v.R1 + ' kΩ', Rf: (v.Rf || 20 * v.R1) + ' kΩ', Rcomp: v.Rcomp ? v.Rcomp + ' kΩ' : SHORT }, undefined,
    { ports: { Vin: 0, Vout: null }, opamp: { offset: a * part.offset, plus: part.bias + b * part.difference / 2, minus: part.bias - b * part.difference / 2 } }).at(255, 120)))));
// Lesson 1-3: the triangle in its steady state. Rf and C pull the output towards ±top, and it turns around every half period.
const integrator = (circuit, v) => {
    const C = parseFloat(circuit.value('C')) * 1e-9, half = 0.5e-3, top = Math.abs(circuit({ Rin: v.Rin + ' kΩ', Rf: v.Rf + ' kΩ' }, undefined, { ports: { Vin: 0.5, Vout: null }, capacitor: 1e18 }).at(255, 186));
    const left = Math.exp(-half / (v.Rf * 1e3 * C)), gain = top / 0.5, at = f => gain / Math.hypot(1, 2 * Math.PI * f * v.Rf * 1e3 * C);
    let lo = 0, hi = 1e7; for (let k = 0; k < 200; k++) { const f = (lo + hi) / 2; if (at(f) > gain / Math.SQRT2) lo = f; else hi = f; }
    return { swing: 2 * top * (1 - left) / (1 + left), ideal: 0.5 / (v.Rin * 1e3) * half / C, gain, corner: lo };
};
const ohmsOf = s => { const [x, u] = s.split(' '); return x * { 'MΩ': 1e3, 'kΩ': 1, 'Ω': 1e-3 }[u]; };     // in kΩ
// One error of the LM741 circuit by itself, with R1 = 10 kΩ, in mV.
const alone = (circuit, part, Rcomp) => +num(largest(circuit, { R1: 10, Rcomp }, { offset: 0, bias: 0, difference: 0, ...part }), 3);
// A triangle just outside its limits is printed with one more digit.
const triangle = x => (x < 1.75 || x > 2.25) && +(x + 1e-9).toFixed(2) >= 1.75 && +(x + 1e-9).toFixed(2) <= 2.25 ? x.toFixed(3) + ' V' : cents(x);
// Lesson 1-4. The open-loop gain is 0.7 MHz / f and lags by 90°, and 1/gain of the output comes back. In kHz.
const bandwidth = gain => { const at = f => 1 / Math.hypot(1 / gain, f / 700); let lo = 0, hi = 1e6; for (let k = 0; k < 200; k++) { const f = (lo + hi) / 2; if (at(f) > gain / Math.SQRT2) lo = f; else hi = f; } return lo; };
// The largest step of a 20 kHz sine in 1 ns, in V/µs.
const steepest = peak => { let most = 0; for (let k = -100; k < 100; k++) { const w = 2 * Math.PI * 20e3 * 1e-9, step = peak * (Math.sin(w * (k + 1)) - Math.sin(w * k)); most = Math.max(most, step * 1e3); } return most; };
const once = f => { const seen = new Map(); return (v, circuit) => { const k = JSON.stringify(v) + circuit.values; if (!seen.has(k)) seen.set(k, f(v, circuit)); return seen.get(k); }; };

// Lesson 1-18: LM358 12 V 20 kHz 3.0 Vpp unity-gain buffer ODE (TI SLOA277B: GBW = 0.7 MHz, SR = 0.3 V/µs, 3 VBE = 2.0 V, Isink = 40 µA).
const lm358Fault = (spec, s) => {
    const op = spec.parts.find(p => p.key === 'opamp'), pins = pinsOf(op), neg = pins.find(p => p.name === 'in_neg'), out = pins.find(p => p.name === 'out');
    const negFb = spec.wires.some(w => w.some(([x, y]) => x === neg.x && y === neg.y) && w.some(([x, y]) => x === 165 && y === out.y));
    const vcc = s.vcc || 12.0, voh = vcc - 1.5, sr = s.sr || 0.3, gbw = 0.7, classAB = Boolean(s.classAB);
    if (!negFb) return { shelf: 0, vcc, vinmin: (s.vMid !== undefined ? s.vMid : 4.0) - 1.5 };
    const v2be = classAB ? 0.0 : 1.35, vbe = classAB ? 0.0 : 0.65, vMid = s.vMid !== undefined ? s.vMid : 4.0, amp = 1.5;
    const vFree = vMid - 40e-6 * 10e3, dt = 0.02, warm = 2500, rec = 5000;
    const voutOf = vd => classAB ? vd : ((vd - v2be > vFree) ? (vd - v2be) : ((vd + vbe < vFree) ? (vd + vbe) : vFree));
    let vd = vMid + v2be, deadUs = 0;
    for (let i = 0; i <= warm + rec; i++) {
        const t = (i - warm) * dt, vin = vMid + amp * Math.sin(2 * Math.PI * 0.02 * t), vo = voutOf(vd);
        const slope = vin < -0.30 ? sr : Math.max(-sr, Math.min(sr, 2 * Math.PI * gbw * (Math.min(voh, Math.max(0, vin)) - vo)));
        if (i >= warm && !classAB && Math.abs(vo - vFree) < 1e-6 && Math.abs(vin - vFree) > 0.02) deadUs += dt;
        vd = Math.max(0, Math.min(voh + v2be, vd + slope * dt));
    }
    return { shelf: deadUs / 4, vcc, vinmin: vMid - amp };
};

module.exports = [{
    lesson: '1-1', id: 'm01l01-pulldown', unit: 'MΩ', picture: ['47 kilohms', '47 kΩ'], labels: ['sensor', '47 kΩ', 'pull-down = ?'],
    grid: { R: [...[0.1, 1, 10].flatMap(d => E24.map(s => +(s * d).toPrecision(3))), 0.25, 1.4, 2.3, 2.302, 2.304, 2.35, 3.2, 3.5, 4, 4.2, 4.28, 4.29, 5, 9.5].filter(x => x <= 20) },
    given: ['10 nA typical, 35 nA at most', '2% or less', '150 mV or less', 'an E24 value'],
    rows: (v, circuit) => {
        const own = pulldown(circuit, v.R), r = v.R * 1e6, series = [1e5, 1e6, 1e7, 1e8].flatMap(d => E24.map(s => s * d)), ok = inSeries(r);
        const below = Math.max(...series.filter(x => x < r)), above = Math.min(...series.filter(x => x > r));
        return [
            { name: 'Signal lost to loading', value: own.lost, print: x => near(x, 2, 2) + '%', pass: own.lost <= 2, want: '2% or less', says: [`47 kΩ ÷ (47 kΩ + ${ohms(r)}) = ${near(lost(r), 2, 2)}%. The pull-down has to be larger.`] },
            { name: 'Input with the sensor unplugged', value: own.high, print: x => near(x, 150, 3) + ' mV', pass: own.high <= 150, want: '150 mV or less', quiet: high(r, MOST) <= 150 && lost(r) > 2,   // nearly all of the current goes through the sensor only if the pull-down is much larger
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
},
{
    lesson: '1-2', id: 'm01l02-wrong-gain', nearTwin: true, parts: ['Vin', 'R1 10 kΩ', 'Rf 100 kΩ', 'Vout'], picture: ['10 kilohms', '100 kilohms'],
    fault: { Rf: '470 kΩ' }, right: 'rf-large', worded: { 'r1-small': 'Another resistor of 2.7 kΩ is connected across R1.' },
    wrong: { 'rf-open': { Rf: OPEN }, 'r1-small': { R1: num(1 / (1 / 10 + 1 / 2.7), 5) + ' kΩ' }, stuck: { held: { 0: -4.7 } }, 'r1-open': { R1: OPEN } },
    probes: (spec, s) => { const n = inverting(spec, 0.1, {}, s.held); return Object.defineProperty({ plus: n.plus, minus: n.minus, r1: ohmsOf(spec.parts.find(p => p.label === 'R1').value) }, 'out', { value: n.out }); },
    print: (id, x) => minus(num(x, 3)) + (id === 'r1' ? ' kΩ' : ' V'),
    // The worked example before this exercise has the same circuit with Rf open.
    onPage: ({ working: w, others: { 'rf-open': [a], 'r1-open': [e] }, state, drawings }) => {
        const large = state({ Rf: '1 MΩ' }), V = (x, n) => minus(num(x, n)) + ' V';
        // Its drawing shows three measured voltages beside the input, the − input and the output.
        const [shown, ...more] = drawings.filter(d => /at the minus input, and about/.test(d.title)), open = inverting({ ...shown, parts: shown.parts.map(p => p.label === 'Rf' ? { ...p, value: OPEN } : p) }, 0.1, {}), three = `${a.minus.toFixed(3)} V`;
        assert.equal(more.length, 0);
        assert.deepEqual(Array.from(shown.parts, p => p.value).filter(Boolean), ['10 kΩ', '100 kΩ']);
        assert.deepEqual([open.plus, num(open.minus, 6), open.out], [a.plus, num(a.minus, 6), a.out]);
        assert.deepEqual(Array.from(shown.texts, t => [t.x < 60 ? 'input' : t.x < 180 ? 'minus' : 'output', t.text.replace(/\u00a0/g, ' ')]), [['input', '0.100 V'], ['minus', three], ['output', V(a.out, 2)]]);
        assert.equal(shown.title, `An inverting amplifier with R1 of 10 kilohms and Rf of 100 kilohms. 0.100 V is at the input and at the minus input, and about minus ${num(-a.out, 2)} V is at the output.`);
        return ['The yellow values are measured. The + input is connected to ground, so it is at 0 V.', a.minus > a.plus && a.out < 0 && 'The − input is the higher one, so the op-amp drives its output as low as it can.', Math.abs(inverting({ ...shown, parts: shown.parts.map(p => p.label === 'Rf' ? { ...p, value: OPEN } : p) }, 0, { plus: 80e-9, minus: 80e-9 }).minus) < 1e-3 && 'Do this with a signal at the input, like the 0.100 V here. With 0 V at the input, both op-amp inputs are near 0 V even if Rf is open.', 'Equal, and the output is not at its limit: the feedback works. Look for a wrong value or an open R1.', 'Equal, and the output is at its limit: look for a solder bridge, a drop of solder that connects the two inputs',
            `Worked example: the output is stuck at ${V(a.out, 2)}`, `should turn 0.100 V into ${minus(w.out.toFixed(2))} V. It runs on ±15 V. You connect 0.100 V to the input and measure about ${V(a.out, 2)} at the output.`,
            `The + input is at ${V(a.plus, 2)}, but the − input is at ${a.minus.toFixed(3)} V. With working feedback they would be equal.`, `It has 0.100 V on both ends, so no current flows through it. If Rf were connected, ${V(a.out, 2)} at its other end would pull a current through both resistors.`,
            `If R1 is open, the feedback still works: the − input is at ${V(Math.abs(e.minus), 2)}, and so is the output.`, e.out === e.minus && `If Rf is 1 MΩ by mistake, the − input is also at ${V(large.minus, 2)}, and the output is at ${V(large.out, 3)}.`];
    },
    says: ({ faulty: f, working: w, others: { 'rf-open': [a], 'r1-small': [b], stuck: [d], 'r1-open': [e] } }) => [
        `The output is at ${minus(f.out.toFixed(2))} V`, `You measure 0.100 V at the input and ${minus(f.out.toFixed(2))} V at the output, but the output should be at ${minus(w.out.toFixed(2))} V.`, w.r1 === f.r1 && 'R1 has the right value.',
        `The two inputs are equal, and the output is not at its limit. So the feedback works. With R1 open the output would be at ${num(Math.abs(e.out), 3)} V, so only a wrong value is left.`, `The − input would be at ${num(a.minus, 2)} V, and the output would be stuck at about ${minus(num(a.out, 2))} V.`,
        'Another resistor of 2.7 kΩ is connected across R1.', `10 kΩ ∥ 2.7 kΩ = ${num(b.r1, 3)} kΩ, and 100 kΩ ÷ 2.13 kΩ = ${num(100 / 2.13, 3)}. So this would also give about ${minus(num(b.out, 2))} V. But the ohms setting would show ${num(b.r1, 3)} kΩ for R1.`,
        `its output is stuck at ${minus(d.out.toFixed(2))} V`, `The − input would not be at 0 V. From the input to the output there would be 0.100 V + 4.70 V = ${(0.1 - d.out).toFixed(2)} V across R1 and Rf. R1 gets 10 kΩ ÷ 110 kΩ of that, ${num(0.1 - d.minus, 3)} V. So the − input would be at 0.100 V − 0.436 V = ${minus(num(d.minus, 3))} V.`, 'Rf is 470 kΩ. It should be 100 kΩ.',
        `The current through R1 is 0.1 V ÷ 10 kΩ = ${num(0.1 / 10, 3)} mA. The same current flows through Rf, and 4.7 V ÷ 0.01 mA = ${num(-f.out / 0.01, 3)} kΩ.`, `No current would flow, and the output would be at ${num(Math.abs(e.out), 3)} V.`,
        `The − input is at ${num(f.minus, 3)} V and the output is not at its limit, so the feedback works. The gain is 4.7 V ÷ 0.1 V = ${num(-f.out / 0.1, 3)}, and it should be ${num(-w.out / 0.1, 3)}. One of the two resistors has a wrong value.`, 'R1 is right. So Rf has to be 47 × 10 kΩ = 470 kΩ.', `the gain tells you Rf ÷ R1, and here that is ${num(-f.out / 0.1, 3)}`
    ]
},
{
    lesson: '1-2', id: 'm01l02-gain', unit: 'kΩ', picture: ['0.4 V'], labels: ['to the converter', 'sensor', '0 to 0.4 V'], other: { source: 0.4, ports: { Vout: null } },
    grid: { Rf: [0.2, 1.2, 2, 10, 12, 20, 62, 68, 120], R1: [0.2, 1.2, 2, 10, 12, 20, 62, 68, 120] },
    given: ['2.7 V to 2.95 V', '0.5 mA or less', '100 kΩ or less'],
    rows: once((v, circuit) => {
        const s = circuit({ Rf: v.Rf + ' kΩ', R1: v.R1 + ' kΩ' }), out = s.at(270, 60), mA = s.through.Rf, gain = num(out / 0.4, 4), fits = x => x >= 2.7 && x <= 2.95, across = out - 0.4;
        return [
            { name: 'Output at 0.4 V from the sensor', value: out, print: cents, pass: fits(out), want: '2.7 V to 2.95 V', says: [`The gain is 1 + ${v.Rf} kΩ ÷ ${v.R1} kΩ = ${gain}, and 0.4 V × ${gain} = ${cents(out)}.`,
                // What Rf ÷ R1 alone would give is the voltage across Rf.
                out < 2.7 ? 'Rf ÷ R1 has to be larger.' : fits(across) ? 'If you left out the 1, you calculated the gain of an inverting amplifier. Rf ÷ R1 has to be smaller.' : 'Rf ÷ R1 has to be smaller.'] },
            { name: 'Current through Rf and R1 at that output', value: mA, print: x => near(x, 0.5, 3) + ' mA', pass: mA <= 0.5, want: '0.5 mA or less', says: [`${cents(out)} ÷ (${v.Rf} kΩ + ${v.R1} kΩ) = ${near(mA, 0.5, 3)} mA`, 'Larger resistors take less.'] },
            { name: 'Rf', value: v.Rf, print: kilo, pass: v.Rf <= 100, want: '100 kΩ or less', says: ['a larger Rf makes that error larger. Lesson 1-5 works it out.'] }
        ];
    }),
    right: [{ Rf: 12, R1: 2 }, { Rf: 62, R1: 10 }], model: { Rf: 12, R1: 2 },
    traps: [[{ Rf: 68, R1: 10 }, 'Output at 0.4 V from the sensor'], [{ Rf: 68, R1: 12 }, 'Output at 0.4 V from the sensor'], [{ Rf: 1.2, R1: 0.2 }, 'Current through Rf and R1 at that output'], [{ Rf: 120, R1: 20 }, 'Rf']],
    says: own => {
        const edge = f => f(...[[12, 2], [62, 10]].flatMap(([a, b]) => [[0.99, 1.01], [1.01, 0.99]].map(([x, y]) => 0.4 * (1 + a * x / (b * y)))));
        return [
            'A sensor signal for a 3.0 V converter', 'Output at 0.4 V from the sensor', '2.8 V is near the middle of the allowed range', 'A sensor gives 0 V to 0.4 V.', 'It can measure 0 V to 3.0 V. Choose Rf and R1.', 'The signal should use most of the range of the converter, but it must not go above it.', 'Which gain turns 0.4 V into about 2.8 V?', `The signal goes to the + input, so the gain is 1 + Rf ÷ R1.`, `To keep the current at 0.5 mA or less, Rf + R1 has to be at least 2.8 V ÷ 0.5 mA = ${num(2.8 / 0.5, 3)} kΩ.`,
            `and 2.8 V ÷ 0.4 V = ${num(2.8 / 0.4, 3)}`, 'The gain is 1 + Rf ÷ R1, so Rf ÷ R1 has to be 7 − 1 = 6.', '1.2 kΩ with 0.2 kΩ, 12 kΩ with 2 kΩ and 120 kΩ with 20 kΩ have a ratio of 6. 62 kΩ with 10 kΩ has a ratio of 6.2',
            `1.2 kΩ with 0.2 kΩ takes 2.8 V ÷ 1.4 kΩ = ${own({ Rf: 1.2, R1: 0.2 })[1]}. That is too much. 120 kΩ is above 100 kΩ. 12 kΩ with 2 kΩ takes only 2.8 V ÷ 14 kΩ = ${own({ Rf: 12, R1: 2 })[1]}.`,
            `Rf = 12 kΩ and R1 = 2 kΩ. The other pair that works is 62 kΩ with 10 kΩ, and its output is ${own({ Rf: 62, R1: 10 })[0]}. With ±1% resistors the output of both pairs is between ${edge(Math.min).toFixed(2)} V and ${edge(Math.max).toFixed(2)} V when the sensor gives 0.4 V. That is below the converter's limit of 3.0 V.`, 'If the sensor is unplugged, nothing holds the + input near 0 V.'
        ];
    }
},
{
    lesson: '1-3', id: 'm01l03-triangle', unit: 'kΩ', picture: ['±0.5 V', '1 kHz', '2 V'].map(x => x.replace('±', '')), labels: ['square wave', '±0.5 V, 1 kHz', 'triangle', 'about 2 V'], values: { C: '10 nF' },
    grid: { Rin: [1, 4.7, 10, 11, 12, 12.5, 13, 15, 24, 100], Rf: [12, 100, 120, 390, 398, 400, 430, 470, 510, 560, 620, 680, 750, 820, 910, 1000, 1080, 1100, 1200, 10000] },
    given: ['1.75 V to 2.25 V', '90 or less', '40 Hz or less', 'E24 values'],
    rows: once((v, circuit) => {
        const s = integrator(circuit, v), k = r => r.toLocaleString('en-US') + ' kΩ', series = [0.1, 1, 10, 100, 1e3, 1e4].flatMap(d => E24.map(x => +(x * d).toPrecision(3))), e24 = r => series.includes(r);
        const nearest = (name, r) => e24(r) ? [] : [`For ${name}, the nearest E24 values are ${k(Math.max(...series.filter(x => x < r)))} and ${k(Math.min(...series.filter(x => x > r)))}.`];
        return [
            { name: 'Triangle, lowest to highest point', value: s.swing, print: triangle, pass: s.swing >= 1.75 && s.swing <= 2.25, want: '1.75 V to 2.25 V', says: [`${triangle(s.swing) === triangle(s.ideal) ? 'In half a period the output moves' : 'Without Rf the output would move'} by 0.5 V × 0.5 ms ÷ (${k(v.Rin)} × 10 nF) = ${triangle(s.ideal)}`,
                ...(triangle(s.swing) === triangle(s.ideal) ? [] : [`in half a period. Rf takes part of the current, so the triangle is ${triangle(s.swing)}.`]), s.swing > 2.25 ? 'Rin has to be larger.' : s.ideal < 1.75 ? 'Rin has to be smaller.' : 'Rf has to be larger.'] },
            { name: 'Gain at 0 Hz', value: s.gain, print: x => near(x, 90, 4), pass: s.gain <= 90 + 1e-9, want: '90 or less', says: [`${k(v.Rf)} ÷ ${k(v.Rin)} = ${near(s.gain, 90, 4)}. A small DC error at the input comes out ${near(s.gain, 90, 4)} times larger.`, 'A smaller Rf lowers this gain.'] },
            { name: 'Corner frequency of Rf and C', value: s.corner, print: x => near(x, 40, 3) + ' Hz', pass: s.corner <= 40, want: '40 Hz or less', says: [`1 ÷ (2π × Rf × C) = ${near(s.corner, 40, 3)} Hz`, 'A larger Rf lowers it.'] },
            { name: 'E24 values', value: v, print: x => `${k(x.Rin)} and ${k(x.Rf)}`, pass: e24(v.Rin) && e24(v.Rf), want: 'E24 values', says: [...nearest('Rin', v.Rin), ...nearest('Rf', v.Rf)] }
        ];
    }),
    right: [...[430, 470, 510, 560, 620, 680, 750, 820, 910, 1000].map(Rf => ({ Rin: 12, Rf })), ...[430, 470, 510, 560, 620, 680, 750, 820, 910, 1000, 1100].map(Rf => ({ Rin: 13, Rf }))], model: { Rin: 12, Rf: 1000 },
    traps: [[{ Rin: 24, Rf: 1000 }, 'Triangle, lowest to highest point'], [{ Rin: 12, Rf: 10000 }, 'Gain at 0 Hz'], [{ Rin: 12, Rf: 100 }, 'Corner frequency of Rf and C'], [{ Rin: 12.5, Rf: 1000 }, 'E24 values'], [{ Rin: 12, Rf: 12 }, 'Triangle, lowest to highest point', 'Corner frequency of Rf and C']],
    says: (own, circuit) => {
        const swing = (rin, c) => 0.5 * 0.5 / (12 * rin * 10 * c) * 1e3;      // V, with a very large Rf
        return [
            'A triangle of about 2 V', 'Gain at 0 Hz', 'A 1 kHz square wave goes into this integrator. It switches between +0.5 V and −0.5 V. You want a triangle of about 2 V, measured from its lowest to its highest point. The capacitor is 10 nF.', 'If Rf is too large, a small DC error at the input becomes a large one at the output.', 'If Rf is too small, the circuit no longer integrates the 1 kHz signal well.', 'for example 15', 'for example 680',
            'At 1 kHz the wave repeats 1,000 times per second, so one period takes 1 ms. The output moves in one direction for half of that time.', 'In that time it moves by 0.5 V × 0.5 ms ÷ (Rin × C). Set this equal to 2 V and solve it for Rin.', 'For a gain of 90 or less, Rf may be at most 90 × Rin. The corner frequency is 1 ÷ (2π × Rf × C). For 40 Hz or less, Rf has to be at least 1 ÷ (2π × 40 Hz × C).',
            'Half a period is 0.5 ms. For 2 V, Rin × C has to be 0.5 V × 0.5 ms ÷ 2 V = 0.125 ms. With 10 nF, Rin is 0.000125 s ÷ 0.00000001 F = 12,500 Ω, or 12.5 kΩ. The E24 values next to it are 12 kΩ and 13 kΩ.', 0.5 * 0.5e-3 / 2 / 10e-9 === 12500 && 'Calculate Rin.', 'With Rin = 12 kΩ, a gain of 90 needs 90 × 12 kΩ = 1,080 kΩ.',
            `1 ÷ (2π × 40 Hz × 0.00000001 F) = ${(+num(1 / (2 * Math.PI * 40 * 1e-8), 3)).toLocaleString('en-US')} Ω, or ${num(1e-3 / (2 * Math.PI * 40 * 1e-8), 3)} kΩ`, `Rf = 1 MΩ gives a gain of 1,000 kΩ ÷ 12 kΩ = ${own({ Rin: 12, Rf: 1000 })[1]} at 0 Hz and a corner frequency of ${own({ Rin: 12, Rf: 1000 })[2]}. The triangle is then ${own({ Rin: 12, Rf: 1000 })[0]} from its lowest to its highest point.`,
            'Rin = 12 kΩ and Rf = 1 MΩ. You can also take 13 kΩ for Rin. With either one, Rf can be any E24 value from 430 kΩ to 1 MΩ.', `If C is off by 5% and Rin by 1%, the triangle can be anywhere from ${swing(1.01, 1.05).toFixed(2)} V to ${swing(0.99, 0.95).toFixed(2)} V with Rin = 12 kΩ.`
        ];
    }
},
{
    lesson: '1-4', id: 'm01l04-lm358-gain', unit: 'kΩ', picture: ['10 kilohms', '20 kHz', '0.5 V'], labels: ['20 kHz', '0.5 V peak'], values: { R1: '10 kΩ' }, other: { source: 0.5, ports: { Vout: null } },
    grid: { Rf: [1, 10, 20, 24, 27, 30, 31, 32, 33, 35, 36, 37, 37.7, 37.8, 39, 43, 47, 51, 56, 60, 61, 62, 68, 100, 330] },
    given: ['0.7 MHz, typical', '0.3 V/µs, typical', '2.1 V to 3.5 V', '100 kHz or more', '0.3 V/µs or less', 'an E24 value'],
    rows: once((v, circuit) => {
        const out = circuit({ Rf: v.Rf + ' kΩ' }).at(270, 60), gain = out / 0.5, band = bandwidth(gain), slew = steepest(out), V = num(out, 4) + ' V', series = [0.1, 1, 10, 100].flatMap(d => E24.map(x => +(x * d).toPrecision(3))), ok = series.includes(v.Rf);
        const down = x => num(Math.floor(x * 10 + 1e-6) / 10, 6) + ' kHz', rate = near(slew, 0.3, 3) + ' V/µs';
        return [
            { name: 'Output, peak', value: out, print: x => num(x, 4) + ' V', pass: out >= 2.1 - 1e-9 && out <= 5 - 1.5, want: '2.1 V to 3.5 V', says: [`The gain is 1 + ${kilo(v.Rf)} ÷ 10 kΩ = ${num(gain, 4)}, and 0.5 V × ${num(gain, 4)} = ${V}.`, out < 2.1 ? 'Rf has to be larger.' : 'With a +5 V supply the output of an LM358 reaches only about 3.5 V, so the tops of the sine are cut off.'] },
            { name: 'Bandwidth', value: band, print: down, pass: band >= 100 - 1e-6, want: '100 kHz or more', says: [`700 kHz ÷ ${num(gain, 4)} is about ${down(band)}. That is less than five times the signal frequency.`] },
            { name: 'Slew rate that the output needs', value: slew, print: x => near(x, 0.3, 3) + ' V/µs', pass: slew <= 0.3, want: '0.3 V/µs or less', says: [`2π × 20 kHz × ${V} = ${rate}`, 'The output cannot move that fast, so the steep parts of the sine turn into straight lines.', band >= 100 - 1e-6 ? 'The bandwidth is large enough, but it only describes small signals. A smaller Rf gives a smaller peak.' : 'straight lines. A smaller Rf gives a smaller peak.'] },
            { name: 'An E24 value', value: v.Rf, print: kilo, pass: ok, want: 'an E24 value', says: ok ? [] : [`The nearest E24 values are ${kilo(Math.max(...series.filter(x => x < v.Rf)))} and ${kilo(Math.min(...series.filter(x => x > v.Rf)))}.`] }
        ];
    }),
    right: [{ Rf: 33 }, { Rf: 36 }], model: { Rf: 36 },
    traps: [[{ Rf: 51 }, 'Slew rate that the output needs'], [{ Rf: 39 }, 'Slew rate that the output needs'], [{ Rf: 30 }, 'Output, peak'], [{ Rf: 62 }, 'Output, peak', 'Bandwidth', 'Slew rate that the output needs'], [{ Rf: 35 }, 'An E24 value']],
    says: own => {
        const peak = 0.3e6 / (2 * Math.PI * 20e3);
        return [
            'An LM358 at 20 kHz', 'An LM358 on ±5 V amplifies a 20 kHz sine with a peak of 0.5 V.', 'With a +5 V supply the output of an LM358 reaches only about 3.5 V.', `This is five times the signal frequency. Then the gain at 20 kHz is only about ${num(100 * (1 - 1 / Math.hypot(1, 20 / 100)), 1)}% lower than you calculate.`, 'R1 is 10 kΩ. Choose Rf.', 'The LM358 cannot change its output any faster.', 'for example 15', 'Work in three steps. Find the largest peak voltage at the output, then the gain, then Rf.', 'needs a slew rate of 2π × f × Vpk. Which peak voltage needs 0.3 V/µs at 20 kHz?', 'The gain is 1 + Rf ÷ R1. Here that is also the noise gain, so the bandwidth is 0.7 MHz divided by it.',
            `0.3 V/µs is 300,000 V/s, and 300,000 ÷ (2π × 20,000) = ${num(peak, 4)}. So the peak can be at most ${num(peak, 4)} V.`, 'Take 36 kΩ and check the bandwidth.', `${num(peak, 4)} V ÷ 0.5 V = ${num(peak / 0.5, 3)}. So Rf ÷ R1 may be at most 4.77 − 1 = ${num(peak / 0.5 - 1, 3)}, and Rf at most ${num((peak / 0.5 - 1) * 10, 3)} kΩ.`, `For 2.1 V the gain has to be 2.1 V ÷ 0.5 V = ${num(2.1 / 0.5, 3)}, so Rf has to be at least ${num((2.1 / 0.5 - 1) * 10, 3)} kΩ.`,
            `36 kΩ gives a gain of 4.6 and a peak of ${own({ Rf: 36 })[0]}. It needs ${own({ Rf: 36 })[2]}. The bandwidth is 700 kHz ÷ 4.6 = ${num(700 / 4.6, 3)} kHz.`,
            `Rf = 36 kΩ. With 33 kΩ the peak is ${own({ Rf: 33 })[0]}, still above 2.1 V. The bandwidth alone would allow a gain of ${num(700 / 100, 3)}, but the slew rate allows only ${num(peak / 0.5, 3)}. The 0.7 MHz and the 0.3 V/µs are typical values`, `choose an op-amp with a guaranteed slew rate of at least 0.3 V/µs and a guaranteed gain-bandwidth product of at least 4.6 × 100 kHz = ${num((1 + 36 / 10) * 100, 3)} kHz`
        ];
    }
},
{
    lesson: '1-5', id: 'm01l05-offset-doubled', nearTwin: true, parts: ['Vin', 'R1 20 kΩ', 'Rf 100 kΩ', 'Rcomp 16 kΩ', 'Vout'], picture: ['20 kilohms', '100 kilohms', '16 kilohms'],
    fault: { Rcomp: SHORT }, right: 'rcomp-short',
    wrong: { offset: { more: 2.28e-3 }, 'rf-large': { Rf: '220 kΩ' }, 'r1-open': { R1: OPEN }, 'rcomp-open': { Rcomp: OPEN } },
    probes: (spec, s) => {
        const part = { offset: s.more || 1e-3, plus: 80e-9, minus: 80e-9 }, n = inverting(spec, 0, part), moved = inverting(spec, 0.1, part);
        return Object.defineProperty({ plus: 1e3 * n.plus, minus: 1e3 * n.minus, gain: 1e3 * (moved.out - n.out) }, 'out', { value: 1e3 * n.out });
    },
    print: (id, x) => minus(id === 'gain' ? Math.round(x).toLocaleString('en-US') : (x + 1e-12).toFixed(2)) + ' mV',
    says: ({ faulty: f, working: w, others: { offset: [a], 'rf-large': [b], 'r1-open': [d], 'rcomp-open': [e] }, print }) => [
        `This amplifier has a gain of −5. The bias current is 80 nA into each input. The offset voltage holds the − input 1 mV above the + input. With the input at 0 V, the output was at ${print('out', w.out)}. After a repair it is at ${print('out', f.out)}.`,
        'Change of the output when the input goes from 0 V to 100 mV', `This is ${(f.minus - w.minus).toFixed(2)} mV higher than before.`, `The gain is still ${minus(num(f.gain / 100, 3))}, so the ratio of Rf and R1 is right.`, `From ${print('out', w.out)} to ${print('out', f.out)} after a repair`, 'The bias current still flows into the + input, but it causes no voltage across Rcomp.', 'The offset voltage of the op-amp is now 2.28 mV.',
        `A larger offset voltage would give the same ${print('out', a.out)} at the output and ${print('minus', a.minus)} at the − input. But the + input would still be at ${print('plus', a.plus)}.`, 'Rf is 220 kΩ. It should be 100 kΩ.', `With 220 kΩ the gain would be ${minus(num(b.gain / 100, 3))}, and 100 mV at the input would change the output by ${print('gain', b.gain)}. R1 would supply ${num(-1e3 * b.minus / 20, 3)} nA of the 80 nA, and Rf the other ${num(80 + 1e3 * b.minus / 20, 3)} nA. The output offset would be 66 nA × 220 kΩ − ${num(-b.minus, 2)} mV = ${print('out', b.out)}, close to your reading.`,
        `The + input is at ${num(f.plus, 2)} V, so the − input is at ${num(f.minus, 2)} mV. 1 mV ÷ 20 kΩ = ${num(1e3 * f.minus / 20, 3)} nA flows through R1, and 80 nA flows into the − input. Both currents come through Rf: 130 nA × 100 kΩ = ${num(f.out - f.minus, 3)} mV. The output is at 1 mV + 13 mV = ${num(f.out, 3)} mV.`,
        `All 80 nA would flow through Rf. The output would be at 80 nA × 100 kΩ − ${num(-d.minus, 2)} mV = ${print('out', d.out)}, and a voltage at the input would not change it.`, Math.abs(e.plus) > 1e3 && 'The + input would drift away from 0 V, and the output would go to its limit.', `The bias current flows from ground through Rcomp into the + input. So the + input should be 80 nA × 16 kΩ = ${num(-w.plus, 3)} mV below ground. It is at ${print('plus', f.plus)}, so both ends of Rcomp have the same voltage.`
    ]
},
{
    lesson: '1-5', id: 'm01l05-offset-budget', follows: v => ({ Rf: 20 * v.R1 }), unit: 'kΩ', picture: [], described: 'Rf is 20 times R1.', labels: [], values: { Rf: '20 × R1' },
    grid: { R1: [1, 1.5, 7.5, 10, 12, 75, 100], Rcomp: [1, 4.7, 9.1, 11, 100] },
    given: ['9 kΩ or more', '30 mV or less'],
    rows: once((v, circuit) => {
        const total = largest(circuit, v), part = one => largest(circuit, v, { offset: 0, bias: 0, difference: 0, ...one }), mV = x => num(x, 3) + ' mV', match = 20 * v.R1 / 21, best = largest(circuit, { ...v, Rcomp: match });
        const offset = part({ offset: 1e-3 }), bias = part({ bias: 80e-9 }), difference = part({ difference: 20e-9 });
        return [
            { name: 'Input resistance of the amplifier', value: v.R1, print: x => num(x, 3) + ' kΩ', pass: v.R1 >= 9, want: '9 kΩ or more', says: ['The − input stays near 0 V, so the input resistance is R1 alone.'] },
            { name: 'Output offset, all errors added', value: total, print: x => near(x, 30, 3) + ' mV', pass: total <= 30, want: '30 mV or less', says: [`The offset voltage adds ${mV(offset)}, the bias current ${mV(bias)} and the offset current ${mV(difference)}.`,
                best > 30 ? `Even the best Rcomp would leave ${mV(best)}, so R1 has to be smaller.` : `Rcomp has to be closer to R1 ∥ Rf = ${num(match, 3)} kΩ.`] }
        ];
    }),
    right: [{ R1: 10, Rcomp: 9.1 }, { R1: 10, Rcomp: 11 }, { R1: 12, Rcomp: 9.1 }, { R1: 12, Rcomp: 11 }], model: { R1: 10, Rcomp: 9.1 },
    traps: [[{ R1: 1, Rcomp: 1 }, 'Input resistance of the amplifier'], [{ R1: 100, Rcomp: 100 }, 'Output offset, all errors added'], [{ R1: 10, Rcomp: 1 }, 'Output offset, all errors added'], [{ R1: 10, Rcomp: 100 }, 'Output offset, all errors added']],
    says: (own, circuit) => [
        'A gain of −20 with an LM741', `This task uses the plain LM741. It typically has an offset voltage of 1 mV, a bias current of 80 nA and an offset current of 20 nA. The amplifier has a gain of −20, so Rf is always 20 × R1. Choose R1 and Rcomp.`, `With R1 = 10 kΩ and no Rcomp, the errors at the output add up to ${num(largest(circuit, { R1: 10 }), 3)} mV: The noise gain is ${num(alone(circuit, { offset: 1e-3 }), 3)}, so the offset voltage adds 1 mV × 21 = ${alone(circuit, { offset: 1e-3 })} mV. The bias current adds 80 nA × 200 kΩ = ${alone(circuit, { bias: 80e-9 })} mV. The offset current adds 10 nA × 200 kΩ = ${alone(circuit, { difference: 20e-9 })} mV. Only half of the offset current counts here, because only the − input has resistors.`,
        `The offset voltage adds ${alone(circuit, { offset: 1e-3 }, 9.1)} mV, whatever you choose.`, 'It has to be at least 9 kΩ. A small R1 keeps Rf small, so take 10 kΩ. Rf is then 20 × 10 kΩ = 200 kΩ.', 'The noise gain is 1 + 20 = 21, and 1 mV × 21 = 21 mV. This leaves 9 mV for the currents.', 'The nearest value in the list is 9.1 kΩ.',
        `10 kΩ ∥ 200 kΩ = ${num(200 / 21, 3)} kΩ`, `Through Rf, 80 nA causes 80 nA × 200 kΩ = ${alone(circuit, { bias: 80e-9 })} mV at the output. Through Rcomp it causes 80 nA × 9.1 kΩ = ${num(0.08 * 9.1, 3)} mV at the + input. The noise gain turns that into 21 × 0.728 mV = ${num(16 - alone(circuit, { bias: 80e-9 }, 9.1), 5)} mV at the output, in the other direction. ${alone(circuit, { bias: 80e-9 }, 9.1)} mV is left.`,
        `One input takes 10 nA more than the average, and the other takes 10 nA less. Through Rf that adds 10 nA × 200 kΩ = ${alone(circuit, { difference: 20e-9 })} mV, and through Rcomp 21 × 10 nA × 9.1 kΩ = ${num(alone(circuit, { difference: 20e-9 }, 9.1) - 2, 3)} mV. The formula from the lesson gives nearly the same: 20 nA × 200 kΩ = 4 mV. All three errors add up to ${own({ R1: 10, Rcomp: 9.1 })[1]}.`,
        'R1 = 10 kΩ and Rcomp = 9.1 kΩ. R1 can also be 12 kΩ, and Rcomp can also be 11 kΩ, in any combination.', `Of these ${own({ R1: 10, Rcomp: 9.1 })[1]}, ${alone(circuit, { offset: 1e-3 })} mV comes from the offset voltage. Neither resistor changes that part.`, `allows this grade up to 5 mV at 25 °C, and 5 mV × 21 = ${num(largest(circuit, { R1: 10, Rcomp: 200 / 21 }, { offset: 5e-3, bias: 0, difference: 0 }), 3)} mV.`, `In November 2025 the data sheet listed only one grade for ordering, the LM741C. It typically has 2 mV. That alone gives 2 mV × 21 = ${alone(circuit, { offset: 2e-3 })} mV. To stay below 30 mV on every board without adjusting it, choose an op-amp with a maximum offset voltage well below 30 mV ÷ 21 = ${num(30 / 21, 3)} mV.`
    ]
},
{
    lesson: '1-18', id: 'm01l18-lm358-crossover',
    parts: ['U1 LM358', 'Cc 10 µF', 'RL 10 kΩ'],
    picture: ['12 V', '10 µF', '10 kΩ', '12 V', '0 V'],
    fault: {}, right: 'classb',
    wrong: { vohclip: { vcc: 6.0 }, slewlim: { classAB: true, sr: 0.10 }, phaserev: { classAB: true, vMid: 0.80 } },
    worded: {
        classb: 'LM358 Class-B crossover dead band with no pull-down resistor.',
        vohclip: 'Supply rail drooped to 6.0 V, clipping the top at VOH.',
        slewlim: 'Slew rate degraded to 0.10 V/µs on a Class-AB output.',
        phaserev: 'Input DC bias drifted down to 0.80 V, triggering negative phase reversal.'
    },
    probes: (spec, s) => lm358Fault(spec, s),
    print: (id, x) => id === 'shelf' ? x.toFixed(1) + ' µs' : id === 'vcc' ? x.toFixed(1) + ' V' : x.toFixed(2) + ' V',
    says: ({ faulty: f, others: { vohclip: [a], slewlim: [b], phaserev: [c] }, print }) => [
        'Flat steps on a 12 V LM358 buffer that passed simulation',
        'A 12 V LM358 unity-gain buffer drives a 10 kΩ AC-coupled load with a 20 kHz, 3.0 Vpp sine centered at 4.0 V. Pre-2018 simulation looks clean, but the bench scope shows flat shelves near 3.60 V on every edge.',
        'Measure flat-shelf duration at 3.60 V',
        `A 2.0 V Class-B dead band at 0.3 V/µs creates a ${print('shelf', f.shelf)} shelf 40 µA × 10 kΩ = 0.40 V below 4.0 V, at 3.60 V.`,
        `On ${print('vcc', f.vcc)}, guaranteed VOH reaches 10.5 V, leaving 5.0 V of headroom above the 5.50 V peak.`,
        `The ${print('vinmin', f.vinmin)} bottom stays far above the -0.30 V phase-reversal rating.`,
        `Bidirectional current in the 10 kΩ AC load forces Vdrv to slew 2.0 V at 0.3 V/µs (${print('shelf', f.shelf)}) on each crossing, with VCC healthy at ${print('vcc', f.vcc)}.`,
        `A ${print('vcc', a.vcc)} supply still gives a ${print('shelf', a.shelf)} shelf on an LM358, yet measuring VCC shows ${print('vcc', f.vcc)} instead of ${print('vcc', a.vcc)}.`,
        `Pure slew-rate limiting turns a sine into ramps with ${print('shelf', b.shelf)} flat shelves, whereas this scope shows ${print('shelf', f.shelf)} shelves.`,
        `A 0.80 V center dips Vin to ${print('vinmin', c.vinmin)} and causes upward inversion spikes with ${print('shelf', c.shelf)} crossover shelves, not ${print('shelf', f.shelf)} shelves at ${print('vinmin', f.vinmin)} minimum.`,
        `Measuring ${print('shelf', f.shelf)} shelves rules out slew limiting and phase reversal (both ${print('shelf', b.shelf)}).`,
        `Measuring ${print('vcc', f.vcc)} rules out a drooped ${print('vcc', a.vcc)} rail clipping VOH, leaving Class-B crossover alone.`
    ]
}];

'use strict';
// Module 3. The buffer of lesson 3-7, solved over time from its drawing: an op-amp with a gain of 20 MHz / f behind 75 Ω.
const { circuit: response, size } = require('../circuit-response');
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], LIST = E24.slice(0, -1).join(', ') + ' or 91.';
const num = (x, n) => String(+x.toPrecision(n)), beside = (x, limit, n) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const once = f => { const seen = new Map(); return (key, ...rest) => { if (!seen.has(key)) seen.set(key, f(...rest)); return seen.get(key); }; };
const LOAD = [285, 60], PIN = [135, 60], LINK = '0.000001 Ω', NS = 1e-9;
// How far a jump at the input goes past its end value, in %, and the voltages long after it for an input of 1 V.
const jump = once(spec => {
    const c = response(spec, { drive: 'Vin', opamp: { gbw: 20e6, out: 75 } }), end = [LOAD, PIN].map(p => size(c.gain(1, ...p))), v = c.step(1000 * NS, 0.2 * NS, LOAD, PIN);
    const [load, pin] = v.map((x, k) => Math.max(0, 100 * (x.reduce((a, b) => Math.max(a, b)) / end[k] - 1)));
    return { load, pin, end: end[0], lost: 100 * (1 - end[0]) };
});
// The same step with an op-amp that has a second pole, so that it keeps only 60° on its own. Euler steps, in ns.
const slower = once((Riso, pole, gbw) => {
    const dt = 0.002, w = 2 * Math.PI * gbw / 1000, p = 2 * Math.PI * pole / 1000; let x = 0, y = 0, load = 0, most = 0;
    for (let t = 0; t < 1200; t += dt) { const i = (y - load) / (75 + Riso), pin = y - i * 75; x += w * (1 - pin) * dt; y += p * (x - y) * dt; load += (i - load / 1e4) / 0.3 * dt; most = Math.max(most, load); }
    return 100 * (most / load - 1);
});
// The loop gain without a load is 1 at f, and the second pole takes atan(f/pole) there.
const alone = (pole, gbw) => { let f = gbw; for (let k = 0; k < 400; k++) f = (f + gbw / Math.hypot(1, f / pole)) / 2; return 90 - Math.atan(f / pole) * 180 / Math.PI; };
const SIXTY = [[30, 20], [34.64, 23.09]], late = (r, [pole, gbw]) => slower(r + ' ' + pole, r, pole, gbw), enough = m => E24.find(r => r > 50 && late(r, m) < 5);
const percent = x => beside(+x.toFixed(3), 5, 2) + '%', ohm = r => num(r, 3) + ' Ω';
const nearest = r => { const all = [0.1, 1, 10, 100].flatMap(d => E24.map(x => +(x * d).toPrecision(3))); return [Math.max(...all.filter(x => x < r)), Math.min(...all.filter(x => x > r))]; };
const inSeries = r => [0.1, 1, 10, 100].some(d => E24.some(x => Math.abs(x * d / r - 1) < 1e-9));

module.exports = [
{
    lesson: '3-7', id: 'm03l07-riso', unit: 'Ω', picture: ['300 pF', '10 kilohms'], labels: ['load'], values: { Riso: '?', CL: '300 pF', RL: '10 kΩ' },
    grid: { Riso: [5.6, 10, 33, 47, 51, 53, 53.1, 54, 55, 56, 60, 62, 68, 75, 82, 91, 100, 101, 102, 110, 150, 910] },
    given: ['5% or less', '1% or less', 'an E24 value'],
    rows: (v, circuit) => {
        const s = jump(JSON.stringify(v) + circuit.values, circuit.spec({ Riso: +v.Riso.toFixed(9) + ' Ω' })), [below, above] = nearest(v.Riso);
        return [
            { name: 'Overshoot at the load', value: s.load, print: percent, pass: s.load <= 5, want: '5% or less', says: ['The pole of the 300 pF takes away phase margin. A larger Riso gives more of it back.'] },
            { name: 'Voltage lost in Riso', value: s.lost, print: x => beside(x, 1, 2) + '%', pass: s.lost <= 1, want: '1% or less', says: ['A smaller Riso takes less.'] },
            { name: 'An E24 value', value: v.Riso, print: ohm, pass: inSeries(v.Riso), want: 'an E24 value', says: [`The nearest E24 values are ${ohm(below)} and ${ohm(above)}.`] }
        ];
    },
    right: [56, 62, 68, 75, 82, 91, 100].map(Riso => ({ Riso })), model: { Riso: 56 },
    traps: [[{ Riso: 51 }, 'Overshoot at the load'], [{ Riso: 150 }, 'Voltage lost in Riso'], [{ Riso: 53.1 }, 'Overshoot at the load', 'An E24 value']],
    says: own => {
        const rule = 1e12 / (Math.PI * 20e6 * 300), lost = r => 100 * r / (r + 1e4);
        return [
            'A buffer drives 300 pF', '300 pF and 10 kΩ in parallel. The op-amp has a GBW of 20 MHz and an open-loop output impedance Zo of 75 Ω. On its own it has 90° of phase margin, like the model in the first calculator.', 'This is the overshoot, and the resistor Riso makes it smaller.', 'More than 5% overshoot would overload it.', 'Riso forms a divider with the 10 kΩ. The chip should read the voltage to within 1%.', 'for example 33',
            'Riso = 1 ÷ (π × fc × CL). Take the next E24 value above the result.', +own({ Riso: 51 })[0].replace('%', '') > 5 && 'The one below it gives more than 5% overshoot.', 'The lost share is Riso ÷ (Riso + 10 kΩ). Check that it is at most 1%.', `1 ÷ (π × 20 MHz × 300 pF) = ${num(rule, 3)} Ω.`, `Riso may take 1% of the voltage, so the 10 kΩ gets 99%. Riso can be 10 kΩ × 1% ÷ 99% = ${num(1e4 / 99, 3)} Ω at most.`,
            `56 Ω is the first E24 value above ${num(rule, 3)} Ω. It takes 56 Ω ÷ 10,056 Ω = ${own({ Riso: 56 })[1]} of the voltage. The check shows ${own({ Riso: 56 })[0]} overshoot for it.`, `Riso = 56 Ω. Every E24 value from 56 Ω to 100 Ω works. But 100 Ω takes ${own({ Riso: 100 })[1]} of the voltage`, `51 Ω is closer to ${num(rule, 3)} Ω, but it gives ${own({ Riso: 51 })[0]} overshoot. The 150 Ω from the worked example would take ${num(lost(150), 2)}% of the voltage. There the load was 10 MΩ`,
            `100 Ω × 300 pF is a time constant of ${num(100 * 0.3, 3)} ns, and 56 Ω × 300 pF is only ${num(56 * 0.3, 3)} ns.`,
            num(alone(...SIXTY[0]), 2) === num(alone(...SIXTY[1]), 2) && `An op-amp with only ${num(alone(...SIXTY[0]), 2)}° of phase margin on its own overshoots more. Then 56 Ω gives about ${num(late(56, SIXTY[1]), 1)}% to ${num(late(56, SIXTY[0]), 1)}%, and you need ${enough(SIXTY[1])} Ω or ${enough(SIXTY[0])} Ω to stay below 5%. The 75 Ω of a real op-amp also changes`
        ];
    }
},
{
    lesson: '3-7', id: 'm03l07-ringing', parts: ['Vin', 'U1', 'Riso 56 Ω', 'CL 300 pF', 'RL 10 kΩ'], picture: ['56 ohms', '300 pF', '10 kilohms'],
    fault: { Riso: LINK }, right: 'link', worded: { link: 'There is a 0 Ω link where Riso should be.', ground: 'The long ground lead of the probe causes the ringing.', source: 'The signal at the input already has this overshoot.', cap: 'The capacitor is 600 pF. It should be 300 pF.' },
    // A ringing input and a long ground lead could make every other reading look the same, so nothing else counts against them.
    wrong: { ground: { Riso: LINK, lead: 32 }, source: { Riso: LINK, input: 37 }, sense: { sense: true }, cap: { CL: '600 pF' } },
    probes: (spec, s) => {
        // The feedback wire goes around everything to the load.
        const back = [[55, 70], [55, 110], [135, 110], [135, 60]], drawn = s.sense ? { ...spec, wires: spec.wires.map(w => JSON.stringify(w) === JSON.stringify(back) ? [[55, 70], [55, 400], [500, 400], [500, 60], LOAD] : w) } : spec;
        if (s.sense) require('node:assert/strict').notDeepEqual(drawn.wires, spec.wires);
        const j = jump(JSON.stringify([s, spec.parts.map(p => [p.value || '', p.rotate || 0, !!p.mirror])]), drawn);
        return Object.defineProperties({ end: 100 * j.end, spring: s.lead || 0, pin: j.pin, input: s.input || 0 }, { load: { value: j.load } });
    },
    print: (id, x) => id === 'end' ? Math.round(x) + ' mV' : id === 'spring' && !x ? 'no change' : x < 0.05 ? '0%' : num(x, 2) + '%',
    says: ({ faulty: f, working: w, others: { sense: [a], cap: [b] } }) => [
        `${num(f.load, 2)}% overshoot instead of ${Math.round(w.load)}%`, `with Riso = 56 Ω. The drawing shows the parts that should be on the board. When the input jumps by 100 mV, the load voltage should have about ${Math.round(w.load)}% overshoot. It has ${num(f.load, 2)}% and rings.`, 'about 15 cm long.',
        `With 56 Ω the load should end at ${num(w.end, 3)} mV.`, Math.abs(f.pin - f.load) < 1e-3 && `The load has ${num(f.pin, 2)}% too. So both ends of Riso have the same voltage`, `With the short ground spring the overshoot would then be only about ${Math.round(w.load)}%.`, Math.abs(f.pin - f.load) < 1e-3 && 'The pin and the load have the same overshoot. The charging current of the 300 pF flows through Riso, so there should be a voltage across it. There is none, so Riso is close to 0 Ω.',
        `with ${num(a.load, 2)}% overshoot. But the charging current of the 300 pF would still cause a voltage across Riso, and the pin would show ${num(a.pin, 2)}%.`, 'The capacitor is 600 pF. It should be 300 pF.', `With 600 pF and 56 Ω the load voltage rises more slowly. Its overshoot would be only ${num(b.load, 2)}%, and the pin would show ${num(b.pin, 2)}%.`,
        'There is a 0 Ω link where Riso should be.', `With 56 Ω between them, the pin would show about ${Math.round(w.pin)}% and the load about ${Math.round(w.load)}%. Here both show ${num(f.pin, 2)}%.`
    ]
}];

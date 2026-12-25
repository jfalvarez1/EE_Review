'use strict';
// Module 14. The start-up capacitor, the shunt and the bleeder. Their values are read from the drawings, and the shunt circuits are
// solved from them, with a look at which way round the comparator is.
const assert = require('node:assert/strict');
const { solve } = require('../lesson-numbers'), { pinsOf } = require('../check-diagram-nets');
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); }, like = t => y => y.toFixed((t.split('.')[1] || '').length);
const operand = (x, f) => { let n = 3; while (n < 9 && f(+num(x, n)) !== f(x)) n++; return num(x, n); };
// The solver gives six decimals.
const tidy = x => +x.toPrecision(6), SIZE = { mΩ: 1e-3, Ω: 1, kΩ: 1e3, mV: 1e-3, V: 1, µA: 1e-6, µF: 1e-6, nF: 1e-9 }, si = s => { const [x, u] = s.split(' '); assert(u in SIZE, 'no size for ' + s); return x * SIZE[u]; };
const named = (spec, label) => spec.parts.find(p => p.label === label);

// 14-9. The load current rises until the + input of the comparator is above the − input. `load` stands in the place of the box "Load".
const shunt = (spec, load, change = {}) => {
    const box = spec.blocks.find(b => b.label === 'Load'), vth = si(change.Vthreshold || named(spec, 'Vthreshold').value), pins = pinsOf(spec.parts.find(p => p.key === 'comparator')), at = name => { const p = pins.find(q => q.name === name); return [p.x, p.y]; };
    const parts = spec.parts.flatMap(p => p.key === 'comparator' ? [] : p.key === 'vcc' ? [{ key: 'port', x: p.x + 15, y: p.y + 10, label: p.label }] : p.label === 'shut down' ? [] : p.label === 'Rs' ? [{ ...p, value: si(change.Rs || p.value) + ' Ω' }] : p.key === 'ground' && change.joint && p.x === named(spec, 'Rs').x ? [{ key: 'resistor', x: p.x, y: p.y + 15, rotate: 90, label: 'joint', value: change.joint + ' Ω' }, { ...p, y: p.y + 50 }] : [p]);
    const c = solve({ ...spec, blocks: [], parts: [...parts, { key: 'resistor', x: box.x, y: box.y, rotate: 90, label: 'Load', value: load + ' Ω' }], wires: [...spec.wires.filter(w => w[0][0] !== 235), [[box.x, box.y - box.h / 2], [box.x, box.y - 25]], [[box.x, box.y + box.h / 2], [box.x, box.y + 25]]] }, { ports: { [parts.find(p => p.key === 'port').label]: 12 }, source: vth });
    const plus = c.at(...at('in_pos')), minus = c.at(...at('in_neg'));
    assert(Math.abs(minus - vth) < 1e-6 && plus > 0, 'the comparator does not compare Rs with Vth');
    return { amps: c.through.Load / 1e3, plus, minus, rs: c.across.Rs };
};
// The current at which it shuts down. The voltage for each ampere comes from a very small load, because the solver gives six decimals.
const trip = (spec, change, vth) => { const s = shunt(spec, 0.01, change), perAmp = s.plus / s.amps; return { amps: (vth ?? s.minus) / perAmp, rsPerAmp: s.rs / s.amps, perAmp, vth: s.minus }; };
const early = (spec, s) => {
    const change = { ...s, Rs: s.Rs || undefined }, t = trip(spec, change);
    return { supply: 12, vth: t.vth * 1e3, input: t.amps * t.perAmp * 1e3, load: t.amps, shunt: t.amps * t.rsPerAmp * 1e3 };
};

module.exports = [{
    lesson: '14-8', id: 'm14l08-soft-start', unit: 'nF', picture: ['10 microamperes'], values: { Iss: '10 µA', Css: '?' },
    grid: { Css: [4.7, 10, 22, 47, 100, 220, 1000] }, given: ['10 ms or less', '1 A or less'],
    rows: (v, circuit) => {
        const ms = v.Css * 1e-9 * 0.8 / si(circuit.value('Iss')) * 1e3, amps = 470e-6 * 5 / (ms / 1e3), T = x => beside(x, 10) + ' ms', A = x => beside(x, 1) + ' A', start = operand(ms, y => A(2.35 / y));
        return [
            { name: 'Time to full output', value: ms, print: T, pass: ms <= 10, want: '10 ms or less', says: [`${v.Css} nF × 0.8 V ÷ 10 µA = ${T(ms)}. A smaller Css makes the start shorter.`] },
            { name: 'Charging current', value: amps, print: A, pass: amps <= 1, want: '1 A or less', says: [`The start takes ${v.Css} nF × 0.8 V ÷ 10 µA = ${start} ms, and 470 µF × 5 V ÷ ${start} ms = ${A(amps)}. A larger Css makes the start longer and the current smaller.`] }
        ];
    },
    right: [{ Css: 47 }, { Css: 100 }], model: { Css: 47 }, margins: [{ Css: 1.1 * 10 / 8.5 }, { Css: 0.9 * 10 / 12 }],
    traps: [[{ Css: 10 }, 'Charging current'], [{ Css: 22 }, 'Charging current'], [{ Css: 220 }, 'Time to full output'], [{ Css: 1000 }, 'Time to full output']],
    says: own => {
        const [t, i] = own({ Css: 47 }), [t2, i2] = own({ Css: 100 }), least = 470e-6 * 5 / 1, worst = 1.1 * 100e-9 * 0.8 / 8.5e-6 * 1e3; assert(worst > 10);
        return [
            'Css for a 5 V supply', 'A 5 V supply has a 470 µF capacitor at its output.', 'the current source Iss charges Css with 10 µA.', 'The output is at 5 V when Vss reaches 0.8 V. No load is connected during the start.', 'The next rail starts 10 ms after this one.', 'Charging current of the 470 µF', 'The 5 V supply can deliver no more than 1 A while it starts.',
            'The charging current is 470 µF × 5 V ÷ the start time. How long does the start have to take to keep it at 1 A or less?', `The start has to take at least 470 µF × 5 V ÷ 1 A = ${num(least * 1e3)} ms, and at most 10 ms.`, 'It reaches 0.8 V after Css × 0.8 V ÷ 10 µA.', `470 µF × 5 V ÷ 1 A = ${num(least * 1e3)} ms.`, `For 2.35 ms, Css is 10 µA × 2.35 ms ÷ 0.8 V = ${num(1e-5 * least / 0.8 * 1e9)} nF. For 10 ms it is 10 µA × 10 ms ÷ 0.8 V = 125 nF.`, `47 nF and 100 nF are in this range. 100 nF gives ${t2}, close to the limit of 10 ms, and 47 nF gives ${t}.`,
            `Css = 47 nF. The output reaches 5 V after ${t}, and the charging current is ${i}.`, `100 nF gives ${t2} and ${i2}, if the 10 µA are exact. The data sheet of one real controller, the TI LM5145, gives 8.5 µA to 12 µA. If Css is also 10% too large, the start takes 110 nF × 0.8 V ÷ 8.5 µA = ${num(worst)} ms, longer than the 10 ms allowed. 47 nF stays inside both limits.`
        ];
    }
},
{
    lesson: '14-9', id: 'm14l09-sense-resistor', unit: { Rs: 'mΩ', P: 'W' }, picture: ['12 V', '75 mV'], values: { Rs: '?', Vthreshold: '75 mV' },
    grid: { Rs: [20, 25, 27, 30, 33, 36], P: [0.1, 0.25, 0.5, 1] }, given: ['2.2 A or more', '3 A or less', 'at least 2 × the largest power in Rs'],
    rows: (v, circuit) => {
        const spec = circuit.spec({}), vth = si(circuit.value('Vthreshold')), at = k => tidy(trip(spec, { Rs: v.Rs + ' mΩ' }, vth * k).amps), low = at(0.9), high = at(1.1), W = tidy(high * vth * 1.1), need = 2 * W, fits = low >= 2.2 && high <= 3;
        const L = x => beside(x, 2.2) + ' A', H = x => beside(x, 3) + ' A', N = x => beside(x, v.P), watts = operand(W, y => N(2 * y));
        return [
            { name: 'Lowest current that can cause a shutdown', value: low, print: L, pass: low >= 2.2, want: '2.2 A or more', says: [`67.5 mV ÷ ${v.Rs} mΩ = ${L(low)}. A smaller Rs needs more current to reach the threshold.`] },
            { name: 'Highest current before the shutdown', value: high, print: H, pass: high <= 3, want: '3 A or less', says: [`82.5 mV ÷ ${v.Rs} mΩ = ${H(high)}. A larger Rs reaches the threshold at a lower current.`] },
            { name: 'Power rating of Rs', value: v.P, print: x => x + ' W', pass: v.P >= need, want: N(need) + ' W or more', says: [`Rs turns up to ${operand(high, y => like(watts)(y * 0.0825))} A × 82.5 mV = ${watts} W into heat, and 2 × ${watts} W = ${N(need)} W. ${fits ? 'Choose a higher rating.' : 'Correct Rs first. The heat depends on it.'}`] }
        ];
    },
    right: [{ Rs: 30, P: 0.5 }, { Rs: 30, P: 1 }], model: { Rs: 30, P: 0.5 },
    traps: [[{ Rs: 33, P: 0.5 }, 'Lowest current that can cause a shutdown'], [{ Rs: 27, P: 1 }, 'Highest current before the shutdown'], [{ Rs: 30, P: 0.25 }, 'Power rating of Rs'], [{ Rs: 25, P: 1 }, 'Highest current before the shutdown']],
    says: (own, circuit) => {
        const m = own({ Rs: 30, P: 0.5 }), W = 0.0825 ** 2 / 0.03, plain = r => num(75 / r);
        assert(m[0] === '2.25 A' && m[1] === '2.75 A' && Math.abs(1 - 30 / 31 - 0.03) < 0.005 && Math.abs(5 / 75 - 0.067) < 0.001);
        return [
            'A shunt that protects a 3 A supply', 'when the voltage across Rs is higher than Vthreshold, which is 75 mV.', 'anywhere from 10% below to 10% above 75 mV.', 'The load takes up to 2 A in normal use. 2.2 A leaves a margin of 10%.', 'The supply can deliver 3 A at most.', 'The lowest current belongs to 67.5 mV across Rs. The highest current belongs to 82.5 mV.', 'Rs gets hottest just before the shutdown, with 82.5 mV across it.',
            '10% below 75 mV is 67.5 mV, and 10% above it is 82.5 mV.', `Rs can be at most 67.5 mV ÷ 2.2 A = ${num(67.5 / 2.2)} mΩ. It has to be at least 82.5 mV ÷ 3 A = ${num(82.5 / 3)} mΩ. In the list only 30 mΩ fits.`, `The highest current before the shutdown is 82.5 mV ÷ 30 mΩ = ${m[1]}. ${m[1]} × 82.5 mV = ${num(W)} W, and 2 × ${num(W)} W = ${num(2 * W)} W. A rating of 0.5 W is enough.`,
            `Rs = 30 mΩ with a power rating of 0.5 W. The shutdown then comes between ${m[0]} and ${m[1]}.`, `If you calculate only with 75 mV, 33 mΩ gives ${plain(33)} A and 27 mΩ gives ${plain(27)} A. Both are between 2.2 A and 3 A. With the tolerances, 33 mΩ can shut the supply down at ${num(67.5 / 33)} A, close to the 2 A of normal use. With 27 mΩ the current can reach ${num(82.5 / 27)} A before the shutdown,`, 'A large part of the 10% can come from the comparator. The offset voltage of a common one, the LM393, can be 5 mV at 25 °C. It then reacts 5 mV too early or too late, almost 7% of 75 mV.', `In a short circuit the current can go above ${m[1]} during this time.`, 'If the comparator also measures 1 mΩ of copper, the limit falls by 3%.'
        ];
    }
},
{
    lesson: '14-9', id: 'm14l09-early-trip', parts: ['12 V', 'Rs 30 mΩ', 'Vthreshold 75 mV', 'shut down'], picture: ['12 V', '30 milliohms', '75 mV'],
    fault: { Rs: '300 mΩ' }, right: 'rs', wrong: { threshold: { Vthreshold: '7.5 mV' }, joint: { joint: 0.27 }, peak: {}, short: { load: 4.7 } },
    worded: { joint: 'The solder joint between Rs and ground is bad and has 270 mΩ.', peak: 'The load takes a short peak of more than 2.5 A when it starts.', short: 'The load is partly shorted and has only 4.7 Ω.' },
    probes: early,
    print: (id, x) => ({ supply: x.toFixed(1) + ' V', vth: num(x) + ' mV', input: num(x) + ' mV', load: num(x) + ' A', shunt: num(x) + ' mV' })[id],
    says: ({ faulty: f, working: w, others: { threshold: [t], joint: [j] }, print }) => {
        assert(Math.abs(w.load - 2.5) < 1e-3 && Math.abs(t.load - 0.25) < 1e-3 && Math.abs(t.shunt - 7.5) < 0.01 && Math.abs(j.load - 0.25) < 1e-3 && Math.abs(j.shunt - 7.5) < 0.01 && 12 / 4.7 > w.load);
        return [
            'A 1 A load and a limit of 2.5 A', 'The load should take 1 A. The circuit should shut the supply down only above 2.5 A.', '12 V supply', 'The supply keeps its 12 V until the shutdown.', 'The shutdown comes at a tenth of 2.5 A. The load takes less than its normal 1 A at this moment, so it is not the reason.', 'All of the 75 mV is across Rs itself, so its joint to ground is good. A good Rs of 30 mΩ has 75 mV across it only at 75 mV ÷ 30 mΩ = 2.5 A.',
            'Vthreshold is 7.5 mV. It should be 75 mV.', 'The circuit would shut down at 7.5 mV ÷ 30 mΩ = 0.25 A. Rs would then have 7.5 mV across it.', 'Rs is 300 mΩ. It should be 30 mΩ.', `${print('shunt', f.shunt)} ÷ ${print('load', f.load)} = 300 mΩ, ten times the right value. So Rs reaches the threshold at a tenth of the current. The markings look alike: R030 means 30 mΩ, and R300 means 300 mΩ.`,
            'The comparator would measure across 30 mΩ + 270 mΩ = 300 mΩ, and the circuit would shut down at 0.25 A. Most of the 75 mV would be across the joint, and Rs itself would have 7.5 mV across it.', 'The load current at the moment of the shutdown would be 2.5 A.', `The load would take about 12 V ÷ 4.7 Ω = ${num(12 / 4.7)} A, and the scope would show about 2.5 A.`,
            'The load takes only 0.25 A at the moment of the shutdown.', 'With 30 mΩ, a current of 0.25 A gives 7.5 mV. Rs has 75 mV across it, so its resistance is ten times too large.'
        ];
    }
},
{
    lesson: '14-12', id: 'm14l12-bleeder', unit: { R: 'kΩ', P: 'W' }, picture: ['24 V', '4700 microfarads'], values: { R: '?', C: '4700 µF' },
    grid: { R: [0.68, 0.91, 1, 1.1, 1.2, 1.5, 2.2], P: [0.25, 0.5, 1, 2] }, given: ['10 s or less', '0.6 W or less', '2 × this heat or more'],
    rows: (v, circuit) => {
        const V0 = parseFloat(circuit.spec({}).parts.find(p => p.key === 'port').label), C = si(circuit.value('C')) * 1.2, t = v.R * 1e3 * C * Math.log(V0 / 5), W = V0 ** 2 / (v.R * 1e3), S = x => beside(x, 10) + ' s', H = x => beside(x, 0.6) + ' W', N = x => beside(x, v.P), tau = operand(v.R * 1e3 * C, y => S(1.569 * y));
        return [
            { name: 'Time from 24 V to 5 V', value: t, print: S, pass: t <= 10, want: '10 s or less', says: [`The capacitor can have 4700 µF × 1.2 = 5640 µF. RC is then ${v.R} kΩ × 5640 µF = ${tau} s. The logarithm of 24 V ÷ 5 V is 1.569, and 1.569 × ${tau} s = ${S(t)}. A smaller R discharges the capacitor faster.`] },
            { name: 'Heat in R', value: W, print: H, pass: W <= 0.6, want: '0.6 W or less', says: [`24 V × 24 V ÷ ${v.R} kΩ = ${H(W)}. A larger R turns less power into heat.`] },
            { name: 'Power rating of R', value: v.P, print: x => x + ' W', pass: v.P >= 2 * W, want: N(2 * W) + ' W or more', says: [`2 × ${operand(W, y => N(2 * y))} W = ${N(2 * W)} W. Choose a higher rating.`] }
        ];
    },
    right: [{ R: 1, P: 2 }, { R: 1.1, P: 2 }], model: { R: 1, P: 2 }, margins: [{ R: 1.05 }, { R: 1.1 }],
    traps: [[{ R: 1.2, P: 2 }, 'Time from 24 V to 5 V'], [{ R: 0.91, P: 2 }, 'Heat in R'], [{ R: 1.1, P: 1 }, 'Power rating of R'], [{ R: 1.1, P: 0.5 }, 'Power rating of R']],
    says: own => {
        const m = own({ R: 1, P: 2 }), more = own({ R: 1.1, P: 2 }), ln = +Math.log(24 / 5).toFixed(3), W = 576 / 1000;
        // Followed step by step, the largest capacitor reaches 5 V at the same time.
        { let u = 24, t = 0; for (; u > 5; t += 1e-3) u -= u / 1000 / 5640e-6 * 1e-3; assert(Math.abs(t - parseFloat(m[0])) < 0.01, 'time with 1 kΩ: ' + t); }
        return [
            'A bleeder for a 24 V rail', 'A machine has an electrolytic capacitor of 4700 µF on its 24 V rail.', 'The capacitor may hold 20% more than its printed value.', 'Time from 24 V to 5 V, if C is 20% larger', 'The machine may be switched on again after 10 s. It starts cleanly only when the rail is below 5 V.', 'The largest capacitor has 4700 µF × 1.2 = 5640 µF.', `The time from 24 V to 5 V is RC times the natural logarithm of 24 V ÷ 5 V, and that logarithm is ${ln.toFixed(3)}.`,
            '4700 µF × 1.2 = 5640 µF.', `The time is RC × ln(24 V ÷ 5 V), and this logarithm is ${ln.toFixed(3)}. So RC can be at most 10 s ÷ 1.569 = ${num(10 / ln)} s, and R can be at most ${num(10 / ln)} s ÷ 5640 µF = ${num(10 / ln / 5.64)} kΩ.`, `24 V × 24 V ÷ 0.6 W = 960 Ω. 1 kΩ and 1.1 kΩ are between 960 Ω and ${num(10 / ln / 5.64)} kΩ. 1 kΩ discharges the capacitor faster.`, `With 1 kΩ the heat is 24 V × 24 V ÷ 1 kΩ = ${m[1]}, and 2 × ${m[1]} = ${num(2 * W)} W. So take 2 W.`,
            `R = 1 kΩ with a power rating of 2 W. With the largest capacitor the rail reaches 5 V after ${m[0]}, and the heat is ${m[1]}.`, `1.1 kΩ also meets the limits, with ${more[0]} and ${more[1]}. But an electrolytic capacitor holds more when it is hot. With 5% more, for example, 1.1 kΩ needs ${num(1.1 * 1.05 * 5.64 * ln)} s and 1 kΩ needs ${num(1.05 * 5.64 * ln)} s.`, `If you calculate with the printed 4700 µF, 1.2 kΩ takes ${num(1.2 * 4.7 * ln)} s and seems to fit. With the largest capacitor it takes ${own({ R: 1.2, P: 2 })[0]}.`, `Take a 1% resistor. A 1 kΩ resistor that is 5% too small turns ${num(576 / 950)} W into heat, more than the 0.6 W allowed.`, 'So nobody may rely on this resistor alone.'
        ];
    }
}];

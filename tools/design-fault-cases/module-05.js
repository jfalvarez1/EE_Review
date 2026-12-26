'use strict';
// Module 5. Bipolar transistors, solved from the drawings. The design tasks use the rules for paper (VBE = 0.7 V, no base
// current), because that is what the tasks tell the reader to use. The readings of the fault exercises come from the exponential model.
const assert = require('node:assert/strict');
const { circuit: transistor, SILICON, HAND } = require('../circuit-transistor');
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], LIST = E24.slice(0, -1).join(', ') + ' or 91.';
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const between = (x, a, b) => beside(x, x < a ? a : b), kilo = r => num(r) + ' kΩ', ohm = r => num(r) + ' Ω', parallel = (a, b) => a * b / (a + b);
const DECADES = [0.01, 0.1, 1, 10, 100], all = DECADES.flatMap(d => E24.map(x => +(x * d).toPrecision(3))), inSeries = r => all.some(x => Math.abs(x / r - 1) < 1e-9);
const once = f => { const seen = new Map(); return (key, ...rest) => { const k = JSON.stringify(key); if (!seen.has(k)) seen.set(k, f(...rest)); return seen.get(k); }; };
// The values in the drawing, as part of the key, so that a changed drawing is solved again.
const shape = spec => spec.parts.map(p => [p.key, p.label || '', p.value || '', p.rotate || 0, !!p.mirror]);
const values = (v, unit) => Object.fromEntries(Object.entries(v).map(([id, x]) => [id, +x.toFixed(9) + ' ' + unit]));
const swap = (spec, change) => ({ ...spec, parts: spec.parts.map(p => change[p.label] ? { ...p, value: change[p.label] } : p) }), OPEN = '1000000 MΩ', SHORT = '0.001 Ω';
// As many digits of x as it takes for the sum f to print the same result as with the exact x.
const operand = (x, f) => { let n = 3; while (n < 9 && f(+num(x, n)) !== f(x)) n++; return num(x, n); }, like = t => y => y.toFixed((t.split('.')[1] || '').length);
// Without the last digits of a computer, for which 15 × 0.82 is a little less than 12.3.
const times = (a, b) => +(a * b).toPrecision(6);
const without = v => { const off = Object.keys(v).filter(id => !inSeries(v[id])); return { name: 'E24 values', value: off.length ? 'all but ' + off.join(', ') : 'all ' + Object.keys(v).length, print: String, pass: !off.length, want: 'E24 values', says: off.map(id => id + ' = ' + kilo(v[id])) }; };

// 5-9. The base resistor of a relay driver.
// 13 kΩ gives a ratio of exactly 147.5, so the last digits of the solver must not decide how it is rounded.
const relay = once(spec => { const c = transistor(spec, { ports: { pin: 3.3 }, npn: HAND }).rest(), seven = x => +x.toPrecision(7); return { ic: seven(1e3 * c.through.Relay), ib: seven(1e3 * c.through.RB), ce: c.at(175, 150) }; });
// 5-9. The switch that gets hot. The heater, the drive, the gain and the joint at the emitter can each be wrong.
const hot = once((spec, s) => {
    const drawn = !s.joint ? spec : { ...spec, parts: spec.parts.flatMap(p => p.key === 'ground' ? [{ key: 'resistor', x: p.x, y: p.y + 15, rotate: 90, label: 'joint', value: s.joint }, { ...p, y: p.y + 50 }] : [p]) };
    const c = transistor(drawn, { ports: { drive: s.drive || 5 }, npn: { ...SILICON, beta: s.beta || SILICON.beta } }).rest();
    return { collector: c.at(175, 125), load: 1e3 * c.through.Load, base: c.at(135, 160), drive: s.drive || 5, ib: 1e3 * c.through.RB, emitter: c.at(175, 195) };
});
// 5-5. The bias from 5 V. A saturated transistor hides what the divider and RE were chosen for, so those are read with a very small RC.
const stage = once((spec, npn) => {
    const read = s => { const c = transistor(s, { npn }).rest(); return { VB: c.at(125, 155), VE: c.at(165, 190), VC: c.at(165, 120), ie: 1e3 * c.through.RE, ic: 1e3 * c.through.RC }; };
    const real = read(spec), full = real.VC - real.VE < 0.201, r = full ? read(swap(spec, { RC: SHORT })) : real;
    return { ...r, full, off: r.ie < 1e-6, VC: real.VC };
});
// 5-6. The amplifier at rest.
const DEAD = { ...SILICON, is: 1e-40 };
const amplifier = once((spec, s) => { const c = transistor(spec, { ports: { in: 0, out: null, '12 V': s.supply === undefined ? 12 : s.supply }, npn: s.dead ? DEAD : SILICON }).rest(); return { emitter: c.at(185, 200), base: c.at(145, 165), collector: c.at(185, 130), supply: Math.abs(1e3 * c.supply['12 V']) }; });
// 5-7. The follower at rest, and the lowest and highest output once the capacitors have settled.
const resting = once((spec, npn) => { const c = transistor(spec, { ports: { in: 0, out: null }, npn }).rest(); return { VB: c.at(145, 150), VE: c.at(185, 185), ie: 1e3 * c.through.RE, supply: 1e3 * c.supply['12 V'], divider: 1e3 * c.through.R1 }; });
const FOLLOWER = { ...SILICON, beta: 150 };
const wave = once((spec, peak, V, npn, periods) => {
    const [out] = transistor(spec, { ports: { in: 0, out: null, '12 V': V }, npn }).wave('in', t => peak * Math.sin(2 * Math.PI * 1e3 * t), periods * 1e-3, 1e-5, [280, 200]), last = out.slice(-100);
    return { low: Math.min(...last), high: Math.max(...last) };
});

// Every design of the grid of 5-7 that meets all limits.
const RIGHT_SWING = [[12, 16, [1.1, 1.2, 1.3, 1.5]], [15, 16, [1, 1.1, 1.2, 1.3]], [15, 22, [1.1, 1.2, 1.3, 1.5]], [22, 22, [0.91, 1, 1.1, 1.2, 1.3]]].flatMap(([R1, R2, list]) => list.map(RE => ({ R1, R2, RE })));

module.exports = [
{
    lesson: '5-9', id: 'm05l09-relay-base', unit: 'Ω', picture: ['3.3 V', '400 ohms', '12 V', '12 V'], values: { RB: '?', Relay: '400 Ω' },
    grid: { RB: [330, 470, 560, 620, 640, 660, 680, 700, 750, 820, 870, 890, 910, 1100, 1120, 13000] },
    given: ['10 or less', '4 mA or less', 'an E24 value'],
    rows: (v, circuit) => {
        const spec = circuit.spec(values(v, 'Ω')), s = relay(shape(spec), spec), ratio = s.ic / s.ib, mA = x => beside(x, 4) + ' mA', times = x => beside(x, 10);
        const gets = `RB gets 3.3 V − 0.7 V = 2.6 V, and 2.6 V ÷ ${ohm(v.RB)} = ${mA(s.ib)}.`;
        return [
            { name: 'IC ÷ IB', value: ratio, print: times, pass: ratio <= 10, want: '10 or less', says: [`${gets} The coil needs 11.8 V ÷ 400 Ω = ${num(s.ic)} mA, which is ${times(ratio)} times as much. A smaller RB gives more base current.`] },
            { name: 'Current from the pin', value: s.ib, print: mA, pass: s.ib <= 4, want: '4 mA or less', says: [`${gets} A larger RB takes less current from the pin.`] },
            { name: 'An E24 value', value: v.RB, print: ohm, pass: inSeries(v.RB / 1000), want: 'an E24 value', says: [`The nearest E24 values are ${ohm(1000 * Math.max(...all.filter(x => x < v.RB / 1000)))} and ${ohm(1000 * Math.min(...all.filter(x => x > v.RB / 1000)))}.`] }
        ];
    },
    right: [680, 750, 820].map(RB => ({ RB })), model: { RB: 750 },
    traps: [[{ RB: 13000 }, 'IC ÷ IB'], [{ RB: 1100 }, 'IC ÷ IB'], [{ RB: 560 }, 'Current from the pin'], [{ RB: 700 }, 'An E24 value']],
    says: (own, circuit) => {
        const spec = circuit.spec({ RB: '750 Ω' }), s = relay(shape(spec), spec), least = s.ic / 10, ib = r => own({ RB: r })[1];
        assert(Math.abs(s.ce - 0.2) < 1e-3, 'the relay driver is not saturated');
        return [
            'A 12 V relay and a 3.3 V pin', 'has to switch a 12 V relay through Q1. A relay is a switch that closes when current flows through its coil. The coil of this one has a resistance of 400 Ω.', 'Use VBE = 0.7 V and VCE = 0.2 V for a transistor that is on.', 'This ratio is the forced β of this lesson.', 'Up to 4 mA the voltage of the pin stays at 3.3 V.', 'for example 330',
            'How much current flows through 400 Ω when Q1 is on?', 'A tenth of the coil current is the least that the base needs.', `The coil gets 12 V − 0.2 V = 11.8 V, and 11.8 V ÷ 400 Ω = ${num(s.ic)} mA.`, `The base needs at least ${num(s.ic)} mA ÷ 10 = ${num(least)} mA. The pin gives 4 mA at most.`,
            `RB gets 3.3 V − 0.7 V = 2.6 V. 2.6 V ÷ 4 mA = ${num(2600 / 4)} Ω, and 2.6 V ÷ ${num(least)} mA = ${num(2600 / least)} Ω.`, `750 Ω is close to the middle. 2.6 V ÷ 750 Ω = ${ib(750)}, and ${num(s.ic)} mA ÷ ${ib(750)} = ${num(s.ic / parseFloat(ib(750)), 2)}.`,
            'RB = 750 Ω. 680 Ω and 820 Ω are also between the limits.', `With a typical β of 150 you would calculate a base current of only ${num(s.ic)} mA ÷ 150 = ${num(s.ic / 150)} mA and an RB of ${num(2.6 / (s.ic / 150), 2)} kΩ.`, `If you forget VBE, you get 3.3 V ÷ ${num(least)} mA = ${num(3.3 / least)} kΩ. But 1.1 kΩ gives only ${ib(1100)}, and the ratio is ${own({ RB: 1100 })[0]}.`, `560 Ω is too small. It takes ${ib(560)}, and the pin keeps its 3.3 V only up to 4 mA.`, 'Without D1 the collector voltage would jump far above 12 V.'
        ];
    }
},
{
    lesson: '5-9', id: 'm05l09-hot-switch', parts: ['12 V', 'Load 100 Ω', 'Q1', 'RB 330 Ω', 'drive'], picture: ['330 ohms', '100 ohms', '12 V'],
    names: { Load: 'heater' }, fault: { RB: '10 kΩ' }, right: 'rb', wrong: { short: { Load: '47 Ω' }, weak: { drive: 0.925 }, gain: { beta: 5.81 }, joint: { joint: '40 Ω' } },
    // The weak drive and the low gain are chosen so that the collector reads the same as with the wrong RB.
    probes: (spec, s) => { const { emitter, ...r } = hot([shape(spec), s], spec, s); return Object.defineProperties(r, { emitter: { value: emitter } }); },
    print: (id, x) => ({ collector: x.toFixed(2) + ' V', load: x.toFixed(1) + ' mA', base: x.toFixed(2) + ' V', drive: x.toFixed(2) + ' V', ib: x.toFixed(2) + ' mA' })[id],
    says: ({ faulty: f, working: w, others: { short: [a], weak: [b], gain: [g], joint: [j] }, print }) => {
        const V = print('collector', f.collector), mA = print('load', f.load), load = 12 - f.collector;
        assert(w.collector < 0.2 && w.load > 118 && Math.abs(b.ib / f.ib - 1) < 0.02 && Math.abs(g.ib / w.ib - 1) < 0.01 && Math.abs(g.collector - f.collector) < 0.05 && f.collector * f.load > 10 * w.collector * w.load);
        return [
            'turns on a small heater of 100 Ω', 'When the switch is on, the drive should be at 5 V.', `The readings come from a simulation with a 2N3904 that has a β of ${SILICON.beta}.`, `A saturated switch shows about 0.2 V. So Q1 is only partly on. It carries current and has ${V} across it`, 'It should be almost 120 mA, because 12 V ÷ 100 Ω = 120 mA.', 'The base of a transistor that conducts is at 0.7 V to 0.8 V.', 'The drive gives its full 5 V.', `With 330 Ω it would be about ${num(5 - w.base, 2)} V ÷ 330 Ω = ${num(w.ib)} mA.`,
            `RB is 10 kΩ. It should be 330 Ω.`, `RB has 5 V − ${print('base', f.base)} = ${(5 - f.base).toFixed(2)} V across it, and ${(5 - f.base).toFixed(2)} V ÷ ${print('ib', f.ib)} = 10 kΩ. With a β of ${SILICON.beta}, this small base current lets only ${mA} flow through Q1. The heater gets ${load.toFixed(2)} V, and the other ${V} stay across Q1. ${V} × ${mA} = ${num(f.collector * f.load, 2)} mW turns into heat in Q1.`,
            `partly shorted and has only 47 Ω.`, 'You can also calculate the resistance of the heater. Its voltage is 12 V minus the collector voltage.', `The heater would then get about ${num(a.load ** 2 * 47e-6, 1)} W instead of ${num(w.load ** 2 * 100e-6, 2)} W and would be too hot. Q1 would still get ${num(a.ib)} mA of base current and would carry about ${num(a.load, 2)} mA.`, `its voltage drops to about ${num(b.drive, 1)} V.`, 'with a β of only 6.', `With 330 Ω it would still be about ${num(w.ib)} mA.`, 'is bad and has 40 Ω.', j.emitter > 3 && j.emitter < 3.7 && `But the emitter would then be more than 3 V above ground, and the base with it. The base current would be about ${num(j.ib, 2)} mA.`,
            'The drive gives its full 5 V, so the fault comes after it.', `The base should get ${num(w.ib)} mA, and it gets ${print('ib', f.ib)}.`
        ];
    }
},
{
    lesson: '5-5', id: 'm05l05-bias-5v', unit: 'kΩ', picture: ['5 V'], values: { RE: '?', RC: '?', R1: '?', R2: '?' },
    grid: { RE: [0.3, 0.75, 1, 1.1], RC: [1.8, 1.9, 2, 3, 3.5], R1: [2.4, 24, 47, 56, 240], R2: [1.3, 11, 12, 13, 130] },
    given: ['0.9 mA to 1.1 mA', '1 V to 1.3 V', '2.7 V to 3.5 V', '10 × RE or less', '200 µA or less', 'E24 values'],
    rows: (v, circuit) => {
        const spec = circuit.spec(values(v, 'kΩ')), s = stage(shape(spec), spec, HAND), both = parallel(v.R1, v.R2), uA = 5e3 / (v.R1 + v.R2), full = () => 'Q1 is saturated';
        const mA = x => between(x, 0.9, 1.1) + ' mA', C = x => between(x, 2.7, 3.5) + ' V', E = x => between(x, 1, 1.3) + ' V', P = x => beside(x, times(10, v.RE)) + ' kΩ', D = x => beside(x, 200, 4) + ' µA', ie = s.off ? 0 : s.ie, VE = s.off ? 0 : s.VE;
        const base = `The base is at 5 V × ${num(v.R2)} ÷ ${operand(v.R1 + v.R2, y => num(5 * v.R2 / y))} = ${num(s.VB)} V.`, drop = operand(ie * v.RC, y => C(5 - y)), up = operand(VE, y => mA(y / v.RE));
        return [
            { name: 'Collector current', value: ie, print: s.full ? full : mA, pass: !s.full && ie >= 0.9 && ie <= 1.1, want: '0.9 mA to 1.1 mA', says: [s.full ? `RC limits the current, so RE cannot set it. Look at the ${VE > 1.3 ? 'emitter' : 'collector'} voltage first.` : s.off ? 'Q1 is off. Look at the emitter voltage first.' : `The emitter is at ${up} V, and ${up} V ÷ ${kilo(v.RE)} = ${mA(ie)}. ${VE < 1 || VE > 1.3 ? 'The emitter voltage is outside its limits. Correct it first.' : ie < 0.9 ? 'A smaller RE lets more current flow.' : 'A larger RE lets less current flow.'}`] },
            { name: 'Emitter voltage', value: VE, print: E, pass: VE >= 1 && VE <= 1.3, want: '1 V to 1.3 V', says: [base, s.off ? 'Q1 needs 0.7 V to turn on. Make R2 larger or R1 smaller.' : `The emitter is 0.7 V lower. ${VE < 1 ? 'A larger R2 raises both.' : 'A smaller R2 lowers both.'}`] },
            { name: 'Collector voltage', value: s.VC, print: s.full ? full : C, pass: !s.full && s.VC >= 2.7 && s.VC <= 3.5, want: '2.7 V to 3.5 V', says: [s.full ? `With ${mA(ie)} the drop across RC would be ${num(ie * v.RC)} V. That does not fit above the emitter with a 5 V supply. ${VE > 1.3 ? 'The emitter voltage is too high. Correct it first.' : ie > 1.1 ? 'RE lets too much current flow. Choose a larger RE.' : 'Choose a smaller RC.'}` : s.off ? 'No current flows through RC, so the collector is at the full 5 V.' : `RC drops ${operand(ie, y => like(drop)(y * v.RC))} mA × ${kilo(v.RC)} = ${drop} V, and 5 V − ${drop} V = ${C(s.VC)}. ${ie < 0.9 || ie > 1.1 ? 'The collector current is outside its limits. Correct it first.' : s.VC < 2.7 ? 'A smaller RC drops less.' : 'A larger RC drops more.'}`] },
            { name: 'R1 ∥ R2', value: both, print: P, pass: both <= times(10, v.RE), want: kilo(times(10, v.RE)) + ' or less', says: [`${kilo(v.R1)} ∥ ${kilo(v.R2)} = ${P(both)}.`, 'Make R1 and R2 smaller and keep their ratio.'] },
            { name: 'Divider current', value: uA, print: D, pass: uA <= 200, want: '200 µA or less', says: [`5 V ÷ ${operand(v.R1 + v.R2, y => D(5e3 / y))} kΩ = ${D(uA)}. Make R1 and R2 larger and keep their ratio.`] },
            without(v)
        ];
    },
    right: [1.8, 2].flatMap(RC => [{ RE: 1, RC, R1: 24, R2: 13 }, { RE: 1.1, RC, R1: 24, R2: 13 }]).sort((a, b) => a.RE - b.RE || a.RC - b.RC), model: { RE: 1, RC: 1.8, R1: 24, R2: 13 },
    traps: [[{ RE: 0.75, RC: 3, R1: 56, R2: 12 }, 'Collector current', 'Emitter voltage', 'Collector voltage', 'R1 ∥ R2'], [{ RE: 0.3, RC: 1.8, R1: 47, R2: 12 }, 'Emitter voltage', 'R1 ∥ R2'], [{ RE: 1, RC: 1.8, R1: 240, R2: 130 }, 'R1 ∥ R2'], [{ RE: 1, RC: 1.8, R1: 2.4, R2: 1.3 }, 'Divider current'], [{ RE: 1, RC: 1.9, R1: 24, R2: 13 }, 'E24 values']],
    says: (own, circuit) => {
        const spec = circuit.spec(values({ RE: 1, RC: 1.8, R1: 24, R2: 13 }, 'kΩ')), s = stage(shape(spec), spec, HAND), old = circuit.spec(values({ RE: 0.75, RC: 3, R1: 39, R2: 9.1 }, 'kΩ')), o = stage(shape(old), old, HAND);
        const at = beta => stage([shape(spec), beta], spec, { ...HAND, beta }).ic, share = 13 / 37;
        assert(at(100) > 0.9 && at(300) < 1.1);
        return [
            '1 mA from a 5 V supply', 'This is near the middle between saturation and 5 V, so the output can go up and down.', 'The stage from the task above now gets only 5 V and should run with about 1 mA. Choose all four resistors. Calculate with VBE = 0.7 V and without base current', `With 1 V or more, a VBE that is 50 mV higher or lower changes the current by ${num(100 * 0.05 / 1)}% at most. With more than 1.3 V, too little of the 5 V is left for the output.`, 'A tenth of 100 × RE is stiff enough for a transistor with a β of 100.', 'A fifth of the collector current is enough.', 'for example 0.75', 'for example 3', 'for example 39', 'for example 9.1',
            'calculate RE from 1 mA.', 'and 5 V. RC should put it near the middle.', 'The base is 0.7 V above the emitter. What part of 5 V is that?', 'The limit for R1 ∥ R2 tells you how large the two resistors may be. The limit for the divider current tells you how small they may be.', 'With 1 V at the emitter, RE = 1 V ÷ 1 mA = 1 kΩ.', 'only 0.2 V above the emitter, at about 1.2 V. The middle between 1.2 V and 5 V is 3.1 V. RC then drops 5 V − 3.1 V = 1.9 V, and 1.9 V ÷ 1 mA = 1.9 kΩ. The nearest E24 values are 1.8 kΩ and 2 kΩ.',
            'The base has to be at 1 V + 0.7 V = 1.7 V. So R2 is 1.7 V ÷ 5 V = 0.34 of R1 + R2, and R1 is the other 0.66.', `R1 + R2 has to be at least 5 V ÷ 200 µA = ${num(5 / 0.2)} kΩ.`, `R1 ∥ R2 is 0.34 × 0.66 = ${num(0.34 * 0.66)} of R1 + R2, so R1 + R2 can be at most 10 kΩ ÷ ${num(0.34 * 0.66)} = ${num(10 / 0.2244)} kΩ.`, `Any size from ${num(5 / 0.2)} kΩ to ${num(10 / 0.2244)} kΩ is right, for example 37 kΩ. Then R2 is 0.34 × 37 kΩ = ${num(0.34 * 37)} kΩ, and R1 is ${num(37 - 0.34 * 37)} kΩ. The nearest E24 values are 13 kΩ and 24 kΩ, and 13 kΩ ÷ 37 kΩ = ${num(share)}.`,
            `The base is at 5 V × ${num(share)} = ${num(s.VB)} V and the emitter at ${num(s.VE)} V. The current is ${num(s.ie)} mA, and the collector is at ${num(s.VC)} V.`, 'RE = 1 kΩ, RC = 1.8 kΩ, R1 = 24 kΩ and R2 = 13 kΩ.', 'The divider from the 12 V stage does not work here.', `39 kΩ and 9.1 kΩ put the base at ${num(12 * 9.1 / 48.1)} V with a 12 V supply, but only at ${num(o.VB)} V with 5 V. VBE is 0.7 V with both supplies, so only ${num(o.VE)} V would be left for RE.`,
            `the collector current is then ${num(at(100))} mA with a β of 100 and ${num(at(300))} mA with a β of 300.`, `A design right at the limit for R1 ∥ R2 loses about ${num(100 * (1 - 1 / (1 + 10 / 101)), 1)}% of its current with a β of 100.`
        ];
    }
},
{
    lesson: '5-6', id: 'm05l06-cut-off', nearTwin: true, parts: ['12 V', 'in', 'CIN 10 µF', 'R1 47 kΩ', 'R2 5.6 kΩ', 'RC 6 kΩ', 'Q1', 'RE 600 Ω', 'COUT 10 µF', 'RLOAD 10 kΩ', 'out'], picture: ['12 V', '47 kilohms', '5.6 kilohms', '6 kilohms', '600 ohms', '10 kilohms'],
    fault: { R1: OPEN }, right: 'r1', wrong: { r2: { R2: SHORT }, rc: { RC: OPEN }, open: { supply: 0 }, q1: { dead: true } },
    probes: (spec, s) => amplifier([shape(spec), s], spec, s),
    print: (id, x) => id === 'supply' ? x.toFixed(2) + ' mA' : x.toFixed(2) + ' V',
    says: ({ others: { r2: [a], rc: [b], q1: [d] } }) => [
        'This board has the same amplifier.', 'The input is a sine of 20 mV peak to peak', 'Beside each reading is the value for a board that works. All of these numbers come from a simulation.', 'An open R1, a shorted R2 and a missing supply would all give this reading.', 'Either no current flows through it, or it is shorted.', 'Current from the 12 V supply', `Q1 would be off. But 12 V ÷ 47 kΩ = ${num(a.supply, 2)} mA would still flow through R1.`, b.collector < 0.1 && 'The collector would then have no connection to the supply, and it would be close to 0 V.', 'The 12 V supply is not connected to the board.', 'Then no point on the board would be at 12 V, and the collector would be at 0 V.', 'Without it the base stays at 0 V and Q1 is off. No current flows anywhere, so the collector is at the full 12 V.',
        `With Q1 off, the divider would still take 12 V ÷ 52.6 kΩ = ${num(d.supply, 2)} mA.`, 'The collector is at 12 V, so the supply reaches the board and Q1 is not saturated. Q1 is off, or RC is shorted.', `The divider should take about ${num(d.supply, 2)} mA even when Q1 is off.`, 'With R2 open, Q1 would get too much base current and saturate, and the collector would not be at 12 V.', `The divider alone takes ${num(d.supply, 2)} mA. If the supply current is zero, R1 is open.`
    ],
    // With R2 open and everything else sound, Q1 saturates, as the last step says.
    onPage: ({ state, others: { q1: [d] } }) => { const r = state({ R2: OPEN }); assert(r.collector - r.emitter < 0.2 && r.supply > 1); return [`Without collector current the supply still feeds the divider, with 12 V ÷ 52.6 kΩ = ${num(d.supply, 2)} mA.`]; }
},
{
    lesson: '5-7', id: 'm05l07-follower-swing', unit: 'kΩ', picture: ['12 V', '1 kilohm'], values: { R1: '?', R2: '?', RE: '?', RL: '1 kΩ', CIN: '10 µF', COUT: '10 µF' },
    // 15 kΩ and 16 kΩ with 1.5 kΩ miss 2.2 V by less than 3 mV.
    grid: { R1: [2.2, 12, 15, 22, 220], R2: [2.2, 16, 22, 47, 220], RE: [0.82, 0.88, 0.91, 1, 1.1, 1.2, 1.3, 1.4, 1.5, 2.2] },
    given: ['2.2 V or more', '6 mA or less', '5 V to 6.5 V', '15 × RE or less', '0.5 mA or less', 'E24 values'],
    rows: (v, circuit) => {
        const spec = circuit.spec(values(v, 'kΩ')), s = resting(shape(spec), spec, HAND), RL = parseFloat(circuit.value('RL')), load = parallel(v.RE, RL), off = s.ie < 1e-6, seven = x => +x.toPrecision(7), ie = off ? 0 : seven(s.ie), VE = off ? 0 : seven(s.VE), peak = ie * load, both = parallel(v.R1, v.R2), D = x => beside(x, 0.5) + ' mA';
        const mA = x => beside(x, 6) + ' mA', E = x => between(x, 5, 6.5) + ' V', T = x => beside(x, 2.2) + ' V', P = x => beside(x, times(15, v.RE)) + ' kΩ', flow = operand(ie, y => T(y * load)), ohms = operand(load, y => T(+flow * y));
        return [
            { name: 'Limit for the negative peak', value: peak, print: T, pass: peak >= 2.2, want: '2.2 V or more', says: [off ? 'Q1 is off.' : `${kilo(v.RE)} ∥ 1 kΩ = ${ohms} kΩ, and ${flow} mA × ${ohms} kΩ = ${T(peak)}. ${VE < 5 || VE > 6.5 ? 'The emitter voltage is outside its limits. Correct it first.' : 'A smaller RE lets more current flow.'}`] },
            { name: 'Emitter current without a signal', value: ie, print: mA, pass: ie <= 6, want: '6 mA or less', says: [`${operand(VE, y => mA(y / v.RE))} V ÷ ${kilo(v.RE)} = ${mA(ie)}. ${VE < 5 || VE > 6.5 ? 'The emitter voltage is outside its limits. Correct it first.' : 'A larger RE lets less current flow.'}`] },
            { name: 'Emitter voltage without a signal', value: VE, print: E, pass: VE >= 5 && VE <= 6.5, want: '5 V to 6.5 V', says: [`The base is at 12 V × ${num(v.R2)} ÷ ${operand(v.R1 + v.R2, y => num(12 * v.R2 / y))} = ${num(s.VB)} V`, off ? 'Q1 needs 0.7 V to turn on. Make R2 larger or R1 smaller.' : `the emitter is 0.7 V lower. ${VE < 5 ? 'A larger R2 raises both.' : 'A smaller R2 lowers both.'}`] },
            { name: 'R1 ∥ R2', value: both, print: P, pass: both <= times(15, v.RE), want: times(15, v.RE) + ' kΩ or less', says: [`${kilo(v.R1)} ∥ ${kilo(v.R2)} = ${P(both)}.`, 'Make R1 and R2 smaller and keep their ratio.'] },
            { name: 'Divider current', value: seven(s.divider), print: D, pass: seven(s.divider) <= 0.5, want: '0.5 mA or less', says: [`12 V ÷ ${operand(v.R1 + v.R2, y => D(12 / y))} kΩ = ${D(seven(s.divider))}. Make R1 and R2 larger and keep their ratio.`] },
            without(v)
        ];
    },
    right: RIGHT_SWING, model: { R1: 22, R2: 22, RE: 1.2 },
    traps: [[{ R1: 2.2, R2: 2.2, RE: 1.2 }, 'Divider current'], [{ R1: 15, R2: 16, RE: 1.5 }, 'Limit for the negative peak'], [{ R1: 22, R2: 22, RE: 2.2 }, 'Limit for the negative peak'], [{ R1: 22, R2: 22, RE: 0.82 }, 'Emitter current without a signal'], [{ R1: 220, R2: 220, RE: 1.2 }, 'R1 ∥ R2'], [{ R1: 22, R2: 22, RE: 1.4 }, 'E24 values']],
    says: (own, circuit) => {
        const at = (RE, npn = HAND) => { const spec = circuit.spec(values({ R1: 22, R2: 22, RE }, 'kΩ')); return { spec, ...resting([shape(spec), npn], spec, npn) }; }, m = at(1.2), par = parallel(1.2, 1), real = at(1.2, FOLLOWER), most = 5.3 * 1 / 2.2;
        // The rule itself: a wave that is too large goes down to IE × (RE ∥ RL) in its first period, and stops there.
        const big = wave([shape(m.spec), 'first'], m.spec, 4, 12, HAND, 1);
        // 18 kΩ and 27 kΩ put the emitter at exactly 6.5 V, which is still allowed.
        assert.equal(own({ R1: 18, R2: 27, RE: 1.2 })[2], '6.5 V', 'an emitter voltage right at its limit');
        assert(Math.abs(-big.low / own({ R1: 22, R2: 22, RE: 1.2 })[0].replace(' V', '') - 1) < 0.03, 'the rule for the negative peak gives another value than the circuit: ' + big.low);
        return [
            'A 2 V wave for a 1 kΩ load', 'has to deliver a sine with a peak of 2 V to a load of 1 kΩ. Choose R1, R2 and RE. Calculate with VBE = 0.7 V', 'The wave needs 2 V. The other 10% is a reserve.', 'Near half of the 12 V supply the output has room to go up and down.', 'A tenth of 150 × RE is stiff enough for a transistor with a β of 150.', 'for example 68', 'for example 47', 'for example 2.2',
            'Try RE = 2.2 kΩ first.', 'But IE may only go up to 6 mA.', 'Two resistors of 22 kΩ put the base at 6 V. The emitter is then at 6 V − 0.7 V = 5.3 V.', `5.3 V ÷ 6 mA = ${num(5.3 / 6)} kΩ.`, 'IE is 5.3 V ÷ RE, and RE ∥ RL is RE × RL ÷ (RE + RL).', 'When you multiply them, RE cancels.', `The limit is 5.3 V × RL ÷ (RE + RL). For 2.2 V, RE + RL has to be 5.3 V × 1 kΩ ÷ 2.2 V = ${num(most)} kΩ. So RE can be ${num(most - 1)} kΩ at most.`,
            `With 1.2 kΩ the current is 5.3 V ÷ 1.2 kΩ = ${num(m.ie)} mA. 1.2 kΩ ∥ 1 kΩ = ${num(par)} kΩ, and ${num(m.ie)} mA × ${num(par)} kΩ = ${num(m.ie * par)} V.`, '22 kΩ ∥ 22 kΩ = 11 kΩ. The limit is 15 × 1.2 kΩ = 18 kΩ.', `The divider takes 12 V ÷ 44 kΩ = ${num(12 / 44)} mA.`, 'R1 = R2 = 22 kΩ and RE = 1.2 kΩ. With the same divider, every E24 value from 0.91 kΩ to 1.3 kΩ is right for RE.',
            `The 2.2 kΩ from this lesson gives a limit of only ${own({ R1: 22, R2: 22, RE: 2.2 })[0]}, so a wave with a peak of 2 V would be cut off at the bottom. Without a signal the emitter is at 5.3 V, but that does not mean that the output can go down by 5.3 V.`, `0.82 kΩ needs ${own({ R1: 22, R2: 22, RE: 0.82 })[1]}`, real.ie * par > 2 && `With base current and a β of 150 the emitter is at ${num(real.VE)} V, and the limit is ${num(real.ie * par)} V. The reserve of 10% covers this.`
        ];
    }
},
{
    lesson: '5-7', id: 'm05l07-clipped-bottom', parts: ['12 V', 'in', 'CIN 10 µF', 'R1 22 kΩ', 'R2 22 kΩ', 'Q1', 'RE 2.2 kΩ', 'COUT 10 µF', 'RL 1 kΩ', 'out'], picture: ['12 V', '22 kilohms', '2.2 kilohms', '1 kilohm'],
    fault: { RL: '100 Ω' }, right: 'load', wrong: { bias: { R2: '5.6 kΩ' }, re: { RE: '22 kΩ' }, large: { peak: 5 }, low: { supply: 5 } },
    probes: (spec, s) => {
        const peak = s.peak || 1, V = s.supply || 12, power = { ...spec, parts: spec.parts.map(p => p.label === '12 V' ? { ...p, label: '12 V' } : p) }, key = [shape(power), V, peak];
        const w = wave(key, power, peak, V, FOLLOWER, 30), free = swap(power, { RL: '100 MΩ' }), f = wave([shape(free), V, peak], free, peak, V, FOLLOWER, 30);
        const c = calm([shape(power), V], power, V);
        return Object.defineProperties({ bottom: w.low, free: f.low, input: peak, supply: c.supply }, { rest: { value: c } });
    },
    print: (id, x) => id === 'supply' ? x.toFixed(2) + ' mA' : x.toFixed(2).replace('-', '−') + ' V',
    says: ({ faulty: f, working: w, others: { bias: [a], re: [b], large: [l], low: [v] }, print }) => {
        const RE = 2.2, par = 1000 * parallel(RE, 0.1), ie = f.rest.ie, fits = w.rest.ie * parallel(RE, 1);
        assert(w.bottom < -0.95 && b.free < -0.95 && l.bottom > -2 && v.bottom > -0.8 && a.bottom > -0.8, 'the wrong causes do not fit the symptom');
        assert(b.bottom > -0.5, 'RE of 22 kΩ does not cut the wave');
        return [
            'a sine at 1 kHz with a peak of 1 V.', 'It should go down to about −1 V.', 'This alone does not prove that RL is wrong. With an RE of 22 kΩ you would read the same.', 'The bottom would also be flat.', `The divider takes ${num(f.rest.divider, 2)} mA of it, and Q1 takes about ${num(f.rest.supply - f.rest.divider, 2)} mA, the same as in the example above.`, 'R2 is 5.6 kΩ. It should be 22 kΩ.', `Q1 would take only about ${num(a.rest.ie, 1)} mA without a signal.`,
            'RL is 100 Ω. It should be 1 kΩ.', `With 100 Ω, RE ∥ RL is only ${num(par, 2)} Ω, and ${num(ie, 2)} mA × ${num(par, 2)} Ω = ${num(ie * par / 1000, 2)} V. The output wave stops close to that, at ${print('bottom', f.bottom)}.`, 'To drive 100 Ω with this wave', 'RE is 22 kΩ. It should be 2.2 kΩ.', `But Q1 would take only about ${num(b.rest.ie, 2)} mA without a signal.`,
            'Its peak is 5 V.', `A peak of 5 V is more than the ${num(fits, 2)} V that this follower can deliver, so the bottom would be flat. You would see the 5 V at the input.`, 'The supply gives only 5 V. It should give 12 V.', v.supply < 1 && `The base would then be at about ${num(v.rest.VB, 2)} V, and the whole board would take less than 1 mA without a signal.`,
            'Current from the 12 V supply without a signal', `Q1 takes ${num(f.rest.supply - f.rest.divider, 2)} mA, the same as in the example above. That rules out the bias and RE.`, `The input peak is 1 V. With RL = 1 kΩ the limit is ${num(fits, 2)} V, so this wave should fit.`
        ];
    },
    onPage: ({ working: w }) => { const RE = 2.2, par = parallel(RE, 1); return [`has RE = 2.2 kΩ, IE = 2.34 mA and a load of 1 kΩ. 2.2 kΩ ∥ 1 kΩ = ${num(par)} kΩ, and 2.34 mA × ${num(par)} kΩ = ${num(2.34 * par)} V. A sine with a peak of 1 V fits. If the peak is 2 V, the bottom of the wave is flat.`, w.rest.ie * par < 2 && 'The output is at its lowest point when Q1 delivers no current at all.', `Then the two 22 kΩ resistors put the base at 6 V, and the emitter is 0.7 V lower, at 5.3 V. You get 5.3 V ÷ 2.2 kΩ = ${num(5.3 / 2.2)} mA and a limit of ${num(5.3 / 2.2 * par)} V.`]; }
}];
// The follower without a signal, also from another supply voltage.
const calm = once((spec, V) => { const c = transistor(spec, { ports: { in: 0, out: null, '12 V': V }, npn: FOLLOWER }).rest(); return { VB: c.at(145, 150), ie: 1e3 * c.through.RE, supply: 1e3 * c.supply['12 V'], divider: 1e3 * c.through.R1 }; });

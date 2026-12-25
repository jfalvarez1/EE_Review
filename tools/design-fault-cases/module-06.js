'use strict';
// Module 6. MOSFETs, solved from the drawings with ID = ½ k (VGS − Vth)² and the triode region below it.
const assert = require('node:assert/strict');
const { circuit: transistor } = require('../circuit-transistor');
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], LIST = E24.slice(0, -1).join(', ') + ' or 91.';
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); }, between = (x, a, b) => beside(x, x < a ? a : b);
const kilo = r => r >= 1000 ? num(r / 1000) + ' MΩ' : num(r) + ' kΩ', parallel = (a, b) => a * b / (a + b), all = [0.01, 0.1, 1, 10, 100, 1000].flatMap(d => E24.map(x => +(x * d).toPrecision(3)));
// As many digits of x as it takes for the sum f to print the same result as with the exact x.
const operand = (x, f) => { let n = 3; while (n < 9 && f(+num(x, n)) !== f(x)) n++; return num(x, n); }, like = t => y => y.toFixed((t.split('.')[1] || '').length);
const once = f => { const seen = new Map(); return (key, ...rest) => { const k = JSON.stringify(key); if (!seen.has(k)) seen.set(k, f(...rest)); return seen.get(k); }; };
const shape = spec => spec.parts.map(p => [p.key, p.label || '', p.value || '', p.rotate || 0, !!p.mirror]), swap = (spec, change) => ({ ...spec, parts: spec.parts.map(p => change[p.label] ? { ...p, value: change[p.label] } : p) });
const values = v => Object.fromEntries(Object.entries(v).map(([id, x]) => [id, +x.toFixed(9) + ' kΩ']));

// 6-3. Outside saturation RD sets the current, so the other parts are then read with a very small RD.
const K = 0.025, stage = once((spec, vth) => {
    const read = s => { const c = transistor(s, { nmos: { k: K, vth } }).rest(); return { VG: c.at(125, 160), VS: c.at(165, 195), VD: c.at(165, 125), id: 1e3 * c.through.RD }; };
    const real = read(spec), low = real.VD - real.VS < real.VG - real.VS - vth, r = low ? read(swap(spec, { RD: '0.001 Ω' })) : real;
    return { ...r, low, off: r.id < 1e-6, VD: real.VD };
});
// 6-11. One example of an IRFZ44N. With 10 V at the gate it is a closed switch of 16 mΩ. Near 3.3 V it follows the square law, with a
// threshold of 3.2 V, inside the 2 V to 4 V of the data sheet. k is chosen so that it carries 0.30 A in this circuit.
const VTH = 3.2, ON = 0.016, SHEET = 0.0175, GATE = 3.3 * 1e5 / (1e5 + 100), FET = { k: 2 * 0.3 / (GATE - VTH) ** 2, vth: VTH };
const hot = once((spec, s) => {
    const read = (drive, nmos) => { const c = transistor(spec, { ports: { pin: drive }, nmos }).rest(); return { g: c.at(165, 160), d: c.at(205, 125), i: c.through.Load }; };
    const now = read(3.3, s.ohms ? { ohms: s.ohms } : FET), test = read(10, { ohms: s.ohms && s.ohms > 1 ? s.ohms : ON });
    return { vgs: now.g, vds: now.d, id: now.i, test: test.d };
});

module.exports = [
{
    lesson: '6-3', id: 'm06l03-cs-bias', unit: 'kΩ', picture: ['12 V'], values: { R1: '?', R2: '?', RS: '?', RD: '?' },
    grid: { R1: [160, 1600, 1800, 2200, 3900], R2: [91, 680, 820, 910], RS: [0.1, 0.47, 1, 1.1], RD: [1.5, 2.4, 2.5, 5.1] },
    given: ['1.8 mA to 2.2 mA', '1 V to 3 V', '6 V to 8 V', '500 kΩ or more', 'E24 values'],
    rows: (v, circuit) => {
        const spec = circuit.spec(values(v)), s = stage(shape(spec), spec, 2), both = parallel(v.R1, v.R2), low = () => 'M1 is not in saturation', id = s.off ? 0 : s.id, VS = s.off ? 0 : s.VS;
        const mA = x => between(x, 1.8, 2.2) + ' mA', D = x => between(x, 6, 8) + ' V', S = x => between(x, 1, 3) + ' V', P = x => beside(x, 500) + ' kΩ', drop = operand(id * v.RD, y => D(12 - y)), off = Object.keys(v).filter(k => !all.some(x => Math.abs(x / v[k] - 1) < 1e-9));
        const gate = `The gate is at 12 V × ${num(v.R2)} ÷ ${operand(v.R1 + v.R2, y => num(12 * v.R2 / y))} = ${num(s.VG)} V.`;
        const turn = 2 * v.RS < 1 || 2 * v.RS > 3 ? `With 2 mA, RS would put the source at ${num(2 * v.RS)} V. Choose a ${2 * v.RS < 1 ? 'larger' : 'smaller'} RS first.` : id < 1.8 ? 'A larger R2 raises the gate.' : 'A smaller R2 lowers the gate.';
        return [
            { name: 'Drain current', value: id, print: s.low ? low : mA, pass: !s.low && id >= 1.8 && id <= 2.2, want: '1.8 mA to 2.2 mA', says: [s.low ? `The formula holds only in saturation. ${id > 2.2 ? `There it gives ${mA(id)}. ${turn}` : 'Look at the drain voltage first.'}` : s.off ? gate + ' That is not above Vth, so no current flows.' : `${gate} With the source at ${S(VS)}, VGS is ${num(s.VG - VS)} V, and the formula gives ${mA(id)}. ${turn}`] },
            { name: 'Source voltage', value: VS, print: S, pass: VS >= 1 && VS <= 3, want: '1 V to 3 V', says: [s.off ? 'No current flows through RS, so the source is at 0 V.' : `${operand(id, y => S(y * v.RS))} mA × ${kilo(v.RS)} = ${S(VS)}. ${id < 1.8 || id > 2.2 ? 'The drain current is outside its limits. Correct it first.' : VS < 1 ? 'A larger RS raises it.' : 'A smaller RS lowers it.'}`] },
            { name: 'Drain voltage', value: s.VD, print: s.low ? low : D, pass: !s.low && s.VD >= 6 && s.VD <= 8, want: '6 V to 8 V', says: [s.low ? `With ${mA(id)} the drop across RD would be ${num(id * v.RD)} V. That does not fit above the source with a 12 V supply. ${id > 2.2 ? 'The drain current is too high. Correct it first.' : 'Choose a smaller RD.'}` : s.off ? 'No current flows through RD, so the drain is at the full 12 V.' : `RD drops ${operand(id, y => like(drop)(y * v.RD))} mA × ${kilo(v.RD)} = ${drop} V, and 12 V − ${drop} V = ${D(s.VD)}. ${id < 1.8 || id > 2.2 ? 'The drain current is outside its limits. Correct it first.' : s.VD < 6 ? 'A smaller RD drops less.' : 'A larger RD drops more.'}`] },
            { name: 'R1 ∥ R2', value: both, print: P, pass: both >= 500, want: '500 kΩ or more', says: [`${kilo(v.R1)} ∥ ${kilo(v.R2)} = ${P(both)}. Make R1 and R2 larger and keep their ratio.`] },
            { name: 'E24 values', value: off.length ? 'all but ' + off.join(', ') : 'all 4', print: String, pass: !off.length, want: 'E24 values', says: off.map(k => k + ' = ' + kilo(v[k])) }
        ];
    },
    right: [{ R1: 1600, R2: 910, RS: 1, RD: 2.4 }], model: { R1: 1600, R2: 910, RS: 1, RD: 2.4 },
    traps: [[{ R1: 1800, R2: 910, RS: 1, RD: 2.4 }, 'Drain current', 'Drain voltage'], [{ R1: 160, R2: 91, RS: 1, RD: 2.4 }, 'R1 ∥ R2'], [{ R1: 1600, R2: 910, RS: 1, RD: 2.5 }, 'E24 values'], [{ R1: 1600, R2: 910, RS: 1, RD: 5.1 }, 'Drain current', 'Drain voltage']],
    says: (own, circuit) => {
        const at = (v, vth, change = {}) => { const spec = swap(circuit.spec(values(v)), change); return stage([shape(spec), vth], spec, vth); }, model = { R1: 1600, R2: 910, RS: 1, RD: 2.4 }, m = at(model, 2), bare = { R1: 3900, R2: 1000, RS: 1, RD: 2.4 }, none = { RS: '0.0001 Ω' };
        return [
            'A drain current of 2 mA', 'The stage from section 4 should now run with 2 mA. Choose all four resistors. The MOSFET has Vth = 2 V and k = 25 mA/V', 'ID = ½ × k × (VGS − Vth)', 'With 1 V or more the current depends less on Vth. With more than 3 V, too little room is left for the drain.', 'This is near the middle between 12 V and the lowest voltage at which M1 stays in saturation.', 'This is the input resistance of the stage. The higher it is, the less the stage loads the signal source.', 'for example 2200', 'for example 820', 'for example 0.47', 'for example 1.5',
            'How far above Vth does it have to be for 2 mA?', 'Choose RS so that 2 mA puts the source between 1 V and 3 V.', `2 × 2 mA ÷ 25 mA/V`, `= ${num(4 / 25)} V`, `The square root is ${num(Math.sqrt(4 / 25))} V. So VGS = 2 V + 0.4 V = 2.4 V.`, 'With 1 kΩ the source is at 2 mA × 1 kΩ = 2 V',
            `The gate has to be at 2 V + 2.4 V = 4.4 V. So R2 is 4.4 V ÷ 12 V = ${num(4.4 / 12)} of R1 + R2, and R1 is the other ${num(1 - 4.4 / 12)}. R1 ∥ R2 is 0.367 × 0.633 = ${num(0.367 * 0.633)} of R1 + R2, so R1 + R2 has to be at least 500 kΩ ÷ 0.232 = ${num(500 / 0.232, 4)} kΩ.`, `Any size above ${num(500 / 0.232, 4)} kΩ is right, for example 2500 kΩ. Then R2 is 0.367 × 2500 kΩ = ${num(Math.round(0.367 * 2500))} kΩ, and R1 is ${num(2500 - Math.round(0.367 * 2500), 4)} kΩ. The nearest E24 values are 910 kΩ and 1.6 MΩ. 910 kΩ ÷ 2510 kΩ = ${num(910 / 2510)}, and R1 ∥ R2 is ${own(model)[3]}.`, 'For 7 V at the drain, RD drops 12 V − 7 V = 5 V, and 5 V ÷ 2 mA = 2.5 kΩ. The nearest E24 value is 2.4 kΩ.',
            `The divider puts the gate at ${num(m.VG)} V, a little below 4.4 V. The current is then ${num(m.id)} mA, the source is at ${num(m.VS)} V and the drain at ${num(m.VD)} V.`, 'R1 = 1.6 MΩ, R2 = 910 kΩ, RS = 1 kΩ and RD = 2.4 kΩ.', `If you add only Vth to the 2 V of the source, the gate is at about 4 V, for example with 1.8 MΩ and 910 kΩ. The current is then only ${num(at({ ...model, R1: 1800 }, 2).id)} mA.`,
            `With a part that has Vth = 2.2 V, the current falls from ${num(m.id)} mA to ${num(at(model, 2.2).id)} mA. Without RS, 3.9 MΩ and 1 MΩ would put ${num(12 / 4.9)} V on the gate. The current would then fall from ${num(at(bare, 2, none).id)} mA to ${num(at(bare, 2.2, none).id)} mA.`
        ];
    }
},
{
    lesson: '6-11', id: 'm06l11-hot-fet', parts: ['12 V', 'Load 24 Ω', 'M1', 'RG 100 Ω', 'RPD 100 kΩ', 'pin'], picture: ['24 ohms', '12 V', '100 ohms', '100 kilohms'],
    // The board is built as drawn. What is wrong is the choice of the part, so the drawn circuit is the faulty one.
    names: { Load: 'load' }, fault: {}, right: 'gate', wrong: { sink: { ohms: ON }, load: { Load: '12 Ω' }, rg: { RG: '100 kΩ' }, broken: { ohms: 16 } },
    probes: (spec, s) => hot([shape(spec), s], spec, s),
    print: (id, x) => id === 'id' ? x.toFixed(2) + ' A' : id === 'test' ? num(1e3 * x, 1) + ' mV' : x.toFixed(2) + ' V',
    says: ({ faulty: f, others: { sink: [a], load: [b], rg: [r], broken: [d] }, print }) => {
        const ohms = f.vds / f.id, watts = f.vds * f.id, most = 1e3 * SHEET * 0.5;
        assert(FET.vth > 2 && FET.vth < 4 && a.vds < 0.009 && r.vds > 11.99);
        assert(Math.abs(b.test / f.test - 2) < 0.01 && Math.abs(d.test - f.vds) < 0.02 && Math.abs(watts * 62 - 90) < 5);
        return [
            'A 3.3 V pin of a microcontroller switches a 24 Ω load through M1, an IRFZ44N. The pin is at 3.3 V now', `gives an on-resistance of ${num(1e3 * SHEET)} mΩ or less at VGS = 10 V. The gate threshold voltage is between 2 V and 4 V.`, 'You can also calculate the resistance of the load. Its voltage is 12 V minus the drain voltage.', most < 9 && `With ${num(1e3 * SHEET)} mΩ and 0.5 A it would be less than 9 mV. So M1 is only partly on.`, `It should be 12 V ÷ 24 Ω = ${num(12 / 24)} A.`, 'with the pin disconnected and 10 V at the gate', 'With 10 V at the gate, this M1 is fully on. The pin has to be disconnected for this test, because 10 V would damage it.',
            `Fully on, M1 would have less than 9 mV across it. 9 mV × 0.5 A = ${num(4.5, 2)} mW does not make it hot.`, 'partly shorted and has only 12 Ω.', `In the test with 10 V at the gate, 12 V ÷ 12 Ω = ${num(12 / 12)} A would flow, twice the normal current, and about ${num(1e3 * b.test, 2)} mV would be across M1.`, `RG is 100 kΩ. It should be 100 Ω.`, `RG and RPD would then be equal, and the gate would get only half of the pin voltage, ${num(r.vgs)} V.`, 'so M1 would be off and stay cold, and the drain would be at 12 V.', 'The readings are calculated for one example of an IRFZ44N.',
            `A gate voltage of 3.3 V is too low for this MOSFET.`, `At 3.3 V this M1 has 4.8 V ÷ 0.3 A = ${num(ohms)} Ω. With 10 V at the gate it has ${print('test', f.test)} ÷ 0.5 A = ${num(1e3 * ON)} mΩ. The data sheet gives ${num(1e3 * SHEET)} mΩ only for 10 V.`, `Another IRFZ44N can carry much more current at 3.3 V, or almost none.`, `In this circuit 4.8 V × 0.3 A = ${num(watts)} W turns into heat in M1. Without a heat sink, each watt makes the chip about 62 °C hotter than the room. So here it gets about 90 °C hotter.`,
            'about 16 Ω from drain to source at every gate voltage.', `In the test with 10 V at the gate it would have the same 16 Ω, and 12 V × 16 Ω ÷ 40 Ω = ${num(12 * 16 / 40)} V would be across it.`, '4.8 V shows that it is only partly on.', 'With 10 V at the gate the same M1 is fully on. So M1 itself is fine, and 3.3 V is too low.', `The load gets 12 V − 4.8 V = ${num(12 - f.vds, 2)} V, and ${num(12 - f.vds, 2)} V ÷ 0.3 A = ${num((12 - f.vds) / f.id, 2)} Ω, so the load is fine.`
        ];
    }
}];

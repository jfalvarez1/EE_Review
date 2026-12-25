'use strict';
// Module 13. A linear regulator and a buck converter. The dividers, loads and batteries are solved from the drawings. The buck
// converter is followed through its two switch states, with the supply, the output, the frequency and the load read from the drawing.
const assert = require('node:assert/strict');
const { solve } = require('../lesson-numbers');
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91];
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); };
const between = (x, a, b) => beside(x, x < a ? a : b), kilo = r => num(r) + ' kΩ', all = [0.1, 1, 10, 100, 1000].flatMap(d => E24.map(x => +(x * d).toPrecision(3))), inSeries = r => all.some(x => Math.abs(x / r - 1) < 1e-9);
// As many digits of x as it takes for the sum f to print the same result as with the exact x, and the way another number is printed.
const operand = (x, f) => { let n = 3; while (n < 9 && f(+num(x, n)) !== f(x)) n++; return num(x, n); }, like = t => y => y.toFixed((t.split('.')[1] || '').length);
const signed = s => s.replace('-', '−'), tidy = x => +x.toPrecision(8), once = f => { const seen = new Map(); return (...args) => { const k = JSON.stringify(args); if (!seen.has(k)) seen.set(k, f(...args)); return seen.get(k); }; };

// Where the wire leaves the FB pin of the regulator, in both drawings of 13-1.
const FB = [150, 110];
// 13-1. The regulator turns its output until FB is at 1.25 V. So a million volts at the output show which part of it reaches FB, and what R1 and R2 add up to.
const divider = (circuit, v) => { const c = circuit({ R1: v.R1 + ' kΩ', R2: v.R2 + ' kΩ' }, p => p, { ports: { supply: 0, out: 1e6 } }); return { out: tidy(1.25e6 / c.at(...FB)), sum: tidy(1e6 / c.through.R1) }; };

// 13-1. A battery with a resistance of its own, a contact, a regulator that needs 0.3 V, and the load. A regulator can also stop at a current or switch itself off.
const supply = (spec, s) => {
    const drawn = { ...spec, parts: [...spec.parts, { key: 'port', x: 185, y: 60, label: 'out' }] }, c = solve(drawn, { ports: { out: 1 } }), share = c.at(...FB), G = (c.through.Load + c.through.R1) / 1e3, RL = 1e3 / c.through.Load;
    const fresh = +spec.parts.find(p => p.key === 'battery').label.split(' ')[0], { emf = fresh, inside = 2 } = s.cell || {}, R = inside + (s.contact || 0), wanted = 1.25 / share;
    let out = Math.min(wanted, (s.limit || Infinity) * RL), input = emf - out * G * R;
    if (input - 0.3 < out) { out = (emf - 0.3) / (1 + G * R); input = out + 0.3; }
    // A regulator that switches off when it is hot is on for a part of the time. A slow meter shows the average.
    const on = s.hot ? 0.9 : 1;
    return { fb: out * share * on, temp: s.hot || 25 + 60 * (input - out) * out * G, vin: input * on + emf * (1 - on), load: out / RL * 1e3 * on, idle: emf, out: out * on, wanted };
};

// 13-2. The current of the inductor in one period, first with the upper switch on and then with the lower one.
const numbers = spec => { const [f] = spec.blocks.map(b => b.sub.match(/^([\d.]+) kHz$/)).filter(Boolean), [load] = spec.blocks.map(b => b.sub.match(/^([\d.]+) A$/)).filter(Boolean); return { Vin: parseFloat(spec.parts.find(p => p.key === 'port').label), Vout: parseFloat(spec.texts[0].text), f: +f[1] * 1e3, load: +load[1] }; };
const swing = (n, L) => (n.Vin - n.Vout) * (n.Vout / n.Vin / n.f) / L;
// The ripple of the output, step by step, until it repeats. `esr` is in series with Cout, and `more` is an ideal capacitor beside it.
const ripple = once((n, L, C, esr, more) => {
    const steps = 2000, dt = 1 / n.f / steps, D = n.Vout / n.Vin, top = swing(n, L); let c = 0, m = 0, low, high;
    for (let k = 0; k < 40 * steps; k++) {
        const x = (k % steps + 0.5) / steps, i = top * (x < D ? x / D - 0.5 : 0.5 - (x - D) / (1 - D)); let v;
        if (more) { const into = (m - c) / esr; c += into / C * dt; m += (i - into) / more * dt; v = m; } else { c += i / C * dt; v = c + i * esr; }
        if (k % steps === 0) low = high = v; low = Math.min(low, v); high = Math.max(high, v);
    }
    return (high - low) * 1e3;
});
const farads = s => parseFloat(s) * { µF: 1e-6, µH: 1e-6 }[s.split(' ')[1]];
const buck = (spec, s) => {
    const n = numbers(spec), part = label => farads(spec.parts.find(p => p.label === label).value), at = { ...n, f: (s.kHz || n.f / 1e3) * 1e3 }, esr = (s.esr || 5) / 1e3, L = part('L'), C = part('Cout');
    return { near: ripple(at, L, C, esr, 0), freq: at.f / 1e3, swing: swing(at, L), beside: ripple(at, L, C, esr, 100e-6) + (s.pickup || 0), esr: esr * 1e3 };
};

module.exports = [{
    lesson: '13-1', id: 'm13l01-ldo-rail', unit: { R1: 'kΩ', R2: 'kΩ', Vin: 'V' }, picture: [], values: { R1: '?', R2: '?' }, labels: ['IN', 'OUT', 'GND', 'FB'],
    grid: { R1: [1.6, 10, 12, 15, 16.5, 18, 20, 24, 33, 330], R2: [1, 9.1, 10, 12, 15, 20, 33, 200], Vin: [3.5, 5, 9, 12] },
    given: ['3.2 V to 3.4 V', '0.3 V or more', '125 °C or less', '10 kΩ to 500 kΩ', 'E24 values'],
    rows: (v, circuit) => {
        const { out, sum } = divider(circuit, v), left = tidy(v.Vin - out), heat = Math.max(0, left) * 0.3, chip = 50 + 60 * heat, off = ['R1', 'R2'].filter(id => !inSeries(v[id])), right = out >= 3.2 && out <= 3.4;
        const V = x => between(x, 3.2, 3.4) + ' V', D = x => signed(beside(x, 0.3)) + ' V', T = x => beside(x, 125) + ' °C', S = x => beside(x, x < 10 ? 10 : 500, 6) + ' kΩ', watts = operand(heat, y => T(50 + 60 * y));
        return [
            { name: 'Output voltage', value: out, print: V, pass: right, want: '3.2 V to 3.4 V', says: [`The output is 1.25 V × (1 + ${kilo(v.R1)} ÷ ${kilo(v.R2)}) = ${V(out)}. ${out < 3.2 ? 'A larger R1 raises it.' : 'A smaller R1 lowers it.'}`] },
            { name: 'Supply voltage minus output voltage', value: left, print: D, pass: left >= 0.3, want: '0.3 V or more', says: [left > 0 ? `${v.Vin} V − ${operand(out, y => D(v.Vin - y))} V = ${D(left)}. The regulator needs at least 0.3 V to hold its output.` : `R1 and R2 set the output to ${V(out)}. The supply has to be at least 0.3 V higher, and it gives ${v.Vin} V.`, right ? 'Choose a higher supply.' : 'Correct the output voltage first.'] },
            { name: 'Temperature of the chip', value: chip, print: T, pass: chip <= 125, want: '125 °C or less', says: [`(${v.Vin} V − ${operand(out, y => like(watts)((v.Vin - y) * 0.3))} V) × 0.3 A = ${watts} W turns into heat. 50 °C + ${watts} W × 60 °C/W = ${T(chip)}. Choose a lower supply.`] },
            { name: 'R1 + R2', value: sum, print: S, pass: sum >= 10 && sum <= 500, want: '10 kΩ to 500 kΩ', says: [`${kilo(v.R1)} + ${kilo(v.R2)} = ${S(sum)}. Make both ${sum < 10 ? 'larger' : 'smaller'} and keep their ratio.`] },
            { name: 'E24 values', value: off.length ? off.join(' and ') + ' not in the series' : 'both', print: String, pass: !off.length, want: 'E24 values', says: off.map(id => `The nearest E24 values to ${kilo(v[id])} are ${kilo(Math.max(...all.filter(x => x < v[id])))} and ${kilo(Math.min(...all.filter(x => x > v[id])))}.`) }
        ];
    },
    right: [[15, 9.1], [20, 12], [24, 15], [33, 20]].map(([R1, R2]) => ({ R1, R2, Vin: 5 })), model: { R1: 33, R2: 20, Vin: 5 },
    traps: [[{ R1: 15, R2: 10, Vin: 5 }, 'Output voltage'], [{ R1: 18, R2: 10, Vin: 5 }, 'Output voltage'], [{ R1: 20, R2: 33, Vin: 5 }, 'Output voltage'], [{ R1: 33, R2: 20, Vin: 3.5 }, 'Supply voltage minus output voltage'], [{ R1: 33, R2: 20, Vin: 9 }, 'Temperature of the chip'], [{ R1: 33, R2: 20, Vin: 12 }, 'Temperature of the chip'], [{ R1: 1.6, R2: 1, Vin: 5 }, 'R1 + R2'], [{ R1: 330, R2: 200, Vin: 5 }, 'R1 + R2'], [{ R1: 33000, R2: 20000, Vin: 5 }, 'R1 + R2'], [{ R1: 16.5, R2: 10, Vin: 5 }, 'E24 values']],
    says: (own, circuit) => {
        const at = (R1, R2, Vin = 5) => own({ R1, R2, Vin }), off = k => divider(circuit, { R1: 33 * (1 + k), R2: 20 * (1 - k) }).out, ratio = 2.05 / 1.25;
        assert(at(33, 20, 12)[2].startsWith('206') && parseFloat(at(33, 20, 9)[2]) < 180 && Math.abs(20 * 1.64 - 32.8) < 1e-9);
        return [
            'A 3.3 V rail for a radio', 'A radio module takes up to 0.3 A at 3.3 V.', 'The regulator holds its feedback pin, FB, at 1.25 V.', 'For every watt of heat, the chip of the regulator gets 60 °C hotter than the air. The air in the case reaches 50 °C. The board has supplies of 3.5 V, 5 V, 9 V and 12 V.', 'The module works from 3 V to 3.6 V. The limits here are tighter, because the 1.25 V has a tolerance', 'This is the dropout voltage of the regulator at 0.3 A.', `With 10 kΩ, ${num(3.3 / 10)} mA flows through them all the time.`, 'Temperature of the chip at 0.3 A', 'for example 47', 'for example 10',
            'so R2 has 1.25 V across it. How much voltage is left for R1 at an output of 3.3 V?', 'Almost no current flows into the FB pin, so the same current flows through R1 and R2. R1 ÷ R2 is then 2.05 V ÷ 1.25 V.', 'The heat is the voltage between supply and output, times 0.3 A.',
            `R2 gets 1.25 V, and R1 gets 3.3 V − 1.25 V = 2.05 V.`, `R1 ÷ R2 has to be 2.05 V ÷ 1.25 V = ${num(ratio)}.`, `multiply each by ${num(ratio)}. For 20 kΩ this gives 32.8 kΩ, and 33 kΩ is close to it. The output is then 1.25 V × (1 + 33 kΩ ÷ 20 kΩ) = ${at(33, 20)[0]}.`, 'It has to be at least 3.31 V + 0.3 V = 3.61 V.', `With 5 V, (5 V − 3.31 V) × 0.3 A = 0.507 W turns into heat, and the chip reaches 50 °C + 0.507 W × 60 °C/W = ${at(33, 20)[2]}.`,
            'R1 = 33 kΩ, R2 = 20 kΩ and the 5 V supply. Other pairs also meet the limits, for example 15 kΩ with 9.1 kΩ, 20 kΩ with 12 kΩ or 24 kΩ with 15 kΩ.', `With 9 V the chip would reach ${at(33, 20, 9)[2]}. That is too hot, and the regulator may not even switch itself off. Thermal shutdown reacts at 150 °C to 180 °C, depending on the type. With 12 V the chip would pass 200 °C, and thermal shutdown would switch the output off before that.`, `The 3.5 V supply would waste the least. But it is only ${at(33, 20, 3.5)[1]} above the output, and the regulator needs 0.3 V.`, `With 1% resistors the output is between ${off(-0.01).toFixed(2)} V and ${off(0.01).toFixed(2)} V. The 1.25 V also has a tolerance,`
        ];
    }
},
{
    lesson: '13-1', id: 'm13l01-low-under-load', parts: ['9 V', 'R1 30 kΩ', 'R2 10 kΩ', 'Load 50 Ω'], picture: ['9 V', '30 kilohms', '10 kilohms', '50 ohms'],
    fault: { cell: { emf: 7.2, inside: 26.63 } }, right: 'empty',
    // The battery can be new or half used. With a wrong R1, 7.2 V without a load would also be possible.
    wrong: { divider: [{ R1: '26 kΩ' }, { R1: '26 kΩ', cell: { emf: 7.2, inside: 5 } }], contact: { contact: 45 }, limit: { limit: 0.09 }, hot: { hot: 165 } },
    worded: { empty: 'The battery is almost empty.', contact: 'A bad contact in the battery clip has 45 Ω.', limit: 'The regulator limits its current to 90 mA.', hot: 'The regulator is too hot and keeps switching itself off.' },
    probes: (spec, s) => { const { out, wanted, ...r } = supply(spec, s); return Object.defineProperties(r, { out: { value: out }, wanted: { value: wanted } }); },
    print: (id, x) => ({ fb: x.toFixed(3) + ' V', temp: x.toFixed(0) + ' °C', vin: x.toFixed(2) + ' V', load: x.toFixed(0) + ' mA', idle: x.toFixed(2) + ' V' })[id],
    says: ({ faulty: f, working: w, others: { divider, contact: [c], limit: [l], hot: [h] }, print }) => {
        assert(Math.abs(w.out - 5) < 1e-3 && Math.abs(f.out - 4.5) < 5e-3 && divider.every(d => Math.abs(d.out - 4.5) < 1e-3 && Math.abs(d.fb - 1.25) < 1e-6 && d.vin > 6.5) && Math.abs(l.out - 4.5) < 0.02 && Math.abs(h.out - 4.5) < 0.01 && Math.abs(w.vin - 8.8) < 0.01 && Math.abs(w.temp - 47.8) < 0.2 && c.idle === 9 && Math.abs(c.vin - 4.8) < 0.05 && Math.abs(c.out - 4.5) < 0.03 && Math.abs(l.vin - 8.8) < 0.05 && h.temp > 150 && h.temp < 180);
        return [
            'A 5 V supply with a 9 V battery', 'This supply runs from a 9 V battery and should give 5 V. The load takes 100 mA at 5 V. With the load connected, the output is only 4.5 V.', 'The regulator holds its feedback pin, FB, at 1.25 V when it can. It needs at least 0.3 V between IN and OUT. For every watt of heat, its chip gets 60 °C hotter than the air, and the air is at 25 °C.',
            `This pin should be at 1.25 V. 4.5 V × 10 kΩ ÷ (30 kΩ + 10 kΩ) = ${print('fb', f.fb)}, so R1 and R2 have the right ratio.`, `The chip is only ${num(f.temp - 25, 1)} °C hotter than the air.`, 'For 5 V at the output, the regulator needs 5.3 V here. Only 4.8 V − 4.5 V = 0.3 V is left across it,', `4.5 V ÷ ${print('load', f.load)} = 50 Ω, so the load has the right value.`, 'A fresh 9 V battery gives 9 V or more.',
            'R1 is 26 kΩ. It should be 30 kΩ.', 'The output would be 1.25 V × (1 + 26 kΩ ÷ 10 kΩ) = 4.5 V. The FB pin would be at 1.25 V, and the IN pin would be well above 5.3 V.', `A good 9 V battery gives about ${num(w.vin, 2)} V at this current. The contact would take 45 Ω × 90 mA = 4.05 V of it, and the IN pin would be at about ${num(c.vin, 2)} V.`, 'and the IN pin would be at 9 V.',
            `In an almost empty battery this internal resistance is high, here (${num(f.idle)} V − ${num(f.vin)} V) ÷ 90 mA = 26.7 Ω. For the full 5 V the regulator needs 5.3 V at its input,`, `A part of the 26.7 Ω can also be in the clip. Measure at the battery itself, with the load connected. If it gives ${num(f.vin)} V there too, the clip is good.`, `The output would stop at 90 mA × 50 Ω = 4.5 V. The IN pin would be at about ${num(l.vin, 2)} V, because even a good 9 V battery`, `and a meter could show 4.5 V as the average. Regulators switch themselves off at 150 °C to 180 °C, depending on the type. A good battery gives about ${num(w.vin, 2)} V under this load, and the chip then turns (${num(w.vin, 2)} V − 5 V) × 0.1 A = 0.38 W into heat. It would reach 25 °C + 0.38 W × 60 °C/W = 47.8 °C.`,
            'plus the dropout voltage, here 5 V + 0.3 V = 5.3 V.', `so the battery itself gives only ${num(f.idle)} V.`, `Without a load this one still gave ${num(f.idle)} V.`
        ];
    }
},
{
    lesson: '13-2', id: 'm13l02-buck-parts', unit: { L: 'µH', Isat: 'A', Cout: 'µF' }, picture: ['500 kHz', '12 V', '3.3 V', '2 A', '3.3 V', '500 kHz', '2 A'], values: { L: '?', Cout: '?' }, labels: ['3.3 V'],
    grid: { L: [3.3, 4.7, 6.8, 10, 22], Isat: [2, 2.5, 3, 4], Cout: [2.2, 4.7, 10, 22] },
    given: ['0.4 A to 0.8 A', '1.2 × the peak current or more', '20 mV or less'],
    rows: (v, circuit) => {
        const n = numbers(circuit.spec({})), dI = tidy(swing(n, v.L * 1e-6)), fits = dI >= 0.4 && dI <= 0.8, peak = n.load + dI / 2, need = 1.2 * peak, mV = tidy(1e3 * dI / 8 / n.f / (v.Cout * 1e-6));
        const A = x => between(x, 0.4, 0.8) + ' A', M = x => beside(x, 20) + ' mV', N = x => beside(x, v.Isat), top = operand(peak, y => N(1.2 * y));
        return [
            { name: 'Ripple current of L', value: dI, print: A, pass: fits, want: '0.4 A to 0.8 A', says: [`The ripple is 3.3 V × (1 − 0.275) ÷ (${v.L} µH × 500 kHz) = ${A(dI)}. ${dI > 0.8 ? 'A larger L makes it smaller.' : 'A smaller L makes it larger.'}`] },
            { name: 'Saturation current of L', value: v.Isat, print: x => x + ' A', pass: v.Isat >= need, want: N(need) + ' A or more', says: [`The peak is 2 A + ${A(dI)} ÷ 2 = ${top} A, and 1.2 × ${top} A = ${N(need)} A. ${fits ? 'Choose an inductor with a higher saturation current.' : 'Correct L first. This value depends on it.'}`] },
            { name: 'Ripple of the output voltage', value: mV, print: M, pass: mV <= 20, want: '20 mV or less', says: [`${operand(dI, y => M(mV * y / dI))} A ÷ (8 × 500 kHz × ${v.Cout} µF) = ${M(mV)}. ${fits ? 'A larger Cout makes it smaller.' : 'Correct L first. This value depends on it.'}`] }
        ];
    },
    right: [6.8, 10].flatMap(L => [3, 4].flatMap(Isat => [10, 22].map(Cout => ({ L, Isat, Cout })))), model: { L: 10, Isat: 3, Cout: 22 }, margins: [{ L: 0.8, Cout: 0.8 }],
    traps: [[{ L: 4.7, Isat: 4, Cout: 10 }, 'Ripple current of L', 'Ripple of the output voltage'], [{ L: 22, Isat: 3, Cout: 10 }, 'Ripple current of L'], [{ L: 6.8, Isat: 2, Cout: 10 }, 'Saturation current of L'], [{ L: 6.8, Isat: 2.5, Cout: 10 }, 'Saturation current of L'], [{ L: 6.8, Isat: 3, Cout: 4.7 }, 'Ripple of the output voltage']],
    says: (own, circuit) => {
        const n = numbers(circuit.spec({})), model = own({ L: 10, Isat: 3, Cout: 22 }), small = own({ L: 6.8, Isat: 3, Cout: 10 }), least = swing(n, 1) / 0.8 * 1e6, most = swing(n, 1) / 0.4 * 1e6, dI = swing(n, 1e-5), top = 2 + dI / 2;
        assert(least > 4.7 && least < 6.8 && most > 10 && most < 22 && Math.abs(ripple(n, 1e-5, 22e-6, 0, 0) / parseFloat(model[2]) - 1) < 0.01 && 6.8 * 0.8 < least && 8 > least && Math.abs(0.02 / 3.3 - 0.006) < 1e-4 && 0.4 / n.load === 0.2 && 0.8 / n.load === 0.4);
        return [
            'L and Cout for a 3.3 V converter', 'A buck converter turns 12 V into 3.3 V for a load of 2 A. It switches at 500 kHz.', 'This is 20% to 40% of the load current.', 'The circuits on this rail accept only a small range around 3.3 V,', '20 mV is about 0.6% of 3.3 V.', 'While the low-side switch is on, L has 3.3 V across it.', 'The duty cycle is 3.3 V ÷ 12 V = 0.275. The ripple current is 3.3 V × (1 − 0.275) ÷ (L × 500 kHz).', 'The ripple of the output voltage is the ripple current ÷ (8 × 500 kHz × Cout).',
            '3.3 V ÷ 12 V = 0.275. The low-side switch is on for the rest of each period.', `For 0.8 A of ripple, L is 3.3 V × (1 − 0.275) ÷ (0.8 A × 500 kHz) = ${num(least)} µH. For 0.4 A it is 3.3 V × (1 − 0.275) ÷ (0.4 A × 500 kHz) = ${num(most, 2)} µH. 6.8 µH and 10 µH are between these limits. A real coil can have 20% less inductance than its printed value. 6.8 µH × 0.8 = 5.44 µH is below the lower limit. 10 µH × 0.8 = 8 µH is still between them, so L is 10 µH.`, `With 10 µH the ripple is ${model[0]}. The peak is 2 A + ${model[0]} ÷ 2 = ${num(top)} A, and 1.2 × ${num(top)} A = ${num(1.2 * top)} A. The next rating is 3 A.`, `For 20 mV, Cout is ${model[0]} ÷ (8 × 500 kHz × 20 mV) = ${num(dI / 8 / n.f / 0.02 * 1e6)} µF. The next value is 10 µF.`, 'so take 22 µF.',
            'L = 10 µH with a saturation current of 3 A, and Cout = 22 µF. An inductor rated for 4 A fits as well.', `6.8 µH meets the limits with its printed value. With 20% less inductance the ripple current is ${small[0]} ÷ 0.8 = ${num(swing(n, 6.8e-6) / 0.8)} A, above the limit of 0.8 A. With 10 µH it is ${model[0]} ÷ 0.8 = ${num(dI / 0.8)} A.`, `22 µF gives ${model[2]}, so there is room for that and for the lost capacitance.`
        ];
    }
},
{
    lesson: '13-2', id: 'm13l02-ripple', parts: ['12 V', 'L 15 µH', 'Cout 22 µF'], picture: ['500 kHz', '15 microhenries', '12 V', '5 V', '22 microfarads', '1.5 A', '5 V', '500 kHz', '1.5 A'],
    fault: { Cout: '1 µF' }, right: 'cap', wrong: { resistance: { esr: 250 }, coil: { L: '0.68 µH' }, slow: { kHz: 107 }, probe: { pickup: 92.6 } },
    worded: { resistance: 'A bad solder joint raises the series resistance of Cout to 250 mΩ.', slow: 'The converter switches at only 107 kHz.', probe: 'The long ground wire of the probe picks up noise from the switches.' },
    probes: buck,
    print: (id, x) => ({ near: x.toFixed(0) + ' mV', freq: x.toFixed(0) + ' kHz', swing: num(x) + ' A', beside: x.toFixed(2) + ' mV', esr: x.toFixed(0) + ' mΩ' })[id],
    says: ({ faulty: f, working: w, others: { resistance: [r], coil: [c], slow: [s], probe: [p] }, print }) => {
        assert(Math.abs(w.near - 4.6) < 0.1 && Math.abs(r.near - 97.2) < 0.2 && Math.abs(c.near - 97) < 6 && Math.abs(s.near - 97) < 1.5 && Math.abs(c.beside - 17.6) < 0.5 && Math.abs(s.beside - 17.4) < 0.2 && Math.min(c.beside, s.beside) > 17 && r.beside < 1.5 && Math.abs(r.esr - 250) < 1e-9 && p.beside > 90 && Math.abs(p.near - w.near) < 1e-9 && Math.abs(p.near + 92.6 - f.near) < 0.5);
        const A = print('swing', f.swing), left = r => num(num(r.swing) / 8 / (r.freq * 1e3) / 122e-6 * 1e3);
        return [
            'This converter turns 12 V into 5 V. With the values in the drawing, the output should have about 5 mV of ripple. The scope shows 97 mV.', 'The ripple of a 5 V output', 'A good one of this type has a series resistance of 5 mΩ. One reading uses a good 100 µF capacitor.', 'The converter runs at its normal 500 kHz,', `5 V × (1 − 5 V ÷ 12 V) ÷ (15 µH × 500 kHz) = ${A}, so L has the right value.`, 'Ripple with a good 100 µF ceramic capacitor in parallel with Cout', 'With too much ripple current, 17 mV or more would be left.', 'A good Cout has 5 mΩ.', `${A} × 5 mΩ = 1.9 mV, far too little for 97 mV.`,
            `The ripple current would be 5 V × (1 − 5 V ÷ 12 V) ÷ (15 µH × 500 kHz) = ${A}, and the ripple would be ${A} × 250 mΩ = 97.3 mV. A good 100 µF capacitor in parallel would remove almost all of it. The series resistance would read 250 mΩ.`, 'L is 0.68 µH. It should be 15 µH.', `The ripple current would be 5 V × (1 − 5 V ÷ 12 V) ÷ (0.68 µH × 500 kHz) = ${num(c.swing)} A. With 100 µF in parallel the total is 122 µF, and ${num(c.swing)} A ÷ (8 × 500 kHz × 122 µF) = ${left(c)} mV would be left.`, `The ripple current would be 5 V × (1 − 5 V ÷ 12 V) ÷ (15 µH × 107 kHz) = ${num(s.swing)} A. With 100 µF in parallel, ${num(s.swing)} A ÷ (8 × 107 kHz × 122 µF) = ${left(s)} mV would be left.`,
            'Cout is 1 µF. It should be 22 µF.', `The ripple current of L is ${A}. With 1 µF this gives ${A} ÷ (8 × 500 kHz × 1 µF) = ${num(f.swing / 8 / 5e5 / 1e-6 * 1e3)} mV. With 22 µF it would be ${num(f.swing / 8 / 5e5 / 22e-6 * 1e3)} mV, and the series resistance adds a little.`, 'A short ground wire right at Cout would show the true ripple of about 5 mV.', `If the ripple current were too large, 17 mV or more would be left. If the probe picked up noise, almost nothing would change. Only ${print('beside', f.beside)} is left,`
        ];
    }
}];

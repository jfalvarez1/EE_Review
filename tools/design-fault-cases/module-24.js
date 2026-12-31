'use strict';
// Module 24. The divider, the loads and the shared ground wire are solved from the drawings. The converter is a source that
// raises its output until FB is at its reference or until its current reaches the limit. The hot regulator is followed second by second.
const assert = require('node:assert/strict');
const { solve } = require('../lesson-numbers');
const E24 = [10, 11, 12, 13, 15, 16, 18, 20, 22, 24, 27, 30, 33, 36, 39, 43, 47, 51, 56, 62, 68, 75, 82, 91], all = [0.1, 1, 10, 100].flatMap(d => E24.map(x => +(x * d).toPrecision(3))), inSeries = r => all.some(x => Math.abs(x / r - 1) < 1e-9);
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit) || (+x.toPrecision(n) >= limit) !== (x >= limit)) n++; return num(x, n); }, tidy = x => +x.toPrecision(8);
const FB = [125, 110], REF = 0.8, LIMIT = 3;

// 24-4. What the divider makes of a million volts at the output, and what the parts at the output take at 1 V.
const divided = (spec, change = p => p) => { const c = solve({ ...spec, blocks: [], parts: [...spec.parts.map(change), ...(spec.parts.some(p => p.label === 'out') ? [] : [{ key: 'port', x: 170, y: 60, label: 'out' }])] }, { ports: { '12 V': 12, out: 1e6 } }); return { share: c.at(...FB) / 1e6, load: c.through.Load ? 1e9 / c.through.Load : Infinity, sum: 1e9 / c.through.Rfb1 }; };
const converter = (spec, s) => {
    const { share, load, sum } = divided(spec), ref = s.ref || REF, beside = (...list) => 1 / list.reduce((g, r) => g + 1 / r, 0), leak = s.leak || Infinity, joint = s.joint || 0;
    const run = R => { const total = beside(R, leak, sum), out = Math.min(ref / share, LIMIT * total); return { out, amps: out / total }; }, on = run(load + joint), off = run(Infinity);
    return { at: on.out * load / (load + joint), out: on.out, amps: on.amps, fb: on.out * share, off: off.out, idle: off.amps };
};
const rail = (spec, s) => { const r = converter(spec, s); assert(Math.abs(r.at - (Object.keys(s).length || spec.parts.some(p => p.label === 'Load' && p.value !== '2.5 Ω') || spec.parts.some(p => p.label === 'Rfb1' && p.value !== '10 kΩ') ? 3 : 4.8)) < 0.05, 'the load gets ' + r.at); return { fb: r.fb, vin: 12, off: r.off, idle: r.idle }; };

// 24-6. The sensor is a source between its ground pin and its output, the LEDs are a resistor, and the ground wire between the two ground pins has a resistance.
const returns = (spec, s) => {
    const vcc = s.supply || 5, wire = s.wire || 1e-6, leds = (5 - 0.08 * wire) / 0.08, out = s.out || 0.1, shared = spec.wires.findIndex(w => w.length === 2 && w[0][1] === w[1][1] && Math.abs(w[0][0] - w[1][0]) === 105);
    assert(shared >= 0, 'the wire between the two ground pins is gone');
    const [[right, y], [left]] = spec.wires[shared], mid = (left + right) / 2;
    const c = solve({ ...spec, blocks: [], texts: [], parts: [...spec.parts.filter(p => p.key !== 'vcc'), { key: 'port', x: 275, y: 35, label: 'LED supply' }, { key: 'resistor', x: 260, y: 90, rotate: 90, label: 'LEDs', value: leds + ' Ω' }, { key: 'vsource', x: 125, y: 115, label: 'sensor' }, { key: 'resistor', x: mid, y, label: 'copper', value: wire + ' Ω' }],
        wires: [...spec.wires.filter((w, k) => k !== shared && w[0][1] !== 35), [[260, 35], [260, 65]], [[260, 115], [260, 117]], [[125, 140], [160, 140]], [[right, y], [mid + 25, y]], [[mid - 25, y], [left, y]]] }, { ports: { 'LED supply': vcc }, source: out });
    const signal = c.at(95, 90), far = signal - c.at(55, 155), own = signal - c.at(160, 155), read = far * 5 / vcc + (s.noise || 0);
    if (Object.keys(s).length) assert(Math.abs(read - 0.108) < 2e-4, 'the ADC reads ' + read);
    return { supply: vcc, own: tidy(own), far: tidy(far), leds: c.through.LEDs };
};

// 24-7. One thermal mass with a time constant of a minute. The regulator switches off at 180 °C and on again at 160 °C, as the TLV767 in the lesson does. Gives the time of the first dropout in seconds, or null.
const dropout = (perWatt, watts) => { for (let t = 0, T = 25; t < 3600; t += 0.1) { T += (25 + perWatt * watts - T) * 0.1 / 60; if (T > 180) return t; } return null; };
const hot = (spec, s) => {
    const [Vin] = spec.parts.filter(p => p.key === 'port').map(p => parseFloat(p.label)), amps = parseFloat(spec.blocks.find(b => b.label === 'Load').sub), watts = (Vin - parseFloat(spec.texts[0].text)) * amps, still = dropout(50, watts), cooled = dropout(25, watts);
    assert(still > 90 && still < 150 && cooled === null, 'the regulator drops out after ' + still + ' s, and with a fan after ' + cooled);
    return { vin: s.vin || Vin, load: s.load || amps, ripple: s.ripple || 2, fan: s.fan === undefined ? 1 : s.fan };
};

module.exports = [{
    lesson: '24-4', id: 'm24l04-trim', unit: 'kΩ', picture: ['10 kilohms', '2 kilohms'], values: { Rfb1: '10 kΩ', Rfb2: '2 kΩ', Rp: '?' }, labels: ['IN', 'OUT', 'GND', 'FB'],
    grid: { Rp: [1, 1.2, 2, 20, 30, 33, 36, 39, 40, 43, 47, 51, 100] }, given: ['5.10 V or less', '4.90 V or more', 'E24 value'],
    rows: (v, circuit) => {
        const spec = circuit.spec({ Rp: v.Rp + ' kΩ' }), at = (a, b) => tidy(REF / divided(spec, p => p.key !== 'resistor' ? p : { ...p, value: parseFloat(p.value) * (p.label === 'Rfb1' ? a : b) + ' kΩ' }).share), high = at(1.01, 0.99), low = at(0.99, 1.01), H = x => x > 12 ? '12 V' : beside(x, 5.1, 4) + ' V', L = x => x > 12 ? '12 V' : beside(x, 4.9, 4) + ' V';
        const down = Math.max(...all.filter(x => x < v.Rp)), up = Math.min(...all.filter(x => x > v.Rp));
        return [
            { name: 'Highest output voltage', value: high, print: H, pass: high <= 5.1, want: '5.10 V or less', says: high > 12 ? ['This divider asks for more than 12 V. A buck converter cannot give more than its input, so FB never reaches 0.800 V.', 'A larger Rp lowers the output.'] : [`With Rfb1 1% too large and the other two 1% too small, the output is ${H(high)}. A larger Rp lowers it.`] },
            { name: 'Lowest output voltage', value: low, print: L, pass: low >= 4.9, want: '4.90 V or more', says: [`With Rfb1 1% too small and the other two 1% too large, the output is ${L(low)}. A smaller Rp raises it.`] },
            { name: 'E24 value', value: inSeries(v.Rp) ? 'in the series' : 'not in the series', print: String, pass: inSeries(v.Rp), want: 'E24 value', says: inSeries(v.Rp) ? [] : [`The nearest E24 values are ${down} kΩ and ${up} kΩ.`] }
        ];
    },
    right: [{ Rp: 39 }, { Rp: 43 }], model: { Rp: 39 },
    traps: [[{ Rp: 1 }, 'Highest output voltage'], [{ Rp: 36 }, 'Highest output voltage'], [{ Rp: 47 }, 'Lowest output voltage'], [{ Rp: 40 }, 'E24 value'], [{ Rp: 2 }, 'Highest output voltage']],
    says: (own, circuit) => {
        const m = own({ Rp: 39 }), other = own({ Rp: 43 }), middle = Rp => REF / divided(circuit.spec({ Rp: Rp + ' kΩ' })).share, up = REF / divided(circuit.spec({ Rp: '1000000 kΩ', Rfb1: 10 * 39 / 49 + ' kΩ' })).share;
        assert(Math.abs(middle(40) - 5) < 1e-6 && Math.abs(middle(1e9) - 4.8) < 1e-4 && up < 4.8);
        // A reference that is off by 1%, with 0.1% in all three places and with 0.1% only for Rp.
        const spec = circuit.spec({ Rp: '39 kΩ' }), ends = (tight, rp) => [1, -1].map(s => REF * (1 + 0.01 * s) / divided(spec, p => p.key !== 'resistor' ? p : { ...p, value: parseFloat(p.value) * (p.label === 'Rfb1' ? 1 + tight * s : 1 - (p.label === 'Rp' ? rp : tight) * s) + ' kΩ' }).share);
        const [top, bottom] = ends(0.001, 0.001), [alone] = ends(0.01, 0.001); assert(top < 5.1 && bottom > 4.9 && alone > 5.1);
        return [
            'From 4.80 V to 5.0 V', 'This converter gives 4.80 V, because Rfb1 is 10 kΩ and Rfb2 is 2 kΩ. The load needs 5.0 V.', 'The converter holds its FB pin at 0.800 V.', 'you add Rp in parallel with Rfb2', 'Each of the three resistors can be 1% too large or too small.', 'This exercise is for paper only.', 'The load allows 2% more or less than 5.0 V.', 'for example 10',
            'For 5.0 V at the output, FB still has 0.8 V. So Rfb1 has 5.0 V − 0.8 V = 4.2 V across it.', 'This resistance has to be 10 kΩ × 0.8 V ÷ 4.2 V = 1.905 kΩ.', 'Which resistor in parallel with 2 kΩ gives this resistance?', '10 kΩ × 0.8 V ÷ (5.0 V − 0.8 V) = 1.9048 kΩ.', '1 ÷ (1 ÷ 1.9048 kΩ − 1 ÷ 2 kΩ) = 40 kΩ.', `39 kΩ is the nearest E24 value. The output is then ${num(middle(39))} V.`,
            `With 1% resistors it stays between ${m[1]} and ${m[0]}.`, `Rp = 39 kΩ. In parallel with 2 kΩ it gives 2 kΩ ∥ 39 kΩ = 1.902 kΩ, and the output is 0.8 V × (1 + 10 kΩ ÷ 1.902 kΩ) = ${num(middle(39))} V.`, `43 kΩ also meets the limits, but its lowest output of ${other[1]} is very close to 4.90 V.`,
            'A resistor in parallel with Rfb1 would lower the output, so Rp has to go in parallel with Rfb2.', 'The result assumes exactly 0.800 V at FB.', 'For example, if it is 1% too high, the output is 1% too high as well.', 'With a tolerance of 0.1% for all three resistors, there is room for that. A better Rp alone does not help.'
        ];
    }
},
{
    lesson: '24-4', id: 'm24l04-fb-low', parts: ['12 V', 'Rfb1 10 kΩ', 'Rfb2 2 kΩ', 'Load 2.5 Ω'], picture: ['10 kilohms', '2 kilohms', '2.5 ohms'], nearTwin: true, names: { Load: 'load' },
    fault: { Load: '1.0 Ω' }, right: 'load', wrong: { reference: { ref: 0.5 }, capacitor: { leak: 1.67 }, divider: { Rfb1: '5.6 kΩ' }, joint: { joint: 1.5 } },
    worded: { reference: 'The reference of the converter is 0.500 V. It should be 0.800 V.', capacitor: 'The output capacitor is partly shorted. It acts like a resistor of 1.67 Ω.', joint: 'A bad connector between the output and the load has 1.5 Ω.' },
    probes: (spec, s) => { const own = Object.fromEntries(Object.entries(s).filter(([k]) => ['ref', 'leak', 'joint'].includes(k))); return rail(spec, own); },
    print: (id, x) => ({ fb: x.toFixed(3) + ' V', vin: x.toFixed(1) + ' V', off: x.toFixed(2) + ' V', idle: x < 0.1 ? (x * 1e3).toFixed(2) + ' mA' : x.toFixed(2) + ' A' })[id],
    says: ({ faulty: f, working: w, others: { capacitor: [c], divider: [d], joint: [j], reference: [r] }, print }) => {
        assert(Math.abs(f.fb * 6 - 3) < 2e-3 && Math.abs(w.idle - 4.8 / 12e3) < 1e-9 && Math.abs(r.off - 3) < 1e-3 && Math.abs(d.fb - 0.8) < 1e-6 && Math.abs(j.fb - 0.8) < 1e-6 && Math.abs(d.off - 3.04) < 1e-6);
        return [
            'A rail that should be at 4.80 V', 'This converter should give 4.80 V. With the load connected, only 3.0 V arrives at the load.', 'The converter raises its output until its FB pin is at 0.800 V. In overload it holds its output current at 3.0 A. This limit was tested on this board, at the upper end of Rfb1.', 'A good load has 2.5 Ω and takes 1.92 A at 4.80 V.', 'The output capacitor is not drawn. It is outside the converter, between the output and ground.', 'This exercise is for paper only.',
            'FB gets a sixth of the output voltage, and 6 × 0.500 V = 3.0 V. So the divider is right, and the output of the converter itself is at 3.0 V.', 'A buck converter can make 4.80 V from 12 V, so the input is not the cause.', 'The output is right without the load. So the reference and the divider are good.', 'The divider alone takes 4.80 V ÷ 12 kΩ = 0.40 mA. No other part takes current.',
            'The output would be 6 × 0.500 V = 3.0 V, with the load and without it.', `The converter would feed 2.5 Ω ∥ 1.67 Ω = 1.00 Ω, and 3.0 A × 1.00 Ω = 3.0 V. Without the load, 4.80 V ÷ 1.67 Ω = ${print('idle', c.idle)} would still flow.`, 'Rfb1 is 5.6 kΩ. It should be 10 kΩ.', 'The output would be 0.8 V × (1 + 5.6 kΩ ÷ 2 kΩ) = 3.04 V, and FB would be at 0.800 V.',
            'The load is 1.0 Ω. It should be 2.5 Ω.', 'At 4.80 V this load would take 4.80 V ÷ 1.0 Ω = 4.8 A. The converter limits its current to 3.0 A, and 3.0 A × 1.0 Ω = 3.0 V.', 'The load would get 4.80 V × 2.5 Ω ÷ (2.5 Ω + 1.5 Ω) = 3.0 V. The converter itself would be at 4.80 V, and FB at 0.800 V.',
            'With a wrong Rfb1 or a bad connector, FB would be at 0.800 V. So the output of the converter itself is too low, at 6 × 0.500 V = 3.0 V.', 'The divider has 12 kΩ, and 0.40 mA × 12 kΩ = 4.80 V. So without the load the output is right, and the reference is good. No other part takes current, so the capacitor is good too. The current limit was tested at the upper end of Rfb1, so the converter and its wire to Rfb1 are good. Of the five causes only the load is left.'
        ];
    },
    // The worked example before it: the same converter with an Rfb1 of 1 kΩ, and the other fault that gives the same readings.
    onPage: ({ state, drawings }) => {
        const [shown, ...more] = drawings.filter(d => /1\.20 V is measured/.test(d.title)); assert.equal(more.length, 0);
        assert.deepEqual(Array.from(shown.parts).filter(p => p.value).map(p => p.label + ' ' + p.value), ['Rfb1 10 kΩ', 'Rfb2 2 kΩ', 'Load 2.5 Ω']);
        const by = (label, value) => converter({ ...shown, parts: shown.parts.map(p => p.label === label ? { ...p, value } : p) }, {}), one = by('Rfb1', '1 kΩ'), two = by('Rfb2', '20 kΩ'), V = x => x.toFixed(2) + ' V';
        assert(V(one.out) === '1.20 V' && V(two.out) === '1.20 V' && one.fb.toFixed(3) === '0.800' && two.fb.toFixed(3) === '0.800');
        assert.deepEqual(Array.from(shown.texts).slice(4).map(t => [t.x > 185 ? 'output' : 'FB', t.text]), [['output', V(one.out)], ['FB', one.fb.toFixed(3) + ' V']]);
        // In the circuit a meter at Rfb1 sees Rfb2 and the load as a second path.
        const inside = 1 / (1 / 1000 + 1 / 2002.5);
        return ['Worked example: the output is at 1.20 V', 'This buck converter should give 4.80 V.', 'It raises its output until its FB pin is at 0.800 V.', 'You measure 1.20 V at the output.', 'It is at 0.800 V, as it should be.', `Rfb2 has 0.800 V across it, and Rfb1 has ${V(one.out)} − 0.800 V = ${(one.out - 0.8).toFixed(3)} V.`, `so Rfb1 ÷ Rfb2 is 0.400 V ÷ 0.800 V = ${num(one.out / 0.8 - 1)}. It should be 10 kΩ ÷ 2 kΩ = 5.`, 'So either Rfb1 has 1 kΩ, or Rfb2 has 20 kΩ.', 'It has 1.00 kΩ, so Rfb1 is the wrong part.', `the meter would show ${num(inside)} Ω`];
    }
},
{
    lesson: '24-6', id: 'm24l06-shared-return', parts: ['5 V', '5 V', '5 V'], picture: ['5 V', '80 mA', '80 mA'], fault: { wire: 0.1 }, right: 'ground',
    wrong: { supply: { supply: 4.63 }, warm: { out: 0.108 }, leak: { out: 0.108 }, noise: { noise: 0.008 } },
    worded: { supply: 'The supply falls from 5.00 V to 4.63 V. The ADC takes its reference voltage Vref from the supply.', warm: 'The LEDs heat the sensor, and its output rises to 0.108 V.', leak: 'The board is dirty. A small current from the LED wires gets into the sensor output and raises it to 0.108 V.', noise: 'Noise from the LED wires disturbs the ADC, and it reads 8 mV too high.', ground: 'The LED current flows through the ground wire between the sensor and the ADC and raises the ground pin of the sensor by 8 mV.' },
    probes: returns,
    print: (id, x) => ({ supply: x.toFixed(2) + ' V', own: x.toFixed(3) + ' V', far: x.toFixed(3) + ' V', leds: num(x) + ' mA' })[id],
    says: ({ faulty: f, working: w, others: { supply: [s] } }) => {
        assert(Math.abs(f.far - f.own - 0.008) < 1e-6 && Math.abs(w.far - w.own) < 1e-6 && Math.abs(s.far - 0.1) < 1e-5);
        return [
            '8 mV more with the LEDs on', 'An analog-to-digital converter (ADC) reads the voltage of a sensor. With the LEDs off the reading is 0.100 V. With the LEDs on it is 0.108 V.', 'The sensor measures a pressure, and this pressure has not changed. The minus end of the 5 V supply is connected at the ground symbol.', 'This exercise is for paper only.', 'Voltage of the 5 V supply', 'The supply does not fall when the LEDs are on.', 'The ADC read the same value with the LEDs off.', 'The ADC measures between these two points, so its reading is correct.', 'The drawing has the same value, so the LEDs are good.',
            'The ADC compares its input with Vref. It would read 0.100 V × 5.00 V ÷ 4.63 V = 0.108 V. A meter at its input would show 0.100 V.', 'The sensor would give 0.108 V at its own pins.', 'The sensor output would be at 0.108 V against both ground pins.', 'Only the number from the ADC would be wrong. A meter at its input would show 0.100 V.',
            'The two ground pins differ by 0.108 V − 0.100 V = 8 mV. So the wire between them has 8 mV ÷ 80 mA = 100 mΩ.', 'With the LEDs on, the ground pin of the sensor is 8 mV higher than the ground pin of the ADC. So the reading goes up.', 'In the calculator above the ground of the receiver moves instead, and the reading goes down.',
            'So the output of the sensor has not changed. That rules out heat and a dirty board.', 'The ADC shows the same value. So its Vref is good, and no noise disturbs it. The extra 8 mV is between the two ground pins.'
        ];
    }
},
{
    lesson: '24-7', id: 'm24l07-thermal', parts: ['12 V'], picture: ['12 V', '5 V', '0.50 A', '5 V', '0.50 A'], fault: { hot: 1 }, right: 'hot',
    wrong: { timer: { fan: 0 }, supply: { vin: 5.2, fan: 0 }, load: { load: 1.05 }, joint: { vin: 5.2 } },
    worded: { timer: 'The timer switches the regulator off through its enable pin EN.', supply: 'The wall adapter that gives the 12 V overheats and switches off for a moment.', load: 'The load takes more than 1.0 A when it gets warm.', joint: 'A cracked solder joint in the 12 V line opens when the board gets warm.', hot: 'The regulator gets too hot and switches itself off.' },
    probes: hot,
    print: (id, x) => ({ vin: x.toFixed(1) + ' V', load: x.toFixed(2) + ' A', ripple: x + ' mV', fan: x ? 'stays on for one hour' : 'still goes off' })[id],
    says: () => {
        const W = (12 - 5) * 0.5, end = 25 + W * 50, T = (vin, amps, perWatt) => 25 + (vin - 5) * amps * perWatt; assert(Math.abs(T(12, 0.28, 50) - 123) < 1e-9 && Math.abs(T(12, 0.5, 28) - 123) < 1e-9 && T(7.5, 0.5, 50) === 87.5 && T(12, 0.29, 50) > 125 && T(12, 0.5, 29) > 125);
        return [
            'A 5 V rail that works for two minutes', 'This 5 V rail works for about two minutes. Then it goes off, comes back after a while and goes off again.', 'The rail is measured at the output pin of the regulator. The timer and its wire to the pin EN work the same at every temperature.', 'Output current of the regulator just before the output goes off', 'The load takes 0.50 A, and the regulator can deliver up to 1.0 A.', 'The thermal resistance from the junction to the air is 50 °C/W, and the air is at 25 °C.', 'This exercise is for paper only.',
            'The supply and the wire to the regulator are good.', 'This is the normal current, half of what the regulator can deliver.', 'A regulator that oscillates would show much more ripple than this.', 'Cooling removes the fault. So something on the board gets too hot.',
            'This timer works the same at every temperature. With a fan the output would still go off.', 'The input would drop before the output does. A fan that cools only the board would not help.', 'The output current would rise above 1.0 A before the output goes off. With a fan this fault would go away, because the fan also cools the load.', 'The input of the regulator would drop before the output does. With a fan this fault would go away.',
            `The regulator turns (12 V − 5 V) × 0.50 A = ${W} W into heat. The junction would settle at 25 °C + ${W} W × 50 °C/W = ${end} °C.`, 'It never gets that hot, because the regulator switches itself off on the way up.', 'Each of these three changes alone keeps the junction below 125 °C.', 'A load of 0.28 A gives 25 °C + (12 V − 5 V) × 0.28 A × 50 °C/W = 123 °C.', 'Better cooling with 28 °C/W gives 123 °C too.', 'An input of 7.5 V gives 87.5 °C.', 'In warmer air the first two are not enough, so a real design leaves more room.',
            'If the wall adapter switched off or the joint in the 12 V line opened, the input would drop first. So both are good.', 'This is half of what the regulator can deliver, so nothing at its output overloads it.', 'The timer would switch the output off with a fan too, so heat is the cause. The input and the load are good. That leaves the regulator itself.'
        ];
    }
},
{
    lesson: '24-15',
    id: 'm24l15-yield-drop',
    parts: ['3.3 V'],
    picture: ['3.300 V'],
    fault: { kind: 'fixture' },
    right: 'fixture',
    wrong: { lot: { kind: 'lot' }, limit: { kind: 'limit' }, units: { kind: 'units' } },
    worded: {
        lot: 'Supplier lot L3 has out-of-spec voltage regulators.',
        fixture: 'A worn contact on fixture B pulls readings down with use.',
        limit: 'The verdict script applied the wrong lower limit.',
        units: 'A unit scaling mix-up distorted the failure counts.'
    },
    probes: (spec, s) => {
        const MULTIPLIER = 48271, MODULUS = 2147483647;
        let state = 2027;
        const uni = () => { state = (state * MULTIPLIER) % MODULUS; return state / MODULUS; };
        const low = s.kind === 'limit' ? 3.29 : 3.135;
        const rows = [];
        let bUse = 0;
        for (let i = 1; i <= 120; i++) {
            const lot = i <= 40 ? 'L1' : i <= 80 ? 'L2' : 'L3';
            const fixture = i % 2 === 1 ? 'A' : 'B';
            const noise = (uni() + uni() - 1.0) * 0.030;
            let v = 3.300 + noise;
            if (fixture === 'B') {
                bUse++;
                if (s.kind === 'fixture' && bUse > 20) v -= 0.006 * (bUse - 20);
            }
            if (s.kind === 'lot' && lot === 'L3') v -= 0.20;
            if (s.kind === 'units' && i === 96) v *= 1000;
            if (i === 17) continue;
            v = Number(v.toFixed(3));
            rows.push({ lot, fixture, v, fail: v < low || v > 3.465 });
        }
        const pct = list => {
            const raw = 100 * list.filter(r => r.fail).length / list.length;
            return Math.abs(raw - Math.floor(raw) - 0.5) < 1e-9 ? (Math.floor(raw) % 2 === 0 ? Math.floor(raw) : Math.ceil(raw)) : Math.round(raw);
        };
        const blk = fix => {
            const vals = rows.filter(r => r.fixture === fix).map(r => r.v), out = [];
            for (let k = 0; k < vals.length; k += 10) {
                const sl = vals.slice(k, k + 10);
                out.push(Number((sl.reduce((a, b) => a + b, 0) / sl.length).toFixed(3)));
            }
            return out;
        };
        const l1 = pct(rows.filter(r => r.lot === 'L1')), l2 = pct(rows.filter(r => r.lot === 'L2')), l3 = pct(rows.filter(r => r.lot === 'L3'));
        const l3a = rows.filter(r => r.lot === 'L3' && r.fixture === 'A'), l3b = rows.filter(r => r.lot === 'L3' && r.fixture === 'B');
        const bA = blk('A'), bB = blk('B');
        const tag = (n, text) => Object.assign(new Number(n), { text });
        return {
            lot: tag(l1 * 10000 + l2 * 100 + l3, `L1 ${l1}%, L2 ${l2}%, L3 ${l3}%`),
            both: tag(pct(l3a) * 1000 + pct(l3b), `L3 A: ${l3a.filter(r => r.fail).length} of ${l3a.length} failed, ${pct(l3a)}%. L3 B: ${l3b.filter(r => r.fail).length} of ${l3b.length} failed, ${pct(l3b)}%.`),
            trend: tag((bB[0] - bB[5]) * 1000 + (Math.min(...bA) < 3.20 ? 500 : 0) + (Math.max(...bB) > 10 ? 900 : 0), `A: ${Math.min(...bA).toFixed(3)} to ${Math.max(...bA).toFixed(3)} V. B: ${bB.map(x => x.toFixed(3)).join(', ')} V`)
        };
    },
    print: (id, x) => x.text,
    says: ({ faulty }) => {
        assert.equal(faulty.lot.text, 'L1 0%, L2 0%, L3 32%');
        assert.equal(faulty.both.text, 'L3 A: 0 of 20 failed, 0%. L3 B: 13 of 20 failed, 65%.');
        assert.equal(faulty.trend.text, 'A: 3.295 to 3.308 V. B: 3.306, 3.302, 3.259, 3.208, 3.142, 3.088 V');
        return [
            'Today’s log shows 13 failed boards, all in lot L3 and below 3.135 V.',
            'Only fixture B fails in L3 while all 20 L3 boards on A pass.',
            'Fixture A stays near 3.30 V while fixture B drops steadily after use 20 to 3.088 V.',
            'Only fixture B fails, its block means drop steadily from lot L2 onward, and all 20 L3 boards on A pass.',
            'A unit mix-up leaves isolated rows off by a factor of 1,000, shifting a ten-use block mean by roughly 0.33 V or 330 V per bad row.',
            'Ten-use means for both fixtures show fixture A staying near 3.30 V while fixture B drops steadily after use 20 to 3.088 V, ruling out a bad lot, a wrong limit and a 1,000-fold unit mix-up in one check.'
        ];
    }
}];

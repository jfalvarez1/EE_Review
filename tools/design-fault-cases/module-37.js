'use strict';
// Module 37. The demand is counted load by load. The fault current comes from volts per phase and ohms, not from the percent
// formula of the page. For the dark panel, voltage spreads along the drawn wires, and for the dark building a clock runs in steps
// of 1 ms until each breaker has waited long enough.
const assert = require('node:assert/strict');
const { pinsOf } = require('../check-diagram-nets');
const num = (x, n = 3) => String(+x.toPrecision(n)), comma = x => Math.round(x).toLocaleString('en-US');

// 37-1. The second office. Its loads follow from the floor and from the data sheets of the lesson: watts for each square foot,
// 90 tons of cooling for 30,000 square feet in units of 25 tons with 41 kVA, elevators of 460 V and 65 A, heaters of 4.5 kW.
// Each load counts with its share in percent.
const FEET = 40000, UNITS = Math.ceil(FEET * 90 / 30000 / 25), LIFTS = 2, HEATERS = 4;
const LOADS = { lighting: [0.60 * FEET / 1000, 75], outlets: [2.50 * FEET / 1000, 25], 'air conditioning': [UNITS * 41, 70], motors: [LIFTS * Math.round(Math.sqrt(3) * 460 * 65 / 1000), 30], heaters: [HEATERS * 4.5, 80] }, counted = Object.values(LOADS).map(([kva, percent]) => kva * percent / 100), sum = a => a.reduce((x, y) => x + y), DEMAND = sum(counted), LISTED = sum(Object.values(LOADS).map(l => l[0]));

// 37-3. The winding has so many ohms that its share of the phase voltage drives the full current through a short circuit.
const full = kva => kva * 1000 / 3 / (480 / Math.sqrt(3)), fault = v => { const phase = 480 / Math.sqrt(3), ohms = v.z / 100 * phase / full(v.kva); return phase / ohms / 1000; };

// 37-2. Voltage spreads from the sources over wires and closed contacts. The generator starts when the side of F3 is dead.
function branch(spec, s) {
    const at = q => `${q.x},${q.y}`, [bus, F3, generator, GB, ATS, E1, EM] = Array.from(spec.parts, p => Array.from(pinsOf(p), at)), joins = Array.from(spec.wires).filter(w => !(s.cable && w[0][1] > 200)).map(w => Array.from(w, ([x, y]) => `${x},${y}`));
    assert.deepEqual(Array.from(spec.parts, p => p.key), ['busbar', 'breaker', 'generator', 'breaker', 'transfer_switch', 'breaker', 'panelboard'], 'the parts of the branch');
    const [normal, standby, load] = ATS, spread = (sources, side) => {
        const live = new Set(sources), closed = [...joins, ...(s.F3 ? [] : [F3]), GB, ...(s.E1 ? [] : [E1]), ...(side ? [[side, load]] : [])];
        // The wire to F3 leaves the bus between its two ends.
        const [y, a, b] = [bus[0].split(',')[1], ...bus.map(q => +q.split(',')[0]).sort((m, n) => m - n)]; if (live.has(bus[0])) for (const q of joins.flat()) if (q.split(',')[1] === y && +q.split(',')[0] >= a && +q.split(',')[0] <= b) live.add(q);
        for (let size = 0; size !== live.size;) { size = live.size; for (const j of closed) if (j.some(q => live.has(q))) j.forEach(q => live.add(q)); }
        return live;
    };
    const dead = !spread([bus[0]], null).has(normal), runs = dead && !s.stays, live = spread([bus[0], ...(runs ? generator : [])], s.stuck ? null : runs ? standby : normal), volts = q => live.has(q) ? 480 : 0;
    return { normal: volts(normal), above: volts(E1[0]), below: volts(E1[1]), generator: runs ? 1 : 0, EM: volts(EM[0]) };
}

// 37-4. A clock runs in steps of 1 ms. A breaker opens when it has seen its current long enough. Currents in amperes, times in seconds.
// The fault lies behind so many feet of cable. Ohms of one phase: the losses and the impedance of 1,500 kVA, then the ohms of the cable for 1,000 ft.
const behind = feet => { const phase = 480 / Math.sqrt(3), rated = 5e5 / phase, r = 8590 / 3 / rated ** 2, z = 0.0575 * phase / rated; return Math.round(phase / Math.hypot(r + 0.025 * feet / 1000, Math.sqrt(z * z - r * r) + 0.039 * feet / 1000) / 100) * 100; };
const STUDY = { main: { short: 4 * 1600, wait: 0.3 }, feeder: { short: 2400, wait: 0.1, instant: 4000 } }, TOP = 15 * 1600, BUS = behind(0), FAULT = behind(25), OPENING = 0.03;
function trip(s) {
    const set = { main: { ...STUDY.main, ...s.main }, feeder: { ...STUDY.feeder, ...s.feeder } }, opened = {}, needs = (d, amps) => amps >= (d.instant || Infinity) ? OPENING : amps >= d.short ? Math.max(OPENING, d.wait) : Infinity;
    for (let ms = 1; ms <= 1000; ms++) {
        // The fault in the feeder ends when either breaker has opened, and a second one on the bus only with the main. Such a fault takes all that the transformer can give.
        const now = { feeder: opened.feeder || opened.main ? 0 : FAULT }; now.main = opened.main ? 0 : Math.max(now.feeder, s.bus || 0);
        for (const id of ['feeder', 'main']) if (!opened[id] && now[id] && ms / 1000 >= needs(set[id], now[id])) opened[id] = ms / 1000;
    }
    assert(opened.main && opened.feeder, 'one of the two breakers stays closed'); return { main: opened.main, setting: set.main.instant || 0, feeder: opened.feeder, amps: Math.max(FAULT, s.bus || 0) };
}

module.exports = [{
    lesson: '37-1', id: 'm37l01-second-office', unit: 'kVA', picture: [], grid: { kva: [150, 225, 300, 500] }, given: ['1.15 or more', '12 VA or less', '70% or less'], labels: ['utility', 'your transformer'],
    rows: v => {
        const each = v.kva * 1000 / FEET, part = v.kva / LISTED * 100, spare = v.kva / DEMAND;
        return [
            { name: 'Transformer ÷ demand', value: spare, print: x => num(x), pass: spare >= 1.15, want: '1.15 or more', says: spare < 1.15 ? [`The demand with spare is ${num(DEMAND, 4)} × 1.15 = ${num(DEMAND * 1.15, 4)} kVA. This transformer is smaller.`] : [], quiet: spare >= 1.15 },
            { name: 'Size for each square foot', value: each, print: x => num(x) + ' VA', pass: each <= 12, want: '12 VA or less', says: each > 12 ? [`${comma(v.kva * 1000)} ÷ ${comma(FEET)} is ${num(each)} VA for each square foot. This is too large for the building.`] : [], quiet: each <= 12 },
            { name: 'Part of the listed power', value: part, print: x => num(x) + '%', pass: v.kva < 300 || part <= 70, want: '70% or less', says: v.kva < 300 ? ['This limit begins at 300 kVA.'] : part > 70 ? [`${v.kva} ÷ ${LISTED} is ${num(part)}% of the listed power.`] : [], quiet: v.kva >= 300 && part <= 70 }
        ];
    },
    right: [{ kva: 300 }], model: { kva: 300 }, traps: [[{ kva: 150 }, 'Transformer ÷ demand'], [{ kva: 225 }, 'Transformer ÷ demand'], [{ kva: 500 }, 'Size for each square foot', 'Part of the listed power']],
    says: () => {
        const names = Object.keys(LOADS), list = names.map((n, i) => `${LOADS[n][0]} kVA of ${n}`), most = FEET * 12;
        assert.deepEqual([+DEMAND.toFixed(6), LISTED, UNITS], [232.1, 451, 5]); assert(225 < DEMAND * 1.15 && 500 > Math.max(most / 1000, 0.7 * LISTED));
        return [
            `The next office has ${comma(FEET)} square feet. Its list has ${list.slice(0, -1).join(', ')} and ${list.at(-1)}.`, 'The rest is five rooftop units, two elevators and four water heaters of the same kinds.', 'add 15% spare', 'This is the spare of 15%.', 'At 300 kVA and above: part of the listed power', `For the lighting, ${LOADS.lighting[0]} × 0.75 = ${num(counted[0])} kVA counts. The outlets use the 25% for small appliances.`,
            `The five products add up to ${num(DEMAND, 4)} kVA.`, `${Object.values(LOADS).map(l => l[0]).join(' + ')} = ${LISTED} kVA.`, `${counted.map(x => num(x, 4)).join(' + ')} = ${num(DEMAND, 4)} kVA.`, `${num(DEMAND, 4)} × 1.15 = ${num(DEMAND * 1.15, 4)} kVA. The sizes of 150 and 225 kVA are too small.`,
            `The floor allows ${comma(FEET)} × 12 = ${comma(most)} VA, or ${most / 1000} kVA. The list allows 0.70 × ${LISTED} = ${num(0.7 * LISTED, 4)} kVA. A transformer of 500 kVA is above both.`, `300 kVA. It is ${Math.round(300 - DEMAND * 1.15)} kVA above the demand with spare.`
        ];
    }
}, {
    lesson: '37-2', id: 'm37l02-dark-panel', parts: [], picture: [], fault: { stuck: true }, right: 'stuck', wrong: { start: { F3: 'open', stays: true }, open: { E1: 'open' }, cable: { cable: 'broken' } },
    worded: { start: 'F3 is open, and the generator did not start.', stuck: 'The transfer switch is stuck between its two sides.', open: 'E1 is open.', cable: 'The cable between E1 and EM is broken.' },
    probes: (spec, s) => { const { EM, ...seen } = branch(spec, s); assert.equal(EM, Object.keys(s).length ? 0 : 480, 'EM is ' + EM + ' V with ' + JSON.stringify(s)); return seen; },
    print: (id, x) => id === 'generator' ? x ? 'runs' : 'off' : x + ' V',
    says: ({ faulty: f, working: w, others: { start: [a], open: [b], cable: [c] } }) => {
        assert.deepEqual([f.normal, f.above, a.normal, b.above, c.below, w.below], [480, 0, 0, 480, 480, 480]);
        return ['Panel EM is dark. The lights and the fans in the building are on.', `Then the F3 side would have ${a.normal} V.`, `Then the voltage would get through the transfer switch, and there would be ${b.above} V above E1.`, `There is ${f.normal} V on the F3 side and ${f.above} V below the transfer switch.`, `and there would be ${c.below} V at its lower end.`, `With ${f.above} V there, E1 and the cable are not the cause.`, `With ${f.normal} V on the F3 side, it is the transfer switch.`];
    }
}, {
    lesson: '37-3', id: 'm37l03-order', unit: { kva: 'kVA', z: '' }, picture: [], described: 'the switchboard with a rating of 25 kA', grid: { kva: [750, 1000, 1500], z: [4, 5, 5.75, 7] }, given: ['900 kVA or more', '23 kA or less', '6% or less'], labels: ['utility', 'your transformer', 'switchboard, 25 kA'],
    rows: v => {
        const kA = fault(v), how = `The full current is ${comma(full(v.kva))} A, and ${comma(full(v.kva))} A ÷ ${v.z / 100} is about ${num(kA)} kA.`;
        return [
            { name: 'Size of the transformer', value: v.kva, print: x => x + ' kVA', pass: v.kva >= 900, want: '900 kVA or more', says: v.kva < 900 ? ['It cannot carry the workshop all day.'] : [], quiet: v.kva >= 900 },
            { name: 'Fault current from the transformer', value: kA, print: x => num(x) + ' kA', pass: kA + 2 <= 25, want: '23 kA or less', says: [how, ...(kA > 25 ? ['The switchboard is not built for that.'] : kA > 23 ? ['The switchboard can take that, but less than 2 kA is left for the motors.'] : [])], omits: [...(kA > 25 ? [] : ['not built']), ...(kA > 23 && kA <= 25 ? [] : ['is left for the motors'])] },
            { name: 'Impedance', value: v.z, print: x => x + '%', pass: v.z <= 6, want: '6% or less', says: v.z > 6 ? ['The lights would dip more than they should when the motor starts.'] : [], quiet: v.z <= 6 }
        ];
    },
    right: [{ kva: 1000, z: 5.75 }], model: { kva: 1000, z: 5.75 },
    traps: [[{ kva: 1000, z: 4 }, 'Fault current from the transformer'], [{ kva: 1000, z: 5 }, 'Fault current from the transformer'], [{ kva: 1000, z: 7 }, 'Impedance'], [{ kva: 1500, z: 5.75 }, 'Fault current from the transformer'], [{ kva: 1500, z: 7 }, 'Fault current from the transformer', 'Impedance'], [{ kva: 750, z: 5.75 }, 'Size of the transformer']],
    says: () => {
        const amps = full(1000), exact = amps.toLocaleString('en-US', { maximumFractionDigits: 1 }), least = amps / (25000 - 2000), left = 25 - amps / 0.0575 / 1000, short = 25 - amps / 0.05 / 1000;
        assert(5 / 100 < least && least < 5.75 / 100); assert(left > 4 && left < 4.2, 'a little more than 4 kA are left for the motors'); assert(short > 0 && short < 1, 'less than 1 kA would be left with 5%');
        return [
            'A workshop needs 900 kVA at 480 V. Its switchboard has a rating of 25 kA and is fed directly by the transformer.', 'We assume 2 kA for them.', 'The switchboard can take 25 kA. We keep 2 kA of it for the motors, which leaves 23 kA.', 'Compare the currents without a correction for the ratio of reactance to resistance.', 'Which sizes can carry 900 kVA?', `The full current of 1,000 kVA at 480 V is ${exact} A.`, '750 kVA is less than 900 kVA. The next size is 1,000 kVA.',
            `${exact} ÷ 23,000 = ${num(least)}, so the impedance has to be at least ${num(least * 100)}%.`, 'For the lights, 6% is the most. Of the four values, only 5.75% is between the two limits.', '1,000 kVA with 5.75%.', `The transformer gives ${exact} A ÷ 0.0575 = ${comma(+amps.toFixed(1) / 0.0575)} A in a short circuit. So a little more than 4 kA of the 25 kA is left for the motors. With 5%, it would give ${comma(+amps.toFixed(1) / 0.05)} A, and less than 1 kA would be left. With 1,500 kVA, even 7% would give ${num(fault({ kva: 1500, z: 7 }))} kA.`
        ];
    }
}, {
    lesson: '37-4', id: 'm37l04-dark-building', parts: [], picture: [], fault: { main: { wait: 0 } }, right: 'zero', wrong: { slow: { feeder: { instant: Infinity, wait: STUDY.main.wait } }, instant: { main: { instant: TOP } }, bus: { bus: BUS } },
    worded: { slow: `The feeder waits ${STUDY.main.wait} s, just like the main.`, instant: 'The instantaneous part of the main is on, at 24,000 A.', zero: 'The short-time delay of the main is set to zero.', bus: 'There was a second short circuit on the bus.' },
    // With the settings of the study, the main stays closed. So the readings begin only where both breakers have opened.
    probes: (spec, s) => { assert.deepEqual(Array.from(spec.parts, p => p.key), ['utility', 'xfmr_dy', 'breaker', 'busbar', 'breaker', 'panelboard'], 'the parts of the drawing'); assert(spec.parts.filter(p => p.key === 'breaker').every(p => p.open), 'the text says that both breakers are open'); if (Object.keys(s).length) return trip(s); assert.throws(() => trip(s), /stays closed/); return { main: Infinity, setting: 0, feeder: OPENING, amps: FAULT }; },
    print: (id, x) => id === 'amps' ? `about ${comma(x)} A in both` : id === 'setting' ? x ? comma(x) + ' A' : 'off' : num(x) + ' s',
    says: ({ faulty: f, others: { slow: [a], instant: [b], bus: [c] } }) => {
        assert.deepEqual([a.main, a.feeder, b.main, b.setting, c.main, c.feeder], [0.3, 0.3, f.main, 24000, 0.3, f.feeder]); assert(c.amps > f.amps && FAULT > TOP, 'the instantaneous part could be the cause at this place');
        return ['Another building has the same study as the one in the lab.', `According to the study, it waits ${STUDY.main.wait} s at this current.`, `Then both breakers would have opened after ${a.main} s.`, `The fault of ${comma(FAULT)} A is above the short-time pickup of ${comma(STUDY.main.short)} A. With a delay of 0 s, the main did not wait for the feeder. The study asks for ${STUDY.main.wait} s.`, `but its instantaneous setting would show ${comma(b.setting)} A.`, `Then the main would have waited ${c.main} s, and it would have carried more current than the feeder.`, `With ${f.main} s, two of the four causes are out.`];
    }
}];

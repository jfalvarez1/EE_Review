'use strict';
// Module 36. The voltage at CC is found by balancing the currents of the two resistors, so no divider formula of the page is used.
const assert = require('node:assert/strict');
const num = (x, n = 3) => String(+x.toPrecision(n)), volts = x => num(x) + ' V';
const LEGACY = 56, PHONE = 5.1, WRONG = 10, OPEN = Infinity;
/* The level at which the current from the supply through one resistor equals the current through the other one to ground. */
const balance = (supply, up, down) => {
    if (up === OPEN) return 0;
    let low = 0, high = supply;
    for (let i = 0; i < 60; i++) { const v = (low + high) / 2; if ((supply - v) / up > v / down) low = v; else high = v; }
    return (low + high) / 2;
};
const levels = s => { const supply = s.supply || 5, down = s.down || PHONE; return { cc: balance(supply, s.up || LEGACY, down), other: balance(supply, LEGACY, down), supply }; };
/* Ranges at CC in the phone from the USB Type-C specification, release 2.5, p. 254: default, 1.5 A and 3 A. The limits here are in the gaps between them. */
const offer = v => v <= 0.2 ? 'nothing' : v < 0.66 ? 'default' : v < 1.23 ? '1.5 A' : v <= 2.04 ? '3 A' : 'no level';

module.exports = [{
    lesson: '36-4', id: 'm36l04-cable', parts: ['5 V', 'R1 56 kΩ', 'R2 5.1 kΩ', 'CC'], picture: ['56 kilohms', '5 V', '5.1 kilohms'],
    fault: { up: WRONG }, right: 'small',
    wrong: { none: { up: OPEN }, phone: { down: 28 }, port: { supply: 4 } },
    worded: { none: 'The cable has no resistor between 5 V and CC.', small: `The resistor in the cable has ${WRONG} kΩ instead of ${LEGACY} kΩ.`, phone: `The resistor in the phone has 28 kΩ instead of ${PHONE} kΩ.`, port: 'The A port supplies 4 V instead of 5 V.' },
    probes: (spec, s) => levels(s),
    print: (id, x) => volts(id === 'supply' ? x : Number(x.toFixed(2))),
    says: ({ faulty: f, working: w, others: { none: [n], phone: [p], port: [l] } }) => {
        assert.deepEqual([offer(f.cc), offer(f.other), offer(w.cc)], ['3 A', 'default', 'default'], 'the phone reads a different offer');
        assert(offer(n.cc) === 'nothing' && offer(p.cc) === '3 A' && offer(p.other) === '3 A', 'the second test point is not needed');
        return [
            'The port can supply 0.5 A.', `The drawing shows the values that the parts should have. R1 is in the oval plug of the cable, and R2 is in the phone.`, 'This level offers 3 A. The port can supply only 0.5 A.', 'With this cable, the level stands for the default current', 'The port works as long as nothing takes too much current.', 'Voltage at the 5 V contacts, before the phone starts to charge',
            `Then CC would stay at ${num(n.cc)} V`, `It gives 5 V × ${PHONE} ÷ ${num(PHONE + WRONG)} = ${f.cc.toFixed(2)} V. The phone reads this as an offer of 3 A`, `Then CC would read 5 V × 28 ÷ ${28 + LEGACY} = ${p.cc.toFixed(2)} V with both cables.`, `Then CC would read only ${l.cc.toFixed(2)} V, and the 5 V contacts would show ${l.supply} V.`,
            'The level is the one for 3 A. The resistor in the cable is too small, or the one in the phone is too large.', 'the same phone and the same port give the right level. So the fault is in the first cable.'
        ];
    }
}];

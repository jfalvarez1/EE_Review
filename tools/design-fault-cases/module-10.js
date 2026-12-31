'use strict';
// Module 10. Independent SCPI command/error queue model for Lesson 10-18.
const assert = require('node:assert/strict');

const READS = [3.2981, 3.3012, 3.2996, 3.3040, 3.2968, 3.3005, 3.3021, 3.2990, 3.3008, 3.2979, 3.3001, 3.2994];
const VALID_RANGES = new Set([0.1, 1, 10, 100, 1000]);

function simulate(s) {
    const q = s.stale ? ['-113,"Undefined header"'] : [];
    const range = s.range === undefined ? 10 : s.range;
    const lf = s.newline === undefined ? true : s.newline;
    const broken = !!s.broken;
    const askVolt = (val) => {
        if (!lf) return { ok: false, v: 0 };
        if (broken) { q.push('-310,"System error"'); return { ok: false, v: 0 }; }
        if (!VALID_RANGES.has(range)) { q.push('-224,"Illegal parameter value"'); return { ok: false, v: 0 }; }
        return { ok: true, v: val };
    };
    const popErr = () => (q.length ? q.shift() : '+0,"No error"');
    const r1 = askVolt(READS[8]); // 3.3008 V
    const e1 = lf ? popErr() : 'TIMEOUT';
    const e2 = lf ? popErr() : 'TIMEOUT';
    // Probe 3: *CLS then query then SYST:ERR?
    if (lf) q.length = 0;
    const r3 = askVolt(READS[11]); // 3.2994 V
    const e3 = lf ? popErr() : 'TIMEOUT';
    // Encode numeric fingerprints so differ() detects every fault class independently.
    const code = err => (err === 'TIMEOUT' ? -999 : parseInt(err, 10));
    return {
        reading: r1.ok ? r1.v : 0,
        second: code(e2),
        cls: r3.ok && code(e3) === 0 ? r3.v : code(e3),
        _raw: { r1, e1, e2, r3, e3 }
    };
}

module.exports = [{
    lesson: '10-18',
    id: 'm10l18-stale-error',
    parts: ['3.3 V'],
    picture: ['10 V', '3.3 V', '10 V'],
    fault: { stale: true },
    right: 'stale',
    wrong: { broken: { broken: true }, range: { range: 7 }, newline: { newline: false } },
    worded: {
        broken: 'The multimeter hardware has failed.',
        range: 'The 10 V range is not valid on this meter.',
        stale: 'An earlier misspelled command left its error in the queue.',
        newline: 'The script left out the line feed on the command.'
    },
    probes: (spec, s) => {
        const res = simulate(s);
        return { reading: res.reading, second: res.second, cls: res.cls };
    },
    print: (id, x) => {
        if (id === 'reading') return `${x.toFixed(4)} V`;
        if (id === 'second') return x === 0 ? '+0,"No error"' : String(x);
        return x > 0 ? `${x.toFixed(4)} V, then +0,"No error"` : String(x);
    },
    says: ({ faulty }) => {
        assert.equal(faulty.reading, 3.3008);
        assert.equal(faulty.second, 0);
        assert.equal(faulty.cls, 3.2994);
        return [
            'A script calls MEAS:VOLT:DC? 10 and then queries SYST:ERR?, which prints -113,"Undefined header".',
            'Reply from MEAS:VOLT:DC? 10',
            'The queue is empty once -113 is removed.',
            '*CLS, then MEAS:VOLT:DC? 10 and SYST:ERR?',
            'Clearing the queue at the start removes -113.',
            'An invalid range times out with no reading and queues -224,"Illegal parameter value".',
            'A missing line feed causes a timeout and adds no -113 entry.',
            'Running *CLS first returns 3.2994 V and +0,"No error", ruling out hardware failure, bad range and missing line feed in one check.'
        ];
    }
}];

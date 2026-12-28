'use strict';
// Module 35. The time from press to light is taken from single presses that walk through three clocks, and the codes of
// the stick come from a track that is followed place by place. No formula of the pages is used here.
const assert = require('node:assert/strict');
const num = (x, n = 3) => String(+x.toPrecision(n)), beside = (x, limit, n = 3) => { while ((+x.toPrecision(n) <= limit) !== (x <= limit)) n++; return num(x, n); }, ms = x => beside(x, 50) + ' ms';

// 35-3. One press: the next question, the next picture of the game, the end of that picture, the next refresh, the held refreshes and half a refresh down to the middle row.
// The clocks start at every combination of 16 phases each. The middle of each phase stands for the whole one, so the mean is exact.
const START = { poll: 8, game: 60, display: 60, hold: 2 }, PHASES = Array.from({ length: 16 }, (_, i) => (i + 0.5) / 16);
const mean = (s, vrr) => {
    const picture = 1000 / Math.min(s.game, s.display), refresh = 1000 / s.display, next = (t, step, phase) => { const k = Math.ceil(t / step - phase); return (k + phase) * step; }, walks = [];
    for (const a of PHASES) for (const b of PHASES) for (const c of PHASES) {
        // The phase of a clock counts from the moment at which the step before it is done.
        const asked = next(0, s.poll, a), read = asked + next(0, picture, b), drawn = read + picture, starts = vrr ? drawn : drawn + next(0, refresh, c);
        walks.push(starts + s.hold * refresh + refresh / 2);
    }
    return walks.reduce((x, y) => x + y) / walks.length;
};
const parts = s => { const game = 1000 / Math.min(s.game, s.display), refresh = 1000 / s.display; return [s.poll * 0.5, game * 0.5 + game, refresh * 0.5 + s.hold * refresh + refresh * 0.5]; };
const only = (id, value) => mean({ ...START, [id]: value });

// 35-4. A slow push over a track. Each place has a code, and a worn or dusty place adds an error to it. Two more pushes follow, and `again` is the largest difference between them and the first one.
const MIDDLE = 2048, NOISE = 4, PLACES = [1900, 1960, 2020, 2080, 2140, 2200], listed = (value, list) => Object.assign(new Number(value), { list }), and = (a, b) => a + ' and ' + b;
const stick = s => {
    const error = s.error || 0, bad = s.moves ? [3, 1, null] : [3, 3, 3];
    const pushes = bad.map(place => PLACES.map((code, i) => code + (i === place ? error : 0))), [first] = pushes, jump = Math.max(...first.slice(1).map((code, i) => Math.abs(code - first[i])));
    const rest = s.rest || [2050, 2046], apart = Math.max(...pushes.slice(1).flatMap(p => p.map((code, i) => Math.abs(code - first[i]))));
    return { rest: listed(Math.max(...rest.map(code => Math.abs(code - MIDDLE))), rest), sweep: listed(jump, first), again: Math.max(apart, NOISE) };
};

module.exports = [{
    lesson: '35-3', id: 'm35l03-one-change', unit: { poll: 'ms', game: 'pictures', display: 'Hz', hold: 'refreshes' }, picture: [],
    grid: { poll: [8, 1], game: [60, 120], display: [60, 120], hold: [2, 0] }, given: ['50 ms or less', '1 or less'],
    rows: v => {
        // Only the marked settings count as changed. A value that is 1% off is still the same setting.
        const time = mean(v), changed = Object.keys(START).filter(id => Math.abs(v[id] - START[id]) > 0.02 * START[id]).length, sums = parts(v).map(x => num(x));
        const says = [`Controller ${sums[0]} ms, game ${sums[1]} ms, TV ${sums[2]} ms. That adds up to ${ms(time)}.`], capped = v.game > v.display * 1.05;
        return [
            { name: 'Average time from press to light', value: time, print: ms, pass: time <= 50, want: '50 ms or less', says: time > 50 && capped ? [...says, 'The game waits for the TV, so its extra pictures do not help.'] : says, omits: capped && time > 50 ? [] : ['extra pictures'] },
            { name: 'Changed settings', value: changed, print: String, pass: changed <= 1, want: '1 or less', says: changed > 1 ? ['Put all settings but one back to their old values.'] : [] }
        ];
    },
    right: [{ poll: 8, game: 60, display: 60, hold: 0 }], model: { poll: 8, game: 60, display: 60, hold: 0 },
    traps: [[{ poll: 1, game: 60, display: 60, hold: 2 }, 'Average time from press to light'], [{ poll: 8, game: 120, display: 60, hold: 2 }, 'Average time from press to light'], [{ poll: 8, game: 60, display: 120, hold: 2 }, 'Average time from press to light'], [{ poll: 1, game: 120, display: 120, hold: 0 }, 'Changed settings']],
    says: own => {
        const start = mean(START), refresh = 1000 / 60, [ask, game, tv] = parts(START), right = { ...START, hold: 0 };
        assert.equal(num(mean({ ...START, game: 120 })), num(start), 'a faster game helps on this TV');
        assert(Math.max(ask, game, tv) === tv && only('hold', 0) < Math.min(only('poll', 1), only('display', 120), mean(START, true)), 'the TV is not the longest part');
        return [
            'Below 50 ms with one change', `asks the controller every ${START.poll} ms, the game draws ${START.game} pictures a second, and the TV runs at ${START.display} Hz. It also holds each picture for ${START.hold} refreshes.`, `From press to light, the average is ${num(start)} ms. The four lists show the settings as they are. Change one of them`,
            'The average wait at a clock is half of its full time. The game also needs one full picture to draw, and the middle row comes after half a refresh.', `The TV holds each picture for ${START.hold} refreshes of ${num(refresh)} ms`,
            `The question takes ${START.poll} ms ÷ 2 = ${num(ask)} ms on average. The game takes 1.5 × ${num(refresh, 4)} ms = ${num(game)} ms`, `Half a refresh of waiting, 2 of holding and half a refresh to the middle row are ${num(tv / refresh)} refreshes, or ${num(tv)} ms.`,
            `Without the 2 refreshes of holding, the TV needs only ${num(parts(right)[2])} ms. That is a saving of ${num(start - mean(right))} ms.`, `falls from ${num(start)} ms to ${own(right)[0]}`,
            `A TV with 120 Hz brings it to ${num(only('display', 120))} ms, and a controller that is asked every 1 ms brings it to ${num(only('poll', 1))} ms. A game with 120 pictures a second changes nothing on this TV.`, `It would save half a refresh, and the average would be ${num(mean(START, true))} ms.`
        ];
    }
}, {
    lesson: '35-4', id: 'm35l04-twitch', parts: ['3.3 V', 'R1 10 kΩ', 'converter'], picture: ['10 kilohms', '3.3 V'],
    fault: { error: 250 }, right: 'worn',
    wrong: { dirt: [{ error: 250, moves: true }, { error: -250, moves: true }], spring: { rest: [2190, 1950] }, zone: {} },
    worded: { dirt: 'Loose dust gets between the wiper and the track.', spring: 'The spring has stretched and no longer brings the stick back to the middle.', worn: 'The wiper has poor contact at one worn spot close to the middle.', zone: 'The stick is fine, but the dead zone is too small.' },
    probes: (spec, s) => { assert.equal(spec.parts.find(p => p.key === 'potentiometer').rotate, 90, 'the track does not lie between supply and ground'); return stick(s); },
    print: (id, x) => id === 'again' ? `the same codes, within ${num(x)} steps` : x.list ? id === 'rest' ? and(...x.list) : x.list.join(', ') : 'no list',
    says: ({ faulty: f, working: w, others: { spring: [s], zone: [z] } }) => {
        const codes = f.sweep.list, at = codes.findIndex((c, i) => c !== w.sweep.list[i]), step = +w.sweep, edge = Math.round(0.08 * MIDDLE), off = codes[at] - MIDDLE;
        // The character moves only while the wiper is on the bad place.
        assert.deepEqual(codes.map(c => Math.abs(c - MIDDLE) > edge), codes.map((c, i) => i === at), 'the character moves at another place too');
        assert(+f.rest <= edge && +s.rest <= edge && +z.sweep === step, 'the character would not stand still at rest');
        return [
            `The converter has 12 bits, so the middle is at code ${2 ** 12 / 2}. The game has a dead zone of 8%, which ends ${edge} steps from the middle.`, `Both codes are next to ${MIDDLE}, so the spring brings the stick back`, `The codes rise by ${step} each time. Only the fourth one does not fit. It should be ${w.sweep.list[at]}.`,
            `Here all pushes agree within ${NOISE} steps.`, `for example ${and(...s.rest.list)}. The codes of the slow push would still rise evenly.`, `the code jumps from ${codes[at - 1]} to ${codes[at]}. That is ${off} steps above the middle and outside the dead zone`, `would rise evenly by ${+z.sweep} and never jump by ${+f.sweep}`,
            `The jump from ${codes[at - 1]} to ${codes[at]} happens on the way through the middle.`, `All pushes agree within ${NOISE} steps, so the bad spot belongs to the track.`
        ];
    }
}];

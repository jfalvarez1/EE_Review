'use strict';
// Module 35. The time from press to light is taken from single presses that walk through three clocks, and the codes of
// the stick come from a track that is followed place by place. The keys of 35-5 are pressed in every combination, and the
// low column pulls down whatever it can reach. No formula of the pages is used here.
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

// 35-5. Four keys at places 1 to 9 of a matrix with 3 rows and 3 columns. Every set of them is held once, and every column is checked. A place is a ghost if its row goes low and nobody holds a key there.
const KEEP = { W: 1, A: 2 }, FREE = [3, 4, 5, 6, 7, 8, 9], rowAt = p => Math.floor((Math.round(p) - 1) / 3), columnAt = p => (Math.round(p) - 1) % 3, setsOf = names => names.reduce((all, n) => all.concat(all.map(s => [...s, n])), [[]]);
const ghostsOf = places => {
    const found = [];
    for (const column of [0, 1, 2]) {
        const low = new Set(['c' + column]); for (let size = 0; size !== low.size;) { size = low.size; for (const p of places) { const ends = ['r' + rowAt(p), 'c' + columnAt(p)]; if (ends.some(e => low.has(e))) ends.forEach(e => low.add(e)); } }
        for (const row of [0, 1, 2]) if (low.has('r' + row) && !places.some(p => rowAt(p) === row && columnAt(p) === column)) found.push(3 * row + column + 1);
    }
    return found;
};
// 35-6. A pointer that goes over a wide screen, one count after the other. Returns the number of counts.
const WIDE = 2560, HAND = [6, 7], FINEST = 0.001, across = step => { let n = 0; for (let x = 0; x < WIDE; x += step) n++; return n; };
/* Each ghost with all sets of three keys that make it. A larger set shows no ghost that none of its threes shows. */
const ghostMap = v => {
    const at = { ...KEEP, ...v }, out = new Map(), later = new Set();
    for (const set of setsOf(Object.keys(at))) for (const g of ghostsOf(set.map(k => at[k]))) if (set.length === 3) out.set(g, [...(out.get(g) || []), set]); else later.add(g);
    assert([...later].every(g => out.has(g) || Object.values(at).includes(g)), 'four keys show a ghost that three of them do not show');
    return out;
};

// 35-9. A copy passes through the port, the cable and the drive. Each part takes the time for one piece of the file, and the slowest one decides when the next piece can follow. Rates in MB per second.
const SLOW = 40, WRITES = 400, PIECES = 25, throughput = chain => { const ends = chain.map(() => 0); for (let i = 0; i < PIECES * 40; i++) chain.reduce((ready, rate, k) => (ends[k] = Math.max(ends[k], ready) + 1 / rate), 0); return Math.round(PIECES * 40 / ends.at(-1)); };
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
}, {
    lesson: '35-5', id: 'm35l05-four-keys', unit: '', picture: [], given: ['0', '0'], labels: ['row 1', 'row 2', 'row 3', 'column 1', 'column 2', 'column 3'],
    grid: { S: FREE, D: FREE },
    rows: v => {
        const ghosts = new Map([...ghostMap(v)].sort((a, b) => a[0] - b[0])), shared = Math.round(v.S) === Math.round(v.D) ? 1 : 0, says = [...ghosts].map(([g, sets]) => sets.length === 1 ? `With ${sets[0][0]}, ${sets[0][1]} and ${sets[0][2]} down, the chip also reads place ${g}.` : `the chip also reads place ${g}.`);
        return [
            { name: 'Places that can show a ghost', value: ghosts.size, print: String, pass: ghosts.size === 0, want: '0', says: ghosts.size ? [...ghosts.values()].every(sets => sets.length === 1) ? [says.join(' ')] : says : ['No three of the keys lie at three corners of a rectangle.'], omits: ghosts.size ? [1, 2, ...FREE].filter(p => !ghosts.has(p)).map(p => `reads place ${p}.`) : [] },
            { name: 'Places with two keys', value: shared, print: String, pass: shared === 0, want: '0', says: shared ? ['S and D cannot share a place.'] : [] }
        ];
    },
    right: [{ S: 6, D: 9 }, { S: 9, D: 6 }], model: { S: 6, D: 9 },
    traps: [[{ S: 4, D: 5 }, 'Places that can show a ghost'], [{ S: 5, D: 9 }, 'Places that can show a ghost'], [{ S: 3, D: 8 }, 'Places that can show a ghost'], [{ S: 6, D: 6 }, 'Places with two keys']],
    says: () => {
        // One key more beside W and A, then a fourth one.
        const alone = FREE.filter(p => ghostsOf([1, 2, p]).length), safe = FREE.filter(p => !alone.includes(p)), next = safe.filter(p => FREE.some(q => q !== p && ghostMap({ S: p, D: q }).size === 0)), list = a => a.slice(0, -1).join(', ');
        assert.deepEqual([safe, next], [[3, 6, 9], [6, 9]], 'the places that are left');
        assert.deepEqual([...new Set(alone.map(p => columnAt(p) + 1))], [1, 2]); assert.deepEqual([rowAt(1), rowAt(2), rowAt(3), columnAt(6), columnAt(9)], [0, 0, 0, 2, 2]);
        return [
            'has nine keys, wired as 3 rows and 3 columns without diodes.', `W is already wired at place ${KEEP.W}, and A at place ${KEEP.A}.`, `The other ${['', '', '', '', '', 'five'][9 - 4]} keys will take the places that are left`, 'W and A already share row 1.', 'A ghost needs three keys at three corners of a rectangle.',
            `W and A share row 1. A third key in column 1 or column 2 makes three corners of a rectangle, so S and D cannot go to places ${list(alone)} or ${alone.at(-1)}.`, 'Try place 3.', 'Then three keys share row 1, and the fourth key sits below one of them.',
            `Places ${next.join(' and ')} are left. There, S and D share column 3 with no other key.`, `S goes to place ${next[0]} and D to place ${next[1]}, or the other way around.`
        ];
    }
}, {
    lesson: '35-6', id: 'm35l06-large-screen', unit: '', picture: [], given: [`${HAND.join(' inches to ')} inches`, `${FINEST} inches or less`], labels: ['counts', 'per inch', 'pixels for', 'each count', `${WIDE} pixels`],
    grid: { cpi: [400, 800, 1600, 3200], px: [0.25, 0.5, 1, 2] },
    rows: v => {
        // The counts are added one by one until the pointer has crossed the screen.
        const way = across(v.px) / v.cpi, one = 1 / v.cpi, inches = x => num(x) + ' inches', fits = way >= HAND[0] && way <= HAND[1];
        return [
            { name: 'Hand movement for the whole screen', value: way, print: inches, pass: fits, want: `${HAND.join(' inches to ')} inches`, says: [`= ${num(v.cpi * v.px, 5)} pixels for one inch`, `= ${num(way)}.`, ...(fits ? [] : [way > HAND[1] ? 'The hand has to move too far.' : 'The pointer is too fast for this hand.'])] },
            { name: 'Hand movement for one count', value: one, print: inches, pass: one <= FINEST, want: `${FINEST} inches or less`, says: one <= FINEST ? [] : [`The mouse does not pick up ${FINEST} inches yet. It needs more counts per inch.`] }
        ];
    },
    right: [{ cpi: 1600, px: 0.25 }], model: { cpi: 1600, px: 0.25 },
    traps: [[{ cpi: 400, px: 1 }, 'Hand movement for one count'], [{ cpi: 1600, px: 1 }, 'Hand movement for the whole screen'], [{ cpi: 3200, px: 0.25 }, 'Hand movement for the whole screen']],
    says: () => {
        const pairs = [400, 800, 1600, 3200].flatMap(cpi => [0.25, 0.5, 1, 2].map(px => [cpi, px])).filter(([cpi, px]) => across(px) / cpi >= HAND[0] && across(px) / cpi <= HAND[1]), one = pairs.map(([cpi]) => 1 / cpi);
        assert.deepEqual(one.map(x => x <= FINEST), [false, false, true], 'more than one pair works');
        return [
            `A screen is ${WIDE} pixels wide. The pointer should cross it while the hand moves between ${HAND.join(' and ')} inches.`, `also pick up a hand movement of ${FINEST} inches`, `${WIDE} ÷ ${HAND[1]} = ${num(WIDE / HAND[1])} and ${WIDE} ÷ ${HAND[0]} = ${num(WIDE / HAND[0])}.`,
            `${pairs.slice(0, -1).map(p => p.join(' × ')).join(', ')} and ${pairs.at(-1).join(' × ')} all give ${pairs[0][0] * pairs[0][1]} pixels for one inch, and the hand moves ${WIDE} ÷ ${pairs[0][0] * pairs[0][1]} = ${num(across(1) / 400)} inches.`,
            `One count stands for ${pairs.map(([cpi], i) => `1 ÷ ${cpi} = ${num(one[i])} inches`).join(', ').replace(/, (?=[^,]*$)/, ' or ')}.`, `The pointer needs ${across(0.25) / WIDE} counts for 1 pixel`,
            `Take ${num((HAND[0] + HAND[1]) / 2)} inches for the hand. The pointer then has to go ${WIDE} ÷ ${num((HAND[0] + HAND[1]) / 2)} = ${num(WIDE / (HAND[0] + HAND[1]) * 2)} pixels for one inch.`, `One count stands for 1 inch ÷ counts per inch. Which settings bring that to ${FINEST} inches or less?`,
            `The product of the two settings has to be between ${num(WIDE / HAND[1])} and ${num(WIDE / HAND[0])}.`, `Only the last one is below ${FINEST} inches.`, `${pairs.at(-1)[0]} counts per inch and ${pairs.at(-1)[1]} pixels for each count.`
        ];
    }
}, {
    lesson: '35-9', id: 'm35l09-new-cable', parts: [], picture: [],
    fault: { cable: SLOW, port: SLOW }, right: 'two', wrong: { cable: { cable: SLOW }, port: { port: SLOW }, drive: { drive: SLOW } },
    worded: { cable: 'Only the cable is slow. It has no fast pairs.', port: 'Only the port is slow. It goes no faster than 480 Mbit/s.', drive: 'Only the drive is slow. It writes no faster than this.', two: 'The cable and the port are both slow. Neither goes faster than 480 Mbit/s.' },
    probes: (spec, s) => {
        assert.deepEqual(Array.from(spec.blocks, b => b.label), ['Computer', 'Drive'], 'the boxes of the picture');
        const own = { port: s.port || 1212, cable: s.cable || 1212, drive: s.drive || WRITES }, copy = fresh => { const now = { ...own, ...fresh }; return throughput([now.port, now.cable, now.drive]); };
        return { turned: copy({}), cable: copy({ cable: 1212 }), port: copy({ port: 1212 }), both: copy({ cable: 1212, port: 1212 }) };
    },
    print: (id, x) => `${num(x)} MB per second`,
    says: ({ faulty: f, working: w, others: { drive: [d] } }) => {
        assert.deepEqual([f.turned, f.cable, f.port, f.both, w.turned, d.both], [SLOW, SLOW, SLOW, WRITES, WRITES, SLOW], 'the copies');
        // D+ and D− can carry this copy, so a port or a cable without the fast pairs explains it.
        assert(SLOW * 1e6 < 13 * 512 * 8000 && WRITES * 1e6 > 13 * 512 * 8000, 'the slow copy does not fit on D+ and D−');
        return [
            `is rated to write ${w.turned} MB per second. With an old cable, it writes only ${f.turned} MB per second.`, 'with a new cable for 10 Gbit/s', `Then the new cable would bring the copy to ${w.turned} MB per second at the first computer.`, `would reach ${w.turned} MB per second with the old cable too.`,
            `could bring the copy above ${d.both} MB per second.`, `The copy reaches ${f.both} MB per second only when both are replaced.`, `the drive reaches ${f.both} MB per second. So the drive is fine, and the other two are slow.`
        ];
    }
}];

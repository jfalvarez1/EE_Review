#!/usr/bin/env node
'use strict';
/**
 * THE MULTIMETER OF LESSON 33-9
 *
 * node tools/test-meter-panel.js             every state of the meter, every control, the drawing
 * node tools/test-meter-panel.js --browser   the figure on the page at three widths: sizes, taps, keyboard, the three tasks
 *
 * The panel solves the drawn circuit with LiveCircuit. This test does not. It has
 * the voltages, currents and resistances between the points 1, 2 and 3 as short
 * formulas, worked out by hand, and says for every state what the display and the
 * words have to be. The limits, the resistances of the meter and the start on AC
 * are from the users manual of the 87V MAX: table 2, the input characteristics
 * and the tables for AC and DC current. Page 8 warns that the fuse can blow with
 * the switch on volts or ohms. That it can blow on OFF and µA too stands in the
 * service manual of the 87V of July 2004, pages 12 and 13. Page 22 there says that
 * LEAd stays away when the fuse of that socket has blown. The bar below the digits is
 * from pages 7, 27 and 38 of the users manual: 33 segments, relative to the end of the
 * range, with the scale in quarters. It does not say how the meter rounds the last one.
 *
 * The most important check is follow(). A reader begins in any state of the meter
 * and does what the words say. No sentence may blow the fuse, make a short circuit
 * or ask for a step that is done already. And the words have to lead to a finished
 * task, not around in a circle.
 */
const assert = require('assert/strict'), fs = require('fs'), path = require('path'), vm = require('vm');
const ROOT = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const SOURCE = read('assets/meter-panel.js'), PARTS = ['component-models.js', 'grid-art.js', 'live-circuit.js'].map(f => read('assets/' + f));

/** Load the meter, with one planted mistake if a pair of texts is given. */
function load(from, to) {
    let code = SOURCE;
    if (from !== undefined) {
        assert.equal(code.split(from).length, 2, 'the planted mistake does not fit: ' + from);
        code = code.replace(from, () => to);
    }
    const window = {}, context = vm.createContext({ window, console });
    [...PARTS, code].forEach(c => vm.runInContext(c, context));
    const { solve } = window.LiveCircuit;                       // the same circuit is solved only once
    window.LiveCircuit = { ...window.LiveCircuit, solve: d => { const k = JSON.stringify([d.parts, d.wires, d.opens]); if (!solved.has(k)) { try { solved.set(k, { is: solve(d) }); } catch (error) { solved.set(k, { error }); } } const { is, error } = solved.get(k); if (error) throw error; return is; } };
    return window.MeterPanel;
}
const solved = new Map();

// ---------- What the manual says ----------
const DIAL = ['off', 'vac', 'vdc', 'mv', 'ohm', 'diode', 'ma', 'ua'];           // clockwise from the lower left
const KEYS = [['yellow', 'minmax', 'range', 'hold'], ['light', 'beep', 'rel', 'hz']];
const PRINTED = ['OFF', 'mV', 'Ω', 'mA', 'A', 'µA', 'MIN', 'MAX', 'RANGE', 'Auto', 'HOLD', 'REL Δ', 'Hz %', 'V Ω', 'mA µA', 'COM', 'FUSED', '10 A', '400 mA'];
const BURDEN = { ma: 1.8, ua: 100 }, SOCKET_A = 0.03, VOLTS = 10e6, FUSE = 0.44, INSIDE_BATTERY = 1.812;
const SAID = { vac: 'AC volts', vdc: 'DC volts', mv: 'DC millivolts', ohm: 'Ohms', diode: 'Diode test', ma: 'Milliamperes and amperes', ua: 'Microamperes' };
/** The probes are on the two ends of the battery: points 1 and 3, or 2 and 3 while the loop is closed. */
const acrossBattery = s => s.battery && s.at.red > 0 && s.at.black > 0 && s.at.red !== s.at.black && (s.at.red === 3 || s.at.black === 3) && (s.at.red + s.at.black === 4 || !s.open);

/** The current through a meter of r ohms between red and black, the voltage it sees, and the resistance without the battery. */
function between(s, r) {
    const pair = [s.at.red, s.at.black].sort().join(''), sign = { 13: 1, 12: 1, 23: 1 }[pair] * (s.at.red < s.at.black ? 1 : -1), b = s.battery ? 9 : 0;
    // Points 1 and 3 are the battery. 1 and 2 are one node, or the two sides of the gap. 2 and 3 are R1, and with a closed loop the battery too.
    const series = { 13: 0, 12: s.open ? 1000 : Infinity, 23: s.open ? Infinity : 0 }[pair];
    const amps = sign * b / (series + r) || 0, dead = { 13: s.open ? Infinity : 1000, 12: s.open ? Infinity : 0, 23: 1000 }[pair];
    return { amps, volts: amps * r, dead };
}
const text = (x, n) => x.toFixed(n).replace('-', '−');
/** The tasks that are done, in every combination: voltage, current, resistance. */
const ALL_DONE = [...Array(8).keys()].map(n => [n & 1, n & 2, n & 4].map(Boolean)), NONE_DONE = ALL_DONE[0], TWO_DONE = ALL_DONE[3];

/** The code of the words and the display that one state must have. */
function expected(s) {
    const { sw, red } = s, both = s.at.red && s.at.black, same = both && s.at.red === s.at.black, current = sw === 'ma' || sw === 'ua';
    const misfit = red === 'A' && sw !== 'ma' || red === 'mA' && !current, wait = !both && (s.at.red || s.at.black ? 'second' : 'place');
    const r = red === 'A' ? SOCKET_A : red === 'mA' ? BURDEN[sw] : VOLTS, found = both && !same && r ? between(s, r) : { amps: 0, volts: 0, dead: 0 };
    const onward = own => s.done[own] && !s.done.every(Boolean), inGap = both && s.open && s.at.red + s.at.black === 3;      // the task of this setting is done, and another one waits
    if (red === 'A' && acrossBattery(s)) return ['hot', sw === 'off' ? '' : misfit ? 'LEAd' : ''];
    if (red === 'mA' && !s.blown && acrossBattery(s)) return [current ? 'blow' : 'blowplug', ''];      // the switch does not matter
    if (sw === 'off') return ['off', ''];
    if (misfit && red === 'mA' && s.blown) return ['nowarn', { vac: '0.000 V', vdc: '0.000 V', mv: '0.0 mV', ohm: 'OL MΩ', diode: 'OL V' }[sw]];
    if (misfit) return [s.at.red || s.at.black ? 'lead' : 'leadoff', 'LEAd'];
    if (current) {
        const zero = red === 'A' ? '0.000 A' : sw === 'ua' ? '0.0 µA' : '0.00 mA';
        if (onward(1) && !s.battery && both) return ['ready', zero];
        if (onward(1) && red === 'V') return ['turn', zero];
        if (!s.dc && (wait || red === 'V')) return ['acfirst', zero];
        if (red === 'V') return [s.at.red || s.at.black ? 'socket' : 'socketoff', zero];      // until the plug has moved
        if (wait) return [wait === 'second' && [s.at.red, s.at.black].includes(3) ? 'third' : wait, zero];
        if (red === 'mA' && s.blown) return ['blown', zero];
        if (!s.battery) return [inGap ? 'empty' : 'none', zero];
        if (same) return ['point', zero];
        if (!s.open && s.at.red + s.at.black === 3) return ['wire', zero];
        if (!found.amps) return ['aside', zero];
        if (!s.dc) return ['acamps', zero];
        if (sw === 'ua') return ['micro', 'OL µA'];      // 6000 µA is the end
        if (red === 'A') return [found.amps < 0 ? 'ampsminus' : 'coarse', text(found.amps, 3) + ' A'];
        return [found.amps < 0 ? 'ampsminus' : 'amps', text(found.amps * 1000, 2) + ' mA'];
    }
    if (sw === 'ohm' || sw === 'diode') {
        if (wait) return [wait, sw === 'diode' ? 'OL V' : 'OL MΩ'];
        if (sw === 'diode') return ['diode', ''];
        if (Math.abs(found.volts) > 0) return ['alive', ''];
        if (found.dead === Infinity) return ['nopath', 'OL MΩ'];
        return found.dead ? [s.battery ? 'apart' : 'ohms', '1.000 kΩ'] : ['zero', '0.0 Ω'];
    }
    const v = sw === 'vac' ? 0 : found.volts, shown = sw === 'mv' ? (Math.abs(v) > 0.6 ? 'OL mV' : text(v * 1000, 1) + ' mV') : text(v, Math.abs(v) < 6 ? 3 : 2) + ' V';
    if (wait) return [!onward(0) ? wait : wait === 'place' ? 'next' : 'either', shown];
    if (sw === 'mv' && Math.abs(v) > 0.6) return ['mv', shown];
    if (!s.battery) return [onward(0) ? 'ready' : 'empty', shown];
    if (sw === 'vac') return ['ac', shown];
    if (!v) return [same || found.dead === 0 ? 'same' : 'dead', shown];
    return [inGap ? 'gap' : v < 0 ? 'minus' : 'battery', shown];
}

/** Every state of the meter, each one as a new object. */
function* states(P, dial = DIAL) {
    for (const sw of dial) for (const dc of [false, true]) for (const red of ['V', 'mA', 'A']) for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) for (const open of [false, true]) for (const battery of [true, false]) for (const blown of [false, true])
        if (!dc || sw === 'ma' || sw === 'ua') yield { ...P.fresh(), sw, dc, red, at: { red: a, black: b }, open, battery, blown };      // only these two settings switch to DC
}
function everyState(P, vectors = [NONE_DONE, TWO_DONE]) {
    const seen = {};
    let count = 0;
    for (const done of vectors) for (const s of states(P)) {
        s.done = done;
        const { sw, dc, red, open, battery, blown, at: { red: a, black: b } } = s, r = P.read(s), [code, shown] = expected(s);
        const where = JSON.stringify(s) + ': ', display = `${r.number} ${r.unit}`.trim();
        assert.equal(r.code, code, where + `says "${r.words}"`);
        if (!/^blow/.test(code) || code === 'blown') assert.equal(['hot'].includes(code) && display !== 'LEAd' ? '' : display, shown, where + 'the display');
        assert.equal(r.kind || '', sw === 'vac' ? 'AC' : sw === 'vdc' || sw === 'mv' ? 'DC' : sw === 'ma' || sw === 'ua' ? (dc ? 'DC' : 'AC') : '', where + 'AC or DC');
        assert(!/[{}]|undefined|NaN/.test(r.words + display), where + r.words);
        if (/^(second|place)$/.test(code)) assert(r.words.includes(`the ${s.next} probe`), where + 'the words do not name the probe that moves next');
        const flow = red !== 'V' && a && b && a !== b && !(red === 'mA' && (blown || !BURDEN[sw])) ? between(s, red === 'A' ? SOCKET_A : BURDEN[sw]).amps : 0;
        if (/^blow(plug)?$/.test(code)) assert(Math.abs(r.flow) > FUSE, where + 'the fuse blows without a current');
        else assert(Math.abs((r.flow || 0) - flow) < 1e-9 + 1e-6 * Math.abs(flow), where + `the current through the meter is ${r.flow} and should be ${flow}`);
        // Between the two sides of the gap a current flows into mA µA too, and the manual does not say how much.
        assert.equal(Boolean(r.unknown), red === 'mA' && !blown && !BURDEN[sw] && battery && open && a + b === 3 && a > 0 && b > 0, where + 'a current without a number');
        // A tap on a setting says its name first. A warning about heat comes without it, and "This setting tests diodes" is a name. After a tap the setting is never on DC, and the fuse never blows.
        const turned = !dc && !/^blow(plug)?$/.test(code), named = P.words({ ...s, turned }, r);
        assert.equal(named, (turned && SAID[sw] && !/hot|diode/.test(code) ? SAID[sw] + '. ' : '') + r.words, where + 'the name of the setting');
        assert(named.length <= 140, where + `${named.length} characters, and a phone has room for 140: ${named}`);
        seen[code] = (seen[code] || 0) + 1;
        count++;
    }
    assert.deepEqual(Object.keys(P.TEXT).filter(k => !seen[k]), [], 'these words never appear');
    // The words that hold a number or a limit.
    const has = (code, ...parts) => parts.forEach(p => assert(P.TEXT[code].includes(p), `"${P.TEXT[code]}" lacks ${p}`));
    has('mv', '600 mV'); has('micro', '6,000 µA', '6 mA'); has('amps', '1.8 Ω', 'less than 9 mA'); has('coarse', '9 mA'); has('hot', '10 A', '11 A');
    // With the resistance inside a real battery the fuse still blows, also when two diodes behind it hold 2.1 V. The one for 11 A may not.
    assert((9 - 2.1) / (BURDEN.ma + INSIDE_BATTERY) > 4 * FUSE && 9 / (SOCKET_A + INSIDE_BATTERY) < 11, 'the fuses');
    assert.equal(P.LONGEST, 140); assert.equal(P.FUSE, FUSE, 'the fuse of the manual');
    for (const [k, t] of Object.entries({ ...P.TEXT, ...P.SAYS })) assert(t.length <= 140, `${k} has ${t.length} characters, and a phone has room for 140`);
    return count / vectors.length;
}

// ---------- What happens to a reader who does what the words say ----------
/* What each piece of advice makes a reader do, as lists of taps. A piece with more than one list can be done in more than one way,
   and every way has to be right. Where the words leave a choice (OPEN), the reader picks with the task in mind. */
const pick = probe => s => s.next === probe ? [] : ['pick-' + probe];
const put = (probe, n) => s => s.at[probe] === n ? [] : [...pick(probe)(s), 'point-' + n], off = probe => s => s.at[probe] ? [...pick(probe)(s), 'point-' + s.at[probe]] : [];
const pair = (m, n) => [[put('red', m), put('black', n)], [put('black', n), put('red', m)], [put('red', n), put('black', m)], [put('black', m), put('red', n)]];
const swap = [s => { const { red, black } = s.at; return ['pick-red', 'point-' + black, 'pick-black', 'point-' + red]; }, s => { const { red, black } = s.at; return ['pick-black', 'point-' + red, 'pick-red', 'point-' + black]; }];
const to = (id, when) => s => when(s) ? [id] : [], turnTo = k => to('sw-' + k, s => s.sw !== k), plugTo = k => to('plug-' + k, s => s.red !== k);
/* A probe that is off goes on a point. The lesson says which two points fit the setting. */
const RIGHT = { vac: [1, 3], vdc: [1, 3], mv: [1, 3], ohm: [2, 3], diode: [2, 3], ma: [1, 2], ua: [1, 2] };
const PLACE = [1, 2, 3].flatMap(n => [['red', 'black'], ['black', 'red']].map(([probe, other]) => [s => s.at[probe] || s.at[other] === n || !(RIGHT[s.sw] || []).includes(n) ? [] : put(probe, n)(s)]));
const ADVICE = [
    ['probes off', /[Tt]ake (?:the|both) probes off/, [[off('red'), off('black')], [off('black'), off('red')]]],
    ['a probe off', /[Tt]ake a probe off/, [[off('red')], [off('black')]]],
    ['plug or switch', /move the plug or turn the switch|turn the switch or move the plug/i, [...['A', 'mA', 'V'].map(k => [plugTo(k)]), ...DIAL.map(k => [turnTo(k)])]],
    ['plug to mA µA', /[Mm]ove (?:it|the plug|the red plug) to mA µA|[Uu]se the mA µA socket/, [[plugTo('mA')]]],
    ['plug to V', /[Mm]ove (?:it|the plug|the red plug) to V Ω/, [[plugTo('V')]]],
    ['switch to V', /[Tt]urn to V with the straight line|[Tt]urn the switch to DC volts/, [[turnTo('vdc')]]],
    ['switch to mA', /[Tt]urn the switch to mA A/, [[turnTo('ma')]]],
    ['switch to Ω', /[Tt]urn the switch to Ω/, [[turnTo('ohm')]]],
    ['any setting', /[Tt]urn the switch to what you want/, DIAL.slice(1).map(k => [turnTo(k)])],
    ['yellow', /[Pp]ress the yellow button/, [[() => ['yellow']]]],
    ['fuse', /[Pp]ut in a new (?:fuse|one)/, [[to('fuse', s => s.blown)]]],
    ['open', /[Oo]pen the loop/, [[to('loop', s => !s.open)]]],
    ['battery in', /[Pp]ut (?:it|the battery) back in/, [[to('battery', s => !s.battery)]]],
    ['battery out', /[Tt]ake the battery out/, [[to('battery', s => s.battery)]]],
    ['swap', /[Ss]wap the probes/, swap.map(f => [f])],
    ['gap', /put one (?:probe )?on each side of the gap|measure in the gap/i, pair(1, 2).map(way => [to('loop', s => !s.open), ...way])],
    ['R1', /[Pp]ut them on the two ends of R1|The ends of R1 are points 2 and 3/, pair(2, 3)],
    ['points 1 and 3', /use points 1 and 3/, pair(1, 3)],
    ['probe off point 3', /Take the probe off point 3/, [[s => (s.at.red === 3 ? off('red') : off('black'))(s)]]],
    ['a point', /Tap point 1, 2 or 3|tap the point for/, PLACE]
];
/* One sentence that offers two ways out. */
const EITHER = [['a point, or switch to mA', 'mA A', 'ma'], ['a point, or switch to Ω', 'Ω', 'ohm']].map(([name, sign, k]) => [name, new RegExp('Tap the point for the \\w+ probe\\. Or take the probes off, and turn the switch to ' + sign), [...PLACE, ...['red', 'black'].map(p => [off(p), off(p === 'red' ? 'black' : 'red'), turnTo(k)])]]);
const OPEN = ['plug or switch', 'any setting', 'a point', ...EITHER.map(([name]) => name)], ORDERS = { 'plug or switch': 2, [EITHER[0][0]]: 3, [EITHER[1][0]]: 3 };
/** The advice in a sentence, in the order in which it stands there. */
const known = new Map();
function heard(words) {
    const two = EITHER.filter(([, sign]) => sign.test(words));
    if (!known.has(words)) known.set(words, (two.length ? two : ADVICE).map(([name, sign, ways]) => ({ name, ways, at: words.search(sign) })).filter(a => a.at >= 0).sort((a, b) => a.at - b.at));
    return known.get(words);
}
const HEARD = {
    off: 'any setting', place: 'a point', second: 'a point', next: 'switch to Ω', either: 'a point, or switch to Ω', battery: 'probes off', minus: 'probes off', same: '', gap: 'points 1 and 3', dead: '', empty: 'battery in', ready: 'switch to Ω', ac: 'switch to V', mv: 'switch to V',
    lead: 'probes off, plug or switch', leadoff: 'plug or switch', nowarn: 'fuse, plug to V', socket: 'probes off, plug to mA µA', socketoff: 'plug to mA µA', third: 'probe off point 3', turn: 'switch to Ω', acfirst: 'yellow', acamps: 'yellow', amps: '', ampsminus: 'swap',
    coarse: 'plug to mA µA', micro: 'switch to mA', point: '', wire: 'open', aside: 'probes off, gap', none: 'gap, battery in', blow: 'fuse, gap', blowplug: 'fuse, plug to V', blown: 'fuse', hot: 'a probe off', ohms: '', apart: 'battery out',
    nopath: 'R1', zero: 'R1', alive: 'battery out', diode: 'switch to Ω'
};
const NOTES = { open: '', opened: 'probes off', fuse: '', fusegap: 'gap', fuseplug: 'plug to V' };
const ORDER = /(?:^|[.,] |[Tt]hen |and |or )(Take|take|Put|put|Move|move|Turn|turn|Press|press|Open|open|Close|close|Swap|swap|Use|use|Tap|tap)\b/g;
const REAL = /On a real meter[^.]*\.|Pull out both leads[^.]*\.|Use only the fuse[^.]*\./g;      // for the real meter, not for the drawing

/* Where the words name a step, the reader does it. One reader does the whole sentence. The other one reads again as soon as the words
   change. Both have to arrive. Where the words leave a choice, such as the point for a probe, the reader takes one that fits the setting,
   and one of the choices has to lead on. Where they name no step, the reader looks at the task and taps a point, a probe or the switch. The words have to
   name everything else, such as the plug, the loop, the battery, the fuse and the yellow button.
   So every state gets a number: after how many sentences at most a new task is done. A state in a circle never gets one.
   The longest way has 16. It begins with a blown fuse, both probes on one point, a wrong setting and only the current left to measure. */
const MOST = 16;
function follow(P, { dial = DIAL, vectors = ALL_DONE.slice(0, 7) } = {}) {
    let walks = 0, most = 0;
    for (const done of vectors) {
        const nodes = new Map(), list = [], DONE = { rank: 0 };
        const copy = s => ({ ...s, at: { ...s.at }, done: [...s.done], turned: false }), sentence = s => s.note || P.read(s).code, finished = s => s.done.some((d, i) => d && !done[i]);
        const node = s => {
            if (finished(s)) return DONE;
            const key = [s.sw, s.dc, s.red, s.at.red, s.at.black, s.next, s.open, s.battery, s.blown, s.note].join('|');
            if (!nodes.has(key)) { nodes.set(key, { s, rank: Infinity }); list.push(nodes.get(key)); }
            return nodes.get(key);
        };
        /* Do the parts of one way from state s. Alert: stop when the words change. */
        const walk = (s, way, { words, alert, own }) => {
            const t = copy(s), first = sentence(s), taps = [], hot = P.read(s).code === 'hot', where = () => `${JSON.stringify(s)}: "${words}" and then ${taps.join(', ')}`;
            let stopped = false;
            walks++;
            for (const part of way) {
                for (const id of part(t)) {
                    const whole = !t.blown;
                    P.press(id, t); taps.push(id);
                    if (!own) { assert(!(whole && t.blown), 'the advice blows the fuse. ' + where()); assert(P.read(t).code !== 'hot' || hot, 'the advice makes a short circuit. ' + where()); }
                    if (finished(t) || alert && sentence(t) !== first) { stopped = true; break; }
                }
                if (stopped) break;
            }
            return { t, taps, stopped };
        };
        const FREE = [...[1, 2, 3].map(n => [() => ['point-' + n]]), ...['red', 'black'].map(p => [pick(p)]), ...DIAL.map(k => [turnTo(k)])];
        const choose = (s, step, words) => (step ? step.ways : FREE).map(way => walk(s, way, { words, own: !step || step.name.startsWith('a point') })).filter(w => w.taps.length).map(w => node(w.t));
        /* A list of lists: something in every one of them has to lead to a new task. */
        const ways = s => {
            const r = P.read(s), words = s.note || r.words, steps = heard(words), plain = words.replace(REAL, '');
            assert((plain.match(ORDER) || []).length <= steps.reduce((n, step) => n + (ORDERS[step.name] || 1), 0), `advice that this test cannot follow: "${words}"`);
            const last = steps.find(a => OPEN.includes(a.name)), named = steps.filter(a => a !== last), out = [];
            if (!named.length) return [choose(s, last, words)];
            let plans = [[]];
            for (const step of named) plans = plans.flatMap(p => step.ways.map(way => [...p, way]));
            for (const plan of plans) {
                // Every step that the words name is still to be done.
                let t = s;
                plan.forEach((way, i) => { const w = walk(t, way, { words }); assert(w.taps.length || w.stopped, `the words ask for a step that is done already: ${named[i].name}. ${JSON.stringify(s)}: "${words}"`); t = w.t; });
                for (const alert of [false, true]) {
                    const w = walk(s, plan.flat(), { words, alert });
                    if (r.code === 'hot') assert.notEqual(P.read(w.t).code, 'hot', 'the battery stays hot');
                    out.push(last && !w.stopped ? choose(w.t, last, words) : [node(w.t)]);
                }
                // After a blown fuse on volts or ohms, the reader measures at the same points again.
                if (words === P.TEXT.blowplug) assert(!walk(s, [...plan.flat(), put('red', s.at.red), put('black', s.at.black)], { words, own: true }).t.blown, `the next fuse blows as well. ${JSON.stringify(s)}: "${words}"`);
            }
            return out;
        };
        for (const s of states(P, dial)) for (const next of ['red', 'black']) { const t = copy({ ...s, next, done: [...done] }); if (!/^blow(plug)?$/.test(P.read(t).code)) node(t); }      // the panel goes on from there at once
        for (let i = 0; i < list.length; i++) list[i].ways = ways(list[i].s);
        for (let rank = 1, now = list; now.length; rank++) {
            now = list.filter(n => n.rank === Infinity && n.ways.every(some => some.some(m => m.rank < rank)));
            now.forEach(n => { n.rank = rank; });
            if (now.length) most = Math.max(most, rank);
        }
        const lost = list.filter(n => n.rank === Infinity);
        if (lost.length) assert.fail(`the words lead around in a circle, from ${lost.length} of ${list.length} states with done = ${done}. For example ${JSON.stringify(lost[0].s)}: "${lost[0].s.note || P.read(lost[0].s).words}"`);
    }
    for (const [table, texts] of [[HEARD, P.TEXT], [NOTES, P.SAYS]]) for (const [code, names] of Object.entries(table)) assert.equal(heard(texts[code].replace('{sign}', 'Ω').replace('{next}', 'black')).map(a => a.name).join(', '), names, `the advice in "${texts[code]}"`);
    assert.deepEqual(Object.keys(HEARD).sort(), Object.keys(P.TEXT).sort(), 'a text without its advice');
    assert(most <= MOST, `up to ${most} sentences to a finished task`);
    return { walks, most };
}

// ---------- The controls ----------
const run = (P, ...ids) => { const s = P.fresh(); ids.forEach(id => P.press(id, s)); return s; };
function controls(P) {
    const ids = [...DIAL.map(k => 'sw-' + k), 'plug-A', 'plug-mA', 'plug-V', 'com', ...KEYS.flat(), 'point-1', 'point-2', 'point-3', 'pick-red', 'pick-black', 'loop', 'battery', 'fuse'];
    const svg = P.picture(P.fresh()).svg, drawn = [...svg.matchAll(/data-id="([^"]+)"/g)].map(m => m[1]);
    assert.deepEqual(drawn.slice().sort(), ids.slice(0, 23).sort(), 'the controls in the picture');
    for (const id of ids) {
        const s = run(P, id === 'sw-off' ? 'sw-vdc' : 'sw-off', id === 'plug-V' ? 'plug-A' : 'plug-V', id === 'pick-red' ? 'pick-black' : 'pick-red'), before = JSON.stringify(s);
        P.press(id, s);
        assert.notEqual(JSON.stringify(s), before, `${id} does nothing`);
    }
    for (const id of [...KEYS.flat(), 'com']) assert(run(P, id).note.length > 30, `${id} does not say what it does`);
    assert.throws(() => run(P, 'nothing'), /no control/);
    // Turning the switch to a current starts on AC, as the manual says. The yellow button changes it.
    for (const sw of ['sw-ma', 'sw-ua']) {
        assert.equal(P.read(run(P, sw)).kind, 'AC'); assert.equal(P.read(run(P, sw, 'yellow')).kind, 'DC'); assert.equal(P.read(run(P, sw, 'yellow', 'yellow')).kind, 'AC'); assert.equal(P.read(run(P, sw, 'yellow', 'sw-vdc', sw)).kind, 'AC');
        assert.match(P.read(run(P, sw)).words, /yellow button/, 'the reader does not learn about the yellow button');
    }
    for (const [sw, word] of [['vac', /filter/], ['mv', /temperature/], ['ohm', /capacitance/], ['vdc', /does nothing/], ['diode', /does nothing/], ['off', /is off/]]) assert.match(run(P, 'sw-' + sw, 'yellow').note, word);
    assert(/Hz .*one second.*%/.test(P.SAYS.hz), 'the button Hz % does not explain both signs');
    // A tap on a setting says its name, and the next tap on something else does not repeat it.
    assert.match(P.picture(run(P, 'sw-ua')).words, /^Microamperes\. /); assert.doesNotMatch(P.picture(run(P, 'sw-ua', 'yellow')).words, /Microamperes/); assert.match(P.picture(run(P, 'sw-off')).words, /^The meter is off/);
    // Opening the loop says what happens, but only where that is true and the reading does not say it.
    const says = (...ids) => P.picture(run(P, ...ids)).words;
    for (const way of [['loop'], ['point-1', 'loop'], ['point-1', 'point-3', 'loop'], ['sw-ma', 'loop']]) assert.match(says(...way), /open between 1 and 2, so no current flows/, way.join(' '));
    assert.match(says('point-1', 'point-3', 'loop'), /Take both probes off before you move the plug/, 'the loop is open, and the probes stay on the battery');
    for (const way of [['sw-ohm', 'point-1', 'point-3', 'loop'], ['plug-mA', 'loop'], ['sw-ma', 'yellow', 'loop'], ['sw-mv', 'point-1', 'point-3', 'loop']]) assert.equal(run(P, ...way).note, '', 'the loop takes the place of words that the reader needs: ' + way.join(' '));
    for (const way of [['loop', 'loop'], ['battery', 'loop'], ['point-1', 'point-2', 'loop'], ['sw-ma', 'yellow', 'plug-mA', 'point-1', 'point-2', 'loop'], ['plug-mA', 'point-1', 'point-2', 'loop'], ['plug-A', 'point-1', 'point-3', 'loop']]) assert.doesNotMatch(says(...way), /so no current flows/, way.join(' '));
    // A probe moves to the point that is tapped. A tap on its own point takes it off.
    let s = run(P, 'point-1'); assert.deepEqual([s.at.red, s.at.black, s.next], [1, 0, 'black']);
    P.press('point-3', s); assert.deepEqual([s.at.red, s.at.black, s.next], [1, 3, 'black']);
    P.press('point-2', s); assert.deepEqual([s.at.red, s.at.black], [1, 2]);
    P.press('point-2', s); assert.deepEqual([s.at.red, s.at.black, s.next], [1, 0, 'black']);
    // The fuse blows at every position of the switch and with both kinds of current, stays blown and needs a new one.
    for (const way of [...DIAL.map(k => ['sw-' + k, 'point-1', 'point-3', 'plug-mA']), ...DIAL.map(k => ['sw-' + k, 'plug-mA', 'point-3', 'point-2']), ['sw-ma', 'yellow', 'plug-mA', 'point-3', 'point-2']]) {
        s = run(P, ...way); assert(s.blown && /blown/.test(P.picture(s).words), way.join(' ') + ' leaves the fuse whole');
        P.press('loop', s); P.press('point-1', s); assert(s.blown && Math.abs(P.read(s).flow || 0) === 0, 'a blown fuse carries a current');
        const current = /ma|ua/.test(s.sw), next = current ? /measure in the gap/ : /move the plug to V Ω/;
        assert.match(P.picture(run(P, ...way)).words, next, 'after the fuse has blown');
        assert.doesNotMatch(P.picture(run(P, ...way)).svg, /LEAd/, 'LEAd without a good fuse');
        P.press('fuse', s); assert.deepEqual([s.blown, s.at.red, s.at.black], [false, 0, 0], 'a new fuse goes in with the probes off');
        assert.match(s.note, next, 'the words forget the next step with the new fuse');
    }
    for (const sw of DIAL) for (const way of [['loop', 'point-1', 'point-2'], ['battery', 'point-1', 'point-3'], ['loop', 'point-2', 'point-3']]) assert(!run(P, 'sw-' + sw, 'plug-mA', ...way).blown, `the fuse blows on ${sw} after ${way.join(' ')}`);
}

function tasks(P) {
    const count = s => s.done.filter(Boolean).length, line = done => P.task({ done });
    for (let k = 0; k < 8; k++) { const done = [k & 1, k & 2, k & 4].map(Boolean); assert(!/\d/.test(line(done).replace(/^\d of 3/, '').replace('R1', '')), 'a task tells its result: ' + line(done)); }
    assert.match(line([false, false, false]), /^1 of 3\. Tap two points/); assert.match(line([true, true, true]), /only in this drawing/);
    // The line says that the last one was right, before it names the next one.
    assert.equal(line([true, false, false]), '1 of 3 done. Next, measure the current in the loop.'); assert.equal(line([true, true, false]), '2 of 3 done. Next, measure the resistance of R1.'); assert.equal(line([false, true, false]), '1 of 3 done. Next, measure the battery voltage.');
    const s = P.fresh(), step = (task, ...ids) => ids.forEach((id, i) => { P.press(id, s); assert.equal(count(s), i === ids.length - 1 ? task : task - 1, `${count(s)} done after ${id}`); });
    step(1, 'point-1', 'sw-mv', 'point-3', 'sw-vac', 'sw-vdc');
    // The same two points for the current: AC, the socket, the fuse. Then the gap, still on AC, and at last DC.
    step(2, 'sw-ma', 'plug-mA', 'fuse', 'point-1', 'point-2', 'loop', 'yellow');
    step(3, 'sw-ohm', 'plug-V', 'battery', 'loop', 'pick-black', 'point-3');
    assert.equal(run(P, 'loop', 'sw-ma', 'yellow', 'plug-mA', 'point-1', 'point-2').done.join(' '), 'false true false', 'a right current before its turn does not count');
    assert.equal(P.fresh().done.join(' '), 'false false false', 'two meters share their tasks');
    for (const wrong of [['loop', 'point-1', 'point-2'], ['loop', 'point-2', 'point-1'], ['sw-ma', 'plug-mA', 'loop', 'point-1', 'point-2']]) assert.equal(run(P, ...wrong).done[0], false, 'the voltage of the battery is not measured by ' + wrong.join(' '));
    for (const way of [['point-3', 'point-1'], ['point-2', 'point-3']]) assert.equal(run(P, ...way).done[0], true, way.join(' ') + ' measures the battery too');
}

// ---------- The drawing ----------
function drawing(P) {
    const shot = (...ids) => P.picture(run(P, ...ids)), start = shot().svg;
    const hits = [...start.matchAll(/data-id="([^"]+)"[\s\S]*?<rect x="([-\d.]+)" y="([-\d.]+)" width="([\d.]+)" height="([\d.]+)"[^>]*data-mark="hit"/g)].map(m => ({ id: m[1], x: +m[2], y: +m[3], w: +m[4], h: +m[5] }));
    assert.equal(hits.length, 23, 'not every control has its area');
    const at = Object.fromEntries(hits.map(h => [h.id, [h.x + h.w / 2, h.y + h.h / 2]]));
    for (const [i, a] of hits.entries()) {
        assert(a.w >= 36 && a.h >= 26, `${a.id} is only ${a.w} by ${a.h}`);
        for (const b of hits.slice(i + 1)) assert(Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) <= 1.01 || Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) <= 1.01, `${a.id} and ${b.id} overlap`);
    }
    // A thumb that misses a control by a little still hits it: the areas of neighbors touch each other.
    const box = Object.fromEntries(hits.map(h => [h.id, h])), touch = (a, b, side) => assert(Math.abs(side === 'right' ? box[a].x + box[a].w - box[b].x : box[a].y + box[a].h - box[b].y) < 0.1, `room between ${a} and ${b}`);
    for (const row of KEYS) row.slice(1).forEach((k, i) => touch(row[i], k, 'right'));
    KEYS[0].forEach((k, i) => touch(k, KEYS[1][i], 'below'));
    for (const [a, b] of [['light', 'sw-mv'], ['beep', 'sw-ohm'], ['hz', 'sw-diode'], ['sw-mv', 'sw-vdc'], ['sw-vdc', 'sw-vac'], ['sw-vac', 'sw-off'], ['sw-off', 'plug-A'], ['sw-diode', 'sw-ma'], ['sw-ma', 'sw-ua'], ['sw-ua', 'plug-V'], ['plug-A', 'plug-mA'], ['plug-V', 'com']]) touch(a, b, 'below');
    for (const [a, b] of [['sw-mv', 'sw-ohm'], ['sw-ohm', 'sw-diode'], ['point-1', 'point-2']]) touch(a, b, 'right');
    // A probe lies over its point, and a tap on it has to reach the point. A screen reader hears when a tap takes the probe off.
    const both = shot('point-1', 'point-3').svg; assert(both.indexOf('pointer-events="none"') > both.lastIndexOf('data-mark="hit"') && both.lastIndexOf('data-mark="lead-') > both.indexOf('pointer-events="none"'), 'the leads catch the taps');
    const spoken = (n, svg) => new RegExp(`data-id="point-${n}" aria-label="([^"]*)"`).exec(svg)[1];
    assert.match(spoken(3, both), /Take the black probe off$/); assert.match(spoken(1, both), /Here: red probe\. Put the black probe here$/); assert.match(spoken(2, both), /R1\. Put the black probe here$/);
    // The arrangement of the real front.
    for (const row of KEYS) row.slice(1).forEach((k, i) => assert(at[k][0] > at[row[i]][0] && Math.abs(at[k][1] - at[row[i]][1]) < 1, `${k} does not stand right of ${row[i]}`));
    assert(at.light[1] > at.yellow[1] && at['sw-ohm'][1] > at.light[1], 'the rows of buttons');
    assert(at['plug-A'][0] < at['plug-V'][0] && at['plug-mA'][0] < at.com[0] && at['plug-A'][1] < at['plug-mA'][1] && at['plug-V'][1] < at.com[1], 'the four sockets');
    const center = [92, 209], clock = p => (Math.atan2(p[0] - center[0], center[1] - p[1]) * 180 / Math.PI);
    DIAL.slice(1).forEach((k, i) => assert(clock(at['sw-' + k]) > clock(at['sw-' + DIAL[i]]), `${k} does not follow ${DIAL[i]} clockwise`));
    for (const p of P.SWITCH) {
        const m = /<line x1="([-\d.]+)" y1="([-\d.]+)" x2="([-\d.]+)" y2="([-\d.]+)"[^>]*data-mark="pointer"/.exec(shot(...(p.id === 'vdc' ? [] : ['sw-' + p.id])).svg), turned = clock([+m[3], +m[4]]);
        assert(Math.abs(turned - p.angle) < 0.5, `the pointer shows ${turned} degrees for ${p.id}`);
        const apart = Math.abs(clock(at['sw-' + p.id]) - turned); assert(apart < 20, `the pointer misses the label of ${p.id} by ${apart} degrees`);
    }
    assert.equal(P.SWITCH.map(p => p.angle).join(' '), '-120 -90 -60 -30 0 30 60 90', 'the positions are 30 degrees apart');
    const words = [...start.matchAll(/<text[^>]*>([\s\S]*?)<\/text>/g)].map(m => m[1].replace(/<[^>]+>/g, ''));
    for (const t of PRINTED) assert(words.includes(t), 'the label ' + t + ' is missing');
    assert.equal(words.filter(t => t === 'FUSED').length, 2, 'two sockets have a fuse');
    for (const m of start.replace(/<svg x=[\s\S]*?<\/svg>/, '').matchAll(/<text[^>]*font-size="([\d.]+)"/g)) assert(+m[1] >= 11, 'letters of ' + m[1]);      // the browser part measures those of the circuit
    // The display shows what read() says, and nothing with the switch on OFF.
    assert.equal(lcd(shot('point-1', 'point-3').svg).number, '9.00'); assert.deepEqual(lcd(shot('sw-off').svg), { said: 'off', number: '', words: '', lit: 0, scale: [], minus: false });
    // The path of the current: a band on both leads and inside the meter, and pale wires where nothing flows.
    const band = svg => (svg.match(/data-mark="band"/g) || []).length + '/' + (svg.match(/data-mark="inside"/g) || []).length, pale = svg => (svg.match(/#5d6f86/gi) || []).length;
    const gap = ['loop', 'sw-ma', 'yellow', 'plug-mA', 'point-1', 'point-2'];
    assert.equal(band(shot(...gap).svg), '2/1', 'the current has no band'); assert.equal(pale(shot(...gap).svg), 0, 'a wire with a current is pale');
    for (const none of [[], ['loop', 'point-1', 'point-2'], ['sw-ma', 'yellow', 'plug-mA', 'point-1', 'point-2']]) assert.equal(band(shot(...none).svg), '0/0', 'a band without a current: ' + none);
    assert(pale(shot('loop').svg) > 0 && pale(shot('battery').svg) > 0 && pale(start) === 0, 'the wires without a current');
    assert.equal(pale(shot('loop', 'point-1', 'point-2', 'plug-mA').svg), 0, 'the manual does not say how much flows here, and the drawing claims that nothing does');
    // No lead touches a wire of the circuit: right of the meter, every lead stays below the lower wire.
    for (let a = 1; a < 4; a++) for (let b = 1; b < 4; b++) for (const plug of ['V', 'mA', 'A']) {
        const s = { ...P.fresh(), sw: 'vdc', red: plug, at: { red: a, black: b } }, svg = P.picture(s).svg, bottom = 2 + P.SPOT[1][1];
        for (const color of ['red', 'black']) {
            const d = new RegExp(`<path d="([^"]+)"[^>]*data-mark="lead-${color}"`).exec(svg)[1], xy = d.match(/-?[\d.]+/g).map(Number);
            for (let i = 0; i < xy.length; i += 2) assert(xy[i] < 184 || xy[i + 1] > bottom + 30, `the ${color} lead crosses the circuit: ${d}`);
            assert.equal(Math.round(xy[xy.length - 2]), Math.round(184 + P.SPOT[s.at[color]][0] + (a === b ? (color === 'red' ? -7 : 7) : 0)), `the ${color} lead does not end at point ${s.at[color]}`);
        }
    }
    assert.equal(new Set(Object.values(P.SPOT).map(p => p[1])).size, 1, 'the points are not on one wire');
}

// ---------- The display and the housing ----------
const MARKED = (svg, mark) => [...svg.matchAll(new RegExp(`<path d="([^"]+)"[^>]*data-mark="${mark}"`, 'g'))].map(m => m[1]);
/** The middle and the edges of each closed part of a path. h and v are steps, all other numbers are places. */
const pieces = d => (d.match(/M[^Z]+Z/g) || []).map(p => {
    const pts = []; let x, y;
    for (const [, c, args] of p.matchAll(/([MLhv]) ([^MLhvZ]+)/g)) { const n = args.trim().split(' ').map(Number); if (c === 'h') x += n[0]; else if (c === 'v') y += n[0]; else [x, y] = n; pts.push([x, y]); }
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    return { left, right, top, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
});
// Which segments make which sign: top, upper left, upper right, middle, lower left, lower right, bottom.
const SHAPES = { '1110111': '0', '0010010': '1', '1011101': '2', '1011011': '3', '0111010': '4', '1101011': '5', '1101111': '6', '1010010': '7', '1111111': '8', '1111011': '9', '0100101': 'L', '1101101': 'E', '1111110': 'A', '0011111': 'd' };
/** The display as the eye reads it, from the shapes alone. */
function lcd(svg) {
    const said = /aria-label="Display: ([^"]*)" data-mark="reading">/.exec(svg)[1], part = svg.slice(svg.indexOf('data-mark="reading">'), svg.indexOf('data-id=')), texts = mark => [...part.matchAll(new RegExp(`<text x="([\\d.]+)"[^>]*data-mark="${mark}"[^>]*>([^<]*)<`, 'g'))].map(m => ({ x: +m[1], text: m[2] }));
    const words = [...texts('unit'), ...texts('kind')].map(t => t.text).filter(Boolean).join(' '), scale = texts('scale').map(t => t.text), lit = MARKED(part, 'bar').flatMap(pieces);
    const cells = pieces(MARKED(part, 'unlit')[0] || ''), found = { said, number: '', words, lit: lit.length, scale, minus: MARKED(part, 'minus-bar').length > 0 };
    if (!cells.length) return found;
    assert.equal(cells.length, 28, 'four digits of seven segments');
    const signs = [], points = MARKED(part, 'point').flatMap(pieces), on = MARKED(part, 'digit').flatMap(pieces);
    for (let k = 0; k < 4; k++) {
        const seven = cells.slice(k * 7, k * 7 + 7).sort((a, b) => Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x - b.x), code = seven.map(c => Number(on.some(o => Math.hypot(o.x - c.x, o.y - c.y) < 0.1))).join('');
        assert(k === 0 || seven[0].left > cells[(k - 1) * 7].right, 'the digits stand on each other');
        const right = Math.max(...seven.map(c => c.right));
        if (code !== '0000000') { assert(SHAPES[code], 'segments that make no sign: ' + code); signs.push(SHAPES[code]); }
        if (points.some(p => p.x > seven[6].x && p.x < right + 7.9 && p.left > seven[6].right)) signs.push('.');
    }
    return { ...found, number: (MARKED(part, 'minus').length ? '−' : '') + signs.join('').replace('0L', 'OL') };
}
// The ranges of the specifications, pages 40 to 44. The meter picks the first one that holds the reading. OL is past the last one.
const RANGES = { mV: [600], V: [6, 60, 600, 1000], 'Ω': [600], 'kΩ': [6, 60, 600], 'MΩ': [6, 50], 'µA': [600, 6000], mA: [60, 400], A: [6, 10] };
const MAKERS = /fluke|brymen|keysight|agilent|hioki|gossen|metrahit|amprobe|klein|uni-t\b|sanwa|extech|\b8[3789]\b|87 ?v/i;
/** Yellow and orange, from a reddish orange to a greenish yellow, unless it is almost gray. */
function yellowish(hex) {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), most = Math.max(r, g, b), spread = most - Math.min(r, g, b);
    if (most < 40 || spread < 0.18 * most) return false;
    const hue = 60 * (most === r ? ((g - b) / spread + 6) % 6 : most === g ? (b - r) / spread + 2 : (r - g) / spread + 4);
    return hue >= 15 && hue <= 75;
}
function looks(P) {
    assert(['#f2c230', '#ffd200', '#f59e0b', '#e8792b', '#b98500'].every(yellowish) && !['#3d6c82', '#30343a', '#abb7a1', '#d93845', '#e3f1d6'].some(yellowish), 'the check of the colors');
    const seen = new Set(), signs = new Set();
    for (const s of states(P)) {
        const r = P.read(s), id = [s.sw === 'off', s.sw === 'diode', r.number, r.unit, r.kind, r.below].join('|');
        if (seen.has(id)) continue;
        seen.add(id);
        const { svg } = P.picture(s), shown = lcd(svg), where = `the display for ${r.number} ${r.unit}: `, value = Math.abs(Number(r.number.replace('−', '-')));
        assert.equal(shown.number, r.number, where + 'the segments show ' + shown.number); assert.equal(shown.words, [r.unit, r.kind].filter(Boolean).join(' '), where + 'the small letters');
        assert.equal(shown.said, s.sw === 'off' ? 'off' : [r.number || 'no number', r.unit, r.kind].filter(Boolean).join(' '), where + 'a screen reader hears something else');
        if (!r.number || r.number === 'LEAd') { assert.equal(shown.lit + shown.scale.length, 0, where + 'a bar without a reading'); continue; }
        const all = s.sw === 'diode' ? [2] : RANGES[r.unit], end = r.number === 'OL' ? all[all.length - 1] : all.find(x => value < x);
        assert.deepEqual(shown.scale, [0, 1, 2, 3, 4].map(i => String(end * i / 4)), where + 'the scale'); assert.equal(shown.lit, r.number === 'OL' ? 33 : Math.round(33 * value / end), where + 'the bar'); // The sign of an overload comes from the same probes on a setting that can show the number.
        const sign = r.number !== 'OL' || !'mV µA'.includes(r.unit) ? r.number : P.read({ ...s, sw: r.unit === 'mV' ? 'vdc' : 'ma' }).number;
        assert.equal(shown.minus, sign.startsWith('−'), where + 'the sign of the bar'); if (r.number === 'OL') signs.add(r.unit + shown.minus);
        // The marks stand at the quarters of the whole bar, so the bar ends where the reading lies on the scale.
        const part = svg.slice(0, svg.indexOf('data-id=')), bar = pieces(/<path d="((?:M [\d.]+ 49 h 3 v 6 h -3 Z ?)+)"[^>]*opacity/.exec(part)[1]), marks = [...part.matchAll(/<line x1="([\d.]+)" y1="56"/g)].map(m => +m[1]);
        assert.equal(bar.length, 33, 'the manual gives 33 segments'); marks.forEach((x, i) => assert(Math.abs(x - (bar[0].left + (bar[32].right + 1 - bar[0].left) * i / 4)) < 1, 'a mark of the scale at the wrong place'));
    }
    assert(seen.size > 15, 'only ' + seen.size + ' displays');
    for (const id of ['mVtrue', 'mVfalse', 'µAtrue', 'µAfalse']) assert(signs.has(id), 'no overload was drawn for ' + id);
    // The colors, the names and the ids, in every state that draws something else.
    const shine = svg => { const id = /url\(#([\w-]+)\)"[^>]*data-mark="display"/.exec(svg)[1], stops = new RegExp(`id="${id}"[\\s\\S]*?</linearGradient>`).exec(svg)[0].match(/#[0-9a-f]{6}/g); return stops.reduce((sum, c) => sum + parseInt(c.slice(3, 5), 16), 0) / stops.length; };
    const [off, normal, light] = [['sw-off'], [], ['light']].map(ids => shine(P.picture(run(P, ...ids)).svg)); assert(off < normal && normal < light, 'the light of the display');
    for (const ids of [[], ['sw-off'], ['light'], ['point-1', 'point-3'], ['point-3', 'point-1'], ['sw-ohm'], ['plug-A'], ['point-1', 'point-3', 'sw-ma', 'plug-mA'], ['loop', 'sw-ma', 'yellow', 'plug-mA', 'point-1', 'point-2'], ['loop', 'sw-ma', 'yellow', 'plug-A', 'point-1', 'point-2']]) {
        const { svg } = P.picture(run(P, ...ids)), where = ' after ' + (ids.join(', ') || 'the start');
        assert(!MAKERS.test(svg.replace(/<[^>]*>/g, '|') + [...svg.matchAll(/(?:aria-label|data-mark|id|href)="([^"]*)"/g)].map(m => m[1]).join('|')) && !/<image|<use/.test(svg), 'the name of a maker, or a picture from elsewhere' + where);
        const made = [...svg.matchAll(/ id="([^"]+)"/g)].map(m => m[1]), used = [...svg.matchAll(/url\(#([^)]+)\)/g)].map(m => m[1]);
        assert.equal(new Set(made).size, made.length, 'an id that appears twice' + where); assert(used.length > 20 && used.every(id => made.includes(id)), 'a color that is not there' + where);
        // Everything but the circuit, the yellow button and the band of the current.
        const meter = svg.replace(/<svg x=[\s\S]*?<\/svg>/, '').replace(/<g role="button"[^>]*data-id="yellow"[\s\S]*?data-mark="hit"\/><\/g>/, '').replace(/<linearGradient id="meter-yellow"[\s\S]*?<\/linearGradient>/, '').replace(/<path [^>]*data-mark="(?:band|inside)"\/>/g, '');
        for (const [, color] of meter.matchAll(/(?:fill|stroke|stop-color)[=:]"?([^";]+)/g)) {
            assert(/^(#[0-9a-f]{6}|none|transparent|url\(#meter-[\w-]+\))$/i.test(color), 'a color that the check cannot read: ' + color);
            assert(color !== 'url(#meter-yellow)' && !(color[0] === '#' && yellowish(color)), `yellow or orange (${color}) outside the function button` + where);
        }
        assert(yellowish(/id="meter-yellow"[\s\S]*?offset="0.42" stop-color="(#\w+)"/.exec(svg)[1]) && /data-id="yellow"[\s\S]*?url\(#meter-yellow\)[\s\S]*?data-mark="hit"/.test(svg), 'the lesson calls it the yellow button');
    }
}

function registered() {
    for (const [file, what] of [['index.html', /assets\/live-circuit\.js\?v=\w+"><\/script>\s*<script src="assets\/meter-panel\.js\?v=/], ['tools/build-standalone.js', /'assets\/live-circuit\.js',\s*'assets\/meter-panel\.js'/], ['tools/validate-schematics.js', /'live-circuit\.js', 'meter-panel\.js'/], ['tools/audit.js', /'test-meter-panel\.js'/]])
        assert.match(read(file), what, file + ' does not load the meter');
    const lesson = read('lessons/module-33/lesson-09.html');
    assert(lesson.includes('id="fc9-meter"') && lesson.includes('MeterPanel.mount("fc9-meter")'), 'Lesson 33-9 has no meter');
    // The sum in the lesson, with the data sheet value of a battery and the manual value of the meter.
    assert.equal((9 / (BURDEN.ma + INSIDE_BATTERY)).toFixed(1), '2.5'); assert.match(lesson, /9&nbsp;V ÷ \(1\.8&nbsp;Ω \+ 1\.8&nbsp;Ω\) = 2\.5&nbsp;A/);
    assert.equal((9000 / (1000 + BURDEN.ma)).toFixed(2), '8.98'); assert.match(lesson, /9&nbsp;mA became 8\.98&nbsp;mA/);
    for (const words of ['Do not try the wrong settings with a real meter.', 'The 400&nbsp;mA at the socket is the most that you should measure there. The fuse is made for 0.44&nbsp;A', 'straight line above a dashed line', 'A wavy line means AC']) assert(lesson.includes(words), 'the lesson has lost: ' + words);
}
const all = (P, vectors) => { const n = everyState(P, vectors); controls(P); tasks(P); drawing(P); looks(P); return n; };

// ---------- On the page ----------
async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, d) => { a.writeHead(e ? 404 : 200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); a.end(d); }); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });
    let taps = 0;
    try {
        for (const [width, height] of [[390, 664], [1043, 760], [1280, 800]]) {
            const phone = width < 768, context = await app.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }), page = await context.newPage(), errors = [], where = ` at ${width} pixels`;
            page.on('pageerror', e => errors.push(e.message));
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-33/lesson-9`);
            await page.waitForSelector('#fc9-meter [data-mark="reading"]');
            await page.evaluate(() => document.fonts.ready);
            const frame = page.locator('#fc9-meter .lc');
            await frame.evaluate(f => f.scrollIntoView({ block: 'start' }));
            await page.waitForTimeout(300);
            const press = async id => { const k = page.locator(`#fc9-meter [data-id="${id}"] [data-mark="hit"]`); if (phone) await k.tap(); else await k.click(); taps++; }, button = async name => { const k = page.locator('#fc9-meter button', { hasText: name }); if (phone) await k.tap(); else await k.click(); taps++; };
            const say = () => page.locator('#fc9-meter .lc-say').innerText(), clean = t => t.replace(/[\u2060\u00a0]/g, m => m === '\u00a0' ? ' ' : '');
            /* Meter, answer and buttons in one window, no letters below 9 pixels, nothing outside its key. */
            const tidy = async what => {
                const bad = await page.evaluate(phone => {
                    const out = [], f = document.querySelector('#fc9-meter .lc'), r = f.getBoundingClientRect(), svg = f.querySelector('.lc-view svg');
                    if (phone && (r.top < 0 || r.bottom > innerHeight)) out.push(`the figure reaches from ${Math.round(r.top)} to ${Math.round(r.bottom)} in a window of ${innerHeight}`);
                    if (document.documentElement.scrollWidth > innerWidth) out.push('the page scrolls sideways');
                    const v = svg.getBoundingClientRect();
                    for (const t of svg.querySelectorAll('text')) {
                        const b = t.getBoundingClientRect(), px = parseFloat(getComputedStyle(t).fontSize) * Math.hypot(t.getScreenCTM().c, t.getScreenCTM().d);
                        if (b.width && (px < 9 || b.left < v.left - 1 || b.right > v.right + 1)) out.push(`${t.textContent}: ${px.toFixed(1)} pixels, ${Math.round(b.left - v.left)} to ${Math.round(b.right - v.left)} of ${Math.round(v.width)}`);
                    }
                    for (const g of svg.querySelectorAll('[data-id]')) {
                        const h = g.querySelector('[data-mark="hit"]').getBoundingClientRect();
                        if (h.width < 34 || h.height < 24) out.push(`${g.dataset.id} is ${Math.round(h.width)} by ${Math.round(h.height)}`);
                        for (const t of g.querySelectorAll('text')) { const b = t.getBoundingClientRect(); if (b.left < h.left - 2 || b.right > h.right + 2) out.push(`${t.textContent} leaves ${g.dataset.id}`); }
                    }
                    for (const b of f.querySelectorAll('button')) { const q = b.getBoundingClientRect(); if (q.width && (q.right > r.right || q.height < 43)) out.push(b.textContent + ' does not fit'); }
                    const s = f.querySelector('.lc-say'), t = f.querySelector('.lc-task'); for (const e of [s, t]) if (e.scrollWidth > e.clientWidth + 1 || e.getBoundingClientRect().right > r.right) out.push('words leave the frame: ' + e.textContent);
                    if (phone && s.getBoundingClientRect().height > 75) out.push('the answer takes ' + Math.round(s.getBoundingClientRect().height) + ' pixels');
                    return out;
                }, phone);
                assert.deepEqual(bad, [], what + where);
            };
            assert.deepEqual(await page.evaluate(P => [...document.querySelectorAll('#fc9-meter .lc-task, #fc9-meter .lc-say')].map(e => e.getAttribute('aria-live')), 0), ['polite', 'polite']);
            await tidy('at the start');
            assert.deepEqual(await page.evaluate(() => { const ids = [...document.querySelectorAll('[id]')].map(e => e.id); return ids.filter((id, i) => id.startsWith('meter-') && ids.indexOf(id) !== i); }), [], 'an id that the page has twice');
            const tall = (await frame.boundingBox()).height;
            await press('point-1'); await press('point-3'); assert.match(clean(await say()), /^9\.00 V across the battery/); await tidy('volts');
            assert.match(clean(await page.locator('#fc9-meter .lc-task').innerText()), /^1 of 3 done\. Next, measure the current/);
            for (const id of ['sw-ma', 'plug-mA']) await press(id);
            assert.match(await say(), /fuse has blown/); await tidy('a blown fuse');
            await button('Put in a new fuse'); assert.match(await say(), /measure in the gap/); await tidy('a new fuse'); assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Red', 'the focus is lost with the fuse' + where);
            await button('Open the loop'); await press('point-1'); await press('point-2'); assert.match(await say(), /yellow button/); await press('yellow');
            assert.match(clean(await say()), /^8\.98 mA/); await tidy('milliamperes');
            for (const id of [...DIAL.map(k => 'sw-' + k), 'plug-A', 'plug-V', 'com', ...KEYS.flat()]) { await press(id); await tidy(id); }
            await press('sw-ohm'); assert.match(await say(), /^Ohms\. /); await button('Take the battery out'); await button('Close the loop'); await page.locator('#fc9-meter button', { hasText: 'Black' }).click(); await press('point-3');
            assert.match(clean(await say()), /^1\.000 kΩ/); assert.match(await page.locator('#fc9-meter .lc-task').innerText(), /All three/); await tidy('ohms');
            assert(Math.abs((await frame.boundingBox()).height - tall) < 1.5, 'the figure changes its height' + where);
            // With the keyboard. The control keeps the focus.
            const key = page.locator('#fc9-meter [data-id="sw-vdc"]'); await key.focus(); await page.keyboard.press('Enter');
            assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-id')), 'sw-vdc', 'the focus is lost' + where); assert.equal(await key.getAttribute('aria-pressed'), 'true');
            await page.locator('#fc9-meter [data-id="point-1"]').focus(); await page.keyboard.press(' '); assert.equal(await page.evaluate(() => document.activeElement.getAttribute('data-id')), 'point-1');
            assert.deepEqual(errors, [], 'script errors' + where);
            await context.close();
        }
        console.log(`PASS - the meter on the page: three widths, ${taps} taps, the three tasks, the keyboard. On a phone of 390 by 664 the meter, the answer and the buttons are in one window.`);
    } finally { await app.close(); server.close(); }
}

const count = all(load(), ALL_DONE), followed = follow(load());
registered();
// A fourth part names what the check has to say, so that no other check hides that this one is blind. With all as the fifth, it is looks().
const FUSE_GOES = /the advice blows the fuse/, CIRCLE = /around in a circle/, AGAIN = /a step that is done already/;
const mistakes = [
    [`Take the probes off, then move the plug to mA µA.'`, `Move the plug to mA µA.'`, 'the old advice about the plug', FUSE_GOES],
    [`            if (s.red === 'V') return out(wait === 'place' ? 'socketoff' : 'socket', none, more);\n            if (wait) return out(s.at.red + s.at.black === 3 ? 'third' : wait, none, more);\n`, `            if (wait) return out(wait, none, more);\n            if (s.red === 'V') return out('socket', none, more);\n`, 'a plug that the words forget after the first probe', CIRCLE],
    [`wait === 'place' ? 'socketoff' : 'socket'`, `'socket'`, 'probes that are off already', AGAIN],
    [`Put in a new fuse, and move the plug to V Ω.'`, `Put in a new fuse, then measure in the gap.'`, 'a second fuse that blows', /the advice in|the next fuse blows/],
    [`Put in a new fuse, then measure in the gap.'`, `Put in a new fuse, and open the loop.'`, 'a loop that is open already', /the advice in|done already/],
    [`s.open && s.at.red + s.at.black === 3 ? 'empty' : 'none'`, `'none'`, 'probes that are in the gap already', AGAIN],
    [`!onward(0) ? wait : wait === 'place' ? 'next' : 'either'`, `wait`, 'a finished task that begins again', CIRCLE, ALL_DONE[1]],
    [`s.at.red + s.at.black === 3 ? 'third' : wait`, `wait`, 'a probe on point 3 that leads into the same short circuit again', CIRCLE],
    [`: SAYS.fuseplug; }`, `: SAYS.fuse; }`, 'a new fuse without the next step'],
    [`['off', 'place', 'second', 'acfirst'].includes(r.code) ? SAYS.open : ''`, `SAYS.open`, 'an empty display that nobody explains'],
    [`        if (misfit && s.red === 'mA' && s.blown) return out('nowarn',`, `        if (false) return out('nowarn',`, 'LEAd without a good fuse'],
    [`            if (onward(1) && !s.battery && !wait) return out('ready', none, more);\n`, ``, 'a battery that has to go back in before the resistance'],
    [`            if (onward(1) && s.red === 'V') return out('turn', none, more);\n`, ``, 'a plug that has to go back to a task that is done'],
    [`do not match. Take the probes off, then move the plug or turn the switch.'`, `do not match. Move the plug or turn the switch.'`, 'the old advice about LEAd', /the advice in/],
    [`s.at.red || s.at.black ? 'lead' : 'leadoff'`, `s.at.red && s.at.black ? 'leadoff' : 'lead'`, 'the short warning while the probes are on the battery', AGAIN],
    [`Take both probes off, then put one on each side of the gap.'`, `Put one probe on each side of the gap.'`, 'a probe that moves across the battery', FUSE_GOES],
    [`? 'empty' : 'none'`, `? 'empty' : 'empty'`, 'a battery that goes back in between the probes', FUSE_GOES],
    [`: '1.8 Ω');\n        if (Math.abs(most.amps) > FUSE)`, `: inside(s) || '10 MΩ');\n        if (Math.abs(most.amps) > FUSE)`, 'a switch that protects the fuse'],
    [`unknown: Math.abs(most.amps) > 1e-9`, `unknown: false`, 'a current that the drawing denies'],
    [`? SWITCH.find(p => p.id === s.sw).say + '. ' : ''`, `? '' : ''`, 'a setting without its name'],
    [`if (id === 'loop' && s.open && s.battery && !r.flow && !inGap)`, `if (id === 'loop' && s.open)`, 'no current, although one flows'],
    [`if (right(r, s)) s.done[i] = true;`, `if (right(r, s) && s.done.indexOf(false) === i) s.done[i] = true;`, 'a right measurement that does not count'],
    [`\${n} of 3 done. Next, measure`, `\${n + 1} of 3. Now measure`, 'a line that does not say that the last one was right'],
    [`? \`Take the \${s.next} probe off\` : `, `? \`Put the \${s.next} probe here\` : `, 'a wrong name for a screen reader'],
    [`<g pointer-events="none">`, `<g>`, 'a probe that catches the tap'],
    [`label(80, 279.5, '10 A')`, `label(80, 279.5, '10 A') + label(92, 9, 'FLUKE')`, 'the name of a maker', /the name of a maker/, all],
    [`holster: ['#6a9bb0', '#3d6c82', '#22495a']`, `holster: ['#ffd54a', '#f5b800', '#b98500']`, 'a yellow holster', /yellow or orange/, all],
    [`color: paint('edge'), width: 1.2`, `color: '#e8792b', width: 1.2`, 'an orange rim around the case', /yellow or orange/, all],
    [`fill: paint('bezel'), color: '#59616b'`, `fill: paint('bezel'), color: 'gold'`, 'a frame in a color that has only a name', /cannot read/, all],
    [`8: 'abcdefg'`, `8: 'abcdef'`, 'an 8 that looks like a 0', /the segments show/, all],
    [`point(first + dot - 1)`, `point(first + dot)`, 'a point at the wrong place', /the segments show/, all],
    [`if (minus) out.push(on(MINUS, 'minus'));`, ``, 'a minus sign that nobody sees', /the segments show/, all],
    [`Math.round(BARS * Math.abs(`, `Math.round(2 * BARS * Math.abs(`, 'a bar twice as long as the reading', /the bar/, all],
    [`String(full * i / 4)`, `String(full * i / 5)`, 'a scale that does not fit the bar', /the scale/, all],
    [`[6 + (k % 4) * 43, k < 4 ? 73 : 103.5, 49 + (k % 4) * 43, k < 4 ? 103.5 : 132.5]`, `[7 + (k % 4) * 43, k < 4 ? 76 : 105, 48 + (k % 4) * 43, k < 4 ? 102 : 131]`, 'buttons with a dead strip between them'],
    [`s.sw === 'diode' ? ['OL', 'V'] : show.ohm(Infinity)`, `show.ohm(Infinity)`, 'a diode test in ohms'],
    [`{ id: 'vac', angle: -90, name: 'AC volts', say: 'AC volts' },\n        { id: 'vdc', angle: -60, name: 'DC volts', say: 'DC volts' },`, `{ id: 'vdc', angle: -90, name: 'DC volts', say: 'DC volts' },\n        { id: 'vac', angle: -60, name: 'AC volts', say: 'AC volts' },`, 'two settings in the wrong order'],
    [`s.sw === 'ma' ? '1.8 Ω'`, `s.sw === 'ma' ? '18 Ω'`, 'a meter with ten times its resistance'],
    [`s.sw === 'ua' ? '100 Ω' : ''`, `'100 Ω'`, 'a current that the manual does not give'],
    [`const FUSE = 0.44;`, `const FUSE = 0.044;`, 'a fuse that blows too early'],
    [`s.sw = which; s.dc = false; }`, `s.sw = which; s.dc = true; }`, 'a current setting that starts on DC'],
    [`[SPOT[s.at.red], [a.x, a.y]], [SPOT[s.at.black], [b.x, b.y]]`, `[SPOT[s.at.red], [b.x, b.y]], [SPOT[s.at.black], [a.x, a.y]]`, 'probes the wrong way around'],
    [`Math.abs(a) > 6000e-6 ? ['OL', 'µA'] : `, ``, 'a µA setting without an end'],
    [`Math.abs(v) > 0.6 ? ['OL', 'mV'] : `, ``, 'a mV setting without an end'],
    [`{ kind, below: v < 0 }`, `{ kind }`, 'an overload in mV without its sign', /the sign of the bar|no overload was drawn/, all],
    [`below: path.amps < 0 }`, `below: false }`, 'an overload in µA without its sign', /the sign of the bar|no overload was drawn/, all],
    [`{ s.blown = true; s.note = r.words; }`, `s.note = r.words;`, 'a fuse that heals itself'],
    [`s.blown = false; s.at = { red: 0, black: 0 };`, `s.blown = false;`, 'a new fuse that blows at once'],
    [`            if (!s.dc && (wait || s.red === 'V')) return out('acfirst', none, more);\n`, ``, 'no word about the yellow button'],
    [`            if (s.at.red === s.at.black) return out('point', none, more);\n`, ``, 'an open loop that is called closed'],
    [`            if (touched) return out('alive');\n`, ``, 'a resistance measured with the battery in'],
    [`1: [106, 138], 2: [138, 138], 3: [18, 138]`, `1: [106, 138], 2: [138, 138], 3: [88, 52]`, 'a point that is somewhere else'],
    [`\${Math.max(y + 48, 250)}`, `\${y - 60}`, 'a lead that crosses the circuit'],
    [`r.unknown || normal.wires[i] > 1e-6 ? '' : PALE`, `''`, 'a wire that looks the same without a current'],
    [`FUSED', { bold: false`, `', { bold: false`, 'a socket without its fuse'],
    [`const BUTTONS = ['yellow', 'minmax', 'range',`, `const BUTTONS = ['yellow', 'range', 'minmax',`, 'two buttons in the wrong places'],
    [`[r => ['battery', 'minus'].includes(r.code)`, `[r => ['battery', 'minus', 'gap'].includes(r.code)`, 'a task that is solved across the gap'],
    [`'1 of 3. Tap two points to measure the battery voltage.'`, `'1 of 3. Tap two points to measure the 9 V of the battery.'`, 'a task that tells its result']
];
let caught = 0;
for (const [from, to, what, says, done = NONE_DONE] of mistakes) {
    const P = load(from, to);
    let failed = '';
    try { if (done === all) looks(P); else if (says) follow(P, { dial: [...DIAL].reverse(), vectors: [done] }); else all(P); } catch (e) { failed = e.message; }
    assert(failed, 'the checks do not notice ' + what); if (says) assert.match(failed, says, 'the wrong check notices ' + what); caught++;
}
console.log(`PASS - the multimeter: ${count} states, the words lead from each one to a finished task in at most ${followed.most} sentences, without a blown fuse in ${followed.walks} ways to follow them, every state with the display and the words worked out separately, 23 controls in the arrangement of the real front, three tasks, ${caught} planted mistakes found.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + (e.stack || e)); process.exit(1); });

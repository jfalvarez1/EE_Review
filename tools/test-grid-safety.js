#!/usr/bin/env node
'use strict';

// Lessons 27-14 and 27-19 print distances, ratings and an order of work that
// people could act on. This recalculates OSHA's approach distances from the
// formula in 29 CFR 1910.269 Table R-3, runs the pages' own constants and
// functions, and fails if a retired distance or statement comes back.
const fs = require('fs'), path = require('path'), assert = require('assert');
const { render } = require('./test-diagram-geometry');
const root = path.dirname(__dirname);
const read = n => fs.readFileSync(path.join(root, 'lessons', 'module-27', `lesson-${n}.html`), 'utf8').replace(/\r\n/g, '\n');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&ndash;/g, '-').replace(/&nbsp;/g, ' ').replace(/&sup2;/g, '²').replace(/&Omega;/g, 'Ω').replace(/&deg;/g, '°').replace(/&micro;/g, 'µ')
    .replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ');
const rows = (html, id) => {
    const table = new RegExp(`<table[^>]*id="${id}"[^>]*>([\\s\\S]*?)</table>`).exec(html);
    assert(table, `table ${id} is missing`);
    return [...table[1].matchAll(/<tr>(<td[\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim()));
};
const region = (html, name) => {
    const found = new RegExp(`/\\* ${name}:start \\*/([\\s\\S]*?)/\\* ${name}:end \\*/`).exec(html);
    assert(found, `script region ${name} is missing`);
    return found[1];
};
const near = (got, want, tol, what) => { checked++; assert(Math.abs(got - want) <= tol, `${what}: printed ${got}, expected ${want}`); };
const gone = (text, patterns, where) => patterns.forEach(p => { checked++; assert(!p.test(text), `${where} still says ${p}`); });
const has = (text, patterns, where) => patterns.forEach(p => { checked++; assert(p.test(text), `${where} should say ${p}`); });
let checked = 0;

// ---------- OSHA 1910.269 Table R-3, above 72.5 kV, metres, rounded up to a centimetre ----------
const surge = kv => kv <= 420 ? 3.5 : kv <= 550 ? 3.0 : 2.5;
const saturationGround = v => v <= 635 ? 0 : v <= 915 ? (v - 635) / 140000 : v <= 1050 ? (v - 645) / 135000 : (v - 675) / 125000;
const saturationPhase = v => v <= 630 ? 0 : v <= 848 ? (v - 630) / 155000 : v <= 1131 ? (v - 633.6) / 152207 : v <= 1485 ? (v - 628) / 153846 : (v - 350.5) / 203666;
const osha = (kv, phase) => {
    const vg = kv / Math.sqrt(3), t = phase ? 1.35 * surge(kv) + 0.45 : surge(kv), peak = t * vg * Math.SQRT2;
    const metres = 0.3048 * ((phase ? 0.010 : 0.011) + (phase ? saturationPhase : saturationGround)(peak)) * vg * t + 0.31;
    return Math.ceil(metres * 100 - 1e-6) / 100;
};
// Table R-6, 72.5 kV and below, as printed by OSHA: [top of range, ground m, ground ft, phase m, phase ft].
const R6 = [[0.75, 0.33, 1.09, 0.33, 1.09], [5, 0.63, 2.07, 0.63, 2.07], [15, 0.65, 2.14, 0.68, 2.24], [36, 0.77, 2.53, 0.89, 2.92], [46, 0.84, 2.76, 0.98, 3.22], [72.5, 1.00, 3.29, 1.20, 3.94]];

// ---------- 27-14 ----------
{
    const html = read('14'), t = plain(html), table = rows(html, 'mad-table');
    assert.strictEqual(table.length, 15, '27-14: approach-distance rows');
    assert(/Avoid contact/.test(table[0][1]) && /0\.050-0\.300/.test(table[0][0]), '27-14: first row');
    const byTop = {};
    table.slice(1).forEach(r => {
        const top = Number(/-([\d.]+) kV/.exec(r[0])[1]);
        const [ground, phase] = [r[1], r[2]].map(c => /([\d.]+) ft \(([\d.]+) m\)/.exec(c).slice(1).map(Number));
        byTop[top] = [ground[0], phase[0]];
        const low = R6.find(x => x[0] === top);
        near(ground[1], low ? low[1] : osha(top, false), 1e-9, `27-14 ${r[0]} to ground, m`);
        near(phase[1], low ? low[3] : osha(top, true), 1e-9, `27-14 ${r[0]} phase to phase, m`);
        near(ground[0], ground[1] / 0.3048, 0.0101, `27-14 ${r[0]} to ground, ft`);
        near(phase[0], phase[1] / 0.3048, 0.0101, `27-14 ${r[0]} phase to phase, ft`);
        if (low) { near(ground[0], low[2], 1e-9, `27-14 ${r[0]} ft`); near(phase[0], low[4], 1e-9, `27-14 ${r[0]} phase ft`); }
    });
    assert.deepStrictEqual(Object.keys(byTop).map(Number).sort((a, b) => a - b), [0.75, 5, 15, 36, 46, 72.5, 121, 145, 169, 242, 362, 420, 550, 800], '27-14: ranges');

    const page = new Function(region(html, 'distances') + '\nreturn { MAD, unqualified, crane, feet };')();
    const tops = { 15: 15, 46: 46, 69: 72.5, 138: 145, 230: 242, 345: 362, 500: 550, 765: 800 };
    const options = [...html.matchAll(/<option value="(\d+)"[^>]*>\d+ kV/g)].map(m => Number(m[1]));
    assert.deepStrictEqual(options, Object.keys(tops).map(Number), '27-14: voltage menu');
    for (const kv of options) {
        assert.deepStrictEqual(page.MAD[kv], byTop[tops[kv]], `27-14: the ${kv} kV drawing must match the table`);
        const steps = Math.ceil(Math.max(0, kv / Math.sqrt(3) - 50) / 10);
        near(page.unqualified(kv), 10 + steps / 3, 1e-9, `27-14 unqualified ${kv} kV`);
        near(page.crane(kv), kv <= 50 ? 10 : kv <= 200 ? 15 : kv <= 350 ? 20 : kv <= 500 ? 25 : kv <= 750 ? 35 : 45, 1e-9, `27-14 crane ${kv} kV`);
        assert(page.unqualified(kv) > page.MAD[kv][0], `27-14: untrained people must be told to stay further away at ${kv} kV`);
    }
    // Inches carry into feet, and always round up, away from the hazard.
    assert.deepStrictEqual([page.feet(11), page.feet(3.99), page.feet(4.27)], ['11′ 0″', '4′ 0″', '4′ 4″'], '27-14: feet and inches');

    const arc = new Function(region(html, 'arcflash') + '\nreturn { EXPONENT, WORKING, boundary, rating };')();
    const want = { air: 2, panel: 1.641, switchgear: 1.473 };
    assert.deepStrictEqual(arc.EXPONENT, want, '27-14: distance exponents');
    // OSHA 1910.269 Appendix E, Table 4: 24 in for low-voltage switchgear, 18 in for panelboards.
    assert.deepStrictEqual(arc.WORKING, { air: 18, panel: 18, switchgear: 24 }, '27-14: working distances');
    for (const [k, x] of Object.entries(want)) for (const e of [1.2, 3.5, 17.5, 40]) near(arc.boundary(e, k), arc.WORKING[k] * Math.pow(e / 1.2, 1 / x), 1e-9, `27-14 boundary ${k} ${e}`);
    assert(/17\.5/.test(arc.rating(17.5)) && !/[Cc]ategory/.test([0.5, 3, 17.5, 60].map(arc.rating).join()), '27-14: a calculated energy must not become a category');
    assert(/De-energise/.test(arc.rating(41)) && /At least 40\.0/.test(arc.rating(40)) && /None.*melt/.test(arc.rating(1.2)), '27-14: clothing advice at the limits');
    const printed = /boundary about ([\d.]+) ft from low-voltage switchgear.*?about ([\d.]+) ft/.exec(t);
    assert(printed, '27-14: comparison of the two distances');
    near(Number(printed[1]), arc.boundary(17.5, 'switchgear') / 12, 0.05, '27-14 switchgear boundary');
    near(Number(printed[2]), 1.09, 1e-9, '27-14 approach distance at 480 V');
    // Glove classes are chosen on the voltage between phases (note to 1910.137 Table I-4).
    has(t, [/Highest system voltage, phase to phase/, /choose the glove for 12\.47 kV, not for the 7\.2 kV to ground/], '27-14');
    gone(html, [/Maximum use voltage, AC/, /energy at 18 in/, /stays? much\s+further/], '27-14');

    const ratio = /voltage by a factor of (\d\.\d) and the distance by a factor of (\d\.\d)/.exec(t);
    assert(ratio, '27-14: growth from 242 to 362 kV');
    near(Number(ratio[1]), 362 / 242, 0.05, '27-14 voltage ratio'); near(Number(ratio[2]), osha(362) / osha(242), 0.05, '27-14 distance ratio');
    const worked = /145 kV line to line is ([\d.]+) kV to ground.*?= ([\d.]+) m.*?gives ([\d.]+) m/.exec(t);
    assert(worked, '27-14: worked approach distance');
    near(Number(worked[1]), 145 / Math.sqrt(3), 0.05, '27-14 kV to ground');
    near(Number(worked[2]), 0.3048 * 0.011 * 145 / Math.sqrt(3) * 3.5, 0.005, '27-14 gap term');
    near(Number(worked[3]), osha(145), 1e-9, '27-14 worked distance');

    // Order of work: open, lock and tag, test, ground.
    const order = /<ol id="deenergise">([\s\S]*?)<\/ol>/.exec(html);
    assert(order, '27-14: de-energising steps');
    const steps = [...order[1].matchAll(/<li><strong>([^<]+)<\/strong>/g)].map(m => m[1].toLowerCase());
    const at = word => { const i = steps.findIndex(s => s.includes(word)); assert(i >= 0, `27-14: no step for ${word}`); return i; };
    assert(at('open') < at('lock') && at('lock') < at('test') && at('test') < at('ground'), `27-14: wrong order of work: ${steps.join(' > ')}`);
    checked++;

    rows(html, 'glove-table').forEach((r, i) => {
        assert.strictEqual(r[0], ['00', '0', '1', '2', '3', '4'][i], '27-14: glove class');
        near(Number(r[1].replace(/[^\d]/g, '')), [500, 1000, 7500, 17000, 26500, 36000][i], 0, `27-14 glove class ${r[0]}`);
    });
    has(t, [/qualified/i, /3,000 ft/, /42\.8%/, /70%/, /single-point/i, /different potential/], '27-14');
    gone(html, [/legacy simplified/i, /common field reference/, /2 ft 1 in|3 ft 7 in|5 ft 3 in|8 ft 6 in|14 ft 11 in/, /138: 43/, /safe standing/i, /actually have to stand/,
        /no PPE is rated/, /requiring Category/, /single most common/, /more common, not less/, /only has to\s+withstand/, /two PPE categories/,
        /Bracket grounding creates/, /classes 0 through 4/], '27-14');
    ['1910/1910.269', '1910/1910.333', '1910/1910.137', '1926/1926.1408', 'protective-grounding-bonding', 'esfi.org'].forEach(s => { checked++; assert(html.includes(s), `27-14: no link to ${s}`); });
}

// ---------- 27-19 ----------
{
    const html = read('19'), t = plain(html);
    const page = new Function(region(html, 'meter') + '\nreturn { IMPULSE: IMPULSE, ZSRC: ZSRC, testPower: testPower };')();
    const volts = { 600: [4000, 6000, 8000], 1000: [6000, 8000, 12000] }, ohms = [12, 2, 2];
    const table = rows(html, 'cat-table');
    assert.strictEqual(table.length, 3, '27-19: only the confirmed 600 V and 1000 V rows, and the impedance');
    [600, 1000].forEach((v, i) => table[i].slice(1).forEach((c, j) => {
        near(Number(c.replace(/[^\d]/g, '')), volts[v][j], 0, `27-19 CAT ${j + 2} ${v} V`);
        near(page.IMPULSE[j + 2][v], volts[v][j], 0, `27-19 script CAT ${j + 2} ${v} V`);
    }));
    ohms.forEach((z, j) => { near(Number(/\d+/.exec(table[2][j + 1])[0]), z, 0, '27-19 impedance'); near(page.ZSRC[j + 2], z, 0, '27-19 script impedance'); });
    near(page.testPower(3, 600) / page.testPower(2, 1000), 6, 1e-9, '27-19: CAT III 600 V against CAT II 1000 V');
    near(page.testPower(4, 1000), 12000 * 12000 / 2, 1e-6, '27-19 available power');
    gone(html, [/thirty-six/, /adopted by reference/, /20&nbsp;kA|20 kA/, /fatalit|killed people/, /all of them agree/, /zero risk/, /single most common/,
        /commonest cause/, /most common way/, /<th>CAT I<\/th>/, /option value="1">/, /CAT I territory|Everything is CAT I\b/, /hasI \* hasI/], '27-19');
    // The R-L load in Circuit Toy: 10 ohm and 26.5 mH at 60 Hz, corrected with 120 uF.
    const w = 2 * Math.PI * 60, xl = w * 26.5e-3, z2 = 100 + xl * xl;
    const lag = /lag shrink from 45° to about (\d+)°/.exec(t), exact = /exact value is (\d+) µF/.exec(t);
    assert(lag && exact, '27-19: what the capacitor leaves behind');
    near(Number(lag[1]), Math.atan((xl / z2 - w * 120e-6) / (10 / z2)) * 180 / Math.PI, 0.5, '27-19 remaining lag');
    near(Number(exact[1]), xl / z2 / w * 1e6, 0.5, '27-19 exact capacitor');
    has(t, [/one tenth of the current/, /440 mA fuse rated to interrupt 10 kA and an 11 A fuse rated for 17 kA/], '27-19');
    gone(html, [/scaled by 10/, /lag collapse/], '27-19');
    // Things a reader could build or touch.
    has(html, [/non-polarised capacitor rated for AC/, /rated 15 W or more/, /ready-made line splitter/, /most modern adapters/], '27-19');
    gone(html, [/split extension lead/, /touching both is exactly as bad/, /500 A through the instrument/], '27-19');
    checked++; assert.strictEqual((html.match(/earthed again/g) || []).length, 2, '27-19: clipping on an earthed scope undoes the isolation');
    has(t, [/more than 10 m \(30 ft\) from/], '27-19');
    // The meter check, run with every meter at every location.
    const run = render(path.join(root, 'lessons/module-27/lesson-19.html'));
    const el = id => run.document.getElementById(id), fire = id => { for (const type of ['input', 'change']) for (const fn of el(id)._listeners.get(type) || []) fn(); };
    const meters = [...html.matchAll(/<option value="([1-4])-(600|1000)"/g)].map(m => [Number(m[1]), Number(m[2])]);
    assert(meters.length >= 6, '27-19: meters to choose from');
    for (const cat of [2, 3, 4]) for (const volts of [600, 1000]) for (const [mCat, mV] of meters) {
        el('ms-cat').value = String(cat); el('ms-v').value = String(volts); el('ms-meter').value = `${mCat}-${mV}`; fire('ms-meter');
        const fits = mCat >= cat && mV >= volts, where = `CAT ${mCat} ${mV} V at CAT ${cat} ${volts} V`;
        const verdict = el('ms-verdict').textContent, power = el('ms-e').textContent, note = el('ms-note').textContent;
        checked += 3;
        assert.strictEqual(verdict, fits ? 'ADEQUATE' : 'DO NOT USE', where);
        assert(fits || /TOO WEAK|not rated/.test(power), `${where}: "${power}" reads like approval`);
        assert(!/[:,] and this|\. [a-z]/.test(note), `${where}: broken sentence: ${note}`);
        const same = /through (\d+) Ω where.*through (\d+) Ω/.exec(note);
        assert(!same || same[1] !== same[2], `${where}: the note contrasts two equal impedances`);
    }
    has(t, [/six times the current/, /six times the available power/, /no longer/i, /1910\.333/], '27-19');
    ['standardinterpretations/2006-10-18', '1910/1910.333', 'IEC-61010-2-030-2017.pdf'].forEach(s => { checked++; assert(html.includes(s), `27-19: no link to ${s}`); });
}
console.log(`PASS - ${checked} checks: approach distances, order of work, arc-flash boundary and meter ratings match their sources.`);

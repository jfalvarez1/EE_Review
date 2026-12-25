#!/usr/bin/env node
'use strict';

// Board-layout advice that has to say the same thing in every lesson: grounding,
// critical length, capacitor values, stackup, spacing, guards and corners.
// Expected numbers are worked out here from the physics, not read from a lesson.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const lesson = (m, l) => `lessons/module-${m}/lesson-${l}.html`;
const number = s => parseFloat(String(s).replace('−', '-'));
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const text = (page, id) => page.document.getElementById(id).textContent;
function change(page, id, value) {
    const el = page.document.getElementById(id);
    el.value = String(value);
    const listeners = el._listeners.get('input') || [];
    assert(listeners.length, `${id} has no input handler`);
    for (const fn of listeners) fn();
}

const failures = [];
function check(name, fn) {
    try { fn(); } catch (e) { failures.push(`${name}: ${e.message.split('\n')[0]}`); }
}

// --- Critical length -------------------------------------------------------
// The reflection returns after a round trip. It meets the end of the edge when
// 2 × length / v = tr, so length = tr × v / 2.
const CM_PER_NS = 15, IN_PER_NS = 6;
const critical = (trNs, v) => trNs * v / 2;
const expected = (file, id) => {
    const m = new RegExp(`id: '${id}',[\\s\\S]*?expected: ([\\d.e]+)`).exec(read(file));
    assert(m, `${id} not found in ${file}`);
    return number(m[1]);
};

check('10-06 table', () => {
    const rows = [...read(lesson('10', '06')).matchAll(
        /<td>([\d.]+) (ns|ps)<\/td>\s*<td>([\d.]+) inches<\/td>\s*<td>([\d.]+) inches<\/td>/g)];
    assert.equal(rows.length, 3, 'three rise times, each with a critical length and a design limit');
    for (const [row, value, unit, crit, limit] of rows) {
        const tr = value * (unit === 'ps' ? 1e-3 : 1);
        close(number(crit), critical(tr, IN_PER_NS), 1e-9, row.slice(0, 20));
        // Bogatin 2004: length in inches under twice the rise time in ns.
        close(number(limit), 2 * tr, 1e-9, row.slice(0, 20));
    }
});
check('10-06 exercise', () =>
    close(expected(lesson('10', '06'), 'M4L6-1'), critical(2, IN_PER_NS), 1e-9, 'M4L6-1'));
check('12-04 exercise', () =>
    close(expected(lesson('12', '04'), 'P4-5'), critical(1, CM_PER_NS), 1e-9, 'P4-5'));
check('shared exercise K1-3', () =>
    close(expected('assets/exercises.js', 'K1-3'), critical(1, CM_PER_NS), 1e-9, 'K1-3'));
check('shared exercise E1-2', () =>
    close(critical(expected('assets/exercises.js', 'E1-2'), CM_PER_NS), 10, 0.1, 'E1-2'));

check('24-13 calculator', () => {
    const page = render(lesson('24', '13'));
    const status = len => { change(page, 'si-len', len); return text(page, 'si-status'); };
    close(number(text(page, 'si-lcrit')), critical(1, CM_PER_NS), 0.1, 'critical length at 1 ns');
    assert.match(status(5), /^Short/);
    assert.match(status(6), /^Near critical/);
    assert.match(status(8), /^Reflections/);
    assert.match(read(lesson('24', '13')), /about 7\.5 ?cm \(3 in\)/);
});

check('20-02 calculator', () => {
    const page = render(lesson('20', '02'));
    close(number(text(page, 'spi-lcrit')), critical(1, CM_PER_NS), 0.1, 'critical length at 1 ns');
    // The verdict follows the edge. The clock frequency must not move it.
    const verdict = text(page, 'spi-term'), over = text(page, 'spi-over');
    assert.match(verdict, /^Yes/);
    for (const mhz of [1, 100]) {
        change(page, 'spi-freq', mhz);
        assert.equal(text(page, 'spi-term'), verdict, `verdict at ${mhz} MHz`);
        assert.equal(text(page, 'spi-over'), over, `overshoot at ${mhz} MHz`);
    }
    change(page, 'spi-freq', 25);
    // Past critical length an open receiver sees twice the launched wave.
    const full = 100 * (2 * 50 / (50 + 25) - 1);
    close(number(over), full, 1, 'overshoot past critical length');
    // At 2 in per ns, one third of the edge, the first reflection clips it:
    // peak = 4/3 × [1 − (1/3)(1/3)] = 1.185 of the supply.
    change(page, 'spi-length', 5);
    close(number(text(page, 'spi-over')), 18.5, 1, 'overshoot at the design limit');
    assert.match(text(page, 'spi-term'), /^Usually not/);
    change(page, 'spi-length', 6);
    assert.match(text(page, 'spi-term'), /^Check/);
    // A source-matched driver does not ring at any length.
    change(page, 'spi-length', 30);
    change(page, 'spi-zdrv', 50);
    close(number(text(page, 'spi-over')), 0, 0.5, 'overshoot with a matched driver');
    assert.match(text(page, 'spi-term'), /^No/);
    // A weak driver never overshoots: its edge climbs in steps instead.
    change(page, 'spi-zdrv', 200);
    close(number(text(page, 'spi-over')), 0, 0.5, 'overshoot with a weak driver');
    assert.match(text(page, 'spi-term'), /weak driver/);
});

// --- Stackup figure --------------------------------------------------------
check('10-03 trace width', () => {
    const src = read(lesson('10', '03'));
    const mils = number(/>~(\d+)(?:\s|&nbsp;)mil<\/div>\s*<div[^>]*>Trace Width/.exec(src)[1]);
    const u = mils * 0.0254 / 0.2, er = 4.2;          // 0.2 mm prepreg, as drawn
    const eff = (er + 1) / 2 + (er - 1) / 2 / Math.sqrt(1 + 12 / u);
    const z0 = 120 * Math.PI / (Math.sqrt(eff) * (u + 1.393 + 0.667 * Math.log(u + 1.444)));
    assert(u >= 1, `${mils} mil is narrower than the dielectric is thick`);
    close(z0, 50, 3, `impedance of a ${mils} mil trace`);
});

// --- One rule, everywhere --------------------------------------------------
const files = [];
(function walk(dir) {
    for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
        const f = `${dir}/${e.name}`;
        if (e.isDirectory()) walk(f);
        else if (/\.(html|js)$/.test(e.name)) files.push(f);
    }
})('lessons');
for (const f of ['exercises.js', 'curriculum.js', 'component-models.js', 'learning-path.js'])
    files.push(`assets/${f}`);
assert(files.length > 400, `only ${files.length} files found`);

// [what must not come back, why, files where the words are used correctly]
const BANNED = [
    [/separate (analog\/digital|analog and digital|digital and analog) ground/i,
        'one solid plane, separated by placement'],
    [/(connect|tie|meet)[^.<>'"]{0,40}\b(at|under)\b[^.<>'"]{0,20}\b(one|single|exactly one) point/i,
        'AGND and DGND both go straight to the one plane',
        ['29/lesson-06']],      // names a pour tied at one point as a mistake
    [/star[- ]ground/i, 'star grounding is for low-frequency wiring',
        ['16/lesson-11', '24/lesson-05', '24/lesson-06', '26/lesson-06', '29/lesson-01', '29/lesson-06',
            '10/lesson-03', '14/lesson-03', 'curriculum.js', 'component-models.js']],
    [/single star point|star grounding for (audio|analog)|star[- ]ground(ing)?[^.<'"]{0,30}analog and digital/i,
        'star grounding is not a mixed-signal board rule'],
    [/0\.1 ?[µμu]F \+ 10 ?nF \+ 1 ?nF|three staggered values|decade apart is/i, 'no fixed ladder of values'],
    [/multiple (cap )?values (cover|to cover|for broad)|smaller cap value for higher/i,
        'above resonance the mounted inductance decides, not the value'],
    [/(length|L) ?(&lt;|<|&gt;|>) ?λ ?\/ ?10|Keep < λ\/10|λ\/10 [Rr]ule|limits \(λ\/10\)|tr = λ\/10/,
        'a digital edge is judged by delay against rise time'],
    [/v<sub>p<\/sub> \/ 10|tr × vp \/ 10|rise_time × v \/ 6/, 'critical length is tr / (2 × tpd)'],
    [/Best for mixed-signal/i, 'explain the stackup trade-off'],
    [/3W Rule:|\(3W\)|3× trace width away/i, 'spacing is judged against height above the plane'],
    [/Guard traces:<\/strong> Ground traces|Use guard traces around|<td>Guard traces, distance|(with|spacing,|use) ground guard|ground guard ring/i,
        'a guard trace is a last resort'],
    [/Avoid (90°|right-angle) (corners|bends)/i, 'a 90° corner is harmless at ordinary trace widths']
];
for (const [pattern, why, allowed = []] of BANNED) {
    for (const f of files) {
        if (allowed.some(a => f.includes(a))) continue;
        const m = pattern.exec(read(f));
        if (m) failures.push(`${f}: "${m[0]}" - ${why}`);
    }
}

// The wording that replaces it, where a reader meets the topic first.
for (const [f, pattern, what] of [
    [lesson('14', '03'), /AGND and DGND pins both go straight to the one plane/, 'converter ground pins'],
    [lesson('10', '03'), /Sig \/ GND \/ GND \/ Sig/, 'the alternative four-layer stackup'],
    [lesson('10', '03'), /target impedance, Z = allowed ripple ÷ current step/, 'how to size decoupling'],
    [lesson('10', '06'), /t<sub>r<\/sub> \/ \(2 × t<sub>pd<\/sub>\)/, 'the critical length formula'],
    [lesson('24', '09'), /Lcrit = tr \/ \(2 × tpd\)/, 'the critical length formula'],
    [lesson('24', '06'), /low[- ]frequency/i, 'the limit of star grounding']
]) check(f, () => assert.match(read(f), pattern, `missing ${what}`));

if (failures.length) {
    console.error(`FAIL - ${failures.length} layout rules disagree:`);
    for (const f of failures) console.error('  ' + f);
    process.exit(1);
}
console.log(`PASS - grounding, critical length, decoupling, stackup and spacing advice agree in ${files.length} files.`);

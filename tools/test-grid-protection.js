#!/usr/bin/env node
'use strict';

// Module 27, lessons 7 to 10: overcurrent, distance and differential, the
// substation, and distribution. The figures are typed by hand or come from the
// page's calculators. Each one is worked out again here from its own formula,
// so a lesson and its test cannot be wrong together. Statements that a source
// check found wrong are listed too, so they cannot come back.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const file = n => `lessons/module-27/lesson-${n}.html`;
const raw = n => fs.readFileSync(path.join(ROOT, file(n)), 'utf8');
const plain = html => html.replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&minus;|−/g, '-').replace(/&ndash;|–/g, '-').replace(/&times;/g, '×').replace(/&asymp;/g, '≈')
    .replace(/&Omega;/g, 'Ω').replace(/&radic;/g, '√').replace(/&sup2;/g, '²').replace(/&deg;/g, '°').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const page = n => ({ n, html: raw(n), text: plain(raw(n)), run: render(path.join(ROOT, file(n))) });
let checked = 0;

const out = (p, id) => p.run.document.getElementById(id).textContent;
const num = s => parseFloat(String(s).replace(/,/g, '').replace('−', '-'));
function set(p, id, value) {
    const el = p.run.document.getElementById(id);
    el.value = String(value);
    const handlers = el._listeners.get('input') || [];
    assert(handlers.length, `${p.n}: ${id} has no input handler`);
    for (const fn of handlers) fn();
}
function close(got, want, tol, what) {
    checked++;
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
}
/* Every captured number must equal the calculated one at the precision printed. */
function figures(p, pattern, ...want) {
    const found = pattern.exec(p.text);
    assert(found, `${p.n}: not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `${p.n}: captures in ${pattern}`);
    want.forEach((value, i) => {
        const shown = found[i + 1].replace(/,/g, '').replace(/\.$/, ''), places = (shown.split('.')[1] || '').length;
        checked++;
        assert.strictEqual(Number(shown), Number(value.toFixed(places)), `${p.n}: ${pattern} prints ${shown}, calculated ${value}`);
    });
}
const says = (p, ...patterns) => patterns.forEach(x => { checked++; assert.match(p.text, x, `${p.n}: missing ${x}`); });
const gone = (p, ...patterns) => patterns.forEach(x => {
    checked++;
    assert.doesNotMatch(p.html, x, `${p.n}: old text is back: ${x}`);
    assert.doesNotMatch(p.text, x, `${p.n}: old text is back: ${x}`);
});
const links = (p, ...urls) => urls.forEach(u => { checked++; assert(p.html.includes(`href="${u}" target="_blank" rel="noopener"`), `${p.n}: no link to ${u}`); });
const rad = Math.PI / 180, root3 = Math.sqrt(3);

// ---------- 27-07 overcurrent ----------
{
    const p = page('07');
    // IEEE C37.112 equation with the printed constants.
    const trip = (m, td, A, B, e) => td * (A / (m ** e - 1) + B);
    const very = (i, pickup, td) => trip(i / pickup, td, 19.61, 0.491, 2);
    figures(p, /pickup 200 A, TD = 2, fault 2,000 A\..*?\[0\.198 \+ 0\.491\] = ([\d.]+) s/, very(2000, 200, 2));
    figures(p, /0\.25 \+ 0\.30 = ([\d.]+) s/, 0.25 + 0.30);
    close(num(out(p, 'oc-t1')), very(3000, 200, 1), 0.0006, '07 downstream time');
    close(num(out(p, 'oc-t2')), very(3000, 400, 3), 0.0006, '07 upstream time');
    close(num(out(p, 'oc-cti')), very(3000, 400, 3) - very(3000, 200, 1), 0.0011, '07 margin');
    close(num(out(p, 'oc-worst')), very(20000, 400, 3) - very(20000, 200, 1), 0.002, '07 worst margin');
    assert.match(out(p, 'oc-note'), /at 19,\d{3} A/, `07: the note rounds the current away: ${out(p, 'oc-note')}`);

    // The calculator's defaults must follow the lesson's own pickup rule.
    figures(p, /A and \d+ A defaults in the calculator above are (\d+)% of a 100 A and a 200 A peak load/, 100 * 200 / 100);
    // An upstream relay that picks up first is never coordinated, whatever the margin above both pickups.
    const start = ['oc-pu1', 'oc-td1', 'oc-pu2', 'oc-td2'].map(id => [id, p.run.document.getElementById(id).value]);
    for (const [pu1, pu2] of [[800, 500], [400, 400]]) {
        set(p, 'oc-pu1', pu1); set(p, 'oc-td1', 0.5); set(p, 'oc-pu2', pu2); set(p, 'oc-td2', 10);
        checked++; assert.match(out(p, 'oc-note'), /^MISCOORDINATED/, `07: pickups ${pu1} A and ${pu2} A`);
    }
    start.forEach(([id, v]) => set(p, id, v));
    assert.strictEqual(num(p.run.document.getElementById('oc-pu1').value), 200);
    assert.strictEqual(num(p.run.document.getElementById('oc-pu2').value), 400);
    says(p, /200-400% of full load/, /50% of load current/, /no breaker to wait for/, /0\.1-0\.3 s of safety margin, plus 0\.1 s/,
        /It contains no breaker time/, /Lesson 14/);
    gone(p, /125(&ndash;|-)150%/, /10(&ndash;|-)20% of the phase/, /Load is balanced/, /2(&ndash;|-)3(&times;|×)\s+normal/, /more outages are caused/,
        /most common cause of a breaker/, /entire\s+reason breaker-failure/, /most common and most consequential/, /fuse melt-time scatter/);
    links(p, 'https://store.gegridsolutions.com/faq/Documents/735_737/GET-6450.pdf', 'https://selinc.com/api/download/6387',
        'https://www.nerc.com/pa/RAPA/PA/Performance%20Analysis%20DL/NERC_SOR_2025_Technical_Assessment.pdf');
}

// ---------- 27-08 distance, differential, breaker failure ----------
{
    const p = page('08');
    const reach = 0.85 * Math.hypot(15, 45);
    figures(p, /0\.85\(15 \+ j45\) = ([\d.]+) \+ j([\d.]+) Ω primary, magnitude ([\d.]+) Ω/, 0.85 * 15, 0.85 * 45, reach);
    figures(p, /\(120\/1200\) = ([\d.]+) Ω secondary/, reach * (600 / 5) / 1200);
    close(num(out(p, 'd-r1s')), 47.4 * 0.85 * 120 / 1200, 0.001, '08 secondary setting');
    // Load alone enters the zone 3 circle at 160%, as the "try this" box says.
    const inCircle = load => {
        const z = 50 * 1.9 / load, d = 50 * 1.85;
        return z <= d * Math.cos((72 - 25) * rad);
    };
    assert(inCircle(1.6) && !inCircle(1), '08: the load encroachment demonstration');
    set(p, 'rx-fault', 0); set(p, 'rx-load', 160);
    assert.match(out(p, 'rx-note'), /LOAD ENCROACHMENT/, '08: load at 160% should enter a zone');
    // Breaker failure: worked example for a three-cycle breaker.
    figures(p, /3 cycles \+ 1\.5 cycles \+ 2 cycles = ([\d.]+) cycles/, 3 + 1.5 + 2);
    figures(p, /about ([\d.]+) cycles, or ([\d.]+) s at 60 Hz/, 13.47, 13.47 / 60);
    figures(p, /18-24 cycles at 60 Hz, or ([\d.]+)-([\d.]+) s/, 18 / 60, 24 / 60);
    says(p, /Relay operating time/, /plus 2-3 cycles for the breaker/, /moves in toward the origin/);
    gone(p, /Clearing time/, /clears in one to two cycles/, /cleared instantaneously/, /walks out along/, /guarantees it never/, /8(&ndash;|-)10 cycles/);
    // Both tools and the drawing use one set of reaches: 85, 130 and 185% of the line.
    for (const [at, zone] of [[60, /Zone 1/], [100, /Zone 2/], [130, /Zone 2/], [140, /Zone 3/], [160, /Zone 3/]]) {
        set(p, 'd-fault', at); checked++; assert.match(out(p, 'd-resp'), zone, `08: first tool at ${at}%`);
        set(p, 'rx-load', 0); set(p, 'rx-rf', 0); set(p, 'rx-fault', at); checked++; assert.match(out(p, 'rx-zone'), zone, `08: R-X plane at ${at}%`);
    }
    set(p, 'rx-fault', 0); set(p, 'rx-load', 100); set(p, 'rx-rf', 10);
    checked++; assert.doesNotMatch(out(p, 'rx-note'), /Fault resistance has/, '08: load alone is not a resistive fault');
    says(p, /traditional blocking threshold is 15-20%/, /commonly 25-40%/, /temporary/);
    gone(p, /Most transmission faults are/, /&asymp; 3 cycles \+ 5 cycles/, /typically 25(&ndash;|-)40%/, /typically &gt;15/);
    links(p, 'https://selinc.com/api/download/6387', 'https://selinc.com/api/download/106192', 'https://selinc.com/api/download/102558',
        'https://selinc.com/api/download/102550', 'https://selinc.com/api/download/8484');
}

// ---------- 27-09 substations ----------
{
    const p = page('09');
    figures(p, /relay decision \(~1 cycle\) \+ breaker interruption \(2-3 cycles\) ≈ (\d+)-(\d+) cycles/, 1 + 2, 1 + 3);
    const continuous = 145 / root3, fault = 1.4 * continuous;
    figures(p, /145\/√3 = ([\d.]+) kV/, continuous);
    says(p, /breaker maintenance drops its own circuit/, /does not chop fault current/, /part of the fault current that returns through the earth/);
    gone(p, /any breaker maintenance takes the whole station/, /I<sub>f<\/sub> &times;/);
    figures(p, /X\/R = 20, 8\/\(1 \+ 20\) leaves about ([\d.]+) Ω/, 8 / 21);
    figures(p, /98 kV, below the roughly (\d+) kV/, fault);
    assert(98 > continuous && 98 < fault, '09: the arrester example no longer separates the two checks');
    figures(p, /138,000\/√3 = ([\d,]+) V, and a 1,200:1 transformer turns that into ([\d.]+) V, a (\d+) V base/, 138000 / root3, 138000 / root3 / 1200, 138000 / 1200);
    figures(p, /800\/100 = (\d+) Ω/, 800 / 100);
    figures(p, /by about (\d+)%, which can be/, 100 * (Math.SQRT2 - 1));
    close(num(out(p, 'ic-margin')), 100 * (650 / 330 - 1), 0.5, '09 protective margin');
    close(num(out(p, 'ic-vlg')), continuous, 0.05, '09 highest normal voltage');
    close(num(out(p, 'ic-tov')), fault, 0.05, '09 fault overvoltage');
    assert.match(out(p, 'ic-mcheck'), /≥ 83\.7 kV — OK/);
    assert.match(out(p, 'ic-note'), new RegExp(`${(fault / 84).toFixed(2)} times the MCOV`));
    // 80 kV covers the nominal 79.7 kV but not the highest running voltage.
    set(p, 'ic-mcov', 80);
    assert.match(out(p, 'ic-mcheck'), /TOO LOW/, '09: 80 kV must fail on a 138 kV system');
    set(p, 'ic-mcov', 98);
    assert.match(out(p, 'ic-mcheck'), /OK/, '09: 98 kV must pass');
    // Highest running voltages in PJM's design criteria, and its arresters.
    for (const [nominal, highest, mcov] of [[115, 121, 84], [138, 145, 98], [230, 242, 144], [345, 362, 209], [500, 550, 318]]) {
        set(p, 'ic-sys', nominal); set(p, 'ic-mcov', mcov);
        close(num(out(p, 'ic-vlg')), highest / root3, 0.05, `09 highest voltage at ${nominal} kV`);
        assert.match(out(p, 'ic-mcheck'), /OK/, `09: the ${nominal} kV arrester should pass`);
    }
    set(p, 'ic-sys', 12.47);
    close(num(out(p, 'ic-vlg')), 12.47 * 1.05 / root3, 0.05, '09 highest voltage at 12.47 kV');
    const bil = /<td>345 kV<\/td><td>(\d+)&ndash;(\d+)<\/td>/.exec(p.html);
    assert(bil && +bil[1] === 1050 && +bil[2] === 1300, '09: 345 kV BIL');
    says(p, /145 kV/, /report their yearly emissions/, /IEEE C62\.82\.2-2022/, /3 to 6/, /Lesson 14/);
    gone(p, /4(&ndash;|-)5 cycles/, /1313\.1/, /\(IEEE 1313\)/, /leak monitoring is mandatory/, /every relay setting/, /now reaching 72/, /1175/,
        /<em>including<\/em> the temporary/, /765, 500 and 345/, /one of the few/);
    links(p, 'https://standards.ieee.org/ieee/C62.82.2/5038/', 'https://www.pjm.com/-/media/planning/design-engineering/maac-standards/section-iii-sub-bus-config.ashx',
        'https://www.ecfr.gov/api/versioner/v1/full/2026-11-01/title-40.xml?part=98&amp;subpart=DD');
}

// ---------- 27-10 distribution ----------
{
    const p = page('10');
    const R = 0.127, X = 0.594;             // ohm per mile: Drake at 50 °C, phases 5 ft apart
    close(X, 0.2794 * Math.log10(5 / 0.0375), 0.0005, '10 reactance at 5 ft spacing');
    const feeder = (kv, mw, pf, miles) => {
        // Constant-power load: repeat V = Vs - Z conj(S/V) until the far-end voltage settles.
        const s = Math.sqrt(1 - pf * pf), vs = kv * 1e3 / root3, P = mw * 1e6 / 3, Q = P * s / pf, r = R * miles, x = X * miles;
        const fed = vs * vs >= 2 * (r * P + x * Q + Math.hypot(r, x) * Math.hypot(P, Q));
        let a = vs, b = 0;
        for (let i = 0; fed && i < 4000; i++) {
            const m = a * a + b * b, ia = (P * a + Q * b) / m, ib = (P * b - Q * a) / m;
            [a, b] = [vs - (r * ia - x * ib), -(r * ib + x * ia)];
        }
        const far = Math.hypot(a, b), amps = P / pf / far, volts = vs - far, pct = 100 * volts / vs;
        return { fed, amps, volts, pct, end: 120 * (1 - pct / 100), share: 100 * X * s / (R * pf + X * s) };
    };
    const tan = pf => Math.sqrt(1 - pf * pf) / pf;
    const caps = (kw, pf) => kw * (tan(pf) - tan(0.95));
    const shown = p.run.document, def = ['ds-v', 'ds-p', 'ds-pf', 'ds-len'].map(id => num(shown.getElementById(id).value));
    const low = feeder(...def), fixed = feeder(def[0], def[1], 0.95, def[3]);
    const agrees = (want, what) => {
        close(num(out(p, 'ds-i')), want.amps, 0.51, `10 current, ${what}`);
        close(num(out(p, 'ds-vd')), want.volts, 0.51, `10 drop in volts, ${what}`);
        close(num(/\(([\d.]+)%\)/.exec(out(p, 'ds-vd'))[1]), want.pct, 0.006, `10 drop in percent, ${what}`);
        close(num(out(p, 'ds-v120')), want.end, 0.051, `10 end voltage, ${what}`);
    };
    agrees(low, 'defaults');
    close(num(out(p, 'ds-cap')), caps(3000, 0.9), 0.51, '10 capacitors');
    // The default has to show a feeder that fails, and that capacitors rescue.
    assert(low.end < 114 && low.pct > 5 && fixed.end > 114 && fixed.pct < 5, '10: the default case no longer teaches the fix');
    assert.match(out(p, 'ds-note'), /below ANSI C84\.1 Range A/);
    assert.match(out(p, 'ds-note'), new RegExp(`${low.share.toFixed(0)}% of the drop is I·X`));
    figures(p, /drops ([\d.]+)% and ends at ([\d.]+) V.*?takes (\d+) kVAr.*?falls to ([\d.]+)% and the end voltage rises to ([\d.]+) V/,
        low.pct, low.end, caps(3000, 0.9), fixed.pct, fixed.end);
    set(p, 'ds-pf', 0.95); agrees(fixed, 'corrected');
    set(p, 'ds-pf', 1); agrees(feeder(def[0], def[1], 1, def[3]), 'unity power factor');
    assert.doesNotMatch(out(p, 'ds-note'), /VArs help more/, '10: at unity power factor capacitors are no help');
    // Sweep the controls: a real answer or a plain statement that there is none, never a negative voltage.
    const classes = [.../<select id="ds-v">([\s\S]*?)<\/select>/.exec(p.html)[1].matchAll(/value="([\d.]+)"/g)].map(m => Number(m[1]));
    assert(classes.length >= 3, '10: primary voltages'); let stuck = 0, solved = 0;
    for (const kv of classes) for (const mw of [0.5, 3, 8, 15]) for (const pf of [0.7, 0.9, 1]) for (const miles of [0.5, 7, 25]) {
        set(p, 'ds-v', kv); set(p, 'ds-p', mw); set(p, 'ds-pf', pf); set(p, 'ds-len', miles);
        const want = feeder(kv, mw, pf, miles), where = `${kv} kV, ${mw} MW, pf ${pf}, ${miles} mi`;
        if (!want.fed) { stuck++; checked++; assert.match(out(p, 'ds-note'), /cannot deliver this load/, where); assert.strictEqual(out(p, 'ds-v120'), 'no solution', where); }
        else if (want.end > 75) { solved++; agrees(want, where); }
        else { solved++; checked++; assert(num(out(p, 'ds-v120')) > 0, where); }
    }
    assert(stuck > 10 && solved > 40, `10: sweep saw ${stuck} without and ${solved} with a solution`);
    set(p, 'ds-v', def[0]); set(p, 'ds-len', def[3]);
    // Large values must not collapse to "2k".
    set(p, 'ds-pf', 0.8); set(p, 'ds-p', 4);
    assert.strictEqual(out(p, 'ds-cap'), '1,685 kVAr');
    figures(p, /= ([\d,]+) kVAr ?, so a standard/, caps(4000, 0.8));
    // Conductor: the table value, and the phase spacing the reactance implies.
    figures(p, /([\d.]+) Ω\/mi at a 50 °C/, 5.28 * (0.0219 + 0.0262) / 2);
    const perMile = 2 * Math.PI * 60 * 2e-7 * 1609.344;
    figures(p, /phases about (\d+) ft apart/, 0.0372 * Math.exp(X / perMile));

    const customers = [[50000, 120], [10000, 360], [200000, 30]], served = 500000;
    const hit = customers.reduce((a, [n]) => a + n, 0), minutes = customers.reduce((a, [n, t]) => a + n * t, 0);
    figures(p, /SAIFI = ([\d.]+) ?\./, hit / served);
    figures(p, /SAIDI = ([\d.]+) min/, minutes / served);
    figures(p, /CAIDI = 31\.2\/0\.52 = (\d+) min/, minutes / hit);
    assert(customers.every(([, t]) => t > 5), '10: the examples must be sustained interruptions');
    const ratio = 12.47 / 4.16;
    figures(p, /\(12\.47\/4\.16\)² = ([\d.]+)/, ratio ** 2);
    assert(Math.round(ratio) === 3 && Math.round(ratio ** 2) === 9, '10: one third and one ninth');
    says(p, /volts dropped fall only to one third/, /108-126 V/, /104-127 V/, /longer than (five|5) minutes/, /up to 45%/, /up to 51%/,
        /Everyone beyond the recloser/, /from the source to the bank/, /over 90 percent/);
    gone(p, /0\.259/, /0\.734/, /16 ft/, /110(&ndash;|-)125 V/, /106(&ndash;|-)127 V/, /SAIFI barely moves/, /rather than a SAIFI/, /drifted toward/, /raising voltage upstream/,
        /one ninth the voltage/, /1,684/, /vegetation management first/, /converted almost everywhere/, /almost all outages/, /Every distribution voltage/);
    links(p, 'https://www.energy.gov/sites/prod/files/2016/10/f33/Fault_Location_Impact_Duration_Dec_2014.pdf',
        'https://www.pacificpower.net/content/dam/pcorp/documents/en/pp-rmp/power-quality-standards/1C_2_1_PF.pdf');
}

console.log(`PASS - ${checked} figures, statements and links in lessons 27-07 to 27-10 check out.`);

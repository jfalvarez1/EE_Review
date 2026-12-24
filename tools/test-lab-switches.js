#!/usr/bin/env node
/**
 * test-lab-switches - a transistor in a build table has to be able to do its job.
 *
 * Why this exists
 * ---------------
 * Circuit Toy started a new NMOS or PMOS at W/L = 10 when this was written. That
 * part is about 100 ohm when fully on. Seventeen labs told the reader to place "NMOS" and switch a
 * load of a few ohm, or a converter, with it. Built exactly as written they do
 * not switch: the 5.98 ohm load in 06-23 sees almost nothing, and the output
 * stage in 07-03, which the page says reaches 3.0 to 3.25 V, stops at 1.6 V.
 * The other checks could not see it, because the table was wired correctly and
 * every part had a name.
 *
 * Every table with a MOSFET is listed here by lesson, either under SWITCHES or
 * under DEFAULT_IS_FINE. A new one fails until somebody has decided which it is.
 *
 *   SWITCHES         must state W/L, and the on-resistance that gives must stay
 *                    under the stated limit. The page must also tell the reader
 *                    the size, the drive and the resistance, and they must agree.
 *                    ROWS holds the drive and the load that the limit is for.
 *   DEFAULT_IS_FINE  the starting part is right. Where it still works as a
 *                    switch, its on-resistance must be small against the load.
 *
 * The model below is the one each page tells the reader to enter: NMOS Vth 0.7 V
 * and KP 110 uA/V^2, PMOS Vth -0.7 V and KP 50 uA/V^2. Circuit Toy's own
 * starting values are the same today (W/L = 10), but its models are still being
 * improved, so a lab under SWITCHES has to state all three.
 *
 * No page states lambda. Circuit Toy starts its MOSFETs as ideal parts, which
 * ignore it, and a SPICE level 1 model starts at 0. A part that is not ideal has
 * 0.04 /V. So every promised reading has to hold for both.
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.dirname(__dirname);
const KP = { NMOS: 110e-6, PMOS: 50e-6 }, VTH = 0.7, LAMBDAS = [0, 0.04], START = 10;
const onResistance = (kind, size, vgs) => 1 / (KP[kind] * size * (vgs - VTH));

// vgs: volts between gate and source when on. limit: the most ohms the lab can stand, one twentieth of what it switches.
const SWITCHES = {
    '06-11#1': { vgs: 10, limit: 10 / 20 },                 // 10 ohm load, on the source
    '06-12#1': { vgs: 10, limit: 10 / 20 },
    '06-13#1': { vgs: 10, limit: 10 / 20 },
    '06-17#1': { vgs: 10, limit: 5 / 20 },
    '06-23#1': { vgs: 5, limit: 0.021 },                    // the page works with a 20 milliohm switch
    '07-03#1': { vgs: 3.3, limit: 1000 / 20 },              // the page expects 3.0 to 3.25 V from 3.3 V
    '09-04#1': { vgs: 5, limit: 100 / 20 },                 // discharges C1 through R2, 10 kilohm and 100 ohm in an experiment
    '12-12#1': { vgs: 10, limit: 10 / 20 },
    '13-01#1': { vgs: 9, limit: 4 / 0.5 / 20, short: true }, // pass transistor, 9 V to 5 V, load steps to 500 mA
    '13-01#2': { vgs: 5, limit: 100 / 20, short: true },    // pass transistor inside a question, 9 V to 5 V
    '13-03#1': { vgs: 10, limit: 5 / 1.2 / 20 },            // 5 V in, over 1.2 A in the inductor
    '13-04#1': { vgs: 12, limit: 170 / 0.42 / 20 },         // 170 V in, 0.42 A at the end of the pulse
    '14-05#1': { vgs: 5, limit: 3.7 / 0.95 / 20 },          // 3.7 V in, about 0.95 A in both inductors
    '14-12#1': { vgs: 3.3, limit: 12 / 20 },
    '15-03#1': { vgs: 3.7, limit: 1 / 20 },
    '16-04#1': { vgs: 12, limit: 8 / 20 },
    '20-07#1': { vgs: 3.3, limit: 2200 / 20 },              // 3.3 V bus, low level below 0.4 V
    '26-01#1': { vgs: 12, limit: 0.5 / 20 },                // 0.5 ohm winding
    '26-02#1': { vgs: 10, limit: 12 / 2.5 / 20 },           // 12 V in, 2.5 A mean
    '15-02#1': { vgs: 5, limit: 10 / 20, quiet: true },     // these three already had a size and their own words
    '15-06#1': { vgs: 12, limit: 0.02, quiet: true },
    '20-10#1': { vgs: 3.3, limit: 2200 / 20, quiet: true }, // pulls a 2.2 kilohm bus line low
    '24-01#1': { vgs: 5, limit: 1, short: true },
    '24-03#1': { vgs: 5, limit: 1, quiet: true }
};
/* The rows that set the drive and the load. The limits above only hold for these, so the page may not change them alone. */
const ROWS = {
    '06-11#1': ['VCC | Voltage source | 12 V DC', 'VIN | Voltage source | pulse 0 V to 10 V', 'RL | Resistor | 10 Ω | between out and ground'],
    '06-12#1': ['VGATE | Voltage source | pulse 0 V to 10 V', 'RLOAD | Resistor | 10 Ω'],
    '06-13#1': ['VDRV | Voltage source | pulse 0 V to 10 V', 'RL | Resistor | 10 Ω'],
    '06-17#1': ['VDRV | Voltage source | pulse 0 V to 10 V', 'RL | Resistor | 5 Ω'],
    '06-23#1': ['VDD | Voltage source | 12 V DC', 'VGATE | Voltage source | pulse 12 V to 7 V', 'RLOAD | Resistor | 5.98 Ω'],
    '07-03#1': ['VDD | Voltage source | 3.30 V DC', 'RLOAD | Resistor | 1 kΩ'],
    '09-04#1': ['VCC | Voltage source | 5 V DC', 'R1 | Resistor | 10 kΩ', 'R2 | Resistor | 10 kΩ'],
    '12-12#1': ['VDRV | Voltage source | pulse 0 V to 10 V', 'RLOAD | Resistor | 10 Ω'],
    '13-01#1': ['VIN | Voltage source | 9 V DC', 'R1 | Resistor | 30 kΩ', 'R2 | Resistor | 10 kΩ', 'ILOAD | Current source | pulse 100 mA to 500 mA'],
    '13-01#2': ['VIN | Voltage source | 9 V DC', 'R1 | Resistor | 30 kΩ', 'R2 | Resistor | 10 kΩ', 'RLOAD | Resistor | 100 Ω'],
    '13-03#1': ['VIN | Voltage source | 5 V DC', 'VGATE | Voltage source | pulse 0 V to 10 V', 'RLOAD | Resistor | 24 Ω'],
    '13-04#1': ['VIN | Voltage source | 170 V DC', 'VGATE | Voltage source | pulse 0 V to 12 V', 'LK | Inductor | 20 µH', 'LM | Inductor | 480 µH'],
    '14-05#1': ['Vin | Voltage source | 3.70 V DC', 'Vpwm | Voltage source | pulse 0 V to 5 V', 'Rload | Resistor | 6.60 Ω'],
    '14-12#1': ['C1 | Capacitor | 2200 µF, initial condition 1.2 V', 'R1 | Resistor | 12 Ω', 'VGATE | Voltage source | pulse 0 V to 3.3 V, delay 10 ms, width 1 s'],
    '15-03#1': ['Vcell | Voltage source | 3.70 V DC', 'Rsense | Resistor | 20 mΩ', 'Rload | Resistor | 1 Ω'],
    '16-04#1': ['VDD | Voltage source | 12 V DC', 'VSS | Voltage source | -12 V DC', 'VGATE_H | Voltage source | pulse 0 V to -12 V', 'VWINDOW | Voltage source | pulse 0 V to 12 V', 'RSPK | Resistor | 8 Ω'],
    '20-07#1': ['VCC1 | Voltage source | 3.30 V DC', 'RP1 | Resistor | 2.20 kΩ', 'VGATE | Voltage source | pulse 3.30 V to 0 V'],
    '26-01#1': ['VLOGIC | Voltage source | 12 V DC', 'VPWM_H | Voltage source | pulse 0 V to 12 V', 'VPWM_L | Voltage source | pulse 0 V to 12 V', 'Rmotor | Resistor | 500 mΩ'],
    '26-02#1': ['VIN | Voltage source | 12 V DC', 'Vpwm | Voltage source | pulse 0 V to 10 V', 'Rload | Resistor | 30 Ω'],
    '15-02#1': ['Ven1 | Voltage source | 5 V DC', 'Rbal1 | Resistor | 10 Ω'],
    '15-06#1': ['V_dsg | Voltage source | 12 V DC', 'V_chg | Voltage source | 12 V DC', 'R_load | Resistor | 2 Ω'],
    '20-10#1': ['RP_SDA | Resistor | 2.20 kΩ', 'RP_SCL | Resistor | 2.20 kΩ', 'VSCL_DRV | Voltage source | pulse 3.30 V to 0 V', 'VSDA_DRV | Voltage source | pulse 3.30 V to 0 V'],
    '24-01#1': ['VIN | Voltage source | 12 V DC', 'D1 | Diode | Zener Diode, 5.1 V', 'RLOAD | Resistor | 12 Ω'],
    '24-03#1': ['VDRIVE | Voltage source | 10 V DC', 'RLOAD | Resistor | 24 Ω']
};
const DEFAULT_IS_FINE = {
    '02-04#1': { vgs: 5, load: 4700 },                      // pulls the output of the Schmitt trigger down
    '06-01#1': 'the curves of the starting part are the subject', '06-01#2': 'same', '06-01#3': 'same', '06-01#4': 'same', '06-01#5': 'same', '06-01#6': 'same',
    '06-07#1': 'body effect at a fixed size', '06-08#1': 'small-signal amplifier at a fixed size', '06-09#1': 'current mirrors at a fixed size', '06-10#1': 'inverter with no load current',
    '08-08#1': { vgs: 5, load: 100e3 }, '09-03#1': 'inverter biased by its own 1 megohm feedback',
    '17-02#1': 'charges a capacitor, no steady current', '17-03#1': 'charges a capacitor, no steady current',
    '20-01#1': { vgs: 3.3, load: 4700 }
};

const plain = s => s.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&Omega;/g, 'Ω').replace(/&minus;/g, '-').replace(/&micro;/g, 'µ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
/* Every build table that holds a MOSFET: its rows as { part, kind, size }, with the page around it. */
function tablesOf(html) {
    const found = [];
    for (const t of html.matchAll(/<table[\s\S]*?<\/table>/g)) {
        const rows = [...t[0].matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => plain(c[1])));
        const fets = rows.filter(r => r.length === 4 && /\bdrain\b/i.test(r[3]) && /\b[NP]MOS\b|MOSFET/.test(r[1] + ' ' + r[2])).map(r => {
            const kind = /PMOS/.test(r[1] + ' ' + r[2]) ? 'PMOS' : 'NMOS', size = /W\/L = (\d+)/.exec(r[2]), same = /^Same as (\w+)$/.exec(r[2]);
            return { part: r[0], kind, size: size && Number(size[1]), same: same && same[1] };
        });
        fets.filter(f => f.same).forEach(f => { const o = fets.find(q => q.part === f.same); assert(o, `${f.part} copies ${f.same}, which is not in the table`); f.size = o.size; });
        if (fets.length) found.push({ fets, table: rows.map(r => r.join(' | ')).join('\n') });
    }
    return found;
}
/* The first thing wrong with one table, or null. */
function wrong(name, { fets, table }, text) {
    const rule = SWITCHES[name];
    if (!rule) {
        const fine = DEFAULT_IS_FINE[name];
        if (!fine) return 'not listed. Decide whether the starting part can do this job';
        if (typeof fine === 'object') for (const f of fets) if (onResistance(f.kind, f.size || START, fine.vgs) > fine.load / 10) return `${f.part} is too weak for ${fine.load} ohm`;
        return null;
    }
    for (const row of ROWS[name]) if (!`\n${table}`.includes(`\n${row}`)) return `the table no longer has "${row}", and the size was chosen for that`;
    for (const f of fets) {
        if (!f.size) return `${f.part} has no W/L, so it is built at W/L = ${START}: ${onResistance(f.kind, START, rule.vgs).toFixed(0)} ohm when on`;
        const r = onResistance(f.kind, f.size, rule.vgs);
        if (r > rule.limit) return `${f.part} is ${r.toPrecision(2)} ohm when on, over the ${rule.limit.toPrecision(2)} ohm this lab can stand`;
    }
    if (rule.quiet) return null;
    if (rule.short) {
        const [f] = fets, want = `Give the ${f.kind} Vth = ${f.kind === 'PMOS' ? '−' : ''}${VTH} V, µCox = ${Math.round(KP[f.kind] * 1e6)} µA/V² and W/L = ${f.size}.`;
        // Two labs on one page each need the sentence, so it has to be there twice.
        const labs = Object.keys(SWITCHES).filter(n => SWITCHES[n].short && n.split('#')[0] === name.split('#')[0]).length;
        return text.split(want).length > labs ? null : `the text does not say "${want}" once for each lab`;
    }
    const told = [...text.matchAll(/Give (?:the|both) ([NP]MOS)(?: transistors)? Vth = (−?)([\d.]+) V, µCox = (\d+) µA\/V² and W\/L = (\d+)\. With ([\d.]+) V between gate and source, (?:it|each one) is then about ([\d.]+) (m?)Ω when on/g)]
        .map(m => ({ kind: m[1], down: m[2] === '−', vth: +m[3], kp: +m[4], size: +m[5], vgs: +m[6], r: m[7] * (m[8] ? 1e-3 : 1) }));
    for (const f of fets) {
        const t = told.find(q => q.kind === f.kind);
        if (!t) return `the text does not tell the reader how to set ${f.part}`;
        if (t.vth !== VTH || t.down !== (f.kind === 'PMOS') || Math.abs(t.kp * 1e-6 / KP[f.kind] - 1) > 1e-9) return `the text gives ${f.part} another threshold or KP than this model`;
        if (t.size !== f.size) return `the text says W/L = ${t.size} for ${f.part}, the table ${f.size}`;
        if (t.vgs !== rule.vgs) return `the text drives ${f.part} with ${t.vgs} V, the lab with ${rule.vgs} V`;
        if (Math.abs(t.r / onResistance(f.kind, f.size, rule.vgs) - 1) > 0.06) return `the text says ${t.r} ohm for ${f.part}, the model gives ${onResistance(f.kind, f.size, rule.vgs).toPrecision(3)}`;
    }
    const small = /At W\/L = (\d+) the ([NP]MOS) would be about (\d+) Ω/.exec(text);
    if (!small) return 'the text does not say what a small transistor would do';
    if (Math.abs(small[3] / onResistance(small[2], small[1], rule.vgs) - 1) > 0.03) return `the text gives the small transistor as ${small[3]} ohm`;
    return null;
}

const pages = new Map(), all = new Map(), faults = [];
for (const folder of fs.readdirSync(path.join(ROOT, 'lessons')).filter(d => /^module-\d+$/.test(d)).sort())
    for (const file of fs.readdirSync(path.join(ROOT, 'lessons', folder)).filter(f => /^lesson-\d+\.html$/.test(f)).sort()) {
        const html = fs.readFileSync(path.join(ROOT, 'lessons', folder, file), 'utf8'), lesson = `${folder.slice(7)}-${file.slice(7, -5)}`;
        tablesOf(html).forEach((found, i) => { all.set(`${lesson}#${i + 1}`, found); pages.set(lesson, plain(html.replace(/' \+\s*'/g, ''))); }); // a sentence in a script may run over several lines
    }
const textOf = name => pages.get(name.split('#')[0]);
for (const [name, found] of all) { const w = wrong(name, found, textOf(name)); if (w) faults.push(`${name}: ${w}`); }
for (const name of [...Object.keys(SWITCHES), ...Object.keys(DEFAULT_IS_FINE)]) if (!all.has(name)) faults.push(`${name}: listed here, but the lesson has no such table`);
assert.deepEqual(Object.keys(ROWS).sort(), Object.keys(SWITCHES).sort());
/* The names on the diodes of 16-04, which tell the reader which way round they go. */
for (const [part, anode, cathode] of [['M1', 'sw', 'vdd'], ['M2', 'vss', 'sw']]) if (!new RegExp(`across ${part} with its anode at ${anode} and its cathode at ${cathode}\\.`).test(textOf('16-04#1'))) faults.push(`16-04#1: the diode across ${part} is not from ${anode} to ${cathode}`);

/* Readings the pages promise, from the same square law solved by halving. */
let LAMBDA;
const drain = (kind, size, vgs, vds) => { const k = KP[kind] * size, vov = vgs - VTH; return vov <= 0 ? 0 : (vds < vov ? k * (vov * vds - vds * vds / 2) : k / 2 * vov * vov) * (1 + LAMBDA * vds); };
const solve = (lo, hi, rising) => { for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (rising(m)) lo = m; else hi = m; } return (lo + hi) / 2; };
const sizeOf = (name, part) => { const f = all.get(name); return (f && (f.fets.find(q => q.part === part) || {}).size) || START; };
const promise = (name, pattern, value, within) => {
    const m = pattern.exec(textOf(name) || '');
    if (!m) faults.push(`${name}: the page no longer says ${pattern}`);
    else if (Math.abs(Number(m[1]) - value) > within) faults.push(`${name}: the page says ${m[1]}, the model gives ${value.toPrecision(4)} with lambda ${LAMBDA}`);
};
for (LAMBDA of LAMBDAS) {
const follower = gate => solve(0, 12, v => drain('NMOS', sizeOf('06-11#1', 'M1'), gate - v, 12 - v) > v / 10);
promise('06-11#1', /V\(out\) stops near ([\d.]+) V/, follower(10), 0.08);
promise('06-11#1', /turns about ([\d.]+) W into heat while it is on/, (12 - follower(10)) * follower(10) / 10, 0.08);
promise('06-11#1', /V\(out\) reaches about ([\d.]+) V/, follower(20), 0.06);
const top = solve(0, 3.3, v => drain('PMOS', sizeOf('07-03#1', 'M1'), 3.3, 3.3 - v) > v / 1000);
if (top < 3 || top > 3.25) faults.push(`07-03#1: the page expects 3.0 to 3.25 V at the top, the model gives ${top.toFixed(2)} V`);
/* 14-12: step the 2200 uF capacitor through 12 ohm and the transistor. gate(v) is the gate voltage. */
const discharge = (gate, until) => { let v = 1.2, t = 0; for (; !until(v, t); t += 1e-5) { const d = solve(0, v, x => (v - x) / 12 > drain('NMOS', sizeOf('14-12#1', 'M1'), gate(v), x)); v -= (v - d) / 12 * 1e-5 / 2200e-6; } return { v, t }; };
promise('14-12#1', /reach 0\.2 V at about ([\d.]+) ms/, 10 + 1e3 * discharge(() => 3.3, (v, t) => v <= 0.2 || t > 0.09).t, 0.1);
promise('14-12#1', /still near ([\d.]+) V after 100 ms/, discharge(v => v, (v, t) => t >= 0.1).v, 0.006);
const pack = solve(0, 3.7, v => { const i = v; const mid = solve(0, 3.7, x => drain('PMOS', sizeOf('15-03#1', 'Mdsg'), 3.7, 3.7 - x) > i); return drain('PMOS', sizeOf('15-03#1', 'Mchg'), mid, mid - v * 1.02) > i; });
promise('15-03#1', /expect about ([\d.]+) A/, pack, 0.006);
promise('15-03#1', /A and ([\d.]+) mV/, pack * 20, 0.06);
promise('15-03#1', /two transistors add about ([\d.]+) mΩ/, 1e3 * (3.7 / pack - 1.02), 0.6);
promise('06-23#1', /close to ([\d.]+) A/, solve(0, 12, v => drain('PMOS', sizeOf('06-23#1', 'M1'), 5, 12 - v) > v / 5.98) / 5.98, 0.05);
promise('20-07#1', /hold the bus at about ([\d.]+) V/, solve(0, 3.3, v => drain('NMOS', START, 3.3, v) < (3.3 - v) / 2200), 0.011);
/* 14-12 also gives the time after the switch closes and the total resistance. 07-03 gives the top level and the loss at 100 ohm. */
promise('14-12#1', /then ([\d.]+) ms through/, 1e3 * discharge(() => 3.3, (v, t) => v <= 0.2 || t > 0.09).t, 0.1);
promise('14-12#1', /ms through ([\d.]+) Ω/, 12 + onResistance('NMOS', sizeOf('14-12#1', 'M1'), 3.3), 0.01);
promise('07-03#1', /is about ([\d.]+) V, and that gives/, top, 0.001);
promise('07-03#1', /and that gives ([\d.]+) Ω/, 1000 * (3.3 - top) / top, 0.5);
const loss = 3.3 - solve(0, 3.3, v => drain('PMOS', sizeOf('07-03#1', 'M1'), 3.3, 3.3 - v) > v / 100);
if (loss < 1 || loss > 1.1 || loss / (3.3 - top) < 8 || loss / (3.3 - top) > 9) faults.push(`07-03#1: the page says a little over 1 V and more than eight times, the model gives ${loss.toFixed(2)} V`);
if (!/more than eight times\s*\. It was about 0\.13 V\. You now lose a little over 1 V/.test(textOf('07-03#1'))) faults.push('07-03#1: the page no longer gives the loss at 100 ohm');
}

/* 24-01 explains its readings with four more numbers. They have to follow from the readings on the same page. */
{
    const page = textOf('24-01#1'), read = r => Number((r.exec(page) || [])[1]);
    const out = read(/node: 'vout', dc: true, expect: '([\d.]+)'/), gs = read(/node: 'gate,vout', dc: true, expect: '-([\d.]+)'/), amps = out / 12;
    for (const [what, said, value, within] of [
        ['current in RGATE', read(/RGATE supplies about ([\d.]+) mA/), (out - gs) / 10, 0.005],
        ['load current', read(/model conducts about ([\d.]+) A through 12 ohm/), amps, 0.005],
        ['channel drop', read(/The channel drops about ([\d.]+) V/), 12 - out, 0.005],
        ['channel resistance', read(/so it acts like ([\d.]+) ohm/), (12 - out) / amps, 0.005]
    ]) if (!(Math.abs(said - value) <= within)) faults.push(`24-01#1: the page gives ${said} for the ${what}, its own readings give ${value.toPrecision(3)}`);
}

if (faults.length) {
    console.log(`FAIL - ${faults.length} problems with transistors in build tables:`);
    faults.forEach(f => console.log('  ' + f));
    process.exit(1);
}

// Taking the size away, or making the part a hundred times weaker, has to be noticed in every one of these labs.
let refused = 0;
for (const name of Object.keys(SWITCHES)) for (let i = 0; i < all.get(name).fets.length; i++) for (const size of [null, all.get(name).fets[i].size / 100]) {
    const { fets, table } = all.get(name), weak = fets.map((f, j) => j === i ? { ...f, size } : f);
    assert(wrong(name, { fets: weak, table }, textOf(name)), `${name}: ${fets[i].part} at ${size} was accepted`); refused++;
}
// So has another drive or load: change the last digit of each value the size was chosen for.
for (const name of Object.keys(SWITCHES)) for (const row of ROWS[name]) {
    const { fets, table } = all.get(name), other = row.replace(/(\d)(?=\D*$)/, d => (Number(d) + 1) % 10);
    assert(wrong(name, { fets, table: table.replace(row, () => other) }, textOf(name)), `${name}: "${other}" was accepted`); refused++;
}
assert(wrong('06-02#1', { fets: [{ part: 'M1', kind: 'NMOS', size: 10000 }], table: '' }, ''), 'an unlisted lab was accepted');
for (const name of Object.keys(SWITCHES).filter(n => !SWITCHES[n].quiet && !SWITCHES[n].short)) { assert(wrong(name, all.get(name), textOf(name).replace(/(between gate and source, (?:it|each one) is then about )[\d.]+/g, '$17')), `${name}: a wrong resistance in the text was accepted`); refused++; }
console.log(`PASS - ${all.size} build tables with a MOSFET: ${Object.keys(SWITCHES).length} switch a real load and say how large the transistor must be, ${Object.keys(DEFAULT_IS_FINE).length} work with the starting part. Self-test: ${refused} weak or misdescribed parts and changed drives or loads refused.`);

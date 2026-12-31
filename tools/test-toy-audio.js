#!/usr/bin/env node
/**
 * test-toy-audio - the build tables of the audio circuits, worked out a second time.
 *
 * The numbers in the steps below these tables were measured in Circuit Toy. GitHub has no simulator, so this
 * reads each table back from the page, checks its parts and its connections, and calculates the main numbers
 * again. A step has to print the number that the table gives.
 *
 * A table is found by the comment in front of its card, such as <!-- toy: 16-16 -->.
 *
 *   node tools/test-toy-audio.js                 all lessons
 *   node tools/test-toy-audio.js --dir <folder>  finished pieces in another folder, every table has to be there
 *
 * What it cannot see: a wrong pin of a part that this file does not calculate with, and anything about the window.
 */
'use strict';
const fs = require('fs'), path = require('path'), ROOT = path.dirname(__dirname);
const flag = process.argv.indexOf('--dir'), DIR = flag > 0 ? process.argv[flag + 1] : path.join(ROOT, 'lessons'), ALL = flag > 0;

/* The catalogue lives in check-toy-parts.js. Parts that Circuit Toy has and the catalogue lacks stand here until they are added there. */
const words = fs.readFileSync(path.join(__dirname, 'check-toy-parts.js'), 'utf8').split('const CATALOGUE = {')[1].split('};')[0];
const CATALOGUE = new Set([...words.matchAll(/'([^']+)':/g)].map(m => m[1]).concat('Pulse Current', '555 Timer'));
const PRESETS = new Set(['1N4148', '2N3906', '2N3904', 'TL072']);

// ---------- Reading a table ----------
const plain = html => html.replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0/g, ' ').replace(/&minus;/g, '-').replace(/&Omega;/g, 'Ω').replace(/&micro;/g, 'µ').replace(/&deg;/g, '°').replace(/[\u2060\u200b]/g, '').replace(/\s+/g, ' ').trim();
const SI = { T: 1e12, G: 1e9, M: 1e6, k: 1e3, '': 1, m: 1e-3, 'µ': 1e-6, n: 1e-9, p: 1e-12 };
/* The first number with this unit. */
const read = (s, unit) => { const m = new RegExp('(-?[\\d.,]+) ?([TGMkmµnp]?)' + unit + '(?![A-Za-z])').exec(s); return m ? Number(m[1].replace(/,/g, '')) * SI[m[2]] : NaN; };
const PINS = [[/^between (\S+) and (\S+)$/, 2], [/^from (\S+) to (\S+)$/, 2], [/^from (\S+) into (\S+)$/, 2], [/^\+ input (\S+), - input (\S+), output (\S+), Iabc (\S+)$/, 4], [/^\+ input (\S+), - input (\S+), output (\S+)$/, 3], [/^anode (\S+), cathode (\S+)$/, 2],
    [/^IN (\S+), OUT (\S+), CTL (\S+)$/, 3], [/^pin 1 (\S+), pin 2 (\S+), wiper (\S+)$/, 3], [/^collector (\S+), base (\S+), emitter (\S+)$/, 3], [/^drain (\S+), gate (\S+), source (\S+)$/, 3], [/^output (\S+) to (\S+), sensing (\S+) to (\S+)$/, 4],
    [/^pins VCC (\S+), GND (\S+), TRG (\S+), THR (\S+), OUT (\S+)$/, 5], [/^pins CLK (\S+), RST (\S+), Q0 (\S+), Q1 (\S+), Q2 (\S+) \(Q3 and CY stay free\)$/, 5], [/^pins C (\S+), NC (\S+), CTL (\S+) \(NO stays free\)$/, 3], [/^pins C (\S+), NC (\S+), NO (\S+), CTL (\S+)$/, 4]];
function tableOf(html) {
    const body = /<tbody>([\s\S]*?)<\/tbody>/.exec(html); if (!body) throw new Error('no build table');
    return [...body[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => {
        const raw = [...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1]); if (raw.length !== 4) throw new Error('a row without four cells');
        const [ref, what, value, connect] = raw.map(plain), shape = PINS.map(([re]) => re.exec(connect)).find(Boolean); if (!shape) throw new Error(ref + ': cannot read the connection "' + connect + '"');
        return { ref, what, value, nodes: shape.slice(1).map(n => n === 'ground' ? '0' : n), named: [...raw[2].matchAll(/<span class="mono">([^<]+)<\/span>/g)].map(m => m[1]) };
    });
}
/* The nets that the section tells the reader to look at: V(name) in the first sentence of "What to watch", and the place of each probe in the steps. */
function lookedAt(html) {
    const name = '<span class="mono">[^<]+</span>', places = new RegExp('\\b(?:probes?|one) on (' + name + '(?:(?:,| and|, and) ' + name + ')*)', 'g'), steps = (/<ol>([\s\S]*?)<\/ol>/.exec(html) || ['', ''])[1], watch = (/What to watch:([\s\S]*?)(?:\.\s|<\/p>)/.exec(html) || ['', ''])[1];
    const probed = steps.split(/(?<=[.:])\s|<\/li>/).filter(s => /\bprobes?\b/.test(s)).flatMap(s => [...s.matchAll(places)]).flatMap(m => [...m[1].matchAll(/"mono">([^<]+)</g)].map(n => n[1]));
    return new Set([...probed, ...[...plain(watch).matchAll(/V\((\w+)\)/g)].map(m => m[1])]);
}
function faults(rows, seen) {
    const out = [], uses = {}, holder = {}, refs = new Set();
    for (const r of rows) {
        if (refs.has(r.ref)) out.push(r.ref + ' stands there twice'); refs.add(r.ref);
        for (const n of r.named) if (!CATALOGUE.has(n) && !PRESETS.has(n)) out.push(`${r.ref}: Circuit Toy has no part "${n}"`);
        for (const n of new Set(r.nodes)) { uses[n] = (uses[n] || 0) + 1; holder[n] = r; }
        const unit = { Resistor: 'Ω', Capacitor: 'F', Inductor: 'H' }[r.what]; if (unit && !(read(r.value, unit) > 0)) out.push(r.ref + ': no value in ' + unit);
        if (r.nodes.length === 2 && r.nodes[0] === r.nodes[1]) out.push(r.ref + ' has both ends on ' + r.nodes[0]);
    }
    if (!uses[0]) out.push('nothing is connected to ground');
    /* A net on one part only is a loose end, unless the section tells the reader to look at it. Even then, the part has to have three pins or more, as an op-amp or a pot has. At the free end of a resistor there is nothing to see. */
    for (const [n, k] of Object.entries(uses)) if (k < 2 && !(seen.has(n) && holder[n].nodes.length > 2)) out.push(`the net "${n}" leads to one part only`);
    if (rows.length > 12) out.push(rows.length + ' parts, 12 are the most');
    return out;
}

// ---------- One frequency, small signals ----------
const cx = { add: (a, b) => [a[0] + b[0], a[1] + b[1]], sub: (a, b) => [a[0] - b[0], a[1] - b[1]], mul: (a, b) => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]], div: (a, b) => { const d = b[0] ** 2 + b[1] ** 2; return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d]; } };
const PER_VOLT = 1 / (2 * 8.617333e-5 * 298.15);      // OTA of Circuit Toy: gm = I / 2VT, at 25 degrees, the start value of its Tmp slider
/* Every source except DC ones drives with 1. swap: {ref: value in the unit of the part}, null takes a part out. */
function small(rows, hz, swap = {}) {
    const names = [...new Set(rows.flatMap(r => r.nodes))].filter(n => n !== '0'), at = Object.fromEntries(names.map((n, i) => [n, i])), extra = [], w = 2 * Math.PI * hz, val = (r, unit) => r.ref in swap ? swap[r.ref] : read(r.value, unit);
    const live = rows.filter(r => swap[r.ref] !== null && !(r.what === 'Diode')), more = live.filter(r => /Voltage source|^Op-amp|VCVS/.test(r.what)), size = names.length + more.length, A = Array.from({ length: size }, () => Array.from({ length: size + 1 }, () => [0, 0]));
    const put = (i, j, y) => { if (i !== undefined && j !== undefined) A[i][j] = cx.add(A[i][j], y); }, id = n => n === '0' ? undefined : at[n];
    const join = (a, b, y) => { put(id(a), id(a), y); put(id(b), id(b), y); put(id(a), id(b), [-y[0], -y[1]]); put(id(b), id(a), [-y[0], -y[1]]); };
    for (const r of live) { const [a, b, c, d] = r.nodes, k = names.length + more.indexOf(r);
        if (r.what === 'Resistor') join(a, b, [1 / val(r, 'Ω'), 0]); else if (r.what === 'Capacitor') join(a, b, [0, w * val(r, 'F')]); else if (r.what === 'Inductor') join(a, b, [0, -1 / (w * val(r, 'H'))]);
        else if (r.what === 'Potentiometer') { const R = read(r.value, 'Ω'), s = r.ref in swap ? swap[r.ref] : Number(/at ([\d.]+)%/.exec(r.value)[1]) / 100; join(a, c, [1 / Math.max(R * s, 1e-3), 0]); join(c, b, [1 / Math.max(R * (1 - s), 1e-3), 0]); }
        else if (r.what === 'Voltage source') { put(id(a), k, [1, 0]); put(k, id(a), [1, 0]); A[k][size] = [/ DC$/.test(r.value) ? 0 : 1, 0]; }
        else if (r.what === 'Current source') { if (!/ DC$/.test(r.value) && id(b) !== undefined) A[id(b)][size] = [1, 0]; }
        else if (r.what === 'Op-amp') { put(id(c), k, [1, 0]); put(k, id(a), [1, 0]); put(k, id(b), [-1, 0]); }
        else if (/VCVS/.test(r.what)) { put(id(a), k, [1, 0]); put(k, id(a), [1, 0]); put(k, id(c), [-Number(r.value), 0]); }
        else if (/Transconductance/.test(r.what)) { const g = PER_VOLT * swap.bias; put(id(c), id(a), [-g, 0]); put(id(c), id(b), [g, 0]); join(c, "0", [swap.bias / 1500, 0]); }
        else if (r.what === 'JFET') { const v = swap.VG ?? read(rows.find(x => x.ref === 'VG').value, 'V'), vp = read(r.value.split('Vp')[1], 'V'); join(a, c, [2 * read(r.value, 'A') / vp ** 2 * (v - vp), 0]); }
        else if (r.what === 'Transistor (BJT)' || r.what === 'Delay line' || r.what === 'Analog switch') throw new Error('no small-signal answer for ' + r.ref); }
    /* A net without a path, such as the control pin of the OTA, stays at 0. */
    for (let i = 0; i < names.length; i++) if (A[i].slice(0, size).every(z => !z[0] && !z[1])) A[i][i] = [1, 0];
    for (let i = 0; i < size; i++) { let p = i; for (let k = i; k < size; k++) if (Math.hypot(...A[k][i]) > Math.hypot(...A[p][i])) p = k; if (Math.hypot(...A[p][i]) < 1e-18) throw new Error('the circuit has no answer, so a connection is missing'); [A[i], A[p]] = [A[p], A[i]]; for (let k = 0; k < size; k++) if (k !== i) { const f = cx.div(A[k][i], A[i][i]); if (f[0] || f[1]) for (let j = i; j <= size; j++) A[k][j] = cx.sub(A[k][j], cx.mul(f, A[i][j])); } }
    return n => cx.div(A[at[n]][size], A[at[n]][at[n]]);
}
const size = z => Math.hypot(...z), db = v => 20 * Math.log10(v), zero = (f, a, b) => { const up = f(a) > 0; for (let i = 0; i < 80; i++) { const m = (a + b) / 2; if (f(m) > 0 === up) a = m; else b = m; } return (a + b) / 2; };
const corner = (gain, low, high) => { const flat = gain(low); return Math.exp(zero(x => gain(Math.exp(x)) - flat / Math.SQRT2, Math.log(low), Math.log(high))); };
const summit = (gain, low, high) => { let best = low; for (let i = 0; i <= 4000; i++) { const f = low * (high / low) ** (i / 4000); if (gain(f) > gain(best)) best = f; } return best; };
const diode = v => 2.52e-9 * (Math.exp(v / 1.752 / 0.025693) - 1);      // the 1N4148 of Circuit Toy
const by = (rows, ref) => { const r = rows.find(x => x.ref === ref); if (!r) throw new Error('the part ' + ref + ' is missing'); return r; }, val = (rows, ref, unit) => read(by(rows, ref).value, unit);
const wired = (rows, ref, ...nodes) => { const r = by(rows, ref); if (r.nodes.join() !== nodes.join()) throw new Error(`${ref} leads to ${r.nodes.join(', ')} and not to ${nodes.join(', ')}`); };

// ---------- The main numbers ----------
/* Each entry: [the number as the step prints it, the number from the table, the share by which they may differ]. */
const CASES = {
    'synth-sequencer': t => {
        wired(t, 'V1', 'vcc', '0'); wired(t, 'RA', 'vcc', 'dis'); wired(t, 'RB', 'dis', 'cap'); wired(t, 'C1', 'cap', '0'); wired(t, 'U1', 'vcc', '0', 'cap', 'cap', 'clk'); wired(t, 'S1', 'dis', '0', 'clk'); wired(t, 'U2', 'clk', 'q2', 'q0', 'q1', 'q2'); wired(t, 'S2', 'mid', 'w1', 'w2', 'q0'); wired(t, 'S3', 'cv', 'mid', 'w3', 'q1');
        const high = val(t, 'V1', 'V'), volts = [1, 2, 3].map(i => { wired(t, 'RV' + i, '0', 'vcc', 'w' + i); return high * Number(/wiper at ([\d.]+)/.exec(by(t, 'RV' + i).value)[1]); });
        for (const s of ['S1', 'S2', 'S3']) { const at = read(by(t, s).value.split('Throw at')[1], 'V'); if (!(at > 0.1 * high && at < 0.9 * high)) throw new Error(s + ' does not move between 0 V and ' + high + ' V'); }
        /* C1 rises from a third to two thirds of the supply through RA and RB, and falls back through RB. Both times half of the way is left, so ln 2. */
        const C = val(t, 'C1', 'F'), RA = val(t, 'RA', 'Ω'), RB = val(t, 'RB', 'Ω'), up = Math.LN2 * (RA + RB) * C, down = Math.LN2 * RB * C, step = up + down;
        return [['about 4&nbsp;Hz', 1 / step, 0.005], ['130&nbsp;ms', 1e3 * up, 0.02], ['120&nbsp;ms', 1e3 * down, 0.02], ['from 0.25 to', volts[0], 0.005], ['to 0.58 and', volts[1], 0.01], ['to 1.00&nbsp;V', volts[2], 0.005], ['0.25&nbsp;s each', step, 0.005], ['0.5&nbsp;s, because', 2 * step, 0.005],
            ['RB to 35.5&nbsp;k&Omega;', (2 * step / Math.LN2 / C - RA) / 2e3, 0.005], ['falls to 2&nbsp;Hz', 1 / (2 * step), 0.005], ['to 0.0833', (volts[0] + 2 / 12) / high, 0.001], ['0.42&nbsp;V, two semitones', volts[0] + 2 / 12, 0.01]]; },
    '16-05': t => { const g = f => db(size(small(t, f)('out'))), r = g(1000); return [['&minus;19.9&nbsp;dB', r, 0.005], ['16.95&nbsp;dB higher', g(50) - r, 0.005], ['13.73&nbsp;dB lower', r - g(10000), 0.005]]; },
    '16-06': t => { const g = (f, s) => db(size(small(t, f, s)('out'))); return [['19.8&nbsp;dB higher', g(20, { RB: 0 }), 0.01], ['13.3&nbsp;dB higher', g(10000, { RT: 0 }), 0.01], ['flat at 0&nbsp;dB', g(1000), 0.01]]; },
    '16-07': t => { const g = (f, n) => db(size(small(t, f)(n))); return [['&minus;3.0&nbsp;dB', g(1000, 'mid'), 0.01], ['&minus;6.0&nbsp;dB', g(1000, 'out'), 0.01], ['&minus;24.6&nbsp;dB', g(2000, 'out'), 0.01]]; },
    '16-09': t => { const g = f => size(small(t, f)('out')), i = read(by(t, 'I1').value, 'A'); return [['2.00&nbsp;V', i * g(1000), 0.005], ['3.0&nbsp;dB lower', db(g(1000) / g(40000)), 0.01]]; },
    '16-10': t => { const i = val(t, 'I1', 'A'), g = size(small(t, 1000, { bias: i })('out')); return [['0.194&nbsp;V', g * 0.01, 0.02], ['19.7 with 100&nbsp;&micro;A', g, 0.02]]; },
    '16-12': t => { const g = s => db(size(small(t, 60, s)('out'))); return [['&minus;88.0&nbsp;dB', g(), 0.005], ['&minus;54.1&nbsp;dB', g({ RS2: 200 }), 0.005]]; },
    '16-15': t => { const v = f => size(small(t, f)('spk')); return [['36&nbsp;Hz', summit(v, 20, 100), 0.01], ['26.9&nbsp;mV', 1e3 * v(36), 0.005], ['6.2&nbsp;mV', 1e3 * v(200), 0.01], ['23.4&nbsp;mV', 1e3 * v(1e4), 0.005], ['61&nbsp;Hz', summit(f => size(small(t, f, { LM: 13.6e-3 })('spk')), 20, 200), 0.02]]; },
    '16-16': t => { const v = s => size(small(t, 1e4, s)('woofer')); return [['0.404&nbsp;V', v({ R2: null, C2: null }), 0.005], ['0.140&nbsp;V', v(), 0.005], ['0.186&nbsp;V', v({ L1: 0.48e-3 }), 0.005], ['2,150&nbsp;Hz', zero(f => { const x = small(t, f, { L1: 0.48e-3 }); return size(x('woofer')) - size(x('tweeter')); }, 1000, 4000), 0.01]]; },
    '16-17': t => {
        wired(t, 'R1', 'fb', '0'); wired(t, 'R2', 'out', 'fb'); wired(t, 'U1', 'in', 'fb', 'out'); const [a, b] = [by(t, 'D1').nodes.join(), by(t, 'D2').nodes.join()]; if ([a, b].sort().join(' ') !== 'fb,out out,fb') throw new Error('the diodes do not face both ways between out and fb');
        const v = read(by(t, 'VIN').value, 'V'), R1 = val(t, 'R1', 'Ω'), R2 = val(t, 'R2', 'Ω'), soft = n => v + zero(u => u / R2 + diode(u / n) - v / R1, 0, 4), hard = zero(u => diode(u) - (v * (1 + R2 / R1) - u) / 1000, 0, 4);
        return [['0.70&nbsp;V', soft(1), 0.01], ['1.19&nbsp;V', soft(2), 0.01], ['0.63&nbsp;V', hard, 0.01], ['would reach 4&nbsp;V', v * (1 + R2 / R1), 0.005]]; },
    'synth-oscillator': t => { wired(t, 'C1', 'saw', '0'); wired(t, 'S1', 'saw', '0', 'saw'); wired(t, 'U1', 'w', 'saw', 'sq'); const s = by(t, 'S1').value, i = read(by(t, 'I1').value.split('I_high')[1], 'A'), swing = read(s.split('On above')[1], 'V') - read(s.split('Off below')[1], 'V'), C = val(t, 'C1', 'F'); return [['131&nbsp;Hz', i / C / swing, 0.005], ['13.1&nbsp;Hz', i / 10e-9 / swing, 0.005], ['262&nbsp;Hz', 1308e-9 / C / swing, 0.005]]; },
    'synth-filter': t => { const f = (i, s) => corner(x => size(small(t, x, { bias: i, ...s })('out')), 3, 2e4), i = val(t, 'I1', 'A'); return [['429&nbsp;Hz', f(i), 0.01], ['856&nbsp;Hz', f(27.8e-6), 0.01], ['43.1&nbsp;Hz', f(i, { C1: 10e-9 }), 0.01]]; },
    'synth-envelope': (t, below) => {
        wired(t, 'S1', 'a', 'env', 'g1'); wired(t, 'S2', 'd', 'env', 'g2'); wired(t, 'S3', 'r', 'env', 'g3'); wired(t, 'C1', 'env', '0'); const C = val(t, 'C1', 'F'), width = read(by(t, 'G1').value.split('width')[1], 's'), top = val(t, 'V1', 'V') * (1 - Math.exp(-width / val(t, 'RA', 'Ω') / C)), hold = val(t, 'V2', 'V'), d = val(t, 'RD', 'Ω') * C, r = val(t, 'RR', 'Ω') * C;
        /* The voltage of C1, piece by piece between the times at which a switch moves. The hint gives RA, the width of G1, and the delay and the width of G2. */
        const hint = /For RA = ([^,]+), G1 gets a width of ([\d.]+ ms), and G2 gets a delay of ([\d.]+ ms) and a width of ([\d.]+ ms)/.exec(plain(below)); if (!hint) throw new Error('the hint on another RA is missing'); const RA = read(hint[1], 'Ω'), [one, late, two] = hint.slice(2).map(s => read(s, 's')), up = read(by(t, 'G3').value.split('width')[1], 's');
        const after = at => { const ends = [0, one, late, late + two, up, at].filter(s => s <= at).sort((a, b) => a - b); let v = 0; ends.slice(1).forEach((end, i) => { const mid = (ends[i] + end) / 2, on = [[mid < one, val(t, 'V1', 'V'), RA], [mid > late && mid < late + two, hold, val(t, 'RD', 'Ω')], [mid > up, 0, val(t, 'RR', 'Ω')]].filter(s => s[0]); if (!on.length) return; const G = on.reduce((a, s) => a + 1 / s[2], 0), goal = on.reduce((a, s) => a + s[1] / s[2], 0) / G; v = goal + (v - goal) * Math.exp(-(end - ends[i]) * G / C); }); return v; };
        for (const [at, volts] of [[0.11, 5], [1.05, 0.46], [1.1, 0.17]]) if (!(Math.abs(after(at) - volts) < 0.006)) throw new Error(`with the times of the hint, C1 has ${after(at).toFixed(2)} V after ${at} s, Circuit Toy gave ${volts} V`);
        return [['5.0&nbsp;V', top, 0.005], ['1.44&nbsp;V', hold + (top - hold) * Math.exp(-0.351 / d), 0.005], ['0.46&nbsp;V', hold * Math.exp(-0.05 / r), 0.01], ['0.06&nbsp;V', hold * Math.exp(-0.15 / r), 0.05]]; },
    'synth-amplifier': t => { wired(t, 'RV', 'env', 'e'); wired(t, 'A1', '0', 'e', 'b'); wired(t, 'Q1', 'bias', 'b', 'e'); wired(t, 'R1', 'tone', 'p'); wired(t, 'R2', 'p', '0'); wired(t, 'U1', 'p', '0', 'out', 'bias'); wired(t, 'RL', 'out', '0'); const R1 = val(t, 'R1', 'Ω'), R2 = val(t, 'R2', 'Ω'), RL = val(t, 'RL', 'Ω'), par = R1 * R2 / (R1 + R2), out = (s, V) => { const I = V / val(t, 'RV', 'Ω') * 150 / 151; let x = 0; for (let k = 0; k < 60; k++) x = Math.tanh((s * R2 / (R1 + R2) - I / 250 * (1 + x) * par) * PER_VOLT); return I * x * RL; }, V = val(t, 'VC', 'V'); return [['1.09 to', -out(-1, V), 0.015], ['0.74&nbsp;V', out(1, V), 0.015], ['0.47&nbsp;V', out(1, 1.25) - out(-1, 1.25), 0.015]]; },
    'synth-lfo': t => { wired(t, 'RL', 'sq', 'x'); wired(t, 'C1', 'x', 'tri'); wired(t, 'R1', 'tri', 'p'); wired(t, 'R2', 'p', 'sq'); wired(t, 'RP', '0', 'tri', 'out'); wired(t, 'A1', '0', 'x', 'tri'); wired(t, 'A2', 'p', 'kick', 'sq'); const part = val(t, 'R1', 'Ω') / val(t, 'R2', 'Ω'), f = (RL, C) => 1 / (4 * part * RL * C), RL = val(t, 'RL', 'Ω'), C = val(t, 'C1', 'F'); return [['0.5&nbsp;Hz', f(RL, C), 0.005], ['7.5&nbsp;V', 15 * part, 0.005], ['1&nbsp;Hz', f(5e5, C), 0.005], ['5&nbsp;Hz', f(RL, 1e-7), 0.005], ['4.5&nbsp;V', 15 * part * Number(/at ([\d.]+)%/.exec(by(t, 'RP').value)[1]) / 100, 0.005]]; },
    'synth-overdrive': t => {
        const [a, b] = [by(t, 'D1').nodes.join(), by(t, 'D2').nodes.join()]; if ([a, b].sort().join(' ') !== 'amp,fb fb,amp') throw new Error('the diodes do not face both ways between amp and fb'); const g = size(small(t, 1000)('amp')), v = read(by(t, 'VIN').value, 'V'), R1 = val(t, 'R1', 'Ω'), i = v / Math.hypot(R1, 1 / (2 * Math.PI * 1000 * val(t, 'C1', 'F')));
        return [['0.59&nbsp;V', v + zero(u => u / val(t, 'RF', 'Ω') + diode(u) - i, 0, 4), 0.025], ['3.6&nbsp;V', g * 0.2, 0.01]]; },
    'synth-wah': t => { const top = s => summit(f => size(small(t, f, { RP: Math.min(0.999, Math.max(0.001, s)) })('out')), 200, 4000); return [['410&nbsp;Hz', top(1), 0.01], ['2,220&nbsp;Hz', top(0), 0.01], ['570&nbsp;Hz', top(0.5), 0.01]]; },
    'synth-phaser': t => { const at = s => zero(f => small(t, f, s)('out')[0], 50, 8000); return [['1,480&nbsp;Hz', at({}), 0.02], ['213&nbsp;Hz', at({ VG: -3.027 }), 0.02], ['0&nbsp;dB', db(size(small(t, 700)('out'))), 0.01]]; },
    'synth-fuzz': t => {      /* The state at rest: both transistors with the values in the table, solved by Newton. */
        wired(t, 'Q1', 'c1', 'b1', 'v9'); wired(t, 'Q2', 'out', 'c1', 'e2'); wired(t, 'RF', 'b1', 'e2'); wired(t, 'R1', 'c1', '0'); wired(t, 'R2', 'out', '0'); wired(t, 'RP', 'e2', 'v9', 'w');
        const B = Number(/Beta (\d+)/.exec(by(t, 'Q1').value)[1]), Is = read(by(t, 'Q1').value, 'A'), V9 = val(t, 'V9', 'V'), k = (e, b, c) => { const f = Is * (Math.exp((e - b) / 0.025693) - 1), r = Is * (Math.exp((c - b) / 0.025693) - 1); return { e: f - r + f / B, c: f - r - r, b: f / B + r }; }, RF = val(t, 'RF', 'Ω'), miss = ([b1, c1, e2, o]) => { const p = k(V9, b1, c1), q = k(e2, c1, o); return [p.b - (b1 - e2) / RF, p.c + q.b - c1 / val(t, 'R1', 'Ω'), (V9 - e2) / read(by(t, 'RP').value, 'Ω') - q.e - (e2 - b1) / RF, q.c - o / val(t, 'R2', 'Ω')]; };
        let x = [8.87, 8.7, 8.8, 1.6]; for (let turn = 0; turn < 200; turn++) { const y = miss(x), J = y.map((_, i) => x.map((_, j) => { const z = x.slice(); z[j] += 1e-7; return (miss(z)[i] - y[i]) / 1e-7; })).map((r, i) => [...r, -y[i]]); for (let i = 0; i < 4; i++) { let p = i; for (let q = i; q < 4; q++) if (Math.abs(J[q][i]) > Math.abs(J[p][i])) p = q; [J[i], J[p]] = [J[p], J[i]]; for (let q = 0; q < 4; q++) if (q !== i) { const m = J[q][i] / J[i][i]; for (let j = i; j < 5; j++) J[q][j] -= m * J[i][j]; } } const s = J.map((r, i) => r[4] / r[i]), far = Math.max(...s.map(Math.abs)); x = x.map((v, i) => v + s[i] * Math.min(1, 0.02 / far)); if (far < 1e-10) break; }
        return [['1.6&nbsp;V', x[3], 0.02]]; },
    'synth-chorus': t => { wired(t, 'TD1', 'near', 'far'); wired(t, 'R1', 'in', 'out'); wired(t, 'R2', 'far', 'out'); const d = read(by(t, 'TD1').value, 's'); if (val(t, 'R1', 'Ω') !== val(t, 'R2', 'Ω')) throw new Error('unequal shares, so no gap reaches zero'); return [['62.5', 1 / 2 / d, 0.001], ['187.5', 3 / 2 / d, 0.001], ['125&nbsp;Hz', 1 / 2 / 4e-3, 0.001]]; },
    'synth-delay': t => { wired(t, 'R1', 'in', 'x'); wired(t, 'R2', 'far', 'x'); wired(t, 'U1', 'x', 'near', 'near'); wired(t, 'TD1', 'near', 'far'); const a = val(t, 'R1', 'Ω'), b = val(t, 'R2', 'Ω'), first = b / (a + b), back = a / (a + b); return [['0.60&nbsp;V', first, 0.005], ['0.24', first * back, 0.005], ['0.096', first * back ** 2, 0.005], ['227&nbsp;ms', 1e3 * read(by(t, 'TD1').value, 's'), 0.001], ['20% comes back', 100 * a / (a + 40e3), 0.001]]; }
};
/* Everything that is wrong with one card. */
function check(name, html, below = '') {
    try {
        const rows = tableOf(html), out = faults(rows, lookedAt(html)), steps = html.split('</table>')[1]; if (out.length) return out;
        for (const [says, is, share] of CASES[name](rows, below)) {
            const m = /(&minus;)?([\d.,]*\d)/.exec(says), want = Number(m[2].replace(/,/g, '')) * (m[1] ? -1 : 1), off = Math.abs(is - want);
            if (!steps.includes(says)) out.push(`the steps do not say "${plain(says)}"`); if (!(off <= Math.max(share * Math.abs(want), want ? 0 : share))) out.push(`the steps say ${plain(says)}, the table gives ${Number(is.toPrecision(4))}`);
        }
        return out;
    } catch (e) { return [e.message]; }
}
function cards() {
    const found = {}, walk = d => fs.readdirSync(d, { withFileTypes: true }).forEach(e => { const p = path.join(d, e.name); if (e.isDirectory()) return walk(p); if (!p.endsWith('.html')) return; for (const m of fs.readFileSync(p, 'utf8').matchAll(/<!-- toy: ([\w-]+) -->([\s\S]*?<\/ol>)([\s\S]*?<\/div>)/g)) { if (found[m[1]]) found[m[1]].twice = true; found[m[1]] = { file: p, html: m[2], below: m[3] }; } });
    walk(DIR); return found;
}
/* Planted mistakes. Each one has to be found, or this test is worth nothing. */
const swap = (html, from, to) => { if (!html.includes(from)) throw new Error('the planted mistake does not fit any more: ' + from); return html.replace(from, to); };
const PLANTS = [['a wrong value', '16-16', h => swap(h, '15&nbsp;&micro;F', '1.5&nbsp;&micro;F')], ['a missing row', '16-16', h => h.replace(/<tr><td class="mono">RB<[\s\S]*?<\/tr>/, '')], ['a missing connection', '16-16', h => swap(h, 'between <span class="mono">z</span> and ground', 'between <span class="mono">y</span> and ground')],
    ['a part that does not exist', 'synth-filter', h => swap(h, '<span class="mono">OTA</span>', '<span class="mono">LM13700</span>')], ['a number in a step that does not follow from the table', '16-15', h => swap(h, '26.9&nbsp;mV', '29.6&nbsp;mV')], ['both diodes in one direction', '16-17', h => swap(h, 'anode <span class="mono">out</span>, cathode <span class="mono">fb</span>', 'anode <span class="mono">fb</span>, cathode <span class="mono">out</span>')],
    ['a wrong setting of the switch', 'synth-oscillator', h => swap(h, 'On above 5&nbsp;V', 'On above 2.5&nbsp;V')], ['swapped inputs', 'synth-lfo', h => swap(h, '+ input ground, &minus; input <span class="mono">x</span>', '+ input <span class="mono">x</span>, &minus; input ground')],
    ['a second switch that is still closed when the key goes up', 'synth-envelope', h => h, b => swap(b, 'a width of 890&nbsp;ms', 'a width of 997&nbsp;ms')], ['a first switch that opens too early', 'synth-envelope', h => h, b => swap(b, 'G1 gets a width of 110&nbsp;ms', 'G1 gets a width of 3&nbsp;ms')],
    ['a counter that nothing sets back', 'synth-sequencer', h => swap(h, '<em>RST</em> <span class="mono">q2</span>', '<em>RST</em> ground')], ['two pots at each other\'s switch', 'synth-sequencer', h => swap(h, '<em>NC</em> <span class="mono">w1</span>, <em>NO</em> <span class="mono">w2</span>', '<em>NC</em> <span class="mono">w2</span>, <em>NO</em> <span class="mono">w1</span>')],
    ['a clock that is ten times too fast', 'synth-sequencer', h => swap(h, '<td>10&nbsp;&micro;F</td>', '<td>1&nbsp;&micro;F</td>')], ['a wiper one semitone too high', 'synth-sequencer', h => swap(h, 'wiper at 0.1167', 'wiper at 0.1333')], ['a switch that never moves', 'synth-sequencer', h => swap(h, 'Throw at 2.5&nbsp;V', 'Throw at 7.5&nbsp;V')],
    ['a misspelled net at the output', 'synth-sequencer', h => swap(h, '<em>C</em> <span class="mono">cv</span>', '<em>C</em> <span class="mono">vc</span>'), undefined, /the net "vc" leads to one part only/],
    ['an output that the page no longer names', 'synth-sequencer', h => swap(swap(h, 'V(clk), V(cv) and V(q2)', 'V(clk) and V(q2)'), 'Put a second probe on <span class="mono">cv</span> and a third one on', 'Put a second probe on'), undefined, /the net "cv" leads to one part only/],
    ['a misspelled net at a probe', 'synth-oscillator', h => swap(h, 'output <span class="mono">sq</span>', 'output <span class="mono">sqq</span>'), undefined, /the net "sqq" leads to one part only/],
    ['a step that no longer names the place of the probe', 'synth-lfo', h => swap(h, 'Put a probe on <span class="mono">out</span>', 'Look at the wiper'), undefined, /the net "out" leads to one part only/],
    ['a probe at the free end of a capacitor', '16-16', h => h.replace(/<tr><td class="mono">RT<[\s\S]*?<\/tr>/, ''), undefined, /the net "tweeter" leads to one part only/],
    ['a wah coil ten times too large', 'synth-wah', h => swap(h, '<td>0.5&nbsp;H</td>', '<td>5&nbsp;H</td>')],
    ['a phaser JFET with the wrong cutoff', 'synth-phaser', h => swap(h, 'Vp &minus;3.06&nbsp;V', 'Vp &minus;4.0&nbsp;V')],
    ['a fuzz collector resistor too small', 'synth-fuzz', h => swap(h, '<td>5.7&nbsp;k&Omega;</td>', '<td>2.7&nbsp;k&Omega;</td>')]];
const found = cards(), bad = []; let plants = 0;
for (const [name, c] of Object.entries(found)) { if (!CASES[name]) { bad.push(name + ': no case in tools/test-toy-audio.js'); continue; } if (c.twice) bad.push(name + ' stands there twice'); check(name, c.html, c.below).forEach(f => bad.push(`${name}: ${f}`)); }
/* The tables of the synthesizer that stand in lessons. Without this list, a lost table would go unnoticed. */
const HOME = { 'synth-oscillator': 'module-39/lesson-01.html', 'synth-filter': 'module-39/lesson-02.html', 'synth-envelope': 'module-39/lesson-03.html', 'synth-amplifier': 'module-39/lesson-03.html', 'synth-lfo': 'module-39/lesson-04.html', 'synth-sequencer': 'module-39/lesson-05.html', 'synth-delay': 'module-39/lesson-06.html', 'synth-chorus': 'module-39/lesson-06.html', 'synth-wah': 'module-39/lesson-07.html', 'synth-phaser': 'module-39/lesson-08.html', 'synth-fuzz': 'module-39/lesson-09.html' };
if (!ALL) for (const [name, file] of Object.entries(HOME)) if (!found[name] || path.relative(path.join(DIR, file), found[name].file)) bad.push(`${name}: the table is not in lessons/${file}`);
if (ALL) Object.keys(CASES).filter(n => !found[n]).forEach(n => bad.push(n + ': the table is missing'));
for (const [what, name, spoil, last = b => b, why = /./] of PLANTS) { if (!found[name]) continue; plants++; try { const f = check(name, spoil(found[name].html), last(found[name].below)); if (!f.some(m => why.test(m))) bad.push(`planted mistake not found: ${what} (${name})`); else if (process.argv.includes('--plants')) console.log(`found: ${what}: ${f[0]}`); } catch (e) { bad.push(`planted mistake: ${e.message}`); } }
if (!Object.keys(found).length) { console.log('PASS - no audio table for Circuit Toy on the pages yet.'); process.exit(0); }
bad.forEach(b => console.log('FAIL ' + b)); if (!bad.length) console.log(`PASS - ${Object.keys(found).length} audio tables work out, ${plants} planted mistakes found.`);
process.exit(bad.length ? 1 : 0);

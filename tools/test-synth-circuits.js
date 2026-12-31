#!/usr/bin/env node
'use strict';
// The circuits behind the synthesizer and the pedal board (assets/synth-circuits.js).
// Without a browser: each value worked out again here from the parts, at both ends of each knob and with each part swapped, every printed sum,
// and the drawings with the checks of the course (geometry, wiring, connections). node tools/test-synth-circuits.js
// With --browser: the sound is rendered and measured, and compared with the value that the parts give. Then the panel is used on a phone and on a wide screen.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const ROOT = path.join(__dirname, '..'); process.chdir(ROOT);
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r/g, ''), CIRCUITS = read('assets/synth-circuits.js'), LAB = read('assets/synth-lab.js'), MODELS = read('assets/component-models.js');
const root = require('../assets/component-models.js'), near = (a, b, part, why) => assert(Math.abs(a - b) <= part * Math.abs(b), `${why}: ${a}, not ${b}`);
const load = (circuits = CIRCUITS, lab = LAB) => { const box = { console, setTimeout, clearTimeout, module: undefined }; box.window = box; vm.createContext(box); for (const code of [MODELS, circuits, lab]) vm.runInContext(code, box); return { C: box.SynthCircuits, L: box.SynthLab.engine }; };

// ---------------------------------------------------------------- worked out by hand, apart from the file
/* Volts across the diodes of the overdrive: the current from the guitar splits between RF and the diodes. Halving the range finds the point where both parts add up. */
const DIODES = { silicon: 0.605, germanium: 0.3, led: 1.6 }, STEP = 0.115 / Math.LN10;      // volts at 1 mA, and volts for a factor of e
function across(volts, rf, kind, side) {
    /* D1 and D3 point from the minus input to the output, so they conduct while the output is the lower one: v < 0. */
    const i = volts / 10e3, one = v => 1e-3 * (Math.exp((v - DIODES[kind]) / STEP) - Math.exp(-DIODES[kind] / STEP)), total = v => v / rf + one(v) - one(-v / side);
    let a = -20, b = 20; for (let k = 0; k < 200; k++) { const m = (a + b) / 2; if (total(m) < i) a = m; else b = m; } return (a + b) / 2;
}
/* The corner of one phaser stage for a gate voltage. The data sheet of the 2N5457 gives 3 mA at 0 V and 0.1 mA at -2.5 V, both typical, and the square law gives the cutoff from them. */
const IDSS = 3e-3, CUTOFF = Number((2.5 / (1 - Math.sqrt(0.1e-3 / IDSS))).toFixed(2)), corner = gate => (1 / 24e3 + 2 * IDSS / CUTOFF ** 2 * Math.max(0, gate + CUTOFF)) / (2 * Math.PI * 47e-9);
/* The fuzz: two PNP transistors after Ebers and Moll, with the measured values of the paper. The voltages of the four nodes come from nested halving, a slow way that shares nothing with the page.
   b and c are the base and the collector of Q1, e and d the emitter and the collector of Q2. The capacitors keep the voltage that they have at rest, and the pickup has 10 kΩ. */
const GERMANIUM = { OC44: [2.029e-6, 108.1, 8.602, 1.062, 1.105], AC128: [23.75e-6, 44.9, 4.568, 1.168, 1.171] }, known = new Map();
const falls = (f, a, b) => { for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (f(m) > 0) a = m; else b = m; } return (a + b) / 2; };
function fuzzNodes(kind, R2, RP, v, warm = 0) {
    const name = warm ? [kind, R2, RP, v, warm].join() : [kind, R2, RP, v].join(); if (known.has(name)) return known.get(name); const [Is0, bf, br, nf, nr] = GERMANIUM[kind], vt = warm ? 0.0255 * (295.92 + warm) / 295.92 : 0.0255, Is = warm ? Is0 * Math.pow(2, warm / 8.9) : Is0, rest = v === null ? null : fuzzNodes(kind, R2, RP, null, warm), wiper = rest && rest.e + (9 - rest.e) * RP / 1e3;
    const pnp = (eb, cb) => { const f = Is * Math.expm1(Math.min(40, eb / nf / vt)), r = Is * Math.expm1(Math.min(40, cb / nr / vt)); return { c: f - r - r / br, b: f / bf + r / br, e: f + f / bf - r }; };
    const dOf = (c, e) => falls(d => pnp(e - c, d - c).c - d / R2, -0.5, 9.5), eOf = (b, c) => rest && RP === 0 ? wiper : falls(e => (rest ? (wiper - e) / RP : (9 - e) / 1e3) + (b - e) / 100e3 - pnp(e - c, dOf(c, e) - c).e, 0, 9.5);
    const cOf = b => falls(c => { const e = eOf(b, c); return pnp(9 - b, c - b).c + pnp(e - c, dOf(c, e) - c).b - c / 33e3; }, -0.5, 9.5);
    const b = falls(b => { const c = cOf(b); return pnp(9 - b, c - b).b + (eOf(b, c) - b) / 100e3 + (rest ? (rest.b + v - b) / 10e3 : 0); }, 7.5, 10.5), c = cOf(b), e = eOf(b, c), all = { b, c, e, d: dOf(c, e) }; known.set(name, all); return all;
}
/* Volts of the guitar for a sample of 1, the same guitar at every pedal. Assumed, between the measured voltages that the page of the fuzz names. */
const GUITAR = 0.2;
/* The first five harmonics of a sine with a peak of top volts behind the curve at(). The points lie close together where the curve bends, and between two of them it is straight. */
function harmonics(at, top, fine = 40) {
    const dots = Array.from({ length: 2 * fine + 1 }, (_, k) => { const v = Math.max(-top, Math.min(top, 1e-3 * Math.sinh((1 - k / fine) * Math.asinh(top / 1e-3)))); return [Math.acos(v / top), v, at(v)]; });
    const flat = (n, t) => Math.sin(n * t) / n, tilt = (n, t) => ((n === 1 ? t : Math.sin((n - 1) * t) / (n - 1)) + Math.sin((n + 1) * t) / (n + 1)) / 2;
    return [1, 2, 3, 4, 5].map(n => { let s = 0; for (let k = 1; k < dots.length; k++) { const [t0, v0, y0] = dots[k - 1], [t1, v1, y1] = dots[k], slope = (y1 - y0) / (v1 - v0); s += (y0 - slope * v0) * (flat(n, t1) - flat(n, t0)) + slope * top * (tilt(n, t1) - tilt(n, t0)); } return s * 2 / Math.PI; });
}
/* The chain of buckets, walked stage by stage: each half period of the clock moves a sample one stage on. CT fills through RT once in each half period. Seconds until the sample is out, with the clock slowed down by the share more. */
const CHIP = { stages: 1024, slowest: 10e3, fastest: 200e3 }, CLOCK_C = 100e-12, walk = (stages, RT, more = 0) => { let t = 0; for (let at = 0; at < stages; at++) t += RT * CLOCK_C * (1 + more); return t; };
const inside = (RT, more, why) => { const f = 1 / (2 * RT * CLOCK_C * (1 + more)); assert(f >= CHIP.slowest && f <= CHIP.fastest, `${why}: a clock of ${f} Hz, outside the data sheet`); };
const HAND = {
    chorus: { swaps: { buckets: [['1024'], ['2048'], ['4096']] }, check(sound, parts, set) {
        const N = Number(set.buckets), most = 0.25 * parts.RP / 10e3, late = walk(N, parts.RT); assert.equal(N % CHIP.stages, 0, 'a part of a chip'); near(sound.later / 1e3, late, 0.006, 'the delay from RT, CT and the stages'); near(sound.later, set.later * N / 1024, 0.006, 'the time that the knob names'); near(parts.f, 1 / (2 * parts.RT * CLOCK_C), 1e-3, 'the clock');
        near(sound.wave, 1 / (2 * parts.RL * 1e-6), 0.006, 'the rate from RL and CL'); near(sound.wave, set.wave, 0.011, 'the rate that the knob names'); for (const way of [-1, 0, 1]) inside(parts.RT, way * most, 'chorus');
        assert(Math.abs(sound.drift / 1e3 - (walk(N, parts.RT, most) - walk(N, parts.RT, -most)) / 2) < 0.012 * late * most + 1e-9, `the drift from RP: ${sound.drift} ms`); assert(Math.abs(sound.drift - set.drift * sound.later / 8) < 0.02 * sound.later / 8 + 1e-9, 'the drift that the knob names at 8 ms');
    } },
    delay: { swaps: { chain: [['2048'], ['4096'], ['8192']] }, check(sound, parts, set) {
        const N = Number(set.chain); assert.equal(N % CHIP.stages, 0, 'a part of a chip'); near(sound.time / 1e3, walk(N, parts.RT), 0.006, 'the delay from RT, CT and the stages'); near(sound.time, set.time * N / 8192, 0.006, 'the time that the knob names'); near(parts.f, 1 / (2 * parts.RT * CLOCK_C), 1e-3, 'the clock'); inside(parts.RT, 0, 'delay');
        near(sound.repeats, parts.RR / 10e3, 1e-9, 'the share from RR'); near(sound.echo, parts.RV / 10e3, 1e-9, 'the share from RV'); assert(Math.abs(sound.repeats - set.repeats) < 0.006 && Math.abs(sound.echo - set.echo) < 0.006, 'the shares that the knobs name'); assert(parts.RR <= 8e3, 'echoes that do not fade');
    } },
    fuzz: { swaps: { pair: [['OC44'], ['AC128']] }, words: null, check(sound, parts, set) {
        const at = v => fuzzNodes(set.pair, parts.R2, parts.RP, v).d, rest = at(null); near(parts.V, rest, 0.006, 'the bias from R2 and both transistors'); near(parts.I2, rest / parts.R2, 0.006, 'the current in R2'); near(sound.bias, rest, 0.006, 'the bias that the knob shows');
        near(parts.A, (at(2e-6) - at(-2e-6)) / 4e-6, 0.02, 'the gain from the slope of the curve'); near(sound.gain, parts.A, 1e-9, 'the gain that the knob shows'); assert(parts.RP >= 0 && parts.RP <= 1e3, 'RP of ' + parts.RP);
        if (set.pair === 'OC44') { near(rest, set.bias, 0.008, 'the bias that the knob names'); if (Math.abs(set.bias - 1.6) < 1e-9) near(parts.A, set.gain, 0.02, 'the gain that the knob names'); }
        for (const v of [-0.02, 0.0015, 0.02]) assert(Math.abs(sound.collector(v) - (at(v) - rest)) < 0.004, `${set.pair}, R2 ${parts.R2}, RP ${parts.RP}, ${v} V from the guitar: ${sound.collector(v)}, not ${at(v) - rest}`);
        /* The room on both sides: a string that is far too loud drives the collector to both ends. */
        near(parts.top, at(0.3), 0.006, 'the upper end'); near(parts.low, at(-0.3), 0.006, 'the lower end');
        const said = /fall by ([\d.]+) (m?)V and rise by ([\d.]+) (m?)V/.exec(this.words(parts)); assert(said, 'the room is not named'); near(said[1] * (said[2] ? 1e-3 : 1), rest - at(-0.3), 0.012, 'the room below'); near(said[3] * (said[4] ? 1e-3 : 1), at(0.3) - rest, 0.012, 'the room above');
    } },
    oscillator: { swaps: { oscillatorC: [['1', 1e-9], ['2', 2e-9], ['10', 10e-9]] }, check(sound, parts, set) {
        /* The current brings I times t onto C, and C is full at 5 V. So one period is t = C · 5 V / I. */
        const c = this.swaps.oscillatorC.find(v => v[0] === set.oscillatorC)[1], key = 261.6256 / 2, f = key * Math.pow(2, sound.octave); near(f, 1 / (c * 5 / parts.I), 1e-4, 'pitch from I and C'); near(parts.I, key * Math.pow(2, set.octave) * 5e-9, 1e-4, 'the current of the lowest key');
        if (set.detune) near(f * Math.pow(2, sound.detune / 1200), parts.I2 / (c * 5), 1e-4, 'the second voice from I2'); else assert.equal(sound.detune, 0); near(sound.width, parts.RW / 10e3, 1e-9, 'the share of RW');
    } },
    lfo: { swaps: { lfoC: [['0.1', 1e-7], ['1', 1e-6], ['10', 1e-5]] }, check(sound, parts, set) {
        /* A2 gives +V or -V. The triangle runs between -V/2 and +V/2 with V/(RL · C) volts a second, so one way takes RL · C. */
        const c = this.swaps.lfoC.find(v => v[0] === set.lfoC)[1]; near(sound.rate, 1 / (2 * (10e3 / 20e3 + 10e3 / 20e3) * parts.RL * c), 0.006, 'rate from RL and C'); near(parts.RL * 1e-6, 0.5 / set.rate, 0.006, 'RL'); assert(Math.abs(sound.depth - parts.RP / 10e3) < 1e-9 && Math.abs(sound.depth - set.depth) < 0.006, 'depth');
    } },
    filter: { swaps: { filterC: [['1', 1e-9], ['3.3', 3.3e-9], ['10', 10e-9]] }, check(sound, parts, set) {
        const c = this.swaps.filterC.find(v => v[0] === set.filterC)[1], gm = 19.2 * parts.I; near(sound.cutoff, gm / 101 / (2 * Math.PI * c), 0.006, 'cutoff from I and C'); near(sound.resonance, 100e3 / parts.RQ, 0.006, 'feedback from RQ');
        /* The same cutoff from the other side: at this frequency C lets through as much as the amplifier gives back. */
        near(2 * Math.PI * sound.cutoff * c * 101, gm, 0.006, 'the balance at the cutoff'); assert(parts.I <= 2e-3, 'more current than the LM13700 stands');
    } },
    envelope: { swaps: { envelopeC: [['1', 1e-6], ['3.3', 3.3e-6], ['10', 10e-6]] }, check(sound, parts, set) {
        const c = this.swaps.envelopeC.find(v => v[0] === set.envelopeC)[1];
        /* Charged toward 7.5 V and stopped at 5 V. Then 5% of the way is left after the time. */
        near(sound.attack, -Math.log(1 - 5 / 7.5) * parts.RA * c, 0.01, 'attack'); near(sound.decay, -Math.log(0.05) * parts.RD * c, 0.01, 'decay'); near(sound.release, -Math.log(0.05) * parts.RR * c, 0.01, 'release'); assert(Math.abs(sound.sustain - parts.RS / 10e3) < 0.006, 'sustain');
        for (const r of [parts.RA, parts.RD, parts.RR]) assert(r > 500 && r < 4e6, 'a resistor of ' + r);
    } },
    amplifier: { swaps: { loadR: [['1', 1e3], ['4.7', 4.7e3], ['10', 10e3]] }, check(sound, parts, set) {
        /* 5 V across 10 kΩ gives the control current. The chip makes 19.2 times this current for each volt between its inputs. R1 and R2 leave 1 kΩ / 101 kΩ of the tone, and RL turns the current back into a voltage. */
        const load = this.swaps.loadR.find(v => v[0] === set.loadR)[1], gain = volts => volts / 10e3 * 19.2 * (1e3 / 101e3) * load; near(sound.full, gain(5), 0.006, 'the gain at 5 V'); assert(sound.full <= 1, 'louder than the tone that comes in');
        for (const [k, volts] of [['attack', 5], ['decay', 5 * set.sustain], ['sustain', 5 * set.sustain], ['release', 0]]) { const v = parts.at[k]; assert(Math.abs(v.V - volts) < 0.03, `${k}: ${v.V} V at C, not ${volts}`); assert(Math.abs(v.A - gain(v.V)) <= 0.011 * gain(v.V), `${k}: a gain of ${v.A}`); assert(v.I <= 2e-3, 'more current than the LM13700 stands'); }
        /* What the amplifier does to a note is its gain at 5 V times the share of the envelope, because the gain follows the voltage in a straight line. */
        if (set.sustain > 0.05) near(parts.at.sustain.A / parts.at.attack.A, parts.at.sustain.V / 5, 0.011, 'half the voltage, half the gain');
    } },
    wah: { swaps: { wahC: [['1', 1e-9], ['10', 10e-9], ['22', 22e-9]] }, check(sound, parts, set) {
        /* The far side of C is pushed the other way by T times the voltage of the coil, so C takes 1 + T times the current. At the resonance the coil and C take the same current. */
        const c = this.swaps.wahC.find(v => v[0] === set.wahC)[1], coil = 0.5, wide = pushed => c * (1 + 29.1 * pushed / 100e3), w = 2 * Math.PI * sound.toe, low = 2 * Math.PI * sound.heel; near(1 / (w * coil), w * wide(parts.RP), 0.012, 'the resonance from L, C and RP'); near(1 / (low * coil), low * wide(100e3), 0.012, 'the heel');
        if (set.wahC === '10') near(sound.toe, set.toe, 0.006, 'the place that the knob names'); assert(parts.RP >= 0 && parts.RP <= 100e3, 'RP of ' + parts.RP);
        /* The band ends where the voltage at the coil has fallen to 0.707. RI leads to the guitar, so it loads the coil just as RQ does. */
        const R = 1 / (1 / parts.RQ + 1 / 68e3), high = f => { const v = 2 * Math.PI * f, b = v * wide(parts.RP) - 1 / (v * coil); return 1 / Math.hypot(1 / R, b); }, half = 1 / (2 * sound.peak); near(high(sound.toe * (Math.hypot(1, half) + half)) / R, Math.SQRT1_2, 0.02, 'the width of the band from RQ and RI'); near(sound.lift, 29.1 * R / 68e3, 0.006, 'the gain at the resonance');
    } },
    phaser: { swaps: { stages: [['2'], ['4'], ['6']] }, check(sound, parts, set) {
        /* The channel of the JFET lets through 2 · IDSS/VP² amperes for each volt across it and each volt of the gate above the cutoff VP. R2 lies beside it. The corner is where C has as many ohms as both together. */
        near(sound.swirl, 1 / (2 * parts.RL * 1e-6), 0.006, 'the rate from RL and CL'); near(sound.swirl, set.swirl, 0.011, 'the rate that the knob names'); assert(Math.abs(parts.RP / 10e3 - set.wide) < 0.006, 'the depth from RP');
        assert.equal(parts.VG, 2.735, 'the voltage of VG');
        for (const [f, at, way] of [[sound.highest, parts.high, 1], [sound.lowest, parts.low, -1]]) { const gate = -parts.VG + way * 0.325 * parts.RP / 10e3; assert(Math.abs(at.gate - gate) < 0.0011, 'the gate voltage ' + at.gate); near(f, corner(gate), 0.012, 'the corner from the gate, J1, R2 and C'); }
        /* Each stage gives (jx - 1)/(jx + 1) at x times its corner. The gaps lie where all stages together turn the wave by half a turn, so that it cancels the guitar. */
        const N = Number(set.stages), left = x => { let re = 1, im = 0; const d = 1 + x * x, a = (x * x - 1) / d, b = 2 * x / d; for (let i = 0; i < N; i++) [re, im] = [re * a - im * b, re * b + im * a]; return Math.hypot(1 + re, im); };
        assert.equal(sound.count, N); assert.equal(parts.gaps.length, N / 2, 'the number of gaps'); for (const x of parts.gaps) assert(left(x) < 0.02, `no gap at ${x} times the corner`);
    } },
    overdrive: { swaps: { diodes: [['silicon'], ['led'], ['germanium']], sides: [['1'], ['2']] }, check(sound, parts, set) {
        near(sound.drive, parts.RF / 10e3, 0.006, 'the gain from RF'); near(sound.tone, 1 / (2 * Math.PI * parts.RT * 10e-9), 0.006, 'the tone from RT'); near(sound.thin, 1 / (2 * Math.PI * 10e3 * 47e-9), 0.006, 'the bass from R1 and C1');
        for (const v of [-0.2, -0.05, -0.002, 0.002, 0.05, 0.2]) near(sound.across(v), across(v, parts.RF, set.diodes, set.sides === '2' ? 2 : 1), 0.004, `${set.diodes}, ${set.sides} on a side, ${v} V from the guitar`);
    } }
};

/* A printed sum. Each side of an equals sign that holds only numbers and units has to give the next one, to its last printed digit. */
const UNITS = { p: 1e-12, n: 1e-9, 'µ': 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6 };
function worked(text) {
    const sides = text.replace(/\u00a0/g, ' ').split('=').map(s => s.trim()), values = [];
    for (const s of sides) {
        const plain = s.replace(/\/V(?![a-zA-Z])/g, '').replace(/(\d[\d.]*) ?([pnµmkM]?)(Hz|Ω|F|A|V|S|H|s)(?![a-z])/g, (_, n, p) => `(${n}*${UNITS[p]})`).replace(/(\d[\d.]*)%/g, '($1*0.01)').replace(/·/g, '*').replace(/π/g, '*3.14159265358979').replace(/−/g, '-').replace(/√/g, '**0.5@');
        if (/[a-zA-Z]/.test(plain.replace(/\de-?\d/g, ''))) continue;
        const last = /^(\d+)(?:\.(\d+))? ?([pnµmkM]?)(Hz|Ω|F|A|V|S|s|%)?$/.exec(s); values.push([Function(`return (${plain.replace(/\*\*0\.5@\(/g, 'Math.sqrt(')})`)(), last ? 0.5 * Math.pow(10, -(last[2] || '').length) * (last[4] === '%' ? 0.01 : UNITS[last[3]]) : 0]);
    }
    assert(values.length >= 2, 'nothing to work out in: ' + text); for (let i = 1; i < values.length; i++) assert(Math.abs(values[i][0] - values[i - 1][0]) <= values[i][1] * 1.0001, `does not come out: ${text} (${values.map(v => v[0])})`);
}

const all = (C, name, f, more = []) => {      // every knob at both ends and in the middle, with every swap
    const c = C.CIRCUITS[name], picks = Object.entries(HAND[name].swaps); let sets = [{}]; for (const [key, list] of picks) sets = sets.flatMap(s => list.map(v => ({ ...s, [key]: v[0] })));
    for (const swap of sets) for (const [p, q] of [[0, 0], [0.5, 0.5], [1, 1], [0, 1], [1, 0], [null, null], ...more]) f(c, swap, p, q);
};
/* The amplifier stands behind the envelope and is moved by its knobs. */
const blockOf = name => name === 'amplifier' ? 'envelope' : name;
const setOf = (L, name, swap, p, q) => {
    const block = blockOf(name), group = L.SYNTH[block] ? ['synth', L.SYNTH[block]] : ['pedals', L.PEDAL[block]], set = { ...L.start[group[0]], ...swap }; Object.entries(group[1].knobs).forEach(([k, def], i) => { const at = i % 2 ? q : p; set[k] = def.value(at === null ? L.position(def, set[k]) : Math.round(at * def.steps)); }); return set;
};
const KINDS = { resistor: 'a resistor', capacitor: 'a capacitor', inductor: 'a coil', potentiometer: 'a resistor with a movable contact', diode: 'a diode', led: 'a light-emitting diode', opamp: 'an op-amp', comparator: 'a comparator', isource: 'a current source', vsource: 'a voltage source', vcc: 'a supply', switch_spst: 'a switch', nmos: 'a MOSFET', njfet: 'a JFET', pnp: 'a PNP transistor' };
/* The letters of a drawing with the box around each text. A digit of 12 pixels is 6.5 wide in the font of the page, and 6.6 is used here. */
const lettersOf = svg => [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, at, t]) => { const of = k => (new RegExp(`\\b${k}="([^"]*)"`).exec(at) || [])[1], wide = 6.6 * t.length, x = Number(of('x')), left = { start: 0, middle: 0.5, end: 1 }[of('text-anchor') || 'start'] * wide; return { t: t.replace(/\u00a0/g, ' '), a: x - left, b: x - left + wide, d: Number(of('y')) - 9, e: Number(of('y')) }; });
const PLAIN = {
    /* Below each drawing stands what it is, which part the knob turns, and what kind of part that is. A part is called by its name only if the name stands in the drawing. */
    captions({ C, L }) {
        for (const name in HAND) {
            const c = C.CIRCUITS[name], group = L.SYNTH[blockOf(name)] || L.PEDAL[name], first = c.name[0].toUpperCase() + c.name.slice(1) + '. ', last = told => told ? ' Tap any other part.' : ' Tap a part to see what it does.'; assert(/<div class="sd-draw"><\/div><p class="sd-caption"><\/p>/.test(C.frame(name)), name + ': a drawing without its caption');
            for (const [key, [, list]] of Object.entries(c.picks)) for (const [v] of list) {
                const set = setOf(L, name, { [key]: v }, null, null), spec = c.draw(c.parts(set), set), shown = lettersOf(C.svg(name, set)).flatMap(t => t.t.replace(/(?<![A-Z\d.])[\d.]+ ?[a-zA-ZµΩ]+/g, "").split(/[ ,]+/)), of = (k, told) => { const s = C.caption(name, set, k, group.knobs[k].label, told); assert(s.startsWith(first) && s.endsWith(last(told)), `${name}: the caption is "${s}"`); return s.slice(first.length, -last(told).length); }, kind = id => { const p = spec.parts.find(p => p.id === id); assert(p && KINDS[p.key], `${name}: ${id} has no kind`); return KINDS[p.key]; };
                for (const k in c.knobs) { const { part } = c.knobs[k]; assert.equal(of(k, ''), `${group.knobs[k].label} ${c.of ? 'moves the voltage of' : 'sets'} ${part}, ${kind(part)}.`, `${name}: the caption of ${k}`); assert(shown.includes(part), `${name}: the caption names ${part}, but the drawing does not`); }
                const k = Object.keys(c.knobs)[0]; for (const { id } of spec.parts) if (id && !Object.values(c.knobs).some(k => k.part === id)) assert.equal(of(k, id), id === 'OTA' ? 'This is an amplifier that puts out a current.' : (shown.includes(id) ? id : 'This') + ' is ' + kind(id).replace(shown.includes(id) ? /$^/ : 'a voltage source', 'a supply') + '.', `${name}: the caption of ${id}`);
                for (const { id } of spec.blocks || []) assert(/^(This is|These are|×1 is) (a|an|the) [a-z ]+\.$/.test(of(k, id)), `${name}: the caption of ${id} is "${of(k, id)}"`);
            }
        }
    },
    /* One letter for one thing: a C stands in a drawing once for each capacitor C and nowhere else. */
    letters({ C, L }) { for (const name in HAND) { const c = C.CIRCUITS[name], set = setOf(L, name, {}, null, null), spec = c.draw(c.parts(set), set); assert.equal(lettersOf(C.svg(name, set)).filter(t => t.t === 'C').length, spec.parts.filter(p => p.id === 'C').length, name + ': the letter C stands for more than the capacitor'); } },
    /* The voltage of a supply stands closer to its own arrow than to the wire of another one. */
    supplies({ C, L }) {
        let count = 0; for (const name in HAND) {
            const c = C.CIRCUITS[name], set = setOf(L, name, {}, null, null), spec = c.draw(c.parts(set), set), texts = lettersOf(C.svg(name, set)), gap = (t, [a, b, d, e]) => Math.hypot(Math.max(0, a - t.b, t.a - b), Math.max(0, d - t.e, t.d - e));
            for (const s of spec.parts.filter(p => p.key === 'vcc' && p.labelPos !== 'none')) { const { xMin, xMax, yMin, yMax } = root.draw(s.key, s).keepout.bounds, own = texts.filter(t => t.t === s.label.replace(/\u00a0/g, ' ')).map(t => [t, gap(t, [xMin, xMax, yMin, yMax])]).sort((a, b) => a[1] - b[1])[0]; assert(own, `${name}: no ${s.label}`); count++;
                for (const w of spec.wires) if (!w.some(([x, y]) => x === s.x && Math.abs(y - s.y) <= 10)) for (let i = 1; i < w.length; i++) { const [p, q] = [w[i - 1], w[i]], far = gap(own[0], [Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1])]); assert(own[1] < far, `${name}: "${s.label}" is ${own[1].toFixed(0)} away from its arrow and ${far.toFixed(0)} from another wire`); } }
        } assert(count >= 3, 'only ' + count + ' supplies found');
    },
    /* What the newcomer's review asked for, in the words that a reader sees. */
    plainly({ C, L }) {
        const of = C.CIRCUITS, words = s => C.plain(s).replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '), start = { ...L.start.synth, ...L.start.pedals }, say = (name, k, more = {}) => { const set = { ...start, ...more }; return words(of[name].knobs[k].also(of[name].parts(set), set)); };
        assert(/a small f sounds dark/.test(say('filter', 'cutoff'))); for (const name of ['filter', 'amplifier']) assert(/gm amperes for each volt between its two inputs\. The unit of gm is the siemens, S/.test(of[name].tells.OTA), name + ': gm without a meaning');
        assert(/an LFO, a low-frequency oscillator/.test(say('lfo', 'rate'))); for (const [name, k, word] of [['filter', 'resonance', 'Feedback r = '], ['overdrive', 'drive', 'Gain A = '], ['fuzz', 'gain', 'Gain A = '], ['amplifier', 'attack', 'Gain A = ']]) assert(words(of[name].knobs[k].sum(of[name].parts(start), start)).startsWith(word), `${name}: a letter without a word`);
        /* The wah at both ends of its pedal: at 0 Ω nothing comes back, and the sentence says so. */
        const range = L.PEDAL.wah.knobs.toe; for (let i = 0; i <= range.steps; i++) { const p = of.wah.parts({ ...start, toe: range.value(i) }), said = say('wah', 'toe', { toe: range.value(i) }); assert.equal(/nothing comes back to C, and f is at its top\. Turn Pedal down/.test(said), p.T === 0, 'the wah at ' + p.f); if (p.T) assert(said.includes(`= ${p.T}. C gets T times the coil voltage upside down`)); }
        const texts = name => lettersOf(C.svg(name, start)).map(t => t.t); assert(texts('envelope').includes('amplifier') && texts('amplifier').includes('envelope'), 'the envelope and the amplifier do not name each other');
        for (const name of ['chorus', 'delay']) assert.equal(texts(name).filter(t => /^half [12]$/.test(t)).length, 2, name + ': two equal wires for the clock'); for (const name of ['chorus', 'delay']) assert(/M1 conducts in the first half of each period and M2 in the second half/.test(of[name].tells.clock));
        for (const name in of) assert(/<details class="sd-leaves"><summary>What this circuit leaves out<\/summary><p>/.test(C.frame(name)), name + ': an open paragraph below the circuit');
    },
    /* The place above the drawing is as high as the longest sentence, so every sentence that a knob, a swap or a tap can bring has to be among the ones that are laid out: none may be longer. */
    room({ C, L }) {
        /* A number counts as one letter. The place is laid out 14 pixels narrower, which leaves room for the other digits and for three letters. */
        const bare = s => C.plain(s).replace(/<[^>]*>/g, '').replace(/[\d.]*\d/g, '0').length, length = ([sum, also]) => [sum ? bare(sum) : 0, bare(also)]; let most = 0;
        for (const name in HAND) { const c = C.CIRCUITS[name], group = L.SYNTH[blockOf(name)] || L.PEDAL[name], list = C.readings(name, setOf(L, name, {}, null, null), k => [0, group.knobs[k].steps >> 1, group.knobs[k].steps].map(group.knobs[k].value)).map(length); assert(list.length < 400, name + ': too many to lay out'); all(C, name, (c, swap, p, q) => { const set = setOf(L, name, swap, p, q), parts = c.parts(set); for (const k in c.knobs) { const [a, b] = length([c.knobs[k].sum(parts, set), c.knobs[k].also(parts, set)]); assert(list.some(([x, y]) => x >= a && y >= b - 3), `${name}: ${k} brings a sentence of ${b} letters that has no room`); most = Math.max(most, b); } }, [[0.25, 0.25], [0.75, 0.75], [0.1, 0.9]]); for (const t of Object.values(c.tells)) assert(list.some(([, y]) => y >= length(['', t])[1]), name + ': a part whose sentence has no room'); }
        assert(most <= 215, 'a sentence of ' + most + ' letters below a knob');
    },
    values({ C, L }) { HAND.fuzz.words = p => C.CIRCUITS.fuzz.knobs.bias.also(p).replace(/\u00a0/g, ' '); for (const name in HAND) { assert(C.CIRCUITS[name], name + ' has no circuit'); all(C, name, (c, swap, p, q) => { const set = setOf(L, name, swap, p, q); HAND[name].check(C.sound(set, [name]), c.parts(set), set); }); } let prevV = 9; for (const warm of [-10, 0, 10, 25]) { const set = { ...L.start.pedals, pair: 'OC44', warm }, p = C.CIRCUITS.fuzz.parts(set), rest = fuzzNodes('OC44', p.R2, p.RP, null, warm).d; near(p.V, rest, 0.006, `warm fuzz ${warm} K bias`); near(p.I2, rest / p.R2, 0.006, `warm fuzz ${warm} K current`); assert(p.V < prevV, `warm fuzz ${warm} K did not drop below ${prevV} V`); prevV = p.V; } },
    sums({ C, L }) {
        for (const name in HAND) all(C, name, (c, swap, p, q) => { const set = setOf(L, name, swap, p, q); for (const k in c.knobs) { const s = c.knobs[k].sum(c.parts(set), set); if (s) worked(C.plain(s)); const also = C.plain(c.knobs[k].also(c.parts(set), set)); assert(also.length > 10); for (const t of also.replace(/\u00a0/g, ' ').split(/\.(?:\s|$)|,\s/)) if (t.split('=').length > 2) worked(t); } }, Array.from({ length: 101 }, (_, i) => [i / 100, i / 100]));
        for (const c of Object.values(C.CIRCUITS)) for (const t of Object.values(c.tells)) for (const s of t.match(/[^.]*=[^.]*\d[^,]*/g) || []) if (/·|\{/.test(s)) worked(C.plain(s));
    },
    /* The knobs of a block are parts of its drawing, each with its own color, and every other part says what it does. */
    marks({ C, L }) {
        for (const name in HAND) {
            const c = C.CIRCUITS[name], set = setOf(L, name, {}, null, null), svg = C.svg(name, set), spec = c.draw(c.parts(set), set), ids = spec.parts.filter(p => p.id).map(p => p.id); assert.equal(new Set(ids).size, ids.length); assert(spec.parts.filter(p => p.key !== 'ground').length <= 14, name + ': too many parts');
            const group = L.SYNTH[blockOf(name)] || L.PEDAL[name]; assert.deepEqual(Object.keys(c.knobs).sort(), Object.keys(group.knobs).sort(), name + ': a knob without a part');
            for (const [k, knob] of Object.entries(c.knobs)) { const p = c.draw(c.parts(set), set, k).parts.find(p => p.id === knob.part); assert(p, `${name}: ${k} turns no part`); if (c.of) assert.equal(knob.tone, C.CIRCUITS[c.of].knobs[k].tone, `${name}: ${k} has another color than on the first drawing`); assert.equal(p.color, C.TONES[knob.tone], `${name}: the color of ${k}`); }
            for (const p of spec.parts) if (p.key !== 'ground' && p.key !== 'port') { assert(p.id, name + ': a part without a name: ' + p.key); const own = Object.values(c.knobs).some(k => k.part === p.id); assert(own || (c.tells[p.id] || '').length > 20, `${name}: ${p.id} says nothing`); if (!own) assert(!Object.values(C.TONES).includes(p.color), `${name}: ${p.id} has the color of a knob`); assert(svg.includes(`data-part="${p.id}"`), p.id + ' cannot be tapped'); }
            for (const m of svg.matchAll(/font-size="([\d.]+)"/g)) assert(Number(m[1]) >= 12, name + ': small letters'); assert(spec.width <= 352, name + ': too wide for a phone');
        }
    },
    /* A sentence that names a part sends the reader to the drawing, so the name has to stand there. No letters lie on a symbol. A digit of 12 pixels is 6.5 wide in the font of the page, and 6.6 is used here. */
    names({ C, L }) {
        for (const name in HAND) all(C, name, (c, swap, p, q) => {
            const set = setOf(L, name, swap, p, q), parts = c.parts(set), spec = c.draw(parts, set), svg = C.svg(name, set), texts = [...svg.matchAll(/<text\b([^>]*)>([^<]*)<\/text>/g)].map(([, at, t]) => { const of = k => (new RegExp(`\\b${k}="([^"]*)"`).exec(at) || [])[1], wide = 6.6 * t.length, x = Number(of('x')), left = { start: 0, middle: 0.5, end: 1 }[of('text-anchor') || 'start'] * wide; return { t, a: x - left, b: x - left + wide, d: Number(of('y')) - 9, e: Number(of('y')) }; });
            assert(texts.length > 5, name + ': no letters found'); const shown = texts.map(t => t.t).join(' '), words = [...Object.values(c.tells), ...Object.values(c.knobs).map(k => k.also(parts, set)), c.ask.question, c.ask.answer(parts), c.leaves].join(' ');
            for (const id of spec.parts.map(s => s.id).filter(id => id && id.length > 1)) if (new RegExp(`\\b${id}\\b`).test(words)) assert(new RegExp(`\\b${id}\\b`).test(shown), `${name}: a sentence names ${id}, but the drawing does not`);
            for (const s of spec.parts.filter(s => !['opamp', 'comparator'].includes(s.key))) { const { xMin, xMax, yMin, yMax } = root.draw(s.key, s).keepout.bounds; for (const t of texts) assert(t.b <= xMin + 1 || t.a >= xMax - 1 || t.e <= yMin + 1 || t.d >= yMax - 1, `${name}: "${t.t}" lies on ${s.id || s.key} at ${s.x}, ${s.y}`); }
        });
    },
    /* What nobody measured is called assumed, with the number that the model uses. The points of the data sheets stand beside it, each with its link. */
    assumed({ C }) {
        const text = C.CIRCUITS.overdrive.leaves, words = text.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '), guess = /Assumed: (?:[^.]|\.\d)*\./.exec(words); assert(guess, 'nothing is called assumed');
        for (const part of [`${GUITAR} V from a loud note, here and at the fuzz`, `${DIODES.led} V for the LED`, `${DIODES.germanium} V for germanium at 1 mA`, 'for both the slope of the silicon diode', `${(STEP * Math.LN10).toFixed(3)} V more for ten times the current`]) assert(guess[0].includes(part), 'not called assumed: ' + part);
        for (const [part, address] of [['2 V at 20 mA', 'assets.rs-online.com'], ['1.0 V at 5 mA', 'intranet.ee.ucl.ac.uk']]) { assert(words.replace(guess[0], '').includes(part), 'the data sheet says ' + part); assert(text.includes(address), 'no link for ' + part); }
        assert.equal((text.match(/<a href="https:\/\/[^"]+" target="_blank" rel="noopener noreferrer">[^<]+<\/a>/g) || []).length, 2); assert(words.length < 480, 'too long: ' + words.length);
    },
    /* The slow movement: at both ends and in the middle the sound is what the parts give there. */
    moves({ C, L }) {
        const start = L.start.pedals, L1 = 0.5;
        for (const wahC of ['1', '10', '22']) for (const [toe, peak] of [[2250, 4.7], [900, 1.4], [2250, 14], [410, 4.7]]) for (const rock of [1.6, 0]) {
            const set = { ...start, wahC, toe, peak, rock }, p = C.CIRCUITS.wah.parts(set), c = Number(wahC) * 1e-9, place = RP => 1 / (2 * Math.PI * Math.sqrt(L1 * c * (1 + 29.1 * RP / 100e3))), heel = place(100e3), end = place(p.RP), R = 1 / (1 / p.RQ + 1 / 68e3);
            for (const x of [-1, -0.5, 0, 0.5, 1]) { const b = bench(L, 'wah', set, x), band = b.of('biquad')[0], f = b.read(band.frequency) * Math.pow(2, b.read(band.detune) / 1200), goal = rock ? heel * Math.pow(end / heel, (x + 1) / 2) : end; near(f, goal, 0.012, `the band with the foot at ${x}`); near(b.read(band.Q), R / (2 * Math.PI * f * L1), 0.015, `Q with the foot at ${x}`); }
        }
        /* The gate voltage and the corner follow the triangle in a straight line. The wave leaves after the chosen number of stages, as strong as the guitar beside it. */
        for (const stages of ['2', '4', '6']) for (const wide of [0, 0.5, 0.9, 1]) for (const x of [-1, -0.4, 0, 0.7, 1]) {
            const set = { ...start, stages, wide }, p = C.CIRCUITS.phaser.parts(set), b = bench(L, 'phaser', set, x), slow = b.of('oscillator')[0], pairs = b.of('biquad'), into = b.made[1].inputs.filter(n => b.read(n.gain) > 1e-6);
            assert.equal(slow.type, 'triangle', 'another slow wave'); near(b.read(slow.frequency), 1 / (2 * p.RL * 1e-6), 0.006, 'the slow wave of the phaser'); for (const s of pairs) { assert.equal(s.type, 'allpass'); near(b.read(s.frequency), corner(-2.735 + x * 0.325 * p.RP / 10e3), 0.012, `the corner with the slow wave at ${x}`); assert(Math.abs(b.read(s.Q) - 0.5) < 1e-9, 'two equal stages'); }
            const depth = n => n.kind === 'biquad' ? 2 + depth(n.inputs[0]) : 0, ways = into.map(n => depth(n.inputs[0])).sort((a, c) => a - c); assert.deepEqual(ways, [0, Number(stages)], 'the stages behind each other'); near(b.read(into[0].gain), b.read(into[1].gain), 1e-9, 'the guitar and the shifted wave');
        }
    },
    /* The frame around a chosen part, at the ends of each knob and with each swap: it stands around the whole part, at least a third of it is there, and it keeps away from every letter. Here a letter counts as 0.6 of its height wide. The browser check `frames` measures the drawn letters. */
    frames({ C, L }) {
        for (const name in HAND) all(C, name, (c, swap, p, q) => {
            const set = setOf(L, name, swap, p, q), svg = C.svg(name, set), words = [...svg.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)"([^>]*)>([^<]*)<\/text>/g)].map(([, x, y, more, s]) => { const w = 7.2 * s.length, a = (/text-anchor="(\w+)"/.exec(more) || [])[1], l = a === 'end' ? x - w : a === 'middle' ? x - w / 2 : Number(x); return { s, l, r: l + w, t: y - 8.6, b: Number(y) + (/[gjpqyµ,]/.test(s) ? 2.4 : 0) }; });
            const parts = [...svg.matchAll(/data-part="(\w+)"[^>]*><rect x="([\d.-]+)" y="([\d.-]+)" width="([\d.-]+)" height="([\d.-]+)"[^>]*\/><path d="([^"]*)"\/><\/g>/g)]; assert.equal(parts.length, svg.split('data-part=').length - 1, name + ': a part without a frame');
            for (const [, id, x, y, w, h, d] of parts) {
                const pieces = [...d.matchAll(/M([\d.-]+) ([\d.-]+)(?:H([\d.-]+)|V([\d.-]+)|a6 6 0 0 1 ([\d.-]+) ([\d.-]+))/g)].map(([, a, b, H, V, dx, dy]) => { const c = H !== undefined ? Number(H) : dx !== undefined ? Number(a) + Number(dx) : Number(a), e = V !== undefined ? Number(V) : dy !== undefined ? Number(b) + Number(dy) : Number(b); return { l: Math.min(a, c), r: Math.max(a, c), t: Math.min(b, e), b: Math.max(b, e) }; }); assert.equal(pieces.length, d.split('M').length - 1, name + ', ' + id + ': a frame that this check cannot read');
                const l = Math.min(...pieces.map(v => v.l)), r = Math.max(...pieces.map(v => v.r)), t = Math.min(...pieces.map(v => v.t)), b = Math.max(...pieces.map(v => v.b)), long = pieces.reduce((s, v) => s + Math.hypot(v.r - v.l, v.b - v.t), 0); assert(l >= x - 0.1 && t >= y - 0.1 && r <= Number(x) + Number(w) + 0.1 && b <= Number(y) + Number(h) + 0.1, `${name}, ${id}: a frame beside its place`); assert(long > (r - l + b - t) * 2 / 3 && r - l > 8 && b - t > 8, `${name}, ${id}: hardly anything is left of the frame`);
                for (const v of pieces) for (const s of words) assert(v.r < s.l - 1 || v.l > s.r + 1 || v.b < s.t - 1 || v.t > s.b + 1, `${name}, ${id}: the frame touches "${s.s}"`);
            }
        });
    },
    /* What the two delay lines do: the time of the chain with the slow wave at five places, the share that goes back, and room in the line for the longest time of all settings. */
    chains({ C, L }) {
        const start = L.start.pedals, late = b => b.of('delay')[0], share = (n, from) => n.inputs.length === 1 && n.inputs[0] === from;
        for (const buckets of ['1024', '2048', '4096']) for (const later of [3.5, 8, 40]) for (const drift of [0, 1.4, 2]) for (const x of [-1, -0.4, 0, 0.7, 1]) {
            const set = { ...start, buckets, later, drift }, p = C.CIRCUITS.chorus.parts(set), b = bench(L, 'chorus', set, x), slow = b.of('oscillator')[0], line = late(b), goal = walk(Number(buckets), p.RT, x * 0.25 * p.RP / 10e3), got = b.read(line.delayTime);
            assert.equal(slow.type, 'sine'); near(b.read(slow.frequency), 1 / (2 * p.RL * 1e-6), 0.006, 'the slow wave of the chorus'); near(got, goal, 0.008, `the copy with the slow wave at ${x}`); assert(got <= line.most, `a time of ${got} s, and the line ends at ${line.most} s`);
            const wet = b.of('gain').find(n => share(n, line)); assert(b.made[1].inputs.includes(wet) && b.made[1].inputs.some(n => share(n, b.made[0])), 'the adder gets the guitar and the copy');
        }
        for (const chain of ['2048', '4096', '8192']) for (const [time, repeats, echo] of [[32, 0, 1], [227, 0.4, 0.5], [342, 0.8, 0]]) {
            const set = { ...start, chain, time, repeats, echo }, p = C.CIRCUITS.delay.parts(set), b = bench(L, 'delay', set, 0), line = late(b), rest = b.of('delay')[1], wet = b.made[1].inputs.find(n => share(n, rest) && share(rest, line)), back = line.inputs.find(n => n !== b.made[0]); assert(wet, 'the echoes do not reach the output'); assert(back, 'nothing goes back into the chain');
            near(b.read(line.delayTime) + b.read(rest.delayTime), walk(Number(chain), p.RT), 0.006, 'the time of the echo'); assert(b.read(line.delayTime) <= line.most); assert(Math.abs(b.read(wet.gain) - p.RV / 10e3) < 1e-9, 'the share of RV'); assert(Math.abs(b.read(back.gain) - p.RR / 10e3) < 1e-9, 'the share of RR'); assert(b.made[1].inputs.includes(b.made[0]), 'the guitar itself');
        }
    },
    /* The numbers in the sentences: how late the copy comes at both ends of the slow wave, how long the stages take, how strong the echoes are, and both answers. */
    late({ C, L }) {
        const words = s => C.plain(s).replace(/\u00a0/g, ' '), ms = (n, u) => Number(n) * { s: 1, ms: 1e-3 }[u], find = (re, text) => { const m = re.exec(text); assert(m, 'not said: ' + re + ' in: ' + text); return m; };
        for (const buckets of ['1024', '2048', '4096']) for (const later of [3.5, 8, 40]) for (const drift of [0, 1.4, 2]) {
            const set = { ...L.start.pedals, buckets, later, drift }, c = C.CIRCUITS.chorus, p = c.parts(set), N = Number(buckets), most = 0.25 * p.RP / 10e3, said = words(c.knobs.drift.also(p, set));
            if (drift) { const m = find(/The copy comes ([\d.]+) (m?s) to ([\d.]+) (m?s) late/, said); near(ms(m[1], m[2]), walk(N, p.RT, -most), 0.012, 'the earliest copy'); near(ms(m[3], m[4]), walk(N, p.RT, most), 0.012, 'the latest copy'); near(Number(find(/up to ([\d.]+)% longer or shorter/, said)[1]) / 100, most, 0.006, 'the share of the slow wave'); } else assert(/keeps its pitch/.test(said));
            find(/moves every sample one stage on, and the sound comes out after the time t/, words(c.knobs.later.also(p, set))); near(p.t, walk(N, p.RT), 0.006, 'the time t'); find(new RegExp(`= ${N}/\\(2 ·`), words(c.knobs.later.sum(p, set))); if (N === 4096) near(ms(...find(/it comes ([\d.]+) (m?s) late/, words(c.ask.answer(p))).slice(1)), 4 * walk(1024, p.RT), 0.006, 'the answer about the stages');
        }
        assert.deepEqual([C.CIRCUITS.chorus.ask.change, C.CIRCUITS.chorus.ask.back].map(v => v.buckets), ['4096', '1024']); assert.deepEqual([C.CIRCUITS.delay.ask.change, C.CIRCUITS.delay.ask.back].map(v => v.chain), ['4096', '8192']);
        for (const time of [32, 227, 342]) for (const repeats of [0, 0.4, 0.8]) for (const echo of [0, 0.5, 1]) {
            const set = { ...L.start.pedals, chain: '4096', time, repeats, echo }, c = C.CIRCUITS.delay, p = c.parts(set), m = find(/every ([\d.]+) (m?s) in place of ([\d.]+) (m?s)/, words(c.ask.answer(p))); near(ms(m[1], m[2]), walk(4096, p.RT), 0.006, 'the faster echoes'); near(ms(m[3], m[4]), walk(8192, p.RT), 0.006, 'the slower echoes');
            const again = words(c.knobs.repeats.also(p, set)), first = words(c.knobs.echo.also(p, set)); if (repeats) near(Number(find(/([\d.]+) times as strong as the one before/, again)[1]), p.RR / 10e3, 1e-9, 'the next echo'); else assert(/only one echo/.test(again)); if (echo === 1) find(/echo is as strong as the guitar/, first); else if (echo) near(Number(find(/([\d.]+) times as strong as the guitar/, first)[1]), p.RV / 10e3, 1e-9, 'the first echo'); else assert(/only the guitar/.test(first));
        }
        /* Two equal capacitors, one with a sample and one empty: a plain switch leaves half in the first one. */
        for (const name of ['chorus', 'delay']) { const said = words(C.CIRCUITS[name].leaves), { M2, C2 } = C.CIRCUITS[name].tells; assert(/A plain switch would stop halfway, with half of the sample left in C1/.test(M2) && /then the whole sample is in C2/.test(M2) && /The clock lifts it together with the gate of M2/.test(C2), name + ' does not say what the chip does better'); assert(/filters? .*not drawn|Not drawn: the filters/.test(said), name + ' does not name the filters'); assert(C.CIRCUITS[name].leaves.includes('10 to 200 kHz'), name + ': the limits of the clock'); }
    },
    /* The current source and the pickup are weak. A buffer has to stand between them and everything that takes current, and nothing may lead around it. */
    fed({ C, L }) {
        const drawn = (name, more = {}) => { const c = C.CIRCUITS[name], set = { ...setOf(L, name, {}, null, null), ...more }, spec = c.draw(c.parts(set), set), b = (spec.blocks || []).find(b => b.id === 'buffer'); assert(b && b.label === '×1', name + ' has no buffer'); return hangs(spec); }, net = (nets, pin) => { const n = nets.filter(n => n.includes(pin)); assert.equal(n.length, 1, pin + ' hangs on ' + n.length + ' wires'); return n[0]; };
        const o = drawn('oscillator'); assert.deepEqual(net(o, 'C.a'), ['C.a', 'I.out', 'K1.in_pos', 'S.a', 'buffer.left'], 'what hangs on C of the oscillator'); assert.deepEqual(net(o, 'buffer.right'), ['K2.in_neg', 'buffer.right', 'port.a'], 'what the buffer of the oscillator feeds');
        for (const stages of ['2', '4', '6']) { const p = drawn('phaser', { stages }); assert.deepEqual(net(p, 'buffer.left'), ['buffer.left', 'port.a'], 'what hangs on the guitar'); assert.deepEqual(net(p, 'buffer.right'), ['C.a', 'R1.a', 'buffer.right', 'sum.other'], 'what the buffer of the phaser feeds'); }
        /* Without the buffer of the oscillator: C gets I, and the input resistors of the filter take V/R away. Step by step until nothing moves. */
        const words = s => C.plain(s).replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '), find = (re, text) => { const m = re.exec(text); assert(m, 'not said: ' + re + ' in: ' + text); return m; };
        const start = L.start.synth, p = C.CIRCUITS.oscillator.parts(start), ohms = ['R1', 'R2'].reduce((sum, id) => sum + 1e3 * parseFloat(C.CIRCUITS.filter.draw(C.CIRCUITS.filter.parts(start), start).parts.find(s => s.id === id).value), 0); let v = 0; for (let i = 0; i < 5000; i++) v += (p.I - v / ohms) * 1e-6 / p.C; assert(v < 5, 'the oscillator would run without its buffer');
        /* A part that takes a tenth of I at 5 V: C still gets there, but later. */
        const until5 = drain => { let u = 0, n = 0; while (u < 5 && n < 1e6) { u += (p.I - u * drain) * 1e-7 / p.C; n++; } return n; }; assert(until5(0.1 * p.I / 5) > 1.03 * until5(0) && until5(0.1 * p.I / 5) < 1e6, 'a part at C changes nothing'); find(/A part connected to C itself would take some of the current I\. C would then fill more slowly, and the note would fall/, words(C.CIRCUITS.oscillator.tells.buffer));
        /* Without the buffer of the phaser: node voltages with a pickup of 10 kΩ. The minus input follows the plus input, so R1 carries only the voltage across C. */
        const left = (f, R) => { const w = 2 * Math.PI * f * 47e-9 * R, d = 1 + w * w, re = 1 / d, im = -w / d, k = 1 / 10e3, gr = re * k - w / R * im, gi = im * k + w / R * re; return 1 / Math.hypot(1 + 10e3 * gr, 10e3 * gi); }, h = C.CIRCUITS.phaser.parts({ ...L.start.pedals, wide: 1 });
        near(left(1, 4e3), 0.5, 0.01, 'the low notes'); assert(left(20e3, h.high.R) < 0.25 && left(20e3, h.low.R) > 0.6, 'the high notes at both ends of the slow wave'); find(/a pickup of 10 kΩ would lose half of its voltage at low notes, and at high ones a share that changes with J1/, words(C.CIRCUITS.phaser.tells.buffer));
    },
    /* The numbers that came with the technical review, each worked out another way than on the page. */
    reviewed({ C, L }) {
        const words = s => C.plain(s).replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '), find = (re, text) => { const m = re.exec(text); assert(m, 'not said: ' + re + ' in: ' + text); return m; }, of = C.CIRCUITS, say = (name, k, set) => words(of[name].knobs[k].also(of[name].parts(set), set)), start = { ...L.start.synth, ...L.start.pedals };
        /* RQ. Four equal stages one after the other, each 1/(1 + jx), and the end times r is taken from the input. */
        const loop = (x, r) => { let re = 1, im = 0; const d = 1 + x * x; for (let i = 0; i < 4; i++) [re, im] = [(re + im * x) / d, (im - re * x) / d]; return Math.hypot(re, im) / Math.hypot(1 + r * re, r * im); }, peak = r => { let best = 0; for (let x = 0; x < 2; x += 0.002) if (loop(x, r) > loop(best, r) * (1 + 1e-9)) best = x; return best; };
        for (let i = 0; i <= 100; i++) {
            const set = { ...start, resonance: 3.9 * i / 100 }, r = of.filter.parts(set).r, said = say('filter', 'resonance', set), low = 1 / loop(1e-3, r), top = peak(r);
            if (/changes hardly anything/.test(said)) { assert(top < 0.1 && low < 1.4, 'RQ changes something at r = ' + r); continue; }
            assert(top > 0, 'no band stands out at r = ' + r); near(Number(find(/far below f gets ([\d.]+) times weaker/, said)[1]), low, 0.006, 'the low notes at r = ' + r); const [, one, part] = find(/plays the sound (\d) \+ r\/(\d) times louder/, words(of.filter.leaves)); near(Number(one) + r / part, L.ladder(1e-3, 1, r) * low, 0.006, 'what the page gives back at r = ' + r); find(/The knob stops just below r = 4, where the filter would make its own tone/, said); assert(r < 4 && of.filter.parts({ ...start, resonance: 3.9 }).r > 3.8, 'the end of the knob');
            const high = 20 * Math.log10(loop(top, r) * low); if (/a narrow band just below f stands out/.test(said)) assert(top > 0.7 && top < 1 && high > 4, `the band at r = ${r} lies at ${top} f and is ${high} dB high`); else { find(/a wide band below f holds up better/, said); assert(top < 0.75 && high < 5, 'a narrow band at r = ' + r); }
        }
        const dB = x => 20 * Math.log10(loop(x, 0)), more = find(/each takes away (\d+) dB at f, so all four take away (\d+) dB there\. Far above f, they take away (\d+) dB more with each octave/, words(of.filter.tells.more)); assert.equal(Number(more[2]), Math.round(-dB(1))); assert.equal(Number(more[1]), Math.round(-dB(1) / 4)); assert.equal(Number(more[3]), Math.round(dB(32) - dB(64)));
        /* The limit of the chip. One stage gets a step, and after the time 1/(2π · f) it has 1 - 1/e of it. */
        const chip = find(/The real chip allows (\d+) mA for I at most\. With (\d+) nF that is (\d+) kHz/, words(of.filter.leaves)); assert.equal(chip[1], '2', 'absolute maximum in the LM13700 data sheet'); let v = 0, t = 0; while (v < 1 - Math.exp(-1)) { v += 19.2 * chip[1] * 1e-3 * (1 - v) / 101 / (chip[2] * 1e-9) * 1e-8; t += 1e-8; } assert.equal(Number(chip[3]), Math.round(1e-3 / (2 * Math.PI * t)), 'the cutoff at the limit of the chip');
        /* gm is q/(2kT) for each ampere. */
        const slope = celsius => 1.602177e-19 / (2 * 1.380649e-23 * (celsius + 273.15)); near(slope(25), 19.2, 0.02, 'gm at 25 degrees'); for (const name of ['filter', 'amplifier']) { const m = find(/19\.2\/V holds at (\d+) °C\. Ten degrees more make gm about (\d+)% smaller/, words(of[name].leaves)); assert.equal(Number(m[2]), Math.round(100 * (1 - slope(Number(m[1]) + 10) / slope(Number(m[1])))), name + ': gm in the heat'); }
        /* Jumps in one period: the sawtooth falls once, the square changes twice, and the folded sawtooth has the same height before and after the fall. */
        const jumps = wave => { let n = 0; for (let i = 0; i < 1000; i++) if (Math.abs(wave((i + 1) % 1000 / 1000) - wave(i / 1000)) > 0.1) n++; return n; }; assert.deepEqual([x => x, x => x < 0.5 ? 1 : 0, x => 1 - Math.abs(2 * x - 1)].map(jumps), [1, 2, 0]);
        const slow = { ...start, oscillatorC: '10' }; for (const text of [say('oscillator', 'octave', slow), words(of.oscillator.ask.answer(of.oscillator.parts(slow)))]) find(/With Saw you hear one click each time S empties C\. Square clicks twice as often, and Triangle has no jump that could click/, text);
        /* K1 lets S go as soon as C is below 5 V, so something has to hold S. */
        find(/Not drawn: the circuit that turns the key into the current I, and the part that keeps S closed until C is empty\. Without that part, K1 would open S as soon as C is a little below 5 V/, words(of.oscillator.leaves));
        /* The attack from 0 V, and from a C that a note before has left at half of its way. */
        near(Math.log(7.5 / 2.5), 1.1, 0.002, 'the attack from 0 V'); assert(Math.log(5 / 2.5) < 0.7); find(/The time t holds for an empty C/, say('envelope', 'attack', start));
        /* The same current through both kinds of diodes, up to what the loudest chord drives. */
        for (const volts of [0.05, 0.1, 0.2, 0.4]) { const times = across(volts, 1e12, 'led', 1) / across(volts, 1e12, 'silicon', 1); assert(times > 3 && times < 4, 'an LED needs ' + times); } find(/an LED needs more than three times the voltage/, words(of.overdrive.ask.answer(of.overdrive.parts(start))));
        for (const [name, k] of [['overdrive', 'drive'], ['fuzz', 'gain']]) find(/The page keeps the loudness the same/, say(name, k, start));
        find(/A loud note gets a little distorted there, and the sound leaves that out/, words(of.phaser.leaves));
        /* One sample in each period of the clock. A sound above half of the clock leaves the same samples as one below it, so nobody can tell them apart. */
        for (const [name, set] of [['chorus', start], ['delay', start]]) {
            const f = of[name].parts(set).f, taken = hertz => Array.from({ length: 50 }, (_, n) => Math.cos(2 * Math.PI * hertz * n / f)), same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6), half = { 'half of the clock f': 0.5, 'the clock f': 1 }[find(/Only sounds below (.*?) come through right\. A filter in front of the chain takes away the rest/, words(of[name].tells.M1))[1]];
            const twin = part => Array.from({ length: 99 }, (_, i) => (i + 1) / 100).some(q => Math.abs(q - part) > 1e-9 && q < part && same(taken(q * f), taken(part * f))); assert(!twin(half - 0.05) && twin(half + 0.05), name + ': the limit is not at ' + half + ' of the clock');
            find(/the resistors that keep the guitar above 0 V/, words(of[name].leaves)); find(/One such chip, the MN3207, has 1024 stages\. More stages are several of them in a row, or a longer chip\. There are chips with 4096 stages/, words(of[name].tells.others));
        }
        /* The way through the chain, one half period after the other, while the slow wave moves the clock. Where the short sum of the page is off by more than 3%, the page says so. */
        const sways = (N, RT, most, rate) => { let a = Infinity, b = 0; for (let k = 0; k < 48; k++) { const from = k / 48 / rate; let t = from; for (let i = 0; i < N; i++) t += RT * CLOCK_C * (1 + most * Math.sin(2 * Math.PI * rate * t)); a = Math.min(a, t - from); b = Math.max(b, t - from); } return (b - a) / 2; };
        for (const buckets of ['1024', '2048', '4096']) for (const later of [3.5, 8, 20, 40]) for (const wave of [0.1, 0.8, 2, 5]) {
            const set = { ...start, buckets, later, wave, drift: 2 }, p = of.chorus.parts(set), said = say('chorus', 'drift', set), real = sways(Number(buckets), p.RT, 0.25, p.rate); if (Math.abs(real / p.move - 1) > 0.03) find(/A real chain sways less\. At full Depth, 160 ms and 5 Hz/, said); else if (Math.abs(real / p.move - 1) < 0.01) assert(!/A real chain/.test(said), 'a warning without a reason');
            if (/A real chain/.test(said)) { const m = find(/At full Depth, (\d+) ms and (\d+) Hz, it would sway by about (\d+) ms, not (\d+) ms/, said); assert.equal(Number(m[4]), 0.25 * m[1]); assert.equal(Number(m[3]), Math.round(1e3 * sways(4096, m[1] * 1e-3 / 4096 / CLOCK_C, 0.25, Number(m[2]))), 'the sway of a real chain'); }
        }
        find(/the delay follows the slow wave at once\. That holds only while the delay is much shorter than one round of the slow wave/, words(of.chorus.leaves));
        for (const c of Object.values(of)) assert(words(c.leaves).split(/\s+/).length <= 100, 'a paragraph of more than 100 words');
    },
    /* Both pedals get the same guitar. The overdrive gives the voltage of the guitar plus the voltage across RF and the diodes, the fuzz the voltage of its collector. Both pages name the voltage. */
    guitars({ C, L }) {
        const at = (name, x, kind) => { const b = bench(L, name, L.start.pedals, 0), from = { value: x, inputs: [] }; b.made[0].inputs.push({ kind: 'constant', offset: from }); return kind ? b.read({ value: 0, inputs: b.of('shaper') }) : b.read({ value: 0, inputs: b.of('biquad')[1].inputs }); };
        const o = C.CIRCUITS.overdrive.parts(L.start.pedals), p = C.CIRCUITS.fuzz.parts(L.start.pedals), out = v => fuzzNodes(p.kind, p.R2, p.RP, v).d;
        for (const x of [-1, -0.1, 0.01, 0.1, 1]) near(at('overdrive', x), x * GUITAR + across(x * GUITAR, o.RF, o.kind, Number(o.sides)), 0.004, `the overdrive for a sample of ${x}`);
        for (const x of [-0.02, -0.005, 0.005, 0.02]) near(at('fuzz', x, true), out(x * GUITAR) - out(null), 0.02, `the fuzz for a sample of ${x}`);
        const words = s => s.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '); for (const name of ['overdrive', 'fuzz']) assert.deepEqual([...words(C.CIRCUITS[name].leaves).matchAll(/([\d.]+) V from a (?:loud note|string|hard)/g)].map(m => Number(m[1])), [GUITAR], name + ': the page names another guitar');
        assert(words(C.CIRCUITS.overdrive.knobs.drive.also(o)).includes(`A string that gives ${GUITAR} V `), 'the sentence below Drive names another guitar');
        /* The pickup and the input of the fuzz share the voltage of a soft note. With RP at 0 Ω the pickup keeps about half of it, and more at every other setting. */
        const lost = (pair, gain) => { const q = C.CIRCUITS.fuzz.parts({ ...L.start.pedals, pair, gain }), base = v => fuzzNodes(pair, q.R2, q.RP, v).b; return 1 - (base(2e-5) - base(-2e-5)) / 4e-5; }; assert(Math.abs(lost('OC44', 1920) - 0.5) < 0.02, 'not half: ' + lost('OC44', 1920)); for (const v of [lost('OC44', 800), lost('OC44', 43), lost('AC128', 1920)]) assert(v > 0.7, 'the pickup keeps only ' + v);
        assert(C.CIRCUITS.fuzz.tells.Q1.includes('the 10 kΩ of the pickup take about half of a soft note or more'), 'nothing about the load on the guitar');
    },
    /* What the pedal puts on its first filter is the voltage of the collector, for a soft and a loud string and also behind the wah, which can make the guitar six times larger. The voltages are those of the guitar. */
    bends({ C, L }) {
        for (const more of [{}, { gain: 45 }, { bias: 4.3 }, { pair: 'AC128' }, { pair: 'AC128', gain: 43, bias: 7 }]) {
            const set = { ...L.start.pedals, ...more }, p = C.CIRCUITS.fuzz.parts(set), at = v => fuzzNodes(set.pair, p.R2, p.RP, v).d, b = bench(L, 'fuzz', set, 0), from = { value: 0, inputs: [] }; b.made[0].inputs.push({ kind: 'constant', offset: from });
            for (const v of [-6 * GUITAR, -0.3, -0.2, -0.015, -0.001, 0, 0.001, 0.015, 0.2, 0.3, 6 * GUITAR]) { from.value = v / GUITAR; const got = b.read({ value: 0, inputs: b.of('shaper') }); assert(Math.abs(got - (at(v) - at(null))) < 0.03, `the pedal gives ${got} V for ${v} V from the guitar, not ${at(v) - at(null)}`); }
        }
        /* The bias without even harmonics: a sine of the browser test, and the second harmonic of the curve, which values() has compared with the hand calculation, on both sides of the setting that the test uses. */
        const second = bias => { const set = { ...L.start.pedals, bias }, p = C.CIRCUITS.fuzz.parts(set); let one = 0, two = 0; const N = 160; for (let i = 0; i < N; i++) { const t = Math.PI * (i + 0.5) / N, y = p.line.at(0.015 * Math.cos(t)); one += y * Math.cos(t); two += y * Math.cos(2 * t); } return two / one; };
        assert(Math.abs(second(4.25)) < 1e-3, 'a bias of 4.25 V still makes even harmonics: ' + second(4.25)); assert(second(4.1) * second(4.4) < 0, 'the even harmonics do not change their sign around 4.25 V'); assert(Math.abs(second(1.6)) > 0.15, 'not lopsided at 1.6 V');
        /* What the reader hears: a loud note of 0.2 V and a soft one of 0.02 V, as sines, harmonic by harmonic against the hand calculation. The limit is 1% of the first harmonic, as in the browser. */
        for (const [bias, volts] of [[1.6, GUITAR], [1.6, GUITAR / 10], [4.25, GUITAR]]) {
            const set = { ...L.start.pedals, bias }, p = C.CIRCUITS.fuzz.parts(set), b = bench(L, 'fuzz', set, 0), from = { value: 0, inputs: [] }; b.made[0].inputs.push({ kind: 'constant', offset: from });
            const got = harmonics(v => { from.value = v / GUITAR; return b.read({ value: 0, inputs: b.of('shaper') }); }, volts), hand = harmonics(v => fuzzNodes(set.pair, p.R2, p.RP, v).d, volts);
            got.forEach((h, i) => assert(Math.abs(h - hand[i]) < 0.01 * hand[0], `${volts} V at a bias of ${bias} V, harmonic ${i + 1}: ${h}, not ${hand[i]}`));
            /* At 4.25 V a loud note has a second harmonic of 0.02%. It has to be the calculated one, with a tenth of it to spare. */
            if (bias === 4.25) assert(Math.abs(got[1] / got[0] - hand[1] / hand[0]) < 0.1 * Math.abs(hand[1] / hand[0]), `a loud note at 4.25 V: second harmonic ${got[1] / got[0]}, not ${hand[1] / hand[0]}`);
        }
        /* The sentence below Bias: a loud note that is said to hit both ends has a second harmonic at most half as strong as while it fades, and there it has to be heard. */
        for (const pair of ['OC44', 'AC128']) for (const gain of [43, 150, 800, 1920]) for (const bias of [0.5, 1.6, 3, 4.25, 5.5, 7]) {
            const set = { ...L.start.pedals, pair, gain, bias }, p = C.CIRCUITS.fuzz.parts(set), says = C.CIRCUITS.fuzz.knobs.bias.also(p), part = v => { const h = harmonics(p.line.at, v, 60); return 20 * Math.log10(Math.abs(h[1] / h[0])); }, loud = part(GUITAR), fading = Math.max(...Array.from({ length: 24 }, (_, i) => part(GUITAR * Math.pow(0.82, i + 1)))), where = `${pair}, Fuzz ${gain}, Bias ${bias}: ${loud.toFixed(0)} dB loud, ${fading.toFixed(0)} dB while it fades`;
            if (says.includes('A loud note hits both ends.')) assert(loud < -20 && loud < fading - 6 && fading > -21, 'not true, ' + where); else if (says.includes('gets lopsided')) assert(loud > -29, 'nothing about loud notes, ' + where); else assert(says.includes('even harmonics get weak') && loud < -30 && fading < -30, 'not weak, ' + where);
        }
    },
    /* The overdrive too: what it puts on its last filter, for a soft string, the loudest chord of the phrase (1.96 samples) and behind the wah, which can make the guitar six times larger. The limit is 4 mV, because the curve is a row of short straight lines. */
    reaches({ C, L }) {
        const loudest = L.phrase().guitar.reduce((m, v) => Math.max(m, Math.abs(v)), 0) * GUITAR; assert(loudest > 0.38 && loudest < 0.4, 'the loudest chord: ' + loudest);
        for (const diodes of ['silicon', 'led', 'germanium']) for (const sides of ['1', '2']) for (const drive of [1, 3, 18, 80]) {
            const set = { ...L.start.pedals, diodes, sides, drive }, p = C.CIRCUITS.overdrive.parts(set), b = bench(L, 'overdrive', set, 0), from = { value: 0, inputs: [] }; b.made[0].inputs.push({ kind: 'constant', offset: from });
            for (const v of [-6 * GUITAR, -loudest, -0.2, -0.01, -0.001, 0.001, 0.01, 0.2, loudest, 6 * GUITAR]) { from.value = v / GUITAR; const got = b.read({ value: 0, inputs: b.of('biquad')[1].inputs }), goal = v + across(v, p.RF, diodes, Number(sides)); assert(Math.abs(got - goal) < 0.004, `${diodes}, ${sides} on a side, Drive ${drive}: the pedal gives ${got} V for ${v} V from the guitar, not ${goal}`); }
        }
    },
    /* A block without a pin of its own is a part too, so a tap on it gets an answer. */
    blocks({ C, L }) { for (const name in HAND) { const c = C.CIRCUITS[name], set = setOf(L, name, {}, null, null); for (const b of c.draw(c.parts(set), set).blocks || []) assert((c.tells[b.id] || '').length > 20, `${name}: the block ${b.id} says nothing`); } },
    /* Values from a source stand beside the link to it, and what nobody measured is called assumed. */
    sourced({ C }) {
        for (const [name, { links, says }] of Object.entries(SOURCES)) {
            const text = C.CIRCUITS[name].leaves, words = text.replace(/<[^>]*>/g, '').replace(/\u00a0/g, ' '), found = [...text.matchAll(/<a href="([^"]+)" target="_blank" rel="noopener noreferrer">[^<]+<\/a>/g)].map(m => m[1]);
            assert.deepEqual(found, links, name + ': the links'); for (const part of says) assert(words.includes(part), `${name} does not say: ${part}`); assert(words.length < 480, `${name}: too long: ${words.length}`);
        }
    },
    drawings({ C, L }) {
        const { issues } = require('./test-diagram-geometry'), { measure } = require('./test-wiring-style'), { checkDrawings } = require('./check-diagram-nets');
        for (const name in HAND) all(C, name, (c, swap, p, q) => {
            const set = setOf(L, name, swap, p, q), spec = c.draw(c.parts(set), set), figure = { spec, svg: C.svg(name, set) }, bad = issues(figure); assert.deepEqual(bad.map(b => JSON.stringify(b)), [], `${name} ${JSON.stringify(swap)}`);
            const m = measure(figure); if (p === null) seen[name] = m; for (const k in m) assert.equal(m[k], 0, `${name}: ${k}`); assert.deepEqual(checkDrawings('synth-circuits#' + name, [spec]).findings.map(f => f.kind + ' ' + f.msg), [], name);
        });
    }
};
/* What hangs on each wire of a drawing: the pins of the parts, and the blocks with the side where the wire ends. */
function hangs(spec) {
    const { pinsOf } = require('./check-diagram-nets'), on = ([x, y], [[a, b], [c, d]]) => x > Math.min(a, c) - 0.1 && x < Math.max(a, c) + 0.1 && y > Math.min(b, d) - 0.1 && y < Math.max(b, d) + 0.1, lines = w => w.slice(1).map((p, i) => [w[i], p]), lies = (p, w) => lines(w).some(l => on(p, l));
    const nets = []; for (const w of spec.wires) { const own = nets.filter(n => n.some(v => v.some(p => lies(p, w)) || w.some(p => lies(p, v)))); for (const n of own) nets.splice(nets.indexOf(n), 1); nets.push([w, ...own.flat()]); }
    const side = (b, [x, y]) => Math.abs(y - b.y) <= b.h / 2 + 0.1 && Math.abs(x - b.x) <= b.w / 2 + 0.1 ? (Math.abs(x - b.x + b.w / 2) < 0.1 ? 'left' : Math.abs(x - b.x - b.w / 2) < 0.1 ? 'right' : 'other') : '';
    return nets.map(n => [...spec.parts.flatMap(s => pinsOf(s).filter(p => n.some(w => lies([p.x, p.y], w))).map(p => (s.id || s.key) + '.' + p.name)), ...(spec.blocks || []).flatMap(b => n.flatMap(w => [w[0], w[w.length - 1]].map(p => side(b, p)).filter(Boolean).map(s => b.id + '.' + s)))].sort());
}
/* The nodes of one pedal without a sound system. x is where its slow oscillator stands, from -1 to 1. read(param) is the value with everything that is connected to it. */
function bench(L, name, set, x) {
    const made = [], param = value => ({ value, inputs: [] }), node = (kind, more) => { const n = { kind, inputs: [], connect(to) { to.inputs.push(n); return to; }, start() {}, ...more }; made.push(n); return n; }, sum = list => list.reduce((s, n) => s + out(n), 0), read = p => p.value + sum(p.inputs);
    function out(n) { if (n.kind === 'oscillator') return x; if (n.kind === 'constant') return read(n.offset); if (n.kind === 'gain') return n.inputs.length ? read(n.gain) * sum(n.inputs) : 0; if (n.kind === 'shaper') { const at = (Math.max(-1, Math.min(1, sum(n.inputs))) + 1) / 2 * (n.curve.length - 1), i = Math.min(n.curve.length - 2, Math.floor(at)); return n.curve[i] + (at - i) * (n.curve[i + 1] - n.curve[i]); } return 0; }
    const ctx = { currentTime: 0, sampleRate: 48000, createGain: () => node('gain', { gain: param(1) }), createConstantSource: () => node('constant', { offset: param(1) }), createOscillator: () => node('oscillator', { frequency: param(440), type: 'sine' }), createBiquadFilter: () => node('biquad', { frequency: param(350), detune: param(0), Q: param(1), gain: param(0) }), createWaveShaper: () => node('shaper', { curve: null }), createDelay: most => node('delay', { delayTime: param(0), most }) };
    L.BUILD[name](ctx, node('gain', { gain: param(1) }), node('gain', { gain: param(1) }), n => n)((p, value) => { p.value = value; }, L.real(set)); return { made, read, of: kind => made.filter(n => n.kind === kind) };
}
const seen = {};
const SOURCES = {
    chorus: { links: ['https://experimentalistsanonymous.com/diy/Datasheets/MN3207.pdf'], says: ['1024 stages', '10 to 200 kHz', 'All part values are chosen for this page', 'Simplified: the delay follows the slow wave at once', 'a second transistor in each stage'] },
    delay: { links: ['https://experimentalistsanonymous.com/diy/Datasheets/MN3207.pdf'], says: ['1024 stages', 'eight', '10 to 200 kHz', 'All part values are chosen for this page', '3.5 kHz', 'a second transistor in each stage'] },
    fuzz: { links: ['https://www.hsu-hh.de/ant/wp-content/uploads/sites/699/2017/10/Holmes-Holters-van-Walstijn-2017-Comparison-of-Germanium-Bipolar-Junction-Transistor-Models-for-Real-time-Circuit-Simulation2.pdf', 'https://gitec-forum-eng.de/wp-content/uploads/2019/02/poteg-10-08-05-5-fuzz-face.pdf', 'https://sound-au.com/articles/guitar-voltage.htm', 'https://gitec-forum-eng.de/wp-content/uploads/2019/02/poteg-10-01-preamplifier.pdf'], says: ['one measured OC44 and one AC128', 'R1 and RF stand in', '36 and 62 kΩ', `Assumed: ${GUITAR} V from a loud note, as at the overdrive, and a pickup of 10 kΩ`, '0.05 to 0.8 V from one string', 'over 4 V', 'C1 and C2 keep their voltage'] },
    wah: { links: ['https://guitarscience.net/papers/wahwah.pdf'], says: ['two transistors', 'no resistance'] },
    phaser: { links: ['https://dafx14.fau.de/papers/dafx14_felix_eichas_physical_modeling_of_the_.pdf', 'https://www.onsemi.com/pdf/datasheet/2N5457-d.pdf'], says: ['typical values', '3 mA at 0 V and 0.1 mA at −2.5 V', `−${CUTOFF} V`, 'All other values are chosen for this page', 'only for small voltages'] }
};
const PLANTS = [
    ['frames', 'a frame that runs through the letters', 'FREE = 2,', 'FREE = -9,'], ['frames', 'a frame that is gone', "${around(a - 3, d - 3, b + 3, e + 3, words)}", ''], ['frames', 'a frame that forgets the letters on its sides', '!along && at > w.l - FREE', 'false && at > w.l - FREE'], ['frames', 'a frame that is wider than its place', 'around(a - 3, d - 3, b + 3, e + 3, words)', 'around(a - 30, d - 3, b + 30, e + 3, words)'],
    ['captions', 'a drawing without its caption', '<p class="sd-caption"></p>', ''], ['captions', 'a caption with the wrong kind of part', "inductor: 'a coil'", "inductor: 'a capacitor'"], ['captions', 'a caption that names a supply nobody can find', "'V9', 'V10'", "'V10'"], ['captions', 'a knob that is said to turn the capacitor of the amplifier', "c.of ? ' moves the voltage of ' : ' sets '", "' sets '"],
    ['plainly', 'an open paragraph in small print', '<details class="sd-leaves"><summary>What this circuit leaves out</summary><p>${c.leaves}</p></details>', '<p class="sd-leaves">${c.leaves}</p>'], ['plainly', 'two halves of the clock without names', "value12(at(93), 122, 'half 1', 'end'), value12(at(183), 122, 'half 2'), ", ''], ['plainly', 'a pedal at its top that talks about T', 'also: p => p.T ? ', 'also: p => p.T >= 0 ? '],
    ['room', 'a warning that has no room', "for (const k of names) sets = sets.flatMap(s => places(k)", "for (const k of names.slice(0, 1)) sets = sets.flatMap(s => places(k)"], ['room', 'a part whose sentence has no room', ", ...Object.values(c.tells).map(t => ['', t])]", ']'],
    ['letters', 'the letter C in the comparators', ".replace(/(<text x=\"2\" y=\"4\"[^>]*>)C(?=<\\/text>)/g, '$1')", ''], ['supplies', '5 V below the wire of the other supply', "label: '5 V', labelPos: 'right', labelDy: 5, color: INK }, { id: 'RS'", "label: '5 V', color: INK }, { id: 'RS'"],
    ['values', 'transistors with another current gain', '[2.029e-6, 108.1,', '[2.029e-6, 208.1,'], ['values', 'a warm fuzz that ignores temperature', 'is = warm ? is0 * Math.pow(2, warm / 8.9) : is0', 'is = is0'], ['values', 'a feedback resistor of another size', 'FUZZ_RF = 100e3', 'FUZZ_RF = 62e3'], ['values', 'a pot that does nothing', '1 / Math.max(RP, 1e-3)', '1 / 1e-3'], ['values', 'a pickup without resistance', 'PICKUP = 10e3', 'PICKUP = 1e3'], ['values', 'a room below that forgets the leakage', 'down = three(p.V - p.low)', 'down = p.V'], ['values', 'a supply of 12 V', 'BATTERY = 9,', 'BATTERY = 12,'], ['sums', 'a bias with a hidden factor', 'V = three(I2 * R2)', 'V = three(1.02 * I2 * R2)'], ['sums', 'a gain with another pot', '(1 + RP / half)', '(1 + RP / half / 2)'],
    ['bends', 'a fuzz without its bias', 's.collector(v * s.volts)', 's.collector(v * s.volts + 0.0025)', true], ['bends', 'a fuzz that is cut off behind the wah', 'fuzz: 6.5', 'fuzz: 0.2', true], ['sourced', 'a guitar that nobody calls assumed', 'Assumed: ${VOLTS} V from a loud note, as', 'Usual: ${VOLTS} V from a loud note, as'],
    ['guitars', 'a fuzz with a guitar of its own', 's.collector(v * s.volts)', 's.collector(v * 0.05)', true], ['guitars', 'an overdrive with a guitar of its own', 'aim(own.gain, s.volts)', 'aim(own.gain, 0.05)', true], ['guitars', 'another guitar for both pedals', 'const VOLTS = 0.2', 'const VOLTS = 0.25'], ['guitars', 'a page that names another voltage than the other one', 'Assumed: ${VOLTS} V from a loud note, as', 'Assumed: 0.05 V from a loud note, as'],
    ['bends', 'a curve that ends before the guitar behind the wah', 'k <= 142', 'k <= 130'], ['reaches', 'an overdrive whose curve ends too early', 'overdrive: 6.5', 'overdrive: 1.3', true], ['reaches', 'an overdrive that is cut off behind the wah', 'overdrive: 6.5', 'overdrive: 5', true], ['bends', 'a loud note that is said to be lopsided', 'p.A * VOLTS > 5 * Math.max(up, down)', 'false'],
    ['values', 'a capacitor ten times too large', "FILTER_C = { '1': 1e-9, '3.3': 3.3e-9, '10': 10e-9", "FILTER_C = { '1': 1e-9, '3.3': 3.3e-9, '10': 100e-9"], ['values', 'a comparator at 6 V that is printed as 5 V', 'f: five(I / (C * TOP))', 'f: five(I / (C * 6))'], ['values', 'a slow wave at twice its rate', 'f: three(1 / (2 * RL * C))', 'f: three(1 / (RL * C))'], ['values', 'a gain of another chip', 'GM = 19.2', 'GM = 25.8'], ['values', 'a decay to a tenth', '3 * parts.RD', '2.3 * parts.RD'], ['values', 'an LED as low as silicon', 'led: 1.6', 'led: 0.7'], ['values', 'two diodes on the wrong side', 'Math.exp(-u / down)', 'Math.exp(-u / SLOPE)'],
    ['sums', 'a sum with a hidden factor', 'three(gm / (DIVIDER * TAU * C))', 'three(gm / (100 * TAU * C))'], ['marks', 'a knob in the color of another one', 'resonance: { tone: 2, part: \'RQ\'', 'resonance: { tone: 3, part: \'RQ\''], ['marks', 'a part that says nothing', 'R1: \'R1 and R2 make the input', 'RX: \'R1 and R2 make the input'], ['names', 'an op-amp without its name', ", { x: 119, y: 115, text: 'A1'", ", { x: 119, y: 115, text: 'A3'"], ['names', 'a value on a ground symbol', '{ x: 30, y: 206, text: p.I2', '{ x: 54, y: 206, text: p.I2'],
    ['values', 'an amplifier that forgets its load', 'three(gm * RL / DIVIDER)', 'three(gm * 10e3 / DIVIDER)'], ['values', 'a control current from another resistor', 'I = three(V / RV)', 'I = three(V / 9e3)'], ['values', 'an amplifier that stays open', 'release: opened(0, RL)', 'release: hold'], ['sums', 'a sentence whose sum does not come out', "${unit(v.V, 'V')}/10${NB}kΩ", "${unit(v.V, 'V')}/12${NB}kΩ"], ['marks', 'a knob whose color changes from one drawing to the other', "release: { tone: 4, part: 'C'", "release: { tone: 2, part: 'C'"],
    ['assumed', 'a slope that nobody calls assumed', ', and for both the slope of the silicon diode', ', with the usual slope'], ['assumed', 'an assumed value that the model does not use', '1.6 V for the LED', '1.7 V for the LED'],
    ['values', 'a pedal that leaves C as it is', 'three(1 / (TAU * Math.sqrt(COIL * C * (1 + T))))', 'three(1 / (TAU * Math.sqrt(COIL * C)))'], ['values', 'a sharpness without RI', 'three(1 / (1 / RQ + 1 / RI))', 'three(RQ)'], ['values', 'another coil', 'COIL = 0.5', 'COIL = 0.6'], ['sums', 'a root of something else', "${unit(C, 'F')} · (1 + ${T}))}", "${unit(C, 'F')} · (2 + ${T}))}"], ['moves', 'a band as sharp at the heel as at the toe', 'aim(more.gain, middle)', 'aim(more.gain, 0)', true], ['moves', 'a foot that does not reach the heel', 's.rock ? span / 2 : 0', 's.rock ? span / 3 : 0', true], ['sourced', 'a wah without its source', 'https://guitarscience.net/papers/wahwah.pdf', 'https://guitarscience.net/'],
    ['values', 'a JFET that R2 does not help', 'three(1 / (1 / J + 1 / STAGE_R))', 'three(J)'], ['values', 'a JFET with another cutoff', 'CUT = 3.06', 'CUT = 3.4'], ['values', 'a slow wave of another capacitor', 'SLOW_C = 1e-6', 'SLOW_C = 2e-6'], ['values', 'gaps in the wrong place', '(2 * k + 1) * Math.PI / 2 / N', '(2 * k + 1) * Math.PI / 4 / N'], ['sums', 'a corner with a hidden factor', 'f: three(1 / (TAU * R * STAGE_C))', 'f: three(1.02 / (TAU * R * STAGE_C))'],
    ['moves', 'a sweep that is even in octaves', 'way.connect(s.frequency)', 'way.connect(s.detune)', true], ['moves', 'two stages in place of four', 'i === s.count / 2 - 1', 'i === s.count / 2 - 2', true], ['moves', 'a shifted wave that is too weak', "i === s.count / 2 - 1 ? 0.7", "i === s.count / 2 - 1 ? 0.5", true], ['moves', 'a slow wave that is a sine', "run(swing(ctx, 'triangle', 0.6))", "run(swing(ctx, 'sine', 0.6))", true], ['blocks', 'an adder that says nothing', "sum: 'The adder puts the guitar and the shifted", "plus: 'The adder puts the guitar and the shifted"], ['sourced', 'values that nobody calls chosen', 'All other values are chosen for this page', 'All other values are usual'],
    ['values', 'a chain that counts whole periods of the clock', 't: three(N / (2 * f))', 't: three(N / f)'], ['values', 'a clock with another capacitor', 'CLOCK_C = 100e-12', 'CLOCK_C = 120e-12'], ['values', 'a chorus that does not listen to its stages', '1024, Number(set.buckets))', '1024, 1024)'], ['values', 'a slow wave that moves the clock too far', 'SWAY = 0.25', 'SWAY = 0.35'], ['values', 'a drift that forgets how long the chain is', 'move: three(share * p.t)', 'move: three(share * set.later / 1e3)'], ['values', 'echoes that do not fade', 'RR: Math.round(set.repeats * 100) * 100', 'RR: Math.round(set.repeats * 125) * 100'],
    ['sums', 'a clock with a hidden factor', 'f = four(1 / (2 * RT * CLOCK_C))', 'f = four(1.01 / (2 * RT * CLOCK_C))'], ['chains', 'a delay line that is too short', 'ctx.createDelay(0.3)', 'ctx.createDelay(0.1)', true], ['chains', 'a copy that drifts too far', 's.drift / 1000', 's.drift / 700', true], ['chains', 'a slow wave with corners', "run(swing(ctx, 'sine', 0.8))", "run(swing(ctx, 'triangle', 0.8))", true], ['chains', 'a way back that leads nowhere', 'chain(late, dark, back, late)', 'chain(late, dark, back, b)', true], ['chains', 'a late echo', 's.time / 1000', 's.time / 900', true],
    ['late', 'a copy that is said to come too late', 'early: three(p.t * (1 - share))', 'early: three(p.t)'], ['late', 'an answer with other echoes', 'three(4096 / (2 * p.f))', 'three(2048 / (2 * p.f))'], ['late', 'a page that is silent about plain switches', 'would stop halfway, with half of the sample left in C1', 'would lose the sound'], ['blocks', 'a clock that says nothing', "clock: 'The clock makes", "tick: 'The clock makes"], ['sourced', 'a chip without its data sheet', 'Datasheets/MN3207.pdf', 'Datasheets/'],
    ['names', 'a transistor with another name', "name12(at(179), 37, 'M2', 'middle')", "name12(at(179), 37, 'M3', 'middle')"], ['drawings', 'a way back that ends beside its adder', '[48, 226], [48, 64]]', '[48, 226], [48, 70]]'],
    ['captions', 'a stage of the phaser that is one too many', 'more: \'These are the other stages.\'', 'more: \'These are 3 more\''], ['fed', 'an oscillator whose buffer has a wire around it', '[[124, 95], [124, 60], [157, 60]], [[183, 60], [325, 60]]', '[[124, 95], [124, 60], [325, 60]]'], ['fed', 'an oscillator without its buffer', "blocks: [{ id: 'buffer', x: 170, y: 60,", "blocks: [{ id: 'spare', x: 170, y: 60,"], ['fed', 'a square that hangs on C itself', '[[243, 60], [243, 145], [255, 145]]', '[[124, 95], [243, 95], [243, 145], [255, 145]]'],
    ['fed', 'a phaser whose guitar leads around the buffer', '[[23, 89], [31, 89]], [[55, 89], [73, 89]]', '[[23, 89], [73, 89]]'], ['fed', 'a phaser without its buffer', "blocks: [{ id: 'buffer', x: 43, y: 89,", "blocks: [{ id: 'spare', x: 43, y: 89,"], ['fed', 'a note that rises without the buffer', 'fill more slowly, and the note would fall', 'fill faster, and the note would rise'],
    ['reviewed', 'low notes that lose too little', 'gets ${three(1 + p.r)} times weaker', 'gets ${three(p.r)} times weaker'], ['reviewed', 'a page that gives back something else', 'the sound 1 + r/2 times louder', 'the sound 1 + r times louder'], ['reviewed', 'a knob that stops somewhere else', 'stops just below r = 4', 'stops just below r = 5'], ['reviewed', 'a band that stands out without a peak', 'p.r < 0.34', 'p.r < 0.2'], ['reviewed', 'a narrow band where it is wide', 'p.r < 1.5', 'p.r < 0.8'], ['reviewed', 'four stages with 24 dB at f', 'all four take away 12 dB there', 'all four take away 24 dB there'],
    ['reviewed', 'another limit of the chip', 'allows 2 mA for I', 'allows 3 mA for I'], ['reviewed', 'another cutoff at the limit', 'With 10 nF that is 6 kHz', 'With 10 nF that is 8 kHz'], ['reviewed', 'a gm that falls too fast', 'make gm about 3% smaller', 'make gm about 10% smaller'], ['reviewed', 'a square that clicks as often as the sawtooth', 'Square clicks twice as often', 'Square clicks as often'], ['reviewed', 'an attack that always takes as long', 'The time t holds for an empty C.', 'It always takes the time t.'],
    ['reviewed', 'an LED at the wrong height', 'more than three times the voltage', 'more than twice the voltage'], ['reviewed', 'samples up to the clock itself', 'below half of the clock f', 'below the clock f'], ['reviewed', 'another sway of a real chain', 'sway by about 11 ms', 'sway by about 21 ms'], ['reviewed', 'a long delay without its warning', 'p.t * p.rate > 0.1', 'p.t * p.rate > 0.5'], ['reviewed', 'a guitar below ground', 'the resistors that keep the guitar above 0 V, and a second transistor in each stage. One', 'and a second transistor in each stage. One'],
    ['reviewed', 'a switch that nobody holds', 'and the part that keeps S closed until C is empty', 'and the rest'], ['sourced', 'resistors without their source', 'poteg-10-08-05-5-fuzz-face.pdf', 'fuzz-face.pdf'],
    ['drawings', 'a wire that ends beside its part', '[[75, 150], [100, 150]]', '[[75, 150], [94, 150]]'], ['drawings', 'a wire that ends short of the amplifier', '[125, 157.5]', '[125, 165]']
];
function plain() {
    const good = load(); for (const name in PLAIN) PLAIN[name](good);
    let refused = 0; for (const [name, what, from, to, inLab] of PLANTS) { const text = inLab ? LAB : CIRCUITS; assert.equal(text.split(from).length, 2, 'planted mistake not placed: ' + what); let caught = false; const bad = text.replace(from, () => to); try { PLAIN[name](inLab ? load(CIRCUITS, bad) : load(bad)); } catch (e) { caught = e.code === 'ERR_ASSERTION'; if (!caught) throw e; } assert(caught, 'not noticed: ' + what); refused++; }
    console.log(`PASS - ${Object.keys(HAND).length} circuits: values worked out again at the ends of each knob and with each swap, every printed sum, the marks and the drawings. ${refused} planted mistakes were refused.`);
}
module.exports = { load, HAND, setOf, worked, across, fuzzNodes, bench, harmonics, GUITAR };
if (require.main === module) {
    plain(); if (process.argv.includes('--show')) console.log(JSON.stringify(seen));
    if (process.argv.includes('--browser')) require('./fixtures/synth-circuits-browser.js')().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
}

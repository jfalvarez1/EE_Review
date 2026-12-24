#!/usr/bin/env node
'use strict';

// A changed-input answer must be tested against the changed circuit, and a
// missing override must fail rather than silently fall back to the original.
const assert = require('assert/strict');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');
const N = require('./netlist');
const DC = require('./sim-dc-case');
const SPICE = require('./export-spice');
const { pulseGap, wrongPart } = require('./check-build-values');
const root = path.dirname(__dirname);
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ee-sim-case-'));
const file = path.join(dir, 'fixture.html');
const circuit = `<table><tr><th>Part</th><th>What</th><th>Value</th><th>Connect</th></tr>
<tr><td>V1</td><td>Voltage source</td><td>12 V DC</td><td>from supply to ground</td></tr>
<tr><td>R1</td><td>Resistor</td><td>1 ohm</td><td>between supply and out</td></tr>
<tr><td>R2</td><td>Resistor</td><td>11999 ohm</td><td>between out and ground</td></tr></table>`;
function fixture(expect = '0.5', overrides = "{ V1: '6 V DC' }") {
    return circuit + `\n<script>new SimCheckWidget('fixture', {
    probes: [
        { id: 'tiny-drop', node: 'supply,out', dc: true, expect: '1', unit: 'mV', tol: 0.0001 },
        { id: 'changed', node: 'supply,out', dc: true, dcValues: ${overrides},
          expect: '${expect}', unit: 'mV', tol: 0.0001 }
    ],
    });</script>`;
}
function check(src) {
    fs.writeFileSync(file, src);
    return spawnSync(process.execPath, [path.join(root, 'tools/check-sim-values.js'), file],
        { cwd: root, encoding: 'utf8' });
}
try {
    assert.equal(check(fixture()).status, 0, 'millivolt differences and changed voltage must pass');
    assert.equal(check(fixture('1')).status, 1, 'a default-build answer for a changed source must fail');
    const missing = check(fixture('0.5', "{ Typo: '6 V DC' }"));
    assert.equal(missing.status, 1);
    assert.match(missing.stdout, /missing or ambiguous part Typo/);
    assert.equal(check(fixture('0.5', "{ V1: 'pulse 0 6 V at 1 kHz' }")).status, 1,
        'an unsolved changed circuit must fail, not skip');
    assert.throws(() => DC.overrides("dcValues: { V1: 6 }"), /string Value/);
    assert.throws(() => DC.solveCase(circuit + circuit, { V1: '6 V DC' }), /exactly one/);
    assert.equal(N.modelFor('Zener Diode, 8.2 V', 'Diode').m.BV, 8.2);
    assert.equal(N.modelFor('Zener Diode, 5.1 V', 'Diode').m.BV, 5.1);
    assert.equal(N.MODELS.ZENER.BV, 5.1, 'per-part parameters must not mutate the global default');
    // The solvers and the export use the parts as Circuit Toy's window places them.
    // There a plain Zener is almost a fixed voltage. Its Rz field is not a series resistance.
    assert.ok(N.MODELS.ZENER.RZ <= 0.01, 'the placed Zener has no series resistance');
    assert.deepEqual([N.MODELS.ZENER.Is, N.MODELS.DIODE.Is, N.MODELS.DIODE.N], [1e-12, 1e-12, 1]);
    assert.deepEqual([N.MODELS.SCHOTTKY.Is, N.MODELS.SCHOTTKY.N], [1e-8, 1.05]);
    assert.deepEqual([N.MODELS.NMOS.lambda, N.MODELS.PMOS.lambda], [0, 0], 'a placed MOSFET starts with Model on Ideal');
    assert.equal(N.modelFor('NMOS, lambda = 0.02', 'NMOS').m.lambda, 0.02);
    const part = (what, value, kind, nodes) => SPICE.emit({ ref: 'D1', what, value, kind, nodes });
    for (const [value, want] of [
        ['Zener Diode, 8.2 V', 'D1 0 out ZENER BV=8.2 RZ=1m'],
        ['Zener Diode, 5.1 V', 'D1 0 out ZENER BV=5.1 RZ=1m'],
        ['Diode', 'D1 0 out DIODE IS=1e-12'],
        ['Schottky Diode', 'D1 0 out DIODE IS=1e-8 N=1.05 CJO=5p'],
        ['1N4148', 'D1 0 out 1N4148']
    ]) assert.deepEqual(part('Diode', value, 'diode', ['ground', 'out']), { lines: [want], unsupported: [] }, value);
    assert.equal(SPICE.modelName('Zener Diode, 8.2 V', 'Diode'), 'ZENER');
    assert.equal(part('NMOS', 'NMOS, W/L = 100', 'fet', ['d', 'g', 'ground']).lines[0], 'MD1 d g 0 NMOS W=100u L=1u VTO=0.7 KP=110u');
    assert.match(part('NMOS', 'NMOS, lambda = 0.02', 'fet', ['d', 'g', 'ground']).lines[0], / LAMBDA=0\.02 /);
    // A gain stated in the row replaces the generic 100. The shared default stays as it is.
    assert.equal(N.modelFor('NPN BJT, β = 400', 'Transistor (BJT)').m.BF, 400);
    assert.equal(N.modelFor('NPN BJT', 'Transistor (BJT)').m.BF, 100);
    assert.equal(N.modelFor(N.text('NPN BJT, &beta; = 400'), 'Transistor (BJT)').m.BF, 400, 'the spelling a page uses');
    assert.equal(N.modelFor('2N3904', 'Transistor (BJT)').m.BF, 219);
    assert.equal(N.modelFor('2N3906', 'Transistor (BJT)').m.BF, 150);
    // Circuit Toy's reader takes a word after the model name as a fourth terminal, so the gain needs a .model line.
    assert.deepEqual(part('Transistor (BJT)', 'NPN BJT, beta = 400', 'bjt', ['c', 'b', 'ground']).lines, ['QD1 c b 0 NPN_D1', '.model NPN_D1 NPN(IS=1e-14 BF=400 VAF=100)']);
    assert.deepEqual(part('Transistor (BJT)', 'NPN BJT, beta = 200, Model set to Ideal', 'bjt', ['c', 'b', 'ground']).lines, ['QD1 c b 0 NPN_D1', '.model NPN_D1 NPN(IS=1e-14 BF=200)'], 'an ideal transistor has no Early voltage');
    assert.deepEqual(part('Transistor (BJT)', 'NPN BJT', 'bjt', ['c', 'b', 'ground']).lines, ['QD1 c b 0 NPN']);
    assert.equal(part('Transistor (BJT)', '2N3904', 'bjt', ['c', 'b', 'ground']).lines[0], 'QD1 c b 0 2N3904');
    // Settings that the netlist cannot carry are named, never dropped.
    assert.match(part('Op-amp', 'Op-Amp, Model set to Real, V+ = 12 V, V- = -12 V', 'opamp', ['p', 'm', 'o']).unsupported.join(), /supply/);
    assert.match(SPICE.emit({ ref: 'S1', what: 'SPDT Switch', value: 'SPDT (driven), Model set to Real, R_on = 75 ohm', connect: 'pins a, b, c, d', nodes: [] }).unsupported.join(), /R_on/);
    // A row must name a part that the reader can place and set.
    for (const [what, value, connect, bad] of [
        ['Op-amp', 'Real Op-Amp', '+ input p, - input m, output o', /bandwidth/],
        ['Op-amp', 'Real Op-Amp, 10 kHz, 0.005 V/&micro;s', '+ input p, - input m, output o', /bandwidth/],
        ['Op-amp', 'Op-Amp, Model set to Real', '+ input p, - input m, output o', null],
        ['Op-amp', 'Op-Amp', '+ input p, - input m, output o', null],
        ['Diode', 'Zener Diode, 40 V, rz = 1.76 &Omega;', 'anode a, cathode b', /resistor/],
        ['Diode', 'Zener Diode, 40 V', 'anode a, cathode b', null],
        ['Switch', 'SPDT', 'pins a, b, c, ctl', /by hand/],
        ['Switch', 'SPDT', 'common a, NO b, NC c, control ctl', /by hand/],
        ['DPDT Switch', 'DPDT', 'pins a, b, c, d, clk', /by hand/],
        ['SPDT Switch', 'SPDT', 'pins a, b, c', null],
        ['SPDT Switch', 'SPDT (driven)', 'pins a, b, c, ctl', null],
        ['SPDT Switch', 'SPDT (driven), R_on = 75 &Omega;', 'pins a, b, c, ctl', /Model/],
        ['SPDT Switch', 'SPDT (driven), Model set to Real, R_on = 75 &Omega;', 'pins a, b, c, ctl', null],
        ['Lossless Transmission Line', '50 &Omega;, 1 ns', 'between a and b', /Delay Line/],
        ['Delay Line', '50 &Omega;, 1 ns', 'between a and b', null],
        ['Magnetic coupling', 'k = 0.98', 'couples L1 and L2', /Transformer/],
        ['Transformer', 'ideal', 'pins a, b, c, d', /turns ratio/],
        ['Transformer', 'N2/N1 = 0.1', 'pins a, b, c, d', null]
    ]) bad ? assert.match(wrongPart(what, value, connect), bad, what + ' ' + value) : assert.equal(wrongPart(what, value, connect), '', what + ' ' + value);
    for (const [value, bad] of [
        ['pulse 0 V to 5 V', /no on-time/],
        ['pulse 0 V to 5 V, width 10 &micro;s', /no period/],
        ['pulse 0 V to 5 V, period 10 &micro;s', /no on-time/],
        ['pulse: 0 V until 10 ms, then 3.3 V', /no on-time/],
        ['square wave 0 V to 5 V, period 10 &micro;s', /no on-time/],
        ['clock 0 V to 5 V, 1 MHz', /no on-time/],
        ['PWM 0 V to 5 V, period 10 &micro;s', /no on-time/],
        ['pulse 0 V to 5 V, width 45 ns, period 50 ns', /edges/],
        ['pulse 0 V to 5 V, width 5 ns, period 50 ns', /edges/],
        ['pulse 0 V to 5 V, rise 10 &micro;s, width 1 &micro;s, period 2 &micro;s', /do not fit/],
        ['pulse 0 V to 5 V, width 3 &micro;s, period 2 &micro;s', /does not fit/],
        ['pulse 0 V to 5 V, rise and fall 100 ps, width 5 ns, period 50 ns', null],
        ['pulse 0 V to 5 V, width 5 &micro;s, period 10 &micro;s', null],
        ['pulse 0 V to 73.5 V, rise 10 ms, width 200 ms, period 1 s', null],
        ['5 V DC', null]
    ]) bad ? assert.match(pulseGap(value, 'Voltage source'), bad, value) : assert.equal(pulseGap(value, 'Voltage source'), '', value);
    // The export keeps the on-time, period, delay, edges, starting voltage and line delay that a table states.
    const line = (what, value, connect) => SPICE.emit({ ref: { Capacitor: 'C1', 'Transmission line': 'T1' }[what] || 'V1', what, value, connect, ...N.terminals(connect || 'from a to ground') }).lines[0];
    for (const [value, want] of [
        ['pulse 0 V to 10 V, period 2.30 &micro;s, on for about 1.34 &micro;s', 'PULSE(0 10 0 1n 1n 1.34u 2.3u)'],
        ['pulse 0 V to 10 V, on for 500 ns, period 1 &micro;s', 'PULSE(0 10 0 1n 1n 500n 1u)'],
        ['pulse 0 V to 5 V, high for 443 ns per 940 ns period', 'PULSE(0 5 0 940p 940p 443n 940n)'],
        ['pulse 0 V to 5 V, width 2 &micro;s, period 10 &micro;s', 'PULSE(0 5 0 1n 1n 2u 10u)'],
        ['pulse 12 V to 7 V, 2.5 ms low every 5 ms', 'PULSE(12 7 0 1n 1n 2.5m 5m)'],
        ['pulse &minus;1 V to +1 V, period 10 &micro;s, 10 ns rise and fall, 4 &micro;s at +1 V', 'PULSE(-1 1 0 10n 10n 4u 10u)'],
        ['pulse 0 V to 3.30 V, delay 25 ns, width 25 ns, period 50 ns', 'PULSE(0 3.3 25n 50p 50p 25n 50n)'],
        ['pulse 0 V to 3.30 V, rise 20 ps, fall 30 ps, width 230 ps, period 500 ps', 'PULSE(0 3.3 0 20p 30p 230p 500p)'],
        ['pulse 0 V to 2 kV, rise 1.2 &micro;s, duration 50 &micro;s', 'PULSE(0 2k 0 1.2u 1.2u 50u 1)'],
        ['pulse 0 V to 10 V, 100 kHz, 60% duty', 'PULSE(0 10 0 1n 1n 6u 10u)'],
        ['170 V peak, 60 Hz', 'SIN(0 170 60)'],
        ['pulse 0 V to 5 V, high 450&ndash;850 ns, period 900 ns (50 ns of non-overlap at each crossing)', 'PULSE(0 5 450n 900p 900p 400n 900n)'],
        ['pulse 0 V to 12 V, period 24 &micro;s, high from 13 &micro;s to 24 &micro;s (1 &micro;s of dead time at each crossing)', 'PULSE(0 12 13u 1n 1n 11u 24u)'],
        ['pulse 0 A to 10 A, 1 &micro;s rise, 5 &micro;s plateau, 1 &micro;s fall, period 20 &micro;s', 'PULSE(0 10 0 1u 1u 5u 20u)'],
        ['pulse 0 V to 3.3 V, rise and fall 1 ns, high for 10 ns, period 30 ns', 'PULSE(0 3.3 0 1n 1n 10n 30n)'],
        ['pulse 0 V to 12 V, period 10 µs, 20 ns rise and fall, 4.98 µs on', 'PULSE(0 12 0 20n 20n 4.98u 10u)'],
        ['pulse 0 V to -12 V, period 1.10 µs, 2 ns rise, 548&nbsp;ns&nbsp;on', 'PULSE(0 -12 0 2n 2n 548n 1.1u)'],
        ['3.30 V DC, AC 100 mV for a frequency sweep', 'DC 3.3 AC 100m'],
        ['0 V DC, AC 1 V for a frequency sweep', 'AC 1'],
        ['25 mV DC, sine 25 mV amplitude at 10 Hz, AC 1 V', 'DC 25m SIN(0 25m 10) AC 1'],
        ['6 V DC, sine 3 V amplitude at 1 kHz, offset 6 V', 'DC 6 SIN(6 3 1k) AC 3'],
        ['DC 5 V, pulse 5 V to 6 V, width 500 ns, period 1 &micro;s, AC 1 V for a frequency sweep', 'DC 5 PULSE(5 6 0 1n 1n 500n 1u) AC 1'],
        ['sine, 100 mV peak at 1 kHz', 'SIN(0 100m 1k)']
    ]) assert.equal(line('Voltage source', value).split(' ').slice(3).join(' '), want, value);
    assert.equal(line('Current source', 'pulse 0 A to 1 &micro;A for 1 &micro;s at t = 0 - a kick').split(' ').slice(3).join(' '), 'PULSE(0 1u 0 1n 1n 1u 1)');
    assert.equal(line('Capacitor', '10 kF, initial condition 3.0 V', 'between a and ground'), 'C1 a 0 10k IC=3');
    assert.equal(line('Transmission line', '60 &Omega;, 500 ns', 'between a and b'), 'T1 a b 60 500n');
    assert.equal(line('Transmission line', '50 &Omega;, 1 ns delay', 'between a and b'), 'T1 a b 50 1n');
    for (const gain of ['gain &minus;100', 'gain −100', 'gain -100']) {
        const row = { ref: 'E1', what: 'VCVS', value: gain, connect: 'output a to ground, sensing b to c' };
        assert.equal(SPICE.emit({ ...row, ...N.terminals(row.connect) }).lines[0], 'E1 a 0 b c -100', gain);
    }
    // A named part carries its settings, and a node called "input" is a node.
    const deck = (what, value, connect) => {
        const row = { ref: 'X1', what, value, connect };
        return SPICE.emit({ ...row, ...N.terminals(row.connect) }).lines[0];
    };
    // Two sources with opposite signs make a difference in an AC sweep too.
    for (const sign of ['&minus;', '−', '-'])
        assert.equal(deck('Voltage source', `sine ${sign}1&nbsp;mV amplitude at 1&nbsp;kHz`, 'from a to b'), 'V1 a b SIN(0 -1m 1k) AC -1m'.replace('V1', 'VX1'), sign);
    const amp = '+ input p, - input m, output o';
    for (const [what, value, connect, want] of [
        ['Op-amp', 'Op-Amp', amp, 'X1 p m o OPAMP'],
        ['Op-amp', 'Op-Amp, V+ = 5&nbsp;V, V&minus; = 0&nbsp;V', amp, 'X1 p m o OPAMP_5V'],
        ['Op-amp', 'Op-Amp, Model set to Real', amp, 'X1 p m o REAL_OPAMP 1MEG 0.5 ROUT=75'],
        ['Op-amp', 'Op-Amp, Model set to Real, 10&nbsp;kHz, 0.005&nbsp;V/&micro;s', amp, 'X1 p m o REAL_OPAMP 10k 0.005 ROUT=75'],
        ['Op-amp', 'Op-Amp, part LM741', amp, 'X1 p m o LM741'],
        ['Analog Switch', 'Analog Switch', 'pins a, b, c', 'X1 a b c ANALOG_SWITCH'],
        ['Analog Switch', 'Analog Switch, R_on = 0.05&nbsp;&Omega; &mdash; charge phase', 'pins a, b, c', 'X1 a b c ANALOG_SWITCH VON=2.5 VOFF=0.8 RON=50m ROFF=1G'],
        ['SPDT Switch', 'SPDT (driven)', 'pins vref, ground, n3, b3', 'X1 vref 0 n3 b3 SPDT_SWITCH'],
        ['DPDT Switch', 'DPDT (driven)', 'pins input, ground, mod_p, mod_n, clk', 'X1 input 0 mod_p mod_n clk DPDT_SWITCH'],
        ['XOR Gate', 'XOR Gate', 'inputs ref and vco, output pd_out', 'X1 ref vco pd_out XOR_GATE'],
        ['XOR Gate', 'XOR Gate, V high = 1 V, threshold = 0.5 V', 'inputs ref and vco, output pd_out', 'X1 ref vco pd_out XOR_GATE 1'],
        ['VCO', '1 kHz at 0 V, 1 kHz/V', 'pins lf2, vco, ground', 'X1 lf2 vco 0 VCO 1k 1k'],
        ['NOT Gate', 'NOT Gate', 'input q, output out', 'X1 q out NOT_GATE'],
        ['SR Latch', 'SR Latch', 'S input setq, reset rstq, output q', 'X1 setq rstq q SR_LATCH'],
        ['SR Latch', 'SR Latch', 'set a, reset b, output reset', 'X1 a b reset SR_LATCH'],
        ['Delay Line', '60&nbsp;&Omega;, 5&nbsp;ns', 'between a and b', 'TX1 a b 60 5n']
    ]) assert.equal(deck(what, value, connect), want, value);

    console.log('PASS - changed circuits, tiny voltage differences, missing/unsolved overrides, the parts as they are placed, rows a reader cannot enter, and exported waveforms.');
} finally {
    if (fs.existsSync(file)) fs.unlinkSync(file);
    fs.rmdirSync(dir); // Only the empty directory this test created; never recursive.
}

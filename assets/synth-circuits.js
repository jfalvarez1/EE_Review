/* synth-circuits.js - the circuits behind the synthesizer and the pedal board of synth-lab.js.

   A knob sets a part, and the parts set the sound. sound(settings) gives synth-lab.js the frequencies, times and curves that
   follow from the parts, and nothing else moves them. All parts are rounded to three digits before they are used,
   so a printed sum comes out with the digits that the reader sees.

   These are simplified teaching circuits. Each one says on the page what it leaves out. Sources: LM13700 data sheet
   (gm = 19.2 times the control current at 25 degrees, and the low-pass filter of its figure 29). The silicon diode follows the 1N4148
   of assets/audio-lab.js. The fuzz follows two measured germanium transistors, and its curve comes from a solution of the whole circuit. The chain of the chorus and the delay follows the MN3207 data sheet. The germanium diode and the LED are assumed values, with the slope of the silicon diode, and the page says so.
   tools/test-synth-circuits.js works every value out again and measures it in the sound. */
(function (root) {
    'use strict';

    const NB = '\u00a0', TAU = 2 * Math.PI, three = v => Number(v.toPrecision(3)), five = v => Number(v.toPrecision(5));
    /* 13.7e-6 with 'A' becomes "13.7 µA". */
    function unit(v, name, round = three) {
        if (!v) return '0' + NB + name; if (name === 'Hz' && v < 1) return String(round(v)) + NB + name; const step = [[1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']].find(([size]) => Math.abs(v) >= size * 0.9995) || [1e-12, 'p'];
        return String(round(v / step[0])) + NB + step[1] + name;
    }
    /* The color of a knob and of its part. INK is every other part. */
    const TONES = { 1: '#6ee7ff', 2: '#fbbf24', 3: '#c4a5ff', 4: '#5fe3a1' }, INK = '#b8c4d2';

    // ---------- Oscillator ----------
    /* Five digits here: an ear hears a tone that is off by a few parts in a thousand. */
    const CLICKS = 'With Saw you hear one click each time S empties C. Square clicks twice as often, and Triangle has no jump that could click.';
    const OSCILLATOR_C = { '1': 1e-9, '2': 2e-9, '10': 10e-9 }, TOP = 5, keyHertz = key => 440 * Math.pow(2, (48 + key - 69) / 12);
    const oscillator = {
        name: 'a capacitor that fills and is emptied',
        picks: { oscillatorC: ['C', [['1', '1 nF'], ['2', '2 nF'], ['10', '10 nF']]] },
        parts(set) {
            /* The key and the octave set the current. The second voice gets its own, a little larger. */
            const C = OSCILLATOR_C[set.oscillatorC], key = keyHertz(set.root), I = five(key * Math.pow(2, set.octave) * 1e-9 * TOP), I2 = set.detune ? five(I * Math.pow(2, set.detune / 1200)) : 0;
            return { C, I, I2, key, RW: Math.round(set.width * 100) * 100, f: five(I / (C * TOP)), f2: five(I2 / (C * TOP)) };
        },
        sound: p => ({ octave: Math.log2(p.f / p.key), detune: p.I2 ? 1200 * Math.log2(p.f2 / p.f) : 0, width: p.RW / 10e3 }),
        draw: p => ({
            title: 'A current I charges the capacitor C. The comparator K1 closes the switch S when C reaches 5 V. A buffer copies the voltage of C, which is the sawtooth. K2 compares it with the voltage of the potentiometer RW and makes the square. A second circuit with the current I2 makes the second voice.', width: 350, height: 262,
            parts: [
                { id: 'V12', key: 'vcc', x: 30, y: 22, label: '12 V', labelPos: 'right', labelDy: 5, color: INK }, { id: 'I', key: 'isource', x: 30, y: 57, rotate: 180, label: 'I', value: unit(p.I, 'A', five), labelPos: 'right', color: TONES[1] }, { id: 'C', key: 'capacitor', x: 30, y: 130, rotate: 90, label: 'C', value: unit(p.C, 'F'), color: INK }, { key: 'ground', x: 30, y: 165, color: INK },
                { id: 'S', key: 'switch_spst', x: 85, y: 130, rotate: 90, label: 'S', labelPos: 'none', color: INK }, { key: 'ground', x: 85, y: 165, color: INK }, { id: 'K1', key: 'comparator', x: 170, y: 105, rotate: 180, mirror: true, label: 'K1', labelPos: 'none', color: INK }, { key: 'port', x: 225, y: 105, color: INK },
                { id: 'V5', key: 'vsource', x: 118, y: 162, label: '5 V', labelPos: 'right', labelDy: 5, color: INK }, { key: 'ground', x: 118, y: 197, color: INK }, { id: 'RW', key: 'potentiometer', x: 195, y: 165, rotate: 90, label: 'RW', labelPos: 'none', color: TONES[2] }, { key: 'ground', x: 195, y: 200, color: INK },
                { id: 'K2', key: 'comparator', x: 290, y: 155, label: 'K2', labelPos: 'none', color: INK }, { key: 'port', x: 340, y: 155, color: INK }, { key: 'port', x: 340, y: 60, color: INK },
                { id: 'V13', key: 'vcc', x: 25, y: 225, label: '12 V', labelPos: 'none', color: INK }, { id: 'I2', key: 'isource', x: 70, y: 235, rotate: 90, label: 'I2', labelPos: 'none', color: TONES[3] }, { key: 'port', x: 225, y: 240, color: INK }
            ],
            blocks: [{ id: 'buffer', x: 170, y: 60, w: 26, h: 26, label: '×1', color: INK }, { id: 'twin', x: 154, y: 238, w: 90, h: 36, label: ['the same', 'once more'], color: INK }],
            wires: [[[30, 82], [30, 105]], [[30, 95], [135, 95]], [[85, 95], [85, 105]], [[124, 95], [124, 60], [157, 60]], [[183, 60], [325, 60]], [[243, 60], [243, 145], [255, 145]], [[205, 105], [210, 105]], [[135, 115], [118, 115], [118, 137]], [[118, 130], [195, 130], [195, 140]], [[220, 165], [255, 165]], [[25, 235], [45, 235]], [[95, 235], [109, 235]], [[199, 240], [210, 240]]],
            dots: [[30, 95], [85, 95], [124, 95], [243, 60], [118, 130]],
            texts: [{ x: 91, y: 154, text: 'S', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 186, y: 88, text: 'K1', size: 12, weight: 'bold', color: '#e6edf3' }, { x: 306, y: 182, text: 'K2', size: 12, weight: 'bold', color: '#e6edf3' }, { x: 220, y: 124, text: 'closes', size: 12 }, { x: 220, y: 138, text: 'S', size: 12 }, { x: 349, y: 44, text: 'saw', size: 12, anchor: 'end' }, { x: 349, y: 139, text: 'square', size: 12, anchor: 'end' }, { x: 210, y: 194, text: 'RW', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 233, y: 194, text: Math.round(p.RW / 100) + '%', size: 12, anchor: 'start' },
                { x: 12, y: 206, text: 'I2', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 30, y: 206, text: p.I2 ? unit(p.I2, 'A', five) : 'off', size: 12, anchor: 'start' }, { x: 238, y: 244, text: 'second voice', size: 12, anchor: 'start' }]
        }),
        knobs: {
            width: { tone: 2, part: 'RW', shows: p => Math.round(p.RW / 100) + '%', sum: p => `D = {RW|10${NB}kΩ} = {${unit(p.RW, 'Ω')}|10${NB}kΩ} = ${Math.round(p.RW / 100)}%`, also: (p, set) => 'K2 compares the sawtooth with this share of 5 V. Its output is high while the sawtooth is lower.' + (set.wave === 'square' ? '' : ' Choose Square to hear it.') },
            detune: { tone: 3, part: 'I2', shows: p => p.I2 ? unit(p.I2, 'A', five) : 'off', sum: p => p.I2 ? `f2 = {I2|C · 5${NB}V} = {${unit(p.I2, 'A', five)}|${unit(p.C, 'F')} · 5${NB}V} = ${unit(p.f2, 'Hz', five)}` : '', also: p => p.I2 ? `The first voice has ${unit(p.f, 'Hz', five)}. The two go in and out of step ${three(p.f2 - p.f)} times a second, so the tone keeps changing.` : 'The second voice has no current, so it is silent.' },
            octave: { tone: 1, part: 'I', shows: p => unit(p.I, 'A', five), sum: p => `f = {I|C · 5${NB}V} = {${unit(p.I, 'A', five)}|${unit(p.C, 'F')} · 5${NB}V} = ${unit(p.f, 'Hz', five)}`, also: p => p.f < 20 ? 'That is too slow for a tone. ' + CLICKS : 'The key and this knob set the current I. Twice the current fills C twice as fast, and the tone is one octave higher.' }
        },
        tells: {
            V12: 'The current sources take their current from this supply.', V13: 'The current sources take their current from this supply.', C: 'The current I fills C at an even pace. That straight rise is the sawtooth.', S: 'S empties C in a moment as soon as it is full. Then C fills again.', K1: 'K1 compares the voltage of C with 5 V and closes S when C gets there.',
            V5: 'C is full at 5 V. A higher voltage here would make the tone lower.', K2: 'K2 is high while the sawtooth is below the voltage of RW. That makes the square.', buffer: 'The buffer copies the voltage of C and takes no current from it. A part connected to C itself would take some of the current I. C would then fill more slowly, and the note would fall.', twin: 'The same circuit again with its own current I2. Both voices are added up.'
        },
        ask: { question: 'What happens to the tone with 10 nF for C instead of 1 nF?', change: { oscillatorC: '10' }, back: { oscillatorC: '1' }, answer: p => `C takes ten times as long to fill as with 1 nF. ${unit(p.f, 'Hz', five)} is ${p.f < 20 ? 'too low for a tone. ' + CLICKS : 'more than three octaves lower.'}` },
        leaves: 'Simplified: S takes no time here. Not drawn: the circuit that turns the key into the current I, and the part that keeps S closed until C is empty. Without that part, K1 would open S as soon as C is a little below 5 V. The triangle, which is made by folding the sawtooth, is not drawn either.'
    };

    // ---------- Slow wave ----------
    const LFO_C = { '0.1': 1e-7, '1': 1e-6, '10': 1e-5 };
    const lfo = {
        name: 'two op-amps that make a triangle wave',
        picks: { lfoC: ['C', [['0.1', '0.1 µF'], ['1', '1 µF'], ['10', '10 µF']]] },
        parts(set) { const C = LFO_C[set.lfoC], RL = three(1 / (2 * set.rate * 1e-6)); return { C, RL, RP: Math.round(set.depth * 100) * 100, f: three(1 / (2 * RL * C)) }; },
        sound: p => ({ rate: p.f, depth: p.RP / 10e3 }),
        draw: p => ({
            title: 'Two op-amps. A1 with RL and C makes a triangle. A2 with R1 and R2 switches over at both ends of the triangle and turns its direction around. RP takes a part of the triangle.', width: 350, height: 238,
            parts: [
                { id: 'RL', key: 'resistor', x: 20, y: 160, rotate: 90, label: 'RL', value: unit(p.RL, 'Ω'), color: TONES[1] }, { id: 'A1', key: 'opamp', x: 120, y: 110, label: 'A1', labelPos: 'none', color: INK }, { key: 'ground', x: 75, y: 135, color: INK }, { id: 'C', key: 'capacitor', x: 120, y: 50, label: 'C', value: unit(p.C, 'F'), color: INK },
                { id: 'R1', key: 'resistor', x: 200, y: 110, label: 'R1', value: '10 kΩ', color: INK }, { id: 'A2', key: 'opamp', x: 280, y: 120, rotate: 180, mirror: true, label: 'A2', labelPos: 'none', color: INK }, { key: 'ground', x: 235, y: 145, color: INK }, { id: 'R2', key: 'resistor', x: 280, y: 50, label: 'R2', value: '20 kΩ', color: INK },
                { id: 'RP', key: 'potentiometer', x: 163, y: 155, rotate: 90, label: 'RP', labelPos: 'none', color: TONES[2] }, { key: 'ground', x: 163, y: 190, color: INK }, { key: 'port', x: 212, y: 155, color: INK }
            ],
            wires: [[[85, 100], [20, 100], [20, 135]], [[78, 100], [78, 50], [95, 50]], [[145, 50], [163, 50], [163, 110]], [[155, 110], [175, 110]], [[85, 120], [75, 120], [75, 125]], [[163, 110], [163, 130]], [[225, 110], [245, 110]], [[235, 110], [235, 50], [255, 50]], [[305, 50], [325, 50], [325, 120]], [[245, 130], [235, 130], [235, 135]], [[315, 120], [325, 120]], [[325, 120], [325, 222], [20, 222], [20, 185]], [[188, 155], [197, 155]]],
            dots: [[78, 100], [163, 110], [235, 110], [325, 120]],
            texts: [{ x: 279, y: 125, text: 'A2', size: 12, color: INK }, { x: 119, y: 115, text: 'A1', size: 12, color: INK }, { x: 101, y: 159, text: 'RP', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 119, y: 159, text: Math.round(p.RP / 100) + '%', size: 12, anchor: 'start' }, { x: 210, y: 180, text: 'out', size: 12 }]
        }),
        knobs: {
            rate: { tone: 1, part: 'RL', shows: p => unit(p.RL, 'Ω'), sum: p => `f = {1|2 · RL · C} = {1|2 · ${unit(p.RL, 'Ω')} · ${unit(p.C, 'F')}} = ${unit(p.f, 'Hz')}`, also: () => 'Engineers call the slow wave an LFO, a low-frequency oscillator. A smaller RL makes the triangle steeper, so it turns around more often.' },
            depth: { tone: 2, part: 'RP', shows: p => Math.round(p.RP / 100) + '%', sum: p => `k = {RP|10${NB}kΩ} = {${unit(p.RP, 'Ω')}|10${NB}kΩ} = ${Math.round(p.RP / 100)}%`, also: () => 'RP passes on this share of the triangle. The whole triangle moves the pitch by 50 cents, the filter by 2 octaves or the loudness by 80%.' }
        },
        tells: {
            A1: 'A1 keeps its minus input at 0 V. So the current through RL has to go into C, and the output moves in a straight line.', C: 'C takes the current of RL. A larger C fills more slowly, so the wave gets slower.', R1: 'R1 and R2 decide how far the triangle goes: up to half of the output voltage of A2.', R2: 'R1 and R2 decide how far the triangle goes: up to half of the output voltage of A2.',
            A2: 'A2 switches its output from plus to minus, or back, when the triangle reaches its limit. The current through RL then flows the other way.'
        },
        ask: { question: 'What do you hear with 0.1 µF for C instead of 1 µF?', change: { lfoC: '0.1', lfo: true }, back: { lfoC: '1' }, answer: p => `The slow wave runs ten times as fast as with 1 µF, at ${unit(p.f, 'Hz')}. ${!p.RP ? 'Depth is at 0, so you do not hear it.' : p.f > 20 ? 'That is so fast that it no longer sounds like a movement. New tones join the note, and it sounds different.' : 'The slow movement turns into a wobble.'}` },
        leaves: 'Simplified: the supplies are not drawn, and neither are the resistors behind out. For a sway of 50 cents, they make 42 mV out of 7.5 V. With perfect op-amps this circuit could stay at 0 V. A real one starts by itself, because the two inputs of an op-amp are never exactly alike. A real op-amp also does not reach the same voltage up and down, so its triangle is not quite even.'
    };

    // ---------- Filter ----------
    const GM = 19.2, DIVIDER = 101, FEED = 100e3, HEAT = '19.2/V holds at 25 °C. Ten degrees more make gm about 3% smaller', FILTER_C = { '1': 1e-9, '3.3': 3.3e-9, '10': 10e-9 };
    const filter = {
        name: 'one filter stage of four, with the amplifier chip LM13700',
        picks: { filterC: ['C', [['1', '1 nF'], ['3.3', '3.3 nF'], ['10', '10 nF']]] },
        parts(set) {
            /* The knob turns the control current. With 1 nF its scale is the cutoff that the knob names. */
            const I = three(set.cutoff * TAU * 1e-9 * DIVIDER / GM), C = FILTER_C[set.filterC], RQ = three(FEED / Math.max(0.01, set.resonance));
            const gm = three(GM * I), f = three(gm / (DIVIDER * TAU * C)), r = three(FEED / RQ), times = three(Math.pow(2, set.sweep || 0));
            return { I, C, RQ, gm, f, r, times };
        },
        sound: p => ({ cutoff: p.f, resonance: p.r }),
        draw: p => ({
            title: 'One filter stage: a divider, an amplifier with a control current, the capacitor C and a buffer. Three more stages follow, and RQ feeds the end back to the start.', width: 350, height: 246,
            parts: [
                { key: 'port', x: 8, y: 150, mirror: true, color: INK }, { id: 'R1', key: 'resistor', x: 50, y: 150, label: 'R1', value: '100 kΩ', color: INK }, { id: 'R2', key: 'resistor', x: 88, y: 185, rotate: 90, label: 'R2', value: '1 kΩ', labelPos: 'left', color: INK }, { key: 'ground', x: 88, y: 220, color: INK },
                { id: 'OTA', key: 'opamp', x: 135, y: 140, color: INK }, { id: 'I', key: 'isource', x: 125, y: 195, label: 'I', value: unit(p.I, 'A'), labelPos: 'right', color: TONES[1] }, { key: 'ground', x: 125, y: 230, color: INK },
                { id: 'C', key: 'capacitor', x: 214, y: 180, rotate: 90, label: 'C', value: unit(p.C, 'F'), color: INK }, { key: 'ground', x: 214, y: 215, color: INK },
                { id: 'R3', key: 'resistor', x: 170, y: 92, label: 'R3', value: '100 kΩ', color: INK }, { id: 'R4', key: 'resistor', x: 45, y: 92, label: 'R4', value: '1 kΩ', color: INK }, { key: 'ground', x: 20, y: 102, color: INK },
                { id: 'RQ', key: 'resistor', x: 232, y: 44, label: 'RQ', value: unit(p.RQ, 'Ω'), color: TONES[2] }, { key: 'port', x: 338, y: 140, color: INK }
            ],
            blocks: [{ id: 'buffer', x: 236, y: 140, w: 26, h: 26, label: '×1', color: INK }, { id: 'more', x: 289, y: 140, w: 48, h: 44, label: ['3 more', 'stages'], color: INK }],
            wires: [[[23, 150], [25, 150]], [[75, 150], [100, 150]], [[88, 150], [88, 160]], [[70, 92], [145, 92]], [[83, 92], [83, 130], [100, 130]], [[83, 92], [83, 44], [207, 44]], [[257, 44], [318, 44], [318, 140]], [[195, 92], [258, 92], [258, 140]], [[125, 157.5], [125, 170]],
                [[170, 140], [223, 140]], [[214, 140], [214, 155]], [[249, 140], [265, 140]], [[313, 140], [323, 140]]],
            dots: [[88, 150], [83, 92], [214, 140], [258, 140], [318, 140]], texts: [{ x: 139, y: 145, text: 'gm', size: 12, color: INK }, { x: 8, y: 134, text: 'in', size: 12 }, { x: 338, y: 124, text: 'out', size: 12 }]
        }),
        knobs: {
            cutoff: { tone: 1, part: 'I', shows: p => unit(p.I, 'A'), sum: p => `f = {gm|${DIVIDER} · 2π · C} = {${unit(p.gm, 'S')}|${DIVIDER} · 2π · ${unit(p.C, 'F')}} = ${unit(p.f, 'Hz')}`, also: p => `Everything above f gets weaker, so a small f sounds dark. The current I makes gm = 19.2/V · ${unit(p.I, 'A')} = ${unit(p.gm, 'S')}.${limits(p.f)}` },
            resonance: { tone: 2, part: 'RQ', shows: p => unit(p.RQ, 'Ω'), sum: p => `Feedback r = {R3|RQ} = {${unit(FEED, 'Ω')}|${unit(p.RQ, 'Ω')}} = ${p.r}`, also: p => p.r < 0.34 ? 'RQ is so large here that it changes hardly anything.' : `RQ feeds the last output back to the minus input. Everything far below f gets ${three(1 + p.r)} times weaker, and ${p.r < 1.5 ? 'a wide band below f holds up better' : 'a narrow band just below f stands out'}. The knob stops just below r = 4, where the filter would make its own tone.` },
            sweep: { tone: 1, part: 'I', shows: p => '×' + p.times, sum: (p, set) => set.sweep ? `f = ${unit(p.f, 'Hz')} · ${p.times} = ${unit(three(p.f * p.times), 'Hz')}` : '', also: (p, set) => set.sweep ? `At the end of the attack, I is ${p.times} times the current that Cutoff sets. Then it falls with the envelope.${limits(p.f * p.times)}` : 'The current I stays the same during a note.' }
        },
        tells: {
            R1: 'R1 and R2 make the input 101 times smaller. The amplifier distorts anything above a few hundredths of a volt.', R2: 'R1 and R2 make the input 101 times smaller. The amplifier distorts anything above a few hundredths of a volt.',
            R3: 'R3 and R4 bring the output of this stage back, 101 times smaller too. The amplifier compares it with the input.', R4: 'R3 and R4 bring the output of this stage back, 101 times smaller too. The amplifier compares it with the input.',
            OTA: 'This amplifier puts out a current, not a voltage: gm amperes for each volt between its two inputs. The unit of gm is the siemens, S. The current I sets gm.', C: 'C is charged by the amplifier. A larger C follows more slowly, so f falls.',
            buffer: 'The buffer copies the voltage of C without taking current from it.', more: 'Three more stages like this one. Without RQ, each takes away 3 dB at f, so all four take away 12 dB there. Far above f, they take away 24 dB more with each octave.'
        },
        ask: { question: 'Does the tone get darker or brighter with 10 nF for C instead of 1 nF?', change: { filterC: '10' }, back: { filterC: '1' }, answer: p => `Darker. The cutoff is ${unit(p.f, 'Hz')} now, a tenth of the one with 1 nF, so less of the high part gets through. Ten times the current I would bring it back.` },
        leaves: 'Simplified: the real chip needs two supplies and a circuit that turns volts into the current I. The loading of the 1 kΩ resistors, up to 4%, is left out too. To make up for part of what RQ takes away, the page plays the sound 1 + r/2 times louder. The real chip allows 2 mA for I at most. With 10 nF that is 6 kHz. ' + HEAT + ', and f falls with it.'
    };
    const limits = f => f < 20 ? ' In the sound, f is never below 20 Hz.' : f > 15000 ? ' In the sound, f is never above 15 kHz.' : '';

    // ---------- Envelope ----------
    const ENVELOPE_C = { '1': 1e-6, '3.3': 3.3e-6, '10': 10e-6 };
    const envelope = {
        name: 'one capacitor and three resistors',
        picks: { envelopeC: ['C', [['1', '1 µF'], ['3.3', '3.3 µF'], ['10', '10 µF']]] },
        parts(set) { const C = ENVELOPE_C[set.envelopeC]; return { C, RA: three(set.attack / 1.1e-6), RD: three(set.decay / 3e-6), RR: three(set.release / 3e-6), RS: Math.round(set.sustain * 100) * 100 }; },
        sound: parts => ({ attack: three(1.1 * parts.RA * parts.C), decay: three(3 * parts.RD * parts.C), release: three(3 * parts.RR * parts.C), sustain: parts.RS / 10e3 }),
        draw(p, set, knob = 'attack') {
            const now = { attack: 'S1', decay: 'S2', sustain: 'S2', release: 'S3' }[knob], throwOf = (id, y, label) => ({ id, key: 'switch_spst', x: 175, y, label, pressed: now === id, color: INK });
            return {
                title: 'A capacitor with three switches. S1 charges it through RA, S2 lets it fall to the voltage of the potentiometer RS through RD, and S3 empties it through RR.', width: 350, height: 250,
                parts: [
                    { id: 'V', key: 'vcc', x: 24, y: 48, label: '7.5 V', labelPos: 'right', labelDy: -4, color: INK }, { id: 'RA', key: 'resistor', x: 120, y: 58, label: 'RA', value: unit(p.RA, 'Ω'), color: TONES[1] }, throwOf('S1', 58, 'S1'),
                    { id: 'V5', key: 'vcc', x: 24, y: 107, label: '5 V', labelPos: 'right', labelDy: 5, color: INK }, { id: 'RS', key: 'potentiometer', x: 24, y: 142, rotate: 90, label: 'RS', labelPos: 'none', color: TONES[3] }, { key: 'ground', x: 24, y: 177, color: INK },
                    { id: 'RD', key: 'resistor', x: 120, y: 142, label: 'RD', value: unit(p.RD, 'Ω'), color: TONES[2] }, throwOf('S2', 142, 'S2'),
                    { key: 'ground', x: 80, y: 236, color: INK }, { id: 'RR', key: 'resistor', x: 120, y: 226, label: 'RR', value: unit(p.RR, 'Ω'), color: TONES[4] }, throwOf('S3', 226, 'S3'),
                    { id: 'C', key: 'capacitor', x: 272, y: 180, rotate: 90, label: 'C', value: unit(p.C, 'F'), color: INK }, { key: 'ground', x: 272, y: 215, color: INK }, { key: 'port', x: 330, y: 142, color: INK }
                ],
                blocks: [{ id: 'buffer', x: 72, y: 142, w: 24, h: 24, label: '×1', color: INK }],
                wires: [[[24, 58], [95, 58]], [[145, 58], [150, 58]], [[200, 58], [222, 58], [222, 226], [200, 226]], [[49, 142], [60, 142]], [[84, 142], [95, 142]], [[145, 142], [150, 142]], [[200, 142], [315, 142]], [[80, 226], [95, 226]], [[145, 226], [150, 226]], [[272, 142], [272, 155]]],
                dots: [[222, 142], [272, 142]], texts: [{ x: 40, y: 176, text: 'RS', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 58, y: 176, text: Math.round(p.RS / 100) + '%', size: 12, anchor: 'start' }, { x: 349, y: 126, text: 'amplifier', size: 12, anchor: 'end' }]
            };
        },
        knobs: {
            attack: { tone: 1, part: 'RA', shows: p => unit(p.RA, 'Ω'), sum: p => `t = 1.1 · RA · C = 1.1 · ${unit(p.RA, 'Ω')} · ${unit(p.C, 'F')} = ${unit(three(1.1 * p.RA * p.C), 's')}`, also: () => 'You press a key, and S1 closes. C fills toward 7.5 V, and at 5 V the attack ends. The time t holds for an empty C.' },
            decay: { tone: 2, part: 'RD', shows: p => unit(p.RD, 'Ω'), sum: p => `t = 3 · RD · C = 3 · ${unit(p.RD, 'Ω')} · ${unit(p.C, 'F')} = ${unit(three(3 * p.RD * p.C), 's')}`, also: () => 'S2 closes, and C falls to the voltage of RS. After the time t, only 5% of the way is left.' },
            sustain: { tone: 3, part: 'RS', shows: p => unit(p.RS, 'Ω'), sum: p => `V = 5${NB}V · {${p.RS ? unit(p.RS, 'Ω') : '0' + NB + 'Ω'}|10${NB}kΩ} = ${unit(three(5 * p.RS / 10e3), 'V')}`, also: () => 'S2 stays closed while the key is down, so C stays at this voltage. It sets how loud a held note is.' },
            release: { tone: 4, part: 'RR', shows: p => unit(p.RR, 'Ω'), sum: p => `t = 3 · RR · C = 3 · ${unit(p.RR, 'Ω')} · ${unit(p.C, 'F')} = ${unit(three(3 * p.RR * p.C), 's')}`, also: () => 'You let the key go. S3 closes and empties C into ground. After the time t, only 5% is left.' }
        },
        tells: {
            V: 'C charges toward 7.5 V but never gets there, because the attack ends at 5 V.', V5: 'RS takes its share of these 5 V.', C: 'The voltage of C is the envelope. It sets the loudness, and it can also move the cutoff of the filter.', buffer: 'The buffer copies the voltage of RS. Without it, RS would add to RD.',
            S1: 'S1 is closed from the moment you press a key until C reaches 5 V.', S2: 'S2 closes after the attack and stays closed while you hold the key.', S3: 'S3 closes when you let the key go.'
        },
        ask: { question: 'How does a note change with 10 µF for C instead of 1 µF?', change: { envelopeC: '10' }, back: { envelopeC: '1' }, answer: p => `Every slope takes ten times as long as with 1 µF. A note now needs ${unit(three(3 * p.RR * p.C), 's')} to fade after the key goes up.` },
        leaves: 'Simplified: the comparator that ends the attack at 5 V and the logic that moves the three switches are not drawn.'
    };

    // ---------- Amplifier ----------
    /* The second drawing of the envelope. It has no knob of its own: the four knobs of the envelope set the voltage of C, and C sets the current I.
       opened() is the amplifier at one voltage of C. Its gain at 5 V, the loudest moment of a note, goes to the sound as full. */
    const RV = 10e3, LOAD = { '1': 1e3, '4.7': 4.7e3, '10': 10e3 };
    const opened = (V, RL) => { const I = three(V / RV), gm = three(GM * I); return { V, I, gm, A: three(gm * RL / DIVIDER) }; };
    const gain = (v, p) => `Gain A = {gm · RL|${DIVIDER}} = {${unit(v.gm, 'S')} · ${unit(p.RL, 'Ω')}|${DIVIDER}} = ${v.A}`, flow = v => `I = ${unit(v.V, 'V')}/10${NB}kΩ = ${unit(v.I, 'A')}, and gm = 19.2/V · ${unit(v.I, 'A')} = ${unit(v.gm, 'S')}.`;
    const amplifier = {
        of: 'envelope', name: 'an amplifier chip, LM13700, that the envelope controls',
        picks: { loadR: ['RL', [['1', '1 kΩ'], ['4.7', '4.7 kΩ'], ['10', '10 kΩ']]] },
        parts(set) { const times = envelope.sound(envelope.parts(set)), RL = LOAD[set.loadR], hold = opened(three(TOP * times.sustain), RL); return { RL, times, at: { attack: opened(TOP, RL), decay: hold, sustain: hold, release: opened(0, RL) } }; },
        sound: p => ({ full: p.at.attack.A }),
        draw(p, set, knob = 'attack') {
            const now = p.at[knob], tone = TONES[envelope.knobs[knob].tone];
            return {
                title: 'The voltage of the capacitor C goes through a buffer to the resistor RV. The op-amp A1 and the transistor Q1 send the current of RV into the control input of an LM13700. R1 and R2 make the tone smaller, and RL turns the output current into a voltage.', width: 350, height: 250,
                parts: [
                    { key: 'port', x: 8, y: 44, mirror: true, color: INK }, { id: 'C', key: 'capacitor', x: 34, y: 79, rotate: 90, label: 'C', value: unit(now.V, 'V'), color: tone }, { key: 'ground', x: 34, y: 114, color: INK }, { id: 'RV', key: 'resistor', x: 101, y: 44, label: 'RV', value: '10 kΩ', color: INK },
                    { id: 'A1', key: 'opamp', x: 177, y: 102, label: 'A1', labelPos: 'none', color: INK }, { key: 'ground', x: 134, y: 132, color: INK }, { id: 'Q1', key: 'pnp', x: 242, y: 102, rotate: 180, mirror: true, label: 'Q1', labelPos: 'none', color: INK },
                    { key: 'port', x: 48, y: 165, mirror: true, color: INK }, { id: 'R1', key: 'resistor', x: 101, y: 165, label: 'R1', value: '100 kΩ', color: INK }, { id: 'R2', key: 'resistor', x: 145, y: 200, rotate: 90, label: 'R2', value: '1 kΩ', labelPos: 'left', color: INK }, { key: 'ground', x: 145, y: 235, color: INK },
                    { id: 'OTA', key: 'opamp', x: 267, y: 175, rotate: 180, mirror: true, color: INK }, { key: 'ground', x: 224, y: 205, color: INK },
                    { id: 'RL', key: 'resistor', x: 312, y: 205, rotate: 90, label: 'RL', value: unit(p.RL, 'Ω'), labelPos: 'left', color: INK }, { key: 'ground', x: 312, y: 240, color: INK }, { key: 'port', x: 340, y: 175, color: INK }
                ],
                blocks: [{ id: 'buffer', x: 57, y: 44, w: 24, h: 24, label: '×1', color: INK }],
                wires: [[[23, 44], [45, 44]], [[34, 44], [34, 54]], [[69, 44], [76, 44]], [[126, 44], [257, 44], [257, 67]], [[134, 44], [134, 92], [142, 92]], [[142, 112], [134, 112], [134, 122]], [[212, 102], [217, 102]], [[257, 137], [257, 157.5]],
                    [[63, 165], [76, 165]], [[126, 165], [232, 165]], [[145, 165], [145, 175]], [[232, 185], [224, 185], [224, 195]], [[302, 175], [325, 175]], [[312, 175], [312, 180]]],
                dots: [[34, 44], [134, 44], [145, 165], [312, 175]],
                texts: [{ x: 4, y: 26, text: 'envelope', size: 12, anchor: 'start' }, { x: 176, y: 107, text: 'A1', size: 12, color: INK }, { x: 272, y: 106, text: 'Q1', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 36, y: 149, text: 'tone', size: 12, anchor: 'start' }, { x: 338, y: 159, text: 'out', size: 12 }, { x: 267, y: 180, text: 'gm', size: 12, color: INK }, { x: 268, y: 146, text: 'I', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 277, y: 146, text: unit(now.I, 'A'), size: 12, anchor: 'start' }]
            };
        },
        knobs: {
            attack: { tone: 1, part: 'C', shows: p => unit(p.at.attack.V, 'V'), sum: p => gain(p.at.attack, p), also: p => `C reaches 5 V after ${unit(p.times.attack, 's')}. ${flow(p.at.attack)}` },
            decay: { tone: 2, part: 'C', shows: p => unit(p.at.decay.V, 'V'), sum: p => gain(p.at.decay, p), also: p => `${p.at.decay.V === TOP ? 'RS passes on all 5 V, so C does not fall.' : `C falls toward ${unit(p.at.decay.V, 'V')}. After ${unit(p.times.decay, 's')}, only 5% of the way is left.`} ${flow(p.at.decay)}` },
            sustain: { tone: 3, part: 'C', shows: p => unit(p.at.sustain.V, 'V'), sum: p => gain(p.at.sustain, p), also: p => `C stays at ${unit(p.at.sustain.V, 'V')}. ${flow(p.at.sustain)}` },
            release: { tone: 4, part: 'C', shows: p => unit(p.at.release.V, 'V'), sum: p => gain(p.at.release, p), also: p => `S3 empties C. After ${unit(p.times.release, 's')}, only 5% is left. At 0 V there is no current I, and the tone is gone.` }
        },
        tells: {
            buffer: 'The buffer copies the voltage of C. Without it, RV would empty C.', RV: 'RV turns the voltage of C into a current. A1 keeps its right end at 0 V, so all of the voltage lies across RV.', A1: 'A1 moves the base of Q1 until the right end of RV is at 0 V.', Q1: 'Q1 passes the current of RV on to the control input of the amplifier. This is the current I.',
            R1: 'R1 and R2 make the tone 101 times smaller. The amplifier distorts anything above a few hundredths of a volt.', R2: 'R1 and R2 make the tone 101 times smaller. The amplifier distorts anything above a few hundredths of a volt.',
            OTA: 'This amplifier puts out a current: gm amperes for each volt between its two inputs. The unit of gm is the siemens, S. The current I sets gm, so the voltage of C sets the loudness.', RL: 'RL turns the output current into a voltage. A smaller RL makes a smaller voltage, so the gain A falls and every note gets quieter.'
        },
        ask: { question: 'What do you hear with 1 kΩ for RL instead of 10 kΩ?', change: { loadR: '1' }, back: { loadR: '10' }, answer: () => 'The same tone, only much quieter. The same current makes a tenth of the voltage that it makes across 10 kΩ. That is 20 dB less.' },
        leaves: 'A is the gain from tone to out. Simplified: the two supplies are not drawn, the small base current of Q1 and the input current of the amplifier are left out, and nothing takes current from RL. In a real chip, that input current shifts the output a little, and the shift changes with I. The slow wave moves the loudness in a second amplifier that is not drawn. There, a steady voltage keeps the tone from going silent. ' + HEAT + '.'
    };

    // ---------- Overdrive ----------
    /* A diode: 0.115 V more for ten times the current. AT is the voltage at 1 mA. */
    /* Volts of the guitar for a sample of 1. Every pedal gets the same guitar. Assumed, between the measured voltages that the page of the fuzz names. */
    const VOLTS = 0.2;
    const AT = { silicon: 0.605, germanium: 0.3, led: 1.6 }, KINDS = { silicon: 'silicon', led: 'LED', germanium: 'germanium' }, SLOPE = 0.115 / Math.LN10, R1 = 10e3, C1 = 47e-9, CT = 10e-9;
    /* The voltage across RF and the diodes for v volts from the guitar. The current v/R1 splits between RF and the diodes. */
    function clip(v, rf, kind, sides) {
        const small = 1e-3 * Math.exp(-AT[kind] / SLOPE), i = v / R1, down = Number(sides) * SLOPE; let u = Math.max(-AT[kind] * 1.2 * Number(sides), Math.min(AT[kind] * 1.2, i * rf));
        for (let k = 0; k < 60; k++) { const a = small * Math.exp(u / SLOPE), b = small * Math.exp(-u / down), miss = u / rf + a - b - i, next = u - miss / (1 / rf + a / SLOPE + b / down); if (Math.abs(next - u) < 1e-9) return next; u = next; }
        return u;
    }
    const overdrive = {
        name: 'an op-amp with diodes in its feedback',
        picks: { diodes: ['Diodes', [['silicon', 'Silicon'], ['led', 'LED'], ['germanium', 'Germanium']]], sides: ['D1', [['1', 'one'], ['2', 'two in a row']]] },
        parts(set) { return { RF: three(set.drive * R1), RT: three(1 / (TAU * set.tone * CT)), kind: set.diodes, sides: set.sides }; },
        sound(p) { const drive = three(p.RF / R1); return { drive, tone: three(1 / (TAU * p.RT * CT)), thin: three(1 / (TAU * R1 * C1)), across: v => clip(v, p.RF, p.kind, p.sides), bend: [p.RF, p.kind, p.sides].join() }; },
        draw(p) {
            const two = p.sides === '2', key = p.kind === 'led' ? 'led' : 'diode', name = KINDS[p.kind];
            return {
                title: 'An op-amp. The guitar goes to its plus input. RF and the diodes D1 and D2 lead from the output back to the minus input, and R1 and C1 lead from there to ground. RT and CT follow.', width: 350, height: 218,
                parts: [
                    { key: 'port', x: 12, y: 50, mirror: true, color: INK }, { id: 'A', key: 'opamp', x: 155, y: 60, rotate: 180, mirror: true, color: INK }, { id: 'R1', key: 'resistor', x: 30, y: 120, rotate: 90, label: 'R1', value: '10 kΩ', color: INK }, { id: 'C1', key: 'capacitor', x: 30, y: 170, rotate: 90, label: 'C1', value: '47 nF', color: INK }, { key: 'ground', x: 30, y: 205, color: INK },
                    { id: 'RF', key: 'resistor', x: 155, y: 115, label: 'RF', labelPos: 'none', color: TONES[1] }, { id: 'D1', key, x: two ? 130 : 155, y: 152, label: 'D1', labelPos: 'none', color: INK }, ...(two ? [{ id: 'D3', key, x: 180, y: 152, label: 'D3', labelPos: 'none', color: INK }] : []), { id: 'D2', key, x: 155, y: 194, rotate: 180, label: 'D2', labelPos: 'none', color: INK },
                    { id: 'RT', key: 'resistor', x: 250, y: 60, label: 'RT', value: unit(p.RT, 'Ω'), color: TONES[2] }, { id: 'CT', key: 'capacitor', x: 285, y: 95, rotate: 90, label: 'CT', value: '10 nF', color: INK }, { key: 'ground', x: 285, y: 130, color: INK }, { key: 'port', x: 330, y: 60, color: INK }
                ],
                wires: [[[27, 50], [120, 50]], [[120, 70], [100, 70], [100, 194], [130, 194]], [[100, 70], [30, 70], [30, 95]], [[100, 115], [130, 115]], [[180, 115], [210, 115]], [[190, 60], [225, 60]], [[210, 60], [210, 194], [180, 194]], [[100, 152], [two ? 105 : 130, 152]], [[two ? 205 : 180, 152], [210, 152]], [[275, 60], [315, 60]], [[285, 60], [285, 70]]],
                dots: [[100, 70], [100, 115], [100, 152], [210, 60], [210, 115], [210, 152], [285, 60]],
                texts: [{ x: 218, y: 112, text: 'RF', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 218, y: 127, text: unit(p.RF, 'Ω'), size: 12, anchor: 'start' }, { x: 218, y: 156, text: (two ? 'D1, D3 ' : 'D1 ') + name, size: 12, anchor: 'start' }, { x: 218, y: 198, text: 'D2 ' + name, size: 12, anchor: 'start' }, { x: 14, y: 34, text: 'guitar', size: 12, anchor: 'start' }, { x: 326, y: 44, text: 'out', size: 12 }]
            };
        },
        knobs: {
            drive: { tone: 1, part: 'RF', shows: p => unit(p.RF, 'Ω'), sum: p => `Gain A = 1 + {RF|R1} = 1 + {${unit(p.RF, 'Ω')}|10${NB}kΩ} = ${three(1 + p.RF / R1)}`, also: p => { const top = three(VOLTS * p.RF / R1), at = three(clip(VOLTS, p.RF, p.kind, p.sides)); return `A string that gives ${VOLTS} V would make ${top + NB}V across RF. ${at < 0.97 * top ? `The diodes stop it at ${at + NB}V, so the tops get cut.` : 'That is too little to open the diodes, so the tone stays clean.'} The page keeps the loudness the same.`; } },
            tone: { tone: 2, part: 'RT', shows: p => unit(p.RT, 'Ω'), sum: p => `f = {1|2π · RT · CT} = {1|2π · ${unit(p.RT, 'Ω')} · 10${NB}nF} = ${unit(1 / (TAU * p.RT * CT), 'Hz')}`, also: () => 'RT and CT take away what lies above f. Diodes make many high harmonics, and this one stage softens them.' }
        },
        tells: {
            A: 'The op-amp moves its output until both inputs have the same voltage. So the guitar voltage also lies across R1 and C1.', R1: 'The guitar voltage drives a current through R1. All of it has to come through RF or through a diode.',
            C1: 'C1 blocks the bass: below 339 Hz the gain falls toward 1. Chords stay clearer that way.', CT: 'CT leads the highest part of the sound to ground.',
            D1: 'D1 conducts on one half of the wave. It takes over the current and keeps RF from getting a higher voltage.', D3: 'D1 and D3 in a row need twice the voltage, so this half of the wave grows taller than the other one.', D2: 'D2 does the same for the other half of the wave.'
        },
        ask: { question: 'What do you hear with LEDs in place of the silicon diodes?', change: { diodes: 'led' }, back: { diodes: 'silicon' }, answer: () => 'A cleaner tone. At the small currents here, an LED needs more than three times the voltage, so only the loudest moments get distorted.' },
        leaves: `A is the gain while no diode conducts. Simplified: no supply, no volume knob. Assumed: ${VOLTS} V from a loud note, here and at the fuzz, ` + '1.6 V for the LED and 0.3 V for germanium at 1 mA, and for both the slope of the silicon diode, 0.115 V more for ten times the current. Two data sheets give other points: ' +
            '<a href="https://assets.rs-online.com/v1698761100/Datasheets/4ef57de11096db791301f3b8fdcbd7a5.pdf" target="_blank" rel="noopener noreferrer">a red LED</a> has 2 V at 20 mA, a typical value, and <a href="https://intranet.ee.ucl.ac.uk/dept-facilites/teaching-lab/1n34a_germanium_diode.pdf" target="_blank" rel="noopener noreferrer">the germanium diode 1N34A</a> at most 1.0 V at 5 mA. Silicon has 0.605 V at 1 mA, as in the 1N4148.'
    };

    // ---------- Wah ----------
    /* The amplifier turns the voltage of the coil around and makes it LOOP times larger. RP sends a share T of that to the far side of C, so C takes 1 + T times the current
       and acts like a larger capacitor. RI and RQ both load the coil. */
    const COIL = 0.5, WAH_C = { '1': 1e-9, '10': 10e-9, '22': 22e-9 }, RI = 68e3, LOOP = 29.1, PEDAL = 100e3;
    const tuned = (C, T) => three(1 / (TAU * Math.sqrt(COIL * C * (1 + T)))), root2 = (C, T) => `f = {1|2π · √(L · C · (1 + T))} = {1|2π · √(${unit(COIL, 'H')} · ${unit(C, 'F')} · (1 + ${T}))} = ${unit(tuned(C, T), 'Hz')}`;
    const wah = {
        name: 'a coil and a capacitor that the pedal makes larger',
        picks: { wahC: ['C', [['1', '1 nF'], ['10', '10 nF'], ['22', '22 nF']]] },
        parts(set) {
            /* With 10 nF the pedal reaches the frequency that the knob names. */
            const C = WAH_C[set.wahC], top = 1 / (TAU * Math.sqrt(COIL * 1e-8)), need = (top / set.toe) ** 2 - 1, RP = three(10 * Math.round(clampTo(need / LOOP, 1) * PEDAL / 10)), T = three(LOOP * RP / PEDAL), RQ = three(set.peak * TAU * top * COIL), R = three(1 / (1 / RQ + 1 / RI)), f = tuned(C, T);
            return { C, RP, T, RQ, R, f, heel: tuned(C, LOOP), Q: three(R / (TAU * f * COIL)), pace: set.rock ? three(set.rock) + NB + 'Hz' : 'off' };
        },
        sound: p => ({ toe: p.f, heel: p.heel, peak: p.Q, lift: three(LOOP * p.R / RI) }),
        draw: p => ({
            title: 'The guitar goes through RI to the coil L, the resistor RQ and an amplifier. The pedal RP sends a share of the output through a buffer and the capacitor C back to the coil.', width: 350, height: 234,
            parts: [
                { key: 'port', x: 12, y: 141, mirror: true, color: INK }, { id: 'RI', key: 'resistor', x: 57, y: 141, label: 'RI', value: '68 kΩ', color: INK }, { id: 'L', key: 'inductor', x: 100, y: 181, rotate: 90, label: 'L', value: unit(COIL, 'H'), labelPos: 'left', color: INK }, { key: 'ground', x: 100, y: 216, color: INK },
                { id: 'RQ', key: 'resistor', x: 142, y: 181, rotate: 90, label: 'RQ', value: unit(p.RQ, 'Ω'), color: TONES[2] }, { key: 'ground', x: 142, y: 216, color: INK },
                { id: 'C', key: 'capacitor', x: 150, y: 53, label: 'C', value: unit(p.C, 'F'), color: INK }, { id: 'RP', key: 'potentiometer', x: 270, y: 78, label: 'RP', labelPos: 'none', color: TONES[1] }, { key: 'ground', x: 235, y: 98, color: INK }, { key: 'port', x: 338, y: 141, color: INK }
            ],
            blocks: [{ id: 'amp', x: 205, y: 141, w: 62, h: 28, label: '×(−29.1)', color: INK }, { id: 'buffer', x: 212, y: 53, w: 26, h: 26, label: '×1', color: INK }],
            wires: [[[27, 141], [32, 141]], [[82, 141], [174, 141]], [[100, 141], [100, 156]], [[142, 141], [142, 156]], [[236, 141], [323, 141]], [[310, 141], [310, 78], [295, 78]], [[245, 78], [235, 78], [235, 88]], [[270, 53], [225, 53]], [[199, 53], [175, 53]], [[125, 53], [100, 53], [100, 141]]],
            dots: [[100, 141], [142, 141], [310, 141]],
            texts: [{ x: 280, y: 58, text: 'RP', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 298, y: 58, text: unit(p.RP, 'Ω'), size: 12, anchor: 'start' }, { x: 266, y: 42, text: 'foot ' + p.pace, size: 12, anchor: 'start' }, { x: 4, y: 165, text: 'guitar', size: 12, anchor: 'start' }, { x: 338, y: 125, text: 'out', size: 12 }]
        }),
        knobs: {
            toe: { tone: 1, part: 'RP', shows: p => unit(p.RP, 'Ω'), sum: p => root2(p.C, p.T), also: p => p.T ? `Notes around f stand out. RP from ground to arrow gives T = ${LOOP} · {${unit(p.RP, 'Ω')}|${unit(PEDAL, 'Ω')}} = ${p.T}. C gets T times the coil voltage upside down, so it acts 1 + T times larger.` : `Notes around f stand out. RP is at 0${NB}Ω, so nothing comes back to C, and f is at its top. Turn Pedal down, and C acts larger.` },
            rock: { tone: 1, part: 'RP', shows: p => p.pace, sum: (p, set) => set.rock ? root2(p.C, LOOP) : '', also: (p, set) => !set.rock ? 'The foot stays still, and RP keeps its value.' : p.RP < PEDAL ? `This is the heel, with RP at 100${NB}kΩ. The foot moves RP from there to ${unit(p.RP, 'Ω')} and back, up to ${unit(p.f, 'Hz')}.` : 'The knob Pedal is at the heel too, so the foot has nowhere to move.' },
            peak: { tone: 2, part: 'RQ', shows: p => unit(p.RQ, 'Ω'), sum: p => `Q = {R|2π · f · L} = {${unit(p.R, 'Ω')}|2π · ${unit(p.f, 'Hz')} · ${unit(COIL, 'H')}} = ${p.Q}`, also: p => `R is RQ in parallel with RI, ${unit(p.R, 'Ω')}. The larger R is, the longer the coil and C ring, and the narrower the band gets.` }
        },
        tells: {
            RI: 'RI brings the guitar to the coil. It also loads the coil, as RQ does.', L: 'L and C trade their energy back and forth. At f they do it by themselves, so the guitar has to add only a little, and the voltage gets high.',
            C: 'C and L set the frequency f. The far side of C is not at ground, the pedal moves it.', amp: 'The amplifier makes the voltage of the coil 29.1 times larger and turns it upside down.', buffer: 'The buffer copies the voltage of RP, so that C does not load the pedal.'
        },
        ask: { question: 'What do you hear with 1 nF for C instead of 10 nF?', change: { wahC: '1' }, back: { wahC: '10' }, answer: p => `The band sits only about three times as high as with 10 nF, because f follows the square root of C. The pedal now starts at ${unit(p.heel, 'Hz')}, above most notes of the guitar, and the sound gets thin.` },
        leaves: 'L, C, RI, RQ and the 29.1 come from <a href="https://guitarscience.net/papers/wahwah.pdf" target="_blank" rel="noopener noreferrer">an analysis of a patented wah</a>. There, two transistors do the work of both blocks. Simplified: the wire of the coil has no resistance here. A real one makes the band wider at the heel. A divider that lowers the voltage at out is not drawn.'
    };

    // ---------- Phaser ----------
    /* The channel of the JFET is a resistor of OHMVOLT divided by the volts of the gate above CUT. Both follow from two typical values of the 2N5457: 3 mA at 0 V and 0.1 mA at -2.5 V.
       So the corner of a stage follows the gate voltage in a straight line. The gate rests HOLD above the cutoff. */
    const CUT = 3.06, OHMVOLT = 1560, HOLD = 0.325, STAGE_R = 24e3, STAGE_C = 47e-9, SLOW_C = 1e-6, volts = gate => '−' + Math.abs(gate) + NB + 'V', gateAt = over => Number((over - CUT).toFixed(3));
    const phaser = {
        name: 'one stage of several, with a transistor as a resistor',
        picks: { stages: ['Stages', [['2', 'two'], ['4', 'four'], ['6', 'six']]] },
        parts(set) {
            const RL = three(1 / (2 * set.swirl * SLOW_C)), RP = Math.round(set.wide * 100) * 100, way = three(HOLD * RP / 10e3), N = Number(set.stages);
            const at = over => { const J = over > 0 ? three(OHMVOLT / over) : Infinity, R = three(1 / (1 / J + 1 / STAGE_R)); return { gate: gateAt(over), J, R, f: three(1 / (TAU * R * STAGE_C)) }; };
            return { RL, RP, N, VG: -gateAt(HOLD), rate: three(1 / (2 * RL * SLOW_C)), high: at(three(HOLD + way)), low: at(three(HOLD - way)), gaps: Array.from({ length: N / 2 }, (_, k) => three(Math.tan((2 * k + 1) * Math.PI / 2 / N))) };
        },
        sound: p => ({ swirl: p.rate, highest: p.high.f, lowest: p.low.f, count: p.N, gaps: p.gaps }),
        draw: p => ({
            title: 'One stage of the phaser. After a buffer, the guitar goes through R1 to the minus input and through C to the plus input of an op-amp. The transistor J1 and the resistor R2 lead from the plus input to ground. The slow wave moves the gate of J1 through RP. More stages follow, and an adder puts the guitar and the shifted wave together.', width: 350, height: 257,
            parts: [
                { key: 'port', x: 8, y: 89, mirror: true, color: INK }, { id: 'R1', key: 'resistor', x: 98, y: 44, label: 'R1', labelPos: 'none', color: INK }, { id: 'C', key: 'capacitor', x: 98, y: 89, label: 'C', labelPos: 'none', color: INK }, { id: 'R3', key: 'resistor', x: 180, y: 44, label: 'R3', labelPos: 'none', color: INK }, { id: 'A', key: 'opamp', x: 175, y: 79, color: INK },
                { id: 'R2', key: 'resistor', x: 65, y: 145, rotate: 90, label: 'R2', value: unit(STAGE_R, 'Ω'), labelPos: 'left', color: INK }, { key: 'ground', x: 65, y: 180, color: INK }, { id: 'J1', key: 'njfet', x: 120, y: 145, mirror: true, label: 'J1', labelPos: 'none', color: INK }, { key: 'ground', x: 105, y: 190, color: INK },
                { id: 'RP', key: 'potentiometer', x: 185, y: 145, rotate: 270, label: 'RP', labelPos: 'none', color: TONES[2] }, { id: 'VG', key: 'vsource', x: 185, y: 200, rotate: 180, label: 'VG', value: p.VG + NB + 'V', labelPos: 'left', color: INK }, { key: 'ground', x: 185, y: 235, color: INK },
                { id: 'RL', key: 'resistor', x: 275, y: 184, label: 'RL', value: unit(p.RL, 'Ω'), color: TONES[1] }, { id: 'CL', key: 'capacitor', x: 275, y: 241, label: 'CL', value: unit(SLOW_C, 'F'), color: INK }, { key: 'port', x: 338, y: 79, color: INK }
            ],
            blocks: [{ id: 'buffer', x: 43, y: 89, w: 24, h: 24, label: '×1', color: INK }, { id: 'others', x: 249, y: 79, w: 48, h: 34, label: [p.N - 1 + ' more', p.N > 2 ? 'stages' : 'stage'], color: INK }, { id: 'sum', x: 304, y: 79, w: 26, h: 26, label: '+', color: INK }, { id: 'slow', x: 275, y: 120, w: 84, h: 32, label: 'slow wave', color: INK }],
            wires: [[[23, 89], [31, 89]], [[55, 89], [73, 89]], [[64, 89], [64, 14], [304, 14], [304, 66]], [[64, 44], [73, 44]], [[123, 44], [155, 44]], [[130, 44], [130, 69], [140, 69]], [[205, 44], [217, 44], [217, 79]], [[210, 79], [225, 79]], [[123, 89], [140, 89]], [[130, 89], [130, 110], [65, 110], [65, 120]],
                [[145, 145], [160, 145]], [[185, 120], [233, 120]], [[185, 170], [185, 175]], [[246, 136], [246, 184], [250, 184]], [[300, 184], [304, 184], [304, 136]], [[238, 136], [238, 241], [250, 241]], [[300, 241], [312, 241], [312, 136]], [[273, 79], [291, 79]], [[317, 79], [323, 79]]],
            dots: [[64, 89], [64, 44], [130, 44], [217, 79], [130, 89], [105, 110]],
            texts: [{ x: 4, y: 113, text: 'guitar', size: 12, anchor: 'start' }, { x: 338, y: 63, text: 'out', size: 12 }, ...[['R1', 74], ['R3', 156]].flatMap(([text, x]) => [{ x, y: 31, text, size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: x + 18, y: 31, text: '10 kΩ', size: 12, anchor: 'start' }]), { x: 74, y: 71, text: 'C', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 86, y: 71, text: unit(STAGE_C, 'F'), size: 12, anchor: 'start' }, { x: 147, y: 130, text: 'J1', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' },
                { x: 195, y: 143, text: 'RP', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 195, y: 158, text: unit(p.RP, 'Ω'), size: 12, anchor: 'start' }]
        }),
        knobs: {
            swirl: { tone: 1, part: 'RL', shows: p => unit(p.RL, 'Ω'), sum: p => `f = {1|2 · RL · CL} = {1|2 · ${unit(p.RL, 'Ω')} · ${unit(SLOW_C, 'F')}} = ${unit(p.rate, 'Hz')}`, also: p => `One round takes ${unit(1 / p.rate, 's')}. RL sets the current that fills CL. The gate of J1 follows this triangle, and the gaps follow the gate.` },
            wide: { tone: 2, part: 'RP', shows: p => unit(p.RP, 'Ω'), sum: p => `f = {1|2π · R · C} = {1|2π · ${unit(p.high.R, 'Ω')} · ${unit(STAGE_C, 'F')}} = ${unit(p.high.f, 'Hz')}`, also: p => {
                const where = p.N === 2 ? 'The gap lies at f.' : `The gaps lie at ${p.gaps.slice(0, -1).join(', ')} and ${p.gaps[p.gaps.length - 1]} times f.`, now = `J1 has ${unit(p.high.J, 'Ω')}, and R, which is J1 in parallel with R2, has ${unit(p.high.R, 'Ω')}.`;
                return p.RP ? `At the top of the slow wave, ${now} At the bottom, f falls to ${unit(p.low.f, 'Hz')}. ${where}` : `The gate stays at ${volts(p.VG)}, so f stands still. ${now} ${where}`;
            } }
        },
        tells: {
            A: 'The op-amp keeps the wave as tall as it was and only shifts it in time: deep notes by half a turn, notes at f by a quarter, high ones hardly at all.', R1: 'R1 and R3 are equal. With C as good as open, at low notes, they make a gain of −1: the wave leaves upside down.', R3: 'R1 and R3 are equal. With C as good as open, at low notes, they make a gain of −1: the wave leaves upside down.',
            C: 'High notes pass C and reach the plus input, so they leave as they came in. Low ones do not. The change lies at f.', J1: 'J1 is a resistor that a voltage can change. The closer its gate comes to 0 V, the fewer ohms it has.', R2: `R2 is in parallel with J1. When J1 lets nothing through, R2 alone sets f, at ${unit(1 / (TAU * STAGE_R * STAGE_C), 'Hz')}.`,
            buffer: 'The buffer copies the voltage of the guitar. Without it, a pickup of 10 kΩ would lose half of its voltage at low notes, and at high ones a share that changes with J1.',
            VG: `VG holds the gate at ${volts(gateAt(HOLD))} while the slow wave is in its middle. The cutoff of this transistor type lies anywhere between −0.5 and −6 V, so VG has to be set for each one.`, CL: 'The current through RL fills CL and empties it again. That makes the triangle.', others: 'Each other stage looks the same, and its gate gets the same voltage.',
            sum: 'The adder puts the guitar and the shifted wave together. Where one is upside down against the other, they cancel. That is a gap.', slow: `Two op-amps with RL and CL make a triangle between ${volts(gateAt(0))} and ${volts(gateAt(2 * HOLD))}. RP passes a part of it on.`
        },
        ask: { question: 'What do you hear with two stages in place of four?', change: { stages: '2' }, back: { stages: '4' }, answer: () => 'One gap is left in place of two, and it lies at f. Less of the sound goes missing, so the effect gets weaker.' },
        leaves: `The arrangement follows <a href="https://dafx14.fau.de/papers/dafx14_felix_eichas_physical_modeling_of_the_.pdf" target="_blank" rel="noopener noreferrer">an analysis of a phaser</a>. J1 follows two typical values of <a href="https://www.onsemi.com/pdf/datasheet/2N5457-d.pdf" target="_blank" rel="noopener noreferrer">the 2N5457</a>, 3 mA at 0 V and 0.1 mA at −2.5 V. By the square law it closes at −${CUT} V. All other values are chosen for this page, so that f can go from 141 Hz to 1.55 kHz. J1 is a plain resistor only for small voltages. A loud note gets a little distorted there, and the sound leaves that out. The supplies are not drawn.`
    };
    const clampTo = (v, top) => Math.max(0, Math.min(top, v));

    // ---------- Fuzz ----------
    /* Two germanium transistors after Ebers and Moll, as measured in a paper that the page links to: saturation current, current gain and slope, forward and backward. */
    const TYPES = { OC44: [2.029e-6, 108.1, 8.602, 1.062, 1.105], AC128: [23.75e-6, 44.9, 4.568, 1.168, 1.171] }, WARM = 25.5e-3, BATTERY = 9, FUZZ_R1 = 33e3, FUZZ_RF = 100e3, POT = 1e3, PICKUP = 10e3;
    /* The voltages of the four nodes b, c (base and collector of Q1), e and d (emitter and collector of Q2), found as a circuit simulator does: each transistor is replaced by
       a straight line at the present voltages, and the step is repeated until nothing moves. from holds the last answer. Without a source it is the circuit at rest.
       Returns the nodes and how fast each one follows the source. */
    function nodes(kind, R2, RP, from, source, wiper, warm = 0) {
        const [is0, bf, br, nf, nr] = TYPES[kind], vt = warm ? WARM * (295.92 + warm) / 295.92 : WARM, is = warm ? is0 * Math.pow(2, warm / 8.9) : is0, x = from.slice(), side = wiper === undefined ? 1 / POT : 1 / Math.max(RP, 1e-3), top = wiper === undefined ? BATTERY : wiper;
        const curve = (v, n) => { const at = v / n / vt, most = Math.min(at, 40), e = Math.exp(most); return [is * (e - 1), is * e / n / vt]; };
        for (let turn = 0; ; turn++) {
            const A = [0, 1, 2, 3].map(() => [0, 0, 0, 0]), y = [0, 0, 0, 0], tie = (i, g, v) => { A[i][i] += g; y[i] += g * (v - x[i]); };
            tie(1, 1 / FUZZ_R1, 0); tie(3, 1 / R2, 0); tie(2, side, top); if (source !== undefined) tie(0, 1 / PICKUP, source); const link = (x[2] - x[0]) / FUZZ_RF; y[0] += link; y[2] -= link; A[0][0] += 1 / FUZZ_RF; A[2][2] += 1 / FUZZ_RF; A[0][2] -= 1 / FUZZ_RF; A[2][0] -= 1 / FUZZ_RF;
            for (const [E, B, C] of [[-1, 0, 1], [2, 1, 3]]) {
                const ve = E < 0 ? BATTERY : x[E], [f, gf] = curve(ve - x[B], nf), [r, gr] = curve(x[C] - x[B], nr), out = (i, now, byF, byR) => { if (i < 0) return; y[i] += now; if (E >= 0) A[i][E] -= byF; A[i][C] -= byR; A[i][B] += byF + byR; };
                out(C, f - r - r / br, gf, -gr - gr / br); out(B, f / bf + r / br, gf / bf, gr / br); out(E, r - f - f / bf, -gf - gf / bf, gr);
            }
            /* Gauss, with the source as a second right side. */
            const rows = A.map((a, i) => [...a, y[i], i ? 0 : 1 / PICKUP]);
            for (let i = 0; i < 4; i++) { let p = i; for (let k = i + 1; k < 4; k++) if (Math.abs(rows[k][i]) > Math.abs(rows[p][i])) p = k; [rows[i], rows[p]] = [rows[p], rows[i]]; for (let k = 0; k < 4; k++) if (k !== i) { const m = rows[k][i] / rows[i][i]; for (let j = i; j < 6; j++) rows[k][j] -= m * rows[i][j]; } }
            const step = rows.map((r, i) => r[4] / r[i]), far = Math.max(Math.abs(step[0]), Math.abs(step[1]), Math.abs(step[2])), part = Math.min(1, 0.05 / far); step.forEach((s, i) => { x[i] += part * s; }); if (part === 1 && Math.max(far, Math.abs(step[3])) < 1e-10 || turn > 300) return { x, slope: rows.map((r, i) => r[5] / r[i]) };
        }
    }
    /* The voltage at the collector of Q2 for v volts from the guitar. The capacitors keep the voltage that they have at rest. */
    const kept = {};
    function bent(kind, R2, RP, warm = 0) {
        const name = warm ? [kind, R2, RP, warm].join() : [kind, R2, RP].join(); if (kept[name]) return kept[name]; const rest = nodes(kind, R2, RP, [8.87, 8.5, 8.7, 2], undefined, undefined, warm).x, wiper = rest[2] + (BATTERY - rest[2]) * RP / POT, FINE = 5e-4, points = [];
        for (const way of [-1, 1]) { let x = rest; for (let k = way < 0 ? 1 : 0; k <= 142; k++) { const v = way * FINE * Math.sinh(k * 0.06), n = nodes(kind, R2, RP, x, rest[0] + v, wiper, warm); x = n.x; points.push([v, x[3], n.slope[3]]); } } points.sort((a, b) => a[0] - b[0]);
        /* Between two points a cubic line with the right slope at both ends. */
        const at = v => { const last = points.length - 1; if (v <= points[0][0]) return points[0][1]; if (v >= points[last][0]) return points[last][1]; let a = 0, b = last; while (b - a > 1) { const m = (a + b) >> 1; if (points[m][0] <= v) a = m; else b = m; } const [v0, y0, s0] = points[a], [v1, y1, s1] = points[b], h = v1 - v0, t = (v - v0) / h; return y0 + t * (h * s0 + t * (3 * (y1 - y0) - h * (2 * s0 + s1) + t * (2 * (y0 - y1) + h * (s0 + s1)))); };
        const all = Object.keys(kept); if (all.length > 40) delete kept[all[0]]; return kept[name] = { rest, at, gain: points.find(p => p[0] === 0)[2] };
    }
    /* What both transistors do together: the current of Q2 at rest, the amperes for each volt of the guitar with RP at 0 Ω, and the RP that halves the gain. */
    const whole = v => v < 1000 ? three(v) : Math.round(v), pairs = {}, pairOf = kind => pairs[kind] = pairs[kind] || (() => { const all = bent(kind, 1e3, 0), none = bent(kind, 1e3, POT), S = three(all.gain / 1e3); return { I2: three(all.rest[3] / 1e3), S, half: three(POT / (all.gain / none.gain - 1)) }; })();
    const fuzz = {
        name: 'two germanium transistors',
        picks: { pair: ['Q1 and Q2', [['OC44', 'OC44'], ['AC128', 'AC128']]] },
        parts(set) {
            /* Both knobs name what the OC44 gives, the gain at a bias of 1.6 V. */
            const warm = set.warm || 0, usual = pairOf('OC44'), full = usual.S * three(1.6 / usual.I2), { I2, S, half } = pairOf(set.pair), R2 = three(set.bias / usual.I2), RP = three(Math.round(10 * clampTo(usual.half * (full / set.gain - 1), POT)) / 10), line = bent(set.pair, R2, RP, warm), cur = warm ? three(line.rest[3] / R2) : I2;
            let V = three(I2 * R2); if (warm) V = three(cur * R2);
            return { kind: set.pair, warm, R2, RP, I2: cur, S, half, V, A: whole(warm ? line.gain : S * R2 / (1 + RP / half)), low: three(line.at(-0.3)), top: three(line.at(0.3)), line };
        },
        sound: p => ({ gain: p.A, bias: p.V, collector: v => p.line.at(v) - p.line.rest[3], pull: p.warm ? [p.kind, p.R2, p.RP, p.warm].join() : [p.kind, p.R2, p.RP].join() }),
        draw: p => ({
            title: 'The guitar goes through C1 to the base of Q1. The collector of Q1 leads to R1 and to the base of Q2. The collector of Q2 leads to R2 and to the output. The pot RP lies between the emitter of Q2 and the 9 V supply, and C2 leads from its arrow to ground. RF leads from the emitter of Q2 back to the base of Q1.', width: 350, height: 257,
            parts: [
                { key: 'port', x: 12, y: 100, mirror: true, color: INK }, { id: 'C1', key: 'capacitor', x: 55, y: 100, label: 'C1', value: '2.2 µF', color: INK }, { id: 'RF', key: 'resistor', x: 130, y: 28, label: 'RF', labelPos: 'none', color: INK },
                { id: 'V9', key: 'vcc', x: 140, y: 55, label: '9 V', labelPos: 'right', labelDy: 5, color: INK }, { id: 'Q1', key: 'pnp', x: 125, y: 100, rotate: 180, mirror: true, label: 'Q1', labelPos: 'none', color: INK }, { id: 'R1', key: 'resistor', x: 140, y: 170, rotate: 90, label: 'R1', value: '33 kΩ', labelPos: 'left', color: INK }, { key: 'ground', x: 140, y: 205, color: INK },
                { id: 'V10', key: 'vcc', x: 320, y: 46, label: '9 V', labelPos: 'none', color: INK }, { id: 'RP', key: 'potentiometer', x: 295, y: 66, rotate: 180, label: 'RP', labelPos: 'none', color: TONES[1] }, { id: 'C2', key: 'capacitor', x: 295, y: 116, rotate: 90, label: 'C2', value: '22 µF', color: INK }, { key: 'ground', x: 295, y: 151, color: INK },
                { id: 'Q2', key: 'pnp', x: 225, y: 135, rotate: 180, mirror: true, label: 'Q2', labelPos: 'none', color: INK }, { id: 'R2', key: 'resistor', x: 240, y: 207, rotate: 90, label: 'R2', value: unit(p.R2, 'Ω'), color: TONES[2] }, { key: 'ground', x: 240, y: 242, color: INK }, { key: 'port', x: 338, y: 175, color: INK }
            ],
            wires: [[[27, 100], [30, 100]], [[80, 100], [100, 100]], [[90, 100], [90, 28], [105, 28]], [[155, 28], [240, 28], [240, 100]], [[240, 66], [270, 66]], [[140, 135], [140, 145]], [[140, 135], [200, 135]], [[320, 56], [320, 66]], [[240, 170], [240, 182]], [[240, 175], [323, 175]]],
            dots: [[90, 100], [240, 66], [140, 135], [240, 175]],
            texts: [{ x: 106, y: 14, text: 'RF', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 124, y: 14, text: unit(FUZZ_RF, 'Ω'), size: 12, anchor: 'start' }, { x: 248, y: 52, text: 'RP', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 266, y: 52, text: unit(p.RP, 'Ω'), size: 12, anchor: 'start' }, { x: 320, y: 32, text: '9 V', size: 12, weight: 'bold', color: '#e6edf3' },
                { x: 154, y: 111, text: 'Q1', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 151, y: 125, text: p.kind, size: 12, anchor: 'start' }, { x: 254, y: 132, text: 'Q2', size: 12, weight: 'bold', anchor: 'start', color: '#e6edf3' }, { x: 251, y: 146, text: p.kind, size: 12, anchor: 'start' }, { x: 4, y: 124, text: 'guitar', size: 12, anchor: 'start' }, { x: 338, y: 159, text: 'out', size: 12 }]
        }),
        knobs: {
            gain: { tone: 1, part: 'RP', shows: p => unit(p.RP, 'Ω'), sum: p => p.warm ? `Gain A = ${p.A} (at ${p.warm > 0 ? '+' : '−'}${Math.abs(p.warm)} K)` : `Gain A = {${p.S}${NB}S · R2|1 + RP/${unit(p.half, 'Ω')}} = {${p.S}${NB}S · ${unit(p.R2, 'Ω')}|1 + ${unit(p.RP, 'Ω')}/${unit(p.half, 'Ω')}} = ${p.A}`, also: p => p.warm ? `At ${p.warm > 0 ? '+' : '−'}${Math.abs(p.warm)} K, temperature shifted Q2’s current and small-signal gain to ${p.A}. A larger A cuts the wave harder. The page keeps the loudness the same.` : `With RP at 0${NB}Ω, Q2 gives ${p.S}${NB}A more for each volt from the guitar, written ${p.S}${NB}S. At ${unit(p.half, 'Ω')}, A is half as large. A larger A cuts the wave harder. The page keeps the loudness the same.` },
            bias: { tone: 2, part: 'R2', shows: p => unit(p.R2, 'Ω'), sum: p => `V = I2 · R2 = ${unit(p.I2, 'A')} · ${unit(p.R2, 'Ω')} = ${unit(p.V, 'V')}`, also: p => {
                const up = three(p.top - p.V), down = three(p.V - p.low), even = down / up, loud = p.A * VOLTS > 5 * Math.max(up, down);
                return `While no string sounds, out rests at V. From there it can fall by ${unit(down, 'V')} and rise by ${unit(up, 'V')}. ${even < 0.8 || even > 1.25 ? (loud ? `A loud note hits both ends. As it fades, the ${even < 1 ? 'lower' : 'upper'} end cuts more, and that makes even harmonics.` : `The wave hits the ${even < 1 ? 'lower' : 'upper'} end first and gets lopsided. That makes even harmonics.`) : 'Both sides have about the same room, so the even harmonics get weak.'}`;
            } }
        },
        tells: {
            V9: 'The emitter of Q1 is at 9 V. Q1 conducts when its base is about 0.1 V lower.', V10: 'The same 9 V battery. The current of Q2 comes from here through the whole pot, 1 kΩ, wherever its arrow stands.', C1: 'C1 lets the guitar through and keeps the voltage at the base of Q1 away from it.',
            RF: 'RF carries the small base current leaving Q1 down to the emitter of Q2, so both transistors hold each other at their place. A larger RP lets this emitter move, and RF carries that back to Q1, against the guitar.', Q1: 'Q1 makes the guitar larger and turns it upside down. Its input resistance is low, so the 10 kΩ of the pickup take about half of a soft note or more.', R1: 'R1 turns the current of Q1 into a voltage. That voltage moves the base of Q2.',
            Q2: 'Q2 makes the wave larger again. When it is shut, only a small leakage current is left, and out is near 0 V. When it is wide open, out is almost at the voltage of its emitter. There the wave is cut off.', C2: 'C2 holds the arrow of the pot still. What lies between the arrow and Q2 can move, and that is RP.'
        },
        ask: { question: 'What do you hear with two AC128 in place of the OC44?', change: { pair: 'AC128' }, back: { pair: 'OC44' }, answer: p => `A more lopsided fuzz, and a weaker one on soft notes. An AC128 leaks more, so less current has to come through RF. That turns Q2 down: V is only ${unit(p.V, 'V')} now, and the gain A is ${p.A}. The knob Bias can bring V back up.` },
        leaves: 'Q1 and Q2 follow <a href="https://www.hsu-hh.de/ant/wp-content/uploads/sites/699/2017/10/Holmes-Holters-van-Walstijn-2017-Comparison-of-Germanium-Bipolar-Junction-Transistor-Models-for-Real-time-Circuit-Simulation2.pdf" target="_blank" rel="noopener noreferrer">one measured OC44 and one AC128</a>. Others differ. R1 and RF stand in <a href="https://gitec-forum-eng.de/wp-content/uploads/2019/02/poteg-10-08-05-5-fuzz-face.pdf" target="_blank" rel="noopener noreferrer">a circuit analysis</a>, the paper has 36 and 62 kΩ. ' +
            `Assumed: ${VOLTS} V from a loud note, as at the overdrive, and a pickup of 10 kΩ. ` + '<a href="https://sound-au.com/articles/guitar-voltage.htm" target="_blank" rel="noopener noreferrer">Two guitars</a> gave 0.05 to 0.8 V from one string, <a href="https://gitec-forum-eng.de/wp-content/uploads/2019/02/poteg-10-01-preamplifier.pdf" target="_blank" rel="noopener noreferrer">strong picking on a loud pickup</a> over 4 V. Simplified: C1 and C2 keep their voltage. In a pedal, loud notes shift the bias and low notes get less gain. Not drawn: the output capacitor, the volume knob and a filter at 5 kHz.'
    };

    // ---------- Chorus and delay ----------
    /* A chain of capacitors that passes samples on, one stage in each half period of the clock. So a sound needs N half periods to come through: t = N/(2 · f). The clock is an RC oscillator, f = 1/(2 · RT · CT).
       The slow wave of the chorus moves the voltage at which the clock turns around, by up to SWAY of it. So the half periods and the delay grow and shrink by the same share. */
    const CLOCK_C = 100e-12, SWAY = 0.25, SHARE = 10e3, CHIP = '<a href="https://experimentalistsanonymous.com/diy/Datasheets/MN3207.pdf" target="_blank" rel="noopener noreferrer">The chip MN3207</a>', four = v => Number(v.toPrecision(4));
    /* RT belongs to the time that the knob names for `usual` stages. */
    const timed = (seconds, usual, N) => { const RT = three(seconds / (usual * CLOCK_C)), f = four(1 / (2 * RT * CLOCK_C)); return { RT, f, N, t: three(N / (2 * f)) }; };
    const timeKnob = { tone: 1, part: 'RT', shows: p => unit(p.RT, 'Ω'), sum: p => `t = {N|2 · f} = {${p.N}|2 · ${unit(p.f, 'Hz', four)}} = ${unit(p.t, 's')}`,
        also: p => `f = {1|2 · RT · CT} = {1|2 · ${unit(p.RT, 'Ω')} · ${unit(CLOCK_C, 'F')}} = ${unit(p.f, 'Hz', four)}. That is the clock. Each half period moves every sample one stage on, and the sound comes out after the time t.` };
    const chainTells = {
        M1: 'M1 takes one sample in each clock period, and C1 keeps it. Only sounds below half of the clock f come through right. A filter in front of the chain takes away the rest. In a real chain, a slower clock makes the copy later and also darker.', C1: 'C1 holds the sample while M1 is shut. Then M2 passes it on.',
        M2: 'M2 and C2 are one stage. A plain switch would stop halfway, with half of the sample left in C1. M2 conducts until C1 is back at its starting voltage, and then the whole sample is in C2.', C2: 'The lower end of C2 is not at ground. The clock lifts it together with the gate of M2, and that makes room for the whole sample.',
        others: 'All other stages look like M2 and C2, and neighbors take turns. One such chip, the MN3207, has 1024 stages. More stages are several of them in a row, or a longer chip. There are chips with 4096 stages.', clock: 'The clock makes two square waves. M1 conducts in the first half of each period and M2 in the second half, never both at the same time.', CT: 'The current through RT fills CT and empties it again. At each turn the two square waves change places.'
    };
    /* The part that both drawings share. right is how far it stands to the right. The delay needs room for an adder in front of it. */
    const name12 = (x, y, text, anchor = 'start') => ({ x, y, text, size: 12, weight: 'bold', anchor, color: '#e6edf3' }), value12 = (x, y, text, anchor = 'start') => ({ x, y, text, size: 12, anchor });
    function chainDrawing(p, right, own) {
        const at = x => x + right, line = (...points) => points.map(([x, y]) => [at(x), y]);
        return { title: own.title, width: 350, height: own.height,
            parts: [
                { key: 'port', x: 12, y: 51, mirror: true, color: INK }, { id: 'M1', key: 'nmos', x: at(97), y: 66, rotate: 90, mirror: true, label: 'M1', labelPos: 'none', color: INK }, { id: 'C1', key: 'capacitor', x: at(138), y: 76, rotate: 90, label: 'C1', labelPos: 'none', color: INK }, { key: 'ground', x: at(138), y: 111, color: INK },
                { id: 'M2', key: 'nmos', x: at(179), y: 66, rotate: 90, mirror: true, label: 'M2', labelPos: 'none', color: INK }, { id: 'C2', key: 'capacitor', x: at(222), y: 76, rotate: 90, label: 'C2', labelPos: 'none', color: INK },
                { id: 'RT', key: 'resistor', x: at(106), y: 203, label: 'RT', labelPos: 'none', color: TONES[1] }, { id: 'CT', key: 'capacitor', x: at(172), y: 203, label: 'CT', labelPos: 'none', color: INK }, { key: 'port', x: 338, y: 16, color: INK }, ...own.parts
            ],
            blocks: [{ id: 'others', x: at(265), y: 51, w: 62, h: 34, label: [String(p.N - 1), 'more'], color: INK }, { id: 'clock', x: at(139), y: 145, w: 130, h: 28, label: 'clock', color: INK }, { id: 'sum', x: 306, y: 16, w: 26, h: 26, label: '+', color: INK }, ...own.blocks],
            wires: [[[31, 51], [31, 16], [293, 16]], line([132, 51], [144, 51]), line([214, 51], [234, 51]), line([97, 91], [97, 131]), line([179, 91], [179, 131]), line([222, 101], [179, 101]), line([77, 159], [77, 203], [81, 203]), line([131, 203], [135, 203], [135, 159]), line([147, 159], [147, 203]), line([197, 203], [197, 159]), [[319, 16], [323, 16]], ...own.wires],
            dots: [[31, 51], [at(138), 51], [at(222), 51], [at(179), 101], ...own.dots],
            texts: [value12(1, 76, 'guitar'), value12(338, 38, 'out', 'middle'), value12(at(93), 122, 'half 1', 'end'), value12(at(183), 122, 'half 2'), name12(at(97), 37, 'M1', 'middle'), name12(at(179), 37, 'M2', 'middle'), name12(at(143), 101, 'C1'), name12(at(228), 98, 'C2'), name12(at(106), 173, 'RT', 'middle'), value12(at(106), 187, unit(p.RT, 'Ω'), 'middle'), name12(at(172), 172, 'CT', 'middle'), value12(at(172), 185, unit(CLOCK_C, 'F'), 'middle'), ...own.texts]
        };
    }
    const chorus = {
        name: 'a chain of capacitors that passes the sound on',
        picks: { buckets: ['Stages', [['1024', '1024'], ['2048', '2048'], ['4096', '4096']]] },
        parts(set) {
            const p = timed(set.later / 1e3, 1024, Number(set.buckets)), RL = three(1 / (2 * set.wave * SLOW_C)), RP = Math.round(set.drift / 2 * 100) * 100, share = SWAY * RP / SHARE;
            return { ...p, RL, RP, share, rate: three(1 / (2 * RL * SLOW_C)), move: three(share * p.t), early: three(p.t * (1 - share)), late: three(p.t * (1 + share)) };
        },
        sound: p => ({ later: p.t * 1e3, wave: p.rate, drift: p.move * 1e3 }),
        draw: p => chainDrawing(p, -26, {
            title: 'A chain of capacitors. M1 takes samples of the guitar into C1, M2 passes them on into C2, and many more stages follow. A clock with RT and CT moves the samples on. The slow wave changes the clock through RP. An adder puts the guitar and the late copy together.', height: 257,
            parts: [
                { id: 'RP', key: 'potentiometer', x: 212, y: 145, rotate: 270, label: 'RP', labelPos: 'none', color: TONES[3] }, { key: 'ground', x: 212, y: 180, color: INK },
                { id: 'RL', key: 'resistor', x: 298, y: 184, label: 'RL', value: unit(p.RL, 'Ω'), color: TONES[2] }, { id: 'CL', key: 'capacitor', x: 298, y: 241, label: 'CL', value: unit(SLOW_C, 'F'), color: INK }
            ],
            blocks: [{ id: 'slow', x: 298, y: 120, w: 88, h: 32, label: 'slow wave', color: INK }],
            wires: [[[27, 51], [36, 51]], [[270, 51], [306, 51], [306, 29]], [[178, 145], [187, 145]], [[212, 120], [254, 120]], [[269, 136], [269, 184], [273, 184]], [[323, 184], [327, 184], [327, 136]], [[261, 136], [261, 241], [273, 241]], [[323, 241], [335, 241], [335, 136]]],
            dots: [], texts: [name12(222, 146, 'RP'), value12(222, 161, unit(p.RP, 'Ω'))]
        }),
        knobs: {
            later: timeKnob,
            wave: { tone: 2, part: 'RL', shows: p => unit(p.RL, 'Ω'), sum: p => `fL = {1|2 · RL · CL} = {1|2 · ${unit(p.RL, 'Ω')} · ${unit(SLOW_C, 'F')}} = ${unit(p.rate, 'Hz')}`, also: p => `While the slow wave slows the clock down, the copy goes a little flat. While it speeds the clock up, the copy goes sharp.` },
            drift: { tone: 3, part: 'RP', shows: p => unit(p.RP, 'Ω'), sum: p => `Δt = 25% · {RP|10${NB}kΩ} · t = 25% · {${unit(p.RP, 'Ω')}|10${NB}kΩ} · ${unit(p.t, 's')} = ${unit(p.move, 's')}`, also: p => p.RP ? `RP makes each half period up to ${three(100 * p.share)}% longer or shorter. The copy comes ${unit(p.early, 's')} to ${unit(p.late, 's')} late.${p.t * p.rate > 0.1 ? ' A real chain sways less. At full Depth, 160 ms and 5 Hz, it would sway by about 11 ms, not 40 ms.' : ''}` : 'RP passes nothing, so the clock runs evenly and the copy keeps its pitch.' }
        },
        tells: { ...chainTells, sum: 'The adder puts the guitar and its late copy together. Your ear hears two players who are never quite in tune.', slow: 'Two op-amps with RL and CL make a triangle, and this block rounds it into a sine.', CL: 'The current through RL fills CL and empties it again. That makes the slow wave.' },
        ask: { question: 'What do you hear with 4096 stages in place of 1024?', change: { buckets: '4096' }, back: { buckets: '1024' }, answer: p => `The copy has four times as many stages to pass, so it comes ${unit(p.t, 's')} late. You hear it more and more as a second note, and its pitch sways four times as far.` },
        leaves: `${CHIP} has 1024 stages and a clock of 10 to 200 kHz. All part values are chosen for this page. A real clock chip needs another RT for the same clock. Simplified: the delay follows the slow wave at once. That holds only while the delay is much shorter than one round of the slow wave. Not drawn: the filters around the chain, the supplies, the resistors that keep the guitar above 0 V, and a second transistor in each stage.`
    };
    const delay = {
        name: 'a long chain of capacitors with a way back',
        picks: { chain: ['Stages', [['2048', '2048'], ['4096', '4096'], ['8192', '8192']]] },
        parts(set) { const p = timed(set.time / 1e3, 8192, Number(set.chain)); return { ...p, all: three(8192 / (2 * p.f)), RR: Math.round(set.repeats * 100) * 100, RV: Math.round(set.echo * 100) * 100 }; },
        sound: p => ({ time: p.t * 1e3, repeats: p.RR / SHARE, echo: p.RV / SHARE }),
        draw: p => chainDrawing(p, 0, {
            title: 'A long chain of capacitors. Behind it, RV sends a part of the late sound to the adder at the output. RR sends another part back to an adder in front of the chain, so that each echo makes the next one.', height: 236,
            parts: [
                { id: 'RV', key: 'potentiometer', x: 281, y: 115, rotate: 90, label: 'RV', labelPos: 'none', color: TONES[3] }, { key: 'ground', x: 281, y: 150, color: INK }, { id: 'RR', key: 'potentiometer', x: 271, y: 185, rotate: 180, label: 'RR', labelPos: 'none', color: TONES[2] }, { key: 'ground', x: 296, y: 195, color: INK }
            ],
            blocks: [{ id: 'back', x: 48, y: 51, w: 22, h: 26, label: '+', color: INK }],
            wires: [[[27, 51], [37, 51]], [[59, 51], [62, 51]], [[281, 68], [281, 90]], [[281, 77], [246, 77], [246, 185]], [[306, 115], [306, 29]], [[271, 210], [271, 226], [48, 226], [48, 64]]],
            dots: [[281, 77]], texts: [name12(294, 133, 'RV'), value12(294, 148, unit(p.RV, 'Ω')), name12(254, 173, 'RR'), value12(272, 173, unit(p.RR, 'Ω'))]
        }),
        knobs: {
            time: timeKnob,
            repeats: { tone: 2, part: 'RR', shows: p => unit(p.RR, 'Ω'), sum: p => `{RR|10${NB}kΩ} = {${unit(p.RR, 'Ω')}|10${NB}kΩ} = ${three(100 * p.RR / SHARE)}%`, also: p => p.RR ? `This part of each echo goes back into the chain. So every echo is ${three(p.RR / SHARE)} times as strong as the one before. The knob stops at 8${NB}kΩ, and this chain does not amplify, so the echoes always fade.` : 'Nothing goes back into the chain, so there is only one echo.' },
            echo: { tone: 3, part: 'RV', shows: p => unit(p.RV, 'Ω'), sum: p => `{RV|10${NB}kΩ} = {${unit(p.RV, 'Ω')}|10${NB}kΩ} = ${three(100 * p.RV / SHARE)}%`, also: p => p.RV ? `This part of the late sound reaches the adder at the output. The first echo is ${p.RV < SHARE ? three(p.RV / SHARE) + ' times ' : ''}as strong as the guitar.` : 'The late sound does not reach the adder at the output, so only the guitar is left.' }
        },
        tells: { ...chainTells, sum: 'This adder puts the guitar and its echoes together.', back: 'This adder sends the guitar into the chain, together with the part of the last echo that RR sends back. So each echo makes the next one.' },
        ask: { question: 'What do you hear with 4096 stages in place of 8192?', change: { chain: '4096' }, back: { chain: '8192' }, answer: p => `The echoes come twice as fast, every ${unit(three(4096 / (2 * p.f)), 's')} in place of ${unit(p.all, 's')}. The clock is the same, but each sample has only half as many stages to pass.` },
        leaves: `${CHIP} has 1024 stages and a clock of 10 to 200 kHz, so 8192 stages are eight chips. All part values are chosen for this page, and a real clock chip needs another RT. Not drawn: the filters, an amplifier before the two pots, capacitors blocking the chip's steady voltage on the way back, supplies, the resistors that keep the guitar above 0 V, and a second transistor in each stage. One filter, at 3.5 kHz on the way back, darkens each echo.`
    };

    const CIRCUITS = { oscillator, filter, envelope, amplifier, lfo, wah, fuzz, overdrive, phaser, chorus, delay };
    const START = { synth: { oscillatorC: '1', filterC: '1', envelopeC: '1', loadR: '10', lfoC: '1' }, pedals: { wahC: '10', pair: 'OC44', diodes: 'silicon', sides: '1', stages: '4', buckets: '1024', chain: '8192' } };
    /* What the parts make of the settings. Only the circuits whose settings are there count. */
    const sound = (set, names = Object.keys(CIRCUITS)) => Object.assign({ volts: VOLTS }, ...names.filter(n => Object.keys(CIRCUITS[n].picks).every(k => set[k] in Object.fromEntries(CIRCUITS[n].picks[k][1]))).map(n => CIRCUITS[n].sound(CIRCUITS[n].parts(set))));

    // ---------- Sums ----------
    /* {a|b} is a fraction. plain() writes it in one line for a screen reader and for the test. */
    const plain = s => s.replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, a, b) => `${/[·+]/.test(a) ? `(${a})` : a}/${/[·+]/.test(b) ? `(${b})` : b}`);
    const typeset = s => s.replace(/\{([^|{}]*)\|([^{}]*)\}/g, '<span class="sd-frac"><span>$1</span><span>$2</span></span>').replace(/\b([RCVIfSKAQJM])([ADRSQFTWLPVG12345])\b/g, '$1<sub>$2</sub>').replace(/\bgm\b/g, 'g<sub>m</sub>');

    // ---------- The drawing ----------
    /* The place of each word in a drawing: [left, top, right, bottom]. The letters count a little wider than in the usual fonts of phones and computers. */
    const wide = ch => /[ .,]/.test(ch) ? 0.32 : /[MWm%Ωµ+−]/.test(ch) ? 0.95 : /[A-Z]/.test(ch) ? 0.72 : 0.62;
    const wordsOf = drawing => [...drawing.matchAll(/<text x="([\d.-]+)" y="([\d.-]+)" font-size="([\d.]+)" text-anchor="(\w+)"[^>]*>([^<]*)</g)].map(([, x, y, size, side, word]) => {
        const w = size * [...word].reduce((sum, ch) => sum + wide(ch), 0), l = x - { start: 0, middle: w / 2, end: w }[side]; return { l, r: l + w, t: y - 0.77 * size, b: Number(y) + (/[gjpqyµ,]/.test(word) ? 0.22 * size : 0) };
    });
    /* The frame of a chosen part: a rectangle with round corners around the part. Its line stops before each word and goes on behind it, so it never touches a letter. */
    const FREE = 2, ROUND = 6;
    function around(l, t, r, b, words) {
        const cut = (at, from, to, along) => words.reduce((free, w) => (along && at > w.t - FREE && at < w.b + FREE) || (!along && at > w.l - FREE && at < w.r + FREE) ? free.flatMap(([p, q]) => [[p, Math.min(q, (along ? w.l : w.t) - FREE)], [Math.max(p, (along ? w.r : w.b) + FREE), q]]).filter(([p, q]) => q - p > 1) : free, [[from, to]]), n = v => Math.round(v * 10) / 10;
        const corners = [[l, t + ROUND, 1, -1], [r - ROUND, t, 1, 1], [r, b - ROUND, -1, 1], [l + ROUND, b, -1, -1]].filter(([x, y, dx, dy]) => { const p = Math.min(x, x + dx * ROUND), q = Math.min(y, y + dy * ROUND); return words.every(w => p + ROUND < w.l - FREE || p > w.r + FREE || q + ROUND < w.t - FREE || q > w.b + FREE); });
        return [t, b].flatMap(y => cut(y, l + ROUND, r - ROUND, true).map(([p, q]) => `M${n(p)} ${n(y)}H${n(q)}`)).concat([l, r].flatMap(x => cut(x, t + ROUND, b - ROUND, false).map(([p, q]) => `M${n(x)} ${n(p)}V${n(q)}`)), corners.map(([x, y, dx, dy]) => `M${n(x)} ${n(y)}a${ROUND} ${ROUND} 0 0 1 ${dx * ROUND} ${dy * ROUND}`)).join('');
    }
    /* The drawing with letters of 12 pixels, a stronger line for the parts of the knobs, and a field on each part that can be tapped. The field is larger than the frame, because a finger is wide. */
    function svg(name, set, knob) {
        const M = root.ComponentModels, c = CIRCUITS[name], p = c.parts(set), spec = c.draw(p, set, knob), marks = Object.values(TONES);
        const drawing = M.diagram(spec).replace(/(<text x="2" y="4"[^>]*>)C(?=<\/text>)/g, '$1').replace(/font-size="(?:9\.5|10|11)"/g, 'font-size="12"').replace(new RegExp(`stroke="(${marks.join('|')})" stroke-width="[\\d.]+"`, 'g'), 'stroke="$1" stroke-width="2.6"'), words = wordsOf(drawing);
        const fields = [...spec.parts.filter(s => s.id).map(s => { const { xMin, xMax, yMin, yMax } = M.draw(s.key, s).keepout.bounds; return [s.id, xMin, xMax, yMin, yMax]; }), ...(spec.blocks || []).map(b => [b.id, b.x - b.w / 2, b.x + b.w / 2, b.y - b.h / 2, b.y + b.h / 2])].map(([id, a, b, d, e]) => {
            const w = Math.max(36, b - a + 8), h = Math.max(36, e - d + 8), own = Object.keys(c.knobs).find(k => c.knobs[k].part === id);
            return `<g role="button" tabindex="0" class="sd-part" data-part="${id}" aria-label="${own ? id + (c.of ? ', moved by the knobs' : ', set by a knob') : 'What does ' + ({ buffer: 'the buffer', amp: 'the amplifier', more: 'the rest', OTA: 'the amplifier', A: 'the op-amp', V: 'the 7.5 V supply', V5: 'the 5 V supply', V9: 'the 9 V supply', V10: 'the 9 V supply of Q2', V12: 'the 12 V supply', V13: 'the second 12 V supply', twin: 'the second voice', others: 'the row of other stages', sum: 'the adder', slow: 'the slow wave', clock: 'the clock', back: 'the first adder' }[id] || id) + ' do?'}"><rect x="${(a + b - w) / 2}" y="${(d + e - h) / 2}" width="${w}" height="${h}" rx="6"/><path d="${around(a - 3, d - 3, b + 3, e + 3, words)}"/></g>`;
        }).join('');
        return drawing.replace(/<\/svg>\s*$/, fields + '</svg>');
    }

    // ---------- The panel on the page ----------
    /* desk: { host, set, change(values), jump(knob), play(), label(knob) }. Returns { show(name), knob(name), paint() }.
       name is the open block, view the circuit that is drawn. The envelope has two, and a button leads from one to the other. */
    /* The line below the drawing: what it is, which part the knob turns or which one was tapped, and what kind of part that is. */
    const SORTS = { resistor: 'a resistor', capacitor: 'a capacitor', inductor: 'a coil', potentiometer: 'a resistor with a movable contact', diode: 'a diode', led: 'a light-emitting diode', opamp: 'an op-amp', comparator: 'a comparator', isource: 'a current source', vsource: 'a voltage source', vcc: 'a supply', switch_spst: 'a switch', nmos: 'a MOSFET', njfet: 'a JFET', pnp: 'a PNP transistor' };
    /* These have no name in the drawing that a reader could look for. */
    const SUPPLIES = ['V', 'V5', 'V9', 'V10', 'V12', 'V13'], UNNAMED = { A: 'This is an op-amp.', OTA: 'This is an amplifier that puts out a current.', buffer: '×1 is a buffer.', amp: 'This is an amplifier.', more: 'These are the other stages.', others: 'This is the rest of the chain.', twin: 'This is the second voice.', sum: 'This is an adder.', back: 'This is an adder.', slow: 'This is the slow wave.', clock: 'This is a clock.' };
    function caption(view, set, knob, label, told) {
        const c = CIRCUITS[view], id = told || c.knobs[knob].part, part = c.draw(c.parts(set), set, knob).parts.find(p => p.id === id), kind = part && SORTS[part.key];
        return c.name[0].toUpperCase() + c.name.slice(1) + '. ' + (!told ? label + (c.of ? ' moves the voltage of ' : ' sets ') + id + ', ' + kind + '.' : UNNAMED[id] || (SUPPLIES.includes(id) ? 'This is a supply.' : id + ' is ' + kind + '.')) + (told ? ' Tap any other part.' : ' Tap a part to see what it does.');
    }
    /* Every sentence that can stand above the drawing: each knob with all knobs at both ends and in the middle, as they are set now, and with each swap, and each part that says something. places(knob) gives these three values. */
    function readings(view, set, places) {
        const c = CIRCUITS[view], names = Object.keys(c.knobs).filter(k => places(k).length), found = new Map(); let sets = [{}]; for (const k of names) sets = sets.flatMap(s => places(k).map(v => ({ ...s, [k]: v })));
        for (const [key, [, list]] of Object.entries(c.picks)) sets = sets.flatMap(s => list.map(([v]) => ({ ...s, [key]: v })));
        for (const s of [{}, ...sets]) { const now = { ...set, ...s }, p = c.parts(now); for (const k of names) { const one = [c.knobs[k].sum(p, now), c.knobs[k].also(p, now)], key = one.join('|').replace(/[\d.]+/g, '0'), old = found.get(key); if (!old || one.join('').length > old.join('').length) found.set(key, one); } }
        return [...found.values(), ...Object.values(c.tells).map(t => ['', t])];
    }
    /* The end of an answer comes onto the screen after a tap. In the course the Router moves the page. The demo has no Router, and there the window moves by the same rule: never so far that the tapped place leaves the screen. */
    function bring(tapped, end) {
        if (typeof Router !== 'undefined') return Router.showAnswer(tapped, end);
        requestAnimationFrame(() => { const far = end.getBoundingClientRect().bottom + 8 - innerHeight; if (far > 8) scrollBy({ top: Math.max(0, Math.min(far, tapped.getBoundingClientRect().top - 8)), behavior: 'instant' }); });
    }
    /* The order in which the circuits are offered. An RC part that everybody knows comes first, the amplifier shows what gm does, and the filter uses it. The chorus is the delay with a slow wave, the phaser takes the slow wave over, and the two hardest formulas come last. */
    const PATH = ['envelope', 'amplifier', 'filter', 'oscillator', 'lfo', 'overdrive', 'delay', 'chorus', 'phaser', 'wah', 'fuzz'], blockOf = view => CIRCUITS[view].of || view, route = blocks => PATH.filter(v => blocks.includes(blockOf(v))), called = view => view === 'lfo' ? 'slow wave' : view;
    /* The circuits whose question was answered. They are known until the page is loaded again, and nothing is stored. A block gets one mark for each. */
    const tried = new Set(), marks = block => PATH.filter(v => tried.has(v) && blockOf(v) === block).map(v => `<svg viewBox="0 0 16 16" role="img" aria-label="${v === block ? 'question' : 'question of the ' + called(v)} tried"><circle cx="8" cy="8" r="7"/><path d="M4.6 8.4L7 10.8L11.4 5.6"/></svg>`).join('');
    const LISTEN = 2500;      // milliseconds that the old part plays before the question swaps it
    const beside = view => CIRCUITS[view].of || Object.keys(CIRCUITS).find(k => CIRCUITS[k].of === view);
    /* What stands around the drawing: the sentences, the swaps, the question and what the circuit leaves out. */
    const choice = (key, [label, list]) => `<div class="sd-swap"><span>${label}</span><div class="sd-pick" role="group" aria-label="${label}">${list.map(([v, text]) => `<button type="button" data-pick="${key}" data-value="${v}">${text}</button>`).join('')}</div></div>`;
    function frame(view) {
        const c = CIRCUITS[view], other = beside(view);
        return `<div class="sd-reading"><p class="sd-sum" role="math"></p><p class="sd-also" role="status"></p></div><div class="sd-sheet"><div class="sd-draw"></div><p class="sd-caption"></p></div><div class="sd-swaps">${Object.entries(c.picks).map(v => choice(...v)).join('')}${other ? `<button type="button" class="sd-switch sd-next" data-view="${other}">To the ${other}</button>` : ''}</div>` +
            `<div class="sd-ask"><p>${c.ask.question}</p><button type="button" class="sd-switch" data-try></button><div class="sd-path" hidden><span class="sd-count"></span><button type="button" class="sd-switch" data-next></button></div></div><details class="sd-leaves"><summary>What this circuit leaves out</summary><p>${c.leaves}</p></details>`;
    }
    function panel({ host, set, change, jump, play, label, playing, places, turned, views, lead }) {
        let name = '', view = '', knob = '', told = '', last = '', waits = 0, woke = false;      // woke: the question has switched the block on
        const $ = q => host.querySelector(q), quiet = () => { clearTimeout(waits); waits = 0; };
        const paintAll = () => { quiet(); woke = false; host.innerHTML = frame(view); last = ''; paint(); fit(); };
        const answered = () => Boolean(name) && Object.entries(CIRCUITS[view].ask.change).every(([key, v]) => set[key] === v), turn = to => { if (to === view) return; view = to; told = ''; paintAll(); turned(); };
        function note() { if (!answered()) return; tried.add(view); turned(); }
        /* The place of the sentences gets the height of the longest one, once when a circuit opens and once when the width changes. So the drawing stays where it is, also on the way from the envelope to the amplifier. */
        function fit() {
            if (!name || !host.clientWidth) return; const box = document.createElement('div'); box.className = 'sd-trial'; box.innerHTML = [view, beside(view)].filter(Boolean).flatMap(v => readings(v, set, places)).map(([sum, also]) => `<div>${sum ? `<p class="sd-sum">${typeset(sum)}</p>` : ''}<p class="sd-also">${typeset(also)}</p></div>`).join('');
            host.append(box); const most = Math.max(...[...box.children].map(e => e.getBoundingClientRect().height)); box.remove(); $('.sd-reading').style.minHeight = Math.ceil(most) + 'px';
        }
        function paint() {
            if (!name) return; const c = CIRCUITS[view], p = c.parts(set), k = c.knobs[knob], sum = told ? '' : k.sum(p, set), picture = svg(view, set, knob);
            if (picture !== last) { last = picture; const held = host.contains(document.activeElement) && document.activeElement.dataset.part; $('.sd-draw').innerHTML = picture; if (held) { const e = $(`[data-part="${held}"]`); if (e) e.focus({ preventScroll: true }); } }
            for (const e of host.querySelectorAll('[data-part]')) e.toggleAttribute('data-lit', told ? e.dataset.part === told : e.dataset.part === k.part);
            $('.sd-caption').innerHTML = typeset(caption(view, set, knob, label(knob), told));
            $('.sd-sum').innerHTML = typeset(sum); $('.sd-sum').setAttribute('aria-label', plain(sum)); $('.sd-sum').hidden = !sum; $('.sd-also').innerHTML = typeset(told ? c.tells[told] : k.also(p, set));
            for (const b of host.querySelectorAll('[data-pick]')) b.setAttribute('aria-pressed', String(set[b.dataset.pick] === b.dataset.value));
            const done = answered(); $('.sd-ask p').innerHTML = typeset(done ? c.ask.answer(p) : c.ask.question); $('[data-try]').textContent = waits ? 'Swap now' : done ? 'Undo' : 'Try it'; $('.sd-ask').toggleAttribute('data-done', done);
            const count = views.filter(v => tried.has(v)).length, next = tried.has(view) && views.find(v => !tried.has(v)), go = $('[data-next]'); $('.sd-path').hidden = !count || views.length < 2; $('.sd-count').textContent = `${count} of ${views.length} circuits tried`; go.hidden = !next; if (next) { go.dataset.next = next; go.textContent = 'Next: ' + called(next); }
        }
        /* The sentence about a tapped part stands above the drawing. If it has left the screen there, it comes back, and it stops below the row with Stop (scroll-margin in styles.css). */
        const lift = e => e.scrollIntoView({ block: 'nearest', behavior: 'instant' });
        function tap(id) { const c = CIRCUITS[view], own = Object.keys(c.knobs).filter(k => c.knobs[k].part === id); if (own.length) { told = ''; knob = own.includes(knob) ? knob : own[0]; paint(); jump(knob); } else { told = id; paint(); lift($('.sd-also')); } }
        host.addEventListener('click', e => {
            /* The course brings an open fold onto the screen by itself. The demo has nobody else to do it. */
            const fold = e.target.closest('summary'); if (fold) { if (typeof Router === 'undefined') requestAnimationFrame(() => { if (fold.parentNode.open) bring(fold, fold.parentNode); }); return; }
            const other = e.target.closest('[data-view]'), onward = e.target.closest('[data-next]'); if (other) { turn(other.dataset.view); $('[data-view]').focus({ preventScroll: true }); lift($('.sd-reading')); return; }
            /* The next question needs the sound as it was, so the old part comes back, and a block that only the question has switched on goes off again. */
            if (onward) { const to = onward.dataset.next; quiet(); change({ ...(answered() ? CIRCUITS[view].ask.back : {}), ...(woke ? { [name]: false } : {}) }); lead(to); return; }
            if (e.target.closest('[data-try]')) { const { change: to, back } = CIRCUITS[view].ask, done = answered(); told = ''; if (name in set && !set[name]) woke = true;
                const on = name in set ? { [name]: true } : {}, swap = () => { quiet(); change({ ...to, ...on }); note(); bring($('[data-try]'), $('.sd-ask')); };
                /* Without a sound the ear has nothing to compare with. So the old part plays first, and the new one comes after LISTEN. A second tap brings it at once. */
                if (done) { change(back); bring($('[data-try]'), $('.sd-ask')); } else if (waits || playing()) swap(); else { change(on); play(); if (playing()) { waits = setTimeout(() => { if (playing()) swap(); else { quiet(); paint(); } }, LISTEN); paint(); } else swap(); }
                return;
            }
            /* A finger is wide and the parts are close together, so the nearest part gets the tap. */
            const sheet = e.target.closest('.sd-draw'); if (!sheet) return; let best = null, least = 40;
            for (const g of sheet.querySelectorAll('[data-part]')) { const r = g.getBoundingClientRect(), d = Math.hypot(e.clientX - r.left - r.width / 2, e.clientY - r.top - r.height / 2); if (d < least) { least = d; best = g; } }
            if (best) tap(best.dataset.part);
        });
        host.addEventListener('keydown', e => { const g = e.target.closest('[data-part]'); if (g && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); tap(g.dataset.part); } });
        return {
            show(next, second) { if (next !== name) { name = next; view = second && CIRCUITS[second].of === next ? second : next; knob = Object.keys(CIRCUITS[view].knobs)[0]; told = ''; paintAll(); } else paint(); },
            knob(k) { if (name && CIRCUITS[view].knobs[k]) { knob = k; told = ''; } }, paint, fit, turn, note, calm() { quiet(); woke = false; }, view: () => view, close() { quiet(); name = view = ''; host.innerHTML = ''; }
        };
    }
    /* What a knob writes below itself while its circuit is open: the value of its part. */
    const shows = (name, k, set) => CIRCUITS[name].knobs[k].shows(CIRCUITS[name].parts(set)), toneOf = (name, k) => CIRCUITS[name].knobs[k].tone;

    const api = { CIRCUITS, START, TONES, sound, plain, typeset, svg, panel, frame, caption, bring, blockOf, route, marks, readings, shows, toneOf, unit };
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.SynthCircuits = api;
})(typeof window !== 'undefined' ? window : globalThis);

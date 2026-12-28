'use strict';
// Lessons 20-14 to 20-22: the map of the serial buses, UART, SPI, I2C, SWD, JTAG, CAN, I3C and SPMI.
// 1. The recordings are read back from the drawn lines, as a student does it, and have to give the answers of the page.
// 2. Every practice answer against a formula written here. A neighbor of a decoded number is refused.
// 3. The two outputs on one wire at every setting, against a resistor network.
// 4. The five jobs: each choice has a reason of its own, and only the right one says yes.
// 5. Presets named in the text exist, and every link leads to a lesson.
// Planted mistakes have to be refused.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const decode = require('./bus-decoders');

const ROOT = path.join(__dirname, '..'), HIGH = 0, LOW = 22, FIRST = 12, NEXT = 36, LEFT = 46, FINE = 4;
const lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-20/lesson-${n}.html`), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);

function open(html) {
    const { context, document } = createLessonContext(html), tasks = {};
    for (const [, id, body] of html.matchAll(/<select id="([^"]+)"[^>]*>([\s\S]*?)<\/select>/g)) document.getElementById(id).value = (/value="([^"]+)" selected/.exec(body) || /value="([^"]+)"/.exec(body) || [])[1] || '';
    context.keepTask = (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; };
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); };', context);     // the class is a name of the script, not of the window
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    const host = id => document.getElementById(id);
    return { tasks, host, change(id, value) { const el = host(id); el.value = value; el.dispatchEvent({ type: 'change', target: el }); } };
}

/* Levels of each wire, taken from the height of the horizontal lines, and the time of one sample from the numbers below. */
function recording(html, names) {
    const wires = Object.fromEntries(names.map(n => [n, []])), spans = [];
    let step = null;
    for (const [svg] of html.matchAll(/<svg[\s\S]*?<\/svg>/g)) {
        const lines = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*stroke-width="1\.8"/g)].map(m => m.slice(1, 5).map(Number)).filter(l => l[1] === l[3]);
        // A part may end before the right edge, but then all wires end together.
        const stop = Math.max(...lines.map(l => l[2]));
        names.forEach((name, i) => {
            const top = FIRST + i * NEXT;
            for (let k = 0; LEFT + (k + 0.5) / FINE < stop; k++) {
                const x = LEFT + (k + 0.5) / FINE, at = lines.filter(l => l[1] >= top && l[1] <= top + LOW && l[0] <= x && x <= l[2]);
                assert.equal(at.length, 1, `${name}: no single level at x = ${x}`);
                assert([top + HIGH, top + LOW].includes(at[0][1]), `${name}: a level between high and low`);
                wires[name].push(at[0][1] === top + HIGH ? 1 : 0);
            }
        });
        const marks = [...svg.matchAll(/<text x="([\d.]+)" y="[\d.]+" font-size="10\.5"[^>]*>([\d.]+)</g)].map(m => [Number(m[1]), Number(m[2])]);
        assert(marks.length > 1, 'the time axis has no numbers');
        const [a, b] = [marks[0], marks[marks.length - 1]], here = (b[1] - a[1]) / (b[0] - a[0]) / FINE;
        if (step !== null) near(here, step, 'time scale of the parts', 1e-3);
        step = here;
        spans.push([LEFT, stop].map(x => a[1] + (x - a[0]) * here * FINE));
    }
    return { wires, step, spans };
}
const pulse = wire => { let best = Infinity, last = null; for (let i = 1; i < wire.length; i++) if (wire[i] !== wire[i - 1]) { if (last !== null) best = Math.min(best, i - last); last = i; } return best; };
const signed = (hi, lo) => { const n = hi * 16 + (lo >> 4); return (n >= 2048 ? n - 4096 : n) / 16; };

/* Voltage of a wire between two outputs: conductances to 3.3 V and to ground. null when nothing is connected. */
function network(kind, a, b) {
    let up = kind === 'od' ? 1 / 4700 : 0, down = 0;
    for (const s of [a, b]) { if (s === '1') up += 1 / 22; if (s === '0') down += 1 / 22; }
    return up + down ? { volts: 3.3 * up / (up + down), mA: up && down ? 3300 / (1 / up + 1 / down) : 0 } : null;
}

const answers = {
    20: page => {
        const { wires, step } = recording(page.host('can-capture').innerHTML, ['bus']), bit = pulse(wires.bus), { frames } = decode.can(wires.bus, bit), f = frames[0];
        near(bit * step, 2, '20-20: the shortest pulse of the recording is not one bit at 500 kbit/s', 1e-3);
        assert.deepEqual([frames.length, f.good, f.acked, f.remote, f.long, f.length, f.data.length], [1, true, true, false, false, 1, 1], '20-20: the recording is not one clean frame');
        // Three nodes, one bit after the other: whoever sends a 1 while another one sends a 0 is out.
        let left = ['01011000100', '01011010001', '01011000001'], sent = 0;
        while (left.length > 1) { const low = left.some(b => b[sent] === '0'); left = left.filter(b => !low || b[sent] === '0'); sent++; }
        let counter = 0;
        for (let attempt = 0; attempt < 80; attempt++) counter = attempt % 4 ? Math.max(0, counter - 1) : counter + 8;
        return { 'study-20-20-p1': (44 + 4 * 8 + 3 + 3) * 1000 / 250, 'study-20-20-p2': sent, 'study-20-20-p3': counter, 'study-20-20-d1': f.id, 'study-20-20-d2': f.data[0] };
    },
    14: () => ({ 'study-20-14-p1': (1 + 2) * (8 + 1), 'study-20-14-p2': 1000 * 64 * (1 + 8 + 1) / 115200, 'study-20-14-p3': (44 + 8) / 0.5 }),
    15: page => {
        const { wires, step } = recording(page.host('uart-capture').innerHTML, ['TX']), bit = pulse(wires.TX), got = decode.uart(wires.TX, bit, 1, 'none');
        assert.deepEqual([got.bytes.length, got.errors.length], [1, 0], '20-15: the recording is not one clean frame');
        const rate = 1e6 / (bit * step), common = [1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200].sort((p, q) => Math.abs(Math.log(p / rate)) - Math.abs(Math.log(q / rate)))[0];
        return { 'study-20-15-p1': 1000 * 82 * 10 / 9600, 'study-20-15-p2': 9600 / (1 + 8 + 1 + 1), 'study-20-15-p3': 100 * (0.5 / 10), 'study-20-15-d1': got.bytes[0], 'study-20-15-d2': common };
    },
    16: page => {
        const { wires } = recording(page.host('spi-capture').innerHTML, ['CS', 'SCK', 'MOSI', 'MISO']);
        const out = decode.spi(wires, 0, false, 'MOSI'), back = decode.spi(wires, 0, false, 'MISO');
        assert.deepEqual([out.clocks, ...out.bytes], [24, 1, 0x80, 0], '20-16: not a request for channel 0');
        assert.equal(back.bytes[1] & 4, 0, '20-16: the bit in front of the result is not zero');
        const code = (back.bytes[1] & 3) * 256 + back.bytes[2];
        return { 'study-20-16-p1': (1 + 3 + 256) * 8 / 20, 'study-20-16-p2': Math.round(1024 * 1.2 / 5), 'study-20-16-p3': 3 * 8 / 2, 'study-20-16-d1': code, 'study-20-16-d2': code * 3.3 / 1024 };
    },
    17: page => {
        const { wires } = recording(page.host('i2c-capture').innerHTML, ['SCL', 'SDA']), { messages, stray } = decode.i2c(wires);
        assert.deepEqual([messages.length, stray.length, messages[0].stopped], [1, 0, true], '20-17: the recording is not one clean message');
        const [call, hi, lo] = messages[0].bytes;
        assert.deepEqual([messages[0].bytes.length, call & 1, ...messages[0].acks], [3, 1, true, true, false], '20-17: not a reading of two bytes');
        return { 'study-20-17-p1': (3 + 6) * 9 / 0.4, 'study-20-17-p2': signed(0xE7, 0), 'study-20-17-p3': 0xD0 >> 1, 'study-20-17-d1': call >> 1, 'study-20-17-d2': signed(hi, lo) };
    }
};
const DECODED = ['study-20-20-d1', 'study-20-20-d2', 'study-20-20-p2', 'study-20-15-d1', 'study-20-16-d1', 'study-20-17-d1', 'study-20-17-p3', 'study-20-14-p1'];
const RIGHT = ['UART', 'I2C', 'SPI', 'CAN', 'SWD'];
/* The number of clocks from one JTAG state to another, looked for with the rules of the decoder. */
function clocksBetween(from, to) { let could = [from], n = 0; while (!could.includes(to)) { could = [...new Set(could.flatMap(s => [decode.nextState(s, 0), decode.nextState(s, 1)]))]; n++; } return n; }
Object.assign(answers, {
    18: page => {
        const { wires } = recording(page.host('swd-capture').innerHTML, ['SWCLK', 'SWDIO']), { requests, errors } = decode.swd(wires);
        assert.deepEqual([requests.length, errors.length], [1, 0], '20-18: the recording is not one clean message');
        const [r] = requests;
        assert.deepEqual([r.port, r.read, r.ack, r.parityOk, r.start, r.clocks], ['DP', true, 'OK', true, 2, 46], '20-18: not a read with OK after two idle clocks');
        // The solution says that the bits 28, 29 and 30 are the only ones.
        assert.equal(r.data, 2 ** 28 + 2 ** 29 + 2 ** 30, '20-18: other data than the solution describes');
        const request = [1, 1, 1, 0xC >> 2 & 1, 0xC >> 3 & 1], parity = request.slice(1).reduce((a, b) => a + b) % 2;
        return { 'study-20-18-p1': (8 + 1) * (8 + 1 + 3 + 32 + 1 + 1), 'study-20-18-p2': decode.number([...request, parity, 0, 1]), 'study-20-18-p3': (52 + 16 + 52 + 2 + 8 + 1 + 3) / 2, 'study-20-18-d1': r.address, 'study-20-18-d2': Math.floor(Math.log2(r.data)) };
    },
    19: page => {
        const { wires } = recording(page.host('jtag-capture').innerHTML, ['TCK', 'TMS', 'TDI', 'TDO']), { scans, states } = decode.jtag(wires, 'idle');
        assert.deepEqual([scans.length, scans[0].register, states[states.length - 1]], [1, 'DR', 'idle'], '20-19: the recording is not one data scan');
        const bits = scans[0].out, id = decode.number(bits.slice(1));
        assert.deepEqual([bits[0], bits[1], id], [0, 1, 0x06413041], '20-19: not a bypass bit and the ID code of the manual');
        let waiting = 0; while ((0x2E8011DC >> waiting & 1) === 0) waiting++;
        assert.equal(0x4BA00477 * 2 ** waiting % 2 ** 32, 0x2E8011DC, '20-19: the word of the third question');
        // Bits 0 to 3 of a shift take the TAP from Shift-IR to Exit1-IR with the last one. The way back begins there.
        return { 'study-20-19-p1': clocksBetween('idle', 'IR shift') + 5 + 4 + clocksBetween('IR exit1', 'idle'), 'study-20-19-p2': clocksBetween('DR shift', 'IR shift'), 'study-20-19-p3': waiting, 'study-20-19-d1': bits.length, 'study-20-19-d2': Math.floor(id / 2 ** 12) % 2 ** 12 };
    }
});
/* Statements in the text that a change of the player could make wrong. */
const TEXTS = {
    18: html => {
        const rows = [...html.matchAll(/<tr><td>(\d), [^<]*<\/td><td>([01])<\/td>/g)].map(m => Number(m[2]));
        assert.equal(decode.number(rows), 0xA5, '20-18: the table does not show the request for the ID code');
        assert(html.includes('is 1, 0, 1, 1, 0, 0, 0, 1 on the wire. Read backwards, this is 1000 1101, or 0x8D') && decode.number([1, 0, 1, 1, 0, 0, 0, 1]) === 0x8D, '20-18: the example CTRL/STAT');
    },
    19: html => {
        const nameOf = s => s === 'reset' ? 'Test-Logic-Reset' : s === 'idle' ? 'Run-Test/Idle' : s[3].toUpperCase() + s.slice(4) + '-' + s.slice(0, 2), all = ['reset', 'idle', ...['DR', 'IR'].flatMap(c => ['select', 'capture', 'shift', 'exit1', 'pause', 'exit2', 'update'].map(r => c + ' ' + r))];
        const rows = [...html.split('<summary>Table of all 16 states</summary>')[1].split('</table>')[0].matchAll(/<tr><td>([^<]+)<\/td><td>([^<]+)<\/td><td>([^<]+)<\/td><\/tr>/g)].map(m => m.slice(1, 4));
        assert.deepEqual(rows, all.map(s => [nameOf(s), nameOf(decode.nextState(s, 0)), nameOf(decode.nextState(s, 1))]), '20-19: the table of states');
        const three = all.filter(s => { let at = s, n = 0; while (at !== 'reset') { at = decode.nextState(at, 1); n++; } return n === 3; }).map(nameOf);
        assert(html.includes('It takes exactly three clocks from ' + three[0] + ', ' + three[1] + ' and ' + three[2] + '.') && three.length === 3, '20-19: three clocks are enough from ' + three);
        assert.equal(0x4BA00477 * 2, 0x974008EE, '20-19: the number that is one bit late');
    }
};
DECODED.push('study-20-18-p1', 'study-20-18-p2', 'study-20-18-d1', 'study-20-18-d2', 'study-20-19-p1', 'study-20-19-p2', 'study-20-19-p3', 'study-20-19-d1', 'study-20-19-d2');

/* The titles over a recording give the time span of each part, such as "11 µs to 20 µs" or "Clocks 16 to 25". */
const titled = (html, spans, name) => {
    const said = [...html.matchAll(/>(?:Clocks )?(\d+)(?: µs)? to (\d+)(?: µs)?</g)].map(m => [Number(m[1]), Number(m[2])]);
    assert.equal(said.length, spans.length, name + ': the parts of the recording have no time span');
    said.forEach((s, i) => s.forEach((v, k) => assert(Math.abs(v - spans[i][k]) < 0.05, `${name}: the time span of part ${i + 1} is ${spans[i].map(t => t.toFixed(2)).join(' to ')}, and the title says ${s.join(' to ')}`)));
};
/* Odd parity over a string of binary digits. */
const oddBit = s => ([...s].filter(c => c === '1').length + 1) % 2, bin = (v, n) => v.toString(2).padStart(n, '0'), nbsp = s => s.replace(/(.{4})(?=.)/g, '$1&nbsp;');
Object.assign(answers, {
    21: page => {
        const { wires, step, spans } = recording(page.host('i3c-capture').innerHTML, ['SCL', 'SDA']), { parts, stray, stopped } = decode.i3c(wires);
        assert.deepEqual([parts.length, stray.length, stopped], [2, 0, true], '20-21: the recording is not one clean message');
        const [call, m] = parts;
        assert.deepEqual([call.address, call.read, call.acked, call.bytes.length, m.read, m.acked, m.ninth], [0x7E, false, true, 0, true, true, [1, 0]], '20-21: not a header and a reading of two bytes');
        // The text says 1 MHz: the nine rising edges of SCL in the first header are eight clocks apart.
        const up = wires.SCL.map((v, i) => i && v && !wires.SCL[i - 1] ? i : 0).filter(Boolean);
        near((up[8] - up[0]) / 8 * step, 1, '20-21: the clock of the recording', 5e-3);
        titled(page.host('i3c-capture').innerHTML, spans, '20-21');
        const clock = 1000 / 12.5, slow = 8 + 1 + 1, quick = 8 + 4 * (8 + 1);
        return { 'study-20-21-p1': 64 * (8 + 1) * clock / 1000, 'study-20-21-p2': parseInt(bin(0x2B, 7) + oddBit(bin(0x2B, 7)), 2), 'study-20-21-p3': (slow * (344 + 40) + quick * clock) / 1000, 'study-20-21-d1': m.address, 'study-20-21-d2': m.bytes[1] };
    },
    22: page => {
        const { wires, step, spans } = recording(page.host('spmi-capture').innerHTML, ['SCLK', 'SDATA']), { messages } = decode.spmi(wires);
        titled(page.host('spmi-capture').innerHTML, spans, '20-22');
        assert.equal(messages.length, 1, '20-22: the recording is not one message');
        const [m] = messages, clocks = n => (4 + 8 + 1) + (8 + 1) + n * (8 + 1) + 3;
        assert.deepEqual([m.kind, m.data.length, m.parity, m.answer, m.clocks], ['extended write', 1, [true, true, true], 1, clocks(1)], '20-22: not a clean write of one byte');
        assert.equal(m.register, 44, '20-22: the register number in the solution');
        // The numbers of the marks that the page names: the first bit and the data byte begin where SCLK rises for the 1st and the 23rd time.
        const up = wires.SCLK.map((v, i) => i && v && !wires.SCLK[i - 1] ? i * step : -1).filter(t => t >= 0), first = Number((/the first bit begins at mark (\d+)/.exec(lesson(22)) || [])[1]), data = Number((/so this is mark (\d+)/.exec(page.tasks['study-20-22-d2'].solution) || [])[1]);
        assert(Math.abs(first - up[0]) < 0.05 && Math.abs(data - up[13 + 9]) < 0.05, `20-22: the marks of the recording, ${first} and ${data} on the page, ${up[0].toFixed(2)} and ${up[22].toFixed(2)} in the drawing`);
        // Three tries and three times "no". The figure for a group is turned around, so a digit would be wrong for one of the two cases.
        const tries = [...page.host('spmi-faults').innerHTML.matchAll(/<svg[\s\S]*?<\/svg>/g)][0][0], words = [...tries.matchAll(/<text[^>]*>([^<]+)</g)].map(w => w[1]);
        assert.deepEqual([words.filter(w => /^try \d$/.test(w)), words.filter(w => w === 'no').length, words.filter(w => /^[01]$/.test(w)).length], [['try 1', 'try 2', 'try 3'], 3, 0], '20-22: the answers in the drawing of the repeated message');
        return { 'study-20-22-p1': clocks(4), 'study-20-22-p2': 0x40 + 0x0D, 'study-20-22-p3': 16 * clocks(1) - clocks(16), 'study-20-22-d1': m.target, 'study-20-22-d2': m.data[0] };
    }
});
Object.assign(TEXTS, {
    21: html => {
        const says = (words, why) => assert(html.includes(words), '20-21: ' + why);
        // The curve of the resistor and the drawing to scale.
        const reached = t => Math.round(100 * (1 - Math.exp(-t / (1000 * 50e-12 * 1e9))));
        says(reached(40) + '% after 40 ns', 'the resistor reaches ' + reached(40) + '% after 40 ns'); says('and after 80 ns ' + reached(80) + '%', 'the resistor after 80 ns');
        says(Math.round(100 * (1 - Math.exp(-344 / (10e3 * 50e-12 * 1e9)))) + '% at the first pulse', 'the fault with 10 kΩ');
        for (const [byte, name] of [[0x0F, 'The byte 0x0F has four ones'], [0xF2, 'The byte 0xF2 is ' + nbsp(bin(0xF2, 8)) + ' and has five ones']]) says(name + ', so its T bit is ' + oddBit(bin(byte, 8)) + '.', 'the parity of ' + byte);
        const [a, b] = [0x12, 0x15].map(v => bin(v, 8)), k = [...a].findIndex((c, i) => c !== b[i]);
        says('0x12 is ' + nbsp(a) + ' and 0x15 is ' + nbsp(b) + '.', 'the two numbers'); assert.equal(k, 5); assert.equal(7 - k, 2); assert(a < b);
        says('The first five bits are equal. At the sixth bit, which is bit 2, target A sends a 0 and target B sends a 1.', 'the bit that decides');
        const seven = bin(9, 7); says('For 0x09 the seven bits are ' + seven.slice(0, 3) + '&nbsp;' + seven.slice(3) + '. They contain two ones, so PAR is ' + oddBit(seven) + '.', 'the parity of the address');
        says('64 bits that describe it', 'the length of the description'); assert.equal(48 + 8 + 8, 64);
        says('the wire has reached ' + Math.round(100 * (1 - Math.exp(-1))) + '% of the supply voltage', 'the meaning of the time constant');
        // The three bytes of the first message, and the address that every target wins against.
        const hex = v => '0x' + v.toString(16).toUpperCase().padStart(2, '0');
        says(`<li>${hex(0x7E * 2)} is the first <strong>header</strong>`, 'the byte of the first header'); says(`<li>${hex(0x09 * 2)} is the second header`, 'the byte of the second header');
        says('The number 0x7E is ' + bin(0x7E, 7).slice(0, 3) + '&nbsp;' + bin(0x7E, 7).slice(3) + ', so every target address has an earlier 0', 'the bits of 0x7E');
        for (let v = 8; v < 0x7E; v++) assert(bin(v, 7) < bin(0x7E, 7), '20-21: 0x7E wins against ' + v);
        // Facts that a reviewer had to add: MIPI's questions and answers on I3C, AN5879 pp. 13, 18 and 34, TB3340 pp. 9 and 11.
        // MIPI, questions and answers on I3C: a target with a filter needs a slow header after each power-up, SETAASA is optional, and GETSTATUS reports a parity error.
        says('A sensor that has one turns it on again at power-up', 'the filter after a power loss'); says('but not every chip supports it. Two chips with the same fixed address would still collide.', 'the limits of SETAASA'); says('One bit of the answer reports an error in an earlier message, such as a wrong parity bit.', 'what GETSTATUS shows');
        says('This lesson covers SDR', 'the mode in which only the controller drives SCL'); says('The controller can also stop the target.', 'the end of a read by the controller'); says('The contest works only if all numbers differ.', 'two chips with equal numbers');
        says('The controller can also refuse with a NACK.', 'an interrupt that is refused'); says('The first header after power-up is sent slowly.', 'the first header');
        assert(!/disturb/i.test(html), '20-21: noise flips a bit, it does not disturb it');
    },
    22: html => {
        const says = (words, why) => assert(html.includes(words), '20-22: ' + why);
        // The table of the parts: every clock counts once, and the start has none.
        const table = html.slice(html.indexOf('<h3>The parts of the message</h3>')), rows = [...table.slice(0, table.indexOf('</table>')).matchAll(/<tr><td>[^<]+<\/td><td>(\d)(?: \+ (\d))?<\/td>/g)].map(m => Number(m[1]) + Number(m[2] || 0));
        assert.equal(rows.reduce((x, y) => x + y, 0), 34, '20-22: the table adds up to ' + rows);
        // The codes against the list of the Linux kernel, include/linux/spmi.h.
        const codes = [[0x00, 0x0F, 'Extended register write'], [0x10, 0x13, 'Reset, Sleep, Shutdown, Wakeup'], [0x20, 0x2F, 'Extended register read'], [0x30, 0x37, 'Extended register write long'], [0x38, 0x3F, 'Extended register read long'], [0x40, 0x5F, 'Register write'], [0x60, 0x7F, 'Register read'], [0x80, 0xFF, 'Register 0 write']];
        const hex = v => '0x' + v.toString(16).toUpperCase().padStart(2, '0'), list = [...html.matchAll(/<tr><td>(0x[^<]+)<\/td><td>([^<]+)<\/td>/g)].map(m => m.slice(1, 3));
        assert.deepEqual(list, codes.map(([a, b, name]) => [a === b ? hex(a) : hex(a) + ' to ' + hex(b), name]), '20-22: the table of the command codes');
        says('starts with 010 and has the register number in its last five bits', 'the register write'); assert.equal(bin(0x40, 8).slice(0, 3), '010'); assert.equal(bin(0x5F, 8).slice(0, 3), '010');
        says('1.8 × 400 / (400 + 4.7) = ' + (1.8 * 400 / 404.7).toFixed(2) + ' V', 'the divider');
        says('So 4 + 8 + 8 + 8 = 28 bits', 'the bits in the CRC');
        // x^8 + x^2 + x + 1 finds every pair of wrong bits in the 28 bits and the 8 bits of the CRC itself.
        const rest = [...Array(36).keys()].map(k => { let r = 1; for (let i = 0; i < k; i++) r = r & 0x80 ? r * 2 % 256 ^ 0x07 : r * 2; return r; });
        says('If two of these bits flip, the CRC no longer matches', 'the pairs of wrong bits'); assert.equal(new Set(rest).size, 36, '20-22: two wrong bits that the CRC misses');
        // The drawing of the message with two bytes: its parts have 43 clocks, and the filled ones 28 bits.
        const parts = Function('return ' + /parts = (\[\[4, 1[\s\S]*?\]\]);/.exec(html)[1])();
        assert.deepEqual([parts.reduce((s, p) => s + p[0], 0), parts.reduce((s, p) => s + (p[1] === 1 ? p[0] : 0), 0), parts.filter(p => p[1] === 2).length], [43, 28, 4], '20-22: the drawing of the check byte');
        // The answer of a group is turned around (patents US 11,360,916 B2 and US 12,164,460 B2), and it came with SPMI 2.0 (MIPI's overview, slides 4 and 5).
        says('After a message to a group of chips, a 1 means that at least one of them has found an error.', 'the rule for groups'); says('Here the answer bit works the other way around.', 'the answer to the message of the TPS6594-Q1');
        says('The answer bit came with version 2.0 of SPMI, and only some commands have it.', 'chips without an answer bit'); says('A chip that follows SPMI 1.0 never answers', 'a chip of version 1.0');
        // MIPI's overview, slides 4 and 5, and Tektronix 48W-61436-0, p. 3.
        says('The clock of the slow one runs at 32 kHz to 15 MHz, and the fast one goes up to 26 MHz. A 1 is 1.2 V or 1.8 V, and a wire may have up to 50 pF. Up to four controllers can share one bus.', 'speeds, levels, load and controllers');
        // Only zeros are an even number of ones, so a read without an answer fails the test of the odd parity.
        says('All bits of the data frame are 0, and so is the parity bit.', 'a read from a missing chip'); assert.notEqual(oddBit('00000000'), 0);
        says('Some controllers keep driving a wire low between two messages.', 'the clock of an idle bus');
        assert(!/disturb/i.test(html), '20-22: noise flips a bit, it does not disturb it');
    }
});
DECODED.push('study-20-21-p2', 'study-20-21-d1', 'study-20-21-d2', 'study-20-22-p1', 'study-20-22-p2', 'study-20-22-p3', 'study-20-22-d1', 'study-20-22-d2');
/* Every drawing of the two lessons, without a label that touches another one. */
const DRAWN = { 21: ['i3c-slow', 'i3c-modes', 'i3c-interrupt', 'i3c-faults', 'i3c-capture'], 22: ['spmi-commands', 'spmi-crc', 'spmi-faults', 'spmi-capture'] };

function check(n, html = lesson(n)) {
    const page = open(html), wanted = answers[n](page), count = { answers: 0, settings: 0, reasons: 0, links: 0, buttons: 0 };
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(wanted).sort(), `20-${n}: questions and checks do not match`);
    for (const [id, value] of Object.entries(wanted)) {
        const o = page.tasks[id];
        near(o.expected, value, id, 5e-4);
        assert(html.includes(`id="${id}"`), id + ' has no place on the page');
        if (DECODED.includes(id)) assert(o.tolerance * value < 1, id + ' accepts the number next to the right one');
        count.answers++;
    }
    for (const [, m, l] of html.matchAll(/href="#module-(\d+)\/lesson-(\d+)"/g)) { assert(fs.existsSync(path.join(ROOT, `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`)), `20-${n}: no lesson ${m}-${l}`); count.links++; }
    for (const [, name] of html.matchAll(/(?:preset|press|Choose|button|settings of) "([^"]+)"/g)) assert(html.split(`'${name}'`).length > 1, `20-${n}: no preset "${name}"`);
    // A button in the text moves a player of the same page to one of its presets, or opens its settings.
    for (const [tag] of html.matchAll(/<button\b[^>]*data-player=[^>]*>/g)) {
        const id = /data-player="([^"]+)"/.exec(tag)[1], preset = (/data-preset="([^"]+)"/.exec(tag) || [])[1], mount = html.split(`BusPlayer.mount('${id}', `)[1];
        assert(mount, `20-${n}: a button for a player that does not exist: ${id}`);
        const spec = mount.slice(0, mount.indexOf(');'));
        if (preset) assert(spec.includes(`'${preset}'`), `20-${n}: no preset "${preset}" in ${id}`); else assert(/ data-settings/.test(tag) && /controls: \['/.test(spec), `20-${n}: a button that does nothing`);
        // A button with a step leads to the bit that the text speaks of: one that noise has flipped, or a T bit.
        const begin = (/data-step="(\d+)"/.exec(tag) || [])[1];
        if (begin) {
            const { BusPlayer } = require('../assets/bus-player.js'), kind = id.replace('-player', ''), at = BusPlayer.build(kind, Object.assign({}, BusPlayer.DEFAULTS[kind], BusPlayer.PRESETS[kind][preset])).steps[begin - 1];
            assert(at && (/flipped/.test(preset) ? at.flipped : at.kind === 'more'), `20-${n}: "${preset}" does not begin at the right bit`);
        }
        count.buttons++;
    }
    if (TEXTS[n]) TEXTS[n](html);
    for (const id of DRAWN[n] || []) {
        const { faults } = require('./test-grid-figures'), svgs = [...page.host(id).innerHTML.matchAll(/<svg[\s\S]*?<\/svg>/g)];
        assert(svgs.length || id === 'i3c-interrupt', '20-' + n + ': nothing drawn in ' + id);
        for (const [svg] of svgs) assert.deepEqual(faults(svg), [], '20-' + n + ': a label in ' + id);
    }
    if (n === 20) {
        const picture = id => page.host(id).innerHTML, digits = svg => [...svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)"[^>]*>([01])</g)].map(m => [Number(m[2]), Number(m[1]), m[3]]);
        const rows = svg => { const by = {}; digits(svg).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([y, , d]) => { by[y] = (by[y] || '') + d; }); return Object.values(by); };
        const { faults } = require('./test-grid-figures');
        for (const id of ['can-cases', 'can-stuffing', 'can-contest', 'can-wait', 'can-faults', 'can-bench', 'can-capture']) for (const [svg] of picture(id).matchAll(/<svg[\s\S]*?<\/svg>/g)) assert.deepEqual(faults(svg), [], '20-20: a label in ' + id);
        const stuffed = s => { let out = '', run = 0; for (const c of s) { run = out && out[out.length - 1] === c ? run + 1 : 1; out += c; if (run === 5) { out += c === '1' ? '0' : '1'; run = 1; } } return out; };
        const four = rows(picture('can-cases'));
        assert.deepEqual(four, ['0011', '0101', [...'0011'].map((v, i) => v === '1' && '0101'[i] === '1' ? '1' : '0').join('')], '20-20: the bus in the picture of the four cases');
        const [before, after] = rows(picture('can-stuffing'));
        assert.equal(after, stuffed(before), '20-20: the stuffing in the picture');
        const contest = rows(picture('can-contest')).slice(-3), binary = v => v.toString(2).padStart(11, '0');
        assert.deepEqual(contest, [binary(0x123), binary(0x127).slice(0, 9), binary(0x123)], '20-20: the identifiers in the picture of the contest');
        const slow = rows(picture('can-faults'));
        assert.equal(slow[1], [...slow[0]].map(v => v + v).join(''), '20-20: a node with twice the bit rate reads every bit twice');
        assert(/000000/.test(slow[1]) && !/00000/.test(slow[0]), '20-20: the picture has to show six equal readings of a legal row');
        // A limit for the stuff bits: five equal bits first, then four of the other level each time. No real frame reaches it, 22 is the most.
        const extra = Math.floor((34 + 64 - 1) / 4), full = '0' + (0x078).toString(2).padStart(11, '0') + '000' + '1000' + [0x01, 0xE1, 0xE1, 0xE1, 0xE1, 0xE1, 0xE0, 0x0F].map(v => v.toString(2).padStart(8, '0')).join('') + (0x041E).toString(2).padStart(15, '0');
        assert.equal(stuffed(full).length - full.length, 22, '20-20: the frame with the most stuff bits'); assert(extra >= 22);
        assert(html.includes('44 + 64 = 108 bits') && html.includes(`never more than ${extra} stuff bits`) && html.includes(`at most 108 + ${extra} + 3 = ${108 + extra + 3} bit times`) && html.includes(`${108 + extra + 3} × 2 = ${2 * (108 + extra + 3)} µs`), '20-20: the longest wait');
        // The CRC in the text, by the steps that the text gives.
        let r = 0;
        for (const c of '0' + binary(0x123) + '000' + '0001' + '10100101') { const differ = (r >> 14) !== Number(c); r = r * 2 % 32768; if (differ) r ^= 0x4599; }
        assert(html.includes(`it is 0x${r.toString(16).toUpperCase().padStart(4, '0')}.`), '20-20: the CRC of the first frame');
        const bits = [...html.matchAll(/<tr><td>[^<]+<\/td><td>(\d+)<\/td>/g)].reduce((a, m) => a + Number(m[1]), 0);
        assert(html.includes(`these parts add up to ${bits} bits`), '20-20: the table adds up to ' + bits);
        count.settings += 6;
    }
    if (n !== 14) return count;

    // Two outputs on one wire.
    const said = page.host('drive-result');
    for (const kind of ['pp', 'od']) for (const a of ['1', '0', 'z']) for (const b of ['1', '0', 'z']) {
        if (kind === 'od' && (a === '1' || b === '1')) continue;
        page.host('drive-a').value = a; page.host('drive-b').value = b;
        page.change('drive-kind', kind);
        const net = network(kind, a, b), text = said.textContent, at = `${kind} ${a} ${b}: "${text}"`, svg = page.host('drive-picture').innerHTML;
        if (!net) assert(/nothing sets the level/.test(text), at);
        else if (net.volts > 0.33 && net.volts < 2.97) { assert(/fight/.test(text), at); near(Number(/([\d.]+) V/.exec(text)[1]), net.volts, at); near(Number(/([\d.]+) mA/.exec(text)[1]), net.mA, at, 0.01); }
        else {
            assert(new RegExp(`The wire is ${net.volts > 1.65 ? 'high' : 'low'}`).test(text) && !/fight/.test(text), at);
            if (net.mA) near(Number(/([\d.]+) mA/.exec(text)[1]), net.mA, at, 0.01);
        }
        const words = s => ({ 1: 'drives high', 0: 'pulls low', z: 'lets go' })[s];
        assert(svg.includes(`Chip A ${words(a)}, chip B ${words(b)}`), at + ' has another picture');
        assert.equal((svg.match(/>22\sΩ</g) || []).length, [a, b].filter(s => s !== 'z').length, at + ': a closed switch without its resistance');
        count.settings++;
    }
    // Five jobs.
    const list = page.host('bus-cases').innerHTML, seen = new Set();
    assert.equal((list.match(/<select/g) || []).length, RIGHT.length, 'number of jobs');
    RIGHT.forEach((right, i) => { for (const bus of ['UART', 'SPI', 'I2C', 'SWD', 'CAN']) {
        page.change('bus-pick-' + i, bus);
        const why = page.host('bus-why-' + i).textContent;
        assert(why.length > 40 && !seen.has(why), `job ${i + 1}, ${bus}: no reason of its own`);
        assert.equal(/^Yes\./.test(why), bus === right, `job ${i + 1}, ${bus}: wrong verdict`);
        seen.add(why); count.reasons++;
    } });
    // The unknown recording must be I2C and must not name its wires.
    const unknown = page.host('bus-unknown').innerHTML;
    assert(!/>(SCL|SDA)</.test(unknown), 'the unknown recording names its wires');
    const { messages } = decode.i2c(Object.fromEntries(Object.entries(recording(unknown, ['SCL', 'SDA']).wires)));
    assert(messages.length === 1 && messages[0].bytes.length === 3, 'the unknown recording is not one I2C message');
    return count;
}

const total = { answers: 0, settings: 0, reasons: 0, links: 0, buttons: 0 };
for (const n of [14, 15, 16, 17, 18, 19, 20, 21, 22]) for (const [k, v] of Object.entries(check(n))) total[k] += v;

let refused = 0;
const broken = (n, from, to, why) => { const html = lesson(n); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, html.replace(from, () => to)), why, 'accepted: ' + to); refused++; };
broken(14, 'mA: 1000 * VDD / (2 * RON)', 'mA: 1000 * VDD / RON', /fight/);
broken(14, "od0z: () => openDrain('0', 'z')", "od0z: () => openDrain('z', '0')", /another picture/);
broken(14, "right: 'I2C', why: {\n            UART: 'A UART wire joins", "right: 'I2C', why: {\n            UART: 'Yes. A UART wire joins", /wrong verdict/);
broken(14, "names: { SCL: 'wire 1', SDA: 'wire 2' }", 'names: {}', /names its wires/);
broken(15, "{ byte: 0x6D }, { tick", "{ byte: 0x6E }, { tick", /study-20-15-d1/);
broken(15, 'tick: 1000000 / 9600 / 100', 'tick: 1000000 / 19200 / 100', /study-20-15-d2/);
broken(16, "'zzzzz001', 0x2C]", "'zzzzz010', 0x2C]", /study-20-16-d1/);
broken(16, 'expected: 246, tolerance', 'expected: 251, tolerance', /study-20-16-p2/);
broken(17, 'bytes: [0x1C, 0x80]', 'bytes: [0x1C, 0x90]', /study-20-17-d2/);
broken(17, 'expected: 73, tolerance: 0.005', 'expected: 73, tolerance: 0.02', /accepts the number next/);
broken(17, 'data-preset="A slow target"', 'data-preset="A lazy target"', /no preset/);
broken(15, 'data-player="uart-player" data-settings', 'data-player="uart-players" data-settings', /does not exist/);
broken(14, "b === '1' ? { key: 'resistor', x: 230, y: 67, rotate: 90, label: '22 Ω', labelPos: 'right' }", "b === '1' ? { key: 'resistor', x: 230, y: 67, rotate: 90 }", /without its resistance/);
broken(18, 'value: 0x70000000 }', 'value: 0x50000000 }', /other data than the solution/);
broken(18, "register: 'CTRL/STAT', value", "register: 'RDBUFF', value", /study-20-18-d1/);
broken(18, 'expected: 414, tolerance: 0.002', 'expected: 368, tolerance: 0.002', /study-20-18-p1/);
broken(18, 'expected: 159, tolerance: 0.002', 'expected: 159, tolerance: 0.02', /accepts the number next/);
broken(18, '<tr><td>6, parity</td><td>1</td>', '<tr><td>6, parity</td><td>0</td>', /the table does not show/);
broken(19, 'id: 0x06413041 }', 'id: 0x06419041 }', /not a bypass bit and the ID code/);
broken(19, "kind: 'bypassed'", "kind: 'instruction'", /not one data scan/);
broken(19, 'expected: 6, tolerance: 0.05', 'expected: 7, tolerance: 0.05', /study-20-19-p2/);
broken(19, '<tr><td>Exit2-DR</td><td>Shift-DR</td>', '<tr><td>Exit2-DR</td><td>Pause-DR</td>', /the table of states/);
broken(19, 'data-preset="Walk to a state"', 'data-preset="Walk around"', /no preset/);

broken(20, '{ id: 0x17D, byte: 0x57 }', '{ id: 0x17D, byte: 0x56 }', /study-20-20-d2/);
broken(20, 'expected: 328, tolerance', 'expected: 316, tolerance', /study-20-20-p1/);
broken(20, 'expected: 381, tolerance: 0.002', 'expected: 381, tolerance: 0.02', /accepts the number next/);
broken(20, 'data-preset="Many stuff bits"', 'data-preset="Many extra bits"', /no preset/);
broken(20, 'a.map((v, i) => v && b[i])', 'a.map((v, i) => v || b[i])', /four cases/);
broken(20, 'sent = [0, 0, 0, 0, 0, 1, 0, 1]', 'sent = [0, 0, 0, 0, 0, 0, 1, 1]', /stuffing in the picture/);
broken(20, "r === 1 && i > 8 ? '' : v", "r === 2 && i > 8 ? '' : v", /picture of the contest/);
broken(20, 'it is 0x040C.', 'it is 0x040D.', /CRC of the first frame/);
broken(20, 'never more than 24 stuff bits', 'never more than 19 stuff bits', /longest wait/);
broken(21, 'address: 0x2D, bytes', 'address: 0x2C, bytes', /study-20-21-d1/);
broken(21, 'bytes: [0x1C, 0x96]', 'bytes: [0x1C, 0x97]', /study-20-21-d2/);
broken(21, 'tick: 0.25, unit', 'tick: 0.5, unit', /the clock of the recording/);
broken(21, 'expected: 7.36, tolerance', 'expected: 7.06, tolerance', /study-20-21-p3/);
broken(21, 'expected: 87, tolerance', 'expected: 86, tolerance', /study-20-21-p2/);
broken(21, 'expected: 150, tolerance: 0.002', 'expected: 150, tolerance: 0.02', /accepts the number next/);
broken(21, 'five ones, so its T bit is 0.', 'five ones, so its T bit is 1.', /the parity of 242/);
broken(21, 'At the sixth bit, which is bit 2,', 'At the fifth bit, which is bit 3,', /the bit that decides/);
broken(21, "'55% after 40 ns'", "'63% after 40 ns'", /the resistor reaches/);
broken(21, 'data-preset="A target without its address"', 'data-preset="A lost target"', /no preset/);
broken(21, 'two ones, so PAR is 1.', 'two ones, so PAR is 0.', /the parity of the address/);
broken(21, "'11 µs to 20 µs'", "'11 µs to 19 µs'", /time span of part 2/);
broken(21, '<li>0xFC is the first', '<li>0x7E is the first', /byte of the first header/);
broken(21, 'The number 0x7E is 111&nbsp;1110', 'The number 0x7E is 111&nbsp;1101', /the bits of 0x7E/);
broken(21, 'has reached 63% of', 'has reached 50% of', /the time constant/);
broken(21, '<p>The contest works only if all numbers differ.', '<p>The contest always has a winner.', /two chips with equal numbers/);
broken(22, 'sid: 0xA, own: 0xA, place', 'sid: 0xA, own: 0x3, place', /not a clean write/);
broken(22, 'data: 0xB6 }', 'data: 0xB7 }', /study-20-22-d2/);
broken(22, 'place: 0x2C', 'place: 0x2D', /the register number in the solution/);
broken(22, 'expected: 61, tolerance', 'expected: 57, tolerance', /study-20-22-p1/);
broken(22, 'expected: 77, tolerance: 0.005', 'expected: 77, tolerance: 0.02', /accepts the number next/);
broken(22, 'expected: 375, tolerance', 'expected: 384, tolerance', /study-20-22-p3/);
broken(22, '<tr><td>0x30 to 0x37</td>', '<tr><td>0x30 to 0x3F</td>', /the command codes/);
broken(22, '<tr><td>Command</td><td>8</td>', '<tr><td>Command</td><td>9</td>', /the table adds up/);
broken(22, "[1, 2], [3, 0, '']]", "[1, 1], [3, 0, '']]", /the drawing of the check byte/);
broken(22, '(400 + 4.7) = 1.78 V', '(400 + 4.7) = 1.87 V', /the divider/);
broken(22, 'data-preset="Two bytes at once"', 'data-preset="Two bytes"', /no preset/);
broken(22, "'Clocks 16 to 25'", "'Clocks 17 to 25'", /time span of part 2/);
broken(22, 'so this is mark 25', 'so this is mark 22', /the marks of the recording/);
broken(22, 'A.text(x + 54, 47, \'no\'', 'A.text(x + 54, 47, \'0\'', /drawing of the repeated message/);
broken(22, 'of chips, a 1 means that', 'of chips, a 0 means that', /the rule for groups/);
broken(21, 'data-preset="A flipped bit" data-step="25"', 'data-preset="A flipped bit" data-step="24"', /begin at the right bit/);
broken(21, 'data-step="29"', 'data-step="28"', /begin at the right bit/);
broken(22, 'data-step="30"', 'data-step="31"', /begin at the right bit/);
broken(22, 'goes up to 26 MHz', 'goes up to 25 MHz', /speeds, levels/);
broken(22, '<p>The first four bits are the target address.', '<p>Look for disturbed bits. The first four bits are the target address.', /noise flips a bit/);
console.log(`PASS - lessons 20-14 to 20-22: ${total.answers} answers worked out again, nine recordings read from their drawings, ${total.settings} settings of two outputs, ${total.reasons} reasons, ${total.links} links, ${total.buttons} buttons that move a player. ${refused} planted mistakes refused.`);

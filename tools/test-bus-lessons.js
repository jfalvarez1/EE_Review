'use strict';
// Lessons 20-14 to 20-20: the map of the serial buses, UART, SPI, I2C, SWD, JTAG and CAN.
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
    const wires = Object.fromEntries(names.map(n => [n, []]));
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
    }
    return { wires, step };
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
        count.buttons++;
    }
    if (TEXTS[n]) TEXTS[n](html);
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
for (const n of [14, 15, 16, 17, 18, 19, 20]) for (const [k, v] of Object.entries(check(n))) total[k] += v;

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
console.log(`PASS - lessons 20-14 to 20-20: ${total.answers} answers worked out again, seven recordings read from their drawings, ${total.settings} settings of two outputs, ${total.reasons} reasons, ${total.links} links, ${total.buttons} buttons that move a player. ${refused} planted mistakes refused.`);

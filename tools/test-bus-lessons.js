'use strict';
// Lessons 20-14 to 20-17: the map of the serial buses, UART, SPI and I2C.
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
const DECODED = ['study-20-15-d1', 'study-20-16-d1', 'study-20-17-d1', 'study-20-17-p3', 'study-20-14-p1'];
const RIGHT = ['UART', 'I2C', 'SPI', 'CAN', 'SWD'];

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
for (const n of [14, 15, 16, 17]) for (const [k, v] of Object.entries(check(n))) total[k] += v;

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

console.log(`PASS - lessons 20-14 to 20-17: ${total.answers} answers worked out again, four recordings read from their drawings, ${total.settings} settings of two outputs, ${total.reasons} reasons, ${total.links} links, ${total.buttons} buttons that move a player. ${refused} planted mistakes refused.`);

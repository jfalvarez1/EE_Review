'use strict';
// Module 35, lessons 1 and 2: HDMI.
// 1. TMDS: an encoder and a decoder of its own, written from DVI 1.0, Figures 3-5 and 3-6, for all 256 bytes at every running count.
//    The lab of 35-1 has to show the same bits, and its lines the same levels.
// 2. The rate calculator of 35-2 at all 108 settings, against a copy of the mode list in the Linux kernel.
//    Which FRL rates fit follows AMD's check in the Linux kernel. It is written here a second time, and the short form of the page has to agree with it, also for invented pictures near every limit.
// 3. The pictures drawn to scale are measured: byte places, frame, guard band, rate bars, CEC bits, rise times, versions, chain, code bits, color cells, refreshes.
// 4. The recordings are read back from the drawn lines and give the answers of the page. All other answers are worked out here.
// 5. Labels of every drawing at every setting, tables, links, buttons, and the right option of each choice question.
// Planted mistakes have to be refused.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');
const decode = require('./bus-decoders');

const ROOT = path.join(__dirname, '..'), lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-35/lesson-0${n}.html`), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);

// ---------------------------------------------------------------- the page
function open(html) {
    const { context, document } = createLessonContext(html), tasks = {}, host = id => document.getElementById(id);
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) { const el = host(/ id="([^"]+)"/.exec(tag)[1]); el.value = el.defaultValue = / value="([^"]+)"/.exec(tag)[1]; }
    context.keepTask = (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; };
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); };', context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    return { tasks, host, context, set(id, value) { const el = host(id); el.value = String(value); el.dispatchEvent({ type: 'input', target: el }); } };
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
/* All shapes with a mark: numbers of a box or a line, or the text. */
const marked = (html, name, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*data-mark="${name}"[^>]*>`, 'g'))].map(m => m[0]);
const boxes = (html, name) => marked(html, name, 'rect').map(t => Object.fromEntries(['x', 'y', 'width', 'height'].map(k => [k, Number(attr(t, k))])));
const words = (html, name) => [...html.matchAll(new RegExp(`<text\\b[^>]*data-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
/* A stepped line as level pieces { from, to, y }. */
function pieces(d) {
    const out = []; let x = 0, y = 0;
    for (const [, c, a, b] of d.matchAll(/([MHV])\s*(-?[\d.]+)(?:\s+(-?[\d.]+))?/g)) {
        if (c === 'M') { x = Number(a); y = Number(b); } else if (c === 'V') y = Number(a); else { if (Number(a) !== x) out.push({ from: x, to: Number(a), y }); x = Number(a); }
    }
    return out;
}
/* Levels of n bits. high is the height of a 1, because a line without a change does not show it. */
const levels = (d, n, high) => { const p = pieces(d), a = p[0].from, dx = (p[p.length - 1].to - a) / n; return Array.from({ length: n }, (_, i) => { const x = a + (i + 0.5) * dx, at = p.find(q => q.from <= x && x <= q.to); return at.y === high ? 1 : 0; }); };
const textY = (html, name) => Number(attr(marked(html, name, 'text')[0], 'y'));
/* figure-quality.js enlarges small letters and pushes neighbors apart. Digits less than 12 units apart end up above another bit. This returns the closest two digits of a row. */
const nearest = svg => { const rows = {}; for (const [tag] of svg.matchAll(/<text\b[^>]*>[01](?=<)/g)) (rows[attr(tag, 'y')] = rows[attr(tag, 'y')] || []).push(Number(attr(tag, 'x'))); return Math.min(99, ...Object.values(rows).flatMap(r => r.sort((a, b) => a - b).slice(1).map((x, i) => x - r[i]))); };

/* The levels of SCL and SDA, read from the horizontal lines of a recording. */
function recording(html) {
    const wires = { SCL: [], SDA: [] };
    for (const [svg] of html.matchAll(/<svg[\s\S]*?<\/svg>/g)) {
        const lines = [...svg.matchAll(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*stroke-width="1\.8"/g)].map(m => m.slice(1, 5).map(Number)).filter(l => l[1] === l[3]), stop = Math.max(...lines.map(l => l[2]));
        ['SCL', 'SDA'].forEach((name, i) => { const top = 12 + 36 * i; for (let x = 46.125; x < stop; x += 0.25) { const at = lines.filter(l => l[1] >= top && l[1] <= top + 22 && l[0] <= x && x <= l[2]); assert.equal(at.length, 1, `${name}: no single level at x = ${x}`); wires[name].push(at[0][1] === top ? 1 : 0); } });
    }
    const { messages, stray } = decode.i2c(wires);
    assert.deepEqual([messages.length, stray.length, messages[messages.length - 1].stopped], [messages.length, 0, true], 'the recording is not one clean transfer');
    return messages;
}

// ---------------------------------------------------------------- TMDS, from DVI 1.0
const ones = b => b.reduce((a, v) => a + v, 0), changes = b => b.filter((v, i) => i && v !== b[i - 1]).length, bitsOf = byte => Array.from({ length: 8 }, (_, i) => byte >> i & 1);
/* Figure 3-5. q_out[0] comes first. cnt is the running count of ones over zeros. */
function encode(byte, cnt) {
    const D = bitsOf(byte), n1 = ones(D), qm = [D[0]], xnor = n1 > 4 || (n1 === 4 && D[0] === 0);
    for (let i = 1; i < 8; i++) qm[i] = xnor ? 1 - (qm[i - 1] ^ D[i]) : qm[i - 1] ^ D[i];
    qm[8] = xnor ? 0 : 1;
    const N1 = ones(qm.slice(0, 8)), N0 = 8 - N1, flip = b => b.map(v => 1 - v), data = qm.slice(0, 8);
    if (cnt === 0 || N1 === N0) return { qm, out: [...(qm[8] ? data : flip(data)), qm[8], 1 - qm[8]], cnt: cnt + (qm[8] ? N1 - N0 : N0 - N1) };
    if ((cnt > 0 && N1 > N0) || (cnt < 0 && N0 > N1)) return { qm, out: [...flip(data), qm[8], 1], cnt: cnt + 2 * qm[8] + N0 - N1 };
    return { qm, out: [...data, qm[8], 0], cnt: cnt - 2 * (1 - qm[8]) + N1 - N0 };
}
/* Figure 3-6. */
function decodeCharacter(q) {
    const D = q[9] ? q.slice(0, 8).map(v => 1 - v) : q.slice(0, 8), out = [D[0]];
    for (let i = 1; i < 8; i++) out[i] = q[8] ? D[i] ^ D[i - 1] : 1 - (D[i] ^ D[i - 1]);
    return out.reduce((a, v, i) => a + v * 2 ** i, 0);
}
const CONTROL = ['0010101011', '1101010100', '0010101010', '1101010101'].map(s => [...s].map(Number));
const counts = new Set([0]), characters = new Set();
for (const queue = [0]; queue.length;) { const c = queue.pop(); for (let d = 0; d < 256; d++) { const e = encode(d, c); assert.equal(decodeCharacter(e.out), d, `TMDS ${d} at ${c}`); assert(changes(e.out) <= 5 && changes(e.qm.slice(0, 8)) <= 3, 'TMDS level changes'); characters.add(e.out.join('')); if (!counts.has(e.cnt)) { counts.add(e.cnt); queue.push(e.cnt); } } }
assert(Math.max(...counts) <= 8 && Math.min(...counts) >= -8, 'the running count grows');
assert.equal(characters.size, 460, 'DVI 1.0, p. 28 counts 460 characters');
CONTROL.forEach(c => assert(changes(c) >= 7 && !characters.has(c.join('')), 'control character'));
// The guard band of HDMI before the first dot, lanes 0 and 2, then lane 1. Copied from hdl-util/hdmi, tmds_channel.sv, which writes the highest bit first.
const GUARD = ['1011001100', '0100110011'].map(s => [...s].reverse().map(Number));
GUARD.forEach(g => assert.equal(changes(g), 5, 'guard band'));

// ---------------------------------------------------------------- numbers copied from the sources
// Linux drm_edid.c, CTA modes: clock in kHz, visible and total width, visible and total height, refresh rate.
const MODES = { 4: [74250, 1280, 1650, 720, 750, 60], 16: [148500, 1920, 2200, 1080, 1125, 60], 63: [297000, 1920, 2200, 1080, 1125, 120], 95: [297000, 3840, 4400, 2160, 2250, 30], 97: [594000, 3840, 4400, 2160, 2250, 60], 118: [1188000, 3840, 4400, 2160, 2250, 120], 199: [2376000, 7680, 9000, 4320, 4400, 60] };
for (const [k, [kHz, , W, , H, hz]] of Object.entries(MODES)) assert.equal(W * H * hz, kHz * 1000, 'mode ' + k);
// drm_get_max_frl_rate(): number, lanes and Gbit/s of each lane. hdmi.h: highest character rates in MHz.
const FRL = [[1, 3, 3], [2, 3, 6], [3, 4, 6], [4, 4, 8], [5, 4, 10], [6, 4, 12]], LIMIT = { '1.0': 165, '1.3': 340, '2.0': 600 };
const CEC = { start: [3.7, 4.5], 0: [1.5, 2.4], 1: [0.6, 2.4] };
const BIT = 10, LANES = 3;
/* Rates in Gbit/s. Four samples of a 2 by 2 block: 12, 8 or 6 values. 4:2:2 always travels in 24 bits per dot. */
function wanted(mode, bits, format) {
    const [kHz, w, W, h, H, hz] = MODES[mode], perDot = { '4:4:4': 3 * bits, '4:2:2': 24, '4:2:0': 6 * bits / 4 }[format], characters = kHz / 1000 * perDot / 24;
    return { W, H, hz, clock: kHz / 1000, characters, tmds: characters * BIT * LANES / 1000, low: w * h * hz * perDot * 18 / 16 / 1e9, high: W * H * hz * perDot * 18 / 16 / 1e9 };
}
/* AMD's check for a picture without compression, from lib_frl_cap_check.c in the Linux kernel, in the order of the C file. The answer is 'ok' or the limit that stops the picture.
   Audio is in packets per second. A block of the link has 4 × 510 characters and one more for each lane. All clocks stand at their worst limit. */
const overhead = lanes => { const block = 4 * 510 + lanes; return lanes / block + 8 * 4 / block + 2.5 / block + 0.003; };
function amd(active, blank, clock, bits, format, [, lanes, gbit], audio = 48000) {
    const fast = clock * (1 + 0.005), all = active + blank, tLine = all / fast, slow = gbit * 1e9 * (1 - 300 / 1e6) / 18, perLine = Math.floor(tLine * slow * lanes);
    const packets = Math.ceil((audio + 2 * 1500) * (1 + 1000 / 1e6) * tLine), k420 = format === '4:2:0' ? 2 : 1, kcd = format === '4:2:2' ? 1 : bits / 8;
    const free = Math.trunc(Math.max(blank * kcd / k420 - 32 * (1 + packets) - 7, 0)), savings = Math.floor(Math.max(7 / 8 * free - 4, 0));
    const tbActive = Math.ceil(Math.trunc(24 * kcd / k420) * active / 8 / 3), tbBlank = Math.ceil(blank * kcd / k420);
    if (32 + 32 * packets > tbBlank) return 'sound';
    const net = lanes * slow * (1 - overhead(lanes)), activeMin = 1.5 * tbActive / net, activeRef = tLine * active / all;
    if (tLine * blank / all < tbBlank / net) return 'border';
    if (activeRef < activeMin && Math.ceil((activeMin - activeRef) * fast / all * (tbActive + tbBlank)) > 400) return 'overrun';
    const margin = 1 - ((Math.ceil(1.5 * tbActive) + tbBlank - savings) / perLine + overhead(lanes));
    return margin >= 0 ? 'ok' : margin >= -0.01 ? 'ok with tolerance' : 'margin';
}
const passes = (...o) => amd(...o).startsWith('ok'), ofMode = mode => { const [kHz, w, W] = MODES[mode]; return [w, W - w, kHz * 1000]; };
/* The lowest total rate that passes, in Gbit/s. Three lanes up to 18 Gbit/s, then four. */
function lowest(...picture) { let low = 0, high = 100; for (let i = 0; i < 30; i++) { const mid = (low + high) / 2, lanes = mid <= 18 ? 3 : 4; if (passes(...picture, [0, lanes, mid / lanes])) high = mid; else low = mid; } return high; }
const seconds = bits => bits.reduce((a, b) => a + CEC[b][1], 0);

const RIGHT = { 1: [/^They form a border/, /^The CEC wire/], 2: [/^A maker can leave out/, /Ultra High Speed$/] };
const count = { bytes: 0, settings: 0, answers: 0, drawings: 0, links: 0, pictures: 0 };
const checks = {
    1: (page, html) => {
        const picture = id => page.host(id).innerHTML;
        for (let v = 0; v < 256; v++) {
            page.set('tmds-encode-a', v);
            const svg = picture('tmds-encode-view'), read = name => words(svg, name).map(Number), e = encode(v, 2), low = encode(v, -2), at = 'lab at ' + v;
            assert.deepEqual(read('byte'), bitsOf(v), at + ': the byte');
            assert.deepEqual(read('step-1'), e.qm, at + ': step 1');
            assert.deepEqual([read('after-ones'), read('after-zeros')], [e.out, low.out], at + ': step 2');
            for (const c of counts) if (c) assert.deepEqual(encode(v, c).out, c > 0 ? e.out : low.out, 'the size of the count matters');
            for (const name of ['byte', 'step-1', 'after-ones', 'after-zeros']) { const bits = read(name); assert.deepEqual(levels(attr(marked(svg, name + '-line', 'path')[0], 'd'), bits.length, textY(svg, name) + 11), bits, `${at}: the line of ${name}`); }
            const said = page.host('tmds-encode-result').textContent, [, after, before] = /leaves (\d) of (\d) level change/.exec(said) || (/^This byte has no level changes\. /.test(said) ? ['', '0', '0'] : []);
            assert.deepEqual([Number(after), Number(before)], [changes(e.qm.slice(0, 8)), changes(bitsOf(v))], at + ': "' + said + '"');
            assert(svg.includes(`>${before} change${before === '1' ? '' : 's'}<`) && svg.includes(`>${ones(e.out)} one${ones(e.out) === 1 ? '' : 's'}<`), at + ': the numbers on the right');
            assert.equal(/one version is enough/.test(said), ones(e.out) === 5 && e.out.join() === low.out.join(), at + ': one version or two');
            assert.deepEqual(faults(svg), [], at + ': labels'); count.bytes++; count.drawings++;
        }
        // The answer below the lab, and what the text says about a lane that sends black.
        assert(changes(bitsOf(170)) === 7 && changes(encode(170, 0).qm.slice(0, 8)) === 3 && !changes(bitsOf(0)) && !changes(bitsOf(255)));
        for (const at of counts) assert.equal(encode(16, at).out.join(''), '0000111110', 'black on a TV at the count ' + at);
        assert(html.includes('By default, the source sends black as the byte 16 for most TV pictures, and these are the ten bits of 16.'), 'the sentence about black on a TV');
        // Step 1 changes the level at every 1 or at every 0 of the bits 1 to 7, whichever is rarer.
        for (let v = 0; v < 256; v++) { const n = ones(bitsOf(v).slice(1)); assert.equal(changes(encode(v, 0).qm.slice(0, 8)), Math.min(n, 7 - n), 'the changes of step 1 for the byte ' + v); }
        assert(html.includes('In step 1, bit 0 stays as it is. From bit 1 on, the level can change at every 1 or at every 0.'), 'the sentence about step 1');
        // The values that the text asks for have to be steps of the slider.
        const slider = /<input type="range" id="tmds-encode-a"[^>]*>/.exec(html)[0], asked = /Move the slider to (\d+), to (\d+) and to (\d+)\./.exec(html).slice(1).map(Number);
        for (const v of [...asked, Number(attr(slider, 'value'))]) assert.equal((v - attr(slider, 'min')) % attr(slider, 'step'), 0, 'the slider cannot be set to ' + v);
        // The byte with its places. The second block of the CEC message carries the same byte.
        const places = picture('byte-places'), value = words(places, 'value').map(Number), byte = value.reduce((a, b) => 2 * a + b, 0), powers = [7, 6, 5, 4, 3, 2, 1, 0].map(p => 2 ** p);
        assert.deepEqual([words(places, 'place').join(), byte], ['7,6,5,4,3,2,1,0', 0x36], 'the places of the byte');
        assert.deepEqual(words(places, 'weight').map(Number), powers, 'the weights of the byte');
        assert.deepEqual([words(places, 'hex').join(''), words(places, 'sum')[0]], ['36', `${powers.filter((p, i) => value[i]).join(' + ')} = ${byte}, or 0x36`], 'the sum below the byte');
        const lanes = picture('tmds-lanes'), guard = picture('tmds-guard');
        assert(html.includes(`the byte 85. They have ${changes(encode(85, 0).out)} level changes.`) && html.includes(`Each group has ${[...new Set(CONTROL.map(changes))].sort().join(' or ')} level changes.`), 'the changes named below the lanes');
        assert.deepEqual(GUARD[1], encode(85, 0).out, 'on lane D1, the guard band looks like the byte 85');
        CONTROL.forEach((bits, i) => { assert.deepEqual(words(lanes, 'control-' + i).map(Number), bits, 'control character ' + i); assert.deepEqual(levels(attr(marked(lanes, 'control-line-' + i, 'path')[0], 'd'), 10, textY(lanes, 'control-' + i) + 5), bits, 'line of control character ' + i); });
        // Before the first dot, lane D1 sends the control character 01 and then the guard band.
        const edge = [...CONTROL[1], ...GUARD[1], ...GUARD[1], ...encode(16, 0).out], [mark] = marked(guard, 'edge-start', 'line');
        const drawn = marked(guard, 'edge-line', 'path').map(t => attr(t, 'd')), tops = [...new Set(marked(guard, 'edge-bit', 'text').map(t => Number(attr(t, 'y'))))], lower = pieces(drawn[1]);
        assert.deepEqual(words(guard, 'edge-bit').map(Number), edge, 'the end of the border on HDMI'); assert.deepEqual(drawn.flatMap((d, i) => levels(d, 20, tops[i] + 10)), edge, 'the line at the end of the border');
        near((Number(attr(mark, 'x1')) - lower[0].from) / (lower[lower.length - 1].to - lower[0].from), 0.5, 'the mark at the first dot', 1e-3); assert(Number(attr(mark, 'y1')) > tops[1], 'the mark at the first dot stands in the lower row');
        for (const text of [`${changes(CONTROL[1])} changes`, `${changes(GUARD[1])} changes`, `${changes(encode(16, 0).out)} changes`]) assert(guard.includes(`>${text}<`), 'the number of changes at the end of the border: ' + text);

        const [frame] = boxes(picture('hdmi-raster'), 'frame'), [seen] = boxes(picture('hdmi-raster'), 'visible'), [, w, W, h, H] = MODES[16];
        near(seen.width / frame.width, w / W, 'visible width of the frame', 1e-3); near(seen.height / frame.height, h / H, 'visible height of the frame', 1e-3); near(frame.width / frame.height, W / H, 'shape of the frame', 1e-3);
        assert(html.includes(`${(100 * w * h / W / H).toFixed(1)}% of all positions`), 'share of the visible positions');
        const rates = wanted(16, 8, '4:4:4'), dots = w * h * 60 * 24 / 1e9, steps = [dots, rates.clock * 24 / 1000, rates.tmds];
        const bars = [0, 1, 2].map(i => boxes(picture('hdmi-rate-steps'), 'rate-' + i).pop()), k = bars[0].width / dots;
        steps.forEach((v, i) => { near((bars[i].x + bars[i].width - bars[0].x) / k, v, 'rate bar ' + i, 2e-3); assert(picture('hdmi-rate-steps').includes('>' + Number(v.toPrecision(4)) + '<'), 'number of rate bar ' + i); });

        for (const [key, [low, all]] of Object.entries(CEC)) { const [a, b] = pieces(attr(marked(picture('cec-bits'), 'cec-' + key, 'path')[0], 'd')); assert(a.y > b.y, 'a CEC bit begins low'); near((a.to - a.from) / 50, low, 'low time of the CEC bit ' + key); near((b.to - a.from) / 50, all, 'length of the CEC bit ' + key); }
        const message = picture('cec-message'), rows = marked(message, 'cec-line', 'path').map(t => pieces(attr(t, 'd'))), acks = marked(message, 'cec-ack', 'path').map(t => pieces(attr(t, 'd'))[0]), scale = 9.3;
        const blocks = rows.map((row, r) => {
            const base = Math.max(...row.map(p => p.y)), low = row.filter(p => p.y === base).map(p => ({ at: p.from, ms: (p.to - p.from) / scale }));
            if (!r) near(low.shift().ms, CEC.start[0], 'the start bit of the message', 1e-3);
            const ack = low.pop(), bits = low.map(p => { const b = [0, 1].find(v => Math.abs(p.ms - CEC[v][0]) < 0.01); assert(b !== undefined, 'a bit of the message has no CEC length'); return b; });
            low.forEach((p, i) => { if (i) near((p.at - low[i - 1].at) / scale, CEC[0][1], 'distance of two bits', 1e-3); });
            near(ack.ms + (acks[r].to - acks[r].from) / scale, CEC[0][0], 'the TV has to make the ACK bit a 0', 1e-3);
            return bits;
        });
        const number = b => b.reduce((a, v) => 2 * a + v, 0);
        assert.deepEqual(blocks.map(b => [number(b.slice(0, 4)), number(b.slice(4, 8)), b[8]]), [[4, 0, 0], [3, 6, 1]], 'the message is not standby from 4 to 0');
        assert.deepEqual(words(message, 'cec-bit').map(Number), blocks.flatMap(b => [...b, 0]), 'the digits above the message');
        assert(message.includes(`takes ${(CEC.start[1] + seconds(Array(20).fill(0))).toFixed(1)} ms`), 'length of the message');

        for (const pF of [200, 800]) { const xs = attr(marked(picture('ddc-rise'), 'rise-' + pF, 'path')[0], 'd').match(/-?[\d.]+/g).map(Number).filter((_, i) => i % 2 === 0), us = (xs[xs.length - 1] - xs[0]) / 66; near(us, 2000 * pF * 1e-6 * Math.log(0.7 / 0.3), `rise with ${pF} pF`, 5e-3); assert(html.includes(`${(0.85 * 2 * pF / 1000).toFixed(2)} µs`), 'rise time in the text'); }
        near((3 + 128) * 9 / 100, 11.79, 'time of one EDID block in ms'); assert(html.includes('takes about 12 ms at 100 kbit/s'));
        near(1000 / 1485, 0.67, 'one bit in ns', 6e-3); near(0.35 / 0.1, 3.5, 'edge of a 100 MHz scope in ns');

        // The two presets of the player, read back from the lines of their pictures.
        const { BusPlayer } = page.context, list = BusPlayer.PRESETS.i2c, draw = name => recording(BusPlayer.capture('i2c', list[name], { tick: 2.5, unit: 'µs', every: 20 }).join(''));
        const edid = draw('Read the EDID'), none = draw('No display answers');
        assert.deepEqual(edid.flatMap(m => m.bytes), [0xA0, 0x00, 0xA1, 0x00, 0xFF], 'the EDID read'); assert.deepEqual(none.map(m => [m.bytes, m.acks]), [[[0xA0], [false]]], 'no display');

        const [write] = recording(picture('edid-capture')); assert.deepEqual([write.bytes.length, write.bytes[0] & 1, write.bytes[1], write.acks.join()], [3, 0, 0x20, 'true,true,true'], 'not a write to register 0x20');
        return { 'study-35-1-p1': MODES[4][2] * MODES[4][4] * 60 / 1e6, 'study-35-1-p2': MODES[4][0] / 1000 * BIT * LANES / 1000, 'study-35-1-p3': CEC.start[1] + 3 * seconds(Array(10).fill(1)), 'study-35-1-d1': write.bytes[0] >> 1, 'study-35-1-d2': write.bytes[2] };
    },
    2: (page, html) => {
        const picture = id => page.host(id).innerHTML, SIZE = [[1280, 720], [1920, 1080], [3840, 2160], [7680, 4320]], HZ = [30, 60, 120], BITS = [8, 10, 12], FORMAT = ['4:4:4', '4:2:2', '4:2:0'], unknown = new Set();
        let axis = null;
        for (const [a, size] of SIZE.entries()) for (const [b, hz] of HZ.entries()) for (const [c, bits] of BITS.entries()) for (const [d, format] of FORMAT.entries()) {
            const at = `calculator at ${size.join(' × ')}, ${hz} Hz, ${bits} bits, ${format}`; count.settings++;
            page.host('hdmi-rate-size').value = String(a); page.host('hdmi-rate-refresh').value = String(b); page.host('hdmi-rate-bits').value = String(c); page.set('hdmi-rate-format', d);
            assert.deepEqual(['size', 'refresh', 'bits', 'format'].map(p => page.host(`hdmi-rate-${p}-val`).textContent), [size.join(' × '), hz + ' Hz', String(bits), format], at + ': the values beside the sliders');
            const svg = picture('hdmi-rate-view'), said = page.host('hdmi-rate-result').textContent, sums = [...picture('hdmi-rate-sums').matchAll(/<li>([^<]*)<\/li>/g)].map(m => m[1]);
            assert.deepEqual(faults(svg), [], at + ': labels'); count.drawings++;
            const ticks = [...svg.matchAll(/<text x="([\d.]+)" y="238"[^>]*>(\d+)</g)].map(m => m.slice(1, 3)).join(); assert(ticks && (axis === null || ticks === axis), at + ': the axis moves'); axis = ticks;
            const limits = boxes(svg, 'limit'); [10.2, 18, ...FRL.map(f => f[1] * f[2])].forEach((v, i) => near(limits[i].width / 2, v, at + ': length of a limit'));
            const mode = Object.keys(MODES).find(m => MODES[m][1] === size[0] && MODES[m][3] === size[1] && MODES[m][5] === hz), row = words(svg, 'says');
            if (!mode) { unknown.add(a + '-' + b); assert(/has no frame size/.test(said) && row.every(r => !r) && [...sums, page.host('hdmi-rate-limits').textContent].every(s => /not calculated/.test(s)) && !/need-/.test(svg), at + ': "' + said + '"'); continue; }
            const n = wanted(mode, bits, format), /* Four digits, and a 5 behind them rounds up: 22.275 is 22.28. */ four = v => { const p = 10 ** (3 - Math.floor(Math.log10(v))); return String(Math.round(v * p + 1e-6) / p); };
            assert.deepEqual(row, [n.characters <= LIMIT['1.3'] ? 'fits' : 'too slow', n.characters <= LIMIT['2.0'] ? 'fits' : 'too slow', ...FRL.map(f => passes(...ofMode(mode), bits, format, f) ? 'fits' : 'too slow')], at + ': the verdicts');
            // Each printed sum has to come out from the numbers that stand in it.
            const values = sums.map(s => { const [left, right] = s.split(' = '); return [left.replace(' Hz', '').replace(/×/g, '*').replace(/÷/g, '/').split(' ').reduce((v, t, i, all) => i === 0 ? Number(t) : i % 2 ? v : all[i - 1] === '*' ? v * Number(t) : v / Number(t), 0), Number(/^[\d.]+/.exec(right)[0])]; });
            near(values[0][0] / 1e6, values[0][1], at + ': ' + sums[0]); near(values[1][0], values[1][1], at + ': ' + sums[1], 5e-4); near(values[2][0], values[2][1], at + ': ' + sums[2], 5e-4);
            assert.deepEqual(values.map(v => String(v[1])), [String(n.clock), four(n.characters), four(n.tmds)], at + ': the three results');
            const total = f => f[1] * f[2], best = FRL.filter(f => passes(...ofMode(mode), bits, format, f)).map(total)[0], need = lowest(...ofMode(mode), bits, format);
            assert(said.startsWith(four(n.characters) + ' million') && said.endsWith(n.characters <= 340 ? 'at its rate of 10.2 Gbit/s.' : n.characters <= 600 ? 'at its rate of 18 Gbit/s.' : best ? `FRL at ${best} Gbit/s can carry the picture.` : 'every FRL rate of version 2.1.'), at + ': "' + said + '"');
            const [red] = marked(svg, 'need-frl', 'line'), line = marked(svg, 'need-tmds', 'line')[0];
            near((Number(attr(red, 'x1')) - 112) / 2, need, at + ': the need with FRL', 1e-2); assert.equal(attr(red, 'x1'), attr(red, 'x2')); assert(svg.includes(`>FRL, needs ${four(need)}<`), at + ': the number of the need with FRL');
            assert(n.low < need && need < n.high && Number(attr(red, 'x1')) <= 312, at + ': the need with FRL lies between the two limits');
            FRL.forEach((f, i) => { assert.equal(row[2 + i] === 'fits', total(f) >= need, `${at}: the red line and the bar of ${total(f)} Gbit/s`); if (total(f) >= n.high) assert.equal(row[2 + i], 'fits', at + ': the full border fits'); });
            assert.equal(page.host('hdmi-rate-limits').textContent, `With FRL, the picture needs between ${four(n.low)} Gbit/s for the visible dots alone and ${four(n.high)} Gbit/s with the full border.`, at + ': the two limits');
            if (n.tmds <= 100) near((Number(attr(line, 'x1')) - 112) / 2, n.tmds, at + ': the need with TMDS', 1e-2);
        }
        assert.equal(unknown.size, SIZE.length * HZ.length - Object.keys(MODES).length, 'combinations without a timing');
        page.host('hdmi-rate-reset').dispatchEvent({ type: 'click' });
        for (const part of ['result', 'limits']) assert.equal(page.host('hdmi-rate-' + part).textContent, new RegExp(`id="hdmi-rate-${part}">([^<]*)<`).exec(html)[1], `the first ${part} is not in the HTML`);
        // What the answer below the lab and the options say.
        const ten = wanted(97, 10, '4:4:4'), uhd = ofMode(97); assert(ten.characters === 742.5 && wanted(97, 10, '4:2:2').characters <= 600 && wanted(97, 10, '4:2:0').characters <= 600, 'the answer below the calculator');
        assert(passes(...uhd, 8, '4:4:4', FRL[1]) && !passes(...uhd, 10, '4:4:4', FRL[1]) && !passes(...uhd, 8, '4:4:4', FRL[0]) && wanted(97, 8, '4:4:4').characters > LIMIT['1.3'] && html.includes(`needs about ${Math.round(lowest(...uhd, 10, '4:4:4'))} Gbit/s. The rates of 9 and 10.2 Gbit/s were already too slow.`), 'the answer names the wrong rates');
        const fast = wanted(118, 10, '4:4:4'), last = wanted(199, 8, '4:2:0');
        assert(last.characters > LIMIT['2.0'] && last.low > 18 && last.high <= 48 && html.includes(`need more than ${Math.floor(last.low)} Gbit/s on FRL`) && html.includes(`the picture needs about ${Math.round(last.high)}.`), 'the need named in the last question');
        // Sound at 48 kHz gives the same results as silence and as sound at 96 kHz.
        let between = 0;
        for (const mode of Object.keys(MODES)) for (const bits of BITS) for (const format of FORMAT) for (const rate of FRL) {
            const n = wanted(mode, bits, format), gbit = rate[1] * rate[2], [none, some, twice] = [0, 48000, 96000].map(audio => passes(...ofMode(mode), bits, format, rate, audio));
            assert(none === some && some === twice, `the sound decides: mode ${mode}, ${bits} bits, ${format} at ${gbit} Gbit/s`); if (n.low <= gbit && gbit < n.high) between++;
        }
        assert.equal(between, 16, 'settings between the two limits');
        const share = /error correction and framing add about (\d+)%/.exec(html); assert(share && html.includes('shrinks to about one eighth') && html.includes('leaves room for sound at 48 kHz'), 'the sentences about the rules');
        FRL.forEach(([, lanes]) => assert.equal(Math.round(100 * overhead(lanes)), Number(share[1]), 'the share of error correction and framing'));
        // The short form of the page against the rules above, for 6000 invented pictures close to a limit. Every reason has to occur, the tolerance of 1% too.
        const carries = vm.runInNewContext('(' + /function carries\([\s\S]*?\n    \}\n/.exec(html)[0] + ')'), met = {}; let seed = 35;
        const pick = n => { seed = (seed * 1103515245 + 12345) % 2147483648; return Math.floor(seed / 65536) % n; };
        for (let i = 0; i < 6000; i++) {
            const active = 640 + 8 * pick(900), blank = 40 + 8 * pick(250), H = 500 + pick(4000), bits = BITS[pick(3)], format = FORMAT[pick(3)], rate = FRL[pick(6)], audio = [0, 48000, 192000][pick(3)];
            const dot = { '4:4:4': 3 * bits, '4:2:2': 24, '4:2:0': 1.5 * bits }[format], hz = rate[1] * rate[2] * 1e9 / (active * H * dot * 18 / 16) * (0.82 + pick(200) / 1000), says = amd(active, blank, (active + blank) * H * hz, bits, format, rate, audio);
            met[says] = (met[says] || 0) + 1;
            assert.equal(carries([active, 0, active + blank, H], hz, bits, format, rate[1], rate[2], audio), says.startsWith('ok'), `the rules for FRL: ${active} + ${blank} × ${H} at ${hz.toFixed(2)} Hz, ${bits} bits, ${format}, ${rate[1]} × ${rate[2]}: ${says}`);
        }
        for (const reason of ['ok', 'ok with tolerance', 'sound', 'border', 'overrun', 'margin']) assert(met[reason] > 20, `the invented pictures meet the limit "${reason}" ${met[reason] || 0} times`);
        assert(html.includes(`so ${18 * 8 / 10} Gbit/s is left for the picture and its border`), 'what TMDS leaves of 18 Gbit/s');

        // The general check lets dashed lines pass. Here such a line stands for a rate, so none may cross a word.
        assert.deepEqual(faults(/<svg[\s\S]*?<\/svg>/.exec(picture('hdmi-scale'))[0].replace(/ stroke-dasharray="[^"]*"/g, '')), [], 'a dashed line crosses a word');
        const scale = picture('hdmi-scale'), k = 2.1, rate = c => c * BIT * LANES / 1000, highest = [96, FRL[5][1] * FRL[5][2], rate(LIMIT['2.0']), rate(LIMIT['1.3']), rate(LIMIT['1.0'])];
        highest.forEach((v, i) => near(boxes(scale, 'edition-' + i)[0].width / k, v, 'version ' + i, 1e-3));
        const need = [wanted(16, 8, '4:4:4').tmds, wanted(95, 8, '4:4:4').tmds, wanted(97, 8, '4:4:4').tmds, wanted(118, 8, '4:4:4'), fast];
        need.forEach((v, i) => { const width = boxes(scale, 'need-' + i)[0].width / k; if (typeof v === 'number') return near(width, v, 'need ' + i, 2e-3); near(width, v.low, 'need ' + i, 2e-3); const [top] = boxes(scale, 'need-high-' + i); near((top.x + top.width - 98) / k, v.high, 'upper need ' + i, 2e-3); assert(scale.includes(`>${v.low.toFixed(1)} to ${v.high.toFixed(1)}<`), 'numbers of need ' + i); });

        const parts = [0, 1, 2, 3, 4].map(i => boxes(picture('hdmi-chain'), 'part-' + i)[0].height / 2), flow = boxes(picture('hdmi-chain'), 'flow')[0].height / 2; assert.equal(flow, Math.min(...parts), 'the slowest part of the chain'); assert(wanted(118, 8, '4:4:4').low > flow);
        const chain = picture('hdmi-chain'); assert.deepEqual(boxes(chain, 'narrowest'), boxes(chain, 'part-2'), 'the frame of the sound bar'); assert(chain.indexOf('data-mark="narrowest"') > chain.indexOf('data-mark="flow"'), 'the band covers the sound bar');
        assert(chain.includes(`needs at least ${wanted(118, 8, '4:4:4').low.toFixed(1)} Gbit/s`), 'the need named below the chain');
        const [tmds, frl] = [...picture('hdmi-frl-lanes').matchAll(/<svg[\s\S]*?<\/svg>/g)].map(m => [boxes(m[0], 'data-bit').length, boxes(m[0], 'code-bit').length]);
        assert.deepEqual([tmds, frl], [[3 * 2 * 8, 3 * 2 * 2], [4 * 16, 4 * 2]], 'bits of the two codes');
        const color = [...picture('hdmi-color').matchAll(/<rect\b[^>]*data-mark="color"[^>]*>/g)].map(m => Math.floor((Number(attr(m[0], 'x')) - 6) / 112)); assert.deepEqual([0, 1, 2].map(i => color.filter(g => g === i).length), [8, 4, 2], 'color cells');

        const vrr = picture('vrr-timeline'), ms = x => (x - 14) / 4.7, ready = marked(vrr, 'ready', 'line').map(t => ms(Number(attr(t, 'x1')))), refresh = marked(vrr, 'refresh', 'line').map(t => ms(Number(attr(t, 'x1')))), fixed = boxes(vrr, 'fixed').map(b => ms(b.x)), variable = boxes(vrr, 'variable').map(b => ms(b.x));
        refresh.forEach((t, i) => near(t, i * 1000 / 120, 'refresh ' + i, 5e-3)); assert.deepEqual([ready.length, fixed.length, variable.length], [5, 5, 5]);
        ready.forEach((t, i) => { near(variable[i], t, 'variable refresh', 5e-3); near(fixed[i], refresh.find(r => r >= t - 1e-3), 'the next refresh for picture ' + (i + 1), 5e-3); if (i) assert(variable[i] - variable[i - 1] >= 1000 / 120, 'VRR faster than 120 Hz'); });
        near((fixed[3] - fixed[2]) / (fixed[2] - fixed[1]), 2, 'picture 3 stays twice as long', 1e-2);
        assert.equal([...vrr.matchAll(/>5</g)].length, 3, 'picture 5 needs its number in every row');

        const cells = [...html.matchAll(/<tr>((?:<td>[^<]*<\/td>)+)<\/tr>/g)].map(m => [...m[1].matchAll(/<td>([^<]*)</g)].map(c => c[1]));
        assert.deepEqual(cells.filter(r => / × \d+$/.test(r[1])), FRL.map(([n, l, g]) => [String(n), `${l} × ${g}`, String(l * g)]), 'table of the FRL rates');
        assert.deepEqual(cells.filter(r => /\(20\d\d\)/.test(r[0])).map(r => r.slice(0, 2)), [['1.0 (2002)', '4.95'], ['1.3 (2006)', '10.2'], ['1.4 (2009)', '10.2'], ['2.0 (2013)', '18'], ['2.1 (2017)', '48'], ['2.2 (2025)', '96']], 'table of the versions');
        assert.deepEqual(cells.filter(r => /Speed|Ultra96/.test(r[0])).map(r => r.slice(0, 2)), [['High Speed', '10.2'], ['Premium High Speed', '18'], ['Ultra High Speed', '48'], ['Ultra96', '96']], 'table of the cables');

        const read = recording(picture('frl-capture')), all = read.flatMap(m => m.bytes), code = all[3] >> 4, known = FRL.find(f => f[0] === code);
        assert.deepEqual([all.length, all[0], all[1], all[2]], [5, 0xA0, 179, 0xA1], 'not a read of two bytes from byte 179'); assert.equal(all[4], 2, 'only the ALLM bit is set');
        const total = known[1] * known[2], full = wanted(118, 8, '4:4:4'), half = wanted(118, 8, '4:2:0');
        assert(full.low > total && half.high <= total && wanted(97, 8, '4:4:4').high <= total && page.tasks['study-35-2-d2'].solution.includes(`at least ${full.low.toFixed(2)} Gbit/s`) && page.tasks['study-35-2-d2'].solution.includes(`${half.high.toFixed(2)} Gbit/s is enough`) && wanted(97, 8, '4:4:4').high.toFixed(2) === half.high.toFixed(2) && page.tasks['study-35-2-d2'].solution.includes('The same rate is enough for full color at 60 Hz.'), 'why the TV stops at 60');
        return { 'study-35-2-p1': 2000 * 1000 * 100 * 24 * 10 / 8 / 1e9, 'study-35-2-p2': 2000 * 1000 * 100 * 6 * 10 / 4 / 24 / 1e6, 'study-35-2-p3': 40 * 16 / 18, 'study-35-2-d1': code, 'study-35-2-d2': total };
    }
};
const DECODED = ['study-35-1-d1', 'study-35-1-d2', 'study-35-2-d1', 'study-35-2-d2'];

function check(n, html = lesson(n)) {
    const page = open(html);
    // Drawings at the start of the page. The labs are measured at every setting below.
    for (const id of new Set([...html.matchAll(/<div (?:class="[^"]*" )?id="([^"]+)"><\/div>/g)].map(m => m[1]))) for (const [svg] of page.host(id).innerHTML.matchAll(/<svg[\s\S]*?<\/svg>/g)) { if (!/class="ga"/.test(svg)) continue; assert.deepEqual(faults(svg), [], `35-${n}: a label in ${id}`); assert(nearest(svg) >= 12, `35-${n}: the digits in ${id} are too close, ${nearest(svg)} units`); count.drawings++; }
    const answers = checks[n](page, html);
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(answers).sort(), `35-${n}: questions and checks do not match`);
    for (const [id, value] of Object.entries(answers)) { const o = page.tasks[id]; near(o.expected, value, id, 5e-4); assert(html.includes(`id="${id}"`), id + ' has no place on the page'); if (DECODED.includes(id)) assert(o.tolerance * value < 1, id + ' accepts the number next to the right one'); count.answers++; }
    const questions = [...html.matchAll(/<div class="checkpoint" data-kind="\w+" data-answer="(\w)">([\s\S]*?)<\/ol>/g)];
    assert.equal(questions.length, 2, `35-${n}: choice questions`);
    questions.forEach(([, key, body], i) => { const right = new RegExp(`<li data-k="${key}">([^<]*)`).exec(body)[1].trim(); assert(RIGHT[n][i].test(right), `35-${n}: the right option of question ${i + 1} is "${right}"`); });
    for (const [, m, l] of html.matchAll(/href="#module-(\d+)\/lesson-(\d+)"/g)) { assert(fs.existsSync(path.join(ROOT, `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`)), `35-${n}: no lesson ${m}-${l}`); count.links++; }
    for (const [tag] of html.matchAll(/<button\b[^>]*data-player=[^>]*>/g)) { const spec = html.split(`BusPlayer.mount('${attr(tag, 'data-player')}', `)[1]; assert(spec && spec.slice(0, spec.indexOf(');')).includes(`'${attr(tag, 'data-preset')}'`), `35-${n}: a button without a preset: ${tag}`);
        // The text says "watch the ninth bit". Without a display, this is the NACK.
        const { BusPlayer } = page.context, tl = BusPlayer.build('i2c', Object.assign({}, BusPlayer.DEFAULTS.i2c, BusPlayer.PRESETS.i2c[attr(tag, 'data-preset')])), at = tl.steps[attr(tag, 'data-step') - 1];
        assert(at && tl.fields[at.field].label === 'NACK', `35-${n}: the button does not begin at the ninth bit`);
    }
    // At 390 px a slider is 162 px wide. With more than one step for every two pixels, a finger cannot find a value.
    for (const [tag] of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) assert((attr(tag, 'max') - attr(tag, 'min')) / attr(tag, 'step') <= 80, `35-${n}: too many steps on ${attr(tag, 'id')}`);
    // The name of a trademark needs its owner.
    assert(/are trademarks or registered trademarks of <a href="https:\/\/www\.hdmi\.org\/spec\/index"[^>]*>HDMI Licensing Administrator, Inc\.<\/a>/.test(html), `35-${n}: the trademark line`);
}
for (const n of [1, 2]) check(n);
// Section 26 of 10-1 has some of the same numbers.
{
    const scope = fs.readFileSync(path.join(ROOT, 'lessons/module-10/lesson-01.html'), 'utf8').split('26. HDMI Signals (TMDS)')[1].split('<h4>')[0].replace(/&nbsp;/g, ' ');
    for (const text of [`about ${(1 / 6).toFixed(2)} ns`, `is a ${6 / 2} GHz signal`, 'one clock cycle covers 40 bits', `CEC at about ${Math.round(1000 / CEC[0][1])} bps`]) assert(scope.includes(text), '10-1, section 26: ' + text);
}
const total = { ...count };

let refused = 0;
const broken = (n, from, to, why) => { const html = lesson(n); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, html.replace(from, () => to)), why, 'accepted: ' + to); refused++; };
broken(1, 'q.push(equal ? +(q[i - 1] === d[i]) : +(q[i - 1] !== d[i]))', 'q.push(equal ? +(q[i - 1] !== d[i]) : +(q[i - 1] === d[i]))', /step 1/);
broken(1, 'equal = ones(d) > 4 || (ones(d) === 4 && !d[0])', 'equal = ones(d) > 4', /step 1/);
broken(1, 'count > 0 === more > 0', 'count > 0 !== more > 0', /step 2/);
broken(1, "['0010101011', '1101010100', '0010101010', '1101010101']", "['0010101011', '1101010100', '0010101110', '1101010101']", /control character 2/);
broken(1, 'weight = i => 1 << 7 - i', 'weight = i => 1 << i', /weights of the byte/);
broken(1, 'byte = 0x36, bits', 'byte = 0x63, bits', /places of the byte/);
broken(1, 'the source sends black as the byte 16', 'the source sends black as the byte 0', /black on a TV/);
broken(1, 'min="0" max="255" step="5"', 'min="0" max="255" step="1"', /too many steps/);
broken(1, 'min="0" max="255" step="5"', 'min="0" max="255" step="15"', /slider cannot be set to 170/);
broken(1, 'They have 5 level changes', 'They have 6 level changes', /changes named below the lanes/);
broken(1, 'data-step="10"', 'data-step="9"', /does not begin at the ninth bit/);
broken(1, ' data-step="10"', '', /does not begin at the ninth bit/);
broken(1, "guard = list('1100110010')", "guard = list('0100110011')", /end of the border on HDMI/);
broken(1, 'd2 = 14.6, x2 = 14, at', 'd2 = 7.4, x2 = 14, at', /tmds-guard/);
broken(1, 'run = [...control, ...guard, ...guard, ...dark]', 'run = [...control, ...control, ...guard, ...dark]', /end of the border on HDMI/);
broken(1, 'dark = step2(step1(16), 0)', 'dark = step2(step1(0), 0)', /end of the border on HDMI/);
broken(1, 'w = 1920 * k', 'w = 2000 * k', /visible width/);
broken(1, '3.564, 4.455, y,', '3.564, 4.2, y,', /rate bar 2/);
broken(1, 'const CEC = { start: [3.7, 4.5], 0: [1.5, 2.4], 1: [0.6, 2.4] };', 'const CEC = { start: [3.7, 4.5], 0: [1.5, 2.4], 1: [0.8, 2.4] };', /CEC bit 1/);
broken(1, "['0x36', [0, 0, 1, 1, 0, 1, 1, 0], 1,", "['0x36', [0, 0, 1, 1, 0, 1, 1, 1], 1,", /not standby/);
broken(1, 'H${a + 1.5 * k} V${y}`', 'H${a + 1.2 * k} V${y}`', /ACK bit a 0/);
broken(1, 'tau = C => 2 * C / 1000', 'tau = C => 1.5 * C / 1000', /rise with/);
broken(1, 'pointer: 0x20, data: 0x03', 'pointer: 0x20, data: 0x01', /study-35-1-d2/);
broken(1, 'expected: 76.5,', 'expected: 72,', /study-35-1-p3/);
broken(1, 'data-kind="predict" data-answer="c"', 'data-kind="predict" data-answer="a"', /the right option of question 1/);
broken(1, 'data-preset="No display answers"', 'data-preset="No display"', /button without a preset/);
broken(2, "'3840 × 2160': [3840, 2160, 4400, 2250, [30, 60, 120]]", "'3840 × 2160': [3840, 2160, 3840, 2160, [30, 60, 120]]", /calculator|label/);
broken(2, 'tmds: characters * 30 / 1000', 'tmds: characters * 24 / 1000', /calculator at/);
broken(2, "/ 8 / (format === '4:2:0' ? 2 : 1), dot", '/ 8, dot', /calculator/);
broken(2, "low: w * h * hz * dot / 1e9 * 18 / 16", "low: w * h * hz * dot / 1e9 * 10 / 8", /calculator/);
broken(2, '(limit === 18 ? 600 : 340)', '(limit === 18 ? 590 : 340)', /verdicts/);
broken(2, "format === '4:2:2' ? 24 : 1.5 * bits", "format === '4:2:2' ? 2 * bits : 1.5 * bits", /calculator/);
broken(2, "['2.1 (2017)', 48]", "['2.1 (2017)', 42]", /version 1|label/);
// AMD's rules: the ratio as a whole number, a wrong border, no tolerance, and each of the other limits.
const ratio = "ratio = (format === '4:2:2' ? 8 : bits) / 8 /", wrong = /the verdicts|need with FRL|rules for FRL/;
broken(2, ratio, "ratio = Math.floor((format === '4:2:2' ? 8 : bits) / 8) /", wrong);
broken(2, 'border = Math.ceil((W - w) * ratio)', 'border = Math.ceil(w * ratio)', wrong);
broken(2, 'border / room <= line * (W - w) / W', 'border / room <= line * w / W', wrong);
broken(2, 'quiet = Math.max(0, Math.trunc((W - w) * ratio', 'quiet = Math.max(0, Math.trunc(W * ratio', wrong);
broken(2, '+ extra <= 1.01', '+ extra <= 1', wrong);
broken(2, '/ line) <= 400', '/ line) <= 500', wrong);
broken(2, 'quiet * 7 / 8 - 4', 'quiet * 3 / 4 - 4', wrong);
broken(2, 'border >= 32 * packets + 32 && ', '', wrong);
broken(2, 'A.line(X(n.frl), y2(0) - 4, X(n.frl), y2(5) + 18', 'A.line(X(n.high), y2(0) - 4, X(n.high), y2(5) + 18', /need with FRL/);
broken(2, '${show(n.high)} Gbit/s with the full border.', '${show(n.tmds)} Gbit/s with the full border.', /two limits/);
broken(2, 'framing add about 2%', 'framing add about 5%', /share of error correction/);
broken(2, 'now needs about 19 Gbit/s', 'now needs about 17 Gbit/s', /names the wrong rates/);
broken(2, 'so 14.4 Gbit/s is left', 'so 16 Gbit/s is left', /what TMDS leaves/);
broken(2, 'already need more than 26 Gbit/s', 'already need more than 33 Gbit/s', /last question/);
broken(2, "A.rect(5 + 2 * 62.4, cy - 18, w, 36, { color: K.warn", "A.rect(5 + 2 * 62.4, cy - 24, w, 48, { color: K.warn", /frame of the sound bar/);
broken(2, "A.text(67, cy + 4, 'at most 18 Gbit/s'", "A.text(160, cy + 4, 'at most 18 Gbit/s from end to end'", /label/);
broken(2, '(to - t > 3 ? A.text(', '(to - t > 4 ? A.text(', /picture 5/);
broken(2, "A.text(X(48) + 6, y + 6, '10 bits'", "A.text(X(b) + 6, y + 6, '10 bits'", /dashed line crosses a word/);
broken(2, '<tr><td>5</td><td>4 × 10</td><td>40</td></tr>', '<tr><td>5</td><td>4 × 10</td><td>42</td></tr>', /table of the FRL rates/);
broken(2, 'Math.ceil(t / tick) * tick', 'Math.round(t / tick) * tick', /next refresh/);
broken(2, 'bytes: [0x30, 0x02]', 'bytes: [0x40, 0x02]', /why the TV stops|study-35-2-d1/);
broken(2, "id: 'study-35-2-d1',\n        question: 'Which number do the upper four bits of the first data byte give?',\n        expected: 3, tolerance: 0.005", "id: 'study-35-2-d1',\n        question: 'Which number do the upper four bits of the first data byte give?',\n        expected: 3, tolerance: 0.4", /accepts the number next/);
broken(2, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="b"', /the right option of question 2/);

console.log(`PASS - lessons 35-1 and 35-2: ${characters.size} TMDS characters, ${total.bytes} bytes in the lab, ${total.settings} settings of the calculator, ${total.drawings} drawings, ${total.answers} answers worked out again, ${total.links} links. ${refused} planted mistakes refused.`);

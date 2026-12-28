'use strict';
// Module 36, lessons 5 to 7: the first quarter of a second, the timetable of the cable, and the bytes in which a device describes itself.
// Limits, extra bytes, tables and class numbers are typed a second time, with the page of the standard beside them. The pages are read through their drawings.
// 1. 36-5: every device with every fault. The levels are read from the drawn lines on the drawn time axis and compared with a second model. The eight bytes of each request are taken apart by a parser of its own. The chirps are measured.
// 2. 36-6: every set of devices, in two orders and at both rates. The bars are measured, turned back into bytes and compared with a second way to fill the rows. Every packet that can be damaged.
// 3. 36-7: the drawn bytes are read row by row, joined, cut again by a second parser, and every sentence is compared with what this parser finds. Both directions of the highlight.
// 4. Answers, links, the right option of each choice question, and the text that stands on the page before a script runs.
// Planted mistakes have to be refused.
// node tools/test-usb-protocol.js --browser also uses the labs in a real browser at three widths. At 390 by 664 pixels the answer to a tap has to be on the screen, and so has the reason under each option of a choice question.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const { createLessonContext, extractScripts } = require('./validate-schematics');
const { faults } = require('./test-grid-figures');

const ROOT = path.join(__dirname, '..'), LESSONS = [5, 6, 7], lesson = n => fs.readFileSync(path.join(ROOT, `lessons/module-36/lesson-0${n}.html`), 'utf8').replace(/\r/g, '');
const near = (a, b, why, eps = 1e-6) => assert(Math.abs(a - b) <= eps * Math.max(1, Math.abs(b)), `${why}: ${a}, not ${b}`);
const comma = v => String(Math.round(v)).replace(/\B(?=(\d{3})+$)/g, ','), hex = (v, n = 2) => v.toString(16).toUpperCase().padStart(n, '0');
/* The value of one or two bytes, worked out from the written digits: the last one counts ones, the one before it sixteens, and the high byte counts steps of 256. */
function worked(v) {
    const digits = hex(v, v > 255 ? 4 : 2), terms = [[parseInt(digits.slice(0, -2) || '0', 16), 256], [parseInt(digits.at(-2), 16), 16], [parseInt(digits.at(-1), 16), 1]].filter(([n]) => n); assert.equal(terms.reduce((a, [n, w]) => a + n * w, 0), v);
    return terms.length === 1 && terms[0][1] === 1 ? String(v) : terms.map(([n, w]) => w === 1 ? String(n) : `${n} × ${w}`).join(' + ') + ' = ' + comma(v);
}
const literal = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// ---------------------------------------------------------------- the page
function open(html) {
    const { context, document } = createLessonContext(html), tasks = {}, host = id => document.getElementById(id), all = [];
    context.keepTask = (id, o) => { assert(!tasks[id], id + ' appears twice'); tasks[id] = o; };
    // Without frames, each picture is complete right after the tap.
    vm.runInContext('ExerciseWidget = function (id, o) { keepTask(id, o); }; requestAnimationFrame = undefined;', context);
    for (const script of extractScripts(html)) vm.runInContext(script, context);
    for (const [, id] of html.matchAll(/ id="([^"]+)"/g)) all.push(id);
    const find = (id, el) => { for (const c of el.children || []) { if (c.id === id) return c; const deeper = find(id, c); if (deeper) return deeper; } return null; };
    const button = id => { for (const top of all) { const el = find(id, host(top)); if (el) return el; } if (all.includes(id)) return host(id); throw new Error('no button ' + id); };
    return { tasks, host, context, button, press: id => { const b = button(id); assert(!b.disabled, id + ' is locked'); b.dispatchEvent({ type: 'click' }); }, on: id => button(id).getAttribute('aria-pressed') === 'true', text: id => host(id).textContent, svg: id => host(id).innerHTML,
        pick: (id, what) => host(id).dispatchEvent({ type: 'click', target: { closest: () => ({ getAttribute: () => what }) } }) };
}
const attr = (tag, name) => (new RegExp(` ${name}="([^"]*)"`).exec(tag) || [])[1];
const marked = (html, name, tag) => [...html.matchAll(new RegExp(`<${tag}\\b[^>]*data-mark="${name.replace(/[+]/g, '\\+')}"[^>]*>`, 'g'))].map(m => m[0]);
const boxes = (html, name) => marked(html, name, 'rect').map(t => Object.fromEntries(['x', 'y', 'width', 'height'].map(k => [k, Number(attr(t, k))])));
const words = (html, name) => [...html.matchAll(new RegExp(`<text\\b[^>]*data-mark="${name}"[^>]*>([^<]*)<`, 'g'))].map(m => m[1]);
const word = (html, name, why) => { const found = words(html, name); assert.equal(found.length, 1, `${why}: ${found.length} labels ${name}`); return found[0]; };
const points = (html, name, why) => { const found = marked(html, name, 'path'); assert.equal(found.length, 1, `${why}: ${found.length} lines ${name}`); return [...attr(found[0], 'd').matchAll(/(-?[\d.]+) (-?[\d.]+)/g)].map(m => [Number(m[1]), Number(m[2])]); };
let count;
const looks = (svg, why) => { assert.deepEqual(faults(svg), [], why + ': labels'); count.drawings++; };
const plainText = html => html.split('<script>')[0].replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
const says = (html, list) => { const plain = plainText(html); for (const s of list) assert(plain.includes(s), 'the text does not say: ' + s); };
const table = (html, head) => { const t = html.split('<table').slice(1).map(s => s.split('</table>')[0]).find(s => s.includes(head)); assert(t, 'no table with ' + head); return [...t.split('<tbody>')[1].matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td(?: [^>]*)?>([\s\S]*?)<\/td>/g)].map(c => c[1].replace(/<[^>]+>/g, ''))); };
/* The time that belongs to a place on the drawn axis, from its ticks and their numbers. */
function axis(svg, why) {
    const ticks = marked(svg, 'tick', 'line').map(t => Number(attr(t, 'x1'))), names = words(svg, 'tick-name').map(Number); assert(ticks.length === names.length && ticks.length > 3, why + ': the axis');
    const step = (names.at(-1) - names[0]) / (ticks.at(-1) - ticks[0]); ticks.forEach((x, i) => near(names[0] + (x - ticks[0]) * step, names[i], why + ': a tick is not in its place', 0.002));
    return x => names[0] + (x - ticks[0]) * step;
}
/* The level at a moment, from the corners of a drawn line. A line with a slope or a step backward is refused. */
function levels(pts, time, volts, why) {
    pts.forEach(([x, y], i) => { if (i) { const [a, b] = pts[i - 1]; assert(Math.abs(x - a) < 0.01 || Math.abs(y - b) < 0.01, why + ': a slope'); assert(x >= a - 0.01, why + ': a step back in time'); } });
    return { from: time(pts[0][0]), to: time(pts.at(-1)[0]), at: t => { for (let i = 1; i < pts.length; i++) if (time(pts[i][0]) >= t && pts[i][0] > pts[i - 1][0] + 0.01) return volts(pts[i][1]); return volts(pts.at(-1)[1]); }, edges: pts.flatMap(([x, y], i) => i && Math.abs(x - pts[i - 1][0]) < 0.01 && Math.abs(y - pts[i - 1][1]) > 0.01 ? [{ t: time(x), v: volts(y) }] : []) };
}

// ---------------------------------------------------------------- requests: USB 2.0, Tables 9-2 to 9-5 (p. 248 to 251)
const CODES = { 5: 'address', 6: 'read', 9: 'choose' };
function request(bytes) {
    assert.equal(bytes.length, 8, 'a request has eight bytes'); const [type, code, v0, v1, i0, i1, l0, l1] = bytes;
    assert(CODES[code], 'an unknown request ' + code); const r = { kind: CODES[code], fromDevice: type >> 7 === 1, value: v0 + 256 * v1, index: i0 + 256 * i1, most: l0 + 256 * l1 };
    assert.equal(type & 0x7F, 0, 'a request to the device itself, as the standard defines it'); assert.equal(r.fromDevice, r.kind === 'read', 'the direction'); assert.equal(r.index, 0); assert.equal(r.most > 0, r.fromDevice, 'the length');
    if (r.kind === 'read') { r.descriptor = v1; r.number = v0; assert([1, 2].includes(v1), 'a descriptor of kind ' + v1); }
    return r;
}

// ---------------------------------------------------------------- the timetable: USB 2.0, Tables 5-1 to 5-10 (p. 41 to 55)
/* Bytes of a frame of 1 ms and of a microframe of 125 µs. Reserved at most: p. 47. */
const ROW = { 12: { bytes: 1500, share: 0.9, inMs: 1 }, 480: { bytes: 7500, share: 0.8, inMs: 8 } };
/* The extra bytes of one transaction: interrupt Tables 5-7 and 5-8, isochronous 5-4 and 5-5, bulk 5-9 and 5-10. The largest packet of each kind. */
const EXTRA = { 12: { interrupt: 13, iso: 9, bulk: 13 }, 480: { interrupt: 55, iso: 38, bulk: 55 } }, LARGEST = { 12: { iso: 1023, isoPackets: 1, bulk: 64 }, 480: { iso: 1024, isoPackets: 3, bulk: 512 } };
/* What the lesson says about the devices, in bytes per millisecond. */
const NEEDS = { mouse: { kind: 'interrupt', report: 8, perMs: 8 }, phones: { kind: 'iso', perMs: 48 * 2 * 2 }, studio: { kind: 'iso', perMs: 192 * 3 * 2 }, camera: { kind: 'iso', perMs: 800 * 600 * 2 * 25 / 1000 }, second: { kind: 'iso', perMs: 800 * 600 * 2 * 25 / 1000 }, drive: { kind: 'bulk' } };
const NAMES = { mouse: 'mouse', phones: 'headphones', studio: 'studio sound', camera: 'camera', second: 'second camera', drive: 'drive' };
/* The packets of a device in row i, with their extra bytes. null: they do not fit into the packets of one endpoint. A real computer plans with 7/6 of the data, for the zeros behind six ones (USB 2.0, 5.11.3, p. 63 to 65). The bars leave these zeros out, as Tables 5-1 to 5-10 do. */
function packets(id, cable, i, zeros = 1) {
    const d = NEEDS[id], extra = EXTRA[cable][d.kind]; if (d.kind === 'interrupt') return i % ROW[cable].inMs ? [] : [d.report * zeros + extra];
    // The computer reserves room for the size that the endpoint announces, so all its packets in a row have this size (USB 2.0, p. 271).
    const need = d.perMs / ROW[cable].inMs, { iso, isoPackets } = LARGEST[cable], many = Math.ceil(need / iso); return many > isoPackets ? null : Array(many).fill(need / many * zeros + extra);
}
function timetable(cable, order, zeros = 1) {
    const { bytes, share } = ROW[cable], accepted = [], refused = {}, sum = (ids, i) => ids.flatMap(id => packets(id, cable, i, zeros)).reduce((a, b) => a + b, 0);
    for (const id of order.filter(id => id !== 'drive')) { if (!packets(id, cable, 0)) refused[id] = NEEDS[id].perMs / ROW[cable].inMs; else if (sum([...accepted, id], 0) > bytes * share) refused[id] = sum([...accepted, id], 0); else accepted.push(id); }
    const rows = Array.from({ length: 8 }, (_, i) => { const own = sum(accepted, i); let drive = 0; if (order.includes('drive')) while (own + (drive + 1) * (LARGEST[cable].bulk + EXTRA[cable].bulk) <= bytes) drive++; return { own, drive }; });
    return { accepted, refused, rows, drivePerMs: rows.reduce((a, r) => a + r.drive, 0) * LARGEST[cable].bulk / (8 / ROW[cable].inMs) };
}
const rate = perMs => perMs < 1000 ? comma(perMs) + ' kB/s' : String(Number((perMs / 1000).toPrecision(3))) + ' MB/s';

// ---------------------------------------------------------------- descriptors: USB 2.0, Tables 9-8 to 9-13 (p. 262 to 271). HID 1.11, p. 22. Group: 8 bytes, Linux ch9.h
const FIELDS = { 1: [['length', 1], ['kind', 1], ['usb', 2], ['class', 3], ['packet0', 1], ['maker', 2], ['product', 2], ['version', 2], ['strings', 3], ['configurations', 1]], 2: [['length', 1], ['kind', 1], ['total', 2], ['interfaces', 1], ['number', 1], ['name', 1], ['power', 1], ['current', 1]], 4: [['length', 1], ['kind', 1], ['number', 1], ['setting', 1], ['endpoints', 1], ['class', 3], ['name', 1]], 5: [['length', 1], ['kind', 1], ['address', 1], ['type', 1], ['size', 2], ['interval', 1], ['sound', 2]], 11: [['length', 1], ['kind', 1], ['first', 1], ['count', 1], ['class', 3], ['name', 1]], 33: [['length', 1], ['kind', 1], ['version', 2], ['country', 1], ['count', 1], ['report', 3]] };
const LONG = { 1: [18], 2: [9], 4: [9], 5: [7, 9], 11: [8], 33: [9] };
/* Class numbers: usb.org/defined-class-codes, HID 1.11 p. 8 and 9, Linux audio.h, cdc.h and storage.h, and the example of Microsoft for a camera with a group. */
const CLASSES = { '01 01 00': /controls of a sound card/, '01 02 00': /music/, '02 02 01': /serial port/, '03 00 00': /input device/, '03 01 01': /simple keyboard/, '08 06 50': /drive/, '0A 00 00': /characters of the serial port/, '0E 01 00': /controls of a camera/, '0E 02 00': /pictures of a camera/, '0E 03 00': /a camera/ };
/* Microsoft, USB device class drivers included in Windows (2025), and the names in the Linux sources. */
const DRIVERS = { '01': ['Usbaudio.sys', 'snd-usb-audio'], '02': ['Usbser.sys', 'cdc_acm'], '03': ['Hidusb.sys', 'usbhid'], '08': ['Usbstor.sys', 'usb-storage'], '0E': ['Usbvideo.sys', 'uvcvideo'] };
function parse(bytes) {
    const out = []; for (let at = 0; at < bytes.length;) { const long = bytes[at], kind = bytes[at + 1]; assert(LONG[kind] && LONG[kind].includes(long), `a descriptor of kind ${kind} with ${long} bytes`); assert(at + long <= bytes.length, 'the last descriptor is cut off'); const f = {}; let i = at; for (const [name, size] of FIELDS[kind]) if (i < at + long) { f[name] = bytes.slice(i, i + size); i += size; } out.push({ kind, at, bytes: bytes.slice(at, at + long), f }); at += long; } return out;
}
const num = list => list.reduce((v, b, i) => v + b * 256 ** i, 0), raw = list => list.map(v => hex(v)).join(' ');

// ---------------------------------------------------------------- the three lessons
/* Byte 8 of the device descriptor, in the same words in all lessons. USB 2.0, p. 263: the maximum packet size for endpoint zero. */
const ENDPOINT0 = 'the size of the largest packet for requests (endpoint 0)';
const checks = {
    5(page, html) {
        const DEVICE = { mouse: { name: 'mouse', line: 'D−', rate: '1.5 Mbit/s', need: 0.1 }, phones: { name: 'headphones', line: 'D+', rate: '12 Mbit/s', need: 0.1 }, drive: { name: 'drive', line: 'D+', rate: '480 Mbit/s', need: 0.5 } };
        const ORDER = ['read', 'address', 'read', 'read', 'choose']; let limits;
        for (const id of Object.keys(DEVICE)) for (const fault of ['none', 'open', 'silent', 'weak']) {
            const d = DEVICE[id], why = `${d.name}, ${fault}`, fast = id === 'drive' && fault !== 'silent'; page.press('plug-reset'); page.press('plug-' + id); page.press('plug-' + fault);
            // A fault begins one step before the end. From there, Back leads to the first step, and the whole recording is read from there.
            if (fault !== 'none') { assert(!page.button('plug-next').disabled, why + ': the fault begins at the end'); page.press('plug-next'); assert(page.button('plug-next').disabled, why + ': the fault does not begin one step before the end'); for (let i = 0; !page.button('plug-back').disabled; i++) { assert(i < 20, why + ': Back has no end'); page.press('plug-back'); } }
            assert(page.button('plug-back').disabled, why + ': Back at the start'); assert(page.text('plug-result').includes(`The 5 V contact of the ${d.name} touches nothing yet`), why); let before = -Infinity, last = null, asked = [], answers = [];
            for (let step = 0; ; step++) {
                assert(step < 20, why + ': no end'); const svg = page.svg('plug-view'), at = `${why}, step ${step + 1}`, text = page.text('plug-result'); looks(svg, at); count.steps++;
                const time = axis(svg, at), now = time(Number(attr(marked(svg, 'now', 'line')[0], 'x1'))); assert(now > before, at + ': time goes back'); before = now;
                const read = name => { const pts = points(svg, 'trace ' + name, at), base = pts[0][1]; return levels(pts, time, y => (base - y) / 22 * (name === '5 V' ? 5 : 3.3), at); }, power = read('5 V'), lines = { 'D+': read('D+'), 'D−': read('D−') }, own = lines[d.line], other = lines[d.line === 'D+' ? 'D−' : 'D+'];
                for (const l of [power, own, other]) { near(l.to, now, at + ': a line ends somewhere else than now', 0.005); assert(l.from < 0); }
                // Nothing of the future may stand in the picture.
                for (const name of ['message D+', 'message D−']) for (const b of boxes(svg, name)) assert(time(b.x) < now + 1, at + ': a message of the future');
                assert(power.edges.length <= 1 && other.edges.length === 0, at + ': an edge too many'); if (power.edges.length) near(power.edges[0].v, 5, at + ': the 5 V'); own.edges.forEach((e, i) => near(e.v, i % 2 ? 0 : 3.3, at + ': the level of ' + d.line, 0.01));
                const status = Object.fromEntries(['address', 'may take', 'speed'].map(name => [name, word(svg, name, at)])), answer = word(svg, 'answer', at), buttons = [0, 1, 2, 3, 4].map(g => page.button('plug-group-' + g)), shown = buttons.map(b => b.textContent).join(' ');
                const bytes = /^[0-9A-F ]+$/.test(shown) ? shown.split(' ').map(v => parseInt(v, 16)) : null; assert.equal(buttons.some(b => b.disabled), !bytes, at + ': the buttons of the request');
                assert.deepEqual(buttons.map(b => b.textContent.split(' ').length), bytes ? [1, 1, 2, 2, 2] : [1, 1, 1, 1, 1], at + ': the groups');
                if (bytes) {
                    const r = request(bytes), number = asked.length; if (fault !== 'silent') { assert.equal(r.kind, ORDER[number], at + ': the order of the requests'); asked.push(r); } else assert.equal(r.kind, 'read');
                    // A tap on each group says what it means.
                    const meaning = [r.fromDevice ? /asks for bytes from the/ : /asks for no bytes/, { read: /the code for reading a descriptor/, address: /the code for a new address/, choose: /the code for choosing a configuration/ }[r.kind], r.kind === 'read' ? new RegExp(`number ${r.number} of kind ${r.descriptor}, which describes ${r.descriptor === 1 ? 'the whole device' : 'a configuration'}\\.$`) : new RegExp(`${r.kind === 'address' ? 'the new address is' : 'this is configuration'} ${r.value}\\.$`), /does not need them/, r.most ? new RegExp(`up to ${literal(worked(r.most))} bytes\\.$`) : /No bytes follow/];
                    meaning.forEach((want, g) => { page.press('plug-group-' + g); const told = page.text('plug-result'), group = buttons[g].textContent; assert(new RegExp('(?:is|are) ' + group + '[.,]').test(told) && want.test(told), `${at}: "${group}" is explained as "${told}"`); assert(page.on('plug-group-' + g), at + ': the tapped bytes'); page.press('plug-group-' + g); count.groups++; });
                    assert.equal(page.text('plug-result'), text, at + ': a second tap does not bring the sentence back');
                    if (fault === 'silent') assert.equal(answer, 'no answer', at);
                    else if (!r.fromDevice) assert.equal(answer, 'answer: done, no bytes', at);
                    else { const got = answer.replace(/^answer: /, '').replace(/ …$/, '').split(' ').map(v => parseInt(v, 16)); assert(got.length <= r.most && got[1] === r.descriptor && r.most === { 0: 8, 2: 18, 3: 255 }[number], at + ': the answer'); if (number < 3) assert(text.includes(r.most + ' bytes'), at + ': the length in the sentence'); if (number === 0) { assert.equal(got.length, 8, at); assert(!answer.endsWith('…'), at); } else assert(answer.endsWith(' …'), at); if (number === 3) assert(text.includes(`The last byte shown, ${hex(got[8])}, means ${worked(got[8])} steps of 2 mA, or ${got[8] * 2 / 1000} A.`), at + ': the byte for the current'); answers.push(got); }
                    if (r.kind === 'address') { assert.equal(status.address, String(r.value), at); assert(text.includes(`address ${r.value}.`), at); }
                } else assert.equal(answer, 'no message', at);
                const addressed = asked.find(r => r.kind === 'address'), chosen = asked.some(r => r.kind === 'choose'), ready = own.edges.length >= 2 && (fast || own.edges.length === 3);
                assert.equal(status.address, addressed ? String(addressed.value) : ready && now > 199.5 ? '0' : 'none', at + ': the address'); assert.equal(status['may take'], `${!power.edges.length ? 0 : chosen ? d.need : 0.1} A`, at + ': the current');
                assert.equal(status.speed, !own.edges.length ? 'not known' : id === 'drive' && (now < 189.5 || !fast) ? '12 Mbit/s' : d.rate, at + ': the speed');
                if (id === 'drive' && Math.abs(now - 190) < 0.5) assert(text.includes(fast ? 'both sides agree on 480 Mbit/s' : 'The silent chip does not offer 480 Mbit/s.'), at + ': the speed in the sentence');
                assert(!/\b(?:1[0-9]{2}|50|10) ms\b/.test(text) || text.includes('100 ms') || text.includes('50 ms') || text.includes('10 ms'), at);
                last = { own, now, svg, text, answer, status }; if (page.button('plug-next').disabled) break; page.press('plug-next');
            }
            const sent = boxes(last.svg, 'message ' + d.line).length, numbers = words(last.svg, 'number'); assert.equal(numbers.length, sent, why + ': the numbers of the messages'); assert.deepEqual(numbers, Array.from({ length: sent }, (_, i) => String(i + 1)), why);
            assert.equal(sent, fault === 'open' ? 0 : fault === 'silent' ? 3 : fault === 'weak' && d.need > 0.1 ? 4 : 5, why + ': the messages');
            // The sequence of the standard: attach at most 100 ms, wait at least 100, reset at least 50, ready at least 10. USB 2.0, p. 150 and 151.
            if (fault === 'open') assert.equal(last.own.edges.length, 0, why); else {
                const [up, down, again] = last.own.edges.map(e => e.t), back = again === undefined ? 190 : again, first = Math.min(...boxes(last.svg, 'message ' + d.line).map(b => b.x + b.width / 2)), time = axis(last.svg, why)(first);
                assert(up > 0 && up <= 100 && down - up >= 99.5 && back - down >= 49.5 && time - back >= 9.5, `${why}: ${[up, down, back, time]}`); limits = [up, down - up, back - down]; assert.equal(again === undefined, fast, why + ': the level after the reset');
                const top = boxes(last.svg, 'message ' + d.line)[0].height / 22 * 3.3; near(top, fast ? 0.4 : 3.3, why + ': the level of the messages', 0.02);
            }
            if (fault === 'none' || (fault === 'weak' && d.need === 0.1)) { assert(last.text.endsWith('and the driver can start.') && last.text.includes(`may now take ${d.need} A`), why); near(answers[2][8] * 2 / 1000, d.need, why + ': the byte for the current'); near(num(answers[2].slice(2, 4)), { mouse: 34, phones: 70, drive: 32 }[id], why + ': the length, as in 36-7'); assert.deepEqual(answers[1].slice(0, 8), answers[0], why + ': both readings'); }
            if (fault === 'weak' && d.need > 0.1) assert(last.text.includes(`or ${d.need} A.`) && last.text.endsWith('supplies only 0.1 A, so the computer stops here.'), why);
        }
        page.press('plug-reset');
        near(limits[1], 100, 'the wait', 0.01); near(limits[2], 50, 'the reset', 0.01);
        assert.deepEqual(table(html, 'What happens').map(r => r[1]), ['100 ms at most', '100 ms at least', '50 ms at least', '10 ms at least']);
        says(html, ['the device pulls its wire up after 40 ms', 'It may take 0.5 A after the last request.', 'The mouse sends no message in the first 200 ms.', 'a reset may be as short as 10 ms', `so 12 means ${worked(0x12)}`, `So 12 00 means ${num([0x12, 0])}, and 12 01 means 256 + 18 = ${num([0x12, 1])}.`, 'The last of them is ' + ENDPOINT0, 'The address on the wires can be a different one.', 'In the figure, the computer reads only 8 bytes before the device gets its address.', 'it normally begins by asking for 64 bytes', 'If the port offers 1.5 A or 3 A on the CC wire, the limits of 0.1 A and 0.5 A do not apply.']);
        assert.deepEqual(table(html, 'What it holds').map(r => r[0]), ['1', '2', '3 and 4', '5 and 6', '7 and 8']);

        // The chirps. USB 2.0, p. 153 and 154. The levels: 17.78 mA through 45 Ω, later through half of it (p. 157 and 168).
        for (const device of [12, 480]) for (const port of [12, 480]) {
            page.press('chirp-reset'); page.press('chirp-device-' + device); page.press('chirp-port-' + port); const svg = page.svg('chirp-view'), text = page.text('chirp-result'), why = `chirp ${device} and ${port}`, asks = device === 480, both = asks && port === 480; looks(svg, why);
            const time = axis(svg, why), read = name => { const pts = points(svg, 'chirp ' + name, why), base = name === 'D+' ? 76 : 140; return levels(pts, time, y => (base - y) / 15, why); }, plus = read('D+'), minus = read('D−'), full = 0.01778 * 45;
            near(plus.at(-0.1), 3.3, why + ': before the reset', 0.01); near(plus.at(0.05), 0, why); const pulses = []; let mode = null;
            for (let t = 0.0005; t < 1.999; t += 0.001) { const a = plus.at(t), b = minus.at(t); assert(!(a > 0.1 && b > 0.1), why + ': both wires are high'); const now = a > 0.1 ? 'J' : b > 0.1 ? 'K' : null, v = Math.max(a, b); if (mode && mode.kind === now && Math.abs(mode.v - v) < 0.05) mode.to = t; else { mode = { kind: now, v, from: t, to: t }; pulses.push(mode); } }
            const loud = pulses.filter(p => p.kind), who = ['device', 'port'].map(name => boxes(svg, 'who ' + name).map(b => [time(b.x), time(b.x + b.width)])[0]); assert.deepEqual(who.map(Boolean), [asks, both], why + ': who sends');
            if (!asks) { assert.equal(loud.length, 0, why); assert(text.startsWith('Both wires stay low.') && text.endsWith('12 Mbit/s.'), text); continue; }
            const long = p => p.to - p.from + 0.001, [first, ...rest] = loud; assert.equal(first.kind, 'K', why); near(first.v, full, why + ': the level of the device', 0.01); assert(first.from >= 0.0025 && first.from <= 3 && long(first) >= 1 && first.to <= 7, why + ': the pulse of the device'); near(who[0][0], first.from, why, 0.01); near(who[0][1], first.to, why, 0.01);
            if (!both) { assert.equal(rest.length, 0, why); assert(text.includes('No answer comes') && text.endsWith('12 Mbit/s.'), text); continue; }
            assert(rest[0].from - first.to <= 0.1 + 0.002, why + ': the answer comes too late'); near(who[1][0], rest[0].from, why, 0.01); rest.forEach((p, i) => { assert.equal(p.kind, i % 2 ? 'J' : 'K', why + ': the order of the pulses'); if (i < rest.length - 1) assert(long(p) > 0.0385 && long(p) < 0.0615, `${why}: a pulse of ${long(p)} ms`); if (i) assert(p.from - rest[i - 1].to < 0.0025, why + ': a pause between two pulses'); });
            const half = rest.findIndex(p => Math.abs(p.v - full / 2) < 0.01); assert(half >= 6 && rest.slice(0, half).every(p => Math.abs(p.v - full) < 0.01) && rest.slice(half).every(p => Math.abs(p.v - full / 2) < 0.01), why + ': the level after six pulses'); assert(rest[half].from - rest[5].to <= 0.5, why + ': the resistors come too late');
            assert(text.includes('port answers') && text.endsWith('Both sides go up to 480 Mbit/s.'), text);
        }
        page.press('chirp-reset');
        says(html, ['After at least six short pulses, the device switches to high speed.', 'lasts at least 1 ms, and each one from the port lasts 40 to 60 µs']);

        // The eight bytes in the player are the first request of the figure. The bus player test reads them back from the wires.
        assert(html.includes("inputs: BusPlayer.PRESETS.usb['Read 8 bytes'], controls: []"));
        const p2 = request('80 06 00 02 00 00 2C 01'.split(' ').map(v => parseInt(v, 16))); assert(page.tasks['study-36-5-p2'].question.includes('80 06 00 02 00 00 2C 01')); assert.equal(p2.descriptor, 2);
        return { 'study-36-5-p1': 100 + 100 + 50 + 10, 'study-36-5-p2': p2.most };
    },
    6(page, html) {
        const ids = Object.keys(NEEDS), sets = Array.from({ length: 64 }, (_, k) => ids.filter((_, i) => k >> i & 1)), seen = {};
        const only = order => { page.press('share-reset'); for (const id of ids) if (page.on('share-' + id)) page.press('share-' + id); for (const id of order) page.press('share-' + id); };
        for (const cable of [12, 480]) for (const set of sets) for (const order of [set, [...set].reverse()]) {
            only(order); page.press('share-' + cable); const svg = page.svg('share-view'), text = page.text('share-result'), why = `${cable} Mbit/s with ${order.map(id => NAMES[id]).join(', ') || 'nothing'}`, t = timetable(cable, order), full = ROW[cable].bytes, rows = boxes(svg, 'row'), refused = Object.keys(t.refused), last = [...order].reverse().find(id => refused.includes(id));
            assert.deepEqual(timetable(cable, order, 7 / 6).accepted, t.accepted, why + ': a real computer would decide otherwise');
            looks(svg, why); count.sets++; assert.equal(rows.length, 8, why); assert.deepEqual(words(svg, 'row number'), ['1', '8'], why + ': the numbers of the rows'); const k = rows[0].width / full;
            rows.forEach((row, i) => {
                const parts = ids.map(id => [id, boxes(svg, `${id} ${i + 1}`)]).filter(([, b]) => b.length), want = ids.filter(id => t.accepted.includes(id) && packets(id, cable, i).length); if (t.rows[i].drive) want.push('drive');
                assert.deepEqual(parts.map(p => p[0]), want, `${why}: the devices in row ${i + 1}`); let end = row.x;
                for (const [id, list] of parts) { const own = id === 'drive' ? Array(t.rows[i].drive).fill(LARGEST[cable].bulk + EXTRA[cable].bulk) : packets(id, cable, i); assert.equal(list.length, own.length, `${why}: packets of the ${NAMES[id]} in row ${i + 1}`); list.forEach((b, n) => { near(b.x, end, why + ': a gap or an overlap', 6e-4); near(b.width, own[n] * k, `${why}: the length of a packet of the ${NAMES[id]}`, 0.01); assert.equal(b.y, row.y); end = b.x + b.width; }); }
                assert(end <= row.x + row.width + 0.02, why + ': a row is too full');
                const dashed = boxes(svg, 'refused ' + (i + 1)); assert.equal(dashed.length, last ? 1 : 0, why + ': the refused device'); if (last) { near(dashed[0].x, row.x + t.rows[i].own * k, why + ': the place of the refused device', 2e-3); const need = packets(last, cable, i), sum = need ? need.reduce((a, b) => a + b, 0) : NEEDS[last].perMs / ROW[cable].inMs; near(dashed[0].width, Math.min(sum, full - t.rows[i].own) * k, why + ': the size of the refused device', 0.01); }
            });
            near((Number(attr(marked(svg, 'most', 'line')[0], 'x1')) - rows[0].x) / rows[0].width, ROW[cable].share, why + ': the limit'); assert.equal(word(svg, 'size', why), `one row: ${cable === 12 ? '1 ms' : '125 µs'}, ${comma(full)} bytes`);
            for (const id of ids) assert.equal(word(svg, 'value ' + id, why), !order.includes(id) ? 'off' : refused.includes(id) ? 'refused' : rate(id === 'drive' ? t.drivePerMs : NEEDS[id].perMs), `${why}: the rate of the ${NAMES[id]}`);
            const most = Math.max(...t.rows.map(r => r.own)), part = [];
            if (!order.length) part.push('Nothing is switched on, so all rows are empty.'); else {
                if (last) part.push(packets(last, cable, 0) ? `The ${NAMES[last]} is refused. With it, ${comma(t.refused[last])} bytes of a row would be reserved, and the limit is ${comma(full * ROW[cable].share)}.` : `The ${NAMES[last]} is refused. It needs ${comma(t.refused[last])} bytes in each row, and one packet per row holds at most 1,023.`);
                else part.push(most ? `The reserved places take ${comma(most)} of ${comma(full)} bytes in the fullest row.` : 'No place is reserved.');
                if (order.includes('drive')) part.push(`The drive gets what is left, up to ${rate(t.drivePerMs)}.`);
            }
            assert.equal(text, part.join(' '), why); seen[cable + ' ' + order.join(' ')] = t;
        }
        page.press('share-reset');
        // The answers below the figure.
        const at = key => seen[key], start = at('480 mouse phones drive'), busy = timetable(480, ['mouse', 'phones', 'drive', 'camera']), two = timetable(480, ['mouse', 'phones', 'drive', 'camera', 'second']), slow = timetable(12, ['mouse', 'phones', 'drive', 'camera', 'second', 'studio']), alone = timetable(12, ['drive']);
        says(html, [`Its rate falls from ${(start.drivePerMs / 1000).toFixed(1)} to ${rate(busy.drivePerMs)}.`, `The two cameras need ${comma(2 * packets('camera', 480, 0).reduce((a, b) => a + b))} bytes in a row, and with the mouse and the headphones ${comma(two.refused.second)}.`, `Only ${comma(7500 * 0.8)} bytes may be reserved.`, 'Switch on the studio sound too, and set the cable to 12 Mbit/s.', 'The mouse, the headphones and the drive still work. The drive gets only about 1 MB/s. The cameras and the studio sound are refused.', 'The studio sound needs 1,152.', 'At 1.5 Mbit/s, it can have only two besides endpoint 0', 'Endpoint 0 is for requests in every device.', 'for requests (endpoint 0)', 'at most 1,023 bytes', 'At most 90% of a frame or 80% of a microframe may be reserved.', 'a share kept free, 10% of a frame or 20% of a microframe', 'is 10 ms at 1.5 Mbit/s, 1 ms at 12 Mbit/s and 125 µs at 480 Mbit/s', 'up to 16 endpoints for each direction', 'only the first two kinds in the table exist', 'The camera sends 25 pictures of 800 × 600 pixels per second, with 2 bytes for each pixel.', '192,000 samples per second and 24 bits', '48,000 samples and 16 bits']);
        // "On an empty cable at 480 Mbit/s, it carries more than any other kind": the most data of each kind in one row, with the best size of a packet. At 12 Mbit/s, sound would win.
        const best = (cable, kind) => { const all = kind === 'bulk' ? [LARGEST[cable].bulk] : Array.from({ length: kind === 'iso' ? LARGEST[cable].iso : cable === 12 ? 64 : 1024 }, (_, i) => i + 1), room = ROW[cable].bytes * (kind === 'bulk' ? 1 : ROW[cable].share); return Math.max(...all.map(p => Math.floor(room / (p + EXTRA[cable][kind])) * p)); };
        says(html, ['On an empty cable at 480 Mbit/s, it carries more than any other kind.']); assert(best(480, 'bulk') > Math.max(best(480, 'iso'), best(480, 'interrupt')) && best(12, 'bulk') < best(12, 'iso'), 'the most data of each kind');
        assert.deepEqual(Object.keys(slow.refused).sort(), ['camera', 'second', 'studio'], 'the refused devices at 12 Mbit/s'); assert(slow.accepted.join() === 'mouse,phones' && Math.abs(slow.drivePerMs - 1000) < 50, 'the devices at 12 Mbit/s'); near(1 / 0.125e-3, 8000, 'questions per second');
        // The smaller second camera fits, also with the mouse and the headphones and with the planning of a real computer.
        { const size = /With (\d+) × (\d+) pixels, the second camera fits below the limit\./.exec(plainText(html)); assert(size, 'the smaller camera'); const small = size[1] * size[2] * 2 * 25 / 8000, sum = small * 7 / 6 + Math.ceil(small / 1024) * 38 + timetable(480, ['mouse', 'phones', 'camera'], 7 / 6).rows[0].own; assert(sum <= 6000, 'the smaller camera: ' + sum); }

        // One damaged packet.
        for (const kind of ['music', 'file']) for (const hit of [0, 2, 4, 6]) {
            page.press('hit-reset'); page.press('hit-' + kind); page.press('hit-' + hit); const svg = page.svg('hit-view'), text = page.text('hit-result'), why = `${kind}, packet ${hit}`; looks(svg, why); count.packets++;
            const sent = words(svg, 'sent').map(Number), arrived = words(svg, 'usable').map(Number), want = Array.from({ length: 8 }, (_, i) => kind === 'file' && hit && i >= hit ? i : i + 1); assert.deepEqual(sent, want, why + ': sent'); assert.deepEqual(arrived, want.filter((_, i) => i !== hit - 1), why + ': usable'); assert(svg.includes('>usable</text>'), why + ': the name of the third line');
            assert.deepEqual(words(svg, 'receipt'), kind === 'file' ? want.map((_, i) => i === hit - 1 ? 'none' : 'ACK') : [], why + ': receipts');
            if (kind === 'file') { assert.deepEqual(words(svg, 'file').map(Number), arrived, why); assert(arrived.every((n, i) => n === i + 1), why + ': the file has a gap'); } else {
                const wave = points(svg, 'wave', why), middle = 136, left = wave[0][0], wide = (wave.at(-1)[0] - left) / 8; for (let i = 0; i < 8; i++) { const inside = wave.filter(([x]) => x > left + i * wide + 0.5 && x < left + (i + 1) * wide - 0.5), high = Math.max(...inside.map(([, y]) => Math.abs(y - middle))); assert.equal(high < 0.1, i === hit - 1, `${why}: the sound in place ${i + 1}`); }
            }
            assert(kind === 'music' ? hit ? text === `Packet ${hit} arrives damaged. It is not sent again, and the sound has a gap of 1 ms.` : /send no receipts/.test(text) : hit ? text === `Packet ${hit} arrives damaged, so its receipt is missing. The computer sends it again. The file has no gap, and packet 8 comes next.` && arrived.at(-1) === 7 : /a receipt \(ACK\) for each one/.test(text), why + ': ' + text);
        }
        page.press('hit-reset');
        assert.deepEqual(table(html, 'Damaged packet').map(r => [r[0].split(',')[0], r[2]]), [['Control', 'sent again'], ['Interrupt', 'sent again'], ['Isochronous', 'lost'], ['Bulk', 'sent again']]);
        const file = alone.rows[0].drive, one = LARGEST[12].bulk + EXTRA[12].bulk, told = page.tasks['study-36-6-p3'].solution; assert(told.includes(`${file} × ${one} = ${comma(file * one)}`) && told.includes(`the ${rate(alone.drivePerMs)} that the figure shows`), 'the solution with the whole packets');
        return { 'study-36-6-p1': 96000 / 1000 * 24 / 8 * 2, 'study-36-6-p2': 1920 * 1080 * 2 * 30 / 1e6, 'study-36-6-p3': file * LARGEST[12].bulk };
    },
    7(page, html) {
        const FAST = ['drive', 'camera'], names = { keyboard: 'keyboard', drive: 'drive', phones: 'headphones', camera: 'camera', serial: 'serial adapter' }, totals = {};
        /* The rows of bytes as they are drawn, from the top and from the left. */
        const rowsOf = svg => { const all = [...svg.matchAll(/<text\b([^>]*)data-mark="byte"[^>]*>([^<]*)</g)].map(m => ({ x: Number(attr(' ' + m[1], 'x')), y: Number(attr(' ' + m[1], 'y')), v: parseInt(m[2], 16), s: m[2] })), rows = new Map(); for (const b of all) { assert(/^[0-9A-F]{2}$/.test(b.s), 'a byte is written as ' + b.s); rows.set(b.y, [...(rows.get(b.y) || []), b]); } return [...rows].sort((a, b) => a[0] - b[0]).map(([, r]) => r.sort((a, b) => a.x - b.x)); };
        for (const id of Object.keys(names)) {
            page.press('read-reset'); page.press('read-' + id); const svg = page.svg('read-view'), rows = rowsOf(svg), bytes = rows.flat().map(b => b.v), lines = parse(bytes), fast = FAST.includes(id), why = names[id]; looks(svg, why); assert.equal(page.text('read-result'), 'Nothing is selected yet.');
            // One device descriptor of 18 bytes on two rows, one configuration, and every other descriptor on a row of its own.
            assert.deepEqual(lines.map(l => l.kind).slice(0, 2), [1, 2], why); assert.deepEqual(rows.map(r => r.length), [8, 10, ...lines.slice(1).map(l => l.bytes.length)], why + ': the rows');
            const rest = lines.slice(1), total = rest.reduce((n, l) => n + l.bytes.length, 0), faces = lines.filter(l => l.kind === 4), first = faces.filter(l => !l.f.setting[0]); totals[id] = total;
            assert.equal(num(lines[1].f.total), total, why + ': the length of the whole description'); assert.equal(lines[1].f.interfaces[0], first.length, why + ': the number of interfaces'); assert.deepEqual(first.map(l => l.f.number[0]), first.map((_, i) => i), why); assert.equal(lines[0].f.configurations[0], 1); assert.equal(lines[1].f.number[0], 1);
            assert(lines[1].f.power[0] >> 7 === 1 && !(lines[1].f.power[0] & 0x5F), why + ': the power byte'); assert(lines[1].f.current[0] * 2 <= 500, why + ': the current'); assert([8, 16, 32, 64].includes(lines[0].f.packet0[0]) && (!fast || lines[0].f.packet0[0] === 64), why + ': the packets for requests');
            faces.forEach((l, i) => { const s = l.f.setting[0]; assert(s === 0 || (i && faces[i - 1].f.number[0] === l.f.number[0] && faces[i - 1].f.setting[0] === s - 1), why + ': the number of a setting'); });
            const ends = new Set(), group = {}, groupLines = lines.filter(l => l.kind === 11); for (const g of groupLines) for (let i = 0; i < g.f.count[0]; i++) group[g.f.first[0] + i] = g; assert.equal(raw(lines[0].f.class), groupLines.length ? 'EF 02 01' : '00 00 00', why + ': the class of the device');
            let owner = null, follow = 0; const drivers = lines.map((l, i) => {
                if (l.kind === 4) { if (owner) assert.equal(follow, owner.f.endpoints[0], why + ': the number of endpoints'); owner = l; follow = 0; }
                if (l.kind === 5) {
                    follow++; const { address: [a], type: [type], size, interval: [n], sound } = l.f, kind = type & 3, bytesOf = num(size) & 2047, more = num(size) >> 11 & 3; assert((a & 0x70) === 0 && a & 15 && !ends.has(a), why + ': the address of an endpoint'); ends.add(a); assert(kind === 1 || type < 4, why + ': the type');
                    // Largest packets: USB 2.0, p. 44 to 55. An endpoint for sound has two bytes more: Linux ch9.h. The keyboard is a slow device.
                    assert(bytesOf <= { 1: fast ? 1024 : 1023, 2: fast ? 512 : 64, 3: id === 'keyboard' ? 8 : fast ? 1024 : 64 }[kind] && (kind !== 2 || !fast || bytesOf === 512) && (fast || !more), why + ': the size of a packet'); assert(kind === 2 ? n === 0 : kind === 1 ? n >= 1 && n <= 16 : n >= (id === 'keyboard' ? 10 : 1), why + ': the interval'); assert.equal(!!sound, owner.f.class[0] === 1, why + ': an endpoint for sound'); if (kind === 1) assert(owner.f.setting[0] > 0, why + ': a reserved place in setting 0');
                }
                if (l.kind === 33) assert(owner === lines[i - 1] && owner.f.class[0] === 3, why + ': the place of the line for input devices');
                const chosen = l.kind === 11 ? l : l.kind === 1 || l.kind === 2 ? null : group[owner.f.number[0]] || owner; return chosen ? DRIVERS[hex(chosen.f.class[0])] : null;
            }); assert.equal(follow, owner.f.endpoints[0], why + ': the number of endpoints');
            const tree = l => l.kind === 1 ? 'device' : l.kind === 2 ? 'configuration' : l.kind === 11 ? 'group' : l.kind === 33 ? 'input' : l.kind === 4 ? l.f.setting[0] ? 'setting ' + l.f.setting[0] : 'interface ' + l.f.number[0] : `endpoint ${l.f.address[0] & 15} ${l.f.address[0] >> 7 ? 'in' : 'out'}`;
            assert.deepEqual(lines.map((_, i) => word(svg, 'name ' + i, why)), lines.map(tree), why + ': the names on the left');
            const depth = lines.map((_, i) => Number(attr(marked(svg, 'name ' + i, 'text')[0], 'x'))); lines.forEach((l, i) => assert.equal(depth[i], depth[0] + 7 * { 1: 0, 2: 1, 11: 2, 4: 2, 5: 3, 33: 3 }[l.kind], why + ': the place in the tree'));

            lines.forEach((l, i) => {
                const groups = FIELDS[l.kind].filter(([name]) => l.f[name]), start = l.at;
                /* Which bytes are lit, and which name. */
                const lit = () => { const now = page.svg('read-view'), chosen = boxes(now, 'chosen bytes'), all = rowsOf(now).flat(), line = boxes(now, 'chosen line'); assert.equal(line.length, 1, why + ': the name on the left'); const y = Number(attr(marked(now, 'name ' + i, 'text')[0], 'y')); assert(line[0].y < y && line[0].y + line[0].height > y, `${why}: another name than "${tree(l)}" lights up`);
                    assert.deepEqual(['driver Windows', 'driver Linux'].map(m => word(now, m, why)), drivers[i] || ['tap an interface', 'tap an interface'], `${why}, ${tree(l)}: the drivers`); return all.flatMap((b, n) => chosen.some(c => b.x > c.x && b.x < c.x + c.width && b.y > c.y && b.y < c.y + c.height) ? [n] : []); };
                page.pick('read-view', String(i)); assert.deepEqual(lit(), l.bytes.map((_, n) => start + n), `${why}, ${tree(l)}: the bytes of the line`); const said = page.text('read-result'), job = l.f.class && CLASSES[raw(l.f.class)], say = (ok, about) => assert(ok, `${why}, ${tree(l)}, ${about}: "${page.text('read-result')}"`);
                const size = l.kind === 5 && num(l.f.size), many = size && (fast && size >> 11 & 3 ? `${(size >> 11 & 3) + 1} packets of ${comma(size & 2047)} bytes` : `${size} ${size === 1 ? 'byte' : 'bytes'} per packet`), to = l.kind === 5 && (l.f.address[0] >> 7 ? 'sends to the computer' : 'receives from the computer'), sort = l.kind === 5 && ['control', 'isochronous', 'bulk', 'interrupt'][l.f.type[0] & 3];
                say({ 1: () => said.includes('These 18 bytes'), 2: () => /current/.test(said), 11: () => said.startsWith(`Interfaces ${l.f.first[0]} and ${l.f.first[0] + l.f.count[0] - 1} `) && job.test(said), 33: () => /interface above/.test(said), 4: () => l.f.setting[0] ? said.startsWith(`Setting ${l.f.setting[0]} of interface ${l.f.number[0]} has an endpoint`) && l.f.endpoints[0] === 1 && lines[i - 1].f.endpoints[0] === 0 : said.startsWith(`Interface ${l.f.number[0]} stands for`) && job.test(said), 5: () => said.startsWith(`Endpoint ${l.f.address[0] & 15} ${to}. It is a`) && said.includes(` ${sort} endpoint, with up to ${many}.`) }[l.kind](), 'the whole line');
                let place = start; groups.forEach(([name], g) => {
                    page.pick('read-view', `${i},${g}`); const own = l.f[name], text = page.text('read-result'), [a, b] = own; assert.deepEqual(lit(), own.map((_, n) => place + n), `${why}, ${tree(l)}: the bytes "${name}"`); place += own.length; count.groups++;
                    const two = `${raw(own)} is ${hex(num(own), 4)}`, plain = b => b ? /leads to a name in plain text/ : /no name in plain text/, begins = s => text.startsWith(s + ' ') || text.startsWith(s + ',') || text.startsWith(s + '.');
                    const wanted = { length: () => begins(hex(a)) && text.endsWith(`has ${worked(a)} bytes.`), kind: () => begins(hex(a)) && { 1: /whole device/, 2: /a configuration/, 4: /an interface/, 5: /an endpoint/, 11: /a group of interfaces/, 33: /an input device/ }[a].test(text), usb: () => begins(two) && text.endsWith(`USB ${b}.${a >> 4}.`), packet0: () => text === `${hex(a)} is ${ENDPOINT0}. It means ${worked(a)} bytes.`, maker: () => begins(two) && /number of the maker/.test(text), product: () => begins(two) && /gave to this product/.test(text), configurations: () => begins(hex(a)) && /one configuration/.test(text),
                        strings: () => a === 1 && b === 2 && /maker and the product in plain text/.test(text) && (own[2] ? /leads to a serial number/ : /there is no serial number/).test(text), total: () => begins(two) && text.includes(`or ${worked(total)}. `) && text.endsWith(`have ${total} bytes together.`), interfaces: () => text.endsWith(`has ${a} ${a === 1 ? 'interface' : 'interfaces'}.`), power: () => /power from the port/.test(text) && /wake the computer/.test(text) === !!(a & 0x20), current: () => begins(`${hex(a)} is ${worked(a)}`) && text.endsWith(`may take ${a * 2 / 1000} A.`),
                        name: () => plain(a).test(text), setting: () => begins(hex(a)) && (a ? /The driver chooses it/ : /starts with setting 0/).test(text), endpoints: () => (a === 0 ? /has no endpoint here/ : a === 1 ? /one endpoint belongs/ : /two endpoints belong/).test(text), first: () => begins(hex(a)) && /first interface/.test(text), country: () => a === 0 && /not made for a certain country/.test(text), report: () => own[0] === 0x22 && text.includes(`the kind 22 and ${worked(own[1] + 256 * own[2])} bytes`),
                        address: () => begins(`${hex(a)} is endpoint ${a & 15}`) && text.endsWith(to + '.') && text.includes(`The ${hex(a)[0]} in front`), type: () => begins(hex(a)) && { 1: /reserved place/, 2: /time that is left/, 3: /asks it at a fixed interval/ }[a & 3].test(text), size: () => begins(two) && (fast && num(own) >> 11 & 3 ? text.includes(`up to ${many} in each microframe`) : text.includes(`or ${worked(num(own))}. A packet has at most ${num(own) === 1 ? '1 byte' : comma(num(own)) + ' bytes'}.`)),
                        interval: () => begins(hex(a)) && (sort === 'bulk' ? text.endsWith('The computer does not ask a bulk endpoint at fixed times.') : text.endsWith(sort === 'interrupt' ? `The computer asks at least every ${worked(a)} ms.` : `There is a reserved place every ${fast ? 125 * 2 ** (a - 1) + ' µs' : 2 ** (a - 1) + ' ms'}.`)), sound: () => /Only endpoints for sound/.test(text), count: () => l.kind === 11 ? a === 2 && /two interfaces belong together/.test(text) : a === 1 && /one more description/.test(text), version: () => begins(two) && text.includes(`version ${b}.${hex(a)} of`), number: () => begins(hex(a)) && (l.kind === 2 ? /this configuration/ : /this interface/).test(text),
                        class: () => begins(raw(own)) && (l.kind === 1 ? (a ? /work together as a group/ : /a class of its own/).test(text) : job.test(text) && text.endsWith(l.kind === 4 && group[l.f.number[0]] ? 'The line “group” chooses the driver.' : 'These numbers choose the driver.')) }[name];
                    say(wanted(), name);
                });
                page.pick('read-view', `${i},${groups.length - 1}`); assert.equal(boxes(page.svg('read-view'), 'chosen bytes').length, 0, why + ': a second tap does not let go');
            });
            // Another maker changes two bytes, and the driver stays.
            const other = lines.findIndex(l => l.kind === 4); page.pick('read-view', String(other)); const shown = () => { const now = page.svg('read-view'); return [rowsOf(now).flat().map(b => b.v), word(now, 'driver Windows', why), word(now, 'driver Linux', why)]; }, one = shown(); page.press('read-other'); const two = shown(); assert.deepEqual(two.slice(1), one.slice(1), why + ': another maker, another driver'); assert.deepEqual(one[0].flatMap((v, i) => v === two[0][i] ? [] : [i]), [8, 9], why + ': the number of the maker'); assert.deepEqual([num(one[0].slice(8, 10)), num(two[0].slice(8, 10))], [0x1234, 0xABCD]); looks(page.svg('read-view'), why + ', the other maker'); count.devices++;
        }
        page.press('read-reset');
        assert.deepEqual(table(html, 'Second byte').map(r => parseInt(r[0], 16)), Object.keys(FIELDS).map(Number).sort((a, b) => a - b));
        assert.deepEqual(table(html, 'Windows').map(r => [r[0].slice(0, 2), r[1], r[2]]), Object.entries(DRIVERS).sort().map(([c, d]) => [c, ...d]));
        says(html, ['They are 03 01 01, near the end of the line for interface 0.', 'They have the class 03 for input devices', 'Only the two bytes 34 12 in the second row change.', 'the low one comes first, so 34 12 means 1234', `so 12 means ${worked(0x12)}`, '02 02 is a serial port, and 02 0D is a network adapter', 'FA is 250, and this means 0.5 A.', 'also offer 08 06 62, and then Windows uses Uaspstor.sys and Linux uses uas', 'A mouse has 01 02 in the same place.', 'The first part is the device descriptor, and it has 18 bytes. The computer fetches it with one request and the rest with another.']);
        // The three words of the figure are explained above it.
        for (const name of ['interface', 'class', 'driver']) { const at = html.indexOf(`<strong>${name}</strong>`); assert(at > 0 && at < html.indexOf('class="response-lab"'), `the word "${name}" is not explained above the figure`); }
        near(0xFA * 2 / 1000, 0.5, 'the byte FA'); const three = page.tasks['study-36-7-p2'].question.match(/07 05 81 03 08 00 04/); assert(three); const [end] = parse(three[0].split(' ').map(v => parseInt(v, 16))); assert.equal(end.f.type[0], 3);
        assert.equal(totals.keyboard, 34); return { 'study-36-7-p1': 0x64 * 2 / 1000, 'study-36-7-p2': 1000 / end.f.interval[0], 'study-36-7-p3': LONG[2][0] + 2 * (LONG[4][0] + LONG[33][0] + LONG[5][0]) };
    }
};
const CURRICULUM = fs.readFileSync(path.join(ROOT, 'assets/curriculum.js'), 'utf8');
const RIGHT = { 5: [/^It resets them one after the other$/, /^Address 0 is kept for new devices$/], 6: [/^It goes on with the next one$/, /^Choose a smaller picture$/], 7: [/^It adds a second keyboard$/, /^A driver for this product$/] };

function check(n, html = lesson(n)) {
    const page = open(html), starts = [...html.matchAll(/<p class="lab-result"[^>]*id="([^"]+)">([^<]*)<\/p>/g)].map(([, id, text]) => [id, text, page.text(id)]);
    const answers = checks[n](page, html);
    // Before a script runs, the page already has the text of the starting state.
    for (const [id, printed, real] of starts) { assert.equal(real, printed, `36-${n}: ${id} says something else at the start`); count.starts++; }
    assert.deepEqual(Object.keys(page.tasks).sort(), Object.keys(answers).sort(), `36-${n}: questions and checks do not match`);
    for (const [id, value] of Object.entries(answers)) { near(page.tasks[id].expected, value, id, 5e-4); assert(html.includes(`id="${id}"`), id + ' has no place on the page'); count.answers++; }
    const questions = [...html.matchAll(/<div class="checkpoint" data-kind="\w+" data-answer="(\w)">([\s\S]*?)<\/ol>/g)]; assert.equal(questions.length, RIGHT[n].length, `36-${n}: choice questions`);
    questions.forEach(([, key, body], i) => { const right = new RegExp(`<li data-k="${key}">([^<]*)`).exec(body)[1].trim(); assert(RIGHT[n][i].test(right), `36-${n}: the right option of question ${i + 1} is "${right}"`); });
    for (const [, m, l] of html.matchAll(/href="#module-(\d+)\/lesson-(\d+)"/g)) { assert(fs.existsSync(path.join(ROOT, `lessons/module-${m.padStart(2, '0')}/lesson-${l.padStart(2, '0')}.html`)), `36-${n}: no lesson ${m}-${l}`); count.links++; }
    assert(html.includes('<p>USB Type-C and USB-C are registered trademarks of USB Implementers Forum.</p>'), `36-${n}: the trademark line`); assert(!/<img\b/.test(html), `36-${n}: a picture file`); assert(CURRICULUM.includes(`title: '${/<h2>([^<]*)<\/h2>/.exec(html)[1]}'`), `36-${n}: the list of lessons has another title`);
    assert.equal(html.split('Further study')[0].split('USB-C').length, 2, `36-${n}: the oval plug is called USB-C once`);
}
const zero = () => ({ drawings: 0, steps: 0, groups: 0, sets: 0, packets: 0, devices: 0, answers: 0, links: 0, starts: 0 });
count = zero(); for (const n of LESSONS) check(n);
const total = count; count = zero();

// ---------------------------------------------------------------- the moving picture of 36-5
/* While the recording runs on to a new moment, the picture ends at the moment of the frame, and the last frame is the picture without movement. */
{
    const html = lesson(5), page = open(html), frames = []; page.context.keepFrame = f => { frames.push(f); return frames.length; }; vm.runInContext('requestAnimationFrame = f => keepFrame(f); cancelAnimationFrame = () => {};', page.context);
    page.press('plug-next'); frames.length = 0; page.press('plug-next'); const done = page.svg('plug-view'), at = () => { const s = page.svg('plug-view'); return axis(s, 'the movement')(Number(attr(marked(s, 'now', 'line')[0], 'x1'))); }, seen = []; assert.equal(frames.length, 1, 'no movement');
    for (let t = 1000; frames.length && t < 4000; t += 50) { frames.shift()(t); seen.push(at()); } near(seen[0], 0, 'the first frame', 0.01); assert(seen.length > 4 && seen.every((v, i) => !i || v > seen[i - 1]), 'the recording does not run on'); near(seen.at(-1), 40, 'the last frame', 0.01); assert.equal(page.svg('plug-view'), done, 'the last frame is another picture');
}

let refused = 0;
const broken = (n, from, to, why) => { const html = lesson(n); assert.equal(html.split(from).length, 2, 'planted mistake not placed: ' + from); assert.throws(() => check(n, html.replace(from, () => to)), why, 'accepted: ' + to); refused++; };
broken(5, 'const ATTACH = 40, WAIT = 100, HOLD = 50, READY = 10', 'const ATTACH = 40, WAIT = 80, HOLD = 50, READY = 10', /step|mouse, none/);
broken(5, 'const ATTACH = 40, WAIT = 100, HOLD = 50, READY = 10', 'const ATTACH = 40, WAIT = 100, HOLD = 20, READY = 10', /mouse, none/);
broken(5, "const own = d.slow ? 'D−' : 'D+'; high[own]", "const own = d.slow ? 'D+' : 'D−'; high[own]", /an edge too many/);
broken(5, "if (!fast) high[own].push([FREE, 3.3]);", "high[own].push([FREE, 3.3]);", /drive, none/);
broken(5, 'top = fast ? 0.4 : 3.3', 'top = 3.3', /the level of the messages/);
broken(5, '[0, 5, 5, 0, 0, 0, 0, 0]', '[0, 5, 7, 0, 0, 0, 0, 0]', /step 8/);
broken(5, '[0x80, 6, 0, 1, 0, 0, 18, 0]', '[0x80, 6, 0, 1, 0, 0, 0, 18]', /the answer|step 9/);
broken(5, '[0x80, 6, 0, 2, 0, 0, 0xFF, 0]', '[0x80, 6, 2, 0, 0, 0, 0xFF, 0]', /a descriptor of kind 0/);
broken(5, '[0, 9, 1, 0, 0, 0, 0, 0]]', '[0, 5, 1, 0, 0, 0, 0, 0]]', /the order of the requests/);
broken(5, "low = v[2], most = v[6] + 256 * v[7]", "low = v[2], most = v[7] + 256 * v[6]", /is explained as/);
broken(5, "so the answer may have up to ${sum(most)} bytes.`", "so the answer may have up to ${sum(most + 1)} bytes.`", /is explained as/);
broken(5, "need: 0xFA, first: 0x40", "need: 0x7D, first: 0x40", /drive, none|the current/);
broken(5, "length: 0x46 }", "length: 0x55 }", /the length, as in 36-7/);
broken(5, "if (fault === 'weak' && need > 0.1) return list;", '', /the messages|the current/);
broken(5, "const seen = high[name].filter(([t]) => t <= now)", "const seen = high[name].filter(([t]) => t <= 500)", /somewhere else than now|a step back|drawn/);
broken(5, "{ request: 1, answer: [], address: '5' }", "{ request: 1, answer: [] }", /step 8/);
broken(5, 'const FROM = 0.1, TO = 1.2', 'const FROM = 0.1, TO = 0.9', /the pulse of the device|the answer comes too late/);
broken(5, 'ANSWER = 1.25, PULSE = 0.05', 'ANSWER = 1.25, PULSE = 0.1', /a pulse of/);
broken(5, 'ANSWER = 1.25, PULSE = 0.05', 'ANSWER = 1.45, PULSE = 0.05', /the answer comes too late/);
broken(5, 'JOIN = ANSWER + 8 * PULSE', 'JOIN = ANSWER + 4 * PULSE', /the level after six pulses/);
broken(5, "k % 2 ? 'D+' : 'D−', ANSWER", "k % 2 ? 'D−' : 'D+', ANSWER", /the order of the pulses/);
broken(5, 'both = asks && port === 480', 'both = port === 480', /who sends|chirp 12 and 480/);
broken(5, "s.fault === 'none' ? 0 : record(s).length - 2", '0', /the fault does not begin one step before the end/);
broken(5, "s.fault === 'none' ? 0 : record(s).length - 2", "s.fault === 'none' ? 0 : record(s).length - 1", /the fault begins at the end/);
broken(5, "fast = d.fast && fault !== 'silent', the =", 'fast = d.fast, the =', /drive, silent, step \d+: the speed/);
broken(5, "fast = d.fast && s.fault !== 'silent', step", 'fast = d.fast, step', /drive, silent/);
broken(5, '`${v >> 4} × 16', '`${v >> 4} × 10', /is explained as|the byte for the current/);
broken(5, 'the largest packet for requests (endpoint 0)', 'the largest packet that the device can take', /the text does not say/);
broken(5, '12 01 means 256 + 18 = 274', '12 01 means 256 + 18 = 264', /the text does not say/);
broken(5, '<td>50 ms at least</td>', '<td>10 ms at least</td>', /Expected values/);
broken(5, 'expected: 260,', 'expected: 250,', /study-36-5-p1/);
broken(5, 'expected: 300,', 'expected: 556,', /study-36-5-p2/);
broken(5, 'data-kind="predict" data-answer="a"', 'data-kind="predict" data-answer="b"', /the right option of question 1/);
broken(5, "id=\"plug-result\">Nothing is plugged in.", "id=\"plug-result\">Nothing is here.", /says something else at the start/);
broken(6, '480: { packets: [8 + 55], every: 8 }', '480: { packets: [8 + 13], every: 8 }', /the length of a packet of the mouse/);
broken(6, '480: { packets: [8 + 55], every: 8 }', '480: { packets: [8 + 55], every: 1 }', /the devices in row 2/);
broken(6, '12: { packets: [192 + 9], every: 1 }', '12: { packets: [192 + 13], every: 1 }', /the length of a packet of the headphones/);
broken(6, '480: { packets: [1038, 1038, 1038], every: 1 }', '480: { packets: [3038], every: 1 }', /packets of the camera/);
broken(6, '480: { packets: [1038, 1038, 1038], every: 1 }', '480: { packets: [1062, 1062, 990], every: 1 }', /the length of a packet of the camera/);
broken(6, "'receipt', 'usable',", "'receipt', 'arrived',", /the name of the third line/);
broken(6, 'and packet 8 comes next.', 'and packet 7 comes next.', /file, packet 2/);
broken(6, 'On an empty cable at 480 Mbit/s,', 'On an empty cable,', /the text does not say/);
broken(6, 'Switch on the studio sound too, and set', 'Set', /the text does not say/);
broken(6, '480: { data: 512, packet: 512 + 55 }', '480: { data: 512, packet: 512 + 13 }', /packets of the drive|the length of a packet of the drive/);
broken(6, '480: { bytes: 7500, most: 6000', '480: { bytes: 7500, most: 6750', /the devices in row|the limit/);
broken(6, '12: { bytes: 1500, most: 1350', '12: { bytes: 1500, most: 1200', /the limit/);
broken(6, 'refused[id] = { why: \'room\'', 'fixed.push(id), refused[id] = { why: \'room\'', /the devices in row|the refused device|packets of/);
broken(6, 'Math.floor((c.bytes - v) / drive.packet)', 'Math.floor((c.most - v) / drive.packet)', /packets of the drive/);
broken(6, 'const last = [...state.on].reverse().find(id => r.refused[id]);\n            for', 'const last = state.on.find(id => r.refused[id]);\n            for', /the size of the refused device|the place of/);
broken(6, "if (!(bad && kind === 'file')) next++;", 'next++;', /file, packet 2: sent/);
broken(6, '(sent[i].bad ? 0 : 11', '(false ? 0 : 11', /the sound in place/);
broken(6, "p.bad ? 'none' : 'ACK'", "'ACK'", /receipts/);
broken(6, 'from 53.2 to 28.7 MB/s', 'from 53.2 to 32.8 MB/s', /the text does not say/);
broken(6, 'need 6,228 bytes in a row', 'need 6,128 bytes in a row', /the text does not say/);
broken(6, 'With 640 × 360 pixels', 'With 640 × 480 pixels', /the smaller camera: 60/);
broken(6, 'reserved, at a fixed interval</td><td>lost</td>', 'reserved, at a fixed interval</td><td>sent again</td>', /Expected values/);
broken(6, 'expected: 576,', 'expected: 288,', /study-36-6-p1/);
broken(6, 'expected: 1216,', 'expected: 1247,', /study-36-6-p3/);
broken(6, '19 × 77 = 1,463', '20 × 77 = 1,540', /the solution with the whole packets/);
broken(6, 'data-kind="choose" data-answer="c"', 'data-kind="choose" data-answer="a"', /the right option of question 2/);
broken(7, "'09 02 46 00 03 01 00 80 32", "'09 02 48 00 03 01 00 80 32", /the length of the whole description/);
broken(7, '09 04 00 00 01 03 01 01 00 09 21', '09 04 00 00 02 03 01 01 00 09 21', /the number of endpoints/);
broken(7, '09 04 01 01 01 0e 02 00 00 07 05 82', '09 04 01 02 01 0e 02 00 00 07 05 82', /setting/);
broken(7, '07 05 81 03 08 00 10\'] },\n        drive', '07 05 81 03 10 00 10\'] },\n        drive', /the size of a packet/);
broken(7, "09 05 01 09 c0 00 01 00 00", "09 05 01 0a c0 00 01 00 00", /the size of a packet|the interval|the type/);
broken(7, 'bytes[8] = low; bytes[9] = high;', 'bytes[8] = high; bytes[9] = low;', /the number of the maker|ABCD|Expected values/);
broken(7, "word = (b, i) => b[i] + 256 * b[i + 1]", "word = (b, i) => b[i + 1] + 256 * b[i]", /usb|the whole line|total/);
broken(7, "'03': ['Hidusb.sys', 'usbhid']", "'03': ['Usbstor.sys', 'usbhid']", /the drivers/);
broken(7, 'const chosen = kind === 0x0B ? b[4]', 'const chosen = kind === 0x0B ? 3', /the drivers/);
broken(7, 'const mine = state.line === i, all', 'const mine = state.line === i + 1, all', /the name on the left|another name/);
broken(7, 'const lit = all || (mine && state.group === g)', 'const lit = all || (mine && state.group === g + 1)', /the bytes "/);
broken(7, 'b[8] * 2 / 1000', 'b[8] / 1000', /current/);
broken(7, 'v >> 4 & 15 && (v >> 4 & 15) + \' × 16\'', 'v >> 4 & 15 && (v >> 4 & 15) + \' × 10\'', /length/);
broken(7, 'for requests (endpoint 0). It means', 'that the device can take. It means', /packet0/);
broken(7, 'its <strong>class</strong> is', 'its class is', /the word "class" is not explained/);
broken(7, '<h2>How does the computer recognize a keyboard?</h2>', '<h2>How does the computer know a keyboard?</h2>', /another title/);
broken(7, "b[2] & 0x80 ? 'sends to' : 'receives from'", "b[2] & 0x80 ? 'receives from' : 'sends to'", /the whole line/);
broken(7, "'01 02 00': 'the music itself'", "'01 02 00': 'a camera'", /the whole line/);
broken(7, 'fast ? 125 * 2 ** (b[6] - 1)', 'fast ? 125 * b[6] * 2', /interval/);
broken(7, 'at least every ${sum(b[6])} ms', 'at least every ${hex(b[6])} ms', /interval/);
broken(7, "if (kind === 0x04) owner = b;", "if (kind === 0x04 && !owner) owner = b;", /the drivers/);
broken(7, "0x05: 3, 0x21: 3 }", "0x05: 2, 0x21: 3 }", /the place in the tree/);
broken(7, '<td>Usbvideo.sys</td>', '<td>Usbscan.sys</td>', /Expected values/);
broken(7, 'expected: 59,', 'expected: 68,', /study-36-7-p3/);
broken(7, 'expected: 0.2,', 'expected: 0.128,', /study-36-7-p1/);
broken(7, 'data-kind="predict" data-answer="b"', 'data-kind="predict" data-answer="c"', /the right option of question 1/);

// ---------------------------------------------------------------- mistakes for the browser part
/* A lesson, a line of it and what stands there instead, and what the browser has to complain about. The lines are looked up here too, so that a mistake cannot lose its place unnoticed. */
const PLANTED = [
    [5, "Two devices cannot talk to each other on these wires.", "Two devices cannot talk to each other on these wires. ".repeat(24), 'reasons', /the reason ends at/], // The page scrolls a reason into view, so only one that is taller than the screen stays hidden.
    [6, "get('share-result').style.minHeight = '6.2em';", "get('share-result').style.marginTop = '160px';", 'answers', /the answer ends at/],
    [6, 'if (i === 0 || i === ROWS - 1) parts.push(A.text(16, y + 9.5, String(i + 1), { size: 11.5', 'parts.push(A.text(16, y + 9.5, String(i + 1), { size: 10.5', 'answers', /the page moved/],
    [7, 'return A.svg(320, 288, `The descriptors', 'return A.svg(320, 304, `The descriptors', 'answers', /with the whole figure at the top, .* ends at/],
    [7, 'A.rect(2, y, LEFT - 5, PITCH - 2,', 'A.rect(2, y, LEFT - 12, PITCH - 2,', 'answers', /touches its frame/],
    [7, 'CELL = 22.5, PITCH = 23', 'CELL = 22.5, PITCH = 19', 'targets', /too small for a finger/]
];
for (const [n, from, to] of PLANTED) { assert.equal(lesson(n).split(from).length, 2, 'planted mistake of the browser part not placed: ' + from); assert.notEqual(from, to); }

async function browser() {
    const { chromium } = require('playwright'), http = require('http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    let planted = null;
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (planted && f.endsWith(`module-36${path.sep}lesson-0${planted.n}.html`)) { a.writeHead(200, { 'content-type': 'text/html' }); a.end(planted.html); return; } if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), done = { presses: 0, places: 0, reasons: 0, targets: 0 }; let least = Infinity, lowest = 0;
    const visit = async (n, width) => { const page = await app.newPage({ viewport: { width, height: width === 390 ? 664 : 844 }, reducedMotion: 'reduce' }), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-36/lesson-${n}`); await page.waitForSelector('.lesson-content .checkpoint .cp-head'); await page.waitForSelector('.lab-drawing svg'); await page.evaluate(() => document.fonts.ready); await page.waitForTimeout(500); return { page, errors }; };
    /* Letters of 9 pixels, no letter outside its drawing, and nothing that makes the page scroll sideways. The page enlarges small letters and moves two names apart that would touch, so each name in a lab also has to stay where the lesson put it. */
    const looksRight = (page, where) => page.evaluate(() => {
        const root = document.querySelector('.lesson-content'), bad = []; let pane = root; while (pane && !(/auto|scroll/.test(getComputedStyle(pane).overflowY) && pane.scrollHeight > pane.clientHeight + 5)) pane = pane.parentElement; pane = pane || document.scrollingElement;
        if (Math.max(pane.scrollWidth - pane.clientWidth, document.documentElement.scrollWidth - innerWidth) > 0) bad.push('the page scrolls sideways');
        for (const s of root.querySelectorAll('svg')) {
            const box = s.getBoundingClientRect(); if (!s.viewBox.baseVal || !s.viewBox.baseVal.width || !box.width) continue;
            if (s.closest('.card') && box.right > s.closest('.card').getBoundingClientRect().right + 1) bad.push('a drawing is wider than its card');
            for (const t of s.querySelectorAll('text')) { if (!t.textContent.trim()) continue; const r = t.getBoundingClientRect(), high = parseFloat(getComputedStyle(t).fontSize) * box.width / s.viewBox.baseVal.width; if (high < 9) bad.push(`"${t.textContent}" is ${high.toFixed(1)} px high`); if (r.left < box.left - 1 || r.right > box.right + 1 || r.top < box.top - 1 || r.bottom > box.bottom + 1) bad.push(`"${t.textContent}" stands outside its drawing`); if (s.closest('.lab-drawing')) { const b = t.getBBox(), at = { start: 0, middle: 0.5, end: 1 }[getComputedStyle(t).textAnchor], p = new DOMPoint(b.x + b.width * at, b.y + b.height / 2), from = p.matrixTransform(t.parentNode.getScreenCTM()), to = p.matrixTransform(t.getScreenCTM()), far = Math.hypot(from.x - to.x, from.y - to.y); if (far > 3) bad.push(`the page moved "${t.textContent}" by ${far.toFixed(1)} px`); } }
        }
        return [...new Set(bad)];
    }).then(bad => assert.deepEqual(bad, [], where));
    /* On a phone with the question at the top of the screen, the whole reason under the tapped option has to be in view. */
    const reasons = async n => {
        for (let k = 0; k < 4; k++) {
            const { page } = await visit(n, 390);
            for (let q = 0; q < RIGHT[n].length; q++) {
                const place = part => page.evaluate(([q, k, part]) => { const li = document.querySelectorAll('.lesson-content .checkpoint')[q].querySelectorAll('.cp-options > li')[k], r = (part ? li.querySelector(part) : li).getBoundingClientRect(); return { x: r.left, top: r.top, bottom: r.bottom, high: r.height }; }, [q, k, part]);
                await page.evaluate(q => document.querySelectorAll('.lesson-content .checkpoint')[q].scrollIntoView({ block: 'start', behavior: 'instant' }), q); await page.waitForTimeout(250);
                const option = await place(''), name = `36-${n}, question ${q + 1}, option ${'abcd'[k]}`; assert(option.top > 50 && option.bottom <= 664, name + ': the option is not in view'); await page.mouse.click(option.x + 40, option.top + option.high / 2); await page.waitForTimeout(450);
                const why = await place('.cp-why'); assert(why.high > 20, name + ': no reason appears'); assert(why.top >= 50 && why.bottom <= 664, `${name}: the reason ends at ${Math.round(why.bottom)} of 664 pixels`); done.reasons++; least = Math.min(least, 664 - why.bottom);
            }
            await page.close();
        }
    };
    /* Every button of every lab, one after the other. The controls stay where they are, and on a phone the answer is on the screen together with the controls that were tapped. */
    const answers = async (n, width) => {
        const { page, errors } = await visit(n, width), where = `36-${n} at ${width} px`; await looksRight(page, where);
        for (let lab = 0; lab < await page.locator('.lesson-content .response-lab').count(); lab++) {
            const bar = await page.evaluate(i => { const l = document.querySelectorAll('.lesson-content .response-lab')[i]; l.scrollIntoView({ block: 'start', behavior: 'instant' }); return Math.round(l.getBoundingClientRect().top); }, lab); assert(bar < 100, `${where}: the figure does not reach the top`);
            const top = await page.evaluate(i => { const l = document.querySelectorAll('.lesson-content .response-lab')[i], first = l.querySelector('.bp-button'); first.scrollIntoView({ block: 'start', behavior: 'instant' }); return l.getAttribute('aria-label'); }, lab); await page.waitForTimeout(350);
            const state = () => page.evaluate(i => { const l = document.querySelectorAll('.lesson-content .response-lab')[i], y = l.getBoundingClientRect().top, controls = [...l.querySelectorAll('.lab-header button, .bp-button')]; return { places: controls.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.top - y, r.width, r.height].map(Math.round).join(' '); }), below: Math.round(l.querySelector('.lab-result').getBoundingClientRect().bottom), whole: (() => { const words = document.createRange(); words.selectNodeContents(l.querySelector('.lab-result')); return Math.round(words.getBoundingClientRect().bottom - y); })(), answer: l.querySelector('.lab-result').textContent, hidden: controls.filter(c => { const r = c.getBoundingClientRect(); if (r.top < 60 || r.bottom > innerHeight) return false; const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e && !c.contains(e); }).map(c => c.id) }; }, lab);
            const start = await state(), said = new Set(), see = async what => { const now = await state(); assert.deepEqual(now.places, start.places, `${where}, "${top}": ${what} moves a control`); assert.deepEqual(now.hidden, [], `${where}, "${top}": something covers a control after ${what}`); if (width === 390) { assert(now.below <= 664, `${where}, "${top}": after ${what}, the answer ends at ${now.below} of 664 pixels`); assert(bar + now.whole <= 664, `${where}, "${top}": with the whole figure at the top, the answer after ${what} ends at ${bar + now.whole} of 664 pixels`); lowest = Math.max(lowest, bar + now.whole); } await looksRight(page, `${where}, ${what}`); done.presses++; said.add(now.answer); };
            await see('the start'); const ids = await page.evaluate(i => [...document.querySelectorAll('.lesson-content .response-lab')[i].querySelectorAll('.bp-button')].map(b => b.id), lab), tap = async id => { const b = page.locator('#' + id); if (await b.isDisabled()) return false; await b.click(); await see(id); return true; };
            for (const id of ids) await tap(id);
            // The recording of 36-5 to its end, for the device with the longest sentences. The bytes can be tapped only then.
            if (ids.includes('plug-next')) for (const fault of ['none', 'weak', 'silent']) { await tap('plug-drive'); await tap('plug-' + fault); while (fault === 'silent' && await tap('plug-back')); while (await tap('plug-next')); for (let g = 0; g < 5; g++) await tap('plug-group-' + g); }
            if (ids.includes('read-serial')) for (const id of ['keyboard', 'drive', 'phones', 'camera', 'serial']) { await tap('read-' + id); const spots = await page.evaluate(() => [...document.querySelectorAll('#read-view [data-pick]')].map(e => e.getAttribute('data-pick'))); for (const spot of width === 390 ? spots : spots.slice(0, 6)) { const at = await page.evaluate(p => { const r = document.querySelector(`#read-view [data-pick="${p}"] rect`).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, spot), old = (await state()).answer; await page.mouse.click(at.x, at.y); await see(`${id}, bytes ${spot}`); if (!spot.includes(',')) { const room = await page.evaluate(p => { const g = document.querySelector(`#read-view [data-pick="${p}"]`), box = g.querySelector('rect').getBoundingClientRect(), name = g.querySelector('text').getBoundingClientRect(); return Math.min(name.left - box.left, box.right - name.right); }, spot); assert(room >= 2, `${where}, ${id}: the name of line ${spot} touches its frame (${room.toFixed(1)} px)`); } assert.notEqual((await state()).answer, old, `${where}: a tap on ${spot} changes nothing`); } }
            assert(said.size > 2, `${where}, "${top}": the answer hardly ever changes`); done.places += start.places.length;
            await page.locator('.lesson-content .response-lab').nth(lab).locator('.lab-header button').click(); assert.equal((await state()).answer, start.answer, `${where}, "${top}": Reset`);
        }
        await page.evaluate(() => document.querySelectorAll('.lesson-content details').forEach(d => { d.open = true; })); await page.waitForTimeout(200); await looksRight(page, where + ', everything open');
        for (const [id, value] of { 5: [['study-36-5-p1', '260']], 6: [['study-36-6-p2', '124.4']], 7: [['study-36-7-p1', '0.2 A']] }[n]) { await page.fill(`#${id}-answer`, value); await page.click(`#${id} .exercise-check`); assert(/Correct!/.test(await page.textContent(`#${id}-feedback`)), `${where}: ${value} is refused in ${id}`); }
        assert.deepEqual(errors, [], where); await page.close();
    };
    /* The bytes of 36-7 are at least 24 by 24 pixels, together with the gap to the next row. The arrows of the keyboard go through them. */
    const targets = async () => {
        const { page } = await visit(7, 390); await page.click('#read-phones'); const found = await page.evaluate(() => { const at = [...document.querySelectorAll('#read-view [data-pick*=","]')].map(e => e.querySelector('rect').getBoundingClientRect()), rows = [...new Set(at.map(r => Math.round(r.top * 10) / 10))].sort((a, b) => a - b); return { wide: Math.min(...at.map(r => r.width)), pitch: Math.min(...rows.slice(1).map((y, i) => y - rows[i])), count: at.length }; });
        assert(found.wide >= 23.9 && found.pitch >= 23.9, `36-7: a byte is ${found.wide.toFixed(1)} by ${found.pitch.toFixed(1)} px, too small for a finger`); done.targets += found.count;
        await page.focus('#read-view [data-pick="3"]'); await page.keyboard.press('Enter'); const line = await page.textContent('#read-result'); await page.keyboard.press('ArrowRight'); const first = await page.textContent('#read-result'); await page.keyboard.press('ArrowRight'); const second = await page.textContent('#read-result'); assert(/^09 is the length/.test(first) && /^04 is the kind/.test(second) && line !== first, `36-7: the arrows of the keyboard: ${first}`); await page.close();
    };
    const RUN = { reasons, answers: n => answers(n, 390), targets };
    try {
        const only = process.argv.find(a => /^\d+(,\d+)*$/.test(a)), widths = only ? only.split(',').map(Number) : [390, 1043, 1280];
        for (const width of widths) for (const n of LESSONS) await answers(n, width);
        if (widths.includes(390)) { for (const n of LESSONS) await reasons(n); await targets(); for (const [n, from, to, part, why] of PLANTED) { const kept = { ...done }; planted = { n, html: lesson(n).replace(from, () => to) }; await assert.rejects(RUN[part](n), why, 'accepted in the browser: ' + to); planted = null; Object.assign(done, kept); } }
        console.log(`PASS - in a browser at ${widths.join(', ')} px: ${done.presses} taps watched, ${done.places} controls stay where they are, and at 390 by 664 pixels each answer is on the screen with its controls${lowest ? `. With the whole figure at the top, the lowest one ends at ${lowest} of 664 pixels` : ''}. ${done.reasons} reasons are in view${done.reasons ? `, the tightest with ${Math.round(least)} pixels left` : ''}. ${done.targets} groups of bytes are large enough for a finger. ${widths.includes(390) ? PLANTED.length : 0} planted mistakes refused.`);
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
}

console.log(`PASS - lessons 36-5 to 36-7: ${total.steps} steps after plugging in, ${total.sets} sets of devices on a cable, ${total.packets} runs with a damaged packet, ${total.devices} devices read byte by byte, ${total.groups} groups of bytes explained, ${total.drawings} drawings, ${total.starts} starting texts, ${total.answers} answers worked out again, ${total.links} links. ${refused} planted mistakes refused.`);
if (process.argv.includes('--browser')) browser().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });

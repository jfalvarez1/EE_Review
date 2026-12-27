'use strict';
// The bus player (assets/bus-player.js), which animates UART, SPI, I2C and a game controller bit by bit.
// 1. Every message is read back from its wire levels by the separate decoders in tools/bus-decoders.js.
// 2. Drivers: an open-drain wire is never driven high, no two chips fight, the right chip gives the ACK.
// 3. Every read is at least one tick away from a change of the wire. A UART receiver with a wrong clock and a
//    controller in the wrong SPI mode are the two exceptions, because they show what goes wrong.
// 4. A page shows the same number of ticks at every setting, so a bit never gets narrower.
// 5. Every step of every preset has two readable pictures and a sentence of at most 220 characters.
// 6. Planted mistakes have to be refused.
// node tools/test-bus-player.js --browser also moves the player in a real browser at three widths.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict');
const read = require('./bus-decoders'), { faults, labels } = require('./test-grid-figures');

const FILE = path.join(__dirname, '../assets/bus-player.js'), SOURCE = fs.readFileSync(FILE, 'utf8').replace(/\r\n/g, '\n');
function load(source) {
    const module = { exports: {} }, sandbox = { module, exports: module.exports, require: name => require(path.join(__dirname, '../assets', name)), console };
    vm.runInNewContext(source, sandbox, { filename: 'bus-player.js' });
    return module.exports;
}
// Arrays made in another context have another Array, which deepStrictEqual refuses.
const plain = v => JSON.parse(JSON.stringify(v)), same = (a, b, why = 'another result than expected') => assert.deepEqual(plain(a), plain(b), why);

function check(source, { quick = false } = {}) {
    const { BusModels: M, BusPlayer: P } = load(source), count = { messages: 0, steps: 0 };
    const wires = tl => Object.fromEntries(tl.wires.map(w => [w.key, plain(M.levels(tl, w.key))]));
    const driver = (tl, wire, t) => plain(M.resolve(tl, wire, t).by);
    const every = quick ? 17 : 1;

    /* Rules for any message. teaches: the preset shows reads at the moment of a change. */
    function sound(tl, name, teaches) {
        count.messages++;
        for (const w of tl.wires) {
            for (const s of tl.drive[w.key]) assert(!(w.open && s.level === 1), `${name}: ${s.by} drives ${w.key} high`);
            for (let t = 0; t < tl.ticks; t++) assert.notEqual(M.resolve(tl, w.key, t).state, 'fight', `${name}: two chips fight on ${w.key}`);
        }
        const level = wires(tl);
        for (const s of tl.samples) {
            const t = Math.floor(s.t), w = level[s.wire], near = s.t - 1 >= 0 && w[Math.max(0, Math.floor(s.t - 1))] !== w[t] || w[t] !== w[t - 1] && t === s.t;
            if (!teaches && t < w.length) assert(!near, `${name}: ${s.wire} is read at ${s.t} while it changes`);
        }
        for (const p of tl.pages) assert.equal(p.t1 - p.t0, tl.page, `${name}: a page of another length`);
        tl.steps.forEach((s, i) => { assert(i === 0 || s.t >= tl.steps[i - 1].t, name + ': step ' + i + ' goes back in time'); const p = tl.pages[s.page]; assert(p && s.t >= p.t0 && s.t <= p.t1, `${name}: step ${i} is not on its page`); assert(tl.fields[s.field], name + ': step without a part'); });
        const covered = tl.fields.every((f, i) => i === 0 ? f.t0 === 0 : f.t0 === tl.fields[i - 1].t1) && tl.fields[tl.fields.length - 1].t1 === tl.ticks;
        assert(covered, name + ': the parts of the message leave a gap');
        return level;
    }

    // ----- UART -----
    const uart = o => { const tl = P.build('uart', o); return { tl, seen: read.uart(sound(tl, 'uart ' + JSON.stringify(o), o.double || !!o.error).TX, 100, o.double ? 2 : 1 + (o.error || 0) / 100, o.parity || 'none') }; };
    for (let byte = 0; byte < 256; byte += every) for (const parity of ['none', 'even', 'odd']) {
        const { tl, seen } = uart({ byte, parity, follow: byte % 2 === 1 });
        same(seen, { bytes: byte % 2 ? [byte, byte] : [byte], errors: [] }, `UART ${byte} ${parity}`);
        same(tl.result.bytes, seen.bytes);
    }
    for (const byte of [0x4B, 0x00, 0xFF, 0x55]) for (let error = -8; error <= 8; error += 0.5) for (const follow of [false, true]) {
        const { tl, seen } = uart({ byte, error, follow });
        same({ bytes: tl.result.bytes, errors: tl.result.errors }, seen, `UART ${byte} with a clock error of ${error}%`);
        // Worked out in Lesson 20-15: the last read may come 0.5 of 9 bit times early or late, which is 5.56%.
        // In 0xFF the bits next to a wrong read are ones as well, so the byte survives.
        if (!follow) assert.equal(seen.bytes.length === 1 && seen.bytes[0] === byte, byte === 0xFF || Math.abs(error) < 100 * (9.5 / 9 - 1), `UART limit ${byte} ${error}`);
        // A second byte at once: the read of the stop bit has to come before the next start bit, 9.5 / (1 + e) < 10.
        else if (byte === 0x4B) assert.equal(seen.bytes.length === 2 && seen.bytes.every(b => b === byte), error > -5 && error < 5.6, `UART limit with a second byte ${error}`);
    }
    same(uart({ byte: 0x4B, error: -6 }).seen, { bytes: [0xCB], errors: [] });
    same(uart({ byte: 0x4B, error: 6 }).seen, { bytes: [], errors: ['framing'] });
    same(uart({ byte: 0x4B, double: true }).seen.bytes, [0x9E, 0x98], 'K at double speed');
    same(uart({ byte: 0x4B, double: true }).tl.result.bytes, [0x9E, 0x98]);

    // ----- SPI -----
    const spi = o => { const tl = P.build('spi', o), good = o.mode === 0 || o.mode === 3 || o.mode === undefined, w = sound(tl, 'spi ' + JSON.stringify(o), !good); return { tl, w, mosi: read.spi(w, 0, o.lsb, 'MOSI'), miso: read.spi(w, o.mode || 0, o.lsb, 'MISO') }; };
    for (let v = 0; v < 256; v += every) for (const mode of [0, 3]) for (const lsb of [false, true]) {
        const back = (v * 7 + 41) % 256, r = spi({ out: [v], back: [back], mode, lsb });
        same([r.mosi.bytes, r.miso.bytes, r.mosi.unsafe + r.miso.unsafe, r.mosi.clocks], [[v], [back], 0, 8], `SPI ${v} mode ${mode}`);
        same([r.tl.result.heard, r.tl.result.bytes], [[v], [back]]);
    }
    for (const mode of [1, 2]) for (const lsb of [false, true]) {
        // Alternating bits change the wire at every clock, so every read but the outermost ones is unsafe.
        const r = spi({ out: [0x55], back: [0xAA], mode, lsb });
        assert(r.mosi.unsafe >= 7 && r.miso.unsafe >= 7, `SPI mode ${mode} has to be read on changing edges, not ${r.mosi.unsafe} and ${r.miso.unsafe} times`);
        same([r.tl.result.bytes, r.tl.result.errors], [[], ['changing']]);
    }
    const id = spi(Object.assign({ mode: 0 }, P.PRESETS.spi['Read the ID of a flash chip']));
    same([id.mosi.bytes[0], id.miso.bytes, id.mosi.clocks], [0x9F, [null, 0xEF, 0x40, 0x16], 32], 'flash ID');
    const adc = spi(Object.assign({ mode: 0 }, P.PRESETS.spi['Read a voltage from an ADC']));
    assert.equal(parseInt(adc.miso.bits.slice(-10).join(''), 2), 667, 'ADC code');
    assert.equal(adc.miso.bits[13], 0, 'the ADC sends a 0 before the result');
    for (const r of [id, adc]) for (let t = 0; t < r.tl.ticks; t++) if (r.w.CS[t]) assert.equal(r.w.MISO[t], null, 'the target drives MISO although CS is high');

    // ----- Game controller -----
    for (let v = 0; v < 256; v += every) {
        const pressed = M.BUTTONS.filter((_, i) => v >> i & 1), tl = P.build('shiftin', { pressed: Array.from(pressed) });
        same(M.BUTTONS.filter((_, i) => read.shiftin(sound(tl, 'buttons ' + v))[i]), pressed);
        same(tl.result.bytes, [v]);
    }

    // ----- I2C -----
    function i2c(o) {
        const tl = P.build('i2c', o), name = 'I2C ' + JSON.stringify(o), seen = read.i2c(sound(tl, name));
        assert.equal(seen.stray.length, 0, name + ': SDA changes inside a byte while SCL is high');
        assert(seen.messages[seen.messages.length - 1].stopped, name + ': no STOP');
        for (const s of tl.steps) {
            if (s.kind === 'ack') same(driver(tl, 'SDA', s.t), [s.by === 'ctl' ? 'tgt' : 'ctl'], name + ': the wrong chip gives the ACK');
            if (s.kind === 'missing' || s.kind === 'enough') same(driver(tl, 'SDA', s.t), [], name + ': somebody drives a NACK');
            if (s.kind === 'held') { same(driver(tl, 'SCL', s.t), ['tgt'], name + ': only the target may hold SCL here'); }
        }
        return { tl, seen };
    }
    for (let address = 8; address < 120; address += quick ? 13 : 1) for (const present of [true, false]) {
        const w = address * 2;
        same(i2c({ address, sensor: address, kind: 'write', pointer: 2, data: address, present }).seen.messages, present ? [{ bytes: [w, 2, address], acks: [true, true, true], stopped: true }] : [{ bytes: [w], acks: [false], stopped: true }]);
        same(i2c({ address, sensor: address, kind: 'read2', bytes: [address, 0xA5], present }).seen.messages, present ? [{ bytes: [w + 1, address, 0xA5], acks: [true, true, false], stopped: true }] : [{ bytes: [w + 1], acks: [false], stopped: true }]);
        // The slider of the page: the sensor keeps its address 0x48, whatever the controller calls.
        const call = i2c({ address, kind: 'regread', tempC: 25, present });
        assert.equal(call.seen.messages[0].acks[0], present && address === 0x48, 'address ' + address + ' gets an answer from the sensor at 0x48');
        const told = P.sentence(call.tl, call.tl.steps.findIndex(s => s.kind === (present && address === 0x48 ? 'ack' : 'missing')));
        assert.equal(told.includes('0x48'), present && address !== 0x48, `${address}: ${told}`);
    }
    for (let c = -40; c <= 125; c += quick ? 32.5 : 0.5) for (const stretch of [0, 1, 2, 3]) {
        const { tl, seen } = i2c({ address: 0x48, kind: 'regread', pointer: 0, tempC: c, stretch }), sixteen = ((c < 0 ? c * 16 + 4096 : c * 16) * 16);
        same(seen.messages, [{ bytes: [0x90, 0], acks: [true, true] }, { bytes: [0x91, sixteen >> 8, sixteen & 255], acks: [true, true, false], stopped: true }], `${c} °C`);
        assert.equal(seen.pulses, 45);
        assert.equal(tl.ticks, 192 + 4 * stretch, 'a longer low time has to make the message longer');
        assert(tl.result.text.includes(`${c < 0 ? '−' : ''}${Math.abs(c)} °C`), tl.result.text);
    }
    const fight = i2c(Object.assign({}, P.PRESETS.i2c['Two controllers start together'])), lost = fight.tl.steps.find(s => s.kind === 'lost');
    same(fight.seen.messages, [{ bytes: [0x90], acks: [true], stopped: true }]);
    assert.equal(lost.k, 6, '0x48 and 0x49 differ in the seventh clock');
    assert(fight.tl.drive.SDA.concat(fight.tl.drive.SCL).filter(s => s.by === 'two').every(s => s.t0 <= lost.t + 2), 'the controller that lost still drives the bus');

    // ----- Pictures and sentences -----
    const cases = [];
    for (const p of Object.keys(P.PRESETS)) for (const v of [{}, ...Object.values(P.PRESETS[p])]) cases.push([p, Object.assign({}, P.DEFAULTS[p], v)]);
    cases.push(['uart', { byte: 0x4B, parity: 'even', follow: true, error: -6 }], ['uart', { byte: 0x4B, error: 6 }], ['spi', { out: [0x9F], back: [0xEF], mode: 1 }], ['spi', { out: [0x9F], back: [0xEF], mode: 2 }], ['spi', { out: [0x9F], back: [0xEF], mode: 3, lsb: true }],
        ['shiftin', { pressed: Array.from(M.BUTTONS) }], ['i2c', { address: 0x48, kind: 'write', pointer: 1, data: 0x60 }], ['i2c', { address: 0x48, kind: 'read2', bytes: [0xE7, 0], stretch: 3 }], ['i2c', { address: 0x77, sensor: 0x77, kind: 'regread', tempC: -39.5 }]);
    // Every setting that a preset leaves on the screen, in pairs. The byte of SPI ends a preset, so the plain exchange covers it.
    const TRY = { byte: [0, 0xFF], error: [-8, 5.5], parity: ['even', 'odd'], follow: [true], mode: [0, 1, 2, 3], lsb: [true], pressed: [[], Array.from(M.BUTTONS)], address: [8, 0x48, 119], tempC: [-40, 125], present: [false], stretch: [1, 3] };
    for (const p of Object.keys(P.CONTROLS)) for (const preset of [{}, ...Object.values(P.PRESETS[p])]) {
        const from = Object.assign({}, P.DEFAULTS[p], preset), hidden = plain(P.unused(p, from)), shown = Object.keys(P.CONTROLS[p]).filter(c => !hidden.includes(c) && c !== 'out0' && c !== 'back0');
        assert(shown.every(c => TRY[c]), p + ': a setting without values to try: ' + shown);
        const pairs = shown.flatMap((a, i) => TRY[a].flatMap(v => [{ [a]: v }, ...(quick ? [] : shown.slice(i + 1).flatMap(b => TRY[b].map(u => ({ [a]: v, [b]: u }))))]));
        for (const more of pairs) cases.push([p, Object.assign({}, from, more, 'error' in more ? { double: false } : {})]);
    }
    // When CS falls, the sentence names a first bit of the controller only in the modes that put it out then.
    for (const mode of [0, 1, 2, 3]) {
        const tl = P.build('spi', Object.assign({}, P.DEFAULTS.spi, { mode })), told = P.sentence(tl, tl.steps.findIndex(s => s.kind === 'select'));
        assert.equal(/(controller|Each end) puts its first bit/.test(told), mode === 0 || mode === 2, 'mode ' + mode + ' when CS falls: ' + told);
    }
    // When the controller reads at the falling edge, the sentence about MISO fits the wire just before and just after it.
    for (const mode of [1, 2]) for (const preset of [{}, ...Object.values(P.PRESETS.spi)]) {
        const tl = P.build('spi', Object.assign({}, P.DEFAULTS.spi, preset, { mode })), free = t => M.resolve(tl, 'MISO', t).state === 'floating';
        tl.steps.forEach((s, i) => {
            if (s.kind !== 'badController') return;
            const told = P.sentence(tl, i), before = free(s.t - 0.5), after = free(s.t), where = `mode ${mode}, t = ${s.t}: ${told}`;
            assert.equal(/begins to drive it/.test(told), before && !after, where); assert.equal(/nobody drives it/.test(told), before && after, where); assert.equal(/changes it/.test(told), !before, where);
        });
    }
    // A sensor that is not there reads nothing.
    {
        const tl = P.build('i2c', Object.assign({}, P.DEFAULTS.i2c, { present: false }));
        tl.steps.forEach((s, i) => { assert.notEqual(s.reader, 'tgt', 'a missing sensor reads a bit'); assert.doesNotMatch(P.sentence(tl, i), /sensor reads/); });
    }
    for (const more of [{ address: 0x49, rival: 0x48 }, { rival: 0x40 }, { present: false }]) assert.throws(() => P.build('i2c', Object.assign({}, P.DEFAULTS.i2c, P.PRESETS.i2c['Two controllers start together'], more)), /controller A/, 'a race that the sentences do not describe');
    for (const [p, inputs] of cases) {
        const tl = P.build(p, inputs), heights = new Set();
        tl.steps.forEach((s, i) => {
            const f = P.frame(tl, i, 1), where = `${p} ${JSON.stringify(inputs)} step ${i + 1}`;
            same(P.frame(tl, i, 1), f, where + ': not the same picture twice');
            for (const side of ['left', 'right']) assert.deepEqual(plain(faults(f[side])), [], `${where}, ${side} picture`);
            // The time marker is a narrow box, which faults() does not measure.
            const pieces = (f.right.match(/<rect\b[^>]*data-mark="cursor"[^>]*>/g) || []).map(tag => ['x', 'y', 'width', 'height'].map(k => Number(new RegExp(` ${k}="([-\\d.]+)"`).exec(tag)[1])));
            assert(pieces.reduce((a, p) => a + p[3], 0) > 20, `${where}: the time marker does not reach the wires`);
            for (const [cx, cy, cw, ch] of pieces) assert.deepEqual(plain(labels(f.right).filter(l => cx + cw > l.x1 + 1 && cx < l.x2 - 1 && cy + ch > l.y1 + 1 && cy < l.y2 - 1).map(l => l.s)), [], `${where}: the time marker runs through a label`);
            assert(f.sentence && f.sentence.length <= 220 && !/undefined|NaN|null|[;–—]/.test(f.sentence), `${where}: "${f.sentence}"`);
            assert(!/undefined|NaN/.test(P.frame(tl, i, 0.5).left + P.frame(tl, i, 0.5).right), where + ' while moving');
            heights.add(/viewBox="0 0 320 ([\d.]+)"/.exec(f.right)[1] + '/' + /viewBox="0 0 320 ([\d.]+)"/.exec(f.left)[1]);
            count.steps++;
        });
        assert.equal(heights.size, 1, `${p}: the pictures change their height, so the buttons would jump`);
        const shots = P.capture(p, inputs, { tick: 1, unit: 'µs', every: p === 'uart' ? 200 : 8 });
        assert.equal(shots.length, tl.pages.length);
        shots.forEach(s => { assert.deepEqual(plain(faults(s)), [], p + ' capture'); assert(!/data-mark="sample"|>(ACK|START|STOP|D0)</.test(s), 'a capture gives the answer away'); });
    }
    same(['4B', '0x4b', 'K', '0', 'zz', '123'].map(P.parseByte), [75, 75, 75, 0, null, null]);
    return count;
}

async function browser() {
    const { chromium } = require('playwright'), http = require('http'), root = path.join(__dirname, '..');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL }), lessons = [15, 16, 17];
    try {
        for (const width of [390, 1043, 1280]) for (const lesson of lessons) {
            const page = await app.newPage({ viewport: { width, height: 844 } }), where = `20-${lesson} at ${width} px`;
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            const state = () => page.evaluate(() => { const b = document.querySelector('.bp'); return { count: b.querySelector('.bp-count').textContent, play: b.querySelector('.bp-play').textContent, say: b.querySelector('.bp-say').textContent }; });
            const size = await page.evaluate(() => { const b = document.querySelector('.bp'); return { wide: document.documentElement.scrollWidth - innerWidth, small: Math.min(...[...b.querySelectorAll('svg text')].map(t => parseFloat(t.getAttribute('font-size')) * t.ownerSVGElement.getBoundingClientRect().width / t.ownerSVGElement.viewBox.baseVal.width)), low: Math.min(...[...b.querySelectorAll('.bp-bar button, .bp-chip')].map(x => x.getBoundingClientRect().height)) }; });
            assert(size.wide <= 0, `${where}: the page scrolls sideways by ${size.wide} px`);
            assert(size.small >= 9, `${where}: letters ${size.small.toFixed(1)} px high`);
            assert(size.low >= 32, `${where}: a button is only ${size.low} px high`);
            // The two pictures, the sentence and the buttons each need a place of their own, and a wide page shows the pictures side by side.
            const parts = await page.evaluate(() => [...document.querySelectorAll('.bp')].map(b => [...b.querySelector('.bp-stage').children].map(e => { const r = e.getBoundingClientRect(); return [e.className, r.left, r.top, r.right, r.bottom]; })));
            for (const all of parts) {
                assert.equal(all.length, 4, where + ': the player has other parts than this check knows');
                all.forEach((a, i) => all.slice(i + 1).forEach(b => assert(a[3] <= b[1] + 1 || b[3] <= a[1] + 1 || a[4] <= b[2] + 1 || b[4] <= a[2] + 1, `${where}: "${a[0]}" lies on "${b[0]}"`)));
                const [one, two] = all.filter(e => /ga-panel/.test(e[0]));
                assert.equal(Math.abs(one[2] - two[2]) < 2, width > 700, where + ': the two pictures are in the wrong order');
            }
            assert.match((await state()).count, /^Step 1 of /, where + ': the player must not start by itself');
            await page.locator('.bp').first().scrollIntoViewIfNeeded();
            const player = page.locator('.bp').first(), click = name => player.getByRole('button', { name, exact: true }).click();
            const top = () => page.evaluate(() => document.querySelector('.bp .bp-bar').getBoundingClientRect().top - document.querySelector('.bp').getBoundingClientRect().top), before = await top();
            await click('Next'); await click('Next');
            assert.match((await state()).count, /^Step 3 of /, where + ': Next');
            for (let n = 0; n < 400 && await player.getByRole('button', { name: 'Next', exact: true }).isEnabled(); n++) { await click('Next'); const now = await top(); assert(Math.abs(now - before) < 1, `${where}: the buttons jump by ${now - before} px at ${(await state()).count}`); }
            await player.locator('.bp-scrub').fill('2');
            assert.match((await state()).count, /^Step 3 of /, where + ': the slider of the steps');
            await click('Play'); await page.waitForTimeout(1700); await click('Pause');
            const after = await state(); assert(Number(/\d+/.exec(after.count)[0]) > 3 && after.play === 'Play', where + ': Play and Pause');
            await player.locator('.bp-scrub').focus(); await page.keyboard.press('ArrowRight');
            assert.equal(Number(/\d+/.exec((await state()).count)[0]), Number(/\d+/.exec(after.count)[0]) + 1, where + ': arrow key');
            await player.locator('.bp-chip:not([disabled])').last().click();
            assert.equal(await player.locator('.bp-chip[aria-current="step"]').count(), 1, where + ': one part is marked');
            await click('Back'); await click('Play');
            await page.evaluate(() => { const e = document.querySelector('.bp'); let box = e.parentElement; while (box && box.scrollHeight <= box.clientHeight + 5) box = box.parentElement; (box || document.scrollingElement).scrollTo(0, 99999); });
            await page.waitForTimeout(1500);
            assert.equal((await state()).play, 'Play', where + ': the player goes on while nobody sees it');
            await page.close();
        }
        // Every button in the text brings its player into view with the right message, or with the settings open.
        let buttons = 0;
        for (const width of [390, 1280]) for (const lesson of lessons) {
            const page = await app.newPage({ viewport: { width, height: 844 } });
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            for (let n = 0; n < await page.locator('[data-player]').count(); n++) {
                const button = page.locator('[data-player]').nth(n), id = await button.getAttribute('data-player'), preset = await button.getAttribute('data-preset'), at = `20-${lesson} at ${width} px, button ${n + 1}`;
                await button.scrollIntoViewIfNeeded(); await button.click(); await page.waitForTimeout(900);
                const seen = await page.evaluate(id => { const b = document.getElementById(id), r = b.querySelector('.bp-stage').getBoundingClientRect(), s = b.querySelector('.bp-settings'), t = s && s.getBoundingClientRect(); return { stage: r.top >= 0 && r.top < innerHeight - 100, open: !!s && s.open, settings: !!t && t.top >= 0 && t.top < innerHeight - 100 }; }, id);
                assert(preset ? seen.stage : seen.open && seen.settings, `${at}: the player is not in view ${JSON.stringify(seen)}`);
                if (preset) {
                    const box = page.locator('#' + id), message = async () => [await box.locator('.bp-result').innerText(), await box.locator('.bp-count').innerText(), await box.locator('.bp-strip').innerText()].join(' '), shown = await message();
                    await box.getByRole('button', { name: preset, exact: true }).click();
                    assert.equal(shown, await message(), at + ': another message');
                }
                buttons++;
            }
            await page.close();
        }
        assert(buttons >= 16, 'only ' + buttons + ' buttons in the lessons were tried');
        // A preset starts from the first settings again, also when the setting that was changed is hidden now.
        for (const [lesson, first, second] of [[16, 'One byte each way', 'Read the ID of a flash chip'], [17, 'A slow target', 'Read the temperature']]) {
            const page = await app.newPage({ viewport: { width: 1043, height: 844 } });
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-${lesson}`);
            await page.waitForSelector('.bp .bp-play');
            const player = page.locator('.bp').filter({ has: page.getByRole('button', { name: second, exact: true }) }).first(), choose = name => player.getByRole('button', { name, exact: true }).click(), text = () => player.locator('.bp-result').innerText();
            await choose(second); const fresh = [await text(), await player.locator('.bp-count').innerText()];
            await choose(first);
            await player.locator('.bp-settings > summary').click();
            if (lesson === 16) await player.getByLabel('Least significant bit first').check(); else await player.getByLabel('The target holds SCL low for').fill('3');
            assert.notEqual(await player.locator('.bp-count').innerText() + await text(), fresh[1] + fresh[0]);
            await choose(second);
            assert.deepEqual([await text(), await player.locator('.bp-count').innerText()], fresh, `20-${lesson}: "${second}" keeps a setting of the message before it`);
            await page.close();
        }
        for (const reducedMotion of ['reduce', 'no-preference']) {
        const page = await app.newPage({ viewport: { width: 390, height: 844 }, reducedMotion });
        await page.goto(`http://127.0.0.1:${server.address().port}/index.html#module-20/lesson-17`);
        await page.waitForSelector('.bp .bp-play');
        // A moving bit is drawn again for every frame. How many drawings does one click make? The page may resize the labels of a drawing, which makes no new one.
        const drawn = await page.evaluate(async () => {
            const box = document.querySelector('.bp'), next = [...box.querySelectorAll('button')].find(b => b.textContent === 'Next'), count = new Map();
            next.click(); await new Promise(r => setTimeout(r, 1000));
            new MutationObserver(list => list.forEach(m => { if ([...m.addedNodes].some(n => n.nodeName.toLowerCase() === 'svg')) count.set(m.target, (count.get(m.target) || 0) + 1); })).observe(box, { childList: true, subtree: true });
            next.click(); await new Promise(r => setTimeout(r, 1000));
            return Math.max(0, ...count.values());
        });
        if (reducedMotion === 'reduce') assert.equal(drawn, 1, `the bit still moves although the reader asked for less motion, ${drawn} drawings after one click`);
        else assert(drawn > 3, `the check does not notice a moving bit, ${drawn} drawings after one click`);
        await page.close();
        }
    } finally { await app.close(); server.close(); }
    console.log('Browser: three lessons at 390, 1043 and 1280 px: size, places of the parts, buttons, Play, keys, pause off screen, reduced motion');
}

if (require.main === module) (async () => {
    const count = check(SOURCE);
    const planted = [
        ['data = range(8).map(i => bit(v, i)), ones', 'data = range(8).map(i => bit(v, 7 - i)), ones', 'a UART that sends the highest bit first'],
        ["s.mode === 1 ? 'The target puts its first bit on MISO.' : ", '', 'a first bit of the controller that mode 1 does not send yet'],
        ["starts: mode === 1 ? backBits[k] === null", "starts: mode !== 0 ? backBits[k] === null", 'a target that begins to drive MISO one pulse too early'],
        ["const deaf = absent && to === 'tgt'", 'const deaf = false', 'a missing sensor that reads the bits'],
        ['const at = n => edge * B + (n + 0.5) * B / rate', 'const at = n => edge * B + n * B / rate', 'a UART receiver that reads at the edge of a bit'],
        ["(parity === 'odd' ? 1 : 0)) % 2] : [])", "(parity === 'odd' ? 0 : 1)) % 2] : [])", 'a wrong parity bit'],
        ['const mode = o.mode || 0, idle = mode >> 1, late = mode & 1', 'const mode = o.mode || 0, idle = 0, late = 0', 'SPI modes that all look like mode 0'],
        ["k === n - 1 ? end + 2 : shows(k + 1)); });", "k === n - 1 ? tl.ticks : shows(k + 1)); });", 'a target that drives MISO after CS has gone high'],
        ['if (ack) put(tl, \'SDA\', to, 0, t, t + 4);', 'if (ack) put(tl, \'SDA\', by, 0, t, t + 4);', 'an ACK from the sender of the byte'],
        ["send(w | 1, 'ctl', 'tgt', present, hex(w | 1) + ' read'", "send(w, 'ctl', 'tgt', present, hex(w | 1) + ' read'", 'a read without the read bit'],
        ['if (!b) put(tl, \'SDA\', by, 0, t, t + 4);', 'if (!b) put(tl, \'SDA\', by, 0, t + 2, t + 6);', 'SDA changes while SCL is high'],
        ['if (!b) put(tl, \'SDA\', by, 0, t, t + 4);', 'put(tl, \'SDA\', by, b, t, t + 4);', 'a chip that drives a 1 on an open-drain wire'],
        ['return [raw >> 4, (raw & 15) << 4];', 'return [(raw & 15) << 4, raw >> 4];', 'swapped temperature bytes'],
        ["page(t - 16, 'The target holds SCL low');", "page(t - 16, 'The target holds SCL low'); tl.pages[tl.pages.length - 1].t1 += 4 * stretch;", 'a page that gets longer with the setting'],
        ["letterOf(tl, r), { size: 10", "letterOf(tl, r), { size: 8", 'letters that are too small for a phone'],
        ['end = y - 5;', 'end = y + 20;', 'a time marker behind the names'],
        ['if (near) gaps.push([here + 3, here + 18]);', '', 'a time marker behind the digit that was read'],
        ['This NACK means that no chip has answered.', 'This NACK comes from undefined.', 'a sentence with a hole'],
        ['const present = !absent && o.address === own', 'const present = !absent', 'a sensor that answers to every address'],
        ["(s.own === null ? '' : ` ${cap(who(tl, 'tgt'))} has the address ${hex(s.own)}.`)", "''", 'a missing answer without the address of the sensor'],
        ["(v.names ? ['back0', 'lsb'] : [])", "[]", null],
        ["BUTTONS = ['A', 'B', 'Select', 'Start'", "BUTTONS = ['A', 'B', 'Start', 'Select'", null],
        ['if (rivalLow) put(tl, \'SDA\', \'two\', 0, t, t + 4);', 'if (other && !other[k]) put(tl, \'SDA\', \'two\', 0, t, t + 4);', 'a controller that goes on after it has lost'],
        ["put(tl, 'SCL', 'ctl', 0, down, hold ? down + 2 : up);", "put(tl, 'SCL', 'ctl', 0, down, up);", 'a controller that holds SCL during the wait of the target']
    ];
    let refused = 0;
    for (const [from, to, why] of planted) {
        assert.equal(SOURCE.split(from).length, 2, 'planted mistake not found once: ' + from);
        if (why === null && to === '[]') { assert(plain(load(SOURCE).BusPlayer.unused('spi', load(SOURCE).BusPlayer.PRESETS.spi['Read the ID of a flash chip'])).includes('lsb'), 'a flash chip has a fixed bit order'); continue; }
        if (why === null) { same(load(SOURCE.replace(from, () => to)).BusModels.BUTTONS.slice(2, 4), ['Start', 'Select']); assert.match(SOURCE, /'A', 'B', 'Select', 'Start', 'Up', 'Down', 'Left', 'Right'/, 'order of the buttons'); continue; }
        assert.throws(() => check(SOURCE.replace(from, () => to), { quick: true }), undefined, 'not refused: ' + why);
        refused++;
    }
    console.log(`Bus player: ${count.messages} messages read back by separate decoders, ${count.steps} steps drawn and described, ${refused} planted mistakes refused`);
    if (process.argv.includes('--browser')) await browser();
})().catch(e => { console.error('FAIL - ' + e.message); process.exit(1); });
module.exports = { check };

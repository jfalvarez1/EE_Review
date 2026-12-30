'use strict';
// Module 39 as a whole. Without a browser: every listed lesson has its file and its own test, mounts an instrument of assets/synth-lab.js and makes no other sound, links only to lessons that exist,
// has a table of sources, and marks numbers that one can hear with a data-promise that tools/fixtures/music-promises.js can read. Two stand-ins play a phone that takes the sound away and a page whose timers were held back.
// node tools/test-music-lessons.js --browser also measures every promise and plays every lesson (tools/music-tour.js), freezes a tab, and runs the measuring page tools/synth-check.html.
// As long as assets/curriculum.js has no Module 39, the lesson part has nothing to check and says so. The planted mistakes run on a small example in any case.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert/strict'), ROOT = path.join(__dirname, '..');
const { start } = require('./fixtures/small-page.js'), { read, find } = require('./fixtures/music-promises.js'), LIBRARY = fs.readFileSync(path.join(ROOT, 'assets/synth-lab.js'), 'utf8').replace(/\r/g, ''), MODULE = 39;
const disk = { read: f => fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : null };
const modules = () => { const box = { document: { addEventListener() {} }, console }; box.window = box; vm.createContext(box); return JSON.parse(vm.runInContext(disk.read('assets/curriculum.js').split(/\nconst Router\b/)[0] + '\n;JSON.stringify(CURRICULUM.modules.map(m => ({ id: m.id, lessons: m.lessons.map(l => ({ id: l.id, title: l.title })) })))', box)); };
const two = n => String(n).padStart(2, '0'), fail = m => { throw Object.assign(new Error(m), { code: 'ERR_ASSERTION' }); };

/* What a lesson may not contain. Every sound goes through the guard of the instrument, and the engine behind it is for tests. */
const { foreign } = require('./fixtures/sound-sources.js');
function lessons(all, files) {
    const mine = all.find(m => m.id === MODULE); if (!mine) return []; if (!mine.lessons.length) fail(`Module ${MODULE} is listed without a lesson`); const there = new Set(all.flatMap(m => m.lessons.map(l => `${m.id}/${l.id}`)));
    return mine.lessons.map(({ id }) => {
        const name = `Lesson ${MODULE}-${id}`, file = `lessons/module-${MODULE}/lesson-${two(id)}.html`, html = files.read(file); if (html === null) fail(`${name}: ${file} does not exist`); if (files.read(`tools/test-music-${MODULE}-${two(id)}.js`) === null) fail(`${name}: tools/test-music-${MODULE}-${two(id)}.js does not exist`);
        const text = html.replace(/<!--[\s\S]*?-->/g, ''); if (!/\bSynthLab\.(?:synth|pedals)\s*\(/.test(text)) fail(`${name}: no instrument`); if (foreign(text)) fail(`${name}: ${foreign(text)}`);
        for (const [, m, l] of text.matchAll(/#module-(\d+)\/lesson-(\d+)/g)) if (!there.has(`${Number(m)}/${Number(l)}`)) fail(`${name}: a link to Lesson ${m}-${l}, which does not exist`);
        /* On a phone, formula and buttons of the instrument stand above and below its drawing, from 820 pixels on to the right of it. */
        const side = /\b(?:above|below|left of|right of) (?:the|its) drawing\b/.exec(text.replace(/<[^>]*>/g, '')); if (side) fail(`${name}: "${side[0]}" is true at one width only. Name the part`);
        if (!/Where the numbers come from[\s\S]*<table\b/i.test(text)) fail(`${name}: no table "Where the numbers come from"`);
        const marked = (text.match(/\bdata-promise=/g) || []).length, promises = find(text); if (!marked) fail(`${name}: no number has data-promise`); if (promises.length !== marked) fail(`${name}: ${marked - promises.length} marked numbers cannot be read. The mark stands around the number and its unit alone`); for (const p of promises) read(p.kind, p.at, p.text);
        return { id, file, promises: promises.length };
    });
}
/* An example that keeps all rules, for the planted mistakes. It is no lesson and is on no page. */
const GOOD = `<div class="lesson-content" data-module="39" data-lesson="1"><h2>Example</h2><div id="example-a"></div><p>The lowest key gives <span data-promise="pitch" data-at="key:0">130.81 Hz</span>. See <a href="#module-39/lesson-1">this lesson</a>.</p><h3>Where the numbers come from</h3><table><tr><td>Our choice</td></tr></table><script>SynthLab.synth('example-a', { blocks: ['oscillator'], open: 'oscillator', circuit: true });</script></div>`;
const LISTED = [{ id: MODULE, lessons: [{ id: 1 }] }], shelf = (html, test = '') => ({ read: f => f.endsWith('.html') ? html : test });
const LESSON_PLANTS = [
    ['a listed lesson without a file', LISTED, shelf(null), 'does not exist'], ['a lesson without its own test', LISTED, shelf(GOOD, null), 'test-music-39-01.js does not exist'], ['a module without lessons', [{ id: MODULE, lessons: [] }], shelf(GOOD), 'without a lesson'],
    ...[['a lesson without a promise', ' data-promise="pitch"', '', 'no number has data-promise'], ['a kind of promise that nobody measures', 'data-promise="pitch"', 'data-promise="warmth"', 'there is no such promise'], ['a promise without a number', '130.81 Hz', 'low', 'one number with its unit'], ['a pitch in milliseconds', '130.81 Hz', '130.81 ms', 'the unit has to be'], ['a mark around more than the number', '>130.81 Hz<', '><b>130.81</b> Hz<', 'cannot be read'],
        ['a link to a lesson that does not exist', '#module-39/lesson-1', '#module-39/lesson-9', 'does not exist'], ['a formula that stands above the drawing on a phone only', 'The lowest key', 'The formula above the drawing', 'true at one width only'], ['no table of sources', '<table>', '<div>', 'no table'], ['a lesson with its own audio device', '<script>', '<script>const own = new AudioContext();', 'an audio device'], ['a lesson with a sound file', '<h2>', '<audio src="a.mp3"></audio><h2>', 'a sound file'], ['a lesson that goes around the guard', '<script>', '<script>SynthLab.engine.voice();', 'without its guard'], ['a lesson without an instrument', 'SynthLab.synth(', 'draw(', 'no instrument']]
        .map(([what, from, to, why]) => [what, LISTED, shelf(GOOD.replace(from, () => to)), why])
];

/* M12: the system takes the audio device away, as during a call on an iPhone, and gives it back. M13: the timers of the page stood still for 70 seconds. Both also for the return from the cache of the browser. */
const LIFE = {
    interrupted(library) {
        const w = bench(library); for (const k of ['synth', 'pedals']) { w.click(`#${k} [data-do="play"]`); assert(w.on(k), 'no sound after Play'); w.state('interrupted'); assert(!w.on(k), `${k}: an interrupted device, and the button still says Stop`); w.state('running'); assert(!w.on(k), `${k}: the sound came back by itself`); w.click(`#${k} [data-do="play"]`); assert(w.on(k), `${k}: no sound after the interruption`); w.click(`#${k} [data-do="stop"]`); }
    },
    late(library) { const w = bench(library); for (const k of ['synth', 'pedals']) { w.click(`#${k} [data-do="play"]`); w.pass(70); w.tick(); w.tick(); assert(!w.on(k), `${k}: a sound after 70 seconds`); assert.match(w.text(`#${k} .sd-state`), /60 seconds/, `${k}: the page does not say why the sound ended`); } },
    back(library) { const w = bench(library); for (const [kind, e] of [['pagehide', { persisted: true }], ['pageshow', { persisted: true }], ['hashchange', {}]]) { w.click('#synth [data-do="play"]'); w.tell(kind, e); assert(!w.on('synth'), 'still playing after ' + kind); } w.click('#synth [data-do="play"]'); w.tell('pageshow', { persisted: false }); assert(w.on('synth'), 'a page that has just loaded stops the sound'); }
};
function bench(library) {
    let clock = 0, list = [], device = null; const w = start({ files: { 'synth-lab.js': library }, make(box) {
        const Real = box.AudioContext; box.performance = { now: () => clock }; box.AudioContext = function () { device = new Real(); device.addEventListener = (kind, f) => { if (kind === 'statechange') list.push(f); }; return device; };
        return { synth: box.SynthLab.synth('synth', { circuit: false }), pedals: box.SynthLab.pedals('pedals', { circuit: false }) };
    } });
    return { ...w, pass: s => { clock += 1000 * s; }, on: k => w.box.SynthLab.engine.mounted().find(m => m.host === k).playing(), state: s => { device.state = s; list.forEach(f => f()); } };
}
const LIFE_PLANTS = [['interrupted', 'a device that is taken away and nobody notices', "if (device.state === 'interrupted') stop();", ''], ['late', 'sixty seconds counted in ticks of a timer', 'performance.now() - touched > SECONDS * 1000', 'ticks > SECONDS * 40'], ['back', 'no end when the page comes back from the cache', 'if (e.persisted) stop();', ''], ['back', 'no end when the page goes away', "root.addEventListener('pagehide', stop);", '']];

/* The measuring of the slow wave (M7), on waves that are worked out here and whose depth and rate are therefore known. The slow wave is a triangle, as in the instrument, and the tone is a sine or a triangle. */
const DESK = disk.read('tools/fixtures/synth-measure.js').replace(/\r/g, ''), RATE = 48000, TURN = 2 * Math.PI, corner = t => 2 / Math.PI * Math.asin(Math.sin(TURN * t));
function bent({ hz, depth = 0, rate, dip = 0, seconds, shape = Math.sin }) { const x = new Float32Array(Math.round(seconds * RATE)); let turn = 0.1; for (let i = 0; i < x.length; i++) { x[i] = 0.2 * (1 - dip / 2 + dip / 2 * corner(rate * i / RATE)) * shape(TURN * turn); turn += hz * 2 ** (depth / 1200 * corner(rate * (i + 0.5) / RATE)) / RATE; } return x; }
function measuring(code) {
    const box = { console }; box.window = box; vm.runInNewContext(code, box); const { tips, turning, sides } = box.Desk, near = (got, goal, slack, what) => assert(Math.abs(got - goal) <= slack, `${what}: ${got.toFixed(3)} instead of ${goal}`), off = [0, 0]; let count = 0;
    for (const shape of [Math.sin, v => corner(v / TURN)]) for (const hz of [130.81, 440]) for (const rate of [0.5, 6, 10]) for (const depth of [0, 5, 30, 100]) { const seconds = Math.max(1.5, 2.2 / rate), x = bent({ hz, depth, rate, seconds, shape }); tips(x, hz, 4800, x.length).forEach((v, i) => { near(v, i ? -depth : depth, 0.05 + 0.01 * depth, `${depth} cents at ${rate} Hz, on ${hz} Hz`); off[0] = Math.max(off[0], Math.abs(Math.abs(v) - depth)); }); if (depth) near(turning(x, hz, 4800, x.length), rate, 0.005 * rate, `the turns of ${rate} Hz, on ${hz} Hz`); count++; }
    for (const way of [{ depth: 50 }, { dip: 0.8 }]) for (const rate of [20, 60, 120]) { const got = sides(bent({ hz: 1000, rate, seconds: 1.5, ...way }), 1000, 4800); near(got, rate, 0.002 * rate, `the side tones of ${rate} Hz`); off[1] = Math.max(off[1], Math.abs(got / rate - 1)); count++; }
    assert(Number.isNaN(sides(bent({ hz: 1000, rate: 1, seconds: 1.5 }), 1000, 4800)), 'side tones of a steady tone'); return [count, ...off];
}
const DESK_PLANTS = [['tips that stay blunt', 'Math.max(...l) + way / 4', 'Math.max(...l)', 'cents at'], ['crossings without the place between two samples', '(i - 1 + x[i - 1] / (x[i - 1] - x[i])) / rate', 'i / rate', 'cents at'], ['the whole distance of the side tones', '- find(hz / 2, hz - 10)) / 2', '- find(hz / 2, hz - 10))', 'side tones of']];

function plain() {
    const found = lessons(modules(), disk); let planted = 0; const refused = (what, f, why) => { let caught = null; try { f(); } catch (e) { caught = e; } assert(caught && caught.code === 'ERR_ASSERTION' && (!why || caught.message.includes(why)), `not noticed: ${what}${caught ? ' (' + caught.message + ')' : ''}`); planted++; };
    assert.equal(lessons(LISTED, shelf(GOOD)).length, 1, 'the example breaks a rule'); for (const [what, all, files, why] of LESSON_PLANTS) refused(what, () => lessons(all, files), why);
    for (const f of Object.values(LIFE)) f(LIBRARY); for (const [name, what, from, to] of LIFE_PLANTS) { assert.equal(LIBRARY.split(from).length, 2, 'planted mistake not placed: ' + what); refused(what, () => LIFE[name](LIBRARY.replace(from, () => to))); }
    const [waves, depth, rate] = measuring(DESK); for (const [what, from, to, why] of DESK_PLANTS) { assert.equal(DESK.split(from).length, 2, 'planted mistake not placed: ' + what); refused(what, () => measuring(DESK.replace(from, () => to)), why); } console.log(`  the measuring of the slow wave, on ${waves} calculated waves: the depth within ${depth.toFixed(2)} cents, the side tones within ${(100 * rate).toFixed(3)}%`);
    if (!found.length) console.log('NOTE - Module 39 has no lessons yet: assets/curriculum.js does not list it. No lesson was checked. The rules ran on an example, and the first listed lesson has to keep them.');
    console.log(`PASS - ${found.length} lessons of Module 39 with ${found.reduce((s, l) => s + l.promises, 0)} numbers that one can hear. The sound ends when the system takes the device away, after 60 seconds with timers that stood still, and when the page comes back. ${planted} planted mistakes were refused.`); return found;
}

async function browser(found) {
    const tour = require('./music-tour.js'), { chromium } = require('playwright'), http = require('http'), types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
    for (const [i, { id }] of found.entries()) { console.log(`Lesson ${MODULE}-${id}`); await tour({ lesson: `${MODULE}-${id}`, plants: i === 0 }); }
    if (!found.length) console.log('NOTE - no lesson of Module 39, so the tour had nothing to open.');
    const server = http.createServer((q, a) => { const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(ROOT) || !fs.existsSync(f)) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done)); const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] }), at = `http://127.0.0.1:${server.address().port}`;
    try {
        /* The measuring page: every line says PASS. With a planted mistake its own line says FAIL. */
        const lines = async query => { const page = await app.newPage(); await page.goto(`${at}/tools/synth-check.html${query}`); await page.waitForFunction(() => /^DONE/m.test(document.getElementById('lines').textContent), null, { timeout: 240000 }); const text = await page.locator('#lines').textContent(); await page.close(); return text.trim().split('\n'); };
        const all = await lines(''); for (const l of all) console.log('  ' + l); assert.match(all[all.length - 1], /^DONE: 10 lines, 0 FAIL$/, 'the measuring page');
        for (const p of ['echo', 'pitch', 'cutoff', 'envelope', 'vibrato', 'limit', 'click']) { const bad = (await lines('?plant=' + p)).filter(l => l.startsWith('FAIL')); assert(bad.length && bad.every(l => l.startsWith('FAIL  ' + p)), `?plant=${p}: ${bad.join(' / ') || 'no line says FAIL'}`); } console.log('  measuring page: 7 planted mistakes, each one refused by its own line');
        /* M11: a tab that the browser freezes. Playwright keeps its own tabs in front, and a tab in front never freezes. So this one is opened by the browser itself. The timers of the page have to stand still, or nothing was frozen. */
        const frozen = async deaf => {
            const b = await app.newBrowserCDPSession(), { targetId } = await b.send('Target.createTarget', { url: 'about:blank' }), { sessionId } = await b.send('Target.attachToTarget', { targetId, flatten: false }), open = new Map(), rest = ms => new Promise(d => setTimeout(d, ms)); let id = 0;
            b.on('Target.receivedMessageFromTarget', e => { const m = JSON.parse(e.message); if (open.has(m.id)) { open.get(m.id)(m); open.delete(m.id); } });
            const send = (method, params = {}) => new Promise((ok, no) => { const n = ++id; open.set(n, m => m.error ? no(new Error(m.error.message)) : ok(m.result)); b.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id: n, method, params }) }).catch(no); });
            const run = async expression => { const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.exceptionDetails) throw new Error('M11: ' + (r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text)); return r.result.value; };
            const until = async what => { for (const end = Date.now() + 30000; !await run('!!(' + what + ')'); await rest(100)) assert(Date.now() < end, 'M11: waited in vain for ' + what); };
            const early = [typeof tour.spy === 'function' ? '(' + tour.spy + ')();' : tour.spy, "const add = EventTarget.prototype.addEventListener; window.told = []; for (const k of ['freeze', 'resume', 'visibilitychange']) add.call(document, k, () => told.push(k + ' ' + document.visibilityState));", deaf ? "EventTarget.prototype.addEventListener = function (k, ...a) { if (!/^(visibilitychange|freeze|resume|pagehide|pageshow)$/.test(k)) add.call(this, k, ...a); };" : ''].join('\n');
            await send('Page.enable'); await send('Page.addScriptToEvaluateOnNewDocument', { source: `{ ${early} }` }); await send('Page.navigate', { url: `${at}/index.html#module-16/lesson-17` }); await until("document.querySelector('.lesson-content h2') && window.SynthLab");
            await run("{ const d = document.createElement('div'); d.id = 'example-a'; document.querySelector('.lesson-content h2').after(d); SynthLab.synth('example-a', { blocks: ['oscillator'], circuit: true }); document.querySelector('#example-a [data-do=play]').click(); window.ticks = []; setInterval(() => ticks.push(performance.now()), 100); }"); await until('heard.loud > 0.0005'); await rest(500);
            await send('Page.setWebLifecycleState', { state: 'frozen' }); await rest(1500); await send('Page.setWebLifecycleState', { state: 'active' }); await rest(500);
            const r = await run('({ told, still: ticks.reduce((m, t, i) => Math.max(m, i ? t - ticks[i - 1] : 0), 0), loud: heard.loud, playing: SynthLab.engine.mounted().some(m => m.playing()) })'); await b.send('Target.closeTarget', { targetId }); return r;
        };
        const judge = r => { assert(r.told.some(k => k.startsWith('freeze')) && r.still > 1000, 'M11: this browser did not freeze the tab'); assert(!r.playing && r.loud === 0, 'M11: a sound after a frozen tab'); };
        const r = await frozen(); console.log(`  M11: the browser said ${r.told.join(', ') || 'nothing'}, and the page stood still for ${Math.round(r.still)} ms. After it the instrument ${r.playing ? 'plays' : 'is silent'}.`); judge(r);
        const deaf = await frozen(true); assert.throws(() => judge(deaf), /a sound after a frozen tab/, 'M11 did not notice an instrument that does not listen to the browser'); console.log('  M11: refused, an instrument that does not listen to the browser');
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
    console.log(`PASS - in a browser: ${found.length} lessons, the measuring page and a frozen tab.`);
}
Promise.resolve().then(plain).then(found => process.argv.includes('--browser') && browser(found)).catch(e => { console.error('FAIL - ' + (e.code === 'ERR_ASSERTION' ? e.message : e.stack)); process.exit(1); });

'use strict';

// The browser part for the lessons of Module 39. It opens one lesson, plays every instrument of assets/synth-lab.js that the lesson mounted, and measures what a writer cannot hear:
//   M1  silence before the first tap, also after every other control of the lesson was used       M2  silence after Stop, whatever the reader moves then
//   M3  no click while a knob is dragged through all of its places, with each swap of a part      M4  no click when a control of the lesson sets the instrument
//   M5  no flat tops and no steady voltage in the sound                                           M6  the loudness, for the start, each swap, each question and each control of the lesson
//   M7  every number with data-promise against the sound                                          M8  each ready sound that the lesson offers keeps its promise
//   M9  two instruments never play together                                                       M10 leaving the lesson ends the sound, and coming back starts none
//   layout  Play, the knobs and the drawing are in a window of 390 by 664 together, nothing is under the round arrow, and the page does not move sideways
//
//   node tools/music-tour.js 39-1                 all checks for one lesson          --only=M7,layout   some of them
//   node tools/music-tour.js 39-1 --plants        the planted mistakes as well: each one has to be noticed by its own check
//   node tools/music-tour.js --page=C:/x/trial.html --at=16-17                       a page that is not in the tree, shown in the place of a lesson that is
// It needs Playwright. The sound goes nowhere (--mute-audio).
const fs = require('fs'), http = require('http'), path = require('path'), assert = require('assert/strict');
const { LOUDEST, PROMISE, HOW, called, spy } = require('./test-synth-lab.js'), { KINDS, read, find } = require('./fixtures/music-promises.js');
const ROOT = path.join(__dirname, '..'), MEASURE = fs.readFileSync(path.join(__dirname, 'fixtures', 'synth-measure.js'), 'utf8');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
/* BENT is the share of samples that the last curve bends, STEADY the steady part of the sound against the full scale in front of that curve.
   Measured on 2026-12-29: at most 0.0005 for the start, each swap, each question and each ready sound of both instruments, and at most 0.0072 for the lowest start that a lesson can have, octave -2 with 10 nF. */
const LIMITS = { click: 1.6, bent: 0, steady: 0.0075 };

const CHECKS = {
    async M1({ page, own, quiet }) { const used = await own(); await quiet('before the first tap'); assert.equal(await page.evaluate(() => heard.devices), 0, 'M1: an audio device before the first tap'); return `${used} controls of the lesson used`; },
    async M2({ hosts, play, stop, own, quiet }) { let used = 0; for (const h of hosts) { await play(h); await stop(h); await quiet(h + ', after Stop'); used = await own(); await quiet(h + ', after the controls', 0); } return `${hosts.length} instruments, ${used} controls of the lesson used`; },
    async M3({ page, list }) {
        const all = await page.evaluate(async list => { const out = []; for (const { kind, blocks, settings } of list) for (const swap of Desk.swaps(kind, blocks)) for (const [knob, up] of Desk.knobs(kind, blocks).flatMap(k => [[k, true], [k, false]])) out.push([`${knob} ${up ? 'up' : 'down'}${Object.entries(swap).map(e => ' with ' + e.join(' '))}`, await Desk.drag(kind, { ...settings, ...swap }, knob, up)]); return out; }, list);
        for (const [what, v] of all) assert(v < LIMITS.click, `M3: ${what}: a step ${v.toFixed(2)} times as sharp as the sound`); const [what, v] = all.reduce((a, b) => b[1] > a[1] ? b : a); return `${all.length} drags, the sharpest is ${what} with ${v.toFixed(2)}`;
    },
    async M4({ page, list }) {
        const sets = await controls(page);
        for (const [id, kind, a, b] of sets) for (const [from, to] of [[a, b], [b, a]]) { const v = await page.evaluate(([k, a, b]) => Desk.leap(k, a, b), [kind, from, to]); assert(v < LIMITS.click, `M4: ${id}: a step ${v.toFixed(2)} times as sharp as the sound`); } return `${sets.length} controls of the lesson set an instrument`;
    },
    async M5({ page, list }) {
        let bent = 0, steady = 0; for (const [what, kind, set] of await settings(page, list)) { const r = await page.evaluate(([k, s]) => Desk.flat(k, s), [kind, set]); assert(r.bent <= LIMITS.bent, `M5: ${what}: the last curve bends ${Number((100 * r.bent).toPrecision(2))}% of the samples`); assert(Math.abs(r.steady) <= LIMITS.steady, `M5: ${what}: a steady part of ${r.steady.toFixed(4)}`); bent = Math.max(bent, r.bent); steady = Math.max(steady, Math.abs(r.steady)); } return `bent ${(100 * bent).toFixed(2)}%, steady part at most ${steady.toFixed(4)}`;
    },
    async M6({ page, list }) {
        let most = -99; for (const [what, kind, set] of [...await settings(page, list), ...(await controls(page)).flatMap(([id, kind, a, b]) => [[`${id} of the lesson, at one end`, kind, a], [`${id} of the lesson`, kind, b]])]) for (const how of HOW[kind]) { const { loud } = await page.evaluate(([k, s, h]) => Desk.heard(k, s, h === null ? undefined : h), [kind, set, how === undefined ? null : how]), limit = LOUDEST[kind][called(how)]; assert(loud <= limit + 0.2, `M6: ${what}, ${called(how)}: ${loud.toFixed(1)} LUFS, louder than ${limit}`); most = Math.max(most, loud); } return `at most ${most.toFixed(1)} LUFS`;
    },
    async M7({ page, list }) {
        const found = await page.$$eval('.lesson-content [data-promise]', l => l.map(e => [e.dataset.promise, e.dataset.at || '', e.textContent])); assert(found.length, 'M7: no number of this lesson has data-promise'); const out = [];
        for (const [kind, at, text] of found) { const p = read(kind, at, text, list), got = await page.evaluate(p.measure, p.set); p.check(got, m => assert.fail(`M7: ${kind} "${text.trim()}" (${at}): ${m}`)); out.push(`${kind} ${text.trim()}`); } return out.join(', ');
    },
    async M8({ page, list }) {
        const out = []; for (const { kind, blocks, host } of list) {
            const { offered, missing } = await page.evaluate(([h, k, b]) => {
                const E = SynthLab.engine, names = [...document.querySelectorAll(`#${h} [data-preset]`)].map(e => e.textContent), all = k === 'synth' ? E.SYNTH : E.PEDAL;
                const missing = E.READY[k].filter(s => names.includes(s.name)).flatMap(({ name, set }) => Object.entries(all).filter(([g, { knobs, pick }]) => !b.includes(g) && Object.keys(set).some(key => key === g || key in knobs || (pick && pick.of === key))).map(([g]) => `${name} needs ${g}`));
                return { offered: E.sounds(k, Object.fromEntries(b.map(g => [g, all[g]]))).filter(s => names.includes(s.name)), missing };
            }, [host, kind, blocks]);
            assert.equal(missing.length, 0, `M8: ${host}: ${missing.join(', ')}`);
            for (const { name, set } of offered) { const [kept, words] = await PROMISE[name]((f, x) => page.evaluate(f, x), set); assert(kept, `M8: ${name} on ${host}: ${words}`); out.push(name); }
        } return out.join(', ') || 'no ready sound is offered';
    },
    async M9({ page, hosts, play, stop, quiet, playing }) {
        for (const a of hosts) for (const b of hosts) if (a !== b) { await play(a); await play(b); assert.deepEqual(await playing(), [b], `M9: ${a} goes on under ${b}`); await stop(b); await quiet('M9: after Stop'); }
        const old = page.locator('.listen [data-sound="0"]').first(); if (await old.count()) { await play(hosts[0]); await old.click(); await page.waitForTimeout(200); assert.deepEqual(await playing(), [], 'M9: the instrument goes on under a sound of the lesson'); await play(hosts[0]); assert(await page.locator('.listen [data-sound=stop]').first().isDisabled(), 'M9: a sound of the lesson goes on under the instrument'); } return hosts.length > 1 ? 'one at a time' : 'one instrument';
    },
    async M10({ page, hosts, play, quiet, ready, playing }) {
        const ways = { 'the round arrow': () => page.evaluate(() => document.getElementById('next-lesson-fab').click()), 'a link in the text': () => page.evaluate(() => { const a = document.querySelector('.lesson-content a[href^="#module-"]:not(.next-fab)'); if (a) a.click(); return Boolean(a); }) }, went = [], back = () => page.evaluate(() => { history.back(); }).catch(() => {}).then(() => page.waitForTimeout(600));      /* page.goBack() waits for a load that never comes when the browser kept the page. */
        for (const [name, go] of Object.entries(ways)) { await play(hosts[0]); if (await go() === false) { await page.evaluate(() => SynthLab.stop()); continue; } await quiet('M10: ' + name); await back(); await ready(); await quiet('M10: back after ' + name); assert.deepEqual(await playing(), [], 'M10: back after ' + name); went.push(name); }
        await play(hosts[0]); await page.goto('about:blank'); await back(); await ready(); const kept = await page.evaluate(() => heard.devices > 0); await quiet('M10: back from another page'); assert.deepEqual(await playing(), [], 'M10: the button says Stop after another page'); went.push('another page' + (kept ? ', which the browser had kept' : ', loaded again'));
        await play(hosts[0]); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))); await quiet('M10: pagehide'); await page.evaluate(() => dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }))); await quiet('M10: pageshow'); return went.join(', ');
    },
    async layout({ page, hosts, play, width, height }) {
        const out = []; for (const h of hosts) { await play(h); for (const block of await page.$$eval(`#${h} [data-circuit-of]`, l => l.map(e => e.dataset.circuitOf))) {
            const r = await page.evaluate(async ([h, block]) => {
                const box = document.getElementById(h), wait = ms => new Promise(d => setTimeout(d, ms)), tap = box.querySelector(`[data-circuit-of="${block}"]`), seen = e => e.getClientRects().length > 0; if (!seen(tap)) { box.querySelector(`[data-block="${block}"]`).click(); await wait(80); } if (tap.getAttribute('aria-pressed') === 'true') { tap.click(); await wait(80); } tap.click(); await wait(700);
                const fab = document.getElementById('next-lesson-fab'), f = fab.getBoundingClientRect(), there = !fab.hidden && getComputedStyle(fab).visibility !== 'hidden' && f.width, at = q => { const e = [...box.querySelectorAll(q)].find(seen); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.top), Math.round(r.bottom)]; };
                return { stop: at('.sd-stop'), knobs: at(`.sd-panel[data-open] .sd-knobs`) || at(`.sd-pedal[data-group="${block}"] .sd-knobs`), drawing: at('.sd-circuit svg'), under: there ? [...box.querySelectorAll('button, input, [data-key], [data-part], .sd-circuit text')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.left < f.right && b.right > f.left && b.top < f.bottom && b.bottom > f.top; }).length : 0, wide: document.documentElement.scrollWidth - innerWidth };
            }, [h, block]), where = `layout: ${h}, ${block}, ${width} pixels wide: `;
            assert.equal(r.wide, 0, where + 'the page moves sideways'); assert.equal(r.under, 0, where + `${r.under} parts lie under the round arrow`); for (const k of ['stop', 'knobs', 'drawing']) assert(r[k] && r[k][0] >= 0 && r[k][1] <= height, where + `${k} is out of the window: ${r[k]} of ${height}`); out.push(`${block} ${r.drawing[1]}`);
        } } return `the drawings end at ${out.join(', ')} of ${height}`;
    }
};
/* What the listener of test-synth-lab.js does not tell: whether an audio device runs, how often one was made or woken, and how long a round of the tune lasts, or of the guitar. The slowest one that was on the page so far counts. */
const ears = () => {
    const Real = window.AudioContext, all = []; let slowest = 0; window.AudioContext = class extends Real { constructor(...a) { super(...a); all.push(this); heard.woken++; } resume() { heard.woken++; return super.resume(); } };
    Object.assign(window.heard, { woken: 0, awake: () => all.some(d => d.state === 'running'), round: () => slowest = Math.max(slowest, ...SynthLab.engine.mounted().map(m => m.kind === 'synth' ? 240 / m.settings.tempo : SynthLab.engine.phrase().seconds)) });
};
/* What each control of the lesson changes in an instrument: a slider from one end to the other, each entry of a list, and a button from before the tap to after it. */
const controls = page => page.evaluate(() => {
    const out = [], all = SynthLab.engine.mounted(), now = () => all.map(m => ({ ...m.settings })), send = e => { for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); };
    for (const e of document.querySelectorAll('.lesson-content input, .lesson-content select, .lesson-content button')) {
        if (e.closest('.sd, .listen, .lesson-nav') || e.disabled) continue; const name = e.id || e.textContent.trim() || e.value, pair = (a, b) => b.forEach((s, i) => { if (JSON.stringify(a[i]) !== JSON.stringify(s)) out.push([name, all[i].kind, a[i], s]); }), was = e.value;
        if (e.type === 'range') { e.value = e.min || 0; send(e); const a = now(); e.value = e.max || 100; send(e); pair(a, now()); e.value = was; send(e); }
        else if (e.tagName === 'SELECT') { for (const o of e.options) { const a = now(); e.value = o.value; send(e); pair(a, now()); } e.value = was; send(e); }
        else if (e.matches('button, [type=radio], [type=checkbox]')) { const a = now(); e.click(); pair(a, now()); }
    }
    return out;
});
/* The settings that a lesson brings by itself: the start, each swap and the answer of each question. */
const settings = (page, list) => page.evaluate(list => list.flatMap(({ host, kind, blocks, settings }) => [['the start of ' + host, kind, settings], ...Desk.swaps(kind, blocks).slice(1).map(s => [`${host} with ${Object.entries(s).join(' ')}`, kind, { ...settings, ...s }]), ...Desk.asks(kind, blocks).map(([v, s]) => [`the question of ${v}`, kind, { ...settings, ...s }])]), list);

/* Planted mistakes that fit every lesson: [check, what, the file, a change of its text]. A change that finds nothing to change gives null, and then the mistake does not fit this lesson. */
const swap = (from, to) => text => { assert.equal(text.split(from).length, 2, 'planted mistake not placed: ' + from); return text.replace(from, () => to); }, ENGINE = 'assets/synth-lab.js';
const added = code => html => { const at = html.lastIndexOf('</script>'); assert(at > 0, 'the lesson has no script'); return html.slice(0, at) + '\n;' + code + '\n' + html.slice(at); };
const PLANTS = [
    ['M1', 'the lesson taps Play by itself', 'lesson', added(`setTimeout(() => document.querySelector('.sd [data-do=play]').click(), 200);`)],
    ['M2', 'a slider that calls Play after Stop', 'lesson', html => added(`document.getElementById('planted').addEventListener('input', () => { if (window.heard.devices) document.querySelector('.sd [data-do=play]').click(); });`)(html.replace('</h2>', '</h2><input type="range" id="planted" aria-label="planted">'))],
    /* The slider is the last control of the lesson. Its first note comes 1.55 s after the last movement, so a single look after 0.45 s falls into a rest. */
    ['M2', 'a slider that starts a tune after Stop, and the tune begins with three rests', 'lesson', added(`{ const e = document.createElement('input'); e.type = 'range'; document.querySelector('.lesson-content').append(e); e.addEventListener('input', () => { if (!window.heard.devices) return; const m = SynthLab.engine.mounted().find(m => m.kind === 'synth'); m.set({ tempo: 60, notes: [0, 0, 0, 1, 6, 1, 5, 4] }); document.querySelector('#' + m.host + ' [data-do=play]').click(); }); }`), null, 'synth', 'a sound'],
    /* A look after all controls misses these two, because the sound has ended by then. */
    ['M2', 'a button that plays after Stop, and the next button ends it', 'lesson', added(`for (const what of ['play', 'stop']) { const e = document.createElement('button'); e.type = 'button'; e.textContent = 'planted ' + what; document.querySelector('.lesson-content').append(e); e.addEventListener('click', () => { if (window.heard.devices) document.querySelector('.sd [data-do=' + what + ']').click(); }); }`), null, null, 'planted play'],
    ['M2', 'a slider that plays only at its upper end', 'lesson', added(`{ const e = document.createElement('input'); e.type = 'range'; e.id = 'planted'; e.max = 100; document.querySelector('.lesson-content').append(e); e.addEventListener('input', () => { if (window.heard.devices) document.querySelector('.sd [data-do=' + (e.value === e.max ? 'play' : 'stop') + ']').click(); }); }`), null, null, 'planted'],
    ['M2', 'a slider that plays 0.8 s later', 'lesson', added(`{ const e = document.createElement('input'); e.type = 'range'; document.querySelector('.lesson-content').append(e); let late; e.addEventListener('input', () => { clearTimeout(late); if (window.heard.devices) late = setTimeout(() => document.querySelector('.sd [data-do=play]').click(), 800); }); }`), null, null, 'after the controls: a sound'],
    ['M2', 'a tune that goes on after Stop', ENGINE, swap('end.close(); made.stop(t + 0.15); setTimeout(() => end.out.disconnect(), 200); tell = setTimeout(() => { if (!playing) device.suspend(); }, 3000);', 'if (made.steps) made.steps.plan(t + 30); else end.close();'), null, 'synth', 'after Stop: a sound'],
    ['M3', 'knobs that jump', ENGINE, swap('param.setTargetAtTime(value, ctx.currentTime, slow)', 'param.setValueAtTime(value, ctx.currentTime)'), null, 'filter'],
    /* Each step is about 1.85 times as sharp as the sound at rest, and the knob that makes it has to be the one that is refused. */
    ['M3', 'one step while Pulse width moves', ENGINE, text => swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate); tick.offset.value = width > 0.3 ? 0.46 : 0;')(swap('let held = false;', 'let held = false; const tick = run(constant(ctx, 0)); tick.connect(out);')(text)), null, 'synth', 'M3: width'],
    ['M3', 'one step while Rate moves', ENGINE, text => swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate); tick.offset.value = rate > 1 ? 0.37 : 0;')(swap('let held = false;', 'let held = false; const tick = run(constant(ctx, 0)); tick.connect(out);')(text)), null, 'slow', 'M3: rate'],
    ['M3', 'one step while Attack moves', ENGINE, text => swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate); tick.offset.value = set.attack > 0.5 ? 0.37 : 0;')(swap('let held = false;', 'let held = false; const tick = run(constant(ctx, 0)); tick.connect(out);')(text)), null, 'envelope', 'M3: attack'],
    ['M3', 'an envelope that starts from 0 at each movement of its knobs', ENGINE, swap('let at = t, from = level(t);', 'let at = t, from = 0;'), null, 'envelope', 'M3: attack'],
    /* A sound without a filter is sharp itself. With one voice a step of 0.4 counts 1.40 there, and 0.6 counts at least 2.10 for every set of blocks. */
    ['M4', 'a slider that sets the instrument with a step', ENGINE, text => swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate); tick.offset.value = octave > 0 ? 0.6 : 0;')(swap('let held = false;', 'let held = false; const tick = run(constant(ctx, 0)); tick.connect(out);')(text)), html => added(`document.getElementById('planted').addEventListener('input', e => SynthLab.engine.mounted()[0].set({ octave: e.target.value < 50 ? -1 : 1, wave: e.target.value < 50 ? 'saw' : 'triangle', time: e.target.value < 50 ? 40 : 300 }));`)(html.replace('</h2>', '</h2><input type="range" id="planted" aria-label="planted">')), 'synth'],
    ['M4', 'a button that sets the instrument with a step', ENGINE, text => swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate); tick.offset.value = set.wave === "triangle" ? 0.6 : 0;')(swap('let held = false;', 'let held = false; const tick = run(constant(ctx, 0)); tick.connect(out);')(text)), html => added(`document.getElementById('planted').addEventListener('click', () => { const m = SynthLab.engine.mounted()[0]; m.set({ octave: m.settings.octave > 0 ? 0 : 1, wave: m.settings.wave === 'triangle' ? 'saw' : 'triangle' }); });`)(html.replace('</h2>', '</h2><button type="button" id="planted">planted</button>')), 'synth', 'M4: planted'],
    ['M6', 'a button of the lesson that sets a sound that is too loud', 'lesson', html => added(`document.getElementById('planted').addEventListener('click', () => SynthLab.engine.mounted().find(m => m.blocks.includes('envelope')).set({ wave: 'triangle', sustain: 1 }));`)(html.replace('</h2>', '</h2><button type="button" id="planted">planted</button>')), null, 'envelope', 'planted'],
    /* The oscillator alone reaches 0.09 in front of the curve, which bends from 0.6 on. Four times as much is still straight there, so that was no mistake to notice. */
    ['M5', 'sixteen times too much in front of the last curve', ENGINE, swap('input = amplify(ctx, 0.25)', 'input = amplify(ctx, 4)'), null, null, 'the last curve bends'],
    ['M5', 'a small steady part behind the instrument', ENGINE, swap('chain(sum, vca, load, tremble, out);', 'chain(sum, vca, load, tremble, out); run(constant(ctx, 0.04)).connect(out);'), null, 'synth', 'a steady part'],
    ['M6', 'an instrument that is three times as loud', ENGINE, swap('aim(load.gain, full * even(set))', 'aim(load.gain, 3 * full * even(set))'), null, 'synth'],
    ['M7', 'a printed number that is off by a fifth', 'lesson', html => html.replace(/(data-promise="[^"]*"[^>]*>)([\d.,]+)/, (_, a, n) => a + Number((n.replace(',', '') * 1.2).toPrecision(4)))],
    ['M7', 'a lesson without a promise', 'lesson', html => html.replace(/ data-promise="[^"]*"/g, '')],
    ['M7', 'a setting that does not exist', 'lesson', html => html.replace(/data-at="/, 'data-at="cutof:3,')],
    ['M7', 'a sound that no longer follows the parts', ENGINE, text => text.replace("440 * Math.pow(2, (48 + key - 69) / 12)", '444 * Math.pow(2, (48 + key - 69) / 12)').replace('w * cutoff / MIDDLE', '1.05 * w * cutoff / MIDDLE').replace('aim(slow.frequency, rate)', 'aim(slow.frequency, 1.1 * rate)').replace('const time = s.time / 1000', 'const time = s.time / 990').replace('set.release / 3', 'set.release / 2').replace('set.attack / Math.log(3)', 'set.attack / 1').replace('aim(band.frequency, s.rock ? s.heel * Math.pow(2, span / 2400) : s.toe)', 'aim(band.frequency, 1.15 * (s.rock ? s.heel * Math.pow(2, span / 2400) : s.toe))').replace('pairs.forEach(n => aim(n.frequency, (s.highest + s.lowest) / 2))', 'pairs.forEach(n => aim(n.frequency, 1.15 * (s.highest + s.lowest) / 2))').replace('s.collector(v * s.volts)', 's.collector(v * s.volts + 0.0025)')],
    /* 26.8 of 30 cents at 6 Hz, and 29.97 at 0.5 Hz. */
    ['M7', 'a vibrato that gets shallower at 6 Hz and not at 0.5 Hz', ENGINE, swap("aim(toPitch.gain, CENTS * lfo('pitch'))", "aim(toPitch.gain, CENTS * lfo('pitch') / Math.hypot(1, rate / 12))"), html => html.replace(/(data-promise="depth"[^>]*data-at="[^"]*)"/g, '$1,rate:6"'), 'depth', 'M7: depth'],
    ['M7', 'a slow wave that runs 10% too fast above 20 Hz', ENGINE, swap('aim(slow.frequency, rate);', 'aim(slow.frequency, rate > 20 ? 1.1 * rate : rate);'), null, 'fast', 'M7: rate'],
    ['M8', 'ready sounds without their block', ENGINE, swap("groups[g] || !Object.keys(set).some", "true || !Object.keys(set).some"), null, 'less'],
    ['M9', 'two instruments at once', ENGINE, swap('if (playing) playing.stop(); if (root.AudioLab', 'if (root.AudioLab'), null, 'two'],
    ['M10', 'no end when the page goes away', ENGINE, swap("root.addEventListener('pagehide', stop);", '')],
    ['M10', 'a lesson that plays when the page comes back', 'lesson', added(`addEventListener('pageshow', e => { if (e.persisted) document.querySelector('.sd [data-do=play]').click(); });`)],
    ['layout', 'a second row above the knobs', ENGINE, swap(`<p class="sd-state" role="status"></p>`, `<p class="sd-state" role="status"></p><style>.sd-panels::before { content: ''; display: block; height: 60px } .sd-knobs { margin-top: 60px }</style>`)]
];

/* One lesson from the tree or from memory. lesson: '39-1'. Or html with hash and file, the address and the path under which the page asks for it. */
module.exports = async function tour({ lesson, html, hash, file, only, plants = false, more = [], photos = process.env.MUSIC_PHOTOS, log = console.log }) {
    const [m, n] = (lesson || '').split('-'); file = file || `lessons/module-${m}/lesson-${String(n).padStart(2, '0')}.html`; hash = hash || `#module-${m}/lesson-${n}`; html = html || fs.readFileSync(path.join(ROOT, file), 'utf8');
    const { chromium } = require('playwright'), served = new Set(); let changed = {};
    const server = http.createServer((q, a) => { const name = decodeURIComponent(q.url.split('?')[0]).replace(/^\//, '') || 'index.html', f = path.join(ROOT, name), text = changed[name] ?? (name === file ? html : null); if (text === null && (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory())) { a.writeHead(404); return a.end(); } a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', ...(name === 'index.html' ? {} : { 'cache-control': 'no-store' }) }); if (text !== null) { served.add(name); a.end(text); } else fs.createReadStream(f).pipe(a); });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    /* Playwright switches off the cache that keeps a page when the reader goes back. M10 needs it. */
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'], ignoreDefaultArgs: ['--disable-back-forward-cache'] });
    async function visit(name, { width, height }) {
        const page = await app.newPage({ viewport: { width, height }, hasTouch: width < 500, isMobile: width < 500, serviceWorkers: 'block' }), errors = []; page.on('pageerror', e => errors.push(e.message)); await page.addInitScript(`(${spy})(); (${ears})();`);
        try {
            const ready = async () => { await page.waitForFunction(() => document.querySelector('.lesson-content .sd svg') && window.SynthLab.engine.mounted().length, null, { timeout: 15000 }).catch(() => assert.fail('no instrument of synth-lab.js on the page')); await page.waitForTimeout(500); await page.evaluate(() => { heard.round(); }); };      /* The round is noted here, because the next page may have no instrument. */
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html${hash}`); await ready(); await page.addScriptTag({ content: MEASURE });
            const list = await page.evaluate(() => SynthLab.engine.mounted().map(({ host, kind, blocks, settings }) => ({ host, kind, blocks, settings }))), playing = () => page.evaluate(() => SynthLab.engine.mounted().filter(m => m.playing()).map(m => m.host));
            /* A tune has rests, and each of its notes ends before the next one starts, so a look at one moment proves nothing. This one lasts a whole round. */
            const quiet = async (why, fade = 450) => { await page.waitForTimeout(fade); const [most, round] = await page.evaluate(async () => { const s = heard.round(); heard.peak = 0; await new Promise(d => setTimeout(d, 1000 * s)); return [heard.peak, s]; }); assert(round > 1, `${name}: ${why}: listened for ${round} s only`); assert.equal(most, 0, `${name}: ${why}: a sound`); };
            const play = async h => { await page.evaluate(h => document.querySelector(`#${h} .sd-top`).scrollIntoView({ block: 'start', behavior: 'instant' }), h); await page.locator(`#${h} [data-do=play]`).click(); await page.waitForFunction(() => heard.loud > 0.0005, null, { timeout: 4000 }).catch(() => assert.fail(`${name}: ${h}: no sound after Play`)); }, stop = h => page.locator(`#${h} [data-do=stop]`).click();
            /* Uses every control of the lesson that does not belong to an instrument or to an older sound of the page. After each movement it looks whether something sounds, because the next control can end a sound that this one started.
               Without a running audio device there is no sound. So the look is short while all devices sleep, and it lasts a whole round of the tune after a movement that wakes one. An instrument puts its device to sleep 3 s after Stop. */
            const own = async () => {
                const { used, sound } = await page.evaluate(async () => {
                    const wait = ms => new Promise(d => setTimeout(d, ms)); let used = 0; heard.peak = 0; for (let i = 0; i < 80 && heard.awake(); i++) await wait(50); if (heard.peak) return { used, sound: 'before the first control' };
                    for (const e of document.querySelectorAll('.lesson-content input, .lesson-content select, .lesson-content summary, .lesson-content button')) {
                        if (e.closest('.sd, .listen, .lesson-nav') || e.disabled) continue; used++; const set = v => () => { e.value = v; for (const n of ['input', 'change']) e.dispatchEvent(new Event(n, { bubbles: true })); };
                        for (const move of e.type === 'range' ? [e.min || 0, e.max || 100, e.value].map(set) : e.tagName === 'SELECT' ? [...[...e.options].map(o => o.value), e.value].map(set) : e.matches('button, summary, [type=radio], [type=checkbox]') ? [() => e.click()] : []) {
                            const before = heard.woken; move(); await wait(20); if (heard.woken > before || heard.awake()) for (const end = performance.now() + 1000 * heard.round(); performance.now() < end && !heard.peak;) await wait(20);
                            if (heard.peak) return { used, sound: 'after the control ' + (e.id || e.textContent.trim().slice(0, 60) || e.type) };
                        }
                    } return { used };
                }); assert(!sound, `${name}: a sound ${sound}`); return used;
            };
            const said = await CHECKS[name]({ page, list, hosts: list.map(l => l.host), play, stop, quiet, own, ready, playing, width, height }); assert.deepEqual(errors, [], `${name}: the page reports a mistake`); return said;
        } finally { await page.close(); }
    }
    const sizes = name => name === 'layout' ? [{ width: 390, height: 664 }, { width: 1043, height: 900 }] : [{ width: 1043, height: 900 }], run = async name => { const out = []; for (const size of sizes(name)) out.push(await visit(name, size)); return out.join(' | '); };
    /* A measurement in real time can be disturbed by other work on the computer. So a red check runs once more, and the line says so. */
    const steady = async name => { try { return await run(name); } catch (e) { if (e.code !== 'ERR_ASSERTION') throw e; try { return `${await run(name)} (green in the second run, the first one said: ${e.message.split('\n')[0]})`; } catch (again) { throw again; } } };
    const names = Object.keys(CHECKS).filter(k => !only || only.includes(k)); let refused = 0, none = [];
    try {
        for (const name of names) log(`  ${name}: ${await steady(name)}`);
        /* The lesson scrolls inside its frame, so a photo of it shows one window only. For the photo the window gets as high as the lesson. */
        if (photos) for (const width of [390, 1043, 1280]) { const page = await app.newPage({ viewport: { width, height: width === 390 ? 664 : 900 } }); await page.goto(`http://127.0.0.1:${server.address().port}/index.html${hash}`); await page.waitForSelector('.lesson-content .sd svg'); await page.waitForTimeout(900); await page.setViewportSize({ width, height: Math.min(15000, 400 + await page.evaluate(() => document.querySelector('.lesson-content').scrollHeight)) }); await page.waitForTimeout(500); await page.locator('.lesson-content').screenshot({ path: path.join(photos, `tour-${path.basename(file, '.html')}-${width}.png`) }); await page.close(); }
        if (plants) {
            const kinds = html.match(/SynthLab\.(synth|pedals)\(/g) || [], synths = (html.match(/SynthLab\.synth\([^;]*;/g) || []), has = block => synths.some(call => !/blocks:/.test(call) || call.includes(`'${block}'`)), fits = need => !need || (need === 'depth' ? find(html).some(p => p.kind === 'depth') : need === 'fast' ? find(html).some(p => p.kind === 'rate' && read(p.kind, p.at, p.text).goal > 20) : need === 'synth' ? synths.length > 0 : need === 'two' ? kinds.length > 1 : need === 'slow' ? has('lfo') : need === 'envelope' || need === 'filter' ? has(need) : /blocks:|pedals:/.test(html));
            for (const [name, what, where, change, also, need, says = name] of [...PLANTS, ...more]) {
                if (!names.includes(name)) continue; if (!fits(need)) { none.push(what); continue; }
                const key = where === 'lesson' ? file : where, was = where === 'lesson' ? html : fs.readFileSync(path.join(ROOT, where), 'utf8'), now = change(was); assert.notEqual(now, was, 'planted mistake not placed: ' + what);
                changed = { [key]: now, ...(also ? { [file]: also(html) } : {}) }; served.clear(); let caught = null; try { await run(name); } catch (e) { caught = e; } assert(served.has(key), 'the browser never got the changed file: ' + what); changed = {};
                assert(caught && caught.code === 'ERR_ASSERTION' && caught.message.startsWith(name) && caught.message.includes(says), `not noticed: ${what}${caught ? ' (' + caught.message.split('\n')[0] + ')' : ''}`); log(`  refused, ${what}: ${caught.message.split('\n')[0].slice(0, 170)}`); refused++;
            }
        }
        log(`PASS - ${hash}: ${names.join(', ')}.${plants ? ` ${refused} planted mistakes were refused.${none.length ? ` Not fitting here: ${none.join(', ')}.` : ''}` : ''}`); return refused;
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
};
Object.assign(module.exports, { CHECKS, PLANTS, LIMITS, KINDS, spy });

if (require.main === module) {
    const option = k => (process.argv.find(a => a.startsWith(`--${k}=`)) || '').slice(k.length + 3), lesson = process.argv.slice(2).find(a => /^\d+-\d+$/.test(a)), at = option('at'), only = option('only') ? option('only').split(',') : undefined, wrong = (only || []).find(k => !CHECKS[k]);
    if (wrong || (!lesson && !(option('page') && at))) { console.error(wrong ? `FAIL - no check is called ${wrong}` : 'FAIL - which lesson? node tools/music-tour.js 39-1'); process.exit(1); }
    module.exports({ lesson: lesson || at, html: option('page') ? fs.readFileSync(option('page'), 'utf8') : undefined, only, plants: process.argv.includes('--plants') }).catch(e => { console.error('FAIL - ' + (e.code === 'ERR_ASSERTION' ? e.message : e.stack)); process.exit(1); });
}

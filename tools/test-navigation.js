#!/usr/bin/env node
/* The ways through the site: the search, the address of a module inside its topic, the line above a lesson,
 * the list at the side, the tiles in Learn, the home page and the round arrow.
 * The first part reads the files. With --browser the pages are opened at three widths (Playwright and a browser needed).
 * --only=name runs one part of the browser test: search, module, line, side, tiles, home, first, never, arrow, numbers, lost. */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..'), read = name => fs.readFileSync(path.join(root, name), 'utf8');
const study = read('assets/study.js');

const topics = [...JSON.parse(study.match(/const library=(\[[\s\S]*?\]\]\]);/)[1])].flat().map(row => row[0]);
const homes = [...study.match(/const topicModules=\[([\s\S]*?)\n\];/)[1].matchAll(/^ \[\[([\d,]*)\]/gm)].map(m => m[1].split(',').filter(Boolean).map(Number));
const topicOf = id => homes.findIndex(row => row.includes(id));

/* ---------- the files ---------- */
if (!process.argv.includes('--browser')) {
    const order = JSON.parse((study.match(/const tileOrder=(\[.*?\]\]);/) || [])[1] || '[]');
    assert.equal(homes.length, topics.length, 'topicModules and library have different lengths');
    assert.deepEqual(order.flat().sort((a, b) => a - b), topics.map((_, i) => i), 'tileOrder does not name every topic once');
    assert.equal(order.flat()[order.flat().indexOf(topics.indexOf('Analog electronics')) + 1], topics.findIndex(name => name.startsWith('Audio')), 'Audio does not follow Analog electronics in Learn');
    for (const name of ['assets/study.js', 'index.html', 'assets/study.css']) assert(!/Change goal|another goal|goal-link|switching18/i.test(read(name)), name + ' still has a part of the page Change goal');
    { const page = read('index.html'), told = page.indexOf("box.id = 'load-problem'"), first = page.search(/<(?:link rel="stylesheet"|script src=)/); assert(told > 0 && told < first, 'the message about a lost file has to stand before the first file'); }
    console.log('PASS: the order of the ' + topics.length + ' topics and the home topic of each module'); process.exit(0);
}

/* ---------- the pages ---------- */
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean);
const AREAS = [['Learn a topic', '#study/learn'], ['Explore career paths', '#study/paths'], ['Study for the FE exam', '#study/fe/1'], ['Practice in a lab', '#study/practice'], ['Prepare for an interview', '#study/interviews'], ['Work on a project', '#study/projects']];

(async () => {
    const { chromium } = require('playwright');
    const channel = process.env.BROWSER_CHANNEL;
    const browser = await chromium.launch({ ...(channel ? { channel } : {}), args: ['--mute-audio'] });
    const serve = route => {
        const u = new URL(route.request().url()), file = path.resolve(root, '.' + u.pathname);
        if (u.origin !== 'http://localhost' || !file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) return route.abort();
        return route.fulfill({ path: file });
    };
    try {
        for (const [width, height] of [[390, 664], [1043, 860], [1280, 860]]) {
            const phone = width < 700, where = ' at ' + width + ' px';
            /** A new reader in a new browser. */
            const visitor = async () => {
                const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone });
                const p = await context.newPage(), errors = [];
                p.on('pageerror', err => errors.push(err.message)); p.setDefaultTimeout(12000);
                await p.route('**/*', serve);
                /** Asks from the outside, because opening a lesson clears the timers of the page. */
                const until = async (ask, arg, told) => {
                    for (const end = Date.now() + 12000; ;) {
                        if (await p.evaluate(ask, arg).catch(() => false)) break;
                        if (Date.now() > end) assert.fail(told + where + ' (the page is ' + await p.evaluate(() => location.hash) + ')');
                        await new Promise(done => setTimeout(done, 40));
                    }
                    await new Promise(done => setTimeout(done, 120));
                };
                const at = (hash, told) => until(h => location.hash === h, hash, told || 'the page does not lead to ' + hash);
                const lesson = key => until(([m, l]) => location.hash === '#module-' + m + '/lesson-' + l && document.querySelectorAll('#lesson-content .card').length > 0 && document.querySelector('.lesson-link.active')?.dataset.lesson === l, key.split(/[.-]/), 'Lesson ' + key + ' does not open');
                const open = async (hash = '') => { await p.goto('about:blank'); await p.goto('http://localhost/index.html' + hash, { waitUntil: 'domcontentloaded' }); if (hash.startsWith('#module-')) await lesson(hash.replace('#module-', '').replace('/lesson-', '-')); else await until(() => document.querySelector('#workbench .emain')?.childElementCount > 0, null, 'nothing opens for ' + hash); };
                const home = async () => { await p.locator('.home-link:visible').first().click(); await until(() => !location.hash && document.querySelector('#workbench .emain')?.childElementCount > 0, null, 'the logo does not open Home'); };
                const search = async words => { await p.locator('.esearch').click(); await at('#study/search'); await p.locator('.efind input').fill(words); };
                const close = async () => { assert.deepEqual(errors, []); await context.close(); };
                return { p, at, lesson, open, home, search, until, close };
            };
            /** The heading of a module is inside the window, and the page did not have to be scrolled by hand. */
            const headed = (p, id) => p.evaluate(id => { const h = document.querySelector('.emain [data-group="' + id + '"] h2'), r = h && h.getBoundingClientRect(); return !!h && r.top >= 0 && r.bottom <= innerHeight && document.activeElement === h; }, id);
            const parts = {
                /* A module is an entry of the search. */
                async search() {
                    const v = await visitor(), { p } = v; await v.open(); await v.search('usb');
                    const first = () => p.locator('#eed-results button').evaluateAll(all => all.slice(0, 3).map(b => b.dataset.action));
                    assert((await first()).includes('module-36'), 'Module 36 is not among the first three results for usb' + where + ': ' + await first());
                    const wrong = await p.evaluate(() => { const box = document.querySelector('.efind input'); return CURRICULUM.modules.filter(m => { box.value = 'module ' + m.id; box.dispatchEvent(new Event('input', { bubbles: true })); return document.querySelector('#eed-results button')?.dataset.action !== 'module-' + m.id; }).map(m => m.id); });
                    assert.deepEqual(wrong, [], 'the search for the number of a module does not find it first' + where);
                    await p.locator('.efind input').fill('usb'); await p.locator('[data-action="module-36"]').click();
                    await v.at('#study/field/' + (topicOf(36) + 1) + '/36'); assert(await headed(p, 36), 'the search opens the topic, but not at Module 36' + where);
                    await v.close();
                },
                /* An address with the number of a module opens the topic there. The older addresses open it at the top. */
                async module() {
                    const v = await visitor(), { p } = v, audio = topicOf(16) + 1, top = () => p.evaluate(() => scrollY);
                    for (const [address, id] of [['16', 16], ['28', 28]]) { await v.open('#study/field/' + audio + '/' + address); assert(await headed(p, id), 'the address of Module ' + id + ' does not show its heading' + where); }
                    await p.locator('[data-group="28"] .lesson-rows a').nth(1).click(); await v.until(() => location.hash.startsWith('#module-28/'), null, 'a lesson of the topic does not open');
                    await p.goBack(); await v.at('#study/field/' + audio + '/28');
                    // Further down the page the reader opens another lesson. Back leads to that place and not to the module of the address.
                    const last = p.locator('.emain [data-group="0"] .lesson-rows a').last(); await last.scrollIntoViewIfNeeded(); await last.click();
                    await v.until(() => location.hash.startsWith('#module-'), null, 'a lesson of the topic does not open');
                    await p.goBack(); await v.at('#study/field/' + audio + '/28'); await p.waitForTimeout(300);
                    assert(await last.evaluate(a => { const r = a.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'Back from a lesson leads to the module of the address and not to the lesson' + where);
                    for (const address of ['', '/99', '/1']) {
                        await v.open('#study/field/' + audio + address); assert.equal(await p.locator('.emain h1').innerText(), topics[audio - 1]);
                        assert.equal(await top(), 0, '#study/field/' + audio + address + ' does not open the topic at its top' + where);
                        assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).map(k => { try { return JSON.parse(localStorage[k]).group; } catch (_) { return undefined; } }).filter(g => g !== undefined)), [0], 'the page remembers a module that the topic does not have' + where);
                    }
                    // From a topic at a module to the same topic by its tile: the tile opens the top.
                    await v.open('#study/field/' + audio + '/28'); await p.locator('.etrail button').first().click(); await v.at('#study/learn');
                    await p.locator('.emain .dest .field').filter({ hasText: topics[audio - 1] }).first().click(); await v.at('#study/field/' + audio); assert.equal(await top(), 0);
                    await v.close();
                },
                /* The line above a lesson: the topic and the module are links. */
                async line() {
                    const v = await visitor(), { p } = v;
                    for (const key of ['16-1', '36-5', '27-20']) {
                        const id = +key.split('-')[0], to = '#study/field/' + (topicOf(id) + 1);
                        await v.open('#module-' + key.replace('-', '/lesson-'));
                        const links = await p.locator('#breadcrumb a').evaluateAll(all => all.map(a => [a.getAttribute('href'), a.getBoundingClientRect().height]));
                        assert.deepEqual(links.map(l => l[0]), [to, to + '/' + id], 'the line above Lesson ' + key + ' does not lead to its topic and its module' + where);
                        if (phone) assert(links.every(l => l[1] >= 44), 'a link in the line above Lesson ' + key + ' is too low for a finger: ' + links.map(l => l[1]));
                        await p.locator('#breadcrumb a').nth(1).click(); await v.at(to + '/' + id); assert(await headed(p, id) || homes[topicOf(id)].length === 1, 'the line above Lesson ' + key + ' opens the topic, but not at the module' + where);
                    }
                    // A lesson that another topic lists too: the module still leads to its own topic.
                    await v.open('#study/field/7'); await p.locator('.lesson-rows a[href="#module-16/lesson-1"]').click(); await v.lesson('16-1');
                    assert.deepEqual(await p.locator('#breadcrumb a').evaluateAll(all => all.map(a => a.getAttribute('href'))), ['#study/field/7', '#study/field/' + (topicOf(16) + 1) + '/16']);
                    await v.close();
                },
                /* The list at the side: its words go on into the search of the site, and the keyboard opens its modules. */
                async side() {
                    const v = await visitor(), { p } = v; await v.open('#module-16/lesson-1');
                    const drawer = async () => { if (width < 981) { await p.locator('.phoneLessons5').click(); await p.waitForTimeout(350); } };
                    await drawer(); const row = p.locator('#search-site'), box = p.locator('#search-input');
                    assert(!await row.isVisible(), 'the row for the whole site shows without words' + where);
                    for (const words of ['amplifier', 'synthesizer <b>']) {
                        await box.fill(words); assert.equal(await row.innerText(), (words === 'amplifier' ? '' : 'No lesson title fits. ') + 'Search the whole site for “' + words + '”');
                        const size = await row.boundingBox(); assert(size.y >= 0 && size.y + size.height <= height && size.height >= (phone ? 44 : 24), 'the row for the whole site is out of sight or too low' + where);
                    }
                    await box.fill('synthesizer'); await row.click(); await v.at('#study/search');
                    assert.equal(await p.locator('.efind input').inputValue(), 'synthesizer', 'the search of the site forgets the words of the side list' + where);
                    assert.equal(await p.locator('#eed-results button').first().getAttribute('data-action'), 'field-' + topics.findIndex(n => n.startsWith('Audio')));
                    await p.goBack(); await v.lesson('16-1'); await drawer(); if (await box.inputValue()) await box.fill('');
                    assert(!await row.isVisible(), 'the row for the whole site stays without words' + where);
                    const head = p.locator('.module-group[data-module="2"] .module-header'), state = () => head.evaluate(h => [h.tagName, h.getAttribute('aria-expanded'), h.parentElement.classList.contains('collapsed')]);
                    assert.deepEqual(await state(), ['BUTTON', 'false', true]); await head.focus(); await p.keyboard.press('Enter'); assert.deepEqual(await state(), ['BUTTON', 'true', false], 'the keyboard does not open a module of the side list' + where);
                    assert.notEqual(await head.evaluate(h => getComputedStyle(h).outlineStyle + getComputedStyle(h).boxShadow), 'nonenone', 'the focus on a module of the side list cannot be seen' + where);
                    assert((await head.boundingBox()).height >= (phone ? 44 : 32), 'a module of the side list is too low' + where);
                    // After each way of opening and closing, the state that a screen reader hears is the one on the screen.
                    const heard = () => p.evaluate(() => [...document.querySelectorAll('.module-group')].filter(g => g.classList.contains('collapsed') === (g.querySelector('.module-header').getAttribute('aria-expanded') === 'true')).map(g => g.dataset.module));
                    assert.deepEqual(await heard(), []); await box.fill('filter'); assert.deepEqual(await heard(), []); await box.fill(''); assert.deepEqual(await heard(), []);
                    await v.close();
                },
                /* Learn: one tile for each topic, Audio after Analog electronics, and the newest module by its name. */
                async tiles() {
                    const v = await visitor(), { p } = v; await v.open('#study/learn');
                    const names = await p.locator('.emain .dest .field b').allInnerTexts();
                    assert.deepEqual([...names].sort(), [...topics].sort(), 'Learn does not show each topic once' + where);
                    assert(names[names.indexOf('Analog electronics') + 1].startsWith('Audio'), 'Audio does not follow Analog electronics' + where);
                    const newest = await p.evaluate(() => { const m = CURRICULUM.modules.reduce((a, b) => b.id > a.id ? b : a); return [m.id, m.title]; });
                    const link = p.locator('.emain p a').first(); assert.equal(await link.innerText(), newest[1], 'Learn does not name the newest module' + where);
                    if (phone) assert((await link.boundingBox()).height >= 44, 'the link to the newest module is too low for a finger');
                    await link.click(); await v.at('#study/field/' + (topicOf(newest[0]) + 1) + '/' + newest[0]);
                    await v.close();
                },
                /* The first page names all six areas, and the menu is there from the start. */
                async first() {
                    const v = await visitor(), { p } = v; await v.open();
                    const bar = async () => {
                        const seen = phone ? p.locator('.emenubtn') : p.locator('.eside .enav'); assert(await seen.isVisible(), 'the menu is missing' + where);
                        if (phone) { assert.equal((await seen.innerText()).trim(), 'Menu', 'the menu button has no word'); assert((await seen.boundingBox()).height >= 44); }
                        // No part of the bar touches the next one, and none leaves the window. 360 px is the narrowest phone of the other checks.
                        for (const w of phone ? [390, 360] : [width]) {
                            await p.setViewportSize({ width: w, height }); await p.waitForTimeout(80);
                            const cut = await p.evaluate(() => { const all = [...document.querySelectorAll('.ehdr :is(.emenubtn,.home-link,.eside button,.phoneLessons5,.esearch,.ecur)')].filter(e => e.getClientRects().length).map(e => [e.className || e.textContent, e.getBoundingClientRect()]).sort((a, b) => a[1].left - b[1].left); return all.filter(([, r], i) => r.left < 0 || r.right > innerWidth + 0.5 || i && r.left < all[i - 1][1].right - 0.5).map(a => a[0]).concat(document.documentElement.scrollWidth > innerWidth ? ['the page'] : []); });
                            assert.deepEqual(cut, [], 'the bar at the top has no room at ' + w + ' px');
                        }
                        await p.setViewportSize({ width, height });
                    };
                    for (const [name, hash] of AREAS) {
                        assert.equal(await p.locator('.arrival17 h1').innerText(), 'What would you like to do?', 'a visitor who looked around does not get the first page again' + where);
                        assert.deepEqual(await p.locator('.arrival17 nav strong').allInnerTexts(), AREAS.map(a => a[0]), 'the first page does not name the six areas' + where);
                        assert(!/goal|welcome back/i.test(await p.locator('#workbench').innerText()), 'the first page still speaks of a goal or of a last visit' + where);
                        assert((await p.locator('.arrival17 nav button').evaluateAll(all => all.map(b => b.getBoundingClientRect().height))).every(h => h >= 44));
                        await bar(); await p.locator('.arrival17 nav button').filter({ hasText: name }).click(); await v.at(hash); await bar(); await v.home();
                    }
                    await v.close();
                },
                /* Home offers the last lesson first, then all six areas. A look at a list does not take the lesson away. */
                async home() {
                    const v = await visitor(), { p } = v; await v.open('#module-5/lesson-7'); await v.home();
                    const first = async (title, told) => { const said = await p.locator('.returning .current18 h2').innerText().then(t => t.replace(/\u2060/g, '')); assert(said.startsWith(title), told + where + ': ' + said); };
                    const others = () => p.locator('.returning .earlier18 button').allInnerTexts();
                    await first('5-7', 'Home does not name the last lesson');
                    assert.equal((await p.locator('.returning [data-action="resume"]').innerText()).trim(), 'Continue this lesson'); assert.deepEqual(await others(), []);
                    const spot = await p.locator('.returning [data-action="resume"]').boundingBox(); assert(spot.y + spot.height <= height, '"Continue this lesson" is below the window' + where);
                    assert.equal(await p.locator('.returning .choices17 h2').innerText(), 'Or do something else');
                    assert.deepEqual(await p.locator('.returning nav strong').allInnerTexts(), AREAS.map(a => a[0]), 'Home does not name the six areas' + where);
                    for (const [name, hash] of AREAS.filter(a => a[1] !== '#study/fe/1')) { await p.locator('.returning nav button').filter({ hasText: name }).click(); await v.at(hash, name + ' on Home does not open its list'); await v.home(); await first('5-7', 'a look at "' + name + '" takes the lesson away'); }
                    await p.locator('.returning [data-action="resume"]').click(); await v.lesson('5.7'); await v.home();
                    // A topic page is offered beside the lesson. Work in another area comes first, and the lesson stays one tap away.
                    await v.open('#study/field/' + (topicOf(16) + 1) + '/16'); await v.home(); await first('5-7', 'a topic page takes the lesson away'); assert.deepEqual(await others(), [topics[topicOf(16)]]);
                    await p.locator('.earlier18 button').click(); await v.at('#study/field/' + (topicOf(16) + 1) + '/16'); await v.home(); await p.locator('.returning [data-action="resume"]').click(); await v.lesson('5.7'); await v.home();
                    await p.locator('.returning nav button').filter({ hasText: 'FE exam' }).click(); await v.at('#study/fe/1'); await v.home(); await first('FE', 'Home does not name the work in FE exam');
                    const back = p.locator('.earlier18 button').filter({ hasText: /5\u2060?-\u2060?7/ }); assert.equal(await back.count(), 1, 'the lesson is lost after a look at FE exam' + where); assert((await back.boundingBox()).height >= 44); await back.click(); await v.lesson('5.7');
                    // The old address of the page with the goals, and a visit on another day.
                    await v.open('#study/goals'); await first('5-7', 'the old address of the goals does not open Home'); await v.open(); await first('5-7', 'the next visit forgets the lesson');
                    await v.close();
                },
                /* A reader who has not opened a lesson gets a start and never the name of a lesson. */
                async never() {
                    const v = await visitor(), { p } = v; await v.open(); await v.search('filter'); await p.locator('#eed-results button').first().click(); await v.until(() => location.hash !== '#study/search', null, 'a result does not open');
                    await p.goBack(); await v.at('#study/search'); await p.keyboard.press('Escape'); await p.waitForTimeout(200);
                    const clean = async told => { const said = await p.locator('#workbench').innerText(); assert(!/\b10\.1\b|Continue/.test(said), told + where + ': ' + said.match(/.{0,40}(10\.1|Continue).{0,40}/s)?.[0]); };
                    if (await p.evaluate(() => !AD.getLastVisited())) { await v.home(); await clean('Home names a lesson that nobody opened'); }
                    // What an older version saved: the page of a lesson that nobody opened, once as the last page and once as the place in another area.
                    for (const kind of ['page', 'place']) {
                        await p.evaluate(kind => {
                            const key = Object.keys(localStorage).find(k => { try { return 'visit18' in JSON.parse(localStorage[k]); } catch (_) { return false; } }), saved = JSON.parse(localStorage[key]), lesson = { ...saved, page: 'outline', entry: '10.1', places18: {} };
                            CourseStorage.clear(); localStorage[key] = JSON.stringify(kind === 'page' ? { ...lesson, goal18: 'learn' } : { ...saved, page: 'fe', goal18: 'fe', fans: saved.fans.map((a, i) => i ? a : 1), places18: { learn: lesson } });
                        }, kind);
                        await v.open(); const said = await p.locator('#workbench').innerText(); assert(!/\b10\.1\b/.test(said), 'an old visit brings back Lesson 10-1' + where); if (kind === 'place') assert(said.includes('Continue where you left off'), 'the work in FE exam is lost' + where);
                    }
                    // A saved bookmark is a visit too. It gets a start and no lesson.
                    await v.open('#study/ref/ohm'); await p.locator('[data-action="save-ohm"]').click(); await v.open('#study/learn'); await v.home(); await clean('a bookmark becomes a lesson');
                    await p.locator('.returning a').filter({ hasText: 'Start here' }).click(); await v.lesson('33-0');
                    await v.close();
                },
                /* The round arrow and the links at the foot stay in the topic. The way by number stays as a plain link. */
                async arrow() {
                    const v = await visitor(), { p } = v; await v.open('#module-16/lesson-1');
                    // The whole course: where the arrow leads after the last lesson of each module, worked out here from the topics.
                    const ends = await p.evaluate(() => CURRICULUM.modules.map(m => { const l = m.lessons.at(-1), n = Router.nextFrom(m, l), box = document.createElement('div'); box.innerHTML = Router.renderPathNext(m, l) + Router.renderLessonNav(m, l); return [m.id, n && n.href, n && n.title, [...box.querySelectorAll('a')].map(a => a.getAttribute('href'))]; }));
                    const ids = await p.evaluate(() => CURRICULUM.modules.filter(m => m.id !== 33).map(m => [m.id, m.lessons[0].id]));
                    const start = id => '#module-' + id + '/lesson-' + ids.find(m => m[0] === id)[1];
                    for (const [id, href, title, links] of ends) {
                        const row = homes[topicOf(id)], after = row[row.indexOf(id) + 1], wanted = id === 33 ? start(1) : after ? start(after) : '#study/field/' + (topicOf(id) + 1);
                        assert.equal(href, wanted, 'the arrow after Module ' + id + ' leaves its topic' + where); if (!after && id !== 33) assert.equal(title, 'All lessons in ' + topics[topicOf(id)]);
                        assert(links.includes(wanted), 'the foot of Module ' + id + ' leads elsewhere than the arrow');
                        const number = ids[ids.findIndex(m => m[0] === id) + 1]; if (id !== 33 && number) assert(links.includes(start(number[0])), 'nothing leads from Module ' + id + ' to the next number, Module ' + number[0] + where);
                    }
                    // Each step of the learning path that leads to a lesson can be reached from the one before it.
                    const lost = await p.evaluate(() => { const steps = LEARNING_PATH.steps().filter(s => s.ref); return steps.slice(0, -1).filter((s, i) => { const m = CURRICULUM.modules.find(x => x.id === s.ref[0]), l = m.lessons.find(x => x.id === s.ref[1]), to = steps[i + 1].ref; return !(Router.renderPathNext(m, l) + Router.renderLessonNav(m, l)).includes('"#module-' + to[0] + '/lesson-' + to[1] + '"'); }).map(s => s.ref.join('-')); });
                    assert.deepEqual(lost, [], 'the learning path breaks after these lessons');
                    // The same on the page, by hand.
                    const last = id => p.evaluate(id => { const m = CURRICULUM.modules.find(m => m.id === id); return id + '-' + m.lessons.at(-1).id; }, id), show = async key => { await p.evaluate(h => { location.hash = h; }, '#module-' + key.replace('-', '/lesson-')); await v.lesson(key); };
                    await show(await last(16)); const fab = p.locator('#next-lesson-fab');
                    assert.equal(await fab.locator('.fab-kicker').evaluate(e => e.textContent), 'Next in ' + topics[topicOf(16)]); assert.match(await fab.getAttribute('aria-label'), /^Next lesson: /);
                    assert((await p.locator('#lesson-content .nav-btn.next').innerText()).startsWith('Next in ' + topics[topicOf(16)] + ': '), 'the foot of 16 does not name the topic'); assert.match(await p.locator('#lesson-content .path-next').last().innerText(), /^Next module by number: Module 17, /);
                    await fab.evaluate(a => a.click()); await v.lesson('28-1'); assert.equal(await p.locator('#lesson-content .nav-btn.prev').getAttribute('href'), '#module-' + (await last(16)).replace('-', '/lesson-'), 'the way back from 28-1 leaves the topic');
                    await show(await last(28)); await fab.evaluate(a => a.click()); await v.lesson('39-1');
                    await show(await last(39)); assert.equal(await fab.getAttribute('aria-label'), 'All lessons in ' + topics[topicOf(16)]); await fab.evaluate(a => a.click()); await v.at('#study/field/' + (topicOf(16) + 1)); assert.equal(await p.locator('.emain h1').innerText(), topics[topicOf(16)]);
                    await v.close();
                },
            };
            /** A lesson has one number, 5-7, in every list and in the search. The search finds it in each spelling, and before anything else. */
            parts.numbers = async () => {
                const v = await visitor(), { p } = v; await v.open(); await v.search('5-7');
                const wrong = await p.evaluate(() => {
                    const box = document.querySelector('.efind input'), out = [], seek = (words, wanted) => { box.value = words; box.dispatchEvent(new Event('input', { bubbles: true })); const got = document.querySelector('#eed-results button')?.dataset.action; if (got !== wanted) out.push(words + ' finds ' + got); };
                    for (const m of CURRICULUM.modules) for (const l of m.lessons) for (const words of [m.id + '-' + l.id, m.id + '.' + l.id, 'Lesson ' + m.id + '-' + l.id, 'module ' + m.id + ' lesson ' + l.id]) seek(words, 'pick-' + m.id + '.' + l.id);
                    return out;
                });
                assert.deepEqual(wrong.slice(0, 5), [], wrong.length + ' searches for the number of a lesson do not find it first' + where);
                await p.locator('.efind input').fill('5-7'); const all = await p.locator('#eed-results button').evaluateAll(all => all.map(b => b.innerText.replace(/\u2060/g, ''))); assert(all[0].includes('5-7 ·'), 'the result does not show the number 5-7: ' + all[0]); assert(all.slice(1).every(t => !/\b\d5-7\b/.test(t)), 'a search for 5-7 also shows ' + all.slice(1).find(t => /\b\d5-7\b/.test(t)));
                const seen = [];
                for (const hash of ['', '#study/learn', '#study/projects', '#study/interviews', '#study/fe/1', '#study/path/1', ...topics.map((_, i) => '#study/field/' + (i + 1))]) {
                    await v.open(hash); let read = 0;
                    const dots = await p.evaluate(() => {
                        const ids = new Set(CURRICULUM.modules.flatMap(m => m.lessons.map(l => m.id + '.' + l.id))), rows = [...document.querySelectorAll('#workbench .lesson-rows a > small, #workbench .chapter-link, #workbench .enote, #workbench a[href*="/lesson-"], #workbench .current18 h2')];
                        return [rows.length, rows.map(e => e.textContent.replace(/\u2060/g, '')).filter(t => [...t.matchAll(/^(\d{1,2}\.\d{1,2})(?=$| ·)|[Ll]esson (\d{1,2}\.\d{1,2})/g)].some(m => ids.has(m[1] || m[2]))).slice(0, 3)];
                    });
                    [read] = dots; if (/field/.test(hash)) assert(read > 3, hash + ' shows no lessons, so nothing was checked'); if (dots[1].length) seen.push((hash || 'Home') + ': ' + dots[1].join(', '));
                }
                assert.deepEqual(seen, [], 'a number of a lesson with a dot' + where); await v.close();
            };
            /** One file of the site is lost on the way: the page says so once, in view, and loads again after a tap. */
            parts.lost = async () => {
                for (const [file, hash] of [['curriculum.js', ''], ['curriculum.js', '#module-9/lesson-4'], ['component-models.js', '#module-9/lesson-4'], ['study.css', '#module-9/lesson-4']]) {
                    const context = await browser.newContext({ viewport: { width, height }, hasTouch: phone, isMobile: phone }), p = await context.newPage(), told = file + ' is lost' + where + ': '; let gone = true; p.setDefaultTimeout(12000);
                    await p.route('**/*', route => gone && new URL(route.request().url()).pathname === '/assets/' + file ? route.abort() : serve(route));
                    await p.goto('http://localhost/index.html' + hash); const box = p.locator('#load-problem'), button = box.locator('button'); await box.waitFor(); assert.equal(await box.count(), 1, told + 'more than one message');
                    assert.match(await box.innerText(), /^Part of this page did not load\. Check your connection and try again\.\s+Load again$/);
                    const r = await box.boundingBox(), b = await button.boundingBox(); assert(r.x >= 0 && r.x + r.width <= width && r.y >= 0 && r.y + r.height <= height, told + 'the message is out of view'); assert(b.height >= 44, told + 'the button is ' + b.height + ' px high');
                    assert(await p.evaluate(([x, y]) => document.elementFromPoint(x, y).closest('#load-problem button') !== null, [b.x + b.width / 2, b.y + b.height / 2]), told + 'something lies over the button');
                    gone = false; await button.click(); await p.waitForFunction(() => typeof AppState !== 'undefined' && document.querySelector('#workbench .emain') && !document.getElementById('load-problem')); await context.close();
                }
            };
            for (const [name, run] of Object.entries(parts)) if (!only.length || only.includes(name)) await run();
            console.log(width + ' px: ' + Object.keys(parts).filter(n => !only.length || only.includes(n)).join(', '));
        }
        console.log('PASS: the ways through the site at 390, 1043 and 1280 px');
    } finally { await browser.close(); }
})().catch(err => { console.error(err.message || err); process.exit(1); });

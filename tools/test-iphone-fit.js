#!/usr/bin/env node
/**
 * THE PAGE ON AN IPHONE
 *
 * Mistakes that were on the site. Sideways, the camera cutout covered the first letters of lines or the end of a
 * slider row. In Lesson 36-7, a tap on a byte put its explanation below the screen. The arrow of a drop-down list was
 * almost black on the dark background. The header slid under the address bar of Safari. A lesson opened partway down
 * after a swipe.
 *
 *   node tools/test-iphone-fit.js             the rules in the files
 *   node tools/test-iphone-fit.js --browser   the real pages with a simulated cutout, and taps with a finger
 *
 * The browser part plants each mistake again and has to notice it. It needs a browser that knows the command
 * Emulation.setSafeAreaInsetsOverride. It does not replace a look at a real iPhone.
 */
'use strict';

const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

// The text of each rule. The planted mistakes take it out again.
const FRAME = 'body.study-site{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}';
const ARROW = '#lesson-content select:not([multiple], [size]) {';
const ANSWER = 'Router.showAnswer(say, words);';

const HEIGHT = 'height:100vh;height:100dvh;min-height:0;', HOME = 'body.study-site{display:block;height:auto;min-height:100vh;min-height:100dvh;';
const FREE = "main.style.overflowY = '';";

/** Chromium has no glide after a swipe, so this reads the function. The box must not scroll while it goes to the top, and it is free again one frame later. */
function endsTheGlide(source) {
    const body = (/\n    scrollToTop\(\) \{([\s\S]*?)\n    \},/.exec(source) || [])[1]; assert(body, 'scrollToTop() was not found');
    const stop = body.indexOf("main.style.overflowY = 'hidden'"), top = body.indexOf('main.scrollTop = 0', stop), frame = body.indexOf('requestAnimationFrame(', top);
    return stop >= 0 && top > stop && frame > top && body.indexOf(FREE, frame) > frame;
}

function files() {
    assert(read('index.html').includes('viewport-fit=cover'), 'index.html has lost viewport-fit=cover');
    assert(read('assets/study.css').includes(FRAME), 'the frame of the page does not keep clear of the cutout');
    assert(read('assets/styles.css').includes(ARROW), 'the drop-down lists have no drawn arrow');
    assert(read('lessons/module-36/lesson-07.html').includes(ANSWER), 'Lesson 36-7 does not show the explanation of a byte');
    assert(read('assets/study.css').includes(HEIGHT), 'the body of a lesson can be higher than the screen, so the header slides under the address bar');
    assert(read('assets/study.css').includes(HOME), 'the home page counts the room behind the address bar');
    const router = read('assets/curriculum.js');
    assert(endsTheGlide(router), 'the glide of a swipe goes on in the next lesson');
    for (const line of ["main.style.overflowY = 'hidden'; ", FREE]) { assert(router.includes(line)); assert(!endsTheGlide(router.replace(line, '')), 'the check does not notice a glide that goes on'); }
    console.log('files: the rules are there');
}

/* ---------- In the browser ---------- */

// The header has a menu button only below 875 px, so the open menu is tried on a smaller phone held sideways.
const CUT = 62, SIDEWAYS = { width: 956, height: 370 }, SMALLER = { width: 844, height: 390 }, LOW = { width: 956, height: 330 }, UPRIGHT = { width: 440, height: 700 };
const PAGES = { 'start page': '', '36-5': 'module-36/lesson-5', '36-7': 'module-36/lesson-7', '7-6': 'module-7/lesson-6', '33-9': 'module-33/lesson-9', 'open menu': 'module-36/lesson-7', 'all lessons': 'module-36/lesson-7', 'Learn': 'study/learn' };

async function browser() {
    const { chromium } = require('playwright'), http = require('node:http');
    const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const server = http.createServer((q, a) => {
        const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html'));
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const base = `http://127.0.0.1:${server.address().port}/index.html`;
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL });

    /** A new page. `cut` is the width of the cutout on each side. `plant` takes one rule out of one file. */
    async function open(hash, size, { cut = {}, plant } = {}) {
        const context = await app.newContext({ viewport: size, hasTouch: size.width < 1000, isMobile: size.width < 1000 });
        const page = await context.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        if (plant) await page.route('**/' + plant[0] + '*', route => {
            const text = read(plant[0]); assert(text.includes(plant[1]), 'the planted mistake did not find its line');
            route.fulfill({ contentType: types[path.extname(plant[0])], body: text.replace(plant[1], plant[2] || '') });
        });
        const session = await context.newCDPSession(page);
        const insets = { top: 0, topMax: 0, bottom: 0, bottomMax: 0, left: cut.left || 0, leftMax: cut.left || 0, right: cut.right || 0, rightMax: cut.right || 0 };
        await session.send('Emulation.setSafeAreaInsetsOverride', { insets });
        await page.goto(base + (hash ? '#' + hash : ''));
        await page.waitForSelector(hash.startsWith('module-') ? '.lesson-content[data-lesson] h2' : '#workbench .emain h1, #workbench .emain h2');
        await page.waitForTimeout(1200);
        const seen = await page.evaluate(() => {
            const e = document.body.appendChild(document.createElement('div'));
            e.style.cssText = 'padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)';
            const out = [parseFloat(getComputedStyle(e).paddingLeft), parseFloat(getComputedStyle(e).paddingRight)]; e.remove(); return out;
        });
        assert.deepEqual(seen, [cut.left || 0, cut.right || 0], 'this browser does not simulate the cutout');
        return { page, errors, context };
    }

    /** Every letter, control and drawing that reaches under a cutout. A box that scrolls hides what is outside it. */
    const covered = (page, cut) => page.evaluate(([left, right]) => {
        const from = left, to = innerWidth - right, found = [];
        const check = (element, rect, what) => {
            let l = rect.left, r = rect.right;
            if (rect.width < 1 || rect.height < 1) return;
            for (let e = element; e; e = e.parentElement) {
                const s = getComputedStyle(e);
                if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0') return;
                if (e !== element && e !== document.body && e !== document.documentElement && s.overflowX !== 'visible') {
                    const box = e.getBoundingClientRect(); l = Math.max(l, box.left); r = Math.min(r, box.right);
                }
            }
            // Outside the window as a whole: the closed drawer.
            if (r - l < 1 || r <= 0 || l >= innerWidth) return;
            if (l < from - 0.5 || r > to + 0.5) found.push(`${what} ${Math.round(l)} to ${Math.round(r)}`);
        };
        const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let node = walk.nextNode(); node; node = walk.nextNode()) {
            if (!node.textContent.trim() || node.parentElement.closest('script,style,option,title,desc,mjx-assistive-mml')) continue;
            const range = document.createRange(); range.selectNodeContents(node);
            for (const rect of range.getClientRects()) check(node.parentElement, rect, '"' + node.textContent.trim().slice(0, 30) + '"');
        }
        for (const e of document.querySelectorAll('button,a[href],input,select,textarea,summary,canvas,img,svg,mjx-container'))
            check(e, e.getBoundingClientRect(), e.tagName.toLowerCase() + (e.id ? '#' + e.id : ''));
        return found;
    }, [cut.left || 0, cut.right || 0]);

    async function cutouts(plant, only) {
        const out = {};
        for (const [name, hash] of Object.entries(PAGES)) {
            if (only && !only.includes(name)) continue;
            for (const side of ['left', 'right']) {
                if (process.env.SUMS) console.log('  .. ' + name + ' ' + side);
                const cut = { [side]: CUT }, { page, errors, context } = await open(hash, name === 'open menu' ? SMALLER : SIDEWAYS, { cut, plant });
                if (name === 'open menu') await page.tap('.emenubtn');
                if (name === 'all lessons') await page.tap('.phoneLessons5');
                await page.waitForTimeout(500);
                out[name + ', cutout ' + side] = await covered(page, cut);
                const { width, height } = page.viewportSize();
                if (process.env.PHOTOS) await page.screenshot({ path: path.join(process.env.PHOTOS, `${name.replace(/ /g, '-')}-${width}x${height}-${side}.png`) });
                assert.deepEqual(errors, []); await context.close();
            }
        }
        return out;
    }

    /** Taps bytes of Lesson 36-7 with a finger. Returns what is out of view afterwards. */
    async function bytes(plant) {
        const bad = [], sums = [];
        for (const size of [{ width: 390, height: 664 }, { width: 440, height: 763 }, SIDEWAYS]) {
            const { page, errors, context } = await open(PAGES['36-7'], size, { plant });
            for (const pick of ['0,0', '0,5', '1,7', '3,5', '4,3']) for (const at of [0.25, 0.85]) {
                await page.tap('#read-reset');
                const spot = await page.evaluate(([pick, at]) => {
                    const e = document.querySelector(`#read-view g[data-pick="${pick}"]`), pane = Router.scrollerOf(e);
                    const top = pane === document.scrollingElement ? 0 : pane.getBoundingClientRect().top;
                    pane.scrollBy({ top: e.getBoundingClientRect().top - top - at * (innerHeight - top), behavior: 'instant' });
                    const r = e.querySelector('rect').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                }, [pick, at]);
                await page.waitForTimeout(150);
                await page.touchscreen.tap(spot.x, spot.y);
                await page.waitForTimeout(900);
                const now = await page.evaluate(pick => {
                    const e = document.querySelector(`#read-view g[data-pick="${pick}"]`), pane = Router.scrollerOf(e), say = document.getElementById('read-result');
                    const top = pane === document.scrollingElement ? 0 : Math.max(0, pane.getBoundingClientRect().top);
                    const words = document.createRange(); words.selectNodeContents(say);
                    const text = words.getBoundingClientRect(), byte = e.getBoundingClientRect();
                    return { top, bottom: innerHeight, chosen: say.textContent !== 'Nothing is selected yet.', first: text.top, last: text.bottom, byte: byte.top, both: text.bottom - byte.top };
                }, pick);
                const where = `${size.width}x${size.height} byte ${pick} at ${at}`;
                sums.push({ where, explanation: [Math.round(now.first), Math.round(now.last)], byte: Math.round(now.byte), view: [Math.round(now.top), now.bottom] });
                if (!now.chosen) bad.push(where + ': the tap chose nothing');
                if (now.first < now.top - 0.5 || now.last > now.bottom + 0.5) bad.push(`${where}: the explanation is at ${Math.round(now.first)} to ${Math.round(now.last)}, the view at ${Math.round(now.top)} to ${now.bottom}`);
                else if (now.both + 16 <= now.bottom - now.top && now.byte < now.top - 0.5) bad.push(`${where}: the tapped byte left the screen although both fit`);
            }
            assert.deepEqual(errors, []); await context.close();
        }
        return { bad, sums };
    }

    /** The frame of the page: nothing but the lesson scrolls, Back finds the old place, and the open list of goals fills the screen. */
    async function frame(plant) {
        const bad = [];
        for (const size of [LOW, UPRIGHT, { width: 1280, height: 900 }]) {
            const { page, errors, context } = await open(PAGES['36-5'], size, { plant }), where = ` at ${size.width}x${size.height}`;
            const now = await page.evaluate(async () => {
                const root = document.documentElement, content = document.getElementById('content'), body = getComputedStyle(document.body);
                root.scrollTop = 50; document.body.scrollTop = 50; content.scrollTop = 1500; await new Promise(done => setTimeout(done, 100));
                return { least: body.minHeight, root: root.scrollTop, body: document.body.scrollTop, flow: getComputedStyle(content).overflowY, lesson: content.scrollTop };
            });
            if (now.least !== '0px') bad.push('the least height of the body is ' + now.least + where);
            if (now.root || now.body) bad.push('the page scrolls as well as the lesson' + where);
            if (now.flow !== 'auto' || now.lesson !== 1500) { bad.push(`the lesson does not scroll: ${now.flow}, ${now.lesson}${where}`); await context.close(); continue; }
            await page.evaluate(() => { location.hash = '#module-36/lesson-7'; }); await page.waitForSelector('.lesson-content[data-lesson="7"] h2'); await page.waitForTimeout(400);
            const fresh = await page.evaluate(() => document.getElementById('content').scrollTop); if (fresh) bad.push(`the next lesson opens at ${fresh}${where}`);
            await page.goBack(); await page.waitForSelector('.lesson-content[data-lesson="5"] h2'); await page.waitForTimeout(1500);
            const back = await page.evaluate(() => document.getElementById('content').scrollTop); if (Math.abs(back - 1500) > 30) bad.push(`Back returns to ${back} and not to 1500${where}`);
            await page.click('.goal-link'); await page.waitForSelector('#workbench.switching18'); await page.waitForTimeout(300);
            const list = await page.evaluate(() => { const ink = e => getComputedStyle(e).backgroundColor, r = document.getElementById('workbench').getBoundingClientRect(); return { top: r.top, root: ink(document.documentElement), body: ink(document.body) }; });
            // The color of the body fills the window only while the root element has none.
            if (Math.abs(list.top) > 0.5 || list.root !== 'rgba(0, 0, 0, 0)' || list.body !== 'rgb(7, 20, 39)') bad.push(`the list of goals does not fill the window: ${JSON.stringify(list)}${where}`);
            assert.deepEqual(errors, []); await context.close();
        }
        return bad;
    }

    /** The drop-down lists of some lessons: the drawn arrow, and room for the longest entry. */
    async function lists(plant) {
        const bad = [];
        for (const size of [{ width: 360, height: 664 }, { width: 1280, height: 800 }]) for (const id of ['33/lesson-9', '2/lesson-14', '1/lesson-7']) {
            const { page, errors, context } = await open('module-' + id, size, { plant });
            const found = await page.evaluate(() => [...document.querySelectorAll('#lesson-content select')].map(e => {
                const s = getComputedStyle(e), pen = document.createElement('canvas').getContext('2d'); pen.font = s.font;
                const room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), longest = Math.max(...[...e.options].map(o => pen.measureText(o.text).width));
                // The left edge of the arrow, counted from the right edge of the list. NaN if the place or the size cannot be read.
                const edge = parseFloat((/([\d.]+)px/.exec(s.backgroundPositionX) || [])[1]) + parseFloat(s.backgroundSize);
                return { id: e.id, shown: e.getClientRects().length > 0, arrow: s.appearance === 'none' && s.backgroundImage.includes('svg'), right: parseFloat(s.paddingRight), edge, room, longest };
            }));
            assert(found.length, 'no drop-down list in ' + id);
            for (const f of found.filter(f => f.shown)) {
                const need = size.width <= 400 ? f.edge + 3 : 28;
                if (!f.arrow || !(f.edge >= 12) || !(f.right >= need)) bad.push(`${id} ${f.id} at ${size.width}: no drawn arrow with room for it, ${f.right} px of ${need}`);
                if (f.longest > f.room + 1) bad.push(`${id} ${f.id} at ${size.width}: the longest entry is ${Math.round(f.longest)} px in ${Math.round(f.room)} px and is cut off before the arrow`);
            }
            assert.deepEqual(errors, []); await context.close();
        }
        return bad;
    }

    try {
        const under = await cutouts();
        for (const [name, found] of Object.entries(under)) console.log(`${name}: ${found.length} under the cutout${found.length ? '  e.g. ' + found.slice(0, 3).join(' | ') : ''}`);
        const tapped = await bytes(), arrows = await lists();
        console.log(`36-7: ${tapped.sums.length} taps, ${tapped.bad.length} faults`); for (const line of tapped.bad.slice(0, 8)) console.log('  ' + line);
        if (process.env.SUMS) for (const s of tapped.sums) console.log('  ' + JSON.stringify(s));
        const pages = await frame(); console.log(`frame of the page: ${pages.length} faults`); for (const line of pages.slice(0, 8)) console.log('  ' + line);
        console.log(`drop-down lists: ${arrows.length} faults`); for (const line of arrows.slice(0, 4)) console.log('  ' + line);
        assert.equal(Object.values(under).flat().length, 0, 'something lies under the cutout');
        assert.deepEqual(tapped.bad, []); assert.deepEqual(arrows, []); assert.deepEqual(pages, []);
        // The planted mistakes. Each one has to be noticed.
        const planted = await cutouts(['assets/study.css', FRAME], ['36-5']);
        assert(Object.values(planted).every(found => found.length), 'the check does not notice a page without its frame');
        assert((await bytes(['lessons/module-36/lesson-07.html', ANSWER])).bad.length, 'the check does not notice an explanation below the screen');
        assert((await lists(['assets/styles.css', ARROW, '#no-such-list {'])).length, 'the check does not notice a list without its arrow');
        const under6 = await lists(['assets/styles.css', 'padding-right: 21px !important;', 'padding-right: 16px !important;']); assert(under6.some(line => line.includes('at 360: no drawn arrow')), 'the check does not notice letters under the arrow');
        const narrow = await lists(['assets/styles.css', '#lesson-content select { font-family: inherit; }', '#lesson-content select { font-family: inherit; max-width: 60px !important; }']); assert(narrow.some(line => line.includes('is cut off before the arrow')), 'the check does not notice an entry that is cut off');
        assert((await frame(['assets/study.css', HEIGHT, 'height:100vh;height:100dvh;'])).some(line => line.includes('least height')), 'the check does not notice a body higher than the screen');
        assert((await frame(['assets/curriculum.js', FREE])).some(line => line.includes('does not scroll')), 'the check does not notice a lesson that cannot scroll');
        console.log('planted mistakes: all seven noticed');
    } finally { await app.close(); server.close(); }
}

(async () => {
    if (process.argv.includes('--browser')) { await browser(); files(); }
    else files();
})().catch(error => { console.error(error.message || error); process.exit(1); });

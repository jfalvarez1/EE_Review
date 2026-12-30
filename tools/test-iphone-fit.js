#!/usr/bin/env node
/**
 * THE PAGE ON AN IPHONE
 *
 * Mistakes that were on the site. Sideways, the camera cutout covered the first letters of lines or the end of a
 * slider row. In Lesson 36-7, a tap on a byte put its explanation below the screen. The arrow of a drop-down list was
 * almost black on the dark background. The header slid under the address bar of Safari. A lesson opened partway down
 * after a swipe. A tap on a button of a lab changed a drawing or a sentence that nobody could see.
 *
 *   node tools/test-iphone-fit.js             the rules in the files
 *   node tools/test-iphone-fit.js --browser   the real pages with a simulated cutout, and taps with a finger
 *   node tools/test-iphone-fit.js --browser header      only the color of the header at both edges of the screen
 *   node tools/test-iphone-fit.js --browser 36-5,37-4   only the taps in the labs of these lessons, without planted mistakes
 *
 * The browser part plants each mistake again and has to notice it. It needs a browser that knows the command
 * Emulation.setSafeAreaInsetsOverride. It does not replace a look at a real iPhone.
 */
'use strict';

const assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const ROOT = path.join(__dirname, '..'), read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replace(/\r\n/g, '\n');

// The text of each rule. The planted mistakes take it out again.
const FRAME = 'body.study-site{padding-left:env(safe-area-inset-left);padding-right:env(safe-area-inset-right)}';
const EDGES = '#workbench .ehdr:before{content:"";position:absolute;z-index:-1;inset:0 calc(-1*env(safe-area-inset-right)) -1px calc(-1*env(safe-area-inset-left));background:inherit;border-bottom:inherit;pointer-events:none}';
const ARROW = '#lesson-content select:not([multiple], [size]) {';
const ANSWER = 'Router.showAnswer(say, words);';
const HEIGHT = 'height:100vh;height:100dvh;min-height:0;', HOME = 'body.study-site{display:block;height:auto;min-height:100vh;min-height:100dvh;';
const SHOW = 'this.showLab(tapped, lab);', PATH = "e.composedPath().find(x => x.tagName === 'BUTTON')", FREE = "main.style.overflowY = '';";
const BESIDE = '@media (pointer: coarse) and (max-height: 500px) and (min-width: 640px), (hover: none) and (max-height: 500px) and (min-width: 640px) {';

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
// Safari keeps its bars, so a large iPhone shows 330 px sideways and about 700 px upright.
const CUT = 62, SIDEWAYS = { width: 956, height: 370 }, SMALLER = { width: 844, height: 390 }, LOW = { width: 956, height: 330 }, UPRIGHT = { width: 440, height: 700 };
// The labs with taps: every lesson of Modules 36 and 37 and three others with the same kind of lab.
const LABS = ['36', '37'].flatMap(m => fs.readdirSync(path.join(ROOT, 'lessons/module-' + m)).filter(f => /^lesson-\d+\.html$/.test(f)).map(f => m + '-' + Number(f.match(/\d+/)[0]))).concat('35-9', '32-35', '20-21');
// The lessons with a player of a serial bus.
const PLAYERS = ['20-15', '20-16', '20-17', '20-18', '20-19', '20-20', '20-21', '20-22', '36-5'], STAGE = "'.lab-beside, .bp-stage'";
// The part of a drawing that the sentence talks about. In all other labs it is the whole drawing.
const NAMED = { 'trip37-lab': '[data-mark^="dot-"]', 'read37-curve': '[data-mark="part"]', 'read37-steps': '[data-answer]' };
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

    /** A new page. `cut` is the width of the cutout on each side. `plant` takes one rule out of one file. `still` turns off moving pictures and slow scrolling. */
    async function open(hash, size, { cut = {}, plant, still } = {}) {
        const context = await app.newContext({ viewport: size, hasTouch: size.width < 1000, isMobile: size.width < 1000, reducedMotion: still ? 'reduce' : 'no-preference' });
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
    const covered = (page, cut) => page.evaluate(([left, right, wide]) => {
        // The edge comes from the window that this test opened. A page that is too wide makes innerWidth grow, and its last buttons would then seem to stand clear of the cutout.
        const from = left, to = wide - right, found = innerWidth > wide + 0.5 ? [`the page is ${innerWidth} wide in a window of ${wide}`] : [];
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
            if (r - l < 1 || r <= 0 || l >= wide) return;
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
    }, [cut.left || 0, cut.right || 0, page.viewportSize().width]);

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

    /** The color and the lower line of the header reach both edges of the screen, its text and buttons stay beside the cutout, and nothing scrolls sideways. */
    async function header(plant) {
        const bad = [], places = [];
        for (const [name, hash, size, cut] of [['a lesson', PAGES['36-5'], SIDEWAYS, CUT], ['a lesson with its side list', PAGES['36-5'], SIDEWAYS, CUT], ['Learn', 'study/learn', SMALLER, CUT], ['the first page', '', SIDEWAYS, CUT], ['a lesson upright', PAGES['36-5'], UPRIGHT, 0], ['a lesson on a desk', PAGES['36-5'], { width: 1280, height: 860 }, 0]]) {
            const { page, errors, context } = await open(hash, size, { cut: { left: cut, right: cut }, plant, still: true }); await page.waitForTimeout(400);
            const look = async () => {
                const box = await page.evaluate(() => { const r = document.querySelector('#workbench .ehdr').getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; });
                // The picture of the header, read back point by point: its middle and its lowest row, at both edges and just inside the safe area.
                const shot = (await page.screenshot({ clip: { x: 0, y: box.top, width: size.width, height: Math.round(box.bottom - box.top) } })).toString('base64');
                return page.evaluate(async ([shot, wide, cut]) => {
                    const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode();
                    const c = document.createElement('canvas'), zoom = img.width / wide; c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
                    const at = (x, y) => [...g.getImageData(Math.round(x * zoom), y, 1, 1).data].slice(0, 3).join(), rows = { color: Math.round(4 * zoom), line: img.height - 1 }, out = {};
                    for (const [row, y] of Object.entries(rows)) out[row] = [1, cut / 2, cut + 2, wide / 2, wide - cut - 2, wide - cut / 2 - 1, wide - 2].map(x => at(x, y));
                    const box = document.getElementById('content');
                    return { out, sideways: [document.documentElement, document.body, box].some(e => e.scrollWidth > e.clientWidth + 0.5 && e.getClientRects().length), items: [...document.querySelectorAll('#workbench .ehdr :is(button,a,b,span)')].filter(e => e.getClientRects().length).map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, r.top].map(n => Math.round(n * 10) / 10); }) };
                }, [shot, size.width, cut]);
            };
            const seen = await look(); places.push([name, seen.items]);
            // The closed side list casts a soft shadow on the first pixels. So a point counts when it is nearer to the color of the header than to the one of the page.
            const page0 = [7, 20, 39], far = (a, b) => Math.hypot(...a.split(',').map((n, i) => n - b[i]));
            for (const [row, colors] of Object.entries(seen.out)) if (colors.some(c => far(c, colors[3].split(',')) >= far(c, page0) / 2)) bad.push(`${name}: the ${row} of the header changes on its way to the edge: ${colors.join(' ')}`);
            if (seen.out.color[3] === seen.out.line[3]) bad.push(name + ': the header has no lower line');
            if (seen.items.some(([left, right]) => left < cut || right > size.width - cut)) bad.push(name + ': a button of the header lies beside the safe area');
            if (name.endsWith('side list')) { await page.tap('.phoneLessons5'); await page.waitForTimeout(500); }
            const slid = await page.evaluate(() => { const root = document.documentElement; root.scrollLeft = 40; document.body.scrollLeft = 40; return [root.scrollLeft, document.body.scrollLeft, scrollX]; });
            if (seen.sideways || slid.some(Boolean)) bad.push(name + ': the page scrolls sideways');
            assert.deepEqual(errors, []); await context.close();
        }
        return { bad, places };
    }

    /** Taps bytes of Lesson 36-7 with a finger. Returns what is out of view afterwards. */
    async function bytes(plant) {
        const bad = [], sums = [];
        for (const size of [{ width: 390, height: 664 }, { width: 440, height: 763 }, SIDEWAYS, LOW]) {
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
                    return { top, bottom: innerHeight, chosen: say.textContent !== 'Nothing is selected yet.', first: text.top, last: text.bottom, byte: byte.top, end: byte.bottom, both: text.bottom - byte.top };
                }, pick);
                const where = `${size.width}x${size.height} byte ${pick} at ${at}`;
                sums.push({ where, explanation: [Math.round(now.first), Math.round(now.last)], byte: Math.round(now.byte), view: [Math.round(now.top), now.bottom] });
                if (!now.chosen) bad.push(where + ': the tap chose nothing');
                if (now.first < now.top - 0.5 || now.last > now.bottom + 0.5) bad.push(`${where}: the explanation is at ${Math.round(now.first)} to ${Math.round(now.last)}, the view at ${Math.round(now.top)} to ${now.bottom}`);
                // Sideways, the explanation stands beside the bytes, so there is room for both.
                else if (size.height < 500 && (now.byte < now.top - 0.5 || now.end > now.bottom + 0.5)) bad.push(`${where}: the tapped byte is at ${Math.round(now.byte)} to ${Math.round(now.end)}, the view at ${Math.round(now.top)} to ${now.bottom}`);
                else if (now.both + 16 <= now.bottom - now.top && now.byte < now.top - 0.5) bad.push(`${where}: the tapped byte left the screen although both fit`);
            }
            assert.deepEqual(errors, []); await context.close();
        }
        return { bad, sums };
    }

    /**
     * Taps the buttons of the labs with a finger. The sentence has to be in view afterwards.
     * So does the part of the drawing that it talks about, if the screen is high enough for the button, the sentence and this part.
     */
    async function labs(ids, plant, sizes = [LOW, UPRIGHT]) {
        const bad = [], met = new Set(); let taps = 0, both = 0;
        for (const size of sizes) for (const id of ids) for (const at of [0.25, 0.85]) {
            const { page, errors, context } = await open('module-' + id.replace('-', '/lesson-'), size, { plant, still: true });
            const count = await page.evaluate(() => {
                const all = [...document.querySelectorAll('#lesson-content :is(.response-lab, .ga-steps)')].filter(e => e.querySelector('[aria-live]')); let n = 0;
                for (const lab of all) {
                    const free = [...lab.querySelectorAll('button')].filter(b => !b.closest('.lab-header') && !/reset|^loop35-next$/.test(b.id) && b.getClientRects().length), next = free.find(b => /^Next$/.test(b.textContent.trim()));
                    // Some buttons of each row, and Next four times. The button to the next signal of Lesson 32-35 moves the top of the lab into view, which test-plant-lessons checks.
                    const rows = new Map(); for (const b of free) { const r = b.closest('[role="group"]') || b.parentElement; rows.set(r, [...(rows.get(r) || []), b]); }
                    const pick = [...rows.values()].flatMap(r => r.length > 4 ? [r[0], r[1], r[r.length >> 1], r[r.length - 1]] : r).filter(b => b !== next);
                    for (const b of [...(next ? [next, next, next, next] : []), ...pick]) { b.dataset.tries = (b.dataset.tries || '') + ' t' + n++; lab.dataset.lab = lab.id || lab.parentElement.id || lab.querySelector('[aria-live]').id; }
                }
                return n;
            });
            assert(count, 'no lab with buttons in ' + id);
            for (let i = 0; i < count; i++) {
                const spot = await page.evaluate(([i, at]) => {
                    const b = document.querySelector(`[data-tries~="t${i}"]`); if (!b) return null; if (b.disabled) return 'off';
                    const pane = Router.scrollerOf(b), top = pane === document.scrollingElement ? 0 : pane.getBoundingClientRect().top; let r = b.getBoundingClientRect();
                    pane.scrollBy({ top: r.top + r.height / 2 - top - at * (innerHeight - top), behavior: 'instant' }); r = b.getBoundingClientRect();
                    window.was = b.closest('[data-lab]').querySelector('[aria-live]').textContent; return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                }, [i, at]);
                assert(spot, `button ${i} of ${id} is gone`); if (spot === 'off') continue;
                await page.waitForTimeout(60); await page.touchscreen.tap(spot.x, spot.y); await page.waitForTimeout(140); taps++;
                const now = await page.evaluate(([i, NAMED]) => {
                    const b = document.querySelector(`[data-tries~="t${i}"]`), lab = b.closest('[data-lab]'), say = lab.querySelector('[aria-live]'), pane = Router.scrollerOf(b), words = document.createRange(); words.selectNodeContents(say);
                    const parts = NAMED[lab.dataset.lab] ? [...lab.querySelectorAll(NAMED[lab.dataset.lab])] : [lab.querySelector('.lab-drawing, .ga-step-picture, .lc-view')].filter(Boolean), boxes = parts.map(e => e.getBoundingClientRect());
                    const span = list => [Math.min(...list.map(r => r.top)), Math.max(...list.map(r => r.bottom))], text = words.getBoundingClientRect();
                    return { lab: lab.dataset.lab, name: b.id || b.textContent.trim(), changed: say.textContent !== window.was, text: [text.top, text.bottom], part: boxes.length ? span(boxes) : null, tap: span([b.getBoundingClientRect()]), top: pane === document.scrollingElement ? 0 : Math.max(0, pane.getBoundingClientRect().top), bottom: innerHeight };
                }, [i, NAMED]);
                const where = `${id} ${now.lab}, ${now.name} at ${at} of ${size.width}x${size.height}`, out = ([a, b]) => a < now.top - 1 || b > now.bottom + 1, show = v => v.map(Math.round).join(' to ');
                if (now.changed && out(now.text)) bad.push(`${where}: the sentence is at ${show(now.text)}, the view at ${show([now.top, now.bottom])}`);
                if (now.part && NAMED[now.lab]) met.add(now.lab);
                const all = now.part && [Math.min(now.part[0], now.text[0], now.tap[0]), Math.max(now.part[1], now.text[1], now.tap[1])];
                if (now.changed && all && all[1] - all[0] <= now.bottom - now.top) { both++; if (out(now.part)) bad.push(`${where}: the drawing is at ${show(now.part)}, the view at ${show([now.top, now.bottom])}`); }
            }
            assert.deepEqual(errors, []); await context.close();
        }
        return { bad, taps, both, met };
    }

    /** Next in the player of a serial bus. The sentence is in view, and so is one of its two pictures. The state map of Lesson 20-19 is too high for that, so 85% of what fits is enough. */
    async function players(ids, plant, sizes = [LOW, UPRIGHT]) {
        const bad = [];
        for (const size of sizes) for (const id of ids) {
            const { page, errors, context } = await open('module-' + id.replace('-', '/lesson-'), size, { plant, still: true });
            for (const at of [0.25, 0.85]) {
                const spot = await page.evaluate(at => {
                    const b = [...document.querySelectorAll('.bp-bar button')].find(b => b.textContent.trim() === 'Next'), pane = Router.scrollerOf(b), top = pane.getBoundingClientRect().top; let r = b.getBoundingClientRect();
                    pane.scrollBy({ top: r.top + r.height / 2 - top - at * (innerHeight - top), behavior: 'instant' }); r = b.getBoundingClientRect();
                    window.was = b.closest('.bp').querySelector('.bp-count').textContent; return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
                }, at);
                await page.waitForTimeout(60); await page.touchscreen.tap(spot.x, spot.y); await page.waitForTimeout(300);
                const now = await page.evaluate(() => {
                    const bp = document.querySelector('.bp'), top = document.getElementById('content').getBoundingClientRect().top, words = document.createRange(); words.selectNodeContents(bp.querySelector('[aria-live]')); const r = words.getBoundingClientRect();
                    const pictures = [...bp.querySelectorAll('.bp-stage figure svg')].map(e => { const r = e.getBoundingClientRect(); return (Math.min(r.bottom, innerHeight) - Math.max(r.top, top)) / Math.min(r.height, innerHeight - top); });
                    return { stepped: bp.querySelector('.bp-count').textContent !== window.was, text: r.top >= top - 1 && r.bottom <= innerHeight + 1, pictures };
                });
                assert(now.stepped && now.pictures.length === 2, 'Next did nothing in ' + id);
                if (!now.text || Math.max(...now.pictures) < 0.85) bad.push(`${id}, Next at ${at} of ${size.width}x${size.height}: the sentence is ${now.text ? '' : 'not '}in view, of the pictures ${now.pictures.map(v => Math.round(100 * Math.max(0, v)) + '%').join(' and ')}`);
            }
            assert.deepEqual(errors, []); await context.close();
        }
        return bad;
    }

    /** The frame of the page: nothing but the lesson scrolls, Back finds the old place, and Home fills the screen. */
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
            await page.click('.home-link'); await page.waitForSelector('#workbench .returning'); await page.waitForTimeout(300);
            const list = await page.evaluate(() => { const ink = e => getComputedStyle(e).backgroundColor, r = document.getElementById('workbench').getBoundingClientRect(); return { top: r.top, root: ink(document.documentElement), body: ink(document.body) }; });
            // The color of the body fills the window only while the root element has none.
            if (Math.abs(list.top) > 0.5 || list.root !== 'rgba(0, 0, 0, 0)' || list.body !== 'rgb(7, 20, 39)') bad.push(`Home does not fill the window: ${JSON.stringify(list)}${where}`);
            assert.deepEqual(errors, []); await context.close();
        }
        return bad;
    }

    /** A tap on Check in Lesson 36-5 shows its verdict, and a tap on a drawn breaker in Lesson 37-2 its sentence. */
    async function others() {
        const bad = [];
        for (const size of [LOW, UPRIGHT]) for (const [id, pick, answer] of [['36-5', '#study-36-5-p1 .exercise-check', '#study-36-5-p1-feedback'], ['37-2', '#line37-view svg', '#line37-say']]) for (const at of [0.25, 0.85]) {
            const { page, errors, context } = await open('module-' + id.replace('-', '/lesson-'), size);
            if (id === '36-5') await page.fill('#study-36-5-p1 input', '200');
            const spot = await page.evaluate(([pick, at]) => {
                const e = document.querySelector(pick), pane = Router.scrollerOf(e), top = pane.getBoundingClientRect().top, place = () => { const r = e.getBoundingClientRect(); if (e.tagName !== 'svg') return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; const b = [...e.querySelectorAll('text')].find(t => t.textContent.trim() === 'M').getBoundingClientRect(); return { x: b.right + 10, y: b.top + b.height / 2 }; };
                pane.scrollBy({ top: place().y - top - at * (innerHeight - top), behavior: 'instant' }); return place();
            }, [pick, at]);
            const was = await page.textContent(answer); await page.touchscreen.tap(spot.x, spot.y); await page.waitForTimeout(900);
            const now = await page.evaluate(answer => { const e = document.querySelector(answer), w = document.createRange(); w.selectNodeContents(e); const r = w.getBoundingClientRect(); return { text: e.textContent, first: r.top, last: r.bottom, top: Router.scrollerOf(e).getBoundingClientRect().top, bottom: innerHeight }; }, answer);
            assert(now.text !== was, `${id}: the tap at ${Math.round(spot.x)}, ${Math.round(spot.y)} changed nothing`);
            if (now.first < now.top - 1 || now.last > now.bottom + 1) bad.push(`${id} ${pick} at ${at} of ${size.width}x${size.height}: the answer is at ${Math.round(now.first)} to ${Math.round(now.last)}`);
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

    const told = r => { console.log(`labs: ${r.taps} taps, ${r.both} of them with room for the sentence and the drawing, ${r.bad.length} faults`); for (const line of r.bad.slice(0, +process.env.LINES || 8)) console.log('  ' + line); };
    try {
        const edges = await header(); console.log(`header: ${edges.bad.length} faults`); for (const line of edges.bad.slice(0, 8)) console.log('  ' + line);
        if (process.argv.includes('header')) { assert.deepEqual(edges.bad, []); }
        // Without the rule, the color stops at the cutout, and every button stands where it stands with it.
        const bare = await header(['assets/study.css', EDGES]); assert(['a lesson', 'Learn', 'the first page'].every(name => ['color', 'line'].every(row => bare.bad.some(line => line.startsWith(name + ': the ' + row)))), 'the check does not notice a header that ends at the cutout');
        assert.deepEqual(edges.places, bare.places, 'the color of the header moves its buttons');
        const wide = await header(['assets/study.css', EDGES, EDGES.replaceAll('-1*env(safe-area-inset-right)', '-40px - env(safe-area-inset-right)')]); assert(wide.bad.some(line => line.includes('scrolls sideways')), 'the check does not notice a header wider than the screen');
        if (process.argv.includes('header')) return;
        const only = (process.argv[process.argv.indexOf('--browser') + 1] || '').split(',').filter(id => /^\d+-\d+$/.test(id));
        if (only.length) { const r = await labs(only); told(r); assert.deepEqual(r.bad, []); return; }
        const pages = await frame(); console.log(`frame of the page: ${pages.length} faults`); for (const line of pages.slice(0, 8)) console.log('  ' + line);
        const tried = await labs(LABS), rest = await others(), buses = await players(PLAYERS); told(tried); console.log(`bus players: ${buses.length} faults`); for (const line of buses.slice(0, 8)) console.log('  ' + line); console.log(`Check in 36-5 and the drawn breaker in 37-2: ${rest.length} faults`); for (const line of rest) console.log('  ' + line);
        const under = await cutouts();
        for (const [name, found] of Object.entries(under)) console.log(`${name}: ${found.length} under the cutout${found.length ? '  e.g. ' + found.slice(0, 3).join(' | ') : ''}`);
        const tapped = await bytes(), arrows = await lists();
        console.log(`36-7: ${tapped.sums.length} taps, ${tapped.bad.length} faults`); for (const line of tapped.bad.slice(0, 8)) console.log('  ' + line);
        if (process.env.SUMS) for (const s of tapped.sums) console.log('  ' + JSON.stringify(s));
        console.log(`drop-down lists: ${arrows.length} faults`); for (const line of arrows.slice(0, 4)) console.log('  ' + line);
        assert.equal(Object.values(under).flat().length, 0, 'something lies under the cutout'); assert.deepEqual(edges.bad, []);
        assert.deepEqual(tapped.bad, []); assert.deepEqual(arrows, []);
        assert.deepEqual(pages, []); assert.deepEqual(tried.bad, []); assert.deepEqual(rest, []); assert.deepEqual(buses, []);
        assert.deepEqual([...tried.met].sort(), Object.keys(NAMED).sort(), 'a named part of a drawing was never found');
        // The planted mistakes. Each one has to be noticed.
        const planted = await cutouts(['assets/study.css', FRAME], ['36-5']);
        assert(Object.values(planted).every(found => found.some(line => !line.startsWith('the page is'))), 'the check does not notice a page without its frame');
        assert(planted['36-5, cutout right'].some(line => line.startsWith('the page is')), 'the check does not notice a page wider than the screen');
        assert((await bytes(['lessons/module-36/lesson-07.html', ANSWER])).bad.length, 'the check does not notice an explanation below the screen');
        assert((await lists(['assets/styles.css', ARROW, '#no-such-list {'])).length, 'the check does not notice a list without its arrow');
        const under6 = await lists(['assets/styles.css', 'padding-right: 21px !important;', 'padding-right: 16px !important;']); assert(under6.some(line => line.includes('at 360: no drawn arrow')), 'the check does not notice letters under the arrow');
        const narrow = await lists(['assets/styles.css', '#lesson-content select { font-family: inherit; }', '#lesson-content select { font-family: inherit; max-width: 60px !important; }']); assert(narrow.some(line => line.includes('is cut off before the arrow')), 'the check does not notice an entry that is cut off');
        assert((await frame(['assets/study.css', HEIGHT, 'height:100vh;height:100dvh;'])).some(line => line.includes('least height')), 'the check does not notice a body higher than the screen');
        assert((await frame(['assets/curriculum.js', FREE])).some(line => line.includes('does not scroll')), 'the check does not notice a lesson that cannot scroll');
        assert((await labs(['36-5'], ['assets/curriculum.js', SHOW, ';'], [UPRIGHT])).bad.length, 'the check does not notice an answer below the screen');
        assert((await labs(['37-1'], ['assets/curriculum.js', PATH, "e.target.closest('button')"], [UPRIGHT])).bad.length, 'the check does not notice a button that forgets the tap');
        assert((await labs(['36-5', '37-4'], ['assets/styles.css', BESIDE, '@media (max-height: 1px) {'], [LOW])).bad.some(line => line.includes('the sentence') || line.includes('the drawing')), 'the check does not notice a drawing far from its sentence');
        assert((await players(['20-16'], ['assets/curriculum.js', STAGE, "'.lab-beside'"], [LOW])).length, 'the check does not notice a bus player without its picture');
        console.log('planted mistakes: all thirteen noticed');
    } finally { await app.close(); server.close(); }
}

(async () => {
    if (process.argv.includes('--browser')) { await browser(); files(); }
    else files();
})().catch(error => { console.error(error.message || error); process.exit(1); });

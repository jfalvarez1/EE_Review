#!/usr/bin/env node
/**
 * check-toy-steps - the steps below a building table have to work in the window of Circuit Toy.
 *
 * On 2026-12-28, nine new tables had right numbers from a simulator without a window. Four steps could not be done as written:
 *   1. The Bode window needs a voltage source. With a current source alone it says "Add a sine source".
 *   2. The FFT button stays hidden until the tab Analysis is open.
 *   3. A part with a sine wave cannot be set to a steady voltage. The reader needs a DC Voltage in its place.
 *   4. The field for the wiper of a potentiometer goes from 0 to 1 and refuses percent.
 * On 2026-12-29, a newcomer found two more: nothing outside a closed fold said that the program needs Windows, and no lesson said how to place a probe.
 *   5. The text "First time in Circuit Toy?" names Windows in its first line, and the keys Ctrl+K, N, G, W and P.
 *   6. The program stops reading a typed number at a comma, so "40,000" becomes 40. A value to type has no comma: 40 kHz, 1.308 µA.
 * And a reader of the texts found a third one: 25 lessons without a building table sent the reader to "the table".
 *   7. A help that talks about the table stands on a page with a column Connect. Without one, it says where the ready-made circuits are.
 *      The text that the page adds by itself comes from Router.introduceSimulator, which runs here on a stand-in for each page.
 * The check reads words. It cannot tell whether a number is right, test-toy-audio and check-sim-values do that.
 *
 *   node tools/check-toy-steps.js             the files
 *   node tools/check-toy-steps.js --browser   opens each lesson with Circuit Toy and looks for this text (needs Playwright)
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..', 'lessons'), count = { tables: 0, sine: 0, pots: 0, fft: 0, dc: 0 };
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

const FOLD = /<summary>(First time in Circuit Toy[^<]*)<\/summary>([\s\S]*?)<\/details>/g, KEYS = ['Ctrl+K', 'N', 'G', 'W', 'P'];

const CODE = fs.readFileSync(path.join(__dirname, '../assets/curriculum.js'), 'utf8').replace(/\r\n/g, '\n');
/* What the page adds below the first words about Circuit Toy, or nothing if the lesson brings a help of its own. */
function added(html, code) {
    const method = name => { const m = new RegExp(`\\n    ${name}\\((\\w+)\\) \\{\\n([\\s\\S]*?)\\n    \\},\\n`).exec(code); assert(m, name + ' is gone from assets/curriculum.js'); return `${name}(${m[1]}) {\n${m[2]}\n}`; };
    let help = null; const spot = { textContent: 'Circuit Toy', closest: () => spot, after: e => { help = e.innerHTML; } }, page = { textContent: html.replace(/<[^>]*>/g, ' '), querySelector: () => null, querySelectorAll: q => q === 'th' ? [...html.matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g)].map(m => ({ textContent: plain(m[1]) })) : q === 'p' ? [...html.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(m => ({ ...spot, textContent: m[1].replace(/<[^>]*>/g, ' ') })) : [...html.matchAll(/<h[234][^>]*>([\s\S]*?)<\/h[234]>/g)].map(m => ({ textContent: m[1].replace(/<[^>]*>/g, ' '), nextElementSibling: spot })) };
    new Function('document', `return { ${method('introduceSimulator')}, ${method('simulatorHelp')} };`)({ createElement: () => ({}) }).introduceSimulator(page); return help && help + '</details>';
}

function faults(raw, seen = {}, code = CODE) {
    const html = raw.replace(/\r\n/g, '\n'), text = plain(html), bad = [], add = k => { seen[k] = (seen[k] || 0) + 1; };
    const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].filter(t => />\s*Connect/.test(t[0]));
    for (const t of tables) {
        add('tables');
        const rows = [...t[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map(r => [...r[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]))).filter(r => r.length >= 3), kinds = rows.map(r => r[1]).join('|');
        // The steps of a table end where the next table begins.
        const rest = html.slice(t.index + t[0].length), steps = plain(rest.slice(0, Math.min(3500, (rest.search(/<table|<h[23]/) + 1 || rest.length + 1) - 1)));
        if (/current source/i.test(kinds) && !/voltage|pulse|square|clock|sawtooth|triangle|sine source/i.test(kinds) && /\bBode\b/.test(steps)) bad.push('Bode with a current source alone');
        for (const r of rows) if (/\d,\d{3}/.test(r.slice(2).join(' '))) bad.push(r[0] + ' has a value with a comma, and the program stops reading there');
        for (const [s] of steps.matchAll(/\b(?:Set|Change|Turn|Type|type)\b[^.;:]*?\d,\d{3}\b/g)) bad.push('a value with a comma to type: ' + s.trim().slice(0, 80));
        const pots = rows.filter(r => /potentiometer/i.test(r[1])); pots.forEach(() => add('pots'));
        if (/\d ?%/.test(pots.map(r => r.join(' ')).join(' ')) && !/\b0 to 1\b/.test(text)) bad.push('a wiper in percent, and nothing says that its field goes from 0 to 1');
        for (const r of rows.filter(r => /sine/i.test(r[1] + ' ' + r[2]))) {
            add('sine');
            const steady = [...html.matchAll(new RegExp('\\b' + r[0].replace(/\W/g, '') + `\\s*:\\s*'[^']*\\bDC\\b[^']*'`, 'g'))]; steady.forEach(() => add('dc'));
            if (steady.length && !/\bDC (Voltage|voltage source|source)\b/.test(text)) bad.push(r[0] + ' is a sine source, and a check asks for a steady voltage without naming the DC Voltage');
        }
    }
    if (tables.length) for (const [s] of text.matchAll(/[^.]*\bFFT\b[^.]*\./g)) if (/\b(Click|Open|Press)\b/.test(s)) { add('fft'); if (!/\bAnalysis\b/.test(s)) bad.push('FFT without the tab Analysis: ' + s.trim().slice(0, 80)); }
    const own = [...html.matchAll(FOLD)], shared = /Circuit Toy/.test(text) ? added(html, code) : null; if (/Circuit Toy/.test(text) && !own.length && !shared) bad.push('no help below the first words about Circuit Toy'); if (shared) add(tables.length ? 'withTable' : 'without');
    if (own.length && shared) bad.push('the page adds a second help');
    for (const [, line, body] of shared ? [...shared.matchAll(FOLD)] : own) {
        add('folds');
        if (/\btable\b/.test(plain(body)) && !tables.length) bad.push('the help talks about a table, and the page has none with a column Connect');
        if (shared && !/\btable\b/.test(plain(body)) && tables.length) bad.push('the help does not say that the node names stand in the table');
        if (!tables.length && !body.includes('<strong>Circuits</strong>')) bad.push('the help does not say where the ready-made circuits are');
        if (!/\bWindows\b/.test(line)) bad.push('the line of the help does not name Windows');
        for (const k of KEYS) if (!body.includes(`<strong>${k}</strong>`)) bad.push('the help does not name the key ' + k);
    }
    return bad;
}

const pages = fs.readdirSync(ROOT).flatMap(m => fs.readdirSync(path.join(ROOT, m)).filter(f => f.endsWith('.html')).map(f => m + '/' + f)), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wrong = pages.flatMap(f => faults(read(f), count).map(b => f + ': ' + b));
// A search that finds nothing to look at has to fail too.
assert(count.tables >= 158 && count.sine >= 53 && count.pots >= 2 && count.fft >= 2 && count.dc >= 5 && count.folds >= 184 && count.withTable >= 140 && count.without >= 26, 'the check no longer finds the tables: ' + JSON.stringify(count));

const swap = (from, to) => html => { assert(html.split(from).length >= 2, 'the planted mistake no longer fits: ' + from); return html.split(from).join(to); };
const PLANTS = [
    ['Bode with a current source alone', '16/lesson-09', swap('Click <strong>T-</strong> on the scope', 'Click <strong>Bode</strong> on the scope'), /current source alone/],
    ['FFT without its tab', '16/lesson-17', swap('Click <strong>Analysis</strong> on the scope, then <strong>FFT</strong>', 'Click <strong>FFT</strong> on the scope'), /FFT without/],
    ['a sine source set to a steady voltage', '16/lesson-17', swap('a DC Voltage of', 'a steady'), /VIN is a sine source/],
    ['a wiper in percent', '16/lesson-06', swap('goes from 0 to 1', 'is small'), /wiper in percent/],
    ['a comma in a value to type', '16/lesson-15', swap('10&nbsp;kHz (type 10k)', '10,000&nbsp;Hz'), /comma to type/],
    ['a comma in a table', '16/lesson-15', swap('</td>', ' 1,000</td>'), /has a value with a comma/],
    ['a help that hides the word Windows', '16/lesson-06', swap(' How to begin on Windows</summary>', '</summary>'), /does not name Windows/],
    ['a help without the key of the probe', '16/lesson-12', swap('<strong>P</strong>', 'the key'), /the key P/],
    ['a help of a lesson that talks about a table that is gone', '16/lesson-05', swap('Connect</th>', 'Where</th>'), /talks about a table/],
    ['the shared help talks about a table on a page without one', '25/lesson-01', null, /talks about a table/, ['this.simulatorHelp([', 'this.simulatorHelp(true || [']],
    ['no help where a line ends between Circuit and Toy', '05/lesson-12', null, /no help below/, ['/Circuit\\s+Toy/.test(e.textContent)', '/Circuit Toy/.test(e.textContent)']],
    ['the shared help hides the table', '01/lesson-02', null, /names stand in the table/, ['this.simulatorHelp([', 'this.simulatorHelp(false && [']],
    ['the shared help hides the ready-made circuits', '28/lesson-02', null, /where the ready-made circuits are/, ['<strong>Circuits</strong>', 'Circuits']]];
for (const [what, page, spoil, says, inCode] of PLANTS) { const f = `module-${page}.html`; assert(!faults(read(f)).length || wrong.length, f); assert(faults(spoil ? spoil(read(f)) : read(f), {}, inCode ? swap(...inCode)(CODE) : CODE).some(b => says.test(b)), 'not noticed: ' + what); }

if (wrong.length) { console.log('FAIL - steps that do not work in the window of Circuit Toy:\n  ' + wrong.join('\n  ')); process.exit(1); }
console.log(`PASS - ${count.tables} building tables, ${count.sine} sine sources, ${count.pots} potentiometers and ${count.fft} steps with FFT can be used as written. ${count.folds} lessons have a help, and ${count.without} of them no table. ${PLANTS.length} planted mistakes refused.`);

/* Runs in the page. Where does the help stand, and does it fit? */
function look() {
    const page = document.querySelector('.lesson-content'), all = [...page.querySelectorAll('summary')].filter(s => s.textContent.startsWith('First time in Circuit Toy')), one = all[0];
    if (all.length !== 1) return ['the help stands there ' + all.length + ' times'];
    const bad = [], fold = one.closest('details'), box = one.getBoundingClientRect(), before = (a, b) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const named = [...page.querySelectorAll('h2, h3, h4, p')].find(e => !fold.contains(e) && /Circuit\s+Toy/.test(e.textContent));
    if (fold.open) bad.push('the help is open at the start');
    if (!one.textContent.includes('Windows')) bad.push('its line does not name Windows');
    if (!box.height || box.left < 0 || box.right > document.documentElement.clientWidth) bad.push('its line does not fit on the screen');
    if (!named || !before(named, fold)) bad.push('it stands in front of the first word about Circuit Toy');
    if (fold.closest('figure, table')) bad.push('it stands inside a figure or a table');
    if ([fold.previousSibling, fold.nextSibling].some(n => n && n.nodeType === Node.TEXT_NODE && n.textContent.trim())) bad.push('it cuts a sentence');
    const table = [...page.querySelectorAll('th')].some(h => h.textContent.trim() === 'Connect'); if (/\btable\b/.test(fold.textContent) !== table && (!table || fold.classList.contains('toy-help'))) bad.push(table ? 'it does not say that the node names stand in the table' : 'it talks about a table, and the page has none');
    fold.open = true; const text = fold.querySelector('p').getBoundingClientRect(); fold.open = false;
    if (!text.height || text.right > document.documentElement.clientWidth) bad.push('its text does not fit on the screen');
    return bad;
}
async function browser() {
    const { chromium } = require('playwright'), http = require('http'), root = path.join(__dirname, '..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
    const GONE = ['this.introduceSimulator(content);', ''], ALWAYS = ['this.simulatorHelp([', 'this.simulatorHelp(true || ['], ANYWHERE =[':is(p, ol, ul) a[href*="/circuit_toy"]:not(figure *, table *)', 'a[href*="/circuit_toy"]']; let spoil = null, spoiled = false;
    const server = http.createServer((q, a) => {
        const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        if (spoil && f.endsWith('curriculum.js')) { const js = fs.readFileSync(f, 'utf8'); spoiled = js.split(spoil[0]).length === 2; a.end(js.replace(spoil[0], () => spoil[1])); } else fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] }), lessons = pages.filter(f => /Circuit\s+Toy/.test(read(f))).map(f => f.match(/\d+/g).map(Number).join('-'));
    assert(lessons.length >= 184, 'only ' + lessons.length + ' lessons with Circuit Toy');
    const visit = async ids => {
        const page = await app.newPage({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' }), found = [], errors = []; page.on('pageerror', e => errors.push(e.message));
        for (const id of ids) {
            const [m, l] = id.split('-'); await page.goto(`http://127.0.0.1:${server.address().port}/index.html?${id}#module-${m}/lesson-${l}`); await page.waitForSelector('.lesson-content[data-lesson] h2', { state: 'attached' }); await page.waitForTimeout(500);
            found.push(...(await page.evaluate(look)).map(b => id + ': ' + b));
        }
        await page.close(); return found.concat(errors);
    };
    try {
        const four = await Promise.all([0, 1, 2, 3].map(k => visit(lessons.filter((x, i) => i % 4 === k)))); assert.deepEqual(four.flat(), [], 'the help for Circuit Toy: ' + four.flat().slice(0, 8).join(' | '));
        spoil = GONE; const gone = await visit(['5-5']); assert(spoiled && /0 times/.test(gone.join()), 'not noticed: a page without the help');
        spoil = ALWAYS; spoiled = false; const talks = await visit(['25-1']); assert(spoiled && /talks about a table/.test(talks.join()), 'not noticed: a help that talks about a table that is not there');
        spoil = ANYWHERE; spoiled = false; const cuts = await visit(['27-19']); assert(spoiled && /inside a figure/.test(cuts.join()) && /cuts a sentence/.test(cuts.join()), 'not noticed: a help in the caption of a figure');
        console.log(`PASS (browser) - ${lessons.length} lessons with Circuit Toy show its help once, closed and in the right place on a phone. 3 planted mistakes refused.`);
    } finally { await app.close(); server.close(); }
}
if (process.argv.includes('--browser')) browser().catch(e => { console.error(e.message || e); process.exitCode = 1; });

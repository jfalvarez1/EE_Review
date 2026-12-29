'use strict';

// The browser part that test-lock-in.js and test-metal-detector.js share. It opens a lesson, scrolls to each lab and uses its
// buttons and sliders, on a phone of 390 by 664 and in a window of 1043 by 900. After each step it asks four questions:
//   view     are the picture, the control and the sentence in the window together, with nothing on top of them?
//   height   is the lab still as high as at the start? If not, the controls jump away from the finger.
//   button   does each name fit into its button? On the phone, a button is also at least 44 pixels wide and high.
//   names    do numbers that belong to one row still stand in one row? The page pushes names apart when they touch.
// Then it plants mistakes in the lesson. Each one has to be noticed with its own message.
//
//   labs     [name, [pictures], [buttons], [[slider, value], ...]]
//   plants   [what is wrong, text in the lesson, wrong text, start of the message]
const assert = require('assert/strict'), fs = require('fs'), http = require('http'), path = require('path');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
const WINDOWS = [{ width: 390, height: 664, phone: true }, { width: 1043, height: 900, phone: false }];

/* Runs in the page. Returns what is wrong with the lab at this moment. */
function look([lab, wanted, phone]) {
    const frame = document.getElementById(lab + '-lab'), out = { height: Math.round(frame.getBoundingClientRect().height), view: [], button: [], names: [] };
    for (const id of wanted) {
        const r = document.querySelector(id).getBoundingClientRect(), free = y => { const hit = document.elementFromPoint(r.left + r.width / 2, y); return !!hit && frame.contains(hit); };
        if (!r.height || r.top < 0 || r.bottom > innerHeight || !free(r.top + 1) || !free(r.bottom - 1)) out.view.push(id);
    }
    for (const b of frame.querySelectorAll('button')) {
        const r = b.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(b); const words = range.getBoundingClientRect();
        if (words.left < r.left || words.right > r.right || words.top < r.top || words.bottom > r.bottom || (phone && (r.width < 43.5 || r.height < 43.5))) out.button.push(b.id);
    }
    const rows = {};
    for (const t of frame.querySelectorAll('svg text[data-mark][y]')) { const r = t.getBoundingClientRect(), key = `${t.closest('svg').parentElement.id} ${t.dataset.mark} ${t.getAttribute('y')}`; (rows[key] = rows[key] || []).push(r.top + r.height / 2); }
    for (const [key, list] of Object.entries(rows)) if (Math.max(...list) - Math.min(...list) > 1.5) out.names.push(key);
    return out;
}

module.exports = async function tour({ root, file, html, hash, labs, plants }) {
    const { chromium } = require('playwright'); let plant = null, served = false;
    for (const [what, from] of plants) assert.equal(html.split(from).length, 2, `the planted mistake "${what}" has to replace a text that occurs once`);
    const server = http.createServer((q, a) => {
        const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { a.writeHead(404); a.end(); return; }
        a.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        if (plant && f === path.join(root, file)) { served = true; a.end(html.replace(plant[1], () => plant[2])); } else fs.createReadStream(f).pipe(a);
    });
    await new Promise(done => server.listen(0, '127.0.0.1', done));
    const app = await chromium.launch({ channel: process.env.BROWSER_CHANNEL, args: ['--mute-audio'] });
    async function visit({ width, height, phone }) {
        const page = await app.newPage({ viewport: { width, height }, deviceScaleFactor: phone ? 3 : 1, hasTouch: phone, isMobile: phone, serviceWorkers: 'block' }), errors = []; page.on('pageerror', e => errors.push(e.message)); let looked = 0;
        try {
            await page.goto(`http://127.0.0.1:${server.address().port}/index.html${hash}`); await page.waitForSelector(`#${labs[0][0]}-${labs[0][1][0]} svg`); await page.waitForTimeout(700);
            for (const [lab, views, buttons, sliders] of labs) {
                const always = [...views.map(v => `#${lab}-${v} svg`), `#${lab}-say`]; let first = null;
                const seen = async (where, ...more) => {
                    await page.waitForTimeout(150); const now = await page.evaluate(look, [lab, [...always, ...more], phone]), at = `${where}, ${width} pixels wide`; first = first || now.height;
                    assert.deepEqual(now.view, [], `out of view: ${at}`); assert.deepEqual(now.button, [], `a button is too small: ${at}`); assert.deepEqual(now.names, [], `a row of names is torn apart: ${at}`); assert(Math.abs(now.height - first) <= 1, `the height jumps from ${first} to ${now.height}: ${at}`); looked++;
                };
                await page.evaluate(id => document.getElementById(id).scrollIntoView({ block: 'start', behavior: 'instant' }), lab + '-lab'); await seen(lab);
                for (const b of buttons) { await page.click(`#${lab}-${b}`); await seen(`${lab}-${b}`, `#${lab}-${b}`); }
                for (const [s, v] of sliders) { await page.evaluate(([id, v]) => { const e = document.getElementById(id); e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, [`${lab}-${s}`, v]); await seen(`${lab}-${s} at ${v}`, `#${lab}-${s}`); }
            }
            assert.deepEqual(errors, []); return looked;
        } finally { await page.close(); }
    }
    const all = async () => { let looked = 0; for (const w of WINDOWS) looked += await visit(w); return looked; };
    try {
        const looked = await all();
        for (const p of plants) { plant = p; served = false; await assert.rejects(all(), e => e.code === 'ERR_ASSERTION' && e.message.startsWith(p[3]), `not noticed in the browser: ${p[0]}`); assert(served, 'the browser never got the changed page'); plant = null; }
        console.log(`PASS - in windows of 390 by 664 and 1043 by 900, picture, control and sentence are in view after each of ${looked} looks, no height jumps, and every name fits. ${plants.length} planted mistakes are noticed.`);
    } finally { await app.close(); server.close(); server.closeAllConnections(); }
};

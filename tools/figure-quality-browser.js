#!/usr/bin/env node
'use strict';

// The browser half of tools/test-figure-quality.js: the real pages, measured in
// a headless Edge or Chrome at three sizes.
//
//   node tools/test-figure-quality.js --browser
//       [--base http://localhost:8131/]   a server that is already running;
//                                          without it this script serves the
//                                          site itself, on a free local port
//       [--all]                           every lesson (about 15 minutes)
//       [--only 22-4,5-19]                the named lessons
//       [--browser-path <exe>]            or BROWSER_PATH in the environment
//       [--json rows.jsonl]               write what was measured
//
// It is not part of the audit: the machine that publishes the site has no
// browser set up. Run it after changing assets/figure-quality.js, the lesson
// column in assets/styles.css, or the way a drawing kit sets its text.
//
// What it holds every lesson to, at 1280 x 900, 2560 x 1440 and a phone
// (390 x 844, three real pixels to a CSS pixel):
//   1. no canvas label in a typewriter face, or in the browser's default face
//      because the family it names does not exist;
//   2. every canvas has as many real pixels as its place on the page, give or
//      take a tenth, also after the phone is turned on its side;
//   3. no drawing wider than its card, the window, or a box that cuts it off;
//   4. the lesson column is no wider than --content-max, is centred with its
//      header, and is the width it always was at 1280 and on the phone;
//   5. no script error, and no warning from the shared code.

const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT = path.dirname(__dirname);

const VIEWS = {
    desktop: { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false },
    wide: { width: 2560, height: 1440, deviceScaleFactor: 1, mobile: false },
    phone: { width: 390, height: 844, deviceScaleFactor: 3, mobile: true }
};
const TURNED = { width: 844, height: 390, deviceScaleFactor: 3, mobile: true };

// The lessons the owner pointed at, always in the sample.
const ALWAYS = ['22-4', '5-19', '25-1', '18-2', '3-4', '27-12', '1-2', '21-7', '24-4'];

// ---- before any script of the page: note the font of every label a canvas draws
const INIT = `(() => {
    const P = window.CanvasRenderingContext2D && CanvasRenderingContext2D.prototype;
    if (!P || window.__fq) return;
    const seen = window.__fq = new WeakMap();
    const labels = window.__fqLabels = new WeakMap();
    for (const name of ['fillText', 'strokeText']) {
        const f = P[name];
        P[name] = function (s) {
            try { if (this.canvas && String(s).trim()) { let set = seen.get(this.canvas); if (!set) seen.set(this.canvas, set = new Set()); if (set.size < 60) set.add(this.font); } } catch (e) { /* never break the lesson */ }
            // Two legacy diagrams put adjacent labels at fixed offsets. Measure
            // the ink itself in lesson coordinates, including the text anchor.
            if (this.canvas && ['nf-canvas','ps-debug-tree-canvas'].includes(this.canvas.id)) {
                let boxes = labels.get(this.canvas);
                if (!boxes) labels.set(this.canvas, boxes = new Map());
                const m = this.measureText(s), x = arguments[1], y = arguments[2];
                boxes.set(x + ',' + y, { label: String(s), left: x - m.actualBoundingBoxLeft,
                    right: x + m.actualBoundingBoxRight, top: y - m.actualBoundingBoxAscent, bottom: y + m.actualBoundingBoxDescent });
            }
            return f.apply(this, arguments);
        };
    }
})();`;

// ---- in the page: one row for each canvas and each drawing
const MEASURE = `(() => {
    const root = document.getElementById('lesson-content'), main = document.getElementById('content'), head = document.querySelector('.content-header');
    const dpr = window.devicePixelRatio || 1, vw = document.documentElement.clientWidth, FQ = window.FigureQuality;
    const r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000, px = v => parseFloat(v) || 0;
    // Which face does a font really come out in? Measured, on a canvas that keeps fonts as written.
    const pc = document.createElement('canvas'); pc.setAttribute('data-canvas-font', 'as-written'); pc.setAttribute('data-canvas-scale', 'off');
    const probe = pc.getContext('2d'), memo = new Map(), S = 'Hamburgefonstiv 0123456789 RMS il';
    const face = font => {
        if (memo.has(font)) return memo.get(font);
        let res = 'ok';
        const k = /^(.*?\\d+(?:\\.\\d+)?px(?:\\/\\S+)?)\\s+(.+)$/.exec(font);
        if (k) {
            const wd = f => { probe.font = '10px sans-serif'; probe.font = f; return probe.measureText(S).width; };
            const w = wd(font), sans = wd(k[1] + ' sans-serif');
            if (Math.abs(w - sans) > 0.01) {
                if (Math.abs(w - wd(k[1] + ' monospace')) < 0.01) res = 'typewriter';
                else if (Math.abs(w - wd(k[1] + ' no-such-family-xyz')) < 0.01) res = 'default serif';
            }
        }
        memo.set(font, res); return res;
    };
    const cardOf = el => el.closest('.card') || el.closest('.lesson-content') || root;
    // How far a drawing reaches past its card or the window, and how much a box around it cuts off.
    // A box that scrolls sideways is not counted: the reader can reach the rest.
    const over = (el, rect, card) => {
        let visR = rect.right, visL = rect.left, cut = 0, atCardR = null;
        for (let n = el.parentElement; n; n = n.parentElement) {
            if (n === card && atCardR === null) atCardR = visR;
            const ox = getComputedStyle(n).overflowX;
            if (ox !== 'visible') {
                const nr = n.getBoundingClientRect(), left = nr.left + n.clientLeft, right = left + n.clientWidth;
                const o = Math.max(visR - right, left - visL, 0);
                if (o > 0.5 && (ox === 'hidden' || ox === 'clip')) cut = Math.max(cut, o);
                visR = Math.min(visR, right); visL = Math.max(visL, left);
            }
            if (n === document.documentElement) break;
        }
        if (atCardR === null) atCardR = rect.right;
        return r1(Math.max(0, atCardR - card.getBoundingClientRect().right, atCardR - vw, cut));
    };
    // Has anything been drawn? One pixel in 16, against the colour of the first corner.
    const inked = c => {
        try {
            const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data;
            let n = 0;
            for (let y = 0; y < h; y += 4) for (let x = 0; x < w; x += 4) { const i = (y * w + x) * 4; if (Math.abs(d[i] - d[0]) + Math.abs(d[i + 1] - d[1]) + Math.abs(d[i + 2] - d[2]) + Math.abs(d[i + 3] - d[3]) > 60) n++; }
            return n;
        } catch (e) { return -1; }
    };
    const rows = [];
    const figs = [...root.querySelectorAll('canvas')];
    for (const s of root.querySelectorAll('svg')) {
        if ((s.parentElement && s.parentElement.closest('svg')) || s.closest('mjx-container, button')) continue;
        const r = s.getBoundingClientRect();
        if (r.width > 120 || r.height > 120) figs.push(s);
    }
    figs.forEach((el, i) => {
        const canvas = el.tagName.toLowerCase() === 'canvas', rect = el.getBoundingClientRect();
        const row = { i, kind: canvas ? 'canvas' : 'svg', id: el.id || (el.parentElement && el.parentElement.id ? '^' + el.parentElement.id : ''), w: r1(rect.width), h: r1(rect.height) };
        if (rect.width < 1 || rect.height < 1) { row.hidden = true; rows.push(row); return; }
        row.over = over(el, rect, cardOf(el));
        if (canvas) {
            const cs = getComputedStyle(el);
            const cw = rect.width - px(cs.borderLeftWidth) - px(cs.borderRightWidth) - px(cs.paddingLeft) - px(cs.paddingRight);
            const ch = rect.height - px(cs.borderTopWidth) - px(cs.borderBottomWidth) - px(cs.paddingTop) - px(cs.paddingBottom);
            let ctx = null; try { ctx = el.getContext('2d'); } catch (e) { /* another kind of context */ }
            const real = FQ ? FQ.backing(el) : { width: el.width, height: el.height };
            Object.assign(row, { lw: el.width, lh: el.height, bw: real.width, bh: real.height, is2d: !!ctx, off: el.getAttribute('data-canvas-scale') === 'off',
                rx: r3(real.width / (cw * dpr)), ry: r3(real.height / (ch * dpr)), ink: ctx ? inked(el) : -1, kept: FQ ? FQ.kept(el) : null });
            const boxes = window.__fqLabels && window.__fqLabels.get(el);
            if (boxes) for (const a of boxes.values()) for (const b of boxes.values()) {
                if (a !== b && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 &&
                    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) row.collision = a.label + ' / ' + b.label;
            }
            const fonts = window.__fq && window.__fq.get(el);
            if (fonts && el.getAttribute('data-canvas-font') !== 'as-written') { const bad = [...fonts].map(f => [f, face(f)]).filter(x => x[1] !== 'ok'); if (bad.length) row.fonts = bad.slice(0, 3).map(x => x[1] + ': ' + x[0]); }
        }
        rows.push(row);
    });
    const lc = root.getBoundingClientRect(), hr = head ? head.getBoundingClientRect() : null, ms = getComputedStyle(main);
    const inner = { left: main.getBoundingClientRect().left + main.clientLeft + px(ms.paddingLeft), width: main.clientWidth - px(ms.paddingLeft) - px(ms.paddingRight) };
    return { rows, page: { shim: !!FQ, max: px(getComputedStyle(document.documentElement).getPropertyValue('--content-max')),
        col: r1(lc.width), colLeft: r1(lc.left), head: hr ? r1(hr.width) : null, headLeft: hr ? r1(hr.left) : null, innerLeft: r1(inner.left), inner: r1(inner.width), win: innerWidth,
        sideways: Math.max(document.documentElement.scrollWidth, document.body.scrollWidth) - innerWidth } };
})()`;

const ready = (m, l) => `(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const here = () => { const lc = document.getElementById('lesson-content'); return !!lc && !lc.querySelector('.welcome-card') && typeof AppState !== 'undefined' && AppState.currentModule === ${m} && AppState.currentLesson === ${l} && lc.children.length > 0; };
    for (let i = 0; i < 240 && !here(); i++) await wait(50);
    if (!here()) return 'the lesson did not open';
    await wait(700);
    // Everything that starts closed is opened: a canvas drawn while hidden has to come out sharp too.
    const root = document.getElementById('lesson-content');
    root.querySelectorAll('details').forEach(d => { d.open = true; });
    root.querySelectorAll('.checkpoint').forEach(c => { try { const li = [...c.querySelectorAll('.cp-options > li')].find(o => o.dataset.k === c.dataset.answer), then = c.querySelector('.cp-then'); if (li) li.click(); else if (then) then.hidden = false; } catch (e) {} });
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    await wait(600);
    return 'ok';
})()`;
const SETTLE = `(async () => { await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); await new Promise(r => setTimeout(r, 500)); return 'ok'; })()`;

// ---- a server for the site's own files, on this machine only
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
function serve() {
    const server = http.createServer((req, res) => {
        let rel;
        try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch (e) { rel = '/'; }
        if (rel === '/') rel = '/index.html';
        const file = path.normalize(path.join(ROOT, rel));
        if (req.method !== 'GET' || !file.startsWith(ROOT + path.sep) || !/^\/(index\.html|assets\/|lessons\/|docs\/)/.test(rel)) { res.writeHead(404); res.end(); return; }
        fs.readFile(file, (err, data) => {
            if (err) { res.writeHead(404); res.end(); return; }
            res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-store' });
            res.end(data);
        });
    });
    return new Promise(ok => server.listen(0, '127.0.0.1', () => ok({ base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() })));
}

// ---- a headless browser, driven over the DevTools protocol
function findBrowser(given) {
    const env = process.env, list = [given, env.BROWSER_PATH,
        'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
        'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
        '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];
    return list.find(p => p && fs.existsSync(p)) || null;
}
async function startBrowser(exe) {
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'figure-quality-'));
    const child = spawn(exe, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--hide-scrollbars',
        '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const port = await new Promise((ok, no) => {
        let s = '';
        child.stderr.on('data', d => { s += d; const m = /DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/.exec(s); if (m) ok(m[1]); });
        child.on('exit', () => no(new Error('the browser did not start: ' + s.slice(0, 300))));
    });
    const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t => t.type === 'page');
    const ws = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map(), B = { errors: [], warnings: [] };
    await new Promise(ok => { ws.onopen = ok; });
    let n = 0;
    const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
    ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (w) { if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); } }
        else if (m.method === 'Runtime.exceptionThrown') { const d = m.params.exceptionDetails; B.errors.push(d.exception && d.exception.description ? d.exception.description.split('\n')[0] : d.text); }
        else if (m.method === 'Runtime.consoleAPICalled' && (m.params.type === 'warning' || m.params.type === 'error')) { const t = m.params.args.map(a => a.value !== undefined ? a.value : a.description || a.type).join(' '); if (/figure-quality/.test(t)) B.warnings.push(t.slice(0, 200)); }
        else if (m.method === 'Log.entryAdded' && /ResizeObserver/.test(m.params.entry.text)) B.warnings.push(m.params.entry.text.slice(0, 200));
        else if (m.method === 'Page.javascriptDialogOpening') send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {});
    };
    B.send = send;
    B.run = async js => {
        const r = await send('Runtime.evaluate', { expression: js, awaitPromise: true, returnByValue: true });
        if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception ? r.exceptionDetails.exception.description : r.exceptionDetails.text);
        return r.result.value;
    };
    B.stop = () => {
        try { ws.close(); } catch (e) { /* closed */ }
        try { child.kill(); } catch (e) { /* gone */ }
        setTimeout(() => { try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) { /* the browser may still hold it */ } }, 500);
    };
    await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
    await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT });
    return B;
}

// ---- which lessons
function lessonList() {
    const all = [];
    for (const dir of fs.readdirSync(path.join(ROOT, 'lessons')).sort()) {
        const m = /^module-(\d+)$/.exec(dir); if (!m) continue;
        for (const f of fs.readdirSync(path.join(ROOT, 'lessons', dir)).sort()) {
            const l = /^lesson-(\d+)\.html$/.exec(f); if (!l) continue;
            all.push({ m: Number(m[1]), l: Number(l[1]), canvases: (fs.readFileSync(path.join(ROOT, 'lessons', dir, f), 'utf8').match(/<canvas\b/g) || []).length });
        }
    }
    return all;
}
/** One lesson from every module, the one with the most canvases, and the lessons the owner pointed at. */
function sample(all) {
    const pick = new Map();
    for (const x of all) { const best = pick.get(x.m); if (!best || x.canvases > best.canvases) pick.set(x.m, x); }
    const out = [...pick.values()];
    for (const k of ALWAYS) { const [m, l] = k.split('-').map(Number), x = all.find(a => a.m === m && a.l === l); if (x && !out.includes(x)) out.push(x); }
    return out.sort((a, b) => a.m - b.m || a.l - b.l);
}

/** What is wrong with one lesson at one size. */
function judge(name, vp, res, errors, warnings, turned) {
    const bad = [], p = res.page, v = VIEWS[vp];
    const say = s => bad.push(`${name} ${vp}: ${s}`);
    if (!p.shim) say('assets/figure-quality.js is not loaded');
    errors.forEach(e => say('script error: ' + e));
    warnings.forEach(w => say('warning: ' + w));
    // 4. the column
    if (!(p.max >= 932)) say(`--content-max reads ${p.max}`);
    const want = Math.min(p.inner, p.max);
    if (Math.abs(p.col - want) > 0.6) say(`the lesson column is ${p.col} px wide, not ${want}`);
    if (Math.abs((p.colLeft - p.innerLeft) - (p.inner - p.col) / 2) > 1) say(`the lesson column is not centred: it starts ${r1(p.colLeft - p.innerLeft)} px in, with ${r1(p.inner - p.col)} px to spare`);
    if (p.head !== null && (Math.abs(p.head - p.col) > 0.6 || Math.abs(p.headLeft - p.colLeft) > 0.6)) say(`the header (${p.head} px at ${p.headLeft}) does not line up with the column (${p.col} px at ${p.colLeft})`);
    if (vp === 'desktop' && Math.abs(p.col - 932) > 0.6) say(`at 1280 px the column was always 932 px wide; it is ${p.col}`);
    if (vp === 'phone' && Math.abs(p.col - (v.width - 16)) > 0.6) say(`on the phone the column was always ${v.width - 16} px wide; it is ${p.col}`);
    for (const r of res.rows) {
        if (r.hidden) continue;
        const what = `${r.kind} #${r.i}${r.id ? ' ' + r.id : ''}`;
        // 3. wider than its card
        if (r.over > 2) say(`${what} is ${r.over} px wider than its card or the window`);
        if (r.collision) say(`${what} has overlapping labels ${r.collision}`);
        if (r.kind !== 'canvas' || !r.is2d) continue;
        // 1. typeface
        if (r.fonts) say(`${what} draws text in a ${r.fonts.join('; ')}`);
        // 2. sharpness
        if (!r.off && (r.rx < 0.9 || r.rx > 1.1 || r.ry < 0.9 || r.ry > 1.1)) say(`${what} has ${r.bw} x ${r.bh} real pixels for ${r.w} x ${r.h} on the page: ratio ${r.rx} across, ${r.ry} down`);
    }
    if (turned) {
        const before = new Map(res.rows.map(r => [r.i, r]));
        for (const r of turned.rows) {
            if (r.kind !== 'canvas' || r.hidden || !r.is2d || r.off) continue;
            const what = `canvas #${r.i}${r.id ? ' ' + r.id : ''}`, was = before.get(r.i);
            if (r.rx < 0.9 || r.rx > 1.1 || r.ry < 0.9 || r.ry > 1.1) say(`with the phone turned, ${what} has ${r.bw} x ${r.bh} real pixels for ${r.w} x ${r.h}: ratio ${r.rx} across, ${r.ry} down`);
            if (was && was.ink > 20 && r.ink >= 0 && r.ink < was.ink / 20) say(`with the phone turned, ${what} lost its drawing`);
        }
    }
    return { bad };
}
const r1 = v => Math.round(v * 10) / 10;

async function run(argv) {
    const opt = f => { const i = argv.indexOf(f); return i < 0 ? null : argv[i + 1]; };
    const exe = findBrowser(opt('--browser-path'));
    if (!exe) { console.error('FAIL - no Edge or Chrome found. Name one with --browser-path or BROWSER_PATH.'); process.exit(1); }
    const all = lessonList(), only = opt('--only');
    const lessons = only ? all.filter(x => only.split(',').includes(x.m + '-' + x.l)) : argv.includes('--all') ? all : sample(all);
    if (!lessons.length) { console.error('FAIL - no lesson to open.'); process.exit(1); }
    const own = opt('--base') ? null : await serve(), base = opt('--base') || own.base, json = opt('--json');
    if (json) fs.writeFileSync(json, '');
    let B = await startBrowser(exe);
    const bad = [], count = { views: 0, canvases: 0, drawings: 0, unscaled: 0, pixels: 0 };
    const within = (p, ms, what) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timed out ' + what)), ms))]);
    try {
        for (const { m, l } of lessons) for (const vp of Object.keys(VIEWS)) {
            const name = `${m}-${l}`;
            let done = false, why = '';
            for (let attempt = 0; attempt < 2 && !done; attempt++) {
                try {
                    B.errors.length = 0; B.warnings.length = 0;
                    await within(B.send('Emulation.setDeviceMetricsOverride', VIEWS[vp]), 10000, 'setting the window size');
                    await within(B.send('Page.navigate', { url: `${base}?u=${Date.now()}#module-${m}/lesson-${l}` }), 20000, 'opening the page');
                    let state = null;
                    for (let k = 0; k < 4 && state === null; k++) {
                        try { state = await within(B.run(ready(m, l)), 30000, 'waiting for the lesson'); }
                        catch (e) { if (/timed out/.test(e.message)) throw e; await new Promise(r => setTimeout(r, 250)); }
                    }
                    if (state !== 'ok') throw new Error(state || 'the lesson page kept reloading');
                    const res = await within(B.run(MEASURE), 30000, 'measuring');
                    let turned = null;
                    if (vp === 'phone') {                       // turn the phone on its side, without loading the page again
                        await B.send('Emulation.setDeviceMetricsOverride', TURNED);
                        await within(B.run(SETTLE), 10000, 'turning the phone');
                        turned = await within(B.run(MEASURE), 30000, 'measuring');
                    }
                    const verdict = judge(name, vp, res, [...new Set(B.errors)], [...new Set(B.warnings)], turned);
                    bad.push(...verdict.bad);
                    count.views++;
                    for (const r of res.rows) if (!r.hidden) { if (r.kind === 'canvas') { count.canvases++; if (r.off) count.unscaled++; if (r.kept === -1) count.pixels++; } else count.drawings++; }
                    if (json) fs.appendFileSync(json, JSON.stringify({ m, l, vp, page: res.page, rows: res.rows, turned: turned && turned.rows }) + '\n');
                    done = true;
                } catch (e) {
                    why = e.message.split('\n')[0];
                    if (/timed out|WebSocket|closed/i.test(why)) { B.stop(); B = await startBrowser(exe); }
                }
            }
            if (!done) bad.push(`${name} ${vp}: could not be measured (${why})`);
        }
    } finally {
        B.stop();
        if (own) own.close();
    }
    const what = `${lessons.length} lessons of ${new Set(lessons.map(x => x.m)).size} modules at ${Object.keys(VIEWS).length} sizes: ${count.canvases} canvases and ${count.drawings} drawings measured`;
    if (bad.length) {
        bad.slice(0, 200).forEach(b => console.error('  x ' + b));
        console.error(`FAIL - ${bad.length} faults in ${what}.`);
        setTimeout(() => process.exit(1), 700);
        return;
    }
    console.log(`PASS - ${what}; site typeface, real pixels within a tenth of the page size (also turned), nothing wider than its card, column capped and centred.` +
        (count.pixels ? ` ${count.pixels} canvas views could only be carried over as pixels on a change of size.` : '') + (count.unscaled ? ` ${count.unscaled} canvas views are marked data-canvas-scale="off".` : ''));
    setTimeout(() => process.exit(0), 700);
}

module.exports = { run };
if (require.main === module) run(process.argv.slice(2)).catch(e => { console.error('FAIL - ' + (e && e.message ? e.message : e)); process.exit(1); });

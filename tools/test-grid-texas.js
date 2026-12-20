#!/usr/bin/env node
'use strict';

// Module 27, lessons 06, 11, 12 and 13: generator frequency, the ERCOT market,
// ERCOT operations and AEP. Printed figures are recalculated here from source
// inputs, the page's own calculators are run and compared with separate sums,
// and the values that a source check found wrong must stay gone.
const fs = require('fs'), path = require('path'), vm = require('vm'), assert = require('assert');
const root = path.dirname(__dirname);
const framework = fs.readFileSync(path.join(root, 'assets', 'ad-framework.js'), 'utf8');
const MAP = { ndash: '-', minus: '-', mdash: '—', times: '×', middot: '·', nbsp: ' ', ge: '≥', le: '≤', lt: '<', gt: '>', amp: '&', sect: '§', plusmn: '±', deg: '°', asymp: '≈', Delta: 'Δ', sup2: '²', ldquo: '"', rdquo: '"', rarr: '→' };
const plain = html => html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<script>[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&(\w+);/g, (all, name) => MAP[name] || all).replace(/−|–/g, '-').replace(/\s+/g, ' ').replace(/ ([,.;:)])/g, '$1');
const n = s => Number(String(s).replace(/,/g, ''));
const close = (got, want, tol, what) => assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want}`);
const wrong = [];
let checked = 0;
const run = (name, fn) => { try { fn(); } catch (e) { wrong.push(`${name}: ${e.message.split('\n')[0]}`); } };

/* Every captured number must equal the calculated one at the precision printed. */
function figures(text, pattern, ...want) {
    const found = pattern.exec(text);
    assert(found, `not found: ${pattern}`);
    assert.strictEqual(found.length - 1, want.length, `captures in ${pattern}`);
    want.forEach((value, i) => {
        const places = (found[i + 1].split('.')[1] || '').length;
        checked++;
        assert.strictEqual(n(found[i + 1]), Number(value.toFixed(places)), `${pattern} figure ${i + 1}, calculated ${value}`);
    });
}
const has = (text, ...patterns) => patterns.forEach(p => { checked++; assert(p.test(text), `missing: ${p}`); });
const gone = (text, ...patterns) => patterns.forEach(p => { checked++; const m = p.exec(text); assert(!m, `still there: "${m && m[0]}"`); });

/* Run a lesson's scripts with its own controls, the real AD helpers and a canvas that records. */
function page(name) {
    const html = fs.readFileSync(path.join(root, 'lessons', 'module-27', name + '.html'), 'utf8');
    const els = {}, specs = [];
    const attr = (tag, key) => { const m = new RegExp(`\\b${key}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
    for (const m of html.matchAll(/<(\w+)\b[^>]*\bid="([^"]+)"[^>]*>/g)) {
        const tag = m[0], el = { id: m[2], textContent: '', innerHTML: '', style: {}, on: {}, ops: [] };
        el.getAttribute = key => attr(tag, key);
        el.addEventListener = (type, fn) => { (el.on[type] = el.on[type] || []).push(fn); };
        el.value = attr(tag, 'value') || '';
        if (m[1] === 'select') {
            const body = html.slice(m.index, html.indexOf('</select>', m.index));
            el.value = (/<option value="([^"]*)" selected/.exec(body) || /<option value="([^"]*)"/.exec(body))[1];
        }
        if (attr(tag, 'type') === 'range') {
            // A browser moves a range input to the nearest step, so a default off the step never shows.
            const lo = Number(attr(tag, 'min')), step = Number(attr(tag, 'step') || 1), v = Number(el.value);
            el.onStep = Math.abs((v - lo) / step - Math.round((v - lo) / step)) < 1e-6;
        }
        if (m[1] === 'canvas') {
            el.width = Number(attr(tag, 'width')); el.height = Number(attr(tag, 'height'));
            const state = {};
            const ctx = new Proxy(state, { get: (o, k) => (k in o ? o[k] : (...a) => { el.ops.push([k, ...a]); return k === 'measureText' ? { width: String(a[0]).length * 6 } : undefined; }), set: (o, k, v) => { o[k] = v; return true; } });
            el.getContext = () => ctx;
        }
        els[m[2]] = el;
    }
    const box = { console, els };
    box.window = box;
    box.document = { getElementById: id => els[id] || null, querySelector: () => null, querySelectorAll: () => [], addEventListener() {}, createElement: () => ({ style: {} }) };
    box.addEventListener = () => {};
    box.ComponentModels = { diagram: spec => { specs.push(spec); return ''; } };
    vm.createContext(box);
    vm.runInContext(framework, box);
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(m[1], box);
    return {
        html, text: plain(html), code: [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n'), els, specs,
        out: id => els[id].textContent,
        labels: id => els[id].ops.filter(o => o[0] === 'fillText').map(o => o[1]),
        set(values) {
            for (const el of Object.values(els)) el.ops.length = 0;
            for (const [id, v] of Object.entries(values)) els[id].value = String(v);
            const id = Object.keys(values)[0];
            els[id].on.input.forEach(fn => fn());
        }
    };
}
const rowsOf = (html, after) => {
    const at = html.indexOf(after);
    assert(at > 0, `heading not found: ${after}`);
    const table = html.slice(html.indexOf('<tbody>', at), html.indexOf('</tbody>', at));
    return [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r => [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]).trim()));
};
const list = (...names) => new Set(names);

const UFLS = [[59.3, 5], [59.1, 10], [58.9, 15], [58.7, 20], [58.5, 25]];
const CONTINGENCY = 2805, PEAK = 91155;
const pages = {};
for (const id of ['06', '11', '12', '13']) run(`lesson ${id} loads`, () => { pages[id] = page('lesson-' + id); });

// ---------- rules that hold for all four ----------
const TITLES = {
    '06': 'Generators, Inertia and the Swing Equation', '11': 'ERCOT &mdash; An Islanded Grid and Its Market',
    '12': 'ERCOT Operations &mdash; Reserves, EEA Levels and Winter Storm Uri', '13': 'AEP &mdash; 765 kV and the Texas TDU Model'
};
for (const [id, p] of Object.entries(pages)) {
    run(`27-${id} title`, () => assert(p.html.includes(`<h2>${TITLES[id]}</h2>`), 'title changed'));
    // Windows checkouts use CRLF and the publishing machine LF; a mixture means an edit went wrong.
    run(`27-${id} line endings`, () => assert(!(/\r\n/.test(p.html) && /(^|[^\r])\n/.test(p.html)), 'CRLF and LF endings are mixed'));
    run(`27-${id} rounding`, () => gone(p.code, /AD\.fmt\([^;]*?, 0\)/));
    run(`27-${id} sources`, () => {
        const card = /<div class="sources">([\s\S]*?)<\/div>/.exec(p.html);
        assert(card, 'no Sources card');
        const links = [...card[1].matchAll(/<a ([^>]*)>/g)].map(m => m[1]);
        assert(links.length >= 5, `only ${links.length} source links`);
        links.forEach(a => assert(/href="https:\/\/[^"]+"/.test(a) && /target="_blank"/.test(a) && /rel="noopener"/.test(a), `bad link: ${a}`));
        gone(p.html, /wikipedia|wikimedia|altium\.com/i);
    });
    run(`27-${id} dollars`, () => {
        // MathJax reads $...$ as a formula, so two prices in one paragraph garble the text between them.
        const open = p.html.replace(/<script>[\s\S]*?<\/script>/g, '').replace(/<(p|ul)\b[^>]*\bno-mathjax\b[^>]*>[\s\S]*?<\/\1>/g, '');
        for (const block of open.split(/<\/?(?:p|li|td|th|div|h\d|summary)\b[^>]*>/)) {
            assert((block.match(/\$/g) || []).length < 2, `needs class no-mathjax: ${plain(block).trim().slice(0, 70)}`);
        }
    });
    run(`27-${id} defaults`, () => Object.values(p.els).forEach(el => assert(el.onStep !== false, `#${el.id} default ${el.value} is off its step, so a browser shows another number`)));
}

// ---------- 27-06 ----------
/* The swing equation again, on its own: fourth-order Runge-Kutta, 1 ms steps, working in hertz below 60. */
function swing(mva, H, loss, resp, seconds = 400) {
    const droop = 0.05, band = 0.017, lag = 3, h = 0.001;
    const rate = (t, x, g) => {
        const push = x > band ? x - band : x < -band ? x + band : 0;
        return [(30 / H) * (loss / mva - (Math.min(resp, loss) / mva) * Math.min(1, t / 0.25) - g), (push / (60 * droop) - g) / lag];
    };
    let x = 0, g = 0, low = 0, at = 0;
    for (let i = 0; i < seconds / h; i++) {
        const t = i * h, a = rate(t, x, g), b = rate(t + h / 2, x + a[0] * h / 2, g + a[1] * h / 2);
        const c = rate(t + h / 2, x + b[0] * h / 2, g + b[1] * h / 2), d = rate(t + h, x + c[0] * h, g + c[1] * h);
        x += h * (a[0] + 2 * b[0] + 2 * c[0] + d[0]) / 6; g += h * (a[1] + 2 * b[1] + 2 * c[1] + d[1]) / 6;
        if (x > low + 1e-12) { low = x; at = t + h; } else if (t > 15 && at < t - 10) break;
    }
    return { nadir: 60 - low, at };
}
/* With no fast reserve the deadband only delays the governor, so the low point has a closed form. */
function closedForm(mva, H, loss) {
    const droop = 0.05, band = 0.017, lag = 3, p = loss / mva, slope = 30 * p / H, settle = p * droop * 60;
    const s = 1 / (2 * lag), w = Math.sqrt(1 / (2 * H * droop * lag) - s * s), B = (slope - s * settle) / w;
    const t = ((Math.atan((s * settle + w * B) / (s * B - w * settle)) + Math.PI) % Math.PI) / w;
    const x = settle + Math.exp(-s * t) * (B * Math.sin(w * t) - settle * Math.cos(w * t));
    return { nadir: 60 - band - x, at: band / slope + t };
}
if (pages['06']) {
    const p = pages['06'], t = p.text;
    run('27-06 worked example', () => {
        const pu = CONTINGENCY / 45000, rate = 60 * pu / (2 * 2.89);
        figures(t, /2,805\/45,000 = ([\d.]+) pu/, pu);
        figures(t, /60 × ([\d.]+)\/\(2 × 2\.89\) = ([\d.]+) Hz\/s/, pu, rate);
        figures(t, /at 59\.3 Hz in about ([\d.]+) seconds/, 0.7 / rate);
        close(45000 * 2.89 / 1000, 130, 0.1, 'stored energy in the example');
        const now = 60 * CONTINGENCY / (2 * 109000);
        figures(t, /lowest on record in that paper is (\d+) GW·s, on 22 March 2021/, 109);
        has(t, /April 2026 slide gives 114\.64 GW·s/);
        figures(t, /the same loss gives ([\d.]+) Hz\/s, and 59\.3 Hz arrives in ([\d.]+) s/, now, 0.7 / now);
    });
    run('27-06 answers', () => {
        figures(t, /60 × 0\.2\/\(2 × 5\) = ([\d.]+) Hz\/s/, 60 * 0.2 / 10);
        figures(t, /60\(0\.025\)\/\(2×6\) = ([\d.]+) Hz\/s versus 60\(0\.025\)\/\(2×3\) = ([\d.]+) Hz\/s/, 0.125, 0.25);
    });
    run('27-06 wording', () => {
        has(t, /rule of thumb/, /1 April 2026/, /3\.8-4\.3 s for nuclear/, /below 105 GW·s/, /Load shedding is not simulated/);
        gone(p.html, /2,?750/, /0\.0611/, /0\.634/, /Dyn11/, /moving toward/, /2&ndash;9 s/, /all three UFLS/, /4&ndash;6 s/);
    });
    run('27-06 step-up transformer', () => assert.strictEqual(p.specs[0].parts.find(x => x.label === 'GSU').value, 'YNd1'));
    run('27-06 low point', () => {
        const cases = [[45000, 3.5, 2805, 1800], [45000, 3.5, 2805, 0], [45000, 2.5, 2805, 0], [30000, 2, 2805, 500], [90000, 8, 100, 0], [20000, 3, 5000, 1000], [45000, 3.5, 2805, 2800], [5000, 1, 5000, 0], [60000, 4, 500, 3000]];
        for (const [mva, H, loss, resp] of cases) {
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': resp });
            const m = /^(-?[\d.]+) Hz at ([\d.]+) s$/.exec(p.out('sw-nadir')), want = swing(mva, H, loss, resp), what = `${mva} MVA, H ${H}, ${loss} MW lost, ${resp} MW fast`;
            assert(m, `low point text: ${p.out('sw-nadir')}`);
            close(Number(m[1]), want.nadir, 0.002 + 0.003 * (60 - want.nadir), `${what}: low point`);
            if (want.nadir < 59.99) close(Number(m[2]), want.at, 0.11, `${what}: time of the low point`);
            close(parseFloat(p.out('sw-rocof')), 60 * loss / mva / (2 * H), 0.0006, `${what}: initial rate`);
            const passed = UFLS.filter(s => want.nadir <= s[0]);
            if (passed.length) has(p.out('sw-note'), new RegExp(`at least ${passed[passed.length - 1][1]}% of load`));
            else has(p.out('sw-note'), /no automatic load-shed stage operates/);
            assert.strictEqual(/below first stage/.test(p.out('sw-margin')), want.nadir < 59.3, `${what}: margin wording ${p.out('sw-margin')}`);
            if (resp === 0) { const exact = closedForm(mva, H, loss); close(want.nadir, exact.nadir, 0.0005, `${what}: the two separate calculations`); close(want.at, exact.at, 0.005, `${what}: their times`); }
            checked += 4;
        }
    });
    run('27-06 more response than loss', () => {
        // A reserve stops once it has replaced what was lost, so the extra must change nothing.
        for (const [mva, H, loss, resp] of [[20000, 1, 100, 3000], [45000, 3.5, 500, 2000], [20000, 2, 1000, 1001]]) {
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': loss }); const even = p.out('sw-nadir');
            p.set({ 'sw-mva': mva, 'sw-h': H, 'sw-loss': loss, 'sw-resp': resp }); checked += 2;
            assert.strictEqual(p.out('sw-nadir'), even, `${resp} MW against ${loss} MW lost`); has(p.out('sw-note'), /no automatic load-shed stage operates/, new RegExp(`Only ${loss.toLocaleString('en-US')} MW of the fast response is used`));
            const high = Math.max(...p.els['sw-canvas'].ops.filter(o => o[0] === 'lineTo').map(o => -o[2])); assert(Number.isFinite(high));
        }
    });
    run('27-06 governor matters', () => {
        p.set({ 'sw-mva': 45000, 'sw-h': 3.5, 'sw-loss': 2805, 'sw-resp': 1800 });
        const shown = parseFloat(p.out('sw-nadir'));
        assert(shown > 59.7 && shown < 59.9, `default low point ${shown} is not near the reference 59.78 Hz`);
        UFLS.forEach(([hz, pct]) => assert(p.labels('sw-canvas').some(x => x.startsWith(hz.toFixed(1)) && x.includes(pct + '%')), `chart has no ${hz} Hz line`));
    });
}

// ---------- 27-11 ----------
const FLEET = { gas: 60559, solar: 42630, wind: 40932, storage: 22645, coal: 14058, nuclear: 5268, other: 727 };
const COUNTED = { wind: 1829 + 1641 + 4716, solar: 1839 + 1971 + 6122, storage: 9262 };
const FIRM = 65431 + 534 + (3678 - 2184) + 3431 + 412;
if (pages['11']) {
    const p = pages['11'], t = p.text;
    run('27-11 ties', () => {
        const ties = rowsOf(p.html, 'The DC ties'), total = ties.reduce((a, r) => a + n(r[2].replace(' MW', '')), 0);
        assert.deepStrictEqual(ties.map(r => r[2]), ['220 MW', '600 MW', '300 MW', '100 MW']);
        figures(t, /Total import capability is ([\d,]+) MW — about ([\d.]+)% of peak/, total, 100 * total / PEAK);
        has(t, /four DC links totalling 1,220 MW/);
        const ports = p.specs[0].parts.filter(x => x.key === 'port'), drawn = p.specs[0].texts.map(x => x.text);
        assert.strictEqual(ports.length, 4, 'ties drawn'); assert.strictEqual(drawn.slice().sort().join(), ties.map(r => r[2]).sort().join());
        assert(p.specs[0].parts.every(x => x.y < p.specs[0].height), 'a part is outside the drawing');
    });
    run('27-11 fleet', () => {
        const total = Object.values(FLEET).reduce((a, b) => a + b, 0), rows = rowsOf(p.html, '<h3>Generation mix');
        close(total, 186820, 1, 'fleet total');
        Object.values(FLEET).forEach((mw, i) => { assert.strictEqual(n(rows[i][2].replace(' MW', '')), mw, rows[i][0]); assert.strictEqual(rows[i][1], (100 * mw / total).toFixed(1) + '%', rows[i][0]); checked += 2; });
        figures(t, /all sources together come to ([\d,]+) MW/, 186820);
        figures(t, /that is (\d+)% of the wind, (\d+)% of the solar and (\d+)% of the batteries/, ...['wind', 'solar', 'storage'].map(k => 100 * COUNTED[k] / FLEET[k]));
        figures(t, /Against the 16,656 MW in place at the end of 2025 it is (\d+)%/, 100 * 9262 / 16656);
        figures(t, /about ([\d,]+) MW from wind, ([\d,]+) MW from solar and ([\d,]+) MW from batteries/, COUNTED.wind, COUNTED.solar, COUNTED.storage);
        figures(t, /grown about (\d+)-fold in under five years/, 22600 / 1307);
        has(t, /214 of 254/, /91,155 MW/, /four large interconnections/);
    });
    run('27-11 market', () => {
        has(t, /LMP = energy \+ congestion(?! \+)/, /Ancillary Service Demand Curve/, /at least 1 h/, /real-time offer cap is \$2,000/, /1:30 p\.m\./, /57 hours/);
        gone(p.html, /congestion \+ loss/, /ORDC does this/, /2,800 MW/, /2 h duration/, /around 10 a\.m\./);
    });
    run('27-11 queues', () => {
        has(t, /1,855 active requests totalling 465,774 MW/, /30 November 2026/, /4\.7% of wind/, /344 large loads totalling 180,072 MW/);
        assert(160098 + 155782 + 94431 + 50813 <= 465774, 'fuel split is larger than the queue');
        for (const mw of ['160,098', '155,782', '94,431', '50,813']) has(t, new RegExp(mw));
    });
    run('27-11 old values', () => gone(p.html, /213 of 254/, /91,?134/, /one of the three/, /Eagle Pass<\/td>/, /150 MW/, /five (DC links|ties)/, /41,?034/, /41,?035/, /21,?177/, /5,?029/, /31%/, /48000/,
        /historically treated/, /889 MW/, /8\.5 GW/, /8 TWh/, /22%\)/, /2,008/, /453,562/, /410 GW/, /does not cross state lines synchronously/, /in the relevant sense/, /unusually high/, /few hundred hours/, /highest renewable curtailment/));
    run('27-11 evening hour', () => {
        // December 2025 report, summer 2026: solar counted at the peak-load hour and at the peak net-load hour, three regions.
        const evening = 297 + 318 + 988;
        figures(t, /solar falls from ([\d,]+) MW to ([\d,]+) MW/, COUNTED.solar, evening); has(t, /hour ending 9 p\.m\./, /20\.9%/); gone(t, /at the hours when the system is at risk/);
    });
    run('27-11 calculator', () => {
        figures(t, /The firm part is fixed at ([\d,]+) MW/, FIRM);
        const own = FIRM + COUNTED.wind + COUNTED.solar + COUNTED.storage + 817 + 5352;
        figures(t, /ERCOT's own margin for that hour is ([\d.]+)%/, 100 * (own / 88639 - 1));
        const try1 = (w, s, b, peak) => {
            p.set({ 'elcc-wind': w, 'elcc-solar': s, 'elcc-batt': b, 'elcc-peak': peak });
            const counted = w * COUNTED.wind / FLEET.wind + s * COUNTED.solar / FLEET.solar + b * COUNTED.storage / FLEET.storage, have = FIRM + counted, margin = 100 * (have / peak - 1);
            close(n(p.out('elcc-count').replace(' MW', '')), counted, 1, 'counted MW');
            // Round axis values: equal steps of 1, 2 or 5 times a power of ten.
            const axis = p.labels('elcc-canvas').filter(x => /^[\d,]+$/.test(x)).map(n).sort((a, b) => a - b), gap = axis[1] - axis[0]; checked++;
            assert(axis.length >= 4 && axis[0] === 0 && axis.every((v, i) => v === i * gap) && /^[125]0*$/.test(String(gap)), `axis values ${axis}`);
            const m = /([\d,]+) MW\s+\(([+-][\d.]+)%\)/.exec(p.out('elcc-margin'));
            assert(m, `margin text ${p.out('elcc-margin')}`);
            close(n(m[1]), have, 1, 'firm plus counted'); close(Number(m[2]), margin, 0.06, 'margin');
            assert.strictEqual(/BELOW/.test(p.out('elcc-note')), margin < 0, 'shortage message'); checked += 4;
            if (margin >= 0) has(p.out('elcc-note'), /former planning target was 13\.75%/, /16 TAC 25\.508/);
            return margin;
        };
        const value = id => Number(/value="(\d+)"/.exec(new RegExp(`<input[^>]*id="${id}"[^>]*>`).exec(p.html)[0])[1]);
        const start = try1(...['elcc-wind', 'elcc-solar', 'elcc-batt', 'elcc-peak'].map(value));
        assert(start > 7 && start < 9, `default margin ${start}`);
        close(value('elcc-wind'), FLEET.wind, 50, 'wind default'); close(value('elcc-solar'), FLEET.solar, 50, 'solar default'); close(value('elcc-batt'), FLEET.storage, 50, 'storage default'); close(value('elcc-peak'), PEAK, 50, 'peak default');
        try1(0, 0, 0, 91200); try1(80000, 80000, 60000, 120000); try1(20000, 10000, 5000, 60000);
    });
}

// ---------- 27-12 ----------
if (pages['12']) {
    const p = pages['12'], t = p.text;
    run('27-12 tables', () => {
        const stages = rowsOf(p.html, 'under-frequency load shedding');
        assert.deepStrictEqual(stages.map(r => [parseFloat(r[0]), parseFloat(r[1].replace('≥', ''))]), UFLS);
        stages.forEach(r => has(r[2], /6-30 cycles/));
        has(t, /1\.5% of load after 90 s, 3\.0% after 120 s and 4\.5% after 150 s/);
        const levels = rowsOf(p.html, 'Energy Emergency Alert levels');
        assert.strictEqual(levels[0][0], 'Watch'); has(levels[3][1], /59\.5 Hz/); has(levels[1][2], /storage/);
        has(t, /2,805 MW/, /4% droop for combustion turbines in combined-cycle plants and 5% for/, /PRC-024-4/, /limit in MW/);
    });
    run('27-12 storm', () => {
        figures(t, /below 59\.4 Hz for (\d+) minutes (\d+) seconds, not 4:37/, 4, 23);
        const left = 9 * 60 - (4 * 60 + 23);
        figures(t, /9:00 - 4:23 = (\d+):(\d+)/, Math.floor(left / 60), left % 60);
        figures(t, /59\.302 Hz, only ([\d.]+) Hz above/, 59.302 - 59.3);
        figures(t, /14,702 MW in the comparable 2011 cold event — ([\d.]+) times/, 52277 / 14702);
        has(t, /At the worst moment 52,277 MW/, /\$86-129B of lost output/, /\$197-296B, is total spending/);
        close(58 + 27 + 6 + 2 + 7, 100, 1, 'failed units by fuel');
        figures(t, /shut-ins explain ([\d.]+)% .*? explains ([\d.]+)%/, 18.0 + 25.3, 21.5);
        has(t, /246/, /77 counties/, /64%/, /\$4\.3B/, /70\.5 hours/, /19 February/);
        gone(p.html, /59\.304/, /17,000/, /65,622/, /more than four times/, /59\.958/, /2,269/, /1,044/, /59\.401/, /00:42/, /At least 210/, /\$195/, /52\.2%/, /18\.1%/, /misquoted/, /1,430/);
    });
    run('27-12 what changed', () => {
        has(t, /up to \$1,000,000/, /transmission service providers/, /at least one hour/, /real-time cap is now \$2,000/, /100 MW/);
        figures(t, /125 notices of intent for \$38\.9B and 55,908 MW — about ([\d.]+) times the initial \$5B/, 38.9 / 5);
        gone(p.html, /\$5,000 to/, /T&amp;D entities/, /2-hour ancillary/, /oversubscribed/, /11×/, /Advisory/, /2,750/, /4% droop on steam/);
    });
    run('27-12 arming', () => has(t, /except while that load is needed for manual shedding/));
    run('27-12 history', () => { has(t, /worst of the four times/); gone(t, /the one time the sequence/); });
    run('27-12 alert calculator', () => {
        const why = () => p.out('ee-note');
        for (const [f, dur] of [[59.80, 14], [60.10, 0], [59.90, 5]]) {
            const p3 = { 'ee-prc': 6000, 'ee-f': f, 'ee-dur': dur, 'ee-load': 65000 }; p.set(p3); checked++;
            assert(/^No EEA level/.test(p.out('ee-level')) && !/in band/.test(why()) && /outside 59\.91 to 60\.09 Hz/.test(why()), `at ${f} Hz: ${p.out('ee-level')} / ${why()}`);
        }
        p.set({ 'ee-prc': 3000, 'ee-f': 60, 'ee-dur': 0, 'ee-load': 65000 }); has(why(), /PRC at or above 3,000 MW and frequency in band/);
        const at = (prc, f, dur = 0, load = 65000) => { p.set({ 'ee-prc': prc, 'ee-f': f, 'ee-dur': dur, 'ee-load': load }); return p.out('ee-level'); };
        has(at(2900, 59.98), /^Watch/); has(at(2400, 59.98), /^EEA1/); has(at(1900, 59.98), /^EEA2/); has(at(1400, 59.98), /^EEA3/); has(at(5000, 59.9, 15), /^EEA2/); has(at(5000, 59.9, 20), /^EEA3/); has(at(5000, 59.98), /^Normal/);
        for (const [hz, pct] of UFLS) {
            at(5000, hz);
            assert(p.out('ee-ufls').startsWith(hz.toFixed(1)), `at ${hz} Hz: ${p.out('ee-ufls')}`);
            assert.strictEqual(p.out('ee-shed'), Math.round(65000 * pct / 100).toLocaleString('en-US') + ` MW (${pct}%)`); checked += 2;
        }
        for (const [f, want] of [[59.45, /not running/], [59.4, /9 min/], [58.45, /9 min/], [58.4, /30 s/], [58.2, /30 s/]]) { at(5000, f); has(p.out('ee-gen'), want); }
        at(5000, 59.45); has(p.out('ee-ufls'), /anti-stall/);
    });
    run('27-11 demand curves and large loads', () => {
        has(pages['11'].text, /All of them except Regulation Down are cut from one curve/, /roughly 90% of the projects/);
    });
    run('27-12 storm chart', () => {
        const at = (shed, delay) => { p.set({ 'uri-shed': shed, 'uri-delay': delay }); return ['uri-below', 'uri-margin', 'uri-nadir', 'uri-outcome'].map(p.out); };
        assert.deepStrictEqual(at(8500, 0).slice(0, 3), ['4 min 23 s', '4 min 37 s', '59.302 Hz']);
        has(p.out('uri-outcome'), /arrested by manual shed/);
        for (const d of [0.5, 2, 4.5]) { const s = 263 + d * 60; assert.strictEqual(at(8500, d)[0], `${Math.floor(s / 60)} min ${s % 60} s`, `delay ${d}`); has(p.out('uri-outcome'), /arrested/); }
        for (const d of [5, 9]) { at(8500, d); has(p.out('uri-margin'), /EXCEEDED/); has(p.out('uri-outcome'), /LIMIT PASSED/); }
        for (const shed of [0, 2500, 4500]) { at(shed, 0); has(p.out('uri-outcome'), /UFLS/); }
        at(8500, 0);
        UFLS.forEach(([hz]) => assert(p.labels('uri-canvas').some(x => x.startsWith(hz.toFixed(1) + ' Hz')), `chart has no ${hz} Hz line`));
        has(p.labels('uri-canvas').join('|'), /59\.302/, /10,500 MW/);
        // No upright line may be drawn after the first label, or it runs through the words.
        const ops = p.els['uri-canvas'].ops, words = ops.findIndex(o => o[0] === 'fillText'); checked++;
        assert(words > 0, 'the chart has no labels');
        ops.forEach((o, i) => assert(!(i > words && o[0] === 'lineTo' && ops[i - 1][0] === 'moveTo' && ops[i - 1][1] === o[1] && Math.abs(o[2] - ops[i - 1][2]) > 100), `an upright line at x ${o[1]} crosses the labels`));
        for (const id of ['uri-below', 'uri-margin']) for (let d = 0; d <= 9; d += 0.5) { at(9000, d); gone(p.out(id), / 60 s/); }
    });
}

// ---------- 27-13 ----------
const MILES = { '765': 2125, '500': 113, '345': 6082, '230': 141, '161': 364, '138': 17355, '115': 41, '69': 10515, '46': 1670 };
if (pages['13']) {
    const p = pages['13'], t = p.text;
    const load = mi => { const c = [[50, 3], [100, 2], [150, 1.6], [200, 1.3], [250, 1.15], [300, 1], [400, 0.85]]; if (mi <= 50) return 3; const i = c.findIndex(x => mi <= x[0]); return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (mi - c[i - 1][0]) / (c[i][0] - c[i - 1][0]); };
    const SIL = { 345: 345 ** 2 / 297, 765: 765 ** 2 / 255 }, PHASE = 0.00202;
    run('27-13 mileage', () => {
        const rows = rowsOf(p.html, 'Transmission by voltage class'), total = Object.values(MILES).reduce((a, b) => a + b, 0);
        assert.strictEqual(total, 38406, 'source mileage');
        assert.deepStrictEqual(rows.map(r => n(r[1])).sort(), Object.values(MILES).sort());
        figures(t, /nearly three quarters of the mileage \((\d+)%\) is 138 kV and 69 kV/, 100 * (MILES['138'] + MILES['69']) / total);
        has(t, /38,406 circuit-miles/, /253,044 circuit-miles/, /2,559 miles/);
        figures(t, /\(765\/345\)\s?² = ([\d.]+)/, (765 / 345) ** 2);
    });
    run('27-13 companies', () => {
        const rows = rowsOf(p.html, 'Seven operating companies, three RTOs'), by = (name, i) => n(/[\d,]+/.exec(rows.find(r => r[0].startsWith(name))[i])[0]);
        for (const [name, people, mw] of [['AEP Ohio', 1550000], ['Appalachian', 1062000, 7843], ['Indiana', 621000, 4850], ['Kentucky', 161000, 1075], ['Public Service', 591000, 6089], ['SWEPCO', 561000, 5812], ['AEP Texas', 1149000]]) {
            assert.strictEqual(by(name, 2), people, name); if (mw) assert.strictEqual(by(name, 3), mw, name); checked += 2;
        }
        close(rows.reduce((a, r) => a + n(r[2]), 0) / 1e6, 5.6, 0.1, 'customers in all');
        figures(t, /PJM ([\d,]+) \(25% .*?SPP ([\d,]+) \(11%\), ERCOT ([\d,]+) \(19%\)/, 21980, 8304, 10718);
        assert(21980 + 8304 + 10718 > 38406); has(t, /include joint-venture lines/);
        figures(t, /\$16\.9B, (\d+)% of it transmission/, 100 * 9.7 / 16.9); has(t, /\$13\.6B rate base/, /9\.76%/);
        has(t, /at auction/, /2007 law/, /12% of PJM's peak load/, /more than 50%/);
    });
    run('27-13 765 kV', () => {
        has(t, /six single 345 kV circuits/, /three double-circuit lines/, /September 2026/, /fall 2030/, /April 2025/);
        figures(t, /([\d,]+) MW against ([\d,]+) MW is ([\d.]+)/, SIL[765], SIL[345], SIL[765] / SIL[345]);
        assert.strictEqual(Math.ceil(SIL[765] / SIL[345]), 6, 'circuits replaced');
        // Published surge impedance at 765 kV runs from 265 down to 245 ohm.
        const per = [265, 245].map(z => 765 ** 2 / z * PHASE);
        figures(t, /charging is around ([\d.]+)-([\d.]+) MVAr per mile/, ...per);
        figures(t, /roughly ([\d.]+)-([\d.]+) MVAr\/mile at 765 kV versus ([\d.]+) at 138 kV/, ...per, 138 ** 2 / 380 * PHASE);
        const span = /A 200-mile 765 kV line generates (\d+)-(\d+) MVAr/.exec(t);
        [1, 2].forEach(i => close(Number(span[i]), per[i - 1] * 200, 15, '200-mile line'));
        // The phase constant twice more: at the speed of light (186,282 mi/s), and from the
        // susceptance of a twin-Drake line with 28 ft phase spacing and an 18 in bundle.
        close(2 * Math.PI * 60 / 186282, PHASE, 0.00001, 'phase constant at the speed of light');
        const gmd = 28 * Math.cbrt(2), r = Math.sqrt((1.108 / 2) * 18) / 12, b = 14.66e-6 / Math.log10(gmd / r);
        close(345 ** 2 * b / SIL[345], PHASE, 0.00004, 'phase constant of a real line');
        const loss = (345 / 765) ** 2;
        figures(t, /\(345\/765\)\s?² ≈ ([\d.]+)/, loss);
    });
    run('27-13 old values', () => gone(p.html, /38,305/, /225,984/, /two thirds/, /three to four 345/, /quarter of the circuits/, /beats four/, /mine-mouth/, /now studying/, /under PPA/, /did not\s+restructure/, /7,497/, /3,662/, /4,488/,
        /5,009/, /21,818/, /8,342/, /10,553/, /10\.7B/, /9\.3B/, /54% of it/, /55% of its/, /14% of PJM/, /1,000 MVAr/, /around 5 MVAr/, /Factbook \(EEI Financial Conference, November\s+2024/));
    run('27-13 calculators', () => {
        for (const [mw, mi] of [[2000, 300], [2200, 300], [5000, 400], [100, 10], [3000, 150], [5000, 60]]) {
            for (const v of [345, 765]) {
                p.set({ 'ae-v': v, 'ae-mw': mw, 'ae-mi': mi });
                const cap = SIL[v] * load(mi), count = Math.ceil(mw / cap);
                close(n(p.out('ae-sil').replace(' MW', '')), SIL[v], 1, 'SIL'); close(n(p.out('ae-cap').replace(' MW', '')), cap, 1, 'loadability');
                assert.strictEqual(parseInt(p.out('ae-n'), 10), count, 'circuits'); close(n(p.out('ae-charge').replace(' MVAr', '')), SIL[v] * PHASE * mi * count, 1, 'charging'); checked += 4;
            }
            const c345 = Math.ceil(mw / (SIL[345] * load(mi))), c765 = Math.ceil(mw / (SIL[765] * load(mi))), lines = Math.ceil(c345 / 2), saved = 100 * (1 - c765 * 200 / (lines * 150));
            assert.strictEqual(parseInt(p.out('corr-765'), 10), c765); assert.strictEqual(parseInt(p.out('corr-345'), 10), c345);
            has(p.out('corr-345'), new RegExp(`on ${lines} double-circuit line`));
            // The same wire in every bundle: six per phase at 765 kV, two at 345 kV. Loss goes as I squared over the number of wires.
            const share = (345 / 765) ** 2 * (c345 * 2) / (c765 * 6);
            figures(p.out('corr-loss'), /^([\d.]+)× +\((\d+)% lower\)/, share, 100 * (1 - share));
            const own = SIL[765] * PHASE * mi; checked++;
            assert.strictEqual(/shunt reactors are normally needed/.test(p.out('ae-note')), own > 300, `reactor message at 765 kV over ${mi} miles`);
            assert.strictEqual(p.out('corr-row'), saved > 0 ? saved.toFixed(0) + '% less' : 'none', `right of way for ${mw} MW over ${mi} miles`);
            figures(p.out('corr-note'), /Right-of-way ([\d,]+) ft versus ([\d,]+) ft/, c765 * 200, lines * 150);
            const xs = p.els['corr-canvas'].ops.filter(o => o[0] === 'lineTo' || o[0] === 'moveTo').map(o => o[1]);
            assert(Math.min(...xs) >= 0 && Math.max(...xs) <= p.els['corr-canvas'].width, `towers run off the drawing at ${mw} MW over ${mi} miles`);
        }
    });
    run('27-13 charging and loss wording', () => {
        p.set({ 'ae-v': 138, 'ae-mw': 500, 'ae-mi': 400 });
        gone(p.out('ae-note'), /normally needed/, /capacitor/); has(p.out('ae-note'), /4\d MVAr/);
        gone(p.html, /mandatory/, /five-fold/, /shunt capacitors and reactors/); has(t, /same resistance/, /Howard–Solstice|Howard-Solstice/);
        close((345 / 765) ** 2 * 10 / 6, 0.339, 0.001, 'loss of the lines drawn at 2,000 MW over 300 miles');
    });
    run('27-13 tower heights', () => {
        p.set({ 'ae-v': 345, 'ae-mw': 2000, 'ae-mi': 300 });
        const c = p.els['corr-canvas'], pts = c.ops.filter(o => o[0] === 'arc' || o[0] === 'lineTo' || o[0] === 'moveTo').filter(o => Math.abs(o[1] - c.width / 2) > 2);
        const ground = c.height - 84, tall = side => ground - Math.min(...pts.filter(o => side(o[1])).map(o => o[2]));
        close(tall(x => x < c.width / 2) / tall(x => x > c.width / 2), 150 / 175, 0.03, 'drawn height of 765 kV against 345 kV');
        has(c.ops.filter(o => o[0] === 'fillText').map(o => o[1]).join('|'), /150 ft/, /175 ft/);
    });
}

if (wrong.length) {
    console.error(`FAIL: ${wrong.length} problem(s) in Module 27 lessons 06, 11, 12 and 13`);
    wrong.forEach(w => console.error('  - ' + w));
    process.exit(1);
}
console.log(`PASS: ${checked} figures and statements in Module 27 lessons 06, 11, 12 and 13 match their sources and separate calculations`);

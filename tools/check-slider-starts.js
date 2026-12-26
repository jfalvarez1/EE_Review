#!/usr/bin/env node
/**
 * check-slider-starts - a slider that opens on another value than the page says.
 *
 * Why this exists
 * ---------------
 * Lesson 5-4 calculates a stage with a load of 4.71 kΩ and then shows the same
 * stage in a calculator. Its slider had value="3.673" with min="2" step="0.05".
 * A browser moves such a value to the nearest step, here 3.65, and the
 * calculator opened with 4.47 kΩ. Nine more sliders did the same. The scripts
 * and the tests read the attribute, so nothing noticed.
 *
 * What it flags
 * -------------
 * A slider in a lesson without a starting value, with one outside its limits, or
 * with one that lies between two steps. It reads the tags as they are written.
 * It does not see a slider that a script puts together or changes later.
 *
 * It also compares the number that stands in a result box in the file with the one
 * that the script writes there at the start. In 5-15 a box said 443.2 kHz until the
 * page had calculated 657.5 kHz. Three percent off is allowed, for rounded numbers.
 *
 * Run: node tools/check-slider-starts.js
 */
const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry.js');

const LESSONS = path.join(path.dirname(__dirname), 'lessons');

function fault(tag) {
    const at = name => (tag.match(new RegExp('\\s' + name + '="([^"]*)"')) || [])[1];
    const value = at('value'), low = Number(at('min') ?? 0), high = Number(at('max') ?? 100), any = at('step') === 'any', step = any ? 0 : Number(at('step') ?? 1);
    if (value === undefined || value.trim() === '') return 'has no starting value';
    if (![Number(value), low, high, step].every(Number.isFinite) || (!any && step <= 0)) return 'has a limit, a step or a value that is not a number';
    if (Number(value) < low || Number(value) > high) return `starts at ${value}, outside ${low} to ${high}`;
    const steps = any ? 0 : (Number(value) - low) / step;
    if (Math.abs(steps - Math.round(steps)) < 1e-6) return '';
    return `starts at ${value}, but steps of ${step} from ${low} lead to ${Number((low + Math.round(steps) * step).toPrecision(8))}`;
}
const sliders = text => [...text.matchAll(/<input\b[^>]*\stype="range"[^>]*>/g)].map(m => m[0]);

// Prove that it sees each fault, and accepts what a browser leaves alone.
for (const [tag, wrong] of [
    ['<input type="range" min="2" max="4.7" step="0.05" value="3.673">', /lead to 3\.65/], ['<input type="range" min="10" max="100" step="5" value="47">', /lead to 45/],
    ['<input type="range" min="0" max="10" value="12">', /outside 0 to 10/], ['<input type="range" min="0" max="10">', /no starting value/], ['<input type="range" min="0" max="x" value="1">', /not a number/],
    ['<input type="range" min="0.1" max="1" step="0.1" value="0.7">', null], ['<input type="range" min="1" max="800" step="1" value="100">', null], ['<input type="range" min="0" max="5" step="any" value="3.673">', null], ['<input type="range" value="50">', null]
]) wrong ? assert.match(fault(sliders(tag)[0]), wrong) : assert.equal(fault(sliders(tag)[0]), '', tag);

// The first number of a text in the base unit, so that 0.25 pF and 253 fF are nearly the same.
const SCALE = { f: 1e-15, p: 1e-12, n: 1e-9, µ: 1e-6, u: 1e-6, m: 1e-3, k: 1e3, M: 1e6, G: 1e9 };
const plain = t => String(t).replace(/<[^>]+>/g, '').replace(/&nbsp;|\u00a0|\u202f|\u2060/g, ' ').replace(/&minus;|−/g, '-').replace(/&micro;|μ/g, 'µ').replace(/&Omega;/g, 'Ω').replace(/\s+/g, ' ').trim();
function first(text) {
    const m = /^[≈~±]?\s*(-?[\d,]*\.?\d+)\s*([fpnµumkMG]?)(Hz|V(?:pp)?|A|Ω|s|W|F|H|S)?(?![A-Za-z])/.exec(plain(text));
    return m ? parseFloat(m[1].replace(/,/g, '')) * (m[3] ? SCALE[m[2]] || 1 : 1) : NaN;
}
const stale = (was, now) => { const [a, b] = [first(was), first(now)]; return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > 0.03 * Math.max(Math.abs(a), Math.abs(b)); };
assert(stale('443.2&nbsp;kHz', '657.5 kHz') && stale('2.53 pF', '253.3 fF') && stale('0 mV', '40 mV'), 'an old value in a box');
assert(!stale('2.6&nbsp;MHz', '2.567 MHz') && !stale('0.253 pF', '253.3 fF') && !stale('high', '3 V') && !stale('1,000 Ω', '1 kΩ'), 'the same value in other words');

let seen = 0, pages = 0, results = 0;
const faults = [];
for (const folder of fs.readdirSync(LESSONS).filter(name => /^module-\d+$/.test(name)).sort()) {
    for (const file of fs.readdirSync(path.join(LESSONS, folder)).filter(name => name.endsWith('.html')).sort()) {
        const html = fs.readFileSync(path.join(LESSONS, folder, file), 'utf8'), found = sliders(html);
        pages++; seen += found.length;
        for (const tag of found) { const what = fault(tag); if (what) faults.push(`${folder}/${file}: ${(tag.match(/\sid="([^"]*)"/) || [, 'a slider without an id'])[1]} ${what}`); }
        const boxes = [...html.matchAll(/<(div|span|strong|td|output)\b[^>]*\sid="([^"]+)"[^>]*>([^<]*\d[^<]*)<\/\1>/g)];
        if (!boxes.length) continue;
        const page = render(`lessons/${folder}/${file}`);
        for (const [, , id, was] of boxes) {
            const box = page.document.getElementById(id), now = box && (box.textContent || box.innerHTML || '');
            if (!now) continue;
            results++;
            if (stale(was, now)) faults.push(`${folder}/${file}: ${id} says ${plain(was)} until the page has calculated ${plain(now)}`);
        }
    }
}
assert(pages > 500 && seen > 1500 && results > 1000, `read only ${seen} sliders and ${results} boxes in ${pages} lessons`);
if (faults.length) { console.log(`check-slider-starts: ${faults.length} slider(s) or boxes start with another value than the page says.\n\n    ${faults.join('\n    ')}\n`); process.exit(1); }
console.log(`PASS - all ${seen} sliders in ${pages} lessons open on the value that their page gives them, and ${results} result boxes show the right number from the start.`);

#!/usr/bin/env node
/**
 * check-toy-steps - the steps below a building table have to work in the window of Circuit Toy.
 *
 * On 2026-12-28, nine new tables had right numbers from a simulator without a window. Four steps could not be done as written:
 *   1. The Bode window needs a voltage source. With a current source alone it says "Add a sine source".
 *   2. The FFT button stays hidden until the tab Analysis is open.
 *   3. A part with a sine wave cannot be set to a steady voltage. The reader needs a DC Voltage in its place.
 *   4. The field for the wiper of a potentiometer goes from 0 to 1 and refuses percent.
 * The check reads words. It cannot tell whether a number is right, test-toy-audio and check-sim-values do that.
 */
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.join(__dirname, '..', 'lessons'), count = { tables: 0, sine: 0, pots: 0, fft: 0, dc: 0 };
const plain = html => html.replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ').replace(/\s+/g, ' ').trim();

function faults(raw, seen = {}) {
    const html = raw.replace(/\r\n/g, '\n'), text = plain(html), bad = [], add = k => { seen[k] = (seen[k] || 0) + 1; };
    const tables = [...html.matchAll(/<table[\s\S]*?<\/table>/g)].filter(t => />\s*Connect/.test(t[0]));
    for (const t of tables) {
        add('tables');
        const rows = [...t[0].matchAll(/<tr[\s\S]*?<\/tr>/g)].map(r => [...r[0].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => plain(c[1]))).filter(r => r.length >= 3), kinds = rows.map(r => r[1]).join('|');
        // The steps of a table end where the next table begins.
        const rest = html.slice(t.index + t[0].length), steps = plain(rest.slice(0, Math.min(3500, (rest.search(/<table|<h[23]/) + 1 || rest.length + 1) - 1)));
        if (/current source/i.test(kinds) && !/voltage|pulse|square|clock|sawtooth|triangle|sine source/i.test(kinds) && /\bBode\b/.test(steps)) bad.push('Bode with a current source alone');
        const pots = rows.filter(r => /potentiometer/i.test(r[1])); pots.forEach(() => add('pots'));
        if (/\d ?%/.test(pots.map(r => r.join(' ')).join(' ')) && !/\b0 to 1\b/.test(text)) bad.push('a wiper in percent, and nothing says that its field goes from 0 to 1');
        for (const r of rows.filter(r => /sine/i.test(r[1] + ' ' + r[2]))) {
            add('sine');
            const steady = [...html.matchAll(new RegExp('\\b' + r[0].replace(/\W/g, '') + `\\s*:\\s*'[^']*\\bDC\\b[^']*'`, 'g'))]; steady.forEach(() => add('dc'));
            if (steady.length && !/\bDC (Voltage|voltage source|source)\b/.test(text)) bad.push(r[0] + ' is a sine source, and a check asks for a steady voltage without naming the DC Voltage');
        }
    }
    if (tables.length) for (const [s] of text.matchAll(/[^.]*\bFFT\b[^.]*\./g)) if (/\b(Click|Open|Press)\b/.test(s)) { add('fft'); if (!/\bAnalysis\b/.test(s)) bad.push('FFT without the tab Analysis: ' + s.trim().slice(0, 80)); }
    return bad;
}

const pages = fs.readdirSync(ROOT).flatMap(m => fs.readdirSync(path.join(ROOT, m)).filter(f => f.endsWith('.html')).map(f => m + '/' + f)), read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const wrong = pages.flatMap(f => faults(read(f), count).map(b => f + ': ' + b));
// A search that finds nothing to look at has to fail too.
assert(count.tables >= 158 && count.sine >= 53 && count.pots >= 2 && count.fft >= 2 && count.dc >= 5, 'the check no longer finds the tables: ' + JSON.stringify(count));

const swap = (from, to) => html => { assert(html.split(from).length >= 2, 'the planted mistake no longer fits: ' + from); return html.split(from).join(to); };
const PLANTS = [
    ['Bode with a current source alone', '16/lesson-09', swap('Click <strong>T-</strong> on the scope', 'Click <strong>Bode</strong> on the scope'), /current source alone/],
    ['FFT without its tab', '16/lesson-17', swap('Click <strong>Analysis</strong> on the scope, then <strong>FFT</strong>', 'Click <strong>FFT</strong> on the scope'), /FFT without/],
    ['a sine source set to a steady voltage', '16/lesson-17', swap('a DC Voltage of', 'a steady'), /VIN is a sine source/],
    ['a wiper in percent', '16/lesson-06', swap('goes from 0 to 1', 'is small'), /wiper in percent/]];
for (const [what, page, spoil, says] of PLANTS) { const f = `module-${page}.html`; assert(!faults(read(f)).length || wrong.length, f); assert(faults(spoil(read(f))).some(b => says.test(b)), 'not noticed: ' + what); }

if (wrong.length) { console.log('FAIL - steps that do not work in the window of Circuit Toy:\n  ' + wrong.join('\n  ')); process.exit(1); }
console.log(`PASS - ${count.tables} building tables, ${count.sine} sine sources, ${count.pots} potentiometers and ${count.fft} steps with FFT can be used as written. ${PLANTS.length} planted mistakes refused.`);

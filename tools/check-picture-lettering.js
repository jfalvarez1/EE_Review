#!/usr/bin/env node
'use strict';
/**
 * LETTERS IN A PICTURE FILE MUST STAY READABLE ON A PHONE
 *
 * A picture file shrinks with the column. A chart that is 1,500 units wide with
 * letters of 18 units shows them 4 pixels high on a phone. This check reads
 * every SVG file that a lesson shows or links to, finds its smallest letters and works out
 * their size in a column of 340 pixels. The browser audit measures drawings
 * that are part of the page, but it cannot look into a picture file.
 *
 * It also refuses two ways around it: a picture wider than the column in a box
 * that scrolls, and letters drawn as outlines, which this check cannot measure.
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), COLUMN = 340, SMALLEST = 9;
// Pictures without any letters, each with the place where its words are.
const WORDLESS = { 'assets/figures/pdn/via-compare.svg': 'the ten buttons around it carry the names' };

const attribute = (tag, name) => (tag.match(new RegExp('\\s' + name + '="([^"]*)"')) || [])[1];
/** Size of the smallest letters in the units of the drawing, and its width. */
function lettering(svg) {
    const box = (attribute(svg.match(/<svg[^>]*>/)[0], 'viewBox') || '').split(/[\s,]+/).map(Number);
    const sizes = [...svg.matchAll(/font-size(?:="|:\s*)([\d.]+)|font(?:="|:\s*)[^;"}]*?([\d.]+)px/g)].map(m => Number(m[1] || m[2]));
    return { width: box[2], words: /<text\b/.test(svg), least: sizes.length ? Math.min(...sizes) : null };
}
function judge(name, svg) {
    const { width, words, least } = lettering(svg);
    if (!(width > 0)) return 'has no viewBox, so its width is unknown';
    if (!words) return WORDLESS[name] ? null : 'has no <text>. If its letters are outlines, draw them as text. If it has none, name it in WORDLESS';
    if (least === null) return 'has text without a font size';
    const shown = least * COLUMN / width;
    return shown < SMALLEST ? `shows letters of ${shown.toFixed(1)} px on a phone. Draw it narrower or with larger letters` : null;
}

// The check itself: what it must refuse and what it must accept.
const sample = (width, size) => `<svg viewBox="0 0 ${width} 100"><text font-size="${size}">1 V</text></svg>`;
const trial = [[sample(1500, 18), true], [sample(360, 13), false], [sample(520, 14), false], [sample(520, 13), true], ['<svg viewBox="0 0 360 100"><path d="M0 0"/></svg>', true],
    ['<svg viewBox="0 0 360 9"><style>text{font:600 13px sans-serif}.s{font-size:6px}</style><text>x</text></svg>', true], ['<svg viewBox="0 0 360 9"><style>text{font:600 13px sans-serif}</style><text>x</text></svg>', false]];
const deaf = trial.filter(([svg, bad]) => Boolean(judge('trial', svg)) !== bad);
if (deaf.length) { console.log('FAIL - the check is wrong about ' + deaf.map(x => x[0]).join(' | ')); process.exit(1); }

const problems = [], seen = new Map();
for (const module of fs.readdirSync(path.join(root, 'lessons'))) for (const lesson of fs.readdirSync(path.join(root, 'lessons', module))) {
    if (!lesson.endsWith('.html')) continue;
    const where = module.slice(7) + '-' + lesson.slice(7, -5), html = fs.readFileSync(path.join(root, 'lessons', module, lesson), 'utf8');
    for (const [tag] of html.matchAll(/<img\b[^>]*>/g)) {
        const src = (attribute(tag, 'src') || '').split('?')[0], wide = Number(((attribute(tag, 'style') || '').match(/min-width:\s*(\d+)px/) || [])[1]);
        if (wide > COLUMN) problems.push(where + ': ' + src + ' is at least ' + wide + ' px wide, so a phone shows a part of it');
        if (src.endsWith('.svg')) seen.set(src, [...seen.get(src) || [], where]);
    }
    for (const [, src] of html.matchAll(/<a\b[^>]*\shref="(assets\/[^"?#]+\.svg)/g)) seen.set(src, [...seen.get(src) || [], where]);
}
for (const [src, where] of seen) {
    const file = path.join(root, src);
    const wrong = fs.existsSync(file) ? judge(src, fs.readFileSync(file, 'utf8')) : 'does not exist';
    if (wrong) problems.push([...new Set(where)].join(', ') + ': ' + src + ' ' + wrong);
}
for (const name of Object.keys(WORDLESS)) if (!seen.has(name)) problems.push(name + ' is in WORDLESS, but no lesson shows it');
if (seen.size < 30) problems.push('only ' + seen.size + ' picture files found');
problems.forEach(p => console.log('  ' + p));
console.log(problems.length ? `FAIL - ${problems.length} pictures cannot be read on a phone.` : `PASS - ${seen.size} picture files in the lessons have letters of at least ${SMALLEST} px on a phone.`);
process.exitCode = problems.length ? 1 : 0;

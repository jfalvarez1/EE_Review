#!/usr/bin/env node
/**
 * check-quotes - words credited to a book that the book does not contain.
 *
 * Why this exists
 * ---------------
 * Eight boxes in modules 3 and 5 put sentences in quotation marks under the
 * name of a textbook. The five credited to The Art of Electronics are not in
 * its third edition; the other three (two x-Chapters, one Razavi) had no
 * section and could not be checked. Others used an author's name as a label
 * ("Wisdom", "Insight", "Method") on advice the author may never have given,
 * so a reader could neither look it up nor tell which parts were the course's
 * own.
 *
 * check-citations asks whether a standard has any source. This asks whether a
 * named book can actually be looked up:
 *
 *   quote    no quotation is credited to a textbook author. Say it in the
 *            course's own words and point to the section.
 *   label    an author's name is not a heading for the course's own advice.
 *   locator  a mention of one of these books carries a section or chapter.
 *   link     no link to altium.com. Its website terms (section 6, read in
 *            December 2026) ask for prior consent. Name the page instead.
 *
 *   node tools/check-quotes.js      exit 1 and list every problem
 */

'use strict';

const assert = require('assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.dirname(__dirname);

const NAME = '(?:Art of Electronics|Horowitz|Razavi|Agarwal|Bogatin|Sedra|X Chapters|x-Chapters)';
const TAGS = '(?:\\s|:|</?[a-z][^>]*>)*';
const MARK = '(?:"|\\u201c|&ldquo;|&quot;)';

/** A quotation that opens straight after a label naming the author. */
const QUOTE = new RegExp(NAME + '[^"<>]{0,60}</(?:strong|h[2-6]|b)>' + TAGS + MARK + '[A-Z]', 'g');

/** An author's name as a heading, or as a bold label. "<strong>Name</strong>, <em>Title" is a citation. */
const LABEL = new RegExp('<(h[2-6]|strong)\\b[^>]*>[^<]*' + NAME + '[^<]*</\\1>(?!,)', 'g');

/** A book named with no way to find the passage. */
const BOOK = /Art of Electronics|Design of Analog CMOS Integrated Circuits/g;
const LOCATOR = /\u00a7|&sect;|\bchapter\s+\d/i;

const LINK = /(?:href="|\]\()https?:\/\/(?:[\w-]+\.)*altium\.com[^")]*/g;

function problems(text) {
    const out = [];
    const add = (rule, m) => out.push({ rule, at: m.index, text: m[0].replace(/\s+/g, ' ').slice(0, 110) });
    for (const m of text.matchAll(QUOTE)) add('quote', m);
    for (const m of text.matchAll(LABEL)) add('label', m);
    for (const m of text.matchAll(BOOK)) {
        // The locator has to follow within the same list item or paragraph.
        const rest = text.slice(m.index, m.index + 600).split(/<\/(?:li|p|div|h[2-6])>/)[0];
        if (!LOCATOR.test(rest)) add('locator', m);
    }
    for (const m of text.matchAll(LINK)) add('link', m);
    return out;
}

// The rules have to catch what they were written for, and leave citations alone.
const rules = s => problems(s).map(p => p.rule).join(' ');
assert.equal(rules('<strong>Art of Electronics:</strong> "Below 10 uA the part misbehaves."'), 'quote label locator');
assert.equal(rules('<h4>Razavi Warning</h4>\n<p>"Always check."</p>'), 'quote label');
assert.equal(rules('<h4>Derivation (Agarwal Approach)</h4>'), 'label');
assert.equal(rules('<a href="https://resources.altium.com/p/x">x</a>'), 'link');
assert.equal(rules('[x](https://www.altium.com/y)'), 'link');
assert.equal(rules('<li><strong>Paul Horowitz and Winfield Hill</strong>, <em>The Art of Electronics</em>, 3rd ed.</li>'), 'locator');
assert.equal(rules('<li><strong>Paul Horowitz and Winfield Hill</strong>, <em>The Art of Electronics</em>, 3rd ed., \u00a74.6.2.</li>'), '');
assert.equal(rules('<li><strong>Behzad Razavi</strong>, <em>Design of Analog CMOS Integrated Circuits</em>, 2nd ed., Chapter 10.</li>'), '');

function walk(dir, ext, out = []) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, ext, out);
        else if (ext.test(e.name)) out.push(p);
    }
    return out;
}

const lessons = walk(path.join(ROOT, 'lessons'), /\.html$/);
assert.ok(lessons.length > 400, 'found only ' + lessons.length + ' lessons');
const others = walk(path.join(ROOT, 'docs'), /\.(?:md|html)$/)
    .concat(['index.html', 'components.html'].map(f => path.join(ROOT, f)));

const found = [];
const note = (file, text, list) => list.forEach(p => found.push(
    path.relative(ROOT, file).replace(/\\/g, '/') + ':' + text.slice(0, p.at).split('\n').length +
    '  ' + p.rule.padEnd(8) + p.text));

lessons.concat(others).forEach(f => {
    const text = fs.readFileSync(f, 'utf8');
    note(f, text, problems(text));
});

// In the assets only strings reach the reader; comments may say what they like.
for (const name of ['curriculum.js', 'learning-path.js', 'exercises.js', 'schematic-svg.js', 'component-models.js']) {
    const f = path.join(ROOT, 'assets', name);
    const text = fs.readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, c => c.replace(/[^\n]/g, ' '))
        .replace(/(^|\s)\/\/[^\n]*/g, (c, s) => s + ' '.repeat(c.length - s.length));
    const named = [...text.matchAll(/Art of Electronics|Razavi|Agarwal|Horowitz/g)]
        .map(m => ({ rule: 'label', at: m.index, text: text.slice(Math.max(0, m.index - 50), m.index + 40).replace(/\s+/g, ' ') }));
    note(f, text, named.concat([...text.matchAll(LINK)].map(m => ({ rule: 'link', at: m.index, text: m[0] }))));
}

if (found.length) {
    console.log('FAIL - ' + found.length + ' book credits a reader cannot check:');
    found.forEach(x => console.log('  ' + x));
    process.exit(1);
}
console.log('PASS - no borrowed quotes, and every book named in ' + lessons.length + ' lessons has a section.');

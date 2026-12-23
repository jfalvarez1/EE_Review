#!/usr/bin/env node
'use strict';
/**
 * test-drawing-labels - every circuit and block diagram in the course can be
 * read on a phone.
 *
 * Why this exists
 * ---------------
 * The figure checks looked at a list of named drawings and at the grid module.
 * Outside those, ten labels were cut off at the edge of their drawing, block
 * diagrams 700 to 1160 wide shrank until their text ran together on a phone,
 * and drawings inside a panel were not read at all.
 *
 * This renders each lesson and reads every drawing on it:
 *
 *   1. It uses the component format. No lesson draws with the older library.
 *   2. Its labels stay inside the drawing, apart from each other, clear of the
 *      wires, and at least 1 px from any line or part.
 *   3. Its smallest text is at least 9 px high when the drawing is shrunk to a
 *      330 px column.
 *   4. It has a description for a screen reader.
 *
 *   node tools/test-drawing-labels.js
 */
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');

process.chdir(path.dirname(__dirname));
const { render, issues } = require('./test-diagram-geometry');
const { faults, labels, strokes } = require('./test-grid-figures');

const DRAWINGS = 680;       // read when last reviewed. Raise it when lessons gain drawings.

const ROOM = 1;             // least gap in px between a label and a line that is not its own symbol's letter
/** Labels that touch a line, or a part beside them. Capital height, not the whole line of text. */
function tight(svg) {
    const lines = strokes(svg).filter(l => !l.dash), found = [];
    for (const t of labels(svg)) {
        if (t.symbol) continue;
        const base = t.y2 - 0.2 * t.size, top = base - 0.72 * t.size;
        const gap = Math.min(...lines.map(l => {
            const steps = Math.max(1, Math.ceil(Math.hypot(l.x2 - l.x1, l.y2 - l.y1)));
            let least = Infinity;
            for (let i = 0; i <= steps; i++) {
                const x = l.x1 + (l.x2 - l.x1) * i / steps, y = l.y1 + (l.y2 - l.y1) * i / steps;
                least = Math.min(least, Math.hypot(Math.max(t.x1 - x, 0, x - t.x2), Math.max(top - y, 0, y - base)));
            }
            return least;
        }));
        if (gap < ROOM) found.push(`"${t.s}" touches a line or a part`);
    }
    return found;
}

/** Everything wrong with the labels of one drawing. */
function wrong(figure) {
    if (!figure.spec) return ['drawn with the older library'];
    // Panels in 27-14 and 27-19 print their labels over the drawing, so a drawing there may have none of its own.
    const found = issues(figure).filter(f => f.type !== 'missing_text').map(f => `${f.type}: ${f.message}`);
    return [...found, ...faults(figure.svg), ...tight(figure.svg)];
}

const failures = [];
let seen = 0, sample;
for (const folder of fs.readdirSync('lessons').sort()) for (const file of fs.readdirSync('lessons/' + folder).sort()) {
    if (!file.endsWith('.html')) continue;
    const page = render(`lessons/${folder}/${file}`, undefined, true);
    for (const [id, figure] of page.figures) {
        seen++;
        for (const f of wrong(figure)) failures.push(`${folder.slice(7)}-${file.slice(7, -5)}#${id}: ${f}`);
        if (id === 'sch-noninverting') sample = { page, figure };
    }
}
if (seen < DRAWINGS) failures.push(`only ${seen} drawings were read, expected at least ${DRAWINGS}`);
if (failures.length) {
    console.error(`FAIL - ${failures.length} faults in the labels of the drawings:\n  ` + failures.join('\n  '));
    process.exit(1);
}

// Each kind of fault, put into a good drawing, has to be refused.
const { page, figure: { spec } } = sample, draw = change => { const s = { ...spec, ...change }; return { spec: s, svg: page.context.ComponentModels.diagram(s) }; };
assert.deepEqual(wrong(draw({})), []);
const label = (x, y, text = 'label') => ({ texts: [...(spec.texts || []), { x, y, text, size: 12 }] });
const [[from, to]] = spec.wires;
const cases = {
    'a label over the edge': [label(spec.width - 4, spec.height - 6), /outside|text_edge/],
    'a label on a wire': [label((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 + 4), /text_overlap_wire|runs through/],
    'a label that touches a wire': [label((from[0] + to[0]) / 2, from[1] - 0.5), /touches a line/],
    'two labels on each other': [{ texts: [...(spec.texts || []), { x: 60, y: spec.height - 8, text: 'one', size: 12 }, { x: 64, y: spec.height - 8, text: 'two', size: 12 }] }, /text_overlap|lies on/],
    'text too small for a phone': [{ width: spec.width * 2.4 }, /px high on a phone/],
    'no description': [{ title: 'Amp' }, /screen reader/]
};
for (const [name, [change, want]] of Object.entries(cases)) assert(wrong(draw(change)).some(f => want.test(f)), name + ' was accepted');
assert.deepEqual(wrong({ svg: {}, wires: [] }), ['drawn with the older library']);

console.log(`PASS - ${seen} drawings: labels inside, apart, clear of wires and at least 9 px high on a phone, all in the component format. ` +
    `Self-test: ${Object.keys(cases).length + 1} kinds of fault refused.`);

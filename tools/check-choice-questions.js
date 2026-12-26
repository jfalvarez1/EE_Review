#!/usr/bin/env node
/**
 * check-choice-questions - a question a reader cannot learn from, or can guess.
 *
 * A choice question in a lesson is written in HTML (see assets/checkpoints.js).
 * Nothing on the page complains when the right letter does not exist or when an
 * option has no reason under it. The reader then picks an answer and is told
 * "Not quite." with nothing to read.
 *
 * Part 1 looks at each question:
 *   - the letters run a, b, c and so on, and the right one is among them
 *   - there are at least three options, and "I do not know" counts as one
 *   - every option has a reason. "I do not know" may go without one
 *   - no reason starts with a verdict such as "Right.", because the page prints it
 *   - no two options say the same
 *
 * Part 2 looks at the whole course, because a reader who picks by habit should
 * not do well:
 *   - no letter is right in more than half of the questions
 *   - the right option is the longest one in at most 40% of them, and the
 *     shortest one in at most 40%
 *   - of the options with "because", at least a fifth are right
 *
 * Part 3: every lesson of the first two semesters in assets/learning-path.js has
 * at least one choice question.
 *
 * Part 4: the exercise box prints "Correct!" by itself, so no explanation in a
 * lesson or in assets/exercises.js may begin with it again.
 *
 * It cannot tell whether a reason is true, or whether two options are both right.
 *
 * Run: node tools/check-choice-questions.js
 */

const fs = require('fs');
const path = require('path');

const ROOT = path.dirname(__dirname);
const LESSONS = path.join(ROOT, 'lessons');
const problems = [];

const words = html => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&mdash;/g, '—').replace(/&ndash;/g, '–').replace(/\s+/g, ' ').trim();

/** All choice questions of a lesson: { answer, question, options: [{ letter, text, reason, unsure }] } */
function questionsIn(html) {
    const text = html.replace(/<!--[\s\S]*?-->/g, '');
    // Any element with this class becomes a question on the page.
    return text.split(/(?=<\w+\b[^>]*\bclass=["'](?:[^"']*\s)?checkpoint(?=[\s"']))/).slice(1).map(part => {
        const tag = part.slice(0, part.indexOf('>') + 1);
        const list = part.slice(0, part.indexOf('</ol>'));
        return {
            kind: (tag.match(/data-kind="(\w+)"/) || [])[1],
            answer: (tag.match(/data-answer="([^"]*)"/) || [])[1],
            question: words((part.match(/<p class="cp-q">([\s\S]*?)<\/p>/) || [])[1] || ''),
            options: list.split(/(?=<li\b)/).slice(1).map(item => {
                const open = item.slice(0, item.indexOf('>') + 1);
                const [option, reason] = item.slice(open.length).split(/<div class="cp-why">/);
                return {
                    letter: (open.match(/data-k="([^"]*)"/) || [])[1],
                    unsure: /data-unsure/.test(open),
                    text: words(option),
                    reason: words(reason || '') || (open.match(/data-why="([^"]*)"/) || [])[1] || ''
                };
            })
        };
    });
}

const perLesson = {};
const right = {};
let total = 0, longest = 0, shortest = 0;
const because = { right: 0, wrong: 0 };

for (const module of fs.readdirSync(LESSONS).sort()) {
    for (const file of fs.readdirSync(path.join(LESSONS, module)).sort()) {
        if (!file.endsWith('.html')) continue;
        const name = `lessons/${module}/${file}`;
        const all = questionsIn(fs.readFileSync(path.join(LESSONS, module, file), 'utf8'));

        for (const q of all.filter(q => q.kind !== 'value')) {
            const say = what => problems.push(`${name}: ${what}. "${q.question.slice(0, 70)}"`);
            const real = q.options.filter(o => !o.unsure);
            const answer = real.find(o => o.letter === q.answer);

            if (!q.question) say('a choice question without a question');
            if (!answer) say(`the right answer is "${q.answer}", and no option has this letter`);
            if (q.options.some((o, i) => o.letter !== 'abcdefgh'[i])) say('the letters of the options do not run a, b, c');
            if (q.options.length < 3) say(`only ${q.options.length} options`);
            for (const o of real) if (o.reason.length < 15) say(`option ${o.letter} has no reason`);
            for (const o of real) if (/^(?:Right|Correct|Yes|Wrong|Not quite|Exactly)\s*[.,:!–—]/.test(o.reason)) say(`the reason of option ${o.letter} starts with a verdict`);
            if (new Set(q.options.map(o => o.text.toLowerCase().replace(/[.,!?;:]+$/, ''))).size !== q.options.length) say('two options say the same');

            total++;
            perLesson[`${+module.slice(7)}-${+file.slice(7, 9)}`] = true;
            if (!answer) continue;
            right[q.answer] = (right[q.answer] || 0) + 1;
            if (real.every(o => o === answer || o.text.length < answer.text.length)) longest++;
            if (real.every(o => o === answer || o.text.length > answer.text.length)) shortest++;
            for (const o of real) if (/\bbecause\b/i.test(o.text)) because[o === answer ? 'right' : 'wrong']++;
        }
    }
}

for (const [letter, count] of Object.entries(right)) {
    if (count > total / 2) problems.push(`the course: ${letter} is right in ${count} of ${total} questions`);
}
if (longest > total * 0.4) problems.push(`the course: the right option is the longest in ${longest} of ${total} questions`);
if (shortest > total * 0.4) problems.push(`the course: the right option is the shortest in ${shortest} of ${total} questions`);
if (because.right < (because.right + because.wrong) / 5) problems.push(`the course: "because" stands in ${because.wrong} wrong options and in ${because.right} right ones`);

const window = {};
new Function('window', fs.readFileSync(path.join(ROOT, 'assets/learning-path.js'), 'utf8'))(window);
const { SEMESTERS, stagesFor } = window.LEARNING_PATH;
const asked = [[0, 15], [1, 12]].map(([n, least]) => {
    const lessons = stagesFor(SEMESTERS[n].id).flatMap(stage => stage.steps).filter(step => step.ref).map(step => step.ref.map(Number).join('-'));
    if (lessons.length < least) problems.push(`assets/learning-path.js: only ${lessons.length} lessons found for semester ${n + 1}`);
    for (const lesson of lessons) if (!perLesson[lesson]) problems.push(`lesson ${lesson} is in semester ${n + 1} and has no choice question`);
    return lessons.length;
});

if (asked.length !== 2) problems.push('the first and the second semester must both be searched');

const boxes = fs.readdirSync(LESSONS).flatMap(m => fs.readdirSync(path.join(LESSONS, m)).map(f => `lessons/${m}/${f}`)).filter(f => f.endsWith('.html')).concat('assets/exercises.js');
for (const file of boxes) {
    const twice = fs.readFileSync(path.join(ROOT, file), 'utf8').match(/explanation:\s*['"`]\s*(?:Correct|Right|Yes)\s*[!.,:]/g);
    if (twice) problems.push(`${file}: ${twice.length} explanations begin with "Correct!", which the box prints already`);
}

if (total < 95) problems.push(`only ${total} choice questions found`);
if (problems.length) {
    console.log(`FAIL - ${problems.length} problems with choice questions:\n`);
    problems.forEach(p => console.log('  ' + p));
    process.exit(1);
}
console.log(`PASS - ${total} choice questions in ${Object.keys(perLesson).length} lessons have a reason for every option. ` +
    `All ${asked[0]} lessons of the first semester and all ${asked[1]} of the second have one.`);

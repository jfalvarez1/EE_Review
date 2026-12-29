#!/usr/bin/env node
'use strict';

/**
 * Every lesson canvas must be drawn when its page opens.
 *
 * Usage: node tools/test-all-canvases.js [lesson-path ...]
 *
 * Runs the real lesson scripts with the shared libraries, in the harness of
 * validate-schematics.js. A lesson fails when
 * - a script throws, whatever the error says,
 * - a canvas has no id, so nothing could draw in it, or is hidden,
 * - a canvas gets no line or shape (a background that fills all of it is empty),
 * - a canvas gets no text (an axis or a trace needs a label). The only way out is
 *   a visible line below it that explains the traces: x-key for x-canvas,
 * - a script looks up an id that the page does not have.
 * Without a path it also compares the canvases with the list in fixtures/reviewed-canvases.json by name,
 * and it plants each of these faults and must refuse them all.
 */

const fs = require('fs');
const vm = require('vm');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');

// The simulator on 05-01 writes these fields itself, so they are not in the page source.
// The oscilloscope of 10-1 comes from assets/scope-bench.js with its screen, trace5.
const builtByScript = { 'lessons/module-05/lesson-01.html': /^calc-(ic|vce|temp)$/, 'lessons/module-10/lesson-01.html': /^trace5$/ };
// A script can also write a numbered id, such as id="simlab-${i}-schematic". The words around the number have to be in the page.
const numbered = html => [...html.matchAll(/id="([\w-]{4,})\$\{\w+\}([\w-]*)"/g)].map(([, before, after]) => new RegExp('^' + before + '\\d+' + after + '$'));

// Never delete a name from fixtures/reviewed-canvases.json alone. Move it here and name the text that took its place.
// Pictures that held nothing but text, one that is an SVG drawing now, and one that became an oscilloscope to operate. Each one names a sentence that must stay in the lesson.
const turnedIntoText = {
    'lessons/module-17/lesson-18.html#testing-methodology-canvas': 'The histogram cannot show this, because it counts the codes and forgets their order.',
    'lessons/module-17/lesson-18.html#design-checklist-canvas': 'Test the codes where many bits change at once,',
    'lessons/module-10/lesson-01.html#scope-canvas': 'This panel has the controls of a real bench oscilloscope in the same places.',
    'lessons/module-29/lesson-02.html#st-canvas': 'Each arrow starts at a signal layer and ends at the plane that carries its return current.'
};
const CANVASES = 240;

const label = /^(fill|stroke)Text\(\s*[^\s,]/;

function drawsShape(canvas) {
    return canvas.getContext('2d').operations.some(op => {
        if (op === 'stroke' || op === 'fill') return true;
        const box = /^(?:fill|stroke)Rect\(([^,]+),([^,]+),([^,]+),([^,]+)\)$/.exec(op);
        if (!box) return false;
        const [w, h] = box.slice(3).map(Number);
        return w > 0 && h > 0 && (w < canvas.width || h < canvas.height);
    });
}

function scan(file, mutate = html => html) {
    const html = mutate(fs.readFileSync(file, 'utf8'));
    const markup = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '').replace(/<!--[\s\S]*?-->/g, '').replace(/<template\b[\s\S]*?<\/template>/gi, '');
    const tags = markup.match(/<canvas\b[^>]*>/gi) || [];
    const ids = tags.map(tag => (/\bid=["']([^"']+)["']/.exec(tag) || [])[1]);
    const problems = [];
    if (ids.some(id => !id)) problems.push('a canvas has no id');
    if (tags.some(tag => /\shidden\b|display:\s*none/i.test(tag))) problems.push('a canvas is hidden');
    if (!tags.length) return { file, canvases: 0, ids: [], problems };
    const { context, document, runQueuedTasks } = createLessonContext(html);
    applyControlDefaults(html, document);
    try {
        for (const script of extractScripts(html)) new vm.Script(script, { filename: file }).runInContext(context);
        runQueuedTasks();
    } catch (err) {
        problems.push('script error: ' + err.message);
    }
    // The harness invents an element for an unknown id, so ask which ones it had to invent.
    for (const [id, el] of document._byId) {
        if (el.__virtual && !/^exercise-|-\d+$/.test(id) && !html.includes('id="' + id + '"') && !(builtByScript[file] && builtByScript[file].test(id)) && !numbered(html).some(name => name.test(id))) problems.push('no element has the id ' + id);
    }
    for (const id of ids.filter(Boolean)) {
        const canvas = document.getElementById(id);
        const keyId = id.replace(/canvas$/, 'key');
        const key = keyId !== id && markup.includes('id="' + keyId + '"') && document.getElementById(keyId);
        const explained = key && key.hidden === false && /\w/.test(key.textContent);
        if (!drawsShape(canvas)) problems.push(id + ' has no line or shape');
        else if (!explained && !canvas.getContext('2d').operations.some(op => label.test(op))) problems.push(id + ' has no text');
    }
    return { file, canvases: tags.length, ids: ids.map(id => file + '#' + id), problems };
}

function lessonsWithCanvases() {
    return fs.readdirSync('lessons', { recursive: true }).filter(f => f.endsWith('.html')).sort()
        .map(f => 'lessons/' + f.replace(/\\/g, '/')).filter(f => fs.readFileSync(f, 'utf8').includes('<canvas'));
}

// Each fault must change the page and must be refused with the right reason.
function plantedFaults() {
    const start = code => html => html.replace('<script>', () => '<script>' + code);
    const without = name => start(name.map(n => `document.getElementById('cmp-canvas').getContext('2d').${n}=()=>{};`).join(''));
    const comparator = 'lessons/module-02/lesson-04.html', bars = 'lessons/module-17/lesson-01.html', classD = 'lessons/module-16/lesson-04.html';
    const faults = [
        [comparator, html => html.replace('id="cmp-canvas"', ''), /no id/],
        [comparator, start('nothingHasThisName();'), /script error: nothingHasThisName is not defined/],
        [comparator, without(['stroke', 'fill', 'fillRect', 'strokeRect']), /cmp-canvas has no line or shape/],
        [comparator, without(['fillText', 'strokeText']), /cmp-canvas has no text/],
        [bars, start("{const c=document.getElementById('dac-canvas'),x=c.getContext('2d'),r=x.fillRect;x.fillRect=()=>r.call(x,0,0,c.width,c.height);}"), /dac-canvas has no line or shape/],
        [comparator, html => html.replace("getElementById('cmp-canvas')", "getElementById('cmp-canvsa')"), /no element has the id cmp-canvsa/],
        ['lessons/module-05/lesson-06.html', html => html.replace('id="simlab-${i}-schematic"', 'id="simlab-${i}-drawing"'), /no element has the id simlab-0-schematic/],
        [classD, html => html.replace('key.hidden = ', 'key.hidden = true || '), /pwd-canvas has no text/]
    ];
    return faults.filter(([file, mutate, reason]) => {
        const html = fs.readFileSync(file, 'utf8');
        return mutate(html) === html || scan(file).problems.length || !scan(file, mutate).problems.some(p => reason.test(p));
    }).map(([file, , reason]) => 'planted fault not refused in ' + file + ': ' + reason);
}

// The names of the canvases, and those that became text, have to add up to all that the course ever had.
function missing(found, listed) {
    const bad = [], gone = Object.keys(turnedIntoText);
    for (const name of listed) if (!found.includes(name)) bad.push(name + ' is on the list and not in its lesson');
    for (const name of found) if (!listed.includes(name)) bad.push(name + ' is in its lesson and not on the list');
    for (const name of gone) if (found.includes(name) || !fs.readFileSync(name.split('#')[0], 'utf8').replace(/<script\b[^>]*>[\s\S]*?<\/script>|<!--[\s\S]*?-->/gi, '').includes(turnedIntoText[name])) bad.push(name + ' has lost the text that took its place');
    if (new Set(listed).size + gone.length < CANVASES) bad.push('only ' + listed.length + ' canvases on the list and ' + gone.length + ' turned into text, ' + CANVASES + ' or more expected');
    return bad;
}

function main(files) {
    const all = !files.length;
    const results = (all ? lessonsWithCanvases() : files).map(file => scan(file));
    const bad = results.filter(r => r.problems.length).map(r => r.file + ': ' + r.problems.join('; '));
    const canvases = results.reduce((n, r) => n + r.canvases, 0);
    if (all) bad.push(...missing(results.flatMap(r => r.ids), require('./fixtures/reviewed-canvases.json')));
    if (all) bad.push(...plantedFaults());
    for (const line of bad) console.log('  ' + line);
    console.log((bad.length ? 'FAIL' : 'PASS') + ' - lesson canvases: ' + canvases + ' canvases in ' + results.length + ' lessons are drawn and have a text'
        + (all ? ', 8 planted faults tried' : '') + ', ' + bad.length + ' problems.');
    process.exitCode = bad.length ? 1 : 0;
}

module.exports = { scan, main };
if (require.main === module) main(process.argv.slice(2));

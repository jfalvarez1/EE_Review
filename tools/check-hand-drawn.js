#!/usr/bin/env node
'use strict';

// A freehand constructor has no authoritative pins. Reject the API at
// the source, including expressions whose coordinates cannot be evaluated.
// Named library templates and GridArt signal-flow figures remain available.
const fs = require('fs');
const path = require('path');
const assert = require('assert');
const root = path.resolve(__dirname, '..');
function violations(source) {
    const issues = [];
    // Remove comments but preserve line numbers. An API reference is allowed
    // only as a feature test or a named/static template call.
    const code = source.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/[^\n]*/gm, s=>s.replace(/[^\n]/g,' '));
    for (const m of code.matchAll(/\bSchematicSVG\b/g)) {
        const before = code.slice(0,m.index);
        const tail = code.slice(m.index + m[0].length);
        if (/\btypeof\s+(?:window\.)?$/.test(before)) continue;
        if (/^\s*(?:\.|\[)/.test(tail) && !/^\s*\.\s*(?:prototype|constructor|create)\b/.test(tail)) continue;
        issues.push(before.split('\n').length);
    }
    return issues;
}
assert(violations('const s = new SchematicSVG(host, 400, 160);').length);
assert(violations('new window.SchematicSVG(width(), height());').length);
assert(violations('const Draw = SchematicSVG; new Draw(host);').length);
assert(violations("new window['SchematicSVG'](node);").length);
assert(!violations("if (typeof SchematicSVG !== 'undefined') SchematicSVG.named(host);").length);
const dir = path.join(root, 'lessons');
const files = fs.readdirSync(dir).filter(d=>d.startsWith('module-')).flatMap(d=>
    fs.readdirSync(path.join(dir,d)).filter(f=>f.endsWith('.html')).map(f=>path.join('lessons',d,f)));
const findings = [];
for (const file of files) {
    for (const line of violations(fs.readFileSync(path.join(root,file),'utf8'))) {
        findings.push(file + ':' + line + ' use ComponentModels.diagram with named parts, or a GridArt figure');
    }
}
if (!files.length || findings.length) {
    console.error(findings.join('\n') || 'No lessons found');
    process.exitCode = 1;
} else console.log('PASS - '+files.length+' lessons, no legacy circuit constructors or aliases.');

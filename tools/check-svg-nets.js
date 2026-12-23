#!/usr/bin/env node
'use strict';

// Render the lesson's own scripts with the same harness as validate-schematics.
// Count actual ComponentModels calls, including the conditional examples that
// a scan for literal coordinates could miss. Never accept a zero-drawing run.
const fs = require('fs'), path = require('path'), vm = require('vm');
const { checkDrawings } = require('./check-diagram-nets');
const root = path.dirname(__dirname);
process.chdir(root);
const { createLessonContext, extractScripts } = require('./validate-schematics');
const model = new vm.Script(fs.readFileSync('assets/component-models.js','utf8'));
let pages=0, drawings=0;
const failures=[];
for (const folder of fs.readdirSync('lessons').filter(d=>d.startsWith('module-'))) {
    for (const file of fs.readdirSync('lessons/'+folder).filter(f=>f.endsWith('.html'))) {
        const rel='lessons/'+folder+'/'+file;
        const html=fs.readFileSync(rel,'utf8');
        const scripts=extractScripts(html);
        const count = (scripts.join('\n').replace(/^\s*\/\/.*$/gm,'').match(/\bComponentModels\s*\.\s*diagram\s*\(/g)||[]).length;
        if (!count) continue;
        pages++;
        try {
            const {context, document, runQueuedTasks} = createLessonContext(html);
            model.runInContext(context);
            // Labs are added beside the practice card, so it needs a parent here too.
            document.getElementById('exercise-container').parentElement = document.body;
            // The simulated DOM needs explicit control defaults.
            const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
            const controls = [];
            for (const m of html.matchAll(/<input\b[^>]*type="range"[^>]*>/g)) controls.push([attr(m[0], 'id'), attr(m[0], 'value'), [attr(m[0], 'min'), attr(m[0], 'max')]]);
            for (const m of html.matchAll(/(<select\b[^>]*>)([\s\S]*?)<\/select>/g)) {
                const options = [...m[2].matchAll(/<option\b[^>]*>/g)], values = options.map(o => attr(o[0], 'value')).filter(v => v !== null);
                const start = options.find(o => /\sselected\b/.test(o[0]));
                if (values.length) controls.push([attr(m[1], 'id'), start ? attr(start[0], 'value') : values[0], values]);
            }
            controls.forEach(([id, value]) => { document.getElementById(id).value = value; });
            const cm=context.ComponentModels, draw=cm.diagram;
            const seen = new Set();
            cm.diagram = spec => {
                const result=checkDrawings(rel,[spec]);
                if (result.findings.length) {
                    const {kind,msg}=result.findings[0];
                    throw Error(kind+' in '+spec.title+' '+msg);
                }
                const svg=draw(spec);
                if (!svg.includes('<svg') || /NaN|undefined|Infinity/.test(svg)) throw Error('invalid SVG for '+spec.title);
                seen.add(svg);
                return svg;
            };
            for (const script of scripts) {
                new vm.Script(script,{filename:rel}).runInContext(context,{timeout:3000});
                runQueuedTasks();
            }
            // Some switches select entirely different circuits. Exercise every
            // option and small integer ranges such as filter order.
            for (const [id, start, values] of controls) {
                const el=document.getElementById(id);
                const handlers=['input','change'].flatMap(type=>el._listeners.get(type)||[]);
                let trials=values;
                if (el.tagName === 'INPUT' && +values[1]-values[0]<=10 && values.every(x=>Number.isInteger(+x))) {
                    trials=Array.from({length:1+Number(values[1])-Number(values[0])},(_,i)=>String(+values[0]+i));
                }
                for (const x of [...trials,start]) {
                    el.value=x;
                    handlers.forEach(h=>h({type:'input',target:el}));
                    runQueuedTasks();
                }
            }
            if (seen.size<count) throw Error('rendered '+seen.size+' distinct drawings from '+count+' calls');
            drawings+=seen.size;
        } catch(e) { failures.push(rel+' '+e.message.slice(0,135)); }
    }
}
if (failures.length||!drawings) {
    console.error(failures.join('\n')||'No drawings rendered');
    process.exitCode=1;
}
console.log(pages+' lessons with circuit models, '+drawings+' distinct rendered SVGs, '+failures.length+' errors.');

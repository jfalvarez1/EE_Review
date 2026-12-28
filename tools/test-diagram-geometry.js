#!/usr/bin/env node
'use strict';

// Exercise the real SVG renderer. A figure with validate:false must still be
// checked here; a missing figure cannot silently count as a passing diagram.
const fs = require('fs');
const vm = require('vm');
const assert = require('assert');
const { applyControlDefaults, createLessonContext, extractScripts } = require('./validate-schematics');

const targets = require('./fixtures/circuit-targets.json');
const geometryTypes = new Set(['text_overlap', 'text_overlap_wire', 'text_overlap_keepout', 'text_overlap_node', 'unconnected_pin']);

function render(file, mutate = s => s, includeModels = false) {
    const html = mutate(fs.readFileSync(file, 'utf8'));
    const { context, document } = createLessonContext(html);
    const figures = new Map();
    const drawings = new Map();
    // Some lessons build their labs as they run. Keep every host they make, so
    // a drawing in one is checked like any other. A host with no id is named
    // late-1, late-2 and so on. The practice card needs a parent, because the
    // labs are added beside it.
    const made = [], late = [];
    const createElement = document.createElement.bind(document);
    document.createElement = tag => { const el = createElement(tag); made.push(el); return el; };
    document.getElementById('exercise-container').parentElement = document.body;
    const nameOf = el => {
        if (el.id) return el.id;
        if (!late.includes(el)) late.push(el);
        return 'late-' + (late.indexOf(el) + 1);
    };
    if (includeModels) {
        new vm.Script(fs.readFileSync('assets/component-models.js','utf8')).runInContext(context);
        const draw = context.ComponentModels.diagram;
        context.ComponentModels.diagram = spec => {
            const svg = draw(spec);
            drawings.set(svg,spec);
            return svg;
        };
    }
    const finish = context.AD.Schematic.Schematic.prototype.finalize;
    context.AD.Schematic.Schematic.prototype.finalize = function(opts) {
        const host = [...document._byId].find(([,el]) => el.children && el.children.includes(this.svg));
        const own = !host && made.find(el => el.children && el.children.includes(this.svg));
        if (host) figures.set(host[0], this);
        else if (own) figures.set(nameOf(own), this);
        return finish.call(this, opts);
    };
    const create = context.AD.Schematic.create;
    context.AD.Schematic.create = (host, options) => {
        const s = create(host, options);
        figures.set(host.id, s);
        return s;
    };
    applyControlDefaults(html, document);
    for (const script of extractScripts(html)) new vm.Script(script, { filename: file }).runInContext(context);
    // A live circuit lays a broad line under the wires of the finished drawing. It is still the same drawing.
    const drawn = svg => String(svg).replace(/(<svg\b[^>]*>)((?:<path\b[^>]*data-mark="way"[^>]*>)+)/,'$1');
    if (drawings.size) for (const [id,el] of document._byId) {
        const spec = drawings.get(drawn(el.innerHTML));
        if (spec) figures.set(id,{spec,svg:el.innerHTML});
    }
    for (const el of made) {
        const spec = drawings.get(drawn(el.innerHTML));
        if (spec) figures.set(nameOf(el),{spec,svg:el.innerHTML});
    }
    // A drawing inside a larger panel has no host of its own. Name it by its title.
    const hosted = new Set([...figures.values()].map(f => drawn(f.svg)));
    for (const [svg,spec] of drawings) if (!hosted.has(svg)) {
        const name = '~' + String(spec.title || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g,'-').split('-').filter(Boolean).slice(0,6).join('-');
        let n = 1;
        while (figures.has(name + (n > 1 ? '-' + n : ''))) n++;
        figures.set(name + (n > 1 ? '-' + n : ''),{spec,svg});
    }
    return { context, document, figures };
}

// ComponentModels writes SVG directly to a host, bypassing finalize().
// Use its actual labels and paths at the same targeted lesson IDs.
function modelIssues({spec, svg}) {
    const {checkDrawings} = require('./check-diagram-nets');
    const found = checkDrawings('component',[spec]).findings.map(f=>({type:f.kind,message:f.msg}));
    if (!svg.includes('<svg') || /NaN|Infinity|undefined/.test(svg))
        found.push({type:'invalid_svg',message:'Malformed rendered circuit'});
    const boxes = [];
    // The component kit emits local text (e.g. both op-amp signs) inside
    // transformed symbol groups. Compose the same affine maps as the SVG.
    const identity = [1,0,0,1,0,0];
    const compose = ([a,b,c,d,e,f],[A,B,C,D,E,F]) =>
        [a*A+c*B,b*A+d*B,a*C+c*D,b*C+d*D,a*E+c*F+e,b*E+d*F+f];
    function transform(parent,attrs) {
        const value = /\btransform="([^"]*)"/.exec(attrs)?.[1];
        if (!value) return parent;
        let t=parent;
        for (const [,name,args] of value.matchAll(/(\w+)\(([^)]*)\)/g)) {
            const p=args.trim().split(/[,\s]+/).map(Number);
            const [x,y]=p;
            if (name==='translate') t=compose(t,[1,0,0,1,x,y??0]);
            else if (name==='scale') t=compose(t,[x,0,0,y??x,0,0]);
            else if (name==='rotate' && p.length===1) {
                const rad=x*Math.PI/180, c=Math.cos(rad), s=Math.sin(rad);
                t=compose(t,[c,s,-s,c,0,0]);
            } else throw Error('Unsupported symbol transform: '+value);
        }
        return t;
    }
    const stack=[identity];
    for (const [tag,group,attrs,label] of svg.matchAll(/<g\b([^>]*)>|<\/g>|<text\b([^>]*)>([^<]*)<\/text>/g)) {
        if (tag==='</g>') { stack.pop(); continue; }
        if (group!==undefined) {
            if (!tag.endsWith('/>')) stack.push(transform(stack.at(-1),group));
            continue;
        }
        const attr = k => new RegExp('\\b'+k+'="([^"]*)"').exec(attrs)?.[1];
        const x=+attr('x'), y=+attr('y'), size=+attr('font-size'), anchor=attr('text-anchor');
        const w=size * Array.from(label).length * 0.56;
        const x0=x - (anchor==='middle' ? w/2 : anchor==='end' ? w : 0);
        const [a,b,c,d,e,f]=transform(stack.at(-1),attrs);
        const xs=[], ys=[];
        for (const u of [x0,x0+w]) for (const v of [y-0.85*size,y+0.18*size]) {
            xs.push(a*u+c*v+e);
            ys.push(b*u+d*v+f);
        }
        const left=Math.min(...xs), right=Math.max(...xs), top=Math.min(...ys), bottom=Math.max(...ys);
        if (!Number.isFinite(left+right+top+bottom) || left<0 || right>spec.width || top<0 || bottom>spec.height)
            found.push({type:'text_edge', message:label});
        for (const b of boxes) {
            if (left<b.right && b.left<right && top<b.bottom && b.top<bottom)
                found.push({type:'text_overlap', message:label+' / '+b.label});
        }
        boxes.push({label,left,right,top,bottom});
        const inside = (x,y) => x>=left && x<=right && y>=top && y<=bottom;
        for (const [x,y] of spec.dots||[]) if (inside(x,y)) found.push({type:'text_overlap_node',message:label});
        for (const wire of spec.wires) {
            for (let i=1;i<wire.length;i++) {
                const [a,b]=wire[i-1], [c,d]=wire[i];
                if (Math.max(a,c)>=left && Math.min(a,c)<=right && Math.max(b,d)>=top && Math.min(b,d)<=bottom)
                    found.push({type:'text_overlap_wire',message:label});
            }
        }
    }
    if (!boxes.length && spec.parts.some(p=>p.label)) found.push({type:'missing_text',message:'No labels rendered'});
    return found;
}

function issues(s) {
    if (s.spec && typeof s.svg === 'string') return modelIssues(s);
    const report = s.finalize({ validate: true });
    const found = [...report.errors, ...report.warnings].filter(f => geometryTypes.has(f.type));
    for (const seg of s.segmentRegistry.segments.values()) {
        if (seg.x1 !== seg.x2 && seg.y1 !== seg.y2) found.push({ type: 'diagonal_wire', message: 'Connector must be orthogonal' });
    }
    // Markers' XML attributes are case-sensitive. Invalid ref-x/marker-width
    // leave arrows misplaced or invisible even when every wire is connected.
    const visit = node => {
        if (String(node.tagName).toLowerCase() === 'marker') {
            for (const attr of ['viewBox', 'refX', 'refY', 'markerWidth', 'markerHeight']) {
                if (node.getAttribute(attr) === null) found.push({ type: 'marker', message: 'Missing SVG marker ' + attr });
            }
        }
        for (const child of node.children || []) visit(child);
    };
    visit(s.svg);
    return found;
}

function checkFigure(figures, id, file) {
    assert(figures.has(id), `${file}: missing rendered figure ${id}`);
    const errors = issues(figures.get(id));
    assert.equal(errors.length, 0, `${file} #${id}:\n${errors.map(e => e.type + ': ' + e.message).join('\n')}`);
}

function main() {
    let count = 0;
    for (const [file, ids] of Object.entries(targets)) {
        const { figures } = render(file, undefined, true);
        for (const id of ids) {
            checkFigure(figures, id, file);
            count++;
        }
    }

    const hybrid = render('lessons/module-05/lesson-03.html',undefined,true).figures.get('sch-hybrid-pi');
    assert(hybrid && hybrid.spec);
    const collide = hybrid.svg.replace('x="87" y="23"', 'x="30" y="24"');
    const crossed = hybrid.svg.replace('x="87" y="23"', 'x="51" y="57"');
    assert(modelIssues({...hybrid,svg:collide}).some(e=>e.type==='text_overlap'));
    assert(modelIssues({...hybrid,svg:crossed}).some(e=>e.type==='text_overlap_wire'));

    // Reintroduce the original codec-heading collision: this gate must detect it.
    const audioFile = 'lessons/module-25/lesson-01.html';
    const audioPage = render(audioFile, undefined, true), audio = audioPage.figures.get('audio-system-diag');
    assert.deepEqual(issues(audio), []);
    const redrawn = change => { const spec = { ...audio.spec, ...change }; return issues({ spec, svg: audioPage.context.ComponentModels.diagram(spec) }); };
    const codec = audio.spec.blocks.find(b => b.label === 'Audio codec'), title = codec.y - 15 * codec.sub.length / 2;
    assert(redrawn({ texts: [...audio.spec.texts, { x: codec.x, y: title + 6, text: 'heading', size: 12 }] }).some(e => e.type === 'text_overlap'), 'The codec-heading regression was not detected');
    assert(redrawn({ wires: [...audio.spec.wires, [[110, title], [240, title]]] }).some(e => e.type === 'text_overlap_wire'), 'A wire through a title was not detected');
    assert(redrawn({ wires: [...audio.spec.wires, [[20, 20], [40, 40]]] }).some(e => e.type === 'DIAGONAL'), 'A slanted connector was not detected');
    // The same three faults in the older library, which no lesson draws with now.
    const older = () => {
        const s = audioPage.context.AD.Schematic.create(audioPage.document.createElement('div'), { width: 300, height: 120 });
        s.nodeLabel(40, 60, 'In', { dy: -16 }); s.nodeLabel(260, 60, 'Out', { dy: -16 }); s.wire([[40, 60], [260, 60]], { arrow: 'end' });
        s.text(150, 100, 'Title', { size: 14 });
        return s;
    };
    assert.deepEqual(issues(older()), []);
    const crossedTitle = older(); crossedTitle.wire([[100, 100], [200, 100]]);
    assert(issues(crossedTitle).some(e => e.type === 'text_overlap_wire'), 'A wire through an older title was not detected');
    const slanted = older(); slanted.wire([[20, 20], [40, 40]]);
    assert(issues(slanted).some(e => e.type === 'diagonal_wire'), 'A slanted older connector was not detected');
    const valid = older();
    const marker = valid.defs.children.find(n => String(n.tagName).toLowerCase() === 'marker');
    marker.attributes.delete('refX'); marker.setAttribute('ref-x', 0);
    assert(issues(valid).some(e => e.type === 'marker'), 'Invalid marker casing was not detected');
    const missing = render(audioFile, s => s.replace("document.getElementById('audio-system-diag').innerHTML = ", 'const unused = '), true);
    assert(!missing.figures.has('audio-system-diag'), 'The missing-figure mutation did not remove its figure');
    assert.throws(() => checkFigure(missing.figures, 'audio-system-diag', audioFile), /missing rendered figure/);

    console.log(`PASS - ${count} rendered diagrams: label geometry, wire clearance, marker attributes; original-defect mutations rejected.`);
}
if (require.main === module) main();
module.exports = { render, issues, targets };

#!/usr/bin/env node
'use strict';

// Module 1, lessons 11 to 17: technical errors that were live in the pages.
// Each expected value is worked out again here from the circuit, the physics
// or the maker's datasheet, never copied from the lesson, so a page and its
// test cannot be wrong together. The drawings are read back as geometry: the
// nets come from the wires as drawn, so a wire laid under a resistor, a lead
// that stops short of its node, or a diode drawn backwards shows up here.
//
//   node tools/test-op-amp-lessons-c.js
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { render } = require('./test-diagram-geometry');

const ROOT = path.dirname(__dirname);
const file = n => path.join(ROOT, `lessons/module-01/lesson-${n}.html`);
const source = n => fs.readFileSync(file(n), 'utf8');
const strip = html => String(html).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&mdash;/g, '—').replace(/&asymp;/g, '≈').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();
const shown = (page, id) => strip(page.document.getElementById(id).innerHTML);
const close = (got, want, tol, what) =>
    assert(Math.abs(got - want) <= tol, `${what}: got ${got}, expected ${want} ± ${tol}`);
const PREFIX = { p: 1e-12, n: 1e-9, 'µ': 1e-6, u: 1e-6, m: 1e-3, '': 1, k: 1e3, M: 1e6, G: 1e9 };
/** "90.909 kHz" -> 90909. The unit must be the one asked for. */
function eng(text, unit, what) {
    const m = new RegExp(`(-?[\\d.]+)\\s*([pnµumkMG]?)${unit}`).exec(text);
    assert(m, `${what}: no value in ${unit} in "${text}"`);
    return Number(m[1]) * PREFIX[m[2]];
}
function setValue(page, id, value) {
    const el = page.document.getElementById(id);
    assert(el, `no control ${id}`);
    el.value = String(value);
}
let checks = 0;
const ok = () => { checks++; };
const failures = [];
let part = 0;
function section(fn) { part++; try { fn(); } catch (e) { failures.push(`part ${part}: ${e.message}`); } }

// ---------------------------------------------------------------------------
// Reading a hand-drawn SVG back as geometry.
function figures(src) {
    return [...src.matchAll(/<svg\b[^>]*class="circuit-diagram"[^>]*>[\s\S]*?<\/svg>/g)].map(m => m[0]);
}
const attr = (tag, name) => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(tag); return m ? m[1] : null; };
const num = (tag, name) => Number(attr(tag, name));
function shift(tag) {
    let dx = 0, dy = 0;
    for (const t of (attr(tag, 'transform') || '').matchAll(/translate\(\s*(-?[\d.]+)[\s,]+(-?[\d.]+)\s*\)/g)) { dx += +t[1]; dy += +t[2]; }
    return [dx, dy];
}
function pointsOf(list) {
    const v = list.trim().split(/[\s,]+/).map(Number), out = [];
    for (let i = 0; i + 1 < v.length; i += 2) out.push([v[i], v[i + 1]]);
    return out;
}
/** Every line, polygon, polyline, path, circle, rect and text, in the drawing's own coordinates. */
function parse(svg) {
    const g = { lines: [], polygons: [], paths: [], circles: [], rects: [], texts: [] };
    const stack = [[0, 0]];
    const re = /<g\b[^>]*>|<\/g>|<line\b[^>]*>|<polyline\b[^>]*>|<polygon\b[^>]*>|<path\b[^>]*>|<circle\b[^>]*>|<rect\b[^>]*>|<text\b([^>]*)>([\s\S]*?)<\/text>/g;
    for (const m of svg.matchAll(re)) {
        const tag = m[0], [ox, oy] = stack[stack.length - 1];
        const at = p => [p[0] + ox, p[1] + oy];
        const dashed = !!attr(tag, 'stroke-dasharray'), stroke = attr(tag, 'stroke');
        if (tag === '</g>') stack.pop();
        else if (/^<g\b/.test(tag)) { const [dx, dy] = shift(tag); stack.push([ox + dx, oy + dy]); }
        else if (/^<line\b/.test(tag)) g.lines.push({ a: at([num(tag, 'x1'), num(tag, 'y1')]), b: at([num(tag, 'x2'), num(tag, 'y2')]), stroke, dashed });
        else if (/^<polyline\b/.test(tag)) {
            const pts = pointsOf(attr(tag, 'points')).map(at);
            for (let i = 1; i < pts.length; i++) g.lines.push({ a: pts[i - 1], b: pts[i], stroke, dashed });
        } else if (/^<polygon\b/.test(tag)) g.polygons.push({ pts: pointsOf(attr(tag, 'points')).map(at), stroke });
        else if (/^<path\b/.test(tag)) {
            const tokens = (attr(tag, 'd') || '').match(/[MLQ]|-?[\d.]+/g) || [];
            const pts = [], cmds = [];
            let cmd = null, buf = [];
            for (const t of tokens) {
                if (/[MLQ]/.test(t)) { cmd = t; continue; }
                buf.push(+t);
                if (buf.length === 2) { pts.push(at(buf)); cmds.push(cmd); buf = []; }
            }
            g.paths.push({ pts, cmds, stroke, dashed, curved: cmds.includes('Q'), marker: !!attr(tag, 'marker-end') });
        } else if (/^<circle\b/.test(tag)) g.circles.push({ c: at([num(tag, 'cx'), num(tag, 'cy')]), r: num(tag, 'r'), fill: attr(tag, 'fill') });
        else if (/^<rect\b/.test(tag)) {
            const x = num(tag, 'x') + ox, y = num(tag, 'y') + oy;
            g.rects.push({ x1: x, y1: y, x2: x + num(tag, 'width'), y2: y + num(tag, 'height'), stroke });
        } else if (m[1] !== undefined) {
            const [dx, dy] = shift(m[1]);
            g.texts.push({ x: num(m[1], 'x') + ox + dx, y: num(m[1], 'y') + oy + dy, s: strip(m[2]), anchor: attr(m[1], 'text-anchor') || 'start', fill: attr(m[1], 'fill') });
        }
    }
    return g;
}
const dist = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
function onSegment(p, a, b, tol = 1.5) {
    const len = dist(a, b);
    if (len < 1e-9) return dist(p, a) <= tol;
    const t = ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / (len * len);
    if (t < -tol / len || t > 1 + tol / len) return false;
    const q = [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])];
    return dist(p, q) <= tol;
}
/** A resistor: a zig-zag path, many corners in a narrow band. */
function resistors(g) {
    return g.paths.filter(p => !p.curved && !p.dashed && p.pts.length >= 6).map(p => {
        const xs = p.pts.map(q => q[0]), ys = p.pts.map(q => q[1]);
        const box = { x1: Math.min(...xs), x2: Math.max(...xs), y1: Math.min(...ys), y2: Math.max(...ys) };
        return { ...p, box, ends: [p.pts[0], p.pts[p.pts.length - 1]], center: [(box.x1 + box.x2) / 2, (box.y1 + box.y2) / 2] };
    }).filter(r => Math.min(r.box.x2 - r.box.x1, r.box.y2 - r.box.y1) <= 14);
}
/** Nets from the wires as drawn. Resistors and diodes separate nets; only wires join them. */
function nets(g) {
    const wires = g.lines.filter(l => !l.dashed);
    const points = [];
    wires.forEach(w => points.push(w.a, w.b));
    resistors(g).forEach(r => points.push(...r.ends));
    const parent = points.map((_, i) => i);
    const find = i => parent[i] === i ? i : (parent[i] = find(parent[i]));
    const join = (i, j) => { parent[find(i)] = find(j); };
    wires.forEach((_, k) => join(2 * k, 2 * k + 1));
    points.forEach((p, i) => {
        points.forEach((q, j) => { if (j > i && dist(p, q) <= 1.5) join(i, j); });
        wires.forEach((w, k) => { if (onSegment(p, w.a, w.b)) join(i, 2 * k); });
    });
    const netOf = p => {
        let best = -1, d = Infinity;
        points.forEach((q, i) => { const e = dist(p, q); if (e < d) { d = e; best = i; } });
        if (d <= 1.5) return find(best);
        const k = wires.findIndex(w => onSegment(p, w.a, w.b));
        return k >= 0 ? find(2 * k) : null;
    };
    return { netOf, same: (p, q) => { const a = netOf(p), b = netOf(q); return a !== null && a === b; } };
}
/** The tip and base of a diode triangle: the tip is the vertex the other two do not line up with. */
function diode(poly) {
    const [p, q, r] = poly.pts;
    const tip = p[0] === q[0] || p[1] === q[1] ? r : p[0] === r[0] || p[1] === r[1] ? q : p;
    const base = poly.pts.filter(v => v !== tip);
    return { tip, base: [(base[0][0] + base[1][0]) / 2, (base[0][1] + base[1][1]) / 2] };
}
/** An op-amp triangle: its output is the tip, its inputs sit on the flat side. */
const opampOut = poly => diode(poly).tip;

// A wire drawn straight through a resistor shorts it; a wire crossing its
// zig-zag joins its middle. Either way the picture is a different circuit.
function wiresThroughResistors(g) {
    const hits = [];
    for (const r of resistors(g)) {
        const b = { x1: r.box.x1 + 1.5, x2: r.box.x2 - 1.5, y1: r.box.y1 + 1.5, y2: r.box.y2 - 1.5 };
        for (const w of g.lines.filter(l => !l.dashed)) {
            for (let t = 0; t <= 1; t += 0.01) {
                const x = w.a[0] + t * (w.b[0] - w.a[0]), y = w.a[1] + t * (w.b[1] - w.a[1]);
                if (x > b.x1 && x < b.x2 && y > b.y1 && y < b.y2) { hits.push(`wire ${w.a}→${w.b} runs through the resistor at ${r.center}`); break; }
            }
        }
    }
    return hits;
}
for (const n of [11, 12, 13, 14, 15]) {
    figures(source(n)).forEach((svg, i) => {
        section(() => {
            const hits = wiresThroughResistors(parse(svg));
            assert.deepEqual(hits, [], `lesson 1-${n}, figure ${i + 1}: ${hits.join('; ')}`);
            ok();
        });
    });
}

// ---------------------------------------------------------------------------
// 1-11. Fully differential amplifier.
{
    // Exercise the actual symbol pins, traces and slider outputs. This checks both
    // diagrams and distinguishes a shorted resistor from a connected one.
    const src=source(11), demo=render(file(11),undefined,true);
    for(const [n,hosts] of [[11,['fda-gain','fda-drive']],[14,['cmp-pair','cmp-lead']]]){
        const snapshot=n===11 ? demo : render(file(n),undefined,true);
        for(const host of hosts) section(()=>{
            const {spec,svg}=snapshot.figures.get(host);
            const result=require('./check-diagram-nets').checkDrawings(file(n),[spec]);
            assert.deepStrictEqual(result.findings,[],host+' net geometry');
            assert(!/NaN|undefined|Infinity/.test(svg));
            ok();
        });
    }
    section(() => {
        const models=demo.context.ComponentModels;
        for(const host of ['fda-gain','fda-drive']){
            const {spec}=demo.figures.get(host);
            const lines=spec.wires.flatMap(w=>w.slice(1).map((b,i)=>({a:w[i],b})));
            const net=nets({lines,paths:[]});
            function pins(p){
                return Object.fromEntries(Object.entries(models.draw(p.key,p).pins).map(([key,q])=>[key,[q.x,q.y]]));
            }
            const inputs=pins(spec.parts.find(p=>p.key==='fda'));
            const port=label=>Object.values(pins(spec.parts.find(p=>p.label===label)))[0];
            const pairs=spec.parts.filter(p=>p.key==='resistor').map(p=>[p.label,...Object.values(pins(p))]);
            assert.equal(pairs.length,4);
            assert.equal(new Set(Object.values(inputs).map(net.netOf)).size,5);
            function via(r,a,b){
                assert(!net.same(a,b),host+' bypassed '+r);
                assert(pairs.some(([k,p,q])=>k===r&&((net.same(a,p)&&net.same(b,q))||(net.same(a,q)&&net.same(b,p)))),host+' missing '+r);
            }
            const gain=host==='fda-gain';
            for(const sign of ['+','−']){
                const plus=sign==='+', out=port((gain?'OUT':'ADC')+sign);
                assert(net.same(out,plus?inputs.out_pos:inputs.out_neg));
                via('RF',out,plus?inputs.in_neg:inputs.in_pos);
                via('Rin',port(gain?'IN'+sign:plus?'Vin':'0 V'),plus?inputs.in_pos:inputs.in_neg);
            }
            assert(net.same(port(''),inputs.vocm));
        }
        ok();
    });

    section(() => {
        const el=id=>demo.document.getElementById('fda-'+id);
        const set=(id,value)=>{el(id).value=String(value);el(id)._listeners.get('input').forEach(fn=>fn());};
        for(const cm of [1,1.5,2]) for(const pk of [0.5,1.25,2]){
            set('center',cm);set('swing',pk);
            const svg=el('scope').innerHTML;
            const trace=k=>svg.match(new RegExp('<path d="([^"]+)"[^>]*data-mark="'+k+'"'))[1]
                .split(/ [L] /).map(q=>q.replace(/^M /,'').split(' ').map(Number));
            const pos=trace('plus'),neg=trace('minus');
            assert.equal(pos.length,161);assert.equal(neg.length,161);
            pos.forEach(([x,y],i)=>{
                const a=(174-y)/44, b=(174-neg[i][1])/44;
                close(x,neg[i][0],0.001,'time alignment');
                close((a+b)/2,cm,0.001,'common mode');
                close(a-b,pk*Math.sin(i*Math.PI/80),0.001,'output subtraction');
            });
            const marker=svg.match(/<line x1="([\d.]+)" y1="([\d.]+)" x2="([\d.]+)" y2="([\d.]+)"[^>]*data-mark="peak"/);
            assert(marker,'VOD arrow');
            for(const [i,v] of [...pos[40],...neg[40]].entries())close(+marker[i+1],v,.01,'peak marker');
            assert(el('read').textContent.includes('difference is '+pk.toFixed(2)+' V'));
        }
        ok();
    });

    section(() => {
    // Calculator. VOCM = (OUT+ + OUT-)/2 and VOD = OUT+ - OUT-, so OUT+ = VOCM + VOD/2.
    const page = render(file(11));
    const vodPk = 1 * 2e3 / 1e3, vocm = 1.5;
    const swing = /OUT\+ swing:\s*(-?[\d.]+)\sV to (-?[\d.]+)\sV/.exec(shown(page, 'fda-result'));
    assert(swing, '1-11 calculator: no OUT+ swing');
    close(+swing[1], vocm - vodPk / 2, 0.005, '1-11 calculator: OUT+ low');
    close(+swing[2], vocm + vodPk / 2, 0.005, '1-11 calculator: OUT+ high');
    // 1M is mega, not milli.
    setValue(page, 'rf-fda', '1M');
    page.context.calcFda();
    close(Number(/Differential gain:\s*([\d.]+)/.exec(shown(page, 'fda-result'))[1]), 1e6 / 1e3, 0.01, '1-11 calculator: RF = 1M');
    ok();
    });

    section(() => {
    // Exercise 2: VOCM = 1.5 V, VOD = ±2 V, so OUT+ runs from 0.5 V to 2.5 V.
    const ex = /If VOCM = 1\.5(?:\s|&nbsp;)?V and VOD = ±2(?:\s|&nbsp;)?V[\s\S]*?options: \[([\s\S]*?)\],\s*answer: (\d+)/.exec(src);
    assert(ex, '1-11: exercise 2 not found');
    const options = [...ex[1].matchAll(/"([^"]*)"/g)].map(m => m[1].replace('−', '-'));
    assert.equal(options[+ex[2]], `${1.5 - 1} V to ${1.5 + 1} V`, '1-11 exercise 2: marked answer');
    ok();
    });

    section(() => {
    // Device table, from TI: THS4131 (SLOS318L) GBW 215 MHz, ±2.5 V to ±15 V;
    // THS4551 (SBOS778D) differential output slew rate 220 V/µs.
    const row = part => strip(new RegExp(`<td>${part}</td>([\\s\\S]*?)</tr>`).exec(src)[1]).split(/(?<=V\/µs|MHz|V)\s+/);
    const ths4131 = strip(/<td>THS4131<\/td>([\s\S]*?)<\/tr>/.exec(src)[1]);
    assert.match(ths4131, /^215 MHz 51 V\/µs ±2\.5 to ±15(?:\s|&nbsp;)?V/, '1-11 table: THS4131');
    assert.match(strip(/<td>THS4551<\/td>([\s\S]*?)<\/tr>/.exec(src)[1]), /^135 MHz 220 V\/µs 2\.7 to 5\.4(?:\s|&nbsp;)?V/, '1-11 table: THS4551');
    void row;
    ok();
    });
}

// ---------------------------------------------------------------------------
// The net reader still works from the actual wire segments. Resolve terminal
// positions with the renderer, including any rotation of a diode or port.
function modelCircuit(page,n,id) {
    const {spec}=page.figures.get('study-1-'+n+'-'+id);
    assert.deepStrictEqual(require('./check-diagram-nets').checkDrawings(file(n),[spec]).findings,[]);
    const net=nets({lines:spec.wires.flatMap(w=>w.slice(1).map((b,i)=>({a:w[i],b}))),paths:[]});
    const pins=p=>{
        if(typeof p==='string') p=spec.parts.find(q=>q.label===p);
        return Object.fromEntries(Object.entries(page.context.ComponentModels.draw(p.key,p).pins).map(([key,q])=>{
            const node=net.netOf([q.x,q.y]);
            if(key!=='vee'&&key!=='vcc') assert.notEqual(node,null,p.label+'.'+key+' unconnected');
            return [key,node];
        }));
    };
    const resistors=spec.parts.filter(p=>p.key==='resistor').map(p=>({label:p.label,ends:Object.values(pins(p))}));
    const ratio=(source,amp)=>{
        const r=resistors.find(r=>r.ends.includes(pins(source).a)&&r.ends.includes(pins(amp).in_neg));
        assert(r&&/^R(\/2)?$/.test(r.label),'missing resistor from '+source);
        return r.label==='R'?1:0.5;
    };
    return {spec,net,pins,resistors,ratio};
}

// 1-12. Precision rectifiers.
{
    const src = source(12), page = render(file(12),undefined,true);
    section(() => {
        // Read back the physical plot. Convert every vertex to volts.
        const svg=page.document.getElementById('study-1-12-1-2').innerHTML;
        const curve = svg.match(/<path d="([^"]+)"[^>]*data-mark="trace-0"/)[1];
        const points = [...curve.matchAll(/([\d.]+) ([\d.]+)/g)];
        assert.equal(points.length,3);
        for (const [,x,y] of points) {
            const vin = (x-48)*3/244-1;
            close((174-y)*2/134,Math.max(0,vin-0.6),0.001,'1-12 series diode');
        }
        const band = /<rect x="([\d.]+)" y="40" width="([\d.]+)"[^>]*data-mark="interval"/.exec(svg);
        close((band[1]-48)*3/244-1,0,0.001,'1-12 start of dead zone');
        close(band[2]*3/244,0.6,0.001,'1-12 dead zone width');
        assert.match(svg,/diode/i);
        ok();
    });
    section(() => {
        const basic=modelCircuit(page,12,'2-1');
        assert.equal(basic.pins('A1').out,basic.pins('D1').anode);
        assert.equal(basic.pins('A1').in_neg,basic.pins('D1').cathode);
        for(const i of [3,4]){
            const {pins}=modelCircuit(page,12,i+'-1'), a=pins('A1');
            assert.equal(pins('D1').cathode,a.out,'D1 cathode on A1 output');
            assert.equal(pins('D2').anode,a.out,'D2 anode on A1 output');
            assert.equal(pins('D2').cathode,a.in_neg);
            assert.equal(pins('D1').anode,pins(i===3?'Vout':'V1').a);
            assert.equal(pins('Vin').a===a.in_neg,false);
        }
        ok();
    });
    section(() => {
    // Find resistor values by their physical nets, including the weight of V1.
    const a = modelCircuit(page,12,'4-1'), b = modelCircuit(page,12,'4-2');
    const r1=a.ratio('Vin','A1'), rf1=a.ratio('V1','A1');
    const rv1=b.ratio('V1','A2'), rvin=b.ratio('Vin','A2'), rf2=b.ratio('Vout','A2');
    for (const vin of [1, -1]) {
        const v1 = vin > 0 ? -vin * rf1 / r1 : 0;
        close(-(rf2 / rvin * vin + rf2 / rv1 * v1), Math.abs(vin), 1e-9, `1-12 figure 4: output for Vin = ${vin}`);
    }
    assert.doesNotMatch(src, /let me reconsider/i, '1-12: the draft note is still in the page');
    ok();
    });

    section(() => {
    // The calculator's default slew rate is 10 V/µs; OPA2227 is 2.3 V/µs (TI SBOS110C), so it is not "faster".
    assert.doesNotMatch(src, /faster op-amp \(OPA2227/, '1-12: OPA2227 offered as a faster part');
    // A rectifier and an average give the mean of |v|, not the RMS.
    assert.doesNotMatch(src, /Measuring RMS of small AC signals/, '1-12: a rectifier does not measure RMS');
    ok();
    });
}

// ---------------------------------------------------------------------------
// 1-13. Voltage references.
{
    const src = source(13);
    section(() => {
    // TI SLOS456Q: "LM4040 Precision Micropower Shunt Voltage Reference", 35 µVrms, 10 Hz to 10 kHz.
    // TI SLVS543S: the TL431 is a "three-terminal adjustable shunt regulator".
    const series = /<li><strong>[^<]*[Ss]eries:<\/strong>([^<]*)<\/li>/.exec(src);
    assert(series && !/LM4040/.test(series[1]), '1-13: the LM4040 is a shunt reference');
    assert.doesNotMatch(src, /2-terminal shunt:<\/strong>[^<]*TL431/, '1-13: the TL431 has three terminals');
    assert.match(strip(/<td>LM4040-2\.5<\/td>([\s\S]*?)<\/tr>/.exec(src)[1]), /35 µVrms \(10 Hz to 10 kHz\)$/, '1-13 table: LM4040 noise');
    ok();
    });

    section(() => {
    // A divider k = R2/(R1+R2) has dk/k = (1-k)(d2 - d1). For the drawn 10k/10k
    // divider (k = 1/2) two 0.1% resistors give at most 0.1%.
    const k = 0.5, worst = (1 - k) * 2 * 0.001;
    close(worst, 0.001, 1e-12, 'equal divider with 0.1% parts');
    assert.doesNotMatch(src, /0\.1% divider requires each resistor to be better than 0\.05%/, '1-13: matching rule');
    ok();
    });

    section(() => {
    // Calculator: a first-order RC cuts 10 log10(1 + (f/fc)^2) dB at f.
    const page = render(file(13));
    const fc = 1 / (2 * Math.PI * 100 * 10e-6);
    const att = /Attenuation at 10 Hz:\s*([\d.]+) dB/.exec(shown(page, 'ref-result'));
    assert(att, `1-13 calculator: no attenuation at 10 Hz in "${shown(page, 'ref-result')}"`);
    close(+att[1], 10 * Math.log10(1 + (10 / fc) ** 2), 0.005, '1-13 calculator: attenuation at 10 Hz');
    setValue(page, 'rf-filter', '1M');
    page.context.calcRef();
    close(eng(/Filter cutoff:\s*([-\d.]+\s*[pnµumkMG]?Hz)/.exec(shown(page, 'ref-result'))[1], 'Hz', '1-13 cutoff'), 1 / (2 * Math.PI * 1e6 * 10e-6), 1e-4, '1-13 calculator: R = 1M');
    ok();
    });

    section(() => {
    const {pins,resistors}=modelCircuit(render(file(13),undefined,true),13,'2-1');
    const amp=pins('A1');
    assert.notEqual(amp.in_pos,amp.in_neg,'1-13 figure 2: the two inputs are shorted');
    assert.equal(amp.in_pos,pins('2.5 V').a,'1-13 reference reaches plus input');
    assert.equal(amp.out,pins('5 V').a);
    assert.equal(resistors.length,2);
    assert(resistors.every(r=>r.ends.includes(amp.in_neg)&&!r.ends.includes(amp.in_pos)&&r.label==='10 kΩ'));
    assert(resistors.some(r=>r.ends.includes(amp.out)));
    ok();
    });
}

// ---------------------------------------------------------------------------
// 1-14. Composite amplifiers.
{
    const src = source(14), page = render(file(14)), cmp=render(file(14),undefined,true);
    const gbw1 = page.context.AD.parseValue(page.document.getElementById('a1-gbw').value);
    const gbw2 = page.context.AD.parseValue(page.document.getElementById('a2-gbw').value);
    const gain = Number(page.document.getElementById('comp-gain').value);
    close(gbw1, 1e6, 1, 'the A1 GBW field reads 1M as 1 MHz');
    // Inverting gain -RF/R1: the loop sees the noise gain 1 + RF/R1.
    const noiseGain = 1 + gain;
    section(() => {
    const out = shown(page, 'composite-result');
    close(eng(/Closed-loop bandwidth:\s*([-\d.]+\s*[pnµumkMG]?Hz)/.exec(out)[1], 'Hz', '1-14 bandwidth'), gbw1 / noiseGain, 1, '1-14 calculator: closed-loop bandwidth');
    const vos = 25e-6 + 2e-3 / 1e5;
    close(eng(/Total output offset:\s*([-\d.]+\s*[pnµumkMG]?V)/.exec(out)[1], 'V', '1-14 offset'), vos * noiseGain, vos * noiseGain * 5e-4, '1-14 calculator: output offset');
    ok();
    });

    section(() => {
    // Figure 2, the open-loop plot, read back through its own axes.
    const g = parse(cmp.document.getElementById('cmp-bode').innerHTML);
    const freq = s => Number(s.replace(/k$/, 'e3').replace(/M$/, 'e6'));
    const xt = g.texts.filter(t => t.anchor === 'middle' && /^\d+[kM]?$/.test(t.s)).map(t => [Math.log10(freq(t.s)), t.x]);
    const yt = g.texts.filter(t => t.anchor === 'end' && /^\d+$/.test(t.s)).map(t => [+t.s, t.y]).sort((a, b) => a[0] - b[0]);
    const zero = g.lines.find(l => l.a[1] === l.b[1] && !l.dashed && Math.abs(l.b[0] - l.a[0]) > 300).a[1];
    const perDb = (yt[yt.length - 1][1] - yt[0][1]) / (yt[yt.length - 1][0] - yt[0][0]);
    const perDecade = (xt[xt.length - 1][1] - xt[0][1]) / (xt[xt.length - 1][0] - xt[0][0]);
    const toF = x => Math.pow(10, xt[0][0] + (x - xt[0][1]) / perDecade), toDb = y => (y - zero) / perDb;
    const curve = stroke => g.paths.find(p => p.stroke === stroke && !p.dashed).pts.map(([x, y]) => [Math.log10(toF(x)), toDb(y)]);
    for (const [stroke, gbw, name] of [['#6ee7ff', gbw1, 'A1'], ['#fbbf24', gbw2, 'A2']]) {
        const c = curve(stroke);
        const last = c[c.length - 1], prev = c[c.length - 2];
        close((last[1] - prev[1]) / (last[0] - prev[0]), -20, 1, `1-14 figure 2: ${name} falls at 20 dB/decade`);
        close(prev[0] + (0 - prev[1]) / ((last[1] - prev[1]) / (last[0] - prev[0])), Math.log10(gbw), 0.05, `1-14 figure 2: ${name} reaches 0 dB at its GBW`);
    }
    const ng = g.lines.find(l => l.dashed && l.a[1] === l.b[1] && Math.abs(l.b[0] - l.a[0]) > 300);
    assert(ng, '1-14 figure 2: the noise-gain line is missing');
    close(toDb(ng.a[1]), 20 * Math.log10(noiseGain), 1, '1-14 figure 2: noise gain');
    assert.doesNotMatch(src, /product A1 × A2 creates very high loop gain/, '1-14: A2 is a unity-gain buffer inside the loop');
    ok();
    });

    section(() => {
    for(const id of ['cmp-pair','cmp-lead']){
        const {spec}=cmp.figures.get(id);
        const lines=spec.wires.flatMap(w=>w.slice(1).map((b,i)=>({a:w[i],b})));
        const net=nets({lines,paths:[]});
        const nodes=p=>Object.fromEntries(Object.entries(cmp.context.ComponentModels.draw(p.key,p).pins)
            .map(([key,q])=>[key,net.netOf([q.x,q.y])]));
        const byLabel=k=>nodes(spec.parts.find(p=>p.label===k));
        const [a,b]=['A1','A2'].map(byLabel);
        assert.equal(a.out,b.in_pos,'A1 drives the positive input of A2');
        assert.equal(b.in_neg,b.out,'A2 has local negative feedback');
        const output=byLabel('Vout').a, vin=byLabel('Vin').a;
        assert.equal(b.out,output);
        const ref=nodes(spec.parts.find(p=>p.key==='ground'));
        assert.equal(a.in_pos,Object.values(ref)[0]);
        const distinct=[vin,output,a.in_pos,a.in_neg,a.out];
        assert(!distinct.includes(null)&&new Set(distinct).size===5,'no missing or merged signal nodes');
        function pair(label,left,right) {
            assert.deepStrictEqual(Object.values(byLabel(label)).sort(),[left,right].sort(),id+' '+label);
        }
        pair('R1',vin,a.in_neg);
        pair('RF',a.in_neg,output);
        pair('RL',output,Object.values(nodes(spec.parts.filter(p=>p.key==='ground')[1]))[0]);
        if(id==='cmp-lead')pair('CF',a.in_neg,output);
    }
    const el=id=>cmp.document.getElementById('cmp-'+id);
    for(const load of [10,100,1000]){
        el('load').value=String(load);
        el('load')._listeners.get('input').forEach(fn=>fn());
        assert(el('read').textContent.includes((1000/load).toFixed(1)+' mA'));
        assert(el('scope').innerHTML.includes('data-mark="output"'));
    }
    ok();
    });
}

// ---------------------------------------------------------------------------
// 1-15. Current-feedback amplifiers. TI SLVA051, eq. 13: Vo/Vi = (1 + R2/R1)
// / (1 + j2πf R2 Cc), so f = 1/(2π RF CT). TI SLOA021A, eq. 5: the loop gain is
// Z / (ZF(1 + ZB/(ZF||ZG))) = Z / (ZF + G·ZB), so f = 1/(2π CT (RF + G·rin)).
{
    const src = source(15), page = render(file(15));
    const cfaBw = (ct, rf, gain, rin) => 1 / (2 * Math.PI * ct * (rf + gain * rin));
    const v = id => page.context.AD.parseValue(page.document.getElementById(id).value);
    section(() => {
    const ct = v('ct-val'), rf = v('rf-cfa'), rg = v('rg-cfa'), rin = v('rin-cfa');
    const out = shown(page, 'cfa-result');
    close(eng(/Estimated bandwidth:\s*([-\d.]+\s*[pnµumkMG]?Hz)/.exec(out)[1], 'Hz', '1-15 bandwidth'), cfaBw(ct, rf, 1 + rf / rg, rin), 1e5, '1-15 calculator: bandwidth');
    ok();
    });

    section(() => {
    // Exercise 1, worked from its own numbers.
    const ex1 = /internal capacitance C_T is ([\d.]+) pF\. With RF = ([\d.]+) ?kΩ[\s\S]*?answer: ([\d.]+),\s*tolerance: ([\d.]+),\s*unit: "MHz"/.exec(src);
    assert(ex1, '1-15 exercise 1 must give C_T, not a transimpedance in ohms');
    close(+ex1[3], cfaBw(ex1[1] * 1e-12, ex1[2] * 1e3, 1, 0) / 1e6, +ex1[4], '1-15 exercise 1');
    // Exercise 4: from G = 10 to G = 100 with RF = 680 and rin = 50, the bandwidth
    // falls by (680 + 100·50)/(680 + 10·50) = 4.8: less than a VFA's 10.
    const drop = cfaBw(1, 680, 10, 50) / cfaBw(1, 680, 100, 50);
    assert(drop > 1.5 && drop < 10);
    const ex4 = /change to G=100 \(same RF\)[\s\S]*?options: \[([\s\S]*?)\],\s*answer: (\d+)/.exec(src);
    const options4 = [...ex4[1].matchAll(/"([^"]*)"/g)].map(m => m[1]);
    assert.match(options4[+ex4[2]], /less than 10/, '1-15 exercise 4: marked answer');
    // The page's own chart, 200 MHz/(1 + 0.05 G), falls 6x from G = 1 to 100: not "independent".
    assert.doesNotMatch(src, /independent of (closed-loop )?gain|Nearly constant BW at all gains/, '1-15: bandwidth does depend on gain');
    assert.doesNotMatch(src, /BW ≈ Z<tspan[^>]*>T<\/tspan> \/ R/, '1-15 figure 3: ohms over ohms is not a bandwidth');
    ok();
    });

    section(() => {
    const {spec,net,pins,resistors}=modelCircuit(render(file(15),undefined,true),15,'2-1');
    const minus=pins('−').a;
    assert.equal(resistors.length,1,'one feedback resistor');
    assert(resistors[0].ends.includes(minus),'RF returns to the minus input');
    assert(resistors[0].ends.includes(pins('Vout').a),'RF senses the output');
    const b=spec.blocks.find(p=>p.label==='Buffer');
    assert.equal(net.netOf([b.x+b.w/2,b.y]),minus,'the buffer output is the minus input');
    ok();
    });

    section(() => {
    // TI SLOS423K: THS3091 305 MHz (G = 2), 6000 V/µs (G = 5), ±5 V to ±16 V.
    assert.match(strip(/<td>THS3091<\/td>([\s\S]*?)<\/tr>/.exec(src)[1]), /^305 \(G = 2\) 6000 V\/µs ±5 to ±16(?:\s|&nbsp;)?V/, '1-15 table: THS3091');
    ok();
    });
}

// ---------------------------------------------------------------------------
// 1-16. Selection guide.
{
    const src = source(16);
    section(() => {
    // Shot noise in = sqrt(2 q IB). The lesson's own bipolar range tops out at
    // IB = 10 µA, which gives at most 1.8 pA/√Hz: 1 nA/√Hz is not a bipolar input.
    const q = 1.602e-19, inMax = Math.sqrt(2 * q * 10e-6) * 1e12;
    const call = /const n = totalNoise\(([\d.]+), ([\d.]+), r\);\s*\/\/ 1(?:\s|&nbsp;)?nV/.exec(src);
    assert(call, '1-16: bipolar noise curve not found');
    assert(+call[2] <= inMax, `1-16 noise chart: bipolar current noise ${call[2]} pA/√Hz is above the shot-noise limit ${inMax.toFixed(2)}`);
    assert.match(src, new RegExp(`Bipolar \\(1 nV, ${+call[2] >= 1 ? +call[2] + ' pA' : ''}`), '1-16 noise chart: legend');
    // The label at 100 kΩ must name the quietest curve there.
    const k = 1.38e-23, T = 300, total = (en, ipA, r) => Math.sqrt(en * en + (ipA * 1e-3 * r) ** 2 + 4 * k * T * r * 1e18);
    const at100k = { Bipolar: total(1, +call[2], 1e5), JFET: total(10, 0.01, 1e5), CMOS: total(25, 0.001, 1e5) };
    const quietest = Object.keys(at100k).sort((a, b) => at100k[a] - at100k[b])[0];
    assert.notEqual(quietest, 'CMOS');
    assert.doesNotMatch(src, /'CMOS wins →'/, `1-16 noise chart: at 100 kΩ the ${quietest} curve is lowest`);
    ok();
    });

    section(() => {
    // Example 3: 12 time constants in 500 ns gives tau = 41.7 ns, f = 1/(2π tau).
    const f3 = /f<sub>-3(?:\s|&nbsp;)?dB<\/sub> > ([^≈]*)≈ ([\d.]+) MHz minimum/.exec(src);
    close(+f3[2], 1 / (2 * Math.PI * 500e-9 / 12) / 1e6, 0.05, '1-16 example 3: bandwidth');
    // Example 1: the drift limit worked out in Step 3, 5 µV / 90 °C.
    close(Number(/Requirements: V<sub>OS<\/sub> &lt;5(?:\s|&nbsp;)?µV, drift &lt;([\d.]+)(?:\s|&nbsp;)?µV\/°C/.exec(src)[1]), 5 / 90, 0.001, '1-16 example 1: drift requirement');
    // GBW row: bandwidth is GBW over the noise gain (lesson 1-08).
    assert.doesNotMatch(src, /GBW\/A<sub>CL<\/sub> = your -3(?:\s|&nbsp;)?dB bandwidth/, '1-16: GBW is divided by the noise gain');
    ok();
    });

    section(() => {
    // The selector at its defaults must not recommend CMOS and call bipolar optimal.
    const page = render(file(16));
    const rec = shown(page, 'opamp-recommendation');
    assert(!(/CMOS/.test(rec) && /bipolar is optimal/.test(rec)), `1-16 selector contradicts itself: ${rec}`);
    ok();
    });
}

// ---------------------------------------------------------------------------
// 1-17. Problem 4: at 10 kHz a 1 MHz part has A = GBW/(jf) = -j100. With
// Rf/R1 = 100 the gain is -100/(1 + 101/A), whose size is 70.4: 3 dB down.
{
    const src = source(17);
    section(() => {
    const A = { re: 0, im: -1e6 / 1e4 };
    const den = { re: 1 + 101 * A.re / (A.re ** 2 + A.im ** 2), im: -101 * A.im / (A.re ** 2 + A.im ** 2) };
    const size = 100 / Math.hypot(den.re, den.im);
    const p4 = strip(/<span class="problem-num">4<\/span>([\s\S]*?)<span class="problem-num">5<\/span>/.exec(src)[1]);
    assert.doesNotMatch(p4, /gain error of\s*100%/, '1-17 problem 4: the small-error formula does not hold at 10 kHz');
    const said = /about (\d+) instead of 100/.exec(p4);
    assert(said, '1-17 problem 4: the real gain at 10 kHz is not given');
    close(+said[1], size, 1, '1-17 problem 4: gain at 10 kHz');
    close(Number(/1 MHz\/101 ≈ ([\d.]+) kHz/.exec(p4)[1]), 1e3 / 101, 0.05, '1-17 problem 4: closed-loop corner');
    ok();
    });

    section(() => {
    // The top of the lesson opens with the whiteboard method on one drawn circuit.
    // The harness does not load the symbol kit, so load it and run the page's scripts again.
    const { createLessonContext, extractScripts } = require('./validate-schematics');
    const kit = { window: {} };
    new Function('window', 'document', 'console', fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8'))(kit.window, undefined, console);
    assert(kit.window.ComponentModels, 'could not load the symbol kit');
    const { context, document } = createLessonContext(src);
    context.ComponentModels = kit.window.ComponentModels;
    context.window.ComponentModels = kit.window.ComponentModels;
    for (const script of extractScripts(src)) require('vm').runInContext(script, context);
    const host = document.getElementById('iq-method-figure');
    assert(host, '1-17: no host for the method figure');
    const svg = String(host.innerHTML);
    assert.match(svg, /^<svg[^>]*class="circuit-diagram"/, '1-17: the method figure did not render');
    // The figure carries the derivation it illustrates: KCL at the summing node, then -Rf/R1.
    assert.match(svg, /Vout = −\(Rf\/R1\)/, '1-17 figure: the result');
    assert.match(svg, /v− = 0/, '1-17 figure: the virtual ground');
    ok();
    });
}

if (failures.length) {
    console.error(failures.map(f => 'FAIL ' + f).join('\n'));
    console.error(`${failures.length} failing part(s); ${checks} checks passed.`);
    process.exit(1);
}
console.log(`PASS - ${checks} checks: FDA gain sign and swing, rectifier diodes and weights, reference classes and filter, composite Bode plot and noise gain, CFA bandwidth, noise and selector, inverting gain at 10 kHz.`);

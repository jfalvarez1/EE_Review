#!/usr/bin/env node
/**
 * HEADLESS CONNECTIVITY CHECK FOR ComponentModels.diagram() SCHEMATICS
 *
 * The browser netlist auditor found 212 connection faults in diagrams that were
 * geometrically spotless - a transistor drawn beautifully 15 px away from the
 * rail it was supposed to be on is still a transistor that is not in the
 * circuit. This runs the same idea without a browser, so it can gate a commit.
 *
 * It loads component-models.js, finds every diagram({...}) literal in the given
 * lesson files, resolves each part's pin coordinates through its rotation, and
 * then unions pins with wire endpoints and with any wire segment that passes
 * through them. It reports:
 *
 *   FLOATING PIN     a part pin that no wire and no other pin touches
 *   FLOATING WIRE    a wire endpoint landing on nothing
 *   ISOLATED PART    a part whose pins are all in one net with nothing else -
 *                    drawn, but not wired into anything. A part with every
 *                    pin wired to the outline of a block is not isolated: it
 *                    sits between two pins of that chip
 *   SINGLETON NET    a net with exactly one member
 *
 *   SUPPLY GAP       a wire that stops at the undrawn supply pin of an op-amp,
 *                    short of its triangle
 *
 *   SHORT            both ends of a passive or both op-amp inputs joined
 *   DIAGONAL         a non-orthogonal electrical wire
 *   UNPARSED         the call could not be resolved, including computed data
 *   INVALID DATA     missing parts or invalid pin, wire or junction coordinates
 *
 * A common cause of open pins is a pin offset: an npn's collector and emitter
 * are at x+15, not x, so a collector resistor drawn at the transistor's own x
 * misses by 15 px and the stage silently has no load.
 *
 *   node tools/check-diagram-nets.js                    all lessons
 *   node tools/check-diagram-nets.js lessons/module-05/lesson-02.html
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.dirname(__dirname);

// ---------------------------------------------------------------- load models

const sandbox = { window: {}, document: undefined, console };
const src = fs.readFileSync(path.join(ROOT, 'assets/component-models.js'), 'utf8');
new Function('window', 'document', 'console', src)(sandbox.window, undefined, console);
const CM = sandbox.window.ComponentModels;
if (!CM) {
    console.error('could not load ComponentModels from assets/component-models.js');
    process.exit(1);
}

// ---------------------------------------------------------------- geometry

/** rotate:90 maps (dx,dy) -> (-dy,dx); 180 -> (-dx,-dy); 270 -> (dy,-dx). */
function rot(dx, dy, deg) {
    switch (((deg || 0) % 360 + 360) % 360) {
        case 90:  return [-dy, dx];
        case 180: return [-dx, -dy];
        case 270: return [dy, -dx];
        default:  return [dx, dy];
    }
}

function pinsOf(part) {
    const model = CM.models ? CM.models[part.key] : null;
    const spec = model || (CM.get ? CM.get(part.key) : null);
    if (!spec || !spec.pins) return null;
    return spec.pins.map(p => {
        const dx = (p.x !== undefined ? p.x : p.dx) || 0;
        const dy = (p.y !== undefined ? p.y : p.dy) || 0;
        // `mirror` flips about the local Y axis BEFORE rotation, matching
        // ComponentModels.place() and the order the SVG transform list is
        // emitted in. Ignoring it put every mirrored pin on the wrong side of
        // its symbol and reported six perfectly good connections as floating -
        // which is how a checker loses the reader's trust.
        const mx = part.mirror ? -dx : dx;
        const r = rot(mx, dy, part.rotate), k = part.scale || 1;
        return { name: p.name || p.id || '?', x: part.x + r[0] * k, y: part.y + r[1] * k };
    });
}

const key = (x, y) => x + ',' + y;

/**
 * Pins that are allowed to be open, because leaving them so is the drawing
 * convention rather than a mistake. Each is a deliberate exception and is
 * listed here so it is a decision on the record, not silence.
 *
 *   bus a/b        A bus is a BAR. Its ends are the ends of the bar; feeders
 *                  tap it along its length. Wiring something to the tip would
 *                  be the odd thing to do.
 *   ct secondary   On a one-line, a current transformer's secondary is shown
 *                  open unless the relay it burdens is also drawn. Drawing the
 *                  burden on every CT is what one-lines exist to avoid.
 *   opamp vcc/vee  Supply pins are routinely omitted from a signal-path
 *                  schematic. The rails are stated in the text instead.
 *   structure a    A transmission structure is scenery holding a conductor up,
 *                  not a circuit element with a terminal.
 */
const OPEN_BY_CONVENTION = {
    busbar:    ['a', 'b'],
    ct:        ['secondary'],
    opamp:     ['vcc', 'vee'],
    structure: ['a', 'b']
};

function mayFloat(partKey, pinName) {
    const allowed = OPEN_BY_CONVENTION[partKey];
    return !!allowed && allowed.indexOf(pinName) !== -1;
}

/** Is (px,py) on the segment a-b, allowing a pixel of slop? */
function onSegment(px, py, a, b) {
    const [x1, y1] = a, [x2, y2] = b;
    if (Math.abs(x1 - x2) < 0.5) {                    // vertical
        if (Math.abs(px - x1) > 0.5) return false;
        return py >= Math.min(y1, y2) - 0.5 && py <= Math.max(y1, y2) + 0.5;
    }
    if (Math.abs(y1 - y2) < 0.5) {                    // horizontal
        if (Math.abs(py - y1) > 0.5) return false;
        return px >= Math.min(x1, x2) - 0.5 && px <= Math.max(x1, x2) + 0.5;
    }
    return false;                                      // diagonal: a separate defect
}

// ---------------------------------------------------------------- union-find

function makeUF() {
    const parent = new Map();
    function find(a) {
        if (!parent.has(a)) { parent.set(a, a); return a; }
        let r = a;
        while (parent.get(r) !== r) r = parent.get(r);
        while (parent.get(a) !== r) { const n = parent.get(a); parent.set(a, r); a = n; }
        return r;
    }
    return {
        find,
        union(a, b) { const ra = find(a), rb = find(b); if (ra !== rb) parent.set(ra, rb); },
        groups() {
            const g = new Map();
            for (const k of parent.keys()) {
                const r = find(k);
                if (!g.has(r)) g.set(r, []);
                g.get(r).push(k);
            }
            return g;
        }
    };
}

// ------------------------------------------------------- extract diagram specs

/**
 * Every call of the arrow function whose body starts at `at`, as the values its
 * parameters take. Titles and pin names passed as literals are the usual case.
 * Null when it is not such a function or no call passes only literals.
 */
function callsOf(html, at) {
    const def = /(?:const|let|var)\s+(\w+)\s*=\s*(?:\(([\w\s,]*)\)|(\w+))\s*=>\s*$/.exec(html.slice(0, at));
    if (!def) return null;
    const names = (def[2] || def[3] || '').split(',').map(n => n.trim()).filter(Boolean);
    if (!names.length) return null;
    const literal = /\s*('(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|-?\d+(?:\.\d+)?)\s*([,)])/y;
    const calls = [...html.matchAll(new RegExp('(?<![\\w.$])' + def[1] + '\\s*\\(', 'g'))].map(m => {
        const args = [];
        literal.lastIndex = m.index + m[0].length;
        for (let a; (a = literal.exec(html));) {
            args.push(new Function('return ' + a[1])());
            if (a[2] === ')') return args.length === names.length ? Object.fromEntries(names.map((n, k) => [n, args[k]])) : null;
        }
        return null;
    });
    if (!calls.some(Boolean)) return null;
    return calls.map(c => c || { error: 'A call of ' + def[1] + '() passes something other than literal values' });
}

/** Find balanced-brace diagram({...}) literals and eval them for their data. */
function extractSpecs(html) {
    const specs = [];
    const marker = /\bComponentModels\s*\.\s*diagram\s*\(/g;
    let i = 0;
    let match;
    while ((match = marker.exec(html))) {
        i = match.index;
        const lineStart = html.lastIndexOf('\n', i) + 1;
        if (/^\s*\/\//.test(html.slice(lineStart, i))) continue;
        let j = marker.lastIndex;
        while (j < html.length && /\s/.test(html[j])) j++;
        if (html[j] !== '{') {
            specs.push({ error: 'Expected a literal object with named parts and wires', at: i });
            continue;
        }
        // The scanner must know about COMMENTS, not just strings. These specs
        // are heavily commented and an apostrophe in "Q2's collector" reads as
        // an opening quote otherwise - which swallows the rest of the literal
        // and reports a brace error. That was this tool's third bug.
        let depth = 0, end = j, inStr = null, inCmt = null;
        for (; end < html.length; end++) {
            const c = html[end], n = html[end + 1];
            if (inCmt === '//') { if (c === '\n') inCmt = null; continue; }
            if (inCmt === '/*') { if (c === '*' && n === '/') { end++; inCmt = null; } continue; }
            if (inStr) {
                if (c === '\\') { end++; continue; }
                if (c === inStr) inStr = null;
                continue;
            }
            if (c === '/' && n === '/') { inCmt = '//'; end++; continue; }
            if (c === '/' && n === '*') { inCmt = '/*'; end++; continue; }
            if (c === '"' || c === "'" || c === '`') { inStr = c; continue; }
            if (c === '{') depth++;
            else if (c === '}') { depth--; if (depth === 0) { end++; break; } }
        }
        const body = html.slice(j, end);
        // A drawing factory with a single Boolean argument can produce two
        // distinct circuits. Exercise both paths, including the disconnected one.
        const factory = /(?:const|let|var)\s+(\w+)\s*=\s*\(\s*(\w+)\s*\)\s*=>\s*$/.exec(html.slice(0, i));
        if (factory && [true, false].every(v => new RegExp('\\b' + factory[1] + '\\s*\\(\\s*' + v + '\\s*\\)').test(html))) {
            for (const v of [false, true]) specs.push({ body, at: i, binding: { [factory[2]]: v ? 1 : 0 } });
        } else {
            const bindings = callsOf(html, i);
            if (bindings) bindings.forEach(b => specs.push(b.error ? { ...b, at: i } : { body, at: i, binding: b }));
            else specs.push({ body, at: i });
        }
        marker.lastIndex = end;
    }
    return specs;
}

/** Evaluate one spec with the surrounding const declarations in scope. */
function evalSpec(html, spec) {
    // Pull simple numeric consts from the enclosing script so MX/CX/BX resolve.
    // Names declared inside OTHER closures in the same file are picked up too
    // and may reference things not in scope here, so each is evaluated on its
    // own and silently dropped if it throws - a later declaration wins, which
    // matches the nearest-enclosing-scope the diagram actually sees.
    if (spec.error) return { __error: spec.error };
    const scope = {};
    // One statement may declare several names - `const MX = 330, MY = 175;` is
    // the common form - so capture the whole body and split it on the commas
    // that introduce a new declarator.
    const re = /(?:const|let|var)\s+([^;\n]+);/g;
    let m;
    while ((m = re.exec(html.slice(0, spec.at))) !== null) {
        m[1].split(/,\s*(?=[A-Za-z_$][\w$]*\s*=)/).forEach(decl => {
            const eq = decl.indexOf('=');
            if (eq === -1) return;
            const name = decl.slice(0, eq).trim();
            const val = decl.slice(eq + 1).trim();
            if (!/^[A-Za-z_$][\w$]*$/.test(name)) return;
            if (!/^[-+*/()\s\w.]+$/.test(val) || /\bfunction\b|=>/.test(val)) return;
            const names = Object.keys(scope);
            try {
                scope[name] = new Function(...names, 'return (' + val + ');')
                                  (...names.map(n => scope[n]));
            } catch (e) { /* not resolvable here; not ours */ }
        });
    }
    // Multiple declarations of the same name across closures are the norm in
    // these files. Keep only numbers, which is all a coordinate can be.
    Object.assign(scope, spec.binding);
    const names = Object.keys(scope).filter(n => typeof scope[n] === 'number' || n in (spec.binding || {}));
    try {
        return new Function(...names, 'return (' + spec.body + ');')
                   (...names.map(n => scope[n]));
    } catch (e) {
        return { __error: e.message };
    }
}

// ---------------------------------------------------------------- the check

function checkFile(file, html = fs.readFileSync(path.join(ROOT, file), 'utf8')) {
    return checkDrawings(file, extractSpecs(html).map(spec => evalSpec(html, spec)));
}

// Validate the objects passed to the renderer too, including computed variants.
function checkDrawings(file, specs) {
    const findings = [];

    specs.forEach((d, si) => {
        const tag = file + ' #' + (si + 1) + (d && d.title ? ' "' + d.title + '"' : '');

        if (!d || d.__error) {
            findings.push({ tag, kind: 'UNPARSED', msg: d ? d.__error : 'no object' });
            return;
        }
        const parts = d.parts || [], wires = d.wires || [], blocks = d.blocks || [];
        // A block diagram may have no symbols, but then every block needs a name, a place and a size.
        if (!Array.isArray(parts) || !Array.isArray(wires) || !Array.isArray(blocks) || !parts.length && (!blocks.length ||
            blocks.some(b => !b || ![b.x, b.y, b.w, b.h].every(Number.isFinite) || !String(b.label ?? '').trim())) ||
            parts.some(p => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) ||
            !Array.isArray(d.dots || []) || (d.dots || []).some(pt =>
                !Array.isArray(pt) || pt.length !== 2 || !pt.every(Number.isFinite)) ||
            wires.some(w => !Array.isArray(w) || w.length < 2 ||
                w.some(pt => !Array.isArray(pt) || pt.length !== 2 || !pt.every(Number.isFinite)))) {
            findings.push({ tag, kind: 'INVALID DATA', msg: 'Missing parts or malformed coordinates' });
            return;
        }

        /** A wire may legitimately end on a BLOCK's edge, or a few px inside a
         *  symbol whose pin it already ran through. Both are landings. */
        const inBlock = (x, y) => blocks.some(b =>
            x >= b.x - b.w / 2 - 1 && x <= b.x + b.w / 2 + 1 &&
            y >= b.y - b.h / 2 - 1 && y <= b.y + b.h / 2 + 1);
        /** An end listed in `opens` is drawn as an open terminal on purpose. */
        const isOpen = (x, y) => (d.opens || []).some(p => p[0] === x && p[1] === y);
        // An endpoint inside a symbol only counts when the last segment
        // actually reaches a terminal. Never snap to a nearby bounding box.
        const reachesSymbol = (end, prev) => parts.some(p => {
            const [x, y] = end, dx = Math.abs(x - p.x), dy = Math.abs(y - p.y);
            const scale = p.scale || 1;
            // Control paths can land on a breaker or relay case in a one-line.
            if (p.key === 'breaker' || p.key === 'relay_device') {
                const edge = scale * (p.key === 'breaker' ? 12 : 16);
                if ((dx === edge && !dy) || (dy === edge && !dx)) return true;
            }
            const pins = pinsOf(p) || [];
            return pins.some(pin => {
                if (pin.x === x && pin.y === y) return true;
                if (!onSegment(pin.x, pin.y, end, prev)) return false;
                const depth = Math.hypot(pin.x - x, pin.y - y);
                if (p.key === 'opamp' && ['vcc','vee'].includes(pin.name)) {
                    return depth <= 10 * scale;
                }
                return depth <= 12 * scale && Math.hypot(dx, dy) <= Math.hypot(p.x - pin.x, p.y - pin.y);
            });
        });
        /** A tap landing anywhere along a bus bar has landed on the bus. */
        const onBusbar = (x, y) => parts.some(p => {
            if (p.key !== 'busbar') return false;
            const pins = pinsOf(p);
            return pins && pins.length >= 2 &&
                   onSegment(x, y, [pins[0].x, pins[0].y], [pins[1].x, pins[1].y]);
        });

        const uf = makeUF();
        const pinAt = new Map();
        const unknown = [];

        parts.forEach((p, pi) => {
            const pins = pinsOf(p);
            if (!pins) { unknown.push(p.key); return; }
            pins.forEach(pin => {
                const k = key(pin.x, pin.y);
                uf.find(k);
                if (!pinAt.has(k)) pinAt.set(k, []);
                pinAt.get(k).push({ pi, part: p, pin });
            });
        });

        // A wire is a POLYLINE, not a segment: [[x,y],[x,y],[x,y]] is one
        // conductor with a corner in it. Reading only the first two points was
        // this tool's own first bug, and it reported every corner-routed gate
        // in the catalogue as floating.
        const segs = [];
        wires.forEach(w => {
            for (let i = 0; i + 1 < w.length; i++) segs.push({ a: w[i], b: w[i + 1], w });
            // the whole polyline is one net
            const k0 = key(w[0][0], w[0][1]);
            for (let i = 1; i < w.length; i++) uf.union(k0, key(w[i][0], w[i][1]));
        });

        // any pin lying on any segment joins that conductor
        segs.forEach(s => {
            for (const k of pinAt.keys()) {
                const [px, py] = k.split(',').map(Number);
                if (onSegment(px, py, s.a, s.b)) uf.union(k, key(s.w[0][0], s.w[0][1]));
            }
        });

        // A bus is a conductor along its whole length, not just at its two
        // pins: feeders tap it anywhere on the bar. Union everything that
        // lands on the span between its ends.
        parts.forEach(p => {
            if (p.key !== 'busbar') return;
            const pins = pinsOf(p);
            if (!pins || pins.length < 2) return;
            const a = [pins[0].x, pins[0].y], b = [pins[1].x, pins[1].y];
            const ka = key(a[0], a[1]);
            uf.union(ka, key(b[0], b[1]));
            wires.forEach(w => w.forEach(v => {
                if (onSegment(v[0], v[1], a, b)) uf.union(ka, key(v[0], v[1]));
            }));
        });

        // At an interior crossing a filled junction dot joins both spans.
        // Two lines merely passing through each other remain separate.
        for (const [x,y] of d.dots || []) {
            for (const s of segs) {
                if (onSegment(x,y,s.a,s.b)) uf.union(key(x,y), key(...s.a));
            }
        }

        // a vertex of one wire touching another wire's span joins the two
        wires.forEach(w => {
            w.forEach(e => {
                segs.forEach(s => {
                    if (s.w === w) return;
                    if (onSegment(e[0], e[1], s.a, s.b)) {
                        uf.union(key(e[0], e[1]), key(s.w[0][0], s.w[0][1]));
                    }
                });
            });
        });

        const onAnySeg = (px, py, skip) =>
            segs.some(s => (skip ? s.w !== skip : true) && onSegment(px, py, s.a, s.b));

        for (const { a, b } of segs) {
            if (a[0] !== b[0] && a[1] !== b[1]) {
                findings.push({ tag, kind: 'DIAGONAL', msg: a + ' to ' + b });
            }
        }
        for (const part of parts) {
            const pins = pinsOf(part);
            if (!pins) continue;
            // Passive terminals and opposite op-amp inputs must belong to
            // distinct nets. Output-to-minus feedback is valid for a follower.
            const bipolar = part.key === 'npn' || part.key === 'pnp';
            if (!bipolar && !['resistor','capacitor','inductor','diode','opamp','battery','lamp','vsource','acsource','isource',
                'capacitor_pol','zener','schottky','led','tvs','fuse','motor','crystal','stray_contact'].includes(part.key)) continue;
            const roots = pins.map(pin => uf.find(key(pin.x,pin.y)));
            // A collector-base tie makes a diode. An emitter shunt defeats the stage.
            const pairs = bipolar ? [['emitter','base'],['emitter','collector']] :
                [[pins[0].name,pins[1].name]];
            for (const [from,to] of pairs) {
                const i = pins.findIndex(pin=>pin.name===from);
                const j = pins.findIndex(pin=>pin.name===to);
                if (i<0 || j<0) throw Error('Missing pins on '+part.key);
                if (roots[i] === roots[j]) findings.push({
                    tag, kind: 'SHORT', msg: (part.label || part.key) + ' at (' + part.x + ',' + part.y +
                        ') connects ' + from + ' to ' + to + ' through wires'
                });
            }
        }

        // ---- floating pins
        pinAt.forEach((entries, k) => {
            const [px, py] = k.split(',').map(Number);
            if (onAnySeg(px, py) || entries.length > 1) return;
            const e = entries[0];
            if (mayFloat(e.part.key, e.pin.name)) return;
            findings.push({
                tag, kind: 'FLOATING PIN',
                msg: (e.part.label || e.part.key) + '.' + e.pin.name +
                     ' at (' + px + ',' + py + ') touches no wire'
            });
        });

        // ---- a supply or control pin of the triangle: the symbol leaves these two pins undrawn, 7.5 units outside its edge.
        // A wire that ends on the pin is connected in the list of nets and still leaves a gap on the page.
        parts.forEach(p => {
            if (p.key !== 'opamp') return;
            (pinsOf(p) || []).filter(pin => ['vcc', 'vee'].includes(pin.name)).forEach(pin => {
                if (!onAnySeg(pin.x, pin.y) && pinAt.get(key(pin.x, pin.y)).length < 2) return;
                const dx = p.x - pin.x, dy = p.y - pin.y, step = 7.5 * (p.scale || 1), upright = Math.abs(dy) > Math.abs(dx);
                const edge = [pin.x + (upright ? 0 : Math.sign(dx) * step), pin.y + (upright ? Math.sign(dy) * step : 0)];
                if (!onAnySeg(edge[0], edge[1])) findings.push({ tag, kind: 'SUPPLY GAP',
                    msg: (p.label || p.id || 'opamp') + '.' + pin.name + ': the wire ends at (' + pin.x + ',' + pin.y + ') and the edge of the triangle is at (' + edge + ')' });
            });
        });

        // ---- floating wire ends: only the two ENDS of a polyline can float;
        // an interior vertex is a corner and is connected by construction.
        wires.forEach(w => {
            [w[0], w[w.length - 1]].forEach(e => {
                if (pinAt.has(key(e[0], e[1]))) return;
                if (onAnySeg(e[0], e[1], w)) return;
                if (isOpen(e[0], e[1]) || inBlock(e[0], e[1]) || reachesSymbol(e, e === w[0] ? w[1] : w[w.length-2]) || onBusbar(e[0], e[1])) return;
                findings.push({
                    tag, kind: 'FLOATING WIRE',
                    msg: 'endpoint (' + e[0] + ',' + e[1] + ') lands on nothing'
                });
            });
        });

        // ---- parts wired to nothing but themselves
        parts.forEach((p, pi) => {
            const pins = pinsOf(p);
            if (!pins || pins.length < 2) return;
            const roots = new Set(pins.map(pin => uf.find(key(pin.x, pin.y))));
            const others = new Set();
            roots.forEach(r => {
                uf.groups().get(r).forEach(k => {
                    (pinAt.get(k) || []).forEach(e => { if (e.pi !== pi) others.add(e.pi); });
                });
            });
            const onOutline = (x, y) => blocks.some(b => {
                const dx = Math.abs(x - b.x), dy = Math.abs(y - b.y), w = (b.w || 80) / 2, h = (b.h || 60) / 2;
                return (dx === w && dy <= h) || (dy === h && dx <= w);
            });
            const chipEnds = new Set([...roots].filter(r => wires.some(w => [w[0], w[w.length - 1]].some(e =>
                onOutline(e[0], e[1]) && uf.find(key(e[0], e[1])) === r))));
            // One part alone, with every end led to a terminal marked open: a battery on the table.
            const allOpen = parts.length === 1 && !blocks.length && roots.size === pins.length && wires.length === pins.length &&
                [...roots].every(r => (d.opens || []).some(o => wires.some(w => [w[0], w[w.length - 1]].some(e =>
                    e[0] === o[0] && e[1] === o[1] && uf.find(key(e[0], e[1])) === r))));
            if (others.size === 0 && !allOpen && !(roots.size > 1 && chipEnds.size === roots.size)) {
                findings.push({
                    tag, kind: 'ISOLATED PART',
                    msg: (p.label || p.key) + ' at (' + p.x + ',' + p.y +
                         ') shares no net with any other part'
                });
            }
        });

        if (unknown.length) {
            findings.push({ tag, kind: 'UNKNOWN KEY', msg: [...new Set(unknown)].join(', ') });
        }

        // ---- orientation convention
        //
        // A pnp feeding a load from the positive rail needs its emitter at the
        // top, and the obvious way to get there - rotate: 180 - is a ROTATION,
        // so it also swings the base round to the right. The symbol stays a
        // valid pnp (the arrow rotates with it) but it is drawn as the mirror
        // image of how every textbook shows one, and the mirror's base tie then
        // has to wrap around the outside of both devices.
        //
        // rotate: 180 WITH mirror: true composes to a pure vertical flip:
        // emitter up, collector down, base still on the left.
        //
        // The one place for a base on the right is the left half of a mirror
        // drawn with its bases facing. There a single straight wire joins the
        // two bases, and nothing has to wrap around either device.
        const turned = p => ((p.rotate || 0) % 360 + 360) % 360 === 180;
        const facesTwin = p => parts.some(q => {
            if (q.key !== 'pnp' || !turned(q) || !q.mirror || q.y !== p.y || q.x <= p.x) return false;
            const from = p.x + 25 * (p.scale || 1), to = q.x - 25 * (q.scale || 1);
            return wires.some(w => w.slice(1).some((b, i) => w[i][1] === p.y && b[1] === p.y &&
                Math.min(w[i][0], b[0]) <= from && Math.max(w[i][0], b[0]) >= to));
        });
        parts.forEach(p => {
            if (p.key !== 'pnp') return;
            if (turned(p) && !p.mirror && !facesTwin(p)) {
                findings.push({
                    tag, kind: 'ORIENTATION',
                    msg: (p.label || 'pnp') + ' at (' + p.x + ',' + p.y + ') uses rotate:180 ' +
                         'without mirror:true, which puts its base on the right. Add ' +
                         'mirror: true for the conventional emitter-up drawing.'
                });
            }
        });
    });

    return { specs: specs.length, findings };
}

// ---------------------------------------------------------------- main

module.exports = { checkFile, checkDrawings, pinsOf };
if (require.main === module) main();
function main() {
    let files = process.argv.slice(2).filter(a => !a.startsWith('-'));
    if (!files.length) {
        files = [];
        const dir = path.join(ROOT, 'lessons');
        fs.readdirSync(dir).forEach(m => {
            const md = path.join(dir, m);
            if (!fs.statSync(md).isDirectory()) return;
            fs.readdirSync(md).forEach(f => {
                if (f.endsWith('.html')) files.push(path.join('lessons', m, f).replace(/\\/g, '/'));
            });
        });
    }

    let totalSpecs = 0, all = [];
    files.forEach(f => {
        const r = checkFile(f);
        totalSpecs += r.specs;
        all = all.concat(r.findings);
    });

    console.log(files.length + ' files, ' + totalSpecs + ' diagram() schematics');

    // Unsupported calls and unresolved coordinates must fail the audit.
    const real = all;

    const byKind = {};
    real.forEach(f => { (byKind[f.kind] = byKind[f.kind] || []).push(f); });
    Object.keys(byKind).sort().forEach(k => {
        console.log('\n' + k + ' (' + byKind[k].length + ')');
        byKind[k].slice(0, 40).forEach(f => console.log('  ' + f.tag + '\n      ' + f.msg));
        if (byKind[k].length > 40) console.log('  ... ' + (byKind[k].length - 40) + ' more');
    });

    if (!real.length) {
        console.log('\nPASS - all diagram variants resolved. Pin connections, endpoints, angles and bypass paths checked.');
        process.exit(0);
    }
    console.log('\n' + real.length + ' findings');
    process.exit(1);
}

/**
 * netlist - read a build table as a circuit.
 *
 * Why this is its own file
 * ------------------------
 * solve-dc and solve-ac must agree about what a table SAYS before they can
 * disagree about what it does. Two copies of "is this row a resistor, and what
 * is its value" would drift, and the drift would show up as one tool solving a
 * lesson the other refuses - which is exactly the kind of thing that looks like
 * a circuit problem and is not.
 *
 * Everything here is parsing. Nothing here solves anything.
 */

'use strict';

const fs = require('fs');
const path = require('path');

/** Tags out, entities to something parseable. */
const text = html => html
    .replace(/<(em|small|i)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')   // asides are prose
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;|&thinsp;/g, ' ')
    .replace(/&minus;|&#8722;|&ndash;|[\u2212\u2013]/g, '-')
    .replace(/&Omega;/g, 'ohm')
    // The entity AND the characters: a literal micro sign (U+00B5) or Greek mu
    // (U+03BC) in a Value cell otherwise falls through magnitude()'s prefix
    // class and "1 µH" reads as one henry - a million times out, silently.
    .replace(/&micro;|&mu;|[µμ]/g, 'u')
    .replace(/&amp;/g, '&')
    .replace(/&frac12;/g, '0.5')
    // A table states channel-length modulation the way the prose does, as
    // "&lambda; = 0.02". Left as an entity the trailing semicolon separates
    // the name from its value and modelFor never sees the number.
    .replace(/&lambda;/g, 'lambda')
    .replace(/&beta;/g, 'beta')
    .replace(/\s+/g, ' ')
    .trim();

const SI = { T: 1e12, G: 1e9, M: 1e6, k: 1e3, K: 1e3, m: 1e-3, u: 1e-6, n: 1e-9, p: 1e-12, f: 1e-15 };

/**
 * The leading magnitude of a Value cell.
 *
 * Deliberately takes only the FIRST number: values carry trailing notes, and
 * "20 kohm (the 2R termination - not 10 k)" must not come back as 10.
 */
function magnitude(cell) {
    const s = cell.replace(/\(.*$/, '').trim();
    const m = /(-?\d+(?:\.\d+)?)\s*([TGMkKmunpf])?\s*(ohm|F|H|V|A)?\b/.exec(s);
    if (!m) return null;
    return parseFloat(m[1]) * (m[2] ? SI[m[2]] : 1);
}

/** Node names out of one Connect cell, in the order they are named. */
function terminals(cell) {
    const s = cell.trim();
    let m;
    if ((m = /\bbetween\s+([A-Za-z0-9_+\-]+)\s+and\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'two', nodes: [m[1], m[2]] };
    }
    if ((m = /\boutput\s+([A-Za-z0-9_+\-]+)\s+to\s+([A-Za-z0-9_+\-]+)[^]*?\bsensing\s+([A-Za-z0-9_+\-]+)\s+to\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'vcvs', nodes: [m[1], m[2], m[3], m[4]] };
    }
    if ((m = /\+\s*input\s+([A-Za-z0-9_+\-]+)\s*,\s*-\s*input\s+([A-Za-z0-9_+\-]+)\s*,\s*output\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'opamp', nodes: [m[1], m[2], m[3]] };
    }
    if ((m = /\banode\s+([A-Za-z0-9_+\-]+)\s*,\s*cathode\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'diode', nodes: [m[1], m[2]] };
    }
    if ((m = /\bcollector\s+([A-Za-z0-9_+\-]+)\s*,\s*base\s+([A-Za-z0-9_+\-]+)\s*,\s*emitter\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'bjt', nodes: [m[1], m[2], m[3]] };
    }
    if ((m = /\bdrain\s+([A-Za-z0-9_+\-]+)\s*,\s*gate\s+([A-Za-z0-9_+\-]+)\s*,\s*source\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'fet', nodes: [m[1], m[2], m[3]] };
    }
    if ((m = /\bfrom\s+([A-Za-z0-9_+\-]+)\s+to\s+([A-Za-z0-9_+\-]+)/i.exec(s))) {
        return { kind: 'two', nodes: [m[1], m[2]] };
    }
    return { kind: null, nodes: [] };
}

/**
 * Device models, by the name the build tables use.
 *
 * These are ordinary SPICE parameters for ordinary parts, and they matter more
 * than the linear element values do: a bipolar stage's collector current
 * depends on Is and BF, so two simulators with different models give different
 * answers to the same table. That is a real property of the circuit rather than
 * a defect in the tool, and it is why solve-op prints the model it used and why
 * a bias point derived from it deserves a wider tolerance than a divider does.
 *
 * The quantities that are NOT model-sensitive - a V_BE near 0.65 V, a collector
 * current set by an emitter resistor and a divider, a diode clamp one drop from
 * a rail - are the ones worth putting in a SimCheck.
 */
const MODELS = {
    // The two transistors as Circuit Toy's Part row sets them (component.c, part_2n3904 and part_2n3906).
    '2N3904': { type: 'npn', Is: 4.67e-15, BF: 219, BR: 4.8, NF: 1 },
    '2N3906': { type: 'pnp', Is: 5.02e-15, BF: 150, BR: 6.5, NF: 1 },
    '2N2222': { type: 'npn', Is: 1.4e-14, BF: 200, BR: 3, NF: 1 },
    'Q2N2222':{ type: 'npn', Is: 1.4e-14, BF: 200, BR: 3, NF: 1 },
    'NPN':    { type: 'npn', Is: 1e-14, BF: 100, BR: 1, NF: 1 },
    'PNP':    { type: 'pnp', Is: 1e-14, BF: 100, BR: 1, NF: 1 },
    '1N4148': { type: 'diode', Is: 2.52e-9, N: 1.752 },
    'D1N4148':{ type: 'diode', Is: 2.52e-9, N: 1.752 },
    // Plain parts carry the start values of the parts a reader places in Circuit
    // Toy's window. Its netlist reader starts the same words at other values, and
    // readings taken from those rejected builds that were correct.
    'DIODE':  { type: 'diode', Is: 1e-12, N: 1 },
    'SCHOTTKY': { type: 'diode', Is: 1e-8, N: 1.05 },
    'MBR1060':  { type: 'diode', Is: 3.17e-5, N: 1.37 },
    // A placed Zener is almost a fixed voltage. Its Rz field only softens the
    // knee and is no series resistance, so a lab that needs one adds a resistor.
    'ZENER':  { type: 'diode', Is: 1e-12, N: 1, BV: 5.1, RZ: 0.001 },
    // The generic MOSFET is Circuit Toy's small-signal device: Vth 0.7 V,
    // Kp 110 uA/V^2, W/L 10, so K = Kp * W/L = 1.1 mA/V^2. An earlier draft
    // used a 2 V / 1 A/V^2 power-FET generic, which never turned on a cascode
    // biased the textbook way and compared the wrong device to Circuit Toy's.
    // A Value cell may state "W/L = 90"; modelFor scales K accordingly.
    // It is placed with Model on Ideal, and that model has no lambda.
    'NMOS':   { type: 'nmos', Vth: 0.7, Kp: 110e-6, WL: 10, K: 1.1e-3, lambda: 0 },
    // Its PMOS starts at Kp 50 uA/V^2, so K = 0.5 mA/V^2.
    'PMOS':   { type: 'pmos', Vth: 0.7, Kp: 50e-6, WL: 10, K: 0.5e-3, lambda: 0 }
};

/**
 * The generic families, which must lose every tie.
 *
 * Longest-first alone is not enough: ZENER and DIODE are both five characters,
 * so the tie fell to insertion order and "Zener Diode" resolved to DIODE - a
 * 0.7 V drop with no breakdown at all, in eleven tables and in two circuits
 * (m23l04, m24l01) that our solvers reported as solved. SCHOTTKY only escaped
 * this by being three characters longer.
 */
const GENERIC = new Set(['DIODE', 'NPN', 'PNP', 'NMOS', 'PMOS']);

/** Pick a model from a Value cell, or null if it names none we know. */
function modelFor(value, what) {
    const hay = (value + ' ' + what).toUpperCase();
    // Longest names first, so "D1N4148" is not matched as "DIODE"; and a named
    // part ahead of its family at equal length, so ZENER beats DIODE.
    const keys = Object.keys(MODELS).sort((a, b) =>
        (GENERIC.has(a) - GENERIC.has(b)) || (b.length - a.length));
    for (const k of keys) {
        if (hay.indexOf(k) === -1) continue;
        const m = MODELS[k];
        let out = m, name = k;
        // "NMOS, W/L = 90": geometry stated in the cell scales K for a MOSFET
        // that carries Kp. Bias voltages in a lesson are statements about
        // W/L as much as about Vth, so the table has to be able to say it.
        const wl = /W\s*\/\s*L\s*=?\s*(\d+(?:\.\d+)?)/i.exec(value);
        if (wl && m.Kp) {
            const WL = parseFloat(wl[1]);
            out = Object.assign({}, out, { WL, K: m.Kp * WL });
            name += ' W/L=' + WL;
        }
        // "NMOS, lambda = 0.02": a lesson that teaches at one channel-length
        // modulation and tabulates a part that defaults to another sends the
        // reader's hand answer and their simulation to different places.
        // m06l09 taught the mirror error at 0.02 throughout and tabulated a
        // bare NMOS, which is 0.04 - so the error came out twice what the
        // lesson's own exercises said, and nothing in either was wrong.
        const lam = /\b(?:lambda|λ)\s*=?\s*(\d+(?:\.\d+)?)/i.exec(value);
        if (lam && out.lambda !== undefined) {
            out = Object.assign({}, out, { lambda: parseFloat(lam[1]) });
            name += ' lambda=' + parseFloat(lam[1]);
        }
        // "NPN BJT, β = 400": the gain a reader types into Beta (BF).
        const beta = /(?:\bBF|\bbeta|β)\s*=\s*(\d+(?:\.\d+)?)/i.exec(value);
        if (beta && out.BF !== undefined) {
            out = Object.assign({}, out, { BF: parseFloat(beta[1]) });
            name += ' BF=' + out.BF;
        }
        // A protection threshold is an authored value, not a library default.
        const bv = /\b(?:BV\s*=?\s*)?(\d+(?:\.\d+)?)\s*V\b/i.exec(value);
        if (k === 'ZENER' && bv) {
            out = Object.assign({}, out, { BV: parseFloat(bv[1]) });
            name += ' BV=' + out.BV;
        }
        return { name, m: out };
    }
    return null;
}

const isGround = n => /^(?:ground|gnd|agnd|dgnd|0)$/i.test(n);

/**
 * Parts no linear solver has any business pretending to know the answer for.
 *
 * The short alternatives carry word boundaries on purpose. Without them "led"
 * matches inside "contro-LLED- source" and silently skips every VCVS in the
 * course, which is most of what these tools exist to solve.
 */
const NONLINEAR = new RegExp([
    'diode', 'transistor', 'mosfet', 'nmos', 'pmos', 'bjt', 'jfet', 'switch',
    'latch', '\\bgate\\b', 'flip-flop', 'counter', 'shift register', 'adder',
    '\\bmux\\b', 'decoder', 'block', 'sub-circuit', 'transmission line',
    'crystal', 'transformer', 'coupling', 'motor', 'lamp', '\\bled\\b',
    'opto', 'thermistor', 'photo', 'memristor', 'varactor', 'tunnel', '\\bujt\\b',
    '\\bmcu\\b', '\\badc\\b', '\\bdac\\b', '\\bpll\\b', '\\bvco\\b', 'real op-amp',
    'battery', '\\bfuse\\b', 'antenna', 'tri-state', 'programmable'
].join('|'), 'i');

/**
 * The DC value of a source whose description is a waveform.
 *
 * A sine sits at its offset, or at zero without one. A pulse has no single DC
 * value and is reported rather than averaged, because averaging it would quietly
 * answer a different question than the one the lesson asks.
 */
function sourceDC(value) {
    if (/\bpulse\b|\bsawtooth\b|\btriangle\b|\bpwm\b|\bpwl\b|\bclock\b|\bnoise\b|\barb\b|3-phase|\bfm\b|\bam\b/i.test(value)) {
        return { skip: 'time-varying source, no single DC value' };
    }
    const off = /\boffset\s+(-?\d+(?:\.\d+)?)\s*([TGMkKmunpf])?/i.exec(value);
    if (off) return { v: parseFloat(off[1]) * (off[2] ? SI[off[2]] : 1) };
    if (/\bsine\b/i.test(value)) return { v: 0 };            // AC only, no offset
    // "AC 1 mV for a frequency sweep" with no DC term in front of it is a
    // zero-DC stimulus; magnitude() would otherwise read the 1 mV as DC.
    if (/^\s*AC\b/i.test(value)) return { v: 0 };
    const m = magnitude(value);
    return m === null ? { skip: 'no value' } : { v: m };
}

/**
 * The AC drive amplitude of a source, for a small-signal sweep.
 *
 * "AC 1 V for a frequency sweep" and "sine 10 mV amplitude at 2.4 GHz" are both
 * one-volt-ish stimuli; a plain DC source is a short at AC, which is what a
 * zero amplitude means to the solver.
 */
function sourceAC(value) {
    let m = /\bAC\s+(\d+(?:\.\d+)?)\s*([TGMkKmunpf])?\s*[VA]?/i.exec(value);
    if (m) return { v: parseFloat(m[1]) * (m[2] ? SI[m[2]] : 1) };
    m = /\bsine\s+(-?\d+(?:\.\d+)?)\s*([TGMkKmunpf])?\s*[VA]?\s*amplitude/i.exec(value);
    if (m) return { v: parseFloat(m[1]) * (m[2] ? SI[m[2]] : 1) }; // the sign is the phase
    if (/\bpulse\b|\bsawtooth\b|\btriangle\b|\bpwm\b|\bpwl\b|\bclock\b|\barb\b/i.test(value)) {
        return { skip: 'time-varying source: an AC sweep needs a sinusoidal stimulus' };
    }
    return { v: 0 };                                          // DC only: a short
}

/** Every build table in one file, as arrays of [part, what, value, connect]. */
function tablesIn(src) {
    const out = [];
    const tRe = /<table\b[^>]*>([\s\S]*?)<\/table>/gi;
    let tm;
    while ((tm = tRe.exec(src))) {
        const body = tm[1];
        if (!/<th[^>]*>\s*Part\s*<\/th>/i.test(body)) continue;
        if (!/<th[^>]*>\s*Connect\s*<\/th>/i.test(body)) continue;
        const rows = [];
        const rRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
        let rm;
        while ((rm = rRe.exec(body))) {
            const cells = [];
            const cRe = /<td\b[^>]*>([\s\S]*?)<\/td>/gi;
            let cm;
            while ((cm = cRe.exec(rm[1]))) cells.push(text(cm[1]));
            if (cells.length >= 4) rows.push(cells);
        }
        if (rows.length >= 2) out.push(rows);
    }
    return out;
}

/**
 * Rows to typed parts, or a reason this table cannot be solved linearly.
 *
 * `mode` is 'dc' or 'ac' and changes only how sources are read.
 */
function parse(rows, mode) {
    const parts = [];
    // Semiconductors are solvable in 'op' mode by Newton-Raphson, and simply
    // out of scope for the two linear ones.
    const SEMI = /diode|transistor|mosfet|nmos|pmos|\bbjt\b|darlington|\bujt\b|jfet/i;
    const SWITCHED = /switch|latch|\bgate\b|flip-flop|counter|shift register|adder|\bmux\b|decoder|block|sub-circuit|transmission line|crystal|transformer|coupling|motor|lamp|opto|memristor|\bmcu\b|\badc\b|\bdac\b|\bpll\b|\bvco\b|antenna|tri-state|programmable/i;

    for (const [part, what, value, connect] of rows) {
        // Decide what the part IS before reading its terminals. A BJT's
        // "collector a, base b, emitter c" is not a form terminals() parses, and
        // reporting that as an unparsed row buries the real reason.
        // 'ss' is the small-signal mode solve-ac uses to sweep a transistor
        // amplifier: semiconductors kept (to be linearised about the solve-op
        // point), reactive parts kept, sources read for their AC amplitude.
        const semi = (mode === 'op' || mode === 'ss') && SEMI.test(what) && !SWITCHED.test(what);
        if (!semi && (NONLINEAR.test(what) || /real op-?amp/i.test(value))) {
            return { error: 'nonlinear or switched part: ' + part + ' (' + what + ')' };
        }
        if ((mode === 'op' || mode === 'ss') && SWITCHED.test(what)) {
            return { error: 'switched or behavioural part: ' + part + ' (' + what + ')' };
        }
        if (/op-?amp/i.test(what) && /open loop|comparator/i.test(value)) {
            return { error: 'open-loop comparator: ' + part };
        }

        const t = terminals(connect);
        if (!t.kind) return { error: 'unparsed row: ' + part };
        const mag = magnitude(value);

        if (/resistor/i.test(what)) {
            if (!mag) return { error: 'no resistance for ' + part };
            parts.push({ type: 'R', part, n: t.nodes, v: mag });
        } else if (/capacitor/i.test(what)) {
            if (mode === 'ac' || mode === 'ss') {
                if (!mag) return { error: 'no capacitance for ' + part };
                parts.push({ type: 'C', part, n: t.nodes, v: mag });
            } else parts.push({ type: 'open', part, n: t.nodes });
        } else if (/inductor/i.test(what)) {
            if (mode === 'ac' || mode === 'ss') {
                if (!mag) return { error: 'no inductance for ' + part };
                parts.push({ type: 'L', part, n: t.nodes, v: mag });
            } else parts.push({ type: 'short', part, n: t.nodes });
        } else if (/voltage source/i.test(what)) {
            const s = (mode === 'ac' || mode === 'ss') ? sourceAC(value) : sourceDC(value);
            if (s.skip) return { error: s.skip + ': ' + part };
            parts.push({ type: 'V', part, n: t.nodes, v: s.v });
        } else if (/current source/i.test(what)) {
            const s = (mode === 'ac' || mode === 'ss') ? sourceAC(value) : sourceDC(value);
            if (s.skip) return { error: s.skip + ': ' + part };
            parts.push({ type: 'I', part, n: t.nodes, v: s.v });
        } else if (/vcvs|controlled source/i.test(what)) {
            if (t.kind !== 'vcvs') return { error: 'controlled source not in "output A to B, sensing C to D" form: ' + part };
            if (mag === null) return { error: 'no gain for ' + part };
            parts.push({ type: 'E', part, n: t.nodes, v: mag });
        } else if (/op-?amp/i.test(what)) {
            if (t.kind !== 'opamp') return { error: 'op-amp terminals not recognised: ' + part };
            parts.push({ type: 'OA', part, n: t.nodes });
        } else if (semi) {
            const mod = modelFor(value, what);
            if (!mod) return { error: 'no model for ' + part + ' ("' + value + '")' };
            const want = { diode: 'diode', bjt: 'bjt', fet: 'fet' }[t.kind];
            if (!want) return { error: 'semiconductor terminals not recognised: ' + part };
            const kindOf = { diode: 'diode', npn: 'bjt', pnp: 'bjt', nmos: 'fet', pmos: 'fet' }[mod.m.type];
            if (kindOf !== want) {
                return { error: part + ' is wired as a ' + want + ' but its model "' + mod.name + '" is a ' + kindOf };
            }
            parts.push({ type: 'SEMI', part, n: t.nodes, model: mod.m, modelName: mod.name });
        } else {
            return { error: 'unknown part type: ' + part + ' (' + what + ')' };
        }
    }
    if (!parts.length) return { error: 'no parts' };
    // Every node voltage is measured from somewhere. A table that names no
    // ground has no reference, its MNA matrix is singular, and gmin quietly
    // regularises it into one arbitrary member of a family of solutions - so
    // the solver reports an operating point and a residual near zero for a
    // circuit that does not have one. m15l06 came back "solved" that way, with
    // a four-cell pack floating symmetrically about zero, until Circuit Toy's
    // solver refused it outright and was right to.
    if (!parts.some(p => p.n.some(isGround))) return { error: 'no ground node: nothing to measure from' };
    return { parts };
}

/** Number the non-ground nodes. */
function nodeIndex(parts) {
    const idx = new Map();
    parts.forEach(p => p.n.forEach(n => {
        if (isGround(n) || idx.has(n)) return;
        idx.set(n, idx.size);
    }));
    return idx;
}

function walk(dir, out) {
    fs.readdirSync(dir, { withFileTypes: true }).forEach(e => {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p, out);
        else if (e.name.endsWith('.html')) out.push(p);
    });
    return out;
}

module.exports = { text, magnitude, terminals, isGround, NONLINEAR, sourceDC, sourceAC, tablesIn, parse, nodeIndex, walk, SI, MODELS, modelFor };

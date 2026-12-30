// A small stand-in for the OfflineAudioContext of a browser, so that Node can measure the instruments with the desk of synth-measure.js. It goes sample by sample, with the filter formulas of the Web Audio standard. tools/test-synth-lab.js uses it.
// Left out: the four-fold sampling of the wave shaper, compressors and everything that the instruments do not use. node tools/test-synth-lab.js --browser measures the same sounds in a real browser.
// const { start } = require('./fixtures/small-audio.js'); const run = start(); await run(set => Desk.below(set, 300), {})
// start(files, { block: 128 }) plays a browser that needs 128 samples more for each round of a loop with a delay line, as Edge does. offline(Context) can return another OfflineAudioContext, for example a broken one.
const fs = require('fs'), path = require('path'), vm = require('vm'), ROOT = path.join(__dirname, '..', '..'), TAU = 2 * Math.PI, OVERSHOOT = 1.179;     // so much a browser lowers its sawtooth
class Param {
    constructor(ctx, value) { this.ctx = ctx; this.held = value; this.inputs = []; this.events = []; this.run = null; }
    get value() { return this.held; } set value(v) { this.held = v; this.run = null; }
    put(e) { let i = this.events.length; while (i && this.events[i - 1].t > e.t) i--; this.events.splice(i, 0, e); return this; }
    setValueAtTime(v, t) { return this.put({ kind: 'set', v, t }); }
    setTargetAtTime(v, t, slow) { return this.put({ kind: 'aim', v, t, keep: Math.exp(-1 / this.ctx.sampleRate / slow) }); }
    linearRampToValueAtTime(v, t) { return this.put({ kind: 'ramp', v, t }); }
    cancelScheduledValues(t) { this.events = this.events.filter(e => e.t < t); return this; }
    tick(now) {
        while (this.events.length && this.events[0].kind !== 'ramp' && this.events[0].t <= now + 1e-9) { const e = this.events.shift(); if (e.kind === 'set') { this.held = e.v; this.run = null; } else this.run = e; }
        const next = this.events[0];
        if (next && next.kind === 'ramp') { const left = Math.round((next.t - now) * this.ctx.sampleRate); if (left <= 0) { this.held = next.v; this.events.shift(); this.run = null; } else this.held += (next.v - this.held) / left; }
        else if (this.run) this.held = this.run.v + (this.held - this.run.v) * this.run.keep;
    }
    at(n) { let v = this.held; if (this.inputs.length) for (const i of this.inputs) v += i.at(n); return v; }
}
class Node {
    constructor(ctx, run) { this.ctx = ctx; this.inputs = []; this.n = -1; this.v = 0; this.run = run; ctx.nodes.push(this); }
    connect(to, out, input) { if (to.ports) to.ports[input || 0].push(this); else to.inputs.push(this); return to; }
    disconnect(from) { if (from) from.inputs = from.inputs.filter(n => n !== this); else for (const n of this.ctx.nodes) n.inputs = n.inputs.filter(m => m !== this); }
    sum(n) { let v = 0; for (const i of this.inputs) v += i.at(n); return v; }
    at(n) { if (this.n !== n) { this.n = n; this.v = this.run(n); } return this.v; }
    start() { this.on = true; } stop() {}
}
/* The sawtooth of the standard rises through 0 at the start. The small correction at its edge takes the mirror tones away. */
const edge = (p, step) => p < step ? (p /= step, p + p - p * p - 1) : p > 1 - step ? (p = (p - 1) / step, p * p + p + p + 1) : 0;
class Context {
    constructor(channels, length, rate) { if (typeof channels === 'object') ({ numberOfChannels: channels, length, sampleRate: rate } = channels); Object.assign(this, { channels, length, sampleRate: rate, nodes: [], params: [], delays: [], stops: [], now: 0 }); this.destination = { inputs: [], ports: null }; }
    get currentTime() { return this.now / this.sampleRate; }
    param(v) { const p = new Param(this, v); this.params.push(p); return p; }
    createGain() { const g = this.param(1), n = new Node(this, k => !n.inputs.length || (g.held === 0 && this.calm(g)) ? 0 : n.sum(k) * g.at(k)); n.gain = g; return n; }
    /* A gain of 0 that nothing moves lets nothing through, so what stands in front of it need not be worked out. Where something changes in the middle of the sound (suspend), everything is worked out. */
    calm(p) { return !this.stops.length && !p.inputs.length && !p.events.length && !p.run; }
    createConstantSource() { const o = this.param(1), n = new Node(this, k => n.on ? o.at(k) : 0); n.offset = o; return n; }
    createOscillator() {
        let turn = 0, cents = 0, by = 1; const f = this.param(440), tune = this.param(0), n = new Node(this, k => {
            if (!n.on) return 0; const d = tune.at(k); if (d !== cents) { cents = d; by = Math.pow(2, d / 1200); } const step = f.at(k) * by / this.sampleRate, p = (turn + 0.5) % 1;
            const v = n.type === 'sine' ? Math.sin(TAU * turn) : n.type === 'triangle' ? 1 - 4 * Math.abs(((turn + 0.25) % 1) - 0.5) : (2 * p - 1 - edge(p, step)) / OVERSHOOT; turn = (turn + step) % 1; return v;
        }); n.frequency = f; n.detune = tune; n.type = 'sine'; return n;
    }
    createBuffer(c, length) { const data = Array.from({ length: c }, () => new Float32Array(length)); return { length, getChannelData: i => data[i] }; }
    createBufferSource() { const n = new Node(this, k => { if (!n.on || !n.buffer) return 0; const x = n.buffer.getChannelData(0); return n.loop ? x[k % x.length] : k < x.length ? x[k] : 0; }); return n; }
    createDelay(most = 1) {
        const block = this.block || 0, held = new Float32Array(block || 1), leads = (from, to, seen = new Set()) => from === to || (!seen.has(from) && (seen.add(from), from.inputs.some(i => leads(i, to, seen)))); let back = null;
        const size = Math.ceil(most * this.sampleRate) + 2, line = new Float32Array(size), t = this.param(0), n = new Node(this, k => { const d = Math.max(0, Math.min(most, t.at(k)) * this.sampleRate), whole = Math.floor(d), rest = d - whole, get = i => !i ? n.sum(k) : k - i < 0 ? 0 : line[(k - i) % size]; return (1 - rest) * get(whole) + rest * get(whole + 1); }); n.delayTime = t;
        n.write = k => { back = back || n.inputs.filter(i => leads(i, n)); let v = n.sum(k); if (block && back.length) { const late = back.reduce((s, i) => s + i.at(k), 0); v += held[k % block] - late; held[k % block] = late; } line[k % size] = v; }; this.delays.push(n); return n;
    }
    createWaveShaper() { const n = new Node(this, k => { const c = n.curve, at = (Math.max(-1, Math.min(1, n.sum(k))) + 1) / 2 * (c.length - 1), i = Math.min(c.length - 2, Math.floor(at)); return c[i] + (at - i) * (c[i + 1] - c[i]); }); return n; }
    createChannelMerger(c) { const n = new Node(this, () => 0); n.ports = Array.from({ length: c }, () => []); return n; }
    createBiquadFilter() {
        let f0 = NaN, d0 = NaN, q0 = NaN, g0 = NaN, b, a, x1 = 0, x2 = 0, y1 = 0, y2 = 0; const f = this.param(350), q = this.param(1), lift = this.param(0), tune = this.param(0), rate = this.sampleRate;
        const n = new Node(this, k => {
            const f1 = f.at(k), d1 = tune.at(k), Q = q.at(k), G = lift.at(k);
            if (f1 !== f0 || d1 !== d0 || Q !== q0 || G !== g0) {
                f0 = f1; d0 = d1; q0 = Q; g0 = G; const F = f1 * Math.pow(2, d1 / 1200), w = TAU * Math.min(F, rate / 2) / rate, c = Math.cos(w), s = Math.sin(w), A = Math.pow(10, G / 40), al = s / 2 / (n.type === 'lowpass' || n.type === 'highpass' ? Math.pow(10, Q / 20) : Q);
                switch (n.type) {
                    case 'lowpass': b = [(1 - c) / 2, 1 - c, (1 - c) / 2]; a = [1 + al, -2 * c, 1 - al]; break;
                    case 'highpass': b = [(1 + c) / 2, -1 - c, (1 + c) / 2]; a = [1 + al, -2 * c, 1 - al]; break;
                    case 'bandpass': b = [al, 0, -al]; a = [1 + al, -2 * c, 1 - al]; break;
                    case 'allpass': b = [1 - al, -2 * c, 1 + al]; a = [1 + al, -2 * c, 1 - al]; break;
                    case 'peaking': b = [1 + al * A, -2 * c, 1 - al * A]; a = [1 + al / A, -2 * c, 1 - al / A]; break;
                    case 'highshelf': { const sh = s / 2 * Math.SQRT2, r = 2 * Math.sqrt(A) * sh; b = [A * (A + 1 + (A - 1) * c + r), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - r)]; a = [A + 1 - (A - 1) * c + r, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - r]; break; }
                    default: throw new Error('filter ' + n.type);
                }
            }
            const x = n.sum(k), y = (b[0] * x + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0]; x2 = x1; x1 = x; y2 = y1; y1 = y; return y;
        }); Object.assign(n, { frequency: f, Q: q, gain: lift, detune: tune, type: 'lowpass' }); return n;
    }
    suspend(t) { return { then: go => { this.stops.push([Math.round(t * this.sampleRate / 128) * 128, go]); return { then() {} }; } }; }
    resume() {}
    async startRendering() {
        const out = Array.from({ length: this.channels }, () => new Float32Array(this.length)), merge = this.destination.inputs.find(n => n.ports);
        for (let k = 0; k < this.length; k++) {
            this.now = k; for (const [at, go] of this.stops) if (at === k) go();
            const t = k / this.sampleRate; for (const p of this.params) if (p.events.length || p.run) p.tick(t);
            for (let c = 0; c < this.channels; c++) { let v = 0; for (const n of merge ? merge.ports[c] : this.destination.inputs) v += n.at(k); out[c][k] = v; }
            /* Writing one line can wake the line in front of it, so this goes on until no line is left. */
            if (this.stops.length) for (const d of this.delays) d.at(k);
            for (let more = true; more;) { more = false; for (const d of this.delays) if (d.n === k && d.full !== k) { d.full = k; d.write(k); more = true; } }
        }
        return { numberOfChannels: this.channels, length: this.length, getChannelData: i => out[i] };
    }
}
/* The page of the test: the circuits, the instruments and the measuring desk. files may replace one of them. run(f, x) calls f there, as page.evaluate does in a browser. */
function start(files = {}, { block = 0, offline = c => c } = {}) {
    const box = { console, setTimeout, clearTimeout, OfflineAudioContext: offline(class extends Context { get block() { return block; } }), Float32Array, Math }; box.window = box; vm.createContext(box);
    for (const f of ['assets/component-models.js', 'assets/synth-circuits.js', 'assets/synth-lab.js', 'tools/fixtures/synth-measure.js']) vm.runInContext(files[path.basename(f)] || fs.readFileSync(path.join(ROOT, f), 'utf8'), box, { filename: f });
    return async (f, x) => { const made = await vm.runInContext('(' + f + ')', box)(x); return made === undefined ? made : JSON.parse(JSON.stringify(made)); };
}
module.exports = { start };

/**
 * UsbPlugs: eight USB plugs and their sockets in millimeters, for Module 36.
 *
 * Outlines, places of the contacts and the table of what fits come from the USB
 * standards (the pages are in the sources of lessons 36-1 and 36-2). Small parts
 * inside a plug are simplified. tools/test-usb-lessons.js has the same sizes and
 * tables typed a second time and measures the drawings.
 *
 *   UsbPlugs.PLUGS, SOCKETS    outline, holes or tongue, and contacts of each plug and socket
 *   UsbPlugs.pair(plug, socket) whether they fit, and which contacts touch
 *   UsbPlugs.jobOf(plug, name) what a contact does: power, ground, data, fast, id or only
 *   UsbPlugs.plugFace(id, at, k, lit), socketFace(...)   a face from the front, k units for 1 mm
 *   UsbPlugs.icon(id)          a small picture of a plug for a button
 */
const UsbPlugs = (() => {
    const box = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h], [-w / 2, h]];
    const row = (names, x, step, y, w, h) => names.map((name, i) => ({ name: String(name), x: x + i * step, y, w, h }));
    const rowA = ['A12', 'A11', 'A10', 'A9', 'A8', 'A7', 'A6', 'A5', 'A4', 'A3', 'A2', 'A1'], rowB = ['B1', 'B2', 'B3', 'B4', 'B5', 'B6', 'B7', 'B8', 'B9', 'B10', 'B11', 'B12'];
    const square = (top, dy) => [...row([1, 2], -1.25, 2.5, top + 0.25, 0.9, 0.5), ...row([4, 3], -1.25, 2.5, top + dy, 0.9, 0.5)];
    const flat = [...row([4], -3.5, 0, 2.15, 1, 0.45), ...row([3, 2], -1, 2, 2.15, 1, 0.45), ...row([1], 3.5, 0, 2.15, 1, 0.45)];

    /* x runs to the right and y down. x = 0 is the middle of the main part, and y = 0 is the top edge. Plugs and sockets are seen from their front.
       `lines` is the name in two short lines, for narrow drawings. */
    const PLUGS = {
        a: { name: 'USB 2 type A', lines: ['USB 2', 'type A'], kind: 'flat', outline: box(12, 4.5), r: 0.64, holes: [[-5.68, 0.32, 11.36, 1.95]], contacts: flat },
        fa: { name: 'USB 3 type A', lines: ['USB 3', 'type A'], kind: 'flat', outline: box(12, 4.5), r: 0.64, holes: [[-5.68, 0.32, 11.36, 1.95]], contacts: [...flat, ...row([5, 6, 7, 8, 9], -4, 2, 1.35, 0.55, 0.7)] },
        b: { name: 'USB 2 B', lines: ['USB 2', 'B'], kind: 'square', outline: [[-2.54, 0], [2.54, 0], [4, 1.46], [4, 7.26], [-4, 7.26], [-4, 1.46]], r: 0.4, holes: [[-2.92, 1.98, 5.83, 3.29]], contacts: square(1.98, 3.04) },
        fb: { name: 'USB 3 B', lines: ['USB 3', 'B'], kind: 'square', outline: [[-3.195, 0], [3.195, 0], [3.195, 3.71], [4, 4.76], [4, 10.44], [-4, 10.44], [-4, 4.76], [-3.195, 3.71]], r: 0.5, holes: [[-2.8, 0.4, 5.6, 1.5], [-2.92, 5.16, 5.83, 3.29]], contacts: [...square(5.16, 3.04), ...row([9, 8, 7, 6, 5], -2, 1, 1.6, 0.55, 0.7)] },
        mini: { name: 'Mini-B', lines: ['Mini-B'], kind: 'mini', outline: [[-3.4, 0], [3.4, 0], [3.4, 1.08], [2.835, 1.65], [2.835, 3], [-2.835, 3], [-2.835, 1.65], [-3.4, 1.08]], r: 0.25, holes: [[-2.3, 0.6, 4.6, 1.3]], contacts: row([5, 4, 3, 2, 1], -1.6, 0.8, 1.35, 0.4, 0.7) },
        micro: { name: 'USB 2 Micro-B', lines: ['USB 2', 'Micro-B'], kind: 'micro', outline: [[-3.425, 0], [3.425, 0], [3.425, 1.03], [2.65, 1.8], [-2.65, 1.8], [-3.425, 1.03]], r: 0.25, holes: [[-1.8, 0.35, 3.6, 1]], contacts: row([5, 4, 3, 2, 1], -1.3, 0.65, 0.85, 0.35, 0.7) },
        fmicro: { name: 'USB 3 Micro-B', lines: ['USB 3', 'Micro-B'], kind: 'micro', outline: [[-8.775, 0], [3.425, 0], [3.425, 1.03], [2.65, 1.8], [-2.65, 1.8], [-3.425, 1.03], [-3.425, 0.55], [-4.625, 0.55], [-4.625, 1.8], [-8.775, 1.8]], r: 0.2, holes: [[-1.8, 0.35, 3.6, 1], [-8.4, 0.35, 3.4, 1]], contacts: [...row([5, 4, 3, 2, 1], -1.3, 0.65, 0.85, 0.35, 0.7), ...row([10, 9, 8, 7, 6], -8, 0.65, 0.85, 0.35, 0.7)] },
        oval: { name: 'oval', lines: ['oval'], kind: 'oval', outline: box(8.25, 2.4), r: 1.2, holes: [[-3.4, 0.55, 6.8, 1.3]], contacts: [...row(rowA, -2.75, 0.5, 0.62, 0.3, 0.55), ...row(rowB, -2.75, 0.5, 1.78, 0.3, 0.55).filter(c => c.name !== 'B6' && c.name !== 'B7')] }
    };

    /* The contacts of a socket are the mirror image of the plug that fits it. */
    const mirror = contacts => contacts.map(c => Object.assign({}, c, { x: -c.x }));
    const SOCKETS = {
        a: { outline: box(12.5, 5.12), r: 0.64, tongue: [[-5.55, 0.64, 11.1, 1.84]], gap: 0.31 },
        fa: { outline: box(12.5, 5.12), r: 0.64, tongue: [[-5.55, 0.64, 11.1, 1.84]], gap: 0.31 },
        b: { outline: [[-2.595, 0], [2.595, 0], [4.225, 1.63], [4.225, 7.78], [-4.225, 7.78], [-4.225, 1.63]], r: 0.4, tongue: [[-2.8, 2.3, 5.6, 3.18]], gap: 0.26 },
        fb: { outline: [[-3.295, 0], [3.295, 0], [3.295, 3.56], [4.225, 4.49], [4.225, 10.8], [-4.225, 10.8], [-4.225, 4.49], [-3.295, 3.56]], r: 0.5, tongue: [[-2.8, 0.6, 5.6, 1.1], [-2.8, 5.32, 5.6, 3.18]], gap: 0.18 },
        mini: { outline: [[-3.45, 0], [3.45, 0], [3.45, 1.15], [2.935, 1.7], [2.935, 3.1], [-2.935, 3.1], [-2.935, 1.7], [-3.45, 1.15]], r: 0.25, tongue: [[-2, 0.8, 4, 0.8]], gap: 0.05 },
        micro: { outline: [[-3.45, 0], [3.45, 0], [3.45, 1.05], [2.7, 1.85], [-2.7, 1.85], [-3.45, 1.05]], r: 0.25, tongue: [[-1.75, 0.3, 3.5, 0.6]], gap: 0.025 },
        fmicro: { outline: [[-3.45, 0], [8.8, 0], [8.8, 1.85], [4.6, 1.85], [4.6, 0.88], [3.6, 0.88], [2.7, 1.85], [-2.7, 1.85], [-3.45, 1.05]], r: 0.2, tongue: [[-1.75, 0.3, 3.5, 0.6], [5.03, 0.3, 3.35, 0.6]], gap: 0.025 },
        oval: { outline: box(8.34, 2.56), r: 1.28, tongue: [[-3.345, 0.93, 6.69, 0.7]], gap: 0.08 }
    };
    for (const [id, s] of Object.entries(SOCKETS)) { s.kind = PLUGS[id].kind; s.name = PLUGS[id].name; s.lines = PLUGS[id].lines; s.contacts = mirror(PLUGS[id].contacts).map(c => Object.assign(c, { y: c.y + s.gap })); }
    // The oval socket has contacts in all 24 places.
    SOCKETS.oval.contacts = mirror([...row(rowA, -2.75, 0.5, 0.7, 0.3, 0.55), ...row(rowB, -2.75, 0.5, 1.86, 0.3, 0.55)]);
    const span = outline => { const xs = outline.map(p => p[0]), ys = outline.map(p => p[1]); return { x0: Math.min(...xs), x1: Math.max(...xs), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) }; };

    /* Which plug goes into which socket: Table 5-1 of the USB 3.1 legacy specification, and Table 4-1 of the Micro-USB specification for Mini-B. */
    const TAKES = { a: ['a', 'fa'], fa: ['a', 'fa'], b: ['b'], fb: ['b', 'fb'], mini: ['mini'], micro: ['micro'], fmicro: ['micro', 'fmicro'], oval: ['oval'] };
    function pair(plug, socket) {
        const p = span(PLUGS[plug].outline), s = span(SOCKETS[socket].outline), fits = TAKES[socket].includes(plug), partners = SOCKETS[socket].contacts.map(c => c.name);
        return { fits, big: p.w > s.w || p.h > s.h, touch: fits ? PLUGS[plug].contacts.map(c => c.name).filter(name => partners.includes(name)) : [] };
    }

    /* Tables 5-2, 5-3 and 5-4 of the legacy specification, and Figure 2-2 of the USB Type-C specification for the oval plug. */
    const FOUR = { 1: 'power', 2: 'data', 3: 'data', 4: 'ground', 5: 'fast', 6: 'fast', 7: 'ground', 8: 'fast', 9: 'fast' };
    const FIVE = { 1: 'power', 2: 'data', 3: 'data', 4: 'id', 5: 'ground', 6: 'fast', 7: 'fast', 8: 'ground', 9: 'fast', 10: 'fast' };
    const BOTH = { 1: 'ground', 2: 'fast', 3: 'fast', 4: 'power', 5: 'only', 6: 'data', 7: 'data', 8: 'only', 9: 'power', 10: 'fast', 11: 'fast', 12: 'ground' };
    const jobOf = (id, name) => id === 'oval' ? BOTH[name.slice(1)] : (['a', 'fa', 'b', 'fb'].includes(id) ? FOUR : FIVE)[name];

    // ---------- Drawing ----------
    const f = v => Math.round(v * 100) / 100, LIT = () => GridArt.INK.warn;
    /* A closed outline with round corners. at(x, y) turns millimeters into places on the drawing. */
    function outlinePath(points, r, at) {
        const n = points.length, toward = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), k = Math.min(r, d / 2) / d; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; }, s = p => at(p[0], p[1]).map(f).join(' ');
        return points.map((p, i) => `${i ? 'L' : 'M'} ${s(toward(p, points[(i + n - 1) % n]))} Q ${s(p)} ${s(toward(p, points[(i + 1) % n]))}`).join(' ') + ' Z';
    }
    const place = (ox, oy, k, flip) => (x, y) => [ox + (flip ? -x : x) * k, oy + y * k];
    const bar = ([x, y, w, h], at, k, o) => { const a = at(x, y), b = at(x + w, y); return GridArt.rect(Math.min(a[0], b[0]), a[1], w * k, h * k, Object.assign({ r: 0 }, o)); };
    const contact = (c, at, k, o, least = 0) => { const w = Math.max(c.w * k, least), h = Math.max(c.h * k, least), [x, y] = at(c.x, c.y); return GridArt.rect(x - w / 2, y - h / 2, w, h, Object.assign({ r: 0 }, o)); };
    function plugFace(id, at, k, lit = []) {
        const p = PLUGS[id], K = GridArt.INK;
        return GridArt.path(outlinePath(p.outline, p.r, at), { fill: '#24364f', color: K.steel, width: 1.4, mark: 'plug-' + id }) + p.holes.map(h => bar(h, at, k, { fill: K.bg })).join('') +
            p.contacts.map(c => { const on = lit.includes(c.name); return contact(c, at, k, { fill: on ? LIT() : '#7d90a6', mark: on ? 'lit-' + id : 'contact-' + id }, on ? 1.9 : 0); }).join('');
    }
    function socketFace(id, at, k, lit = []) {
        const s = SOCKETS[id];
        return GridArt.path(outlinePath(s.outline, s.r, at), { fill: '#05080d', color: GridArt.INK.steel, width: 1.3, mark: 'socket-' + id }) + s.tongue.map(t => bar(t, at, k, { fill: '#2c3d55' })).join('') +
            s.contacts.map(c => { const on = lit.includes(c.name); return contact(c, at, k, { fill: on ? LIT() : '#6b7f96', mark: on ? 'touch-' + id : 'contact-' + id }, on ? 1.9 : 0); }).join('');
    }
    const icon = (id, w = 60, h = 48, m = 4.4) => { const s = span(PLUGS[id].outline); return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true">${plugFace(id, place(w / 2 - (s.x0 + s.x1) / 2 * m, h / 2 - s.h / 2 * m, m), m)}</svg>`; };

    return { PLUGS, SOCKETS, IDS: Object.keys(PLUGS), TAKES, pair, jobOf, span, place, outlinePath, plugFace, socketFace, icon };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = { UsbPlugs };

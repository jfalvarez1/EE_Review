/**
 * AD Framework - Analog Design Learning Platform Core
 * Provides: numeric parsing, signal generation, canvas plotting, state management
 */

const AD = (() => {
    // ===== STORAGE NAMESPACE =====
    const STORAGE_PREFIX = 'AD_course_v1.';

    function ns(key) {
        return STORAGE_PREFIX + key;
    }

    // ===== COMPLETION TRACKING =====
    function getProgress() {
        const saved = window.CourseStorage.readObject(ns('progress'));
        const progress = { lessons: Object.create(null), exercises: Object.create(null),
            checklists: Object.create(null) };
        for (const kind of Object.keys(progress)) {
            const entries = saved[kind];
            if (!entries || typeof entries !== 'object' || Array.isArray(entries)) continue;
            for (const key of Object.keys(entries)) {
                if (['__proto__', 'constructor', 'prototype'].includes(key)) continue;
                const value = entries[key];
                if (kind === 'exercises') {
                    if (value && typeof value === 'object' && !Array.isArray(value)) {
                        progress[kind][key] = { solved: value.solved === true,
                            attempts: Number.isSafeInteger(value.attempts) && value.attempts >= 0
                                ? value.attempts : 0 };
                    }
                } else if (typeof value === 'boolean') progress[kind][key] = value;
            }
        }
        return progress;
    }

    function saveProgress(progress) {
        return window.CourseStorage.write(ns('progress'), JSON.stringify(progress));
    }

    function isLessonDone(moduleId, lessonId) {
        const key = `m${moduleId}l${lessonId}`;
        return getProgress().lessons[key] === true;
    }

    function toggleLessonDone(moduleId, lessonId) {
        const key = `m${moduleId}l${lessonId}`;
        const progress = getProgress();
        progress.lessons[key] = !progress.lessons[key];
        saveProgress(progress);
        return progress.lessons[key];
    }

    // Progress is stored under lesson and question, such as 'm29l1:ex1'. Older visits stored
    // the plain name 'ex1', so that record is still read when there is no newer one.
    function exerciseRecord(progress, exerciseId) {
        const saved = progress.exercises[exerciseId] ||
            progress.exercises[String(exerciseId).replace(/^m\d+l\d+:/, '')];
        return saved ? { solved: saved.solved, attempts: saved.attempts } : { solved: false, attempts: 0 };
    }

    function getExerciseState(exerciseId) {
        return exerciseRecord(getProgress(), exerciseId);
    }

    function setExerciseSolved(exerciseId) {
        const progress = getProgress();
        progress.exercises[exerciseId] = exerciseRecord(progress, exerciseId);
        progress.exercises[exerciseId].solved = true;
        saveProgress(progress);
    }

    function incrementExerciseAttempts(exerciseId) {
        const progress = getProgress();
        progress.exercises[exerciseId] = exerciseRecord(progress, exerciseId);
        progress.exercises[exerciseId].attempts++;
        saveProgress(progress);
        return progress.exercises[exerciseId].attempts;
    }

    function isChecklistItemDone(lessonKey, itemKey) {
        const key = `${lessonKey}-${itemKey}`;
        const progress = getProgress();
        return progress.checklists[key] === true;
    }

    function toggleChecklistItem(lessonKey, itemKey) {
        const key = `${lessonKey}-${itemKey}`;
        const progress = getProgress();
        progress.checklists[key] = !progress.checklists[key];
        saveProgress(progress);
        return progress.checklists[key];
    }

    function getLastVisited() {
        return window.CourseStorage.read(ns('lastVisited')) || null;
    }

    function setLastVisited(path) {
        return window.CourseStorage.write(ns('lastVisited'), path);
    }

    // ===== TEKTRONIX OSCILLOSCOPE COLORS =====
    // Based on Tektronix MSO series color scheme
    const TEK_COLORS = {
        ch1: '#FFD700',      // Yellow (Channel 1) - Amber/Gold
        ch2: '#00BFFF',      // Cyan/Deep Sky Blue (Channel 2)
        ch3: '#FF69B4',      // Hot Pink/Magenta (Channel 3)
        ch4: '#32CD32',      // Lime Green (Channel 4)
        ref: '#FF6B6B',      // Reference/Error signals
        math: '#FF8C00',     // Math channel (Dark Orange)
        ideal: 'rgba(255, 255, 255, 0.3)',  // Ideal/expected waveforms
        grid: 'rgba(255, 255, 255, 0.08)',  // Grid lines
        gridBright: 'rgba(255, 255, 255, 0.25)',  // Center crosshairs
        text: 'rgba(255, 255, 255, 0.8)',   // Text labels

        // Colour names, because that is what nineteen lessons across modules
        // 3, 5 and 12 actually ask for - TEK.yellow, TEK.red, TEK.green,
        // TEK.cyan - and none of them existed. Reading a missing key gives
        // undefined, and assigning undefined to ctx.strokeStyle is a SILENT
        // no-op: canvas keeps whatever colour was set last. So those plots
        // were not drawing in the wrong colour, they were drawing every trace
        // in the same colour, and a two-trace plot became one indistinct
        // shape. Nothing threw and nothing logged, which is why it survived.
        //
        // Defined as aliases rather than new values so a lesson mixing
        // TEK.ch1 with TEK.yellow still gets one consistent palette.
        yellow: '#FFD700',                  // = ch1
        cyan: '#00BFFF',                    // = ch2
        magenta: '#FF69B4',                 // = ch3
        green: '#32CD32',                   // = ch4
        red: '#FF6B6B',                     // = ref
        orange: '#FF8C00',                  // = math
        white: 'rgba(255, 255, 255, 0.8)',  // = text
        bg: '#0d1117'                       // the canvas ground drawGrid fills
    };

    // Array of channel colors for multi-trace plots
    const TEK_CHANNEL_COLORS = [
        TEK_COLORS.ch1,   // CH1 - Yellow
        TEK_COLORS.ch2,   // CH2 - Cyan
        TEK_COLORS.ch3,   // CH3 - Pink
        TEK_COLORS.ch4,   // CH4 - Green
        TEK_COLORS.math,  // Math - Orange
        TEK_COLORS.ref    // Ref - Red
    ];

    // ===== NUMERIC PARSING =====
    const SUFFIX_MULTIPLIERS = {
        'T': 1e12, 't': 1e12,
        'G': 1e9, 'g': 1e9,
        'M': 1e6,
        'k': 1e3, 'K': 1e3,
        '': 1,
        'm': 1e-3,
        'u': 1e-6, 'U': 1e-6, 'µ': 1e-6,
        'n': 1e-9, 'N': 1e-9,
        'p': 1e-12, 'P': 1e-12,
        'f': 1e-15, 'F': 1e-15
    };

    // A trailing unit symbol, stripped before the engineering suffix is read.
    // Longest alternatives first so "ohm" wins over "m"-as-a-letter and "Hz"
    // over a bare "z". Deliberately excludes K: in this course "4K7" means kilo
    // far more often than kelvin. C and J are read, so "50nC" and "5mJ" work.
    const UNIT_SUFFIX = /(ohms?|Ohms?|OHMS?|Hz|HZ|hz|dB|dBm|VA|var|\u00B0C|[VAFHWSsCJ\u03A9\u2126%\u00B0])$/;

    const withoutCommas = s => s.replace(/^([-+]?)([1-9]\d{0,2}(?:,\d{3})+)(?![\d,])/, (all, sign, digits) => sign + digits.replace(/,/g, ''));

    function parseNumValue(raw) {
        // The long minus, the Greek mu and the mark inside V/µs, as the lessons print them.
        raw = (raw ?? '').toString().replace(/\u2060/g, '').trim().replace(/\u2212/g, '-').replace(/\u03bc/g, '\u00b5');
        if (!raw) return NaN;

        // 1,000 and 22,500 as the solutions print them. 1,5 stays unreadable.
        raw = withoutCommas(raw);

        // Handle scientific notation directly
        const sciMatch = raw.match(/^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i);
        if (sciMatch) return Number(raw);

        // Base 16, before the C or F at its end is taken for a unit.
        if (/^0x[0-9a-f]+$/i.test(raw)) return Number(raw);

        // Strip one trailing unit so "3.3V", "50pF", "1us", "4mA" and "10kohm"
        // all parse. Lessons routinely ship defaults written that way, and
        // without this every such field reads NaN and its calculator refuses
        // to run. The SI multiplier is left in place for the match below.
        const body = raw.replace(UNIT_SUFFIX, '').trim();
        if (!body) return NaN;

        const sciBody = body.match(/^[-+]?(\d+(\.\d*)?|\.\d+)(e[-+]?\d+)?$/i);
        if (sciBody) return Number(body);

        // 4k7 and 2u2: the prefix stands where the decimal point would.
        const infix = body.match(/^([-+]?\d+)([GMkKmµunp])(\d{1,3})$/);
        if (infix) return Number(infix[1] + '.' + infix[3]) * SUFFIX_MULTIPLIERS[infix[2]];

        // Handle engineering suffix
        const engMatch = body.match(/^([-+]?[\d.]+)\s*([TtGgMkKmµuUnNpPfF]?)\s*$/);
        if (!engMatch) return Number(body);

        const num = Number(engMatch[1]);
        const suffix = engMatch[2];
        const mult = SUFFIX_MULTIPLIERS[suffix] ?? 1;
        return num * mult;
    }

    /**
     * Read a numeric input by element id.
     *
     * Lesson calculators overwhelmingly do `AD.num('x').toFixed(2)`, so any
     * NaN escaping this function surfaces to the reader as a literal "NaN"
     * in the results panel. Two guards prevent that:
     *
     *   1. A blank or unparseable field falls back to the value the lesson
     *      shipped with (the HTML `value` attribute), then to `min`. Clearing
     *      a box therefore shows the default result rather than NaN.
     *   2. The result is clamped to the field's declared min/max. Typing a
     *      negative resistance no longer produces an infinite gain, and a
     *      slider dragged to an endpoint stays inside the modelled range.
     *
     * Both are deliberate: this is a study guide, so a plausible in-range
     * number teaches more than an error string. Callers that genuinely need
     * to detect an empty field should read `.value` themselves.
     *
     * A unit printed beside the box may be typed too. In a box marked "ps",
     * "50 ps" is 50, and in one marked "bits", "12 bits" is 12. The unit can
     * also stand in brackets at the end of the label above the box.
     *
     * Some calculators divide by the value, so 0 cannot work there. They name
     * the number to use instead of 0. Write AD.num('x', 12) and not
     * AD.num('x') || 12, because then the page says which number it uses.
     */
    function num(id, insteadOfZero) {
        const el = document.getElementById(id);
        if (!el) return NaN;

        // The page puts an invisible mark into V/√Hz, see assets/unit-spaces.js.
        const plain = text => String(text ?? '').replace(/\u2060/g, '').trim();
        const typed = withoutCommas(plain(el.value).replace(/\u2212/g, '-')), beside = el.nextSibling, label = el.previousElementSibling;
        const unit = beside && beside.nodeType === 3 && plain(beside.textContent) ||
            (label && label.tagName === 'LABEL' && /\(([^()\s]+)\)\s*$/.exec(plain(label.textContent)) || [])[1] || '';
        const bare = unit && typed.endsWith(unit) ? parseNumValue(typed.slice(0, -unit.length)) : NaN;
        // "1.5 A" in a box marked mA is 1500.
        const other = /^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*([^\d\s.].*)$/i.exec(typed), got = other && unitParts(tidyUnit(other[2])), box = unit && unitParts(tidyUnit(unit));
        const scaled = got && box && box[0] !== 1 && got[1] === box[1] ? Number(other[1]) * got[0] / box[0] : NaN;
        const asked = isFinite(bare) ? bare : isFinite(scaled) ? scaled : parseNumValue(el.value);
        let v = asked;
        if (!isFinite(v)) v = parseNumValue(el.defaultValue);
        if (!isFinite(v)) v = parseNumValue(el.getAttribute('min'));
        if (!isFinite(v)) return NaN;
        const swapZero = () => { if (v === 0 && insteadOfZero !== undefined) v = insteadOfZero; };
        swapZero();

        const lo = parseNumValue(el.getAttribute('min'));
        const hi = parseNumValue(el.getAttribute('max'));
        if (isFinite(lo) && v < lo) v = lo;
        if (isFinite(hi) && v > hi) v = hi;
        swapZero();
        if (el.type !== 'range') sayUsed(el, v === asked ? '' : (el.validity?.badInput || typed && !isFinite(asked) ? 'Could not read this' : !typed ? 'Empty' :
            asked === 0 && insteadOfZero !== undefined ? '0 does not work here' : 'Out of range') + '. The result uses ' + usedText(el, v) + '.');
        return v;
    }

    // The number as the lesson writes it, or in engineering notation.
    function usedText(el, v) {
        const written = [el.defaultValue, el.getAttribute('min'), el.getAttribute('max')].find(s => s && parseNumValue(s) === v);
        return written || fmt(v);
    }

    // A short note behind the box and its unit. It goes away when the box is right again.
    const usedNotes = new WeakMap();
    function sayUsed(el, text) {
        let note = usedNotes.get(el);
        if (!note) {
            const beside = el.nextSibling, last = beside && beside.nodeType === 3 ? beside : el;
            if (!text || !last.parentNode) return;
            note = document.createElement('span');
            note.className = 'used-note';
            note.setAttribute('role', 'status');
            last.parentNode.insertBefore(note, last.nextSibling);
            usedNotes.set(el, note);
        }
        if (note.textContent !== text) note.textContent = text;
    }

    function clamp(x, a, b) {
        return Math.max(a, Math.min(b, x));
    }

    const PREFIXES = [[1e12, 'T'], [1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p'], [1e-15, 'f']];

    // A number and its prefix. Four digits are enough for a reading: 1.592 k, 10 k, 384.6 µ.
    // Pass decimals only where numbers side by side need the same ones, such as 10.000 M and 10.004 M.
    function fmtParts(x, decimals) {
        if (!isFinite(x)) return ['—', ''];
        if (x === 0) return ['0', ''];
        x *= 1 + 1e-12; // Float error may put 21.875 a hair below the half. It still rounds up.
        const short = v => decimals === undefined ? String(Number(v.toPrecision(4))) : v.toFixed(decimals);
        let at = PREFIXES.findIndex(([size]) => Math.abs(x) >= size);
        // Rounding can reach the next prefix: 999.96 Hz is 1 kHz.
        if (at > 0 && Math.abs(short(x / PREFIXES[at][0])) >= 1000) at--;
        return at < 0 ? [decimals === undefined ? Number(x.toPrecision(4)).toExponential() : x.toExponential(decimals), ''] : [short(x / PREFIXES[at][0]), PREFIXES[at][1]];
    }

    function fmt(x, decimals) {
        return fmtParts(x, decimals).join('');
    }

    /**
     * Plain thousands-separated integer.
     *
     * fmt() collapses to engineering notation, which is right for component
     * values (100n, 4.7k) and wrong for a current you are about to compare
     * against a breaker rating: 1339 A became "1k A". Use this for amps, volts
     * and MW where the digits are the point.
     */
    function fmtInt(x) {
        if (!isFinite(x)) return '\u2014';
        return Math.round(x).toLocaleString('en-US');
    }

    // "1.592 kHz". The space does not break, so the unit stays on the line of its number.
    function fmtUnit(x, unit, decimals) {
        const [number, prefix] = fmtParts(x, decimals);
        return number === '—' || !unit ? number + prefix : number + '\u00a0' + prefix + unit;
    }

    // Keeps the unit on the line of its number in a text written with plain spaces. Tags stay as they are.
    const BEFORE_UNIT = /(<[^>]*>)|(\d) (?=(?:[GMTkmµμnpf]?(?:V|A|W|Ω|Hz|F|H|s|S|J|T|C|N|Pa|K|m|g|VA|Wh|Ah|eV|bps|SPS)(?:pp|p|rms|RMS)?|dB[a-zA-Z]{0,2}|°[CF]|ppm|bits?|min|h|rpm|mil)(?![A-Za-z]))/g;
    const keepUnits = html => String(html).replace(BEFORE_UNIT, (all, tag, digit) => tag || digit + '\u00a0');

    // Backwards-compatible helper used by many lessons.
    // Signature: formatValue(value, unit, decimals?)
    function formatValue(x, unit, decimals) {
        return fmtUnit(x, unit || '', decimals);
    }

    // ===== VALIDATION =====
    function checkRange(value, lo, hi) {
        if (!isFinite(value)) return { ok: false, msg: 'Enter a number' };
        if (value < lo) return { ok: false, msg: `Too low (min ${fmt(lo)})` };
        if (value > hi) return { ok: false, msg: `Too high (max ${fmt(hi)})` };
        return { ok: true, msg: 'OK' };
    }

    function checkTolerance(value, expected, tolerancePct = 0.05) {
        if (!isFinite(value)) return { ok: false, msg: 'Enter a number' };
        const margin = Math.abs(expected * tolerancePct);
        const diff = Math.abs(value - expected);
        if (diff <= margin) {
            return { ok: true, msg: 'Correct!' };
        }
        if (!expected) return { ok: false, msg: 'Not quite' };
        if (Math.abs(value + expected) <= margin) return { ok: false, msg: 'Right number, wrong sign' };
        const pctOff = ((value - expected) / expected * 100).toFixed(1);
        return { ok: false, msg: `Off by ${pctOff}%` };
    }

    // ===== TYPED ANSWERS =====
    // A box that asks for mA must take "8", "8 mA", "0.008 A" and "8000 µA".
    // parseNumValue alone turns "8 mA" into 0.008, which is right for a
    // calculator that works in amps and wrong for a box that works in mA.
    const ANSWER_UNITS = ['Ω', 'Hz', 'V', 'A', 'W', 'VA', 'F', 'H', 's', 'S', 'J', 'C', 'm', 'g', 'T', 'Wh', 'Ah', 'b/s', 'V/s', 'W/m²', 'B'];

    // Phones drop the capitals: "5 v", "0.008 a". A letter that is also a
    // prefix or another unit (f, h, c, s) keeps its case.
    const LOOSE_UNITS = { v: 'V', a: 'A', w: 'W', j: 'J', hz: 'Hz', HZ: 'Hz', va: 'VA', wh: 'Wh', ah: 'Ah', 'v/s': 'V/s' };

    const UNIT_WORDS = [[/bytes?$/i, 'B'], [/sec(onds?)?$/i, 's'], [/volts?$/i, 'V'], [/amp(ere)?s?$/i, 'A'], [/watts?$/i, 'W'], [/hertz$/i, 'Hz'], [/farads?$/i, 'F'], [/^lux$/i, 'lx'], [/^dollars?$/i, '$'], [/henr(y|ies|ys)$/i, 'H'],
        [/^milli(?=.)/i, 'm'], [/^micro(?=.)/i, 'u'], [/^nano(?=.)/i, 'n'], [/^pico(?=.)/i, 'p'], [/^kilo(?=.)/i, 'k'], [/^mega(?=.)/i, 'M'], [/^giga(?=.)/i, 'G']];

    function tidyUnit(unit) {
        const plain = part => UNIT_WORDS.reduce((u, [word, symbol]) => u.replace(word, symbol), part.trim());
        return String(unit || '').split(/\sper\s|\//i).map(plain).join('/').replace(/[\u00b5\u03bc]/g, 'u').replace(/\u2126|ohms?/gi, 'Ω')
            .replace(/[\s\u00b0]/g, '').replace(/m\^?2$/, 'm²').replace(/deg(rees?)?(?=[CF]?$)/i, '')
            .replace(/(bps|bits?\/s)$/i, 'b/s').replace(/^mb\/s$/, 'Mb/s').replace(/^x$/i, '×').replace(/^v\/v$/i, 'V/V').replace(/^mhz$/, 'MHz')
            .replace(/^K(?=\/)/, 'C').replace(/^K(?=.)/, 'k').replace(/A\/V$/, 'S');
    }

    // "kHz" is [1000, 'Hz']. Null when the unit is not a prefix on a known unit.
    function unitParts(unit) {
        const base = u => ANSWER_UNITS.includes(u) ? u : LOOSE_UNITS[u];
        if (base(unit)) return [1, base(unit)];
        const scale = SUFFIX_MULTIPLIERS[unit[0]];
        return scale && base(unit.slice(1)) ? [scale, base(unit.slice(1))] : null;
    }

    /**
     * Every number a typed answer can mean, in the unit its box asks for.
     * "8m" in an mA box is 8 mA. "1k" there may be 1000 mA or 1 kA, so both come
     * back. A unit of another quantity ("8 V" in an mA box) gives NaN.
     */
    function answerReadings(raw, unit) {
        const text = String(raw ?? '').replace(/\u2060/g, '').trim().replace(/^\$\s*/, '').replace(/[\u2212\u2013]/g, '-').replace(/\u03bc/g, '\u00b5')
            .replace(/^([-+]?)([1-9]\d{0,2}(?:,\d{3})+)(?![\d,])/, (all, sign, digits) => sign + digits.replace(/,/g, ''))
            .replace(/\s*[x\u00d7*]\s*10\s*\^\s*\(?([-+]?\d+)\)?/i, 'e$1')
            .replace(/^([-+]?\d*)R(\d+)$/, '$1.$2').replace(/(\d)\s*R$/, '$1')
            .replace(/^([-+]?\d+)([GMkKm\u00b5unp])(\d{1,3})(?![\d.])/, '$1.$3$2');
        const typed = text.match(/^([-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)\s*(\D.*)$/i);
        if (!typed) return [parseNumValue(text)];
        const value = Number(typed[1]);
        const got = tidyUnit(typed[2]);
        const wanted = [tidyUnit(unit), tidyUnit(String(unit || '').trim().split(/\s+/)[0])];
        // A byte is 8 bits, so MB/s is never Mb/s.
        const same = w => w === got || (w && !/b\/s$/i.test(w) && w[0] === got[0] && w.toLowerCase() === got.toLowerCase());
        if (!got || wanted.some(same)) return [value];
        const from = unitParts(got), to = unitParts(wanted[1]);
        if (from && to && from[1].toLowerCase() === to[1].toLowerCase()) return [value * from[0] / to[0]];
        const prefix = SUFFIX_MULTIPLIERS[got];
        if (prefix && to) return prefix > 1 && to[0] < 1 ? [value * prefix, value * prefix / to[0]] : [value * prefix / to[0]];
        if (from && to || /^dB/.test(got) && unit && !wanted[0].startsWith(got)) return [NaN];
        return [parseNumValue(text)];
    }

    // What to say about an entry that gives no number in the box's unit.
    function unreadMessage(raw, unit) {
        if (!/\d/.test(raw)) return 'Enter a number';
        return 'Could not read your entry. Type only the number, with a point for decimals.' + (unit ? ` Unit: ${unit}.` : '');
    }

    // Grade typed text against an answer, on the reading nearest to it.
    function checkAnswerText(raw, unit, expected, tolerancePct) {
        const readings = answerReadings(raw, unit).filter(isFinite);
        if (!readings.length) return { ok: false, msg: unreadMessage(raw, unit) };
        const off = v => Math.abs(v - expected);
        return checkTolerance(readings.reduce((a, b) => off(b) < off(a) ? b : a), expected, tolerancePct);
    }

    // ===== UI HELPERS =====
    function setStatus(id, ok, text) {
        const el = document.getElementById(id);
        if (!el) return;
        el.textContent = text;
        el.className = ok ? 'status-ok' : 'status-bad';
        el.style.color = ok ? 'var(--ok)' : 'var(--bad)';
    }

    function setText(id, txt) {
        const el = document.getElementById(id);
        if (el) el.textContent = txt;
    }

    function setHtml(id, html) {
        const el = document.getElementById(id);
        if (el) el.innerHTML = html;
    }

    async function copyToClipboard(text) {
        try {
            await navigator.clipboard.writeText(text);
            return true;
        } catch (e) {
            // Fallback for older browsers
            const ta = document.createElement('textarea');
            ta.value = text;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            try {
                document.execCommand('copy');
                return true;
            } catch (e2) {
                return false;
            } finally {
                document.body.removeChild(ta);
            }
        }
    }

    // ===== WAVEFORM GENERATORS =====
    function genSine({ N, dt, f, amp = 1, off = 0, phase = 0 }) {
        const out = new Array(N);
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            out[i] = off + amp * Math.sin(2 * Math.PI * f * t + phase);
        }
        return out;
    }

    function genStep({ N, t0 = 0, dt, lo = 0, hi = 1 }) {
        const out = new Array(N);
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            out[i] = (t < t0) ? lo : hi;
        }
        return out;
    }

    function genSquare({ N, dt, f, amp = 1, off = 0, duty = 0.5 }) {
        const out = new Array(N);
        const period = 1 / f;
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            const phase = (t % period) / period;
            out[i] = off + (phase < duty ? amp : -amp);
        }
        return out;
    }

    function genTriangle({ N, dt, f, amp = 1, off = 0 }) {
        const out = new Array(N);
        const period = 1 / f;
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            const phase = (t % period) / period;
            // Triangle: rise from -1 to 1 in first half, fall in second
            const tri = phase < 0.5
                ? 4 * phase - 1
                : 3 - 4 * phase;
            out[i] = off + amp * tri;
        }
        return out;
    }

    function genSawtooth({ N, dt, f, amp = 1, off = 0 }) {
        const out = new Array(N);
        const period = 1 / f;
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            const phase = (t % period) / period;
            out[i] = off + amp * (2 * phase - 1);
        }
        return out;
    }

    function genPulse({ N, dt, tStart, tWidth, lo = 0, hi = 1 }) {
        const out = new Array(N);
        for (let i = 0; i < N; i++) {
            const t = i * dt;
            out[i] = (t >= tStart && t < tStart + tWidth) ? hi : lo;
        }
        return out;
    }

    function genNoise({ N, vrms = 1 }) {
        const out = new Array(N);
        for (let i = 0; i < N; i++) {
            // Box-Muller transform for Gaussian
            const u = Math.max(1e-12, Math.random());
            const v = Math.random();
            const n = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
            out[i] = n * vrms;
        }
        return out;
    }

    // ===== SIGNAL PROCESSING =====
    function rcLowpass(x, dt, tau) {
        const a = dt / (tau + dt);
        const y = new Array(x.length);
        let acc = x[0];
        for (let i = 0; i < x.length; i++) {
            acc = acc + a * (x[i] - acc);
            y[i] = acc;
        }
        return y;
    }

    function rcHighpass(x, dt, tau) {
        const lp = rcLowpass(x, dt, tau);
        const y = new Array(x.length);
        for (let i = 0; i < x.length; i++) {
            y[i] = x[i] - lp[i];
        }
        return y;
    }

    function applySlew(samples, dt, slewRate) {
        const out = new Array(samples.length);
        out[0] = samples[0];
        const maxDy = slewRate * dt;
        for (let i = 1; i < samples.length; i++) {
            const dy = samples[i] - out[i - 1];
            out[i] = out[i - 1] + clamp(dy, -maxDy, maxDy);
        }
        return out;
    }

    function applyClip(samples, lo, hi) {
        return samples.map(v => clamp(v, lo, hi));
    }

    function addNoise(samples, vrms) {
        const noise = genNoise({ N: samples.length, vrms });
        return samples.map((v, i) => v + noise[i]);
    }

    function addOffset(samples, offset) {
        return samples.map(v => v + offset);
    }

    function scale(samples, gain) {
        return samples.map(v => v * gain);
    }

    function invert(samples) {
        return samples.map(v => -v);
    }

    function differentiate(samples, dt) {
        const out = new Array(samples.length);
        out[0] = 0;
        for (let i = 1; i < samples.length; i++) {
            out[i] = (samples[i] - samples[i - 1]) / dt;
        }
        return out;
    }

    function integrate(samples, dt, initial = 0) {
        const out = new Array(samples.length);
        out[0] = initial;
        for (let i = 1; i < samples.length; i++) {
            out[i] = out[i - 1] + samples[i] * dt;
        }
        return out;
    }

    // ===== CANVAS PLOTTING =====
    function drawGrid(ctx, w, h, divX = 10, divY = 8, bgColor = '#0d1117', centre = true) {
        // Clear and fill with dark background
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = bgColor;
        ctx.fillRect(0, 0, w, h);
        ctx.save();

        // Minor grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;

        for (let i = 0; i <= divX; i++) {
            const x = Math.floor(i * w / divX) + 0.5;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }

        for (let j = 0; j <= divY; j++) {
            const y = Math.floor(j * h / divY) + 0.5;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // Center crosshairs (brighter), unless the plot's centre means nothing
        if (centre) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.beginPath();
        ctx.moveTo(w / 2, 0);
        ctx.lineTo(w / 2, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, h / 2);
        ctx.lineTo(w, h / 2);
        ctx.stroke();
        }

        ctx.restore();
    }

    // ===== CANVAS DIAGRAM HELPERS =====
    // For drawing block diagrams, flowcharts, timing diagrams

    /**
     * Draw a rounded rectangle
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} x - Top-left x
     * @param {number} y - Top-left y
     * @param {number} w - Width
     * @param {number} h - Height
     * @param {number} r - Corner radius
     * @param {Object} options - Style options
     */
    function roundRect(ctx, x, y, w, h, r = 6, options = {}) {
        const { fill = null, stroke = null, lineWidth = 2 } = options;
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fill();
        }
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }
    }

    /**
     * Draw an arrow from (x1,y1) to (x2,y2)
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} x1 - Start x
     * @param {number} y1 - Start y
     * @param {number} x2 - End x
     * @param {number} y2 - End y
     * @param {Object} options - Style options
     */
    function drawArrow(ctx, x1, y1, x2, y2, options = {}) {
        const { color = '#fff', lineWidth = 2, headSize = 10 } = options;
        const angle = Math.atan2(y2 - y1, x2 - x1);

        ctx.save();
        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = lineWidth;

        // Line
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        // Arrowhead
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headSize * Math.cos(angle - Math.PI / 6), y2 - headSize * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - headSize * Math.cos(angle + Math.PI / 6), y2 - headSize * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }

    /**
     * Draw a diamond (for flowchart decisions)
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} cx - Center x
     * @param {number} cy - Center y
     * @param {number} size - Diamond size (corner to corner)
     * @param {Object} options - Style options
     */
    function drawDiamond(ctx, cx, cy, size, options = {}) {
        const { fill = null, stroke = null, lineWidth = 2 } = options;
        const half = size / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy - half);
        ctx.lineTo(cx + half, cy);
        ctx.lineTo(cx, cy + half);
        ctx.lineTo(cx - half, cy);
        ctx.closePath();
        if (fill) {
            ctx.fillStyle = fill;
            ctx.fill();
        }
        if (stroke) {
            ctx.strokeStyle = stroke;
            ctx.lineWidth = lineWidth;
            ctx.stroke();
        }
    }

    /**
     * Draw a digital signal waveform (for timing diagrams)
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} x - Start x
     * @param {number} y - Baseline y (low level)
     * @param {Array} data - Array of 0/1 values
     * @param {Object} options - Style options
     */
    function drawDigitalSignal(ctx, x, y, data, options = {}) {
        const { bitWidth = 40, highOffset = -30, color = '#00FFFF', lineWidth = 2 } = options;
        const highY = y + highOffset;
        const lowY = y;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();

        let currentY = data[0] ? highY : lowY;
        ctx.moveTo(x, currentY);

        data.forEach((bit, i) => {
            const xPos = x + i * bitWidth;
            const targetY = bit ? highY : lowY;

            // Vertical transition if level changed
            if (targetY !== currentY) {
                ctx.lineTo(xPos, targetY);
                currentY = targetY;
            }
            // Horizontal to next bit
            ctx.lineTo(xPos + bitWidth, currentY);
        });

        ctx.stroke();
        ctx.restore();
    }

    /**
     * Draw a block diagram box with label
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} x - Top-left x
     * @param {number} y - Top-left y
     * @param {number} w - Width
     * @param {number} h - Height
     * @param {string} label - Text label
     * @param {Object} options - Style options
     */
    function drawBlock(ctx, x, y, w, h, label, options = {}) {
        const {
            fill = 'rgba(30, 40, 50, 0.9)',
            stroke = '#00FFFF',
            textColor = '#fff',
            fontSize = 12,
            radius = 6,
            lineWidth = 2
        } = options;

        roundRect(ctx, x, y, w, h, radius, { fill, stroke, lineWidth });

        ctx.save();
        ctx.fillStyle = textColor;
        ctx.font = `${fontSize}px ui-sans-serif, system-ui, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, x + w / 2, y + h / 2);
        ctx.restore();
    }

    // Round values from lo to hi for ticks and grid lines, at most `most` steps apart: 1, 2, 2.5 or 5 times a power of ten.
    // A log axis gets one tick for each decade, or 1, 2 and 5 where it covers less than two decades.
    function axisTicks(lo, hi, most, log = false) {
        const out = [], near = 1e-9;
        // Zero has no place on a log axis, and an axis without a width has no ticks.
        if (!(hi > lo) || log && !(lo > 0)) return out;
        if (log) {
            const steps = Math.log10(hi / lo) < 2 ? [1, 2, 5] : [1];
            for (let k = Math.floor(Math.log10(lo) + near); k <= Math.log10(hi) + near; k++) {
                for (const m of steps) {
                    const v = Number((m * 10 ** k).toPrecision(12));
                    if (v >= lo * (1 - near) && v <= hi * (1 + near)) out.push(v);
                }
            }
            return out.length > 1 ? out : axisTicks(lo, hi, most);
        }
        const raw = (hi - lo) / most, p = 10 ** Math.floor(Math.log10(raw) + near);
        const step = p * [1, 2, 2.5, 5, 10].find(m => m * p >= raw * (1 - near));
        for (let k = Math.ceil(lo / step - near); k * step <= hi + step * near; k++) out.push(Number((k * step).toPrecision(12)));
        return out;
    }

    const AXIS_PREFIXES = [[1e9, 'G'], [1e6, 'M'], [1e3, 'k'], [1, ''], [1e-3, 'm'], [1e-6, 'µ'], [1e-9, 'n'], [1e-12, 'p']];
    const axisNumber = v => String(Number(v.toPrecision(4))).replace('-', '−');

    // The ticks of a linear axis share one prefix and the title carries it: "IC (mA)" with 0, 5 and 10.
    // On a log axis each tick has its own: 1k, 10k, 100k.
    function axisScale(lo, hi, unit, log = false) {
        if (log) {
            return { unit, label: v => { const [f, p] = AXIS_PREFIXES.find(([f]) => v >= f * 0.9999) || [1, '']; return axisNumber(v / f) + p; } };
        }
        const top = Math.max(Math.abs(lo), Math.abs(hi)), plain = /^(?:V|A|W|s|Hz|Ω|F|H)$/.test(unit);
        const [f, p] = plain && AXIS_PREFIXES.find(([f]) => top >= f * (f === 1 && unit === 'V' ? 0.1 : 1)) || [1, ''];
        return { unit: p + unit, label: v => axisNumber(v / f) };
    }

    // Everything drawn until the next restore() stays inside this rectangle. A curve that leaves it is cut off there.
    function clipTo(ctx, x, y, w, h) {
        ctx.save();
        ctx.beginPath();
        ctx.rect(x, y, w, h);
        ctx.clip();
    }

    /**
     * Draw labeled axes with timing marks and units
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {number} w - Canvas width
     * @param {number} h - Canvas height
     * @param {Object} options - Axis configuration
     */
    function drawAxes(ctx, w, h, options = {}) {
        const {
            xMin = 0,
            xMax = 1,
            yMin = -1,
            yMax = 1,
            xLabel = 'Time',
            yLabel = 'Voltage',
            xUnit = 's',
            yUnit = 'V',
            xDivs = 10,
            yDivs = 8,
            xLog = false,
            yLog = false,
            margin = { left: 60, right: 20, top: 20, bottom: 35 }
        } = options;
        // The values of the grid lines and numbers. A lesson can name its own.
        const xAt = options.xTicks || axisTicks(xMin, xMax, Math.max(4, Math.round(xDivs * 0.75)), xLog);
        const yAt = options.yTicks || axisTicks(yMin, yMax, Math.max(4, Math.round(yDivs * 0.75)), yLog);
        const xScale = axisScale(xMin, xMax, xUnit, xLog), yScale = axisScale(yMin, yMax, yUnit, yLog);
        const share = (v, lo, hi, log) => log ? Math.log10(v / lo) / Math.log10(hi / lo) : (v - lo) / (hi - lo);
        const toX = v => margin.left + share(v, xMin, xMax, xLog) * plotW;
        const toY = v => margin.top + (1 - share(v, yMin, yMax, yLog)) * plotH;

        const plotW = w - margin.left - margin.right;
        const plotH = h - margin.top - margin.bottom;

        ctx.clearRect(0, 0, w, h);
        ctx.save();

        // Background for plot area
        ctx.fillStyle = 'rgba(0, 20, 0, 0.3)';
        ctx.fillRect(margin.left, margin.top, plotW, plotH);

        // Grid lines
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;

        // Vertical grid lines
        for (const v of xAt) {
            const x = toX(v);
            ctx.beginPath();
            ctx.moveTo(x, margin.top);
            ctx.lineTo(x, h - margin.bottom);
            ctx.stroke();
        }

        // Horizontal grid lines
        for (const v of yAt) {
            const y = toY(v);
            ctx.beginPath();
            ctx.moveTo(margin.left, y);
            ctx.lineTo(w - margin.right, y);
            ctx.stroke();
        }

        // Axes
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 1;

        // Y-axis
        ctx.beginPath();
        ctx.moveTo(margin.left, margin.top);
        ctx.lineTo(margin.left, h - margin.bottom);
        ctx.stroke();

        // X-axis
        ctx.beginPath();
        ctx.moveTo(margin.left, h - margin.bottom);
        ctx.lineTo(w - margin.right, h - margin.bottom);
        ctx.stroke();

        // Zero line if in range
        if (yMin < 0 && yMax > 0) {
            const y0 = toY(0);
            ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
            ctx.beginPath();
            ctx.moveTo(margin.left, y0);
            ctx.lineTo(w - margin.right, y0);
            ctx.stroke();
        }

        // Axis labels and tick marks
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '11px ui-sans-serif, system-ui, sans-serif';

        // X-axis ticks and labels
        for (const v of xAt) {
            const x = toX(v);
            ctx.textAlign = 'center';
            ctx.fillText(xScale.label(v), x, h - margin.bottom + 15);

            // Tick mark
            ctx.beginPath();
            ctx.moveTo(x, h - margin.bottom);
            ctx.lineTo(x, h - margin.bottom + 5);
            ctx.stroke();
        }

        // Y-axis ticks and labels
        for (const v of yAt) {
            const y = toY(v);
            ctx.textAlign = 'right';
            ctx.fillText(yScale.label(v), margin.left - 8, y + 4);

            // Tick mark
            ctx.beginPath();
            ctx.moveTo(margin.left - 5, y);
            ctx.lineTo(margin.left, y);
            ctx.stroke();
        }

        // Axis titles
        ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';

        // X-axis title
        ctx.textAlign = 'center';
        const named = (label, unit) => unit ? label + ' (' + unit + ')' : label;
        ctx.fillText(named(xLabel, xScale.unit), margin.left + plotW / 2, h - 5);

        // Y-axis title (rotated)
        ctx.save();
        ctx.translate(15, margin.top + plotH / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText(named(yLabel, yScale.unit), 0, 0);
        ctx.restore();

        ctx.restore();

        // Return plot area bounds for drawing data
        return {
            left: margin.left,
            top: margin.top,
            width: plotW,
            height: plotH,
            xMin, xMax, yMin, yMax,
            // Helper to convert data coordinates to canvas coordinates
            toCanvas: (x, y) => ({ x: toX(x), y: toY(y) })
        };
    }

    /**
     * Plot data on axes created by drawAxes
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Object} axes - Return value from drawAxes
     * @param {Array} xData - X values
     * @param {Array} yData - Y values
     * @param {Object} options - Line options
     */
    function plotData(ctx, axes, xData, yData, options = {}) {
        const {
            color = TEK_COLORS.ch1,  // Tektronix Yellow
            lineWidth = 2,
            label = ''
        } = options;

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();

        for (let i = 0; i < xData.length; i++) {
            const pt = axes.toCanvas(xData[i], yData[i]);
            if (i === 0) ctx.moveTo(pt.x, pt.y);
            else ctx.lineTo(pt.x, pt.y);
        }
        ctx.stroke();
        ctx.restore();

        return { color, label };
    }

    /**
     * Draw legend for multiple traces
     */
    function drawLegend(ctx, x, y, traces) {
        ctx.save();
        ctx.font = '11px ui-sans-serif, system-ui, sans-serif';

        traces.forEach((trace, i) => {
            ctx.fillStyle = trace.color;
            ctx.fillRect(x, y + i * 18 - 8, 15, 10);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
            ctx.fillText(trace.label, x + 20, y + i * 18);
        });

        ctx.restore();
    }

    /**
     * Calculate autoscale range for waveform data
     * Returns { min, max, vPerDiv } for optimal display
     */
    function autoScale(samples, targetDivs = 8, marginPct = 0.1) {
        if (!samples || samples.length === 0) {
            return { min: -1, max: 1, vPerDiv: 0.25, offset: 0 };
        }

        let min = samples[0], max = samples[0];
        for (let i = 1; i < samples.length; i++) {
            if (samples[i] < min) min = samples[i];
            if (samples[i] > max) max = samples[i];
        }

        // Add margin
        const range = max - min;
        const margin = range * marginPct;
        min -= margin;
        max += margin;

        // Calculate nice vPerDiv
        const span = max - min;
        const rawPerDiv = span / targetDivs;

        // Snap to nice values: 1, 2, 5 sequence
        const magnitude = Math.pow(10, Math.floor(Math.log10(rawPerDiv)));
        const normalized = rawPerDiv / magnitude;
        let nice;
        if (normalized <= 1) nice = 1;
        else if (normalized <= 2) nice = 2;
        else if (normalized <= 5) nice = 5;
        else nice = 10;

        const vPerDiv = nice * magnitude;
        const center = (min + max) / 2;

        return {
            min,
            max,
            vPerDiv,
            offset: center,
            span: vPerDiv * targetDivs
        };
    }

    /**
     * Draw legend box in corner (non-overlapping)
     */
    function drawLegendBox(ctx, w, h, traces, position = 'top-right') {
        ctx.save();
        ctx.font = '11px ui-sans-serif, system-ui, sans-serif';

        const lineHeight = 16;
        const padding = 8;
        const boxWidth = 80;
        const boxHeight = traces.length * lineHeight + padding * 2;

        let x, y;
        switch (position) {
            case 'top-left':
                x = 10; y = 10;
                break;
            case 'top-right':
                x = w - boxWidth - 10; y = 10;
                break;
            case 'bottom-left':
                x = 10; y = h - boxHeight - 10;
                break;
            case 'bottom-right':
            default:
                x = w - boxWidth - 10; y = h - boxHeight - 10;
        }

        // Draw semi-transparent background
        ctx.fillStyle = 'rgba(15, 22, 34, 0.85)';
        ctx.fillRect(x, y, boxWidth, boxHeight);
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
        ctx.strokeRect(x, y, boxWidth, boxHeight);

        // Draw legend entries
        traces.forEach((trace, i) => {
            const ly = y + padding + i * lineHeight + lineHeight / 2;
            ctx.fillStyle = trace.color || TEK_CHANNEL_COLORS[i];
            ctx.fillRect(x + padding, ly - 5, 12, 10);
            ctx.fillStyle = TEK_COLORS.text;
            ctx.fillText(trace.label || `CH${i + 1}`, x + padding + 18, ly + 3);
        });

        ctx.restore();
    }

    function plotWave(ctx, w, h, samples, vPerDiv, vOffset = 0, tPerDiv = null, options = {}) {
        // Default to Tektronix CH1 yellow color
        const {
            label = '',
            color = TEK_COLORS.ch1,
            lineWidth = 2,
            autoScale: doAutoScale = false,
            showClipIndicator = true,
            yUnit = 'V'
        } = options;

        // Auto-scale if requested or if vPerDiv is 'auto'
        let actualVPerDiv = vPerDiv;
        let actualOffset = vOffset;

        if (doAutoScale || vPerDiv === 'auto') {
            const scaled = autoScale(samples, 8, 0.1);
            actualVPerDiv = scaled.vPerDiv;
            actualOffset = scaled.offset;
        }

        drawGrid(ctx, w, h, 10, 8);

        const vSpan = 8 * actualVPerDiv;
        const vMin = actualOffset - vSpan / 2;
        const vMax = actualOffset + vSpan / 2;

        // Check for clipping
        let hasClipTop = false, hasClipBottom = false;
        for (let i = 0; i < samples.length; i++) {
            if (samples[i] > vMax) hasClipTop = true;
            if (samples[i] < vMin) hasClipBottom = true;
        }

        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.beginPath();

        for (let i = 0; i < samples.length; i++) {
            const x = i * (w / (samples.length - 1));
            const yV = samples[i] - actualOffset;
            let y = h / 2 - (yV / (vSpan / 2)) * (h / 2 * 0.95);

            // Clamp to canvas bounds
            y = clamp(y, 2, h - 2);

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Draw clip indicators
        if (showClipIndicator && (hasClipTop || hasClipBottom)) {
            ctx.save();
            ctx.fillStyle = 'rgba(251, 113, 133, 0.8)';
            ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';

            if (hasClipTop) {
                ctx.fillText('▲ CLIP', w - 60, 15);
            }
            if (hasClipBottom) {
                ctx.fillText('▼ CLIP', w - 60, h - 8);
            }
            ctx.restore();
        }

        // Labels
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        let info = fmtUnit(actualVPerDiv, yUnit + '/div');
        if (tPerDiv) info += '  ' + fmtUnit(tPerDiv, 's/div');
        if (doAutoScale || vPerDiv === 'auto') info += ' [AUTO]';
        ctx.fillText(info, 10, 18);
        if (label) ctx.fillText(label, 10, 36);
        ctx.restore();

        // Return the actual scale used (useful for reference)
        return { vPerDiv: actualVPerDiv, vOffset: actualOffset, clipped: hasClipTop || hasClipBottom };
    }

    /**
     * How many cycles of a periodic signal to put on screen at a frequency.
     *
     * Widgets with a frequency slider kept getting this wrong in one of two
     * opposite ways, and both make the slider useless:
     *
     *   const periods = 3; dt = periods / (freq * N);
     *       The window shrinks exactly as fast as the period, so the picture
     *       is identical at 100 Hz and at 100 kHz. The slider moves, the
     *       label changes, the waveform does not. In the worst case found
     *       (a `sin(2*PI*freq*t/freq)`) the frequency cancelled algebraically
     *       and the trace could not respond even in principle.
     *
     *   const totalTime = 2e-6;  // fixed window
     *       Cycles grow linearly with frequency and nothing stops them. At
     *       the top of a 100:1 slider that is 200 cycles across 900 px -
     *       four pixels each, which renders as a solid block, not a wave.
     *
     * What a reader expects is the middle: turn the frequency up and more
     * cycles pack in, the way they do on a scope whose timebase you have not
     * touched, but stopping before the trace stops being legible. Growth is
     * logarithmic because these sliders routinely span 100:1 or 1000:1, and
     * linear growth spends the whole useful range in the first tenth of the
     * travel.
     *
     * The cap is derived from the canvas rather than picked by eye: the thing
     * that actually decides legibility is pixels per cycle, so that is what
     * is written down. It stays honest if the canvas is ever resized.
     *
     * @param {number} freq   current frequency, any unit
     * @param {object} opts   fMin/fMax (same unit as freq, from the slider's
     *                        own min/max), widthPx, minCycles, minPxPerCycle,
     *                        or an explicit maxCycles to override the cap.
     * @returns {number} cycles to draw, always an integer >= minCycles
     */
    function cyclesForFreq(freq, opts = {}) {
        const {
            fMin, fMax,
            widthPx = 900,
            minCycles = 2,
            minPxPerCycle = 60,
            maxCycles = null
        } = opts;

        const cap = maxCycles != null
            ? Math.max(minCycles, maxCycles)
            : Math.max(minCycles + 1, Math.floor(widthPx / minPxPerCycle));

        // A degenerate or missing range means there is nothing to interpolate
        // along; show the readable minimum rather than NaN cycles.
        if (!(fMin > 0) || !(fMax > fMin) || !(freq > 0)) return minCycles;

        const t = clamp(Math.log(freq / fMin) / Math.log(fMax / fMin), 0, 1);
        return Math.max(minCycles, Math.round(minCycles + (cap - minCycles) * t));
    }

    /**
     * The same decision expressed as a time window, for widgets that build
     * their x-axis in seconds. Returns { cycles, span, dt, atCap }.
     */
    function timeWindowFor(freq, N, opts = {}) {
        const cycles = cyclesForFreq(freq, opts);
        const cap = opts.maxCycles != null
            ? opts.maxCycles
            : Math.max((opts.minCycles || 2) + 1,
                       Math.floor((opts.widthPx || 900) / (opts.minPxPerCycle || 60)));
        const span = cycles / freq;
        return { cycles, span, dt: span / N, atCap: cycles >= cap };
    }

    /**
     * Plot waveform with automatic scaling - convenience wrapper
     */
    function plotWaveAuto(ctx, w, h, samples, tPerDiv = null, options = {}) {
        return plotWave(ctx, w, h, samples, 'auto', 0, tPerDiv, { ...options, autoScale: true });
    }

    function plotMultiWave(ctx, w, h, traces, vPerDiv, vOffset = 0, tPerDiv = null, options = {}) {
        const {
            label = '',
            autoScale: doAutoScale = false,
            showClipIndicator = true,
            yUnit = 'V'
        } = options;
        // Use Tektronix oscilloscope colors by default
        const colors = TEK_CHANNEL_COLORS;

        // Auto-scale if requested
        let actualVPerDiv = vPerDiv;
        let actualOffset = vOffset;

        if (doAutoScale || vPerDiv === 'auto') {
            // Combine all samples to find global min/max
            let allSamples = [];
            traces.forEach(t => {
                if (t.samples) allSamples = allSamples.concat(Array.from(t.samples));
            });
            const scaled = autoScale(allSamples, 8, 0.1);
            actualVPerDiv = scaled.vPerDiv;
            actualOffset = scaled.offset;
        }

        drawGrid(ctx, w, h, 10, 8);

        const vSpan = 8 * actualVPerDiv;
        const vMin = actualOffset - vSpan / 2;
        const vMax = actualOffset + vSpan / 2;

        let hasClip = false;

        traces.forEach((trace, ti) => {
            const samples = trace.samples;
            ctx.save();
            ctx.strokeStyle = trace.color || colors[ti % colors.length];
            ctx.lineWidth = trace.lineWidth || 2;
            ctx.beginPath();

            for (let i = 0; i < samples.length; i++) {
                const x = i * (w / (samples.length - 1));
                const yV = samples[i] - actualOffset;
                let y = h / 2 - (yV / (vSpan / 2)) * (h / 2 * 0.95);

                // Check for clipping
                if (samples[i] > vMax || samples[i] < vMin) hasClip = true;

                // Clamp to canvas bounds
                y = clamp(y, 2, h - 2);

                if (i === 0) ctx.moveTo(x, y);
                else ctx.lineTo(x, y);
            }
            ctx.stroke();
            ctx.restore();
        });

        // Clip indicator
        if (showClipIndicator && hasClip) {
            ctx.save();
            ctx.fillStyle = 'rgba(251, 113, 133, 0.8)';
            ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
            ctx.fillText('⚠ CLIP', w - 55, 15);
            ctx.restore();
        }

        // Scale info
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        let info = fmtUnit(actualVPerDiv, yUnit + '/div');
        if (tPerDiv) info += '  ' + fmtUnit(tPerDiv, 's/div');
        if (doAutoScale || vPerDiv === 'auto') info += ' [AUTO]';
        // A dark outline round every letter, so a trace passing behind does not cut the words.
        ctx.strokeStyle = 'rgba(13, 17, 23, 0.9)';
        ctx.lineWidth = 4;
        ctx.lineJoin = 'round';
        const say = (t, x, y) => { ctx.strokeText(t, x, y); ctx.fillText(t, x, y); };
        say(info, 10, 18);
        if (label) say(label, 10, 36);

        // Legend
        traces.forEach((trace, ti) => {
            ctx.fillStyle = trace.color || colors[ti % colors.length];
            say(trace.name || `CH${ti + 1}`, 10, 56 + 16 * ti);
        });
        ctx.restore();

        // Give the responsive scope the physical samples before display clipping.
        if (ctx.scopeSamples) ctx.scopeSamples(traces, actualVPerDiv, actualOffset, tPerDiv, yUnit, label);
        return { vPerDiv: actualVPerDiv, vOffset: actualOffset, clipped: hasClip };
    }

    /**
     * Plot multiple waveforms with automatic scaling - convenience wrapper
     */
    function plotMultiWaveAuto(ctx, w, h, traces, tPerDiv = null, options = {}) {
        return plotMultiWave(ctx, w, h, traces, 'auto', 0, tPerDiv, { ...options, autoScale: true });
    }

    // Bode plot (magnitude)
    function plotBode(ctx, w, h, fData, magData, options = {}) {
        const { fMin = 1, fMax = 1e6, magMin = -60, magMax = 20, label = '' } = options;

        ctx.clearRect(0, 0, w, h);

        // Grid
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        ctx.lineWidth = 1;

        // Vertical grid (log frequency)
        const decades = Math.log10(fMax / fMin);
        for (let d = 0; d <= decades; d++) {
            const f = fMin * Math.pow(10, d);
            const x = (Math.log10(f / fMin) / decades) * w;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }

        // Horizontal grid (dB)
        const dbRange = magMax - magMin;
        const dbStep = 20;
        for (let db = magMin; db <= magMax; db += dbStep) {
            const y = h - ((db - magMin) / dbRange) * h;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }

        // 0 dB line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        const y0db = h - ((0 - magMin) / dbRange) * h;
        ctx.beginPath();
        ctx.moveTo(0, y0db);
        ctx.lineTo(w, y0db);
        ctx.stroke();

        ctx.restore();

        // Plot data
        ctx.save();
        ctx.strokeStyle = TEK_COLORS.ch1;  // Tektronix Yellow
        ctx.lineWidth = 2;
        ctx.beginPath();

        for (let i = 0; i < fData.length; i++) {
            const f = fData[i];
            const mag = magData[i];
            if (f < fMin || f > fMax) continue;

            const x = (Math.log10(f / fMin) / Math.log10(fMax / fMin)) * w;
            const y = h - ((mag - magMin) / dbRange) * h;

            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();

        // Labels
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        ctx.fillText(`${fmtUnit(fMin, 'Hz')} to ${fmtUnit(fMax, 'Hz')}`, 10, 18);
        ctx.fillText(`${magMin} dB to ${magMax} dB`, 10, 36);
        if (label) ctx.fillText(label, 10, 54);
        ctx.restore();
    }

    // Simple DFT for spectrum visualization
    function dftMag(samples, dt, nBins = 256) {
        const N = samples.length;
        const fs = 1 / dt;
        const outF = [], outM = [];
        const mean = samples.reduce((a, b) => a + b, 0) / N;

        for (let k = 0; k < nBins; k++) {
            let re = 0, im = 0;
            for (let n = 0; n < N; n++) {
                const x = samples[n] - mean;
                const ang = 2 * Math.PI * k * n / N;
                re += x * Math.cos(ang);
                im -= x * Math.sin(ang);
            }
            const mag = Math.sqrt(re * re + im * im) / N;
            outF.push(k * fs / N);
            outM.push(mag);
        }
        return { f: outF, m: outM, fs };
    }

    function plotSpectrum(ctx, w, h, f, m, options = {}) {
        const { label = '', logScale = true } = options;

        ctx.clearRect(0, 0, w, h);

        // Grid
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
        for (let i = 0; i <= 10; i++) {
            const x = i * w / 10;
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, h);
            ctx.stroke();
        }
        for (let j = 0; j <= 8; j++) {
            const y = j * h / 8;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
            ctx.stroke();
        }
        ctx.restore();

        const fMin = Math.max(1, f[1] || 1);
        const fMax = f[f.length - 1] || 1;
        const maxM = Math.max(...m.slice(1));

        ctx.save();
        ctx.strokeStyle = TEK_COLORS.ch1;  // Tektronix Yellow
        ctx.lineWidth = 2;
        ctx.beginPath();

        for (let i = 1; i < f.length; i++) {
            let x;
            if (logScale && f[i] > 0) {
                x = (Math.log10(f[i]) - Math.log10(fMin)) / (Math.log10(fMax) - Math.log10(fMin));
            } else {
                x = (f[i] - fMin) / (fMax - fMin);
            }
            const y = m[i] / maxM;
            const px = x * w;
            const py = h - y * (h * 0.92) - h * 0.04;

            if (i === 1) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();

        // Labels
        ctx.save();
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.font = '12px ui-sans-serif, system-ui, sans-serif';
        if (label) ctx.fillText(label, 10, 18);
        ctx.fillText(`${fmtUnit(fMin, 'Hz')} to ${fmtUnit(fMax, 'Hz')}`, 10, 36);
        ctx.restore();
    }

    // ===== CIRCUIT CALCULATIONS =====
    const Calc = {
        // Resistor divider
        divider(vin, r1, r2) {
            return vin * r2 / (r1 + r2);
        },

        // Parallel resistance
        parallel(...resistors) {
            const sum = resistors.reduce((acc, r) => acc + 1 / r, 0);
            return 1 / sum;
        },

        // RC time constant
        tau(r, c) {
            return r * c;
        },

        // RC cutoff frequency
        fcRC(r, c) {
            return 1 / (2 * Math.PI * r * c);
        },

        // Capacitive reactance
        Xc(f, c) {
            return 1 / (2 * Math.PI * f * c);
        },

        // Inductive reactance
        Xl(f, l) {
            return 2 * Math.PI * f * l;
        },

        // Impedance magnitude (R + jX)
        Zmag(r, x) {
            return Math.sqrt(r * r + x * x);
        },

        // dB conversion
        toDb(ratio) {
            return 20 * Math.log10(ratio);
        },

        fromDb(db) {
            return Math.pow(10, db / 20);
        },

        // Op-amp gain calculations
        invertingGain(rf, rin) {
            return -rf / rin;
        },

        nonInvertingGain(rf, rin) {
            return 1 + rf / rin;
        },

        // Transistor calculations
        icFromIb(ib, beta) {
            return ib * beta;
        },

        vceSat: 0.2, // typical saturation voltage
        vbeOn: 0.7,  // typical forward Vbe

        // Current through LED
        ledCurrent(vs, vf, r) {
            return (vs - vf) / r;
        },

        // Power calculations
        power(v, i) {
            return v * i;
        },

        powerR(i, r) {
            return i * i * r;
        },

        // LC resonance
        fResonance(l, c) {
            return 1 / (2 * Math.PI * Math.sqrt(l * c));
        },

        // Q factor
        qFactor(f0, bw) {
            return f0 / bw;
        }
    };

    // ===== PUBLIC API =====
    return {
        // Storage
        ns,
        getProgress,
        saveProgress,
        isLessonDone,
        toggleLessonDone,
        getExerciseState,
        setExerciseSolved,
        incrementExerciseAttempts,
        isChecklistItemDone,
        toggleChecklistItem,
        getLastVisited,
        setLastVisited,

        // Parsing
        parseNumValue,
        parseValue: parseNumValue,  // Alias for compatibility
        num,
        clamp,
        fmt,
        fmtInt,
        fmtUnit,
        keepUnits,
        formatValue,

        // Validation
        checkRange,
        checkTolerance,
        answerReadings,
        unreadMessage,
        checkAnswerText,

        // UI
        setStatus,
        setText,
        setHtml,
        copyToClipboard,

        // Waveforms
        genSine,
        genStep,
        genSquare,
        genTriangle,
        genSawtooth,
        genPulse,
        genNoise,

        // Signal processing
        rcLowpass,
        rcHighpass,
        applySlew,
        applyClip,
        addNoise,
        addOffset,
        scale,
        invert,
        differentiate,
        integrate,

        // Plotting
        drawGrid,
        drawAxes,
        axisTicks,
        axisScale,
        clipTo,
        plotData,
        drawLegend,
        drawLegendBox,
        autoScale,
        plotWave,
        plotWaveAuto,
        plotMultiWave,
        plotMultiWaveAuto,
        cyclesForFreq,
        timeWindowFor,
        plotBode,
        dftMag,
        plotSpectrum,

        // Diagram helpers (block diagrams, flowcharts, timing)
        roundRect,
        drawArrow,
        drawDiamond,
        drawDigitalSignal,
        drawBlock,

        // Calculations
        Calc,

        // Tektronix scope colors
        TEK_COLORS,
        TEK_CHANNEL_COLORS
    };
})();

// Expose globally
window.AD = AD;

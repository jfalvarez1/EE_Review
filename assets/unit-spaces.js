/**
 * A VALUE STAYS ON ONE LINE WITH ITS UNIT
 *
 * "50 Ω" must not end one line with 50 and start the next with Ω. The lessons
 * write an ordinary space between a number and its unit. This file turns that
 * space into a non-breaking space, in the text of a page and in everything that
 * a calculator or an exercise writes later. It also puts an invisible mark after
 * the slash of V/µs and nV/√Hz, where a browser would otherwise end a line.
 * A period or comma behind a finished formula goes into one unbreakable box with it.
 * The C arrow in SCB->AIRCR stays whole too, because a browser may end a line after its hyphen.
 * So does the number of a lesson, such as 32-5, and the name of a package, such as TO-92.
 *
 * Formulas, code, drawings and drop-down lists are left alone. A formula
 * has its own spacing, text in a drawing never wraps, and an <option> without a
 * value attribute sends its text as its value.
 */
(function (root) {
    'use strict';

    const NAMES = 'V|A|Ω|[Oo]hms?|Hz|W|F|H|s|S|J|C|T|N|m|g|K|B|b|VA|VAR|VAr|Vpp|Vrms|Vp|eV|Wh|Ah|bps|Bd|SPS|Pa|rad|cd';
    const OTHERS = '°C|°F|°|dB[A-Za-zµμ]*|ppm|ppb|pu|pf|mils?|kcmil|AWG|oz|lbs?|LSBs?|cents?|UI|FIT|FFs?|bits?|bytes?|KB|KiB|MiB|GiB|rpm|HP|lx|lux|lm|psi|baud|MIPS|mL|inch(?:es)?|ft|mi|min|h|k|M|√Hz|aF|[µμ]ε'
        // Anything with a slash, such as GSa/s, lb/ft or cal/cm².
        + '|[A-Za-zµμΩ]+\\/[A-Za-zµμ√]+';
    const UNIT = `(?:[kMGTPmµμunpfhcd]?(?:${NAMES})|${OTHERS})(?![A-Za-z0-9])`;
    const INSIDE = new RegExp(`([\\d½¼¾⁰¹²³⁴-⁹])[ \\t\\r\\n]+(?=${UNIT})`, 'g');
    const STARTS = new RegExp(`^[ \\t\\r\\n]+(?=${UNIT})`), UNIT_FIRST = new RegExp(`^${UNIT}`);
    const NUMBER_LAST = /[\d½¼¾⁰¹²³⁴-⁹]$/, NUMBER_SPACE = /([\d½¼¾⁰¹²³⁴-⁹])[ \t\r\n]+$/;
    const SLASH = /([A-Za-zµμΩ]\/)(?=[µμ√Ω])/g;
    const LESSON = /(\b\d{1,2}-)(?=\d{1,2}\b)/g;
    const PACKAGE = /(\b(?:TO|SOT|SOD|SOIC|SO|DO|QFN|DFN|TSSOP|MSOP|P?DIP|BGA)-)(?=\d)/g;
    // Text between these marks is a formula for MathJax.
    const FORMULA = /(\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\]|\$\$[\s\S]*?\$\$)/;
    const MARK_FIRST = /^[.,;:!?)%]+/;
    const LEAVE = 'script, style, noscript, pre, code, textarea, option, svg, canvas, mjx-container';

    /** The same text with an unbreakable space between each number and its unit, and no break inside a unit. */
    function join(text) {
        if (!/\d|[½¼¾]|\/[µμ√Ω]/.test(text)) return text;
        return text.split(FORMULA).map((part, i) => i % 2 ? part : part.replace(INSIDE, '$1\u00a0').replace(SLASH, '$1\u2060').replace(LESSON, '$1\u2060').replace(PACKAGE, '$1\u2060')).join('');
    }

    function fix(node) {
        let text = join(node.data);
        // The number or the unit can have its own tag: <strong>50</strong> Ω, 5.8 × 10<sup>7</sup> S/m.
        const before = node.previousSibling, after = node.nextSibling;
        if (before && STARTS.test(text) && NUMBER_LAST.test(before.textContent)) text = text.replace(STARTS, '\u00a0');
        if (after && NUMBER_SPACE.test(text) && UNIT_FIRST.test(after.textContent)) text = text.replace(NUMBER_SPACE, '$1\u00a0');
        if (text !== node.data) node.data = text;
    }

    /** MathJax has put a formula into a line. The mark behind it must not start the next line. */
    function hold(formula) {
        const text = formula.nextSibling, mark = text && text.nodeType === 3 && MARK_FIRST.exec(text.data);
        if (!mark || formula.getAttribute('display') === 'true' || formula.parentElement.closest('.math-end, svg')) return;
        const box = document.createElement('span');
        box.className = 'math-end';
        box.style.whiteSpace = 'nowrap';
        formula.before(box);
        box.append(formula, mark[0]);
        text.data = text.data.slice(mark[0].length);
    }

    /** Short code with a C arrow stays on one line. */
    function arrow(code) {
        if (code.textContent.includes('->') && code.textContent.length < 30 && !code.closest('pre')) code.style.whiteSpace = 'nowrap';
    }

    function run(start) {
        if (!start) return;
        if (start.nodeType === 1) start.querySelectorAll('code').forEach(arrow);
        if (start.nodeType === 1) (start.matches('mjx-container') ? [start] : [...start.querySelectorAll('mjx-container')]).forEach(hold);
        const host = start.nodeType === 1 ? start : start.parentElement;
        if (!host || host.closest(LEAVE)) return;
        if (start.nodeType === 3) {
            fix(start);
            // A script has filled <span></span> Ω, and the unit stands behind the tag.
            if (host.nextSibling && host.nextSibling.nodeType === 3) fix(host.nextSibling);
            return;
        }
        const walker = document.createTreeWalker(start, 5, {
            acceptNode: n => n.nodeType === 3 ? 1 : n.matches(LEAVE) ? 2 : 3
        });
        const found = [];
        while (walker.nextNode()) found.push(walker.currentNode);
        found.forEach(fix);
    }

    if (typeof module !== 'undefined' && module.exports) module.exports = { join, arrow };
    if (typeof document === 'undefined') return;
    root.UnitSpaces = { join, run };
    if (typeof MutationObserver !== 'function') return;
    run(document.body);
    new MutationObserver(records => {
        const todo = new Set();
        for (const record of records) {
            if (record.type === 'characterData') todo.add(record.target);
            else for (const node of record.addedNodes) if (node.nodeType === 1 || node.nodeType === 3) todo.add(node);
        }
        for (const node of todo) if (node.isConnected) run(node);
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
}(typeof window !== 'undefined' ? window : globalThis));

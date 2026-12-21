#!/usr/bin/env node
'use strict';

// A reader who starts Module 27 knows circuits, not the trade's abbreviations.
// Each one must be spelled out where a reader can see it, in the lesson that
// uses it first or in an earlier one (a standard's number, such as PRC-023, is a name). Text that only a screen reader gets (the
// description of a drawing) and comments in the code do not count.
//
//   node tools/test-grid-terms.js          pass or fail
//   node tools/test-grid-terms.js --list   where each one is first used and explained
const fs = require('fs'), path = require('path');
const { drawings, labels } = require('./test-grid-figures');
const DIR = path.join(path.dirname(__dirname), 'lessons', 'module-27');

const TERMS = {
    ACSR: /aluminum conductor,? steel[- ]reinforced|aluminium conductor,? steel[- ]reinforced/i,
    AEP: /American Electric Power/,
    AGC: /automatic generation control/i,
    AVR: /automatic voltage regulator/i,
    BIL: /basic (?:lightning impulse )?insulation level/i,
    CAIDI: /customer average interruption duration/i,
    CCVT: /coupling[- ]capacitor voltage transformer/i,
    CFE: /Comisi[oó]n Federal de Electricidad/,
    CT: /current transformer/i,
    DCB: /directional comparison blocking/i,
    EEA: /energy emergency alert/i,
    EHV: /extra[- ]high[- ]voltage/i,
    ELCC: /effective load[- ]carrying capability/i,
    ERCOT: /Electric Reliability Council of Texas/,
    FERC: /Federal Energy Regulatory Commission/,
    GMR: /geometric mean radius/i,
    GSU: /generator step-up/i,
    HRC: /high rupturing capacity/i,
    ISO: /independent system operator/i,
    kcmil: /circular mils/i,
    LMP: /locational marginal pric/i,
    LTC: /load tap[- ]changer|on-load tap[- ]changer/i,
    MAIFI: /momentary average interruption frequency/i,
    MCOV: /maximum continuous operating voltage/i,
    MOV: /metal[- ]oxide varistor|they clamp voltage spikes/i,
    NERC: /North American (?:Electric )?Reliability/i,
    NESC: /National Electrical Safety Code/i,
    POTT: /permissive overreaching transfer trip/i,
    PPE: /personal protective equipment/i,
    PRC: /physical responsive capability/i,
    PT: /potential transformer|voltage transformer/i,
    PUCT: /Public Utility Commission of Texas/,
    ROE: /return on equity/i,
    RTO: /regional transmission organi[sz]ation/i,
    SAIDI: /system average interruption duration/i,
    SAIFI: /system average interruption frequency/i,
    SCADA: /supervisory control|control system/i,
    SIL: /surge[- ]impedance loading/i,
    SPP: /Southwest Power Pool/,
    STATCOM: /static synchronous compensator/i,
    SVC: /static VAr compensator/i,
    TDU: /transmission and distribution utilit/i,
    THD: /total harmonic distortion/i,
    TOV: /temporary overvoltage/i,
    UFLS: /underfrequency load[- ]shed|under-frequency load[- ]shed/i
};

/* What a reader sees: the page without its scripts, the labels in the pictures
   and the captions under them. */
function visible(id) {
    const file = path.join(DIR, `lesson-${id}.html`), html = fs.readFileSync(file, 'utf8'), { seen, said } = drawings(file);
    const page = html.replace(/<script\b[\s\S]*?<\/script>/g, ' ').replace(/<!--[\s\S]*?-->/g, ' ');
    const pictures = [...seen.keys()].flatMap(svg => labels(svg).map(t => t.s));
    return [page, ...said, ...pictures].join(' \n ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z]+;/g, '-').replace(/\s+/g, ' ');
}

const ids = fs.readdirSync(DIR).flatMap(file => /^lesson-(\d+)\.html$/.exec(file)?.slice(1) || []).sort((a,b)=>Number(a)-Number(b)), text = ids.map(visible);
const missing = [], list = process.argv.includes('--list');
let used = 0;
for (const [short, long] of Object.entries(TERMS)) {
    const word = new RegExp(`(?<![A-Za-z-])${short}s?(?![A-Za-z]|-\\d)`), first = text.findIndex(t => word.test(t)), told = text.findIndex(t => long.test(t));
    if (first < 0) continue;                               // not used in the module
    used++;
    if (list) console.log(`${short.padEnd(6)} first used in 27-${ids[first]}, ${told < 0 ? 'never spelled out' : 'spelled out in 27-' + ids[told]}`);
    if (told < 0 || told > first) missing.push(`${short} is used in 27-${ids[first]} and ${told < 0 ? 'never spelled out' : 'spelled out only in 27-' + ids[told]}`);
}
// The list itself: if hardly any term is found, the page text was read wrongly.
if (used < 25) missing.push(`only ${used} of the ${Object.keys(TERMS).length} abbreviations were found: is the text being read?`);
if (missing.length) {
    missing.forEach(m => console.error(m));
    console.error(`FAIL - ${missing.length} abbreviations reach the reader unexplained.`);
    process.exit(1);
}
console.log(`PASS - all ${used} abbreviations of Module 27 are spelled out where they are first used, or earlier.`);

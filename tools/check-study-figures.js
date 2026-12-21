'use strict';

// Check the actual rendered panel in each expected position, not just the
// presence of a call to a renderer. A panel can be a circuit or a plot.
const assert = require('assert');
const path = require('path');
const { render } = require('./test-diagram-geometry');
const { checkDrawings } = require('./check-diagram-nets');

function studyFigures(moduleId, lessons) {
    const results = new Map();
    for (const [lesson, counts] of Object.entries(lessons)) {
        const file = path.join(__dirname, '..', 'lessons', 'module-' + String(moduleId).padStart(2,'0'),
            'lesson-' + lesson.padStart(2,'0') + '.html');
        const page = render(file,undefined,true);
        counts.forEach((n,i) => {
            const key = [moduleId,lesson,i+1].join('-');
            for (let p=1;p<=n;p++) {
                const id='study-'+key+'-'+p;
                const svg=page.document.getElementById(id).innerHTML;
                assert.match(svg,/<svg [^>]*role="img"[^>]*aria-label="[^"]{8,}"/,id+' missing figure or description');
                assert.doesNotMatch(svg,/NaN|undefined|Infinity/,id+' invalid coordinates');
                assert.match(svg,/<text\b/,id+' no labels');
                const model=page.figures.get(id);
                if (/class="circuit-diagram"/.test(svg)) {
                    assert(model && model.spec,id+' missing component model');
                    assert.deepStrictEqual(checkDrawings(file,[model.spec]).findings,[],id+' electrical connections');
                } else {
                    assert.match(svg,/class="ga"/,id+' use GridArt for charts and physical drawings');
                }
                results.set(key+'-'+p,{svg,spec:model?.spec});
            }
        });
    }
    return results;
}

module.exports = { studyFigures };

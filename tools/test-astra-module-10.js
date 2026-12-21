'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(10, {"4":[2],"5":[1],"6":[2,2],"7":[1,1],"8":[1,2],"9":[1],"10":[1,1,1],"11":[2],"12":[1,2],"13":[1,1]});
    const verify = require('assert');
    const dmm=panels.get('10-5-1-1').spec;
    verify.equal(dmm.parts.filter(p=>p.key==='resistor').length,2);
    verify.match(panels.get('10-6-2-2').svg,/trace-1/);
    verify.match(panels.get('10-12-2-2').svg,/64%/);
    const tvs=panels.get('10-13-2-1').spec.parts.find(p=>p.key==='zener');
    verify.equal(tvs.rotate,270);
    verify.equal(panels.get('10-10-2-1').spec.parts.filter(p=>p.key==='opamp').length,1);
    console.log('Module 10 verified',panels.size,'rendered panels');
}

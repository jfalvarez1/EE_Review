'use strict';

// Public lesson views, including panels that stack on a phone.
{
    const panels = require('./check-study-figures').studyFigures(1, {"12":[2,1,2,2],"13":[1,1,1,1],"15":[1,1,1,2],"16":[2]});
    const verify = require('assert');
    const parts = key => panels.get(key).spec.parts;
    verify.equal(parts('1-13-3-1').filter(p=>p.key==='resistor').length,2);
    verify.equal(parts('1-13-4-1').filter(p=>p.key==='capacitor').length,1);
    verify(parts('1-15-4-1').some(p=>p.key==='capacitor'));
    verify(!parts('1-15-4-2').some(p=>p.key==='capacitor'));
    verify.match(panels.get('1-16-1-1').svg,/common mode/);
    verify.match(panels.get('1-16-1-2').svg,/slew rate/);
    console.log('Module 01 verified',panels.size,'rendered panels');
}

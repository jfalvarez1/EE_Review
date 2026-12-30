'use strict';
// Sound comes only from assets/audio-lab.js and assets/synth-lab.js, because both have a limit for the loudness and an end. foreign(text) names another source in the text of a lesson or a script, or gives ''.
const FOREIGN = [[/\b(?:webkit)?(?:Offline)?AudioContext\b/, 'an audio device of its own'], [/<audio\b|\bnew Audio\b/, 'a sound file'], [/\bcreate(?:Oscillator|BufferSource|Gain)\b/, 'a sound source of its own'], [/\bSynthLab\.engine\b/, 'the engine of the instrument without its guard']];
module.exports = { LIBRARIES: ['audio-lab.js', 'synth-lab.js'], foreign: text => (FOREIGN.find(([what]) => what.test(text.replace(/<!--[\s\S]*?-->/g, ''))) || ['', ''])[1] };

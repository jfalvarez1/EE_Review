#!/usr/bin/env node
'use strict';

/**
 * Check that the canvases of one lesson are drawn and labeled.
 *
 * Usage: node tools/test-lesson-canvases.js [lesson-path]
 * Example: node tools/test-lesson-canvases.js lessons/module-02/lesson-04.html
 *
 * The rules are in test-all-canvases.js, which checks every lesson.
 */

require('./test-all-canvases').main([process.argv[2] || 'lessons/module-02/lesson-04.html']);

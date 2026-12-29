#!/usr/bin/env node
// Re-copy the cleaning code and default settings from the ai-cleaner page into
// src/ai-cleaner.js. Usage: node scripts/update-cleaner.js [path/to/index.html]
'use strict';
const fs = require('fs');
const path = require('path');
const URL_ = 'https://robertogalan.github.io/ai-cleaner/';
const target = path.join(__dirname, '..', 'src', 'ai-cleaner.js');

function between(text, from, to, what) {
  const a = text.indexOf(from);
  const b = text.indexOf(to, a + 1);
  if (a === -1 || b === -1) throw new Error('could not find the ' + what + ' in the page');
  return [a, b];
}

(async () => {
  let html;
  if (process.argv[2]) html = fs.readFileSync(process.argv[2], 'utf8');
  else {
    const res = await fetch(URL_);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    html = await res.text();
  }
  const [a, b] = between(html, '  /* ================================================================ cleaner */',
    '  /* ==================================================================== ui */', 'cleaner');
  const preset = /reset:\s*(\{[^}]*\})/.exec(html);
  if (!preset) throw new Error('could not find the Reset preset in the page');

  const old = fs.readFileSync(target, 'utf8');
  const [c, d] = between(old, '// BEGIN verbatim\n', '// END verbatim', 'verbatim block');
  const next = (old.slice(0, c) + '// BEGIN verbatim\n' + html.slice(a, b) + old.slice(d))
    .replace(/var DEFAULTS = \{[^}]*\};/, () => 'var DEFAULTS = ' + preset[1] + ';');
  fs.writeFileSync(target, next);
  console.log(next === old ? 'already up to date' : 'updated ' + target);
})().catch((e) => { console.error(e.message); process.exitCode = 1; });

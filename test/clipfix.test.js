// Runs the real script against fake wl-paste, wl-copy, hyprctl and notify-send.
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { clean, DEFAULTS } = require('../src/ai-cleaner.js');

function setup(clip, types = 'text/plain') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clipfix-'));
  const bin = path.join(dir, 'bin');
  fs.mkdirSync(bin);
  const file = (n) => path.join(dir, n);
  fs.writeFileSync(file('clip'), clip);
  fs.writeFileSync(file('types'), types + '\n');
  const sh = (name, body) => fs.writeFileSync(path.join(bin, name), '#!/bin/sh\n' + body + '\n', { mode: 0o755 });
  sh('wl-paste', `[ "$1" = --list-types ] && exec cat "${file('types')}"; exec cat "${file('clip')}"`);
  sh('wl-copy', `echo copy >> "${file('log')}"; exec cat > "${file('clip')}"`);
  sh('hyprctl', `echo paste >> "${file('log')}"; echo ok`);
  sh('notify-send', `for a; do :; done; echo "$a" > "${file('note')}"`);
  const read = (n) => { try { return fs.readFileSync(file(n), 'utf8'); } catch (e) { return ''; } };
  const press = () => spawnSync(process.execPath, [path.join(__dirname, '../src/clipfix-paste')],
    { env: { PATH: bin + ':/usr/bin:/bin', XDG_RUNTIME_DIR: dir }, encoding: 'utf8' });
  return { read, press, sh };
}

const MESSY = '\u258c Here\u2019s a \u201ctest\u201d \u2014 with\u00a0dashes\n\u258c\n\u258c\n\u258c second\u2026\n';
const CLEAN = 'Here\'s a "test" - with dashes\n\nsecond...';

test('cleaner output', () => {
  assert.equal(clean(MESSY, DEFAULTS), CLEAN);
  assert.equal(clean('\u2022 one\n\u2022 two', DEFAULTS), '- one\n- two');
  assert.equal(clean('| a | b |\n|---|---|', DEFAULTS), '| a | b |\n|---|---|');
  assert.equal(clean('**bold** `code` [1]', DEFAULTS), '**bold** `code` [1]');
});

test('cleans the clipboard before pasting', () => {
  const t = setup(MESSY);
  assert.equal(t.press().status, 0);
  assert.equal(t.read('clip'), CLEAN);
  assert.equal(t.read('log'), 'copy\npaste\n');
});

test('second press pastes again without cleaning again', () => {
  const t = setup(MESSY);
  t.press(); t.press();
  assert.equal(t.read('clip'), CLEAN);
  assert.equal(t.read('log'), 'copy\npaste\npaste\n');
});

for (const type of ['image/png', 'text/uri-list', 'x-kde-passwordManagerHint']) {
  test('leaves ' + type + ' alone', () => {
    const t = setup(MESSY, type + '\ntext/plain');
    t.press();
    assert.equal(t.read('clip'), MESSY);
    assert.equal(t.read('log'), 'paste\n');
  });
}

test('still pastes when cleaning fails', () => {
  const t = setup(MESSY);
  t.sh('wl-copy', 'exit 1');
  assert.equal(t.press().status, 0);
  assert.equal(t.read('clip'), MESSY);
  assert.equal(t.read('log'), 'paste\n');
  assert.match(t.read('note'), /^NOT cleaned/);
});

test('reports a failed paste', () => {
  const t = setup(MESSY);
  t.sh('hyprctl', 'echo "no hyprland"; exit 1');
  assert.equal(t.press().status, 1);
  assert.match(t.read('note'), /^paste failed: no hyprland/);
});

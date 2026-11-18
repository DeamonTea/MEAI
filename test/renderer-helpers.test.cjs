'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const renderer = fs.readFileSync(path.join(__dirname, '..', 'src', 'renderer.js'), 'utf8');

test('renderer defines every shared layout helper it calls', () => {
  assert.match(renderer, /const header=\(title,subtitle='',actions=''\)=>/);
  assert.match(renderer, /const \$=s=>document\.querySelector\(s\),esc=s=>/);
  assert.match(renderer, /class="page-title"/);
});

test('forced password change screen renders and wires the change-password channel', () => {
  assert.match(renderer, /function renderPasswordChange\(\)/);
  const start = renderer.indexOf('function renderPasswordChange()');
  const body = renderer.slice(start, start + 1400);
  assert.match(body, /header\('Đổi mật khẩu bắt buộc'/);
  assert.match(body, /window\.meai\.changePassword\(\{newPassword:password\}\)/);
  assert.match(body, /id="firstPassword"/);
});

test('render routes an authenticated user with a pending password change to that screen', () => {
  assert.match(renderer,
    /if\(state\.user\?\.must_change_password\)\{renderPasswordChange\(\);return\}/);
});

test('API key form reads the provider from its data-field selector', () => {
  assert.match(renderer, /\$\('\[data-field="new-provider"\]'\)\.value/);
  assert.doesNotMatch(renderer, /\$\('#new-provider'\)/);
});

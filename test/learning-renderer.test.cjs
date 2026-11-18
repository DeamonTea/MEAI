'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const renderer = fs.readFileSync(path.join(__dirname, '..', 'src', 'learning-renderer.js'), 'utf8');

test('Admin can open the coursebook source screen', () => {
  assert.match(renderer, /\['library',\s*'book',\s*'admin',\s*'settings'\]\.includes\(view\)/);
  assert.match(renderer, /else if \(view === 'book'\) renderBook\(\)/);
});

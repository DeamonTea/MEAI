'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const main = fs.readFileSync(path.join(__dirname, '..', 'src', 'main.cjs'), 'utf8');
const content = fs.readFileSync(path.join(__dirname, '..', 'src', 'data', 'content.js'), 'utf8');

test('content layer exposes a unit book reference as bookId', () => {
  assert.match(content, /bookId: unit\.book_id/);
  assert.doesNotMatch(content, /^\s*book_id: unit\.book_id/m);
});

test('loadUnit compares the normalized bookId instead of a raw database column', () => {
  assert.match(main, /\(unit\.bookId\|\|unit\.book_id\)!==bookId/);
  assert.doesNotMatch(main, /unit\.book_id!==bookId/);
});

test('loadUnitById resolves the parent book from the normalized bookId', () => {
  assert.match(main, /loadBook\(unit\.bookId\|\|unit\.book_id\)/);
  assert.doesNotMatch(main, /loadBook\(unit\.book_id\)/);
});

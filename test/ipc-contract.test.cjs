'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { makeId } = require('../src/core.cjs');

const root = path.join(__dirname, '..');

test('every preload IPC channel has a main-process handler', () => {
  const preload = fs.readFileSync(path.join(root, 'src', 'preload.cjs'), 'utf8');
  const main = fs.readFileSync(path.join(root, 'src', 'main.cjs'), 'utf8');
  const channels = [...new Set([...preload.matchAll(/invoke\('([^']+)'/g)].map(match => match[1]))];
  const handlers = new Set([...main.matchAll(/handle\('([^']+)'/g)].map(match => match[1]));
  assert.deepEqual(channels.filter(channel => !handlers.has(channel)), []);
});

test('makeId returns a UUID usable as a Supabase primary key', () => {
  const id = makeId();
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
});

test('shared curriculum generation is Admin-only', () => {
  const main = fs.readFileSync(path.join(root, 'src', 'main.cjs'), 'utf8');
  const handler = main.match(/handle\('generate-extensions',async\([^)]*\)=>\{(\w+)\(\)/);
  assert.ok(handler, 'generate-extensions handler phải tồn tại');
  assert.equal(handler[1], 'requireAdmin');
});

test('migration versions are unique so db push does not see duplicates', () => {
  const dir = path.join(root, 'supabase', 'migrations');
  const versions = fs.readdirSync(dir)
    .filter(name => name.endsWith('.sql'))
    .map(name => name.split('_')[0]);
  assert.deepEqual(versions, [...new Set(versions)]);
});

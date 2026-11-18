'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const migrations = path.join(__dirname, '..', 'supabase', 'migrations');
const read = name => fs.readFileSync(path.join(migrations, name), 'utf8');

test('admin conversation migration creates conversation_sessions when missing', () => {
  const sql = read('20261201_admin_conversation_access.sql');
  assert.match(sql, /to_regclass\('public\.conversation_sessions'\)/);
  assert.match(sql, /create table public\.conversation_sessions \(/);
  assert.match(sql, /grant select, insert, update on table public\.conversation_sessions to authenticated/);
  assert.match(sql, /p\.role in \('user', 'admin'\)/);
});

test('learning task migration explains a missing AI gateway instead of failing obscurely', () => {
  const sql = read('20261202_ai_learning_tasks.sql');
  assert.match(sql, /to_regclass\('public\.ai_workers'\)/);
  assert.match(sql, /20261121_ai_gateway\.sql/);
});

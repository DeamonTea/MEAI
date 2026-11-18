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

test('clean rebuild migration reattaches the audit trigger to profiles and drops the legacy table last', () => {
  const sql = read('20261203_clean_rebuild_fixes.sql');
  assert.match(sql, /drop trigger if exists meai_audit_role_change on public\.profiles/);
  assert.match(sql, /create trigger meai_audit_role_change\s+after update of role on public\.profiles/);
  assert.match(sql, /to_regclass\('public\.users_legacy'\)/);
  assert.match(sql, /drop table public\.users_legacy/);
});

test('from-scratch rebuild never touches the optional legacy table too early', () => {
  const schema = fs.readFileSync(
    path.join(__dirname, '..', 'supabase', 'MEAI-Supabase-schema.sql'), 'utf8');
  assert.doesNotMatch(schema, /drop table (if exists )?public\.users_legacy/);
  assert.match(schema, /create trigger meai_audit_role_change\s+after update of role on public\.profiles/);

  for (const name of ['20261119_auth_rls.sql']) {
    const sql = read(name);
    assert.match(sql,
      /if to_regclass\('public\.users_legacy'\) is null then\s+return;\s+end if;\s+drop policy if exists users_read_self_or_admin on public\.users_legacy;/);
  }
});

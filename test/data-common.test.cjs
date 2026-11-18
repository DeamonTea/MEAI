'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { readPages, unwrap, queryError, isMissingSchemaError } = require('../src/data/common.js');

test('readPages requests bounded ranges until the final partial page', async () => {
  const rows = [{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }], ranges = [];
  const result = await readPages(async (from, to) => {
    ranges.push([from, to]);
    return { data: rows.slice(from, to + 1), error: null };
  }, { pageSize: 2, maxRows: 5 });
  assert.deepEqual(result, rows);
  assert.deepEqual(ranges, [[0, 1], [2, 3], [4, 4]]);
});

test('unwrap turns Supabase permission errors into a clear access error', () => {
  assert.throws(() => unwrap({ error: { code: '42501', message: 'permission denied' } }), /Supabase từ chối quyền truy cập/);
});

test('missing RPC names the function and the migration to run', () => {
  const error = { code: 'PGRST202', message: 'Could not find the function public.meai_unit_index() in the schema cache' };
  assert.match(queryError(error).message, /Thiếu hàm Supabase meai_unit_index/);
  assert.match(queryError(error).message, /20261120_data_layer_storage\.sql/);
  assert.equal(isMissingSchemaError(error), true);
});

test('missing table names the relation instead of a generic failure', () => {
  const error = { code: '42P01', message: 'relation "public.conversation_sessions" does not exist' };
  assert.match(queryError(error).message, /Thiếu bảng Supabase public\.conversation_sessions/);
  assert.match(queryError(error).message, /docs\/SETUP-AI\.md/);
  assert.equal(isMissingSchemaError(error), true);
});

test('network errors are not treated as missing schema', () => {
  const error = { message: 'TypeError: fetch failed' };
  assert.equal(isMissingSchemaError(error), false);
  assert.match(queryError(error).message, /Không kết nối được Supabase/);
});

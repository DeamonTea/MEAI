'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { queryResource, queryResourcePages } = require('../src/data/common.js');

function createMockClient(rows = []) {
  const calls = [];
  class Query {
    constructor(table) { this.call = { table, filters: [], orders: [], ranges: [] }; calls.push(this.call); this.rows = rows; }
    select(columns) { this.call.select = columns; return this; }
    insert(body) { this.call.write = 'insert'; this.call.body = body; return this; }
    upsert(body, options) { this.call.write = 'upsert'; this.call.body = body; this.call.options = options; return this; }
    update(body) { this.call.write = 'update'; this.call.body = body; return this; }
    delete() { this.call.write = 'delete'; return this; }
    eq(key, value) { this.call.filters.push(['eq', key, value]); return this; }
    in(key, values) { this.call.filters.push(['in', key, values]); return this; }
    order(key, options) { this.call.orders.push([key, options]); return this; }
    limit(value) { this.call.limit = value; return this; }
    range(from, to) { this.call.ranges.push([from, to]); this.rangeBounds = [from, to]; return this; }
    then(resolve, reject) {
      const [from, to] = this.rangeBounds || [0, this.call.limit ? this.call.limit - 1 : this.rows.length - 1];
      const result = { data: this.rows.slice(from, to + 1), error: null };
      return Promise.resolve(result).then(resolve, reject);
    }
  }
  return { calls, from: table => new Query(table) };
}

test('Supabase query wrapper uses SDK filters, column selection and ordering', async () => {
  const client = createMockClient([{ id: 'a' }]);
  const rows = await queryResource(client, 'books?select=id,book_name&branch=eq.navy&order=created_at.desc&limit=20');
  assert.deepEqual(rows, [{ id: 'a' }]);
  assert.deepEqual(client.calls[0].filters, [['eq', 'branch', 'navy']]);
  assert.deepEqual(client.calls[0].orders, [['created_at', { ascending: false }]]);
  assert.equal(client.calls[0].select, 'id,book_name');
  assert.equal(client.calls[0].limit, 20);
});

test('Supabase query wrapper writes with user-session query builder', async () => {
  const client = createMockClient([{ id: 'item-1' }]);
  await queryResource(client, 'unit_items?on_conflict=id', {
    method: 'POST', prefer: 'resolution=merge-duplicates,return=representation', body: { id: 'item-1' },
  });
  assert.equal(client.calls[0].write, 'upsert');
  assert.deepEqual(client.calls[0].options, { onConflict: 'id' });
  assert.equal(client.calls[0].select, '*');
});

test('paged reads honor configured limits and request bounded ranges', async () => {
  const client = createMockClient([{ id: 0 }, { id: 1 }, { id: 2 }, { id: 3 }, { id: 4 }]);
  const rows = await queryResourcePages(client, 'units?select=id&order=created_at.asc&limit=3', 2);
  assert.deepEqual(rows, [{ id: 0 }, { id: 1 }, { id: 2 }]);
  assert.deepEqual(client.calls.map(call => call.ranges[0]), [[0, 1], [2, 2]]);
});

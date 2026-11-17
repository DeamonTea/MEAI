'use strict';

function queryError(error, fallback = 'Không hoàn tất được thao tác với Supabase.') {
  if (!error) return null;
  if (error.code === '23505') return new Error('Dữ liệu đã tồn tại.');
  if (error.code === '42501' || /row-level security|permission denied/i.test(String(error.message || ''))) {
    return new Error('Supabase từ chối quyền truy cập. Hãy kiểm tra quyền tài khoản và RLS.');
  }
  if (error.code === '42P01' || error.code === 'PGRST205') return new Error('Thiếu bảng Supabase. Hãy chạy migration mới nhất.');
  if (/fetch failed|network|timeout|aborted/i.test(String(error.message || ''))) {
    return new Error('Không kết nối được Supabase. Kiểm tra mạng và Project URL.');
  }
  return new Error(fallback);
}

function unwrap(result, fallback) {
  if (result?.error) throw queryError(result.error, fallback);
  return result?.data ?? null;
}

async function readPages(queryAt, { pageSize = 250, maxRows = 100000 } = {}) {
  const rows = [];
  for (let start = 0; start < maxRows; start += pageSize) {
    const page = unwrap(await queryAt(start, start + pageSize - 1), 'Không tải được dữ liệu từ Supabase.');
    const batch = Array.isArray(page) ? page : [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
  }
  return rows;
}

function applyFilter(query, expression, key) {
  const dot = expression.indexOf('.');
  if (dot < 0) return query;
  const operator = expression.slice(0, dot), raw = expression.slice(dot + 1);
  if (operator === 'in') return query.in(key, raw.replace(/^\(|\)$/g, '').split(',').map(value => value.replace(/^"|"$/g, '')));
  const method = ({ eq: 'eq', neq: 'neq', gt: 'gt', gte: 'gte', lt: 'lt', lte: 'lte', is: 'is', like: 'like', ilike: 'ilike' })[operator];
  return method ? query[method](key, raw) : query;
}

async function queryResource(client, resource, { method = 'GET', body, prefer = '' } = {}) {
  const [table, search = ''] = resource.split('?'), params = new URLSearchParams(search);
  const returning = /return=representation/.test(prefer), merge = /resolution=merge-duplicates/.test(prefer);
  let query;
  if (method === 'POST') {
    const onConflict = params.get('on_conflict');
    query = merge ? client.from(table).upsert(body, { onConflict: onConflict || undefined }) : client.from(table).insert(body);
  } else if (method === 'PATCH') query = client.from(table).update(body);
  else if (method === 'DELETE') query = client.from(table).delete();
  else query = client.from(table).select(params.get('select') || '*');

  if (method !== 'GET' && returning) query = query.select(params.get('select') || '*');
  for (const [key, value] of params) {
    if (key === 'select' || key === 'on_conflict') continue;
    if (key === 'order') {
      for (const item of value.split(',')) {
        const [column, direction = 'asc'] = item.split('.');
        query = query.order(column, { ascending: direction !== 'desc' });
      }
    } else if (key === 'limit') query = query.limit(Number(value));
    else if (key === 'offset') query = query.range(Number(value), Number(value) + Number(params.get('limit') || 1000) - 1);
    else query = applyFilter(query, value, key);
  }
  const result = unwrap(await query, 'Không hoàn tất được truy vấn Supabase.');
  return result ?? [];
}

async function queryResourcePages(client, resource, pageSize = 250) {
  const [table, search = ''] = resource.split('?'), params = new URLSearchParams(search);
  const all = [], maxRows = Math.max(0, Math.min(100000, Number(params.get('limit')) || 100000));
  for (let offset = 0; offset < maxRows; offset += pageSize) {
    let query = client.from(table).select(params.get('select') || '*');
    for (const [key, value] of params) {
      if (key === 'select' || key === 'limit' || key === 'offset') continue;
      if (key === 'order') for (const item of value.split(',')) { const [column, direction = 'asc'] = item.split('.'); query = query.order(column, { ascending: direction !== 'desc' }); }
      else query = applyFilter(query, value, key);
    }
    const end = Math.min(offset + pageSize - 1, maxRows - 1);
    const result = unwrap(await query.range(offset, end), 'Không tải được dữ liệu từ Supabase.') || [];
    all.push(...result);
    if (result.length < end - offset + 1) break;
  }
  return all;
}

module.exports = { queryError, unwrap, readPages, queryResource, queryResourcePages };

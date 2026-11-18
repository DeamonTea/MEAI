'use strict';

function missingName(message, kind) {
  const pattern = kind === 'table'
    ? [/relation "([^"]+)"/i, /table '([^']+)'/i]
    : [/function (?:public\.)?([a-z0-9_]+)/i, /function '([^']+)'/i];
  for (const regex of pattern) {
    const match = String(message || '').match(regex);
    if (match) return match[1];
  }
  return '';
}

function isMissingSchemaError(error) {
  if (!error) return false;
  const message = String(error.message || '');
  return ['42P01', 'PGRST202', 'PGRST205'].includes(error.code)
    || /could not find the (table|function)|relation .+ does not exist|function .+ does not exist/i.test(message);
}

function queryError(error, fallback = 'Không hoàn tất được thao tác với Supabase.') {
  if (!error) return null;
  const message = String(error.message || '');
  if (error.code === '23505') return new Error('Dữ liệu đã tồn tại.');
  if (error.code === '42501' || /row-level security|permission denied/i.test(message)) {
    return new Error('Supabase từ chối quyền truy cập. Hãy kiểm tra quyền tài khoản và RLS.');
  }
  if (error.code === '42P01' || error.code === 'PGRST205') {
    const table = missingName(message, 'table');
    return new Error(`${table ? `Thiếu bảng Supabase ${table}` : 'Thiếu bảng Supabase'}. Hãy chạy migration còn thiếu trong docs/SETUP-AI.md.`);
  }
  if (error.code === 'PGRST202' || /could not find the function|function .+ does not exist/i.test(message)) {
    const fn = missingName(message, 'function');
    return new Error(`${fn ? `Thiếu hàm Supabase ${fn}` : 'Thiếu hàm Supabase'}. Hãy chạy supabase/migrations/20261120_data_layer_storage.sql.`);
  }
  if (/failed to fetch|fetch failed|network|load failed|timeout|aborted/i.test(message)) {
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
  const boundedMax = Math.max(0, Number(maxRows) || 0), boundedPage = Math.max(1, Number(pageSize) || 250);
  for (let start = 0; start < boundedMax; start += boundedPage) {
    const end = Math.min(start + boundedPage - 1, boundedMax - 1);
    const page = unwrap(await queryAt(start, end), 'Không tải được dữ liệu từ Supabase.');
    const batch = Array.isArray(page) ? page : [];
    rows.push(...batch);
    if (batch.length < end - start + 1) break;
  }
  return rows;
}

module.exports = { queryError, isMissingSchemaError, unwrap, readPages };

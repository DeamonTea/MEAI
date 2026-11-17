'use strict';

function queryError(error, fallback = 'Không hoàn tất được thao tác với Supabase.') {
  if (!error) return null;
  if (error.code === '23505') return new Error('Dữ liệu đã tồn tại.');
  if (error.code === '42501' || /row-level security|permission denied/i.test(String(error.message || ''))) {
    return new Error('Supabase từ chối quyền truy cập. Hãy kiểm tra quyền tài khoản và RLS.');
  }
  if (error.code === '42P01' || error.code === 'PGRST205') return new Error('Thiếu bảng Supabase. Hãy chạy migration mới nhất.');
  if (/failed to fetch|fetch failed|network|load failed|timeout|aborted/i.test(String(error.message || ''))) {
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

module.exports = { queryError, unwrap, readPages };

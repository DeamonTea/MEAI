import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
const credentials = [
  ['Admin', process.env.TEST_ADMIN_USER, process.env.TEST_ADMIN_PASS],
  ['User A', process.env.TEST_USER_A_USER, process.env.TEST_USER_A_PASS],
  ['User B', process.env.TEST_USER_B_USER, process.env.TEST_USER_B_PASS],
];
const outcomes = [];
const clients = {};
const ids = {};
const fixture = { book: null, unit: null, item: null };

function report(name, passed, detail = '') {
  outcomes.push(passed);
  console.log(`${passed ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

function accountClient() {
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

function isRlsDenied(error) {
  return error?.code === '42501' || /row-level security|permission denied/i.test(error?.message || '');
}

function deniedOrEmpty(result) {
  return isRlsDenied(result.error) || (!result.error && Array.isArray(result.data) && result.data.length === 0);
}

async function signIn(label, username, password) {
  const client = accountClient();
  const { data, error } = await client.auth.signInWithPassword({
    email: `${String(username).trim().toLowerCase()}@meai.local`, password,
  });
  if (error || !data.user) throw new Error(`${label} không đăng nhập được: ${error?.message || 'không có phiên.'}`);
  clients[label] = client;
  ids[label] = data.user.id;
  return client;
}

async function expectDenied(name, operation) {
  const { data, error } = await operation;
  const denied = isRlsDenied(error) || (!error && Array.isArray(data) && data.length === 0);
  report(name, denied, error && !isRlsDenied(error) ? `lỗi ngoài RLS (${error.code || 'không mã'})` : '');
  return { data, error, denied };
}

async function checkUnauthenticatedReads() {
  const anonymous = accountClient();
  const tables = ['books', 'units', 'profiles', 'learning_history'];
  let passed = true;
  for (const table of tables) {
    const { data, error } = await anonymous.from(table).select('id').limit(1);
    passed &&= error ? isRlsDenied(error) : !data?.length;
  }
  report('Anon không đọc được dữ liệu công khai', passed, tables.join(', '));
}

async function prepareFixtures(admin) {
  const marker = `__MEAI_RLS_CHECK_${randomUUID()}`;
  const bookResult = await admin.from('books').insert({
    book_name: marker, filename: '', branch: 'unassigned', created_by: ids.Admin,
  }).select('id,book_name').single();
  if (bookResult.error) throw new Error(`Không tạo được dữ liệu kiểm tra tạm: ${bookResult.error.message}`);
  fixture.book = bookResult.data;
  const unitResult = await admin.from('units').insert({
    book_id: fixture.book.id, unit_name: marker, raw_document: '', created_by: ids.Admin,
  }).select('id,unit_name').single();
  if (unitResult.error) throw new Error(`Không tạo được Unit kiểm tra tạm: ${unitResult.error.message}`);
  fixture.unit = unitResult.data;
  const itemResult = await admin.from('unit_items').insert({
    unit_id: fixture.unit.id, item_type: 'vocabulary', content: { term: marker }, source: 'gemini_parsed',
  }).select('id,content').single();
  if (itemResult.error) throw new Error(`Không tạo được mục kiểm tra tạm: ${itemResult.error.message}`);
  fixture.item = itemResult.data;
}

async function checkLearnerWrites(user) {
  const probe = randomUUID();
  const insertBook = await user.from('books').insert({
    id: probe, book_name: `__MEAI_RLS_USER_${probe}`, filename: '', branch: 'unassigned', created_by: ids['User A'],
  }).select('id');
  const userBookCreated = !insertBook.error && !!insertBook.data?.length;
  if (userBookCreated) await clients.Admin.from('books').delete().eq('id', probe);

  const bookUpdate = await user.from('books').update({ book_name: fixture.book.book_name })
    .eq('id', fixture.book.id).select('id');
  const bookDelete = await user.from('books').delete().eq('id', fixture.book.id).select('id');
  const insertUnit = await user.from('units').insert({
    book_id: fixture.book.id, unit_name: `__MEAI_RLS_USER_${probe}`, raw_document: '', created_by: ids['User A'],
  }).select('id');
  const createdUnit = !insertUnit.error ? insertUnit.data?.[0]?.id : null;
  if (createdUnit) await clients.Admin.from('units').delete().eq('id', createdUnit);
  const unitUpdate = await user.from('units').update({ unit_name: fixture.unit.unit_name })
    .eq('id', fixture.unit.id).select('id');
  const unitDelete = await user.from('units').delete().eq('id', fixture.unit.id).select('id');
  const insertItem = await user.from('unit_items').insert({
    unit_id: fixture.unit.id, item_type: 'vocabulary', content: { term: `__MEAI_RLS_USER_${probe}` }, source: 'gemini_parsed',
  }).select('id');
  const createdItem = !insertItem.error ? insertItem.data?.[0]?.id : null;
  if (createdItem) await clients.Admin.from('unit_items').delete().eq('id', createdItem);
  const itemUpdate = await user.from('unit_items').update({ content: fixture.item.content })
    .eq('id', fixture.item.id).select('id');
  const itemDelete = await user.from('unit_items').delete().eq('id', fixture.item.id).select('id');
  const denied = [insertBook, bookUpdate, bookDelete, insertUnit, unitUpdate, unitDelete, insertItem, itemUpdate, itemDelete]
    .every(deniedOrEmpty);
  report('User A không INSERT/UPDATE/DELETE books, units, unit_items', denied);
}

async function cleanupFixtures(admin) {
  if (fixture.item?.id) await admin.from('unit_items').delete().eq('id', fixture.item.id);
  if (fixture.unit?.id) await admin.from('units').delete().eq('id', fixture.unit.id);
  if (fixture.book?.id) await admin.from('books').delete().eq('id', fixture.book.id);
}

async function main() {
  if (!url || !key || credentials.some(([, username, password]) => !username || !password)) {
    report('Thiếu cấu hình chạy kiểm tra', false,
      'Cần SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY hoặc SUPABASE_ANON_KEY và thông tin 3 tài khoản thử.');
    process.exitCode = 1;
    return;
  }

  try {
    await checkUnauthenticatedReads();
    const admin = await signIn(...credentials[0]);
    const userA = await signIn(...credentials[1]);
    const userB = await signIn(...credentials[2]);
    const { data: profileA, error: profileAError } = await userA.from('profiles').select('id,role').single();
    const { data: profileB, error: profileBError } = await userB.from('profiles').select('id,role').single();
    const { data: profileAdmin, error: profileAdminError } = await admin.from('profiles').select('id,role').single();
    if (profileAError || profileBError || profileAdminError || profileA.role !== 'user' || profileB.role !== 'user' || profileAdmin.role !== 'admin') {
      throw new Error('Vai trò 3 tài khoản thử chưa đúng.');
    }

    for (const table of ['learning_history', 'vocabulary_reviews']) {
      const result = await userA.from(table).select('id').eq('user_id', ids['User B']).limit(10);
      report(`User A không đọc ${table} của User B`, result.error ? isRlsDenied(result.error) : !result.data?.length);
    }

    await expectDenied('User A không ghi lịch sử cho User B', userA.from('learning_history').insert({
      user_id: ids['User B'], unit_id: randomUUID(), activity_type: 'exercise',
    }).select('id'));

    const roleChange = await userA.from('profiles').update({ role: 'admin' }).eq('id', ids['User A']).select('id');
    const roleDenied = deniedOrEmpty(roleChange);
    if (!roleDenied) await admin.from('profiles').update({ role: 'user' }).eq('id', ids['User A']);
    const profileInsert = await userA.from('profiles').insert({
      id: randomUUID(), username: `probe-${randomUUID().slice(0, 8)}`, role: 'user',
    }).select('id');
    report('User A không INSERT/UPDATE profiles', roleDenied && isRlsDenied(profileInsert.error));

    await prepareFixtures(admin);
    await checkLearnerWrites(userA);

    const session = (await userA.auth.getSession()).data.session;
    const edgeResponse = await fetch(`${url}/functions/v1/admin-users`, {
      method: 'POST', headers: { apikey: key, Authorization: `Bearer ${session.access_token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'invalid_probe' }),
    });
    report('User A gọi admin-users nhận 403', edgeResponse.status === 403, `HTTP ${edgeResponse.status}`);

    const adminHistory = await admin.from('learning_history').select('user_id')
      .in('user_id', [ids['User A'], ids['User B']]).limit(1000);
    report('Admin đọc được lịch sử của User A và User B', !adminHistory.error);

    const selfProgressInsert = await admin.from('learning_history').insert({
      user_id: ids.Admin, unit_id: null, activity_type: '__rls_invalid_probe__',
    }).select('id');
    report('Admin không INSERT tiến trình của chính mình', isRlsDenied(selfProgressInsert.error));

    const rlsStatus = await admin.rpc('meai_public_rls_status');
    report('Tất cả bảng public đều bật RLS', !rlsStatus.error && rlsStatus.data?.length > 0
      && rlsStatus.data.every(row => row.row_security === true));
  } catch (error) {
    report('Chạy kiểm tra RLS', false, error instanceof Error ? error.message : 'Lỗi không xác định.');
  } finally {
    if (clients.Admin) await cleanupFixtures(clients.Admin).catch(error => {
      report('Dọn dữ liệu kiểm tra tạm', false, error instanceof Error ? error.message : 'Không dọn được fixture.');
    });
    await Promise.all(Object.values(clients).map(client => client.auth.signOut().catch(() => {})));
  }

  const failures = outcomes.filter(passed => !passed).length;
  console.log(`\n${outcomes.length - failures}/${outcomes.length} kiểm tra đạt.`);
  if (failures) process.exitCode = 1;
}

main();

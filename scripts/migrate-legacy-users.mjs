import { randomInt } from 'node:crypto';
import { access, writeFile, chmod } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';

const url = process.env.SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const outputFile = resolve(process.argv[2] || 'legacy-user-temporary-passwords.csv');
const usernamePattern = /^[a-z0-9._-]{3,32}$/;
const passwordAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';

if (!url || !serviceKey) {
  console.error('Cần cấu hình SUPABASE_URL và SUPABASE_SERVICE_ROLE_KEY trong môi trường chạy script.');
  process.exit(2);
}

const supabase = createClient(url, serviceKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

function makePassword() {
  return Array.from({ length: 16 }, () => passwordAlphabet[randomInt(passwordAlphabet.length)]).join('');
}

function csvCell(value) {
  return `"${String(value ?? '').replace(/"/g, '""')}"`;
}

async function main() {
  let outputExists = false;
  try {
    await access(outputFile);
    outputExists = true;
  } catch (error) {
    if (error?.code !== 'ENOENT') throw error;
  }
  if (outputExists) throw new Error('Tệp mật khẩu tạm đã tồn tại; hãy chỉ định đường dẫn mới để tránh ghi đè.');

  const { data: legacyRows, error: legacyError } = await supabase.from('users_legacy')
    .select('id,username,full_name,class_name,role').order('username');
  if (legacyError) throw new Error(`Không đọc được users_legacy: ${legacyError.message}`);

  const usernameCounts = new Map();
  for (const row of legacyRows || []) {
    const username = String(row.username || '').trim().toLowerCase();
    if (!username || username === 'admin1') continue;
    usernameCounts.set(username, (usernameCounts.get(username) || 0) + 1);
  }

  const exported = [];
  const failed = [];
  let skipped = 0;
  for (const legacy of legacyRows || []) {
    const username = String(legacy.username || '').trim().toLowerCase();
    if (username === 'admin1') {
      skipped++;
      continue;
    }
    if (!usernamePattern.test(username)) {
      failed.push(`${username || '(trống)'}: username không đáp ứng quy tắc mới.`);
      continue;
    }

    const { data: profile, error: profileLookupError } = await supabase.from('profiles')
      .select('id').eq('id', legacy.id).maybeSingle();
    if (profileLookupError) {
      failed.push(`${username}: không kiểm tra được hồ sơ (${profileLookupError.message}).`);
      continue;
    }
    if (profile) { skipped++; continue; }
    if (usernameCounts.get(username) > 1) {
      failed.push(`${username}: nhiều tài khoản cũ trùng username sau khi chuẩn hóa chữ thường.`);
      continue;
    }

    const { data: profileWithUsername, error: usernameLookupError } = await supabase.from('profiles')
      .select('id').eq('username', username).maybeSingle();
    if (usernameLookupError) {
      failed.push(`${username}: không kiểm tra được username (${usernameLookupError.message}).`);
      continue;
    }
    if (profileWithUsername && profileWithUsername.id !== legacy.id) {
      failed.push(`${username}: username đã được gán cho hồ sơ khác.`);
      continue;
    }

    const password = makePassword();
    const email = `${username}@meai.local`;
    const { data: existingAuth, error: authLookupError } = await supabase.auth.admin.getUserById(legacy.id);
    if (authLookupError && !/not found|user not found/i.test(authLookupError.message)) {
      failed.push(`${username}: không kiểm tra được tài khoản Auth (${authLookupError.message}).`);
      continue;
    }

    let authUser = existingAuth?.user;
    let createdThisRun = false;
    if (authUser) {
      const { error } = await supabase.auth.admin.updateUserById(legacy.id, { password, email, email_confirm: true });
      if (error) { failed.push(`${username}: không thể khôi phục tài khoản Auth hiện có (${error.message}).`); continue; }
    } else {
      const { data, error } = await supabase.auth.admin.createUser({
        id: legacy.id,
        email,
        password,
        email_confirm: true,
        user_metadata: { username },
      });
      if (error || !data.user) {
        failed.push(`${username}: không tạo được tài khoản Auth (${error?.message || 'lỗi không xác định'}).`);
        continue;
      }
      authUser = data.user;
      createdThisRun = true;
    }

    const { error: insertError } = await supabase.from('profiles').insert({
      id: legacy.id,
      username,
      full_name: String(legacy.full_name || ''),
      class_name: String(legacy.class_name || ''),
      role: legacy.role === 'admin' ? 'admin' : 'user',
      active: true,
      must_change_password: true,
    });
    if (insertError) {
      if (createdThisRun) await supabase.auth.admin.deleteUser(legacy.id).catch(() => {});
      failed.push(`${username}: không lưu được hồ sơ (${insertError.message}); tài khoản Auth mới đã được dọn nếu có thể.`);
      continue;
    }
    exported.push({ username, password });
  }

  const csv = ['username,mật_khẩu_tạm', ...exported.map(row => `${csvCell(row.username)},${csvCell(row.password)}`)].join('\r\n');
  await writeFile(outputFile, `\uFEFF${csv}\r\n`, { flag: 'wx', mode: 0o600 });
  await chmod(outputFile, 0o600).catch(() => {});

  console.log(`Đã chuyển ${exported.length} tài khoản; bỏ qua ${skipped}; lỗi ${failed.length}.`);
  console.log(`Tệp mật khẩu tạm đã ghi: ${outputFile}`);
  for (const message of failed) console.error(message);
  if (failed.length) process.exitCode = 1;
}

main().catch(error => {
  console.error(error instanceof Error ? error.message : 'Không hoàn tất được di chuyển tài khoản.');
  process.exitCode = 1;
});

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const usernamePattern = /^[a-z0-9._-]{3,32}$/;
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%';

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers });
}

function temporaryPassword() {
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, value => alphabet[value % alphabet.length]).join('');
}

function normalizeAccount(input: Record<string, unknown>) {
  const username = String(input.username || '').trim().toLowerCase();
  if (!usernamePattern.test(username)) throw new Error('Username cần 3–32 ký tự: chữ thường, số, dấu chấm, gạch dưới hoặc gạch ngang.');
  const supplied = String(input.password || '');
  if (supplied && (supplied.length < 10 || supplied.length > 128)) throw new Error('Mật khẩu tạm cần dài từ 10 đến 128 ký tự.');
  const role = input.role === 'admin' ? 'admin' : 'user';
  return {
    username,
    full_name: String(input.full_name || '').trim().slice(0, 200),
    class_name: String(input.class_name || '').trim().slice(0, 120),
    role,
    password: supplied || temporaryPassword(),
  };
}

async function audit(service: SupabaseClient, actorId: string, action: string,
  targetId: string, details: Record<string, unknown> = {}) {
  const { error } = await service.from('admin_audit_logs').insert({
    actor_id: actorId, action, target_type: 'user', target_id: targetId, details,
  });
  return !error;
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json(405, { error: 'Phương thức không được hỗ trợ.' });

  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json(500, { error: 'Edge Function chưa được cấu hình.' });

  const authorization = request.headers.get('Authorization') || '';
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: 'Cần đăng nhập.' });

  const service = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  const { data: authData, error: authError } = await service.auth.getUser(token);
  if (authError || !authData.user) return json(401, { error: 'Phiên đăng nhập không hợp lệ.' });
  const actorId = authData.user.id;
  const { data: actor, error: actorError } = await service.from('profiles')
    .select('id,role,active').eq('id', actorId).maybeSingle();
  if (actorError || !actor || actor.role !== 'admin' || actor.active !== true) {
    return json(403, { error: 'Chức năng này chỉ dành cho Admin đang hoạt động.' });
  }

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json(400, { error: 'Nội dung yêu cầu không hợp lệ.' }); }

  try {
    const action = String(body.action || '');
    if (action === 'create') {
      const account = normalizeAccount(body);
      const { data: duplicate } = await service.from('profiles').select('id')
        .eq('username', account.username).maybeSingle();
      if (duplicate) return json(409, { error: 'Tên tài khoản đã tồn tại.' });
      const email = `${account.username}@meai.local`;
      const { data: created, error: createError } = await service.auth.admin.createUser({
        email, password: account.password, email_confirm: true,
        user_metadata: { username: account.username },
      });
      if (createError || !created.user) return json(400, { error: createError?.message || 'Không tạo được tài khoản.' });
      const { error: profileError } = await service.from('profiles').insert({
        id: created.user.id, username: account.username, full_name: account.full_name,
        class_name: account.class_name, role: account.role, must_change_password: true, active: true,
      });
      if (profileError) {
        await service.auth.admin.deleteUser(created.user.id).catch(() => {});
        return json(500, { error: 'Không lưu được hồ sơ tài khoản; thao tác tạo đã được hủy.' });
      }
      const auditSaved = await audit(service, actorId, 'user_created', created.user.id,
        { username: account.username, role: account.role });
      return json(200, { ok: true, user: { id: created.user.id, username: account.username,
        full_name: account.full_name, class_name: account.class_name, role: account.role },
        password: account.password, audit_warning: !auditSaved });
    }

    if (action === 'bulk_create') {
      if (!Array.isArray(body.rows) || body.rows.length > 500) {
        return json(400, { error: 'Mỗi lần nhập tối đa 500 dòng.' });
      }
      const seen = new Set<string>();
      const results = [];
      for (const raw of body.rows as Record<string, unknown>[]) {
        let username = String(raw?.username || '').trim().toLowerCase();
        const row = Number.isInteger(Number(raw?.row)) ? Number(raw.row) : null;
        try {
          const account = normalizeAccount({ ...raw, username });
          username = account.username;
          if (seen.has(username)) throw new Error('Username bị trùng trong file.');
          seen.add(username);
          const { data: duplicate } = await service.from('profiles').select('id')
            .eq('username', username).maybeSingle();
          if (duplicate) throw new Error('Tên tài khoản đã tồn tại.');
          const { data: created, error: createError } = await service.auth.admin.createUser({
            email: `${username}@meai.local`, password: account.password, email_confirm: true,
            user_metadata: { username },
          });
          if (createError || !created.user) throw new Error(createError?.message || 'Không tạo được tài khoản.');
          const { error: profileError } = await service.from('profiles').insert({
            id: created.user.id, username, full_name: account.full_name,
            class_name: account.class_name, role: 'user', must_change_password: true, active: true,
          });
          if (profileError) {
            await service.auth.admin.deleteUser(created.user.id).catch(() => {});
            throw new Error('Không lưu được hồ sơ tài khoản; thao tác tạo đã được hủy.');
          }
          results.push({ row, username, ok: true, password: account.password });
        } catch (error) {
          results.push({ row, username, ok: false, error: error instanceof Error ? error.message : 'Không tạo được tài khoản.' });
        }
      }
      const createdRows = results.filter(item => item.ok);
      const auditSaved = await audit(service, actorId, 'users_excel_imported', '', {
        created: createdRows.length, attempted: results.length,
        failed: results.length - createdRows.length,
      });
      return json(200, { ok: true, results, audit_warning: !auditSaved });
    }

    if (action === 'reset_password') {
      const userId = String(body.user_id || '');
      if (!uuidPattern.test(userId)) return json(400, { error: 'Mã tài khoản không hợp lệ.' });
      const password = temporaryPassword();
      const { error: resetError } = await service.auth.admin.updateUserById(userId, { password });
      if (resetError) return json(400, { error: 'Không đặt lại được mật khẩu.' });
      const { error: profileError } = await service.from('profiles')
        .update({ must_change_password: true }).eq('id', userId);
      if (profileError) return json(500, { error: 'Đã đổi mật khẩu nhưng chưa cập nhật được cờ đổi mật khẩu.' });
      const auditSaved = await audit(service, actorId, 'user_password_reset', userId, {});
      return json(200, { ok: true, password, audit_warning: !auditSaved });
    }

    if (action === 'set_active') {
      const userId = String(body.user_id || '');
      if (!uuidPattern.test(userId) || typeof body.active !== 'boolean') {
        return json(400, { error: 'Thông tin trạng thái tài khoản không hợp lệ.' });
      }
      if (userId === actorId && body.active === false) {
        return json(400, { error: 'Admin không thể tự khóa tài khoản của mình.' });
      }
      const { data: target } = await service.from('profiles').select('id,active')
        .eq('id', userId).maybeSingle();
      if (!target) return json(404, { error: 'Không tìm thấy tài khoản.' });
      const { error: updateError } = await service.from('profiles')
        .update({ active: body.active }).eq('id', userId);
      if (updateError) return json(400, { error: 'Không cập nhật được trạng thái tài khoản.' });
      const auditSaved = await audit(service, actorId, 'user_active_changed', userId,
        { was_active: target.active, active: body.active });
      return json(200, { ok: true, user_id: userId, active: body.active, audit_warning: !auditSaved });
    }

    return json(400, { error: 'Thao tác tài khoản không được hỗ trợ.' });
  } catch {
    return json(500, { error: 'Không hoàn tất được thao tác quản trị.' });
  }
});

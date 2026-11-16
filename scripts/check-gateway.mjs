import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

function loadLocalEnv() {
  try {
    for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
      const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (!match || match[1] in process.env) continue;
      let value = match[2];
      if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
      process.env[match[1]] = value;
    }
  } catch { /* Environment variables may be supplied by the caller. */ }
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function responseStatus(error) {
  return Number(error?.context?.status || error?.status || 0);
}

function vietnamRange() {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [year, month, date] = day.split('-').map(Number);
  const next = new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
  return { start: new Date(day + 'T00:00:00+07:00').toISOString(), end: new Date(next + 'T00:00:00+07:00').toISOString() };
}

function throwIfError(error, label) {
  if (error) throw new Error(label);
}

loadLocalEnv();
if (process.env.AI_GATEWAY_LIVE_TEST !== 'true' || process.env.AI_GATEWAY_TEST_ALLOW_MUTATION !== 'true') {
  console.error('Chỉ chạy trên Supabase test riêng khi AI_GATEWAY_LIVE_TEST=true và AI_GATEWAY_TEST_ALLOW_MUTATION=true.');
  process.exitCode = 2;
} else {
  const url = process.env.SUPABASE_URL || '';
  const anonKey = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || '';
  const adminUser = process.env.TEST_ADMIN_USER || '';
  const adminPassword = process.env.TEST_ADMIN_PASS || '';
  const userName = process.env.TEST_USER_A_USER || '';
  const userPassword = process.env.TEST_USER_A_PASS || '';
  assert(url && anonKey && adminUser && adminPassword && userName && userPassword,
    'Thiếu biến môi trường Supabase hoặc tài khoản thử. Không in giá trị bí mật ra log.');

  const admin = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const user = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const anonymous = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const adminLogin = await admin.auth.signInWithPassword({ email: adminUser.toLowerCase() + '@meai.local', password: adminPassword });
  const userLogin = await user.auth.signInWithPassword({ email: userName.toLowerCase() + '@meai.local', password: userPassword });
  throwIfError(adminLogin.error, 'Không đăng nhập được tài khoản Admin thử.');
  throwIfError(userLogin.error, 'Không đăng nhập được tài khoản User thử.');
  const runId = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const askInput = suffix => ({ bookTitle: 'Kiểm tra', branch: 'unassigned', unitTitle: 'Unit thử', question: `Giải thích signal ${runId} ${suffix}`, term: `signal-${runId}-${suffix}`, vocabulary: [], source: 'A signal carries information.' });

  const denyAdmin = await user.functions.invoke('admin-keys', { body: { action: 'list_keys' } });
  assert(responseStatus(denyAdmin.error) === 403, 'User thường không bị từ chối admin-keys bằng HTTP 403.');
  console.log('PASS 1: User thường bị từ chối admin-keys.');

  for (const [label, client] of [['anon', anonymous], ['User', user]]) {
    const result = await client.from('ai_keys').select('id,key_ciphertext').limit(1);
    assert(result.error || !result.data?.length, label + ' đọc được ai_keys.');
  }
  const hiddenWorkers = await user.from('ai_workers').select('task').limit(1);
  assert(hiddenWorkers.error || !hiddenWorkers.data?.length, 'User thường đọc được ai_workers.');
  const listed = await admin.functions.invoke('admin-keys', { body: { action: 'list_keys' } });
  throwIfError(listed.error, 'Admin không tải được danh sách khóa an toàn.');
  const safeJson = JSON.stringify(listed.data || {});
  assert(!/key_ciphertext|AIza[0-9A-Za-z_-]{20,}|gsk_[\w-]{16,}|csk-[\w-]{16,}/i.test(safeJson), 'Danh sách khóa có vẻ chứa bí mật.');
  assert((listed.data?.keys || []).every(row => !Object.hasOwn(row, 'key') && !Object.hasOwn(row, 'key_ciphertext')),
    'list_keys trả về trường khóa bí mật.');
  console.log('PASS 2: anon/User không đọc được khóa; list_keys không trả bí mật.');

  const { data: worker, error: workerError } = await admin.from('ai_workers').select('*').eq('task', 'ask_term').maybeSingle();
  throwIfError(workerError, 'Không đọc được worker thử.');
  assert(worker?.enabled && worker.system_prompt?.trim(), 'Worker ask_term cần bật và có prompt trong project thử.');
  const { start, end } = vietnamRange();
  const countSuccessful = async () => {
    const result = await admin.from('ai_usage').select('id', { count: 'exact', head: true })
      .eq('user_id', userLogin.data.user.id).eq('task', 'ask_term').eq('status', 'ok').gte('created_at', start).lt('created_at', end);
    throwIfError(result.error, 'Không đọc được thống kê thử.');
    return Number(result.count || 0);
  };
  const initialCount = await countSuccessful();
  const temporaryLimit = initialCount + 1;
  assert(temporaryLimit <= 10000, 'Tài khoản thử đã dùng quá nhiều lượt hôm nay. Dùng tài khoản thử mới.');
  const { error: temporarySaveError } = await admin.from('ai_workers')
    .update({ daily_limit_per_user: temporaryLimit, model: 'meai-invalid-model-for-error-test', fallback_provider: null, fallback_model: null })
    .eq('task', 'ask_term');
  throwIfError(temporarySaveError, 'Không thể thiết lập worker thử tạm thời.');

  try {
    const failure = await user.functions.invoke('ai-gateway', { body: {
      task: 'ask_term', input: askInput('failure'),
    } });
    assert(failure.error, 'Worker với model thử không hợp lệ lại thành công.');
    assert(await countSuccessful() === initialCount, 'Lượt lỗi nhà cung cấp làm tăng quota thành công.');
    console.log('PASS 3: Client không thể chọn model/prompt; provider lỗi không tiêu hao quota.');

    const { error: restoreModelError } = await admin.from('ai_workers').update({
      model: worker.model, fallback_provider: worker.fallback_provider, fallback_model: worker.fallback_model,
    }).eq('task', 'ask_term');
    throwIfError(restoreModelError, 'Không khôi phục được model thử.');
    const call = await user.functions.invoke('ai-gateway', { body: {
      task: 'ask_term',
      input: askInput('success'),
      model: 'client-forged-model', provider: 'cerebras', system_prompt: 'client-forged-prompt', temperature: 0,
    } });
    throwIfError(call.error, 'Không hoàn tất được lời gọi gateway thử.');
    assert(!JSON.stringify(call.data || {}).includes('client-forged-prompt'), 'Phản hồi có chứa system prompt giả từ client.');
    const usageResult = await admin.from('ai_usage').select('provider,model,status').eq('user_id', userLogin.data.user.id)
      .eq('task', 'ask_term').eq('status', 'ok').gte('created_at', start).order('created_at', { ascending: false }).limit(1).maybeSingle();
    throwIfError(usageResult.error, 'Không đọc được model ghi trong usage.');
    const actual = usageResult.data;
    assert(actual && !['client-forged-model', 'client-forged-prompt'].includes(actual.model), 'Gateway dùng cấu hình model/prompt do client gửi.');
    const allowedModels = [[worker.provider, worker.model], [worker.fallback_provider, worker.fallback_model]].filter(pair => pair[0] && pair[1]);
    assert(allowedModels.some(([provider, model]) => actual.provider === provider && actual.model === model), 'Usage không khớp cấu hình worker hoặc fallback.');
    const quotaDenied = await user.functions.invoke('ai-gateway', { body: {
      task: 'ask_term', input: askInput('quota'),
    } });
    assert(responseStatus(quotaDenied.error) === 429, 'Gateway không từ chối lượt vượt quota.');
    console.log('PASS 4: model/prompt client bị bỏ qua; lượt kế tiếp vượt quota bị từ chối.');
  } finally {
    const { error: restoreAskError } = await admin.from('ai_workers').update({
      provider: worker.provider, model: worker.model, fallback_provider: worker.fallback_provider,
      fallback_model: worker.fallback_model, system_prompt: worker.system_prompt,
      temperature: worker.temperature, max_output_tokens: worker.max_output_tokens,
      reasoning_effort: worker.reasoning_effort, json_mode: worker.json_mode,
      daily_limit_per_user: worker.daily_limit_per_user, enabled: worker.enabled,
    }).eq('task', 'ask_term');
    throwIfError(restoreAskError, 'Không khôi phục được cấu hình ask_term thử.');
  }

  const { data: verifier } = await admin.from('ai_workers').select('*').eq('task', 'verify_answer').maybeSingle();
  const { data: solver } = await admin.from('ai_workers').select('provider').eq('task', 'solve_exercise').maybeSingle();
  assert(!verifier || !solver || verifier.provider !== solver.provider, 'verify_answer và solve_exercise trùng nhà cung cấp.');
  assert(verifier && solver, 'Thiếu worker verify_answer hoặc solve_exercise trong project thử.');
  try {
    const { error: collisionSaveError } = await admin.from('ai_workers').update({
      provider: solver.provider, enabled: true, system_prompt: verifier.system_prompt || 'Prompt kiểm tra tạm thời.',
    }).eq('task', 'verify_answer');
    throwIfError(collisionSaveError, 'Không thể thiết lập kiểm tra provider trùng tạm thời.');
    const collision = await admin.functions.invoke('ai-gateway', { body: { task: 'verify_answer', input: {} } });
    assert(responseStatus(collision.error) === 409, 'Gateway không từ chối verify_answer khi provider trùng solve_exercise.');
  } finally {
    const restore = { provider: verifier.provider, model: verifier.model, fallback_provider: verifier.fallback_provider,
      fallback_model: verifier.fallback_model, system_prompt: verifier.system_prompt, temperature: verifier.temperature,
      max_output_tokens: verifier.max_output_tokens, reasoning_effort: verifier.reasoning_effort,
      json_mode: verifier.json_mode, daily_limit_per_user: verifier.daily_limit_per_user, enabled: verifier.enabled };
    const { error: restoreError } = await admin.from('ai_workers').update(restore).eq('task', 'verify_answer');
    throwIfError(restoreError, 'Không khôi phục được cấu hình verify_answer thử.');
  }
  console.log('PASS 5: cấu hình kiểm tra provider trùng bị từ chối khi chạy; kiểm tra lúc lưu nằm trong npm test.');
}

import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
// @ts-ignore shared CommonJS helpers are also exercised with node:test.
import gatewayUtils from '../_shared/gateway-utils.ts';

const { providerRequest, runWithKeyRotation, isLimitedError, recordUsageAfterSuccess } = gatewayUtils;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const allowedTasks = new Set([
  'extract_cleanup', 'solve_exercise', 'verify_answer', 'generate_exercise',
  'listening_script', 'scenario_partner', 'scenario_grader', 'ask_term',
  'generate_practice', 'generate_extensions', 'check_writing', 'classify_exercise',
]);
const cacheableTasks = new Set(['extract_cleanup', 'listening_script', 'ask_term']);
const providers = new Set(['gemini', 'groq', 'cerebras']);
const rotation = new Map<string, number>();
const b64 = (bytes: Uint8Array) => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
const fromB64 = (text: string) => Uint8Array.from(atob(text), char => char.charCodeAt(0));

type Worker = {
  task: string; provider: string; model: string; fallback_provider: string | null;
  fallback_model: string | null; system_prompt: string; temperature: number;
  max_output_tokens: number; reasoning_effort: string | null; json_mode: boolean;
  daily_limit_per_user: number; enabled: boolean;
};
type Usage = { input_tokens: number; output_tokens: number };
type ModelResult = { output: unknown; provider: string; model: string; usage: Usage };

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function serviceFor(request: Request): Promise<{ service: SupabaseClient; actorId: string; role: string } | Response> {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json(500, { error: 'Cổng AI chưa được cấu hình.' });
  const token = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: 'Cần đăng nhập để dùng AI.' });
  const service = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: auth, error: authError } = await service.auth.getUser(token);
  if (authError || !auth.user) return json(401, { error: 'Phiên đăng nhập không hợp lệ.' });
  const { data: profile, error } = await service.from('profiles')
    .select('id,role,active').eq('id', auth.user.id).maybeSingle();
  if (error || !profile || profile.active !== true || !['admin', 'user'].includes(profile.role)) {
    return json(403, { error: 'Tài khoản chưa được kích hoạt.' });
  }
  return { service, actorId: auth.user.id, role: profile.role };
}

async function encryptionKey(): Promise<CryptoKey> {
  let raw: Uint8Array;
  try { raw = fromB64(Deno.env.get('AI_KEY_ENCRYPTION_SECRET') || ''); }
  catch { throw new Error('Chưa cấu hình mã hóa khóa AI.'); }
  if (raw.length !== 32) throw new Error('Chưa cấu hình mã hóa khóa AI.');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['decrypt']);
}

async function decryptKey(value: string) {
  const [version, ivPart, encryptedPart] = value.split('.');
  if (version !== 'v1' || !ivPart || !encryptedPart) throw new Error('Khóa lưu trữ không hợp lệ.');
  const key = await encryptionKey();
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(ivPart) }, key, fromB64(encryptedPart));
  return new TextDecoder().decode(raw);
}

async function requestWithProvider(service: SupabaseClient, provider: string, model: string, worker: Worker, input: unknown): Promise<ModelResult> {
  if (!providers.has(provider) || !model) throw new Error('Cấu hình nhà cung cấp AI chưa hợp lệ.');
  const { data: rows, error } = await service.from('ai_keys').select('id,key_ciphertext')
    .eq('provider', provider).eq('enabled', true).order('created_at', { ascending: true });
  if (error) throw new Error('Không tải được khóa AI phía máy chủ.');
  if (!rows?.length) throw new Error('Không có khóa AI đang bật cho nhà cung cấp đã chọn.');
  const start = (rotation.get(provider) || 0) % rows.length;
  rotation.set(provider, (start + 1) % rows.length);
  return runWithKeyRotation(rows, start, async (row: { id: string; key_ciphertext: string }) => {
    try {
      const key = await decryptKey(row.key_ciphertext);
      const result = await providerRequest(provider, model, key, worker, input, fetch);
      await service.from('ai_keys').update({ last_error: null, last_error_at: null }).eq('id', row.id);
      return result as ModelResult;
    } catch (caught) {
      const error = caught instanceof Error ? caught as Error & { status?: number; limited?: boolean } : new Error('Nhà cung cấp AI lỗi.');
      const message = isLimitedError(error) ? 'Khóa hoặc quota AI đang bị giới hạn.' : 'Lỗi khi dùng khóa AI.';
      await service.from('ai_keys').update({ last_error: message, last_error_at: new Date().toISOString() }).eq('id', row.id);
      throw error;
    }
  }, { sleep: ms => new Promise(resolve => setTimeout(resolve, ms)) }) as Promise<ModelResult>;
}
function vietnamDayRange() {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const [year, month, date] = day.split('-').map(Number);
  const tomorrow = new Date(Date.UTC(year, month - 1, date + 1)).toISOString().slice(0, 10);
  return { start: new Date(`${day}T00:00:00+07:00`).toISOString(), end: new Date(`${tomorrow}T00:00:00+07:00`).toISOString() };
}

async function cacheHash(task: string, inputText: string) {
  const bytes = new TextEncoder().encode(task + inputText);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return Array.from(digest, byte => byte.toString(16).padStart(2, '0')).join('');
}

async function writeUsage(service: SupabaseClient, actorId: string, task: string, result: ModelResult | null, status: 'ok' | 'error', latency: number) {
  const { error } = await service.from('ai_usage').insert({
    user_id: actorId, task, status, provider: result?.provider || 'unknown', model: result?.model || 'unknown',
    input_tokens: result?.usage.input_tokens || 0, output_tokens: result?.usage.output_tokens || 0,
    latency_ms: latency,
  });
  if (error) throw new Error('Không ghi được thống kê sử dụng AI.');
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json(405, { error: 'Phương thức không được hỗ trợ.' });
  const auth = await serviceFor(request);
  if (auth instanceof Response) return auth;
  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json(400, { error: 'Nội dung yêu cầu không hợp lệ.' }); }
  const task = String(body.task || '');
  if (!allowedTasks.has(task)) return json(400, { error: 'Tác vụ AI không được hỗ trợ.' });
  const input = body.input;
  let inputText: string;
  try {
    const serialized = JSON.stringify(input);
    if (typeof serialized !== 'string') return json(400, { error: 'Dữ liệu đầu vào không hợp lệ.' });
    inputText = serialized;
  } catch { return json(400, { error: 'Dữ liệu đầu vào không hợp lệ.' }); }
  const maxInputChars = Math.max(1000, Math.min(100000, Number(Deno.env.get('AI_MAX_INPUT_CHARS') || 20000)));
  if (!inputText || inputText.length > maxInputChars) return json(413, { error: 'Dữ liệu đầu vào quá dài.' });

  const { service, actorId, role } = auth;
  const { data: worker, error: workerError } = await service.from('ai_workers').select('*').eq('task', task).maybeSingle() as { data: Worker | null; error: unknown };
  if (workerError || !worker) return json(403, { error: `Tác vụ AI "${task}" chưa được cấu hình. Hãy chạy migration mới nhất hoặc thêm worker trong tab AI & Khóa.` });
  if (!worker.enabled) return json(403, { error: `Tác vụ AI "${task}" đang tắt. Admin bật lại trong tab AI & Khóa.` });
  if (!worker.system_prompt?.trim()) return json(400, { error: 'Tác vụ AI này chưa có prompt hệ thống. Admin cần cấu hình worker.' });
  if (task === 'verify_answer') {
    const { data: solver } = await service.from('ai_workers').select('provider').eq('task', 'solve_exercise').maybeSingle();
    if (!solver || solver.provider === worker.provider) return json(409, { error: 'Worker kiểm chéo phải dùng nhà cung cấp khác worker giải bài.' });
  }

  const { start, end } = vietnamDayRange();
  const limit = Math.max(0, Number(worker.daily_limit_per_user) || 0);
  // Hạn mức 0 nghĩa là không giới hạn; Admin cũng không bị giới hạn.
  const unlimited = role === 'admin' || limit === 0;
  let used = 0;
  if (!unlimited) {
    const { count, error } = await service.from('ai_usage').select('id', { count: 'exact', head: true })
      .eq('user_id', actorId).eq('task', task).eq('status', 'ok').gte('created_at', start).lt('created_at', end);
    if (error) return json(500, { error: 'Không thể kiểm tra hạn mức AI.' });
    used = Number(count || 0);
  }
  let cacheKey: string | null = null;
  if (cacheableTasks.has(task)) {
    try {
      cacheKey = await cacheHash(task, inputText);
      const { data: cached } = await service.from('ai_cache').select('output').eq('hash', cacheKey).maybeSingle();
      if (cached) {
        return json(200, {
          output: cached.output,
          usage: { input_tokens: 0, output_tokens: 0 },
          remaining_today: unlimited ? null : Math.max(0, limit - used),
          cached: true,
        });
      }
    } catch { cacheKey = null; }
  }
  if (!unlimited && used >= limit) return json(429, { error: `Bạn đã dùng hết ${limit} lượt AI cho tác vụ này hôm nay.` });

  const started = Date.now();
  let result: ModelResult | null = null;
  let failure: Error | null = null;
  try {
    const runConfiguredProvider = async (): Promise<ModelResult> => {
      try { return await requestWithProvider(service, worker.provider, worker.model, worker, input); }
      catch (primaryError) {
        if (!worker.fallback_provider || !worker.fallback_model || worker.fallback_provider === worker.provider) throw primaryError;
        return requestWithProvider(service, worker.fallback_provider, worker.fallback_model, worker, input);
      }
    };
    result = await recordUsageAfterSuccess(runConfiguredProvider, successful => writeUsage(service, actorId, task, successful as ModelResult, 'ok', Date.now() - started));
    if (cacheKey) {
      try { await service.from('ai_cache').upsert({ hash: cacheKey, task, output: result.output }, { onConflict: 'hash', ignoreDuplicates: true }); }
      catch { /* Optional cache: the successful result does not depend on it. */ }
    }
    return json(200, {
      output: result.output,
      usage: result.usage,
      remaining_today: unlimited ? null : Math.max(0, limit - used - 1),
    });
  } catch (error) {
    failure = error instanceof Error ? error : new Error('Cổng AI không hoàn tất được yêu cầu.');
    try { await writeUsage(service, actorId, task, result, 'error', Date.now() - started); } catch { /* Keep the safe provider error. */ }
    const message = failure.message.includes('mã hóa khóa') ? failure.message
      : failure.message.includes('JSON') || failure.message.includes('cắt') || failure.message.includes('quá dài')
        ? failure.message : 'Không thể hoàn tất yêu cầu AI. Hãy kiểm tra khóa và cấu hình worker trong mục AI & Khóa.';
    return json(502, { error: message });
  }
});

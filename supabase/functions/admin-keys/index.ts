import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
// @ts-ignore shared CommonJS helpers are also exercised with node:test.
import gatewayUtils from '../_shared/gateway-utils.cjs';

const { testProviderKey } = gatewayUtils;

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const providers = new Set(['gemini', 'groq', 'cerebras']);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const b64 = (bytes: Uint8Array) => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
const fromB64 = (text: string) => Uint8Array.from(atob(text), char => char.charCodeAt(0));

function json(status: number, body: unknown) {
  return new Response(JSON.stringify(body), { status, headers });
}

async function authorize(request: Request): Promise<{ service: SupabaseClient; actorId: string } | Response> {
  const url = Deno.env.get('SUPABASE_URL');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceKey) return json(500, { error: 'Edge Function chưa được cấu hình.' });
  const token = (request.headers.get('Authorization') || '').match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return json(401, { error: 'Cần đăng nhập.' });
  const service = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await service.auth.getUser(token);
  if (error || !data.user) return json(401, { error: 'Phiên đăng nhập không hợp lệ.' });
  const { data: actor, error: profileError } = await service.from('profiles')
    .select('id,role,active').eq('id', data.user.id).maybeSingle();
  if (profileError || actor?.role !== 'admin' || actor.active !== true) {
    return json(403, { error: 'Chức năng này chỉ dành cho Admin đang hoạt động.' });
  }
  return { service, actorId: data.user.id };
}

async function encryptionKey(): Promise<CryptoKey> {
  const value = Deno.env.get('AI_KEY_ENCRYPTION_SECRET') || '';
  let raw: Uint8Array;
  try { raw = fromB64(value); } catch { throw new Error('AI_KEY_ENCRYPTION_SECRET chưa đúng định dạng.'); }
  if (raw.length !== 32) throw new Error('AI_KEY_ENCRYPTION_SECRET phải giải mã thành 32 byte.');
  return crypto.subtle.importKey('raw', raw, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function encryptKey(secret: string) {
  const key = await encryptionKey();
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(secret)));
  return `v1.${b64(iv)}.${b64(ciphertext)}`;
}

async function decryptKey(value: string) {
  const [version, ivPart, encryptedPart] = value.split('.');
  if (version !== 'v1' || !ivPart || !encryptedPart) throw new Error('Không giải mã được khóa đã lưu.');
  const key = await encryptionKey();
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: fromB64(ivPart) }, key, fromB64(encryptedPart));
  return new TextDecoder().decode(raw);
}

Deno.serve(async request => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers });
  if (request.method !== 'POST') return json(405, { error: 'Phương thức không được hỗ trợ.' });
  const auth = await authorize(request);
  if (auth instanceof Response) return auth;

  let body: Record<string, unknown>;
  try { body = await request.json(); } catch { return json(400, { error: 'Nội dung yêu cầu không hợp lệ.' }); }
  const action = String(body.action || '');
  const { service } = auth;

  try {
    if (action === 'list_keys') {
      const { data, error } = await service.from('ai_keys')
        .select('id,provider,label,key_last4,enabled,created_at,last_error,last_error_at').order('created_at', { ascending: false });
      if (error) return json(500, { error: 'Không tải được danh sách khóa AI.' });
      return json(200, { keys: data || [] });
    }
    if (action === 'add_key') {
      const provider = String(body.provider || '');
      const label = String(body.label || '').trim().slice(0, 80);
      const secret = String(body.key || '').trim();
      if (!providers.has(provider) || secret.length < 8 || secret.length > 1000) return json(400, { error: 'Nhà cung cấp, nhãn hoặc khóa API không hợp lệ.' });
      const ciphertext = await encryptKey(secret);
      const { data, error } = await service.from('ai_keys').insert({
        provider, label: label || provider, key_ciphertext: ciphertext,
        key_last4: secret.slice(-4), enabled: true,
      }).select('id,provider,label,key_last4,enabled,created_at,last_error,last_error_at').single();
      if (error || !data) return json(500, { error: 'Không lưu được khóa API.' });
      return json(200, { key: data });
    }
    if (action === 'toggle_key') {
      const id = String(body.id || '');
      if (!uuidPattern.test(id) || typeof body.enabled !== 'boolean') return json(400, { error: 'Thông tin khóa không hợp lệ.' });
      const { data, error } = await service.from('ai_keys').update({ enabled: body.enabled }).eq('id', id)
        .select('id,provider,label,key_last4,enabled,created_at,last_error,last_error_at').maybeSingle();
      if (error || !data) return json(404, { error: 'Không tìm thấy khóa cần cập nhật.' });
      return json(200, { key: data });
    }
    if (action === 'delete_key') {
      const id = String(body.id || '');
      if (!uuidPattern.test(id)) return json(400, { error: 'Mã khóa không hợp lệ.' });
      const { error } = await service.from('ai_keys').delete().eq('id', id);
      if (error) return json(500, { error: 'Không xóa được khóa API.' });
      return json(200, { ok: true });
    }
    if (action === 'test_key') {
      const id = String(body.id || '');
      if (!uuidPattern.test(id)) return json(400, { error: 'Mã khóa không hợp lệ.' });
      const { data, error } = await service.from('ai_keys').select('id,provider,key_ciphertext').eq('id', id).maybeSingle();
      if (error || !data) return json(404, { error: 'Không tìm thấy khóa cần kiểm tra.' });
      try {
        await testProviderKey(data.provider, await decryptKey(data.key_ciphertext), fetch);
        await service.from('ai_keys').update({ last_error: null, last_error_at: null }).eq('id', id);
        return json(200, { ok: true });
      } catch (error) {
        const safeMessage = error instanceof Error ? error.message : 'Không kiểm tra được khóa API.';
        await service.from('ai_keys').update({ last_error: safeMessage, last_error_at: new Date().toISOString() }).eq('id', id);
        return json(400, { error: safeMessage });
      }
    }
    return json(400, { error: 'Thao tác quản lý khóa không được hỗ trợ.' });
  } catch (error) {
    const message = error instanceof Error && /AI_KEY_ENCRYPTION_SECRET/.test(error.message)
      ? error.message : 'Không hoàn tất được thao tác quản lý khóa AI.';
    return json(500, { error: message });
  }
});

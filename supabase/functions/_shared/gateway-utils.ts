function retryDelay(response, body, provider) {
  const header = response?.headers?.get?.('retry-after');
  if (header) {
    const seconds = Number(header);
    if (Number.isFinite(seconds)) return Math.max(0, seconds * 1000);
    const date = Date.parse(header);
    if (Number.isFinite(date)) return Math.max(0, date - Date.now());
  }
  if (provider === 'gemini') {
    const error = body?.error;
    const details = Array.isArray(error?.details) ? error.details : [];
    for (const value of [error?.retryDelay, ...details.map(item => item?.retryDelay)].filter(Boolean)) {
      const match = String(value).match(/^\s*(\d+(?:\.\d+)?)\s*s\s*$/i);
      if (match) return Math.max(0, Number(match[1]) * 1000);
    }
  }
  return null;
}

function safeProviderMessage(status) {
  if (status === 401 || status === 403) return 'Nhà cung cấp từ chối khóa API.';
  if (status === 429) return 'Khóa hoặc quota AI đang bị giới hạn.';
  if (status >= 500) return 'Nhà cung cấp AI đang tạm thời gặp sự cố.';
  return 'Nhà cung cấp AI không xử lý được yêu cầu.';
}

function isLimitedError(error) {
  return error?.status === 429 || error?.limited === true;
}

async function readJson(response) {
  return await response.json().catch(() => ({}));
}

async function providerRequest(provider, model, key, worker, input, fetchFn = globalThis.fetch) {
  const jsonMode = !!worker.json_mode;
  let initialBudget = Math.max(1, Math.min(6000, Number(worker.max_output_tokens) || 2000));
  if (provider === 'groq' && model.startsWith('openai/gpt-oss-')) initialBudget = Math.min(6000, Math.max(initialBudget, jsonMode ? 4000 : 1800));
  const inputText = JSON.stringify(input);
  const execute = async (budget, retried = false) => {
    let response;
    if (provider === 'gemini') {
      const thinkingLevel = ['low', 'medium', 'high'].includes(String(worker.reasoning_effort)) ? worker.reasoning_effort : 'low';
      response = await fetchFn(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: worker.system_prompt }] },
          contents: [{ role: 'user', parts: [{ text: inputText }] }],
          generationConfig: {
            temperature: Number(worker.temperature), maxOutputTokens: budget,
            ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
            thinkingConfig: { thinkingLevel },
          },
        }), signal: AbortSignal.timeout(180000),
      });
    } else {
      const endpoint = provider === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.cerebras.ai/v1/chat/completions';
      const payload = {
        model, messages: [{ role: 'system', content: worker.system_prompt }, { role: 'user', content: inputText }],
        temperature: Number(worker.temperature), max_completion_tokens: budget,
      };
      if (provider === 'groq' && model.startsWith('openai/gpt-oss-')) payload.reasoning_effort = worker.reasoning_effort || 'low';
      if (jsonMode) payload.response_format = { type: 'json_object' };
      response = await fetchFn(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
        body: JSON.stringify(payload), signal: AbortSignal.timeout(180000),
      });
    }
    const body = await readJson(response);
    if (!response.ok) {
      const error = new Error(safeProviderMessage(response.status));
      error.status = response.status;
      error.limited = response.status === 429 || /quota|rate.?limit|resource_exhausted|too many requests/i.test(JSON.stringify(body));
      error.retryAfterMs = retryDelay(response, body, provider) ?? undefined;
      throw error;
    }
    const choices = body.choices;
    const candidates = body.candidates;
    const candidate = candidates?.[0];
    const finishReason = provider === 'gemini' ? String(candidate?.finishReason || '') : String(choices?.[0]?.finish_reason || '');
    const outputText = provider === 'gemini'
      ? ((candidate?.content?.parts || []).map(part => String(part.text || '')).join('')).trim()
      : String(choices?.[0]?.message?.content || '').trim();
    if (!outputText || finishReason === 'MAX_TOKENS' || finishReason === 'length') {
      if (!retried && (provider === 'groq' || provider === 'cerebras') && budget < 6000) return execute(Math.min(6000, budget * 2), true);
      const error = new Error('AI trả kết quả bị cắt hoặc rỗng. Hãy thử lại hoặc giảm đầu vào.');
      error.code = 'AI_TRUNCATED';
      throw error;
    }
    let output = outputText;
    if (jsonMode) {
      const cleaned = outputText.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
      try { output = JSON.parse(cleaned); }
      catch {
        const error = new Error('AI trả về JSON không hợp lệ. Chưa lưu kết quả.');
        error.code = 'AI_INVALID_JSON';
        throw error;
      }
    }
    const usage = provider === 'gemini' ? body.usageMetadata : body.usage;
    return {
      output, provider, model,
      usage: provider === 'gemini'
        ? { input_tokens: Number(usage?.promptTokenCount) || 0, output_tokens: Number(usage?.candidatesTokenCount) || 0 }
        : { input_tokens: Number(usage?.prompt_tokens) || 0, output_tokens: Number(usage?.completion_tokens) || 0 },
    };
  };
  return execute(initialBudget);
}

async function runWithKeyRotation(rows, start, requestKey, { sleep = ms => new Promise(resolve => setTimeout(resolve, ms)), onWait = () => {}, onError = () => {} } = {}) {
  if (!rows?.length) throw new Error('Không có khóa AI đang bật cho nhà cung cấp đã chọn.');
  let lastErrors = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const errors = [];
    for (let offset = 0; offset < rows.length; offset++) {
      const row = rows[(start + offset) % rows.length];
      try { return await requestKey(row); }
      catch (error) { errors.push(error); await onError(row, error); }
    }
    lastErrors = errors;
    const waitValues = errors.map(error => Number(error?.retryAfterMs)).filter(value => Number.isFinite(value) && value >= 0);
    const waitMs = waitValues.length ? Math.min(...waitValues) : null;
    if (attempt === 0 && errors.every(isLimitedError) && waitMs !== null && waitMs <= 20000) {
      onWait(Math.ceil(waitMs / 1000));
      await sleep(waitMs);
      continue;
    }
    break;
  }
  if (lastErrors.length && lastErrors.every(isLimitedError)) throw new Error('Tất cả khóa AI đang bị giới hạn hoặc hết quota.');
  throw lastErrors.at(-1) || new Error('Không có khóa AI khả dụng.');
}

async function recordUsageAfterSuccess(call, record) {
  const result = await call();
  await record(result);
  return result;
}

async function testProviderKey(provider, key, fetchFn = globalThis.fetch) {
  let url, headers, body;
  if (provider === 'gemini') {
    url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent';
    headers = { 'Content-Type': 'application/json', 'x-goog-api-key': key };
    body = { contents: [{ role: 'user', parts: [{ text: 'Trả lời đúng một từ: OK' }] }], generationConfig: { maxOutputTokens: 8, thinkingConfig: { thinkingLevel: 'low' } } };
  } else {
    url = provider === 'groq' ? 'https://api.groq.com/openai/v1/chat/completions' : 'https://api.cerebras.ai/v1/chat/completions';
    headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` };
    body = { model: provider === 'groq' ? 'openai/gpt-oss-120b' : 'qwen-3.8-27b', messages: [{ role: 'user', content: 'Trả lời đúng một từ: OK' }], max_completion_tokens: provider === 'groq' ? 1800 : 16, reasoning_effort: 'low' };
  }
  let response;
  try { response = await fetchFn(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) }); }
  catch { throw new Error('Không kết nối được nhà cung cấp AI.'); }
  if (!response.ok) throw new Error(safeProviderMessage(response.status));
  return true;
}

const gatewayUtils = { retryDelay, isLimitedError, providerRequest, runWithKeyRotation, recordUsageAfterSuccess, testProviderKey };

export default gatewayUtils;
export { retryDelay, isLimitedError, providerRequest, runWithKeyRotation, recordUsageAfterSuccess, testProviderKey };

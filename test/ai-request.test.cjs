'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { providerRequest, runWithKeyRotation, recordUsageAfterSuccess, testProviderKey } = require('../supabase/functions/_shared/gateway-utils.cjs');

function response({ status = 200, body = {}, headers = {} } = {}) {
  const normalized = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: { get: name => normalized[String(name).toLowerCase()] || null },
    json: async () => body,
  };
}

function groqResponse(content, finishReason = 'stop', usage = { prompt_tokens: 12, completion_tokens: 8 }) {
  return response({ body: { choices: [{ finish_reason: finishReason, message: { content } }], usage } });
}

function geminiResponse(text = 'OK', finishReason = 'STOP') {
  return response({ body: { candidates: [{ finishReason, content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 9, candidatesTokenCount: 4 } } });
}

const groqWorker = (overrides = {}) => ({
  system_prompt: 'Prompt hệ thống thử.', temperature: 0.2, max_output_tokens: 1000,
  reasoning_effort: 'low', json_mode: false, ...overrides,
});

test('429 Retry-After waits once after all keys are limited, then retries', async () => {
  const payloads = [], waits = [], sleeps = [], keys = [{ key: 'key-a' }, { key: 'key-b' }];
  const fetchMock = async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return payloads.length <= 2
      ? response({ status: 429, body: { error: { message: 'rate limited' } }, headers: { 'retry-after': '0.01' } })
      : groqResponse('Roger.');
  };
  const result = await runWithKeyRotation(keys, 0,
    row => providerRequest('groq', 'openai/gpt-oss-120b', row.key, groqWorker(), 'short prompt', fetchMock),
    { onWait: value => waits.push(value), sleep: async ms => sleeps.push(ms) });
  assert.equal(result.output, 'Roger.');
  assert.equal(payloads.length, 3);
  assert.deepEqual(waits, [1]);
  assert.deepEqual(sleeps, [10]);
  assert.ok(payloads.every(payload => payload.reasoning_effort === 'low'));
});

test('Gemini retryDelay is read from rate limit details', async () => {
  const waits = [], sleeps = [];
  let calls = 0;
  const fetchMock = async () => {
    calls++;
    return calls === 1
      ? response({ status: 429, body: { error: { message: 'rate limited', details: [{ retryDelay: '0.5s' }] } } })
      : geminiResponse('Đã thử lại.');
  };
  const result = await runWithKeyRotation([{ key: 'key-a' }], 0,
    row => providerRequest('gemini', 'gemini-test', row.key, { system_prompt: 'Prompt', temperature: 0.2, max_output_tokens: 100, json_mode: false }, 'prompt', fetchMock),
    { onWait: value => waits.push(value), sleep: async ms => sleeps.push(ms) });
  assert.equal(result.output, 'Đã thử lại.');
  assert.equal(calls, 2);
  assert.deepEqual(waits, [1]);
  assert.deepEqual(sleeps, [500]);
});

test('failed 429 requests do not record successful usage', async () => {
  const usage = [], keys = [{ key: 'key-a' }, { key: 'key-b' }];
  const call = () => runWithKeyRotation(keys, 0,
    row => providerRequest('groq', 'openai/gpt-oss-120b', row.key, groqWorker(), 'short prompt',
      async () => response({ status: 429, body: { error: { message: 'rate limited' } } })),
    { sleep: async () => {} });
  await assert.rejects(recordUsageAfterSuccess(call, result => usage.push(result)), /Tất cả khóa AI/);
  assert.equal(usage.length, 0);
});

test('Groq empty completion retries once with double budget and low reasoning effort', async () => {
  const payloads = [];
  const fetchMock = async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return payloads.length === 1 ? groqResponse('') : groqResponse('Ready.');
  };
  const result = await providerRequest('groq', 'openai/gpt-oss-120b', 'key-a', groqWorker(), 'chat prompt', fetchMock);
  assert.equal(result.output, 'Ready.');
  assert.deepEqual(payloads.map(value => value.max_completion_tokens), [1800, 3600]);
  assert.ok(payloads.every(value => value.reasoning_effort === 'low'));
});

test('Groq empty completion stops after one doubled-budget retry', async () => {
  const payloads = [];
  await assert.rejects(providerRequest('groq', 'openai/gpt-oss-120b', 'key-a', groqWorker(), 'chat prompt', async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return groqResponse('');
  }), error => error.code === 'AI_TRUNCATED');
  assert.deepEqual(payloads.map(value => value.max_completion_tokens), [1800, 3600]);
});

test('Groq truncated JSON retries with doubled budget within the 6000 token cap', async () => {
  const payloads = [];
  const fetchMock = async (_url, options) => {
    payloads.push(JSON.parse(options.body));
    return payloads.length === 1 ? groqResponse('{"answer":', 'length') : groqResponse('{"answer":"OK"}');
  };
  const result = await providerRequest('groq', 'openai/gpt-oss-120b', 'key-a', groqWorker({ json_mode: true, max_output_tokens: 2400 }), 'JSON prompt', fetchMock);
  assert.deepEqual(result.output, { answer: 'OK' });
  assert.deepEqual(payloads.map(value => value.max_completion_tokens), [4000, 6000]);
});

test('Gemini MAX_TOKENS reports a cut result instead of invalid JSON', async () => {
  await assert.rejects(
    providerRequest('gemini', 'gemini-test', 'key-a', { system_prompt: 'Prompt', temperature: 0.2, max_output_tokens: 2000, json_mode: true }, 'JSON prompt', async () => geminiResponse('{"incomplete":', 'MAX_TOKENS')),
    error => error.code === 'AI_TRUNCATED' && /kết quả bị cắt/.test(error.message) && !/JSON không hợp lệ/.test(error.message),
  );
});

test('admin key connectivity check is isolated from learner quota and usage accounting', async () => {
  let calls = 0, requestBody;
  const result = await testProviderKey('gemini', 'temporary-test-key', async (_url, options) => {
    calls++;
    requestBody = JSON.parse(options.body);
    return geminiResponse('OK');
  });
  assert.equal(result, true);
  assert.equal(calls, 1);
  assert.equal(requestBody.contents[0].parts[0].text, 'Trả lời đúng một từ: OK');
});

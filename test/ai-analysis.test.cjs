'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { AI, gatewayTasks } = require('../src/ai.cjs');

test('Unit summary is not sent directly to a provider when no gateway task is allowed', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async () => { throw new Error('AI không được gọi trực tiếp từ ứng dụng.'); };
  try {
    const ai = new AI(async (task, input) => { calls.push({ task, input }); });
    const result = await ai.analyzeUnit({ readingText: 'READING_INPUT_SENTINEL', grammarText: 'GRAMMAR_INPUT_SENTINEL' });
    assert.deepEqual(calls, []);
    assert.equal(result.summary, '');
    assert.ok(result.validationWarnings.some(value => value.includes('Chưa có tác vụ AI được phép cho tóm tắt và CEFR')));
    assert.equal(gatewayTasks.has('analyze_unit'), false);
  } finally { global.fetch = originalFetch; }
});

test('large or nonstandard Unit input does not bypass the approved gateway task list', async () => {
  const originalFetch = global.fetch;
  const calls = [];
  global.fetch = async () => { throw new Error('AI không được gọi trực tiếp từ ứng dụng.'); };
  try {
    const ai = new AI(async (task, input) => { calls.push({ task, input }); });
    const result = await ai.analyzeUnit({
      source: 'UNIT_SOURCE_SENTINEL', readingText: 'Một đoạn văn tự soạn. '.repeat(1200),
      nonStandard: true, needVocabularyFallback: true, unparsedGlossaryRows: ['| hàng thử |'],
    });
    assert.deepEqual(calls, []);
    assert.ok(result.validationWarnings.some(value => value.includes('cần AI dự phòng')));
    assert.ok(result.validationWarnings.some(value => value.includes('task phân tích Unit')));
    assert.ok(result.validationWarnings.some(value => value.includes('task sửa hàng')));
  } finally { global.fetch = originalFetch; }
});

test('missing reading reports that summary and CEFR cannot be generated', async () => {
  const ai = new AI(async () => { throw new Error('Không được gọi tác vụ ngoài phạm vi.'); });
  const result = await ai.analyzeUnit({ source: 'UNIT_SOURCE_SENTINEL', readingText: '', grammarText: '' });
  assert.ok(result.validationWarnings.some(value => value.includes('Không có văn bản bài đọc')));
  assert.ok(result.validationWarnings.some(value => value.includes('Chưa có tác vụ AI được phép cho tóm tắt và CEFR')));
});

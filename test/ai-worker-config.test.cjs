'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { assertDistinctAIWorkerProviders } = require('../src/core.cjs');

test('verify_answer cannot use the solve_exercise provider when saving configuration', () => {
  assert.throws(
    () => assertDistinctAIWorkerProviders('verify_answer', 'gemini', 'gemini', 'groq'),
    /nhà cung cấp khác/,
  );
  assert.equal(assertDistinctAIWorkerProviders('verify_answer', 'groq', 'gemini', 'groq'), true);
});

test('changing solve_exercise cannot make it match the configured verifier provider', () => {
  assert.throws(
    () => assertDistinctAIWorkerProviders('solve_exercise', 'groq', 'gemini', 'groq'),
    /Đổi nhà cung cấp solve_exercise/,
  );
  assert.equal(assertDistinctAIWorkerProviders('solve_exercise', 'gemini', 'gemini', 'groq'), true);
  assert.equal(assertDistinctAIWorkerProviders('ask_term', 'gemini', 'gemini', 'gemini'), true);
});

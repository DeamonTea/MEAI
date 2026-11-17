'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { AI, gatewayTasks } = require('../src/ai.cjs');

const root = path.join(__dirname, '..');

function fakeAI(output) {
  const calls = [];
  return { calls, ai: new AI(async (task, input) => { calls.push({ task, input }); return { output }; }) };
}

test('generatePractice keeps only verifiable questions and caps at requested count', async () => {
  const { calls, ai } = fakeAI({
    questions: [
      { type: 'multiple_choice', question: 'Q1', options: ['a', 'b', 'c', 'd'], answerIndex: 1, evidence: 'nguồn 1', explanation: 'vì 1' },
      { type: 'multiple_choice', question: 'Q2', options: ['a', 'b'], answerIndex: 5, evidence: 'nguồn 2' },
      { type: 'multiple_choice', question: 'Q3', options: ['a', 'b'], evidence: 'nguồn 3' },
      { type: 'fill_blank', question: 'He ____ to school.', answer: 'goes', evidence: 'nguồn 4', explanation: 'vì 4' },
      { type: 'sentence_order', question: 'Sắp xếp câu.', answer: 'I am here.', evidence: 'nguồn 5' },
      { type: 'reading_comprehension', question: 'Q6', options: ['One', 'Two'], answerLabel: 'B', evidence: 'nguồn 6' },
    ],
  });
  const result = await ai.generatePractice({
    bookTitle: 'Book', unitTitle: 'Unit 1', source: 'Reading text',
    analysis: { vocabulary: [{ term: 'go', meaning: 'đi' }], readings: [{ content: 'Reading text' }] }, count: 5,
  });
  assert.equal(calls[0].task, 'generate_practice');
  assert.equal(calls[0].input.count, 5);
  assert.deepEqual(result.questions.map(question => question.type), ['multiple_choice', 'fill_blank', 'sentence_order', 'reading_comprehension']);
  assert.equal(result.questions[0].answerText, 'b');
  assert.equal(result.questions[1].answerText, 'goes');
  assert.equal(result.questions[3].answerIndex, 1);
  assert.equal(result.returned, 6);
});

test('generatePractice reports invalid payloads instead of saving empty practice', async () => {
  const { ai } = fakeAI({ questions: [] });
  await assert.rejects(ai.generatePractice({ bookTitle: 'Book', unitTitle: 'Unit' }), /không trả về câu luyện tập hợp lệ/);
  const wrong = fakeAI({ answers: [] }).ai;
  await assert.rejects(wrong.generatePractice({ bookTitle: 'Book', unitTitle: 'Unit' }), /không đúng cấu trúc/);
});

test('generateExtensions drops incomplete entries and keeps the rest', async () => {
  const { calls, ai } = fakeAI({
    vocabulary: [
      { term: 'radar', meaning: 'ra-đa', partOfSpeech: 'n', example: 'The radar is on.' },
      { term: 'sensor', meaning: '' },
    ],
    exercises: [
      { question: 'The ____ detects targets.', options: ['radar', 'desk'], answer: 'radar', explanation: 'trong bài' },
      { question: 'Thiếu đáp án', options: ['a'], answer: '' },
    ],
    readings: [
      { title: 'Watchkeeping', content: 'A short reading about a fictional watch.', questions: [{ question: 'Who is on watch?', answer: 'A fictional officer.' }, { question: '', answer: 'x' }] },
      { title: 'Trống', content: '   ' },
    ],
  });
  const result = await ai.generateExtensions({ bookTitle: 'Book', unitTitle: 'Unit 1', source: 'Reading text', analysis: { vocabulary: [], readings: [] } });
  assert.equal(calls[0].task, 'generate_extensions');
  assert.deepEqual(result.vocabulary.map(item => item.term), ['radar']);
  assert.equal(result.exercises.length, 1);
  assert.equal(result.readings.length, 1);
  assert.equal(result.readings[0].questions.length, 1);

  const empty = fakeAI({ vocabulary: [], exercises: [], readings: [] }).ai;
  await assert.rejects(empty.generateExtensions({ bookTitle: 'Book', unitTitle: 'Unit 1' }), /không trả về học liệu mở rộng hợp lệ/);
});

test('checkWriting validates the draft, score, and builds a progress comparison', async () => {
  const { ai } = fakeAI({});
  await assert.rejects(ai.checkWriting({ bookTitle: 'Book', unitTitle: 'Unit', text: 'Too short' }), /ít nhất 40 ký tự/);

  const valid = fakeAI({
    corrected: 'Corrected draft.', score: 7.5, strengths: ['Rõ ý'],
    corrections: [{ original: 'He go', corrected: 'He goes', reason: 'chia động từ' }, { original: 'x' }],
    recommendations: ['Ôn thì hiện tại đơn'], progressComparison: '',
  }).ai;
  const result = await valid.checkWriting({
    bookTitle: 'Book', unitTitle: 'Unit', text: 'This is my draft about a fictional watch and duty officer.',
    previous: [{ score: 6, user_submission: 'Older draft', ai_feedback: 'Ổn' }],
  });
  assert.equal(result.score, 7.5);
  assert.equal(result.corrected, 'Corrected draft.');
  assert.equal(result.corrections.length, 1);
  assert.equal(result.corrections[0].reason, 'chia động từ');
  assert.match(result.progressComparison, /Chưa đủ dữ liệu/);

  const first = fakeAI({ corrected: 'Fixed.', score: 5 }).ai;
  const firstResult = await first.checkWriting({ bookTitle: 'Book', unitTitle: 'Unit', text: 'This is my first draft about a fictional watch and duty officer.' });
  assert.match(firstResult.progressComparison, /bài viết đầu tiên/);

  const badScore = fakeAI({ corrected: 'Fixed.', score: 42 }).ai;
  await assert.rejects(badScore.checkWriting({ bookTitle: 'Book', unitTitle: 'Unit', text: 'This is my draft about a fictional watch and duty officer.' }), /điểm bài viết không hợp lệ/);
});

test('classifyExerciseSet accepts only known exercise kinds', async () => {
  const { calls, ai } = fakeAI({ kind: 'matching' });
  const result = await ai.classifyExerciseSet({ set: { title: 'Match', instruction: 'Match A with B', rawText: '1. radio  a. ...' } });
  assert.deepEqual(result, { kind: 'matching' });
  assert.equal(calls[0].task, 'classify_exercise');
  assert.match(calls[0].input.rawText, /radio/);

  await assert.rejects(fakeAI({ kind: 'made_up' }).ai.classifyExerciseSet({ set: { title: 'X' } }), /không nhận diện được dạng bài tập/);
});

test('gateway task lists stay in sync with the Edge Function allow-list', () => {
  const source = fs.readFileSync(path.join(root, 'supabase', 'functions', 'ai-gateway', 'index.ts'), 'utf8');
  const match = source.match(/const allowedTasks = new Set\(\[([\s\S]*?)\]\);/);
  assert.ok(match, 'không tìm thấy danh sách allowedTasks');
  const allowed = [...match[1].matchAll(/'([a-z_]+)'/g)].map(item => item[1]);
  assert.deepEqual([...allowed].sort(), [...gatewayTasks].sort());
});

test('new learning tasks have worker rows in the migration', () => {
  const migration = fs.readFileSync(path.join(root, 'supabase', 'migrations', '20261202_ai_learning_tasks.sql'), 'utf8');
  for (const task of ['generate_practice', 'generate_extensions', 'check_writing', 'classify_exercise']) {
    assert.match(migration, new RegExp(`\\('${task}'`), `thiếu worker cho ${task}`);
  }
});

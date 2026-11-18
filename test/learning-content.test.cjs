'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { learningItem, LEARNING_ITEM_TYPES, LEARNING_CATEGORY_SOURCES } = require('../src/data/content.js');

const unit = {
  id: 'unit-id', book_id: 'book-id', unit_name: 'Unit 1 — Communications',
  book: { id: 'book-id', book_name: 'English for Signals', branch: 'navy' },
};

test('learning categories map to shared curriculum content types', () => {
  assert.deepEqual(LEARNING_ITEM_TYPES, {
    vocabulary: 'vocabulary', readings: 'reading', listening: 'reading', practice: 'exercise',
  });
});

test('practice category only includes exercise rows supported by the shared grader', () => {
  assert.deepEqual(LEARNING_CATEGORY_SOURCES.practice, ['gemini_parsed', 'ai_generated']);
  assert.ok(LEARNING_CATEGORY_SOURCES.readings.includes('cerebras_generated'));
});

test('learner content keeps source lineage without flattening item data', () => {
  const row = {
    id: 'vocabulary-row', unit_id: unit.id, item_type: 'vocabulary', source: 'gemini_parsed',
    content: { term: 'transmission', meaning: 'sự truyền dẫn', sourceVerified: true },
  };
  const result = learningItem(row, unit);
  assert.equal(result.term, 'transmission');
  assert.equal(result.sourceVerified, true);
  assert.equal(result.unitId, unit.id);
  assert.equal(result.sourceTitle, 'English for Signals');
  assert.equal(result.key, `${unit.book_id}:${unit.id}:transmission`);
});

test('listening rows retain reading IDs for activity history', () => {
  const result = learningItem({
    id: 'reading-row', unit_id: unit.id, item_type: 'reading', source: 'gemini_parsed',
    content: { title: 'Radio links', content: '(1) A short sample passage.' },
  }, unit);
  assert.equal(result.key, 'reading-row');
  assert.equal(result.content, '(1) A short sample passage.');
  assert.equal(result.wordCount, 5);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { buildLearningDashboard, recommendNextActivity, normalizeLearningActivity, dateKey } = require('../src/data/learning.js');

test('learning recommendations prioritize due vocabulary, then unfinished reading and practice', () => {
  assert.equal(recommendNextActivity({ dueReviews: 2 }).category, 'vocabulary');
  assert.equal(recommendNextActivity({ dueReviews: 0, vocabulary: { total: 10, mastered: 8, masteryPercent: 80 }, reading: { total: 4, completed: 1 } }).category, 'readings');
  assert.equal(recommendNextActivity({ dueReviews: 0, vocabulary: { total: 0 }, reading: { total: 0 }, exercise: { attempts: 0 } }).category, 'practice');
});

test('learning dashboard summarizes minutes and keeps proficiency distinct from CEFR', () => {
  const now = new Date('2026-11-19T10:00:00+07:00');
  const dashboard = buildLearningDashboard({
    now,
    history: [{ activity_type: 'reading', created_at: '2026-11-19T02:30:00.000Z', duration_seconds: 900, metadata: { readingId: 'r1' } }],
    reviews: [{ repetitions: 2, interval_days: 6, due_at: '2026-11-18T00:00:00.000Z' }],
    pool: { counts: { vocabulary: 4, readings: 2, exercises: 3 } },
    goals: { dailyMinutes: 20, weeklyMinutes: 120, targetScore: 80, isDefault: false },
  });
  assert.equal(dashboard.summary.todayMinutes, 15);
  assert.equal(dashboard.skills.reading.completed, 1);
  assert.equal(dashboard.skills.vocabulary.mastered, 1);
  assert.match(dashboard.readiness.label, /không phải điểm CEFR/);
  assert.equal(dashboard.nextActivity.category, 'vocabulary');
});

test('date keys use Vietnam local date around UTC midnight', () => {
  assert.equal(dateKey('2026-11-18T18:30:00.000Z'), '2026-11-19');
});

test('listening activity stored as reading metadata stays separate from reading progress', () => {
  const dashboard = buildLearningDashboard({
    now: new Date('2026-11-19T10:00:00+07:00'),
    history: [
      { activity_type: 'reading', created_at: '2026-11-19T02:00:00.000Z', duration_seconds: 600, metadata: { readingId: 'r1', completed: true } },
      { activity_type: 'reading', created_at: '2026-11-19T03:00:00.000Z', duration_seconds: 300, metadata: { readingId: 'r2', activityMode: 'listening', completed: true } },
    ],
    pool: { counts: { readings: 4, listening: 4 } },
  });
  assert.equal(dashboard.skills.reading.completed, 1);
  assert.equal(dashboard.skills.listening.completed, 1);
  assert.equal(dashboard.skills.reading.minutes, 10);
  assert.equal(dashboard.skills.listening.minutes, 5);
});

test('learning activity metadata allows only known fields and tags listening without a schema change', () => {
  const normalized = normalizeLearningActivity('listening', { readingId: 'r1', completed: true, injected: 'discard' });
  assert.equal(normalized.activityType, 'reading');
  assert.deepEqual(normalized.metadata, { readingId: 'r1', completed: true, activityMode: 'listening' });
  assert.throws(() => normalizeLearningActivity('admin_progress'), /Loại hoạt động/);
});

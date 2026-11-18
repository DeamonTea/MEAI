'use strict';

const { unwrap, readPages } = require('./common');

async function listReviews(client, userId) {
  return readPages((from, to) => client.from('vocabulary_reviews')
    .select('review_key,unit_id,term,repetitions,ease_factor,interval_days,due_at,last_reviewed')
    .eq('user_id', userId).order('due_at').order('review_key').range(from, to));
}

async function getReviewLibrary(client, userId) {
  const [items, reviews] = await Promise.all([
    readPages((from, to) => client.from('unit_items')
      .select('id,unit_id,content,unit:units!inner(id,unit_name,book:books!inner(id,book_name,branch))')
      .eq('item_type', 'vocabulary').order('id').range(from, to)),
    listReviews(client, userId),
  ]);
  const status = Object.fromEntries(reviews.map(row => [row.review_key, {
    known: Number(row.repetitions) > 0, repetitions: row.repetitions, ease: Number(row.ease_factor),
    intervalDays: Number(row.interval_days), dueAt: row.due_at, lastReviewed: row.last_reviewed,
  }]));
  const words = items.filter(row => row.unit?.book).map(row => ({
    id: row.id, book: { id: row.unit.book.id, title: row.unit.book.book_name, branch: row.unit.book.branch || 'unassigned' },
    unit: { id: row.unit.id, title: row.unit.unit_name }, word: row.content,
    key: `${row.unit.book.id}:${row.unit.id}:${row.content?.term || ''}`,
  }));
  return { words, reviewStatus: status };
}

async function listReminders(client, userId, unreadOnly = false) {
  return readPages((from, to) => {
    let query = client.from('reminders').select('id,message,created_at,is_read').eq('user_id', userId).order('created_at', { ascending: false }).order('id');
    if (unreadOnly) query = query.eq('is_read', false);
    return query.range(from, to);
  });
}

async function markRemindersRead(client, userId, ids) {
  if (!ids?.length) return true;
  unwrap(await client.from('reminders').update({ is_read: true }).in('id', ids).eq('user_id', userId), 'Không thể xác nhận lời nhắc.');
  return true;
}

async function insertReminders(client, rows) {
  if (!rows?.length) return [];
  return unwrap(await client.from('reminders').insert(rows).select('id,user_id,message,created_at'), 'Không gửi được lời nhắc.') || [];
}

async function insertLearningHistory(client, row) {
  return unwrap(await client.from('learning_history').insert(row).select('id,user_id,unit_id,activity_type,score,user_submission,ai_feedback,progress_comparison,duration_seconds,metadata,created_at').single(), 'Không lưu được tiến trình học.');
}

async function listRecentWriting(client, userId, limit = 3) {
  return unwrap(await client.from('learning_history').select('score,user_submission,ai_feedback,created_at')
    .eq('user_id', userId).eq('activity_type', 'writing').order('created_at', { ascending: false })
    .limit(Math.max(1, Math.min(20, Number(limit) || 3))), 'Không tải được lịch sử bài viết.') || [];
}

async function listLearningHistory(client, userId, { activityType, pageSize = 250 } = {}) {
  return readPages((from, to) => {
    let query = client.from('learning_history')
      .select('id,user_id,unit_id,activity_type,score,user_submission,ai_feedback,progress_comparison,duration_seconds,metadata,created_at,units(unit_name)')
      .eq('user_id', userId).order('created_at', { ascending: false }).order('id');
    if (activityType) query = query.eq('activity_type', activityType);
    return query.range(from, to);
  }, { pageSize });
}

async function listLearningHistorySince(client, userId, sinceIso, pageSize = 1000) {
  return readPages((from, to) => client.from('learning_history')
    .select('id,user_id,unit_id,activity_type,score,user_submission,ai_feedback,progress_comparison,duration_seconds,metadata,created_at,units(unit_name)')
    .eq('user_id', userId).gte('created_at', sinceIso)
    .order('created_at', { ascending: false }).order('id').range(from, to), { pageSize });
}

async function listExerciseAttempts(client, userId, unitId = null, pageSize = 250) {
  return readPages((from, to) => {
    let query = client.from('exercise_attempts')
      .select('set_key,item_key,kind,origin,correct,score,chosen,created_at')
      .eq('user_id', userId);
    if (unitId) query = query.eq('unit_id', unitId);
    return query.order('created_at', { ascending: false }).order('id').range(from, to);
  }, { pageSize });
}

const DEFAULT_GOALS = Object.freeze({ dailyMinutes: 20, weeklyMinutes: 120, targetScore: 80 });

function publicGoal(row, userId = '') {
  return row ? {
    userId: row.user_id, dailyMinutes: Number(row.daily_minutes) || DEFAULT_GOALS.dailyMinutes,
    weeklyMinutes: Number(row.weekly_minutes) || DEFAULT_GOALS.weeklyMinutes,
    targetScore: Number(row.target_score) || DEFAULT_GOALS.targetScore,
    createdAt: row.created_at, updatedAt: row.updated_at, isDefault: false,
  } : { ...DEFAULT_GOALS, userId, createdAt: '', updatedAt: '', isDefault: true };
}

async function getLearningGoals(client, userId) {
  const row = unwrap(await client.from('learning_goals')
    .select('user_id,daily_minutes,weekly_minutes,target_score,created_at,updated_at')
    .eq('user_id', userId).maybeSingle(), 'Không tải được mục tiêu học tập.');
  return publicGoal(row, userId);
}

async function upsertLearningGoals(client, userId, patch) {
  const row = unwrap(await client.from('learning_goals').upsert({
    user_id: userId,
    daily_minutes: Number(patch.dailyMinutes) || DEFAULT_GOALS.dailyMinutes,
    weekly_minutes: Number(patch.weeklyMinutes) || DEFAULT_GOALS.weeklyMinutes,
    target_score: Number(patch.targetScore) || DEFAULT_GOALS.targetScore,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' }).select('user_id,daily_minutes,weekly_minutes,target_score,created_at,updated_at').single(), 'Không lưu được mục tiêu học tập.');
  return publicGoal(row, userId);
}

async function insertExerciseAttempts(client, rows) {
  if (!rows?.length) return [];
  return unwrap(await client.from('exercise_attempts').insert(rows).select('id,item_key,correct,score'), 'Không lưu được kết quả bài tập.') || [];
}

async function upsertReview(client, row) {
  return unwrap(await client.from('vocabulary_reviews').upsert(row, { onConflict: 'user_id,review_key' })
    .select('review_key,unit_id,term,repetitions,ease_factor,interval_days,due_at,last_reviewed').single(), 'Không lưu được lịch ôn từ vựng.');
}

async function upsertConversationSession(client, row) {
  return unwrap(await client.from('conversation_sessions').upsert(row, { onConflict: 'id' })
    .select('id,user_id,book_id,unit_id,scenario_id,scenario_label,scenario,history,feedback,created_at,updated_at,ended_at,book_title,unit_title').single(), 'Không lưu được phiên hội thoại.');
}

function publicSession(row) {
  return {
    id: row.id, userId: row.user_id, bookId: row.book_id, unitId: row.unit_id,
    bookTitle: row.book_title || '', unitTitle: row.unit_title || '', scenarioId: row.scenario_id,
    scenarioLabel: row.scenario_label, scenario: row.scenario || '', history: Array.isArray(row.history) ? row.history : [],
    feedback: row.feedback || null, createdAt: row.created_at, updatedAt: row.updated_at, endedAt: row.ended_at || null,
  };
}

async function listConversationSessions(client, userId, limit = 50) {
  const rows = unwrap(await client.from('conversation_sessions')
    .select('id,user_id,book_id,unit_id,scenario_id,scenario_label,scenario,history,feedback,created_at,updated_at,ended_at,book_title,unit_title')
    .eq('user_id', userId).order('created_at', { ascending: true }).limit(Math.max(1, Math.min(100, Number(limit) || 50))), 'Không tải được phiên hội thoại.') || [];
  return rows.map(publicSession);
}

async function getConversationSession(client, userId, sessionId) {
  const row = unwrap(await client.from('conversation_sessions')
    .select('id,user_id,book_id,unit_id,scenario_id,scenario_label,scenario,history,feedback,created_at,updated_at,ended_at,book_title,unit_title')
    .eq('id', sessionId).eq('user_id', userId).maybeSingle(), 'Không tải được phiên hội thoại.');
  return row ? publicSession(row) : null;
}

async function listAIUsage(client, userId, startIso) {
  return readPages((from, to) => client.from('ai_usage').select('input_tokens,output_tokens,created_at,status')
    .eq('user_id', userId).eq('status', 'ok').gte('created_at', startIso).order('created_at', { ascending: false }).order('id').range(from, to));
}

module.exports = {
  listReviews, getReviewLibrary, listReminders, markRemindersRead, insertReminders, insertLearningHistory,
  listLearningHistory, listLearningHistorySince, listRecentWriting, listExerciseAttempts, insertExerciseAttempts, upsertReview,
  upsertConversationSession, listConversationSessions, getConversationSession, listAIUsage,
  getLearningGoals, upsertLearningGoals, DEFAULT_GOALS,
};

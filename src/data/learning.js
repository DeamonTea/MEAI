'use strict';

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
const DAY_MS = 86400000;

function dateKey(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date);
}

function addDays(key, delta) {
  const [year, month, day] = String(key).split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  date.setUTCDate(date.getUTCDate() + delta);
  return date.toISOString().slice(0, 10);
}

function minutesOf(row) {
  return Math.max(0, Number(row.duration_seconds) || 0) / 60;
}

function normalizeLearningActivity(activityType, metadata = {}) {
  if (!['reading', 'listening', 'vocabulary'].includes(activityType)) throw new Error('Loại hoạt động học không hợp lệ.');
  const safeMetadata = {};
  if (typeof metadata?.readingId === 'string') safeMetadata.readingId = metadata.readingId.slice(0, 80);
  if (typeof metadata?.term === 'string') safeMetadata.term = metadata.term.slice(0, 120);
  if (typeof metadata?.completed === 'boolean') safeMetadata.completed = metadata.completed;
  if (activityType === 'listening') safeMetadata.activityMode = 'listening';
  return { activityType: activityType === 'listening' ? 'reading' : activityType, metadata: safeMetadata };
}

function scoreOutOfTen(value) {
  const score = Number(value);
  if (!Number.isFinite(score) || score < 0) return null;
  return score > 10 ? Math.min(10, score / 10) : Math.min(10, score);
}

function buildSeries(history, days, todayKey) {
  const keys = Array.from({ length: days }, (_, index) => addDays(todayKey, index - (days - 1)));
  const map = new Map(keys.map(key => [key, { date: key, label: key.slice(5), minutes: 0, sessions: 0, scoreTotal: 0, scored: 0 }]));
  for (const row of history) {
    const key = dateKey(row.created_at);
    const entry = map.get(key);
    if (!entry) continue;
    entry.minutes += minutesOf(row);
    entry.sessions++;
    const score = scoreOutOfTen(row.score);
    if (score !== null && row.activity_type === 'exercise') {
      entry.scoreTotal += score;
      entry.scored++;
    }
  }
  return [...map.values()].map(entry => ({
    ...entry,
    minutes: Math.round(entry.minutes),
    averageScore: entry.scored ? Number((entry.scoreTotal / entry.scored).toFixed(2)) : null,
  }));
}

function calculateStreak(history, todayKey) {
  const active = new Set(history.map(row => dateKey(row.created_at)).filter(Boolean));
  let cursor = active.has(todayKey) ? todayKey : addDays(todayKey, -1);
  let streak = 0;
  while (active.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

function levelFor(score) {
  if (score < 35) return 'A1';
  if (score < 50) return 'A2';
  if (score < 65) return 'B1';
  if (score < 80) return 'B2';
  if (score < 90) return 'C1';
  return 'C2';
}

function recommendNextActivity({ dueReviews = 0, vocabulary = {}, reading = {}, listening = {}, exercise = {} } = {}) {
  if (Number(dueReviews) > 0) return { category: 'vocabulary', title: 'Ôn từ đến hạn', reason: `Có ${Number(dueReviews)} từ cần ôn theo lịch.` };
  if (Number(vocabulary.mastered) < Number(vocabulary.total) && Number(vocabulary.total) > 0 && Number(vocabulary.masteryPercent) < 35) {
    return { category: 'vocabulary', title: 'Học thêm từ vựng', reason: 'Tăng vốn từ trước khi chuyển sang bài dài hơn.' };
  }
  if (Number(reading.completed) < Number(reading.total) && Number(reading.total) > 0) {
    return { category: 'readings', title: 'Đọc một bài mới', reason: 'Đọc nội dung chuyên ngành và ghi nhận thời gian học.' };
  }
  if (Number(listening.completed) < Number(listening.total) && Number(listening.total) > 0) {
    return { category: 'listening', title: 'Luyện nghe một bài', reason: 'Nghe lại nội dung chuyên ngành với transcript được ẩn.' };
  }
  if (!Number(exercise.attempts) || Number(exercise.accuracy) < 70) {
    return { category: 'practice', title: 'Luyện tập một bộ câu hỏi', reason: 'Củng cố kiến thức qua dạng bài tương tác.' };
  }
  if (Number(vocabulary.total) > Number(vocabulary.mastered)) {
    return { category: 'vocabulary', title: 'Mở rộng vốn từ', reason: 'Tiếp tục học các từ chưa thành thạo.' };
  }
  return { category: 'listening', title: 'Luyện nghe một bài', reason: 'Ôn nội dung đã học bằng cách nghe lại.' };
}

function buildLearningDashboard({ history = [], reviews = [], pool = {}, goals = {}, now = new Date() } = {}) {
  const todayKey = dateKey(now);
  const weekSeries = buildSeries(history, 7, todayKey);
  const monthSeries = buildSeries(history, 30, todayKey);
  const todayEntry = weekSeries.at(-1) || { minutes: 0, sessions: 0 };
  const weekMinutes = weekSeries.reduce((sum, day) => sum + day.minutes, 0);
  const weekSessions = weekSeries.reduce((sum, day) => sum + day.sessions, 0);
  const activeDays = new Set(history.map(row => dateKey(row.created_at)).filter(Boolean)).size;
  const lastActive = history.reduce((latest, row) => (row.created_at > latest ? row.created_at : latest), '');

  const vocabularyTotal = Number(pool?.counts?.vocabulary) || 0;
  const readingTotal = Number(pool?.counts?.readings) || 0;
  const listeningTotal = Number(pool?.counts?.listening) || readingTotal;
  const mastered = reviews.filter(row => Number(row.repetitions) >= 2 || Number(row.interval_days) >= 6).length;
  const learning = reviews.filter(row => Number(row.repetitions) > 0 && Number(row.repetitions) < 2).length;
  const dueReviews = reviews.filter(row => row.due_at && new Date(row.due_at).getTime() <= now.getTime()).length;
  const completedReadings = new Set(history
    .filter(row => row.activity_type === 'reading' && row.metadata?.activityMode !== 'listening')
    .map(row => row.metadata?.readingId)
    .filter(Boolean)).size;
  const readingMinutes = Math.round(history
    .filter(row => row.activity_type === 'reading' && row.metadata?.activityMode !== 'listening')
    .reduce((sum, row) => sum + minutesOf(row), 0));
  const completedListening = new Set(history
    .filter(row => row.activity_type === 'listening' || row.metadata?.activityMode === 'listening')
    .map(row => row.metadata?.readingId)
    .filter(Boolean)).size;
  const listeningMinutes = Math.round(history
    .filter(row => row.activity_type === 'listening' || row.metadata?.activityMode === 'listening')
    .reduce((sum, row) => sum + minutesOf(row), 0));
  const exerciseRows = history.filter(row => row.activity_type === 'exercise');
  const scoredExercises = exerciseRows.map(row => scoreOutOfTen(row.score)).filter(value => value !== null);
  const exerciseAccuracy = scoredExercises.length
    ? Number((scoredExercises.reduce((sum, value) => sum + value, 0) / scoredExercises.length * 10).toFixed(1))
    : 0;

  const vocabularyScore = vocabularyTotal ? Math.min(100, mastered / vocabularyTotal * 100) : 0;
  const readingScore = readingTotal ? Math.min(100, completedReadings / readingTotal * 100) : 0;
  const consistencyScore = goals.weeklyMinutes ? Math.min(100, weekMinutes / goals.weeklyMinutes * 100) : 0;
  const listeningScore = listeningTotal ? Math.min(100, completedListening / listeningTotal * 100) : 0;
  const readinessScore = Math.round(
    vocabularyScore * 0.25 + readingScore * 0.2 + listeningScore * 0.15 + exerciseAccuracy * 0.25 + consistencyScore * 0.15,
  );
  const target = Number(goals.targetScore) || 80;
  const gap = Math.max(0, target - readinessScore);
  const weeklyRate = weekMinutes >= (goals.weeklyMinutes || 120) * 0.7 ? 2.5 : 1;
  const forecastWeeks = gap > 0 ? Math.ceil(gap / weeklyRate) : 0;
  const skills = {
    vocabulary: {
      total: vocabularyTotal, mastered, learning, due: dueReviews,
      reviewed: reviews.length,
      masteryPercent: vocabularyTotal ? Math.round(mastered / vocabularyTotal * 100) : 0,
    },
    reading: {
      total: readingTotal, completed: completedReadings,
      completionPercent: readingTotal ? Math.round(completedReadings / readingTotal * 100) : 0,
      minutes: readingMinutes,
    },
    listening: {
      total: listeningTotal, completed: completedListening,
      completionPercent: listeningTotal ? Math.round(completedListening / listeningTotal * 100) : 0,
      minutes: listeningMinutes,
    },
    exercise: {
      attempts: exerciseRows.length,
      accuracy: exerciseAccuracy,
      scored: scoredExercises.length,
    },
  };

  return {
    generatedAt: now.toISOString(),
    goals: {
      dailyMinutes: Number(goals.dailyMinutes) || 20,
      weeklyMinutes: Number(goals.weeklyMinutes) || 120,
      targetScore: target,
      isDefault: goals.isDefault !== false,
    },
    summary: {
      streakDays: calculateStreak(history, todayKey),
      todayMinutes: Math.round(todayEntry.minutes),
      todaySessions: todayEntry.sessions,
      weekMinutes,
      weekSessions,
      totalSessions: history.length,
      activeDays,
      lastActiveAt: lastActive,
    },
    weekSeries,
    monthSeries,
    skills,
    readiness: {
      score: readinessScore,
      label: 'Chỉ số tiến trình học tập, không phải điểm CEFR',
      target,
      gap,
      forecastWeeks,
      breakdown: {
        vocabulary: Math.round(vocabularyScore),
        reading: Math.round(readingScore),
        listening: Math.round(listeningScore),
        exercise: Math.round(exerciseAccuracy),
        consistency: Math.round(consistencyScore),
      },
    },
    dueReviews,
    nextActivity: recommendNextActivity({ dueReviews, ...skills }),
    recent: history.slice(0, 12),
  };
}

module.exports = { buildLearningDashboard, recommendNextActivity, normalizeLearningActivity, dateKey, addDays, levelFor };

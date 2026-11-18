'use strict';

const { unwrap, readPages } = require('./common');
const content = require('./content');

async function listLearners(client) {
  return readPages((from, to) => client.from('profiles')
    .select('id,username,full_name,class_name,role,active,must_change_password,created_at')
    .order('username').range(from, to));
}

async function listUsernames(client) {
  const rows = await readPages((from, to) => client.from('profiles').select('username').order('username').range(from, to));
  return rows.map(row => row.username);
}

async function getLearner(client, userId) {
  return unwrap(await client.from('profiles').select('id,username,full_name,class_name,role,active,must_change_password,created_at')
    .eq('id', userId).maybeSingle(), 'Không tải được tài khoản học viên.');
}

async function listLearningHistory(client, { userId, limit = 500 } = {}) {
  const queryAt = (from, to) => {
    let query = client.from('learning_history')
      .select('id,user_id,unit_id,activity_type,score,user_submission,ai_feedback,progress_comparison,created_at,profile:profiles!learning_history_user_id_fkey(username,full_name),units(unit_name)')
      .order('created_at', { ascending: false }).order('id', { ascending: false });
    if (userId) query = query.eq('user_id', userId);
    if (limit) query = query.range(from, Math.min(to, limit - 1));
    return query;
  };
  if (!limit) return readPages(queryAt);
  const rows = [];
  for (let from = 0; from < limit; from += 250) {
    const to = Math.min(from + 249, limit - 1);
    const data = unwrap(await queryAt(from, to), 'Không tải được lịch sử học viên.') || [];
    rows.push(...data);
    if (data.length < to - from + 1) break;
  }
  return rows;
}

async function listBooks(client) {
  return content.listBooks(client);
}

async function listReports(client) {
  return readPages((from, to) => client.from('content_reports')
    .select('id,unit_id,reporter_id,content_type,reported_content,note,status,created_at,resolved_by,resolved_at,reporter:profiles!content_reports_reporter_id_fkey(username,full_name),unit:units!content_reports_unit_id_fkey(unit_name)')
    .order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, Math.min(to, 499)), { maxRows: 500 });
}

async function listAuditLogs(client) {
  return readPages((from, to) => client.from('admin_audit_logs')
    .select('id,actor_id,action,target_type,target_id,details,created_at').order('created_at', { ascending: false }).order('id', { ascending: false })
    .range(from, Math.min(to, 199)), { maxRows: 200 });
}

async function insertAuditLog(client, row) {
  return unwrap(await client.from('admin_audit_logs').insert(row).select('id,action,target_type,target_id,created_at').single(), 'Không ghi được nhật ký Admin.');
}

async function updateContentReport(client, reportId, patch) {
  return unwrap(await client.from('content_reports').update(patch).eq('id', reportId).select('id,status').single(), 'Không cập nhật được báo lỗi nội dung.');
}

async function insertContentReport(client, row) {
  return unwrap(await client.from('content_reports').insert(row).select('id,status').single(), 'Không gửi được báo lỗi nội dung.');
}

async function updateAIWorker(client, task, patch) {
  return unwrap(await client.from('ai_workers').update(patch).eq('task', task).select('task,title,provider,model,fallback_provider,fallback_model,system_prompt,temperature,max_output_tokens,reasoning_effort,json_mode,daily_limit_per_user,enabled,updated_at').maybeSingle(), 'Không lưu được cấu hình tác vụ AI.');
}

async function listAIWorkers(client) {
  return readPages((from, to) => client.from('ai_workers')
    .select('task,title,provider,model,fallback_provider,fallback_model,system_prompt,temperature,max_output_tokens,reasoning_effort,json_mode,daily_limit_per_user,enabled,updated_at')
    .order('task').range(from, to));
}

async function listAIUsage(client, startIso) {
  return readPages((from, to) => client.from('ai_usage')
    .select('user_id,task,status,provider,model,input_tokens,output_tokens,latency_ms,created_at')
    .gte('created_at', startIso).order('created_at', { ascending: false }).order('id').range(from, to));
}

async function listProfilesForUsage(client) {
  return readPages((from, to) => client.from('profiles').select('id,username,full_name').order('username').range(from, to));
}

async function getAIAdminData(client, startIso, todayPrefix = new Date().toISOString().slice(0, 10)) {
  const [keysResult, workers, usageRows, profiles] = await Promise.all([
    client.functions.invoke('admin-keys', { body: { action: 'list_keys' } }),
    listAIWorkers(client), listAIUsage(client, startIso), listProfilesForUsage(client),
  ]);
  if (keysResult.error) throw new Error('Không tải được danh sách khóa AI.');
  const daily = usageRows.filter(row => (row.created_at || '').startsWith(todayPrefix));
  const byTask = new Map(), byUser = new Map();
  const usersById = new Map(profiles.map(row => [row.id, row]));
  for (const row of daily) {
    const task = byTask.get(row.task) || { task: row.task, calls: 0, success: 0, errors: 0, inputTokens: 0, outputTokens: 0 };
    task.calls++;
    if (row.status === 'ok') { task.success++; task.inputTokens += Number(row.input_tokens || 0); task.outputTokens += Number(row.output_tokens || 0); }
    else task.errors++;
    byTask.set(row.task, task);
    const user = byUser.get(row.user_id) || { userId: row.user_id, username: usersById.get(row.user_id)?.username || 'Tài khoản đã xóa', calls: 0, success: 0, errors: 0, inputTokens: 0, outputTokens: 0 };
    user.calls++;
    if (row.status === 'ok') { user.success++; user.inputTokens += Number(row.input_tokens || 0); user.outputTokens += Number(row.output_tokens || 0); }
    else user.errors++;
    byUser.set(row.user_id, user);
  }
  return { keys: keysResult.data?.keys || [], workers, usageByTask: [...byTask.values()], usageByUser: [...byUser.values()] };
}

async function listAIUsageForLearners(client, startIso) {
  return readPages((from, to) => client.from('ai_usage')
    .select('user_id,task,status,input_tokens,output_tokens,created_at').eq('status', 'ok')
    .gte('created_at', startIso).order('created_at').order('id').range(from, to));
}

async function getOverview(client, dayStartIso) {
  const [users, historyStats, recentHistory, books, usageRows, reportsResult, auditLogs] = await Promise.all([
    listLearners(client),
    readPages((from, to) => client.from('learning_history').select('user_id,unit_id,activity_type,score,created_at').order('id').range(from, to)),
    listLearningHistory(client, { limit: 500 }),
    listBooks(client),
    listAIUsageForLearners(client, dayStartIso),
    listReports(client).catch(error => ({ __error: error.message })),
    listAuditLogs(client).catch(error => ({ __error: error.message })),
  ]);
  const learners = users.filter(user => user.role === 'user'), learnerIds = new Set(learners.map(user => user.id));
  const learnerHistory = historyStats.filter(row => learnerIds.has(row.user_id));
  const unitCount = books.reduce((sum, book) => sum + book.units.length, 0);
  const usageByUser = new Map(learners.map(user => [user.id, { calls: 0, input: 0, output: 0 }]));
  for (const row of usageRows) {
    const entry = usageByUser.get(row.user_id); if (!entry) continue;
    entry.calls++; entry.input += Number(row.input_tokens || 0); entry.output += Number(row.output_tokens || 0);
  }
  const byUser = new Map(learners.map(user => [user.id, { units: new Set(), activities: 0, exerciseCount: 0, scoreTotal: 0, scoredExercises: 0, conversationScoreTotal: 0, scoredConversations: 0, lastActive: '' }]));
  for (const row of learnerHistory) {
    const entry = byUser.get(row.user_id); if (!entry) continue;
    entry.activities++;
    if (row.unit_id) entry.units.add(row.unit_id);
    if (row.activity_type === 'exercise') { entry.exerciseCount++; if (row.score !== null && row.score !== undefined) { entry.scoreTotal += Number(row.score) || 0; entry.scoredExercises++; } }
    if (row.activity_type === 'conversation' && row.score !== null && row.score !== undefined) { entry.conversationScoreTotal += Number(row.score) || 0; entry.scoredConversations++; }
    if (row.created_at > entry.lastActive) entry.lastActive = row.created_at;
  }
  const progress = learners.map(user => {
    const entry = byUser.get(user.id), ai = usageByUser.get(user.id);
    return { user_id: user.id, username: user.username, full_name: user.full_name, role: user.role, aiCalls: ai.calls, inputTokens: ai.input, outputTokens: ai.output,
      activities: entry.activities, unitsVisited: entry.units.size, coveragePercent: unitCount ? Math.min(100, Math.round(entry.units.size / unitCount * 100)) : 0,
      exerciseCount: entry.exerciseCount, averageScore: entry.scoredExercises ? Number((entry.scoreTotal / entry.scoredExercises).toFixed(2)) : null,
      scoredConversations: entry.scoredConversations, averageConversationScore: entry.scoredConversations ? Number((entry.conversationScoreTotal / entry.scoredConversations).toFixed(2)) : null,
      lastActive: entry.lastActive };
  });
  const scoreTotal = progress.reduce((sum, row) => sum + (byUser.get(row.user_id)?.scoreTotal || 0), 0);
  const scored = progress.reduce((sum, row) => sum + (byUser.get(row.user_id)?.scoredExercises || 0), 0);
  const dailyUsage = usageRows.filter(row => (row.created_at || '').startsWith(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())));
  return {
    users, history: Array.isArray(recentHistory) ? recentHistory : [], books: books.map(book => ({ id: book.id, book_name: book.title, filename: book.filename, branch: book.branch, created_at: book.createdAt })),
    progress, aiUsage: dailyUsage.reduce((acc, row) => ({ calls: acc.calls + 1, inputTokens: acc.inputTokens + Number(row.input_tokens || 0), outputTokens: acc.outputTokens + Number(row.output_tokens || 0) }), { calls: 0, inputTokens: 0, outputTokens: 0 }),
    unitCount, totalActivities: learnerHistory.length, overallScore: scored ? Number((scoreTotal / scored).toFixed(2)) : null,
    reports: Array.isArray(reportsResult) ? reportsResult : [], reportsError: reportsResult.__error || '',
    auditLogs: Array.isArray(auditLogs) ? auditLogs : [], auditLogsError: auditLogs.__error || '',
  };
}

module.exports = {
  listLearners, listUsernames, getLearner, listLearningHistory, listBooks, listReports, listAuditLogs,
  insertAuditLog, updateContentReport, insertContentReport, updateAIWorker, getAIAdminData, getOverview,
  listAIWorkers, listAIUsage, listProfilesForUsage,
};

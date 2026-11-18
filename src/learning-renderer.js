/* Learner views organized by skill. Curriculum IDs remain internal provenance. */
const meaiLegacyRefresh = refresh;
const meaiLegacyRenderProgress = renderProgress;
const meaiLearningPageSize = 40;
const meaiLearningTitles = Object.freeze({
  home: 'Hôm nay', vocabulary: 'Từ vựng', readings: 'Đọc', listening: 'Nghe',
  practice: 'Luyện tập', progress: 'Tiến trình của tôi',
});
const meaiLearningData = new Map();
const meaiLearningTimers = new Map();
const meaiLearningReports = new Map();
let meaiLearningDashboard = null;
let meaiLegacyProgressRender = null;

function meaiSyncRoleNavigation() {
  const admin = state?.user?.role === 'admin';
  document.querySelectorAll('[data-role="learner"]').forEach(node => { node.hidden = admin || !state?.authenticated; });
  document.querySelectorAll('[data-role="admin"]').forEach(node => { node.hidden = !admin; });
  const oldReview = document.querySelector('[data-view="review"]');
  if (oldReview) oldReview.hidden = true;
  const progressNav = document.querySelector('[data-view="progress"]');
  if (progressNav) progressNav.hidden = !state?.authenticated || admin;
}

refresh = async function refreshForLearningCategories() {
  const result = await meaiLegacyRefresh();
  meaiSyncRoleNavigation();
  if (state?.user?.role === 'user' && ['library', 'book', 'review'].includes(view)) view = 'home';
  return result;
};

function render() {
  if (!state?.authenticated) { renderLogin(); return; }
  if (state.user?.must_change_password) { renderPasswordChange(); return; }
  meaiSyncRoleNavigation();
  const admin = state.user?.role === 'admin';
  if (admin) {
    if (view === 'progress' && selectedProgressUser) { meaiLegacyRenderProgress(selectedProgressUser); return; }
    if (!['library', 'book', 'admin', 'settings'].includes(view)) view = 'library';
    document.querySelectorAll('.nav').forEach(button => button.classList.toggle('active', button.dataset.view === view));
    $('#crumb').textContent = view === 'admin' ? 'Học viên và báo cáo' : view === 'settings' ? 'AI & Khóa' : 'Nguồn giáo trình';
    if (view === 'admin') renderAdmin();
    else if (view === 'settings') renderSettings();
    else if (view === 'book') renderBook();
    else renderLibrary();
    return;
  }
  selectedProgressUser = null;
  if (['library', 'book', 'review', 'admin', 'settings'].includes(view)) view = 'home';
  if (!Object.hasOwn(meaiLearningTitles, view)) view = 'home';
  document.querySelectorAll('.nav').forEach(button => button.classList.toggle('active', button.dataset.view === view));
  $('#crumb').textContent = meaiLearningTitles[view];
  if (view === 'home') renderLearningHome();
  else if (view === 'progress') renderLearningProgress();
  else renderLearningCategory(view);
}

document.addEventListener('click', event => {
  const button = event.target.closest('.nav');
  if (!button) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const isAdminView = button.dataset.role === 'admin';
  if ((isAdminView && state?.user?.role !== 'admin') || (!isAdminView && state?.user?.role !== 'user')) return;
  view = button.dataset.view;
  selectedProgressUser = null;
  render();
}, true);

function meaiProgressBar(percent) {
  return `<div class="progress-wrap"><span style="width:${Math.max(0, Math.min(100, Number(percent) || 0))}%"></span></div>`;
}

function meaiLearningCard(title, value, detail, percent = 0) {
  return `<article class="card"><div class="small">${esc(title)}</div><div class="term" style="font-size:24px;margin-top:8px">${esc(value)}</div><div class="small" style="margin-top:6px">${esc(detail)}</div>${meaiProgressBar(percent)}</article>`;
}

function meaiActivityLabel(type) {
  return ({ vocabulary: 'Từ vựng', reading: 'Đọc', listening: 'Nghe', exercise: 'Luyện tập', writing: 'Luyện viết', conversation: 'Hội thoại' })[type] || 'Hoạt động học';
}

async function renderLearningHome() {
  $('#app').innerHTML = header('Kế hoạch học tập hôm nay', 'Học theo kỹ năng, theo dõi tiến trình cá nhân và dùng giáo trình làm nguồn học liệu.') + '<div class="card empty-inline">Đang tải kế hoạch học tập…</div>';
  try {
    const dashboard = await window.meai.learningDashboard();
    if (view !== 'home') return;
    meaiLearningDashboard = dashboard;
    const { summary, goals, skills, readiness, nextActivity } = dashboard;
    const recommendation = `<article class="card"><div class="small">Gợi ý bước tiếp theo</div><h2 style="margin:8px 0">${esc(nextActivity.title)}</h2><div class="sub">${esc(nextActivity.reason)}</div><button class="btn" data-learning-open="${esc(nextActivity.category)}" style="margin-top:14px">Bắt đầu học</button></article>`;
    const weekRows = (dashboard.weekSeries || []).map(day => `<div class="row" style="margin:10px 0"><span class="small" style="width:52px">${esc(day.label)}</span><div style="flex:1">${meaiProgressBar(Math.min(100, goals.dailyMinutes ? day.minutes / goals.dailyMinutes * 100 : 0))}</div><span class="small" style="width:56px;text-align:right">${esc(day.minutes)} phút</span></div>`).join('');
    $('#app').innerHTML = header('Kế hoạch học tập hôm nay', 'Học theo kỹ năng, theo dõi tiến trình cá nhân và dùng giáo trình làm nguồn học liệu.')
      + `<div class="grid" style="margin-bottom:16px">${meaiLearningCard('Hôm nay', `${summary.todayMinutes} phút`, `${summary.todaySessions} lượt học`, goals.dailyMinutes ? summary.todayMinutes / goals.dailyMinutes * 100 : 0)}${meaiLearningCard('Tuần này', `${summary.weekMinutes} phút`, `Mục tiêu ${goals.weeklyMinutes} phút · ${summary.weekSessions} lượt`, goals.weeklyMinutes ? summary.weekMinutes / goals.weeklyMinutes * 100 : 0)}${meaiLearningCard('Chuỗi ngày học', `${summary.streakDays} ngày`, `${summary.activeDays} ngày có hoạt động`, 0)}${meaiLearningCard('Chỉ số tiến trình', `${readiness.score}/100`, 'Không phải điểm CEFR', readiness.score)}</div>`
      + `<div class="grid" style="margin-bottom:16px">${recommendation}<article class="card"><h3 class="section-title">Mục tiêu cá nhân</h3><form id="learningGoalsForm"><label class="label" for="dailyMinutes">Phút học mỗi ngày</label><input class="input" id="dailyMinutes" type="number" min="5" max="240" value="${esc(goals.dailyMinutes)}"><label class="label" for="weeklyMinutes">Phút học mỗi tuần</label><input class="input" id="weeklyMinutes" type="number" min="15" max="1680" value="${esc(goals.weeklyMinutes)}"><label class="label" for="targetScore">Chỉ số mục tiêu (40–100)</label><input class="input" id="targetScore" type="number" min="40" max="100" value="${esc(goals.targetScore)}"><button class="btn" style="margin-top:14px">Lưu mục tiêu</button></form></article></div>`
      + `<div class="grid" style="margin-bottom:16px">${meaiLearningCard('Từ vựng', `${skills.vocabulary.mastered}/${skills.vocabulary.total}`, `${skills.vocabulary.due} từ đến hạn ôn`, skills.vocabulary.masteryPercent)}${meaiLearningCard('Đọc', `${skills.reading.completed}/${skills.reading.total}`, `${skills.reading.minutes} phút đã ghi nhận`, skills.reading.completionPercent)}${meaiLearningCard('Nghe', `${skills.listening.completed}/${skills.listening.total}`, `${skills.listening.minutes} phút đã ghi nhận`, skills.listening.completionPercent)}${meaiLearningCard('Luyện tập', `${skills.exercise.accuracy}%`, `${skills.exercise.attempts} lượt · ${skills.exercise.scored} lượt có điểm`, skills.exercise.accuracy)}</div>`
      + `<div class="card"><h3 class="section-title">Thời gian học trong 7 ngày</h3>${weekRows || '<div class="empty-inline">Chưa có hoạt động trong tuần này.</div>'}</div>`;
    $('#learningGoalsForm').onsubmit = event => {
      event.preventDefault();
      call(async () => {
        await window.meai.saveLearningGoals({ dailyMinutes: Number($('#dailyMinutes').value), weeklyMinutes: Number($('#weeklyMinutes').value), targetScore: Number($('#targetScore').value) });
        toast('Đã lưu mục tiêu học tập.');
        await renderLearningHome();
      });
    };
    document.querySelectorAll('[data-learning-open]').forEach(node => node.onclick = () => { view = node.dataset.learningOpen; render(); });
  } catch (error) {
    if (view !== 'home') return;
    $('#app').innerHTML = header('Kế hoạch học tập hôm nay', 'Theo dõi hoạt động học tập của bạn.') + `<div class="card notice">${esc(error.message || String(error))}</div>`;
  }
}

function meaiSourceLabel(item) {
  const parts = [item.sourceTitle, item.page ? `Trang ${item.page}` : ''].filter(Boolean);
  return parts.length ? `Nguồn: ${parts.join(' · ')}` : '';
}

function meaiVocabularyMarkup(item, index) {
  const status = state.reviewStatus?.[item.key];
  const known = status === true || status?.known === true;
  const reviewLabel = known ? 'Đã nhớ' : 'Cần ôn lại';
  return `<article class="data-item"><div class="row" style="justify-content:space-between"><div class="term">${esc(item.term || 'Từ vựng')}</div>${item.sourceVerified ? '<span class="tag">Đã đối chiếu nguồn</span>' : '<span class="tag">Cần đối chiếu giáo trình</span>'}</div><div class="meaning">${esc(item.meaning || '')}</div><div class="small">${esc([item.partOfSpeech, item.ipa].filter(Boolean).join(' · '))}</div>${item.example ? `<div class="evidence">${esc(item.example)}</div>` : ''}<div class="small">${esc(meaiSourceLabel(item))}</div><div class="foot-actions"><button class="btn secondary" data-learning-speak="${esc(item.term || '')}">Phát âm</button><button class="btn" data-learning-review="${index}" data-known="${known ? 'false' : 'true'}">${known ? 'Cần ôn lại' : 'Đã nhớ'}</button></div></article>`;
}

function meaiReadingMarkup(item, index, listening = false) {
  const text = String(item.content || item.text || '');
  const key = `${listening ? 'listen' : 'read'}:${item.key || index}`;
  return `<article class="data-item"><div class="row" style="justify-content:space-between"><b>${esc(item.title || (listening ? 'Bài nghe' : 'Bài đọc'))}</b><span class="tag">${listening ? 'Nghe với giọng đọc trên thiết bị' : `${esc(item.wordCount || 0)} từ`}</span></div><div class="small">${esc(meaiSourceLabel(item))}</div>${listening ? `<div class="foot-actions"><button class="btn" data-learning-play="${index}">Phát giọng đọc</button><button class="btn secondary" data-learning-transcript="${index}">Hiện lời thoại</button></div><div class="summary" data-transcript-for="${index}" hidden>${esc(text)}</div>` : `<details style="margin-top:12px"><summary>Đọc toàn bài</summary><div class="summary" style="margin-top:10px">${esc(text)}</div></details><div class="foot-actions"><button class="btn secondary" data-reading-start="${esc(key)}">Bắt đầu đọc</button></div>`}<div class="foot-actions"><button class="btn secondary" data-learning-complete="${index}" data-activity="${listening ? 'listening' : 'reading'}" data-key="${esc(key)}">${listening ? 'Đã nghe xong' : 'Đã đọc xong'}</button></div></article>`;
}

function meaiExerciseGroups(items) {
  const groups = new Map();
  for (const item of items) {
    const source = item._source || item.source || 'gemini_parsed';
    const setIndex = item.setIndex ?? item.legacyPracticeId ?? item.setTitle ?? 0;
    const groupKey = `${item.unitId}:${source}:${setIndex}`;
    const group = groups.get(groupKey) || { id: groupKey, unitId: item.unitId, source, title: item.setTitle || (item.legacyPractice ? 'Bài luyện tập bổ sung' : 'Bộ bài'), items: [] };
    group.items.push(item);
    groups.set(groupKey, group);
  }
  return [...groups.values()];
}

function meaiExerciseGroupMarkup(group, groupIndex) {
  const legacy = group.items.some(item => item.legacyPractice === true);
  const label = group.source === 'ai_generated' || group.source === 'cerebras_generated' ? 'Nội dung do AI tạo' : 'Bài tập từ giáo trình';
  const sourceTitle = group.items[0]?.sourceTitle || '';
  const sourceNote = sourceTitle ? `<div class="small">Nguồn: ${esc(sourceTitle)}</div>` : '';
  if (legacy) {
    const cards = group.items.map((item, index) => {
      const globalIndex = `${groupIndex}-${index}`;
      const isTextAnswer = ['fill_blank', 'sentence_order'].includes(item.type);
      return `<article class="data-item" data-legacy-practice="${esc(globalIndex)}"><b>Câu ${esc(index + 1)} · ${esc(item.type || 'Trắc nghiệm')}</b><div class="meaning">${esc(item.question || item.prompt || '')}</div>${isTextAnswer ? '<input class="input" data-legacy-answer placeholder="Nhập đáp án">' : (item.options || []).map((option, optionIndex) => `<label style="display:block;margin:8px 0"><input type="radio" name="legacy-${esc(globalIndex)}" value="${optionIndex}"> ${esc(option)}</label>`).join('')}<div class="small" data-legacy-result></div></article>`;
    }).join('');
    return `<section class="card"><div class="row" style="justify-content:space-between"><h3 class="section-title">${esc(group.title)}</h3><span class="tag">${esc(label)}</span></div>${sourceNote}${cards}<button class="btn" data-grade-legacy="${groupIndex}">Nộp bộ bài</button><div class="small" data-legacy-score="${groupIndex}"></div></section>`;
  }
  const items = group.items.filter(item => item.itemKey);
  const cards = group.items.map((item, index) => renderOriginalExercise(item, groupIndex * 1000 + index, { readings: [], vocabulary: [] })
    .replace(/<button class="btn secondary" data-report="exercise" data-report-index="[^"]*">Báo lỗi nội dung<\/button>/g, `<button class="btn secondary" data-learning-report="${groupIndex}-${index}">Báo lỗi nội dung</button>`)).join('');
  const interactive = items.some(item => ['multiple_choice', 'true_false', 'fill_blank', 'verb_form', 'matching', 'definition_to_word', 'ipa_to_word'].includes(item.kind));
  return `<section class="card"><div class="row" style="justify-content:space-between"><h3 class="section-title">${esc(group.title)}</h3><span class="tag">${esc(label)}</span></div>${sourceNote}${cards}${interactive ? `<button class="btn" data-score-learning-set="${groupIndex}">Nộp bài và lưu kết quả</button><div class="small" data-learning-set-score="${groupIndex}"></div>` : '<div class="small">Bộ này chỉ để xem, chưa hỗ trợ chấm tự động.</div>'}</section>`;
}

async function renderLearningCategory(category) {
  const titles = meaiLearningTitles[category];
  const cached = meaiLearningData.get(category) || { offset: 0, items: [], total: 0, hasMore: false };
  $('#app').innerHTML = header(titles, category === 'listening' ? 'Luyện nghe bằng giọng đọc trên thiết bị; nội dung nguồn được mở khi bạn cần.' : 'Học liệu được tổng hợp theo kỹ năng. Thông tin giáo trình chỉ dùng để truy nguồn.') + '<div class="card empty-inline">Đang tải học liệu…</div>';
  try {
    const result = await window.meai.learningCategory({ category, offset: cached.offset || 0, pageSize: meaiLearningPageSize });
    if (view !== category) return;
    meaiLearningData.set(category, result);
    const items = result.items || [];
    let body = '';
    if (category === 'vocabulary') {
      const words = items.map((item, index) => meaiVocabularyMarkup(item, index)).join('');
      body = words || '<div class="card empty-inline">Chưa có từ vựng đã được Admin duyệt và xuất bản.</div>';
      if (items.length) body = `<div class="data-list">${words}</div>`;
    } else if (category === 'readings' || category === 'listening') {
      const cards = items.map((item, index) => meaiReadingMarkup(item, index, category === 'listening')).join('');
      body = cards ? `<div class="data-list">${cards}</div>` : '<div class="card empty-inline">Chưa có bài đọc đã được xuất bản.</div>';
    } else {
      const groups = meaiExerciseGroups(items);
      body = groups.length ? `<div class="data-list">${groups.map(meaiExerciseGroupMarkup).join('')}</div>` : '<div class="card empty-inline">Chưa có bộ bài tập đã được xuất bản.</div>';
    }
    const pager = `<div class="foot-actions"><span class="small">${items.length} trong ${esc(result.total)} mục · Trang ${Math.floor((result.offset || 0) / meaiLearningPageSize) + 1}</span>${result.offset > 0 ? '<button class="btn secondary" id="learningPrevious">Trang trước</button>' : ''}${result.hasMore ? '<button class="btn secondary" id="learningNext">Xem thêm</button>' : ''}</div>`;
    $('#app').innerHTML = header(titles, category === 'listening' ? 'Luyện nghe bằng giọng đọc trên thiết bị; nội dung nguồn được mở khi bạn cần.' : 'Học liệu được tổng hợp theo kỹ năng. Thông tin giáo trình chỉ dùng để truy nguồn.') + body + pager;
    $('#learningPrevious')?.addEventListener('click', () => { meaiLearningData.set(category, { ...result, offset: Math.max(0, result.offset - meaiLearningPageSize) }); renderLearningCategory(category); });
    $('#learningNext')?.addEventListener('click', () => { meaiLearningData.set(category, { ...result, offset: result.offset + meaiLearningPageSize }); renderLearningCategory(category); });
    document.querySelectorAll('[data-learning-speak]').forEach(button => button.onclick = () => speakEnglish(button.dataset.learningSpeak));
    document.querySelectorAll('[data-learning-review]').forEach(button => button.onclick = () => call(async () => {
      const item = items[Number(button.dataset.learningReview)];
      if (!item?.key) throw Error('Không xác định được từ cần ôn.');
      await window.meai.markReview({ key: item.key, known: button.dataset.known === 'true' });
      state = await window.meai.state();
      toast(button.dataset.known === 'true' ? 'Đã ghi nhận từ này đã nhớ.' : 'Đã đưa từ vào nhóm cần ôn lại.');
      renderLearningCategory(category);
    }));
    document.querySelectorAll('[data-reading-start]').forEach(button => button.onclick = () => { meaiLearningTimers.set(button.dataset.readingStart, Date.now()); button.textContent = 'Đang ghi nhận thời gian đọc'; });
    document.querySelectorAll('[data-learning-play]').forEach(button => button.onclick = () => {
      const item = items[Number(button.dataset.learningPlay)];
      if (!item) return;
      const key = `listen:${item.key || button.dataset.learningPlay}`;
      if (!meaiLearningTimers.has(key)) meaiLearningTimers.set(key, Date.now());
      speakEnglish(readingSpeechText(String(item.content || item.text || '')));
    });
    document.querySelectorAll('[data-learning-transcript]').forEach(button => button.onclick = () => {
      const target = document.querySelector(`[data-transcript-for="${CSS.escape(button.dataset.learningTranscript)}"]`);
      if (target) target.hidden = !target.hidden;
      button.textContent = target?.hidden ? 'Hiện lời thoại' : 'Ẩn lời thoại';
    });
    document.querySelectorAll('[data-learning-complete]').forEach(button => button.onclick = () => call(async () => {
      const item = items[Number(button.dataset.learningComplete)], key = button.dataset.key;
      const startedAt = meaiLearningTimers.get(key) || Date.now();
      const durationSeconds = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
      await window.meai.saveLearningActivity({ unitId: item.unitId, activityType: button.dataset.activity, durationSeconds, metadata: { readingId: String(item.key || ''), completed: true } });
      meaiLearningTimers.delete(key);
      toast(button.dataset.activity === 'listening' ? 'Đã ghi nhận lượt luyện nghe.' : 'Đã ghi nhận lượt đọc.');
      meaiLearningDashboard = await window.meai.learningDashboard();
      renderLearningCategory(category);
    }));
    document.querySelectorAll('[data-score-learning-set]').forEach(button => button.onclick = () => call(async () => {
      const group = meaiExerciseGroups(items)[Number(button.dataset.scoreLearningSet)];
      if (!group) throw Error('Không tìm thấy bộ bài tập.');
      const cards = [...document.querySelectorAll(`[data-score-learning-set="${CSS.escape(button.dataset.scoreLearningSet)}"]`)].flatMap(node => [...node.parentElement.querySelectorAll('[data-original-item-key]')]);
      const answers = {};
      for (const card of cards) {
        const fields = [...card.querySelectorAll('[data-original-answer]')];
        const radios = card.querySelector('input[type="radio"]:checked');
        answers[card.dataset.originalItemKey] = radios?.value ?? (fields.length > 1 ? fields.map(field => field.value) : fields[0]?.value ?? '');
      }
      const answerItems = group.items.filter(item => item.itemKey);
      const result = await window.meai.scoreLearningSet({ unitId: group.unitId, itemKeys: answerItems.map(item => item.itemKey), answers });
      for (const row of result.results || []) {
        const card = cards.find(node => node.dataset.originalItemKey === row.itemKey);
        const target = card?.querySelector('[data-original-result]');
        if (!target) continue;
        const expected = (row.expected || []).map(exerciseAnswerText).join(' / ');
        const sourceItem = answerItems.find(item => item.itemKey === row.itemKey);
        if (row.correct === null) target.innerHTML = `<span class="tag">Không tính điểm</span> ${esc(row.reason || 'Đáp án cần được Admin duyệt.')}`;
        else target.innerHTML = `<span class="tag">${row.correct ? 'Đúng' : 'Chưa đúng'}</span> ${row.correct ? 'Đúng.' : 'Chưa đúng.'} Đáp án: ${esc(expected)}${sourceItem?.evidence ? `<div class="evidence">Dẫn chứng: ${esc(sourceItem.evidence)}</div>` : ''}${sourceItem?.explanation ? `<div class="evidence">Giải thích: ${esc(sourceItem.explanation)}</div>` : ''}`;
      }
      const score = document.querySelector(`[data-learning-set-score="${CSS.escape(button.dataset.scoreLearningSet)}"]`);
      if (score) score.textContent = `Kết quả: ${result.score}/${result.total} câu · ${result.score10}/10. Đã lưu vào tiến trình của bạn.`;
      toast('Đã lưu kết quả bộ bài tập.');
      meaiLearningDashboard = await window.meai.learningDashboard();
    }));
    document.querySelectorAll('[data-grade-legacy]').forEach(button => button.onclick = () => call(async () => {
      const group = meaiExerciseGroups(items)[Number(button.dataset.gradeLegacy)];
      if (!group) return;
      let correct = 0;
      group.items.forEach((item, index) => {
        const card = document.querySelector(`[data-legacy-practice="${CSS.escape(`${button.dataset.gradeLegacy}-${index}`)}"]`);
        const selected = card?.querySelector('input[type="radio"]:checked');
        const textAnswer = card?.querySelector('[data-legacy-answer]')?.value || '';
        const norm = value => String(value || '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
        const ok = ['fill_blank', 'sentence_order'].includes(item.type)
          ? norm(textAnswer) === norm(item.answerText)
          : !!selected && Number(selected.value) === Number(item.answerIndex);
        if (ok) correct++;
        const result = card?.querySelector('[data-legacy-result]');
        if (result) result.textContent = ok ? `Đúng. ${item.explanation || ''}` : `Đáp án tham khảo: ${(item.options || [])[Number(item.answerIndex)] || item.answerText || ''}. ${item.explanation || ''}`;
      });
      await window.meai.savePracticeResult({ unitId: group.unitId, score: correct, total: group.items.length });
      const score = document.querySelector(`[data-legacy-score="${CSS.escape(button.dataset.gradeLegacy)}"]`);
      if (score) score.textContent = `Kết quả: ${correct}/${group.items.length}. Đã lưu vào tiến trình của bạn.`;
      toast('Đã lưu kết quả bộ bài luyện tập.');
    }));
    document.querySelectorAll('[data-learning-report]').forEach(button => {
      const [groupIndex, itemIndex] = button.dataset.learningReport.split('-').map(Number);
      const item = meaiExerciseGroups(items)[groupIndex]?.items[itemIndex];
      if (!item?.unitId) return;
      button.onclick = () => {
        meaiLearningReports.set('active', item);
        pendingReport = { bookId: item.bookId, unitId: item.unitId, contentType: 'exercise', reportedContent: item };
        $('#reportContentPreview').value = JSON.stringify(item, null, 2);
        $('#reportNote').value = '';
        $('#reportDialog').showModal();
      };
    });
  } catch (error) {
    if (view !== category) return;
    $('#app').innerHTML = header(titles, 'Học liệu được tải trực tiếp từ Supabase.') + `<div class="card notice">${esc(error.message || String(error))}</div>`;
  }
}

async function renderLearningProgress() {
  $('#app').innerHTML = header('Tiến trình của tôi', 'Tổng hợp thời gian, kỹ năng đã luyện và kết quả của tài khoản này.') + '<div class="card empty-inline">Đang tải tiến trình…</div>';
  try {
    const dashboard = await window.meai.learningDashboard();
    if (view !== 'progress') return;
    meaiLearningDashboard = dashboard;
    const rows = (dashboard.recent || []).map(row => `<tr><td>${esc(meaiActivityLabel(row.metadata?.activityMode === 'listening' ? 'listening' : row.activity_type))}</td><td>${esc(row.score === null || row.score === undefined ? '—' : `${row.score}/10`)}</td><td>${esc(Math.round((Number(row.duration_seconds) || 0) / 60))} phút</td><td>${esc((row.created_at || '').replace('T', ' ').slice(0, 16))}</td><td>${esc(row.ai_feedback || row.progress_comparison || row.user_submission || '')}</td></tr>`).join('');
    const bars = (dashboard.weekSeries || []).map(day => `<div class="row" style="margin:10px 0"><span class="small" style="width:52px">${esc(day.label)}</span><div style="flex:1">${meaiProgressBar(Math.min(100, Number(day.minutes) * 5))}</div><span class="small" style="width:56px;text-align:right">${esc(day.minutes)} phút</span></div>`).join('');
    $('#app').innerHTML = header('Tiến trình của tôi', 'Tổng hợp thời gian, kỹ năng đã luyện và kết quả của tài khoản này.')
      + `<div class="stat-row"><span class="stat">${esc(dashboard.summary.todayMinutes)} phút hôm nay</span><span class="stat">${esc(dashboard.summary.weekMinutes)} phút trong tuần</span><span class="stat">${esc(dashboard.summary.streakDays)} ngày liên tiếp</span><span class="stat">${esc(dashboard.summary.totalSessions)} lượt học gần đây</span><span class="stat">Chỉ số: ${esc(dashboard.readiness.score)}/100 · không phải CEFR</span></div><div class="grid" style="margin-bottom:16px">${meaiLearningCard('Từ vựng', `${dashboard.skills.vocabulary.mastered}/${dashboard.skills.vocabulary.total}`, `${dashboard.skills.vocabulary.due} từ cần ôn`, dashboard.skills.vocabulary.masteryPercent)}${meaiLearningCard('Đọc', `${dashboard.skills.reading.completed}/${dashboard.skills.reading.total}`, `${dashboard.skills.reading.minutes} phút`, dashboard.skills.reading.completionPercent)}${meaiLearningCard('Nghe', `${dashboard.skills.listening.completed}/${dashboard.skills.listening.total}`, `${dashboard.skills.listening.minutes} phút`, dashboard.skills.listening.completionPercent)}${meaiLearningCard('Luyện tập', `${dashboard.skills.exercise.accuracy}%`, `${dashboard.skills.exercise.attempts} lượt`, dashboard.skills.exercise.accuracy)}</div><div class="card" style="margin-bottom:16px"><h3 class="section-title">Hoạt động trong 7 ngày</h3>${bars || '<div class="empty-inline">Chưa có hoạt động gần đây.</div>'}</div><div class="card"><h3 class="section-title">Các lượt học gần đây</h3><div class="table-wrap"><table><thead><tr><th>Nhóm kỹ năng</th><th>Điểm</th><th>Thời gian</th><th>Thời điểm</th><th>Nhận xét / nội dung</th></tr></thead><tbody>${rows}</tbody></table></div>${rows ? '' : '<div class="empty-inline">Chưa có hoạt động học được ghi nhận.</div>'}</div>`;
  } catch (error) {
    $('#app').innerHTML = header('Tiến trình của tôi', 'Tổng hợp hoạt động học tập của bạn.') + `<div class="card notice">${esc(error.message || String(error))}</div>`;
  }
}

document.addEventListener('click', event => {
  const open = event.target.closest('[data-learning-open]');
  if (open) { view = open.dataset.learningOpen; render(); }
});

const meaiLearningInitialRender = setInterval(() => {
  try {
    if (typeof state === 'undefined' || !state) return;
    clearInterval(meaiLearningInitialRender);
    meaiSyncRoleNavigation();
    if (state.user?.role === 'user' && ['library', 'book', 'review'].includes(view)) view = 'home';
    render();
  } catch (_) { /* Initial state is still loading. */ }
}, 40);
setTimeout(() => clearInterval(meaiLearningInitialRender), 10000);

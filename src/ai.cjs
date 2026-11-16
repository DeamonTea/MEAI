'use strict';

const { validateSimilarExerciseItems } = require('./exercises.cjs');
const { selectRelevantContext } = require('./core.cjs');

const gatewayTasks = new Set([
  'extract_cleanup', 'solve_exercise', 'verify_answer', 'generate_exercise',
  'listening_script', 'scenario_partner', 'scenario_grader', 'ask_term',
]);

function compactExerciseItem(item) {
  return {
    no: item.no,
    prompt: String(item.prompt || '').slice(0, 180),
    kind: item.kind,
    options: Array.isArray(item.options) ? item.options.slice(0, 4).map(option => typeof option === 'object'
      ? { label: String(option.label || '').slice(0, 10), text: String(option.text || '').slice(0, 60) }
      : String(option).slice(0, 60)) : [],
    left: Array.isArray(item.left) ? item.left.slice(0, 12).map(value => ({ no: value.no, text: String(value.text || '').slice(0, 80) })) : [],
    right: Array.isArray(item.right) ? item.right.slice(0, 12).map(value => ({ label: String(value.label || '').slice(0, 10), text: String(value.text || '').slice(0, 80) })) : [],
    blanks: Array.isArray(item.blanks) ? item.blanks.slice(0, 6).map(blank => typeof blank === 'object' ? { index: blank.index, prompt: String(blank.prompt || '').slice(0, 60) } : blank) : [],
    wordLimit: item.wordLimit,
    wordBank: Array.isArray(item.wordBank) ? item.wordBank.slice(0, 12).map(value => String(value).slice(0, 60)) : [],
    hint: Array.isArray(item.hint) ? item.hint.slice(0, 4).map(value => String(value).slice(0, 80)) : String(item.hint || '').slice(0, 100),
  };
}

class AI {
  constructor(invokeTask) {
    if (typeof invokeTask !== 'function') throw new TypeError('Cần hàm gọi cổng AI Supabase.');
    this.invokeTask = invokeTask;
  }

  async callTask(task, input) {
    if (!gatewayTasks.has(task)) throw new Error('Tác vụ AI không được hỗ trợ.');
    const response = await this.invokeTask(task, input);
    return response && Object.hasOwn(response, 'output') ? response.output : response;
  }

  async generateSimilarExerciseSet({ bookTitle, unitTitle, source, analysis, set }) {
    const kind = set?.kind;
    if (!['multiple_choice', 'fill_blank'].includes(kind)) {
      throw new Error('Chỉ hỗ trợ tạo bài tương tự cho trắc nghiệm và điền từ.');
    }
    const fullReading = String((analysis?.readings || []).map(item => item.content || '').join('\n\n') || source || '').slice(0, 30000);
    const readingContext = selectRelevantContext(fullReading, [set.instruction || '', ...(set.items || []).map(item => item.prompt || '')].join('\n'), 4500);
    const input = {
      bookTitle,
      unitTitle,
      kind,
      instruction: String(set.instruction || '').slice(0, 700),
      originalItems: (set.items || []).slice(0, 6).map(item => ({ prompt: String(item.prompt || '').slice(0, 220), options: Array.isArray(item.options) ? item.options.slice(0, 4).map(value => String(typeof value === 'object' ? value.text || value.label || '' : value).slice(0, 100)) : [], wordLimit: item.wordLimit })),
      vocabulary: (analysis?.vocabulary || []).slice(0, 12).map(item => ({ term: String(item.term || '').slice(0, 70), meaning: String(item.meaning || '').slice(0, 120), ipa: String(item.ipa || '').slice(0, 55) })),
      reading: readingContext,
      wordLimit: set.wordLimit || null,
    };
    const data = await this.callTask('generate_exercise', input);
    if (!Array.isArray(data?.questions)) throw new Error('Cổng AI trả về bộ bài không đúng cấu trúc.');
    const checked = validateSimilarExerciseItems(data.questions, set, fullReading);
    if (!checked.items.length) throw new Error('Không tạo được câu mới vượt qua kiểm tra; nội dung chưa được lưu.');
    return { items: checked.items, rejected: checked.rejected, requested: 5, returned: data.questions.length, createdAt: new Date().toISOString() };
  }

  async conversationReply({ bookTitle, unitTitle, source, scenarioId = 'unit_free', scenario, history, userText, vocabulary = [] }) {
    const output = await this.callTask('scenario_partner', {
      bookTitle, unitTitle, source: selectRelevantContext(source || '', [scenario || scenarioId, userText || '', scenarioId].join(' '), 5000), scenarioId, scenario,
      history: (history || []).slice(-8).map(item => ({ role: item.role, text: String(item.text || '').slice(0, 350) })), userText: String(userText || '').slice(0, 1200),
      vocabulary: (vocabulary || []).map(item => String(item.term || '').slice(0, 80)).filter(Boolean).slice(0, 25),
    });
    return String(output || '').trim();
  }

  async conversationFeedback({ bookTitle, unitTitle, scenarioId = 'unit_free', scenario, history, vocabulary = [] }) {
    const result = await this.callTask('scenario_grader', {
      bookTitle, unitTitle, scenarioId, scenario: String(scenario || '').slice(0, 500),
      history: (history || []).slice(-8).map(item => ({ role: item.role, text: String(item.text || '').slice(0, 500) })),
      vocabulary: (vocabulary || []).map(item => String(item.term || '').slice(0, 80)).filter(Boolean).slice(0, 30),
    });
    const criteria = ['protocol', 'terminology', 'clarity', 'grammar'];
    if (!Array.isArray(result?.criteria) || result.criteria.length !== 4) {
      throw new Error('Cổng AI trả về nhận xét hội thoại thiếu tiêu chí.');
    }
    const byId = new Map(result.criteria.map(item => [item.id, item]));
    const labels = { protocol: 'Đúng quy ước/cấu trúc', terminology: 'Đúng thuật ngữ', clarity: 'Rõ ràng, súc tích', grammar: 'Ngữ pháp' };
    const normalized = criteria.map(id => {
      const item = byId.get(id), score = Number(item?.score);
      if (!Number.isFinite(score) || score < 0 || score > 10 || !String(item?.comment || '').trim() || !String(item?.suggestion || '').trim()) {
        throw new Error(`Cổng AI trả về điểm hoặc nhận xét không hợp lệ cho tiêu chí ${labels[id]}.`);
      }
      return { id, label: labels[id], score: Number(score.toFixed(1)), comment: String(item.comment).slice(0, 600), suggestion: String(item.suggestion).slice(0, 400) };
    });
    return { criteria: normalized, overallScore: Number((normalized.reduce((sum, item) => sum + item.score, 0) / normalized.length).toFixed(1)), summary: String(result.summary || '').slice(0, 800) };
  }

  async ask({ bookTitle, branch, unitTitle, source, analysis, question, term }) {
    if (!String(question || '').trim() && !String(term || '').trim()) throw new Error('Nhập từ vựng hoặc câu hỏi cần giải thích.');
    const query = String(term || question || '').slice(0, 300).toLowerCase();
    const vocabulary = (analysis?.vocabulary || []).filter(item => `${item.term} ${item.meaning} ${item.evidence}`.toLowerCase().includes(query)).slice(0, 5);
    const output = await this.callTask('ask_term', {
      bookTitle, branch, unitTitle, question: String(question || '').slice(0, 1600), term: String(term || '').slice(0, 200),
      vocabulary: vocabulary.map(item => ({ term: String(item.term || '').slice(0, 90), meaning: String(item.meaning || '').slice(0, 160), evidence: String(item.evidence || '').slice(0, 160) })),
      source: selectRelevantContext(source || '', [term || '', question || ''].join(' '), 4000),
    });
    return String(output || '').trim();
  }

  async solveExerciseSet({ bookTitle, unitTitle, reading = '', glossary = [], grammar = [], set }) {
    const items = (set?.items || []).filter(item => ['multiple_choice', 'true_false', 'fill_blank', 'verb_form', 'matching', 'definition_to_word', 'short_answer'].includes(item.kind));
    if (!items.length) return { items: [] };
    const matching = items.some(item => item.kind === 'matching');
    const compactItems = items.slice(0, 20).map((item, index) => {
      const compact = compactExerciseItem(item);
      if (matching && index > 0 && item.kind === 'matching') { compact.left = []; compact.right = []; }
      if (index > 0 && item.kind === 'fill_blank' && compact.wordBank.length) compact.wordBank = [];
      return compact;
    });
    const output = await this.callTask('solve_exercise', {
      bookTitle, unitTitle, reading: selectRelevantContext(reading || '', [set?.instruction || '', ...items.map(item => item.prompt || '')].join('\n'), 2500),
      glossary: (glossary || []).slice(0, 8).map(item => ({ term: String(item.term || '').slice(0, 70), ipa: String(item.ipa || '').slice(0, 50), meaning: String(item.meaning || '').slice(0, 100), evidence: String(item.evidence || '').slice(0, 80) })),
      grammar: (grammar || []).slice(0, 2).map(item => ({ title: String(item.title || '').slice(0, 70), evidence: String(item.evidence || '').slice(0, 250) })),
      set: { setIndex: set?.setIndex, title: String(set?.title || '').slice(0, 80), instruction: String(set?.instruction || '').slice(0, 500), kind: set?.kind, items: compactItems },
    });
    if (!Array.isArray(output?.items)) throw new Error('Cổng AI trả về đáp án không đúng cấu trúc.');
    return output;
  }

  async analyzeUnit({ readingText = '', nonStandard = false, needVocabularyFallback = false, unparsedGlossaryRows = [] } = {}) {
    const warnings = [];
    warnings.push('Chưa có tác vụ AI được phép cho tóm tắt và CEFR; phần này cần được bổ sung trong một phiên bản sau.');
    if (!readingText) warnings.push('Không có văn bản bài đọc để tạo tóm tắt và CEFR.');
    if (nonStandard || needVocabularyFallback) warnings.push('Unit này cần AI dự phòng nhưng task phân tích Unit chưa thuộc danh sách task của cổng AI.');
    if (unparsedGlossaryRows.length) warnings.push('Một số hàng Glossary chưa đọc được; task sửa hàng chưa có trong danh sách task của cổng AI.');
    return { summary: '', cefr: 'Chưa xác định', cefrRationale: '', grammarExplanation: '', readingBoundaries: [], vocabulary: [], readings: [], exercises: [], grammar: [], filteredOut: [], repairedGlossaryRows: [], validationWarnings: warnings };
  }
  async classifyExerciseSet() { throw new Error('Nhận dạng dạng bài bằng AI chưa có task được cấu hình trong cổng AI.'); }
  async generatePractice() { throw new Error('Tạo bài luyện tập bổ sung chưa có task được cấu hình trong cổng AI.'); }
  async generateExtensions() { throw new Error('Tạo học liệu mở rộng chưa có task được cấu hình trong cổng AI.'); }
  async checkWriting() { throw new Error('Chấm bài viết chưa có task được cấu hình trong cổng AI.'); }
}

module.exports = { AI, gatewayTasks };

'use strict';

const { validateSimilarExerciseItems } = require('./exercises.cjs');
const { selectRelevantContext } = require('./core.cjs');

const gatewayTasks = new Set([
  'extract_cleanup', 'solve_exercise', 'verify_answer', 'generate_exercise',
  'listening_script', 'scenario_partner', 'scenario_grader', 'ask_term',
  'generate_practice', 'generate_extensions', 'check_writing', 'classify_exercise',
]);
const practiceTypes = new Set(['multiple_choice', 'fill_blank', 'sentence_order', 'reading_comprehension']);
const exerciseKinds = new Set([
  'short_answer', 'true_false', 'multiple_choice', 'fill_blank', 'verb_form', 'matching',
  'classify', 'definition_to_word', 'table_fill', 'ipa_to_word', 'transform',
  'extract_from_text', 'discussion', 'image_based', 'other',
]);

function cleanText(value, max) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
}

function cleanBlock(value, max) {
  return String(value ?? '').replace(/\r\n/g, '\n').trim().slice(0, max);
}

function cleanList(value, max, limit) {
  return (Array.isArray(value) ? value : []).map(item => cleanText(item, max)).filter(Boolean).slice(0, limit);
}

function practiceAnswerIndex(raw, options, label) {
  const direct = raw === null || raw === undefined || String(raw).trim() === '' ? NaN : Number(raw);
  if (Number.isInteger(direct) && direct >= 0 && direct < options.length) return direct;
  const key = cleanText(label, 120).toLowerCase();
  if (!key) return -1;
  const letter = 'abcdefgh'.indexOf(key);
  if (key.length === 1 && letter >= 0 && letter < options.length) return letter;
  const digit = Number(key) - 1;
  if (key.length === 1 && Number.isInteger(digit) && digit >= 0 && digit < options.length) return digit;
  return options.findIndex(option => option.toLowerCase() === key);
}

function normalizePracticeQuestion(raw, index) {
  if (!raw || typeof raw !== 'object') return null;
  const type = practiceTypes.has(raw.type) ? raw.type : 'multiple_choice';
  const question = cleanText(raw.question || raw.prompt, 900);
  const evidence = cleanText(raw.evidence, 400);
  const explanation = cleanText(raw.explanation, 600);
  if (!question || !evidence) return null;
  if (type === 'fill_blank' || type === 'sentence_order') {
    const answerText = cleanText(raw.answerText || raw.answer, 500);
    if (!answerText) return null;
    const prompt = type === 'fill_blank' && !/_{2,}/.test(question) ? `${question} ____` : question;
    return { no: index + 1, type, question: prompt, options: [], answerIndex: -1, answerText, evidence, explanation };
  }
  const options = (Array.isArray(raw.options) ? raw.options : [])
    .map(option => cleanText(typeof option === 'object' ? option?.text ?? option?.label : option, 300))
    .filter(Boolean).slice(0, 4);
  if (options.length < 2) return null;
  const answerIndex = practiceAnswerIndex(raw.answerIndex, options, raw.answerLabel || raw.answer);
  if (answerIndex < 0) return null;
  return { no: index + 1, type, question, options, answerIndex, answerText: options[answerIndex], evidence, explanation };
}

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
  async classifyExerciseSet({ set } = {}) {
    const title = cleanText(set?.title, 200), instruction = cleanText(set?.instruction, 500), rawText = cleanBlock(set?.rawText, 3000);
    if (!title && !instruction && !rawText) throw new Error('Không có nội dung bài tập để nhận diện dạng bài.');
    const data = await this.callTask('classify_exercise', {
      title, instruction, rawText,
      items: (set?.items || []).slice(0, 4).map(item => cleanText(item?.prompt, 180)).filter(Boolean),
    });
    const kind = cleanText(data?.kind, 40);
    if (!exerciseKinds.has(kind)) throw new Error('Cổng AI không nhận diện được dạng bài tập.');
    return { kind };
  }

  async generatePractice({ bookTitle = '', branch = '', unitTitle = '', source = '', analysis = null, count = 8 } = {}) {
    const total = Math.max(1, Math.min(10, Number(count) || 8));
    const fullReading = String((analysis?.readings || []).map(item => item.content || '').join('\n\n') || source || '').slice(0, 24000);
    const vocabulary = (analysis?.vocabulary || []).slice(0, 20)
      .map(item => ({ term: cleanText(item.term, 70), meaning: cleanText(item.meaning, 140) }))
      .filter(item => item.term && item.meaning);
    const focus = [...vocabulary.map(item => item.term), unitTitle].join(' ');
    const data = await this.callTask('generate_practice', {
      bookTitle: cleanText(bookTitle, 140), branch: cleanText(branch, 40), unitTitle: cleanText(unitTitle, 140), count: total,
      reading: selectRelevantContext(fullReading, focus, 5000), vocabulary,
      grammar: (analysis?.grammar || []).slice(0, 4).map(item => cleanText(item.title || item.name, 90)).filter(Boolean),
    });
    if (!Array.isArray(data?.questions)) throw new Error('Cổng AI trả về bộ câu luyện tập không đúng cấu trúc.');
    const questions = data.questions.map(normalizePracticeQuestion).filter(Boolean).slice(0, total);
    if (!questions.length) throw new Error('Cổng AI không trả về câu luyện tập hợp lệ; nội dung chưa được lưu.');
    return { questions, requested: total, returned: data.questions.length, createdAt: new Date().toISOString() };
  }

  async generateExtensions({ bookTitle = '', branch = '', unitTitle = '', source = '', analysis = null } = {}) {
    const fullReading = String((analysis?.readings || []).map(item => item.content || '').join('\n\n') || source || '').slice(0, 20000);
    const vocabulary = (analysis?.vocabulary || []).slice(0, 20)
      .map(item => ({ term: cleanText(item.term, 70), meaning: cleanText(item.meaning, 140) }))
      .filter(item => item.term && item.meaning);
    const data = await this.callTask('generate_extensions', {
      bookTitle: cleanText(bookTitle, 140), branch: cleanText(branch, 40), unitTitle: cleanText(unitTitle, 140), vocabulary,
      readings: (analysis?.readings || []).slice(0, 3).map(item => cleanText(item.title, 120)).filter(Boolean),
      source: selectRelevantContext(fullReading, [...vocabulary.map(item => item.term), unitTitle].join(' '), 4000),
    });
    const extensionVocabulary = (Array.isArray(data?.vocabulary) ? data.vocabulary : []).map(item => {
      const term = cleanText(item?.term, 70), meaning = cleanText(item?.meaning, 200);
      if (!term || !meaning) return null;
      return { term, meaning, partOfSpeech: cleanText(item?.partOfSpeech || item?.pos, 40), example: cleanText(item?.example, 300) };
    }).filter(Boolean).slice(0, 6);
    const exercises = (Array.isArray(data?.exercises) ? data.exercises : []).map(item => {
      const question = cleanText(item?.question, 700), answer = cleanText(item?.answer ?? item?.answerText, 300);
      if (!question || !answer) return null;
      return { question, options: cleanList(item?.options, 200, 4), answer, explanation: cleanText(item?.explanation, 500) };
    }).filter(Boolean).slice(0, 4);
    const readings = (Array.isArray(data?.readings) ? data.readings : []).map(item => {
      const title = cleanText(item?.title, 140), content = cleanBlock(item?.content, 4000);
      if (!title || !content) return null;
      const questions = (Array.isArray(item?.questions) ? item.questions : []).map(question => {
        const prompt = cleanText(question?.question, 300), answer = cleanText(question?.answer, 300);
        return prompt && answer ? { question: prompt, answer } : null;
      }).filter(Boolean).slice(0, 4);
      return { title, content, questions };
    }).filter(Boolean).slice(0, 2);
    if (!extensionVocabulary.length && !exercises.length && !readings.length) {
      throw new Error('Cổng AI không trả về học liệu mở rộng hợp lệ; nội dung chưa được lưu.');
    }
    return { vocabulary: extensionVocabulary, exercises, readings, createdAt: new Date().toISOString() };
  }

  async checkWriting({ bookTitle = '', unitTitle = '', source = '', text = '', previous = [] } = {}) {
    const draft = String(text || '').trim();
    if (draft.length < 40) throw new Error('Hãy viết ít nhất 40 ký tự tiếng Anh trước khi nhận góp ý.');
    if (draft.length > 6000) throw new Error('Bài viết quá dài; hãy rút gọn dưới 6000 ký tự.');
    const history = Array.isArray(previous) ? previous.slice(0, 3) : [];
    const data = await this.callTask('check_writing', {
      bookTitle: cleanText(bookTitle, 140), unitTitle: cleanText(unitTitle, 140), draft: draft.slice(0, 6000),
      reading: selectRelevantContext(String(source || ''), draft, 4000),
      previous: history.map(item => ({
        score: Number(item?.score) || 0,
        text: cleanBlock(item?.user_submission ?? item?.userSubmission, 1200),
        feedback: cleanText(item?.ai_feedback ?? item?.aiFeedback, 600),
      })),
    });
    const score = Number(data?.score), corrected = cleanBlock(data?.corrected, 8000);
    if (!Number.isFinite(score) || score < 0 || score > 10) throw new Error('Cổng AI trả về điểm bài viết không hợp lệ.');
    if (!corrected) throw new Error('Cổng AI trả về bản sửa bài viết rỗng.');
    const corrections = (Array.isArray(data?.corrections) ? data.corrections : []).map(item => {
      const original = cleanText(item?.original, 300), replacement = cleanText(item?.corrected ?? item?.correction, 300);
      if (!original || !replacement) return null;
      return { original, corrected: replacement, reason: cleanText(item?.reason, 400) || 'Cần sửa cho đúng ngữ pháp hoặc cách dùng.' };
    }).filter(Boolean).slice(0, 8);
    const progressComparison = cleanText(data?.progressComparison, 800);
    return {
      score: Number(score.toFixed(1)), corrected,
      strengths: cleanList(data?.strengths, 300, 4),
      corrections,
      recommendations: cleanList(data?.recommendations, 300, 4),
      progressComparison: progressComparison || (history.length
        ? 'Chưa đủ dữ liệu để so sánh chi tiết; hãy tiếp tục viết thêm để thấy tiến bộ.'
        : 'Đây là bài viết đầu tiên của bạn ở Unit này; hãy sửa theo góp ý rồi viết lại để đo tiến bộ.'),
    };
  }
}

module.exports = { AI, gatewayTasks };

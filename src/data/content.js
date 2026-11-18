'use strict';

const { unwrap, readPages } = require('./common');
const { verifyVocabularySource } = require('../core.cjs');

const BOOK_COLUMNS = 'id,book_name,filename,branch,created_at';
const UNIT_INDEX_COLUMNS = 'id,book_id,unit_name,approval_status,reviewed_by_name,reviewed_at,published,created_at,has_analysis,vocabulary_count,exercise_count';

function unitIndexRow(row) {
  const vocabularyCount = Number(row.vocabulary_count) || 0;
  const exerciseCount = Number(row.exercise_count) || 0;
  const analyzed = !!row.has_analysis;
  return {
    id: row.id, cloudId: row.id, bookId: row.book_id, title: row.unit_name, pages: [], source: '',
    reviewStatus: row.approval_status || 'pending', reviewedByName: row.reviewed_by_name || '',
    reviewedAt: row.reviewed_at || '', contentLoaded: false,
    analysis: analyzed ? { vocabulary: Array.from({ length: vocabularyCount }, () => null), exercises: Array.from({ length: exerciseCount }, () => null) } : null,
    extensions: null, practice: null,
  };
}

function buildUnit(unit, itemRows) {
  const rows = Array.isArray(itemRows) ? itemRows : [];
  const parsed = rows.filter(row => row.source === 'gemini_parsed');
  const generated = rows.filter(row => row.source === 'cerebras_generated');
  const aiGenerated = rows.filter(row => row.source === 'ai_generated');
  const meta = unit.analysis_meta || {};
  const get = (list, type, withIds = false) => list.filter(row => row.item_type === type)
    .map(row => withIds ? { ...row.content, _itemId: row.id, _source: row.source } : row.content);
  const source = unit.raw_document || '';
  const vocabulary = get(parsed, 'vocabulary', true).map(item => verifyVocabularySource(item, source));
  const aiExercises = get(aiGenerated, 'exercise', true);
  const legacy = aiExercises.filter(item => item.legacyPractice === true);
  const exercises = [...get(parsed, 'exercise', true), ...aiExercises.filter(item => !item.legacyPractice)]
    .sort((a, b) => Number(a.setIndex) - Number(b.setIndex) || Number(a.no) - Number(b.no));
  const practice = legacy.length ? {
    questions: legacy.sort((a, b) => Number(a.legacyPracticeIndex) - Number(b.legacyPracticeIndex))
      .map(({ legacyPractice, legacyPracticeId, legacyPracticeIndex, _itemId, _source, ...item }) => item),
    origin: 'ai_generated',
  } : null;
  const analysis = parsed.length || unit.analysis_meta ? {
    summary: meta.summary || '', cefr: meta.cefr || '', cefrRationale: meta.cefrRationale || '', units: meta.units || [],
    vocabulary, exercises, readings: get(parsed, 'reading'), grammar: meta.grammar || [], filteredOut: meta.filteredOut || [],
    validationWarnings: meta.validationWarnings || [], analyzedAt: meta.analyzedAt || '', starter: meta.starter || '',
    discussion: Array.isArray(meta.discussion) ? meta.discussion : [], sectionMap: Array.isArray(meta.sectionMap) ? meta.sectionMap : [],
    structureNonStandard: !!meta.structureNonStandard,
  } : null;
  return {
    id: unit.id, cloudId: unit.id, bookId: unit.book_id, title: unit.unit_name, pages: [], source,
    reviewStatus: unit.approval_status || 'pending', reviewedByName: unit.reviewed_by_name || '', reviewedAt: unit.reviewed_at || '',
    analysis, practice,
    extensions: generated.length ? { vocabulary: get(generated, 'vocabulary'), exercises: get(generated, 'exercise'), readings: get(generated, 'reading'), source: 'cerebras_generated' } : null,
    contentLoaded: true,
  };
}

async function listBooks(client) {
  const [books, units] = await Promise.all([
    readPages((from, to) => client.from('books').select(BOOK_COLUMNS).order('created_at', { ascending: false }).order('id').range(from, to)),
    readPages((from, to) => client.rpc('meai_unit_index').select(UNIT_INDEX_COLUMNS).order('created_at').order('id').range(from, to)),
  ]);
  const unitsByBook = new Map();
  for (const row of units) {
    const list = unitsByBook.get(row.book_id) || [];
    list.push(unitIndexRow(row));
    unitsByBook.set(row.book_id, list);
  }
  return books.map(book => ({
    id: book.id, cloudId: book.id, title: book.book_name, filename: book.filename || book.book_name,
    format: 'cloud', branch: book.branch || 'unassigned', createdAt: book.created_at, pageCount: 0, warnings: [],
    units: unitsByBook.get(book.id) || [],
  }));
}

async function listUnits(client, bookId) {
  const query = (from, to) => {
    let builder = client.rpc('meai_unit_index').select(UNIT_INDEX_COLUMNS).order('created_at').order('id').range(from, to);
    if (bookId) builder = builder.eq('book_id', bookId);
    return builder;
  };
  return (await readPages(query)).map(unitIndexRow);
}

async function getBook(client, bookId, { includeAllUnitContent = false } = {}) {
  const book = unwrap(await client.from('books').select(BOOK_COLUMNS).eq('id', bookId).maybeSingle(), 'Không tải được giáo trình.');
  if (!book) return null;
  const units = await listUnits(client, bookId);
  const result = {
    id: book.id, cloudId: book.id, title: book.book_name, filename: book.filename || book.book_name,
    format: 'cloud', branch: book.branch || 'unassigned', createdAt: book.created_at, pageCount: 0, warnings: [], units,
  };
  if (includeAllUnitContent) {
    result.units = await Promise.all(units.map(async unit => ({ ...unit, ...(await getUnit(client, unit.id)) })));
  }
  return result;
}

async function getUnit(client, unitId) {
  const unit = unwrap(await client.from('units')
    .select('id,book_id,unit_name,raw_document,analysis_meta,approval_status,reviewed_by_name,reviewed_at,published,book:books(id,book_name,filename,branch)')
    .eq('id', unitId).maybeSingle(), 'Không tải được Unit.' );
  if (!unit) return null;
  const items = await readPages((from, to) => client.from('unit_items')
    .select('id,item_type,content,source').eq('unit_id', unitId).order('created_at').order('id').range(from, to));
  return { ...buildUnit(unit, items), book: unit.book || null };
}

async function createBook(client, input, actorId) {
  return unwrap(await client.from('books').insert({
    id: input.id, book_name: input.title, filename: input.filename || '', branch: input.branch || 'unassigned', created_by: actorId,
  }).select(BOOK_COLUMNS).single(), 'Không lưu được giáo trình lên Supabase.');
}

async function upsertBook(client, input, actorId) {
  return unwrap(await client.from('books').upsert({
    id: input.id, book_name: input.title, filename: input.filename || '', branch: input.branch || 'unassigned', created_by: actorId,
  }, { onConflict: 'id' }).select(BOOK_COLUMNS).single(), 'Không chuyển được giáo trình cũ lên Supabase.');
}

async function createUnits(client, bookId, units, actorId) {
  if (!units.length) return [];
  return unwrap(await client.from('units').insert(units.map(unit => ({
    id: unit.id, book_id: bookId, unit_name: unit.title, raw_document: unit.source || '', created_by: actorId,
  }))).select('id,book_id,unit_name'), 'Không lưu được Unit lên Supabase.') || [];
}

async function upsertUnits(client, bookId, units, actorId) {
  if (!units.length) return [];
  return unwrap(await client.from('units').upsert(units.map(unit => ({
    id: unit.id, book_id: bookId, unit_name: unit.title, raw_document: unit.source || '', created_by: actorId,
  })), { onConflict: 'id' }).select('id,book_id,unit_name'), 'Không chuyển được Unit cũ lên Supabase.') || [];
}

function analysisMeta(analysis) {
  return {
    summary: analysis.summary || '', cefr: analysis.cefr || '', cefrRationale: analysis.cefrRationale || '',
    units: analysis.units || [], grammar: analysis.grammar || [], filteredOut: analysis.filteredOut || [],
    validationWarnings: analysis.validationWarnings || [], analyzedAt: analysis.analyzedAt || new Date().toISOString(),
    starter: analysis.starter || '', discussion: analysis.discussion || [], sectionMap: analysis.sectionMap || [],
    structureNonStandard: !!analysis.structureNonStandard,
  };
}

function cleanItem(item) {
  const content = { ...item };
  delete content._itemId;
  delete content._source;
  return content;
}

async function saveUnitAnalysis(client, unit) {
  if (!unit.analysis) return;
  const previousIds = await listUnitItemIds(client, unit.id, 'gemini_parsed');
  const rows = [];
  for (const [key, type] of [['vocabulary', 'vocabulary'], ['exercises', 'exercise'], ['readings', 'reading']]) {
    for (const item of unit.analysis[key] || []) {
      if (type === 'exercise' && ['ai_generated', 'cerebras_generated'].includes(item._source)) continue;
      rows.push({ unit_id: unit.id, item_type: type, content: cleanItem(item), source: 'gemini_parsed' });
    }
  }
  if (rows.length) unwrap(await client.from('unit_items').insert(rows), 'Không lưu được nội dung phân tích Unit.');
  unwrap(await client.from('units').update({ analysis_meta: analysisMeta(unit.analysis) }).eq('id', unit.id), 'Không lưu được phần tổng quan Unit.');
  await deleteUnitItemsByIds(client, unit.id, previousIds);
}

async function saveExercises(client, unitId, items) {
  const previousIds = await listUnitItemIds(client, unitId, 'gemini_parsed', 'exercise');
  const rows = (items || []).filter(item => !['ai_generated', 'cerebras_generated'].includes(item._source))
    .map(item => ({ unit_id: unitId, item_type: 'exercise', content: cleanItem(item), source: 'gemini_parsed' }));
  if (rows.length) unwrap(await client.from('unit_items').insert(rows), 'Không lưu được bài tập lên Supabase.');
  await deleteUnitItemsByIds(client, unitId, previousIds);
}

async function insertUnitItems(client, unitId, items) {
  if (!items?.length) return [];
  return unwrap(await client.from('unit_items').insert(items).select('id,item_type,source'), 'Không lưu được nội dung lên Supabase.') || [];
}

async function listUnitItemIds(client, unitId, source, itemType) {
  const rows = await readPages((from, to) => {
    let query = client.from('unit_items').select('id').eq('unit_id', unitId).eq('source', source);
    if (itemType) query = query.eq('item_type', itemType);
    return query.order('id').range(from, to);
  });
  return rows.map(row => row.id);
}

async function deleteUnitItemsByIds(client, unitId, ids) {
  const list = [...new Set((ids || []).filter(Boolean))];
  for (let index = 0; index < list.length; index += 200) {
    unwrap(await client.from('unit_items').delete().eq('unit_id', unitId).in('id', list.slice(index, index + 200)), 'Không thể xóa nội dung cũ của Unit.');
  }
  return true;
}

async function listLegacyPracticeItems(client, unitId) {
  return readPages((from, to) => client.from('unit_items').select('id,content')
    .eq('unit_id', unitId).eq('item_type', 'exercise').eq('source', 'ai_generated').order('id').range(from, to));
}

async function deleteUnitItems(client, unitId, source, itemType) {
  let query = client.from('unit_items').delete().eq('unit_id', unitId).eq('source', source);
  if (itemType) query = query.eq('item_type', itemType);
  unwrap(await query, 'Không thể xóa nội dung cũ của Unit.');
  return true;
}

async function updateUnitItem(client, itemId, unitId, content) {
  return unwrap(await client.from('unit_items').update({ content: cleanItem(content) }).eq('id', itemId).eq('unit_id', unitId)
    .select('id,item_type,source,content').maybeSingle(), 'Không cập nhật được nội dung Unit.');
}

async function setApproval(client, unitId, patch) {
  return unwrap(await client.from('units').update(patch).eq('id', unitId)
    .select('id,approval_status,reviewed_by_name,reviewed_at').single(), 'Không cập nhật được trạng thái duyệt.');
}

async function deleteBook(client, bookId) {
  return unwrap(await client.from('books').delete().eq('id', bookId).select('id').maybeSingle(), 'Không xóa được giáo trình.');
}

async function findBookByName(client, title, filename) {
  const result = unwrap(await client.from('books').select('id,book_name,filename').eq('book_name', title).eq('filename', filename).limit(1).maybeSingle(), 'Không kiểm tra được giáo trình trùng.');
  return result;
}

function topicLabel(value) {
  return String(value || '').replace(/^\s*(?:UNIT|LESSON|CHAPTER|MODULE)\s*[\dIVX]+\s*(?:[—–-]\s*)?/i, '').trim() || 'Chủ đề';
}

function estimateReadingLevel(content) {
  const text = String(content || '');
  const words = (text.match(/[\p{L}\p{N}]+/gu) || []).length;
  const sentences = (text.match(/[.!?]+/g) || []).length || 1;
  const average = words / sentences;
  if (words < 250 || average < 10) return 'A2';
  if (words < 500 || average < 14) return 'B1';
  if (average < 19) return 'B2';
  return 'C1';
}

async function listContentPool(client) {
  const units = await readPages((from, to) => client.from('units')
    .select('id,book_id,unit_name,book:books(id,book_name,branch)')
    .eq('published', true).eq('approval_status', 'approved')
    .order('created_at').order('id').range(from, to));
  if (!units.length) return { topics: [], vocabulary: [], readings: [], exercises: [], counts: { vocabulary: 0, readings: 0, exercises: 0, topics: 0 } };

  const byId = new Map(units.map(unit => [unit.id, unit]));
  const items = [];
  for (let index = 0; index < units.length; index += 100) {
    const ids = units.slice(index, index + 100).map(unit => unit.id);
    const page = await readPages((from, to) => client.from('unit_items')
      .select('id,unit_id,item_type,content,source')
      .in('unit_id', ids).eq('source', 'gemini_parsed')
      .order('created_at').order('id').range(from, to));
    items.push(...page);
  }

  const topics = new Map();
  for (const unit of units) {
    topics.set(unit.id, {
      id: unit.id, bookId: unit.book_id, bookTitle: unit.book?.book_name || '',
      label: topicLabel(unit.unit_name), branch: unit.book?.branch || 'unassigned',
      vocabularyCount: 0, readingCount: 0, exerciseCount: 0,
    });
  }
  const vocabulary = [], readings = [], exercises = [];
  for (const item of items) {
    const unit = byId.get(item.unit_id);
    if (!unit) continue;
    const topic = topics.get(unit.id);
    const base = {
      itemId: item.id, unitId: unit.id, bookId: unit.book_id,
      topicId: unit.id, topicLabel: topic.label, branch: topic.branch, bookTitle: topic.bookTitle,
    };
    if (item.item_type === 'vocabulary') {
      const content = item.content || {};
      vocabulary.push({ ...content, ...base, key: `${unit.book_id}:${unit.id}:${content.term || ''}`, audioPath: content.audioPath || '' });
      topic.vocabularyCount++;
    } else if (item.item_type === 'reading') {
      const content = item.content || {};
      readings.push({
        ...content, ...base, key: item.id,
        wordCount: Number(content.wordCount) || (String(content.content || '').match(/[\p{L}\p{N}]+/gu) || []).length,
        estimatedLevel: estimateReadingLevel(content.content),
      });
      topic.readingCount++;
    } else if (item.item_type === 'exercise') {
      const content = item.content || {};
      exercises.push({
        ...content, ...base, key: content.itemKey || item.id,
        setKey: `${unit.id}:${content.setIndex ?? 0}`,
      });
      topic.exerciseCount++;
    }
  }

  vocabulary.sort((a, b) => a.topicLabel.localeCompare(b.topicLabel, 'vi') || String(a.term || '').localeCompare(String(b.term || ''), 'vi'));
  readings.sort((a, b) => a.topicLabel.localeCompare(b.topicLabel, 'vi') || String(a.title || '').localeCompare(String(b.title || ''), 'vi'));
  exercises.sort((a, b) => a.topicLabel.localeCompare(b.topicLabel, 'vi')
    || Number(a.setIndex) - Number(b.setIndex) || Number(a.no) - Number(b.no));

  const topicList = [...topics.values()].filter(topic => topic.vocabularyCount || topic.readingCount || topic.exerciseCount);
  return {
    topics: topicList,
    vocabulary, readings, exercises,
    counts: { vocabulary: vocabulary.length, readings: readings.length, exercises: exercises.length, topics: topicList.length },
  };
}

const LEARNING_ITEM_TYPES = Object.freeze({ vocabulary: 'vocabulary', readings: 'reading', listening: 'reading', practice: 'exercise' });
const LEARNING_ITEM_SOURCES = ['gemini_parsed', 'cerebras_generated', 'ai_generated'];
const LEARNING_CATEGORY_SOURCES = Object.freeze({
  vocabulary: LEARNING_ITEM_SOURCES,
  readings: LEARNING_ITEM_SOURCES,
  listening: LEARNING_ITEM_SOURCES,
  practice: ['gemini_parsed', 'ai_generated'],
});

async function visibleLearningUnits(client) {
  return readPages((from, to) => client.from('units')
    .select('id,book_id,unit_name,book:books(id,book_name,branch)')
    .eq('published', true).eq('approval_status', 'approved')
    .order('created_at').order('id').range(from, to));
}

function learningItem(item, unit) {
  if (!unit) return null;
  const content = item.content || {};
  const topic = topicLabel(unit.unit_name);
  const base = {
    itemId: item.id, unitId: unit.id, bookId: unit.book_id,
    sourceTitle: unit.book?.book_name || '', branch: unit.book?.branch || 'unassigned',
    topicId: unit.id, topicLabel: topic, source: item.source,
  };
  if (item.item_type === 'vocabulary') {
    return { ...content, ...base, key: `${unit.book_id}:${unit.id}:${content.term || ''}`, audioPath: content.audioPath || '' };
  }
  if (item.item_type === 'reading') {
    return {
      ...content, ...base, key: item.id,
      wordCount: Number(content.wordCount) || (String(content.content || '').match(/[\p{L}\p{N}]+/gu) || []).length,
      estimatedLevel: estimateReadingLevel(content.content),
    };
  }
  return { ...content, ...base, key: content.itemKey || item.id, setKey: `${unit.id}:${content.setIndex ?? 0}`, _source: item.source };
}

async function listLearningCategory(client, category, { offset = 0, pageSize = 40 } = {}) {
  const itemType = LEARNING_ITEM_TYPES[category];
  if (!itemType) throw new Error('Danh mục học tập không hợp lệ.');
  const units = await visibleLearningUnits(client);
  if (!units.length) return { category, items: [], offset: 0, pageSize, total: 0, hasMore: false };
  const safeOffset = Math.max(0, Math.floor(Number(offset) || 0));
  const safeSize = Math.max(1, Math.min(100, Math.floor(Number(pageSize) || 40)));
  const end = safeOffset + safeSize - 1;
  const result = await client.from('unit_items')
    .select('id,unit_id,item_type,content,source,created_at', { count: 'exact' })
    .in('unit_id', units.map(unit => unit.id)).eq('item_type', itemType)
    .in('source', LEARNING_CATEGORY_SOURCES[category]).order('created_at').order('id').range(safeOffset, end);
  const rows = unwrap({ data: result.data, error: result.error }, 'Không tải được nội dung học tập.') || [];
  const unitById = new Map(units.map(unit => [unit.id, unit]));
  const items = rows.map(row => learningItem(row, unitById.get(row.unit_id))).filter(Boolean);
  const total = Number(result.count) || 0;
  return { category, items, offset: safeOffset, pageSize: safeSize, total, hasMore: safeOffset + rows.length < total };
}

async function getLearningContentCounts(client) {
  const units = await visibleLearningUnits(client);
  if (!units.length) return { vocabulary: 0, readings: 0, listening: 0, practice: 0 };
  const ids = units.map(unit => unit.id);
  const count = async (itemType, sources = LEARNING_ITEM_SOURCES) => {
    const result = await client.from('unit_items').select('id', { count: 'exact', head: true })
      .in('unit_id', ids).eq('item_type', itemType).in('source', sources);
    unwrap({ data: [], error: result.error }, 'Không tải được số lượng học liệu.');
    return Number(result.count) || 0;
  };
  const [vocabulary, readings, practice] = await Promise.all([
    count('vocabulary'), count('reading'), count('exercise', LEARNING_CATEGORY_SOURCES.practice),
  ]);
  return { vocabulary, readings, listening: readings, practice };
}

module.exports = {
  listBooks, listUnits, getBook, getUnit, createBook, upsertBook, createUnits, upsertUnits,
  saveUnitAnalysis, saveExercises, insertUnitItems, listLegacyPracticeItems, listUnitItemIds, deleteUnitItemsByIds, deleteUnitItems, updateUnitItem, setApproval, deleteBook, findBookByName,
  listContentPool, listLearningCategory, getLearningContentCounts, learningItem, LEARNING_ITEM_TYPES, LEARNING_CATEGORY_SOURCES, topicLabel, estimateReadingLevel,
};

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

module.exports = {
  listBooks, listUnits, getBook, getUnit, createBook, upsertBook, createUnits, upsertUnits,
  saveUnitAnalysis, saveExercises, insertUnitItems, listLegacyPracticeItems, listUnitItemIds, deleteUnitItemsByIds, deleteUnitItems, updateUnitItem, setApproval, deleteBook, findBookByName,
};

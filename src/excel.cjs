'use strict';

const ExcelJS = require('exceljs');

function normalizeHeader(value) {
  return String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}

async function readUserWorkbook(file) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.readFile(file);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw Error('File Excel chưa có trang tính.');
  const rows = [];
  sheet.eachRow({ includeEmpty: false }, row => {
    rows[row.number - 1] = row.values.slice(1).map(value => {
      if (value && typeof value === 'object') return String(value.text ?? value.result ?? '');
      return String(value ?? '');
    });
  });
  if (rows.length < 2) throw Error('Excel cần có dòng tiêu đề và ít nhất một tài khoản.');
  const header = rows[0].map(normalizeHeader);
  const find = aliases => header.findIndex(value => aliases.includes(value));
  const columns = {
    username: find(['username', 'user', 'taikhoan', 'tendangnhap']),
    full_name: find(['fullname', 'hovaten', 'hoten', 'name']),
    class_name: find(['classname', 'class', 'lop']),
    password: find(['password', 'matkhau', 'matkhautam', 'pass']),
  };
  if (columns.username < 0) throw Error('Thiếu cột username (hoặc Tài khoản) trong dòng tiêu đề.');
  return rows.slice(1).map((row, index) => ({
    row: index + 2,
    username: String(row[columns.username] || '').trim().toLowerCase(),
    full_name: columns.full_name < 0 ? '' : String(row[columns.full_name] || '').trim(),
    class_name: columns.class_name < 0 ? '' : String(row[columns.class_name] || '').trim(),
    password: columns.password < 0 ? '' : String(row[columns.password] || ''),
  })).filter(item => item.username || item.full_name || item.class_name || item.password);
}

module.exports = { readUserWorkbook };

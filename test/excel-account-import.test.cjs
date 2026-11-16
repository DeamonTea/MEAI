'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const ExcelJS = require('exceljs');
const { readUserWorkbook } = require('../src/excel.cjs');

test('Excel import reads username, name, class and optional password', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'meai-account-import-'));
  const file = path.join(directory, 'accounts.xlsx');
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Accounts');
    sheet.addRow(['username', 'full_name', 'class_name', 'password']);
    sheet.addRow(['Student.One', 'Nguyễn An', 'Lớp 1', 'temporary-password']);
    sheet.addRow(['studenttwo', 'Trần Bình', 'Lớp 2', '']);
    await workbook.xlsx.writeFile(file);

    const rows = await readUserWorkbook(file);
    assert.deepEqual(rows, [
      { row: 2, username: 'student.one', full_name: 'Nguyễn An', class_name: 'Lớp 1', password: 'temporary-password' },
      { row: 3, username: 'studenttwo', full_name: 'Trần Bình', class_name: 'Lớp 2', password: '' },
    ]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('Excel import accepts a username-only header and optional account fields', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'meai-account-import-'));
  const file = path.join(directory, 'accounts.xlsx');
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Accounts');
    sheet.addRow(['Tên đăng nhập']);
    sheet.addRow(['studentthree']);
    await workbook.xlsx.writeFile(file);

    assert.deepEqual(await readUserWorkbook(file), [
      { row: 2, username: 'studentthree', full_name: '', class_name: '', password: '' },
    ]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('Excel import accepts Vietnamese temporary-password headers', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'meai-account-import-'));
  const file = path.join(directory, 'passwords.xlsx');
  try {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Tai khoan');
    sheet.addRow(['Tên đăng nhập', 'Mật khẩu tạm']);
    sheet.addRow(['hocvien1', 'temporary-password']);
    await workbook.xlsx.writeFile(file);

    assert.deepEqual(await readUserWorkbook(file), [
      { row: 2, username: 'hocvien1', full_name: '', class_name: '', password: 'temporary-password' },
    ]);
  } finally {
    await fs.rm(directory, { recursive: true, force: true });
  }
});

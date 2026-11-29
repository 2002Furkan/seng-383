const db = require('../db');

class EntryError extends Error {
  constructor(status, message) {
    super(message);
    this.name = 'EntryError';
    this.status = status;
  }
}

function isValidDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

function toEntry(row) {
  return {
    id: row.id,
    childId: row.child_id,
    specialistId: row.specialist_id,
    specialistName: row.specialist_name,
    entryDate: row.entry_date,
    text: row.text,
    edited: Boolean(row.edited),
  };
}

const selectEntry = db.prepare(
  `SELECT e.*, u.name AS specialist_name
   FROM ENTRY e
   JOIN USER u ON u.id = e.specialist_id
   WHERE e.id = ?`
);

function listEntries(childId) {
  return db.prepare(
    `SELECT e.*, u.name AS specialist_name
     FROM ENTRY e
     JOIN USER u ON u.id = e.specialist_id
     WHERE e.child_id = ?
     ORDER BY e.entry_date DESC, e.id DESC`
  ).all(childId).map(toEntry);
}

function validateEntry(input) {
  const { entryDate, text } = input || {};
  if (!isValidDate(entryDate)) {
    throw new EntryError(400, 'Geçerli bir tarih YYYY-AA-GG biçiminde olmalıdır');
  }
  if (typeof text !== 'string' || !text.trim()) {
    throw new EntryError(400, 'Gözlem notu zorunludur');
  }
  if (text.trim().length > 5000) {
    throw new EntryError(400, 'Gözlem notu en fazla 5000 karakter olabilir');
  }
  return { entryDate, text: text.trim() };
}

function createEntry(childId, specialistId, input) {
  const entry = validateEntry(input);
  const result = db.prepare(
    `INSERT INTO ENTRY (child_id, specialist_id, entry_date, text, edited)
     VALUES (?, ?, ?, ?, 0)`
  ).run(childId, specialistId, entry.entryDate, entry.text);
  return toEntry(selectEntry.get(result.lastInsertRowid));
}

function updateEntry(childId, entryId, input) {
  const entry = validateEntry(input);
  const existing = db.prepare(
    'SELECT id FROM ENTRY WHERE id = ? AND child_id = ?'
  ).get(entryId, childId);
  if (!existing) return null;

  db.prepare(
    'UPDATE ENTRY SET entry_date = ?, text = ?, edited = 1 WHERE id = ? AND child_id = ?'
  ).run(entry.entryDate, entry.text, entryId, childId);

  return toEntry(selectEntry.get(entryId));
}

module.exports = { EntryError, listEntries, createEntry, updateEntry, isValidDate };

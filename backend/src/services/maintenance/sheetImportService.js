import { parseCSV, parseTimestamp } from '../../utils/sheetCsv.js';

export function mapSheetRow(row, clock) {
  const [time, name, address, rawPhone, category, batch, counsellorName = '', message = ''] =
    row.map(cell => cell.trim());
  const phone = rawPhone?.replace(/\D/g, '');
  if (!name || !address || !phone) return null;

  let isBrototypeStudent = category?.toLowerCase();
  let batchNumber = batch || '';
  if (!['yes', 'no'].includes(isBrototypeStudent)) {
    batchNumber ||= message.match(/Batch:\s*([A-Za-z0-9-]+)/i)?.[1] || '';
    isBrototypeStudent = batchNumber ? 'yes' : 'no';
  }
  const createdAt = parseTimestamp(time, clock);
  return {
    name, email: address.toLowerCase(), phone, isBrototypeStudent, batchNumber, counsellorName, message,
    sheetSyncStatus: 'synced', sheetSyncedAt: createdAt, sheetSyncAttempts: 1,
    createdAt, updatedAt: createdAt
  };
}

export async function importFromGoogleSheet(contacts, sheets, clock) {
  const rows = parseCSV(await sheets.fetchCsv()).slice(1);
  let inserted = 0;
  for (const row of rows) {
    const fields = mapSheetRow(row, clock);
    if (!fields || await contacts.findImportedMatch(fields)) continue;
    await contacts.createImported(fields);
    inserted++;
  }
  return { inserted, skipped: rows.length - inserted, total: rows.length };
}

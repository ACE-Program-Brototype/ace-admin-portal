export function parseCSV(text) {
  const rows = [];
  let row = [];
  let inQuotes = false;
  let currentField = '';

  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    const nextChar = text[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i++; // skip escaped quote
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(currentField);
        currentField = '';
      } else if (char === '\r') {
        if (nextChar === '\n') i++;
        row.push(currentField);
        rows.push(row);
        row = [];
        currentField = '';
      } else if (char === '\n') {
        row.push(currentField);
        rows.push(row);
        row = [];
        currentField = '';
      } else {
        currentField += char;
      }
    }
  }

  if (currentField || row.length > 0) {
    row.push(currentField);
    rows.push(row);
  }

  return rows;
}

/**
 * Parses Google Sheet timestamp (DD/MM/YYYY HH:mm:ss) into a JavaScript Date.
 */
export function parseTimestamp(ts, clock = () => new Date()) {
  if (!ts || !ts.trim()) return clock();
  const parts = ts.trim().split(' ');
  const dateParts = parts[0].split('/').map(Number);
  const timeParts = (parts[1] || '00:00:00').split(':').map(Number);
  if (dateParts.length < 3 || isNaN(dateParts[0])) return clock();
  const parsed = new Date(dateParts[2], dateParts[1] - 1, dateParts[0], timeParts[0] || 0, timeParts[1] || 0, timeParts[2] || 0);
  return Number.isNaN(parsed.getTime()) ? clock() : parsed;
}

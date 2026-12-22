import { readFile } from 'node:fs/promises';

export function buildSheetForm(submission) {
  const body = new FormData();
  for (const key of ['name', 'email', 'phone', 'isBrototypeStudent']) body.set(key, submission[key]);
  if (submission.isBrototypeStudent === 'yes') {
    if (submission.batchNumber) body.set('batchNumber', submission.batchNumber);
    if (submission.domain) body.set('domain', submission.domain);
  }
  if (submission.message) body.set('message', submission.message);
  return body;
}

function endpoint(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:') throw new Error('Sheets requires HTTPS');
  return url.href;
}

export function googleSheetsClient(env, request = fetch) {
  return {
    async appendSubmission(submission) {
      // Keep the legacy setting until all deployments have the server-only variable.
      const url = endpoint(env.GOOGLE_SHEET_WEB_APP_URL || env.VITE_CONTACT_FORM_WEB_APP_URL);
      const response = await request(url, {
        method: 'POST', body: buildSheetForm(submission), redirect: 'follow'
      });
      const text = await response.text();
      if (!response.ok) throw new Error('Sheet append failed');
      return text;
    },
    async fetchCsv(read = readFile) {
      try {
        const response = await request(endpoint(env.GOOGLE_SHEET_CSV_URL));
        if (!response.ok) throw new Error('CSV download failed');
        return await response.text();
      } catch {
        return read(new URL('../scripts/sheet_data.csv', import.meta.url), 'utf8');
      }
    }
  };
}

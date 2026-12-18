import { jsonResponse } from '../_lib/auth.js';

export async function onRequestGet({ env, data }) {
  if (data?.auth?.role !== 'teacher') {
    return jsonResponse({ ok: false, error: 'Droits enseignant requis.' }, 403);
  }

  const activeStore = env.TOPMATH_SHEETS_ROSTER === '1' ? 'google_sheets' : 'd1';
  try {
    const destination = await env.TOPMATH_SHEETS?.checkDestination();
    if (destination?.verified === true && destination.sheetCount > 0) {
      return jsonResponse({ ok: true, activeStore, sheetsReachable: true });
    }
  } catch {
    // Keep service and spreadsheet details on the server.
  }

  return jsonResponse({ ok: false, activeStore, sheetsReachable: false }, 503);
}

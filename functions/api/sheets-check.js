import { jsonResponse } from '../_lib/auth.js';

export async function onRequestGet({ request, env, data }) {
  if (data?.auth?.role !== 'teacher') {
    return jsonResponse({ ok: false, error: 'Droits enseignant requis.' }, 403);
  }

  const activeStore = env.TOPMATH_SHEETS_ROSTER === '1' ? 'google_sheets' : 'd1';
  const sheetsWritesEnabled = activeStore === 'google_sheets' && env.TOPMATH_SHEETS_WRITES === '1';
  if (new URL(request.url).searchParams.get('compare') === '1') {
    try {
      const comparison = await env.TOPMATH_SHEETS?.verifyCopyMatchesSource();
      if (comparison?.verified === true) {
        return jsonResponse({ ok: true, activeStore, sheetsWritesEnabled, matchesD1: true });
      }
    } catch (error) {
      if (/^sheets_copy_mismatch_[a-z_]+$/.test(error?.message ?? '')) {
        return jsonResponse({ ok: false, activeStore, sheetsWritesEnabled, matchesD1: false }, 409);
      }
    }
    return jsonResponse({ ok: false, activeStore, sheetsWritesEnabled, matchesD1: null }, 503);
  }

  try {
    const destination = await env.TOPMATH_SHEETS?.checkDestination();
    if (destination?.verified === true && destination.sheetCount > 0) {
      return jsonResponse({ ok: true, activeStore, sheetsWritesEnabled, sheetsReachable: true });
    }
  } catch {
    // Keep service and spreadsheet details on the server.
  }

  return jsonResponse({ ok: false, activeStore, sheetsWritesEnabled, sheetsReachable: false }, 503);
}

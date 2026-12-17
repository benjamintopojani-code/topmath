import {groupTeacherNavigation} from './_lib/teacher-navigation.js';
import {isSheetsPreview,previewTeacherHtml} from './_lib/sheets-preview.js';

export async function onRequest(context) {
  const response = await context.next();
  const type = response.headers.get('content-type') || '';

  if (!type.includes('text/html')) return response;

  const html = await response.text();

  const target =
    'const dates=currentState.dates;\n  let nextIndex=dates.findIndex(x=>!x);';

  const replacement =
    'const dates=currentState.dates;\n  if(!dates.some(Boolean))return null;\n  let nextIndex=dates.findIndex(x=>!x);';

  const patched = html.includes(target)
    ? html.replace(target, replacement)
    : html;

  const headers = new Headers(response.headers);
  headers.set('content-type', 'text/html; charset=utf-8');

  let page = groupTeacherNavigation(patched);
  if (isSheetsPreview(context.env)) {
    try {
      page = previewTeacherHtml(page, Boolean(context.env.TOPMATH_SHEETS_WRITE), Boolean(context.env.TOPMATH_SHEETS_STUDENT_HASH));
    } catch {
      return new Response('Aperçu enseignant indisponible.', { status:503 });
    }
    headers.set('Cache-Control', 'no-store');
    headers.delete('Content-Length');
  }

  return new Response(page, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

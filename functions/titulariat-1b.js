import {readSession} from './_lib/auth.js';

const privateHeaders = {'Cache-Control': 'private, no-store'};

export async function onRequest({request, env, next}) {
  let session;
  try {
    session = await readSession(request, env);
  } catch {
    return new Response('Impossible de vérifier la session enseignant.', {
      status: 503,
      headers: privateHeaders
    });
  }

  if (session?.role !== 'teacher') {
    return new Response(null, {
      status: 303,
      headers: {...privateHeaders, Location: '/enseignant.html'}
    });
  }

  const response = await next();
  const headers = new Headers(response.headers);
  headers.set('Cache-Control', privateHeaders['Cache-Control']);
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}

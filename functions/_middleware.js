import {readSession,jsonResponse} from './_lib/auth.js';
import {isSheetsPreview} from './_lib/sheets-preview.js';

const SHEETS_PREVIEW_ROUTES = new Map([
  ['/api/pedagogy', 'GET'],
  ['/api/sheets-preview/atelier-student', 'POST'],
  ['/api/sheets-preview/evaluations', 'POST'],
  ['/api/student-login', 'POST'],
  ['/api/student-profile', 'GET'],
  ['/api/auth/session', 'GET'],
  ['/api/auth/teacher-login', 'POST'],
  ['/api/auth/logout', 'POST'],
]);
const PUBLIC=new Set(['/api/student-login','/api/auth/teacher-login','/api/auth/session','/api/auth/logout']);const STUDENT_ONLY=new Set(['/api/student-profile']);
function secure(response){const h=new Headers(response.headers);h.set('Cache-Control','no-store, private');h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','same-origin');return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});}
export async function onRequest(context){const {request,env}=context,url=new URL(request.url);if(!url.pathname.startsWith('/api/'))return context.next();const method=request.method.toUpperCase();
  if (isSheetsPreview(env) && SHEETS_PREVIEW_ROUTES.get(url.pathname) !== method) {
    return jsonResponse({ok:false,error:'Fonction indisponible dans cet aperçu.'},404);
  }
  if (isSheetsPreview(env) && ['/api/student-login', '/api/student-profile', '/api/sheets-preview/evaluations'].includes(url.pathname) && !env.TOPMATH_SHEETS_STUDENT_HASH) {
    return jsonResponse({ok:false,error:'Parcours élève de test indisponible.'},404);
  }
  if(!['GET','HEAD','OPTIONS'].includes(method)){const origin=request.headers.get('Origin');if(!origin||origin!==url.origin)return jsonResponse({ok:false,error:'Origine de requête non autorisée.'},403);const ct=request.headers.get('Content-Type')||'';if(method==='POST'&&!ct.toLowerCase().startsWith('application/json'))return jsonResponse({ok:false,error:'Format de requête non accepté.'},415);}if(PUBLIC.has(url.pathname))return secure(await context.next());if(String(env?.TOPMATH_SESSION_SECRET||'').length<32)return jsonResponse({ok:false,error:'Authentification serveur non configurée.'},503);let session;try{session=await readSession(request,env);}catch{return jsonResponse({ok:false,error:'Impossible de vérifier la session.'},503);}if(!session)return jsonResponse({ok:false,error:'Connexion requise.'},401);if(STUDENT_ONLY.has(url.pathname)){if(session.role!=='student')return jsonResponse({ok:false,error:'Accès élève uniquement.'},403);}else if(session.role!=='teacher')return jsonResponse({ok:false,error:'Droits enseignant requis.'},403);context.data=context.data||{};context.data.auth=session;return secure(await context.next());}

import {readSession,jsonResponse} from './_lib/auth.js';
const PUBLIC=new Set(['/api/student-login','/api/auth/teacher-login','/api/auth/session','/api/auth/logout']);const STUDENT_ONLY=new Set(['/api/student-profile']);
const SHEETS_WRITES = new Set([
  '/api/assign-students', '/api/class-manage', '/api/evaluation-edit',
  '/api/import-students', '/api/titulariat', '/api/year-manage',
  '/api/student-access-codes', '/api/student-birth', '/api/student-manage', '/api/student-save',
]);

function secure(response){const h=new Headers(response.headers);h.set('Cache-Control','no-store, private');h.set('X-Content-Type-Options','nosniff');h.set('Referrer-Policy','same-origin');return new Response(response.body,{status:response.status,statusText:response.statusText,headers:h});}
export async function onRequest(context){const {request,env}=context,url=new URL(request.url);if(!url.pathname.startsWith('/api/'))return context.next();const method=request.method.toUpperCase();if(!['GET','HEAD','OPTIONS'].includes(method)){const origin=request.headers.get('Origin');if(!origin||origin!==url.origin)return jsonResponse({ok:false,error:'Origine de requête non autorisée.'},403);const ct=request.headers.get('Content-Type')||'';if(method==='POST'&&!ct.toLowerCase().startsWith('application/json'))return jsonResponse({ok:false,error:'Format de requête non accepté.'},415);}if(PUBLIC.has(url.pathname))return secure(await context.next());if(String(env?.TOPMATH_SESSION_SECRET||'').length<32)return jsonResponse({ok:false,error:'Authentification serveur non configurée.'},503);let session;try{session=await readSession(request,env);}catch{return jsonResponse({ok:false,error:'Impossible de vérifier la session.'},503);}if(!session)return jsonResponse({ok:false,error:'Connexion requise.'},401);if(STUDENT_ONLY.has(url.pathname)){if(session.role!=='student')return jsonResponse({ok:false,error:'Accès élève uniquement.'},403);}else if(session.role!=='teacher')return jsonResponse({ok:false,error:'Droits enseignant requis.'},403);if (env.TOPMATH_SHEETS_ROSTER === '1' && !['GET','HEAD','OPTIONS'].includes(method) && !SHEETS_WRITES.has(url.pathname)) {
  return secure(jsonResponse({ok:false,error:'Cette opération est indisponible avec Google Sheets.'},503));
}
if (env.TOPMATH_SHEETS_ROSTER === '1' && env.TOPMATH_SHEETS_WRITES !== '1' && !['GET','HEAD','OPTIONS'].includes(method)) {
  return secure(jsonResponse({ok:false,error:'Enregistrement temporairement suspendu pour la migration. Réessaie dans quelques instants.'},503));
}
context.data=context.data||{};context.data.auth=session;return secure(await context.next());}

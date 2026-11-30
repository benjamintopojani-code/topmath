// Boolean-only health checks. Never return credentials, hashes, secrets, or DB identifiers.
// Authorization remains enforced by signed teacher sessions on write endpoints.
export async function onRequestGet({env}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const sessionConfigured=String(env?.TOPMATH_SESSION_SECRET||'').length>=32;
 const passwordConfigured=/^pbkdf2-sha256\$(?:100000|310000)\$[A-Za-z0-9_-]+\$[A-Za-z0-9_-]+$/.test(String(env?.TOPMATH_TEACHER_PASSWORD_HASH||''));
 const writesEnabled=env?.TOPMATH_DEMO_WRITES_ENABLED==='true';
 return Response.json({ok:true,
   session_configured:sessionConfigured,
   password_hash_configured:passwordConfigured,
   evaluation_writes_enabled:writesEnabled,
   login_ready:sessionConfigured&&passwordConfigured,
   note:'État des options uniquement. Aucun secret ni donnée d’élève transmis.'
 },{headers});
}

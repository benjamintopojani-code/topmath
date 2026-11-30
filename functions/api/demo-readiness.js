// Read-only diagnostics for the isolated Cloudflare Pages Preview environment.
// Do not expose student data and do not write to D1.
const REQUIRED = [
  'school_years','classes','students','enrollments',
  'competencies','official_evaluations','class_schedule','calendar_exceptions'
];
export async function onRequestGet({env,request}){
  const headers={
    'Cache-Control':'no-store, private',
    'X-Content-Type-Options':'nosniff'
  };
  if(!env?.DB){
    return Response.json({ok:false,ready:false,reason:'Binding DB absent',required_tables:REQUIRED.length},{status:503,headers});
  }
  try{
    const rows=await env.DB.prepare(
      "SELECT name FROM sqlite_master WHERE type='table' AND name IN ("+
      REQUIRED.map(()=>'?').join(',')+")"
    ).bind(...REQUIRED).all();
    const found=new Set((rows.results||[]).map(r=>String(r.name)));
    const missing=REQUIRED.filter(name=>!found.has(name));
    return Response.json({
      ok:true,
      ready:missing.length===0,
      database_binding:'DB',
      required_tables:REQUIRED.length,
      present_tables:REQUIRED.length-missing.length,
      missing_tables:missing,
      note:'Diagnostic en lecture seule. Aucune identité ni information d’élève consultée.'
    },{headers});
  }catch(error){
    return Response.json({ok:false,ready:false,reason:'Impossible de lire le schéma D1'},{status:503,headers});
  }
}

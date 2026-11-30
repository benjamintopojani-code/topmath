import {readSession,jsonResponse} from '../_lib/auth.js';

// Only four synthetic identities; sensitive fields are never returned for
// arbitrary student IDs. No database modification.
const STUDENT_CLASSES={
 'demo-eleve-a':'demo-classe-a',
 'demo-eleve-b':'demo-classe-a',
 'demo-eleve-c':'demo-classe-b',
 'demo-eleve-d':'demo-classe-eco'
};
export async function onRequestGet({env,request}){
 const studentId=new URL(request.url).searchParams.get('student_id')||'';
 if(/^demo-extra-[a-f0-9-]{36}$/.test(studentId)){
  if(!env?.DB)return jsonResponse({ok:false,error:'Base D1 indisponible'},503);
  let session;
  try{session=await readSession(request,env);}catch{return jsonResponse({ok:false,error:'Session non vérifiable'},503);}
  if(session?.role!=='teacher')return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
  try{
   const row=await env.DB.prepare(
    "SELECT x.id,x.first_name,x.last_name,x.phase,c.name AS class_name,c.track FROM demo_extra_students x JOIN classes c ON c.id=x.class_id AND c.school_year_id='demo-year-2026-2027' WHERE x.id=? AND x.archived_at IS NULL LIMIT 1"
   ).bind(studentId).first();
   if(!row)return jsonResponse({ok:false,error:'Élève fictif introuvable'},404);
   return jsonResponse({ok:true,fictional_only:true,
    student:{id:row.id,first:row.first_name,name:row.last_name,birth:'',phase:row.phase,
     track:row.track,sector:'',group:row.class_name,job:''},school_year:'2026-2027'});
  }catch{return jsonResponse({ok:false,error:'Identité PDF indisponible'},503);}
 }
 if(!Object.prototype.hasOwnProperty.call(STUDENT_CLASSES,studentId))
  return jsonResponse({ok:false,error:'Élève fictif inconnu'},404);
 if(!env?.DB)return jsonResponse({ok:false,error:'Base D1 indisponible'},503);
 let session;
 try{session=await readSession(request,env);}
 catch{return jsonResponse({ok:false,error:'Session non vérifiable'},503);}
 if(session?.role!=='teacher')return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 try{
  const row=await env.DB.prepare(`
   SELECT s.id,s.first_name,s.last_name,
      c.name AS class_name,c.track,e.phase
   FROM students s JOIN enrollments e ON e.student_id=s.id
   JOIN classes c ON c.id=e.class_id
   WHERE s.id=? AND e.class_id=? AND e.school_year_id='demo-year-2026-2027'
    AND c.school_year_id='demo-year-2026-2027'
   LIMIT 1
  `).bind(studentId,STUDENT_CLASSES[studentId]).first();
  if(!row)return jsonResponse({ok:false,error:'Identité fictive non trouvée'},404);
  // The fictitious D1 schema has no birth date, professional sector or job.
  // Never invent personal values to fill the official template.
  return jsonResponse({ok:true,fictional_only:true,
   student:{id:row.id,first:row.first_name,name:row.last_name,birth:'',
    phase:row.phase,track:row.track,sector:'',
    group:row.class_name,job:''},
   school_year:'2026-2027'});
 }catch{return jsonResponse({ok:false,error:'Lecture de la fiche officielle indisponible'},503);}
}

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
 if(!Object.prototype.hasOwnProperty.call(STUDENT_CLASSES,studentId))
  return jsonResponse({ok:false,error:'Élève fictif inconnu'},404);
 if(!env?.DB)return jsonResponse({ok:false,error:'Base D1 indisponible'},503);
 let session;
 try{session=await readSession(request,env);}
 catch{return jsonResponse({ok:false,error:'Session non vérifiable'},503);}
 if(session?.role!=='teacher')return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 try{
  const row=await env.DB.prepare(`
   SELECT s.id,s.first_name,s.last_name,s.birth_date,
      c.name AS class_name,c.track,e.phase,e.sector,e.professional_group,e.job,
      y.label AS school_year
   FROM students s JOIN enrollments e ON e.student_id=s.id
   JOIN classes c ON c.id=e.class_id
   JOIN school_years y ON y.id=e.school_year_id
   WHERE s.id=? AND e.class_id=? AND e.school_year_id='demo-year-2026-2027'
    AND c.school_year_id='demo-year-2026-2027'
   LIMIT 1
  `).bind(studentId,STUDENT_CLASSES[studentId]).first();
  if(!row)return jsonResponse({ok:false,error:'Identité fictive non trouvée'},404);
  const date=String(row.birth_date||'');
  const birth=/^\d{4}-\d{2}-\d{2}$/.test(date)?date.slice(8,10)+'/'+date.slice(5,7)+'/'+date.slice(0,4):'';
  return jsonResponse({ok:true,fictional_only:true,
   student:{id:row.id,first:row.first_name,name:row.last_name,birth,
    phase:row.phase,track:row.track,sector:row.sector||'',
    group:row.professional_group||'',job:row.job||''},
   school_year:row.school_year});
 }catch{return jsonResponse({ok:false,error:'Lecture de la fiche officielle indisponible'},503);}
}

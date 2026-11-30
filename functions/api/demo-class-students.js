import {readSession} from '../_lib/auth.js';
// Read-only demonstration roster. Explicitly limited to fixed synthetic IDs.
// Never generalize this endpoint to live students without authenticated authorization.
const DEMO={
 'demo-classe-a':['demo-eleve-a','demo-eleve-b'],
 'demo-classe-b':['demo-eleve-c'],
 'demo-classe-eco':['demo-eleve-d']
};
export async function onRequestGet({env,request}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const id=new URL(request.url).searchParams.get('class_id')||'';
 if(!Object.hasOwn(DEMO,id))
  return Response.json({ok:false,error:'Classe fictive inconnue'},{status:404,headers});
 if(!env?.DB)return Response.json({ok:false,error:'Base D1 indisponible'},{status:503,headers});
 try{
  const c=await env.DB.prepare("SELECT id,name,track,phase FROM classes WHERE id=? AND school_year_id='demo-year-2026-2027'").bind(id).first();
  if(!c) return Response.json({ok:false,error:'Classe de démonstration introuvable'},{status:404,headers});
  const rows=await env.DB.prepare(`
   SELECT s.id,s.first_name,s.last_name
   FROM enrollments e JOIN students s ON s.id=e.student_id
   WHERE e.class_id=? AND e.school_year_id='demo-year-2026-2027'
    AND s.id IN (?,?,?,?)
   ORDER BY s.last_name COLLATE NOCASE,s.first_name COLLATE NOCASE
  `).bind(id,...[...DEMO[id],...Array(4-DEMO[id].length).fill('__not-a-demo-student__')]).all();
  // Optional archive metadata: when not initialized, keep the roster unchanged.
  // Never hide students on an unknown database error.
  let archiveIds=new Set();
  try{
   const archiveResult=await env.DB.prepare(
    "SELECT student_id FROM demo_student_archives WHERE student_id IN ('demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d')"
   ).all();
   archiveIds=new Set((archiveResult.results||[]).map(r=>r.student_id));
  }catch{ /* Before the demo-only migration, no student is archived. */ }
  const allow=new Set(DEMO[id]);
  const students=(rows.results||[]).filter(s=>allow.has(s.id)&&!archiveIds.has(s.id)).map(s=>({
   id:s.id,first_name:s.first_name,last_name:s.last_name
  }));
  // Additional user-entered demo names are visible only to a signed-in teacher.
  try{
   const teacher=(await readSession(request,env))?.role==='teacher';
   if(teacher){
    const extra=await env.DB.prepare(
     "SELECT id,first_name,last_name FROM demo_extra_students WHERE class_id=? AND archived_at IS NULL ORDER BY last_name COLLATE NOCASE,first_name COLLATE NOCASE"
    ).bind(id).all();
    for(const pupil of extra.results||[]){
     if(/^demo-extra-[a-f0-9-]{36}$/.test(pupil.id))
      students.push({id:pupil.id,first_name:pupil.first_name,last_name:pupil.last_name});
    }
    students.sort((a,b)=>a.last_name.localeCompare(b.last_name,'fr')||a.first_name.localeCompare(b.first_name,'fr'));
   }
  }catch{ /* Added student storage is optional; the original four remain accessible. */ }
  return Response.json({ok:true,fictional_only:true,
   class_info:{id:c.id,name:c.name,track:c.track,phase:c.phase},students
  },{headers});
 }catch{
  return Response.json({ok:false,error:'Données de démonstration indisponibles'},{status:503,headers});
 }
}

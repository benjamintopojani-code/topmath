// DEMO ONLY: educational consultation of four explicitly fictional students.
// No write, no credentials, no birth dates and no live roster IDs.
const DEMO_STUDENTS={
 'demo-eleve-a':'demo-classe-a',
 'demo-eleve-b':'demo-classe-a',
 'demo-eleve-c':'demo-classe-b',
 'demo-eleve-d':'demo-classe-eco'
};
export async function onRequestGet({env,request}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const studentId=new URL(request.url).searchParams.get('student_id')||'';
 if(!Object.prototype.hasOwnProperty.call(DEMO_STUDENTS,studentId))
  return Response.json({ok:false,error:'Élève de démonstration inconnu'},{status:404,headers});
 if(!env?.DB)return Response.json({ok:false,error:'Base D1 indisponible'},{status:503,headers});
 try{
  const student=await env.DB.prepare(`
   SELECT s.id,s.first_name,s.last_name,c.id AS class_id,c.name AS class_name,
          c.track,e.phase
   FROM students s JOIN enrollments e ON e.student_id=s.id
   JOIN classes c ON c.id=e.class_id
   WHERE s.id=? AND e.school_year_id='demo-year-2026-2027'
     AND c.id=? AND c.school_year_id='demo-year-2026-2027'
   LIMIT 1
  `).bind(studentId,DEMO_STUDENTS[studentId]).first();
  if(!student)return Response.json({ok:false,error:'Inscription fictive introuvable'},{status:404,headers});
  const phase=Number(String(student.phase||'').match(/\d+/)?.[0]||0);
  const competencyResult=await env.DB.prepare(`
   SELECT id,code,label FROM competencies
   WHERE track=? AND phase=? ORDER BY code
  `).bind(student.track,phase).all();
  const evalResult=await env.DB.prepare(`
   SELECT competency_id,evaluation_no,evaluation_date,is_cancelled
   FROM official_evaluations
   WHERE student_id=? AND school_year_id='demo-year-2026-2027'
  `).bind(studentId).all();
  const datesByCompetency=new Map();
  for(const entry of evalResult.results||[]){
   if(!datesByCompetency.has(entry.competency_id))datesByCompetency.set(entry.competency_id,['','','']);
   const no=Number(entry.evaluation_no);
   if(no>=1&&no<=3&&!Number(entry.is_cancelled))
    datesByCompetency.get(entry.competency_id)[no-1]=String(entry.evaluation_date||'');
  }
  const competencies=(competencyResult.results||[]).map(c=>{
   const dates=datesByCompetency.get(c.id)||['','',''];
   const count=dates.filter(Boolean).length;
   return {
    code:String(c.code),label:String(c.label),dates,
    completed_evaluations:count,status:count===3?'Validé':'En cours'
   };
  });
  return Response.json({
   ok:true,fictional_only:true,read_only:true,
   student:{id:student.id,first_name:student.first_name,last_name:student.last_name,
    class_id:student.class_id,class_name:student.class_name,phase:student.phase,track:student.track},
   competencies,
   reference_ready:competencies.length>0
  },{headers});
 }catch{
  return Response.json({ok:false,error:'Lecture pédagogique indisponible'},{status:503,headers});
 }
}

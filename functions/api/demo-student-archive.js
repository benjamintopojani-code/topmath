import {readSession,jsonResponse} from '../_lib/auth.js';

// Only four pre-established fictional identities can be archived.
// Archiving never deletes the student, the enrollment or an evaluation.
const STUDENTS=new Map([
 ['demo-eleve-a','demo-classe-a'],
 ['demo-eleve-b','demo-classe-a'],
 ['demo-eleve-c','demo-classe-b'],
 ['demo-eleve-d','demo-classe-eco']
]);
const CLASSES=new Set(['demo-classe-a','demo-classe-b','demo-classe-eco']);
const YEAR='demo-year-2026-2027';
const deny=()=>jsonResponse({ok:false,error:'Opération interdite hors de la démonstration fictive'},403);
async function safeRoster(db){
 const [classes,students,years,enrollments]=await Promise.all([
  db.prepare('SELECT id FROM classes').all(),
  db.prepare('SELECT id FROM students').all(),
  db.prepare('SELECT id FROM school_years').all(),
  db.prepare("SELECT student_id,class_id FROM enrollments WHERE school_year_id='demo-year-2026-2027'").all()
 ]);
 return years.results?.length===1&&years.results[0].id===YEAR&&
  classes.results?.length===3&&classes.results.every(row=>CLASSES.has(row.id))&&
  students.results?.length===4&&students.results.every(row=>STUDENTS.has(row.id))&&
  enrollments.results?.length===4&&enrollments.results.every(row=>STUDENTS.get(row.student_id)===row.class_id);
}
async function teacher(request,env){
 try{return (await readSession(request,env))?.role==='teacher';}catch{return false;}
}
const missing=()=>jsonResponse({ok:false,error:'La table d’archivage Preview n’est pas encore initialisée. Migration requise dans topmath-demo.'},503);
export async function onRequestGet({env,request}){
 if(!env?.DB)return missing();
 if(!await teacher(request,env))return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 try{
  if(!await safeRoster(env.DB))return deny();
  const result=await env.DB.prepare(
   "SELECT a.student_id AS id,s.first_name,s.last_name,c.id AS class_id,c.name AS class_name,a.archived_at FROM demo_student_archives a JOIN students s ON s.id=a.student_id JOIN enrollments e ON e.student_id=s.id AND e.school_year_id='demo-year-2026-2027' JOIN classes c ON c.id=e.class_id WHERE a.student_id IN ('demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d') ORDER BY s.last_name,s.first_name"
  ).all();
  return jsonResponse({ok:true,fictional_only:true,archives:result.results||[]});
 }catch{return missing();}
}
export async function onRequestPost({env,request}){
 if(env?.TOPMATH_DEMO_WRITES_ENABLED!=='true')return deny();
 if(!env?.DB)return missing();
 if(request.headers.get('Origin')!==new URL(request.url).origin)return deny();
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))
  return jsonResponse({ok:false,error:'Format non autorisé'},415);
 if(!await teacher(request,env))return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 let body;try{body=await request.json();}catch{return jsonResponse({ok:false,error:'JSON invalide'},400);}
 const id=body?.student_id,action=body?.action;
 if(!STUDENTS.has(id)||!['archive','restore'].includes(action))
  return jsonResponse({ok:false,error:'Élève ou opération fictive invalide'},400);
 try{
  if(!await safeRoster(env.DB))return deny();
  if(action==='archive'){
   await env.DB.prepare("INSERT OR IGNORE INTO demo_student_archives(student_id) VALUES (?)").bind(id).run();
  }else{
   await env.DB.prepare("DELETE FROM demo_student_archives WHERE student_id=?").bind(id).run();
  }
  const found=await env.DB.prepare('SELECT student_id FROM demo_student_archives WHERE student_id=?').bind(id).first();
  if(Boolean(found)!==(action==='archive'))
   return jsonResponse({ok:false,error:'Confirmation D1 impossible'},503);
  return jsonResponse({ok:true,fictional_only:true,student_id:id,archived:action==='archive',verified:true});
 }catch{return missing();}
}

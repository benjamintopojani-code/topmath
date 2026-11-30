import {readSession,jsonResponse} from '../_lib/auth.js';
const YEAR='demo-year-2026-2027';
const CLASS_IDS=new Set(['demo-classe-a','demo-classe-b','demo-classe-eco']);
const ORIGINAL=new Map([['demo-eleve-a','demo-classe-a'],['demo-eleve-b','demo-classe-a'],['demo-eleve-c','demo-classe-b'],['demo-eleve-d','demo-classe-eco']]);
const deny=()=>jsonResponse({ok:false,error:'Opération interdite hors de la base fictive'},403);
const validName=s=>typeof s==='string'&&s.trim().length>=2&&s.trim().length<=60&&!/[<>\x00-\x1f\x7f]/.test(s);
const validId=s=>typeof s==='string'&&/^demo-extra-[a-f0-9-]{36}$/.test(s);
async function verified(db){
 const [classes,students,years,enrollments]=await Promise.all([
  db.prepare('SELECT id FROM classes').all(),
  db.prepare('SELECT id FROM students').all(),
  db.prepare('SELECT id FROM school_years').all(),
  db.prepare("SELECT student_id,class_id FROM enrollments WHERE school_year_id='demo-year-2026-2027'").all()
 ]);
 if(years.results?.length!==1||years.results[0].id!==YEAR||
  classes.results?.length!==3||classes.results.some(c=>!CLASS_IDS.has(c.id))||
  students.results?.length!==4||students.results.some(s=>!ORIGINAL.has(s.id))||
  enrollments.results?.length!==4||enrollments.results.some(e=>ORIGINAL.get(e.student_id)!==e.class_id))return false;
 const extras=await db.prepare("SELECT id,class_id,phase FROM demo_extra_students").all();
 return (extras.results||[]).length<=30&&(extras.results||[]).every(x=>validId(x.id)&&CLASS_IDS.has(x.class_id)&&['Phase 1','Phase 2','Phase 3'].includes(x.phase));
}
async function teacher(request,env){
 try{return (await readSession(request,env))?.role==='teacher';}catch{return false;}
}
const migration=()=>jsonResponse({ok:false,error:'La table demo_extra_students doit être initialisée dans topmath-demo (Preview).'},503);
export async function onRequestGet({env,request}){
 if(!env?.DB)return migration();
 if(!await teacher(request,env))return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 try{
  if(!await verified(env.DB))return deny();
  const result=await env.DB.prepare("SELECT id,class_id,first_name,last_name,phase,created_at,archived_at FROM demo_extra_students ORDER BY last_name COLLATE NOCASE,first_name COLLATE NOCASE").all();
  return jsonResponse({ok:true,fictional_only:true,students:result.results||[]});
 }catch{return migration();}
}
export async function onRequestPost({env,request}){
 if(env?.TOPMATH_DEMO_WRITES_ENABLED!=='true')return deny();
 if(!env?.DB)return migration();
 if(request.headers.get('Origin')!==new URL(request.url).origin)return deny();
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))
  return jsonResponse({ok:false,error:'Format non autorisé'},415);
 if(!await teacher(request,env))return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 let body;try{body=await request.json();}catch{return jsonResponse({ok:false,error:'JSON incorrect'},400);}
 try{
  if(!await verified(env.DB))return deny();
  if(body?.action==='create'){
   const {class_id,first_name,last_name}=body;
   if(!CLASS_IDS.has(class_id)||!validName(first_name)||!validName(last_name))return jsonResponse({ok:false,error:'Données fictives invalides'},400);
   const count=await env.DB.prepare('SELECT COUNT(*) AS n FROM demo_extra_students').first();
   if(Number(count?.n)>=30)return jsonResponse({ok:false,error:'Limite de 30 nouveaux élèves fictifs atteinte'},409);
   const cls=await env.DB.prepare("SELECT id,phase FROM classes WHERE id=? AND school_year_id='demo-year-2026-2027'").bind(class_id).first();
   if(!cls)return deny();
   const phase=String(cls.phase||'').match(/[123]/)?.[0];
   if(!phase)return jsonResponse({ok:false,error:'Phase inconnue'},400);
   const id='demo-extra-'+crypto.randomUUID();
   await env.DB.prepare('INSERT INTO demo_extra_students(id,class_id,first_name,last_name,phase) VALUES (?,?,?,?,?)')
    .bind(id,class_id,first_name.trim(),last_name.trim(),'Phase '+phase).run();
   const check=await env.DB.prepare('SELECT id,first_name,last_name,class_id,phase FROM demo_extra_students WHERE id=?').bind(id).first();
   if(!check||check.first_name!==first_name.trim()||check.last_name!==last_name.trim()||check.class_id!==class_id)
    return jsonResponse({ok:false,error:'Vérification après ajout impossible'},503);
   return jsonResponse({ok:true,fictional_only:true,verified:true,student:check});
  }
  if(body?.action==='archive'||body?.action==='restore'){
   if(!validId(body.student_id))return jsonResponse({ok:false,error:'Identifiant fictif incorrect'},400);
   const existing=await env.DB.prepare('SELECT id FROM demo_extra_students WHERE id=?').bind(body.student_id).first();
   if(!existing)return jsonResponse({ok:false,error:'Élève fictif introuvable'},404);
   const archived=body.action==='archive';
   await env.DB.prepare('UPDATE demo_extra_students SET archived_at=? WHERE id=?')
    .bind(archived?new Date().toISOString():null,body.student_id).run();
   const check=await env.DB.prepare('SELECT archived_at FROM demo_extra_students WHERE id=?').bind(body.student_id).first();
   if(Boolean(check?.archived_at)!==archived)return jsonResponse({ok:false,error:'Modification non confirmée'},503);
   return jsonResponse({ok:true,fictional_only:true,verified:true,student_id:body.student_id,archived});
  }
  return jsonResponse({ok:false,error:'Opération inconnue'},400);
 }catch{return migration();}
}

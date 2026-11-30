import {readSession,jsonResponse} from '../_lib/auth.js';

// Only renames already-established fictional classes and students.
// No IDs, codes, enrollments, evaluations or production records are changed.
const CLASSES=new Set(['demo-classe-a','demo-classe-b','demo-classe-eco']);
const STUDENTS=new Map([
 ['demo-eleve-a','demo-classe-a'],
 ['demo-eleve-b','demo-classe-a'],
 ['demo-eleve-c','demo-classe-b'],
 ['demo-eleve-d','demo-classe-eco']
]);
const forbidden=()=>jsonResponse({ok:false,error:'Modification interdite hors de la base fictive Top’Math.'},403);
function validName(value){
 if(typeof value!=='string')return false;
 const s=value.trim();
 return s.length>=2&&s.length<=60&&!/[<>\\x00-\\x1f\\x7f]/.test(s);
}
async function onlySyntheticRoster(DB){
 const [classes,students,years,enrollments]=await Promise.all([
  DB.prepare('SELECT id FROM classes').all(),
  DB.prepare('SELECT id FROM students').all(),
  DB.prepare('SELECT id FROM school_years').all(),
  DB.prepare("SELECT student_id,class_id FROM enrollments WHERE school_year_id='demo-year-2026-2027'").all()
 ]);
 if(years.results?.length!==1||years.results[0].id!=='demo-year-2026-2027')return false;
 if(classes.results?.length!==3||classes.results.some(c=>!CLASSES.has(c.id)))return false;
 if(students.results?.length!==4||students.results.some(s=>!STUDENTS.has(s.id)))return false;
 if(enrollments.results?.length!==4||
    enrollments.results.some(e=>STUDENTS.get(e.student_id)!==e.class_id))return false;
 return true;
}
export async function onRequestPost({request,env}){
 if(env?.TOPMATH_DEMO_WRITES_ENABLED!=='true')return forbidden();
 if(!env?.DB)return jsonResponse({ok:false,error:'Base D1 indisponible'},503);
 const url=new URL(request.url);
 if(request.headers.get('Origin')!==url.origin)return forbidden();
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))
  return jsonResponse({ok:false,error:'Format de requête non autorisé'},415);
 let session;
 try{session=await readSession(request,env);}
 catch{return jsonResponse({ok:false,error:'Impossible de vérifier la session'},503);}
 if(session?.role!=='teacher')return jsonResponse({ok:false,error:'Connexion enseignant nécessaire'},401);
 let body;
 try{body=await request.json();}catch{return jsonResponse({ok:false,error:'Données JSON invalides'},400);}
 if(!body||typeof body!=='object')return jsonResponse({ok:false,error:'Requête invalide'},400);
 const kind=body.kind,id=body.id;
 if(kind==='class'){
  if(!CLASSES.has(id)||!validName(body.name))
   return jsonResponse({ok:false,error:'Nom ou classe fictive invalide'},400);
 }else if(kind==='student'){
  if(!STUDENTS.has(id)||!validName(body.first_name)||!validName(body.last_name))
   return jsonResponse({ok:false,error:'Nom ou élève fictif invalide'},400);
 }else return jsonResponse({ok:false,error:'Opération interdite'},400);
 try{
  if(!await onlySyntheticRoster(env.DB))return forbidden();
  const statement=kind==='class'
   ?env.DB.prepare("UPDATE classes SET name=? WHERE id=? AND school_year_id='demo-year-2026-2027'")
       .bind(body.name.trim(),id)
   :env.DB.prepare("UPDATE students SET first_name=?,last_name=? WHERE id=?")
       .bind(body.first_name.trim(),body.last_name.trim(),id);
  await statement.run();
  const check=kind==='class'
   ?await env.DB.prepare("SELECT name FROM classes WHERE id=? AND school_year_id='demo-year-2026-2027'").bind(id).first()
   :await env.DB.prepare('SELECT first_name,last_name FROM students WHERE id=?').bind(id).first();
  const expected=kind==='class'
   ?check?.name===body.name.trim()
   :check?.first_name===body.first_name.trim()&&check?.last_name===body.last_name.trim();
  if(!expected)return jsonResponse({ok:false,error:'Vérification après écriture non concluante'},503);
  return jsonResponse({ok:true,fictional_only:true,kind,id,verified:true});
 }catch{return jsonResponse({ok:false,error:'Écriture D1 indisponible'},503);}
}

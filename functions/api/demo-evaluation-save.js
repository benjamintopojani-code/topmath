import {readSession,jsonResponse} from '../_lib/auth.js';

// Deliberately disabled until the owner configures preview-only credentials
// and separately enables TOPMATH_DEMO_WRITES_ENABLED=true in Preview.
// A production binding cannot pass the fictional-roster sentinel check.
const ALLOWED=new Map([
 ['demo-eleve-a','demo-classe-a'],
 ['demo-eleve-b','demo-classe-a'],
 ['demo-eleve-c','demo-classe-b'],
 ['demo-eleve-d','demo-classe-eco']
]);
const isoDate=value=>{
 if(value==='')return true;
 if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const d=new Date(value+'T00:00:00Z');
 return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===value;
};
const forbidden=()=>jsonResponse({ok:false,error:'Écriture désactivée : environnement de démonstration non autorisé.'},403);

export async function onRequestPost({request,env}){
 if(env?.TOPMATH_DEMO_WRITES_ENABLED!=='true')return forbidden();
 if(!env?.DB)return jsonResponse({ok:false,error:'Base D1 absente'},503);
 const url=new URL(request.url);
 if(request.headers.get('Origin')!==url.origin)return jsonResponse({ok:false,error:'Origine non autorisée'},403);
 if(!(request.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))
  return jsonResponse({ok:false,error:'Format non autorisé'},415);
 let session;
 try{session=await readSession(request,env);}catch{return jsonResponse({ok:false,error:'Session non vérifiable'},503);}
 if(session?.role!=='teacher')return jsonResponse({ok:false,error:'Connexion enseignant requise'},401);
 let body;
 try{body=await request.json();}catch{return jsonResponse({ok:false,error:'JSON incorrect'},400);}
 const studentId=String(body?.student_id||'');
 const competencyCode=String(body?.competency_code||'').toUpperCase();
 const dates=body?.dates;
 if(/^demo-extra-[a-f0-9-]{36}$/.test(studentId)){
  if(!/^([A-Z][0-9]{3})$/.test(competencyCode)||!Array.isArray(dates)||dates.length!==3||
     dates.some(x=>typeof x!=='string'||!isoDate(x)))
   return jsonResponse({ok:false,error:'Évaluations fictives invalides'},400);
  try{
   // The original four pupils and three classes must still be the entire core D1 roster.
   const [classes,students,years,enrollments]=await Promise.all([
    env.DB.prepare('SELECT id FROM classes').all(),
    env.DB.prepare('SELECT id FROM students').all(),
    env.DB.prepare('SELECT id FROM school_years').all(),
    env.DB.prepare("SELECT student_id,class_id FROM enrollments WHERE school_year_id='demo-year-2026-2027'").all()
   ]);
   const expectedClasses=new Set(['demo-classe-a','demo-classe-b','demo-classe-eco']);
   if(classes.results?.length!==3||classes.results.some(c=>!expectedClasses.has(c.id))||
      students.results?.length!==4||students.results.some(p=>!ALLOWED.has(p.id))||
      years.results?.length!==1||years.results[0].id!=='demo-year-2026-2027'||
      enrollments.results?.length!==4||enrollments.results.some(e=>ALLOWED.get(e.student_id)!==e.class_id))
    return forbidden();
   const pupil=await env.DB.prepare(
    "SELECT x.id,x.phase,c.track FROM demo_extra_students x JOIN classes c ON c.id=x.class_id AND c.school_year_id='demo-year-2026-2027' WHERE x.id=? AND x.archived_at IS NULL LIMIT 1"
   ).bind(studentId).first();
   if(!pupil)return jsonResponse({ok:false,error:'Nouvel élève fictif introuvable'},404);
   const phase=Number(String(pupil.phase||'').match(/[123]/)?.[0]||0);
   const competency=await env.DB.prepare(
    'SELECT id FROM competencies WHERE code=? AND track=? AND phase=? LIMIT 1'
   ).bind(competencyCode,pupil.track,phase).first();
   if(!competency)return jsonResponse({ok:false,error:'Compétence non reconnue'},404);
   const statements=[];
   for(let i=0;i<3;i++){
    const date=dates[i],no=i+1;
    if(date)statements.push(env.DB.prepare(
     'INSERT INTO demo_extra_evaluations(student_id,competency_id,evaluation_no,evaluation_date) VALUES (?,?,?,?) ON CONFLICT(student_id,competency_id,evaluation_no) DO UPDATE SET evaluation_date=excluded.evaluation_date'
    ).bind(studentId,competency.id,no,date));
    else statements.push(env.DB.prepare(
     'DELETE FROM demo_extra_evaluations WHERE student_id=? AND competency_id=? AND evaluation_no=?'
    ).bind(studentId,competency.id,no));
   }
   await env.DB.batch(statements);
   const check=await env.DB.prepare(
    'SELECT evaluation_no,evaluation_date FROM demo_extra_evaluations WHERE student_id=? AND competency_id=?'
   ).bind(studentId,competency.id).all();
   const saved=['','',''];for(const e of check.results||[])if(e.evaluation_no>=1&&e.evaluation_no<=3)saved[e.evaluation_no-1]=e.evaluation_date;
   if(saved.some((d,i)=>d!==dates[i]))return jsonResponse({ok:false,error:'Confirmation D1 impossible'},503);
   return jsonResponse({ok:true,student_id:studentId,competency_code:competencyCode,dates,
    completed_evaluations:dates.filter(Boolean).length,status:dates.every(Boolean)?'Validé':'En cours'});
  }catch{return jsonResponse({ok:false,error:'Enregistrement D1 du nouvel élève indisponible'},503);}
 }
 if(!ALLOWED.has(studentId)||!/^([A-Z][0-9]{3})$/.test(competencyCode)||!Array.isArray(dates)||dates.length!==3
  ||dates.some(x=>typeof x!=='string'||!isoDate(x)))
  return jsonResponse({ok:false,error:'Données de démonstration invalides'},400);
 try{
  // Fail closed on any other DB binding. No data are changed before this check.
  const markers=await env.DB.prepare(`
   SELECT c.id,COUNT(e.id) AS n
   FROM classes c LEFT JOIN enrollments e
    ON e.class_id=c.id AND e.school_year_id=c.school_year_id
   WHERE c.school_year_id='demo-year-2026-2027'
    AND c.id IN ('demo-classe-a','demo-classe-b','demo-classe-eco')
   GROUP BY c.id
  `).all();
  const expected={'demo-classe-a':2,'demo-classe-b':1,'demo-classe-eco':1};
  if(markers.results?.length!==3||markers.results.some(r=>expected[r.id]!==Number(r.n)))return forbidden();
  // Extra fail-closed check: a mistakenly bound production DB must not contain
  // any additional classes, pupils or school years, even if demo IDs exist.
  const [allClasses,allPupils,allYears]=await Promise.all([
   env.DB.prepare("SELECT id FROM classes").all(),
   env.DB.prepare("SELECT id FROM students").all(),
   env.DB.prepare("SELECT id FROM school_years").all()
  ]);
  if(allClasses.results?.length!==3||
   allClasses.results.some(c=>!Object.prototype.hasOwnProperty.call(expected,c.id))||
   allPupils.results?.length!==4||allPupils.results.some(p=>!ALLOWED.has(p.id))||
   allYears.results?.length!==1||allYears.results[0].id!=='demo-year-2026-2027')
   return forbidden();
  const enrolled=await env.DB.prepare(`
   SELECT e.school_year_id,e.phase,c.track
   FROM enrollments e JOIN classes c ON c.id=e.class_id
   WHERE e.student_id=? AND e.class_id=? AND e.school_year_id='demo-year-2026-2027'
   LIMIT 1
  `).bind(studentId,ALLOWED.get(studentId)).first();
  if(!enrolled)return jsonResponse({ok:false,error:'Élève fictif introuvable'},404);
  const phase=Number(String(enrolled.phase).match(/\d+/)?.[0]||0);
  const competency=await env.DB.prepare(`
   SELECT id FROM competencies WHERE code=? AND track=? AND phase=? LIMIT 1
  `).bind(competencyCode,enrolled.track,phase).first();
  if(!competency)return jsonResponse({ok:false,error:'Compétence non reconnue'},404);
  const existing=await env.DB.prepare(`
   SELECT id,evaluation_no,is_cancelled FROM official_evaluations
   WHERE student_id=? AND competency_id=? AND school_year_id='demo-year-2026-2027'
  `).bind(studentId,competency.id).all();
  const byNo=new Map((existing.results||[]).map(r=>[Number(r.evaluation_no),r]));
  const statements=[];
  for(let i=0;i<3;i++){
   const no=i+1,date=dates[i],old=byNo.get(no);
   if(date&&old)statements.push(env.DB.prepare(`
    UPDATE official_evaluations SET evaluation_date=?,is_cancelled=0,cancelled_at=NULL WHERE id=?
   `).bind(date,old.id));
   else if(date)statements.push(env.DB.prepare(`
    INSERT INTO official_evaluations (id,student_id,competency_id,school_year_id,evaluation_no,evaluation_date,is_cancelled)
    VALUES (?,?,?,'demo-year-2026-2027',?,?,0)
   `).bind(crypto.randomUUID(),studentId,competency.id,no,date));
   else if(old&&!Number(old.is_cancelled))statements.push(env.DB.prepare(`
    UPDATE official_evaluations SET is_cancelled=1,cancelled_at=CURRENT_TIMESTAMP WHERE id=?
   `).bind(old.id));
  }
  if(statements.length)await env.DB.batch(statements);
  return jsonResponse({ok:true,student_id:studentId,competency_code:competencyCode,
   dates,completed_evaluations:dates.filter(Boolean).length,
   status:dates.every(Boolean)?'Validé':'En cours'});
 }catch{return jsonResponse({ok:false,error:'Enregistrement D1 indisponible'},503);}
}

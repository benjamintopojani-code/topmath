import {readSession} from '../_lib/auth.js';

// Read-only preflight, with no writes and no pupil details or credentials disclosed.
export async function onRequestGet({env,request}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 const checks={
  session_secret_present:String(env?.TOPMATH_SESSION_SECRET||'').length>=32,
  teacher_password_hash_present:(()=>{const p=String(env?.TOPMATH_TEACHER_PASSWORD_HASH||'').split('
  demo_roster_verified:false,
  teacher_session_verified:false,
  writes_enabled:env?.TOPMATH_DEMO_WRITES_ENABLED==='true'
 };
 if(checks.session_secret_present){
  try{const session=await readSession(request,env);checks.teacher_session_verified=session?.role==='teacher';}catch{}
 }
 if(env?.DB){
  try{
   const [classes,students,years]=await Promise.all([
    env.DB.prepare("SELECT c.id,COUNT(e.id) AS n FROM classes c LEFT JOIN enrollments e ON e.class_id=c.id AND e.school_year_id=c.school_year_id WHERE c.school_year_id='demo-year-2026-2027' GROUP BY c.id").all(),
    env.DB.prepare("SELECT id FROM students").all(),
    env.DB.prepare("SELECT id FROM school_years").all()
   ]);
   const expected={'demo-classe-a':2,'demo-classe-b':1,'demo-classe-eco':1};
   const ids=new Set(['demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d']);
   checks.demo_roster_verified=years.results?.length===1
    &&years.results[0].id==='demo-year-2026-2027'
    &&classes.results?.length===3
    &&classes.results.every(row=>Object.prototype.hasOwnProperty.call(expected,row.id)&&expected[row.id]===Number(row.n))
    &&students.results?.length===4&&students.results.every(row=>ids.has(row.id));
  }catch{}
 }
 return Response.json({
  ok:true,checks,
  safe_to_enable:checks.session_secret_present&&checks.teacher_password_hash_present
   &&checks.demo_roster_verified&&checks.teacher_session_verified,
  note:'Précontrôle en lecture seule. La disponibilité ne valide pas encore les tests réels d’écriture.'
 },{headers});
}
);return p.length===4&&p[0]==='pbkdf2-sha256'&&['100000','310000'].includes(p[1])&&p[2].length>=20&&p[3].length>=40;})(),
  demo_roster_verified:false,
  teacher_session_verified:false,
  writes_enabled:env?.TOPMATH_DEMO_WRITES_ENABLED==='true'
 };
 if(checks.session_secret_present){
  try{const session=await readSession(request,env);checks.teacher_session_verified=session?.role==='teacher';}catch{}
 }
 if(env?.DB){
  try{
   const [classes,students,years]=await Promise.all([
    env.DB.prepare("SELECT c.id,COUNT(e.id) AS n FROM classes c LEFT JOIN enrollments e ON e.class_id=c.id AND e.school_year_id=c.school_year_id WHERE c.school_year_id='demo-year-2026-2027' GROUP BY c.id").all(),
    env.DB.prepare("SELECT id FROM students").all(),
    env.DB.prepare("SELECT id FROM school_years").all()
   ]);
   const expected={'demo-classe-a':2,'demo-classe-b':1,'demo-classe-eco':1};
   const ids=new Set(['demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d']);
   checks.demo_roster_verified=years.results?.length===1
    &&years.results[0].id==='demo-year-2026-2027'
    &&classes.results?.length===3
    &&classes.results.every(row=>Object.prototype.hasOwnProperty.call(expected,row.id)&&expected[row.id]===Number(row.n))
    &&students.results?.length===4&&students.results.every(row=>ids.has(row.id));
  }catch{}
 }
 return Response.json({
  ok:true,checks,
  safe_to_enable:checks.session_secret_present&&checks.teacher_password_hash_present
   &&checks.demo_roster_verified&&checks.teacher_session_verified,
  note:'Précontrôle en lecture seule. La disponibilité ne valide pas encore les tests réels d’écriture.'
 },{headers});
}

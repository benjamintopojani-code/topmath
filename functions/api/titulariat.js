import {readSession,jsonResponse} from '../_lib/auth.js';
const err=(message,status=400)=>jsonResponse({ok:false,error:message},status);
const isoWeek=s=>/^\d{4}-\d{2}-\d{2}$/.test(s);
async function authorized(request,env){
 const session=await readSession(request,env);
 return session?.role==='teacher';
}
async function initialize(db){
 await db.prepare(`CREATE TABLE IF NOT EXISTS titulariat_weeks (
  school_year_id TEXT NOT NULL, class_id TEXT NOT NULL, week_start TEXT NOT NULL,
  student_id TEXT NOT NULL, completed TEXT, signed TEXT, absent INTEGER NOT NULL DEFAULT 0,
  points INTEGER NOT NULL DEFAULT 0, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(school_year_id,class_id,week_start,student_id)
 )`).run();
 await db.prepare(`CREATE TABLE IF NOT EXISTS titulariat_journals (
  school_year_id TEXT NOT NULL, class_id TEXT NOT NULL, week_start TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '{}', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(school_year_id,class_id,week_start)
 )`).run();
}
async function selectedClass(db,classId){
 return db.prepare(`SELECT c.id,c.name,c.school_year_id,y.label AS school_year
 FROM classes c JOIN school_years y ON y.id=c.school_year_id
 WHERE c.id=? AND y.is_active=1 LIMIT 1`).bind(classId).first();
}
export async function onRequestGet({request,env}){
 try{
  if(!await authorized(request,env))return err('Connexion enseignant requise.',401);
  if(!env.DB)return err('Base D1 indisponible.',503);
  const u=new URL(request.url),classId=u.searchParams.get('class_id');
  if(!classId)return err('Classe manquante.');
  if (env.TOPMATH_SHEETS_ROSTER === '1') {
    const { status, body } = await env.TOPMATH_SHEETS.readTitulariat(classId);
    return jsonResponse(body, status);
  }
  await initialize(env.DB);
  const cls=await selectedClass(env.DB,classId);
  if(!cls)return err('Classe indisponible.',404);
  const {results:records}=await env.DB.prepare(`SELECT week_start,student_id,completed,signed,absent,points,updated_at
  FROM titulariat_weeks WHERE school_year_id=? AND class_id=? ORDER BY week_start ASC`)
  .bind(cls.school_year_id,cls.id).all();
  const {results:journals}=await env.DB.prepare(`SELECT week_start,content,updated_at FROM titulariat_journals
  WHERE school_year_id=? AND class_id=? ORDER BY week_start ASC`).bind(cls.school_year_id,cls.id).all();
  return jsonResponse({ok:true,cls,records,journals:journals.map(j=>({...j,content:JSON.parse(j.content||'{}')}))});
 }catch(e){console.error('Titulariat GET',e);return err('Lecture du titulariat impossible.',500);}
}
export async function onRequestPost({request,env}){
 try{
  if(!await authorized(request,env))return err('Connexion enseignant requise.',401);
  if(!env.DB)return err('Base D1 indisponible.',503);
  const origin=new URL(request.url).origin;
  if(request.headers.get('Origin')!==origin)return err('Origine non autorisée.',403);
  const body=await request.json().catch(()=>null);
  if(!body||!isoWeek(body.week)||typeof body.class_id!=='string')return err('Données invalides.');
  if(new Date(body.week+'T12:00:00Z').getUTCDay()!==1)return err('La semaine doit commencer un lundi.');
  if (env.TOPMATH_SHEETS_ROSTER === '1') {
    const input = { action: body.action, class_id: body.class_id, week: body.week };
    if (body.action === 'journal') {
      if (!body.content || typeof body.content !== 'object' || Array.isArray(body.content)) return err('Journal invalide.');
      input.serialized = JSON.stringify(body.content);
      if (input.serialized.length > 150000) return err('Journal trop volumineux.');
    } else if (body.action === 'entry') {
      input.student_id = String(body.student_id || '');
      if (!input.student_id) return err('Élève manquant.');
      input.points = Number(body.points);
      if (!Number.isInteger(input.points) || input.points > 0 || input.points < -5000) return err('Points invalides.');
      input.absent = body.absent === true ? 1 : 0;
      input.completed = input.absent ? null : body.completed === true ? 'V' : body.completed === false ? 'X' : null;
      input.signed = input.absent ? null : body.signed === true ? 'V' : body.signed === false ? 'X' : null;
    } else {
      return err('Action inconnue.');
    }
    const { status, body: result } = await env.TOPMATH_SHEETS.saveTitulariat(input);
    return jsonResponse(result, status);
  }
  const cls=await selectedClass(env.DB,body.class_id);if(!cls)return err('Classe introuvable.',404);
  await initialize(env.DB);
  if(body.action==='journal'){
   const content=body.content;
   if(!content||typeof content!=='object'||Array.isArray(content))return err('Journal invalide.');
   const serialized=JSON.stringify(content);if(serialized.length>150000)return err('Journal trop volumineux.');
   await env.DB.prepare(`INSERT INTO titulariat_journals (school_year_id,class_id,week_start,content,updated_at)
     VALUES(?,?,?,?,CURRENT_TIMESTAMP)
     ON CONFLICT(school_year_id,class_id,week_start) DO UPDATE SET content=excluded.content,updated_at=CURRENT_TIMESTAMP`)
     .bind(cls.school_year_id,cls.id,body.week,serialized).run();
   return jsonResponse({ok:true});
  }
  if(body.action==='entry'){
   const sid=String(body.student_id||'');if(!sid)return err('Élève manquant.');
   const enrolled=await env.DB.prepare(`SELECT 1 FROM enrollments
    WHERE student_id=? AND school_year_id=? AND class_id=? AND archived_at IS NULL LIMIT 1`)
    .bind(sid,cls.school_year_id,cls.id).first();
   if(!enrolled)return err('Élève non inscrit dans cette classe.',409);
   const completed=body.completed===null?null:body.completed===true?'V':body.completed===false?'X':null;
   const signed=body.signed===null?null:body.signed===true?'V':body.signed===false?'X':null;
   const absent=body.absent===true?1:0;
   const pts=Number(body.points);
   if(!Number.isInteger(pts)||pts>0||pts< -5000)return err('Points invalides.');
   await env.DB.prepare(`INSERT INTO titulariat_weeks
   (school_year_id,class_id,week_start,student_id,completed,signed,absent,points,updated_at)
   VALUES(?,?,?,?,?,?,?,?,CURRENT_TIMESTAMP)
   ON CONFLICT(school_year_id,class_id,week_start,student_id) DO UPDATE SET
   completed=excluded.completed,signed=excluded.signed,absent=excluded.absent,points=excluded.points,updated_at=CURRENT_TIMESTAMP`)
   .bind(cls.school_year_id,cls.id,body.week,sid,absent?null:completed,absent?null:signed,absent,pts).run();
   return jsonResponse({ok:true});
  }
  return err('Action inconnue.');
 }catch(e){console.error('Titulariat POST',e);return err('Enregistrement impossible.',500);}
}


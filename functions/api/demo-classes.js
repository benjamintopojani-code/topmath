// Preview-only fictional roster: expose no real pupil names, credentials or access codes.
// The deliberately hard-coded demo IDs prevent real class rosters from being returned
// if this route is accidentally deployed with a production DB binding.
const IDS=['demo-classe-a','demo-classe-b','demo-classe-eco'];
export async function onRequestGet({env}){
 const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'};
 if(!env?.DB)return Response.json({ok:false,error:'Base D1 indisponible'},{status:503,headers});
 try{
  const result=await env.DB.prepare(`
   SELECT c.id,c.name,c.track,c.phase,COUNT(e.id) AS student_count
   FROM classes c LEFT JOIN enrollments e
    ON e.class_id=c.id AND e.school_year_id=c.school_year_id
   WHERE c.school_year_id='demo-year-2026-2027'
    AND c.id IN (?,?,?)
   GROUP BY c.id,c.name,c.track,c.phase
   ORDER BY c.name COLLATE NOCASE
  `).bind(...IDS).all();
  // Count archived pupils only when the optional Preview archive table exists.
  // Never block basic class reading if this table is absent or unavailable.
  let archivedByClass=new Map();
  try{
   const archiveRows=await env.DB.prepare(
    "SELECT e.class_id,COUNT(*) AS n FROM demo_student_archives a JOIN enrollments e ON e.student_id=a.student_id AND e.school_year_id='demo-year-2026-2027' WHERE a.student_id IN ('demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d') GROUP BY e.class_id"
   ).all();
   archivedByClass=new Map((archiveRows.results||[]).map(r=>[r.class_id,Number(r.n)||0]));
  }catch{ /* The demonstration still works before archive migration. */ }
  // Separate synthetic additions are never inserted into the original four-person roster.
  let extraByClass=new Map();
  try{
   const extras=await env.DB.prepare(
    "SELECT class_id,COUNT(*) AS n FROM demo_extra_students WHERE archived_at IS NULL GROUP BY class_id"
   ).all();
   extraByClass=new Map((extras.results||[]).map(r=>[r.class_id,Number(r.n)||0]));
  }catch{ /* Before optional Preview migration, original class counts still work. */ }
  return Response.json({
   ok:true,source:'Cloudflare D1',fictional_only:true,
   classes:(result.results||[]).map(r=>({
    id:String(r.id),name:String(r.name),track:String(r.track),
    phase:String(r.phase),student_count:Math.max(0,(Number(r.student_count)||0)-(archivedByClass.get(r.id)||0)+(extraByClass.get(r.id)||0))
   }))
  },{headers});
 }catch(_error){
  return Response.json({ok:false,error:'Lecture des classes fictives indisponible'},{status:503,headers});
 }
}

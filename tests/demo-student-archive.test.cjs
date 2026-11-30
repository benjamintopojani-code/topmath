'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('demo archive changes no student enrollment or evaluation records',()=>{
 const api=read('functions/api/demo-student-archive.js');
 assert.match(api,/readSession\(request,env\)/);
 assert.match(api,/session\)\?\.role/);
 assert.match(api,/TOPMATH_DEMO_WRITES_ENABLED/);
 assert.match(api,/request\.headers\.get\('Origin'\)/);
 assert.match(api,/safeRoster\(env\.DB\)/);
 assert.match(api,/INSERT OR IGNORE INTO demo_student_archives/);
 assert.match(api,/DELETE FROM demo_student_archives/);
 assert.match(api,/STUDENTS\.get\(row\.student_id\)===row\.class_id/);
 assert.doesNotMatch(api,/DELETE FROM students|DELETE FROM enrollments|DELETE FROM official_evaluations/);
 assert.doesNotThrow(()=>new Function(api.replace(/^import [^\n]+\n/,'').replace(/export async function /g,'async function ')));
});
test('archive list requires teacher and refuses unknown fictional IDs',()=>{
 const api=read('functions/api/demo-student-archive.js');
 assert.match(api,/if\(!await teacher\(request,env\)\)/);
 assert.match(api,/if\(!STUDENTS\.has\(id\)/);
 assert.match(api,/archived:action==='archive'/);
});
test('archive migration only creates an isolated demo table',()=>{
 const sql=read('migrations/demo/2026-11-30_archives.sql');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS demo_student_archives/);
 assert.match(sql,/CHECK \(student_id IN/);
 assert.doesNotMatch(sql,/DROP TABLE|DELETE FROM|ALTER TABLE|UPDATE /);
});
test('roster views exclude archived synthetic students',()=>{
 assert.match(read('functions/api/demo-class-students.js'),/!archiveIds\.has\(s\.id\)/);
 assert.match(read('functions/api/demo-classes.js'),/archivedByClass\.get\(r\.id\)/);
 const ui=read('demo-gerer-classes.html');
 assert.match(ui,/demo-student-archive/);
 assert.match(ui,/Corbeille/);
 assert.match(ui,/window\.confirm/);
 const scripts=[...ui.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
});

test('class listing initializes archivedByClass and remains readable without the optional table',async()=>{
 const src=read('functions/api/demo-classes.js');
 assert.match(src,/let archivedByClass=new Map\(\)/);
 assert.match(src,/demo_student_archives/);
 assert.match(src,/catch\s*\{/);
 const module=await import('data:text/javascript,'+encodeURIComponent(src));
 const db={
  prepare(sql){
   return {bind(){return this;},
    async all(){
     if(sql.includes('demo_student_archives'))throw Error('optional archive table missing');
     return {results:[{id:'demo-classe-a',name:'Classe fictive',track:'NORMAL',phase:'Phase 1',student_count:2}]};
    }};
  }
 };
 const response=await module.onRequestGet({env:{DB:db}});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.equal(data.classes[0].student_count,2);
});
test('class listing subtracts archived students when archive table is ready',async()=>{
 const src=read('functions/api/demo-classes.js');
 const module=await import('data:text/javascript,'+encodeURIComponent(src));
 const db={
  prepare(sql){
   return {bind(){return this;},async all(){
    return sql.includes('demo_student_archives')
     ?{results:[{class_id:'demo-classe-a',n:1}]}
     :{results:[{id:'demo-classe-a',name:'Classe fictive',track:'NORMAL',phase:'Phase 1',student_count:2}]};
   }};
  }
 };
 const response=await module.onRequestGet({env:{DB:db}});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.equal(data.classes[0].student_count,1);
});

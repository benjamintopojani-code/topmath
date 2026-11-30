'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');

test('new demo pupils remain isolated from four original D1 pupils',()=>{
 const api=read('functions/api/demo-extra-students.js');
 assert.match(api,/readSession\(request,env\)/);
 assert.match(api,/TOPMATH_DEMO_WRITES_ENABLED/);
 assert.match(api,/request\.headers\.get\('Origin'\)/);
 assert.match(api,/students\.results\?\.length!==4/);
 assert.match(api,/ORIGINAL\.get\(e\.student_id\)!==e\.class_id/);
 assert.match(api,/INSERT INTO demo_extra_students/);
 assert.match(api,/UPDATE demo_extra_students SET archived_at/);
 assert.doesNotMatch(api,/INSERT INTO students|INSERT INTO enrollments|DELETE FROM students|DELETE FROM official_evaluations/);
 assert.doesNotThrow(()=>new Function(api.replace(/^import [^\n]+\n/gm,'').replace(/export async function /g,'async function ')));
});
test('additional demo pupils have their own D1 evaluations and official PDF identity',()=>{
 const reader=read('functions/api/demo-student-competencies.js');
 const saver=read('functions/api/demo-evaluation-save.js');
 const pdf=read('functions/api/demo-official-identity.js');
 assert.match(reader,/demo_extra_students/);
 assert.match(reader,/demo_extra_evaluations/);
 assert.match(reader,/readSession\(request,env\)/);
 assert.match(saver,/demo_extra_evaluations/);
 assert.match(saver,/ALLOWED\.get\(e\.student_id\)!==e\.class_id/);
 assert.match(saver,/readSession\(request,env\)/);
 assert.match(pdf,/demo_extra_students/);
 assert.match(pdf,/Connexion enseignant nécessaire/);
 for(const script of [reader,saver,pdf])assert.doesNotThrow(()=>
  new Function(script.replace(/^import [^\n]+\n/gm,'').replace(/export async function /g,'async function ')));
});
test('phase and class choice are explicit, 30 fake added pupils maximum',()=>{
 const api=read('functions/api/demo-extra-students.js');
 assert.match(api,/Number\(count\?\.n\)>=30/);
 assert.match(api,/CLASS_IDS\.has\(class_id\)/);
 assert.match(api,/SELECT id,phase FROM classes/);
 assert.match(api,/crypto\.randomUUID\(\)/);
 const html=read('demo-gerer-classes.html');
 assert.match(html,/id="addStudentButton"/);
 assert.match(html,/id="addStudentDialog"/);
 assert.match(html,/id="addClass"/);
 assert.match(html,/demo-extra-students/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
});
test('migration creates only optional demo tables',()=>{
 const sql=read('migrations/demo/2026-11-30_extra_students.sql');
 assert.match(sql,/CREATE TABLE IF NOT EXISTS demo_extra_students/);
 assert.match(sql,/CREATE TABLE IF NOT EXISTS demo_extra_evaluations/);
 assert.doesNotMatch(sql,/DROP TABLE|DELETE FROM students|ALTER TABLE|UPDATE students/);
});

'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-student-competencies.js'),'utf8').replace('export async function onRequestGet','async function onRequestGet');
const run=new Function('Response',src+'\nreturn onRequestGet;')(Response);
const url='https://demo.test/api/demo-student-competencies?student_id=';
test('rejects non-demo students before querying D1',async()=>{
 const r=await run({env:{DB:{prepare(){throw new Error('D1 must not be queried')}}},request:{url:url+'real-student'}});
 assert.equal(r.status,404);
});
test('three active dated evaluations validate, cancelled dates do not',async()=>{
 const queries=[];
 const db={prepare(sql){queries.push(sql);
  if(sql.includes('FROM students s'))return{bind(){return{async first(){return{id:'demo-eleve-a',first_name:'Camille',last_name:'EXEMPLE',class_id:'demo-classe-a',class_name:'Classe Démo A',track:'NORMAL',phase:'Phase 1'}}}}};
  if(sql.includes('FROM competencies'))return{bind(){return{async all(){return{results:[{id:'ref1',code:'N101',label:'Lire les nombres'},{id:'ref2',code:'N102',label:'Écrire les nombres'}]}}}}};
  if(sql.includes('FROM official_evaluations'))return{bind(){return{async all(){return{results:[
   {competency_id:'ref1',evaluation_no:1,evaluation_date:'2026-09-10',is_cancelled:0},
   {competency_id:'ref1',evaluation_no:2,evaluation_date:'2026-10-10',is_cancelled:0},
   {competency_id:'ref1',evaluation_no:3,evaluation_date:'2026-11-10',is_cancelled:0},
   {competency_id:'ref2',evaluation_no:1,evaluation_date:'2026-09-10',is_cancelled:0},
   {competency_id:'ref2',evaluation_no:2,evaluation_date:'2026-10-10',is_cancelled:1}
  ]}}}}};
  throw new Error('Unexpected SQL');
 }};
 const response=await run({env:{DB:db},request:{url:url+'demo-eleve-a'}});
 assert.equal(response.status,200);
 const data=await response.json();
 assert.equal(data.fictional_only,true);
 assert.equal(data.competencies[0].status,'Validé');
 assert.deepEqual(data.competencies[0].dates,['2026-09-10','2026-10-10','2026-11-10']);
 assert.equal(data.competencies[1].status,'En cours');
 assert.deepEqual(data.competencies[1].dates,['2026-09-10','','']);
 assert.equal(data.student.birth_date,undefined);
 assert.equal(data.student.access_code,undefined);
 assert(queries.every(q=>/^\s*SELECT/i.test(q)));
});
test('import SQL matches 178 competency codes and uses insert or ignore',()=>{
 const sql=fs.readFileSync(path.resolve(__dirname,'../demo/import-referentiel-competences.sql'),'utf8');
 assert.match(sql,/^INSERT OR IGNORE INTO competencies/);
 assert.equal((sql.match(/\('ref_(?:normal|eco)_p[123]_/g)||[]).length,178);
 assert.doesNotMatch(sql,/\bDELETE\b|\bDROP\b|\bUPDATE\b/i);
});

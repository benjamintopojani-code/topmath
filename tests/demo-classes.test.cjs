'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
function load(name){
 const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/'+name+'.js'),'utf8')
  .replace('export async function onRequestGet','async function onRequestGet');
 return new Function('Response',src+'\nreturn onRequestGet;')(Response);
}
const classes=load('demo-classes');
const pupils=load('demo-class-students');
test('fictional class cards include counts but not student identities',async()=>{
 const sql=[];
 const db={prepare(q){sql.push(q);return{bind(...ids){assert.deepEqual(ids,['demo-classe-a','demo-classe-b','demo-classe-eco']);return{async all(){return{results:[{id:'demo-classe-a',name:'Classe Démo A',track:'NORMAL',phase:'Phase 1',student_count:2}]}}}}}}};
 const res=await classes({env:{DB:db}});
 assert.equal(res.status,200);
 const data=await res.json();
 assert.equal(data.classes.length,1);assert.equal(data.classes[0].student_count,2);
 assert.equal(data.fictional_only,true);
 assert(!JSON.stringify(data).includes('first_name'));
 assert(sql.every(q=>/^\s*SELECT/i.test(q)));
});
test('fictional roster rejects unauthorized class identifiers without hitting D1',async()=>{
 const res=await pupils({env:{DB:{prepare(){throw Error('should not query')}}},request:{url:'https://demo.test/api/demo-class-students?class_id=not-demo'}});
 assert.equal(res.status,404);
});
test('fictional roster returns only allowlisted student IDs, with no codes or birthdays',async()=>{
 const queries=[];
 const db={prepare(q){queries.push(q);
  if(q.includes('FROM classes'))return{bind(){return{async first(){return{id:'demo-classe-a',name:'Classe Démo A',phase:'Phase 1',track:'NORMAL'}}}}};
  return{bind(...ids){assert.equal(ids[0],'demo-classe-a');return{async all(){return{results:[
   {id:'demo-eleve-a',first_name:'Camille',last_name:'EXEMPLE'},
   {id:'real-student',first_name:'PRIVATE',last_name:'STUDENT'}
  ]}}}}};
 }};
 const res=await pupils({env:{DB:db},request:{url:'https://demo.test/api/demo-class-students?class_id=demo-classe-a'}});
 assert.equal(res.status,200);
 const data=await res.json();
 assert.deepEqual(data.students,[{id:'demo-eleve-a',first_name:'Camille',last_name:'EXEMPLE'}]);
 assert(!JSON.stringify(data).includes('PRIVATE'));
 assert(queries.every(q=>/^\s*SELECT/i.test(q)));
});

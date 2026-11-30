'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-evaluation-save.js'),'utf8')
  .replace(/^import \{readSession,jsonResponse\} from '\.\.\/_lib\/auth\.js';/m,'')
  .replace('export async function onRequestPost','async function onRequestPost');
const jsonResponse=(data,status=200)=>Response.json(data,{status});
function handler(role='teacher'){
 const readSession=async()=>role?{role}:null;
 return new Function('readSession','jsonResponse',src+'\nreturn onRequestPost;')(readSession,jsonResponse);
}
function input(body={},headers={}){
 return new Request('https://demo.example/api/demo-evaluation-save',{
  method:'POST',headers:{Origin:'https://demo.example','Content-Type':'application/json',...headers},
  body:JSON.stringify({student_id:'demo-eleve-a',competency_code:'N101',dates:['2026-09-10','',''],...body})
 });
}
const mockDB={
 prepare(){throw Error('Database must not be accessed');},
 batch(){throw Error('Never write');}
};
test('feature gate refuses writes before access to DB',async()=>{
 const res=await handler()({request:input(),env:{DB:mockDB}});
 assert.equal(res.status,403);
 assert.equal((await res.json()).ok,false);
});
test('enabled API rejects forged Origin before touching DB',async()=>{
 const res=await handler()({request:input({}, {Origin:'https://evil.example'}),env:{DB:mockDB,TOPMATH_DEMO_WRITES_ENABLED:'true'}});
 assert.equal(res.status,403);
});
test('enabled API denies anonymous or student session',async()=>{
 for(const role of [null,'student']){
  const res=await handler(role)({request:input(),env:{DB:mockDB,TOPMATH_DEMO_WRITES_ENABLED:'true'}});
  assert.equal(res.status,401);
 }
});
test('enabled API denies unknown student, invalid code, and malformed dates before touching DB',async()=>{
 for(const changes of [
  {student_id:'not-demo'},
  {competency_code:'N101;DROP TABLE'},
  {dates:['2026-02-31','','']},
  {dates:['2026-09-01']},
  {dates:['','','', '2026-11-01']},
  {dates:['2026-09-01',42,'']}
 ]){
  const res=await handler()({request:input(changes),env:{DB:mockDB,TOPMATH_DEMO_WRITES_ENABLED:'true'}});
  assert.equal(res.status,400,JSON.stringify(changes));
 }
});
test('enabled API rejects a database that contains real students even when demo records exist',async()=>{
 let writeCalls=0;
 const db={
  prepare(sql){
   if(sql.includes('GROUP BY c.id'))return{all:async()=>({results:[
    {id:'demo-classe-a',n:2},{id:'demo-classe-b',n:1},{id:'demo-classe-eco',n:1}
   ]})};
   if(sql==='SELECT id FROM classes')return{all:async()=>({results:[
    {id:'demo-classe-a'},{id:'demo-classe-b'},{id:'demo-classe-eco'}
   ]})};
   if(sql==='SELECT id FROM students')return{all:async()=>({results:[
    {id:'demo-eleve-a'},{id:'demo-eleve-b'},{id:'demo-eleve-c'},{id:'demo-eleve-d'},
    {id:'an-actual-student'}
   ]})};
   if(sql==='SELECT id FROM school_years')return{all:async()=>({results:[{id:'demo-year-2026-2027'}]})};
   throw Error('Unexpected SQL: '+sql);
  },
  batch(){writeCalls++;throw Error('Unsafe write');}
 };
 const res=await handler()({request:input(),env:{DB:db,TOPMATH_DEMO_WRITES_ENABLED:'true'}});
 assert.equal(res.status,403);
 assert.equal(writeCalls,0);
});

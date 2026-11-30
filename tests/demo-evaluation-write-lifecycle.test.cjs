'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-evaluation-save.js'),'utf8')
 .replace(/^import \{readSession,jsonResponse\} from '\.\.\/_lib\/auth\.js';/m,'')
 .replace('export async function onRequestPost','async function onRequestPost');
function handler(){
 const readSession=async()=>({role:'teacher'});
 const jsonResponse=(data,status=200)=>Response.json(data,{status});
 return new Function('readSession','jsonResponse','crypto',src+'\nreturn onRequestPost;')(readSession,jsonResponse,require('node:crypto').webcrypto);
}
const years=[{id:'demo-year-2026-2027'}];
const students=['demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d'].map(id=>({id}));
const classes=[{id:'demo-classe-a'},{id:'demo-classe-b'},{id:'demo-classe-eco'}];
const counts=[{id:'demo-classe-a',n:2},{id:'demo-classe-b',n:1},{id:'demo-classe-eco',n:1}];
function database(){
 const records=new Map();
 let batchCount=0;
 function execute(sql,params,writing=false){
  if(sql.includes('GROUP BY c.id'))return{results:counts};
  if(sql.includes('SELECT id FROM classes'))return{results:classes};
  if(sql.includes('SELECT id FROM students'))return{results:students};
  if(sql.includes('SELECT id FROM school_years'))return{results:years};
  if(sql.includes('SELECT e.school_year_id,e.phase,c.track'))return{school_year_id:years[0].id,phase:'Phase 1',track:'NORMAL'};
  if(sql.includes('SELECT id FROM competencies'))return{id:'ref_normal_p1_n101'};
  if(sql.includes('FROM official_evaluations'))return{results:[...records.values()].map(x=>({...x}))};
  if(!writing)throw Error('Unexpected read SQL: '+sql);
  if(sql.includes('INSERT INTO official_evaluations')){
   const [id,studentId,competencyId,no,date]=params;
   records.set(no,{id,student_id:studentId,competency_id:competencyId,evaluation_no:no,evaluation_date:date,is_cancelled:0});
  }else if(sql.includes('SET evaluation_date=')){
   const [date,id]=params;for(const value of records.values())if(value.id===id){value.evaluation_date=date;value.is_cancelled=0;}
  }else if(sql.includes('SET is_cancelled=1')){
   const [id]=params;for(const value of records.values())if(value.id===id)value.is_cancelled=1;
  }else throw Error('Unexpected write SQL: '+sql);
 }
 const db={
  prepare(sql){
   return{bind(...params){
    return{
     first:async()=>execute(sql,params),
     all:async()=>execute(sql,params),
     run:async()=>execute(sql,params,true)
    };
   },all:async()=>execute(sql,[]),first:async()=>execute(sql,[])};
  },
  async batch(statements){batchCount++;for(const statement of statements)await statement.run();}
 };
 return{db,records,get batchCount(){return batchCount;}};
}
function request(dates,student_id='demo-eleve-a'){
 return new Request('https://demo.test/api/demo-evaluation-save',{
  method:'POST',headers:{Origin:'https://demo.test','Content-Type':'application/json'},
  body:JSON.stringify({student_id,competency_code:'N101',dates})
 });
}
test('authorized synthetic N101: insert three dates, modify one, cancel one, restore it',async()=>{
 const state=database(),run=handler(),env={DB:state.db,TOPMATH_DEMO_WRITES_ENABLED:'true'};
 const call=async dates=>{
  const response=await run({env,request:request(dates)});
  assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
  return response.json();
 };
 let data=await call(['2026-09-10','2026-10-10','2026-11-10']);
 assert.equal(data.status,'Validé');assert.equal(state.records.size,3);assert.equal(state.batchCount,1);
 data=await call(['2026-09-10','2026-10-15','2026-11-10']);
 assert.equal(data.status,'Validé');assert.equal(state.records.get(2).evaluation_date,'2026-10-15');
 data=await call(['2026-09-10','2026-10-15','']);
 assert.equal(data.status,'En cours');assert.equal(state.records.get(3).is_cancelled,1);
 data=await call(['2026-09-10','2026-10-15','2026-11-20']);
 assert.equal(data.status,'Validé');assert.equal(state.records.get(3).is_cancelled,0);
 assert.equal(state.records.get(3).evaluation_date,'2026-11-20');
});
test('wrong student ID never reaches the database',async()=>{
 const run=handler(),state=database();
 const response=await run({request:request(['2026-09-10','',''],'some-real-pupil'),env:{DB:state.db,TOPMATH_DEMO_WRITES_ENABLED:'true'}});
 assert.equal(response.status,400);assert.equal(state.batchCount,0);
});

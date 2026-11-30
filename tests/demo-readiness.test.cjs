'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-readiness.js'),'utf8').replace('export async function onRequestGet','async function onRequestGet');
const handler=new Function('Response',src+'\nreturn onRequestGet;')(Response);
const run=(db)=>handler({env:db?{DB:db}:{},request:{url:'https://demo.example/api/demo-readiness'}});
test('demo readiness is read-only and does not expose pupils',async()=>{
 const log=[];const required=['school_years','classes','students','enrollments','competencies','official_evaluations','class_schedule','calendar_exceptions'];
 const db={prepare(sql){log.push(sql);assert.match(sql,/sqlite_master/);return{bind(...params){return{async all(){return {results:params.map(name=>({name}))}}}}}}};
 const response=await run(db);assert.equal(response.status,200);const payload=await response.json();assert.equal(payload.ready,true);
 assert.equal(payload.present_tables,8);assert.equal(payload.missing_tables.length,0);
 assert.equal(log.length,1);assert(!/INSERT|UPDATE|DELETE/i.test(log[0]));
 assert(!JSON.stringify(payload).includes('first_name'));
});
test('demo readiness detects empty D1 schema without writing',async()=>{
 const db={prepare(sql){return{bind(){return{async all(){return{results:[]}}}}}}};
 const response=await run(db);assert.equal(response.status,200);const payload=await response.json();assert.equal(payload.ready,false);
 assert.equal(payload.present_tables,0);assert.equal(payload.missing_tables.length,8);
});
test('demo readiness fails closed without DB binding',async()=>{
 const response=await run(null);assert.equal(response.status,503);const payload=await response.json();assert.equal(payload.ready,false);
});

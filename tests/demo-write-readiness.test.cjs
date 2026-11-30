'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('preflight is read-only and requires exact fictional roster',()=>{
 const api=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-write-readiness.js'),'utf8');
 assert.match(api,/readSession\(request,env\)/);
 assert.match(api,/SELECT id FROM students/);
 assert.match(api,/SELECT id FROM school_years/);
 assert.match(api,/demo_roster_verified/);
 assert.match(api,/students\.results\?\.length\s*===\s*4/);
 assert.match(api,/classes\.results\?\.length\s*===\s*3/);
 assert.match(api,/teacher_session_verified/);
 assert.doesNotMatch(api,/\bINSERT INTO\b|\bUPDATE\b|\bDELETE FROM\b|\.run\(\)|\.batch\(/);
});
test('preflight page contains only the explicit non-destructive denied-write probe',()=>{
 const html=fs.readFileSync(path.resolve(__dirname,'../demo-controle-securite.html'),'utf8');
 assert.match(html,/demo-write-readiness/);
 assert.match(html,/safe_to_enable/);
 assert.match(html,/student_id:'__invalid_security_probe__'/);
 assert.match(html,/method:'POST'/);
 assert.match(html,/response\.status===403 \|\| response\.status===400/);
 assert.doesNotMatch(html,/student_id:'demo-eleve-a'/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);assert.doesNotThrow(()=>new Function(scripts[0][1]));
});

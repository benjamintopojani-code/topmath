'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-evaluation-save.js'),'utf8');
test('demo evaluation writer is disabled by default and scoped to synthetic students',()=>{
 assert.match(src,/TOPMATH_DEMO_WRITES_ENABLED!=='true'/);
 for(const id of ['demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d'])assert.match(src,new RegExp(id));
 assert.match(src,/readSession\(request,env\)/);
 assert.match(src,/session\?\.role!=='teacher'/);
 assert.match(src,/request\.headers\.get\('Origin'\)/);
 assert.match(src,/school_year_id='demo-year-2026-2027'/);
 assert.match(src,/markers\.results\?\.length!==3/);
 assert.match(src,/is_cancelled=1/);
});
test('signed teacher session secret and login hash are server controlled',()=>{
 const auth=fs.readFileSync(path.resolve(__dirname,'../functions/_lib/auth.js'),'utf8');
 const login=fs.readFileSync(path.resolve(__dirname,'../functions/api/auth/teacher-login.js'),'utf8');
 assert.match(auth,/TOPMATH_SESSION_SECRET/);
 assert.match(auth,/HttpOnly; Secure; SameSite=Strict/);
 assert.match(login,/TOPMATH_TEACHER_PASSWORD_HASH/);
 assert.match(login,/checkLoginLimit/);
});

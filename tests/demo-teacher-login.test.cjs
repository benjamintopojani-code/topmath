'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('teacher login checks same-origin JSON and uses server hash',()=>{
 const s=fs.readFileSync(path.resolve(__dirname,'../functions/api/auth/teacher-login.js'),'utf8');
 assert.match(s,/request\.headers\.get\('Origin'\)/);
 assert.match(s,/application\/json/);
 assert.match(s,/TOPMATH_TEACHER_PASSWORD_HASH/);
 assert.match(s,/createSessionCookie/);
});
test('auth status reveals only boolean configuration, not secret values',()=>{
 const s=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-auth-status.js'),'utf8');
 assert.match(s,/login_ready/);
 assert.match(s,/session_configured/);
 assert.match(s,/password_hash_configured/);
 assert.doesNotMatch(s,/JSON\.stringify\(env/);
});
test('login view has no local password persistence and only calls protected auth endpoints',()=>{
 const s=fs.readFileSync(path.resolve(__dirname,'../demo-connexion-enseignant.html'),'utf8');
 assert.match(s,/autocomplete="current-password"/);
 assert.match(s,/demo-auth-status/);
 assert.match(s,/api\/auth\/teacher-login/);
 assert.doesNotMatch(s,/localStorage|sessionStorage/);
 const scripts=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
});

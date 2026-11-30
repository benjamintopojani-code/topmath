'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('the browser probe submits only a deliberately invalid student ID',()=>{
 const html=fs.readFileSync(path.resolve(__dirname,'../demo-controle-securite.html'),'utf8');
 assert.match(html,/student_id:'__invalid_security_probe__'/);
 assert.match(html,/method:'POST'/);
 assert.match(html,/credentials:'same-origin'/);
 assert.match(html,/response\.status===403 \|\| response\.status===400/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
});

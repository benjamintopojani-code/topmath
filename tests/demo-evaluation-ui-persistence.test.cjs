'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const s=fs.readFileSync(path.resolve(__dirname,'../demo-eleve.html'),'utf8');
test('evaluation form script parses and preserves three-date local simulation',()=>{
 const scripts=[...s.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
 assert.match(s,/simulation\.set\(activeCode,values\)/);
 assert.match(s,/persistentMode=false/);
});
test('save only offered with signed teacher session and demo writes flag',()=>{
 assert.match(s,/config\.evaluation_writes_enabled===true/);
 assert.match(s,/session\.authenticated===true&&session\.role==='teacher'/);
 assert.match(s,/if\(!persistentMode\)/);
 assert.match(s,/\/api\/demo-evaluation-save/);
 assert.match(s,/method:'POST'/);
 assert.match(s,/credentials:'same-origin'/);
 assert.match(s,/dateInputs\.map\(input=>input\.value\)/);
});
test('persistence re-reads D1 and verifies dates before saying saved',()=>{
 assert.match(s,/\/api\/demo-student-competencies/);
 assert.match(s,/saved\.dates\.some\(\(d,i\)=>d!==values\[i\]\)/);
 assert.match(s,/Dates enregistrées et relues dans D1/);
 assert.match(s,/Aucune réussite n’est présumée/);
});
test('preview write route remains hard disabled unless explicitly enabled',()=>{
 const api=fs.readFileSync(path.resolve(__dirname,'../functions/api/demo-evaluation-save.js'),'utf8');
 assert.match(api,/TOPMATH_DEMO_WRITES_ENABLED!=='true'/);
 assert.match(api,/session\?\.role!=='teacher'/);
 assert.match(api,/school_year_id='demo-year-2026-2027'/);
});

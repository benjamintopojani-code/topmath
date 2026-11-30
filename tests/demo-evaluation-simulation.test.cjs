'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
test('legacy evaluation write route is blocked on the demo branch',()=>{
 const source=fs.readFileSync(path.resolve(__dirname,'../functions/api/evaluation-edit.js'),'utf8');
 assert.match(source,/status:403/);
 assert.doesNotMatch(source,/\.batch\(|\.run\(/);
});
test('date editor is explicitly local-only and supports three fields and cancellation',()=>{
 const src=fs.readFileSync(path.resolve(__dirname,'../demo-eleve.html'),'utf8');
 for(const id of ['evalOne','evalTwo','evalThree','dateDialog','cancelDates'])assert.match(src,new RegExp('id="'+id+'"'));
 assert.match(src,/simulation=new Map\(\)/);
 assert.match(src,/dialog\.showModal\(\)/);
 assert.match(src,/summary\.replaceChildren\(\)/);
 assert.doesNotMatch(src,/fetch\([^)]*evaluation-edit/);
 const scripts=[...src.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 for(const m of scripts) assert.doesNotThrow(()=>new Function(m[1]));
});

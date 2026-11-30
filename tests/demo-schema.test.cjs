'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.resolve(__dirname,'../demo/init-topmath-demo.sql'),'utf8');
test('the demo bootstrap creates all eight required D1 tables without destructive statements',()=>{
 const required=['school_years','classes','students','enrollments','competencies','official_evaluations','class_schedule','calendar_exceptions'];
 for(const table of required)assert.match(src,new RegExp('CREATE TABLE IF NOT EXISTS '+table+'\\s*\\(','i'));
 assert.doesNotMatch(src,/\b(?:DROP\s+TABLE|TRUNCATE|DELETE\s+FROM|ALTER\s+TABLE)\b/i);
 assert.match(src,/INSERT OR IGNORE INTO school_years/);
 assert.match(src,/INSERT OR IGNORE INTO students/);
 assert.match(src,/UNIQUE\(track,phase,code\)/);
 assert.match(src,/UNIQUE\(student_id,competency_id,school_year_id,evaluation_no\)/);
});

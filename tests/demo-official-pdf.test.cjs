'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const mod=()=>import(pathToFileURL(path.join(root,'demo-official-pdf.mjs')).href);
test('original official JPG forms are embedded for both pathways',async()=>{
 for(const track of ['normal','eco']){
  const {pages}=await import(pathToFileURL(path.join(root,'demo-pdf-master-'+track+'.mjs')).href);
  assert.deepEqual(Object.keys(pages),['1','2','3','4']);
  for(const image of Object.values(pages)){
   assert(image.length>100000);
   const decoded=Buffer.from(image,'base64');
   assert.equal(decoded[0],0xff);
   assert.equal(decoded[1],0xd8);
   assert.equal(decoded.at(-2),0xff);
   assert.equal(decoded.at(-1),0xd9);
  }
 }
});
test('four-page official PDF carries D1 dates for NORMAL N101 and certification state',async()=>{
 const {buildDemoOfficialPdf}=await mod();
 const person={first:'Camille',name:'EXEMPLE',birth:'15/04/2012',phase:'Phase 1',track:'NORMAL',sector:'',group:'',job:''};
 const competency={code:'N101',dates:['2026-09-10','2026-10-15','2026-11-20']};
 const pdf=await buildDemoOfficialPdf(person,[competency],'2026-2027');
 assert.equal(pdf.type,'application/pdf');
 const bytes=Buffer.from(await pdf.arrayBuffer()),raw=bytes.toString('latin1');
 assert.match(raw,/^%PDF-1\.4/);
 assert.match(raw,/\/Type \/Pages \/Count 4/);
 assert.match(raw,/xref\s+0 16/);
 assert.match(raw,/%%EOF$/);
 for(const d of ['10/09/26','15/10/26','20/11/26'])assert(raw.includes(d),d);
 assert(raw.includes('(Valid'), 'Certification should appear in overlay');
 assert(raw.includes('Camille'));
 assert(raw.includes('EXEMPLE'));
 const inProgress=await buildDemoOfficialPdf(person,[{code:'N101',dates:['2026-09-10','2026-10-15','']}],'2026-2027');
 const raw2=Buffer.from(await inProgress.arrayBuffer()).toString('latin1');
 assert.match(raw2,/\(En cours\)/);
 assert(!raw2.includes('20/11/26'));
});
test('both official tracks generate complete four-page PDFs',async()=>{
 const {buildDemoOfficialPdf}=await mod();
 const pdf=await buildDemoOfficialPdf({first:'Alex',name:'SIMULATION',phase:'Phase 1',track:'ECO'},[{code:'N101',dates:['2026-09-10','','']}],'2026-2027');
 const b=Buffer.from(await pdf.arrayBuffer()).toString('latin1');
 assert.match(b,/\/Type \/Pages \/Count 4/);
 assert.match(b,/\(En cours\)/);
});
test('preview PDF button uses read-only D1 identity and competency sources',()=>{
 const html=fs.readFileSync(path.join(root,'demo-eleve.html'),'utf8');
 assert.match(html,/id="officialPdfButton"/);
 assert.match(html,/api\/demo-official-identity/);
 assert.match(html,/api\/demo-student-competencies/);
 assert.match(html,/buildDemoOfficialPdf/);
 assert.doesNotMatch(html,/PDF_API_WRITE/);
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
 assert.equal(scripts.length,1);
 assert.doesNotThrow(()=>new Function(scripts[0][1]));
});
test('sensitive demo PDF identity is protected by signed teacher session',()=>{
 const src=fs.readFileSync(path.join(root,'functions/api/demo-official-identity.js'),'utf8');
 assert.match(src,/readSession\(request,env\)/);
 assert.match(src,/session\?\.role!=='teacher'/);
 assert.match(src,/STUDENT_CLASSES/);
 assert.doesNotMatch(src,/s\\.birth_date|e\\.sector|e\\.professional_group|e\\.job|y\\.label/);
 assert.match(src,/school_year:'2026-2027'/);
 assert.doesNotMatch(src,/\bUPDATE\b|\bINSERT\b|\bDELETE FROM\b/);
});

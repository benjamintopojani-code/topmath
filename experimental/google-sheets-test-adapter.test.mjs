import test from 'node:test';
import assert from 'node:assert/strict';
import { readDemoClasses, addDemoClass } from './google-sheets-test-adapter.mjs';

const id = "1CXktuHSUgLPTnM4X3lSbfQ0N_SP4GnzoRA6dfBPHUQ0";
const token = "test-token-valid-but-not-real-00000000000";
const auth = async () => token;

test("lecture fictive : feuille et colonnes strictes", async () => {
  let called;
  const rows = await readDemoClasses({
    spreadsheetId: id,
    getAccessToken: auth,
    fetchImpl: async (url, opts) => {
      called = {url,opts};
      return {ok:true,json:async()=>({values:[["ID_CLASSE","NOM_CLASSE"],["TEST001","Classe fictive"],["C02","Un vrai nom à exclure"]]})};
    }
  });
  assert.deepEqual(rows,[{id:"TEST001",name:"Classe fictive"}]);
  assert.match(called.url,/sheets.googleapis.com/);
  assert.match(called.opts.headers.Authorization,/^Bearer test-token/);
});

test("écriture impossible sans opt-in explicite", async () => {
  let calls = 0;
  await assert.rejects(() => addDemoClass({
    spreadsheetId: id,
    getAccessToken: auth,
    fetchImpl: async () => {calls++;throw Error("unexpected network");}
  },{id:"TEST002",name:"Classe fictive"}),/désactivée/);
  assert.equal(calls,0);
});

test("écriture fictive validée et limitée", async () => {
  let called;
  await addDemoClass({
    spreadsheetId:id,getAccessToken:auth,allowDemoWrite:true,
    fetchImpl:async(url,opts)=>{called={url,opts};return {ok:true,json:async()=>({updates:{updatedRows:1}})};}
  },{id:"TEST002",name:"Classe fictive"});
  assert.equal(called.opts.method,"POST");
  assert.deepEqual(JSON.parse(called.opts.body).values,[["TEST002","Classe fictive"]]);
  await assert.rejects(() => addDemoClass({
    spreadsheetId:id,getAccessToken:auth,allowDemoWrite:true,
    fetchImpl:async()=>{throw Error("unexpected network");}
  },{id:"REAL001",name:"Classe réelle"}),/ID de test/);
});

test("refuse identifiant de feuille invalide ou jeton absent", async () => {
  await assert.rejects(()=>readDemoClasses({
    spreadsheetId:"not-an-id",getAccessToken:auth,fetchImpl:async()=>({ok:true})
  }),/invalide/);
  await assert.rejects(()=>readDemoClasses({
    spreadsheetId:id,getAccessToken:async()=>"",fetchImpl:async()=>({ok:true})
  }),/jeton/);
});

test("ne divulgue pas la réponse Google en cas d'erreur", async () => {
  await assert.rejects(()=>readDemoClasses({
    spreadsheetId:id,getAccessToken:auth,fetchImpl:async()=>({ok:false,status:403,json:async()=>({secret:"secret"})})
  }),e=>!e.message.includes("secret")&&e.message.includes("403"));
});

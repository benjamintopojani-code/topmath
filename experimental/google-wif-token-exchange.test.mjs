import test from "node:test";
import assert from "node:assert/strict";
import {exchangeGoogleSheetsToken} from "./google-wif-token-exchange.mjs";
const config={
 projectNumber:"123456789012",poolId:"test-pool",providerId:"oidc-provider",
 serviceAccountEmail:"topmath-sheets-connector@test-project-123.iam.gserviceaccount.com"
};
const assertion="eyJhbGciOiJSUzI1NiJ9.eyJpc3MiOiJ0ZXN0In0.c2lnbmF0dXJlLWZha2U";

test("configuration incomplète bloque sans appel réseau",async()=>{
 let count=0;
 await assert.rejects(()=>exchangeGoogleSheetsToken({...config,projectNumber:"temporal-tensor",getOidcAssertion:async()=>assertion,fetchImpl:async()=>{count++;}}),/numérique/);
 await assert.rejects(()=>exchangeGoogleSheetsToken({...config,getOidcAssertion:async()=>"",fetchImpl:async()=>{count++;}}),/Assertion/);
 assert.equal(count,0);
});
test("échange STS puis usurpation du seul compte de service ciblé",async()=>{
 const requests=[];
 const token=await exchangeGoogleSheetsToken({...config,getOidcAssertion:async()=>assertion,fetchImpl:async(url,options)=>{
  requests.push({url,options});
  return {ok:true,json:async()=>requests.length===1?{access_token:"test-sts-token"}:{accessToken:"mock-google-sheets-token"}};
 }});
 assert.equal(token,"mock-google-sheets-token");
 assert.equal(requests.length,2);
 assert.equal(requests[0].url,"https://sts.googleapis.com/v1/token");
 assert.equal(JSON.parse(requests[0].options.body).subjectToken,assertion);
 assert.match(JSON.parse(requests[0].options.body).audience,/projects\/123456789012\/locations\/global/);
 assert.match(requests[1].url,/iamcredentials.googleapis.com/);
 assert.deepEqual(JSON.parse(requests[1].options.body).scope,["https://www.googleapis.com/auth/spreadsheets"]);
 assert.equal(JSON.parse(requests[1].options.body).lifetime,"900s");
});
test("aucune donnée d'erreur distante réexposée",async()=>{
 await assert.rejects(()=>exchangeGoogleSheetsToken({...config,getOidcAssertion:async()=>assertion,fetchImpl:async()=>({ok:false,status:403,json:async()=>({message:"SECRET_TEST"})})}),e=>e.message.includes("403")&&!e.message.includes("SECRET_TEST"));
});

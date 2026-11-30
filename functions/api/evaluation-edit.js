// SECURITY HOLD — preview branch only.
// This legacy endpoint historically accepted writes without verified teacher identity.
// Until the hardened teacher authorization is integrated and end-to-end tested,
// no evaluation date can be modified through this route.
// Never forward a request to the old writer from an unverified caller.
export async function onRequestPost(){
 return Response.json({ok:false,error:'Modification des évaluations désactivée : authentification enseignant sécurisée en préparation.'},{status:403,headers:{'Cache-Control':'no-store'}});
}

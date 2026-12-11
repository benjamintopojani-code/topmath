/**
 * Top'Math : échange de jetons Google Workload Identity Federation.
 * PROTOTYPE NON DEPLOYE. Sans émetteur OIDC approuvé, la connexion est impossible.
 * Pas de clé de compte de service et aucun secret committé.
 * L'assertion OIDC doit provenir d'un fournisseur vérifié et autorisé (pas d'un JWT auto-signé).
 *
 * Références officielles :
 * https://cloud.google.com/iam/docs/workload-identity-federation-with-other-providers
 * https://cloud.google.com/iam/docs/workload-identity-federation
 */
const STS = "https://sts.googleapis.com/v1/token";
const IAM_ROOT = "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/";
const SCOPE = "https://www.googleapis.com/auth/spreadsheets";

function validateSettings(settings) {
  const { projectNumber, poolId, providerId, serviceAccountEmail } = settings || {};
  if (!/^\d{6,20}$/.test(String(projectNumber || ""))) {
    throw Error("Numéro numérique du projet Google requis (pas l'ID textuel).");
  }
  const id = /^[a-z][a-z0-9-]{2,62}$/;
  if (!id.test(String(poolId || "")) || !id.test(String(providerId || ""))) {
    throw Error("Identifiants du pool et du fournisseur invalides.");
  }
  if (!/^[a-z][a-z0-9-]{1,60}@[a-z][a-z0-9-]{2,62}\.iam\.gserviceaccount\.com$/.test(String(serviceAccountEmail || ""))) {
    throw Error("Compte de service Google invalide.");
  }
  return {
    audience: "//iam.googleapis.com/projects/" + projectNumber +
      "/locations/global/workloadIdentityPools/" + poolId + "/providers/" + providerId,
    email: serviceAccountEmail
  };
}

async function safePost(fetchFn,url,body,headers) {
  const response = await fetchFn(url,{
    method:"POST",
    headers:{"Content-Type":"application/json","Accept":"application/json",...headers},
    body:JSON.stringify(body)
  });
  // Ne jamais inclure les corps d'erreur Google : ils peuvent contenir des détails sensibles.
  if (!response.ok) throw Error("Requête Google refusée (HTTP " + response.status + ").");
  const data = await response.json();
  if (!data || typeof data !== "object") throw Error("Réponse Google incorrecte.");
  return data;
}

/**
 * Réservé au serveur Cloudflare. 'getOidcAssertion' doit fournir un véritable
 * token OIDC émis par un fournisseur déclaré dans Google IAM.
 * Ce prototype n'implémente volontairement PAS cet émetteur.
 */
export async function exchangeGoogleSheetsToken({
  projectNumber,poolId,providerId,serviceAccountEmail,
  getOidcAssertion,fetchImpl
}) {
  const {audience,email}=validateSettings({projectNumber,poolId,providerId,serviceAccountEmail});
  if (typeof getOidcAssertion !== "function" || typeof fetchImpl !== "function") {
    throw Error("Émetteur OIDC externe et fetch serveur requis.");
  }
  const assertion=await getOidcAssertion();
  if (typeof assertion !== "string" || assertion.length<24 || assertion.split(".").length!==3) {
    throw Error("Assertion OIDC absente ou mal formée.");
  }
  const sts=await safePost(fetchImpl,STS,{
    audience,
    grantType:"urn:ietf:params:oauth:grant-type:token-exchange",
    requestedTokenType:"urn:ietf:params:oauth:token-type:access_token",
    subjectTokenType:"urn:ietf:params:oauth:token-type:jwt",
    subjectToken:assertion,
    scope:"https://www.googleapis.com/auth/cloud-platform"
  });
  if(typeof sts.access_token!=="string"||!sts.access_token)throw Error("Jeton STS absent.");
  const access=await safePost(fetchImpl,IAM_ROOT+encodeURIComponent(email)+":generateAccessToken",{
    scope:[SCOPE],
    lifetime:"900s"
  },{Authorization:"Bearer "+sts.access_token});
  if(typeof access.accessToken!=="string"||!access.accessToken)throw Error("Jeton de service Google absent.");
  return access.accessToken;
}

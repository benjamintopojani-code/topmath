/**
 * Top'Math — prototype de connecteur Google Sheets.
 * NE PAS IMPORTER dans les API de production avant revue IAM/RGPD.
 * Aucun secret, aucun jeton ni donnée réelle dans ce module.
 * Par défaut : lecture de la feuille fictive uniquement, écriture désactivée.
 */
const API = "https://sheets.googleapis.com/v4/spreadsheets/";
const TEST_RANGE = "'Feuille 1'!A1:B50";
const ID_PATTERN = /^[a-zA-Z0-9_-]{20,150}$/;

function configuration({ spreadsheetId, getAccessToken, fetchImpl, allowDemoWrite = false }) {
  if (!ID_PATTERN.test(String(spreadsheetId || ""))) {
    throw new Error("Identifiant de tableur de démonstration invalide.");
  }
  if (typeof getAccessToken !== "function" || typeof fetchImpl !== "function") {
    throw new Error("Une identité serveur et un transport explicites sont requis.");
  }
  return { spreadsheetId, getAccessToken, fetchImpl, allowDemoWrite };
}

async function request(config, url, method, body) {
  // La méthode choisie pour obtenir ce jeton doit être validée par l'administrateur.
  const token = await config.getAccessToken();
  if (typeof token !== "string" || token.length < 20) {
    throw new Error("Aucun jeton d'accès Google valide disponible.");
  }
  const opts = {
    method,
    headers: {
      Authorization: "Bearer " + token,
      Accept: "application/json",
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  };
  const response = await config.fetchImpl(url, opts);
  if (!response.ok) {
    // Ne jamais inclure le corps de la réponse Google : il peut être sensible.
    throw new Error("Google Sheets a refusé la requête (HTTP " + response.status + ").");
  }
  return response.json();
}

/** Lecture autorisée exclusivement sur le tableur fictif fourni côté serveur. */
export async function readDemoClasses(options) {
  const cfg = configuration(options);
  const url = API + encodeURIComponent(cfg.spreadsheetId) +
    "/values/" + encodeURIComponent(TEST_RANGE) + "?valueRenderOption=FORMATTED_VALUE";
  const data = await request(cfg, url, "GET");
  const values = Array.isArray(data?.values) ? data.values : [];
  if (values[0]?.[0] !== "ID_CLASSE" || values[0]?.[1] !== "NOM_CLASSE") {
    throw new Error("Colonnes inattendues dans la feuille fictive.");
  }
  return values.slice(1).map(row => ({
    id: String(row[0] || ""),
    name: String(row[1] || "")
  })).filter(row => row.id && row.name && row.id.startsWith("TEST"));
}

/**
 * Écriture fermée par défaut. Ne doit être utilisée que sur un tableur de test.
 * Aucun endpoint HTTP n'invoque cette fonction.
 */
export async function addDemoClass(options, { id, name }) {
  const cfg = configuration(options);
  if (cfg.allowDemoWrite !== true) throw new Error("Écriture de test désactivée.");
  if (!/^TEST[A-Z0-9_-]{1,28}$/.test(String(id))) throw new Error("ID de test requis.");
  if (!/^Classe fictive(?: [a-zA-Z0-9_-]{1,30})?$/.test(String(name))) {
    throw new Error("Nom de classe fictive requis.");
  }
  const url = API + encodeURIComponent(cfg.spreadsheetId) +
    "/values/" + encodeURIComponent("'Feuille 1'!A:B") +
    ":append?valueInputOption=RAW&insertDataOption=INSERT_ROWS";
  return request(cfg, url, "POST", { values: [[id, name]] });
}

import test from "node:test";
import assert from "node:assert/strict";
import worker from "./mes-classes-worker.mjs";

const endpoint = "https://demo.example/api/roster";
const header = ["ID_CLASSE", "NOM_CLASSE", "PHASE", "PRENOM_FICTIF", "NOM_FICTIF"];
const fakeRow = ["DEMO-1", "Observation Démo", "Observation", "Camille", "Exemple"];

test("Mes classes lit la feuille de test et regroupe les élèves par classe", async () => {
  const calls = [];
  const env = {
    GOOGLE_SHEETS: {
      fetch(url, options) {
        calls.push({ url, options });
        return Response.json({ values: [header, fakeRow] });
      },
    },
  };
  const response = await worker.fetch(new Request(endpoint + "?sheet=other"), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  const roster = await response.json();
  assert.equal(roster.source, "Google Sheets");
  assert.equal(roster.classes[0].name, fakeRow[1]);
  assert.equal(roster.students[0].first_name, fakeRow[3]);
  assert.equal(roster.students[0].class_id, roster.classes[0].id);
  assert.equal(calls.length, 1);
  assert.match(decodeURIComponent(calls[0].url), /\/values\/'TOPMATH_DEMO_CLASSES'!A1:E20$/);
  assert.deepEqual(calls[0].options, { redirect: "manual" });
});

test("l’aperçu ne renvoie aucune valeur étrangère aux données fictives", async () => {
  const env = {
    GOOGLE_SHEETS: {
      fetch() {
        return Response.json({
          values: [header, fakeRow, ["DEMO-1", "Observation Démo", "Observation", "Autre", "Personne"]],
        });
      },
    },
  };
  const response = await worker.fetch(new Request(endpoint), env);
  assert.equal(response.status, 502);
  assert.deepEqual(await response.json(), { ok: false, code: "demo_roster_unavailable" });
});

test("le Worker sert l’interface et refuse les écritures", async () => {
  const env = { ASSETS: { fetch: () => new Response("Mes classes") } };
  const home = await worker.fetch(new Request("https://demo.example/"), env);
  assert.equal(await home.text(), "Mes classes");
  const write = await worker.fetch(new Request(endpoint, { method: "POST" }), env);
  assert.equal(write.status, 405);
});

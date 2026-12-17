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
        if (decodeURIComponent(url).includes("TOPMATH_DEMO_AJOUT")) return new Response(null, { status: 400 });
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
  assert.equal(calls.length, 2);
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

test("l’ajout d’un élève exige le secret et peut être relancé sans doublon", async () => {
  const key = "a".repeat(64);
  const origin = "https://demo.example";
  let addition;
  let writes = 0;
  const env = {
    TOPMATH_DEMO_WRITE_KEY: key,
    DEMO_WRITE_ENABLED: "true",
    GOOGLE_SHEETS: {
      fetch(url, options) {
        assert.equal(options.redirect, "manual");
        if (url.endsWith(":batchUpdate")) {
          writes++;
          const { requests } = JSON.parse(options.body);
          assert.equal(requests[0].addSheet.properties.title, "TOPMATH_DEMO_AJOUT");
          assert.equal(requests[1].updateCells.start.sheetId, requests[0].addSheet.properties.sheetId);
          addition = requests[1].updateCells.rows.map(row => row.values.map(cell => cell.userEnteredValue.stringValue));
          assert.deepEqual(addition[1], ["DEMO-1", "Observation Démo", "Observation", "Lou", "Simulation"]);
          return Response.json({});
        }
        if (decodeURIComponent(url).includes("TOPMATH_DEMO_AJOUT")) {
          return addition ? Response.json({ values: addition }) : new Response(null, { status: 400 });
        }
        return Response.json({ values: [header, fakeRow] });
      },
    },
  };
  const add = (secret, requestOrigin = origin, bindings = env) => worker.fetch(new Request(origin + "/api/demo-student", {
    method: "POST",
    headers: { Authorization: "Bearer " + secret, Origin: requestOrigin },
  }), bindings);

  assert.equal((await add("incorrect")).status, 403);
  assert.equal((await add(key, "https://other.example")).status, 403);
  assert.equal((await add(key, origin, { ...env, DEMO_WRITE_ENABLED: "false" })).status, 503);
  assert.equal(writes, 0);

  const saved = await add(key);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).canAddDemoStudent, false);
  assert.equal((await add(key)).status, 200);
  assert.equal(writes, 1);
  const roster = await worker.fetch(new Request(endpoint), env).then(response => response.json());
  assert.deepEqual(roster.students.map(student => student.first_name), ["Camille", "Lou"]);
});

import test from "node:test";
import assert from "node:assert/strict";
import worker, { addAtelierDemoStudent } from "../experimental/sheets-roster-backend/mes-classes-worker.mjs";

const origin = "https://sheets-demo.example";
const header = ["ID_CLASSE", "NOM_CLASSE", "PHASE", "PRENOM_FICTIF", "NOM_FICTIF"];
const atelier = ["DEMO-2", "Atelier Démo", "Phase 2", "Lina", "Fictive"];

test("l’ajout interne est conservé dans le classeur de test et réapparaît sans doublon", async () => {
  let persisted;
  let writes = 0;
  const env = {
    DEMO_WRITE_ENABLED: "true",
    GOOGLE_SHEETS: { fetch(url, options) {
      assert.equal(options.redirect, "manual");
      if (url.endsWith(":batchUpdate")) {
        writes++;
        const { requests } = JSON.parse(options.body);
        assert.equal(requests[0].addSheet.properties.title, "TOPMATH_DEMO_AJOUT_ENSEIGNANT");
        persisted = requests[1].updateCells.rows.map(row => row.values.map(cell => cell.userEnteredValue.stringValue));
        assert.deepEqual(persisted[1], ["DEMO-2", "Atelier Démo", "Phase 2", "Mila", "Démonstration"]);
        return Response.json({});
      }
      if (url.includes("TOPMATH_DEMO_AJOUT_ENSEIGNANT")) {
        return persisted ? Response.json({ values: persisted }) : new Response(null, { status: 400 });
      }
      return Response.json({ values: [header, atelier] });
    } },
    ASSETS: { fetch() { return new Response(null, { status: 404 }); } },
  };
  const path = "/api/sheets-preview/atelier-student";
  assert.equal((await worker.fetch(new Request(origin + path, { method: "POST" }), env)).status, 404);
  assert.equal(writes, 0);
  assert.deepEqual(await addAtelierDemoStudent(env), { ok: true });
  assert.deepEqual(await addAtelierDemoStudent(env), { ok: true });
  assert.equal(writes, 1);
  const roster = await worker.fetch(new Request(origin + "/api/roster"), env).then(response => response.json());
  assert.deepEqual(roster.students.map(student => student.first_name), ["Lina", "Mila"]);
});

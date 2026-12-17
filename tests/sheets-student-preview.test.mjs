import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import { runInNewContext } from "node:vm";
import { createSessionCookie } from "../functions/_lib/auth.js";
import { rows, readEvaluations } from "../functions/_lib/demo-evaluations.js";
import { getEvaluations, seedDemoEvaluations } from "../experimental/sheets-roster-backend/mes-classes-worker.mjs";
import app from "../experimental/teacher-sheets-preview-worker.mjs";

const origin = "https://teacher-preview.example";
const code = "A1234BCD";
const fixture = {
  ok: true, source: "Google Sheets", year: { id: "demo", label: "2026–2027" },
  classes: [{ id: "DEMO-2", name: "Atelier Démo", phase: "Phase 2" }],
  students: [{ class_id: "DEMO-2", first_name: "Mila", last_name: "Démonstration" }],
};

function envForTest() {
  const sqlite = new DatabaseSync(":memory:");
  const salt = randomBytes(16);
  const digest = pbkdf2Sync(code, salt, 100000, 32, "sha256");
  let stored;
  let writes = 0;
  const sheets = {
    DEMO_WRITE_ENABLED: "true",
    GOOGLE_SHEETS: { fetch(url, options) {
      if (url.endsWith(":batchUpdate")) {
        assert.equal(options.method, "POST");
        const { requests } = JSON.parse(options.body);
        assert.equal(requests[0].addSheet.properties.title, "TOPMATH_DEMO_EVALUATIONS");
        stored = requests[1].updateCells.rows.map(row => row.values.map(cell => cell.userEnteredValue.stringValue));
        writes++;
        return Response.json({});
      }
      if (url.includes("TOPMATH_DEMO_AJOUT_ENSEIGNANT")) {
        return Response.json({ values: [
          ["ID_CLASSE", "NOM_CLASSE", "PHASE", "PRENOM_FICTIF", "NOM_FICTIF"],
          ["DEMO-2", "Atelier Démo", "Phase 2", "Mila", "Démonstration"],
        ] });
      }
      return stored ? Response.json({ values: stored }) : new Response(null, { status: 400 });
    } },
  };
  return {
    writes: () => writes,
    env: {
      TOPMATH_SHEETS_PREVIEW: "1",
      TOPMATH_SESSION_SECRET: "test".repeat(12),
      TOPMATH_SHEETS_STUDENT_HASH: ["pbkdf2-sha256", 100000, salt.toString("base64url"), digest.toString("base64url")].join("$"),
      TOPMATH_SHEETS_DEMO: { fetch: () => Response.json(fixture) },
      TOPMATH_SHEETS_WRITE: {
        seedDemoEvaluations: () => seedDemoEvaluations(sheets),
        readDemoEvaluations: () => getEvaluations(sheets.GOOGLE_SHEETS),
      },
      DB: { prepare(sql) {
        const statement = sqlite.prepare(sql);
        const query = params => ({
          first: async () => statement.get(...params),
          run: async () => statement.run(...params),
        });
        return { ...query([]), bind: (...params) => query(params) };
      } },
    },
  };
}

test("les sessions élève et enseignant restituent les trois dates Google Sheets dans la fiche officielle", async () => {
  const { env, writes } = envForTest();
  const teacher = (await createSessionCookie(env, "prof", "teacher")).split(";")[0];
  const get = (path, cookie) => app.fetch(new Request(origin + path, { headers: cookie ? { Cookie: cookie } : {} }), env);
  const post = (path, body, cookie) => app.fetch(new Request(origin + path, {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json", ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  }), env);

  const seedPath = "/api/sheets-preview/evaluations";
  assert.equal((await post(seedPath, {})).status, 401);
  assert.equal((await post(seedPath, {}, teacher)).status, 200);
  assert.equal((await post(seedPath, {}, teacher)).status, 200);
  assert.equal(writes(), 1);
  assert.equal((await post("/api/student-login", { code: "WRONG123" })).status, 401);
  const login = await post("/api/student-login", { code });
  assert.equal(login.status, 200);
  const schoolDates = ["05/10/26", "09/11/26", "07/12/26"];
  assert.deepEqual((await login.json()).student.progress.N201, [schoolDates, "Validé"]);
  const student = login.headers.get("Set-Cookie").split(";")[0];
  assert.equal((await get("/api/pedagogy", student)).status, 403);
  assert.equal((await post(seedPath, {}, student)).status, 403);
  assert.equal((await get("/api/student-profile", teacher)).status, 403);
  const restored = await get("/api/student-profile", student).then(response => response.json());
  assert.deepEqual(restored.student.progress.N201, [schoolDates, "Validé"]);

  const teacherData = await get("/api/pedagogy", teacher).then(response => response.json());
  assert.deepEqual(teacherData.evaluations, readEvaluations(rows));

  const html = await readFile(new URL("../enseignant.html", import.meta.url), "utf8");
  const section = (start, end) => html.slice(html.indexOf(start), html.indexOf(end, html.indexOf(start) + 1));
  const excerpts = [
    section("function normalizeCompetencyDates(", "function syncEnrollmentProgress("),
    section("function isoToFrShort(", "function isoToFrLong("),
    section("function d1ProgressForStudent(", "function pedagogicalClasses("),
    section("function officialTemplateKey(", "function previewOverlayElement("),
  ].join("\n");
  const pdf = runInNewContext(excerpts + '\nbuildDynamicOfficialPdfBlob("demo-mila");', {
    D1_PEDAGOGICAL_ROSTER: teacherData, Blob, Uint8Array, TextEncoder, atob,
    getSchoolState: () => ({ active: teacherData.year.label }),
  });
  assert.equal(pdf.type, "application/pdf");
  const contents = Buffer.from(await pdf.arrayBuffer()).toString("latin1");
  assert.match(contents, /\/Count 4/);
  assert.match(contents, /\(Mila\)/);
  for (const date of schoolDates) assert.ok(contents.includes("(" + date + ")"));
});

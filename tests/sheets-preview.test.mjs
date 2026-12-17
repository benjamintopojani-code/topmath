import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";
import { createSessionCookie } from "../functions/_lib/auth.js";
import { onRequestGet as readPedagogy } from "../functions/api/pedagogy.js";
import { onRequest as middleware } from "../functions/_middleware.js";
import { onRequest as teacherPage } from "../functions/enseignant.js";

const origin = "https://topmath-preview.example";
const env = { TOPMATH_SHEETS_PREVIEW: "1", TOPMATH_SESSION_SECRET: "test".repeat(12) };
const fixture = {
  ok: true, source: "Google Sheets", year: { id: "demo", label: "2026–2027" },
  classes: [{ id: "DEMO-1", name: "Observation Démo", phase: "Observation" }],
  students: [{ student_id: '["not","an","html","id"]', class_id: "DEMO-1", first_name: "Lou", last_name: "Simulation" }],
};

async function load(path, options = {}, bindings = env) {
  const request = new Request(origin + path, options);
  const context = { request, env: bindings, next: () => readPedagogy(context) };
  return middleware(context);
}

test("un enseignant consulte les élèves fictifs dans la route de l’espace enseignant", async () => {
  const cookie = (await createSessionCookie(env, "prof", "teacher")).split(";")[0];
  const bindings = {
    ...env,
    TOPMATH_SHEETS_DEMO: { fetch(url) {
      assert.equal(new URL(url).pathname, "/api/roster");
      return Response.json(fixture);
    } },
    DB: { prepare() { assert.fail("Le test ne doit pas interroger D1"); } },
  };
  const response = await load("/api/pedagogy", { headers: { Cookie: cookie } }, bindings);
  assert.equal(response.status, 200);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  const data = await response.json();
  assert.equal(data.source, "Google Sheets");
  assert.equal(data.students[0].student_id, "demo-lou");
  assert.equal(data.students[0].class_name, "Observation Démo");
});

test("l’aperçu conserve l’authentification et bloque les opérations hors du test", async () => {
  const teacher = (await createSessionCookie(env, "prof", "teacher")).split(";")[0];
  const student = (await createSessionCookie(env, "demo-lou", "student")).split(";")[0];
  assert.equal((await load("/api/pedagogy")).status, 401);
  assert.equal((await load("/api/pedagogy", { headers: { Cookie: student } })).status, 403);
  assert.equal((await load("/api/student-manage", {
    method: "POST",
    headers: { Cookie: teacher, Origin: origin, "Content-Type": "application/json" },
  })).status, 404);
  assert.equal((await load("/api/pedagogy", { headers: { Cookie: teacher } })).status, 502);
});

test("le mode de développement refuse tout élève hors des données fictives", async () => {
  const response = await readPedagogy({
    env: { ...env, TOPMATH_SHEETS_DEMO: { fetch: () => Response.json({
      ...fixture, students: [{ class_id: "DEMO-1", first_name: "Autre", last_name: "Élève" }],
    }) } },
  });
  assert.equal(response.status, 502);
});

test("les vrais écrans enseignant chargent les classes de test uniquement en mode aperçu", async () => {
  const html = await readFile(new URL("../enseignant.html", import.meta.url), "utf8");
  const next = () => new Response(html, { headers: { "Content-Type": "text/html" } });
  const preview = await teacherPage({ env, next });
  const previewHtml = await preview.text();
  assert.equal(preview.status, 200);
  assert.match(previewHtml, /Google Sheets · données fictives/);
  assert.match(previewHtml, /Chargement du classeur de test/);
  assert.match(previewHtml, /id="classDashboardStudents"/);
  for (const [, script] of previewHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
    assert.doesNotThrow(() => new Script(script));
  }
  const ordinaryHtml = await (await teacherPage({ env: {}, next })).text();
  assert.doesNotMatch(ordinaryHtml, /Chargement du classeur de test/);
});

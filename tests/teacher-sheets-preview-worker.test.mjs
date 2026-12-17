import { readFile } from "node:fs/promises";
import test from "node:test";
import assert from "node:assert/strict";
import { createSessionCookie } from "../functions/_lib/auth.js";
import worker from "../experimental/teacher-sheets-preview-worker.mjs";

const origin = "https://teacher-preview.example";
const env = {
  TOPMATH_SHEETS_PREVIEW: "1",
  TOPMATH_SESSION_SECRET: "test".repeat(12),
  TOPMATH_SHEETS_DEMO: {
    fetch: () => Response.json({
      ok: true, source: "Google Sheets", year: { id: "demo", label: "2026–2027" },
      classes: [{ id: "DEMO-1", name: "Observation Démo", phase: "Observation" }],
      students: [{ class_id: "DEMO-1", first_name: "Lou", last_name: "Simulation" }],
    }),
  },
  ASSETS: { async fetch(request) {
    assert.equal(new URL(request.url).pathname, "/enseignant.html");
    return new Response(await readFile(new URL("../enseignant.html", import.meta.url)), {
      headers: { "Content-Type": "text/html" },
    });
  } },
};

test("le Worker isolé ouvre le vrai écran enseignant sans servir d’autres pages", async () => {
  const request = path => new Request(origin + path);
  assert.equal((await worker.fetch(request("/"), env)).headers.get("Location"), origin + "/enseignant");
  const teacher = await worker.fetch(request("/enseignant"), env);
  assert.equal(teacher.status, 200);
  assert.match(await teacher.text(), /Chargement du classeur de test/);
  for (const path of ["/enseignant.html", "/administratif", "/api/roster", "/api/student-manage"]) {
    assert.equal((await worker.fetch(request(path), env)).status, 404);
  }
  assert.equal((await worker.fetch(request("/"), { ...env, TOPMATH_SHEETS_PREVIEW: "" })).status, 503);
});

test("l’API du Worker isolé requiert une session enseignant", async () => {
  const url = origin + "/api/pedagogy";
  assert.equal((await worker.fetch(new Request(url), env)).status, 401);
  const cookie = (await createSessionCookie(env, "prof", "teacher")).split(";")[0];
  const response = await worker.fetch(new Request(url, { headers: { Cookie: cookie } }), env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).students[0].student_id, "demo-lou");
});

test("seul un enseignant connecté peut déclencher l’ajout de test depuis cet aperçu", async () => {
  let additions = 0;
  const bindings = {
    ...env,
    TOPMATH_SHEETS_WRITE: { async addAtelierDemoStudent() { additions++; return { ok: true }; } },
  };
  const add = (cookie, requestOrigin = origin) => worker.fetch(new Request(origin + "/api/sheets-preview/atelier-student", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: requestOrigin, Cookie: cookie ?? "" },
    body: "{}",
  }), bindings);
  const teacher = (await createSessionCookie(env, "prof", "teacher")).split(";")[0];
  const student = (await createSessionCookie(env, "demo-lou", "student")).split(";")[0];
  assert.equal((await add()).status, 401);
  assert.equal((await add(student)).status, 403);
  assert.equal((await add(teacher, "https://another.example")).status, 403);
  assert.equal(additions, 0);
  assert.equal((await add(teacher)).status, 200);
  assert.equal(additions, 1);
});

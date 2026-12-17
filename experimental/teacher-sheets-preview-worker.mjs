import { onRequest as middleware } from "../functions/_middleware.js";
import { onRequest as renderTeacher } from "../functions/enseignant.js";
import { onRequestGet as readPedagogy } from "../functions/api/pedagogy.js";
import { onRequestGet as readSession } from "../functions/api/auth/session.js";
import { onRequestPost as teacherLogin } from "../functions/api/auth/teacher-login.js";
import { onRequestPost as logout } from "../functions/api/auth/logout.js";
import { jsonResponse } from "../functions/_lib/auth.js";
import { loginDemoStudent, readDemoStudent, previewStudentHtml } from "./sheets-student-preview.mjs";

async function addAtelierStudent({ env }) {
  if (!env.TOPMATH_SHEETS_WRITE) {
    return jsonResponse({ ok: false, error: "Écriture de test indisponible." }, 503);
  }
  try {
    const result = await env.TOPMATH_SHEETS_WRITE.addAtelierDemoStudent();
    if (result?.ok !== true) throw new Error("Unconfirmed test write");
    return jsonResponse({ ok: true });
  } catch {
    return jsonResponse({ ok: false, error: "L’ajout dans Google Sheets n’a pas pu être vérifié." }, 502);
  }
}

const handlers = new Map([
  ["GET /api/pedagogy", readPedagogy],
  ["POST /api/sheets-preview/atelier-student", addAtelierStudent],
  ["POST /api/sheets-preview/evaluations", async ({ env }) => {
    try {
      const result = await env.TOPMATH_SHEETS_WRITE.seedDemoEvaluations();
      if (result?.ok !== true) throw new Error("Unconfirmed demo evaluations");
      return jsonResponse({ ok: true });
    } catch {
      return jsonResponse({ ok: false, error: "Dates de test indisponibles." }, 502);
    }
  }],
  ["POST /api/student-login", loginDemoStudent],
  ["GET /api/student-profile", readDemoStudent],
  ["GET /api/auth/session", readSession],
  ["POST /api/auth/teacher-login", teacherLogin],
  ["POST /api/auth/logout", logout],
]);

const styles = new Set(["/tech-premium.css", "/topmath-enseignant-theme.css", "/topmath-eleve-theme.css"]);

export default {
  async fetch(request, env) {
    if (env.TOPMATH_SHEETS_PREVIEW !== "1" || !env.TOPMATH_SHEETS_DEMO) {
      return new Response("Aperçu Google Sheets indisponible.", { status: 503 });
    }
    const url = new URL(request.url);
    if (url.pathname === "/" && request.method === "GET") {
      return Response.redirect(new URL("/enseignant", url), 302);
    }
    if (url.pathname === "/enseignant" && request.method === "GET") {
      return renderTeacher({
        request,
        env,
        next: () => env.ASSETS.fetch(new Request(new URL("/enseignant.html", url))),
      });
    }
    if (styles.has(url.pathname) && request.method === "GET") {
      return env.ASSETS.fetch(request);
    }
    if (url.pathname === "/eleve" && request.method === "GET" && env.TOPMATH_SHEETS_STUDENT_HASH) {
      try {
        const page = await env.ASSETS.fetch(new Request(new URL("/eleve.html", url)));
        if (!page.ok) return new Response("Aperçu élève indisponible.", { status: 503 });
        return new Response(previewStudentHtml(await page.text()), {
          headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        });
      } catch {
        return new Response("Aperçu élève indisponible.", { status: 503 });
      }
    }
    const action = handlers.get(request.method + " " + url.pathname);
    if (!action) return new Response("Page indisponible dans cet aperçu.", { status: 404 });
    const context = { request, env, next: () => action(context) };
    return middleware(context);
  },
};

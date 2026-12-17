import { onRequest as middleware } from "../functions/_middleware.js";
import { onRequest as renderTeacher } from "../functions/enseignant.js";
import { onRequestGet as readPedagogy } from "../functions/api/pedagogy.js";
import { onRequestGet as readSession } from "../functions/api/auth/session.js";
import { onRequestPost as teacherLogin } from "../functions/api/auth/teacher-login.js";
import { onRequestPost as logout } from "../functions/api/auth/logout.js";
import { jsonResponse } from "../functions/_lib/auth.js";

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
  ["GET /api/auth/session", readSession],
  ["POST /api/auth/teacher-login", teacherLogin],
  ["POST /api/auth/logout", logout],
]);

const styles = new Set(["/tech-premium.css", "/topmath-enseignant-theme.css"]);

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
    const action = handlers.get(request.method + " " + url.pathname);
    if (!action) return new Response("Page indisponible dans cet aperçu.", { status: 404 });
    const context = { request, env, next: () => action(context) };
    return middleware(context);
  },
};

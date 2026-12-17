import { onRequest as middleware } from "../functions/_middleware.js";
import { onRequest as renderTeacher } from "../functions/enseignant.js";
import { onRequestGet as readPedagogy } from "../functions/api/pedagogy.js";
import { onRequestGet as readSession } from "../functions/api/auth/session.js";
import { onRequestPost as teacherLogin } from "../functions/api/auth/teacher-login.js";
import { onRequestPost as logout } from "../functions/api/auth/logout.js";

const handlers = new Map([
  ["GET /api/pedagogy", readPedagogy],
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

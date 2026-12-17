import { createSessionCookie, jsonResponse, verifyTeacherPassword } from "../functions/_lib/auth.js";
import { checkLoginLimit, recordLoginFailure, clearSuccessfulLogin, limitedResponse } from "../functions/_lib/login-limit.js";
import { fetchSheetsPreview } from "../functions/_lib/sheets-preview.js";
import { competency, studentId } from "../functions/_lib/demo-evaluations.js";

async function profile(env, subject) {
  if (subject !== studentId) return null;
  const roster = await fetchSheetsPreview(env.TOPMATH_SHEETS_DEMO, env.TOPMATH_SHEETS_WRITE);
  const student = roster.students.find(row => row.student_id === subject);
  if (!student) return null;
  const dates = ["", "", ""];
  for (const row of roster.evaluations) {
    if (row.student_id !== subject) continue;
    const [year, month, day] = row.evaluation_date.split("-");
    dates[row.evaluation_no - 1] = day + "/" + month + "/" + year.slice(-2);
  }
  const count = dates.filter(Boolean).length;
  return {
    id: student.student_id,
    first_name: student.first_name,
    last_name: student.last_name,
    class_name: student.class_name,
    phase: student.phase,
    school_year: roster.year.label,
    progress: count ? { [competency.code]: [dates, count === 3 ? "Validé" : "En cours"] } : {},
  };
}

export async function loginDemoStudent({ request, env }) {
  if (!env.TOPMATH_SHEETS_STUDENT_HASH) return jsonResponse({ ok: false }, 503);
  const body = await request.json().catch(() => null);
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!/^[A-Z0-9]{8}$/.test(code)) return jsonResponse({ ok: false, error: "Code de test incorrect." }, 401);
  try {
    const limit = await checkLoginLimit(env, request, "student", code);
    if (limit.blocked) return limitedResponse(jsonResponse, limit.retryAfter);
    if (!await verifyTeacherPassword(code, env.TOPMATH_SHEETS_STUDENT_HASH)) {
      await recordLoginFailure(env, limit.buckets);
      return jsonResponse({ ok: false, error: "Code de test incorrect." }, 401);
    }
    const student = await profile(env, studentId);
    if (!student) return jsonResponse({ ok: false, error: "Élève fictif indisponible." }, 503);
    await clearSuccessfulLogin(env, limit.buckets);
    const cookie = await createSessionCookie(env, studentId, "student");
    return jsonResponse({ ok: true, student }, 200, { "Set-Cookie": cookie });
  } catch {
    return jsonResponse({ ok: false, error: "Connexion de test indisponible." }, 503);
  }
}

export async function readDemoStudent({ data, env }) {
  try {
    const student = await profile(env, data?.auth?.sub);
    return student ? jsonResponse({ ok: true, student })
      : jsonResponse({ ok: false, error: "Élève fictif introuvable." }, 404);
  } catch {
    return jsonResponse({ ok: false, error: "Classeur de test indisponible." }, 502);
  }
}

export function previewStudentHtml(html) {
  const personalSeed = /^const SEED_STUDENTS=.+;$/m;
  if (!personalSeed.test(html) || !html.includes("progress:{},results:[]};")) {
    throw new Error("Missing student preview markers");
  }
  return html.replace(personalSeed, "const SEED_STUDENTS={};")
    .replace("progress:{},results:[]};", "progress:student.progress||{},results:[]};");
}

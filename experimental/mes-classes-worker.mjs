const spreadsheetId = "1CXktuHSUgLPTnM4X3lSbfQ0N_SP4GnzoRA6dfBPHUQ0";
const range = "'TOPMATH_DEMO_CLASSES'!A1:E20";
const columns = ["ID_CLASSE", "NOM_CLASSE", "PHASE", "PRENOM_FICTIF", "NOM_FICTIF"];
const demoRows = new Set([
  JSON.stringify(["DEMO-1", "Observation Démo", "Observation", "Camille", "Exemple"]),
  JSON.stringify(["DEMO-1", "Observation Démo", "Observation", "Noé", "Démo"]),
  JSON.stringify(["DEMO-2", "Atelier Démo", "Phase 2", "Lina", "Fictive"]),
]);

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}

export function previewRoster(values) {
  const [header, ...rows] = values;
  if (JSON.stringify(header) !== JSON.stringify(columns)) {
    throw new Error("invalid_demo_header");
  }
  const classes = new Map();
  const students = [];
  const seen = new Set();

  for (const row of rows) {
    if (row.length === 0) continue;
    const key = JSON.stringify(row);
    if (!demoRows.has(key) || seen.has(key)) {
      throw new Error("invalid_demo_row");
    }
    seen.add(key);
    const [classId, name, phase, firstName, lastName] = row;
    classes.set(classId, { id: classId, name, phase, track: null });
    students.push({
      student_id: key,
      class_id: classId,
      class_name: name,
      phase,
      first_name: firstName,
      last_name: lastName,
    });
  }

  return {
    ok: true,
    source: "Google Sheets",
    year: { id: "demo", label: "2026–2027" },
    classes: [...classes.values()],
    students,
  };
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname !== "/api/roster") return env.ASSETS.fetch(request);
    if (request.method !== "GET") return json({ ok: false }, 405);
    try {
      const url = "https://sheets.googleapis.com/v4/spreadsheets/" + spreadsheetId + "/values/" +
        encodeURIComponent(range);
      const response = await env.GOOGLE_SHEETS.fetch(url, { redirect: "manual" });
      if (!response.ok) return json({ ok: false, code: "demo_sheet_unavailable" }, 502);
      const { values } = await response.json();
      return json(previewRoster(values));
    } catch {
      return json({ ok: false, code: "demo_roster_unavailable" }, 502);
    }
  },
};

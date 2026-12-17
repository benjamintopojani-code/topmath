import { rows as evaluationRows, evaluationSheetId, evaluationTab, readEvaluations } from "../../functions/_lib/demo-evaluations.js";

const spreadsheet = "https://sheets.googleapis.com/v4/spreadsheets/1CXktuHSUgLPTnM4X3lSbfQ0N_SP4GnzoRA6dfBPHUQ0";
const rosterRange = "'TOPMATH_DEMO_CLASSES'!A1:E20";
const columns = ["ID_CLASSE", "NOM_CLASSE", "PHASE", "PRENOM_FICTIF", "NOM_FICTIF"];
const observationAddition = {
  title: "TOPMATH_DEMO_AJOUT",
  id: 1742113390,
  row: ["DEMO-1", "Observation Démo", "Observation", "Lou", "Simulation"],
};
const atelierAddition = {
  title: "TOPMATH_DEMO_AJOUT_ENSEIGNANT",
  id: 1742113391,
  row: ["DEMO-2", "Atelier Démo", "Phase 2", "Mila", "Démonstration"],
};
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

export function previewRoster(values, additions = []) {
  const [header, ...rows] = values;
  if (JSON.stringify(header) !== JSON.stringify(columns)) {
    throw new Error("invalid_demo_header");
  }
  const classes = new Map();
  const students = [];
  const seen = new Set();

  for (const row of [...rows, ...additions]) {
    if (row.length === 0) continue;
    const key = JSON.stringify(row);
    if ((!demoRows.has(key) && !additions.includes(row)) || seen.has(key)) {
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

function readRange(google, range) {
  return google.fetch(spreadsheet + "/values/" + encodeURIComponent(range), { redirect: "manual" });
}

async function readAddition(google, entry) {
  const response = await readRange(google, "'" + entry.title + "'!A1:E2");
  if (response.status === 400) return false;
  if (!response.ok) throw new Error("addition_read_failed");
  const { values } = await response.json();
  if (JSON.stringify(values) !== JSON.stringify([columns, entry.row])) {
    throw new Error("invalid_addition_tab");
  }
  return true;
}

async function addDemoStudent(google, entry) {
  const response = await google.fetch(spreadsheet + ":batchUpdate", {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      requests: [
        { addSheet: { properties: { title: entry.title, sheetId: entry.id } } },
        { updateCells: {
          start: { sheetId: entry.id, rowIndex: 0, columnIndex: 0 },
          rows: [columns, entry.row].map(row => ({
            values: row.map(stringValue => ({ userEnteredValue: { stringValue } })),
          })),
          fields: "userEnteredValue",
        } },
      ],
    }),
  });
  // A concurrent request may have already created the tab. Verify its exact contents.
  if ((!response.ok && response.status !== 400) || !await readAddition(google, entry)) {
    throw new Error("addition_write_failed");
  }
}

export async function addAtelierDemoStudent(env) {
  if (env.DEMO_WRITE_ENABLED !== "true") throw new Error("demo_write_disabled");
  const google = env.GOOGLE_SHEETS;
  const response = await readRange(google, rosterRange);
  if (!response.ok) throw new Error("demo_sheet_unavailable");
  const { values } = await response.json();
  if (!previewRoster(values).classes.some(classroom => classroom.id === atelierAddition.row[0])) {
    throw new Error("demo_class_missing");
  }
  if (!await readAddition(google, atelierAddition)) await addDemoStudent(google, atelierAddition);
  return { ok: true };
}

export async function getEvaluations(google) {
  const response = await readRange(google, "'" + evaluationTab + "'!A1:D4");
  if (response.status === 400) return [];
  if (!response.ok) throw new Error("Demo evaluations unavailable");
  return readEvaluations((await response.json()).values);
}

export async function seedDemoEvaluations(env) {
  if (env.DEMO_WRITE_ENABLED !== "true") throw new Error("demo_write_disabled");
  const google = env.GOOGLE_SHEETS;
  if (!await readAddition(google, atelierAddition)) throw new Error("demo_student_missing");
  if ((await getEvaluations(google)).length) return { ok: true };
  const response = await google.fetch(spreadsheet + ":batchUpdate", {
    method: "POST",
    redirect: "manual",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [
      { addSheet: { properties: { title: evaluationTab, sheetId: evaluationSheetId } } },
      { updateCells: {
        start: { sheetId: evaluationSheetId, rowIndex: 0, columnIndex: 0 },
        rows: evaluationRows.map(row => ({
          values: row.map(stringValue => ({ userEnteredValue: { stringValue } })),
        })),
        fields: "userEnteredValue",
      } },
    ] }),
  });
  if ((!response.ok && response.status !== 400) || !(await getEvaluations(google)).length) {
    throw new Error("Demo evaluations could not be verified");
  }
  return { ok: true };
}

async function canWrite(request, secret) {
  const authorization = request.headers.get("Authorization");
  if (request.headers.get("Origin") !== new URL(request.url).origin ||
      !authorization?.startsWith("Bearer ") || authorization.length > 200) return false;
  const encode = new TextEncoder();
  const expected = new Uint8Array(await crypto.subtle.digest("SHA-256", encode.encode(secret)));
  const actual = new Uint8Array(await crypto.subtle.digest("SHA-256", encode.encode(authorization.slice(7))));
  let difference = 0;
  for (let index = 0; index < expected.length; index++) difference |= expected[index] ^ actual[index];
  return difference === 0;
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    const writing = pathname === "/api/demo-student";
    if (!writing && pathname !== "/api/roster") return env.ASSETS.fetch(request);
    if (request.method !== (writing ? "POST" : "GET")) return json({ ok: false }, 405);

    const writeEnabled = env.DEMO_WRITE_ENABLED === "true" && /^[a-f0-9]{64}$/.test(env.TOPMATH_DEMO_WRITE_KEY ?? "");
    if (writing && !writeEnabled) return json({ ok: false, code: "demo_write_disabled" }, 503);
    if (writing && !await canWrite(request, env.TOPMATH_DEMO_WRITE_KEY)) {
      return json({ ok: false, code: "demo_write_forbidden" }, 403);
    }

    try {
      const google = env.GOOGLE_SHEETS;
      const response = await readRange(google, rosterRange);
      if (!response.ok) return json({ ok: false, code: "demo_sheet_unavailable" }, 502);
      const { values } = await response.json();
      const roster = previewRoster(values);
      const hasObservation = roster.classes.some(classroom => classroom.id === observationAddition.row[0]);
      const hasAtelier = roster.classes.some(classroom => classroom.id === atelierAddition.row[0]);
      let added = hasObservation && await readAddition(google, observationAddition);
      const atelierAdded = hasAtelier && await readAddition(google, atelierAddition);
      if (writing && !hasObservation) return json({ ok: false, code: "demo_class_missing" }, 409);
      if (writing && !added) {
        await addDemoStudent(google, observationAddition);
        added = true;
      }
      const additions = [
        ...(added ? [observationAddition.row] : []),
        ...(atelierAdded ? [atelierAddition.row] : []),
      ];
      return json({ ...previewRoster(values, additions), canAddDemoStudent: writeEnabled && hasObservation && !added });
    } catch {
      return json({ ok: false, code: "demo_roster_unavailable" }, 502);
    }
  },
};

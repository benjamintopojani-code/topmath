import { competency, readEvaluations, rows, studentId } from "./demo-evaluations.js";

const demoClasses = new Map([
  ["DEMO-1", { name: "Observation Démo", phase: "Observation" }],
  ["DEMO-2", { name: "Atelier Démo", phase: "Phase 2" }],
]);

const demoStudents = [
  ["DEMO-1", "Camille", "Exemple", "demo-camille"],
  ["DEMO-1", "Noé", "Démo", "demo-noe"],
  ["DEMO-2", "Lina", "Fictive", "demo-lina"],
  ["DEMO-1", "Lou", "Simulation", "demo-lou"],
  ["DEMO-2", "Mila", "Démonstration", "demo-mila"],
];

export function isSheetsPreview(env) {
  return env?.TOPMATH_SHEETS_PREVIEW === "1";
}

export async function fetchSheetsPreview(binding, evaluationBinding) {
  if (!binding) throw new Error("Missing test service binding");
  const response = await binding.fetch("https://topmath-sheets-demo.internal/api/roster");
  if (!response.ok) throw new Error("Test roster unavailable");
  const roster = await response.json();
  if (roster.ok !== true || roster.source !== "Google Sheets" ||
      roster.year?.id !== "demo" || roster.year?.label !== "2026–2027" ||
      !Array.isArray(roster.classes) || !Array.isArray(roster.students)) {
    throw new Error("Invalid test roster");
  }

  const classes = new Map();
  for (const row of roster.classes) {
    const expected = demoClasses.get(row.id);
    if (!expected || row.name !== expected.name || row.phase !== expected.phase || classes.has(row.id)) {
      throw new Error("Unexpected class in test roster");
    }
    classes.set(row.id, { id: row.id, ...expected, track: "NORMAL" });
  }

  const students = new Map();
  for (const row of roster.students) {
    const classroom = classes.get(row.class_id);
    const match = demoStudents.find(([classId, first, last]) =>
      classId === row.class_id && first === row.first_name && last === row.last_name);
    if (!classroom || !match || students.has(match[3])) {
      throw new Error("Unexpected pupil in test roster");
    }
    const [class_id, first_name, last_name, student_id] = match;
    students.set(student_id, {
      student_id, first_name, last_name, class_id,
      class_name: classroom.name, phase: classroom.phase, track: classroom.track,
    });
  }

  const incoming = students.has(studentId) && evaluationBinding
    ? await evaluationBinding.readDemoEvaluations()
    : [];
  const evaluations = incoming.length ? readEvaluations([rows[0], ...incoming.map(row => [
    row.student_id, row.code, String(row.evaluation_no), row.evaluation_date,
  ])]) : [];

  return {
    ok: true,
    source: "Google Sheets",
    year: { id: "demo", label: "2026–2027" },
    classes: [...classes.values()],
    students: [...students.values()],
    competencies: evaluations.length ? [competency] : [],
    evaluations,
    schedules: [],
    exceptions: [],
  };
}

export function previewTeacherHtml(html, writeEnabled = false, studentEnabled = false) {
  const marker = "    // Mes classes est le noyau";
  if (!html.includes(marker)) throw new Error("Missing teacher initialization");
  const style = `<style>
    #teacherApp .topbar-inner a, #teacherApp .settings-wrap,
    #teacherApp .teacher-menu:not(:first-child),
    #teacherApp .tabs [data-tab]:not([data-tab="classes"]),
    #teacherApp #openAdministrative, #teacherApp .class-options-wrap,
    #teacherApp #studentDashboardStats,
    #teacherApp #studentDashboardTabs [data-student-tab]:not([data-student-tab="official"]),
    #teacherApp .student-mini-stats,
    #teacherApp .student-summary-grid .summary-stat:not(:first-child) { display:none !important }
  </style>`;
  return html.replace("</head>", style + "</head>")
    .replace("renderPedagogicalStudent('overview');", "renderPedagogicalStudent('official');")
    .replace("const year=getSchoolState().active||'';", "const year=pedagogicalYearLabel();")
    .replaceAll("D1 lecture seule :", "Google Sheets · test :")
    .replace(marker, `
    const label = document.getElementById('classesYearLabel');
    label.textContent = 'Chargement du classeur de test…';
    fetch('/api/pedagogy', {cache:'no-store'}).then(async response => {
      if (!response.ok) throw new Error('Classeur de test indisponible');
      const roster = await response.json();
      if (!roster.ok || roster.source !== 'Google Sheets') throw new Error('Classeur de test indisponible');
      D1_PEDAGOGICAL_ROSTER = roster;
      renderClasses();
      if (${studentEnabled} && roster.students.some(student => student.student_id === 'demo-mila') &&
          !roster.evaluations.length) {
        const initialize = document.createElement('button');
        initialize.type = 'button';
        initialize.className = 'secondary';
        initialize.textContent = 'Préparer les trois dates fictives de Mila';
        const feedback = document.createElement('p');
        feedback.setAttribute('role','status');
        document.getElementById('classesHomeView').append(initialize, feedback);
        initialize.onclick = async () => {
          initialize.disabled = true;
          try {
            const result = await fetch('/api/sheets-preview/evaluations', {
              method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'
            });
            if (!result.ok) throw new Error('Dates non confirmées');
            location.reload();
          } catch {
            feedback.textContent = 'Impossible de préparer les dates de test.';
            initialize.disabled = false;
          }
        };
      }
      if (${writeEnabled} && roster.classes.some(classroom => classroom.id === 'DEMO-2') &&
          !roster.students.some(student => student.student_id === 'demo-mila')) {
        const home = document.getElementById('classesHomeView');
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'secondary';
        button.textContent = 'Ajouter Mila Démonstration à Atelier Démo';
        const feedback = document.createElement('p');
        feedback.setAttribute('role', 'status');
        home.append(button, feedback);
        button.onclick = async () => {
          button.disabled = true;
          feedback.textContent = 'Enregistrement dans Google Sheets…';
          try {
            const write = await fetch('/api/sheets-preview/atelier-student', {
              method:'POST', headers:{'Content-Type':'application/json'}, body:'{}'
            });
            if (!write.ok) throw new Error('Écriture indisponible');
            const refresh = await fetch('/api/pedagogy', {cache:'no-store'});
            const data = await refresh.json();
            if (!refresh.ok || !data.ok || !data.students.some(student => student.student_id === 'demo-mila')) {
              throw new Error('Écriture non confirmée');
            }
            D1_PEDAGOGICAL_ROSTER = data;
            renderClasses();
            feedback.textContent = 'Mila Démonstration apparaît dans Atelier Démo après relecture de Google Sheets.';
            button.remove();
          } catch {
            feedback.textContent = 'Ajout non confirmé. Tu peux réessayer.';
            button.disabled = false;
          }
        };
      }
    }).catch(() => {
      label.textContent = 'Classeur de test indisponible. Recharge la page pour réessayer.';
    });
    return;
` + marker)
    .replaceAll("• D1 lecture seule", "• Google Sheets · test")
    .replaceAll("' • D1'", "' • Google Sheets · test'")
    .replace("D1_PEDAGOGICAL_ROSTER?'D1':", "D1_PEDAGOGICAL_ROSTER?'Google Sheets · données fictives':")
    .replace("Synchronisé avec Cloudflare D1", "Synchronisé avec Google Sheets");
}

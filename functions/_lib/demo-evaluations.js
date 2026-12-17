export const evaluationTab = "TOPMATH_DEMO_EVALUATIONS";
export const evaluationSheetId = 1742113392;
export const competency = {
  id: "demo-normal-p2-n201", track: "NORMAL", phase: 2, code: "N201",
  label: "Lire tout nombre composé de 7 à 9 chiffres",
};
export const studentId = "demo-mila";
export const rows = [
  ["ID_ELEVE", "COMPETENCE", "PASSAGE", "DATE"],
  [studentId, competency.code, "1", "2026-10-05"],
  [studentId, competency.code, "2", "2026-11-09"],
  [studentId, competency.code, "3", "2026-12-07"],
];

export function readEvaluations(values) {
  if (JSON.stringify(values) !== JSON.stringify(rows)) throw new Error("Invalid demo evaluations");
  return values.slice(1).map(([student_id, code, number, evaluation_date]) => ({
    student_id, code, evaluation_no: Number(number), evaluation_date,
    competency_id: competency.id, is_cancelled: 0,
  }));
}

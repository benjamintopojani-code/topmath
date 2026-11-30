-- PREVIEW topmath-demo ONLY. Never apply to the production binding.
-- Additional synthetic pupils are kept separate from the four fixed D1 anchors.
CREATE TABLE IF NOT EXISTS demo_extra_students (
  id TEXT PRIMARY KEY NOT NULL,
  class_id TEXT NOT NULL CHECK(class_id IN ('demo-classe-a','demo-classe-b','demo-classe-eco')),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  phase TEXT NOT NULL CHECK(phase IN ('Phase 1','Phase 2','Phase 3')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  archived_at TEXT DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_demo_extra_students_class ON demo_extra_students(class_id,archived_at);

-- Extra-student evaluations are fully isolated from the official_evaluations of the original roster.
CREATE TABLE IF NOT EXISTS demo_extra_evaluations (
 student_id TEXT NOT NULL REFERENCES demo_extra_students(id),
 competency_id TEXT NOT NULL,
 evaluation_no INTEGER NOT NULL CHECK(evaluation_no BETWEEN 1 AND 3),
 evaluation_date TEXT NOT NULL,
 PRIMARY KEY (student_id,competency_id,evaluation_no)
);

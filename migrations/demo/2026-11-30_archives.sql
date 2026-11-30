-- D1 PREVIEW ONLY : appliquer exclusivement à la base topmath-demo.
-- Ne pas appliquer à topmath-dev / Production.
-- Archivage réversible : les élèves, inscriptions, codes et évaluations
-- ne sont jamais supprimés ni modifiés par cette fonctionnalité.
CREATE TABLE IF NOT EXISTS demo_student_archives (
 student_id TEXT PRIMARY KEY NOT NULL
  CHECK (student_id IN ('demo-eleve-a','demo-eleve-b','demo-eleve-c','demo-eleve-d')),
 archived_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- TOP'MATH TECH PREMIUM — BASE DE DEMONSTRATION UNIQUEMENT
-- A exécuter SEULEMENT dans Cloudflare D1 > topmath-demo > Console.
-- Ne jamais exécuter dans topmath-dev / Production.
-- Structure contrôlée avec les routes /api/pedagogy, /api/student-save,
-- /api/year-manage, /api/class-manage et /api/evaluation-edit.
-- Idempotent : la relance ne supprime pas les données.
CREATE TABLE IF NOT EXISTS school_years (
  id TEXT PRIMARY KEY NOT NULL,
  label TEXT NOT NULL UNIQUE,
  is_active INTEGER NOT NULL DEFAULT 0 CHECK(is_active IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS classes (
  id TEXT PRIMARY KEY NOT NULL,
  school_year_id TEXT NOT NULL REFERENCES school_years(id),
  name TEXT NOT NULL,
  track TEXT NOT NULL DEFAULT 'NORMAL' CHECK(track IN ('NORMAL','ECO')),
  phase TEXT NOT NULL DEFAULT ''
);
CREATE UNIQUE INDEX IF NOT EXISTS ux_classes_year_name ON classes(school_year_id, name COLLATE NOCASE);
CREATE TABLE IF NOT EXISTS students (
  id TEXT PRIMARY KEY NOT NULL,
  last_name TEXT NOT NULL,
  first_name TEXT NOT NULL,
  birth_date TEXT,
  access_code TEXT UNIQUE,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS enrollments (
  id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id),
  class_id TEXT REFERENCES classes(id),
  school_year_id TEXT NOT NULL REFERENCES school_years(id),
  phase TEXT NOT NULL DEFAULT '',
  sector TEXT,
  professional_group TEXT,
  job TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id, school_year_id)
);
CREATE INDEX IF NOT EXISTS idx_enrollments_year_class ON enrollments(school_year_id,class_id);
CREATE TABLE IF NOT EXISTS competencies (
  id TEXT PRIMARY KEY NOT NULL,
  track TEXT NOT NULL CHECK(track IN ('NORMAL','ECO')),
  phase INTEGER NOT NULL,
  code TEXT NOT NULL,
  label TEXT NOT NULL,
  UNIQUE(track,phase,code)
);
CREATE TABLE IF NOT EXISTS official_evaluations (
  id TEXT PRIMARY KEY NOT NULL,
  student_id TEXT NOT NULL REFERENCES students(id),
  competency_id TEXT NOT NULL REFERENCES competencies(id),
  school_year_id TEXT NOT NULL REFERENCES school_years(id),
  evaluation_no INTEGER NOT NULL CHECK(evaluation_no BETWEEN 1 AND 3),
  evaluation_date TEXT NOT NULL,
  is_cancelled INTEGER NOT NULL DEFAULT 0 CHECK(is_cancelled IN (0,1)),
  cancelled_at TEXT,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE(student_id,competency_id,school_year_id,evaluation_no)
);
CREATE INDEX IF NOT EXISTS idx_official_evaluations_year_student ON official_evaluations(school_year_id,student_id);
CREATE TABLE IF NOT EXISTS class_schedule (
  id TEXT PRIMARY KEY NOT NULL,
  class_id TEXT NOT NULL REFERENCES classes(id),
  weekday INTEGER NOT NULL,
  period_label TEXT NOT NULL DEFAULT 'Cours',
  start_time TEXT,
  end_time TEXT
);
CREATE TABLE IF NOT EXISTS calendar_exceptions (
  id TEXT PRIMARY KEY NOT NULL,
  school_year_id TEXT NOT NULL REFERENCES school_years(id),
  class_id TEXT REFERENCES classes(id),
  exception_date TEXT NOT NULL,
  reason TEXT,
  is_school_closed INTEGER NOT NULL DEFAULT 0 CHECK(is_school_closed IN (0,1))
);
-- Exemple de données exclusivement fictives ; aucun élève réel.
INSERT OR IGNORE INTO school_years(id,label,is_active) VALUES
 ('demo-year-2026-2027','2026-2027',1);
INSERT OR IGNORE INTO classes(id,school_year_id,name,track,phase) VALUES
 ('demo-classe-a','demo-year-2026-2027','Classe Démo A','NORMAL','Phase 1'),
 ('demo-classe-b','demo-year-2026-2027','Classe Démo B','NORMAL','Phase 2'),
 ('demo-classe-eco','demo-year-2026-2027','Économie Démo','ECO','Phase 1');
INSERT OR IGNORE INTO students(id,last_name,first_name,birth_date,access_code) VALUES
 ('demo-eleve-a','EXEMPLE','Camille','2012-04-15',NULL),
 ('demo-eleve-b','FICTIF','Noah','2011-07-08',NULL),
 ('demo-eleve-c','TEST','Lina','2010-03-19',NULL),
 ('demo-eleve-d','SIMULATION','Alex','2012-10-25',NULL);
INSERT OR IGNORE INTO enrollments(id,student_id,class_id,school_year_id,phase,sector,professional_group,job) VALUES
 ('demo-inscription-a','demo-eleve-a','demo-classe-a','demo-year-2026-2027','Phase 1',NULL,NULL,NULL),
 ('demo-inscription-b','demo-eleve-b','demo-classe-a','demo-year-2026-2027','Phase 1',NULL,NULL,NULL),
 ('demo-inscription-c','demo-eleve-c','demo-classe-b','demo-year-2026-2027','Phase 2',NULL,NULL,NULL),
 ('demo-inscription-d','demo-eleve-d','demo-classe-eco','demo-year-2026-2027','Phase 1',NULL,NULL,NULL);
-- Le référentiel complet des compétences est initialisé par GET /api/pedagogy.
-- Vérifications facultatives : SELECT name FROM sqlite_master WHERE type='table';

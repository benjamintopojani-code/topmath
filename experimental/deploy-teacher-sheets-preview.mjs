import { spawnSync } from "node:child_process";
import { pbkdf2Sync, randomBytes } from "node:crypto";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const worker = "topmath-enseignant-sheets-apercu";
const database = "topmath-sheets-apercu-auth";
const configFile = "wrangler.teacher-sheets-preview.json";
const assets = "teacher-sheets-preview-assets";
const account = "f4dc026fbbc55fa0ef74f5ef932c8fcf";
const wrangler = "npx --yes wrangler@4.175.0";
const site = "https://" + worker + ".benjamin-topojani.workers.dev";
const studentTest = process.argv.includes("--activer-parcours-eleve");
const update = studentTest || process.argv.includes("--activer-ajout");

function run(args, capture = false) {
  const result = spawnSync(wrangler + " " + args, {
    cwd: root,
    shell: true,
    env: { ...process.env, CLOUDFLARE_ACCOUNT_ID: account },
    stdio: capture ? ["ignore", "pipe", "inherit"] : "inherit",
    encoding: "utf8",
  });
  if (result.error || result.status !== 0) throw new Error("Échec Wrangler. Vérifie le message affiché dans CMD.");
  return result.stdout;
}

function readDatabaseId() {
  const list = JSON.parse(run("d1 list --json", true));
  const result = list.find(entry => entry.name === database);
  return result?.uuid ?? result?.id;
}

async function verifyDeployment(password) {
  for (let attempt = 0; attempt < 8; attempt++) {
    try {
      const login = await fetch(site + "/api/auth/teacher-login", {
        method: "POST",
        headers: { Origin: site, "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
        signal: AbortSignal.timeout(10000),
      });
      const cookie = login.headers.get("set-cookie")?.split(";", 1)[0];
      if (!login.ok || !cookie) throw new Error("Connexion de test : HTTP " + login.status);
      const roster = await fetch(site + "/api/pedagogy", {
        headers: { Cookie: cookie },
        signal: AbortSignal.timeout(10000),
      });
      if (!roster.ok) throw new Error("Lecture de la liste de test : HTTP " + roster.status);
      const result = await roster.json();
      if (result.source !== "Google Sheets" ||
          !result.students?.some(student => student.student_id === "demo-lou")) {
        throw new Error("Lou Simulation est absent du classeur de test.");
      }
      console.log("Vérifié : " + result.classes.length + " classes et " + result.students.length +
        " élèves fictifs ont été lus après connexion.");
      return;
    } catch (error) {
      if (attempt === 7) throw error;
      await new Promise(resolve => setTimeout(resolve, 3000));
    }
  }
}

async function main() {
  let databaseId = readDatabaseId();
  if (!databaseId) {
    run("d1 create " + database);
    databaseId = readDatabaseId();
  }
  if (!/^[a-f0-9-]{36}$/.test(databaseId ?? "")) throw new Error("Base de connexion de test introuvable.");
  mkdirSync(join(root, assets), { recursive: true });
  for (const file of ["tech-premium.css", "topmath-enseignant-theme.css"]) {
    copyFileSync(join(root, file), join(root, assets, file));
  }
  if (studentTest) {
    for (const file of ["eleve.html", "topmath-eleve-theme.css"]) {
      copyFileSync(join(root, file), join(root, assets, file));
    }
  }
  const html = readFileSync(join(root, "enseignant.html"), "utf8");
  const seeds = /^const (SEED_STUDENTS|DEMO_EXERCISES)=.+;$/gm;
  if ([...html.matchAll(seeds)].length !== 2) throw new Error("Données de démonstration intégrées introuvables.");
  writeFileSync(join(root, assets, "enseignant.html"),
    html.replace(seeds, "const $1={};")
      .replace(/^(SEED_STUDENTS|DEMO_EXERCISES)\.v000=.*;\r?\n/gm, ""));
  writeFileSync(join(root, configFile), JSON.stringify({
    name: worker,
    account_id: account,
    main: "experimental/teacher-sheets-preview-worker.mjs",
    compatibility_date: "2026-12-17",
    workers_dev: true,
    preview_urls: false,
    vars: { TOPMATH_SHEETS_PREVIEW: "1" },
    assets: { directory: assets, binding: "ASSETS", run_worker_first: true, html_handling: "none" },
    services: [
      { binding: "TOPMATH_SHEETS_DEMO", service: "topmath-sheets-test" },
      ...(update ? [{
        binding: "TOPMATH_SHEETS_WRITE", service: "topmath-sheets-test", entrypoint: "TeacherRosterWriter",
      }] : []),
    ],
    d1_databases: [{ binding: "DB", database_name: database, database_id: databaseId }],
  }, null, 2));

  if (update) {
    run("deploy --config experimental/sheets-roster-backend/wrangler.jsonc");
  }
  if (update && !studentTest) {
    run("deploy --config " + configFile);
    console.log("Ouvre l’aperçu avec le même mot de passe enseignant : " + site + "/enseignant");
    return;
  }

  const password = randomBytes(10).toString("hex").match(/.{5}/g).join("-");
  const studentCode = studentTest ? randomBytes(4).toString("hex").toUpperCase() : undefined;
  const salt = randomBytes(16);
  const iterations = 100000;
  const hash = pbkdf2Sync(studentCode ?? password, salt, iterations, 32, "sha256");
  const encoded = ["pbkdf2-sha256", iterations, salt.toString("base64url"), hash.toString("base64url")].join("$");
  const secretDir = mkdtempSync(join(tmpdir(), "topmath-apercu-secret-"));
  const secretFile = join(secretDir, "secrets.json");
  try {
    writeFileSync(secretFile, JSON.stringify(studentTest ? { TOPMATH_SHEETS_STUDENT_HASH: encoded } : {
      TOPMATH_TEACHER_PASSWORD_HASH: encoded,
      TOPMATH_SESSION_SECRET: randomBytes(32).toString("base64url"),
    }), { mode: 0o600 });
    // The local path can contain spaces. Pass it through the environment so CMD
    // expands it once inside quotes, without interpolating it into shell source.
    process.env.TOPMATH_PREVIEW_SECRETS_FILE = secretFile;
    const secretArg = process.platform === "win32" ? '"%TOPMATH_PREVIEW_SECRETS_FILE%"' : '"$TOPMATH_PREVIEW_SECRETS_FILE"';
    run("deploy --config " + configFile + " --secrets-file " + secretArg);
  } finally {
    delete process.env.TOPMATH_PREVIEW_SECRETS_FILE;
    rmSync(secretDir, { recursive: true, force: true });
  }
  console.log("Lien enseignant : " + site + "/enseignant");
  if (studentTest) {
    console.log("Lien élève fictif : " + site + "/eleve");
    console.log("Code élève fictif : " + studentCode);
    return;
  }
  await verifyDeployment(password);
  console.log("Mot de passe de cet aperçu : " + password);
}

try {
  await main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}

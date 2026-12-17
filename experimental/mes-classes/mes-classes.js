const status = document.querySelector("#status");
const grid = document.querySelector("#classes");
const details = document.querySelector("#details");
const title = document.querySelector("#class-title");
const list = document.querySelector("#students");
const back = document.querySelector("#back");
const form = document.querySelector("#add-student");
const key = document.querySelector("#write-key");
const addResult = document.querySelector("#add-result");
const addButton = form.querySelector("button");
let selectedTile;
let selectedClassId;

back.addEventListener("click", () => {
  selectedClassId = null;
  key.value = "";
  details.hidden = true;
  grid.hidden = false;
  selectedTile?.focus();
});

function showClass(classroom, students, tile, canAddDemoStudent) {
  selectedClassId = classroom.id;
  selectedTile = tile;
  title.textContent = classroom.name;
  list.replaceChildren(...students.map(student => {
    const item = document.createElement("li");
    item.textContent = student.first_name + " " + student.last_name;
    return item;
  }));
  form.hidden = !canAddDemoStudent || classroom.id !== "DEMO-1";
  addResult.hidden = true;
  grid.hidden = true;
  details.hidden = false;
  title.focus();
}

function renderRoster({ classes, students, year, source, canAddDemoStudent }) {
  status.textContent = classes.length
    ? year.label + " · Données fictives · " + source
    : "Aucune classe fictive dans le classeur de test.";
  grid.replaceChildren();
  for (const classroom of classes) {
    const members = students.filter(student => student.class_id === classroom.id);
    const tile = document.createElement("button");
    tile.type = "button";
    tile.className = "tile";
    const name = document.createElement("strong");
    name.textContent = classroom.name;
    const count = document.createElement("span");
    count.textContent = classroom.phase + " · " + members.length + (members.length === 1 ? " élève" : " élèves");
    tile.append(name, count);
    tile.addEventListener("click", () => showClass(classroom, members, tile, canAddDemoStudent));
    grid.append(tile);
    if (classroom.id === selectedClassId) showClass(classroom, members, tile, canAddDemoStudent);
  }
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const code = key.value.trim();
  key.value = "";
  addButton.disabled = true;
  addResult.hidden = true;
  try {
    const response = await fetch("/api/demo-student", {
      method: "POST",
      headers: { Authorization: "Bearer " + code },
    });
    if (response.status === 403) {
      addResult.textContent = "Le code du test est incorrect.";
      key.focus();
    } else {
      if (!response.ok) throw new Error("demo_write_failed");
      renderRoster(await response.json());
      addResult.textContent = "Lou Simulation a été enregistré et relu dans Google Sheets.";
    }
  } catch {
    addResult.textContent = "Impossible de vérifier l’ajout. Tu peux réessayer.";
  } finally {
    addResult.hidden = false;
    addButton.disabled = false;
  }
});

try {
  const response = await fetch("/api/roster", { cache: "no-store" });
  if (!response.ok) throw new Error("roster_unavailable");
  renderRoster(await response.json());
} catch {
  status.textContent = "Le classeur de test est indisponible. Recharge la page pour réessayer.";
}

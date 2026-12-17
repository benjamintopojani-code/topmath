const status = document.querySelector("#status");
const grid = document.querySelector("#classes");
const details = document.querySelector("#details");
const title = document.querySelector("#class-title");
const list = document.querySelector("#students");
const back = document.querySelector("#back");
let selectedTile;

back.addEventListener("click", () => {
  details.hidden = true;
  grid.hidden = false;
  selectedTile?.focus();
});

function showClass(classroom, students, tile) {
  selectedTile = tile;
  title.textContent = classroom.name;
  list.replaceChildren(...students.map(student => {
    const item = document.createElement("li");
    item.textContent = student.first_name + " " + student.last_name;
    return item;
  }));
  grid.hidden = true;
  details.hidden = false;
  title.focus();
}

try {
  const response = await fetch("/api/roster", { cache: "no-store" });
  if (!response.ok) throw new Error("roster_unavailable");
  const { classes, students, year, source } = await response.json();
  status.textContent = classes.length
    ? year.label + " · Données fictives · " + source
    : "Aucune classe fictive dans le classeur de test.";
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
    tile.addEventListener("click", () => showClass(classroom, members, tile));
    grid.append(tile);
  }
} catch {
  status.textContent = "Le classeur de test est indisponible. Recharge la page pour réessayer.";
}

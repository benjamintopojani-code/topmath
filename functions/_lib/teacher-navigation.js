const navigation = `<nav class="tabs teacher-tiles" aria-label="Espace enseignant">
  <details class="teacher-menu">
    <summary>Mes classes <span aria-hidden="true">⌄</span></summary>
    <div class="teacher-menu-options">
      <button type="button" class="active" data-tab="classes">Voir mes classes</button>
      <button type="button" data-tab="students">Gestion des élèves</button>
      <button type="button" data-tab="years">Années scolaires</button>
    </div>
  </details>
  <details class="teacher-menu">
    <summary>Évaluations <span aria-hidden="true">⌄</span></summary>
    <div class="teacher-menu-options">
      <button type="button" data-tab="due">Évaluations à prévoir</button>
      <button type="button" data-tab="tracking">Suivi des compétences</button>
      <button type="button" data-tab="open">Ouvrir une évaluation</button>
    </div>
  </details>
  <details class="teacher-menu">
    <summary>Administratif <span aria-hidden="true">⌄</span></summary>
    <div class="teacher-menu-options">
      <button type="button" id="openAdministrative">Accueil administratif</button>
      <a href="/administratif.html?panel=carnet">Carnet de bord</a>
      <a href="/rapports.html">Rapports</a>
      <a href="/titulariat-1b">Titulariat 1B</a>
    </div>
  </details>
</nav>`;

export function groupTeacherNavigation(html) {
  return html.replace(/<div class="tabs"><button class="active" data-tab="classes">[^\n]*<\/div>/, navigation)
    .replace('</body>', `<script>
      const teacherMenus = [...document.querySelectorAll('.teacher-menu')];
      teacherMenus.forEach(menu => {
        const summary = menu.querySelector('summary');
        function closeMenu() {
          menu.open = false;
          summary.focus();
        }
        summary.addEventListener('click', () => {
          teacherMenus.forEach(other => { if (other !== menu) other.open = false; });
        });
        menu.querySelectorAll('button[data-tab]').forEach(button => {
          button.addEventListener('click', closeMenu);
        });
        menu.addEventListener('keydown', event => {
          if (event.key === 'Escape' && menu.open) {
            event.preventDefault();
            closeMenu();
          }
        });
      });
      document.addEventListener('click', event => {
        teacherMenus.forEach(menu => { if (!menu.contains(event.target)) menu.open = false; });
      });
    </script></body>`);
}

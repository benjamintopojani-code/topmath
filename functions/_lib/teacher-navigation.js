const navigation = `<nav class="tabs teacher-tiles" aria-label="Espace enseignant">
  <button type="button" class="active" data-tab="classes">Mes classes</button>
  <details class="teacher-evaluations">
    <summary>Évaluations <span aria-hidden="true">⌄</span></summary>
    <div class="teacher-evaluation-options">
      <button type="button" data-tab="due">Évaluations à prévoir</button>
      <button type="button" data-tab="tracking">Suivi des compétences</button>
      <button type="button" data-tab="open">Ouvrir une évaluation</button>
    </div>
  </details>
  <button type="button" id="openAdministrative">Administratif</button>
</nav>`;

export function groupTeacherNavigation(html) {
  return html.replace(/<div class="tabs"><button class="active" data-tab="classes">[^\n]*<\/div>/, navigation)
    .replace('</body>', `<script>
      const evaluationsMenu = document.querySelector('.teacher-evaluations');
      if (evaluationsMenu) {
        const summary = evaluationsMenu.querySelector('summary');
        function closeEvaluations() {
          evaluationsMenu.open = false;
          summary.focus();
        }
        evaluationsMenu.querySelectorAll('button[data-tab]').forEach(button => {
          button.addEventListener('click', closeEvaluations);
        });
        evaluationsMenu.addEventListener('keydown', event => {
          if (event.key === 'Escape' && evaluationsMenu.open) {
            event.preventDefault();
            closeEvaluations();
          }
        });
        document.addEventListener('click', event => {
          if (!evaluationsMenu.contains(event.target)) evaluationsMenu.open = false;
        });
      }
    </script></body>`);
}

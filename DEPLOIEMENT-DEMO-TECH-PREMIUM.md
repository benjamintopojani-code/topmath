# Top’Math — Mise en place de la démo fonctionnelle Tech Premium

**Statut : préparation, pas encore publiée en environnement isolé.**
Cette fiche est destinée à éviter toute confusion entre la version publique et notre version de travail.

## Règles non négociables
1. Le site officiel reste associé à la branche GitHub `main`. Ne rien supprimer et ne pas fusionner la PR Tech Premium sans approbation explicite.
2. La version de travail utilise `design/tech-premium-2026`. Les déploiements Cloudflare Pages de cette branche doivent être des **Preview**, jamais des déploiements Production.
3. Une URL Preview ne garantit PAS l'isolement des données. Le binding D1 `DB` en environnement **Preview** doit pointer vers une **base dédiée** différente de la base Production.
4. Ne jamais copier d'informations nominatives réelles d'élèves dans la démo. Utiliser uniquement des données fictives.
5. Les routes actuelles de la branche Tech Premium n'appliquent pas toutes une autorisation serveur. Ne pas publier une démo ouverte avec des endpoints d'écriture tant qu'un contrôle d'accès côté serveur n'est pas activé. Les branches de sécurité en PR #3 et #4 doivent être analysées et intégrées avec précaution, après résolution des divergences.
6. Ne pas résoudre les conflits GitHub en choisissant « tout accepter » : `main` et la branche de développement ont divergé. Faire une réconciliation vérifiée et relancer tous les tests.

## Configuration Cloudflare attendue
- Projet Pages : identifier le projet actuellement lié à GitHub (`topmath-git` à confirmer dans le tableau de bord).
- Settings → Build → Branch control : Production branch = `main`; Preview branch = `design/tech-premium-2026` (ou All non-Production branches si déjà configuré).
- Cloudflare D1 : créer une base **`topmath-demo`** vide.
- Pages → Settings → Bindings → environnement **Preview** : ajouter/vérifier `DB` lié à **`topmath-demo`** et non à la base de production.
- Production : vérifier que le binding `DB` pointe toujours vers la base officielle, sans le modifier.
- Preview : mettre en place une authentification serveur (Cloudflare Access ou sessions sécurisées après audit des PR #3 / #4).
- Protéger les préversions contre l'accès non autorisé (Cloudflare Access recommandé).
- Les changements de binding nécessitent un nouveau déploiement Preview.

## Vérification de l'isolement avant tout test d'écriture
- Vérifier les identifiants de bases D1 dans le dashboard (Production != Preview).
- Effectuer uniquement une lecture sur Preview et confirmer que la base de démo ne contient aucun élève réel.
- Ajouter une identité fictive dans Preview, vérifier qu'elle n'apparaît jamais en Production.
- Tester années, classes, élèves, compétences, dates, PDF, journal et présences sur Preview.
- Tester les refus d'accès non authentifiés et les droits des utilisateurs.
- Parcours iPad : navigation tactile, bouton retour, absence de double scroll nuisible, PDF à quatre pages NORMAL / ÉCO.

## Critères d'acceptation avant remplacement
- Les tests GitHub Actions sont au vert ; ils ne suffisent pas seuls.
- Tous les parcours fonctionnels sont testés dans la démo en ligne, y compris suppression/annulation et restauration prévues.
- Les PDF reprennent les informations saisies dans D1 Preview et se téléchargent sur iPad.
- La démo n'utilise **aucune** vraie donnée de production.
- La PR de travail est réconciliée avec `main` sans régression.
- Le responsable du projet donne son accord explicite pour remplacer le site officiel.

## Ce que l'utilisateur doit faire au premier passage
1. Ouvrir https://dash.cloudflare.com/
2. Entrer dans **Workers & Pages**, sélectionner le projet relié à Top’Math.
3. Ouvrir **Settings → Bindings**, et envoyer une capture d'écran montrant les environnements Production / Preview et le nom des bases D1 (sans secrets).
4. Laisser les réglages inchangés pour le moment. La configuration sera adaptée une fois les noms et bindings vérifiés.

## Sources de référence
- https://developers.cloudflare.com/pages/functions/bindings/
- https://developers.cloudflare.com/pages/configuration/branch-build-controls/
- https://developers.cloudflare.com/pages/configuration/preview-deployments/

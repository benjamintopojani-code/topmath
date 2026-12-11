# Top'Math — Connexion Google Sheets (prototype non déployé)

## État au 11 décembre 2026

**Pas de connexion réelle Cloudflare → Google Sheets.** Les données réelles dans Cloudflare D1 sont inchangées.

Branche de test `demo-google-sheets-fictif-2026` :
- `demo-google-sheets.html` : interface de simulation, entièrement locale, fictive.
- `experimental/google-sheets-test-adapter.mjs` : lecture limitée à une feuille fictive, écriture désactivée par défaut.
- `experimental/google-wif-token-exchange.mjs` : préparation de l'échange d'identité OIDC → Google STS → compte de service.
- Fichiers `*.test.mjs` : vérifications simulées sans appel réel à Google.

## Ce qu'il manque avant une connexion

1. **Une source d'identité OIDC reconnue**, capable d'émettre automatiquement une assertion signée pour le serveur Cloudflare. GitHub Actions OIDC ne prouve l'identité que d'un job GitHub Actions : cela ne donne pas une identité aux Pages Functions exécutées pour les utilisateurs. Cloudflare Access peut émettre des JWT dans un contexte configuré, mais il faut vérifier l'émetteur, l'audience, les règles de service et la compatibilité effective avec Google WIF. Aucun de ces éléments n'est configuré dans ce prototype.
2. **Autorisation du gestionnaire IAM Google Workspace/Cloud** pour créer un pool, un fournisseur OIDC, les conditions d'attributs strictes et le droit d'usurper *uniquement* le compte de service de test (rôle adéquat `roles/iam.workloadIdentityUser` pour la fédération, portée limitée). Ne donner aucun rôle Google Cloud administrateur.
3. **Association explicite du compte de service au tableur fictif seulement**, avec accès limité. Ne jamais rendre Google Sheets public.
4. **API IAM Service Account Credentials** éventuellement à activer, sous contrôle administrateur, en plus de Google Sheets API, pour générer un jeton temporaire.
5. Tests en **environnement Preview distinct**, après accord technique : jeton signé réel → Google STS → impersonation → lecture `TEST001` dans le tableur fictif → test négatif sur autres fichiers.
6. **Validation du traitement des données élèves** par le responsable compétent de l'établissement/DPO avant migration des noms, évaluations et présences. Le fait d'utiliser Google Workspace for Education ne suffit pas à lui seul.

## Contraintes de sécurité

- Ne jamais créer/committer de clé privée JSON de compte de service dans GitHub.
- Ne pas renvoyer les jetons Google au navigateur.
- Ne pas ajouter d'endpoint de test public, de jeton constant ou de secret partagé visible.
- Ne pas exploiter le compte Apps Script exécuté « en tant que moi » avec l'accès « tout le monde » pour des informations d'élèves.
- L'hébergement de code sur GitHub n'assure pas à lui seul la conformité RGPD.
- Consigner les traitements, accès, conservation, suppression et sous-traitants avant exploitation réelle.

Documentation :
- https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-other-providers
- https://docs.cloud.google.com/iam/docs/workload-identity-federation-with-deployment-pipelines
- https://developers.cloudflare.com/workers/configuration/cloudflare-access/

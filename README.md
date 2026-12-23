# KuroList — Suivi, Checklist, Notation & Actualités Animés (PWA)

Application web multiplateforme (**PC, Android, iOS**) installable en **PWA**, écrite en **français**, pour suivre tes animés, noter chaque critère sur 5, regrouper les saisons et recevoir les alertes grâce à l'API GraphQL publique d'**AniList**.

---

## Fonctionnalités principales
- **Recherche & Classement Mondial** via AniList avec **regroupement automatique par franchise** (ex. *Attack on Titan* = 1 entrée `6 sais. · 87 ép.`).
- **Ma Liste regroupée** : une seule carte par animé avec progression cumulée, moyenne de tes notes, filtres par statut/langue/texte.
- **Saisons & Notation intelligente** :
  - Détail de chaque saison (épisodes exacts, année, statut personnel `✓ Vu` / `En cours` ou AniList *Diffusion / Annoncée*).
  - Verrouillage automatique des saisons **pas encore sorties** (`À voir plus tard` uniquement).
  - Terminer une saison avancée propose de **tout terminer** et d'**appliquer ta note** aux saisons précédentes (ou de les noter toi-même).
- **Actualités sans fausses alertes** : n'affiche plus *« Nouvelle saison dispo ! »* si la suite est déjà dans ta liste, et respecte le tag `Attente VF`.
- **Mode Anime Wrapped** (6 slides + export Story PNG 9:16).
- **Double mode d'authentification & sauvegarde** :
  - **Sans configuration** : mode **LocalStorage** 100 % fonctionnel immédiatement.
  - **Avec Supabase** : vraie connexion **Google OAuth**, **E-mail / Mot de passe** et **synchronisation cloud automatique** entre PC, Android et iOS.

---

## Guide complet : GitHub Pages + Connexion Google & E-mail (gratuit)

### Étape 1 — Mettre le projet sur GitHub
1. Crée un nouveau dépôt **public** sur [github.com/new](https://github.com/new) (ex. `kurolist`).
2. Téléverse tout le contenu de `c:\Users\noeba\Documents\Anime_siteweb` **sauf `node_modules/` et `dist/`**.
   - **Recommandé** : utilise [GitHub Desktop](https://desktop.github.com/) pour inclure facilement le dossier caché `.github/workflows/deploy.yml` sur la branche `main`.
3. Sur GitHub : **Settings → Pages → Build and deployment → Source** → choisis **GitHub Actions**.
4. Note l'adresse finale de ton site (ex. `https://<ton-pseudo>.github.io/kurolist/`).

### Étape 2 — Créer la base Supabase (gratuite)
1. Crée un compte sur [supabase.com](https://supabase.com/) et clique sur **New project**.
2. Une fois le projet prêt, va dans **SQL Editor → New query**, copie tout le contenu de [`supabase/schema.sql`](./supabase/schema.sql), puis clique sur **Run**.
3. Va dans **Project Settings → API** et copie :
   - **Project URL** (ex. `https://xxxx.supabase.co`)
   - **anon public key** (clé publique frontend — sûre avec RLS activé).

### Étape 3 — Configurer les URLs de redirection dans Supabase
Dans Supabase → **Authentication → URL Configuration** :
- **Site URL** : `https://<ton-pseudo>.github.io/kurolist/`
- **Redirect URLs** (ajoute) :
  - `https://<ton-pseudo>.github.io/kurolist/`
  - `http://localhost:4173/` *(optionnel pour tester en local)*

### Étape 4 — Activer la connexion Google OAuth
1. Va sur [Google Cloud Console](https://console.cloud.google.com/) → crée un projet.
2. Menu **API et services → Écran de consentement OAuth** :
   - Choisis **Externe**, remplis le nom (`KuroList`) et ton e-mail, puis enregistre.
3. Menu **API et services → Identifiants → Créer des identifiants → ID client OAuth** :
   - Type d'application : **Application Web**.
   - **URI de redirection autorisés** : colle l'URL de callback fournie par Supabase (**Authentication → Providers → Google → Callback URL**), du type :
     `https://<ton-projet>.supabase.co/auth/v1/callback`
4. Copie le **Client ID** et le **Client Secret** Google.
5. Retourne dans Supabase → **Authentication → Providers → Google** :
   - Active **Enable Sign in with Google**.
   - Colle le **Client ID** et le **Client Secret**, puis clique sur **Save**.

### Étape 5 — Ajouter les 2 clés dans GitHub Secrets
Sur ton dépôt GitHub → **Settings → Secrets and variables → Actions → New repository secret** :
1. `VITE_SUPABASE_URL` → ta *Project URL* Supabase
2. `VITE_SUPABASE_ANON_KEY` → ta clé *anon public* Supabase

Ensuite, va dans l'onglet **Actions** de ton dépôt GitHub et clique sur **Run workflow** (ou fais un nouveau push sur `main`).
Le workflow [`.github/workflows/deploy.yml`](./.github/workflows/deploy.yml) injecte automatiquement les clés au build et publie la PWA en HTTPS !

> **Bon à savoir :** tant que les 2 secrets ne sont pas ajoutés, le déploiement GitHub Pages fonctionne quand même automatiquement en **mode LocalStorage**.

---

## Installer l'application (PWA)
Une fois ton lien `https://<ton-pseudo>.github.io/kurolist/` ouvert :
- **PC (Chrome / Edge)** : icône **Installer KuroList** dans la barre d'adresse.
- **Android (Chrome)** : menu `⋮` → **Ajouter à l'écran d'accueil / Installer l'application**.
- **iOS (Safari)** : bouton **Partager** → **Sur l'écran d'accueil**.

---

## Test local optionnel
Pour tester en local avec Supabase, copie `.env.example` en `.env`, remplis les 2 variables, puis :
```bash
npm.cmd install
npm.cmd run build
npm.cmd run preview
```

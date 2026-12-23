# KuroList — Suivi, Checklist, Notation & Actualités Animés (PWA)

Application web multiplateforme (**PC, Android, iOS**) installable en **PWA**, écrite en **français**, pour suivre tes animés, noter chaque critère sur 5, regrouper les saisons et recevoir les alertes grâce à l'API GraphQL publique d'**AniList**.

🔗 **Site en ligne :** https://noebanchereau.github.io/KuroList/

## Fonctionnalités V1
- **Recherche & Classement Mondial** via AniList avec **regroupement automatique par franchise** (ex. *Attack on Titan* = 1 entrée `6 sais. · 87 ép.`).
- **Ma Liste regroupée** : une seule carte par animé avec progression cumulée, moyenne de tes notes et filtres par statut/langue/texte.
- **Saisons & Notation intelligente** :
  - Détail de chaque saison (épisodes exacts, année, statut personnel `✓ Vu` / `En cours` ou AniList *Diffusion / Annoncée*).
  - Verrouillage automatique des saisons **pas encore sorties** (`À voir plus tard` uniquement).
  - Terminer une saison avancée propose de **tout terminer** et d'**appliquer ta note** aux saisons précédentes (ou de les noter toi-même).
- **Actualités sans fausses alertes** : n'affiche plus *« Nouvelle saison dispo ! »* si la suite est déjà dans ta liste, et respecte le tag `Attente VF`.
- **Mode Anime Wrapped** (6 slides + export Story PNG 9:16).
- **Authentification sécurisée & Synchro Cloud (Supabase)** :
  - Inscription / connexion par **E-mail & Mot de passe** (8+ caractères, lettre + chiffre, indicateur de force, confirmation et mot de passe oublié).
  - Base Postgres protégée par **Row Level Security (RLS)** : chaque utilisateur n'accède qu'à ses propres données.
  - Sauvegarde automatique multi-appareils (PC, Android, iOS) + export/import JSON.

## Configuration Supabase (URLs de redirection)
Pour que les liens de confirmation d'e-mail et de réinitialisation de mot de passe redirigent vers le site en ligne :
- Va dans **Supabase → Authentication → URL Configuration**
- **Site URL** : `https://noebanchereau.github.io/KuroList/`
- **Redirect URLs** : `https://noebanchereau.github.io/KuroList/`

## Installer l'application (PWA)
Ouvre **https://noebanchereau.github.io/KuroList/** :
- **PC (Chrome / Edge)** : icône **Installer KuroList** dans la barre d'adresse.
- **Android (Chrome)** : menu `⋮` → **Ajouter à l'écran d'accueil / Installer l'application**.
- **iOS (Safari)** : bouton **Partager** → **Sur l'écran d'accueil**.

## Build local optionnel
```bash
npm.cmd install
npm.cmd run build
```

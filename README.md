# DailyCost

Application personnelle de suivi des courses quotidiennes : listes de courses
avec estimation, mode « en course » (coches + prix réels), dépenses rapides,
bilans par mois/semaine avec budget cible. Données stockées en JSON sur
Google Drive — pas de base de données.

Spécifications complètes : [doc/specifications.txt](doc/specifications.txt).

## Stack

- Next.js 16 (App Router) + TypeScript
- Mantine 9
- Google Drive API (REST, OAuth 2.0)
- PWA installable, pensée mobile-first

## Démarrage local

```bash
cp .env.example .env   # puis remplir les variables
npm install
npm run dev            # http://localhost:6001
```

> Le port 6000 est réservé (X11) et refusé par Next.js comme par
> Chrome/Firefox : l'app tourne sur le **6001**.

## Configuration Google Drive (une seule fois)

1. Créer un projet sur [console.cloud.google.com](https://console.cloud.google.com),
   activer l'API **Google Drive**.
2. Écran de consentement OAuth : type « externe », ajouter votre compte en
   utilisateur test.
3. Créer des identifiants « ID client OAuth » de type **application Web**, avec
   comme URI de redirection :
   `http://localhost:6001/api/auth/google/callback` (et l'équivalent sur votre
   domaine Vercel).
4. Renseigner `GOOGLE_CLIENT_ID` et `GOOGLE_CLIENT_SECRET` dans le `.env`.
5. Lancer l'app, se connecter, aller sur **/admin** → « Se connecter à Google
   Drive ». Le refresh token s'affiche : le coller dans `GOOGLE_REFRESH_TOKEN`
   (en local dans `.env`, sur Vercel dans les variables d'environnement), puis
   relancer/redéployer.
6. Sur **/admin**, créer l'arborescence du dossier si besoin
   (`DRIVE_FOLDER_PATH`, par défaut `APPS/dailycost/data`).

## Variables d'environnement

| Variable                                    | Rôle                                                              |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `APP_PASSWORD`                              | Mot de passe de la page de login                                  |
| `SESSION_SECRET`                            | Clé de signature du cookie de session (`openssl rand -base64 48`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth Google                                                      |
| `GOOGLE_REFRESH_TOKEN`                      | Obtenu via /admin (étape 5 ci-dessus)                             |
| `DRIVE_FOLDER_PATH`                         | Dossier de données sur le Drive                                   |
| `APP_URL`                                   | URL publique (callback OAuth)                                     |

## Déploiement Vercel

1. Importer le repo sur Vercel.
2. Renseigner toutes les variables d'environnement (avec `APP_URL` = l'URL
   Vercel et l'URI de redirection ajoutée côté Google Cloud).
3. Déployer, puis refaire l'étape « refresh token » depuis `/admin` en
   production si besoin.

## Données sur le Drive

```
<DRIVE_FOLDER_PATH>/
├─ products.json           catalogue produits (prix par magasin + historique)
├─ settings.json           budget cible
└─ sessions-YYYY-MM.json   courses et dépenses du mois
```

Montants en centimes, dates en ISO. Détails du schéma dans la spec (§5).

## Scripts

- `npm run dev` — développement (port 6001)
- `npm run build` / `npm run start` — production
- `npm run icons` — régénère les icônes PWA (`scripts/generate-icons.mjs`)

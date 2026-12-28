<div align="center">

<img src="public/icons/icon-192.png" alt="Le Cabascope" width="96" height="96" />

# Le Cabascope

**Vos courses, du caddie au bilan — sans base de données.**

Préparez votre liste, cochez en magasin, clôturez au ticket de caisse :
Le Cabascope compare l'estimé au réel et tient vos comptes du mois,
avec vos données stockées en JSON sur votre propre Google Drive.

![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-61dafb?logo=react)
![Mantine 9](https://img.shields.io/badge/Mantine-9-339af0?logo=mantine)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)
![Stockage Google Drive](https://img.shields.io/badge/Stockage-Google%20Drive-34a853?logo=googledrive&logoColor=white)

</div>

---

## ✨ Fonctionnalités

### 📝 Préparer sa liste

- Liste de courses façon todo-list, avec **autocomplete sur votre catalogue
  produits** (trié par récence d'usage).
- Le prix est **pré-rempli avec le dernier prix connu du produit _dans ce
  magasin_** (à défaut, tous magasins confondus).
- **Estimation du coût total en temps réel**, mise à jour à chaque frappe —
  vous savez combien vous allez dépenser avant de partir.

### 🛒 En magasin

- Mode « en course » optimisé mobile : grosses zones tactiles, on coche au
  fil du caddie.
- Correction des quantités et saisie des **prix réels** ligne à ligne ;
  ajout d'articles imprévus en cours de route.
- Compteur permanent : articles cochés, estimation initiale, total courant.
- **Tolérance hors-ligne** : les coches et les prix sont conservés en local
  et synchronisés vers le Drive au retour du réseau.

### 🧾 Clôture et comparaison

- À la clôture, le total réel est pré-calculé et ajustable — on y reporte le
  montant du ticket de caisse.
- La fiche de la course affiche ensuite **l'écart estimation / réel** (en €
  et en %).
- Chaque prix payé alimente **l'historique de prix du couple
  produit + magasin**, jamais purgé : les estimations s'affinent toutes
  seules au fil des courses.

### ⚡ Dépense rapide

- « J'ai dépensé 4,50 € à la boulangerie » : un magasin, une date, un
  montant. Comptabilisée dans les bilans, sans polluer le catalogue.

### 📊 Historique et bilans

- Historique groupé par mois, courses « à venir » en tête avec accès direct
  au mode en course.
- Totaux **par mois et par semaine**, comparés à un **budget cible**
  configurable (mensuel et/ou hebdomadaire) : vert si vous tenez le budget,
  rouge avec le dépassement sinon.
- Toute entrée reste éditable ou supprimable, même après clôture.

### 🔒 Vos données chez vous

- **Aucune base de données** : trois fichiers JSON dans un dossier de votre
  Google Drive personnel, lisibles et exportables à vie.
- Montants en centimes, dates en ISO, schéma versionné.
- Application protégée par mot de passe (cookie signé, session 1 an).
- **PWA installable** sur l'écran d'accueil (iOS/Android), interface
  mobile-first entièrement en français.

## 🧱 Stack

| | |
|---|---|
| Framework | [Next.js 16](https://nextjs.org) (App Router) + TypeScript |
| UI | [Mantine 9](https://mantine.dev), mobile-first |
| Stockage | Google Drive API (REST, OAuth 2.0) — fichiers JSON, zéro base de données |
| Déploiement | Vercel (aucun disque persistant requis) |

Spécifications fonctionnelles complètes : [doc/specifications.txt](doc/specifications.txt).

## 🚀 Démarrage local

```bash
cp .env.example .env   # puis remplir les variables
npm install
npm run dev            # http://localhost:6001
```

> Le port 6000 est réservé (X11) et refusé par Next.js comme par
> Chrome/Firefox : l'app tourne sur le **6001**.

## 🔑 Configuration Google Drive (une seule fois)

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

## ⚙️ Variables d'environnement

| Variable                                    | Rôle                                                              |
| ------------------------------------------- | ----------------------------------------------------------------- |
| `APP_PASSWORD`                              | Mot de passe de la page de login                                  |
| `SESSION_SECRET`                            | Clé de signature du cookie de session (`openssl rand -base64 48`) |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | OAuth Google                                                      |
| `GOOGLE_REFRESH_TOKEN`                      | Obtenu via /admin (étape 5 ci-dessus)                             |
| `DRIVE_FOLDER_PATH`                         | Dossier de données sur le Drive                                   |
| `APP_URL`                                   | URL publique (callback OAuth)                                     |

## ☁️ Déploiement Vercel

1. Importer le repo sur Vercel.
2. Renseigner toutes les variables d'environnement (avec `APP_URL` = l'URL
   Vercel et l'URI de redirection ajoutée côté Google Cloud).
3. Déployer, puis refaire l'étape « refresh token » depuis `/admin` en
   production si besoin.

## 📁 Données sur le Drive

```
<DRIVE_FOLDER_PATH>/
├─ products.json           catalogue produits (prix par magasin + historique)
├─ settings.json           budget cible
└─ sessions-YYYY-MM.json   courses et dépenses du mois
```

Montants en centimes, dates en ISO. Détails du schéma dans la
[spec (§5)](doc/specifications.txt).

## 🛠️ Scripts

- `npm run dev` — développement (port 6001)
- `npm run build` / `npm run start` — production
- `npm run icons` — régénère les icônes PWA (`scripts/generate-icons.mjs`)

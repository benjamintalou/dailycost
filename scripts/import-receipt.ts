// Import ponctuel d'un ticket de caisse dans products.json (Drive).
// Client Drive minimal inliné : lib/drive.ts utilise une propriété de paramètre TS
// que le strip-types de Node ne supporte pas.
// Usage :
//   node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/import-receipt.ts          # dry-run
//   node --env-file-if-exists=.env --env-file-if-exists=.env.local scripts/import-receipt.ts --apply  # écrit sur Drive

import type { Product, ProductsFile } from "../lib/types.ts";

const STORE = "Biocoop";
const DATE = "2026-12-21"; // date du ticket

// [nom, prix unitaire en centimes]
const ITEMS: Array<[string, number]> = [
  ["Tartinable asperge 180g", 365],
  ["Tartinable aubergine 180g", 365],
  ["Miso de riz 200g", 570],
  ["Sirop d'érable 25cl", 565],
  ["Bière blonde Biclou 6.2° 75cl", 635],
  ["Cuisine soja 20cl", 125],
  ["Maïs pop corn 500g", 240],
  ["Pois chiches au naturel 450g", 430],
  ["Tamari sauce soja 200ml", 390],
  ["Tofu nature 2x125g", 270],
  ["Dessert soja chocolat 530g", 300],
  ["Olive verte dénoyautée 150g", 320],
  ["Purée de sésame blanc", 499],
  ["Sojade grecque nature 400g", 250],
  ["Tofu soyeux nature 2x120g", 280],
  ["Sucre canne roux Paraguay", 450],
  ["Farine de sarrasin 1kg", 680],
  ["Farine de pois chiches 500g", 420],
  ["Riz basmati complet 500g", 335],
  ["Papillon blanc 500g", 160],
  ["Vermicelle blanc 500g", 160],
  ["Tartine craquante quinoa France", 460],
  ["Chips pomme de terre au vinaigre", 345],
  ["Pain BIO Petit Épeautre", 610],
  ["Double concentré de tomate", 295],
];

// ---------------------------------------------------------------------------
// Mini client Drive (même logique que lib/drive.ts)
// ---------------------------------------------------------------------------

const DRIVE_API = "https://www.googleapis.com/drive/v3";
const DRIVE_UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";

async function getAccessToken(): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      refresh_token: process.env.GOOGLE_REFRESH_TOKEN!,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) throw new Error(`Token refresh failed (${res.status}): ${await res.text()}`);
  return ((await res.json()) as { access_token: string }).access_token;
}

const token = await getAccessToken();

async function driveFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error(`Drive API error (${res.status}): ${await res.text()}`);
  return res;
}

async function listFiles(q: string): Promise<Array<{ id: string; name: string }>> {
  const params = new URLSearchParams({ q, fields: "files(id,name)", pageSize: "1000" });
  const res = await driveFetch(`${DRIVE_API}/files?${params}`);
  return ((await res.json()) as { files: Array<{ id: string; name: string }> }).files ?? [];
}

const esc = (v: string) => v.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function resolveFolderId(): Promise<string> {
  const path = process.env.DRIVE_FOLDER_PATH || "APPS/dailycost/data";
  let parentId = "root";
  for (const segment of path.split("/").filter(Boolean)) {
    const files = await listFiles(
      `name = '${esc(segment)}' and '${parentId}' in parents and mimeType = '${FOLDER_MIME}' and trashed = false`,
    );
    const id = files[0]?.id;
    if (!id) throw new Error(`Dossier Drive introuvable : ${path} (segment « ${segment} »)`);
    parentId = id;
  }
  return parentId;
}

const folderId = await resolveFolderId();

async function findFileId(name: string): Promise<string | null> {
  const files = await listFiles(
    `name = '${esc(name)}' and '${folderId}' in parents and trashed = false`,
  );
  return files[0]?.id ?? null;
}

// ---------------------------------------------------------------------------
// Fusion du ticket dans le catalogue
// ---------------------------------------------------------------------------

const apply = process.argv.includes("--apply");

const fileId = await findFileId("products.json");
const file: ProductsFile = fileId
  ? ((await (await driveFetch(`${DRIVE_API}/files/${fileId}?alt=media`)).json()) as ProductsFile)
  : { version: 1, products: [] };

console.log(`Catalogue actuel : ${file.products.length} produit(s)`);
const existingStores = new Set(file.products.flatMap((p) => Object.keys(p.pricesByStore)));
if (existingStores.size) console.log(`Magasins existants : ${[...existingStores].join(", ")}`);

let created = 0;
let updated = 0;
const byName = new Map(file.products.map((p) => [p.name.toLowerCase(), p]));

for (const [name, price] of ITEMS) {
  const key = name.trim().toLowerCase();
  let product = byName.get(key);
  if (!product) {
    product = {
      id: crypto.randomUUID(),
      name: name.trim(),
      pricesByStore: {},
      lastPrice: price,
      lastUsedAt: DATE,
    } satisfies Product;
    file.products.push(product);
    byName.set(key, product);
    created++;
    console.log(`+ nouveau     ${name} — ${(price / 100).toFixed(2)} €`);
  } else {
    updated++;
    console.log(`~ mis à jour  ${name} — ${(price / 100).toFixed(2)} €`);
  }

  const storePrices = product.pricesByStore[STORE] ?? { lastPrice: price, history: [] };
  // Évite les doublons si le script est relancé.
  if (!storePrices.history.some((h) => h.date === DATE && h.price === price)) {
    storePrices.history.unshift({ date: DATE, price });
  }
  storePrices.lastPrice = price;
  product.pricesByStore[STORE] = storePrices;
  product.lastPrice = price;
  if (product.lastUsedAt < DATE) product.lastUsedAt = DATE;
}

console.log(`\n${created} créé(s), ${updated} déjà présent(s), magasin « ${STORE} », date ${DATE}`);

if (!apply) {
  console.log("Dry-run : rien n'a été écrit. Relancer avec --apply pour écrire sur Drive.");
  process.exit(0);
}

const body = JSON.stringify(file, null, 2);
if (fileId) {
  await driveFetch(`${DRIVE_UPLOAD}/files/${fileId}?uploadType=media`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body,
  });
} else {
  const boundary = "cabascope-boundary";
  const multipart =
    `--${boundary}\r\n` +
    `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify({ name: "products.json", parents: [folderId], mimeType: "application/json" }) +
    `\r\n--${boundary}\r\n` +
    `Content-Type: application/json\r\n\r\n` +
    body +
    `\r\n--${boundary}--`;
  await driveFetch(`${DRIVE_UPLOAD}/files?uploadType=multipart&fields=id`, {
    method: "POST",
    headers: { "Content-Type": `multipart/related; boundary=${boundary}` },
    body: multipart,
  });
}
console.log("✅ products.json écrit sur Drive.");

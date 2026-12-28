// Dépôt de données : lecture/écriture des JSON sur Drive + logique métier.
// Mono-utilisateur : stratégie simple read-modify-write, last write wins.

import { listDataFiles, readJsonFile, writeJsonFile } from "./drive";
import { monthOf } from "./dates";
import type {
  Catalog,
  CatalogProduct,
  CourseEntry,
  Entry,
  Product,
  ProductsFile,
  SessionsFile,
  Settings,
} from "./types";

const PRODUCTS_FILE = "products.json";
const SETTINGS_FILE = "settings.json";
const SESSIONS_PREFIX = "sessions-";

function sessionsFileName(month: string): string {
  return `${SESSIONS_PREFIX}${month}.json`;
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

export async function getSettings(): Promise<Settings> {
  const settings = await readJsonFile<Settings>(SETTINGS_FILE);
  return settings ?? { version: 1, budget: { monthly: null, weekly: null } };
}

export async function saveSettings(settings: Settings): Promise<void> {
  await writeJsonFile(SETTINGS_FILE, settings);
}

// ---------------------------------------------------------------------------
// Produits / catalogue
// ---------------------------------------------------------------------------

export async function getProducts(): Promise<ProductsFile> {
  const file = await readJsonFile<ProductsFile>(PRODUCTS_FILE);
  return file ?? { version: 1, products: [] };
}

async function saveProducts(file: ProductsFile): Promise<void> {
  await writeJsonFile(PRODUCTS_FILE, file);
}

export type RenameProductResult = "ok" | "not_found" | "conflict";

/**
 * Renomme un produit du catalogue. Refuse un nom déjà porté par un autre
 * produit (comparaison insensible à la casse, comme updateCatalogFromCourse).
 */
export async function renameProduct(id: string, rawName: string): Promise<RenameProductResult> {
  const name = rawName.trim();
  const file = await getProducts();
  const product = file.products.find((p) => p.id === id);
  if (!product) return "not_found";
  const key = name.toLowerCase();
  if (file.products.some((p) => p.id !== id && p.name.toLowerCase() === key)) {
    return "conflict";
  }
  if (product.name !== name) {
    product.name = name;
    await saveProducts(file);
  }
  return "ok";
}

/**
 * Catalogue minimal pour l'autocomplete côté client.
 * Magasins : dérivés des produits + des entrées du mois demandé et du précédent.
 */
export async function getCatalog(recentMonths: string[]): Promise<Catalog> {
  const [productsFile, ...monthFiles] = await Promise.all([
    getProducts(),
    ...recentMonths.map((m) => getMonthEntries(m)),
  ]);

  const products: CatalogProduct[] = productsFile.products
    .slice()
    .sort((a, b) => (a.lastUsedAt < b.lastUsedAt ? 1 : -1))
    .map((p) => ({
      name: p.name,
      lastPrice: p.lastPrice,
      byStore: Object.fromEntries(
        Object.entries(p.pricesByStore).map(([store, sp]) => [store, sp.lastPrice]),
      ),
    }));

  const stores = new Set<string>();
  const buyers = new Set<string>();
  for (const p of productsFile.products) {
    for (const store of Object.keys(p.pricesByStore)) stores.add(store);
  }
  for (const entries of monthFiles) {
    for (const e of entries) {
      stores.add(e.store);
      if (e.buyer) buyers.add(e.buyer);
    }
  }

  const frSort = (values: Set<string>) =>
    [...values].sort((a, b) => a.localeCompare(b, "fr"));
  return { products, stores: frSort(stores), buyers: frSort(buyers) };
}

/**
 * Met à jour le catalogue après clôture d'une course : pour chaque ligne cochée,
 * le prix retenu (réel si saisi, sinon estimé) alimente l'historique du couple
 * produit + magasin.
 */
export async function updateCatalogFromCourse(course: CourseEntry): Promise<void> {
  const file = await getProducts();
  const byName = new Map(file.products.map((p) => [p.name.toLowerCase(), p]));
  let changed = false;

  for (const item of course.items) {
    if (!item.checked) continue;
    const price = item.actualPrice ?? item.estimatedPrice;
    if (!(price > 0)) continue;
    const key = item.name.trim().toLowerCase();
    if (!key) continue;

    let product = byName.get(key);
    if (!product) {
      product = {
        id: crypto.randomUUID(),
        name: item.name.trim(),
        pricesByStore: {},
        lastPrice: price,
        lastUsedAt: course.date,
      };
      file.products.push(product);
      byName.set(key, product);
    }

    const storePrices = product.pricesByStore[course.store] ?? {
      lastPrice: price,
      history: [],
    };
    storePrices.history.unshift({ date: course.date, price });
    storePrices.lastPrice = price;
    product.pricesByStore[course.store] = storePrices;
    product.lastPrice = price;
    if (product.lastUsedAt < course.date) product.lastUsedAt = course.date;
    changed = true;
  }

  if (changed) await saveProducts(file);
}

// ---------------------------------------------------------------------------
// Entrées (courses + dépenses rapides), un fichier par mois
// ---------------------------------------------------------------------------

export async function getMonthEntries(month: string): Promise<Entry[]> {
  const file = await readJsonFile<SessionsFile>(sessionsFileName(month));
  return file?.entries ?? [];
}

async function saveMonthEntries(month: string, entries: Entry[]): Promise<void> {
  const sorted = entries
    .slice()
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  await writeJsonFile(sessionsFileName(month), { version: 1, entries: sorted });
}

/** Liste des mois ayant un fichier de sessions, du plus récent au plus ancien. */
export async function listMonths(): Promise<string[]> {
  const names = await listDataFiles(SESSIONS_PREFIX);
  return names
    .map((n) => n.slice(SESSIONS_PREFIX.length).replace(/\.json$/, ""))
    .filter((m) => /^\d{4}-\d{2}$/.test(m))
    .sort()
    .reverse();
}

export async function addEntry(entry: Entry): Promise<void> {
  const month = monthOf(entry.date);
  const entries = await getMonthEntries(month);
  await saveMonthEntries(month, [...entries, entry]);
}

/**
 * Retrouve une entrée par id. `hintMonth` est essayé d'abord ; si l'entrée
 * n'y est pas (date déplacée), tous les mois sont parcourus.
 */
export async function findEntry(
  id: string,
  hintMonth?: string,
): Promise<{ entry: Entry; month: string } | null> {
  if (hintMonth) {
    const entries = await getMonthEntries(hintMonth);
    const entry = entries.find((e) => e.id === id);
    if (entry) return { entry, month: hintMonth };
  }
  const months = (await listMonths()).filter((m) => m !== hintMonth);
  for (const month of months) {
    const entries = await getMonthEntries(month);
    const entry = entries.find((e) => e.id === id);
    if (entry) return { entry, month };
  }
  return null;
}

/**
 * Remplace une entrée. Si sa date a changé de mois, elle est déplacée
 * d'un fichier mensuel à l'autre.
 */
export async function updateEntry(id: string, previousMonth: string, entry: Entry): Promise<void> {
  const newMonth = monthOf(entry.date);
  const previousEntries = await getMonthEntries(previousMonth);
  const without = previousEntries.filter((e) => e.id !== id);

  if (newMonth === previousMonth) {
    await saveMonthEntries(previousMonth, [...without, entry]);
    return;
  }
  const newEntries = await getMonthEntries(newMonth);
  await saveMonthEntries(newMonth, [...newEntries.filter((e) => e.id !== id), entry]);
  await saveMonthEntries(previousMonth, without);
}

export async function deleteEntry(id: string, month: string): Promise<void> {
  const entries = await getMonthEntries(month);
  await saveMonthEntries(month, entries.filter((e) => e.id !== id));
}

/** Toutes les entrées de tous les mois (historique complet). */
export async function getAllEntries(): Promise<Map<string, Entry[]>> {
  const months = await listMonths();
  const result = new Map<string, Entry[]>();
  const files = await Promise.all(months.map((m) => getMonthEntries(m)));
  months.forEach((m, i) => result.set(m, files[i]));
  return result;
}

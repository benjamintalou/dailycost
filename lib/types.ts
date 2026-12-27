// Tous les montants sont en centimes (entiers).
// Toutes les dates sont en ISO : YYYY-MM-DD (horodatages en ISO 8601).

export type PricePoint = {
  date: string;
  price: number;
};

export type StorePrices = {
  lastPrice: number;
  history: PricePoint[];
};

export type Product = {
  id: string;
  name: string;
  pricesByStore: Record<string, StorePrices>;
  lastPrice: number;
  lastUsedAt: string;
};

export type ProductsFile = {
  version: 1;
  products: Product[];
};

export type CourseItem = {
  id: string;
  name: string;
  quantity: number;
  estimatedPrice: number;
  checked: boolean;
  actualPrice: number | null;
};

export type CourseStatus = "prevue" | "effectuee";

export type CourseEntry = {
  id: string;
  type: "course";
  status: CourseStatus;
  store: string;
  /** Qui fait les courses (liste libre, autocomplete). */
  buyer?: string | null;
  date: string;
  items: CourseItem[];
  actualTotal: number | null;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
};

export type DepenseEntry = {
  id: string;
  type: "depense";
  store: string;
  /** Qui a fait la dépense (liste libre, autocomplete). */
  buyer?: string | null;
  date: string;
  amount: number;
  createdAt: string;
  updatedAt: string;
};

export type Entry = CourseEntry | DepenseEntry;

export type SessionsFile = {
  version: 1;
  entries: Entry[];
};

export type Settings = {
  version: 1;
  budget: {
    monthly: number | null;
    weekly: number | null;
  };
};

/** Catalogue minimal envoyé au client pour l'autocomplete. */
export type CatalogProduct = {
  name: string;
  lastPrice: number;
  byStore: Record<string, number>;
};

export type Catalog = {
  products: CatalogProduct[];
  stores: string[];
  /** Personnes ayant déjà fait des courses (pour l'autocomplete). */
  buyers: string[];
};

/** Estimation : prix réel s'il est saisi, sinon prix estimé, pour chaque ligne. */
export function estimatedTotal(course: Pick<CourseEntry, "items">): number {
  return course.items.reduce((sum, it) => {
    const unit = it.actualPrice ?? it.estimatedPrice;
    return sum + Math.round(it.quantity * unit);
  }, 0);
}

/** Total courant en magasin : lignes cochées, au prix réel si saisi, sinon estimé. */
export function checkedTotal(course: Pick<CourseEntry, "items">): number {
  return course.items.reduce((sum, it) => {
    if (!it.checked) return sum;
    const unit = it.actualPrice ?? it.estimatedPrice;
    return sum + Math.round(it.quantity * unit);
  }, 0);
}

/** Montant comptabilisé dans les bilans. */
export function entryAmount(entry: Entry): number | null {
  if (entry.type === "depense") return entry.amount;
  if (entry.status === "effectuee") return entry.actualTotal ?? 0;
  return null;
}

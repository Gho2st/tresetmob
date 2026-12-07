import "server-only";
import { prisma } from "@/lib/prisma";
import { lowestPriceBeforeReduction } from "@/lib/price-history";
import { sortBySize } from "@/lib/sizes";
import { cacheForStore } from "@/lib/store-cache";
import type {
  Prisma,
  Product as PrismaProduct,
  ProductVariant,
} from "@/lib/generated/prisma/client";

export type { ProductVariant };
export type Product = PrismaProduct & {
  variants: ProductVariant[];
  /** Najniższa cena z 30 dni przed obniżką; null, gdy historia jej nie zna. */
  lowestPriceCents: number | null;
  /** Od kiedy obowiązuje obecna cena (ostatnia zmiana w historii cen). */
  priceSince: Date | null;
};

const include = {
  variants: true,
  priceHistory: { select: { priceCents: true, createdAt: true } },
} satisfies Prisma.ProductInclude;

type ProductWithHistory = Prisma.ProductGetPayload<{ include: typeof include }>;

// Historię zamieniamy na jedną liczbę od razu tutaj, żeby do komponentów
// (także klienckich) nie leciała cała lista wpisów.
// Tu też układamy rozmiary od najmniejszego — baza oddaje warianty w kolejności
// dodania, a ta w panelu bywa przypadkowa.
function withLowestPrice({ priceHistory, ...product }: ProductWithHistory): Product {
  return {
    ...product,
    variants: sortBySize(product.variants),
    lowestPriceCents: lowestPriceBeforeReduction(priceHistory),
    priceSince: priceHistory.reduce<Date | null>(
      (latest, entry) => (!latest || entry.createdAt > latest ? entry.createdAt : latest),
      null,
    ),
  };
}

export async function getProducts() {
  const products = await prisma.product.findMany({
    orderBy: [{ sortOrder: "asc" }, { createdAt: "desc" }],
    include,
  });
  return products.map(withLowestPrice);
}

const loadStoreProducts = cacheForStore("products", getProducts);

/** Katalog dla publicznych stron — z cache'u (lib/store-cache.ts). */
export async function getStoreProducts(): Promise<Product[]> {
  const products = await loadStoreProducts();
  return products.map((product) => ({
    ...product,
    createdAt: new Date(product.createdAt),
    updatedAt: new Date(product.updatedAt),
    releasedAt: new Date(product.releasedAt),
    priceSince: product.priceSince && new Date(product.priceSince),
  }));
}

// Z całego katalogu, a nie osobnym zapytaniem — dzięki temu boty trafiające na
// nieistniejące produkty nie budzą bazy.
export async function getStoreProduct(slug: string) {
  return (await getStoreProducts()).find((product) => product.slug === slug) ?? null;
}

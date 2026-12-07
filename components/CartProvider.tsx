"use client";

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { CartItem } from "@/lib/cart";

const STORAGE_KEY = "tresetmob-cart";
const DISCOUNT_STORAGE_KEY = "tresetmob-discount";
// Numer nieopłaconego zamówienia z ostatniej próby płatności (patrz kasa).
export const PENDING_ORDER_STORAGE_KEY = "tresetmob-pending-order";

type CartContextValue = {
  items: CartItem[];
  addItem: (item: Omit<CartItem, "quantity">, quantity?: number) => void;
  removeItem: (slug: string, size: string) => void;
  updateQuantity: (slug: string, size: string, quantity: number) => void;
  /** Nowe ceny po slugu — gdy zmieniły się, odkąd produkt trafił do koszyka. */
  updatePrices: (prices: Record<string, number>) => void;
  clear: () => void;
  // Sam kod wpisany w koszyku — kasa sprawdza go jeszcze raz na serwerze, bo
  // jednorazowy kod z newslettera mógł się w międzyczasie zużyć.
  discountCode: string | null;
  setDiscountCode: (code: string | null) => void;
  count: number;
  subtotal: number;
};

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [discountCode, setDiscountCode] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    // Odczyt localStorage musi czekać na mount, żeby uniknąć rozjazdu SSR/klient —
    // celowe setState w efekcie, nie da się tego zrobić w lazy initializerze useState.
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (stored) setItems(JSON.parse(stored));
      setDiscountCode(window.localStorage.getItem(DISCOUNT_STORAGE_KEY));
    } catch {
      // ignore malformed/unavailable storage
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    // Tryb prywatny potrafi odmówić zapisu — koszyk działa wtedy do końca wizyty.
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore unavailable storage
    }
  }, [items, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      if (discountCode) window.localStorage.setItem(DISCOUNT_STORAGE_KEY, discountCode);
      else window.localStorage.removeItem(DISCOUNT_STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  }, [discountCode, hydrated]);

  const addItem: CartContextValue["addItem"] = (item, quantity = 1) => {
    setItems((prev) => {
      const existing = prev.find(
        (i) => i.slug === item.slug && i.size === item.size,
      );
      if (existing) {
        return prev.map((i) =>
          i.slug === item.slug && i.size === item.size
            ? { ...i, quantity: i.quantity + quantity }
            : i,
        );
      }
      return [...prev, { ...item, quantity }];
    });
  };

  const removeItem: CartContextValue["removeItem"] = (slug, size) => {
    setItems((prev) =>
      prev.filter((i) => !(i.slug === slug && i.size === size)),
    );
  };

  const updateQuantity: CartContextValue["updateQuantity"] = (
    slug,
    size,
    quantity,
  ) => {
    if (quantity < 1) return removeItem(slug, size);
    setItems((prev) =>
      prev.map((i) =>
        i.slug === slug && i.size === size ? { ...i, quantity } : i,
      ),
    );
  };

  const updatePrices: CartContextValue["updatePrices"] = (prices) => {
    setItems((prev) =>
      prev.map((i) => ({ ...i, priceCents: prices[i.slug] ?? i.priceCents })),
    );
  };

  const clear = () => {
    setItems([]);
    setDiscountCode(null);
    // Od razu też z localStorage: strona potwierdzenia płatności czyści koszyk
    // w efekcie, który rusza przed wczytaniem koszyka przez ten provider — bez
    // tego wczytanie przywróciłoby właśnie opłacone produkty.
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      window.localStorage.removeItem(DISCOUNT_STORAGE_KEY);
      window.localStorage.removeItem(PENDING_ORDER_STORAGE_KEY);
    } catch {
      // ignore unavailable storage
    }
  };

  const count = useMemo(
    () => items.reduce((sum, i) => sum + i.quantity, 0),
    [items],
  );

  const subtotal = useMemo(
    () => items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0),
    [items],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateQuantity,
        updatePrices,
        clear,
        discountCode,
        setDiscountCode,
        count,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within a CartProvider");
  return ctx;
}

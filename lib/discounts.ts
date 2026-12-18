// Bez "server-only" — liczenie rabatu działa też w podsumowaniu koszyka.
// Same kody leżą w bazie (lib/discount-codes.ts i newsletter).
import { SHOP_POLICY } from "@/lib/shop-policy";

export const DISCOUNT_TYPES = ["percent", "amount", "shipping"] as const;
export type DiscountType = (typeof DISCOUNT_TYPES)[number];

export type Discount = {
  code: string;
  label: string;
  // "shipping" nie rusza ceny produktów, tylko zeruje koszt dostawy.
  type: DiscountType;
  value: number; // "amount" jest w groszach, tak jak reszta cen w apce
  // Kod działa dopiero od tej wartości produktów w koszyku.
  minOrderCents?: number | null;
};

export function discountLabel(type: DiscountType, value: number): string {
  if (type === "shipping") return "Darmowa dostawa";
  if (type === "percent") return `-${value}%`;
  const zl = value / 100;
  return `-${Number.isInteger(zl) ? zl : zl.toFixed(2).replace(".", ",")} zł`;
}

/** Czy koszyk spełnia minimalną kwotę kodu. */
export function meetsMinimum(subtotal: number, discount: Discount): boolean {
  return !discount.minOrderCents || subtotal >= discount.minOrderCents;
}

export function discountAmount(subtotal: number, discount: Discount): number {
  if (discount.type === "shipping" || !meetsMinimum(subtotal, discount)) return 0;
  const raw =
    discount.type === "percent"
      ? (subtotal * discount.value) / 100
      : discount.value;
  return Math.min(raw, subtotal);
}

export function deliveryCost(discount: Discount | null, subtotal: number): number {
  return discount?.type === "shipping" && meetsMinimum(subtotal, discount)
    ? 0
    : SHOP_POLICY.deliveryCostCents;
}

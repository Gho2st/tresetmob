import "server-only";
import { prisma } from "@/lib/prisma";
import { discountLabel, type Discount, type DiscountType } from "@/lib/discounts";

/**
 * Kod z panelu jako rabat — tylko aktywny, przed datą ważności i z wolnym
 * limitem użyć. Minimalnej kwoty nie sprawdzamy tutaj, bo koszyk może się
 * jeszcze zmienić: pilnuje jej podsumowanie i składanie zamówienia.
 */
export async function findDiscountCode(code: string): Promise<Discount | null> {
  const normalized = code.trim().toUpperCase();
  if (!normalized) return null;

  const row = await prisma.discountCode.findUnique({ where: { code: normalized } });
  if (!row?.active) return null;
  if (row.validUntil && row.validUntil.getTime() < Date.now()) return null;
  if (row.usageLimit !== null && row.usedCount >= row.usageLimit) return null;

  const type = row.type as DiscountType;
  return {
    code: row.code,
    label: discountLabel(type, row.value),
    type,
    value: row.value,
    minOrderCents: row.minOrderCents,
  };
}

/** Wołane z notyfikacji HotPay po opłaceniu — wtedy kod liczy się jako użyty. */
export async function markDiscountCodeUsed(code: string | null) {
  if (!code) return;
  await prisma.discountCode.updateMany({
    where: { code },
    data: { usedCount: { increment: 1 } },
  });
}

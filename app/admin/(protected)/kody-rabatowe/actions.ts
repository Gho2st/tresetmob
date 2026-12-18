"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/admin";
import { prisma } from "@/lib/prisma";
import { DISCOUNT_TYPES, type DiscountType } from "@/lib/discounts";

const PATH = "/admin/kody-rabatowe";
const CODE_RE = /^[A-Z0-9_-]{3,30}$/;

export type CreateCodeResult = { ok: true } | { ok: false; error: string };

/** „12,50” albo „12.50” → 1250 groszy; puste pole → null. */
function parseZloty(raw: FormDataEntryValue | null): number | null | "invalid" {
  const text = String(raw ?? "").trim().replace(",", ".");
  if (!text) return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < 0) return "invalid";
  return Math.round(value * 100);
}

/**
 * Data z kalendarza to dzień, a kod ma działać do jego końca — liczonego
 * po polsku, nie w UTC serwera (inaczej wygasałby o 1:00 albo 2:00 w nocy).
 */
function endOfDayInWarsaw(date: string): Date {
  const utc = new Date(`${date}T23:59:59.999Z`);
  const asWarsaw = new Date(utc.toLocaleString("en-US", { timeZone: "Europe/Warsaw" }));
  const asUtc = new Date(utc.toLocaleString("en-US", { timeZone: "UTC" }));
  return new Date(utc.getTime() - (asWarsaw.getTime() - asUtc.getTime()));
}

export async function createDiscountCode(formData: FormData): Promise<CreateCodeResult> {
  await requireAdmin();

  const code = String(formData.get("code") ?? "").trim().toUpperCase();
  const type = String(formData.get("type") ?? "") as DiscountType;
  const rawValue = String(formData.get("value") ?? "").trim().replace(",", ".");
  const minOrderCents = parseZloty(formData.get("minOrder"));
  const rawLimit = String(formData.get("usageLimit") ?? "").trim();
  const validUntilRaw = String(formData.get("validUntil") ?? "").trim();

  if (!CODE_RE.test(code)) {
    return { ok: false, error: "Kod: 3–30 znaków, tylko litery, cyfry, „-” i „_”." };
  }
  // Ten prefiks należy do jednorazowych kodów z newslettera.
  if (code.startsWith("NEWS-")) {
    return { ok: false, error: "Kody zaczynające się od „NEWS-” są zarezerwowane dla newslettera." };
  }
  if (!DISCOUNT_TYPES.includes(type)) {
    return { ok: false, error: "Wybierz rodzaj rabatu." };
  }

  let value = 0;
  if (type === "percent") {
    value = Number(rawValue);
    if (!Number.isInteger(value) || value < 1 || value > 100) {
      return { ok: false, error: "Rabat procentowy: liczba całkowita od 1 do 100." };
    }
  } else if (type === "amount") {
    const cents = parseZloty(rawValue);
    if (cents === null || cents === "invalid" || cents === 0) {
      return { ok: false, error: "Wpisz kwotę rabatu w złotych, np. 20 albo 19,99." };
    }
    value = cents;
  }

  if (minOrderCents === "invalid") {
    return { ok: false, error: "Minimalna kwota koszyka musi być liczbą." };
  }

  let usageLimit: number | null = null;
  if (rawLimit) {
    usageLimit = Number(rawLimit);
    if (!Number.isInteger(usageLimit) || usageLimit < 1) {
      return { ok: false, error: "Limit użyć: liczba całkowita od 1 w górę (albo puste pole)." };
    }
  }

  let validUntil: Date | null = null;
  if (validUntilRaw) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntilRaw)) {
      return { ok: false, error: "Nieprawidłowa data ważności." };
    }
    validUntil = endOfDayInWarsaw(validUntilRaw);
    if (validUntil.getTime() < Date.now()) {
      return { ok: false, error: "Data ważności jest już w przeszłości." };
    }
  }

  const existing = await prisma.discountCode.findUnique({ where: { code } });
  if (existing) {
    return { ok: false, error: `Kod „${code}” już istnieje.` };
  }

  await prisma.discountCode.create({
    data: {
      code,
      type,
      value,
      minOrderCents: minOrderCents || null,
      usageLimit,
      validUntil,
    },
  });
  revalidatePath(PATH);
  return { ok: true };
}

export async function toggleDiscountCode(id: string) {
  await requireAdmin();
  const row = await prisma.discountCode.findUnique({ where: { id } });
  if (!row) return;
  await prisma.discountCode.update({ where: { id }, data: { active: !row.active } });
  revalidatePath(PATH);
}

// Zamówienia trzymają kod jako tekst, więc usunięcie kodu nie rusza historii.
export async function deleteDiscountCode(id: string) {
  await requireAdmin();
  await prisma.discountCode.deleteMany({ where: { id } });
  revalidatePath(PATH);
}

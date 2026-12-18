"use server";

import { prisma } from "@/lib/prisma";
import {
  discountAmount,
  meetsMinimum,
  deliveryCost,
  type Discount,
} from "@/lib/discounts";
import { findNewsletterDiscount, subscribe } from "@/lib/newsletter";
import { findDiscountCode } from "@/lib/discount-codes";
import { formatPrice } from "@/lib/cart";
import { after } from "next/server";
import { initHotpayPayment, siteUrl } from "@/lib/hotpay";
import { auth } from "@/auth";
import { findOrCreateUserId } from "@/lib/users";
import { isValidNip, normalizeNip } from "@/lib/nip";
import { isAdminEmail } from "@/lib/admin-credentials";
import { getShopSettings } from "@/lib/shop-settings";
import { abandonStaleOrders, abandonSupersededOrder } from "@/lib/orders";

// Z przeglądarki przyjmujemy tylko CO klient kupuje (slug, rozmiar, ilość) i
// jaki kod wpisał. Ceny, rabat i sumę liczy serwer z bazy — inaczej podmieniony
// request mógłby przepuścić zamówienie za dowolną kwotę prosto do bramki.
//
// title i priceCents to wyłącznie to, co klient widział w koszyku: nazwa do
// komunikatu i cena do wykrycia, że w międzyczasie się zmieniła.
type OrderLine = {
  slug: string;
  size: string;
  quantity: number;
  title: string;
  priceCents: number;
};

type CreateOrderInput = {
  email: string;
  phone: string;
  firstName: string;
  lastName: string;
  deliveryMethod: "kurier" | "paczkomat";
  address?: string;
  postalCode?: string;
  city?: string;
  inpostPoint?: string;
  acceptedTerms: boolean;
  newsletter?: boolean;
  // Obecne tylko przy zakupie na firmę (faktura VAT).
  company?: {
    name: string;
    nip: string;
    address: string;
    postalCode: string;
    city: string;
  } | null;
  items: OrderLine[];
  discountCode?: string | null;
  // Nieopłacone zamówienie z poprzedniej próby w tej przeglądarce — po
  // ponownym złożeniu oznaczamy je jako porzucone, żeby nie dublować zamówień.
  previousOrderNumber?: string | null;
};

/** Kod z panelu albo jednorazowy kod z newslettera. */
async function resolveDiscount(code: string): Promise<Discount | null> {
  return (await findDiscountCode(code)) ?? (await findNewsletterDiscount(code));
}

/**
 * Sprawdzenie kodu w podsumowaniu koszyka. Kody z newslettera są w bazie,
 * więc nie da się ich już sprawdzić samą listą po stronie przeglądarki.
 */
export async function checkDiscountCode(code: string) {
  return resolveDiscount(code);
}

// Błąd, którego treść można pokazać klientowi. Zwykłe `throw` z Server Action
// Next na produkcji zamienia na ogólny komunikat, więc te zwracamy jako wartość.
class CheckoutError extends Error {
  constructor(
    message: string,
    readonly fix: CheckoutFix = {},
  ) {
    super(message);
  }
}

// Co przeglądarka ma poprawić u siebie, zanim klient spróbuje jeszcze raz.
type CheckoutFix = {
  invalidDiscount?: boolean;
  /** Klient musi coś zmienić w koszyku. */
  cart?: boolean;
  prices?: Record<string, number>;
};

// Najmniejsza kwota, jaką przyjęła bramka HotPay w testach.
const MIN_PAYMENT_CENTS = 100;

export async function createOrder(
  input: CreateOrderInput,
): Promise<
  { redirectUrl: string; orderNumber: string } | ({ error: string } & CheckoutFix)
> {
  try {
    return await placeOrder(input);
  } catch (error) {
    if (error instanceof CheckoutError) return { error: error.message, ...error.fix };
    throw error;
  }
}

function generateOrderNumber() {
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `TM-${Date.now().toString(36).toUpperCase()}${random}`;
}

async function priceLines(lines: OrderLine[]) {
  const products = await prisma.product.findMany({
    where: { slug: { in: [...new Set(lines.map((l) => l.slug))] } },
    include: { variants: true },
  });
  const bySlug = new Map(products.map((p) => [p.slug, p]));

  return lines.map((line) => {
    const product = bySlug.get(line.slug);
    if (!product) {
      throw new CheckoutError(
        `„${line.title}” nie jest już w sprzedaży. Usuń ten produkt z koszyka, żeby złożyć zamówienie.`,
        { cart: true },
      );
    }
    if (!Number.isInteger(line.quantity) || line.quantity < 1 || line.quantity > 99) {
      throw new CheckoutError("Nieprawidłowa ilość.");
    }
    const variant = product.variants.find((v) => v.size === line.size);
    const stock = variant?.stock ?? 0;
    if (stock < line.quantity) {
      const name = `„${product.title}” w rozmiarze ${line.size}`;
      throw new CheckoutError(
        stock === 0
          ? `${name} właśnie się wyprzedał. Usuń go z koszyka, żeby złożyć zamówienie.`
          : `${name}: zostało tylko ${stock} szt. Zmniejsz ilość w koszyku.`,
        { cart: true },
      );
    }

    return {
      productSlug: product.slug,
      title: product.title,
      image: product.images[0] ?? "",
      size: line.size,
      quantity: line.quantity,
      priceCents: product.salePriceCents ?? product.priceCents,
    };
  });
}

async function placeOrder(input: CreateOrderInput) {
  // Strona kasy też to sprawdza, ale akcję da się wywołać z pominięciem strony.
  const settings = await getShopSettings();
  if (settings.maintenance && !isAdminEmail((await auth())?.user?.email)) {
    throw new CheckoutError(settings.maintenanceMessage);
  }
  if (!input.email || !input.phone || !input.firstName || !input.lastName) {
    throw new CheckoutError("Uzupełnij dane kontaktowe.");
  }
  if (input.deliveryMethod === "kurier" && (!input.address || !input.postalCode || !input.city)) {
    throw new CheckoutError("Uzupełnij adres dostawy.");
  }
  if (input.deliveryMethod === "paczkomat" && !input.inpostPoint) {
    throw new CheckoutError("Wybierz paczkomat.");
  }
  const company = input.company
    ? {
        name: input.company.name.trim(),
        nip: normalizeNip(input.company.nip),
        address: input.company.address.trim(),
        postalCode: input.company.postalCode.trim(),
        city: input.company.city.trim(),
      }
    : null;
  if (company) {
    if (!company.name || !company.address || !company.postalCode || !company.city) {
      throw new CheckoutError("Uzupełnij dane firmy do faktury.");
    }
    if (!isValidNip(company.nip)) {
      throw new CheckoutError("Nieprawidłowy NIP.");
    }
  }
  if (!input.acceptedTerms) {
    throw new CheckoutError("Zaakceptuj regulamin sklepu.");
  }
  if (input.items.length === 0) {
    throw new CheckoutError("Koszyk jest pusty.");
  }

  const items = await priceLines(input.items);
  // Koszyk pamięta ceny z chwili dodania. Bez tego klient widziałby jedną
  // kwotę w podsumowaniu, a inną dopiero w bramce.
  if (items.some((item, i) => item.priceCents !== input.items[i].priceCents)) {
    throw new CheckoutError(
      "Ceny produktów w Twoim koszyku się zmieniły. Zaktualizowaliśmy podsumowanie — sprawdź kwotę i kliknij ponownie.",
      { prices: Object.fromEntries(items.map((i) => [i.productSlug, i.priceCents])) },
    );
  }
  const subtotalCents = items.reduce((sum, i) => sum + i.priceCents * i.quantity, 0);
  const discount = input.discountCode
    ? await resolveDiscount(input.discountCode)
    : null;
  if (input.discountCode && !discount) {
    throw new CheckoutError(
      `Kod „${input.discountCode}” nie jest już ważny, więc usunęliśmy go z podsumowania. Sprawdź kwotę i kliknij ponownie.`,
      { invalidDiscount: true },
    );
  }
  // Podsumowanie nie nalicza rabatu poniżej progu, więc tu tylko łapiemy
  // koszyk zmieniony w innej karcie po zastosowaniu kodu.
  if (discount && !meetsMinimum(subtotalCents, discount)) {
    throw new CheckoutError(
      `Kod „${discount.code}” działa od ${formatPrice(discount.minOrderCents ?? 0)} w koszyku. Dodaj produkty albo usuń kod.`,
    );
  }
  const discountCents = discount ? Math.round(discountAmount(subtotalCents, discount)) : 0;
  const totalCents = subtotalCents - discountCents + deliveryCost(discount, subtotalCents);
  // Rabat pokrywający całość przy darmowej dostawie dałby 0 zł, a takiej
  // płatności bramka nie przyjmie — lepiej powiedzieć to klientowi wprost.
  if (totalCents < MIN_PAYMENT_CENTS) {
    throw new CheckoutError("Minimalna kwota do zapłaty to 1,00 zł.");
  }

  const number = generateOrderNumber();

  // Najpierw inicjujemy płatność — zamówienie zapisujemy dopiero, gdy bramka
  // zwróci link, żeby nie zostawiać "martwych" zamówień po nieudanej inicjalizacji.
  const init = await initHotpayPayment({
    orderNumber: number,
    amountCents: totalCents,
    description: `Zamówienie ${number}`,
    email: input.email,
    returnUrl: `${siteUrl()}/kasa/potwierdzenie?number=${number}`,
  });
  if (!init.ok) {
    throw new CheckoutError(init.error);
  }

  // Zalogowany klient dostaje zamówienie przypięte do konta — panel odróżnia
  // dzięki temu zakupy z konta od zakupów jako gość.
  const session = await auth();
  const userId = session?.user?.email
    ? await findOrCreateUserId(session.user.email, session.user.name)
    : null;

  if (input.previousOrderNumber) {
    await abandonSupersededOrder(input.previousOrderNumber, input.email);
  }
  await abandonStaleOrders();

  // Potwierdzenie mailowe wysyła webhook HotPay po zaksięgowaniu płatności.
  await prisma.order.create({
    data: {
      number,
      userId,
      customerEmail: input.email,
      customerName: `${input.firstName} ${input.lastName}`.trim(),
      phone: input.phone,
      deliveryMethod: input.deliveryMethod,
      address: input.address,
      postalCode: input.postalCode,
      city: input.city,
      inpostPoint: input.inpostPoint,
      paymentMethod: "hotpay",
      companyName: company?.name,
      companyNip: company?.nip,
      companyAddress: company
        ? `${company.address}, ${company.postalCode} ${company.city}`
        : undefined,
      paymentStatus: "oczekuje",
      subtotalCents,
      discountCents,
      discountCode: discount?.code,
      totalCents,
      items: { create: items },
    },
  });

  // Zapis z checkboxa w kasie idzie tą samą drogą co ze stopki — z mailem
  // potwierdzającym, bo zgoda musi być potwierdzona. Klient nie czeka na SMTP.
  if (input.newsletter) {
    after(() => subscribe(input.email, "kasa"));
  }

  return { redirectUrl: init.url, orderNumber: number };
}

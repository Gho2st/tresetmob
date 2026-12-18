import { NextResponse, after } from "next/server";
import { revalidateStore } from "@/lib/store-cache";
import { prisma } from "@/lib/prisma";
import {
  parseHotpayAmount,
  verifyHotpayNotification,
  type HotpayNotification,
} from "@/lib/hotpay";
import { sendOrderConfirmationEmail } from "@/lib/mail";
import { markNewsletterCodeUsed } from "@/lib/newsletter";
import { markDiscountCodeUsed } from "@/lib/discount-codes";

export async function POST(request: Request) {
  const formData = await request.formData();
  const fields = Object.fromEntries(formData.entries()) as HotpayNotification;

  if (!verifyHotpayNotification(fields)) {
    console.warn("HotPay: odrzucona notyfikacja (sekret/podpis)", {
      order: fields.ID_ZAMOWIENIA,
      status: fields.STATUS,
      hasSecure: fields.SECURE !== undefined,
    });
    return new NextResponse("invalid signature", { status: 400 });
  }

  const order = await prisma.order.findUnique({
    where: { number: fields.ID_ZAMOWIENIA },
    include: { items: true },
  });
  if (!order) {
    console.warn("HotPay: notyfikacja dla nieznanego zamówienia", fields.ID_ZAMOWIENIA);
    return new NextResponse("order not found", { status: 404 });
  }

  // Podpis potwierdza, że notyfikacja przyszła z HotPay — a to, że dotyczy
  // dokładnie tej kwoty, na którą wystawiliśmy płatność.
  const paidCents = parseHotpayAmount(fields.KWOTA);
  if (fields.STATUS === "SUCCESS" && paidCents !== order.totalCents) {
    console.warn("HotPay: niezgodna kwota", {
      order: order.number,
      received: fields.KWOTA,
      expectedCents: order.totalCents,
    });
    return new NextResponse("amount mismatch", { status: 400 });
  }

  if (fields.STATUS === "SUCCESS") {
    const paid = await prisma.$transaction(async (tx) => {
      // Warunkowy update zamiast sprawdzenia w JS — HotPay potrafi powtórzyć
      // notyfikację, a dwie równoległe nie mogą obie zdjąć stanów i wysłać maila.
      const { count } = await tx.order.updateMany({
        where: { id: order.id, paymentStatus: { not: "oplacone" } },
        data: { paymentStatus: "oplacone", paymentRef: fields.ID_PLATNOSCI },
      });
      if (count === 0) return false;

      for (const item of order.items) {
        await tx.productVariant.updateMany({
          where: { size: item.size, product: { slug: item.productSlug } },
          data: { stock: { decrement: item.quantity } },
        });
      }
      // Dwa opłacone zamówienia na ostatnią sztukę — stan nie schodzi poniżej zera.
      await tx.productVariant.updateMany({
        where: { stock: { lt: 0 } },
        data: { stock: 0 },
      });
      return true;
    });

    if (paid) {
      // Stany magazynowe widać na stronach produktów i w sklepie, nie tylko w panelu.
      revalidateStore();
      // Jednorazowy kod z newslettera zużywa dopiero opłacone zamówienie —
      // porzucona płatność nie może go „spalić”.
      await markNewsletterCodeUsed(order.discountCode);
      // Kody z panelu liczą użycia tak samo — dopiero po opłaceniu.
      await markDiscountCodeUsed(order.discountCode);
      after(() => sendOrderConfirmationEmail({ ...order, paymentStatus: "oplacone" }));
    }
  } else if (fields.STATUS === "FAILURE") {
    await prisma.order.update({
      where: { id: order.id },
      data: { paymentStatus: "nieudane", paymentRef: fields.ID_PLATNOSCI },
    });
  }
  // PENDING — nic nie robimy, czekamy na kolejną notyfikację.

  return new NextResponse("OK", { status: 200 });
}

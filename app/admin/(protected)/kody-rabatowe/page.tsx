import { prisma } from "@/lib/prisma";
import { formatPrice } from "@/lib/cart";
import { discountLabel, type DiscountType } from "@/lib/discounts";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import DeleteButton from "@/components/admin/DeleteButton";
import DiscountCodeForm from "./DiscountCodeForm";
import { deleteDiscountCode, toggleDiscountCode } from "./actions";

const date = (d: Date) =>
  d.toLocaleDateString("pl-PL", {
    timeZone: "Europe/Warsaw",
    day: "numeric",
    month: "short",
    year: "numeric",
  });

type Row = Awaited<ReturnType<typeof prisma.discountCode.findMany>>[number];

/** Dlaczego kod działa albo nie — jeden status, najważniejszy powód. */
function status(row: Row): { label: string; className: string } {
  if (!row.active) return { label: "Wyłączony", className: "border-black/20 text-black/45" };
  if (row.validUntil && row.validUntil.getTime() < Date.now()) {
    return { label: "Wygasł", className: "border-black/20 text-black/45" };
  }
  if (row.usageLimit !== null && row.usedCount >= row.usageLimit) {
    return { label: "Limit wyczerpany", className: "border-amber-600 text-amber-700" };
  }
  return { label: "Aktywny", className: "border-green-700 text-green-700" };
}

export default async function AdminKodyRabatowe() {
  const codes = await prisma.discountCode.findMany({
    orderBy: [{ active: "desc" }, { createdAt: "desc" }],
  });

  return (
    <div className="flex flex-col gap-10">
      <AdminPageHeader
        title="Kody rabatowe"
        description="Kody, które klienci wpisują w koszyku. Jednorazowe kody -10% z newslettera wydawane są automatycznie i nie pojawiają się tutaj."
      />

      <section className="flex flex-col gap-4">
        <h2 className="text-xs tracking-widest text-black/55 uppercase">Nowy kod</h2>
        <DiscountCodeForm />
      </section>

      <section className="flex flex-col gap-4">
        <h2 className="text-xs tracking-widest text-black/55 uppercase">
          Wszystkie kody
        </h2>
        {codes.length === 0 ? (
          <p className="border-y border-black/10 py-6 text-sm text-black/45">
            Nie ma jeszcze żadnych kodów.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-black/10 border-y border-black/10">
            {codes.map((row) => {
              const s = status(row);
              const conditions = [
                row.minOrderCents ? `od ${formatPrice(row.minOrderCents)}` : null,
                row.validUntil ? `do ${date(row.validUntil)}` : null,
                row.usageLimit !== null
                  ? `użyto ${row.usedCount} z ${row.usageLimit}`
                  : `użyto ${row.usedCount}×`,
              ].filter(Boolean);

              return (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4"
                >
                  <div className="flex min-w-0 flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-3">
                      <span
                        className={`font-mono text-sm font-semibold tracking-wider ${
                          s.label === "Aktywny" ? "" : "text-black/45"
                        }`}
                      >
                        {row.code}
                      </span>
                      <span className="text-sm">
                        {discountLabel(row.type as DiscountType, row.value)}
                      </span>
                      <span
                        className={`border px-1.5 py-0.5 text-[10px] tracking-widest uppercase ${s.className}`}
                      >
                        {s.label}
                      </span>
                    </div>
                    <span className="text-xs text-black/45">{conditions.join(" · ")}</span>
                  </div>

                  <div className="flex items-center gap-5">
                    <form action={toggleDiscountCode.bind(null, row.id)}>
                      <button
                        type="submit"
                        className="text-xs tracking-widest uppercase underline underline-offset-4 hover:text-black/60"
                      >
                        {row.active ? "Wyłącz" : "Włącz"}
                      </button>
                    </form>
                    <DeleteButton
                      action={deleteDiscountCode.bind(null, row.id)}
                      confirm={`Usunąć kod „${row.code}”? Złożone już zamówienia zostaną bez zmian.`}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

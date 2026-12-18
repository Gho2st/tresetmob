"use client";

import { useRef, useState, useTransition } from "react";
import { unstable_rethrow } from "next/navigation";
import FormAlert from "@/components/FormAlert";
import type { DiscountType } from "@/lib/discounts";
import { createDiscountCode } from "./actions";

const INPUT =
  "w-full border border-black/20 px-4 py-3 text-sm placeholder:text-black/30 focus:border-black focus:outline-none";
const LABEL = "text-xs tracking-widest text-black/40 uppercase";

const TYPES: { id: DiscountType; label: string }[] = [
  { id: "percent", label: "Procent" },
  { id: "amount", label: "Kwota" },
  { id: "shipping", label: "Darmowa dostawa" },
];

/** Bez 0/O i 1/I — kody przepisuje się ręcznie z postów i stories. */
function randomCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export default function DiscountCodeForm() {
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState<DiscountType>("percent");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      ref={formRef}
      action={(formData) =>
        startTransition(async () => {
          setError(null);
          setSaved(null);
          try {
            const result = await createDiscountCode(formData);
            if (!result.ok) {
              setError(result.error);
              return;
            }
            setSaved(code.trim().toUpperCase());
            setCode("");
            formRef.current?.reset();
            setType("percent");
          } catch (err) {
            unstable_rethrow(err);
            setError("Nie udało się zapisać kodu. Sprawdź połączenie i spróbuj ponownie.");
          }
        })
      }
      className="flex flex-col gap-5 border border-black/10 p-5 sm:p-6"
    >
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label htmlFor="code" className={LABEL}>
            Kod
          </label>
          <div className="flex gap-2">
            <input
              id="code"
              name="code"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="np. BLACKFRIDAY"
              autoComplete="off"
              spellCheck={false}
              maxLength={30}
              className={`${INPUT} font-mono uppercase placeholder:font-sans placeholder:normal-case`}
            />
            <button
              type="button"
              onClick={() => setCode(randomCode())}
              className="shrink-0 border border-black/20 px-4 text-xs tracking-widest uppercase transition-colors hover:border-black"
            >
              Losuj
            </button>
          </div>
        </div>

        <fieldset className="flex flex-col gap-2">
          <legend className={`${LABEL} mb-2`}>Rodzaj rabatu</legend>
          <div className="flex">
            {TYPES.map((t) => (
              <label
                key={t.id}
                className={`flex flex-1 cursor-pointer items-center justify-center border px-2 py-3 text-center text-xs transition-colors not-first:-ml-px ${
                  type === t.id
                    ? "relative z-10 border-black bg-black text-white"
                    : "border-black/20 hover:border-black/40"
                }`}
              >
                <input
                  type="radio"
                  name="type"
                  value={t.id}
                  checked={type === t.id}
                  onChange={() => setType(t.id)}
                  className="sr-only"
                />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {type !== "shipping" && (
          <div className="flex flex-col gap-2">
            <label htmlFor="value" className={LABEL}>
              {type === "percent" ? "Rabat (%)" : "Rabat (zł)"}
            </label>
            <input
              id="value"
              name="value"
              required
              inputMode={type === "percent" ? "numeric" : "decimal"}
              placeholder={type === "percent" ? "np. 15" : "np. 20"}
              className={INPUT}
            />
          </div>
        )}
        <div className="flex flex-col gap-2">
          <label htmlFor="minOrder" className={LABEL}>
            Min. koszyk (zł)
          </label>
          <input
            id="minOrder"
            name="minOrder"
            inputMode="decimal"
            placeholder="bez minimum"
            className={INPUT}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="usageLimit" className={LABEL}>
            Limit użyć
          </label>
          <input
            id="usageLimit"
            name="usageLimit"
            inputMode="numeric"
            placeholder="bez limitu"
            className={INPUT}
          />
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="validUntil" className={LABEL}>
            Ważny do
          </label>
          <input id="validUntil" name="validUntil" type="date" className={INPUT} />
        </div>
      </div>

      {error && <FormAlert>{error}</FormAlert>}

      <div className="flex flex-wrap items-center gap-4">
        <button
          type="submit"
          disabled={pending}
          className="bg-black px-6 py-3 text-xs tracking-widest text-white uppercase transition-colors hover:bg-neutral-800 disabled:bg-neutral-300"
        >
          {pending ? "Zapisywanie…" : "Dodaj kod"}
        </button>
        {saved && !pending && (
          <span role="status" className="text-xs text-black/50">
            Dodano kod „{saved}”.
          </span>
        )}
      </div>
    </form>
  );
}

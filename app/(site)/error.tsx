"use client";

import Link from "next/link";

// Nieprzewidziany błąd w sklepie — Nav i Footer zostają, bo są w layoucie.
export default function SiteError({ retry }: { error: Error; retry: () => void }) {
  return (
    <section
      role="alert"
      className="flex min-h-[calc(100svh-3.5rem)] w-full flex-col items-center justify-center gap-6 bg-white px-6 text-center text-black"
    >
      <span className="text-xs tracking-[0.3em] text-black/40">BŁĄD</span>
      <h1 className="font-display text-5xl uppercase tracking-tight">
        Coś poszło nie tak
      </h1>
      <p className="max-w-sm text-sm leading-relaxed text-black/50">
        Nie udało się wczytać tej strony. To problem po naszej stronie — spróbuj
        ponownie za chwilę.
      </p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="bg-black px-7 py-4 text-sm tracking-[0.15em] text-white uppercase transition-colors hover:bg-neutral-800"
        >
          Spróbuj ponownie
        </button>
        <Link
          href="/centrum-pomocy"
          className="border border-black/30 px-7 py-4 text-sm tracking-[0.15em] uppercase transition-colors hover:border-black hover:bg-black hover:text-white"
        >
          Centrum pomocy
        </Link>
      </div>
    </section>
  );
}

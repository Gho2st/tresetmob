"use client";

// Nieprzewidziany błąd w panelu — zamiast ogólnego ekranu Next.
export default function AdminError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4 py-10">
      <h1 className="font-display text-3xl tracking-tight uppercase sm:text-4xl">
        Coś poszło nie tak
      </h1>
      <p className="text-sm text-black/50">
        Nie udało się wykonać tej operacji. Spróbuj ponownie.
        {error.digest && <> Kod błędu do znalezienia w logach: {error.digest}</>}
      </p>
      <button
        type="button"
        onClick={() => retry()}
        className="border border-black/30 px-5 py-2.5 text-sm tracking-widest uppercase transition-colors hover:border-black hover:bg-black hover:text-white"
      >
        Spróbuj ponownie
      </button>
    </div>
  );
}

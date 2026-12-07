import type { ReactNode } from "react";

/** Komunikat błędu przy formularzu — jeden wygląd w sklepie i w panelu. */
export default function FormAlert({ children }: { children: ReactNode }) {
  return (
    <div
      role="alert"
      className="border border-red-700/40 bg-red-50 px-4 py-3 text-left text-sm leading-relaxed text-red-800"
    >
      {children}
    </div>
  );
}

"use client";

import { useTransition } from "react";

type Props = { action: () => Promise<void>; confirm: string };

// Jedno przypadkowe dotknięcie nie może skasować produktu.
export default function DeleteButton({ action, confirm }: Props) {
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => {
        if (window.confirm(confirm)) startTransition(action);
      }}
      className="text-xs tracking-widest text-red-700 uppercase underline underline-offset-4 hover:text-red-900 disabled:opacity-50"
    >
      {pending ? "Usuwanie…" : "Usuń"}
    </button>
  );
}

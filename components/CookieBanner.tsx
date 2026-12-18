"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ANALYTICS_ENABLED,
  CONSENT_KEY,
  OPEN_CONSENT_EVENT,
  type ConsentChoice,
} from "@/lib/consent";

function readChoice(): ConsentChoice | null {
  try {
    const value = localStorage.getItem(CONSENT_KEY);
    return value === "granted" || value === "denied" ? value : null;
  } catch {
    return null;
  }
}

/** Cookies Google Analytics (_ga, _ga_XXXX) — usuwane przy cofnięciu zgody. */
function removeAnalyticsCookies() {
  const domain = location.hostname.replace(/^www\./, "");
  for (const entry of document.cookie.split(";")) {
    const name = entry.split("=")[0].trim();
    if (!name.startsWith("_ga")) continue;
    for (const d of ["", `; domain=.${domain}`, `; domain=${location.hostname}`]) {
      document.cookie = `${name}=; Max-Age=0; path=/${d}`;
    }
  }
}

export default function CookieBanner() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!ANALYTICS_ENABLED) return;
    // localStorage jest dostępny dopiero po stronie klienta, stąd efekt.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (readChoice() === null) setOpen(true);
    const reopen = () => setOpen(true);
    window.addEventListener(OPEN_CONSENT_EVENT, reopen);
    return () => window.removeEventListener(OPEN_CONSENT_EVENT, reopen);
  }, []);

  const choose = (choice: ConsentChoice) => {
    try {
      localStorage.setItem(CONSENT_KEY, choice);
    } catch {
      // Prywatne okno bez dostępu do pamięci — baner wróci przy następnym wejściu.
    }
    window.gtag?.("consent", "update", { analytics_storage: choice });
    if (choice === "granted") window.tresetmobLoadGoogleTag?.();
    else removeAnalyticsCookies();
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-label="Zgoda na pliki cookies"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-black/10 bg-white text-black shadow-[0_-10px_40px_-15px_rgba(0,0,0,0.25)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:max-w-md sm:border"
    >
      <div className="flex flex-col gap-4 p-5 sm:p-6">
        <p className="text-sm leading-relaxed text-black/70">
          Używamy niezbędnych plików cookies, żeby sklep działał. Za Twoją zgodą
          użyjemy też cookies Google Analytics, żeby sprawdzić, jak korzystasz
          ze strony.{" "}
          <Link
            href="/polityka-prywatnosci"
            className="text-black underline underline-offset-4 hover:text-black/60"
          >
            Więcej
          </Link>
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => choose("denied")}
            className="flex-1 border border-black/30 py-3 text-xs tracking-[0.15em] uppercase transition-colors hover:border-black"
          >
            Tylko niezbędne
          </button>
          <button
            type="button"
            onClick={() => choose("granted")}
            className="flex-1 bg-black py-3 text-xs tracking-[0.15em] text-white uppercase transition-colors hover:bg-neutral-800"
          >
            Akceptuję
          </button>
        </div>
      </div>
    </div>
  );
}

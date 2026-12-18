"use client";

import { ANALYTICS_ENABLED, OPEN_CONSENT_EVENT } from "@/lib/consent";

/** Zgodę trzeba móc zmienić równie łatwo, jak się ją dało (RODO art. 7 ust. 3). */
export default function CookieSettingsButton() {
  if (!ANALYTICS_ENABLED) return null;
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new Event(OPEN_CONSENT_EVENT))}
      className="w-fit text-left transition-colors hover:text-white/70"
    >
      Ustawienia cookies
    </button>
  );
}

// Bez "server-only" — z tych stałych korzystają baner (klient) i tag Google.

export const GA_ID = "G-R4SHHT27E6";

// Statystyki zbieramy tylko z produkcji — wejścia z `next dev` zaśmiecałyby
// raporty i zabierały baner przy każdym teście.
export const ANALYTICS_ENABLED = process.env.NODE_ENV === "production";

export const CONSENT_KEY = "tresetmob-consent";
export type ConsentChoice = "granted" | "denied";

/** Zdarzenie, którym link „Ustawienia cookies” w stopce otwiera baner ponownie. */
export const OPEN_CONSENT_EVENT = "tresetmob:cookie-settings";

declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    tresetmobLoadGoogleTag?: () => void;
  }
}

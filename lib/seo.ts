export const BRAND = "Tresetmob";

/**
 * Google pokazuje w wynikach ok. 155 znaków opisu — dłuższy tekst przycinamy
 * na granicy słowa, żeby nie urywał się w połowie wyrazu.
 */
export function metaDescription(text: string, max = 155) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[,.;:–—-]+$/, "")}…`;
}

/**
 * Dane strukturalne do <script type="application/ld+json">. "<" zamieniamy na
 * unicode, żeby tekst z bazy (np. opis produktu) nie mógł zamknąć znacznika.
 */
export function jsonLd(data: object) {
  return { __html: JSON.stringify(data).replace(/</g, "\\u003c") };
}

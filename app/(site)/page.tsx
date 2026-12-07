import type { Metadata } from "next";
import Hero from "@/components/Hero";
import Insta from "@/components/Insta";
import Wanted from "@/components/items/Wanted";
import { SITE_URL } from "@/lib/contact";
import { SOCIAL_LINKS } from "@/lib/social";
import { BRAND, jsonLd } from "@/lib/seo";

export const revalidate = 86400;

export const metadata: Metadata = {
  alternates: { canonical: "/" },
};

const ORGANIZATION = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#organization`,
      name: BRAND,
      url: SITE_URL,
      logo: `${SITE_URL}/logo.png`,
      sameAs: SOCIAL_LINKS.map((social) => social.href),
    },
    {
      "@type": "WebSite",
      "@id": `${SITE_URL}/#website`,
      name: BRAND,
      url: SITE_URL,
      inLanguage: "pl-PL",
      publisher: { "@id": `${SITE_URL}/#organization` },
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/sklep?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
  ],
};

export default function Home() {
  return (
    <div>
      {/* Hero to samo zdjęcie z przyciskiem, więc nagłówek strony jest tylko
          dla wyszukiwarek i czytników ekranu — wygląd zostaje bez zmian. */}
      <h1 className="sr-only">Tresetmob — streetwear z Polski: bluzy i koszulki oversize</h1>
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ORGANIZATION)} />
      <Hero />
      <Wanted />
      <Insta />
    </div>
  );
}

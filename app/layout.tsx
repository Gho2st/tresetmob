import type { Metadata } from "next";
import { Pragati_Narrow } from "next/font/google";
import "./globals.css";
import { SITE_URL } from "@/lib/contact";

const displayFont = Pragati_Narrow({
  weight: "400",
  variable: "--font-display",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // Bez tego zdjęcia produktów w openGraph (ścieżki względne) nie pokazują się
  // w podglądzie linku na Messengerze/Instagramie.
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Tresetmob — streetwear z Polski | Bluzy i koszulki oversize",
    template: "%s | Tresetmob",
  },
  description:
    "Tresetmob to polska marka streetwear. Bluzy i koszulki oversize szyte i drukowane w Polsce. Limitowane dropy, wysyłka InPost w ciągu 3 dni roboczych.",
  applicationName: "Tresetmob",
  openGraph: {
    type: "website",
    locale: "pl_PL",
    siteName: "Tresetmob",
  },
  twitter: { card: "summary_large_image" },
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className={` ${displayFont.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}

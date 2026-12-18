import { SessionProvider } from "next-auth/react";
import Nav from "@/components/Nav";
import Footer from "@/components/Footer";
import MaintenanceBanner from "@/components/MaintenanceBanner";
import { CartProvider } from "@/components/CartProvider";
import GoogleTag from "@/components/GoogleTag";
import CookieBanner from "@/components/CookieBanner";

// Wspólny szkielet sklepu — używany przez app/(site)/layout.tsx oraz app/not-found.tsx,
// który renderuje się poza grupą (site), więc sam nie dostałby Nav/Footera.
export default function SiteShell({ children }: { children: React.ReactNode }) {
  return (
    <SessionProvider>
      <CartProvider>
        <Nav />
        <MaintenanceBanner />
        <main className="flex-1">{children}</main>
        <Footer />
        <CookieBanner />
        {/* Tylko w sklepie — wejścia do panelu admina nie trafiają do statystyk. */}
        <GoogleTag />
      </CartProvider>
    </SessionProvider>
  );
}

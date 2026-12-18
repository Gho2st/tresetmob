import Script from "next/script";
import { ANALYTICS_ENABLED, CONSENT_KEY, GA_ID } from "@/lib/consent";

/**
 * Tag Google w trybie zgody podstawowym (Consent Mode v2): sam skrypt Google
 * ładuje się dopiero po kliknięciu „Akceptuję” w banerze, a przed zgodą nie
 * wysyłamy niczego. Zgoda zapamiętana w przeglądarce ładuje go od razu.
 *
 * Wszystko siedzi w jednym skrypcie, bo kolejność ma znaczenie: domyślne
 * ustawienia zgody muszą trafić do dataLayer przed załadowaniem gtm.js.
 */
export default function GoogleTag() {
  if (!ANALYTICS_ENABLED) return null;

  return (
    <Script id="google-tag" strategy="afterInteractive">
      {`
        window.dataLayer = window.dataLayer || [];
        function gtag(){dataLayer.push(arguments);}
        window.gtag = gtag;
        var stored = null;
        try { stored = localStorage.getItem(${JSON.stringify(CONSENT_KEY)}); } catch (e) {}
        gtag('consent', 'default', {
          ad_storage: 'denied',
          ad_user_data: 'denied',
          ad_personalization: 'denied',
          analytics_storage: stored === 'granted' ? 'granted' : 'denied'
        });
        gtag('js', new Date());
        window.tresetmobLoadGoogleTag = function () {
          if (document.getElementById('google-tag-src')) return;
          var s = document.createElement('script');
          s.id = 'google-tag-src';
          s.async = true;
          s.src = 'https://www.googletagmanager.com/gtm.js?id=${GA_ID}';
          document.head.appendChild(s);
        };
        if (stored === 'granted') window.tresetmobLoadGoogleTag();
      `}
    </Script>
  );
}

import NextAuth from "next-auth";
import Google from "next-auth/providers/google";
import Facebook from "next-auth/providers/facebook";
import Credentials from "next-auth/providers/credentials";
import { verifyAdminCredentials } from "@/lib/admin-credentials";
import { recordSignIn } from "@/lib/users";

// Provider bez kluczy wywala się dopiero w momencie kliknięcia przycisku, więc
// dokładamy Facebooka tylko wtedy, gdy jest skonfigurowany. Strona logowania
// czyta tę samą flagę i po prostu nie pokazuje przycisku, którego nie ma czym
// obsłużyć.
//
// TYMCZASOWO WYŁĄCZONE: logowanie klientów przez Facebooka wymaga od Meta
// weryfikacji firmy, której na razie nie da się przejść. Żeby przywrócić,
// usuń `false &&` (i dopisz Facebooka z powrotem w polityce prywatności).
export const FACEBOOK_ENABLED =
  false && Boolean(process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET);

export const {
  handlers: { GET, POST },
  auth,
  signIn,
  signOut,
} = NextAuth({
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    }),
    ...(FACEBOOK_ENABLED
      ? [
          Facebook({
            clientId: process.env.FACEBOOK_CLIENT_ID,
            clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
          }),
        ]
      : []),
    // Logowanie e-mail+hasło TYLKO dla admina (ADMIN_EMAILS + ADMIN_CREDENTIALS) —
    // klienci sklepu logują się wyłącznie przez OAuth, patrz app/(site)/logowanie.
    Credentials({
      credentials: {
        email: { label: "E-mail", type: "email" },
        password: { label: "Hasło", type: "password" },
      },
      async authorize(credentials) {
        const email = String(credentials?.email ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!email || !password) return null;

        const valid = await verifyAdminCredentials(email, password);
        if (!valid) return null;

        return { id: email, email };
      },
    }),
  ],
  session: { strategy: "jwt" },
  // Bez tego nieudane logowanie kończy się na angielskiej stronie Auth.js.
  pages: { signIn: "/logowanie", error: "/logowanie" },
  callbacks: {
    // Tożsamość klienta stoi u nas wyłącznie na adresie e-mail: po nim
    // dopasowujemy zamówienia (lib/orders.ts) i sprawdzamy allow-listę admina
    // (lib/admin.ts). Facebook potrafi e-maila nie oddać — konto założone na
    // numer telefonu albo cofnięta zgoda. Taka sesja przeszłaby logowanie, po
    // czym requireUser odbiłby klienta z powrotem na /logowanie bez słowa
    // wyjaśnienia, więc odrzucamy ją tutaj i mówimy, co się stało.
    async signIn({ user, account }) {
      if (!user.email) return "/logowanie?blad=brak-emaila";
      // Hasłem loguje się tylko admin, więc liczymy wyłącznie logowania OAuth.
      if (account && account.provider !== "credentials") {
        await recordSignIn({
          email: user.email,
          name: user.name,
          provider: account.provider,
        });
      }
      return true;
    },
  },
});

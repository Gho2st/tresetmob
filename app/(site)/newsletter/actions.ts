"use server";

import { redirect } from "next/navigation";
import { confirm, subscribe, unsubscribe } from "@/lib/newsletter";

export type SubscribeState =
  | { status: "idle" }
  | { status: "ok" }
  | { status: "error"; message: string };

export async function subscribeToNewsletter(
  _prev: SubscribeState,
  formData: FormData,
): Promise<SubscribeState> {
  // Ukryte pole — człowiek go nie widzi, bot wypełnia wszystko. Udajemy
  // sukces, żeby bot nie miał powodu próbować inaczej.
  if (formData.get("website")) return { status: "ok" };

  // Formularz jest w stopce każdej strony — wyjątek zastąpiłby ekranem błędu
  // to, co klient właśnie ogląda.
  try {
    const result = await subscribe(String(formData.get("email") ?? ""), "stopka");
    if (result.ok) return { status: "ok" };
    if (result.reason === "email") {
      return { status: "error", message: "Podaj poprawny adres e-mail." };
    }
  } catch (error) {
    console.error("Zapis na newsletter nie powiódł się:", error);
  }
  return {
    status: "error",
    message: "Nie udało się wysłać maila potwierdzającego. Spróbuj ponownie za chwilę.",
  };
}

// Potwierdzenie i wypis idą przyciskiem, nie samym wejściem w link — skanery
// poczty otwierają linki z maili i „klikałyby” je za klienta.
export async function confirmSubscription(token: string) {
  await confirm(token);
  redirect(`/newsletter/potwierdz?token=${token}`);
}

export async function unsubscribeFromNewsletter(token: string) {
  await unsubscribe(token);
  redirect(`/newsletter/wypisz?token=${token}`);
}

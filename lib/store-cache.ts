import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";

// Neon liczy każdą minutę, w której baza nie śpi, a zasypia dopiero po kilku
// minutach ciszy — jedno zapytanie od bota kosztuje więc tyle, co kilka minut
// pracy. Dlatego publiczne strony czytają dane z cache'u, a nie z bazy.
const STORE_TAG = "store";
const MAX_AGE_SECONDS = 24 * 60 * 60;

/**
 * Wynik musi przeżyć JSON — daty wracają jako tekst i trzeba je odtworzyć.
 * Klucz zawiera id deploymentu, żeby nowa wersja kodu nie dostała danych
 * w kształcie sprzed zmiany.
 */
export function cacheForStore<T>(key: string, load: () => Promise<T>) {
  return unstable_cache(load, [key, process.env.VERCEL_DEPLOYMENT_ID ?? "local"], {
    tags: [STORE_TAG],
    revalidate: MAX_AGE_SECONDS,
  });
}

/** Po każdej zmianie widocznej w sklepie: od razu świeże dane i strony. */
export function revalidateStore() {
  revalidateTag(STORE_TAG, { expire: 0 });
  // "/" jako sam literal path czasem nie odświeża cache'u ISR na Vercelu przy
  // wizytach spoza sesji, która wywołała akcję — "layout" wymusza pełną inwalidację.
  revalidatePath("/", "layout");
}

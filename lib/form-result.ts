// Błąd, którego treść ma zobaczyć admin w formularzu. Zwykłe `throw` z Server
// Action Next na produkcji zamienia na bezimienny 500, więc takie błędy
// wracają z akcji jako wartość.
export class FormError extends Error {}

export type FormResult = { error: string } | undefined;

type Messages = {
  /** Naruszony @unique w bazie. */
  duplicate?: string;
  /** Edytowany rekord zniknął. */
  missing?: string;
};

function databaseMessage(error: unknown, messages: Messages) {
  const code = error instanceof Error && "code" in error ? error.code : null;
  if (code === "P2002") return messages.duplicate;
  if (code === "P2025") return messages.missing;
}

/**
 * Cokolwiek spoza FormError i podanych komunikatów leci dalej — w tym
 * redirect(), który Next realizuje wyjątkiem.
 */
export async function formResult(
  run: () => Promise<void>,
  messages: Messages = {},
): Promise<FormResult> {
  try {
    await run();
  } catch (error) {
    if (error instanceof FormError) return { error: error.message };
    const message = databaseMessage(error, messages);
    if (message) return { error: message };
    throw error;
  }
}

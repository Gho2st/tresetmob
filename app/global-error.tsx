"use client";

// Ostatnia deska ratunku, gdy wywali się sam główny layout. Nie ma tu stylów
// strony, stąd style wpisane wprost.
export default function GlobalError({ retry }: { error: Error; retry: () => void }) {
  return (
    <html lang="pl">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 16,
          padding: 24,
          textAlign: "center",
          fontFamily: "Arial, Helvetica, sans-serif",
          background: "#fff",
          color: "#000",
        }}
      >
        <title>Coś poszło nie tak | Tresetmob</title>
        <h1>Coś poszło nie tak</h1>
        <p>Nie udało się wczytać strony. Spróbuj ponownie za chwilę.</p>
        <button
          type="button"
          onClick={() => retry()}
          style={{ background: "#000", color: "#fff", border: 0, padding: "16px 28px", fontSize: 14 }}
        >
          Spróbuj ponownie
        </button>
      </body>
    </html>
  );
}

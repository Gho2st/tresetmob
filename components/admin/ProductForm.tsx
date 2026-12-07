"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import FormAlert from "@/components/FormAlert";
import { unstable_rethrow } from "next/navigation";
import type { FormResult } from "@/lib/form-result";
import type { Product } from "@/lib/products";
import { uploadProductImage } from "./actions";
import { tooLarge, tooLargeMessage } from "./image-limit";

type ProductFormProps = {
  action: (formData: FormData) => Promise<FormResult>;
  product?: Omit<Product, "lowestPriceCents" | "priceSince">;
  sizeCharts: { id: string; name: string }[];
};

type ImageEntry = { id: string; alt: string } & (
  | { kind: "existing"; url: string }
  | { kind: "pending"; file: File; previewUrl: string }
);

type VariantRow = {
  id: string;
  size: string;
  stock: string;
};

const toDateInput = (date: Date) => date.toISOString().slice(0, 10);

function slugify(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function ProductForm({
  action,
  product,
  sizeCharts,
}: ProductFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [title, setTitle] = useState(product?.title ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(false);
  const [variants, setVariants] = useState<VariantRow[]>(
    product?.variants.map((v) => ({
      id: v.id,
      size: v.size,
      stock: String(v.stock),
    })) ?? [],
  );
  const [newSize, setNewSize] = useState("");
  const [images, setImages] = useState<ImageEntry[]>(
    product?.images.map((url, index) => ({
      kind: "existing" as const,
      id: url,
      url,
      alt: product.imageAlts[index] ?? "",
    })) ?? [],
  );
  const [dragId, setDragId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTitleChange = (value: string) => {
    setTitle(value);
    if (!slugTouched) setSlug(slugify(value));
  };

  const addVariant = () => {
    const size = newSize.trim();
    if (!size) return;
    if (variants.some((v) => v.size === size)) {
      setError(`Rozmiar ${size} jest już na liście.`);
      return;
    }
    setError(null);
    setVariants((prev) => [...prev, { id: crypto.randomUUID(), size, stock: "0" }]);
    setNewSize("");
  };

  const removeVariant = (id: string) => {
    setVariants((prev) => prev.filter((v) => v.id !== id));
  };

  const updateVariantStock = (id: string, stock: string) => {
    setVariants((prev) => prev.map((v) => (v.id === id ? { ...v, stock } : v)));
  };

  const handleFiles = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const rejected = Array.from(files).find(tooLarge);
    setError(rejected ? tooLargeMessage(rejected) : null);
    const accepted = Array.from(files).filter((file) => !tooLarge(file));
    const next: ImageEntry[] = accepted.map((file) => ({
      kind: "pending",
      id: crypto.randomUUID(),
      file,
      previewUrl: URL.createObjectURL(file),
      alt: "",
    }));
    setImages((prev) => [...prev, ...next]);
  };

  const updateAlt = (id: string, alt: string) => {
    setImages((prev) => prev.map((i) => (i.id === id ? { ...i, alt } : i)));
  };

  const removeImage = (id: string) => {
    setImages((prev) => {
      const target = prev.find((i) => i.id === id);
      if (target?.kind === "pending") URL.revokeObjectURL(target.previewUrl);
      return prev.filter((i) => i.id !== id);
    });
  };

  const moveImage = (fromId: string, toId: string) => {
    if (fromId === toId) return;
    setImages((prev) => {
      const fromIndex = prev.findIndex((i) => i.id === fromId);
      const toIndex = prev.findIndex((i) => i.id === toId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const next = [...prev];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
  };

  // Przeciąganie opiera się na HTML5 drag and drop, które na ekranie dotykowym
  // w ogóle nie startuje — stąd druga droga: przesuwanie o jedno miejsce.
  const shiftImage = (index: number, delta: number) => {
    setImages((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formRef.current) return;
    setError(null);

    // Serwer sprawdza to samo, ale dopiero po wgraniu zdjęć.
    if (variants.length === 0) {
      setError("Dodaj co najmniej jeden rozmiar.");
      return;
    }
    if (images.length === 0) {
      setError("Dodaj co najmniej jedno zdjęcie.");
      return;
    }

    setSaving(true);

    let orderedUrls: string[];
    try {
      orderedUrls = await Promise.all(
        images.map(async (entry) => {
          if (entry.kind === "existing") return entry.url;
          const body = new FormData();
          body.set("file", entry.file);
          const { url } = await uploadProductImage(body);
          return url;
        }),
      );
    } catch {
      setError("Nie udało się wgrać zdjęć. Spróbuj zapisać ponownie.");
      setSaving(false);
      return;
    }

    const formData = new FormData(formRef.current);
    formData.delete("images");
    formData.delete("imageAlts");
    orderedUrls.forEach((url, index) => {
      formData.append("images", url);
      formData.append("imageAlts", images[index].alt.trim());
    });

    // Zdjęcia są już wgrane — gdyby zapis się nie udał, ponowna próba nie może
    // wysyłać ich drugi raz.
    const urlById = new Map(images.map((entry, i) => [entry.id, orderedUrls[i]]));
    setImages((prev) =>
      prev.map((entry) => {
        const url = urlById.get(entry.id);
        if (entry.kind === "existing" || !url) return entry;
        URL.revokeObjectURL(entry.previewUrl);
        return { kind: "existing", id: entry.id, url, alt: entry.alt };
      }),
    );

    try {
      const result = await action(formData);
      if (!result) return;
      setError(result.error);
    } catch (err) {
      // Udany zapis kończy się redirectem, a ten Next realizuje wyjątkiem.
      unstable_rethrow(err);
      setError("Nie udało się zapisać. Sprawdź połączenie i spróbuj ponownie.");
    }
    setSaving(false);
  };

  return (
    <form ref={formRef} onSubmit={handleSubmit} className="flex max-w-xl flex-col gap-8">
      <div className="flex flex-col gap-2">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Tytuł
        </label>
        <input
          name="title"
          required
          value={title}
          onChange={(e) => handleTitleChange(e.target.value)}
          className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Slug (adres URL)
        </label>
        <input
          name="slug"
          required
          value={slug}
          onChange={(e) => {
            setSlugTouched(true);
            setSlug(e.target.value);
          }}
          className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Data premiery
        </label>
        <input
          name="releasedAt"
          required
          type="date"
          defaultValue={toDateInput(product?.releasedAt ?? new Date())}
          className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
        />
        <span className="text-xs text-black/40">
          Po tej dacie sortuje „Najnowsze” w sklepie.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="flex flex-col gap-2">
          <label className="text-xs tracking-widest text-black/40 uppercase">
            Cena (zł)
          </label>
          <input
            name="price"
            required
            type="text"
            inputMode="decimal"
            defaultValue={product ? (product.priceCents / 100).toFixed(2) : ""}
            placeholder="359.00"
            className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
          />
        </div>

        <div className="flex flex-col gap-2">
          <label className="text-xs tracking-widest text-black/40 uppercase">
            Cena promocyjna (zł)
          </label>
          <input
            name="salePrice"
            type="text"
            inputMode="decimal"
            defaultValue={
              product?.salePriceCents != null
                ? (product.salePriceCents / 100).toFixed(2)
                : ""
            }
            placeholder="puste = brak promocji"
            className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Opis
        </label>
        <textarea
          name="description"
          required
          rows={4}
          defaultValue={product?.description}
          className="border border-black/20 px-4 py-3 text-sm focus:border-black focus:outline-none"
        />
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Rozmiary i stan magazynowy
        </label>
        <div className="flex flex-col gap-2">
          {variants.map((v) => (
            <div key={v.id} className="flex items-center gap-2">
              <span className="flex w-16 items-center border border-black/20 px-3 py-2 text-sm">
                {v.size}
              </span>
              <input type="hidden" name="variantSize" value={v.size} />
              <input
                type="number"
                min={0}
                name="variantStock"
                value={v.stock}
                onChange={(e) => updateVariantStock(v.id, e.target.value)}
                className="w-24 border border-black/20 px-3 py-2 text-sm focus:border-black focus:outline-none"
              />
              <span className="text-xs text-black/40">szt.</span>
              <button
                type="button"
                onClick={() => removeVariant(v.id)}
                aria-label={`Usuń rozmiar ${v.size}`}
                className="ml-auto text-black/40 hover:text-black"
              >
                ×
              </button>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={newSize}
            onChange={(e) => setNewSize(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addVariant();
              }
            }}
            placeholder="np. M"
            className="min-w-0 flex-1 border border-black/20 px-4 py-2 text-sm focus:border-black focus:outline-none sm:flex-none"
          />
          <button
            type="button"
            onClick={addVariant}
            className="border border-black/30 px-4 py-2 text-xs tracking-widest uppercase transition-colors hover:border-black hover:bg-black hover:text-white"
          >
            Dodaj rozmiar
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Tabela rozmiarów
        </label>
        <select
          name="sizeChartId"
          defaultValue={product?.sizeChartId ?? ""}
          className="border border-black/20 bg-white px-4 py-3 text-sm focus:border-black focus:outline-none"
        >
          <option value="">Brak tabeli</option>
          {sizeCharts.map((chart) => (
            <option key={chart.id} value={chart.id}>
              {chart.name}
            </option>
          ))}
        </select>
        <p className="text-xs text-black/40">
          Tabele tworzysz w zakładce „Tabele rozmiarów”.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <label className="text-xs tracking-widest text-black/40 uppercase">
          Zdjęcia
        </label>
        <p className="text-xs text-black/40">
          Kolejność zmienisz przeciąganiem, a na telefonie strzałkami. Pierwsze
          zdjęcie jest głównym. Opis obok zdjęcia trafia do atrybutu alt — czyta
          go czytnik ekranu i wyszukiwarka grafiki.
        </p>
        <div className="flex flex-col gap-3">
          {images.map((entry, index) => (
            <div
              key={entry.id}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId) moveImage(dragId, entry.id);
                setDragId(null);
              }}
              className="flex items-start gap-3"
            >
              {/* Przeciągalny jest sam kafelek, nie cały wiersz — inaczej nie
                  dałoby się zaznaczyć tekstu w polu opisu. */}
              <div
                draggable
                onDragStart={() => setDragId(entry.id)}
                className="relative h-24 w-24 shrink-0 cursor-grab overflow-hidden border border-black/10 active:cursor-grabbing"
              >
                {entry.kind === "existing" ? (
                  <Image
                    src={entry.url}
                    alt=""
                    fill
                    sizes="96px"
                    className="pointer-events-none object-cover"
                  />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- lokalny podgląd z blob: URL, nie z Vercel Image Optimization
                  <img
                    src={entry.previewUrl}
                    alt=""
                    className="pointer-events-none h-full w-full object-cover"
                  />
                )}
                {entry.kind === "pending" && (
                  <span className="absolute right-1 bottom-1 bg-black/70 px-1.5 py-0.5 text-[10px] text-white uppercase">
                    Nowe
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeImage(entry.id)}
                  aria-label="Usuń zdjęcie"
                  className="absolute top-1 right-1 flex h-6 w-6 items-center justify-center bg-black text-xs text-white"
                >
                  ×
                </button>
                <div className="absolute bottom-1 left-1 flex gap-1 sm:hidden">
                  <button
                    type="button"
                    onClick={() => shiftImage(index, -1)}
                    disabled={index === 0}
                    aria-label="Przesuń zdjęcie wcześniej"
                    className="flex h-6 w-6 items-center justify-center bg-black/70 text-xs text-white disabled:opacity-30"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftImage(index, 1)}
                    disabled={index === images.length - 1}
                    aria-label="Przesuń zdjęcie później"
                    className="flex h-6 w-6 items-center justify-center bg-black/70 text-xs text-white disabled:opacity-30"
                  >
                    ›
                  </button>
                </div>
              </div>

              <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <input
                  value={entry.alt}
                  onChange={(e) => updateAlt(entry.id, e.target.value)}
                  placeholder={
                    index === 0
                      ? `np. ${title || "Nazwa produktu"} — przód`
                      : "np. zbliżenie na haft na rękawie"
                  }
                  aria-label={`Opis zdjęcia ${index + 1}`}
                  maxLength={125}
                  className="w-full border border-black/20 px-3 py-2 text-sm focus:border-black focus:outline-none"
                />
                <span className="text-[11px] text-black/35">
                  Opis alternatywny — {index === 0 ? "główne zdjęcie, " : ""}
                  puste pole zastąpimy tytułem produktu.
                </span>
              </div>
            </div>
          ))}
        </div>
        <input
          type="file"
          accept="image/png,image/jpeg,image/webp"
          multiple
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = "";
          }}
          className="text-sm"
        />
        <p className="text-xs text-black/40">
          Zdjęcia wgrają się dopiero po kliknięciu „Zapisz produkt”.
        </p>
      </div>

      {error && <FormAlert>{error}</FormAlert>}

      <button
        type="submit"
        disabled={saving}
        className="mt-2 w-full bg-black px-7 py-3.5 sm:w-fit text-sm tracking-widest text-white uppercase transition-colors hover:bg-neutral-800 disabled:cursor-not-allowed disabled:bg-neutral-300"
      >
        {saving ? "Zapisywanie..." : "Zapisz produkt"}
      </button>
    </form>
  );
}

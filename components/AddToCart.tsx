"use client";

import { useState } from "react";
import Link from "next/link";
import { useCart } from "@/components/CartProvider";
import type { Product } from "@/lib/products";
import SizeChart from "@/components/product/SizeChart";
import type { SizeChartData } from "@/lib/size-charts";

export default function AddToCart({
  product,
  sizeChart,
}: {
  product: Product;
  sizeChart: SizeChartData | null;
}) {
  const { addItem } = useCart();
  const [size, setSize] = useState<string | null>(null);
  const [added, setAdded] = useState(false);
  const [sizeMissing, setSizeMissing] = useState(false);
  // „Dodano” na przycisku gaśnie po chwili, a link do koszyka zostaje — klient
  // może najpierw spokojnie obejrzeć resztę strony.
  const [inCart, setInCart] = useState(false);

  const inStock = product.variants.some((v) => v.stock > 0);
  const effectivePriceCents = product.salePriceCents ?? product.priceCents;

  const handleAdd = () => {
    if (!size) {
      setSizeMissing(true);
      return;
    }
    addItem({
      slug: product.slug,
      title: product.title,
      priceCents: effectivePriceCents,
      image: product.images[0],
      size,
    });
    setAdded(true);
    setInCart(true);
    window.setTimeout(() => setAdded(false), 1500);
  };

  return (
    <>
      <div className="mt-8">
        <div className="flex items-center justify-between">
          <span className="text-xs tracking-wide uppercase">Rozmiar</span>
          {sizeChart && <SizeChart chart={sizeChart} />}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {product.variants.map((v) => (
            <button
              key={v.size}
              type="button"
              disabled={v.stock === 0}
              onClick={() => {
                setSize(v.size);
                setSizeMissing(false);
              }}
              aria-pressed={size === v.size}
              className={`border px-4 py-2 text-sm transition-colors ${
                v.stock === 0
                  ? "cursor-not-allowed border-neutral-200 text-black/30 line-through"
                  : size === v.size
                    ? "border-black bg-black text-white"
                    : "border-neutral-300 hover:border-black"
              }`}
            >
              {v.size}
            </button>
          ))}
        </div>
        {sizeMissing && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            Wybierz rozmiar, żeby dodać produkt do koszyka.
          </p>
        )}
      </div>

      {inStock ? (
        <button
          type="button"
          onClick={handleAdd}
          className="mt-8 w-full bg-black py-4 text-sm tracking-wide text-white uppercase transition-colors hover:bg-neutral-800"
        >
          {added ? "Dodano" : "Dodaj do koszyka"}
        </button>
      ) : (
        <p className="mt-8 w-full border border-black/20 py-4 text-center text-sm tracking-wide text-black/50 uppercase">
          Brak w magazynie
        </p>
      )}

      {inCart && (
        <Link
          href="/koszyk"
          className="mt-3 block w-full border border-black py-4 text-center text-sm tracking-wide uppercase transition-colors hover:bg-black hover:text-white"
        >
          Przejdź do koszyka
        </Link>
      )}
    </>
  );
}

import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getProduct, getProducts } from "@/lib/products";
import { getSizeChart } from "@/lib/size-charts";
import PriceTag from "@/components/PriceTag";
import AddToCart from "@/components/AddToCart";
import Gallery from "@/components/product/Gallery";
import { productImages } from "@/lib/product-images";
import { SITE_URL } from "@/lib/contact";
import { BRAND, jsonLd, metaDescription } from "@/lib/seo";

export const revalidate = 3600;

type Params = { params: Promise<{ slug: string }> };

export async function generateStaticParams() {
  const products = await getProducts();
  return products.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) return { title: "Nie znaleziono produktu", robots: { index: false } };

  const description = metaDescription(product.description);
  return {
    title: product.title,
    description,
    alternates: { canonical: `/produkty/${product.slug}` },
    openGraph: {
      title: product.title,
      description,
      url: `/produkty/${product.slug}`,
      images: productImages(product).map((image) => ({ url: image.url, alt: image.alt })),
    },
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = await getProduct(slug);

  if (!product) notFound();

  const sizeChart = product.sizeChartId
    ? await getSizeChart(product.sizeChartId)
    : null;

  // Dane strukturalne produktu — Google może pokazać w wynikach cenę i to,
  // czy produkt jest na stanie.
  const url = `${SITE_URL}/produkty/${product.slug}`;
  const productData = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.images,
    sku: product.slug,
    brand: { "@type": "Brand", name: BRAND },
    url,
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "PLN",
      price: ((product.salePriceCents ?? product.priceCents) / 100).toFixed(2),
      availability: product.variants.some((v) => v.stock > 0)
        ? "https://schema.org/InStock"
        : "https://schema.org/OutOfStock",
      itemCondition: "https://schema.org/NewCondition",
    },
  };

  return (
    // Na telefonie galeria idzie od krawędzi do krawędzi (jak w dużych sklepach
    // odzieżowych), a padding ma dopiero kolumna z opisem.
    <main className="mx-auto grid max-w-6xl gap-6 pb-12 md:grid-cols-2 md:gap-10 md:px-6 md:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(productData)} />
      <Gallery images={productImages(product)} title={product.title} />

      <div className="px-6 md:sticky md:top-8 md:h-fit md:px-0 md:pt-8">
        <h1 className="font-display text-4xl uppercase tracking-tight sm:text-5xl">
          {product.title}
        </h1>
        <PriceTag
          priceCents={product.priceCents}
          salePriceCents={product.salePriceCents}
          lowestPriceCents={product.lowestPriceCents}
          className="mt-3 block text-base"
        />
        <p className="mt-6 text-sm leading-relaxed text-neutral-600">
          {product.description}
        </p>
        <AddToCart product={product} sizeChart={sizeChart} />
      </div>
    </main>
  );
}

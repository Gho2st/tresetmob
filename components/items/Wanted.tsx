import ProductGrid from "./ProductGrid";
import { getStoreProducts } from "@/lib/products";

export default async function Wanted() {
  const products = await getStoreProducts();

  return (
    <div className="mx-auto w-full max-w-[1600px] px-4 py-16 sm:px-12 sm:py-32 lg:px-20 2xl:max-w-[1900px]">
      <ProductGrid products={products} />
    </div>
  );
}

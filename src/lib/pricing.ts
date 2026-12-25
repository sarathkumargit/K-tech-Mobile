// Shop price helpers shared by product cards, the home page and product pages.
import type { ProductListItem } from "@/services/productService";

// What was it before? A running offer beats the manual compare price.
export function wasPrice(
  p: Pick<ProductListItem, "price" | "compare_price" | "final_price" | "offer_id">,
) {
  const final = Number(p.final_price);
  if (p.offer_id && final < Number(p.price)) return Number(p.price);
  if (p.compare_price != null && Number(p.compare_price) > final) return Number(p.compare_price);
  return null;
}

export function discountPercent(
  p: Pick<ProductListItem, "price" | "compare_price" | "final_price" | "offer_id">,
) {
  const was = wasPrice(p);
  if (!was) return 0;
  return Math.round(((was - Number(p.final_price)) / was) * 100);
}

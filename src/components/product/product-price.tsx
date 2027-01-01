import { formatPrice } from "@/lib/site-config";
import type { ProductListItem } from "@/services/productService";
import { cn } from "@/lib/utils";
import { discountPercent, wasPrice } from "@/lib/pricing";

export function ProductPrice({
  product,
  size = "md",
  className,
}: {
  product: Pick<ProductListItem, "price" | "compare_price" | "final_price" | "offer_id">;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const was = wasPrice(product);
  return (
    <div className={cn("flex flex-wrap items-baseline gap-x-2", className)}>
      <span
        className={cn(
          // Keep "Rs." and the amount together on narrow phone cards.
          "font-display whitespace-nowrap text-primary",
          size === "lg" ? "text-4xl" : size === "md" ? "text-base sm:text-lg" : "text-base",
        )}
      >
        {formatPrice(product.final_price)}
      </span>
      {was && (
        <span
          className={cn(
            "whitespace-nowrap text-muted-foreground line-through",
            size === "lg" ? "text-lg" : "text-xs",
          )}
        >
          {formatPrice(was)}
        </span>
      )}
    </div>
  );
}

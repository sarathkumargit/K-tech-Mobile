import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronRight, ImageOff, ShoppingBag } from "lucide-react";
import type { ProductListItem } from "@/services/productService";
import { useCart } from "@/hooks/use-cart";
import { CountdownTimer } from "@/components/product/countdown-timer";
import { ProductPrice } from "@/components/product/product-price";
import { discountPercent } from "@/lib/pricing";
import { isListing } from "@/lib/listing";
import { resizedSrcSet, resizedUrl } from "@/lib/image";

export function ProductCard({
  product,
  priority = false,
}: {
  product: ProductListItem;
  /** The first cards on screen: load their photo straight away (see ProductImage). */
  priority?: boolean;
}) {
  const { add, isAdding } = useCart();
  const discount = discountPercent(product);
  // Services, classes and vehicles: no cart and no stock, just details.
  const listing = isListing(product);
  const inStock = listing || product.stock_quantity > 0;

  const handleAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!inStock) return;
    void add(product.id, 1, product.name);
  };

  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className="group flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-sm transition-colors hover:border-primary/40"
    >
      <div className="relative aspect-square overflow-hidden bg-secondary/40">
        <ProductImage src={product.image_url} alt={product.name} priority={priority} />
        {/* Badges share one row and wrap on narrow cards instead of overlapping */}
        {(discount > 0 || (product.condition && product.condition.toLowerCase() !== "new")) && (
          <div className="absolute inset-x-2 top-2 flex flex-wrap items-start justify-between gap-1">
            {discount > 0 ? (
              <span className="rounded-full bg-cozy-burnt px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-primary-foreground sm:px-2.5 sm:py-1">
                {discount}% OFF
              </span>
            ) : (
              <span />
            )}
            {product.condition && product.condition.toLowerCase() !== "new" && (
              <span className="max-w-full truncate rounded-full bg-foreground/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-background sm:px-2.5 sm:py-1">
                {product.condition}
              </span>
            )}
          </div>
        )}
        {!inStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/60">
            <span className="rounded-full bg-foreground px-4 py-2 text-xs font-semibold text-background">
              Out of Stock
            </span>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        {product.category_name && (
          <span className="text-xs font-medium text-muted-foreground">{product.category_name}</span>
        )}
        <h3 className="mt-1 font-display text-base leading-tight text-foreground">
          {product.name}
        </h3>
        {(product.brand || product.short_description) && (
          <p className="mt-0.5 line-clamp-1 text-xs text-muted-foreground">
            {[product.brand, product.short_description].filter(Boolean).join(", ")}
          </p>
        )}

        {product.offer_end_date && (
          <div className="mt-2">
            <CountdownTimer end={product.offer_end_date} compact />
          </div>
        )}

        <div className="mt-auto flex items-center justify-between gap-2 pt-3">
          {listing && Number(product.final_price) <= 0 ? (
            <span className="text-sm font-semibold text-primary">Contact for price</span>
          ) : (
            <ProductPrice product={product} />
          )}
          {listing ? (
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-secondary text-secondary-foreground"
            >
              <ChevronRight className="h-4 w-4" />
            </span>
          ) : (
            <button
              onClick={handleAdd}
              disabled={!inStock || isAdding}
              aria-label={`Add ${product.name} to cart`}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-colors hover:bg-cozy-burnt disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ShoppingBag className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

// Widths the resized photo is offered in (see lib/image.ts).
const PHOTO_WIDTHS = [160, 320, 480, 720, 1080] as const;

export function ProductImage({
  src,
  alt,
  className,
  priority = false,
  sizes = "(min-width: 1024px) 300px, 50vw",
}: {
  src: string | null;
  alt: string;
  className?: string;
  /** How wide the picture shows on screen, so the browser fetches no bigger a file. */
  sizes?: string;
  /**
   * Set on the one image that is the main thing on the screen — the big
   * picture on a product page. Lazy loading is right for a grid, but on the
   * largest image above the fold it makes the browser wait for layout before
   * it even asks for the file, which is exactly the wrong place to wait.
   */
  priority?: boolean;
}) {
  // If the resized copy can't be loaded, fall back to the original photo.
  const [useOriginal, setUseOriginal] = useState(false);
  if (!src) {
    return (
      <div className="flex h-full w-full items-center justify-center text-muted-foreground">
        <ImageOff className="h-8 w-8" />
      </div>
    );
  }
  return (
    <img
      src={useOriginal ? src : resizedUrl(src, 720)}
      srcSet={useOriginal ? undefined : resizedSrcSet(src, PHOTO_WIDTHS)}
      sizes={useOriginal ? undefined : sizes}
      onError={() => setUseOriginal(true)}
      alt={alt}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding={priority ? "sync" : "async"}
      className={className ?? "h-full w-full object-cover"}
    />
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div
      className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      role="status"
      aria-label="Loading products"
    >
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="overflow-hidden rounded-2xl border border-border bg-card">
          <div className="aspect-square animate-pulse bg-secondary/60" />
          <div className="space-y-2 p-3.5">
            <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-secondary" />
            <div className="h-5 w-1/2 animate-pulse rounded bg-secondary" />
          </div>
        </div>
      ))}
    </div>
  );
}

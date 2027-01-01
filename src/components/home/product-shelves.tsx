// Phone-sized home: products shown as one swipeable row per category
// (newest first, a few per row) with a "See all" link to that category in
// the shop, so the home page stays short instead of listing every product.
import { Link } from "@tanstack/react-router";
import { ChevronRight } from "lucide-react";
import type { Category } from "@/services/categoryService";
import type { ProductListItem } from "@/services/productService";
import { ProductCard } from "@/components/product/product-card";

const PER_ROW = 10;

type Shelf = { key: string; title: string; slug?: string; items: ProductListItem[] };

function buildShelves(products: ProductListItem[], categories: Category[] = []): Shelf[] {
  const bySlug = new Map<string, ProductListItem[]>();
  const other: ProductListItem[] = [];
  for (const p of products) {
    if (p.category_slug) {
      const list = bySlug.get(p.category_slug) ?? [];
      list.push(p);
      bySlug.set(p.category_slug, list);
    } else {
      other.push(p);
    }
  }
  const shelves: Shelf[] = [];
  // Follow the order set in Admin → Categories.
  for (const cat of categories) {
    const items = bySlug.get(cat.slug);
    if (items?.length) shelves.push({ key: cat.slug, title: cat.name, slug: cat.slug, items });
    bySlug.delete(cat.slug);
  }
  // Products whose category isn't in the list yet.
  for (const [slug, items] of bySlug) {
    shelves.push({ key: slug, title: items[0]?.category_name ?? "More", slug, items });
  }
  if (other.length) shelves.push({ key: "__other", title: "More products", items: other });
  return shelves;
}

export function ProductShelves({
  products,
  categories,
}: {
  products: ProductListItem[];
  categories?: Category[] | undefined;
}) {
  const shelves = buildShelves(products, categories);
  return (
    <div className="space-y-7">
      {shelves.map((shelf) => (
        <section key={shelf.key} aria-labelledby={`shelf-${shelf.key}`}>
          <div className="flex items-center justify-between gap-3">
            <h2
              id={`shelf-${shelf.key}`}
              className="truncate font-display text-lg font-bold tracking-tight text-foreground"
            >
              {shelf.title}
            </h2>
            <Link
              to="/shop"
              search={shelf.slug ? { category: shelf.slug } : {}}
              className="inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-sm font-semibold text-primary"
              aria-label={`See all ${shelf.title}`}
            >
              See all <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="no-scrollbar -mx-4 mt-3 flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-px-4 px-4 pb-3">
            {shelf.items.slice(0, PER_ROW).map((product) => (
              <div
                key={product.id}
                className="w-[46%] max-w-[210px] shrink-0 snap-start [&>a]:h-full"
              >
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        </section>
      ))}
      <Link
        to="/shop"
        className="glass flex items-center justify-center gap-1 rounded-full py-3.5 text-sm font-bold text-primary"
      >
        Browse all products <ChevronRight className="h-4 w-4" aria-hidden="true" />
      </Link>
    </div>
  );
}

export function ProductShelvesSkeleton() {
  return (
    <div className="space-y-7" role="status" aria-label="Loading products">
      {[0, 1].map((row) => (
        <div key={row}>
          <div className="h-5 w-32 animate-pulse rounded bg-secondary" />
          <div className="-mx-4 mt-3 flex gap-3 overflow-hidden px-4">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-[46%] max-w-[210px] shrink-0 overflow-hidden rounded-3xl border border-border bg-card"
              >
                <div className="aspect-square animate-pulse bg-secondary/60" />
                <div className="space-y-2 p-3.5">
                  <div className="h-3 w-1/3 animate-pulse rounded bg-secondary" />
                  <div className="h-4 w-3/4 animate-pulse rounded bg-secondary" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

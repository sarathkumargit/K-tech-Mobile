// Phone-sized home screen, marketplace style: a search bar, then the shop's
// categories as a grid of 3D icons (4 across, swipe for more pages).
// The categories come from Admin → Categories, so new ones show up here by
// themselves, with the icon picked there (or one chosen from the name).
import { useRef, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Search } from "lucide-react";
import type { Category } from "@/services/categoryService";
import { cn } from "@/lib/utils";
import { OFFERS_ICON, categoryIconSrc } from "@/lib/category-icons";

export function MobileSearch() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = query.trim();
    void navigate({ to: "/shop", search: q ? { search: q } : {} });
  };
  return (
    <form
      onSubmit={submit}
      role="search"
      className="glass flex items-center gap-2 rounded-full p-1.5 pl-4"
    >
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search phones, tea, accessories…"
        aria-label="Search the shop"
        className="min-w-0 flex-1 bg-transparent py-2 text-[15px] text-foreground outline-none placeholder:text-muted-foreground"
      />
      <button
        type="submit"
        className="glass-primary shrink-0 rounded-full px-5 py-2.5 text-sm font-bold"
      >
        Search
      </button>
    </form>
  );
}

type Tile = { key: string; label: string; slug: string; icon: string };
const PER_PAGE = 12; // 4 columns × 3 rows by default

export function CategoryGrid({
  categories,
  loading,
  className,
  perPage = PER_PAGE,
}: {
  categories: Category[] | undefined;
  loading?: boolean;
  className?: string;
  /** Icons per swipe page (4 per row). */
  perPage?: number;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  if (loading) {
    return (
      <div className={cn("grid grid-cols-4 gap-y-5", className)} aria-label="Loading categories">
        {Array.from({ length: Math.min(perPage, 8) }, (_, i) => (
          <div key={i} className="flex flex-col items-center gap-2">
            <div className="h-14 w-14 animate-pulse rounded-xl bg-secondary/70" />
            <div className="h-2.5 w-12 animate-pulse rounded-full bg-secondary/70" />
          </div>
        ))}
      </div>
    );
  }

  const tiles: Tile[] = [
    { key: "offers", label: "Offers", slug: "offers", icon: OFFERS_ICON },
    ...(categories ?? []).map((c) => ({
      key: c.id,
      label: c.name,
      slug: c.slug,
      icon: categoryIconSrc(c),
    })),
  ];
  const pages: Tile[][] = [];
  for (let i = 0; i < tiles.length; i += perPage) pages.push(tiles.slice(i, i + perPage));

  const onScroll = () => {
    const el = scroller.current;
    if (el) setPage(Math.round(el.scrollLeft / el.clientWidth));
  };
  const goTo = (i: number) => {
    const el = scroller.current;
    if (el) el.scrollTo({ left: i * el.clientWidth, behavior: "smooth" });
  };

  return (
    <nav aria-label="Shop by category" className={className}>
      <div
        ref={scroller}
        onScroll={onScroll}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
      >
        {pages.map((items, p) => (
          <ul key={p} className="grid w-full shrink-0 snap-start grid-cols-4 gap-x-2 gap-y-4">
            {items.map((t) => (
              <li key={t.key}>
                <Link
                  to="/shop"
                  search={{ category: t.slug }}
                  className="group flex flex-col items-center gap-1.5 rounded-2xl py-1 text-center focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <img
                    src={t.icon}
                    alt=""
                    width={56}
                    height={56}
                    loading="lazy"
                    decoding="async"
                    className="h-14 w-14 transition-transform group-active:scale-95"
                  />
                  {/* A white label behind the name (dark in dark mode) keeps it readable over the photo. */}
                  <span className="line-clamp-2 rounded-md bg-card px-1.5 py-0.5 text-[12px] leading-tight font-semibold text-card-foreground shadow-sm">
                    {t.label}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>

      {pages.length > 1 && (
        <div className="mt-3 flex justify-center gap-1.5">
          {pages.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={`Show category page ${i + 1}`}
              aria-current={i === page ? "true" : undefined}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === page ? "w-6 bg-primary" : "w-1.5 bg-foreground/25",
              )}
            />
          ))}
        </div>
      )}
    </nav>
  );
}

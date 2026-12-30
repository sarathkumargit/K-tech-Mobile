// Phone-sized home screen: a frosted search bar, then the shop's categories in
// a frosted panel of 3D-icon tiles. "Offers" and the first category get wide
// tiles on top; the rest sit four across, and a short last row gets one wide
// tile so the panel ends tidily.
// The categories come from Admin → Categories, so new ones show up here by
// themselves, with the icon picked there (or one chosen from the name).
import { useState, type FormEvent } from "react";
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
      className="frost flex items-center gap-2 rounded-full p-1.5 pl-4"
    >
      <Search className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden="true" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search phones, tech, accessories…"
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

export function CategoryGrid({
  categories,
  loading,
  className,
}: {
  categories: Category[] | undefined;
  loading?: boolean;
  className?: string;
}) {
  if (loading) {
    return (
      <div
        className={cn("frost grid grid-cols-4 gap-2.5 rounded-[28px] p-2.5", className)}
        aria-label="Loading categories"
      >
        {Array.from({ length: 10 }, (_, i) => (
          <div
            key={i}
            className={cn(
              "frost-tile animate-pulse rounded-2xl",
              i < 2 ? "col-span-2 h-[5.25rem]" : "h-24",
            )}
          />
        ))}
      </div>
    );
  }

  const offers: Tile = { key: "offers", label: "Offers", slug: "offers", icon: OFFERS_ICON };
  const [first, ...rest] = (categories ?? []).map((c) => ({
    key: c.id,
    label: c.name,
    slug: c.slug,
    icon: categoryIconSrc(c),
  }));
  const top = first ? [first, offers] : [offers];
  // A last row of one or two tiles: make its first tile wide.
  const leftover = rest.length % 4;
  const wideIndex = leftover === 1 || leftover === 2 ? rest.length - leftover : -1;

  return (
    <nav aria-label="Shop by category" className={cn("frost rounded-[28px] p-2.5", className)}>
      <ul className="grid grid-cols-4 gap-2.5">
        {top.map((t) => (
          <CategoryTile key={t.key} tile={t} wide />
        ))}
        {rest.map((t, i) => (
          <CategoryTile key={t.key} tile={t} wide={i === wideIndex} />
        ))}
      </ul>
    </nav>
  );
}

function CategoryTile({ tile, wide }: { tile: Tile; wide?: boolean }) {
  return (
    <li className={wide ? "col-span-2" : undefined}>
      <Link
        to="/shop"
        search={{ category: tile.slug }}
        className={cn(
          "frost-tile flex h-full rounded-2xl transition-transform active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
          wide
            ? "min-h-[5.25rem] items-center justify-between gap-1 py-2 pr-2 pl-4"
            : "flex-col items-center justify-center gap-1 px-1 pt-2.5 pb-2 text-center",
        )}
      >
        {wide ? (
          <>
            <span className="max-w-[7rem] text-[15px] leading-snug font-semibold text-foreground">
              {tile.label}
            </span>
            <img
              src={tile.icon}
              alt=""
              width={60}
              height={60}
              decoding="async"
              className="h-[3.75rem] w-[3.75rem] shrink-0"
            />
          </>
        ) : (
          <>
            <img
              src={tile.icon}
              alt=""
              width={48}
              height={48}
              loading="lazy"
              decoding="async"
              className="h-12 w-12"
            />
            <span className="line-clamp-2 text-[11.5px] leading-tight font-medium text-foreground">
              {tile.label}
            </span>
          </>
        )}
      </Link>
    </li>
  );
}

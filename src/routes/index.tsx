import { createFileRoute, Link } from "@tanstack/react-router";
import { useSyncExternalStore } from "react";
import { useQuery } from "@tanstack/react-query";
import { Truck, ShieldCheck, RotateCcw, Wrench, Flame, LayoutGrid } from "lucide-react";
import { ProductCard, ProductGridSkeleton, ProductImage } from "@/components/product/product-card";
import { ProductPrice } from "@/components/product/product-price";
import { discountPercent } from "@/lib/pricing";
import { CountdownTimer } from "@/components/product/countdown-timer";
import { EmptyState, ErrorState } from "@/components/common/states";
import { useRepair } from "@/components/repair/repair-context";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { StoreSchema } from "@/components/seo/store-schema";
import { CategoryGrid, MobileSearch } from "@/components/home/mobile-home";
import { ProductShelves, ProductShelvesSkeleton } from "@/components/home/product-shelves";
import { TiltWallpaper } from "@/components/home/tilt-wallpaper";
import HOME_PERSON from "@/assets/home-person.webp";
import { OFFERS_ICON, categoryIconSrc } from "@/lib/category-icons";
import { HERO_IMAGE } from "@/lib/hero-image";
import { PAGES, SITE_ALT_NAMES, SITE_NAME, SITE_URL, absoluteUrl, jsonLd, seo } from "@/lib/seo";
import { qk } from "@/lib/query-keys";
import { categoriesQuery } from "@/services/categoryService";
import {
  getFeaturedProducts,
  getOfferProducts,
  getProducts,
  type ProductListItem,
  type ProductSort,
} from "@/services/productService";

// Hero picture: see src/lib/hero-image.ts for how to replace it with your own.

const TRUST = [
  { icon: Truck, title: "Fast Delivery", desc: "Across the city" },
  { icon: ShieldCheck, title: "Genuine Warranty", desc: "On all devices" },
  { icon: RotateCcw, title: "7-Day Returns", desc: "Hassle-free" },
  { icon: Wrench, title: "Expert Repairs", desc: "Same-day service" },
];

// Phone home rows: newest products, grouped by category on the page.
const MOBILE_FILTERS = { sort: "newest" as ProductSort };

// Phones and computers see different home pages (category rows vs. featured
// grid). Only the one on screen loads its products, so a phone doesn't
// download the desktop grid and a computer doesn't download every product.
const DESKTOP_QUERY = "(min-width: 640px)";
function subscribeDesktop(onChange: () => void) {
  const mq = window.matchMedia(DESKTOP_QUERY);
  mq.addEventListener("change", onChange);
  return () => mq.removeEventListener("change", onChange);
}
function useIsDesktop() {
  return useSyncExternalStore(
    subscribeDesktop,
    () => window.matchMedia(DESKTOP_QUERY).matches,
    () => false,
  );
}

export const Route = createFileRoute("/")({
  head: () => {
    const page = seo({ ...PAGES["/"], path: "/" });
    return {
      ...page,
      // Phones: fetch the boy's photo straight away, alongside the code.
      links: [
        ...page.links,
        { rel: "preload", href: HOME_PERSON, as: "image", media: "(max-width: 639px)" },
      ],
      scripts: [
        jsonLd({
          "@context": "https://schema.org",
          "@type": "WebSite",
          "@id": `${SITE_URL}/#website`,
          name: SITE_NAME,
          alternateName: SITE_ALT_NAMES,
          url: `${SITE_URL}/`,
          publisher: { "@id": `${SITE_URL}/#organization` },
        }),
        jsonLd({
          "@context": "https://schema.org",
          "@type": "Organization",
          "@id": `${SITE_URL}/#organization`,
          name: SITE_NAME,
          alternateName: SITE_ALT_NAMES,
          url: `${SITE_URL}/`,
          logo: absoluteUrl("/icon-512.png"),
        }),
      ],
    };
  },
  component: Index,
});

function Index() {
  const { open: openRepair } = useRepair();
  const { settings } = useSiteSettings();

  const categories = useQuery(categoriesQuery);
  const isDesktop = useIsDesktop();
  const HeroHeading = isDesktop ? "h1" : "h2";
  const featured = useQuery({
    queryKey: qk.featured,
    queryFn: () => getFeaturedProducts(8),
    enabled: isDesktop,
  });
  const offers = useQuery({ queryKey: qk.offers, queryFn: () => getOfferProducts(12) });
  const mobileProducts = useQuery({
    queryKey: qk.products(MOBILE_FILTERS),
    queryFn: () => getProducts(MOBILE_FILTERS),
    enabled: !isDesktop,
  });

  return (
    <div>
      <StoreSchema />
      {/* Home — MOBILE: search bar and category icons, marketplace style */}
      <section className="sm:hidden">
        {/* One main heading per page: this one on phones, the hero's on
            bigger screens (the other layout is hidden, but still in the page). */}
        {!isDesktop && (
          <h1 className="sr-only">
            K-Tech — mobile phones, accessories, tea and more in Sri Lanka
          </h1>
        )}
        {/* The photo fills the whole first screen: it starts under the header
            (pulled up by the header's height, 4.5rem) and runs down behind the
            bottom tab bar. Search at the top, the person in the middle, the
            frosted category panel at the bottom. */}
        <TiltWallpaper className="-mt-[4.5rem] flex min-h-svh flex-col pt-[5.25rem] pb-28">
          <div className="px-4">
            <MobileSearch />
          </div>
          <div className="mt-auto px-3 pt-56">
            <CategoryGrid categories={categories.data} loading={categories.isLoading} />
          </div>
        </TiltWallpaper>
      </section>

      {/* Hero — DESKTOP: products photo on the right, glass text panel on the left */}
      <section
        className="relative hidden overflow-hidden sm:block"
        style={{
          backgroundImage: `url(${HERO_IMAGE})`,
          backgroundSize: "cover",
          backgroundPosition: "center top",
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-background from-30% via-background/60 via-55% to-transparent" />
        {/* dims the bright product photo a little in dark mode */}
        <div className="absolute inset-0 hidden bg-black/35 dark:block" />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8 lg:py-24">
          <div className="max-w-lg">
            {/* Shown only when it tells the visitor something: live offers. */}
            {offers.data && offers.data.length > 0 && (
              <span className="glass inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold text-primary">
                <Flame className="h-3.5 w-3.5 text-[#ff6a2b]" />
                {`${offers.data.length} offer${offers.data.length === 1 ? "" : "s"} live now`}
              </span>
            )}
            <HeroHeading className="mt-5 font-display text-5xl leading-[1.05] font-bold tracking-tight text-foreground sm:text-6xl">
              Your Trusted <br />
              Mobile Phone <br />
              Shop
            </HeroHeading>
            <p className="mt-5 max-w-md text-base text-foreground/75 sm:text-lg">
              K-Tech brings you brand new &amp; used phones, accessories, and expert repairs — all
              under one roof.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                to="/shop"
                className="glass-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 font-semibold"
              >
                Shop Now
              </Link>
              <button
                onClick={openRepair}
                className="glass inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold text-foreground transition-colors hover:bg-white/75 dark:hover:bg-white/10"
              >
                <Wrench className="h-4 w-4" />
                Book a Repair
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Trust bar: one moving line on phones and tablets, four columns on desktop */}
      <section className="border-b border-border bg-card">
        <div className="ks-marquee overflow-hidden py-2 lg:hidden" aria-label="Why shop at K-Tech">
          <ul className="ks-marquee-track flex w-max gap-8 pr-8">
            {[...TRUST, ...TRUST].map(({ icon: Icon, title, desc }, i) => (
              <li
                key={i}
                aria-hidden={i >= TRUST.length ? true : undefined}
                className="flex shrink-0 items-center gap-2.5"
              >
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                  <Icon className="h-4 w-4" />
                </span>
                <span className="whitespace-nowrap text-xs">
                  <span className="font-display text-foreground">{title}</span>
                  <span className="text-muted-foreground"> · {desc}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto hidden max-w-7xl grid-cols-4 gap-4 px-8 py-6 lg:grid">
          {TRUST.map(({ icon: Icon, title, desc }) => (
            <div key={title} className="flex items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-secondary text-primary">
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <p className="font-display text-sm text-foreground">{title}</p>
                <p className="text-xs text-muted-foreground">{desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Mobile shop: one swipeable row per category, "See all" opens the shop — mobile only */}
      <section className="px-4 pt-6 pb-4 sm:hidden">
        {mobileProducts.isLoading ? (
          <ProductShelvesSkeleton />
        ) : mobileProducts.error ? (
          <ErrorState
            error={mobileProducts.error}
            title="Unable to load products"
            onRetry={() => mobileProducts.refetch()}
          />
        ) : mobileProducts.data && mobileProducts.data.length > 0 ? (
          <ProductShelves products={mobileProducts.data} categories={categories.data} />
        ) : (
          <EmptyState
            title="No products available yet"
            description="Products added in the admin panel will show up here."
          />
        )}
      </section>

      {/* Categories — desktop only */}
      <section className="mx-auto hidden max-w-7xl px-4 py-12 sm:block sm:px-6 lg:px-8">
        <SectionHeader title="Shop by Category" subtitle="Find exactly what you're looking for." />
        <div className="mt-6">
          {categories.isLoading ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: 6 }, (_, i) => (
                <div key={i} className="h-28 animate-pulse rounded-2xl bg-secondary/60" />
              ))}
            </div>
          ) : categories.error ? (
            <ErrorState
              error={categories.error}
              title="Couldn't load categories"
              onRetry={() => categories.refetch()}
            />
          ) : categories.data && categories.data.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <CategoryTile
                to="Offers"
                label="Offers"
                desc="Limited-time deals"
                image={OFFERS_ICON}
              />
              {categories.data.map((cat) => (
                <CategoryTile
                  key={cat.id}
                  to={cat.slug}
                  label={cat.name}
                  desc={cat.description}
                  image={categoryIconSrc(cat)}
                />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No categories yet"
              description="Categories added in the admin panel appear here."
            />
          )}
        </div>
      </section>

      {/* Offers */}
      {offers.data && offers.data.length > 0 && (
        <section className="bg-primary py-12">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-end justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-3 py-1 text-xs font-semibold text-primary-foreground">
                  <Flame className="h-3.5 w-3.5" />
                  Hot Deals
                </span>
                <h2 className="mt-3 font-display text-3xl tracking-tight text-primary-foreground">
                  Offers &amp; Deals
                </h2>
                <p className="mt-1 text-sm text-primary-foreground/75">Hurry — these end soon!</p>
              </div>
              <Link
                to="/shop"
                search={{ category: "offers" }}
                className="hidden items-center gap-1 text-sm font-semibold text-primary-foreground hover:underline sm:flex"
              >
                All Offers
              </Link>
            </div>

            <div className="no-scrollbar mt-6 flex gap-4 overflow-x-auto pb-2">
              {offers.data.map((product) => (
                <div key={product.id} className="w-64 shrink-0">
                  <OfferCard product={product} />
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Featured products — desktop only */}
      <section className="mx-auto hidden max-w-7xl px-4 py-12 sm:block sm:px-6 lg:px-8">
        <SectionHeader
          title="Featured Products"
          subtitle="Hand-picked phones and accessories."
          link={{ label: "View All", to: "/shop" }}
        />
        <div className="mt-6">
          {featured.isLoading ? (
            <ProductGridSkeleton count={4} />
          ) : featured.error ? (
            <ErrorState
              error={featured.error}
              title="Couldn't load products"
              onRetry={() => featured.refetch()}
            />
          ) : featured.data && featured.data.length > 0 ? (
            <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
              {featured.data.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          ) : (
            <EmptyState
              title="No products available yet"
              description="Products added in the admin panel will show up here."
            />
          )}
        </div>
      </section>

      {/* Repair CTA */}
      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-10 sm:px-12">
          <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-3xl tracking-tight text-foreground sm:text-4xl">
                Phone Broken? We Fix It.
              </h2>
              <p className="mt-2 max-w-lg text-sm text-foreground/75">
                Screen replacement, battery, charging port, water damage — our technicians handle it
                all. Submit a repair request and we'll get back to you fast.
              </p>
            </div>
            <button
              onClick={openRepair}
              className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-primary px-6 py-3 font-semibold text-primary-foreground transition-colors hover:bg-cozy-deep-orange"
            >
              <Wrench className="h-5 w-5" />
              Book a Repair
            </button>
          </div>
        </div>
      </section>

      {/* Contact strip (site_settings) */}
      {settings && (
        <section className="mx-auto max-w-7xl px-4 pb-12 sm:px-6 lg:px-8">
          <div className="grid gap-3 sm:grid-cols-3">
            <ContactTile label="Call us" value={settings.phone} />
            <ContactTile label="Visit" value={settings.address} />
            <ContactTile label="Email" value={settings.email} />
          </div>
        </section>
      )}
    </div>
  );
}

function SectionHeader({
  title,
  subtitle,
  link,
}: {
  title: string;
  subtitle: string;
  link?: { label: string; to: "/shop" };
}) {
  return (
    <div className="flex items-end justify-between">
      <div>
        <h2 className="font-display text-3xl tracking-tight text-foreground">{title}</h2>
        <p className="mt-1.5 text-sm text-muted-foreground">{subtitle}</p>
      </div>
      {link && (
        <Link
          to={link.to}
          className="hidden items-center gap-1 text-sm font-semibold text-primary hover:text-cozy-burnt sm:flex"
        >
          {link.label}
        </Link>
      )}
    </div>
  );
}

function CategoryTile({
  to,
  label,
  desc,
  image,
  icon,
}: {
  to: string;
  label: string;
  desc?: string | null;
  image?: string | null;
  icon?: React.ReactNode;
}) {
  return (
    <Link
      to="/shop"
      search={{ category: to === "Offers" ? "offers" : to }}
      className="group flex flex-col items-center justify-center rounded-2xl border border-border bg-card p-5 text-center transition-colors hover:border-primary/40"
    >
      {image ? (
        <img src={image} alt="" className="h-12 w-12 rounded-lg object-contain" />
      ) : (
        <span className="text-primary">{icon ?? <LayoutGrid className="h-7 w-7" />}</span>
      )}
      <span className="mt-2 font-display text-sm leading-tight text-foreground transition-colors group-hover:text-primary">
        {label}
      </span>
      {desc && (
        <span className="mt-0.5 line-clamp-2 text-[11px] text-muted-foreground">{desc}</span>
      )}
    </Link>
  );
}

function ContactTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-border bg-card p-5 text-center">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-base text-foreground">{value}</p>
    </div>
  );
}

function OfferCard({ product }: { product: ProductListItem }) {
  const discount = discountPercent(product);
  return (
    <Link
      to="/product/$slug"
      params={{ slug: product.slug }}
      className="group flex h-full flex-col overflow-hidden rounded-2xl bg-card shadow-lg"
    >
      <div className="relative aspect-square overflow-hidden bg-secondary/40">
        <ProductImage src={product.image_url} alt={product.name} />
        {discount > 0 && (
          <span className="absolute left-2.5 top-2.5 rounded-full bg-cozy-burnt px-2.5 py-1 text-[10px] font-bold uppercase text-primary-foreground">
            {discount}% OFF
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-3.5">
        {product.offer_title && (
          <p className="text-xs font-semibold text-cozy-burnt">{product.offer_title}</p>
        )}
        <h3 className="mt-0.5 font-display text-base leading-tight text-foreground">
          {product.name}
        </h3>
        <ProductPrice product={product} className="mt-2" />
        {product.offer_end_date && (
          <div className="mt-auto pt-3">
            <p className="mb-1.5 text-xs font-semibold text-cozy-burnt">Offer ends in</p>
            <CountdownTimer end={product.offer_end_date} compact />
          </div>
        )}
      </div>
    </Link>
  );
}

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  useHydrated,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportVibeError } from "../lib/vibe-error-reporting";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { AuthProvider } from "../lib/auth-context";
import { RepairProvider } from "@/components/repair/repair-context";
import { RepairModal } from "@/components/repair/repair-modal";
import { Toaster } from "../components/ui/sonner";
import { MobileNav, WhatsAppFab } from "@/components/layout/mobile-nav";
import { supabaseOrigin } from "../lib/supabase";
import { HERO_IMAGE, heroOrigin } from "../lib/hero-image";
import { DEFAULT_SHARE_IMAGE, SITE_NAME, absoluteUrl } from "@/lib/seo";
import { THEME_INIT_SCRIPT } from "@/lib/theme";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      {/* The server answers unknown addresses with the app (status 200), so
          tell search engines here that this page doesn't exist: no index,
          and its own title instead of the home page's. React puts these
          two tags in the page's <head>. */}
      <title>{`Page not found — ${SITE_NAME}`}</title>
      <meta name="robots" content="noindex" />
      <div className="max-w-md text-center">
        <h1 className="font-display text-7xl text-primary">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-cozy-burnt"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportVibeError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-colors hover:bg-cozy-burnt"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-xl border border-input bg-background px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "K-Tech (KTech) — Mobile Phones, Accessories & Repairs" },
      {
        name: "description",
        content:
          "K-Tech — your trusted mobile phone shop. Brand new & used phones, accessories, chargers, and expert phone repair. Shop the best deals today.",
      },
      { name: "author", content: "K-Tech" },
      // Security: prevent the URL (which briefly contains an auth token
      // in the hash during OAuth) from leaking via the Referer header.
      { name: "referrer", content: "strict-origin-when-cross-origin" },
      { property: "og:title", content: "K-Tech — Mobile Phones, Accessories & Repairs" },
      {
        property: "og:description",
        content: "Brand new & used phones, accessories, and expert repairs at K-Tech.",
      },
      { property: "og:type", content: "website" },
      { property: "og:site_name", content: SITE_NAME },
      { property: "og:locale", content: "en_LK" },
      { property: "og:image", content: absoluteUrl(DEFAULT_SHARE_IMAGE) },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#1452DC" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      // Real icon files (Google shows the favicon next to search results).
      { rel: "icon", href: "/favicon.ico", sizes: "48x48" },
      { rel: "icon", type: "image/png", sizes: "192x192", href: "/icon-192.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/site.webmanifest" },
      // Open the connection to Supabase while the page is still loading, so the
      // first data request doesn't pay for a DNS lookup, a TCP handshake and a
      // TLS handshake before it can even ask its question.
      ...(supabaseOrigin
        ? [{ rel: "preconnect", href: supabaseOrigin, crossOrigin: "anonymous" as const }]
        : []),
      // Bundled hero: preload it so the browser fetches it in parallel with JS.
      // External hero (legacy fallback): preconnect to cut the cold-start penalty.
      // Only on computers and tablets, the screens that show it (phones show
      // the boy instead, preloaded by the home page).
      ...(heroOrigin
        ? [{ rel: "preconnect", href: heroOrigin }]
        : HERO_IMAGE
          ? [{ rel: "preload", href: HERO_IMAGE, as: "image", media: "(min-width: 640px)" }]
          : []),
      {
        rel: "preload",
        href: "/fonts/plus-jakarta-sans.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
      {
        rel: "preload",
        href: "/fonts/sora.woff2",
        as: "font",
        type: "font/woff2",
        crossOrigin: "anonymous",
      },
    ],
    // Light/dark mode is decided before the page draws (no white flash).
    scripts: [{ children: THEME_INIT_SCRIPT }],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the theme script may add class="dark" first.
    <html lang="en" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// After a new version is deployed, an already-open tab may ask for old
// code files that no longer exist. Reload once to pick up the new version
// instead of showing an error (guarded so it can never loop).
function useReloadOnStaleChunks() {
  useEffect(() => {
    const onPreloadError = (event: Event) => {
      const key = "ktech:chunk-reload";
      try {
        const last = Number(sessionStorage.getItem(key) ?? 0);
        if (Date.now() - last < 30_000) return;
        sessionStorage.setItem(key, String(Date.now()));
      } catch {
        // storage blocked — still reload once
      }
      event.preventDefault();
      window.location.reload();
    };
    window.addEventListener("vite:preloadError", onPreloadError);
    return () => window.removeEventListener("vite:preloadError", onPreloadError);
  }, []);
}

// First paint for every page (the site is served as static files): the
// brand bar and a spinner, drawn instantly from index.html. The real page
// replaces it as soon as the app starts, so the pre-drawn HTML always
// matches what the browser draws first — no hydration errors.
function AppSplash() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="sticky top-0 z-50 px-3 pt-2 sm:px-4 lg:px-6">
        <div className="glass mx-auto flex h-16 max-w-7xl items-center gap-2 rounded-[28px] px-3 sm:px-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary">
            <span className="font-display text-lg text-primary-foreground">K</span>
          </div>
          <span className="font-display text-2xl font-extrabold tracking-tight text-foreground">
            K-TECH
          </span>
        </div>
      </div>
      {/* Real text and links in the pre-drawn HTML, so search engines that read
          the page before the app starts still see who the shop is. */}
      <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <span
          role="status"
          aria-label="Loading"
          className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary"
        />
        <p className="max-w-sm text-sm text-muted-foreground">
          K-Tech (KTech) — mobile phones, accessories and phone repairs in Sri Lanka.
        </p>
        <nav className="flex gap-4 text-sm text-muted-foreground">
          <a href="/shop">Shop</a>
          <a href="/about">About</a>
          <a href="/contact">Contact</a>
        </nav>
      </div>
    </div>
  );
}

// Turns on public/sw.js (offline page + installable app). Live site only, so
// local development is never affected.
function useServiceWorker() {
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Not supported or blocked: the site works exactly as before.
    });
  }, []);
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const hydrated = useHydrated();
  useReloadOnStaleChunks();
  useServiceWorker();

  if (!hydrated) return <AppSplash />;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RepairProvider>
          {/* Bottom padding on phones keeps the footer clear of the fixed tab bar. */}
          <div className="flex min-h-screen flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-0">
            <Header />
            <main className="min-h-[calc(100svh-4rem)] flex-1">
              {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
              <Outlet />
            </main>
            <Footer />
          </div>
          <MobileNav />
          <WhatsAppFab />
          <RepairModal />
          <Toaster position="top-center" richColors closeButton />
        </RepairProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

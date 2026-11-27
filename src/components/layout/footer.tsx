import { Link } from "@tanstack/react-router";
import LOGO from "@/assets/logo.jpg";
import { Download, MessageCircle, Wrench } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useRepair } from "@/components/repair/repair-context";
import { useSiteSettings } from "@/hooks/use-site-settings";
import { isSupabaseConfigured } from "@/lib/supabase";
import { qk } from "@/lib/query-keys";
import { whatsappLink } from "@/lib/site-config";
import { getCategories } from "@/services/categoryService";

export function Footer() {
  const { settings } = useSiteSettings();
  const categories = useQuery({
    queryKey: qk.categories,
    queryFn: getCategories,
    enabled: isSupabaseConfigured,
  });
  const whatsapp = whatsappLink(settings?.whatsapp_number);
  const { open: openRepair } = useRepair();
  return (
    <footer className="border-t border-border bg-cozy-burnt text-primary-foreground">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          <div className="col-span-2 md:col-span-1">
            <div className="flex items-center gap-2">
              <img src={LOGO} alt="K-Tech" className="h-9 w-9 rounded-xl object-cover" />
              <span className="font-display text-2xl tracking-tight">K-TECH</span>
            </div>
            <p className="mt-4 max-w-xs text-sm text-primary-foreground/90">
              Your trusted mobile phone shop. Brand new phones, used phones, accessories, and expert
              repairs — all in one place.
            </p>
            {/* Android app (public/k-tech-mobile.apk). `download` makes the browser save it. */}
            <a
              href="/k-tech-mobile.apk"
              download="K-Tech.apk"
              type="application/vnd.android.package-archive"
              className="mt-4 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-cozy-orange"
            >
              <Download className="h-4 w-4" />
              Download Android App
            </a>
          </div>

          <div>
            <h3 className="font-display text-base">Shop</h3>
            <ul className="mt-3 space-y-2 text-sm text-primary-foreground/90">
              <li>
                <Link
                  to="/shop"
                  search={{ category: "offers" }}
                  className="hover:text-cozy-light-peach"
                >
                  Offers &amp; Deals
                </Link>
              </li>
              {categories.data?.slice(0, 5).map((cat) => (
                <li key={cat.id}>
                  <Link
                    to="/shop"
                    search={{ category: cat.slug }}
                    className="hover:text-cozy-light-peach"
                  >
                    {cat.name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base">Company</h3>
            <ul className="mt-3 space-y-2 text-sm text-primary-foreground/90">
              <li>
                <Link to="/about" className="hover:text-cozy-light-peach">
                  About Us
                </Link>
              </li>
              <li>
                <Link to="/contact" className="hover:text-cozy-light-peach">
                  Contact
                </Link>
              </li>
              <li>
                <button onClick={openRepair} className="hover:text-cozy-light-peach">
                  Phone Repair
                </button>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="font-display text-base">Connect</h3>
            {settings && (
              <>
                <p className="mt-3 text-sm text-primary-foreground/90">{settings.address}</p>
                <p className="mt-1 text-sm text-primary-foreground/90">{settings.phone}</p>
                <p className="mt-1 text-sm text-primary-foreground/90">{settings.email}</p>
              </>
            )}
            {whatsapp && (
              <a
                href={whatsapp}
                target="_blank"
                rel="noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-cozy-orange"
              >
                <MessageCircle className="h-4 w-4" />
                WhatsApp us
              </a>
            )}
          </div>
        </div>

        <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-primary-foreground/15 pt-6 text-sm text-primary-foreground/85 sm:flex-row">
          <span>
            © {new Date().getFullYear()} {settings?.shop_name ?? "K-Tech"}. All rights reserved.
          </span>
          <button
            onClick={openRepair}
            className="inline-flex items-center gap-1.5 rounded-full bg-primary-foreground/15 px-3 py-1.5 text-xs font-semibold transition-colors hover:bg-cozy-orange"
          >
            <Wrench className="h-3.5 w-3.5" />
            Book a Repair
          </button>
        </div>
      </div>
    </footer>
  );
}

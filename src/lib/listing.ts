// "Listings": things the shop shows but doesn't sell through the cart —
// services, classes (education) and vehicles. They have no stock and no
// "Add to cart"; customers call, WhatsApp or visit instead.
//
// Whether a product is a listing comes from its category's name (see
// categoryKind), so a new "Services" or "Vehicles" category works by itself.
// The phone number and location are saved with the product's specifications
// (labels "Phone" and "Location"), so no database change is needed.
import type { Spec } from "@/types/database";
import { categoryKind } from "@/lib/category-icons";

const LISTING_KINDS = new Set(["services", "education", "vehicle"]);

export const PHONE_LABEL = "Phone";
export const LOCATION_LABEL = "Location";

const PHONE_LABELS = /^(phone|phone number|mobile|contact|tel|telephone)$/i;
const LOCATION_LABELS = /^(location|address|area|place)$/i;

export function isListingCategory(category: { name: string; slug: string }) {
  return LISTING_KINDS.has(categoryKind(category));
}

export function isListing(product: {
  category_name?: string | null;
  category_slug?: string | null;
}) {
  if (!product.category_name && !product.category_slug) return false;
  return isListingCategory({
    name: product.category_name ?? "",
    slug: product.category_slug ?? "",
  });
}

// Splits the phone number and location out of a product's specifications.
// Falls back to a phone number typed in the short description.
export function listingContact(specs: Spec[], shortDescription?: string | null) {
  let phone = "";
  let location = "";
  const rest: Spec[] = [];
  for (const spec of specs) {
    const label = spec.label.trim();
    if (!phone && PHONE_LABELS.test(label)) phone = spec.value.trim();
    else if (!location && LOCATION_LABELS.test(label)) location = spec.value.trim();
    else rest.push(spec);
  }
  if (!phone && shortDescription) {
    const found = shortDescription.match(/\+?\d[\d\s-]{8,}\d/);
    if (found) phone = found[0].trim();
  }
  return { phone, location, rest };
}

// tel: link for a phone number as typed (keeps the + and digits).
export function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

// WhatsApp link for a Sri Lankan number typed the local way (07x…) or with +94.
export function whatsappForPhone(phone: string, text?: string) {
  let digits = phone.replace(/\D/g, "");
  if (digits.length === 10 && digits.startsWith("0")) digits = `94${digits.slice(1)}`;
  if (digits.length < 9) return null;
  return `https://wa.me/${digits}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export function mapsLink(location: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(location)}`;
}

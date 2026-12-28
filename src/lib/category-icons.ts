// 3D category icons (public/icons/categories, Fluent Emoji, MIT licence).
//
// A category shows the icon picked for it in Admin → Categories (saved in its
// image_url). With no icon picked, one is chosen from the category's name.

const DIR = "/icons/categories";

export const CATEGORY_ICONS = [
  { key: "phone-new", label: "New phones" },
  { key: "phone-used", label: "Used phones" },
  { key: "accessories", label: "Accessories" },
  { key: "charger-cable", label: "Chargers & cables" },
  { key: "battery", label: "Batteries & power" },
  { key: "audio", label: "Audio" },
  { key: "computer", label: "Computers" },
  { key: "tea", label: "Tea" },
  { key: "vehicle", label: "Vehicles" },
  { key: "services", label: "Services & repairs" },
  { key: "education", label: "Education" },
  { key: "offers", label: "Offers" },
  { key: "shopping", label: "Other" },
].map((icon) => ({ ...icon, src: `${DIR}/${icon.key}.webp` }));

export const OFFERS_ICON = `${DIR}/offers.webp`;

// First match wins, so the more specific words come first.
const RULES: [RegExp, string][] = [
  [/used|second|pre-?owned|refurb/, "phone-used"],
  [/charger|cable|adapter|plug/, "charger-cable"],
  [/power ?bank|battery|batteries/, "battery"],
  [/\btea\b|tea-/, "tea"],
  [/vehicle|\bcars?\b|bike|motor|scooter/, "vehicle"],
  [/computer|laptop|\bpc\b|desktop|tablet/, "computer"],
  [/service|repair|fix/, "services"],
  [/audio|headphone|earbud|speaker|sound|music/, "audio"],
  [/education|course|class|book|school|tuition|learn/, "education"],
  [/other/, "shopping"],
  [/phone|mobile|smartphone/, "phone-new"],
  [/accessor|watch|case|cover/, "accessories"],
];

// What kind of thing a category holds ("tea", "vehicle", "services", …),
// worked out from its name. Used for the icon and for the product form's hints.
export function categoryKind(category: { name: string; slug: string }) {
  const text = `${category.name} ${category.slug}`.toLowerCase();
  const hit = RULES.find(([re]) => re.test(text));
  return hit ? hit[1] : "shopping";
}

export function categoryIconSrc(category: {
  name: string;
  slug: string;
  image_url?: string | null;
}) {
  if (category.image_url) return category.image_url;
  return `${DIR}/${categoryKind(category)}.webp`;
}

// Categories the shop sells. Admin → Categories → "Add starter categories"
// adds any of these that are missing (matched by slug).
export const STARTER_CATEGORIES = [
  { name: "Brand New Phones", slug: "brand-new-phones", icon: "phone-new" },
  { name: "Used Phones", slug: "used-phones", icon: "phone-used" },
  { name: "Accessories", slug: "accessories", icon: "accessories" },
  { name: "Chargers & Cables", slug: "chargers-cables", icon: "charger-cable" },
  { name: "Audio", slug: "audio", icon: "audio" },
  { name: "Computers", slug: "computers", icon: "computer" },
  { name: "Tea", slug: "tea", icon: "tea" },
  { name: "Vehicles", slug: "vehicles", icon: "vehicle" },
  { name: "Services", slug: "services", icon: "services" },
  { name: "Education", slug: "education", icon: "education" },
  { name: "Other Accessories", slug: "other-accessories", icon: "shopping" },
].map((c) => ({ ...c, icon: `${DIR}/${c.icon}.webp` }));

import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, X } from "lucide-react";
import { Field, Panel, Toggle, btnPrimary, btnSecondary, inputCls } from "@/components/admin/ui";
import { qk } from "@/lib/query-keys";
import { slugify } from "@/lib/site-config";
import { readableError } from "@/lib/supabase";
import { STARTER_CATEGORIES, categoryKind } from "@/lib/category-icons";
import { LOCATION_LABEL, PHONE_LABEL, isListingCategory, listingContact } from "@/lib/listing";
import { adminListCategories, createCategory } from "@/services/categoryService";
import type { ProductInput } from "@/services/productService";
import type { ProductRow, Spec } from "@/types/database";

type FormState = {
  name: string;
  slug: string;
  slugTouched: boolean;
  short_description: string;
  description: string;
  price: string;
  compare_price: string;
  stock_quantity: string;
  category_id: string;
  brand: string;
  sku: string;
  condition: string;
  phone: string; // services, classes, vehicles (saved as specifications)
  location: string;
  specifications: Spec[];
  features: string;
  is_featured: boolean;
  is_active: boolean;
};

function initialState(p?: ProductRow | null): FormState {
  const contact = listingContact(p?.specifications ?? []);
  return {
    name: p?.name ?? "",
    slug: p?.slug ?? "",
    slugTouched: Boolean(p),
    short_description: p?.short_description ?? "",
    description: p?.description ?? "",
    price: p ? String(p.price) : "",
    compare_price: p?.compare_price != null ? String(p.compare_price) : "",
    stock_quantity: p ? String(p.stock_quantity) : "0",
    category_id: p?.category_id ?? "",
    brand: p?.brand ?? "",
    sku: p?.sku ?? "",
    condition: p?.condition ?? "",
    specifications: contact.rest,
    phone: contact.phone,
    location: contact.location,
    features: (p?.features ?? []).join("\n"),
    is_featured: p?.is_featured ?? false,
    is_active: p?.is_active ?? true,
  };
}

// Field hints that fit what is being sold. Picked from the category's name,
// so "Tea", "Vehicles" or "Services" get sensible examples instead of phone ones.
type KindHints = {
  brand?: string;
  showCondition: boolean;
  condition?: string;
  stock?: string;
  specs: [string, string][];
};
const PHONE_HINTS: KindHints = {
  brand: "e.g. Samsung",
  showCondition: true,
  condition: "e.g. New, Excellent, Good (for used phones)",
  specs: [
    ["RAM", "8GB"],
    ["Storage", "256GB"],
  ],
};
const KIND_HINTS: Record<string, KindHints> = {
  tea: {
    brand: "e.g. Dilmah",
    showCondition: false,
    stock: "Packets in stock.",
    specs: [
      ["Weight", "400 g"],
      ["Type", "Black tea"],
    ],
  },
  vehicle: {
    brand: "e.g. Toyota",
    showCondition: true,
    condition: "e.g. Brand new, Used, Reconditioned",
    specs: [
      ["Year", "2018"],
      ["Mileage", "45,000 km"],
      ["Fuel", "Petrol"],
    ],
  },
  services: {
    brand: "Optional",
    showCondition: false,
    specs: [
      ["Time taken", "1 hour"],
      ["Warranty", "3 months"],
    ],
  },
  education: {
    brand: "Optional",
    showCondition: false,
    specs: [
      ["Duration", "3 months"],
      ["Classes", "Weekends"],
    ],
  },
  computer: {
    brand: "e.g. Dell",
    showCondition: true,
    condition: "e.g. New, Used",
    specs: [
      ["Processor", "Core i5"],
      ["RAM", "8GB"],
    ],
  },
  audio: {
    brand: "e.g. JBL",
    showCondition: true,
    condition: "e.g. New, Used",
    specs: [
      ["Battery", "20 hours"],
      ["Connection", "Bluetooth 5.3"],
    ],
  },
};

const NEW_PREFIX = "new:";
const CUSTOM = `${NEW_PREFIX}custom`;

// Validates the form; returns the row to save or a list of problems.
// `listing`: a service, class or vehicle — price optional (0 shows "Contact
// for price"), no stock to count, no "was" price.
function toInput(f: FormState, listing: boolean): { input?: ProductInput; errors: string[] } {
  const errors: string[] = [];
  const price = listing && f.price.trim() === "" ? 0 : Number(f.price);
  const compare = listing || f.compare_price.trim() === "" ? null : Number(f.compare_price);
  const stock = listing ? 1 : Number(f.stock_quantity);
  if (f.name.trim().length < 2) errors.push("Name is required.");
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.slug))
    errors.push("Slug can only use lowercase letters, numbers and dashes.");
  if ((!listing && f.price.trim() === "") || !Number.isFinite(price) || price < 0)
    errors.push("Price must be 0 or more.");
  if (compare !== null && (!Number.isFinite(compare) || compare < 0))
    errors.push("Compare price must be 0 or more.");
  if (!Number.isInteger(stock) || stock < 0)
    errors.push("Stock must be a whole number, 0 or more.");
  if (errors.length) return { errors };
  return {
    errors,
    input: {
      name: f.name.trim(),
      slug: f.slug,
      short_description: f.short_description.trim() || null,
      description: f.description.trim(),
      price,
      compare_price: compare,
      stock_quantity: stock,
      category_id: f.category_id.startsWith(NEW_PREFIX) ? null : f.category_id || null,
      brand: f.brand.trim() || null,
      sku: f.sku.trim() || null,
      condition: f.condition.trim() || null,
      specifications: [
        { label: PHONE_LABEL, value: f.phone.trim() },
        { label: LOCATION_LABEL, value: f.location.trim() },
        ...f.specifications.map((s) => ({ label: s.label.trim(), value: s.value.trim() })),
      ].filter((s) => s.label && s.value),
      features: f.features
        .split("\n")
        .map((x) => x.trim())
        .filter(Boolean),
      is_featured: f.is_featured,
      is_active: f.is_active,
    },
  };
}

export function ProductForm({
  product,
  submitLabel,
  saving,
  onSubmit,
}: {
  product?: ProductRow | null;
  submitLabel: string;
  saving: boolean;
  onSubmit: (input: ProductInput) => void;
}) {
  const [f, setF] = useState<FormState>(() => initialState(product));
  const [errors, setErrors] = useState<string[]>([]);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [creatingCategory, setCreatingCategory] = useState(false);
  const queryClient = useQueryClient();
  const categories = useQuery({ queryKey: qk.admin.categories, queryFn: adminListCategories });

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setF((s) => ({ ...s, [key]: value }));
  const onName = (name: string) =>
    setF((s) => ({ ...s, name, slug: s.slugTouched ? s.slug : slugify(name) }));

  const specs = f.specifications;
  const categoryOptions = useMemo(() => categories.data ?? [], [categories.data]);
  // The shop's usual categories that don't exist yet: pick one and it is
  // created when the product is saved.
  const missingStarters = useMemo(
    () =>
      categories.data
        ? STARTER_CATEGORIES.filter((s) => !categories.data.some((c) => c.slug === s.slug))
        : [],
    [categories.data],
  );

  // The category as chosen (existing, a starter, or a new name being typed).
  const chosen = f.category_id.startsWith(NEW_PREFIX)
    ? f.category_id === CUSTOM
      ? { name: newCategoryName, slug: slugify(newCategoryName) }
      : STARTER_CATEGORIES.find((c) => `${NEW_PREFIX}${c.slug}` === f.category_id)
    : categoryOptions.find((c) => c.id === f.category_id);
  const hints = (chosen && KIND_HINTS[categoryKind(chosen)]) || PHONE_HINTS;
  const listing = Boolean(chosen && isListingCategory(chosen));

  // Creates the picked new category, then returns its id.
  const resolveCategory = async (): Promise<string | null> => {
    if (!f.category_id.startsWith(NEW_PREFIX)) return f.category_id || null;
    const starter = STARTER_CATEGORIES.find((c) => `${NEW_PREFIX}${c.slug}` === f.category_id);
    const name = starter ? starter.name : newCategoryName.trim();
    const slug = starter ? starter.slug : slugify(name);
    if (name.length < 2 || !slug) throw new Error("Type a name for the new category.");
    const existing = categoryOptions.find((c) => c.slug === slug);
    if (existing) return existing.id;
    const sortOrder = categoryOptions.reduce((max, c) => Math.max(max, c.sort_order), 0) + 10;
    const created = await createCategory({
      name,
      slug,
      image_url: starter?.icon ?? null,
      sort_order: sortOrder,
      is_active: true,
    });
    setF((s) => ({ ...s, category_id: created.id }));
    void queryClient.invalidateQueries({ queryKey: ["admin"] });
    void queryClient.invalidateQueries({ queryKey: qk.categories });
    return created.id;
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const { input, errors: errs } = toInput(f, listing);
        setErrors(errs);
        if (!input) return;
        setCreatingCategory(true);
        try {
          const categoryId = await resolveCategory();
          onSubmit({ ...input, category_id: categoryId });
        } catch (err) {
          setErrors([readableError(err, "Couldn't create the category.")]);
        } finally {
          setCreatingCategory(false);
        }
      }}
      className="space-y-5"
    >
      {errors.length > 0 && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {errors.map((e) => (
            <p key={e}>{e}</p>
          ))}
        </div>
      )}

      <Panel title="Basics">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2">
            <input
              required
              value={f.name}
              onChange={(e) => onName(e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Slug (web address)" hint={`/product/${f.slug || "…"}`}>
            <input
              required
              value={f.slug}
              onChange={(e) =>
                setF((s) => ({ ...s, slug: slugify(e.target.value), slugTouched: true }))
              }
              className={inputCls}
            />
          </Field>
          <Field
            label="Category"
            hint={
              f.category_id.startsWith(NEW_PREFIX)
                ? "This category is created when you save."
                : undefined
            }
          >
            <select
              value={f.category_id}
              onChange={(e) => set("category_id", e.target.value)}
              className={inputCls}
            >
              <option value="">No category</option>
              {categoryOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                  {c.is_active ? "" : " (hidden)"}
                </option>
              ))}
              <optgroup label="New category">
                {missingStarters.map((c) => (
                  <option key={c.slug} value={`${NEW_PREFIX}${c.slug}`}>
                    {c.name}
                  </option>
                ))}
                <option value={CUSTOM}>Something else…</option>
              </optgroup>
            </select>
          </Field>
          {f.category_id === CUSTOM && (
            <Field label="New category name" hint="e.g. Home appliances">
              <input
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                className={inputCls}
              />
            </Field>
          )}
          <Field label="Brand">
            <input
              value={f.brand}
              onChange={(e) => set("brand", e.target.value)}
              placeholder={hints.brand}
              className={inputCls}
            />
          </Field>
          <Field label="SKU" hint="Your stock code. Must be unique.">
            <input
              value={f.sku}
              onChange={(e) => set("sku", e.target.value)}
              className={inputCls}
            />
          </Field>
          {(hints.showCondition || f.condition) && (
            <Field label="Condition" hint={hints.condition}>
              <input
                value={f.condition}
                onChange={(e) => set("condition", e.target.value)}
                className={inputCls}
              />
            </Field>
          )}
          {(listing || f.phone || f.location) && (
            <>
              <Field label="Phone number" hint="Customers can tap it to call or WhatsApp.">
                <input
                  type="tel"
                  inputMode="tel"
                  value={f.phone}
                  onChange={(e) => set("phone", e.target.value)}
                  placeholder="e.g. 076 895 5680"
                  className={inputCls}
                />
              </Field>
              <Field label="Location" hint="Shown with a link to Google Maps.">
                <input
                  value={f.location}
                  onChange={(e) => set("location", e.target.value)}
                  placeholder="e.g. No. 90, Main Street, Madulkele"
                  className={inputCls}
                />
              </Field>
            </>
          )}
          <Field
            label="Short description"
            hint="One line shown on product cards."
            className="sm:col-span-2"
          >
            <input
              value={f.short_description}
              onChange={(e) => set("short_description", e.target.value)}
              className={inputCls}
            />
          </Field>
          <Field label="Full description" className="sm:col-span-2">
            <textarea
              rows={5}
              value={f.description}
              onChange={(e) => set("description", e.target.value)}
              className={inputCls}
            />
          </Field>
        </div>
      </Panel>

      {listing ? (
        <Panel title="Price">
          <Field
            label="Price (optional)"
            hint="Leave empty to show “Contact for price”. There is no stock or cart for this category."
          >
            <input
              type="number"
              min="0"
              step="0.01"
              inputMode="decimal"
              value={f.price === "0" ? "" : f.price}
              onChange={(e) => set("price", e.target.value)}
              className={inputCls}
            />
          </Field>
        </Panel>
      ) : (
        <Panel title="Price & stock">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Price">
              <input
                required
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={f.price}
                onChange={(e) => set("price", e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Compare-at price" hint="Optional 'was' price shown crossed out.">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={f.compare_price}
                onChange={(e) => set("compare_price", e.target.value)}
                className={inputCls}
              />
            </Field>
            <Field label="Stock quantity" hint={hints.stock}>
              <input
                required
                type="number"
                min="0"
                step="1"
                inputMode="numeric"
                value={f.stock_quantity}
                onChange={(e) => set("stock_quantity", e.target.value)}
                className={inputCls}
              />
            </Field>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Discounts with start and end dates are set up under <strong>Offers</strong>.
          </p>
        </Panel>
      )}

      <Panel title="Specifications & highlights">
        <div className="space-y-2">
          {specs.map((spec, i) => (
            <div key={i} className="flex gap-2">
              <input
                value={spec.label}
                onChange={(e) =>
                  set(
                    "specifications",
                    specs.map((s, j) => (j === i ? { ...s, label: e.target.value } : s)),
                  )
                }
                placeholder={`e.g. ${hints.specs[i]?.[0] ?? hints.specs[0]?.[0] ?? "Colour"}`}
                aria-label="Specification name"
                className={inputCls}
              />
              <input
                value={spec.value}
                onChange={(e) =>
                  set(
                    "specifications",
                    specs.map((s, j) => (j === i ? { ...s, value: e.target.value } : s)),
                  )
                }
                placeholder={`e.g. ${hints.specs[i]?.[1] ?? hints.specs[0]?.[1] ?? "Black"}`}
                aria-label="Specification value"
                className={inputCls}
              />
              <button
                type="button"
                onClick={() =>
                  set(
                    "specifications",
                    specs.filter((_, j) => j !== i),
                  )
                }
                className="flex h-10 w-10 shrink-0 items-center justify-center self-center rounded-lg text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                aria-label="Remove specification"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => set("specifications", [...specs, { label: "", value: "" }])}
              className={btnSecondary}
            >
              <Plus className="h-4 w-4" /> Add specification
            </button>
            {specs.length === 0 && hints !== PHONE_HINTS && (
              <button
                type="button"
                onClick={() =>
                  set(
                    "specifications",
                    hints.specs.map(([label]) => ({ label, value: "" })),
                  )
                }
                className={btnSecondary}
              >
                Add {hints.specs.map(([label]) => label).join(", ")}
              </button>
            )}
          </div>
        </div>
        <Field label="Highlights" hint="One per line." className="mt-4">
          <textarea
            rows={4}
            value={f.features}
            onChange={(e) => set("features", e.target.value)}
            className={inputCls}
          />
        </Field>
      </Panel>

      <Panel title="Visibility">
        <div className="flex flex-wrap gap-6">
          <Toggle
            checked={f.is_active}
            onChange={(v) => set("is_active", v)}
            label="Visible in the shop"
          />
          <Toggle
            checked={f.is_featured}
            onChange={(v) => set("is_featured", v)}
            label="Featured on the home page"
          />
        </div>
      </Panel>

      <div className="flex justify-end">
        <button type="submit" disabled={saving || creatingCategory} className={btnPrimary}>
          {saving || creatingCategory ? "Saving…" : submitLabel}
        </button>
      </div>
    </form>
  );
}

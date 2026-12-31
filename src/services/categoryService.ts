import { queryOptions } from "@tanstack/react-query";
import { getSupabase } from "@/lib/supabase";
import { qk } from "@/lib/query-keys";
import type { CategoryRow, Database } from "@/types/database";
import { unwrap } from "./_shared";

export type Category = CategoryRow;
export type CategoryInput = Database["public"]["Tables"]["categories"]["Insert"];

// Categories customers see (active only), in display order.
export function getCategories() {
  return unwrap<Category[]>(
    getSupabase()
      .from("categories")
      .select("*")
      .eq("is_active", true)
      .order("sort_order")
      .order("name"),
  );
}

// The customer category list for useQuery. Returning visitors see last
// visit's list straight away (kept on their device) while a fresh one loads
// in the background, so the home page tiles don't wait for the network.
const KEPT_CATEGORIES = "ktech:categories";

function keptCategories(): Category[] | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const raw = localStorage.getItem(KEPT_CATEGORIES);
    const list: unknown = raw ? JSON.parse(raw) : null;
    return Array.isArray(list) && list.length ? (list as Category[]) : undefined;
  } catch {
    return undefined;
  }
}

export const categoriesQuery = queryOptions({
  queryKey: qk.categories,
  queryFn: async () => {
    const list = await getCategories();
    try {
      localStorage.setItem(KEPT_CATEGORIES, JSON.stringify(list));
    } catch {
      // storage full or blocked: just not kept for next time
    }
    return list;
  },
  initialData: keptCategories,
  initialDataUpdatedAt: 0, // always counts as old, so a fresh list is fetched
});

// ---------- admin ----------
export function adminListCategories() {
  return unwrap<Category[]>(
    getSupabase().from("categories").select("*").order("sort_order").order("name"),
  );
}

export function createCategory(input: CategoryInput) {
  return unwrap<Category>(getSupabase().from("categories").insert(input).select().single());
}

export function updateCategory(id: string, input: Partial<CategoryInput>) {
  return unwrap<Category>(
    getSupabase().from("categories").update(input).eq("id", id).select().single(),
  );
}

export async function deleteCategory(id: string) {
  const { error } = await getSupabase().from("categories").delete().eq("id", id);
  if (error) throw error;
}

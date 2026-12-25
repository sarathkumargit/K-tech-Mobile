import type { User } from "@supabase/supabase-js";
import type { Profile } from "@/services/userService";

// Display name: profile name, then Google/sign-up name, then the email.
export function displayName(user: User | null, profile: Profile | null) {
  return (
    profile?.full_name ||
    (user?.user_metadata?.["full_name"] as string | undefined) ||
    (user?.user_metadata?.["name"] as string | undefined) ||
    user?.email ||
    "Account"
  );
}

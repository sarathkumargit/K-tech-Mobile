import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Only allow redirects to paths inside this site.
export function safeRedirect(target: string | undefined, fallback = "/account"): string {
  return target && target.startsWith("/") && !target.startsWith("//") ? target : fallback;
}

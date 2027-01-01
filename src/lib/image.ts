// Smaller product photos for faster pages.
//
// Product photos are stored at up to 1600 px (often 200–750 KB each), but a
// product card shows them only about 300 px wide. Supabase's own resizing
// needs a paid plan, so photos from Supabase Storage are fetched through
// wsrv.nl, a free, long-running image service on a worldwide network. It
// resizes each photo to the size the screen needs and serves it as WebP, and
// the result is cached, so a card photo drops to roughly a tenth of the
// original size.
//
// If wsrv.nl ever fails, ProductImage switches to the original photo (see
// onError there), so a picture is never missing. Other images (icons, local
// files) are used as they are.

const STORAGE_PHOTO = /^https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\//i;

/** True for photos in Supabase Storage, the only ones that get resized. */
export function canResize(src: string): boolean {
  return STORAGE_PHOTO.test(src);
}

/** The photo at the given width (never enlarged), as WebP. */
export function resizedUrl(src: string, width: number): string {
  if (!canResize(src)) return src;
  return `https://wsrv.nl/?url=${encodeURIComponent(src)}&w=${width}&output=webp&q=75&we`;
}

/** A srcset list so the browser picks the smallest width that looks sharp. */
export function resizedSrcSet(src: string, widths: readonly number[]): string | undefined {
  if (!canResize(src)) return undefined;
  return widths.map((w) => `${resizedUrl(src, w)} ${w}w`).join(", ");
}

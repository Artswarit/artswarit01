/**
 * One place for "there is no picture yet".
 *
 * Before this, every surface invented its own fallback: a random Unsplash
 * portrait in ReviewCard, a different one in ClientPayments, `/placeholder.svg`
 * in SavedArtists, and nothing at all on the featured-artist card — which is
 * why a profile with no avatar rendered as a broken-image glyph with the
 * artist's name sitting next to it in alt text.
 *
 * Two rules behind the choices below:
 *
 *  1. The avatar fallback is a bundled brand-tinted glyph, not a photo of a
 *     stranger. A stock portrait standing in for a real person reads as that
 *     person, which is worse than an obvious placeholder.
 *  2. Artwork and cover fallbacks are decorative, so a remote photo is fine.
 *
 * `onImageError` makes the fallback self-healing: a URL that is present in the
 * database but 404s, expired or was deleted from storage still lands on the
 * placeholder instead of the browser's broken-image icon.
 */

import type { SyntheticEvent } from "react";

export const DEFAULT_AVATAR = "/images/default-avatar.svg";

export const DEFAULT_ARTWORK =
  "https://images.unsplash.com/photo-1513364776144-60967b0f800f?auto=format&fit=crop&w=800&q=80";

export const DEFAULT_COVER =
  "https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=1200&q=80";

export type ImageKind = "avatar" | "artwork" | "cover";

const FALLBACK: Record<ImageKind, string> = {
  avatar: DEFAULT_AVATAR,
  artwork: DEFAULT_ARTWORK,
  cover: DEFAULT_COVER,
};

/** The given URL if there is one, otherwise the placeholder for its kind. */
export const imageOrDefault = (
  url: string | null | undefined,
  kind: ImageKind = "avatar",
): string => {
  const trimmed = typeof url === "string" ? url.trim() : "";
  return trimmed.length > 0 ? trimmed : FALLBACK[kind];
};

/**
 * `onError` handler for an `<img>`. Swaps in the placeholder once and then
 * clears itself, so a placeholder that somehow fails cannot loop.
 */
export const onImageError =
  (kind: ImageKind = "avatar") =>
  (event: SyntheticEvent<HTMLImageElement>) => {
    applyFallback(event.currentTarget, kind);
  };

const applyFallback = (img: HTMLImageElement, kind: ImageKind) => {
  if (img.dataset.fallbackApplied === "true") return;
  img.dataset.fallbackApplied = "true";
  img.src = FALLBACK[kind];
};

/** How long an image may stay blank before it is treated as missing. */
const LOAD_TIMEOUT_MS = 8000;

/**
 * `ref` for an `<img>`, to use alongside `onImageError`.
 *
 * `onError` only fires when the request actually fails. Avatars go through the
 * images.weserv.nl proxy, and when the Supabase object behind one has been
 * deleted the proxy neither serves an image nor errors — the request just
 * hangs, so the card sits on the alt text forever (an artist shows as the word
 * "Ashhh" on a white rectangle). A bounded wait turns that into the same
 * placeholder every other missing picture gets.
 */
export const imageFallbackRef =
  (kind: ImageKind = "avatar") =>
  (img: HTMLImageElement | null) => {
    if (!img || img.dataset.fallbackTimer === "true") return;
    img.dataset.fallbackTimer = "true";
    window.setTimeout(() => {
      if (!img.isConnected) return;
      if (img.complete && img.naturalWidth > 0) return;
      applyFallback(img, kind);
    }, LOAD_TIMEOUT_MS);
  };

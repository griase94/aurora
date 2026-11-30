// The page list: foundations chapters and patterns. Ids are routes; titles
// are chrome strings.
import type { StringKey } from "./i18n/strings";

/**
 * Which layer of Aurora a page belongs to. `core` is app-agnostic and every
 * app adopts it as is; `brand` is the swappable look (one brand file);
 * `product` is the reference app's domain, built from the core. `mixed` is a
 * core page whose tracks are labelled one by one.
 */
export type Layer = "core" | "brand" | "product" | "mixed";

export interface Chapter {
  slug: string;
  n: string;
  title: StringKey;
  layer: Layer;
  /** On show in the prototype (P0); the rest arrive in v1. */
  live: boolean;
}

export const CHAPTERS: Chapter[] = [
  { slug: "colour", n: "01", title: "f.colour", layer: "mixed", live: true },
  { slug: "duo", n: "02", title: "f.duo", layer: "brand", live: true },
  { slug: "type", n: "03", title: "f.type", layer: "core", live: true },
  { slug: "shape", n: "04", title: "f.shape", layer: "core", live: true },
  { slug: "motion", n: "05", title: "f.motion", layer: "core", live: true },
  { slug: "density", n: "06", title: "f.density", layer: "core", live: true },
  { slug: "icons", n: "07", title: "f.icons", layer: "core", live: true },
  { slug: "states", n: "08", title: "f.states", layer: "core", live: false },
  { slug: "a11y", n: "09", title: "f.a11y", layer: "core", live: false },
];

export const PATTERNS: { id: string; title: StringKey }[] = [
  { id: "auslage-review", title: "p.review" },
  { id: "compose-kasse", title: "p.compose" },
];

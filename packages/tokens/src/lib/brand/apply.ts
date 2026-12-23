/**
 * Delivering a brand: a stylesheet for the server, attributes for the root,
 * inline properties for a live preview.
 *
 * Two ways to ship a tenant's stylesheet, both free of inline script:
 *
 * 1. A `<style>` with the page's CSP nonce: `brandStyleTag(brand, { nonce })`
 *    returns the tag for the document head. The page needs
 *    `style-src 'nonce-…'`; nothing else changes.
 * 2. A stylesheet route: serve `brand.css` at a URL that carries
 *    `brand.hash` (`brandStylesheetPath(brand)`), with
 *    `cache-control: public, max-age=31536000, immutable`, and link it from
 *    the head. `style-src 'self'` is enough, and the file is cached once per
 *    brand version.
 *
 * Either way the root element carries `brandAttributes(brand)`.
 */
import { splitLightDark } from "../generate.js";
import { token, withRenamedSlots } from "../tokens/index.js";
import type { Brand, BrandMode } from "./create.js";

const escapeAttr = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

/**
 * The brand's stylesheet as a `<style>` tag for the document head.
 * `nonce` is the page's CSP nonce.
 */
export function brandStyleTag(
  brand: Pick<Brand, "id" | "css" | "hash">,
  options: { nonce?: string } = {},
): string {
  // A stylesheet cannot contain the text that closes its own tag.
  const css = brand.css.replace(/<\/(style)/gi, "<\\/$1");
  const nonce = options.nonce ? ` nonce="${escapeAttr(options.nonce)}"` : "";
  return `<style data-aurora-brand-style="${escapeAttr(brand.id)}" data-hash="${escapeAttr(brand.hash)}"${nonce}>${css}</style>`;
}

/** The path of the brand's immutable stylesheet under a route prefix. */
export function brandStylesheetPath(
  brand: Pick<Brand, "id" | "hash">,
  prefix = "/_aurora/brand",
): string {
  return `${prefix.replace(/\/$/, "")}/${encodeURIComponent(brand.id)}.${brand.hash}.css`;
}

/** The attributes of the element that wears the brand, usually `<html>`. */
export function brandAttributes(
  brand: Pick<Brand, "id" | "mode">,
  mode: BrandMode = brand.mode,
): { "data-aurora-brand": string; "data-aurora-mode": BrandMode } {
  return { "data-aurora-brand": brand.id, "data-aurora-mode": mode };
}

/** What `applyBrand` needs of an element: no DOM types, so it runs anywhere. */
export interface BrandTarget {
  style: {
    getPropertyValue(name: string): string;
    setProperty(name: string, value: string): void;
    removeProperty(name: string): unknown;
  };
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
}

/**
 * Put a brand on one element, for a live preview in a settings screen. The
 * slots are set as inline custom properties and the element becomes a brand
 * scope, so every Aurora surface inside it re-themes and nothing outside
 * changes. No stylesheet is needed.
 *
 * `mode` picks Light or Dark for the preview (a value that is no colour,
 * like a shadow's geometry, cannot follow the system inline). Returns a
 * function that puts the element back as it was: an inline property it
 * overwrote (an earlier preview, a knob the app set) gets its value back.
 */
export function applyBrand(
  target: BrandTarget,
  brand: Pick<Brand, "id" | "values">,
  mode: "light" | "dark" = "light",
): () => void {
  const previous = new Map<string, string>();
  for (const [name, value] of Object.entries(withRenamedSlots(brand.values))) {
    const slot = token(name);
    const css =
      slot?.type === "color" && value.dark !== undefined
        ? splitLightDark(`light-dark(${value.light}, ${value.dark})`)[mode]
        : mode === "dark" && value.dark !== undefined
          ? splitLightDark(value.dark).dark
          : splitLightDark(value.light)[mode];
    previous.set(`--${name}`, target.style.getPropertyValue(`--${name}`));
    target.style.setProperty(`--${name}`, css);
  }
  const before = {
    brand: target.getAttribute("data-aurora-brand"),
    mode: target.getAttribute("data-aurora-mode"),
  };
  target.setAttribute("data-aurora-brand", brand.id);
  target.setAttribute("data-aurora-mode", mode);
  return () => {
    for (const [name, value] of previous)
      if (value === "") target.style.removeProperty(name);
      else target.style.setProperty(name, value);
    for (const [attr, value] of [
      ["data-aurora-brand", before.brand],
      ["data-aurora-mode", before.mode],
    ] as const) {
      if (value === null) target.removeAttribute(attr);
      else target.setAttribute(attr, value);
    }
  };
}

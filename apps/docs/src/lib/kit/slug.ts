/**
 * A component's slug: the kebab of its name. It is the address of its
 * `c/<slug>.md` page, of its example file (`apps/docs/examples/<slug>.svelte`)
 * and of its Atlas page. Pure, so kit-gen (Node) and the doc blocks (browser)
 * read one rule.
 */
export function kebab(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1-$2")
    .replace(/\s+/g, "-")
    .toLowerCase();
}

/**
 * A docs page's slug (Start and Foundations pages, which are not components):
 * the lowercase title with every run of other characters as one hyphen,
 * the title "Foundations/Spacing, radius, canon" gives foundations-spacing-radius-canon. It is
 * the address of the page's `p/<slug>.md` twin. Pure, like `kebab`.
 */
export function pageSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

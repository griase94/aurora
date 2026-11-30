/**
 * The public build (KIT_PUBLIC=1, the deployed Aurora Atlas) or the internal
 * one. The rule: maintainer content (provenance, git
 * history, callers, review findings, the internal status ladder, decision
 * jargon, chapters not built yet) appears in internal builds only.
 *
 * `typeof` keeps a unit test that imports this module (no Vite define) on the
 * internal side instead of throwing.
 */
export const PUBLIC: boolean =
  typeof __SC_PUBLIC__ !== "undefined" && __SC_PUBLIC__;
/** The internal build: the maintainer's view. */
export const INTERNAL = !PUBLIC;

/**
 * Aurora's own components live in packages/; the rest of what the Atlas shows
 * is the reference app's product layer, which no package
 * ships. A public visitor cannot import those, so the public build says so
 * where an import line would stand. A component inside packages/
 * whose entry still imports through `$lib/` (the package does not export it:
 * DateCalendar, an engine part) is no more importable than a product one.
 */
export const inPackage = (file: string, importFrom?: string): boolean =>
  file.startsWith("packages/") && !importFrom?.startsWith("$lib/");

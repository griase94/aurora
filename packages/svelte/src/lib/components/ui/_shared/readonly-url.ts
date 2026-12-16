/**
 * A URL Aurora only reads: what it takes where an app hands it the page's
 * address (`createListQuery`, `matchNav`, the server list, `parse`, …).
 *
 * A plain `URL` fits. So does SvelteKit 3's `page.url`, whose type is a
 * read-only URL: its `searchParams` has no `append`, `delete`, `set` or
 * `sort`, so it is not assignable to `URL`. Aurora never writes to an
 * address it was given; code that needs a URL to change copies it first
 * (`new URL(url.href)`).
 */
export type ReadonlySearchParams = Omit<
  URLSearchParams,
  "append" | "delete" | "set" | "sort"
>;

export interface ReadonlyURL {
  readonly href: string;
  readonly origin: string;
  readonly protocol: string;
  readonly host: string;
  readonly hostname: string;
  readonly port: string;
  readonly pathname: string;
  readonly search: string;
  readonly hash: string;
  readonly searchParams: ReadonlySearchParams;
  toString(): string;
}

/**
 * `url` as a `URL`, for a callback an app wrote against `URL` (a nav item's
 * `match`, a server list's `fetchResult`): the same object when it is one
 * (SvelteKit's `page.url` is, at runtime), else a copy.
 */
export function asURL(url: ReadonlyURL): URL {
  return url instanceof URL ? url : new URL(url.href);
}

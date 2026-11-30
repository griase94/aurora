// Args ↔ hash: the control values of the current page, read from the query
// with the entry's defaults underneath. Only non-default values are written.
import type { Args, ShowcaseEntry } from "./contract";
import { defaultArgs } from "./contract";

export const VIEW_KEYS = new Set([
  "view",
  "vp",
  "ground",
  "xray",
  "inspect",
  "anatomy",
  "peek",
  "from",
  "s",
  "family",
  "theme",
  "lang",
  "brand",
  "density",
]);

export function argsFromQuery(
  entry: ShowcaseEntry,
  query: Record<string, string>,
): Args {
  const a = defaultArgs(entry);
  for (const [k, c] of Object.entries(entry.controls ?? {})) {
    const v = query[k];
    if (v === undefined) continue;
    if (c.type === "boolean") a[k] = v === "1" || v === "true";
    else if (c.type === "number") a[k] = Number(v);
    else if (c.type === "select") a[k] = c.options.includes(v) ? v : a[k];
    else a[k] = v;
  }
  return a;
}

export function queryValue(
  entry: ShowcaseEntry,
  k: string,
  v: string | number | boolean,
): string | undefined {
  const c = entry.controls?.[k];
  const d = defaultArgs(entry)[k];
  if (c?.type === "boolean")
    return v === (d ?? false) ? undefined : v ? "1" : "0";
  if (v === d) return undefined;
  return String(v);
}

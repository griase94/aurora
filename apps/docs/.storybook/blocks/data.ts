/**
 * The generated datasets a data block shows, loaded on demand.
 *
 * `apps/docs/src/lib/kit/generated/*.json` are written by `pnpm kit:gen` and
 * gitignored, so on a fresh clone they do not exist. `import.meta.glob`
 * answers "no match" with an empty object instead of failing the build, which
 * keeps the honest "not generated yet" state. Each block loads only its own
 * file, and only on a page that mounts it: nothing here is bundled into the
 * preview's entry chunk.
 */
import { useEffect, useState } from "react";
import type {
  ChangelogRow,
  StatusRow,
  TokenRow,
  UsageRow,
} from "$kit/handbuch/data/types";
import { rewriteCitationText } from "$kit/handbuch/data/rewrite-citations";

export type { ChangelogRow, StatusRow, TokenRow, UsageRow };

const files = import.meta.glob<{ default: unknown }>(
  "../../src/lib/kit/generated/kit-{tokens,usage,changelog,status,citations,props,atlas}.json",
);

/** One dataset, by its file's stem; "loading" until it settles, null when absent. */
export type Dataset<T> = T | null | "loading";

const cache = new Map<string, unknown>();

function useDataset<T>(name: string): Dataset<T> {
  const key = `../../src/lib/kit/generated/${name}.json`;
  const [value, setValue] = useState<Dataset<T>>(
    cache.has(key) ? (cache.get(key) as T | null) : "loading",
  );
  useEffect(() => {
    if (cache.has(key)) return;
    let live = true;
    const load = files[key];
    const settle = (v: T | null) => {
      cache.set(key, v);
      if (live) setValue(v);
    };
    if (!load) settle(null);
    else
      load().then(
        (m) => settle(((m.default ?? m) as T) ?? null),
        () => settle(null),
      );
    return () => {
      live = false;
    };
  }, [key]);
  return value;
}

export const useTokens = () => useDataset<TokenRow[]>("kit-tokens");
export const useUsage = () => useDataset<UsageRow[]>("kit-usage");
export const useChangelog = () => useDataset<ChangelogRow[]>("kit-changelog");
export const useStatus = () => useDataset<StatusRow[]>("kit-status");
/**
 * What the API chapter reads per component source (kit-gen's `kit-props`, see
 * `PropsEntry` in scripts/kit-index.ts): the props the source declares itself,
 * the Studio knobs the public build hides, a family's parts.
 */
export interface PropsEntry {
  declared: string[];
  /** The default of each declared prop as kit-gen resolved it (`false`, `"md"`), for rows the docgen prints as `...`. */
  defaults?: Record<string, string>;
  hidden?: string[];
  parts?: {
    name: string;
    propsType?: string;
    props: {
      name: string;
      type: string;
      required: boolean;
      default?: string;
      description?: string;
    }[];
  }[];
}
export const usePropsData = () =>
  useDataset<Record<string, PropsEntry>>("kit-props");
/** Handbook page title → Atlas page id, for the pages that have one. */
export const useAtlasPages = () =>
  useDataset<{ pages: Record<string, string> }>("kit-atlas");
export const useCitations = () =>
  useDataset<Record<string, string>>("kit-citations");

/** A text with every moved `file:line` replaced by where those lines are now. */
export function currentCitation(
  text: string,
  citations: Dataset<Record<string, string>>,
): string {
  return rewriteCitationText(text, citations === "loading" ? null : citations);
}

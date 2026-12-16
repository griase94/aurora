/// <reference types="svelte" />
/// <reference types="vite/client" />
// The modules the plugins serve. Their types are `import()` types: an
// ambient module may not `import` a relative path, and one that does types
// as `any` without a word, since lib checks are skipped (app#663 moved these
// off `$lib` paths).
declare module "virtual:kit-inventory" {
  const inventory: import("./plugins/kit-inventory").KitInventory;
  export default inventory;
}
declare module "virtual:showcase-index" {
  const index: import("./plugins/showcase-index").ShowcaseIndex;
  export default index;
}
declare module "virtual:showcase-api" {
  const api: import("./plugins/showcase-index").ShowcaseApi;
  export default api;
}
declare module "virtual:kit-facts" {
  const facts: Record<string, import("./plugins/showcase-index").KitFacts>;
  export default facts;
}
declare module "virtual:kit-icons" {
  const icons: (import("./plugins/kit-icons").KitIcon & {
    icon: import("svelte").Component<{
      class?: string;
      strokeWidth?: number;
      "aria-hidden"?: boolean | "true";
    }>;
  })[];
  export default icons;
}
declare module "virtual:atlas-specimens" {
  /** The config's `specimens`, lazy, keyed by path relative to the Atlas root. */
  export const lazy: Record<
    string,
    () => Promise<{ entry: import("./contract").ShowcaseEntry }>
  >;
}
declare module "virtual:atlas-specimens-eager" {
  /** The config's `specimens`, loaded at once (build-time work and tests only). */
  export const eager: Record<
    string,
    { entry: import("./contract").ShowcaseEntry }
  >;
}
// kit:gen's JSON from the config's `factsDir` (plugins/atlas-facts.ts): a
// module, not a relative import, so a fresh checkout type-checks without it.
// A missing file throws where `factsRequired`, else reads as empty.
declare module "virtual:atlas-facts" {
  export const factsRequired: boolean;
  /** kit-status.json */
  export const status: unknown;
}
declare module "virtual:atlas-facts-detail" {
  export const factsRequired: boolean;
  /** kit-contrast.json */
  export const contrast: unknown;
  /** kit-tokens.json */
  export const tokens: unknown;
}
declare module "virtual:atlas-facts-maintainer" {
  export const factsRequired: boolean;
  /** kit-changelog.json */
  export const changelog: unknown;
  /** kit-usage.json */
  export const usage: unknown;
  /** kit-callers.json */
  export const callers: unknown;
}
declare module "virtual:showcase-brands" {
  const brands: string[];
  export default brands;
}
declare const __SC_SINGLE__: boolean;
/** The Handbook's base URL, set at build time; "" when no Handbook sits beside this build. */
declare const __SC_HANDBOOK__: string;
/** The public build (KIT_PUBLIC=1): maintainer content is left out. */
declare const __SC_PUBLIC__: boolean;
/** Aurora's packages, read from their package.json at build time (install.ts). */
declare const __SC_PACKAGES__: import("./install").AuroraPackages;
interface Window {
  __SC_BOOT__?: {
    theme: "day" | "night";
    lang: "en" | "de";
    brand?: string;
  };
  __SC_FRAME__?: {
    route: string;
    theme?: "day" | "night";
    lang?: "en" | "de";
    brand?: string;
  };
}

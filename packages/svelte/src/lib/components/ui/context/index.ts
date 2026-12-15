/**
 * `@aurora/svelte/context`: what an app provides once at its root so every
 * Aurora component can read it. AuroraContext (router, locale, time zone,
 * week start), the router contract with its history and memory
 * routers, and the page anchor a layout shell sets for its sheets and bars.
 * `AuroraRoot` provides the context on one element that stamps the language,
 * direction, density, colour mode and brand. The SvelteKit router is
 * `@aurora/svelte/sveltekit`.
 */
export * from "../_shared/aurora-context.js";
export { AuroraRoot, type AuroraRootProps } from "../aurora-root/index.js";
export {
  historyRouter,
  memoryRouter,
  type AuroraNavigateOptions,
  type AuroraPageState,
  type AuroraRouter,
  type AuroraRouterCall,
  type MemoryRouter,
} from "../_shared/aurora-router.js";
export {
  pageAnchor,
  providePageAnchor,
  type PageAnchor,
} from "../_shared/page-anchor.js";

/**
 * AuroraContext: where every Aurora component reads the locale, the
 * currency, the time zone, the week start, today, the router, the writing
 * direction, the message packs, the brand, the density, the colour mode, the clock (12 or
 * 24 hours), the duration style, the toast lifetimes, the keyboard family and the overlay portal.
 *
 * An app provides once near its root; a subtree can provide again to change
 * a few values; a single component can still override through its own prop.
 * Resolution, last wins: built-in default -> nearest provider -> prop.
 *
 *   import { de } from "@aurora/svelte/locales/de";
 *   provideAurora(() => ({ locale: "de-DE", currency: "EUR", timeZone: "Europe/Berlin", messages: de }));
 *
 * Pass a function and the context follows whatever it reads (props,
 * `$state`): switching the locale or the packs re-renders every component
 * below without remounting. Values are read through getters, so read them
 * inside `$derived`, `$effect` or markup, never into a plain `const`.
 *
 * Without a provider Aurora speaks English (`en`), names no currency (a
 * `<Money>` without one prints a plain number and warns in dev), counts
 * today in the runtime's time zone and starts the week where the locale
 * does. The engines (`engines/{date,money,query}`) take all of these as
 * arguments and own none of them.
 *
 * The router rides along: the URL, shallow history state and navigation
 * reach a component only through `router`, so core imports no `$app/*`.
 * Without one, the History API router of `aurora-router.ts` is in effect;
 * SvelteKit apps pass `sveltekitRouter` from `@aurora/svelte/sveltekit`.
 *
 * SSR: the context lives in Svelte's component context, so each request has
 * its own. Nothing is a module-level singleton except the built-in default
 * and the browser-only fallback below, and `update()` on either does nothing
 * (it would change the defaults of every request).
 */
import { getContext, hasContext, onMount, setContext } from "svelte";
import {
  adoptDevicePlatform,
  createAuroraContext,
  messagesView,
  pageThemeColor,
  type AuroraContext,
  type AuroraContextInput,
} from "./aurora-context.svelte.js";
import type { AuroraMessages, MessageFamily, MessageFamilyDef } from "../../../locales/types.js";

export {
  AURORA_DEFAULTS,
  createAuroraContext,
  dirOf,
  messagesOf,
  type AuroraBrand,
  type AuroraBrandLogo,
  type AuroraContext,
  type AuroraContextInput,
  type AuroraDensity,
  type AuroraDir,
  type AuroraHourCycle,
  type AuroraMode,
  type AuroraPlatform,
  type AuroraPortal,
} from "./aurora-context.svelte.js";
export type { DurationStyle } from "../../../engines/date/duration-style.js";
export type {
  EmptyIllustration,
  EmptyIllustrationState,
  EmptyStatePose,
} from "./illustration.js";
export {
  defineFamily,
  mergePacks,
  type AuroraMessages,
  type CompletePack,
  type MessageFamily,
  type MessageFamilyDef,
  type MessagePack,
} from "../../../locales/types.js";
export {
  plural,
  pluralCategory,
  type PluralCategory,
  type PluralForm,
  type PluralForms,
} from "../../../locales/plural.js";
export type {
  AuroraNavigateOptions,
  AuroraPageState,
  AuroraRouter,
} from "./aurora-router.js";

/**
 * The context key. Svelte's `mount(…, { context })` and testing-library's
 * `render(…, { context })` take it to provide without a wrapper component.
 */
export const AURORA_CONTEXT_KEY = Symbol.for("aurora.context");
const KEY = AURORA_CONTEXT_KEY;

/**
 * A context over `base`, for `render(…, { context })` in tests and for hosts
 * without a component to provide from.
 *
 * @deprecated Use `createAuroraContext`, which also takes a function.
 */
export function resolveAuroraContext(
  input: AuroraContextInput = {},
  base?: AuroraContext,
): AuroraContext {
  return createAuroraContext(input, base);
}

/**
 * The realm-wide slot `setAuroraFallback` writes. A well-known symbol, like
 * the context key, so a host can fill it without importing this module: the
 * kit sandboxes' `$app` stand-ins must not import Aurora, because a sandbox that
 * renders an older commit pairs them with its `src/lib`.
 */
export const AURORA_FALLBACK_KEY: unique symbol = Symbol.for("aurora.fallback");
type FallbackRealm = { [AURORA_FALLBACK_KEY]?: AuroraContextInput };

/**
 * What a component outside any provider sees, for a host that mounts Aurora
 * with no root component of its own to provide from: the Storybook preview,
 * the kit sandboxes and test setups. Pass nothing to go back to the built-in
 * defaults.
 *
 * It is one value per JavaScript realm, so call it in the browser (or a
 * test) only. A server renders many requests in one realm: an app provides
 * at its root with `provideAurora` instead.
 */
export function setAuroraFallback(input?: AuroraContextInput): void {
  (globalThis as FallbackRealm)[AURORA_FALLBACK_KEY] = input;
}

let builtIn: AuroraContext | undefined;
let fallbackInput: AuroraContextInput | undefined;
let fallback: AuroraContext | undefined;

function defaultContext(): AuroraContext {
  const input = (globalThis as FallbackRealm)[AURORA_FALLBACK_KEY];
  if (!input) return (builtIn ??= createAuroraContext({}, undefined, true));
  if (input !== fallbackInput) {
    fallbackInput = input;
    fallback = createAuroraContext(input, undefined, true);
  }
  return fallback!;
}

/**
 * Provide values to every Aurora component below the calling component,
 * merged over the nearest provider above. Pass a function to stay reactive.
 * Call during component initialisation, as with any Svelte context.
 */
export function provideAurora(
  input: AuroraContextInput | (() => AuroraContextInput) = {},
): AuroraContext {
  const outermost = !hasContext(KEY);
  const ctx = createAuroraContext(input, useAurora());
  setContext(KEY, ctx);
  if (outermost) pageThemeColor(ctx);
  onMount(() => adoptDevicePlatform(ctx));
  return ctx;
}

/**
 * The context in effect here: the nearest provider's, else the fallback a
 * host set (`setAuroraFallback`), else the built-in defaults.
 * Call during component initialisation.
 */
export function useAurora(): AuroraContext {
  return (
    (hasContext(KEY) ? getContext<AuroraContext>(KEY) : undefined) ??
    defaultContext()
  );
}

/**
 * The strings of one family for the calling component: English defaults,
 * then the packs in effect, then `own` (pass the component's `messages`
 * prop as a getter). The result follows a runtime switch; read its keys in
 * markup or `$derived`, never destructure it.
 * Call during component initialisation.
 *
 *   let { messages }: { messages?: Partial<OverlayMessages> } = $props();
 *   const t = useMessages(overlayMessages, () => messages);
 *   <button aria-label={t.close}>
 */
export function useMessages<F extends MessageFamily>(
  family: MessageFamilyDef<F>,
  own?: () => Partial<AuroraMessages[F]> | null | undefined,
): AuroraMessages[F] {
  return messagesView(useAurora(), family, own);
}

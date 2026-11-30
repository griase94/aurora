/**
 * Mode helpers for a server-rendered Light/Dark switch.
 *
 * Aurora's tokens follow `color-scheme`: `.dark` or
 * `data-aurora-mode="dark"` on the brand scope switches to Dark,
 * `data-aurora-mode="system"` follows the operating system with no cookie
 * and no flash. An app that offers an explicit choice stores it under a
 * cookie name of its own and renders the switch on the server; these two
 * functions are the logic every such adapter needs.
 *
 * Which themes an app offers, and its cookie names, are the app's: the
 * package holds no registry.
 */
/**
 * The id of the default brand: what the root carries as `data-aurora-brand`,
 * or as the older `data-theme`.
 */
export const DEFAULT_BRAND = "aurora";
/** @deprecated The name `DEFAULT_BRAND` had before brands. */
export const DEFAULT_THEME = "aurora";

export type ThemeMode = "light" | "dark" | "system";
export const DEFAULT_MODE: ThemeMode = "system";

/** Resolve a raw cookie value to a valid mode; unknown or missing gives system. */
export function resolveMode(cookieValue: string | undefined): ThemeMode {
  return cookieValue === "light" ||
    cookieValue === "dark" ||
    cookieValue === "system"
    ? cookieValue
    : DEFAULT_MODE;
}

/**
 * Whether SSR should stamp the Dark switch, given the stored mode and the
 * client's colour-scheme preference (from the `Sec-CH-Prefers-Color-Scheme`
 * client hint: `true` when it reports "dark"). For `system` the hint is the
 * only server-visible signal; a browser that does not send it falls back to
 * light and the client corrects the switch on hydration.
 */
export function shouldRenderDark(
  mode: ThemeMode,
  clientHintPrefersDark: boolean,
): boolean {
  if (mode === "dark") return true;
  if (mode === "light") return false;
  return clientHintPrefersDark;
}

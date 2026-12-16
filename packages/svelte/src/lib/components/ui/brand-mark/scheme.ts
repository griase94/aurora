/** The scopes the stylesheet treats as dark; the same selector the Dark image's rules use. */
const FORCED_DARK = '.dark, [data-aurora-mode="dark"], [data-nav-ground="dark"]';

/**
 * Whether the Dark image is the one a reader gets, from the colour scheme
 * alone. It does not look at `display`, which the container query of
 * `variant="auto"` also changes when the slot is narrow.
 */
export function darkSchemeOf(el: Pick<Element, "closest">, systemDark: boolean): boolean {
	if (el.closest(FORCED_DARK)) return true;
	return systemDark && !!el.closest('[data-aurora-mode="system"]');
}

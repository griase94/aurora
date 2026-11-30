<script lang="ts" module>
	import type { DrillLinkTone } from '../drill-link/index.js';

	/**
	 * QuietAction: a verb plus a sliding chevron. The secondary way out of a
	 * row or a card, one step below a Button: "View ›", "To the list ›".
	 *
	 * A PRESET of DrillLink, not a second implementation: the kit
	 * has one label-plus-chevron primitive, and this file only fixes its
	 * defaults for the row/card case (tone `ink`, the verb as a `label`
	 * string). Everything visual is DrillLink's: the `text-action` type role
	 * (13 / 600 / 20, no arbitrary size), ChevronSlide with its nudge, RTL
	 * mirror and reduced-motion path, the ring with its --card spacer, and
	 * the hit area of the interactive forms. Round 2 carried its own copy of
	 * each; the staff review flagged the private hit area and the 13px value.
	 *
	 * Tones: `ink` (default, dense lists) and `accent`. `primary` is the
	 * round-1 name of `accent` and stays as an alias.
	 */
	export type QuietActionTone = 'ink' | 'accent' | 'primary';

	const TONE: Record<QuietActionTone, DrillLinkTone> = {
		ink: 'ink',
		accent: 'accent',
		primary: 'accent'
	};
</script>

<script lang="ts">
	import type {
		HTMLAnchorAttributes,
		HTMLAttributes,
		HTMLButtonAttributes
	} from 'svelte/elements';
	import { DrillLink } from '../drill-link/index.js';

	interface QuietActionCommon {
		/** The verb. Always present in the accessible name, even when folded. */
		label: string;
		/** The ink of the verb and chevron: `ink` (default) for dense lists, `accent` for a link that should stand out; `primary` is the old name of `accent`. */
		tone?: QuietActionTone;
		/** Fold the verb to screen-reader-only in a container under 520px (needs an `@container` ancestor). */
		fold?: boolean;
		/**
		 * Turns the chevron and stops its nudge (the action opens something
		 * that is open). On the button form it is also exposed as
		 * `aria-expanded`; pair it with `aria-controls` for the region.
		 */
		open?: boolean;
		class?: string;
	}
	/**
	 * The element follows the props, and so do the attributes it accepts:
	 * `href` → <a> (anchor attributes), `onclick` → <button type="button">
	 * (button attributes), neither → a decorative <span> inside a host that
	 * is itself the link (a whole row; the row, as a chevron host, moves the
	 * chevron).
	 */
	type QuietActionProps =
		| (QuietActionCommon & { href: string; onclick?: undefined } & Omit<
					HTMLAnchorAttributes,
					'href' | 'onclick' | 'class' | 'children'
				>)
		| (QuietActionCommon & { href?: undefined; onclick: (e: MouseEvent) => void } & Omit<
					HTMLButtonAttributes,
					'onclick' | 'class' | 'type' | 'children'
				>)
		| (QuietActionCommon & { href?: undefined; onclick?: undefined } & Omit<
					HTMLAttributes<HTMLSpanElement>,
					'onclick' | 'class' | 'children'
				>);

	let { label, tone = 'ink', ...rest }: QuietActionProps = $props();

	/**
	 * The rest is DrillLink's own union (href | onclick | neither, each with
	 * its element's attributes), which QuietActionProps already checked at
	 * the call site. Re-deriving that union here only makes TypeScript give
	 * up ("too complex to represent"), so it is forwarded as a plain record.
	 */
	const forwarded = $derived(rest as Record<string, unknown>);
</script>

<DrillLink {...forwarded} data-slot="quiet-action" tone={TONE[tone]}>{label}</DrillLink>

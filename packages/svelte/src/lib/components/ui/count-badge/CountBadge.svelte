<script lang="ts" module>
	/**
	 * `solid` is the attention-seeking one — the unread dot on the tab bar, where
	 * the number has to be found without looking for it. `tint` is the quiet one
	 * that rides along inside a control that already has the user's eye (a tab
	 * label, a filter). A view should not use both for the same kind of count.
	 */
	export type CountBadgeVariant = 'solid' | 'tint';
	export type CountBadgeSize = 'sm' | 'md';

	export interface CountBadgeProps {
		/**
		 * The number, grouped in AuroraContext's locale ("1,701"; de-DE „1.701“),
		 * or a string rendered verbatim — cap it at the callsite if you need "99+".
		 */
		count: number | string;
		/** `tint` (default) beside a label, `solid` when the count is the news. */
		variant?: CountBadgeVariant;
		/** `sm` (default) in a tab or a chip, `md` beside a heading. */
		size?: CountBadgeSize;
		/**
		 * True when the badge sits inside a control that is currently selected —
		 * the tint variant then borrows the brand so it reads as "part of the
		 * active tab" rather than as a second, competing accent.
		 */
		active?: boolean;
		/**
		 * Decorative badges must not pollute the accessible name of the control
		 * they sit in — the label spells the count out instead. Default true,
		 * because that is the common case.
		 */
		decorative?: boolean;
		class?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	/**
	 * CountBadge — the ONE numeric counter, a state map
	 * onto StatusPill's `count` intent: tabular `text-micro`/600,
	 * 16 (sm) or 20 (md) tall, at least as wide as tall, so one digit is a
	 * circle and three grow into a lozenge instead of clipping.
	 *
	 * Three anatomies used to draw the same thing: a solid pink 10px circle on
	 * the mobile tab bar, a tinted `text-xs` lozenge in the type tabs, and a 28px
	 * `bg-primary/10` disc in the checklist. Now: `solid` is the brand disc,
	 * `tint` the neutral one, and `tint` inside the selected control borrows
	 * the brand tint so it reads as part of the active tab.
	 */
	import { StatusPill } from '../status-pill/index.js';
	import { useAurora } from '../_shared/aurora-context.js';

	let {
		count,
		variant = 'tint',
		size = 'sm',
		active = false,
		decorative = true,
		class: className,
		'data-testid': testId
	}: CountBadgeProps = $props();

	const tone = $derived(variant === 'solid' || active ? 'brand' : 'neutral');
	/** One grouping for every count on a screen, the context's: „1701“ stood beside „2.002“. */
	const aurora = useAurora();
	const grouped = $derived(new Intl.NumberFormat(aurora.locale));
	const shown = $derived(typeof count === 'number' ? grouped.format(count) : count);
</script>

<StatusPill
	intent="count"
	{tone}
	{size}
	solid={variant === 'solid'}
	class={className}
	data-slot="count-badge"
	data-variant={variant}
	data-testid={testId}
	aria-hidden={decorative ? 'true' : undefined}>{shown}</StatusPill
>

<script lang="ts" module>
	import type { Snippet } from 'svelte';
	import type { StatusMessages } from '../skeleton/messages.js';

	/**
	 * Format class of the rendered value. Strip discipline allows ONE
	 * class per strip — `data-format` makes that machine-checkable.
	 */
	export type StatCardFormat = 'money' | 'count' | 'ratio' | 'percent';

	export interface StatCardProps {
		/** The label above the value, sentence case. WRAPS, never truncates (a clipped sphere name is a finding). */
		label: string;
		/**
		 * Pre-formatted value: the number only. Never a label-in-value:
		 * a ratio is `value="3" total="6"`, not "3 sent". The label belongs in
		 * `label`/`sub`. A money value is split before its cents at the
		 * decimal separator of the context's locale.
		 */
		value: string;
		/**
		 * A ratio's whole (`format="ratio"`): the card prints `value` and the
		 * status family's `ratioTotal(total)` ("of 20") in the quieter ratio
		 * role. Pre-formatted, like `value`.
		 */
		total?: string;
		/** Format class of `value` — one class per strip. */
		format: StatCardFormat;
		/**
		 * Identity hue of the dot, as Tailwind background classes — a type token
		 * (`bg-type-spende`) or, for a category, the class of its colour. Omitted ⇒ no
		 * dot (a dot that encodes nothing is decoration). The dot stands
		 * inside the card's inset, inline before the label. NEVER a status colour: status
		 * lives in `meta`.
		 *
		 * Classes rather than an inline colour, so the utility resolves per theme
		 * and the hue comes from the ONE sanctioned source. The
		 * `--sphere-*` tokens ARE that source for all four Sphären — badge, dot
		 * and chart bar read the same token — so a card and the SphereBadge
		 * beside it can no longer state two identities for one row.
		 */
		accentClass?: string;
		/** Context anchor under the value (“Financial year 2026”). */
		sub?: string;
		/** Status/delta slot — StatusPill, DeltaChip, a lock chip. */
		meta?: Snippet;
		/** Makes the whole card a link, usually to the matching filtered list. */
		href?: string;
		/** `card` (default) draws the surface; `bare` draws only the content, for a card that already sits on a surface. */
		variant?: 'card' | 'bare';
		/** Empty dignity: dims the value to ink-500. The dot stays. */
		empty?: boolean;
		/** Loading: the card shows the Skeleton `stat` shape at its real metrics. */
		loading?: boolean;
		/** Overrides of this instance's words (the status family). */
		messages?: Partial<StatusMessages>;
		class?: string;
		[key: `data-${string}`]: string | undefined;
	}

	/** The decimal separator of `locale` (`.` in English, `,` in German). */
	function decimalOf(locale: string): string {
		try {
			return (
				new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
			);
		} catch {
			return '.';
		}
	}
</script>

<script lang="ts">
	import { splitMinor } from './split-minor.js';
	import { statusMessages } from '../skeleton/messages.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	/**
	 * StatCard — THE static stat primitive.
	 *
	 * Anatomy, in this order and never otherwise: accent dot (only when it
	 * encodes an identity, inline before the label) · label (the label above a
	 * figure: text-figure-label, sentence case) · value (number only, tabular,
	 * text-figure-fit up to text-figure-s: every value sized for ten
	 * characters, so the figures of one strip match and only a longer one
	 * steps down; a value that still does not fit at the text-lead floor
	 * breaks before its cents rather than leave the card) · sub (text-meta) ·
	 * meta slot. The
	 * hue rides the dot, never the number — a green amount would read as a
	 * status.
	 *
	 * Use this for one figure; a Delta and a small Sparkline go into `meta`. A chart
	 * people read values from, or a figure with its own jump-off, belongs in the
	 * dataviz `StatTile` (that family is locked); a local KPI tile is a drift finding.
	 *
	 * DENSITY comes from the STRIP and only UNDER 34rem: a card reads
	 * `data-density` off its container and every override is `@max-[34rem]/kpis:`. Four
	 * full cards cost a phone 168px before the first row of the list, and a KPI
	 * strip that pushes the work below the fold is one nobody scrolls back up
	 * to. Compact turns the card into one CELL of a single card: 56px, label
	 * text-meta, value 16 instead of 30, no surface of its own — the strip draws the one surface
	 * and the hairlines between the cells. From 34rem the same node is a framed
	 * card again, which is why this is a set of overrides rather than a variant.
	 */
	import { Skeleton } from '../skeleton/index.js';

	let {
		label,
		value,
		total,
		format,
		accentClass,
		sub,
		meta,
		href,
		variant = 'card',
		empty = false,
		loading = false,
		messages,
		class: className,
		...rest
	}: StatCardProps = $props();
	const aurora = useAurora();
	const t = useMessages(statusMessages, () => messages);

	const SURFACE: Record<'card' | 'bare', string> = {
		card: 'rounded-surface bg-card p-(--card-pad) shadow-elev-1',
		bare: ''
	};

	/**
	 * Compact overrides, applied through the strip's `data-density` rather than
	 * a prop, so a strip cannot hold cards of two densities. `group-data-*` is
	 * not available here (the strip is not a `group` in every consumer), so the
	 * selector is written against the container attribute directly.
	 */
	const COMPACT =
		'in-data-[density=compact]:@max-[34rem]/kpis:gap-1 in-data-[density=compact]:@max-[34rem]/kpis:rounded-none ' +
		'in-data-[density=compact]:@max-[34rem]/kpis:shadow-none in-data-[density=compact]:@max-[34rem]/kpis:bg-transparent ' +
		'in-data-[density=compact]:@max-[34rem]/kpis:px-3 in-data-[density=compact]:@max-[34rem]/kpis:py-2';

	/**
	 * In the two-column phone grid of a card strip, the cards share their
	 * rows through subgrid (label, value, sub, meta), so two figures in one
	 * row stand on one baseline whether a neighbour's label took one line or
	 * two, and no card reserves an empty second label line.
	 */
	const SUBGRID =
		'in-data-[density=card]:@max-[34rem]/kpis:row-span-4 in-data-[density=card]:@max-[34rem]/kpis:grid in-data-[density=card]:@max-[34rem]/kpis:grid-rows-subgrid in-data-[density=card]:@max-[34rem]/kpis:content-start ' +
		// The compact cell shares its rows the same way (label, value, meta;
		// the sub is hidden there). Sinking the value to the cell's floor
		// aligned two values only while neither cell had a meta: the Spenden
		// „Versandt" pill lifted „1 von 4" 43px above „1.650,00 €".
		// The row gap is the value's and the meta's own top space, so the
		// third track costs nothing when no cell in the row has a meta.
		'in-data-[density=compact]:@max-[34rem]/kpis:row-span-3 in-data-[density=compact]:@max-[34rem]/kpis:grid in-data-[density=compact]:@max-[34rem]/kpis:grid-rows-subgrid in-data-[density=compact]:@max-[34rem]/kpis:content-start in-data-[density=compact]:@max-[34rem]/kpis:gap-y-0';

	/**
	 * The value split before its cents, for the demoted cents (never a break
	 * point). The cents start at the decimal separator the value was
	 * formatted with (`splitMinor`), so an English `$1,234.56` demotes `.56`
	 * and a German `1.173,00 €` demotes `,00 €` in any context locale.
	 */
	const valueParts = $derived(
		format === 'money' ? splitMinor(value, decimalOf(aurora.locale)) : { main: value, rest: '' }
	);
	/** A ratio (`value` of `total`) prints its whole in the figure-ratio role. */
	const ratioParts = $derived(
		format === 'ratio' && total !== undefined ? { num: value, of: t.ratioTotal(total) } : null
	);
	/** A long value may step down to text-lead before it breaks. */
	const longValue = $derived(value.length > 10);
</script>

<svelte:element
	this={href ? 'a' : 'div'}
	{...href ? { href } : {}}
	data-slot="stat-card"
	data-format={format}
	data-empty={empty ? '' : undefined}
	aria-busy={loading ? 'true' : undefined}
	class={[
		'flex min-w-0 flex-col gap-1.5',
		SURFACE[variant],
		COMPACT,
		SUBGRID,
		href &&
			'lift no-underline [--lift-shadow:var(--elev-2)] focus-visible:focus-ring',
		className
	]}
	{...rest}
>
	{#if loading}
		<Skeleton shape="stat" label={t.loadingValue(label)} />
	{:else}
	<!--
		The label row. The dot (only when it encodes an identity) stands inside
		the card's inset, inline before the label: hung in the padding it sat
		2 to 13px from the card edge. In the phone grid of a card strip the
		rows are shared through subgrid (SUBGRID above), so a wrapping label
		in one card moves its neighbour's value with it and no card reserves
		an empty line.
	-->
	<span class="flex items-start gap-2">
		{#if accentClass}
			<span
				data-stat-accent
				class={['mt-[0.3125rem] size-2 flex-none rounded-full forced-color-adjust-none', accentClass]}
				aria-hidden="true"
			></span>
		{/if}
		<span
			class="text-figure-label min-w-0 break-words hyphens-auto [hyphenate-limit-chars:8_4_4] in-data-[density=compact]:@max-[34rem]/kpis:leading-4"
		>
			{label}
		</span>
	</span>

	<!-- The value's own size container: the figure fits the card's width
	     (text-figure-fit reads 100cqi). It sits here and not on the card,
	     because a container's layout containment would cut the card out of
	     the strip's subgrid, and the shared baseline with it. -->
	<span class="@container block min-w-0 tabular-nums in-data-[density=compact]:@max-[34rem]/kpis:pt-1">
	<span
		data-slot="stat-card-value"
		class={[
			'block text-figure-fit tabular-nums [--figure-fit-max:var(--text-figure-s)] in-data-[density=compact]:@max-[34rem]/kpis:[--figure-fit-size:1rem] in-data-[density=compact]:@max-[34rem]/kpis:leading-5',
			// The floor gives way where even it would not fit (a narrow card),
			// but never below the body size (at 200 % text a value shrank to 8.5px, smaller than at 100 %). A grid that can be that
			// narrow stacks its cards instead (auto-fit, ~14rem a card).
			longValue
				? '[--figure-fit-min:max(var(--text-body),min(var(--text-lead),calc(100cqi/(var(--figure-chars)*0.62))))]'
				: '[--figure-fit-min:max(var(--text-body),min(var(--text-title-s),calc(100cqi/(var(--figure-chars)*0.62))))]',
			empty ? 'text-ink-500' : 'text-ink-900'
		]}
		style:--figure-chars={ratioParts ? Math.max(10, ratioParts.num.length + ratioParts.of.length * 0.4) : Math.max(10, valueParts.main.length + valueParts.rest.length * 0.55)}
		>{#if ratioParts}{ratioParts.num}<span class="text-figure-ratio-of">&nbsp;{ratioParts.of}</span>{:else}{valueParts.main}{#if valueParts.rest}<span class="text-figure-cents">{valueParts.rest}</span>{/if}{/if}</span
	>
	</span>

	{#if sub}
		<!-- The sub-line is the first thing a 56px cell has no room for, and on a
		     phone the strip's summary already carries the year it anchors. -->
		<span
			class="min-w-0 break-words hyphens-auto [hyphenate-limit-chars:8_4_4] text-meta tabular-nums text-ink-500 in-data-[density=compact]:@max-[34rem]/kpis:hidden"
			>{sub}</span
		>
	{/if}

	{#if meta}
		<span class="mt-0.5 flex flex-wrap items-center gap-1.5 in-data-[density=compact]:@max-[34rem]/kpis:mt-1.5">{@render meta()}</span>
	{/if}
	{/if}
</svelte:element>

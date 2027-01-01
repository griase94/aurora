<script lang="ts" module>
	import type { EntityRowMessages } from './messages.js';
	import { DEV } from 'esm-env';
	import { cn } from '../../../utils.js';
	import { CARD_SURFACE } from '../card-class.js';
	import type { Snippet } from 'svelte';
	import type { EntityRowPhoneLayout } from './phone-layout.js';

	/**
	 * `flush` — a row inside ONE ledger card, separated from its neighbours by
	 * a hairline (the default inside an EntityList). `card` — a
	 * free-standing row with its own edge, for fewer than five heterogeneous
	 * items. A row inside an EntityList takes the list's variant unless it says
	 * otherwise, so a ledger never holds nested cards.
	 */
	export type EntityRowVariant = 'card' | 'flush';

	export interface EntityRowProps {
		/** Overrides of this instance's words (the entityRow family). */
		messages?: Partial<EntityRowMessages>;
		/**
		 * The entity's name, as text — not a snippet. The primitive owns the
		 * wrapping contract (and, with `truncate`, the `title` attribute that a
		 * cut name owes the reader).
		 */
		title: string;
		/**
		 * Cut the name to one line with an ellipsis (and a `title` tooltip).
		 * Opt-in: by default the name WRAPS, because on a phone the part a
		 * cut drops is the part that tells two rows apart ("Rechnung 2026-01 ·
		 * Huber" vs "… · Hofmann").
		 */
		truncate?: boolean;
		/** @deprecated The name wraps by default now; this prop does nothing. */
		titleWrap?: boolean;
		/**
		 * The name as marked-up text, for a search hit (`<Highlight>` from
		 * list-query): it renders in place of `title` inside the same span,
		 * so the wrapping contract holds. `title` stays the text of record:
		 * the link's name, the tooltip of a cut name.
		 */
		titleContent?: Snippet;
		/** Pills that belong beside the title (archived, balance, correction). */
		titleExtra?: Snippet;
		/**
		 * The facts: id-chip, role, dates, category. Pass each fact as its own
		 * element, most important first, and NO separators: the row draws the
		 * “ · ” itself. One line: a fact keeps its full width or steps off the
		 * line whole, tail first; a fact with `truncate` (an email address, a
		 * description) shrinks with an ellipsis instead. In a stacked row (below
		 * 48rem, or a list too narrow for its band) the meta is the line under
		 * the name and wraps whole facts, so it loses none; from 48rem it is
		 * its own column, sized by the list to its widest meta (row-fit.ts). A
		 * meta that always needs further lines (an activity line) gives that
		 * line `w-full`. Mechanics: rows-selection.css.
		 */
		meta?: Snippet;
		/** Avatar, initials disc, type glyph. */
		leading?: Snippet;
		/**
		 * Right-hand facts, in this order: status, then amount (the amount
		 * comes from `Money`, 15/600 tabular). On a narrow row (< 30rem) they
		 * are placed by `phoneLayout`; from 30rem they stand side by side in the
		 * right column. Pass the two as separate elements.
		 * Presentational by default: the wrapper is `pointer-events-none` so a
		 * click on the amount still opens the row. A control that lives here
		 * (the one-tap pay button) carries `pointer-events-auto relative z-20`.
		 */
		trailing?: Snippet;
		/** Extra classes on the trailing wrapper, merged with `cn`. */
		trailingClass?: string;
		/**
		 * What the last trailing part is. `amount`: the row's own sum (an
		 * invoice, an expense), beside the name on a compact phone row.
		 * `standing`: how the record stands (`€120.00 open`, `all paid`), which is
		 * no sum of the row: it takes the status's place on the meta's line, and
		 * the name has its line alone. A `StatusPill` or `Badge` as the last part
		 * is never taken for a sum. From 30rem both look the same.
		 * @default "amount"
		 */
		trailingKind?: 'amount' | 'standing';
		/**
		 * Where status and amount stand on a phone row (below 30rem). `compact`:
		 * the amount beside the name, the status at the end of the meta's last
		 * line, or under it (as `regular` in a row under 20rem). `status-first`: the amount the same,
		 * the status before the first fact, in one place in every row.
		 * `regular`: on a line of their own under the meta. Unset, the list's
		 * `phoneLayout` applies, then the context's `entityRowPhoneLayout`,
		 * else `compact`.
		 */
		phoneLayout?: EntityRowPhoneLayout;
		/**
		 * The kebab. Sits above the stretched link and keeps its own clicks. A
		 * row with actions shows no chevron: one trailing control per row.
		 */
		actions?: Snippet;
		/** Makes the whole row a link. The chevron follows from this. */
		href?: string;
		/** Defaults to "<title> öffnen". */
		ariaLabel?: string;
		/** Defaults to the surrounding EntityList's (`flush` in a ledger), else `card`. */
		variant?: EntityRowVariant;
		/**
		 * Archived / superseded rows: present, quiet, still operable. The name,
		 * the money and the status step down to ink-500 and neutral, and the
		 * leading mark loses its colour; nothing fades (opacity measured 2.3 to
		 * 3.4:1, below AA).
		 */
		muted?: boolean;
		/**
		 * Disclosure chevron. Defaults to `true` for a link row without
		 * `actions`. IGNORED when `actions` is set, even as `chevron={true}`:
		 * a row has one trailing control (dev builds warn about the pair).
		 */
		chevron?: boolean;
		role?: string;
		class?: string;
		'data-testid'?: string;
		[key: `data-${string}`]: unknown;
	}
</script>

<script lang="ts">
	import { entityRowMessages } from './messages.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { ChevronSlide } from '../chevron-slide/index.js';
	import { entityListVariant } from './EntityList.svelte';
	import { longWord, useEntityRowPhoneLayout } from './phone-layout.js';
	import { registerRowFit } from './row-fit.js';

	/**
	 * EntityRow — the ONE row for entities with actions.
	 *
	 * The whole row is the link, the kebab is the single control that
	 * overrides it, and the chevron says so before the pointer arrives. The
	 * anatomy is a container query (rows-selection.css): below 30rem the name
	 * wraps, and `phoneLayout` places status and money (row-phone.css);
	 * from 30rem the money column stands on the right edge, and from 48rem
	 * the row is one 52px band with the meta as its own column. Hover has
	 * one cue: the name takes the link colour and the chevron nudges 2px; a
	 * ledger row adds a 4% ink wash, a card row lifts to elev-2.
	 */
	let {
		title,
		truncate = false,
		titleWrap: _titleWrap,
		titleContent,
		titleExtra,
		meta,
		leading,
		trailing,
		trailingClass,
		trailingKind = 'amount',
		phoneLayout,
		actions,
		href,
		ariaLabel,
		variant,
		muted = false,
		chevron,
		role,
		class: className,
		'data-testid': testId,
		messages: ownMessages,
		...restProps
	}: EntityRowProps = $props();
	const t = useMessages(entityRowMessages, () => ownMessages);

	const fromList = entityListVariant();
	const v = $derived<EntityRowVariant>(
		variant ?? (fromList === 'ledger' ? 'flush' : 'card')
	);
	const showChevron = $derived(!actions && (chevron ?? !!href));

	// The list sizes the band's columns from what its rows hold (row-fit.ts).
	let grid = $state<HTMLElement>();
	$effect(() => (grid ? registerRowFit(grid) : undefined));
	const phone = useEntityRowPhoneLayout(() => phoneLayout);
	// A word this long may not fit beside the amount on a phone: only then may
	// it be hyphenated there (row-phone.css).
	const long = $derived(longWord(title));
	$effect(() => {
		if (DEV && chevron === true && actions) {
			console.warn(
				`EntityRow "${title}": chevron={true} is ignored next to actions; a row shows one trailing control.`
			);
		}
	});
</script>

<div
	{role}
	data-slot="entity-row"
	data-variant={v}
	data-muted={muted ? '' : undefined}
	data-chevron-host
	data-testid={testId}
	class={cn(
		'group relative @container',
		v === 'card' &&
			cn(
				CARD_SURFACE,
				'transition-shadow duration-(--dur-fast) ease-(--ease-out) hover:shadow-elev-2'
			),
		className
	)}
	{...restProps}
>
	{#if href}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the primitive forwards a caller-supplied in-app href -->
		<a
			{href}
			aria-label={ariaLabel ?? t.open(title)}
			data-slot="entity-row-link"
			class={cn(
				'absolute inset-0 z-0',
				v === 'card'
					? 'rounded-surface focus-visible:focus-ring'
					: 'focus-visible:focus-ring-inset'
			)}
		></a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}

	<div
		data-slot="entity-row-grid"
		data-phone-layout={phone()}
		data-long-word={long}
		data-trailing-kind={trailingKind === 'standing' ? 'standing' : undefined}
		bind:this={grid}
		class="pointer-events-none relative z-[1]"
	>
		{#if leading}
			<div data-slot="entity-row-lead" class={cn('shrink-0', muted && 'grayscale')}>
				{@render leading()}
			</div>
		{/if}

		<div data-slot="entity-row-body">
			<div data-slot="entity-row-title" class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
				<span
					title={truncate ? title : undefined}
					class={cn(
						'min-w-0 text-lead font-medium transition-colors duration-(--dur-fast) ease-(--ease-out)',
						muted ? 'text-ink-500' : 'text-ink-900',
						href && 'group-hover:text-primary-text',
						truncate
							? 'truncate'
							: 'text-pretty hyphens-auto [hyphenate-limit-chars:12_6_4] [overflow-wrap:break-word]'
					)}
				>
					{#if titleContent}{@render titleContent()}{:else}{title}{/if}
				</span>
				{#if titleExtra}
					{@render titleExtra()}
				{/if}
			</div>

			{#if meta}
				<div data-slot="entity-row-meta" class="text-meta text-ink-500">
					{@render meta()}
				</div>
			{/if}

			{#if trailing}
				<div
					data-slot="entity-row-trail"
					data-after-facts={meta ? '' : undefined}
					class={cn('shrink-0', trailingClass)}
				>
					{@render trailing()}
				</div>
			{/if}
		</div>

		{#if actions || showChevron}
			<div data-slot="entity-row-act" data-chevron-only={!actions ? '' : undefined}>
				{#if showChevron}
					<span
						aria-hidden="true"
						data-slot="entity-row-chevron"
						class="grid h-11 w-(--_row-arrow-w) place-items-center text-ink-300 transition-colors duration-(--dur-fast) group-hover:text-primary-text md:h-10"
					>
						<ChevronSlide size="md" />
					</span>
				{:else if actions}
					<div class="pointer-events-auto relative z-20">
						{@render actions()}
					</div>
				{/if}
			</div>
		{/if}
	</div>
</div>

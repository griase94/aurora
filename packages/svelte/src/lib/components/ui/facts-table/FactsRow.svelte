<!--
	FactsRow — one FactsTable row whose value is markup, not a string: a
	person's name as a link beside a pill, a masked IBAN with a note under it.
	It stands on FactsTable's own grid (the `--facts-lbl` label column, the
	hairline between rows, the 15rem stack), so rows from `rows` and rows from
	`children` read as one table.

	The value keeps FactsTable's one ruler (right-aligned) unless `align` says
	`start`: a free sentence or a name with its chips reads from the left, like
	FactsTable's block rows. `block` drops the value under its label at every
	width, for text that is a paragraph.

	`stack="auto"` lets the value decide: it stays beside its label
	while it fits there on one line, and otherwise takes its own line under
	the label at the row's full width, so a long name, an e-mail or a
	Kategorie with its Sphäre never wraps into a 10rem column five lines
	deep. A short value keeps the right-hand ruler.

	`sub` is the quiet second line under the value (a Sphäre badge under a
	Kategorie, „überwiesen am …" under an amount); `muted` sets the value in
	quiet ink for a statement of absence („Kein Kommentar hinterlegt.").

	Why it exists: the review mask's facts (ReviewFacts) hand-rolled a
	second description list with its own label width and rules because the
	string rows could not hold a link. Thirteen callers inlined the same
	sub-line markup and two imported the quiet ink from the deprecated KeyValue.
-->
<script lang="ts" module>
	import type { Snippet } from 'svelte';

	export interface FactsRowProps {
		/** The field's name, short, no colon. */
		label: string;
		/** `end` (default) puts the value on the table's right-hand ruler. */
		align?: 'end' | 'start';
		/** Label on top, value below at every width (a paragraph). */
		block?: boolean;
		/**
		 * When the value goes under its label. `narrow` (default): only in a
		 * table under 15rem. `auto`: whenever the value does not fit beside
		 * the label on one line.
		 */
		stack?: 'narrow' | 'auto';
		/** Tabular figures for a number, date or IBAN in the value. */
		tabular?: boolean;
		/** The quiet second line under the value: text or markup. */
		sub?: string | Snippet;
		/** The value in quiet ink: a statement of absence, not a fact. */
		muted?: boolean;
		/** The value. */
		children: Snippet;
		class?: string;
		/** Lands on the value (`dd`), so a test reads the fact without its label. */
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	import { cn } from '../../../utils.js';

	const VALUE_MUTED = 'font-normal text-ink-500';

	let {
		label,
		align = 'end',
		block = false,
		stack = 'narrow',
		tabular = false,
		sub,
		muted = false,
		children,
		class: className,
		'data-testid': testId
	}: FactsRowProps = $props();
</script>

{#if block}
	<div
		class={cn('grid grid-cols-1 border-t border-(--hairline) py-2.5 first:border-t-0', className)}
		data-slot="kv-block"
	>
		<dt class="text-body text-ink-500">{label}</dt>
		<dd
			class={cn('mt-1 min-w-0 text-body font-medium text-ink-900', tabular && 'tabular-nums', muted && VALUE_MUTED)}
			data-testid={testId}
		>
			{@render children()}{@render subLine()}
		</dd>
	</div>
{:else if stack === 'auto'}
	<!-- A wrapping flex row: the label keeps the table's label column, the
	     value's own max-content decides whether it fits beside it.
	     The row is justify-between and an end-aligned value does not
	     grow, so a value on the label's line sits on the right-hand ruler and
	     a value that wrapped onto its own line falls to the row's start, under
	     the label's left edge. One rule: a stacked value always reads from the
	     left (it used to keep justify-end and float right under a left label). -->
	<div
		class={cn(
			'flex min-h-10 flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-(--hairline) py-2.5 first:border-t-0',
			align === 'end' && 'justify-between',
			className
		)}
		data-slot="kv"
		data-align={align}
		data-stack="auto"
	>
		<!-- A label never breaks inside a word (200 % text broke
		     „Rechnungsdatu/m"): it grows past the column instead. -->
		<dt
			class="w-[max(6rem,var(--facts-lbl))] min-w-fit shrink-0 text-body text-ink-500 hyphens-manual [overflow-wrap:normal] @max-[15rem]:w-full"
		>
			{label}
		</dt>
		<dd
			class={cn(
				'flex min-w-0 max-w-full text-body font-semibold text-ink-900 [overflow-wrap:break-word]',
				align === 'end' ? 'flex-[0_1_auto]' : 'flex-[1_1_auto]',
				tabular && 'tabular-nums',
				muted && VALUE_MUTED
			)}
			data-testid={testId}
		>
			<span class="min-w-0 text-left">{@render children()}{@render subLine()}</span>
		</dd>
	</div>
{:else}
	<div
		class={cn(
			'grid min-h-10 items-baseline gap-4 border-t border-(--hairline) py-2.5 first:border-t-0',
			// Too narrow for label and value side by side: the value goes under
			// its label, left-aligned (FactsTable's own threshold).
			'@max-[15rem]:gap-1 @max-[15rem]:[--kv-cols:minmax(0,1fr)]',
			// Narrow: a value on the ruler leaves its label what it needs; values that read
			// from the left keep one column, so they share their edge. FactsTable registers
			// --facts-lbl-most: `fit-content()` takes no keyword such as `max-content`.
			align === 'end'
				? '@min-[15rem]:@max-[20rem]:[--facts-lbl-most:var(--facts-lbl)] @min-[15rem]:@max-[20rem]:[--kv-cols:fit-content(var(--facts-lbl-most))_minmax(min-content,1fr)]'
				: '@max-[20rem]:[--facts-lbl:6.5rem]',
			className
		)}
		style="grid-template-columns: var(--kv-cols, minmax(6rem, var(--facts-lbl)) minmax(0, 1fr))"
		data-slot="kv"
		data-align={align}
	>
		<dt class={cn('text-body text-ink-500 hyphens-auto', align === 'end' && '@min-[15rem]:@max-[20rem]:min-w-24')}>{label}</dt>
		<dd
			class={cn(
				'min-w-0 text-body font-semibold text-ink-900 [overflow-wrap:break-word]',
				align === 'end' && '@min-[15rem]:@max-[20rem]:max-w-[calc(100cqi-7rem)]',
				align === 'end' ? 'text-right @max-[15rem]:text-left' : 'text-left',
				tabular && 'tabular-nums',
				muted && VALUE_MUTED
			)}
			data-testid={testId}
		>
			{@render children()}{@render subLine()}
		</dd>
	</div>
{/if}

{#snippet subLine()}
	{#if sub}
		<span class="mt-0.5 block text-meta font-normal text-ink-500" data-slot="kv-sub"
			>{#if typeof sub === 'string'}{sub}{:else}{@render sub()}{/if}</span
		>
	{/if}
{/snippet}

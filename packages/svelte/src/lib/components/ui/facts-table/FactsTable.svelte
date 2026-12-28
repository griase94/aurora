<!--
	FactsTable — the Aurora key/value facts block (a shared primitive).

	ALL values sit on ONE right-hand ruler
	(tabular where numeric), label column is a fixed width (under 20rem: what the row's label needs, up to it), baselines align.
	A long free-text value renders as a full-width sub-row (`block`) with the
	label on top and the text left-aligned below — never squeezed onto the
	ruler. IBAN is tabular + nowrap and is NEVER middle-ellipsised; in a table
	narrower than 26rem it stands under its label, in one piece, instead of
	wrapping a lone last group onto a second line.

	Data-driven by default (`rows`); a trailing snippet lets callers append
	bespoke rows that still live inside the same ruler.
-->
<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';

	/** Value formatting variant — drives ruler alignment + tabular figures. */
	export type FactVariant = 'text' | 'num' | 'amount' | 'date' | 'iban' | 'email';
	/** Amount tone (transaction-type colour). Only meaningful for `amount`. */
	export type FactTone = 'ausgabe' | 'einnahme' | 'spende';

	/**
	 * One piece of a value made of parts: plain text, an identifier (the ID
	 * face, never broken), or a link. A list of AUS-Nrn the reader can open is
	 * three parts and two separators, not markup in a string.
	 */
	export interface FactPart {
		text: string;
		/** Set the part in the identifier face (`text-id`), unbroken. */
		id?: boolean;
		/** Make the part a link, underlined at rest (colour alone is no cue). */
		href?: string;
	}

	export interface FactRow {
		label: string;
		/** The value as text: the row's key and what a reader without `parts` gets. */
		value: string;
		/** Render the value from these parts instead of `value` (same words). */
		parts?: FactPart[];
		variant?: FactVariant;
		tone?: FactTone;
		/**
		 * Force the full-width sub-row layout (long / multi-line free text).
		 * `'auto'`: on the ruler, right-aligned, while the table is 32rem or
		 * wider, and stacked under its label below that, where a medium text
		 * would wrap into ragged right-aligned lines. So a table never flips a
		 * short phrase left at 1440 (Zweck stacked from 25 characters at every width).
		 */
		block?: boolean | 'auto';
		/**
		 * The sum under the rows above it: text-lead 600 behind a 1px ink rule,
		 * never a band. Use it once, on the last row.
		 */
		total?: boolean;
		/**
		 * A ledger operator in front of the label („−" for a line that
		 * subtracts, „=" on the result). The amount stays unsigned in its role
		 * ink: the operator says the arithmetic, the sign never does twice.
		 */
		operator?: '+' | '−' | '=';
		/**
		 * A „davon" part of the row above: indented under it, in quiet ink,
		 * not a money role of its own.
		 */
		indent?: boolean;
		/** A testid on the value, for a row a test reads by meaning. */
		testId?: string;
	}

	export interface FactsTableProps {
		/** The rows to show, each a label with its value. */
		rows?: FactRow[];
		/** Label-column width (kit default 150px): a length, a percentage, or `max-content` for as wide as each label. */
		labelWidth?: string;
		class?: string;
		'data-testid'?: string;
		children?: Snippet;
	}

	// Free text longer than this collapses to the full-width sub-row so it never
	// competes with the ruler (kit trigger ≈ 40 chars).
	const BLOCK_THRESHOLD = 40;

	function isBlock(row: FactRow): boolean {
		if (row.block === 'auto') return false;
		if (row.block !== undefined) return row.block;
		return (
			(row.variant ?? 'text') === 'text' &&
			(row.value.length > BLOCK_THRESHOLD || row.value.includes('\n'))
		);
	}

	/** Money text rungs: each holds 4.5:1 on the card (DESIGN.md, Money type). */
	const toneClass: Record<FactTone, string> = {
		ausgabe: 'text-(--money-expense-text)',
		einnahme: 'text-(--einnahme-text)',
		spende: 'text-(--spende-text)'
	};
</script>

<script lang="ts">
	import { emailBreakParts } from '../_shared/email-breaks.js';

	let {
		rows = [],
		labelWidth = '150px',
		class: className,
		'data-testid': testId = 'facts-table',
		children
	}: FactsTableProps = $props();

	/**
	 * A table with any ledger operator reserves the operator slot on EVERY
	 * row, so all labels share one left edge and a „davon" row indents one
	 * step past it (the slot existed only on rows with an operator, so
	 * „Einnahmen" stood 1ch left of „Ausgaben"). The slot is a fixed rem
	 * width, not 1ch, so the total row's larger type does not move it.
	 */
	const hasOperator = $derived(rows.some((r) => !isBlock(r) && !!r.operator));

	const tabular = (v: FactVariant) => v === 'num' || v === 'amount' || v === 'date' || v === 'iban';

	/** The pieces of an address up to its „@", and those of its domain. */
	const emailRuns = (email: string) => {
		const parts = emailBreakParts(email);
		const at = parts.findIndex((part) => part.endsWith('@')) + 1;
		return { before: at > 0 ? parts.slice(0, at) : parts, domain: at > 0 ? parts.slice(at) : [] };
	};

	/**
	 * An IBAN that fits beside its label stays there: a masked one („DE89 ••••
	 * 3000", 14 characters) fits a phone's ruler, so only a whole IBAN moves
	 * under its label below 26rem (the short mask always stacked left on a phone, while the other values stood right).
	 */
	const IBAN_SIDE_MAX = 16;
	const ibanStacks = (row: FactRow) => (row.variant ?? 'text') === 'iban' && String(row.value).length > IBAN_SIDE_MAX;

	/** Rows that stack before 20rem take none of the narrow table's column rule. */
	const stacksEarly = (row: FactRow) => ibanStacks(row) || row.block === 'auto';
</script>

{#snippet runs(parts: string[])}{#each parts as part, pi (pi)}{#if pi > 0}<wbr />{/if}{part}{/each}{/snippet}

{#snippet partsOf(parts: FactPart[])}
	{#each parts as part, pi (pi)}{#if part.href}<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller-supplied in-app route --><a
				href={part.href}
				class={cn(
					'rounded-inner text-primary-text underline decoration-1 underline-offset-2 hover:decoration-2 focus-visible:focus-ring',
					part.id && 'text-id whitespace-nowrap'
				)}>{part.text}</a
			>{:else if part.id}<span class="text-id whitespace-nowrap">{part.text}</span>{:else}{part.text}{/if}{/each}
{/snippet}

<dl
	class={cn('@container w-full', className)}
	style="--facts-lbl: {labelWidth}"
	data-testid={testId}
	data-slot="facts-table"
>
	{#each rows as row (row.label)}
		{@const variant = row.variant ?? 'text'}
		{@const narrow = !stacksEarly(row)}
		{#if isBlock(row)}
			<!-- full-width sub-row: label on top, text left below, hairline divider -->
			<div
				class="grid grid-cols-1 border-t border-(--hairline) py-2.5 first:border-t-0"
				data-slot="kv-block"
			>
				<dt class="text-body text-ink-500">{row.label}</dt>
				<dd class="mt-1 text-body font-medium whitespace-pre-line text-ink-900" data-testid={row.testId}>
					{#if row.parts}{@render partsOf(row.parts)}{:else}{row.value}{/if}
				</dd>
			</div>
		{:else}
			<div
				class={cn(
					'grid min-h-10 items-baseline gap-4 py-2.5',
					row.total
						? 'mt-1 border-t border-ink-900/20'
						: 'border-t border-(--hairline) first:border-t-0',
					ibanStacks(row) && '@max-[26rem]:gap-1 @max-[26rem]:[--kv-cols:minmax(0,1fr)]',
					row.block === 'auto' && '@max-[32rem]:gap-1 @max-[32rem]:[--kv-cols:minmax(0,1fr)]',
					// A narrow table (a 320 phone): the label takes what it needs up to its
					// share, and only this row's value competes with it. The share is a
					// registered copy (see the style below).
					narrow && '[--facts-fit:var(--facts-lbl)] @min-[15rem]:@max-[20rem]:[--kv-cols:fit-content(var(--facts-fit))_minmax(min-content,1fr)]',
					// Too narrow for label and value side by side (a phone at a
					// raised text size; the threshold is in rem, so it moves with
					// the text): every row stacks, the value under its label. Not
					// at a 320 phone's 16rem at 100 % (every row stacked there although label and value fit side by side).
					'@max-[15rem]:gap-1 @max-[15rem]:[--kv-cols:minmax(0,1fr)]'
				)}
				style="grid-template-columns: var(--kv-cols, minmax(6rem, var(--facts-lbl)) minmax(0, 1fr))"
				data-slot="kv"
				data-total={row.total ? '' : undefined}
			>
				<!-- A long label breaks at a syllable, never mid-letter („Rechnungsdatu/m" at 320 and 200 %), with
				     the hyphenation of the language the app declares. -->
				<dt
					class={cn(
						'hyphens-auto',
						narrow && '@min-[15rem]:@max-[20rem]:min-w-24',
						row.total ? 'text-lead font-semibold text-ink-900' : 'text-body text-ink-500',
						hasOperator ? 'flex items-baseline' : row.indent && 'ps-3.5',
						row.indent && 'text-meta'
					)}
				>
					{#if hasOperator}<span class="me-2 inline-block w-3.5 flex-none text-ink-500" aria-hidden="true">{row.operator ?? ''}</span><span class={cn('min-w-0', row.indent && 'ps-3.5')}>{row.label}</span>{:else}{row.label}{/if}
				</dt>
				<dd
					class={cn(
						// one ruler: every value is right-aligned, even plain text
						'min-w-0 text-right text-body font-semibold text-ink-900',
						// Capped to the row less the label's 6rem and the gap, so a long word breaks in it.
						narrow && '@min-[15rem]:@max-[20rem]:max-w-[calc(100cqi-7rem)] @min-[15rem]:@max-[20rem]:[overflow-wrap:break-word]',
						tabular(variant) && 'tabular-nums',
						// A number, a date or an amount never breaks inside itself.
						(variant === 'num' || variant === 'amount' || variant === 'date') && 'whitespace-nowrap',
						'@max-[15rem]:text-left',
						// An IBAN never breaks; in a narrow table it moves under its
						// label, left-aligned, where it has the full width (320px).
						// Stacked and still too narrow, it breaks only between its groups.
						variant === 'iban' && 'whitespace-nowrap @max-[15rem]:whitespace-normal',
						ibanStacks(row) && '@max-[26rem]:text-left',
						row.block === 'auto' && 'text-pretty @max-[32rem]:text-left',
						row.total && 'text-lead',
						row.indent && 'text-meta font-medium text-ink-700',
						variant === 'amount' && row.tone && !row.indent && toneClass[row.tone]
					)}
					data-variant={variant}
					data-testid={row.testId}
				>
					{#if variant === 'iban'}
						<!-- Each group its own unbreakable span, so a stacked IBAN
						     breaks only between groups („DE89 •••• 300 / 0" at 320 and 200 % text). -->
						<!-- In the ID face, the same as every masked IBAN in the
						     portal (two zero shapes on one screen),
						     at the ruler's weight (the ID face's 500 made it the one light value on a 600 ruler). -->
						{#each String(row.value).split(/[\s\u00a0]+/) as group, gi (gi)}{gi > 0 ? ' ' : ''}<span
								class="iban-group text-id whitespace-nowrap">{group}</span
							>{/each}
					{:else if variant === 'email'}
						<!-- An address breaks at its seams, after the „@" and before a
						     „.", never inside a word („…@dev.loca / l" at 200 % text).
						     The domain is a box of its own, so it goes to the next line
						     whole; only one that is wider than the line breaks itself. An
						     address reads from left to right also in a right-to-left page,
						     where the box would else stand before the „@". -->
						{@const { before, domain } = emailRuns(String(row.value))}
						<span dir="ltr" class="[overflow-wrap:anywhere]"
							>{@render runs(before)}{#if domain.length > 0}<wbr /><span class="inline-block max-w-full">{@render runs(domain)}</span
								>{/if}</span
						>
					{:else if row.parts}
						{@render partsOf(row.parts)}
					{:else}
						{row.value}
					{/if}
				</dd>
			</div>
		{/if}
	{/each}
	{@render children?.()}
</dl>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	/* The most a label takes in a narrow table. Registered as a length, because
	   `fit-content()` takes nothing else: a `labelWidth` that is a keyword
	   (`max-content`, `auto`) falls back to the whole row, so the label takes what it
	   needs, and the row keeps its two columns. */
	@property --facts-fit {
		syntax: "<length-percentage>";
		inherits: false;
		initial-value: 100%;
	}

	/* A composition, in `utilities` (packages/svelte/src/lib/styles/layers.ts): the ID face
	   sets 500; an IBAN on the ruler takes the ruler's weight, and the scoped
	   class outweighs the `text-id` utility it must beat. */
	@layer utilities {
		.iban-group {
			font-weight: inherit;
		}
	}
</style>

<!--
	ResultBalance: the result ledger of a bulk action (kit-ext `result-balance.css`).

	What an action REALLY did, line by line, after it ran: a counter grid with
	toned rows, green = done, amber = skipped. Its first user is the
	pseudonymisation flow; the anatomy is action-neutral on purpose,
	because every bulk result answers the same question („what happened to my
	N rows").

	Why the amber row is neither dropped at 0 nor invented when it is missing: a
	skipped item is the ONLY thing the user can still act on after an
	irreversible action. Call sites decide through `rows` whether the row
	exists; when it does, it stays amber and never mixes into the green run.

	Surfaces are opaque tints and 1px tone edges: the success tint as the
	ground, `--sev-success-edge` as the frame and the header rule, the
	success tile for the head icon, and each row's tone tint behind its icon.
-->
<script lang="ts" module>
	import type { Component } from 'svelte';

	/** green = done · amber = skipped (deliberately not done). */
	export type ResultBalanceTone = 'done' | 'skip';

	export interface ResultBalanceRow {
		label: string;
		/** The counter. An integer: the ledger counts rows, never money. */
		value: number;
		icon: Component;
		/** Default `done`. */
		tone?: ResultBalanceTone;
	}

	export interface ResultBalanceProps {
		/** What was done, as the card's heading („3 Auslagen erstattet“). */
		title: string;
		/** Second header line: for a destructive act, the identity it touched. */
		subtitle?: string;
		/** Head icon. Default: the check in a circle. */
		icon?: Component;
		/** The balance, one row per figure; each value is a count of rows, never money. */
		rows: ResultBalanceRow[];
		/** Closing line under the rows (e.g. „Audit-Hash-Kette intakt"). */
		footnote?: string;
		/** An icon component shown before the footnote. */
		footnoteIcon?: Component;
		'data-testid'?: string;
	}

	const ROW_TONE: Record<ResultBalanceTone, string> = {
		done: 'bg-(--positive-tint) text-(--positive-text)',
		skip: 'bg-(--sev-warn-tint) text-(--sev-warn-on-tint)'
	};
	/** Only the amber row colours its text too; the green row stays body text. */
	const ROW_INK: Record<ResultBalanceTone, string> = {
		done: '',
		skip: 'text-severity-warn-text'
	};
</script>

<script lang="ts">
	import CircleCheckIcon from '@lucide/svelte/icons/circle-check';
	import { useAurora } from '../_shared/aurora-context.js';
	import { HYPHENATE } from '../_shared/hyphenate.js';

	let {
		title,
		subtitle,
		icon = CircleCheckIcon,
		rows,
		footnote,
		footnoteIcon,
		'data-testid': testId = 'result-balance'
	}: ResultBalanceProps = $props();

	const HeadIcon = $derived(icon);
	const FootIcon = $derived(footnoteIcon);
	/** One grouping for every count on a screen, the context's. */
	const aurora = useAurora();
	const grouped = $derived(new Intl.NumberFormat(aurora.locale));
</script>

<section
	class="overflow-hidden rounded-surface border border-(--sev-success-edge) bg-(--positive-tint)"
	data-testid={testId}
	aria-label={subtitle ? `${title}, ${subtitle}` : title}
>
	<header class="flex items-center gap-3 border-b border-(--sev-success-edge) p-4">
		<span
			class="grid size-10 flex-none place-items-center rounded-control bg-(--sev-success-tile) text-(--positive-text) [&_svg]:size-5"
			aria-hidden="true"
		>
			<HeadIcon />
		</span>
		<!-- Never cut: after an irreversible act this names whom it touched. -->
		<div class="min-w-0 [overflow-wrap:anywhere]">
			<h2 class="text-lead font-semibold text-ink-900 {HYPHENATE}">{title}</h2>
			{#if subtitle}
				<p class="mt-0.5 text-meta text-pretty text-ink-500" data-testid="{testId}-subtitle">
					{subtitle}
				</p>
			{/if}
		</div>
	</header>

	<!-- A fill step, not a second frame: the counters stand on card ground
	     INSIDE the green frame (a card in a card is forbidden). The rows carry
	     10px of their own, so 6 more leave 16 above the first and below the
	     last line, the footnote included: it is spaced as one more row. -->
	<div class="bg-card px-4 py-1.5">
		<dl>
			<!-- Keyed by place: two rows may carry one label. -->
			{#each rows as row, i (i)}
				{@const tone = row.tone ?? 'done'}
				<div
					class="grid grid-cols-[1.625rem_minmax(0,1fr)_auto] items-center gap-3 border-t border-hairline py-2.5 first:border-t-0"
					data-tone={tone}
				>
					<span
						class="grid size-6.5 place-items-center rounded-inner [&_svg]:size-3.5 {ROW_TONE[tone]}"
						aria-hidden="true"
					>
						<row.icon />
					</span>
					<dt class="min-w-0 [overflow-wrap:anywhere] text-body font-medium text-ink-700 {HYPHENATE} {ROW_INK[tone]}">{row.label}</dt>
					<dd
						class="text-end text-lead font-bold tabular-nums text-ink-900 {ROW_INK[tone]}"
					>
						{grouped.format(row.value)}
					</dd>
				</div>
			{/each}
		</dl>

		{#if footnote}
			<p
				class="flex items-center gap-2 border-t border-hairline py-2.5 text-meta text-ink-500 [&_svg]:size-3.5 [&_svg]:flex-none [&_svg]:text-(--positive-text)"
				data-testid="{testId}-footnote"
			>
				{#if FootIcon}<FootIcon aria-hidden="true" />{/if}
				{footnote}
			</p>
		{/if}
	</div>
</section>

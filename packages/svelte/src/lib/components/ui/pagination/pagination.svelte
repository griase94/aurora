<script lang="ts">
	import type { PaginationMessages } from "./messages.js";
	import { paginationMessages } from "./messages.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	/**
	 * Pagination — prev / range / next for the long list views.
	 *
	 * The two controls are kit `Button`s, not a class chain that looks like one.
	 * They used to be raw HTML buttons carrying a hand-copied `variant="outline"`
	 * chain (the kit forbids exactly that: use the component), and the copy had
	 * dropped the one thing the kit never drops: a focus ring. That made this
	 * the only real component under `ui/` whose keyboard focus was invisible.
	 *
	 * (The element name is spelled out rather than written as a tag, so the
	 * focus-ring grep over `ui/**` stops matching this paragraph and reporting
	 * a file that no longer has one.)
	 *
	 * `size="row"` is the row-control canon — 44px on touch, 40px from md — so
	 * the pager stops standing 4px taller than every other control on its row.
	 */
	import { cn } from "../../../utils.js";
	import { Button } from "../button/index.js";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";

	let {
		page,
		pageSize,
		total,
		onPageChange,
		class: className,
		messages: ownMessages,
	}: {
		/** The page shown, counted from 1. */
		page: number;
		/** Rows per page; the bar hides itself while `total` fits on one page. */
		pageSize: number;
		/** All rows behind the filter, for the "1–7 of 23" range. */
		total: number;
		/** Called with the page number the person chose. */
		onPageChange: (p: number) => void;
		class?: string;
		/** Overrides of this instance's words (the pagination family). */
		messages?: Partial<PaginationMessages>;
	} = $props();
	const t = useMessages(paginationMessages, () => ownMessages);
	const aurora = useAurora();

	const from = $derived((page - 1) * pageSize + 1);
	const to = $derived(Math.min(page * pageSize, total));
	const pages = $derived(Math.ceil(total / pageSize));
	/** The position in the context's locale: "1–25 of 1,482", "1.001–1.482 von 1.482". */
	const runs = $derived.by(() => {
		const nf = new Intl.NumberFormat(aurora.locale);
		const range = from === to ? nf.format(from) : nf.formatRange(from, to);
		return t.range({ range, total: nf.format(total) });
	});
</script>

{#if total > pageSize}
	<!-- Phones: two 44px squares with the range between them; the words
	     (Zurück / Weiter) join from sm, and the sr-only word keeps the button named by it at
	     every width. The range is tabular so „1–7" and „8–14" hold one width. -->
	<nav
		data-slot="pagination"
		aria-label={t.label}
		class={cn("flex items-center justify-between gap-2 sm:justify-start", className)}
	>
		<Button
			variant="outline"
			size="row"
			class="max-sm:w-11 max-sm:px-0 pointer-coarse:h-11"
			disabled={page <= 1}
			onclick={() => onPageChange(page - 1)}
			data-slot="pagination-prev"
		>
			<ChevronLeft class="rtl:-scale-x-100" aria-hidden="true" /><span class="max-sm:sr-only">{t.previous}</span>
		</Button>

		<span
			class="text-body text-ink-500 tabular-nums select-none"
			aria-live="polite"
			data-slot="pagination-range"
		>
			<!-- <bdi>: the range keeps its order in a right-to-left page. -->
			{runs[0]}<bdi class="font-medium text-ink-900">{runs[1]}</bdi>{runs[2]}
		</span>

		<Button
			variant="outline"
			size="row"
			class="max-sm:w-11 max-sm:px-0 pointer-coarse:h-11"
			disabled={page >= pages}
			onclick={() => onPageChange(page + 1)}
			data-slot="pagination-next"
		>
			<span class="max-sm:sr-only">{t.next}</span><ChevronRight class="rtl:-scale-x-100" aria-hidden="true" />
		</Button>
	</nav>
{/if}

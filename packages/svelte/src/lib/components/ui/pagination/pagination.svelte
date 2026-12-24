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
		/**
		 * The page asked for, counted from 1. Past the last page (a filter
		 * left fewer rows) the bar shows the last one's range and Previous
		 * leads to it.
		 */
		page: number;
		/** Rows per page; the bar hides itself on page 1 while `total` fits on one page. */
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

	const pages = $derived(Math.max(1, Math.ceil(total / pageSize)));
	const shown = $derived(Math.min(Math.max(page, 1), pages));
	const from = $derived((shown - 1) * pageSize + 1);
	const to = $derived(Math.min(shown * pageSize, total));
	/** The position in the context's locale: "1–25 of 1,482", "1.001–1.482 von 1.482". */
	const runs = $derived.by(() => {
		const nf = new Intl.NumberFormat(aurora.locale);
		const range = from === to ? nf.format(from) : nf.formatRange(from, to);
		return t.range({ range, total: nf.format(total) });
	});

	let prev = $state<HTMLElement | null>(null);
	let next = $state<HTMLElement | null>(null);
	/** The focused button that was pressed and the page it was pressed on, until the page turns. */
	let pressed: { button: HTMLElement; page: number } | null = null;
	/** The button that was just handed focus: a held Enter must not press it. */
	let handed: HTMLElement | null = null;
	function turn(button: HTMLElement | null, to: number) {
		pressed = button && document.activeElement === button ? { button, page } : null;
		onPageChange(to);
	}
	// A page that turns to an end disables the button that turned it, and
	// focus would fall to the document: it goes to the other button, unless
	// the person has moved on while the page loaded. Any turn ends the claim,
	// so a later change from outside cannot move focus.
	$effect(() => {
		const off = page <= 1 ? prev : page >= pages ? next : null;
		if (!pressed) return;
		if (pressed.button === off) {
			const now = document.activeElement;
			if (!now || now === document.body || now === off) {
				handed = off === prev ? next : prev;
				handed?.focus({ preventScroll: true });
			}
		} else if (page === pressed.page) return;
		pressed = null;
	});
	// Leaving ends the claim. Not the blur of a button being disabled, and not
	// a window losing focus, which leaves the button the active element.
	function left(event: FocusEvent) {
		const button = event.currentTarget as HTMLButtonElement;
		if (button.disabled || document.activeElement === button) return;
		if (pressed?.button === button) pressed = null;
	}
	// Enter repeats its click while held: after the hand-over that would turn
	// the page straight back.
	function keydown(event: KeyboardEvent) {
		if (!event.repeat) handed = null;
		else if (event.key === "Enter" && event.currentTarget === handed) event.preventDefault();
	}
	function keyup(event: KeyboardEvent) {
		if (event.key === "Enter") handed = null;
	}
</script>

{#if total > pageSize || (total > 0 && page > 1)}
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
			bind:ref={prev}
			disabled={page <= 1}
			onclick={() => turn(prev, Math.min(page - 1, pages))}
			onblur={left}
			onkeydown={keydown}
			onkeyup={keyup}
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
			bind:ref={next}
			disabled={page >= pages}
			onclick={() => turn(next, shown + 1)}
			onblur={left}
			onkeydown={keydown}
			onkeyup={keyup}
			data-slot="pagination-next"
		>
			<span class="max-sm:sr-only">{t.next}</span><ChevronRight class="rtl:-scale-x-100" aria-hidden="true" />
		</Button>
	</nav>
{/if}

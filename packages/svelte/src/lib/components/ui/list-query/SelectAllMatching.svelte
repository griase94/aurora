<script lang="ts" module>
	import { nounForms, type ListMessages, type ListNoun } from './messages.js';
	export interface SelectAllMatchingProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/** Rows selected now. */
		selected: number;
		/** Rows on screen (the loaded depth). */
		shown: number;
		/** Rows matching the query, across every depth. */
		total: number;
		/** The whole filtered set is selected, not only what is loaded. */
		allMatching: boolean;
		onSelectAll: () => void;
		onClear: () => void;
		noun: ListNoun;
		/**
		 * What the query narrows to, in words („Beitrag 2026: Offen · Suche:
		 * „müller““). A bulk action on „Alle 375 Treffer“ names its scope, so
		 * nobody marks 375 Beiträge paid without seeing which. ListHead fills
		 * it from the query when the page leaves it out.
		 */
		scope?: string;
		/**
		 * `band` (default): its own line under the bar. `inline`: inside a
		 * SelectionBar (its `scope` slot), where the bar's head already says
		 * „8 ausgewählt“: only the action shows („Alle 375 Treffer auswählen“,
		 * „Auswahl aufheben“), the sentence goes to the status region (one band less, the number not echoed). `status`: no
		 * control at all, only the announcement, where the bar's own box
		 * owns „all“ (ListHead on a query list: „Alle 375 Treffer“).
		 */
		form?: 'band' | 'inline' | 'status';
	}
</script>

<script lang="ts">
	/**
	 * SelectAllMatching: the step from „every visible row“ to „every row this
	 * query matches“ in a selection mode.
	 *
	 * It appears only once the visible rows are all selected and the query
	 * matches more than are loaded, so it never offers what a checkbox
	 * already gave. The scope is the FILTERED set („Alle 37 Treffer“), never
	 * the collection: the filters stay applied while selecting, and the line
	 * names them. The line is a polite status, so the change of scope is
	 * announced.
	 *
	 * One button does both steps (its words and its action switch), so focus
	 * stays on it; if the offer goes away under the focus (the rows were
	 * cleared), focus moves to the line's own box, which then says what
	 * happened („Auswahl aufgehoben.“): a visible, named stop instead of the
	 * page's top or an empty box (WCAG 2.4.3, 2.4.7). The
	 * sentence goes with the focus.
	 */
	import { formatCount } from './labels.js';
	import { useListFormat } from './use-list-format.js';

	let {
		selected,
		shown,
		total,
		allMatching,
		onSelectAll,
		onClear,
		noun,
		scope,
		form = 'band',
		messages: ownMessages,
	}: SelectAllMatchingProps = $props();
	const lf = useListFormat(() => ownMessages);
	const t = lf.messages;
	const count = (n: number) => formatCount(n, lf.locale);

	const offer = $derived(
		form === 'status' ? allMatching : total > shown && (allMatching || (shown > 0 && selected >= shown))
	);
	const sentence = $derived.by(() => {
		// The count stands in the bar's head („375 ausgewählt“); the sentence
		// names the scope instead of repeating the number.
		if (allMatching) return t.allHitsSelected(scope);
		return t.visibleSelected({ n: shown, count: count(shown), noun: nounForms(noun) });
	});

	let box = $state<HTMLElement | null>(null);
	let hadFocus = false;
	/** The offer went away under the focus: the box says why while it holds it. */
	let rescued = $state(false);
	const rescueText = $derived(
		selected === 0
			? t.selectionCleared
			: t.selectedOf({ n: selected, count: count(selected), noun: nounForms(noun) })
	);
	// Read the focus BEFORE the DOM changes: Chromium fires `blur`
	// synchronously while it removes the focused button, so a flag kept by
	// focus/blur handlers is already false when an effect looks.
	$effect.pre(() => {
		if (!offer) {
			const at = document.activeElement;
			if (box && at && at !== box && box.contains(at)) hadFocus = true;
		}
	});
	$effect(() => {
		if (!offer && hadFocus) {
			hadFocus = false;
			rescued = true;
			box?.focus();
		}
		if (offer) rescued = false;
	});
	const actionLabel = $derived(allMatching ? t.clearSelection : t.selectAllHits({ n: total, count: count(total) }));
</script>

<!-- Empty, the box leaves the flow (no gap in a bar or a stack) but stays
     focusable, so a vanished offer can still hand focus to it. The status
     form is never in the flow: it holds only the sr-only sentence, and as a
     flex item it grew the phone foot by a gap on „all“. -->
<div
	bind:this={box}
	role="status"
	aria-live="polite"
	aria-atomic="true"
	tabindex="-1"
	class={['min-w-0 rounded-control focus-visible:focus-ring empty:absolute empty:size-0', form === 'status' && 'absolute size-0']}
	data-slot="select-all-matching"
	data-form={form}
	onfocusout={() => (rescued = false)}
>{#if offer}{#if form === 'status'}<span class="sr-only">{sentence}</span>{:else if form === 'inline'}<p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 text-body text-ink-700 md:ps-2">
			<!-- The bar's head says how many („375 ausgewählt“, the box „Alle
			     offenen“ ticked) and the chips the scope: inline, only the action
			     shows; the sentence is for the status region. -->
			<span class="sr-only">{sentence}</span>
			{@render action()}
		</p>{:else}<p class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1 rounded-control bg-secondary px-3 py-2 text-meta text-ink-700">
			<span class="tabular-nums">{sentence}</span>
			{@render action()}
		</p>{/if}{:else if rescued}<p class="px-2 py-1 text-body text-ink-700 tabular-nums" data-testid="list-query-select-rescued">{rescueText}</p>{/if}</div>

{#snippet action()}
	<button
		type="button"
		class="hit-area rounded-control font-semibold text-ink-900 underline decoration-ink-300 underline-offset-4 hover:decoration-ink-900 focus-visible:focus-ring"
		data-testid={allMatching ? 'list-query-select-clear' : 'list-query-select-all-matching'}
		onclick={allMatching ? onClear : onSelectAll}
	>
		{actionLabel}
	</button>
{/snippet}

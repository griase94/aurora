<script lang="ts" module>
	import type { ListMessages } from '../list-query/messages.js';
	import type { FormBy } from '../_shared/form-by.js';
	import type { Snippet } from 'svelte';

	export interface ListStateLineProps {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		/**
		 * „N von M", when the page can say both. It is OPTIONAL on purpose: the
		 * line exists because something is FILTERED, not because a count is
		 * available, and coupling the two made the chips vanish on a page that
		 * knew its filters but not its total.
		 */
		resultCount?: number;
		totalCount?: number;
		/** The removable chips (wide only). One `MultiselectChip` per dimension. */
		chips?: Snippet;
		/**
		 * A compact reading of the same filters for the phone („Helfer:innen",
		 * „„hub""). In the phone form there are no chips: a row of removable lozenges
		 * needs a second scroll axis on a 343px band, and the question you have
		 * there is „what is filtered", which one sentence answers.
		 */
		summaryText?: string;
		/** An extra fact the page owns — Rechnungen adds the filtered sum. */
		sumLabel?: string;
		/** Clears filters, lens AND `?q=` — one meaning: „show me everything". */
		onReset: () => void;
		/**
		 * Opens the filter surface from the phone's state band. Omitted where
		 * the page has no filter sections at all — the band is then plain text,
		 * because a button that opens nothing is worse than no button.
		 */
		onEdit?: () => void;
		/**
		 * What decides between the phone form and the wide one while the line stands
		 * alone. Unset it is `"window"`: the phone form in a window under 48rem, and in
		 * a line under 34rem. `"width"` asks the line's own 34rem alone. In a list head it
		 * follows that.
		 */
		formBy?: FormBy;
	}
</script>

<script lang="ts">
	/**
	 * ListStateLine — row 2 of the list head, and the card head on a phone
	 * („Zeile 2").
	 *
	 * DEPRECATED ALIAS. A list on `list-query` passes `ListHead`'s
	 * `query` prop, and the ResultLine in its query row takes over this
	 * line's count, sum and reset (one always-mounted status, CLS 0). This
	 * component stays, unchanged, for the lists that have not moved yet,
	 * until the next major version.
	 *
	 * It exists so that row 1 measures the same filtered and unfiltered.
	 * Everything whose WIDTH depends on the filter state lives here: the result
	 * meta, the chips, the reset. Row 1 is `flex-nowrap` and has a budget; a
	 * chip that grows with a category name has no business in it.
	 *
	 * Two shapes, one element tree, because it is one statement:
	 *
	 *   wide   [3 von 7] [Mitgliedsart: Helfer:innen ✕] ······ Zurücksetzen
	 *   phone  [3 von 7 · Helfer:innen ................] [Zurücksetzen]   44px
	 *
	 * The RESET is a single node across both, not one per breakpoint: it is the
	 * same button doing the same thing, and a second copy would put
	 * `toolbar-state-reset` in the DOM twice — the strict-locator trap 18f
	 * warns about. Only the parts whose SHAPE differs (a tappable band with the
	 * whole reading inside it, versus a meta plus removable chips) exist twice,
	 * and each of those carries its own name.
	 *
	 * In the phone form the band is the LIST CARD's head rather than a floating line: it
	 * wears the card's surface and radius, and the list under it drops its own
	 * top corners (`data-has-state`). A separate band with its own gap would
	 * spend 12px saying the same thing twice.
	 *
	 * The reading is `aria-live="polite"`: filtering is a keystroke, and „3 von
	 * 7" is the only feedback a screen reader gets that the keystroke did
	 * anything.
	 */
	import { MultiselectChip } from '../multiselect-chip/index.js';
	import { useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from '../list-query/messages.js';
	import { useFormBy } from '../_shared/form-by.js';
	import '../_shared/list-forms.css'; // the container of the line that stands alone

	let {
		resultCount,
		totalCount,
		chips,
		summaryText,
		sumLabel,
		onReset,
		onEdit,
		formBy: ownFormBy,
		messages: ownMessages,
	}: ListStateLineProps = $props();
	const formBy = useFormBy(() => ownFormBy);
	const t = useMessages(listMessages, () => ownMessages);

	// An empty collection has no count to report: „0 von 0" reads as a filter
	// that hid everything, when there was nothing to hide. The empty
	// state below the head says what is going on.
	const countLabel = $derived(
		resultCount != null && totalCount != null && totalCount > 0
			? t.ofTotal({ part: String(resultCount), total: String(totalCount) })
			: ''
	);
	/** The whole reading for the phone band, and its `title` when it truncates. */
	const mobileText = $derived([countLabel, summaryText, sumLabel].filter(Boolean).join(' · '));
</script>

<!-- Phone or not is the head's answer inside one, also beside a rail; alone the line asks for itself (`formBy`). -->
<div class="w-full min-w-0" data-slot="list-state-frame" data-form-by={formBy()}>
<div
	data-testid="toolbar-state"
	data-slot="list-state"
	class="flex w-full flex-wrap items-center gap-x-2 list-phone:min-h-11 list-phone:rounded-t-2xl list-phone:bg-secondary list-phone:ps-2 list-phone:pe-1 list-wide:min-h-7 list-wide:gap-y-2"
>
	<!-- phone: the whole reading, tappable when there is a filter surface. Under 7rem it says nothing: the reset goes under it. -->
	{#if onEdit}
		<button
			type="button"
			data-testid="toolbar-state-edit"
			onclick={onEdit}
			title={mobileText}
			class="list-wide:hidden flex h-11 min-w-0 flex-[1_1_7rem] items-center rounded-control px-1 text-start text-sm text-ink-700 focus-visible:focus-ring"
		>
			<span class="truncate" aria-live="polite" aria-atomic="true">{mobileText}</span>
			<span class="sr-only">{t.editFiltersSuffix}</span>
		</button>
	{:else}
		<span
			class="list-wide:hidden min-w-0 flex-[1_1_7rem] truncate px-1 text-sm text-ink-700"
			title={mobileText}
			aria-live="polite"
			aria-atomic="true">{mobileText}</span
		>
	{/if}

	<!-- wide: meta + removable chips. -->
	{#if countLabel}
		<span
			data-testid="toolbar-result-meta"
			aria-live="polite"
			aria-atomic="true"
			class="list-phone:hidden whitespace-nowrap text-sm tabular-nums text-ink-500"
		>
			{countLabel}{#if sumLabel}<span class="mx-1.5 text-ink-300" aria-hidden="true">·</span>{sumLabel}{/if}
		</span>
	{/if}
	{#if chips}
		<div class="list-phone:hidden flex flex-wrap items-center gap-2">{@render chips()}</div>
	{/if}
	{#if summaryText && !chips}
		<!-- A page whose filter has no removable dimensions (Rechnungen: the lens
		     IS the filter) still owes the desktop reader the same sentence. -->
		<MultiselectChip
			label={t.filter}
			value={summaryText}
			onRemove={onReset}
			class="list-phone:hidden"
		/>
	{/if}

	<!-- Shared across both shapes — ONE reset in the DOM. In the wide form it is 32px
	     tall (a 24px target at least, WCAG 2.5.8; it was 20) and pulls its
	     padding back with a negative end margin, so the WORD ends on the
	     card's text edge rather than 4–8px inside it. -->
	<button
		type="button"
		data-testid="toolbar-state-reset"
		class="hit-area ms-auto flex h-11 shrink-0 items-center rounded-control px-2 text-sm font-medium text-primary-text focus-visible:focus-ring list-wide:-me-2 list-wide:h-8 list-wide:px-2 list-wide:hover:underline"
		onclick={onReset}>{t.reset}</button
	>
</div>
</div>

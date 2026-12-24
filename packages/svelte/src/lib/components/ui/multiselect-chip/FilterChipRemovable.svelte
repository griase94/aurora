<script lang="ts">
	import type { PickerMessages } from "../combobox/messages.js";
	import { pickerMessages } from "../combobox/messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	/**
	 * One removable filter chip, „Label · Wert ×": the part FilterChips
	 * `mode="removable"` draws its active-filter row with (FilterChips absorbs MultiselectChip). The remove button is a 24px round
	 * target (WCAG 2.5.8's floor on a fine pointer) that `hit-area` grows to
	 * 44px under a coarse one; Backspace or Delete on it removes too.
	 */
	import { cn } from "../../../utils.js";
	import X from "@lucide/svelte/icons/x";

	let {
		label,
		value,
		onRemove,
		class: className,
		"data-testid": testId,
		removeRef = $bindable(),
		messages: ownMessages,
	}: {
		label: string;
		/**
		 * The value half. Absent for a statement that is its own value (a
		 * flag: „Beleg fehlt“, not „Beleg fehlt ja“): the label then reads
		 * in the value's weight.
		 */
		value?: string;
		onRemove: () => void;
		class?: string;
		/** For the one chip a page needs to name — the search term's, so far. */
		"data-testid"?: string;
		/** The remove button, for a row that moves focus after a removal. */
		removeRef?: HTMLButtonElement | null | undefined;
		/** Overrides of this instance's words (the picker family). */
		messages?: Partial<PickerMessages>;
	} = $props();
	const t = useMessages(pickerMessages, () => ownMessages);

	function onKeyDown(e: KeyboardEvent) {
		// The row moves focus to the next chip: a held key would clear them all.
		// A held Enter clicks the button again and again.
		if (e.key === "Enter") return e.repeat ? e.preventDefault() : untilKeyup("Enter");
		if (e.key === "Backspace" || e.key === "Delete") {
			e.preventDefault();
			if (!e.repeat) onRemove();
		}
	}

	/**
	 * With the last chip gone, focus stands on whatever comes next (the filter
	 * button): the key that is still down must not press that.
	 */
	function untilKeyup(key: string) {
		const swallow = (e: KeyboardEvent) => {
			if (e.key === key && e.repeat) e.preventDefault();
		};
		const done = () => {
			removeEventListener("keydown", swallow, true);
			removeEventListener("keyup", done, true);
			removeEventListener("blur", done);
		};
		addEventListener("keydown", swallow, true);
		addEventListener("keyup", done, true);
		addEventListener("blur", done);
	}
</script>

<!--
  Filter chip: shows "label · value" with a removable × button.
  – The × button carries an accessible aria-label for screen readers.
  – The 44px tap target comes from an ::after overlay, NOT from the button box:
    a min-h-11/min-w-11 button inside a py-0.5 pill inflated every chip to 44px
    tall with a 44px blank tail, which is what made an active chip row look
    broken beside the toolbar.
  – Backspace / Delete when focused also fires onRemove (A3-01).
-->
<span
	data-slot="filter-chip"
	data-testid={testId}
	class={cn(
		// 30px: the 24px button inside a 2px inset and the 1px edge, the same
		// height as a md filter pill beside it (round 1 rendered 34 with py-1).
		// `max-w-full`: a long value truncates inside the row instead of
		// wrapping the chip to two lines and squashing the remove button.
		"inline-flex h-[30px] max-w-full min-w-0 items-center gap-1.5 rounded-full border border-hairline bg-secondary py-0.5 ps-3 pe-0.5 text-body",
		className
	)}
	title={value ? `${label}: ${value}` : label}
>
	{#if value}
		<span class="min-w-0 truncate text-ink-500">{label}</span>
		<!-- The value gives way first, down to a few letters: a short label beside
		     a long value stays whole, and a short value is never cut. -->
		<span
			class={["truncate font-medium text-ink-900 tabular-nums", value.length > 6 ? "min-w-[6ch] shrink-[9999]" : "shrink-0"]}
			>{value}</span
		>
	{:else}
		<span class="min-w-0 truncate font-medium text-ink-900">{label}</span>
	{/if}
	<!-- A 14px glyph in a 24px round button: 24px is the target on a fine
	     pointer (WCAG 2.5.8's floor, which the old 20px box missed), and
	     `hit-area` grows it to 44px under a coarse one without the chip
	     growing. -->
	<button
		bind:this={removeRef}
		type="button"
		data-slot="filter-chip-remove"
		aria-label={t.remove({ label, value })}
		class="hit-area grid size-6 shrink-0 place-items-center rounded-full text-ink-500 transition-colors duration-(--dur-fast) hover:bg-card hover:text-ink-900 focus-visible:focus-ring"
		onclick={onRemove}
		onkeydown={onKeyDown}
	>
		<X class="size-3.5" aria-hidden="true" strokeWidth={2.25} />
	</button>
</span>

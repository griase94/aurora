<script lang="ts" module>
	export interface FilterChipToggleProps {
		/** The chip's text. */
		label: string;
		/** Current on/off state, rendered as aria-pressed. */
		pressed: boolean;
		/** Called when the chip is pressed; the caller flips `pressed`. */
		onToggle: () => void;
		/**
		 * Off, but still reachable: `aria-disabled` rather than `disabled`, so
		 * the chip keeps its place in the tab order and a screen reader can
		 * announce it; the click handler is what refuses.
		 */
		disabled?: boolean;
		/** Optional counter after the label (tabular figures). */
		count?: number;
		class?: string;
		[key: `data-${string}`]: string | undefined;
	}
</script>

<script lang="ts">
	/**
	 * One independent on/off filter chip (aria-pressed), the part FilterChips
	 * `mode="multiple"` draws its rows and grids with (FilterChips absorbs TogglePill). It wears the shared pill look (`ui/pill-class.ts`):
	 * a 34px capsule under a finger, 30px under a mouse, inside a 44/40 hit area.
	 *
	 * The capsule fills its hull (`w-full justify-center`), so the same chip
	 * sits centred in a grid cell (the month picker) and hugs its label in a
	 * wrapping row.
	 *
	 * Disabled AND pressed is a state of its own (it looked exactly like disabled and unpressed, only aria-pressed differed): the brand
	 * tint, Highlight in forced colours. Every locked chip wears the Lock
	 * glyph SegmentedControl's locked segment wears, so „locked" never rests
	 * on a grey fill or a ring that reads as focus. A screen
	 * reader hears it once, from `aria-disabled` in its own language; the
	 * hidden „, gesperrt" said it a second time, in German, from core.
	 */
	import LockIcon from '@lucide/svelte/icons/lock';
	import {
		PILL_CAP,
		PILL_COUNT,
		PILL_DISABLED,
		PILL_DISABLED_ON,
		PILL_HULL,
		PILL_OFF,
		PILL_OFF_ZERO,
		PILL_ON,
		pillCountClass
	} from '../pill-class.js';
	import { useAurora } from '../_shared/aurora-context.js';
	import { cutTitle } from '../_shared/cut-title.js';

	let {
		label,
		pressed,
		onToggle,
		disabled = false,
		count,
		class: className,
		...rest
	}: FilterChipToggleProps = $props();
	const aurora = useAurora();

	const tone = $derived(
		disabled
			? pressed
				? PILL_DISABLED_ON
				: PILL_DISABLED
			: pressed
				? PILL_ON
				: count === 0
					? PILL_OFF_ZERO
					: PILL_OFF
	);
</script>

<button
	type="button"
	aria-pressed={pressed}
	aria-disabled={disabled ? 'true' : undefined}
	onclick={() => {
		if (disabled) return;
		onToggle();
	}}
	data-slot="filter-chip-toggle"
	class={[PILL_HULL, 'max-w-full min-w-11 justify-center', className]}
	{...rest}
>
	<span
		class={[PILL_CAP, tone, 'w-full min-w-0 justify-center', disabled && 'gap-1.5', count === undefined ? 'pe-[13px]' : 'pe-1.5']}
		>{#if disabled}<LockIcon class="size-3.5 flex-none" aria-hidden="true" />{/if}<span class="min-w-0 truncate" {@attach cutTitle(label)}>{label}</span>{#if count !== undefined}<span
				data-slot="chip-count"
				class={[PILL_COUNT, 'flex-none', pillCountClass(pressed && !disabled, count === 0)]}>{count.toLocaleString(aurora.locale)}</span
			>{/if}</span
	>
</button>

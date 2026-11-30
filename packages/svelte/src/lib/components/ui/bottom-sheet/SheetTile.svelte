<script lang="ts" module>
	import type { Component } from 'svelte';

	export interface SheetTileProps {
		href: string;
		label: string;
		icon: Component;
		/**
		 * Tint classes for the icon chip — the ⊕ sheet colours its chips by
		 * booking type, the Mehr sheet uses the soft brand gradient.
		 */
		chip?: string;
		/** Overrides the label for screen readers (e.g. „… — Jahresabschluss offen"). */
		ariaLabel?: string;
		'data-testid'?: string;
	}
</script>

<script lang="ts">
	/**
	 * SheetTile — one tap target in a bottom sheet's grid.
	 *
	 * The two sheets had drifted into two densities for the same object: 88px
	 * tall with a hairline border and a 14px label in the ⊕ sheet, 76px
	 * borderless with a 12px label in Mehr — so the grid changed size depending
	 * on which tab opened it. This is the Mehr density, borderless: the sheet is
	 * already a surface, and a framed tile inside a framed surface is the
	 * card-in-card the guidelines rule out. The icon chip stays the tile's
	 * colour, which is the part that was actually carrying meaning.
	 *
	 * Stroke 2 follows the icon ladder (1.5 / 2 / 2.5) — the ⊕ sheet's 2.25 was
	 * off it.
	 */
	import { useNavigateFromSheet } from './BottomSheet.svelte';

	let {
		href,
		label,
		icon: Icon,
		chip = 'bg-gradient-brand-soft text-primary-text',
		ariaLabel,
		'data-testid': testId
	}: SheetTileProps = $props();

	const navigateFromSheet = useNavigateFromSheet();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- static in-app routes -->
<a
	{href}
	onclick={(e) => {
		e.preventDefault();
		navigateFromSheet(href);
	}}
	aria-label={ariaLabel}
	class="flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-surface px-1 py-2 text-center transition-colors duration-(--dur-fast) ease-out hover:bg-secondary focus-visible:focus-ring"
	data-slot="sheet-tile"
	data-testid={testId}
>
	<span class="flex size-11 items-center justify-center rounded-xl {chip}" aria-hidden="true">
		<Icon size={20} strokeWidth={2} />
	</span>
	<span class="text-xs font-medium text-ink-700" aria-hidden={ariaLabel ? 'true' : undefined}>
		{label}
	</span>
</a>
<!-- eslint-enable svelte/no-navigation-without-resolve -->

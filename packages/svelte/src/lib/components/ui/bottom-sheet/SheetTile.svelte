<script lang="ts" module>
	import type { Component } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLAttributes } from 'svelte/elements';
	import type { WithElementRef } from '../../../utils.js';

	export type SheetTileProps = WithElementRef<
		Omit<HTMLAnchorAttributes, 'href' | 'children'>,
		HTMLAnchorElement
	> & {
		/** The in-app route; the press replaces the sheet's history entry with it. */
		href: string;
		/** The tile's visible label (12px, at most two balanced lines). */
		label: string;
		/** The icon in the chip, drawn at 20px with stroke 2. */
		icon: Component;
		/** Props for the icon chip; its `class` carries the tint (default the soft brand gradient). */
		chipProps?: HTMLAttributes<HTMLSpanElement>;
		/**
		 * Deprecated alias, still mapped: the chip's tint classes; use `chipProps={{ class }}`.
		 * @deprecated since 0.19, remove in 0.20
		 */
		chip?: string;
		/**
		 * Deprecated alias, still mapped: use `aria-label`.
		 * @deprecated since 0.19, remove in 0.20
		 */
		ariaLabel?: string;
	};
</script>

<!--
@component
One tap target in a bottom sheet's grid: an icon chip over a short label,
borderless (the sheet is already a surface). It navigates out of the sheet,
replacing the sheet's history entry.
-->
<script lang="ts">
	import { DEV } from 'esm-env';
	import { cn } from '../../../utils.js';
	import { warnOnce } from '../dialog/context.js';
	import { useNavigateFromSheet } from './BottomSheet.svelte';

	let {
		ref = $bindable(null),
		class: className,
		href,
		label,
		icon: Icon,
		chipProps,
		chip,
		ariaLabel,
		onclick,
		...restProps
	}: SheetTileProps = $props();

	if (DEV) {
		$effect(() => {
			if (chip !== undefined)
				warnOnce('Aurora: SheetTile `chip` is deprecated (remove in 0.20): use `chipProps={{ class }}`.');
			if (ariaLabel !== undefined)
				warnOnce('Aurora: SheetTile `ariaLabel` is deprecated (remove in 0.20): use `aria-label`.');
		});
	}

	const name = $derived(restProps['aria-label'] ?? ariaLabel);
	const navigateFromSheet = useNavigateFromSheet();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- static in-app routes -->
<a
	bind:this={ref}
	{href}
	data-slot="sheet-tile"
	class={cn(
		'flex min-h-[76px] flex-col items-center justify-center gap-1.5 rounded-surface px-1 py-2 text-center',
		'transition-[background-color,scale] duration-(--dur-fast) ease-out hover:bg-secondary active:scale-[.96] focus-visible:focus-ring',
		className
	)}
	{...restProps}
	aria-label={name}
	onclick={(e) => {
		onclick?.(e);
		if (e.defaultPrevented) return;
		e.preventDefault();
		navigateFromSheet(href);
	}}
>
	<span
		aria-hidden="true"
		{...chipProps}
		class={cn(
			'flex size-11 items-center justify-center rounded-xl bg-gradient-brand-soft text-primary-text',
			chip,
			chipProps?.class
		)}
	>
		<Icon size={20} strokeWidth={2} />
	</span>
	<span class="text-xs font-medium text-ink-700 text-balance" aria-hidden={name ? 'true' : undefined}>
		{label}
	</span>
</a>
<!-- eslint-enable svelte/no-navigation-without-resolve -->

<script lang="ts" module>
	import type { ListMessages } from '../list-query/messages.js';
	import { DEV } from 'esm-env';
	export interface SortOption {
		value: string;
		label: string;
		/**
		 * What the order does, per direction („Neueste zuerst“, „Name A–Z“).
		 * The box shows it, so the sort never reads as a facet of the same
		 * name („Eingereicht“ beside „↓ Eingereicht“).
		 */
		effect?: { asc?: string; desc?: string };
	}

	interface SortButtonBase {
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
		options: readonly SortOption[];
		value: string;
		/** Called with the picked option's value (the kit's bind-friendly name). */
		onValueChange?: (value: string) => void;
		/** @deprecated Use `onValueChange`. */
		onChange?: (value: string) => void;
		/** Established testid of the control this replaces (Projekte: `project-sort`). */
		testId: string;
		/** `'row'` = the desktop dropdown in row 1; `'bar'` = the phone's sheet. */
		placement: 'row' | 'bar';
		/**
		 * Row placement only. `'glyph'` (default) is the 40px icon tile;
		 * `'box'` SHOWS the sort („Eingereicht ↓“) in a box like the actions
		 * beside it: a sort narrows nothing, and a pill in a query row is a
		 * filter. `'pill'` shows it in a filter's pill; prefer `'box'`. The
		 * phone's bar keeps the glyph.
		 */
		look?: 'glyph' | 'box' | 'pill';
		/** The current direction, for the arrow and the name. */
		dir?: 'asc' | 'desc';
	}

	/**
	 * The glyph has no visible text, so a name is REQUIRED: the native
	 * `aria-label` („Projekte sortieren": names the control AND the surface it
	 * opens), or the deprecated `ariaLabel` alias until the next major version. One of the two
	 * must be set; the type refuses neither.
	 */
	export type SortButtonProps = SortButtonBase &
		(
			| { 'aria-label': string; /** @deprecated Use the native `aria-label`. */ ariaLabel?: string }
			| { 'aria-label'?: undefined; /** @deprecated Use the native `aria-label`. */ ariaLabel: string }
		);
</script>

<script lang="ts">
	/**
	 * SortButton — sorting as a 40px glyph with a menu behind it, not as a
	 * 208px native select in the row.
	 *
	 * The select was the widest control in the Projekte toolbar and the only
	 * one whose width was set by its LONGEST option („Zuletzt geändert") rather
	 * than by what it does. Row 1 is `flex-nowrap` with a budget; 208px for a
	 * control used once a session is the wrong quarter of it. The glyph costs
	 * 40 and the option labels move into the surface, where they can be as long
	 * as they read best.
	 *
	 * Keyboard comes from `DropdownMenu.RadioGroup` rather than from hand-rolled
	 * radio roles — checked state, arrow keys, type-ahead and focus return are
	 * the primitive's job, and six hand-copied radio groups in this repo's
	 * history are why `radiogroup-canon.test.ts` exists. Both that guard and
	 * `field-primitives-guard` read whole FILES, comments included, so the two
	 * literals they hunt for are deliberately not written out above: weakening
	 * a guard to make room for prose about it is the wrong trade.
	 *
	 * In the phone's form the same options open as a `BottomSheet`: a dropdown anchored to
	 * a 44px glyph in the top-right corner of a phone opens over the list it
	 * is about, and the thumb that has to reach it is at the bottom.
	 */
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from '../list-query/messages.js';
	import { buttonVariants, Button } from '../button/index.js';
	import { BottomSheet } from '../bottom-sheet/index.js';
	import { closeRouterFlag } from '../bottom-sheet/legacy.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Check from '@lucide/svelte/icons/check';
	import ArrowUpDown from '@lucide/svelte/icons/arrow-up-down';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import { PILL_CAP, PILL_HULL, PILL_OFF } from '../pill-class.js';
	import { TOOLBAR_BUTTON } from './toolbar-class.js';

	let {
		options,
		value,
		onValueChange,
		onChange: onChangeAlias,
		'aria-label': nativeLabel,
		ariaLabel: labelAlias,
		testId,
		placement,
		look = 'glyph',
		dir,
		messages: ownMessages,
	}: SortButtonProps = $props();
	const t = useMessages(listMessages, () => ownMessages);

	const { router } = useAurora();


	// The new names win; the old ones stay as aliases until the next major version.
	const ariaLabel = $derived(nativeLabel ?? labelAlias ?? '');
	const currentOption = $derived(options.find((o) => o.value === value));
	const current = $derived(currentOption?.label ?? '');
	/** The words shown: the effect when the option names one. */
	const effectLabel = $derived(dir ? currentOption?.effect?.[dir] : undefined);
	const dirWord = $derived(dir === 'desc' ? t.descending : dir === 'asc' ? t.ascending : '');
	/** „Auslagen sortieren: Eingereicht, absteigend“: the name carries the value. */
	const pillName = $derived(
		effectLabel
			? `${ariaLabel}: ${effectLabel}`
			: current
				? `${ariaLabel}: ${current}${dirWord ? `, ${dirWord}` : ''}`
				: ariaLabel
	);
	$effect(() => {
		if (DEV && !ariaLabel.trim())
			console.warn('SortButton: pass `aria-label`; the glyph has no other accessible name.');
	});
	function onChange(next: string): void {
		(onValueChange ?? onChangeAlias)?.(next);
	}

	const sheetOpen = $derived(router.state.listHeadSort === true);

	function pickFromSheet(next: string): void {
		closeRouterFlag(router, 'listHeadSort');
		setTimeout(() => onChange(next), 0);
	}
</script>

{#if placement === 'row'}
	<!-- The wide form: dropdown at the glyph. In a list's head the head's width decides, elsewhere the window. -->
	<div class="max-md:hidden @max-[34rem]/list:hidden @min-[34rem]/list:block">
	<DropdownMenu.Root>
		{#if look !== 'glyph'}
			<DropdownMenu.Trigger
				class={look === 'box' ? TOOLBAR_BUTTON : PILL_HULL}
				data-testid={testId}
				aria-label={pillName}
				data-look={look}
			>
				<span class={look === 'box' ? 'contents' : [PILL_CAP, PILL_OFF, 'gap-1.5 pe-3']}>
					<!-- One glyph rule: words that say the order („Neueste zuerst“,
					     „Name A–Z“) wear the plain sort glyph; an arrow shows the
					     direction only where no words do. Arrows beside effect words
					     read as two directions that disagree (↓ Neueste, ↑ A–Z). -->
					{#if effectLabel}
						<ArrowUpDown class="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
					{:else if dir === 'desc'}
						<ArrowDown class="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
					{:else if dir === 'asc'}
						<ArrowUp class="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
					{:else}
						<ArrowUpDown class="size-3.5 shrink-0" aria-hidden="true" strokeWidth={2} />
					{/if}
					{#if effectLabel}
						<span class="max-w-[22ch] truncate">{effectLabel}</span>
					{:else if current}
						<!-- Without an effect the label is prefixed, so it never reads as
						     the facet trigger of the same name. -->
						<span class="max-w-[24ch] truncate"><span class="font-normal text-ink-500">{t.sortedPrefix}</span> {current}</span>
					{:else}
						<span>{t.sort}</span>
					{/if}
				</span>
			</DropdownMenu.Trigger>
		{:else}
			<DropdownMenu.Trigger
				class={buttonVariants({
					variant: 'ghost',
					size: 'icon-toolbar',
					class:
						'border-button-edge bg-(--au-button-secondary-ground) hover:bg-(--au-button-secondary-ground-hover) aria-expanded:bg-(--au-button-secondary-ground-hover)'
				})}
				data-testid={testId}
				aria-label={ariaLabel}
			>
				<ArrowUpDown class="size-5" aria-hidden="true" />
			</DropdownMenu.Trigger>
		{/if}
		<DropdownMenu.Content align="end" class="w-56" data-testid="sort-menu">
			<DropdownMenu.Label>{ariaLabel}</DropdownMenu.Label>
			<DropdownMenu.RadioGroup {value} onValueChange={onChange}>
				{#each options as option (option.value)}
					<DropdownMenu.RadioItem
						value={option.value}
						data-testid="sort-option-{option.value}"
					>
						{option.label}
					</DropdownMenu.RadioItem>
				{/each}
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
{/if}

{#if placement === 'bar'}
	<!-- The phone's form: the same options as a sheet. -->
	<div class="md:hidden @max-[34rem]/list:block @min-[34rem]/list:hidden">
	<Button
		variant="ghost"
		size="icon-toolbar"
		data-testid="list-head-sort"
		aria-label={pillName}
		onclick={() => router.pushState('', { ...router.state, listHeadSort: true })}
	>
		<ArrowUpDown class="size-5" aria-hidden="true" />
		</Button>
	</div>

	{#if sheetOpen}
	<BottomSheet
		open={sheetOpen}
		onOpenChange={(next) => {
			if (!next && sheetOpen) closeRouterFlag(router, 'listHeadSort');
		}}
		closeOnBack={false}
		title={ariaLabel}
		data-testid="sort-sheet"
	>
		<ul class="flex flex-col px-2 pb-2 pt-1" role="group" aria-label={ariaLabel}>
			{#each options as option (option.value)}
				<li>
					<button
						type="button"
						data-testid="sort-option-{option.value}-sheet"
						aria-pressed={option.value === value}
						onclick={() => pickFromSheet(option.value)}
						class="flex h-12 w-full items-center gap-3 rounded-control px-2 text-start text-sm font-medium text-ink-900 hover:bg-secondary focus-visible:focus-ring"
					>
						<span class="flex size-5 items-center justify-center text-primary-text">
							{#if option.value === value}<Check class="size-4" aria-hidden="true" />{/if}
						</span>
						{option.label}
					</button>
				</li>
			{/each}
			</ul>
		</BottomSheet>
	{/if}
{/if}

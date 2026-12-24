<script lang="ts" module>
	import { cn } from '../../../utils.js';
	import type { Snippet } from 'svelte';
	import type { DropdownMenuPresentation } from '../dropdown-menu/index.js';

	/**
	 * The kebab trigger, as a constant, for the rare menu that cannot use
	 * `RowActionsMenu` itself (a context menu, a trigger inside a header).
	 *
	 * `row-menu-trigger` sizes the icon in it as well: dots of about 4px where the
	 * button is 44px, 2.5px otherwise (rows-selection.css).
	 * `--au-row-menu-glyph` and `--au-row-menu-stroke` set another size,
	 * `--au-row-menu-middle` another place in a phone row.
	 *
	 * 44px on touch, 40px from `md` up. The old copies were `h-8 w-8` (32px) and
	 * `h-9 w-9` (36px) — the first misses the 44px touch floor by 12px, and
	 * both were written twice each. `md:min-h-9` is not decoration: `min-h-11`
	 * has no md counterpart of its own, so without it the min-height outranks
	 * `md:h-9` and every kebab renders 44px on desktop (the trap).
	 */
	export const KEBAB_TRIGGER =
		'grid size-11 shrink-0 place-items-center rounded-control text-ink-500 ' +
		'transition-colors duration-(--dur-fast) ease-(--ease-out) hover:bg-secondary hover:text-ink-900 ' +
		'focus-visible:focus-ring data-[state=open]:bg-secondary data-[state=open]:text-ink-900 ' +
		'md:size-10 pointer-coarse:size-11 row-menu-trigger';

	export interface RowActionsMenuProps {
		/**
		 * The accessible name of the trigger. Always names the entity —
		 * "Aktionen für Anna Huber", never a bare "Aktionen": a list of twenty
		 * rows otherwise announces the same button twenty times.
		 */
		label: string;
		/** The menu entries. Receives `close` for items that act without navigating. */
		items: Snippet<[{ close: () => void }]>;
		/** Whether the menu is open; bindable. */
		open?: boolean;
		align?: 'start' | 'end';
		/**
		 * The form of the menu: `anchored` (default) beside the dots, `auto` as a
		 * bottom sheet under a finger on a small screen, titled with `label`.
		 */
		presentation?: DropdownMenuPresentation;
		/** Extra classes for the trigger (positioning at the callsite). */
		class?: string;
		/** Extra classes for the menu panel. */
		contentClass?: string;
		'data-testid'?: string;
		/**
		 * Mount the menu on first use (a pointer over it, focus, a press), not
		 * with the row: a long list builds one plain button per row instead of
		 * a DropdownMenu each (the menus were most of a row's cost in
		 * a list of 2,000 rows). The trigger looks, names and sits the same.
		 */
		lazy?: boolean;
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import EllipsisVertical from '@lucide/svelte/icons/ellipsis-vertical';

	/**
	 * RowActionsMenu — the ONE row kebab.
	 *
	 * Five hand-rolled copies drew the same three dots: two sizes, two glyph
	 * dialects (r=1.5 vs r=1.6 inline SVG), and a `w-44`/`w-48`/`w-52` content
	 * width that changed per list. They also disagreed on whether the trigger
	 * was reachable by thumb.
	 *
	 * The kebab rule (an owner decision): an action that does not exist for
	 * this row is NOT rendered — no greyed-out item, no inline reason. A kebab
	 * entry is not a form primary; the rule "never hide the submit" governs submits,
	 * not menus, and a row that cannot be edited should not offer "Bearbeiten".
	 * The ONE exception is an action that exists but is temporarily locked
	 * (Festschreibung): that stays visible, `disabled`, and its `description`
	 * says why in LockChip language, by eye and by keyboard.
	 */
	let {
		label,
		items,
		open = $bindable(false),
		align = 'end',
		presentation = 'anchored',
		class: className,
		contentClass,
		'data-testid': testId,
		lazy = false
	}: RowActionsMenuProps = $props();

	function close() {
		open = false;
	}

	/** Lazy: whether the real menu is mounted yet (it stays once it is). */
	let armed = $state(false);
	let host = $state<HTMLElement | null>(null);
	const mounted = $derived(!lazy || armed || open);
	/** Mount the menu; `focus` hands the focus to its trigger, `show` opens it. */
	async function arm(how: { focus?: boolean; show?: boolean } = {}) {
		// A mouse over the row swaps the stand-in, too, while the keyboard is on it.
		const focused = !!host?.contains(document.activeElement);
		armed = true;
		await tick();
		if (how.focus || focused) host?.querySelector<HTMLElement>('[data-slot="row-actions-trigger"]')?.focus();
		if (how.show) open = true;
	}
</script>

{#if !mounted}
	<!-- The stand-in until first use: the trigger's own look and name. -->
	<span bind:this={host} class="contents">
		<button
			type="button"
			aria-label={label}
			aria-haspopup="menu"
			aria-expanded="false"
			data-testid={testId}
			data-slot="row-actions-trigger"
			class={cn(KEBAB_TRIGGER, className)}
			onpointerenter={(e) => {
				// A mouse on its way: mount now, so the press meets the real trigger.
				if (e.pointerType === 'mouse') void arm();
			}}
			onpointerdown={(e) => {
				// The menu's own rule: a mouse opens on press, a finger on release.
				if (e.pointerType !== 'touch' && e.button === 0 && !e.ctrlKey) {
					e.preventDefault();
					void arm({ show: true });
				}
			}}
			onpointerup={(e) => {
				if (e.pointerType === 'touch') {
					e.preventDefault();
					void arm({ show: true });
				}
			}}
			onkeydown={(e) => {
				if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
					e.preventDefault();
					void arm({ focus: true, show: true });
				}
			}}
			onclick={(e) => {
				// A screen reader's click (detail 0) opens it too.
				if (e.detail === 0) void arm({ focus: true, show: true });
			}}
		>
			<EllipsisVertical class="size-icon-md" strokeWidth={1.75} aria-hidden="true" />
		</button>
	</span>
{:else}
<span bind:this={host} class="contents">
<DropdownMenu.Root bind:open>
	<DropdownMenu.Trigger
		aria-label={label}
		data-testid={testId}
		data-slot="row-actions-trigger"
		class={cn(KEBAB_TRIGGER, className)}
	>
		<EllipsisVertical class="size-icon-md" strokeWidth={1.75} aria-hidden="true" />
	</DropdownMenu.Trigger>
	<DropdownMenu.Content {align} {presentation} class={cn('w-52', contentClass)} data-slot="row-actions-content">
		{@render items({ close })}
	</DropdownMenu.Content>
</DropdownMenu.Root>
</span>
{/if}

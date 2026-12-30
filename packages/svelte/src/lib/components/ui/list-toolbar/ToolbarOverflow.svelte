<script lang="ts">
	import type { ListMessages } from '../list-query/messages.js';
	/**
	 * ToolbarOverflow — the ⋯ half of the action budget.
	 *
	 * Two triggers, one contract — and they live in DIFFERENT places, which is
	 * why this takes a `placement` rather than rendering both. From 34rem of the
	 * head (outside one: a 48rem window) the ⋯
	 * belongs at the right end of row 1; under that row 1 is the lens row and the
	 * ⋯ belongs in the title bar's tool cluster, 44px from the thumb. So the
	 * caller renders `'row'` in one slot and `'bar'` in the other, each hidden
	 * by CSS where the other rules — the shape the reference app's filter bar has used for its two
	 * filter triggers since Phase 4, and for the same reason: the sheet's
	 * content is portaled, so a `hidden` wrapper would hide the TRIGGER and
	 * leave the panel where it was.
	 *
	 * The two carry DIFFERENT counters on purpose. In the phone's form every
	 * action is folded away and the number IS the reason to open the menu, so
	 * the trigger wears the figure („2 warten in der Werkstatt"). In the wide one the
	 * counted action is usually one tier away with its own badge, so a figure
	 * here would claim the same number twice in one row — the desktop trigger
	 * gets a plain 8px dot, and only where something counted really is folded
	 * (`overflowDotClass`).
	 *
	 * Menu entries are rendered only while the surface is OPEN. A closed
	 * DropdownMenu keeps nothing in the DOM anyway; spelling it out for the
	 * sheet too means `<id>-menu` is never a hidden second copy of `<id>` that
	 * a strict locator would trip over.
	 */
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { listMessages } from '../list-query/messages.js';
	import { Button } from '../button/index.js';
	import { CountBadge } from '../count-badge/index.js';
	import { BottomSheet } from '../bottom-sheet/index.js';
	import { leaveSurface } from '../overlay/traversal.js';
	import { closeRouterFlag } from '../bottom-sheet/legacy.js';
	import * as DropdownMenu from '../dropdown-menu/index.js';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import {
		downloadName,
		menuClass,
		overflowClass,
		overflowCount,
		markingActions,
		overflowDotClass,
		overflowLabel,
		type ToolbarAction
	} from './tiers.js';
	import { TOOLBAR_BUTTON } from './toolbar-class.js';

	let {
		actions,
		/** Names the menu for screen readers: „Weitere Aktionen — Ausgaben". */
		label,
		/** `'row'` = the desktop dropdown in row 1; `'bar'` = the phone's sheet. */
		placement,
		messages: ownMessages,
	}: {
		actions: readonly ToolbarAction[];
		label: string;
		placement: 'row' | 'bar';
		/** Overrides of this instance's words (the list family). */
		messages?: Partial<ListMessages>;
	} = $props();
	const t = useMessages(listMessages, () => ownMessages);

	const aurora = useAurora();
	const { router } = aurora;

	/** The row's menu holds no `md` action: wherever the row is drawn, that one stands in it. */
	const folded = $derived(placement === 'row' ? actions.filter((a) => a.inlineFrom !== 'md') : actions);
	const visibility = $derived(overflowClass(folded));
	const dotClass = $derived(overflowDotClass(folded));
	const total = $derived(overflowCount(actions));
	/** The phone's dot: a counted action that marks the ⋯ (`marksOverflow`). */
	const barDot = $derived(markingActions(actions).length > 0);
	const triggerLabel = $derived(overflowLabel(label, actions, aurora.locale));

	const sheetOpen = $derived(router.state.listHeadOverflow === true);

	function openSheet(): void {
		router.pushState('', { ...router.state, listHeadOverflow: true });
	}

	/**
	 * A sheet row runs its action and then closes itself. Back over its entry
	 * is the sheet's own dismiss, and it has to happen BEFORE a navigation or a
	 * dialog opens — sheet-out-of-sheet is sequential, otherwise
	 * the new surface arrives under a history entry that still belongs to the
	 * old one.
	 */
	function runFromSheet(action: ToolbarAction): void {
		closeRouterFlag(router, 'listHeadOverflow');
		setTimeout(() => action.onclick?.(), 0);
	}

	/**
	 * A page opens once the sheet's history entry has gone; a file is the browser's own
	 * business, and the sheet closes once the click has started it. For
	 * another origin the browser drops `download` and navigates until the
	 * answer turns out to be a file: going Back over the sheet's entry could
	 * cancel that, so the sheet stays for the person to close.
	 */
	function followFromSheet(e: MouseEvent, action: ToolbarAction): void {
		if (downloadName(action) !== undefined) {
			const { origin } = new URL(action.href!, location.href);
			if (origin !== location.origin) return;
			setTimeout(() => closeRouterFlag(router, 'listHeadOverflow'), 0);
			return;
		}
		// With a modifier key it opens elsewhere, and the sheet stays.
		if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
		e.preventDefault();
		leaveSurface(router, action.href!, sheetOpen);
	}
</script>

{#if visibility !== null && placement === 'row'}
	<!-- The wide form: dropdown. The outer box says which form, the inner one
	     the tier and nothing else, so no `block` of the first undoes the second. -->
	<div class="max-md:hidden @max-[34rem]/list:hidden @min-[34rem]/list:block">
	<div class={visibility}>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				class={[
					// The row's other tools' own anatomy (TOOLBAR_BUTTON, e.g.
					// Erinnern): one edge, one ground, one height. The ghost
					// Button's transparent edge won over the edge laid on top of
					// it (Erinnern bordered, ⋯ not).
					TOOLBAR_BUTTON,
					'relative w-10 justify-center px-0 pointer-coarse:w-11'
				]}
				data-testid="toolbar-overflow"
				data-count={total > 0 ? String(total) : undefined}
				aria-label={triggerLabel}
			>
				<Ellipsis class="size-5" aria-hidden="true" />
				{#if dotClass !== null}
					<span
						class={[
							// Ink, not pink: a folded count is no notification.
							'absolute end-1.5 top-1.5 size-2 rounded-full bg-ink-500 forced-colors:bg-[CanvasText]',
							dotClass
						]}
						data-testid="toolbar-overflow-dot"
						aria-hidden="true"
					></span>
				{/if}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content align="end" class="w-60" data-testid="toolbar-overflow-menu">
				{#each folded as action (action.id)}
					<DropdownMenu.Item
						class={menuClass(action.inlineFrom)}
						data-testid="{action.id}-menu"
						disabled={action.disabled}
						onSelect={action.onclick}
					>
						{#snippet child({ props })}
							{#if action.href}
								<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- caller-supplied in-app route -->
								<a {...props} href={action.href} download={downloadName(action)} aria-label={action.ariaLabel}>
									<action.icon class="size-4 text-ink-500" aria-hidden="true" />
									<span class="flex-1">{action.label}</span>
									{#if action.count}<CountBadge count={action.count} />{/if}
								</a>
							{:else}
								<button {...props} type="button" aria-label={action.ariaLabel}>
									<action.icon class="size-4 text-ink-500" aria-hidden="true" />
									<span class="flex-1 text-start">{action.label}</span>
									{#if action.count}<CountBadge count={action.count} />{/if}
								</button>
							{/if}
						{/snippet}
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
	</div>
{/if}

{#if visibility !== null && placement === 'bar'}
	<!-- The phone's form: bottom sheet. Everything is folded here; the trigger wears the
	     row's dot and the sheet names each count beside its action. -->
	<div class="md:hidden @max-[34rem]/list:block @min-[34rem]/list:hidden">
		<Button
			variant="ghost"
			size="icon-toolbar"
			class="relative"
			data-testid="list-head-overflow"
			data-count={total > 0 ? String(total) : undefined}
			aria-label={triggerLabel}
			onclick={openSheet}
		>
			<Ellipsis class="size-5" aria-hidden="true" />
			{#if barDot}
				<!-- The same ink dot as the row's ⋯: a figure here
				     („999+“ over a reminder pool of 2,002) read as a notification
				     and said less than the sheet's own count beside the action.
				     The accessible name carries the counts. -->
				<span
					class="pointer-events-none absolute top-0.5 end-0.5 size-2 rounded-full bg-ink-500 forced-colors:bg-[CanvasText]"
					data-testid="list-head-overflow-dot"
					aria-hidden="true"
				></span>
			{/if}
		</Button>
	</div>

	{#if sheetOpen}
		<BottomSheet
			open={sheetOpen}
			onOpenChange={(next) => {
				if (!next && sheetOpen) closeRouterFlag(router, 'listHeadOverflow');
			}}
			closeOnBack={false}
			title={label}
			description={t.moreActionsDescription}
			srOnlyHeader={false}
			data-testid="overflow-sheet"
		>
			<ul class="flex flex-col px-2 pb-2 pt-1">
				{#each actions as action (action.id)}
					<li>
						{#if action.href}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- caller-supplied in-app route -->
							<a
								href={action.href}
								download={downloadName(action)}
								onclick={(e) => followFromSheet(e, action)}
								data-testid="{action.id}-menu"
								aria-label={action.ariaLabel}
								class="flex h-12 items-center gap-3 rounded-control px-2 text-sm font-medium text-ink-900 hover:bg-secondary focus-visible:focus-ring"
							>
								<action.icon class="size-5 text-ink-500" aria-hidden="true" />
								<span class="flex-1">{action.label}</span>
								{#if action.count}<CountBadge count={action.count} />{/if}
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{:else}
							<button
								type="button"
								data-testid="{action.id}-menu"
								aria-label={action.ariaLabel}
								disabled={action.disabled}
								onclick={() => runFromSheet(action)}
								class="flex h-12 w-full items-center gap-3 rounded-control px-2 text-start text-sm font-medium text-ink-900 hover:bg-secondary focus-visible:focus-ring disabled:pointer-events-none disabled:text-ink-500"
							>
								<action.icon class="size-5 text-ink-500" aria-hidden="true" />
								<span class="flex-1">{action.label}</span>
								{#if action.count}<CountBadge count={action.count} />{/if}
							</button>
						{/if}
					</li>
				{/each}
			</ul>
		</BottomSheet>
	{/if}
{/if}

<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	/**
	 * SelectionBar (core): select first, commit once.
	 *
	 * The bar a list shows while rows are being selected: an exit, a live
	 * count, an optional "select all" with a mixed state, room for the page's
	 * own secondary controls, and exactly ONE commit. A stray tap on a row
	 * only selects it; nothing happens until the commit.
	 *
	 * Domain-free: the page words the commit ("3 als erstattet markieren"),
	 * says what is missing while nothing is selected (`gate`), and picks the
	 * commit's colour. The reference app's Mitglieder bulk bar (MemberBulkBar,
	 * product/member-bulk-bar) is a product composition of the same idea and
	 * is not touched by this file.
	 *
	 * ONE DOM, TWO SHAPES. From md the bar is one row (it wraps only when its
	 * container is too narrow). Below md the commit takes its own full-width
	 * 44px line in either placement, and `dock` makes the bar a sticky foot;
	 * the commit is the same node at both widths, never a copy.
	 *
	 * SEMANTICS. The root is a labelled `role="group"`, not a toolbar: a
	 * toolbar promises arrow-key roving (APG), and this bar holds at most four
	 * ordinary Tab stops (exit, select all, the page's extra, commit), which
	 * read better as plain Tab order than as a composite widget.
	 *
	 * I18N SURFACE. Three strings: `label` (the group's name), `countLabel`
	 * and `exitLabel` (SelectionBarMessages in ./messages.ts). The core
	 * defaults are English; a product provides its pack once with
	 * setSelectionBarMessages() (the reference app: packages/svelte/src/lib/locales/de/
	 * selection-bar.ts), and a single bar can still override one string by
	 * prop. Resolution, last wins: core -> nearest provider -> prop.
	 *
	 * STABLE SIZE. The `gate` takes the COUNT's place: both sit in one grid
	 * cell, stacked. At 0 selected the gate shows and the count ("0 selected") is
	 * only heard (the status region stays in the accessibility tree); from 1 up the
	 * count shows and the gate keeps its box, invisible. The cell is therefore
	 * as wide as the wider of the two in every state, so the first tap never
	 * re-wraps the bar, never changes its height, and never jumps the rows
	 * below: in both placements and at every width. Round 1 put the gate
	 * beside the commit and removed it on the first tap, which re-wrapped a
	 * 570px inline bar from two lines to one.
	 */
	export const selectionBarVariants = tv({
		slots: {
			root: 'selection-bar z-20 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm',
			lead: 'flex min-w-0 items-center gap-2',
			/** One grid cell holding the count and the gate, stacked (stable width). */
			status: 'grid min-w-0 items-center',
			count:
				'col-start-1 row-start-1 min-w-0 truncate font-semibold tabular-nums text-ink-900 transition-opacity duration-(--dur-fast) motion-reduce:transition-none',
			gate: 'col-start-1 row-start-1 min-w-0 text-(length:--selection-bar-text,0.8125rem) leading-tight text-pretty text-ink-500 transition-opacity duration-(--dur-fast) motion-reduce:transition-none',
			trail: 'flex items-center gap-x-2 gap-y-1 max-md:w-full max-md:flex-wrap',
			/** Phones: the commit is a full-width 44px row in both placements. */
			commit: 'max-md:h-11 max-md:w-full'
		},
		variants: {
			placement: {
				/** In the flow, e.g. replacing a list head. */
				inline: {
					root: 'rounded-surface px-2 py-1.5',
					trail: 'ml-auto'
				},
				/** A sticky foot on phones, a floating bar from md. */
				dock: {
					root: 'selection-dock sticky rounded-surface px-3 pt-2 pb-2 md:mx-auto md:w-fit md:max-w-full',
					trail: 'md:ml-auto'
				}
			}
		},
		defaultVariants: { placement: 'inline' }
	});

	export type SelectionBarPlacement = VariantProps<typeof selectionBarVariants>['placement'];

	export interface SelectAllModel {
		checked: boolean;
		indeterminate: boolean;
		label: string;
		onchange: (value: boolean) => void;
	}
</script>

<script lang="ts">
	import type { Snippet } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { Button, type ButtonVariant } from '../button/index.js';
	import { Checkbox } from '../checkbox/index.js';
	import { getSelectionBarMessages } from './messages.js';

	let {
		count,
		commitLabel,
		oncommit,
		onexit,
		submitting = false,
		selectAll,
		gate,
		extra,
		placement = 'inline',
		commitVariant = 'default',
		countLabel,
		exitLabel,
		escape = true,
		label,
		class: className = ''
	}: {
		/** How many rows the commit acts on. Announced politely on change. */
		count: number;
		/** The page's own verb and object, e.g. "3 als erstattet markieren". */
		commitLabel: string;
		/** Called when the commit button is pressed. */
		oncommit: () => void;
		/** Leave selection mode (the ✕, and Escape unless `escape` is false). */
		onexit: () => void;
		/** Commit in flight: spinner, disabled, aria-busy (via Button loading). */
		submitting?: boolean;
		/** "Select all" with a mixed state over a partial selection. */
		selectAll?: SelectAllModel;
		/** Shown instead of a live commit while count is 0: what is missing. */
		gate?: Snippet;
		/** Page-owned secondary controls between the count and the commit. */
		extra?: Snippet;
		/** `inline` (default) sits in the flow above the list; `dock` is a sticky foot on a phone and a floating bar from `md`. */
		placement?: SelectionBarPlacement;
		/** The Button variant of the commit action. */
		commitVariant?: ButtonVariant;
		/** Overrides the provided pack's count phrase (default "3 selected"). */
		countLabel?: (n: number) => string;
		/** Overrides the provided pack's exit name (default "Exit selection"). */
		exitLabel?: string;
		/**
		 * Escape exits, unless the key was meant for something else: a dialog,
		 * menu, listbox or combobox, any editable field (a search input, a
		 * textarea, contenteditable), another SelectionBar, or a handler that
		 * already called preventDefault. Off while `submitting`.
		 */
		escape?: boolean;
		/** Accessible name of the bar (role=group); overrides the pack (default "Selection"). */
		label?: string;
		class?: string;
	} = $props();

	const s = $derived(selectionBarVariants({ placement }));
	const pack = getSelectionBarMessages();
	const msg = $derived({
		label: label ?? pack.label,
		countLabel: countLabel ?? pack.countLabel,
		exitLabel: exitLabel ?? pack.exitLabel
	});
	const blocked = $derived(count === 0);
	const uid = $props.id();
	const gateId = `selection-gate-${uid}`;
	/** The gate shows in the count's place while nothing is selected. */
	const showGate = $derived(blocked && !!gate);
	let root = $state<HTMLElement>();

	/**
	 * Targets that own Escape themselves (clear a field, close a popup). Only
	 * TEXT-ENTRY inputs: a row checkbox is where keyboard focus sits in
	 * selection mode, so Escape there must still leave it (a bare `input` in
	 * the list would swallow that Escape).
	 */
	const ESCAPE_OWNERS =
		'[role="dialog"],[role="alertdialog"],[role="menu"],[role="listbox"],[role="combobox"],' +
		'input:not([type="checkbox"],[type="radio"],[type="button"],[type="submit"],[type="reset"],[type="range"],[type="color"],[type="file"],[type="image"]),' +
		'textarea,select,[contenteditable]:not([contenteditable="false"])';

	function onkeydown(e: KeyboardEvent) {
		if (!escape || e.key !== 'Escape' || e.defaultPrevented || submitting) return;
		const t = e.target as Element | null;
		// Anything inside the bar itself means "leave selection mode".
		const inOwnBar = !!root && !!t && root.contains(t);
		if (!inOwnBar && t?.closest?.(ESCAPE_OWNERS)) return;
		// With several bars on a page, focus inside one bar belongs to that bar.
		const otherBar = t?.closest?.('[data-slot="selection-bar"]');
		if (otherBar && otherBar !== root) return;
		onexit();
	}
</script>

<svelte:window {onkeydown} />

<div
	bind:this={root}
	role="group"
	aria-label={msg.label}
	aria-busy={submitting || undefined}
	data-slot="selection-bar"
	data-placement={placement}
	data-count={count}
	class={s.root({ class: className })}
>
	<div class={s.lead()}>
		<Button
			variant="ghost"
			size="icon-sm"
			class="size-11 md:size-8"
			aria-label={msg.exitLabel}
			disabled={submitting}
			onclick={onexit}
			data-slot="selection-exit"
		>
			<X />
		</Button>
		<span class={s.status()} data-slot="selection-status">
			<!-- Heard even while the gate covers it: opacity, not visibility. -->
			<span
				role="status"
				aria-live="polite"
				data-slot="selection-count"
				class={s.count({ class: showGate ? 'opacity-0' : '' })}
			>
				{msg.countLabel(count)}
			</span>
			{#if gate}
				<span
					id={gateId}
					data-slot="selection-gate"
					data-reserved={showGate ? undefined : ''}
					aria-hidden={showGate ? undefined : 'true'}
					class={s.gate({ class: showGate ? '' : 'invisible opacity-0' })}
				>
					{@render gate()}
				</span>
			{/if}
		</span>
		{#if selectAll}
			<Checkbox
				checked={selectAll.checked}
				indeterminate={selectAll.indeterminate}
				size="sm"
				labelClass="min-h-11 md:min-h-8 pl-2 pr-1 text-(length:--selection-bar-text,0.8125rem) text-ink-700"
				data-slot="selection-all"
				onchange={(e) => selectAll.onchange((e.currentTarget as HTMLInputElement).checked)}
			>
				{selectAll.label}
			</Checkbox>
		{/if}
	</div>

	{#if extra}
		<div class="flex items-center gap-2">{@render extra()}</div>
	{/if}

	<div class={s.trail()}>
		<Button
			variant={commitVariant}
			size="cta"
			class={s.commit()}
			loading={submitting}
			disabled={blocked}
			aria-describedby={showGate ? gateId : undefined}
			onclick={oncommit}
			data-slot="selection-commit"
		>
			{commitLabel}
		</Button>
	</div>
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.selection-bar {
			background: var(--selection-bar-bg, color-mix(in oklab, var(--card) 92%, transparent));
			box-shadow:
				0 0 0 1px var(--hairline),
				var(--elev-3-drop, 0 10px 30px -18px color-mix(in oklab, var(--ink-900) 45%, transparent));
			backdrop-filter: blur(14px) saturate(1.4);
			transition:
				opacity var(--dur-base) var(--ease-out-expo),
				translate var(--dur-base) var(--ease-out-expo);
		}
		/* The bar arrives from below: it is the list's new foot, so it rises
		   into place rather than appearing. */
		@starting-style {
			.selection-bar {
				opacity: 0;
				translate: 0 1rem;
			}
		}
		/* Docked: on a phone it floats 8px above the safe area, all four corners
		   round (it never touches an edge). A shell WITH a tab bar sets
		   --selection-dock-bottom to clear the bar and the FAB that overhangs it
		   (AdminShell does, with StickyActionBar's offsets), so the commit is
		   never under the bar; the core assumes no such bar. From md it floats
		   16px above the bottom edge. */
		.selection-dock {
			bottom: var(--selection-dock-bottom, calc(env(safe-area-inset-bottom, 0px) + 0.5rem));
		}
		@media (width >= 48rem) {
			.selection-dock {
				bottom: 1rem;
			}
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.selection-bar {
				transition: none;
			}
		}
	}
</style>

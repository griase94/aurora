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
	 * ONE DOM, TWO SHAPES, by the bar's OWN width in either placement: the
	 * root is the query container (`sel`) and the row in it answers. Below
	 * 34rem the commit takes its own full-width 44px line; from 34rem the bar
	 * is one line with the commit, as wide as its words, at the end. It wraps
	 * there only when the content does not fit, and the commit keeps its width.
	 * From 100rem the commit follows the content, so a very wide bar does not
	 * part the two by a window's width. The commit is the same node at every
	 * width, never a copy. The root carries no inline padding (the row does),
	 * so the 34rem are the bar's, and it fills its parent, also as a flex item:
	 * a container sized by its content would collapse.
	 *
	 * TARGETS FOLLOW THE POINTER, not a width: the exit and "select all" read
	 * the small control height, 44px under a finger and 32px with a mouse.
	 *
	 * THE DOCK IS PINNED CHROME. `dock` fixes the bar to the window, so it
	 * stands at one y from the moment it appears until it leaves, at the top
	 * of the list, in the middle and at its end (a sticky foot rode up by its
	 * parent's padding at the end of the list). Its form asks the window, where
	 * it is placed: below 40rem (where an app frame has its bottom bar) it is a flush bar on
	 * the bottom edge, full width; from 40rem a card on a page-coloured ground
	 * that runs to the window's edge (or to `--au-selection-bar-dock-inset-start`,
	 * which a shell with a sidebar sets), as wide as the list column it stands in
	 * (measured off its place in the flow) up to `--au-selection-bar-dock-max`. The
	 * fill is opaque, with no blur; the rows fade into it while they run
	 * beneath (`data-scrolled`). The scroller reserves the dock's height
	 * where the bar stands in the flow (`reserve`), the dock never moves to
	 * make room, and the height is published as `--au-selection-bar-dock-h` on
	 * the document root for other chrome (a toast stack, a FAB): the tallest
	 * shown dock's, so two docks or a route change never leave a stale value.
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
	 * as wide as the wider of the two in every state, and the words before
	 * the commit wrap in place before it leaves the line, so the first tap does
	 * not re-wrap the bar, change its height or jump the rows below, in both
	 * placements, while the commit's words fit beside them. Round 1 put the gate
	 * beside the commit and removed it on the first tap, which re-wrapped a
	 * 570px inline bar from two lines to one.
	 */
	export const selectionBarVariants = tv({
		slots: {
			/** The container: no inline padding here, so its width is the bar's. */
			root: 'selection-bar @container/sel z-20 text-sm',
			/** The bar's layout, which answers to the root's width. */
			row: 'selection-bar-row flex flex-wrap items-center gap-x-3 gap-y-2',
			/**
			 * On one line the lead gives way before the commit wraps: it asks for
			 * 16rem at most, grows to its content, and never goes under the count (up
			 * to 14rem of it) and the longest word of the rest. So a commit whose words grow with the
			 * first tap stays where it is.
			 */
			lead: 'flex min-w-0 items-center gap-2 @[34rem]/sel:min-w-min @[34rem]/sel:max-w-max @[34rem]/sel:flex-[1_1_16rem]',
			/**
			 * One grid cell holding the count and the gate, stacked (stable width).
			 * The empty strut (::before) asks for 6.5rem, so the count keeps a stable
			 * width while there is room; it is not a minimum, so a narrow bar still
			 * shrinks the cell (min-w-0, a 0-to-1fr track) instead of overflowing.
			 * On one line the unseen ::after says the count's words once more, cut at
			 * 14rem: that is the least the cell takes, so the count of an ordinary
			 * bar is never cut and a sentence of one does not push the commit off.
			 */
			status:
				'grid min-w-0 grid-cols-[minmax(0,1fr)] items-center before:col-start-1 before:row-start-1 before:w-[6.5rem] before:max-w-full @[34rem]/sel:min-w-min @[34rem]/sel:shrink-[99] @[34rem]/sel:grid-cols-[minmax(min-content,1fr)] @[34rem]/sel:after:invisible @[34rem]/sel:after:col-start-1 @[34rem]/sel:after:row-start-1 @[34rem]/sel:after:h-0 @[34rem]/sel:after:max-w-56 @[34rem]/sel:after:overflow-hidden @[34rem]/sel:after:font-semibold @[34rem]/sel:after:whitespace-nowrap @[34rem]/sel:after:tabular-nums @[34rem]/sel:after:content-[attr(data-count-label)]',
			/**
			 * As wide as its words while there is room; an app's own sentence of a
			 * count ends in „…“, not outside the bar. On one line it is clamped, not
			 * `nowrap`: words that may break anywhere ask for no least width of their
			 * own, so the cell's ::after alone sets it, and a long compound is cut
			 * inside like the rest, not left out whole.
			 */
			count:
				'col-start-1 row-start-1 min-w-0 truncate font-semibold tabular-nums text-ink-900 transition-opacity duration-(--dur-fast) motion-reduce:transition-none @[34rem]/sel:line-clamp-1 @[34rem]/sel:break-all @[34rem]/sel:whitespace-normal',
			gate: 'col-start-1 row-start-1 min-w-0 text-(length:--selection-bar-text,0.8125rem) leading-tight text-pretty text-ink-500 transition-opacity duration-(--dur-fast) motion-reduce:transition-none',
			/** In a narrow bar it takes the rest of its line, so a page's own buttons can fill it (`flex-1`). */
			extra: 'flex min-w-0 flex-wrap items-center gap-2 @max-[34rem]/sel:grow',
			trail: 'ms-auto flex min-w-0 items-center @max-[34rem]/sel:w-full @[100rem]/sel:ms-4',
			/** A narrow bar: the commit is a full-width row, 44px tall like everywhere (`cta`). */
			commit: '@max-[34rem]/sel:w-full'
		},
		variants: {
			placement: {
				/** In the flow, e.g. replacing a list head. */
				inline: {
					root: 'rounded-surface',
					row: 'px-2 py-1.5'
				},
				/** Fixed to the window: a flush foot on phones, a card on its ground from 40rem. */
				dock: {
					/* Shape, padding and fill are the dock's (the styles below). */
					root: ''
				}
			}
		},
		defaultVariants: { placement: 'inline' }
	});

	export type SelectionBarPlacement = VariantProps<typeof selectionBarVariants>['placement'];

	/**
	 * Every mounted dock's height (0 while it is away). The document root
	 * carries the largest, and loses the property with the last dock.
	 */
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- bookkeeping across instances, never rendered
	const dockHeights = new Map<object, number>();
	function publishDockHeight() {
		if (typeof document === 'undefined') return;
		const root = document.documentElement;
		if (dockHeights.size === 0) return void root.style.removeProperty('--au-selection-bar-dock-h');
		root.style.setProperty('--au-selection-bar-dock-h', `${Math.max(0, ...dockHeights.values())}px`);
	}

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
	import { untrack } from 'svelte';
	import { scrollEdge } from '../sticky-action-bar/edges.js';
	import { FOCUSABLE, handOffFocus } from '../_shared/hand-off-focus.js';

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
		open = $bindable(true),
		onOpenChange,
		reserve = true,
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
		/** `inline` (default) sits in the flow above the list; `dock` is fixed to the window: a flush foot on a phone, a card on a page-coloured ground from a 40rem window. */
		placement?: SelectionBarPlacement;
		/** The Button variant of the commit action. */
		commitVariant?: ButtonVariant;
		/** Overrides the provided pack's count phrase (default "3 selected"). Put the number first: a long phrase is cut at its end when room is short. A sum belongs in `extra`. */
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
		/**
		 * `dock` only: whether the dock is shown (default true, for a page that
		 * mounts the bar with `{#if}`). Keep the bar mounted and pass `open` to
		 * get the exit as well as the entrance: while it leaves, the bar keeps
		 * its last count and is inert.
		 */
		open?: boolean;
		/** Called with `false` when the person leaves selection mode (the ✕ or Escape), beside `onexit`. */
		onOpenChange?: (open: boolean) => void;
		/**
		 * `dock` only: reserve the dock's height where the bar stands in the
		 * flow, so the list's last rows scroll out from under it (default
		 * true). The reserve keeps the last height while the dock is away, so
		 * leaving at the end of the list moves nothing.
		 */
		reserve?: boolean;
		/** Styles the frame (margins, radius, a width), not the row inside it that holds the parts. The bar fills its box: no content width here (`w-fit`, `inline-flex`). */
		class?: string;
	} = $props();

	const s = $derived(selectionBarVariants({ placement }));
	const pack = getSelectionBarMessages();
	const msg = $derived({
		label: label ?? pack.label,
		countLabel: countLabel ?? pack.countLabel,
		exitLabel: exitLabel ?? pack.exitLabel
	});
	const dock = $derived(placement === 'dock');
	/** Leaving, the dock keeps saying what it said (never "0 selected"). */
	let kept = $state(untrack(() => count));
	$effect.pre(() => {
		if (open || !dock) kept = count;
	});
	const shown = $derived(open || !dock ? count : kept);
	const blocked = $derived(shown === 0);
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
		if (dock && !open) return;
		const t = e.target as Element | null;
		// Anything inside the bar itself means "leave selection mode".
		const inOwnBar = !!root && !!t && root.contains(t);
		if (!inOwnBar && t?.closest?.(ESCAPE_OWNERS)) return;
		// With several bars on a page, focus inside one bar belongs to that bar.
		const otherBar = t?.closest?.('[data-slot="selection-bar"]');
		if (otherBar && otherBar !== root) return;
		leave();
	}

	function leave() {
		open = false;
		onOpenChange?.(false);
		onexit();
	}

	/** The count rolls: up as rows are added, down as they are removed (opacity only under reduced motion). */
	let countEl = $state<HTMLElement>();
	let rolled = untrack(() => count);
	$effect(() => {
		const n = shown;
		untrack(() => {
			const el = countEl;
			if (!dock || !el || n === rolled || typeof el.animate !== 'function') return void (rolled = n);
			const dir = n > rolled ? 1 : -1;
			rolled = n;
			const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
			// The ladder's own values, read off the element (WAAPI takes no var()).
			const cs = getComputedStyle(el);
			const duration = parseFloat(cs.getPropertyValue('--dur-fast')) || 0;
			const easing = cs.getPropertyValue('--ease-out').trim() || 'ease-out';
			el.animate(
				still
					? [{ opacity: 0.4 }, { opacity: 1 }]
					: [
							{ translate: `0 ${dir * 6}px`, opacity: 0 },
							{ translate: '0 0', opacity: 1 }
						],
				{ duration, easing }
			);
		});
	});

	/**
	 * The dock's place in the flow (the reserve): its start edge and width are
	 * the list column's, which the card takes from a 40rem window. Its height is the
	 * dock's, published on the document root while the dock is shown.
	 */
	let anchor = $state<HTMLElement>();
	let dockEl = $state<HTMLElement>();
	let dockH = $state(0);
	let colStart = $state<number>();
	let colSize = $state<number>();
	$effect(() => {
		const el = anchor;
		const box = dockEl;
		if (!el || !box) return;
		// The column's start as an offset from the dock's own start edge, so it
		// holds beside a sidebar and inside a frame that contains fixed boxes.
		const read = () => {
			const r = el.getBoundingClientRect();
			const d = box.getBoundingClientRect();
			const rtl = getComputedStyle(el).direction === 'rtl';
			// The card stands inside the line a sheet's dock draws round itself, the same on both sides.
			colStart = Math.round((rtl ? d.right - r.right : r.left - d.left) - box.clientLeft);
			colSize = Math.round(r.width);
		};
		read();
		const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(read) : null;
		ro?.observe(el);
		ro?.observe(box);
		window.addEventListener('resize', read);
		return () => {
			ro?.disconnect();
			window.removeEventListener('resize', read);
		};
	});
	const dockKey = {};
	$effect(() => {
		if (!dock) return;
		dockHeights.set(dockKey, open ? dockH : 0);
		publishDockHeight();
		return () => {
			dockHeights.delete(dockKey);
			publishDockHeight();
		};
	});

	/**
	 * Focus never falls to the page when the dock closes (it goes inert):
	 * it goes back to where it came from before it entered the dock, or, if
	 * that is gone, to the last control before the dock's place in the flow
	 * (the list's last row). Before the DOM update, so before `inert`.
	 */
	let focusOrigin: HTMLElement | null = null;
	function onfocusin(e: FocusEvent) {
		const from = e.relatedTarget;
		if (from instanceof HTMLElement && !root?.contains(from)) focusOrigin = from;
	}
	/** A bar that is removed, inline or docked, hands focus back the same way. */
	const handOff = handOffFocus(() => focusOrigin);
	function focusBefore(mark: HTMLElement | undefined): HTMLElement | null {
		if (!mark) return null;
		let found: HTMLElement | null = null;
		for (const c of document.querySelectorAll<HTMLElement>(FOCUSABLE)) {
			if (!(c.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING)) break;
			if (!dockEl?.contains(c) && !c.closest('[inert]')) found = c;
		}
		return found;
	}
	$effect.pre(() => {
		if (!dock || open) return;
		untrack(() => {
			const active = document.activeElement;
			if (!dockEl || !active || !dockEl.contains(active)) return;
			const origin = focusOrigin?.isConnected && !dockEl.contains(focusOrigin) ? focusOrigin : null;
			(origin ?? focusBefore(anchor))?.focus();
			focusOrigin = null;
		});
	});
</script>

<svelte:window {onkeydown} />

{#snippet barNode()}
	<div
		bind:this={root}
		{onfocusin}
		{@attach handOff}
		role="group"
		aria-label={msg.label}
		aria-busy={submitting || undefined}
		data-slot="selection-bar"
		data-placement={placement}
		data-count={shown}
		class={s.root({ class: className })}
	>
		<div class={s.row()} data-slot="selection-bar-row">
			<div class={s.lead()}>
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={msg.exitLabel}
					disabled={submitting}
					onclick={leave}
					data-slot="selection-exit"
				>
					<X />
				</Button>
				<span class={s.status()} data-slot="selection-status" data-count-label={msg.countLabel(shown)}>
					<!-- Heard even while the gate covers it: opacity, not visibility. -->
					<span
						bind:this={countEl}
						role="status"
						aria-live="polite"
						data-slot="selection-count"
						class={s.count({ class: showGate ? 'opacity-0' : '' })}
					>
						{msg.countLabel(shown)}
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
						indeterminate={selectAll.indeterminate} disabled={submitting}
						size="sm"
						class="min-h-control-sm grid-cols-[auto_minmax(min-content,1fr)] ps-2 pe-1 text-(length:--selection-bar-text,0.8125rem) text-ink-700"
						data-slot="selection-all"
						onchange={(e) => selectAll.onchange((e.currentTarget as HTMLInputElement).checked)}
					>
						{selectAll.label}
					</Checkbox>
				{/if}
			</div>

			{#if extra}
				<div class={s.extra()} data-slot="selection-extra">{@render extra()}</div>
			{/if}

			<div class={s.trail()}>
				<Button
					variant={commitVariant}
					size="cta"
					class={s.commit()}
					loading={submitting}
					gated={blocked}
					aria-describedby={showGate ? gateId : undefined}
					onclick={() => blocked || oncommit()}
					data-slot="selection-commit"
				>
					{commitLabel}
				</Button>
			</div>
		</div>
	</div>
{/snippet}

{#if dock}
	<!-- Pinned chrome, fixed to the window. Its own entrance and exit; the
	     bar inside does not move on its own. -->
	<div
		bind:this={dockEl}
		data-slot="selection-dock"
		data-open={open ? '' : undefined}
		inert={!open}
		bind:offsetHeight={dockH}
		use:scrollEdge
		class="selection-dock chrome-pinned pinned-fade-above"
		style:--_selection-dock-start={colStart === undefined ? undefined : `${colStart}px`}
		style:--_selection-dock-size={colSize === undefined ? undefined : `${colSize}px`}
	>
		{@render barNode()}
	</div>
	<!-- The dock takes no room in the flow: this stands in for it where the
	     bar is placed, and is the ruler for the list column's edges. -->
	<div
		bind:this={anchor}
		aria-hidden="true"
		data-slot="selection-dock-reserve"
		class="shrink-0 print:hidden"
		style:height={reserve ? `${dockH}px` : '0px'}
	></div>
{:else}
	{@render barNode()}
{/if}

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Opaque in both placements: nothing reads through the bar. */
		.selection-bar {
			/* A container is sized without its children: it fills its box, less a
			   caller's margins, also as a flex or grid item. `100%` is the fallback
			   where `stretch` is unknown. */
			inline-size: 100%;
			inline-size: -webkit-fill-available;
			inline-size: -moz-available;
			inline-size: stretch;
			min-inline-size: 0;
			background: var(--selection-bar-bg, var(--au-surface-raised));
			box-shadow:
				0 0 0 1px var(--au-edge-hairline),
				var(--elev-3-drop, 0 10px 30px -18px color-mix(in oklab, var(--ink-900) 45%, transparent));
			transition:
				opacity var(--dur-base) var(--ease-out-expo),
				translate var(--dur-base) var(--ease-out-expo);
		}
		/* Inline, the bar arrives from below: it is the list's new head, so it
		   rises into place rather than appearing. */
		@starting-style {
			.selection-bar {
				opacity: 0;
				translate: 0 1rem;
			}
		}

		/* Forced colours drop the shadow that draws the bar's edge. An outline
		   takes no width from the container. */
		@media (forced-colors: active) {
			.selection-bar {
				outline: 1px solid CanvasText;
				outline-offset: -1px;
			}
		}

		/* ── The dock ───────────────────────────────────────────────────────
		   Fixed to the window: one y from the first frame to the last. Its
		   ground always runs to the window's bottom edge: the chrome below it
		   (a tab bar, the FAB's overhang, the safe area) is paid in bottom
		   padding, never by lifting the dock, so no strip of rows shows under
		   it or beside the FAB. A shell sets --selection-dock-bottom to the
		   top of that chrome at the widths where it shows (it applies at every
		   width; default 0). In a window under 40rem a flush bar, full width;
		   from 40rem a card on a page-coloured ground that starts at
		   --au-selection-bar-dock-inset-start (a shell with a sidebar sets it
		   to the sidebar's width; default 0, the window's edge). The dock
		   moves as one: slow ease-out in, a short plain exit; the flush bar
		   slides its own height, the card rises 16px, and only the
		   opacity changes under reduced motion. */
		.selection-dock {
			--au-pinned-fill: var(--selection-bar-bg, var(--au-surface-raised));
			--_selection-dock-travel: 100%;
			position: fixed;
			inset-inline: 0;
			bottom: 0;
			z-index: var(--au-sticky-layer, 40);
			transition:
				translate var(--dur-slow) var(--ease-out-expo),
				opacity var(--dur-base) var(--ease-out),
				visibility 0s;
		}
		@starting-style {
			.selection-dock[data-open] {
				translate: 0 var(--_selection-dock-travel);
				opacity: 0;
			}
		}
		.selection-dock:not([data-open]) {
			translate: 0 var(--_selection-dock-travel);
			opacity: 0;
			visibility: hidden;
			pointer-events: none;
			transition:
				translate var(--dur-fast) var(--ease-exit),
				opacity var(--dur-fast) var(--ease-exit),
				visibility 0s linear var(--dur-fast);
		}
		/* The bar inside: flush, square, no ring; the dock is its fill. */
		.selection-dock > .selection-bar {
			background: transparent;
			box-shadow: none;
			border-radius: 0;
			transition: none;
		}
		.selection-dock .selection-bar-row {
			padding-inline: 1rem;
			padding-block: 0.5rem
				max(
					0.75rem,
					env(safe-area-inset-bottom, 0px),
					calc(var(--selection-dock-bottom, 0px) + 0.75rem)
				);
		}
		/* The window's width on purpose: the dock is placed on the window, and
		   this is where an app frame changes its bottom bar for a rail. */
		@media (width >= 40rem) {
			.selection-dock {
				--au-pinned-fill: var(--au-surface);
				--_selection-dock-travel: 1rem;
				/* Beside the sidebar, never over it; 0 without one. */
				inset-inline-start: var(--au-selection-bar-dock-inset-start, 0px);
				padding-block: 1rem
					max(
						1rem,
						env(safe-area-inset-bottom, 0px),
						calc(var(--selection-dock-bottom, 0px) + 1rem)
					);
			}
			/* As wide as the list column it stands in, up to a maximum, centred
			   on that column. Before the first measurement: the window less
			   its gutters. A list pane at the page's edge moves the card in to the
			   gutter: 1.5rem, or the page's own where that is narrower. */
			.selection-dock > .selection-bar {
				--_selection-dock-gutter: min(1.5rem, var(--au-page-pad, 1.5rem));
				--_selection-dock-w: min(
					var(--_selection-dock-size, 100%),
					100% - 2 * var(--_selection-dock-gutter),
					var(--au-selection-bar-dock-max, 48rem)
				);
				inline-size: var(--_selection-dock-w);
				margin-inline-start: clamp(
					var(--_selection-dock-gutter),
					var(--_selection-dock-start, var(--_selection-dock-gutter)) +
						(var(--_selection-dock-size, calc(100% - 2 * var(--_selection-dock-gutter))) - var(--_selection-dock-w)) / 2,
					100% - var(--_selection-dock-w) - var(--_selection-dock-gutter)
				);
				border-radius: var(--radius-surface, 1rem);
				background: var(--selection-bar-bg, var(--au-surface-raised));
				box-shadow:
					0 0 0 1px var(--au-edge-hairline),
					0 2px 6px -2px var(--au-pinned-shade),
					0 12px 28px -10px var(--au-pinned-shade);
			}
			.selection-dock .selection-bar-row {
				padding: 0.5rem 0.75rem;
			}
		}
	}

	@layer aurora-states {
		@media (prefers-reduced-motion: reduce) {
			.selection-bar {
				transition: none;
			}
			.selection-dock,
			.selection-dock:not([data-open]) {
				translate: none;
			}
			@starting-style {
				.selection-dock[data-open] {
					translate: none;
				}
			}
		}
	}
</style>

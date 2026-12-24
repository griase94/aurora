<!--
	DatePicker — the calendar glyph and the two containers behind it.

	The glyph used to be decoration. It is now the second way into the field:
	tapping the INPUT opens the numeric keypad (ratified), tapping the GLYPH opens
	the calendar. Which container the calendar arrives in is decided when it
	OPENS, not at mount — a window gets resized and a tablet gets rotated, and the
	honest answer can differ between two openings of the same field.

	Popover on a mouse, BottomSheet under a finger on a small screen. The rule
	itself lives in `pick-container.ts` as a pure function, because a branch that
	can only be reached by rotating a phone is a branch nobody would test.

	Both containers show the SAME `DateCalendar`. This file owns only the frame.
-->
<script lang="ts" module>
	import { onMount } from 'svelte';
	import { cn } from '../../../utils.js';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import * as Popover from '../popover/index.js';
	import { BottomSheet } from '../bottom-sheet/index.js';
	import { closeOverRouterEntry } from '../bottom-sheet/legacy.js';
	import {
		pickContainer,
		cellSize,
		currentPointerEnvironment,
		type DatePickerContainer
	} from './pick-container.js';
	import type { BoundMessage } from '../../../engines/date/input.js';
	import { dateChromeMessages, type DateChromeMessages } from './date-chrome.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import type { DateQuick } from './quick-picks.js';
	import type { Snippet } from 'svelte';

	export interface DatePickerProps {
		value?: string;
		min?: string;
		max?: string;
		minError?: BoundMessage;
		maxError?: BoundMessage;
		years?: [from: number, to: number];
		/**
		 * The month an empty calendar opens on (ISO, default today). A birth
		 * date opens decades back instead of on this month.
		 */
		openAt?: string;

		/** Quick picks in the calendar. */
		quick?: DateQuick[];
		/** Where the calendar shows them: `foot` (default, under the days) or `head`. */
		quickPlace?: 'head' | 'foot';
		disabled?: boolean;
		/** The field's label — names the grid and titles the sheet. */
		label?: string;
		/** Unique per field; owns this picker's key in the router's shallow state. */
		pickerId: string;
		/**
		 * Hero glyphs sit inside the field's prefix zone and carry their own box.
		 * `bare` positions nothing at all: the caller owns the trigger's box, which
		 * is what a trigger OUTSIDE a text field needs — the selection bar's
		 * „Bezahlt am 07.09.2026" is a word button standing in a row, not a glyph
		 * parked at the trailing edge of an input (never a focusable text field in the sticky foot).
		 */
		variant?: 'compact' | 'hero' | 'bare';
		/**
		 * The glyph's size where `variant="bare"` cannot say it: `field` 18 px,
		 * `figure` 20 px (the hero's). Defaults to the variant's own.
		 */
		glyph?: 'field' | 'figure';
		/** The trigger stands at the field's `start` or `end`: the calendar opens from that side. Defaults to the glyph's own (`figure` leads, `field` trails). */
		at?: 'start' | 'end';
		/** Replaces the calendar glyph INSIDE the same button — one node, one handler. */
		trigger?: Snippet;
		/** Describes the trigger (the field it opens), read after its name. */
		triggerDescribedBy?: string;
		/** Overrides „Kalender öffnen" where the trigger already says what it opens. */
		triggerLabel?: string;
		/** Overrides `date-field-trigger` where a surface has its own established name. */
		triggerTestId?: string;
		/** Chrome classes from the wearing field (the hero's measured insets). */
		class?: string;
		/** The trigger element, so the field can open the calendar with Alt+↓. */
		triggerEl?: HTMLButtonElement | null;
		onselect: (iso: string) => void;
		/** Called after the calendar closes, so the field can take focus back. */
		onclose?: () => void;
		/** The date message pack (labels, the bounds hint, the calendar's). Default English. */
		messages?: Partial<DateChromeMessages>;
		/** The field's own today, ISO (default: the app's, from AuroraContext): the calendar's ring and quick picks. */
		today?: string;
	}
</script>

<script lang="ts">
	let {
		value = '',
		min,
		max,
		minError,
		maxError,
		years,
		openAt,
		quick,
		quickPlace = 'foot',
		disabled = false,
		label,
		pickerId,
		variant = 'compact',
		glyph: glyphSize,
		at,
		trigger,
		triggerLabel,
		triggerDescribedBy,
		triggerTestId = 'date-field-trigger',
		class: className,
		triggerEl = $bindable(null),
		onselect,
		onclose,
		messages: messagesProp,
		today
	}: DatePickerProps = $props();
	// The chrome's words: the packs in effect, then the `messages` prop's keys.
	const messages = useMessages(dateChromeMessages, () => messagesProp);

	// The grid's name: the field's own label, else the pack's.
	const name = $derived(label ?? messages.pickerLabel);

	/**
	 * Where the popover hangs: on the field's own box, so it never lies over
	 * the field's edge, whatever size the glyph's button has. A trigger outside
	 * a field (a word button in a bar) is its own anchor. Inside a dialog or
	 * sheet the surface is the collision boundary: the calendar shifts to stay
	 * on it, never over the backdrop.
	 */
	const frame = $derived(
		triggerEl?.closest<HTMLElement>('[data-slot="smart-shell"], [data-slot="date-field"]') ?? null
	);
	const leading = $derived(at ? at === 'start' : (glyphSize ?? (variant === 'hero' ? 'figure' : 'field')) === 'figure');
	const boundary = $derived<Element[] | undefined>(
		(() => {
			const surface = triggerEl?.closest('[data-slot="dialog-content"], [data-slot="sheet-content"]');
			return surface ? [surface] : undefined;
		})()
	);

	/** The popover's width (its class below). */
	const CALENDAR_WIDTH = 324;
	/**
	 * The edge the calendar shares with the field, read at each opening: the
	 * one its glyph stands at, the start in the figure and the end in a field,
	 * unless the calendar would then leave the block the field stands in (a row
	 * of two fields, a card's column) and the other edge keeps more of it.
	 */
	let edge = $state<'start' | 'end'>('end');
	function edgeNow(): 'start' | 'end' {
		const own = leading ? 'start' : 'end';
		let block: Element | null = frame;
		while (block && block.getBoundingClientRect().width < CALENDAR_WIDTH) block = block.parentElement;
		if (!frame || !block) return own;
		const field = frame.getBoundingClientRect();
		const room = block.getBoundingClientRect();
		const pastRight = field.left + CALENDAR_WIDTH - room.right;
		const pastLeft = room.left + CALENDAR_WIDTH - field.right;
		const rtl = getComputedStyle(frame).direction === 'rtl';
		const past = { start: rtl ? pastLeft : pastRight, end: rtl ? pastRight : pastLeft };
		const other = own === 'start' ? 'end' : 'start';
		return past[own] > 1 && past[other] < past[own] ? other : own;
	}

	/** Today, the locale's week and the router (AuroraContext). */
	const aurora = useAurora();
	const { router } = aurora;

	let mounted = $state(false);
	onMount(() => {
		mounted = true;
	});

	/**
	 * The calendar is loaded on FIRST OPEN, not at import time.
	 *
	 * `DateCalendar` is the only thing in the app that pulls bits-ui's `Calendar`
	 * and `@internationalized/date`. Imported statically it rides along in the
	 * initial bundle of every page that has a date field — and it took the client
	 * total past the size gate (2531 KB against a 2509 KB limit). It is a surface
	 * most people never open, so it pays for itself only when asked for.
	 */
	let Calendar = $state<typeof import('./DateCalendar.svelte').default | null>(null);
	async function loadCalendar() {
		if (Calendar === null) {
			Calendar = (await import('./DateCalendar.svelte')).default;
		}
	}

	let popoverOpen = $state(false);
	let container = $state<DatePickerContainer>('popover');
	let coarse = $state(false);

	// `state?` — a date field must survive a router stand-in without one. Four
	// component test files once mounted AuslagenForm with a `$app/state` mock
	// that had no `state` at all, and this read threw for every one of them; a
	// field that only works inside a full app is a field with a hidden dependency.
	const sheetOpen = $derived(mounted && router.state?.datePicker === pickerId);
	const expanded = $derived(popoverOpen || sheetOpen);

	/** The history entry this picker's open pushed (see openPicker), while it is on top. */
	let ownEntry: unknown = null;

	function openPicker() {
		void loadCalendar();
		const env = currentPointerEnvironment();
		coarse = env.coarse;
		container = pickContainer(env);
		if (container === 'sheet') {
			// The open state IS a history entry, so Android Back and the iOS edge
			// swipe close the calendar instead of the page (BottomSheet contract).
			const before = history.length;
			const top = history.state;
			router.pushState('', { datePicker: pickerId });
			// Remember whether the open really pushed an entry (a router stand-in
			// may only write its shallow state), and which one: the close goes Back
			// only over the entry it pushed itself, never by reading the
			// router's private history key.
			ownEntry = history.length > before || history.state !== top ? history.state : null;
		} else {
			edge = edgeNow();
			popoverOpen = true;
		}
	}

	/**
	 * Close the sheet. Its open state is a history entry ONLY when the router
	 * really pushed one that is still on top (`history.state` carries this
	 * picker's marker): then Back is the close, as the BottomSheet contract
	 * wants. Anything else (a router stand-in that writes its state without
	 * an entry, an entry already popped) must never call `history.back()`: on
	 * a phone that navigated the whole window away and the form was gone.
	 */
	function closeSheet() {
		const mine = ownEntry !== null && history.state === ownEntry;
		ownEntry = null;
		if (mine) history.back();
		else router.replaceState('', { ...router.state, datePicker: undefined });
	}

	function toggle() {
		if (disabled) return;
		if (popoverOpen) {
			popoverOpen = false;
			return;
		}
		if (sheetOpen) {
			closeSheet();
			return;
		}
		openPicker();
	}

	/**
	 * The sheet's subtitle names the BOUND, not the styling. "Nicht wählbare Tage
	 * sind ausgegraut" describes what the reader can already see; what they
	 * cannot see is where the wall is. No bounds, no subtitle.
	 */
	/** The field's own today counts here too, so the ring and „heute" agree. */
	const boundsHint = $derived(messages.selectable(min, max, today ?? aurora.today()));

	/**
	 * Every way into the popover starts IN the grid (WCAG 2.4.3):
	 * opened with Enter or Space on the glyph, the library focused the empty
	 * container before the lazy calendar had rendered, and Tab then left the
	 * popover without reaching a day, the month steps or „Leeren". The
	 * library's open-focus is cancelled and focus goes to the selected day,
	 * else today, else the first day that can be picked, once the calendar
	 * is on screen (a few frames at most, the first time it loads).
	 *
	 * Until a day takes focus, the popover itself holds it (on desktop focus reached the day about 500ms after Enter, and a Tab
	 * in that window went to <body>). A day is only done once it HAS focus:
	 * `focus()` on a day the popover has not shown yet does nothing, so the
	 * attempt repeats each frame until it sticks. A calendar chunk that
	 * fails to load leaves focus on the popover, never nowhere.
	 */
	let contentEl = $state<HTMLElement | null>(null);
	function focusDay(event: Event) {
		event.preventDefault();
		contentEl?.focus({ preventScroll: true });
		const holder = document.activeElement;
		let frames = 0;
		const attempt = () => {
			const grid = contentEl?.querySelector<HTMLElement>('[data-testid="date-calendar"]');
			const days = grid
				? [
						...grid.querySelectorAll<HTMLElement>(
							'[data-testid^="date-calendar-day-"]:not([data-outside-month]):not([data-disabled])'
						)
					]
				: [];
			const target =
				days.find((d) => d.hasAttribute('data-selected')) ??
				days.find((d) => d.hasAttribute('data-cal-today') && !d.hasAttribute('data-unavailable')) ??
				days.find((d) => !d.hasAttribute('data-unavailable'));
			target?.focus({ preventScroll: true });
			if (target && document.activeElement === target) return;
			// The person may have moved on (a Tab, a click) while the
			// calendar loaded: then the popover no longer holds focus, and
			// it is not taken back.
			const now = document.activeElement;
			if (now !== holder && !contentEl?.contains(now)) return;
			if (frames++ < 60) requestAnimationFrame(attempt);
		};
		loadCalendar()
			.then(attempt)
			.catch(() => contentEl?.focus({ preventScroll: true }));
	}

	/**
	 * The calendar hangs on the whole field, but only the button belongs to it:
	 * a press or the focus in the field's text or on one of its quick picks
	 * closes it, as anywhere else on the page.
	 */
	const besideButton = (at: EventTarget | null) =>
		at instanceof Node && !!frame?.contains(at) && !triggerEl?.contains(at);
	function leave(event: Event) {
		if (besideButton(event.target)) popoverOpen = false;
	}
	/** The field took the focus with the day: it stays in the text. */
	function keepFocus(event: Event) {
		if (besideButton(document.activeElement)) event.preventDefault();
	}

	function choose(iso: string) {
		onselect(iso);
		if (popoverOpen) popoverOpen = false;
		if (sheetOpen) closeSheet();
		onclose?.();
	}

	// The compact glyph is a real 44px target parked at the trailing edge. The
	// hero glyph keeps the PREFIX pixels exactly as measured (a full date clips
	// at 375px otherwise) and grows only its HIT area, past the ink, with a
	// pseudo element — 44 × 56, the same rule the amount sibling follows. Its
	// box is 44 wide, and the glyph stands at the box's leading edge, 2px
	// in, so its centre is the Betrag sign's in the column above it.
	const triggerClass = $derived(
		cn(
			// Disabled is the quiet ink, never opacity: the glyph stays
			// legible as "this field had a calendar" without a second fade on
			// top of the field's own disabled well.
			'bg-transparent transition-colors duration-(--dur-fast) disabled:cursor-not-allowed disabled:text-ink-300 enabled:hover:text-ink-900',
			variant === 'bare'
				? 'focus-visible:focus-ring'
				: variant === 'hero'
				? 'hit-area relative grid min-w-[min(2.75rem,44px)] items-center justify-items-start ps-0.5 text-[color:var(--hero-accent)] before:absolute before:top-1/2 before:left-1/2 before:h-14 before:w-11 before:-translate-x-1/2 before:-translate-y-1/2 before:content-[""] focus-visible:rounded-inner focus-visible:focus-ring'
				: // hit-area: a row-size field is shorter than 44px; under a finger the
				// target still is 44 × 44 (44 × 24 on touch).
				// 44 px at any text size: at 200 % text a button that grew with it
				// took the year from the date beside it.
				'hit-area absolute inset-y-0 end-0 grid w-[min(2.75rem,44px)] place-items-center rounded-e-control focus-visible:focus-ring',
			// Under a finger the glyph carries more ink. Typing is the first way in,
			// so the second way has to stay VISIBLE on the device where the calendar
			// matters most; on a mouse, hover already advertises it. One class for
			// both, so an ink a caller's `class` names stands under a finger too.
			'text-[color:var(--_cal-ink)] [--_cal-ink:var(--ink-500)] pointer-coarse:[--_cal-ink:var(--ink-700)]',
			className
		)
	);
</script>

{#snippet glyph()}
	<CalendarIcon class={(glyphSize ?? (variant === 'hero' ? 'figure' : 'field')) === 'figure' ? 'size-5' : 'size-[18px]'} />
{/snippet}

{#snippet calendar(cellPx: 36 | 44)}
	{#if Calendar}
	<Calendar
		{value}
		{min}
		{max}
		{minError}
		{maxError}
		{years}
		{openAt}
		{quick}
		{quickPlace}
		label={name}
		{cellPx}
		{messages}
		{today}
		onselect={choose}
	/>
	{/if}
{/snippet}

{#if mounted}
	<Popover.Root bind:open={popoverOpen}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<!-- `onkeydown` off: the primitive opens on Enter and Space by itself,
				     past `toggle`, and a phone with a keyboard got the popover instead
				     of the sheet. A button's own click answers both keys. -->
				<button
					{...props}
					bind:this={triggerEl}
					type="button"
					{disabled}
					onclick={toggle}
					onkeydown={undefined}
					aria-label={triggerLabel ?? messages.openCalendar}
					aria-describedby={triggerDescribedBy}
					aria-haspopup="dialog"
					aria-expanded={expanded}
					data-testid={triggerTestId}
					class={triggerClass}
				>
					{#if trigger}{@render trigger()}{:else}{@render glyph()}{/if}
				</button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content
			presentation="anchored"
			bind:ref={contentEl}
			onOpenAutoFocus={focusDay}
			onCloseAutoFocus={keepFocus}
			onFocusOutside={leave}
			onInteractOutside={leave}
			anchor={frame}
			side="bottom"
			align={edge}
			sideOffset={8}
			collisionPadding={16}
			collisionBoundary={boundary}
			preventScroll={false}
			role="dialog"
			aria-label={messages.chooseDay(name)}
			data-testid="date-field-popover"
			class="w-[324px] max-w-[calc(100vw-2rem)] p-4 forced-colors:border forced-colors:border-[CanvasText]"
		>
			{@render calendar(cellSize(coarse))}
		</Popover.Content>
	</Popover.Root>

	{#if sheetOpen}
		<BottomSheet
			open={sheetOpen}
			onOpenChange={(next) => {
				if (!next && sheetOpen) closeOverRouterEntry(router, closeSheet);
			}}
			closeOnBack={false}
			title={messages.chooseDay(name)}
			description={boundsHint}
			data-testid="date-field-sheet"
		>
			<!--
				Sides only: the sheet has its own gap under the header and its own
				bottom inset. A second one of each cost the height that the calendar's
				last row needs in a phone browser with its bars showing.
			-->
			<div class="px-5">
				{@render calendar(44)}
			</div>
		</BottomSheet>
	{/if}
{:else}
	<!--
		Before hydration the glyph is inert rather than absent: the field must not
		change shape when the JavaScript lands, and a button that does nothing for
		one frame is better than a control that appears late.
	-->
	<button
		bind:this={triggerEl}
		type="button"
		{disabled}
		aria-label={triggerLabel ?? messages.openCalendar}
					aria-describedby={triggerDescribedBy}
		aria-haspopup="dialog"
		aria-expanded={false}
		data-testid="date-field-trigger"
		class={triggerClass}
	>
		{@render glyph()}
	</button>
{/if}

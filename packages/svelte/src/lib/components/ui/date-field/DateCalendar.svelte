<!--
	DateCalendar — THE calendar. One component, two containers.

	The popover on a desktop and the bottom sheet on a phone show the SAME
	calendar: same days, same keyboard, same sentences. Only the cell size (36 vs
	44 px) and the frame around it change, so there is no second calendar to keep
	in step with this one.

	Two decisions worth knowing before editing:

	1. Out-of-bounds days are `isDateUnavailable`, NOT `minValue`/`maxValue`.
	   A disabled day drops out of the focus order, and a day nobody can reach is
	   a day that cannot explain itself. Unavailable days stay focusable, carry
	   `aria-disabled`, and put the caller's own sentence in the note line — the
	   same sentence the field would say (one source, three places).

	2. Every cell sets `background: transparent` explicitly. A `<button>` with no
	   background renders `buttonface`, which in dark mode is a light tile with
	   dark text — the calendar would come out of the night in patches (B11).
-->
<script lang="ts" module>
	import { tick, untrack } from 'svelte';
	import { Calendar } from 'bits-ui';
	import { CalendarDate, endOfMonth, getDayOfWeek, parseDate, type DateValue } from '@internationalized/date';
	import ChevronLeftIcon from '@lucide/svelte/icons/chevron-left';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import ChevronDownIcon from '@lucide/svelte/icons/chevron-down';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import { cn } from '../../../utils.js';
	import type { BoundMessage } from '../../../engines/date/input.js';
	import { useAurora, useMessages } from '../_shared/aurora-context.js';
	import { quickTestKey, resolveQuicks, type DateQuick } from './quick-picks.js';
	import { dateChromeMessages, type DateChromeMessages } from './date-chrome.js';
	import { getDateRangeMarks, markedPeriod } from './date-range-marks.js';

	export interface DateCalendarProps {
		/** Selected ISO date, or "" for none. */
		value?: string;
		/** The earliest ISO date that can be picked; days before it are disabled. */
		min?: string;
		/** The latest ISO date that can be picked; days after it are disabled. */
		max?: string;
		minError?: BoundMessage;
		maxError?: BoundMessage;
		/** Inclusive year range for the year select. Default `[today-10, today+1]`. */
		years?: [from: number, to: number];
		/** Quick picks. The foot adds a "Clear" button by itself when a value is set. */
		quick?: DateQuick[];
		/** Where the picks stand: `foot` (default, under the days) or `head`, the first thing read. */
		quickPlace?: 'head' | 'foot';
		/** Names the grid for screen readers — the field's own label. */
		label?: string;
		/** 36 on a mouse, 44 under a finger. */
		cellPx?: 36 | 44;
		/** The date message pack (labels, bound sentences, locale). Default English. */
		messages?: Partial<DateChromeMessages>;
		/**
		 * The day “today” is, ISO (default: the app's, from AuroraContext). The ring and
		 * the quick picks count from it, so a field with its own `today` never
		 * marks the device's day instead.
		 */
		today?: string;
		/**
		 * The month an empty calendar opens on (ISO, default today). A birth
		 * date opens decades back instead of on this month.
		 */
		openAt?: string;
		/** Fires with the chosen ISO (or "" for Leeren) and means "close me". */
		onselect: (iso: string) => void;
	}


	function toCalendarDate(iso: string | undefined): CalendarDate | undefined {
		if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return undefined;
		try {
			return parseDate(iso);
		} catch {
			return undefined;
		}
	}

	/* The band of a period (DateRangeField) lies behind the days and closes the
	   2 px between them. Forced colours drop its fill: there it is two lines. */
	const BAND = [
		'isolate before:pointer-events-none before:absolute before:inset-y-px before:-z-1 before:bg-(--au-selected-tint)',
		'forced-colors:before:forced-color-adjust-none forced-colors:before:border-y-2 forced-colors:before:border-[Highlight] forced-colors:before:bg-[Canvas]'
	].join(' ');
	/* The day in use lies over its neighbours: the band of the next cell and of
	   the week below would cover its focus ring, and the words of a refused day. */
	const RAISED = 'has-[:focus-visible]:z-1 hover:z-1';
	/** The end the other field holds, as the calendar's own chosen day. */
	const OTHER_END = [
		'border-primary-strong bg-primary-strong font-bold text-primary-foreground not-data-unavailable:not-data-selected:hover:bg-primary-strong data-cal-today:not-data-selected:border-primary-strong',
		'forced-colors:border-[Highlight] forced-colors:bg-[Highlight] forced-colors:text-[HighlightText]',
		'forced-colors:not-data-unavailable:not-data-selected:hover:bg-[Highlight]',
		'forced-colors:data-cal-today:not-data-selected:border-[Highlight]'
	].join(' ');
	const ON_BAND =
		'forced-colors:border-transparent forced-colors:bg-transparent forced-colors:not-data-unavailable:not-data-selected:hover:bg-transparent';
</script>

<script lang="ts">
	let {
		value = '',
		min,
		max,
		minError,
		maxError,
		years,
		quick,
		quickPlace = 'foot',
		label,
		cellPx = 36,
		messages: messagesProp,
		today: todayProp,
		openAt,
		onselect
	}: DateCalendarProps = $props();
	// The chrome's words: the packs in effect, then the `messages` prop's keys.
	const messages = useMessages(dateChromeMessages, () => messagesProp);

	const aurora = useAurora();

	/**
	 * Today as the field counts it: the prop, else the app's day
	 * (AuroraContext; the reference app counts in Europe/Berlin), never
	 * the device's local midnight.
	 */
	const todayIso = $derived(todayProp ?? aurora.today());

	/**
	 * The grid's first column, from the locale (AuroraContext): Monday in
	 * de-DE, Sunday in en-US. bits-ui counts 0 = Sunday, ISO counts 7.
	 */
	const weekStartsOn = (aurora.weekStart % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;

	const selected = $derived(toCalendarDate(value));

	/** One half of a period: the other end, and what the days between look like. */
	const marks = getDateRangeMarks();
	const uid = $props.id();
	const period = $derived(markedPeriod(marks, value));
	/** The day under a mouse: the band runs up to it while the other end is known. */
	let pointed = $state('');
	const band = $derived(markedPeriod(marks, pointed) ?? period);

	function bandClass(iso: string, column: number): string | undefined {
		if (!marks) return undefined;
		if (!band || band.start === band.end || iso < band.start || iso > band.end) return RAISED;
		return cn(
			BAND,
			RAISED,
			iso === band.start || column === 0 ? 'before:start-0 before:rounded-s-control' : 'before:-start-px',
			iso === band.end || column === 6 ? 'before:end-0 before:rounded-e-control' : 'before:-end-px'
		);
	}
	function dayClass(iso: string): string | undefined {
		if (!marks) return undefined;
		if (iso === marks.other && iso !== value) return OTHER_END;
		return band && iso >= band.start && iso <= band.end ? ON_BAND : undefined;
	}
	/** What a screen reader hears after the date: the ids of the words below the grid. */
	function dayWords(iso: string): string | undefined {
		if (!marks) return undefined;
		// A refused day is no end of the period.
		const own = iso === value && period !== null;
		const other = iso === marks.other;
		if (own || other) {
			const start = marks.half === 'from' ? own : other;
			const end = marks.half === 'from' ? other : own;
			return [start && `${uid}-start`, end && `${uid}-end`].filter(Boolean).join(' ');
		}
		return period && iso > period.start && iso < period.end ? `${uid}-inside` : undefined;
	}

	// The visible month, captured ONCE on purpose: this component is mounted
	// fresh every time the picker opens, so "seed from the value, else Berlin
	// today" is exactly right, and after that the month belongs to whoever is
	// navigating it. `untrack` says that out loud instead of leaving a warning.
	let placeholder = $state<CalendarDate>(
		untrack(() => toCalendarDate(value) ?? toCalendarDate(openAt) ?? parseDate(todayIso))
	);

	/** The sentence for a day the bounds exclude — empty until one is touched. */
	let note = $state('');

	const yearItems = $derived.by(() => {
		const currentYear = Number(todayIso.slice(0, 4));
		const [from, to] = years ?? [currentYear - 10, currentYear + 1];
		// `min`/`max` clamp the list further: a year that can hold no selectable
		// day has no business being offered.
		const lo = Math.max(from, min ? Number(min.slice(0, 4)) : from);
		const hi = Math.min(to, max ? Number(max.slice(0, 4)) : to);
		const span: number[] = [];
		for (let y = Math.min(lo, hi); y <= Math.max(lo, hi); y += 1) span.push(y);
		// The selected year must always be reachable, even when it sits outside
		// the caller's range — otherwise the select cannot show the current value.
		const selectedYear = selected?.year;
		if (selectedYear !== undefined && !span.includes(selectedYear)) {
			span.push(selectedYear);
			span.sort((a, b) => a - b);
		}
		return span;
	});

	function isUnavailable(date: { toString(): string }): boolean {
		const iso = date.toString();
		return Boolean((min && iso < min) || (max && iso > max));
	}

	/** The bound sentence for a rejected day — the caller's, or the default. */
	function boundSentence(iso: string): string {
		if (min && iso < min) {
			return typeof minError === 'function'
				? minError(iso)
				: (minError ?? messages.min(min));
		}
		if (max && iso > max) {
			return typeof maxError === 'function'
				? maxError(iso)
				: (maxError ?? messages.max({ max, today: todayIso }));
		}
		return '';
	}

	/**
	 * The date's column in the grid, 0 … 6 from the grid's first weekday
	 * (`weekStartsOn`), from the calendar date itself.
	 *
	 * Not via `toDate(zone).getDay()`: that yields the right instant but
	 * `getDay()` answers in the RUNTIME's zone, so Berlin midnight reads as the
	 * previous day for every browser west of Berlin (and for a UTC CI runner),
	 * and the tooltip hugs the wrong board edge — the bug, back for
	 * everyone not on Berlin time. `getDayOfWeek` never touches a JS Date.
	 */
	function weekdayIndex(date: DateValue): number {
		// 'en-US' makes Sunday 0, so the shift to the grid's first day is explicit.
		return (getDayOfWeek(date, 'en-US') - weekStartsOn + 7) % 7;
	}

	/**
	 * Which board edge a tooltip must hug, or `null` to centre it.
	 *
	 * Both ends, not just one: the tooltip is far wider than a cell, so centring
	 * it overhangs symmetrically. The right side was fixed first and the left was
	 * left behind, which put Monday's tooltip 64px outside the board.
	 */
	function edgeAnchor(date: DateValue): string | null {
		const column = weekdayIndex(date);
		if (column <= 1) return 'start-0';
		if (column >= 5) return 'end-0';
		return null;
	}

	function explain(iso: string) {
		note = boundSentence(iso);
	}

	function onValueChange(next: CalendarDate | undefined) {
		if (!next) return;
		note = '';
		onselect(next.toString());
	}

	let board = $state<HTMLDivElement>();

	/**
	 * PageUp/PageDown move the focused day a month (Shift: a year), the APG
	 * date-grid keys. bits-ui handles only the arrows; the field's own
	 * smart engine already steps months with these keys, so the calendar now
	 * agrees with it. `add` clamps to the month's last day (31.01 → 28.02).
	 */
	async function pageKey(e: KeyboardEvent, date: DateValue) {
		const paging = e.key === 'PageUp' || e.key === 'PageDown';
		// Home and End: the first and the last day of the focused day's week
		// (the grid's own week: Monday to Sunday in de-DE), as the APG date grid
		// lists them beside PageUp and PageDown (focus stayed put).
		const weekEdge = e.key === 'Home' || e.key === 'End';
		if (!paging && !weekEdge) return;
		e.preventDefault();
		const from = parseDate(date.toString());
		let target: CalendarDate;
		if (paging) {
			const step = e.key === 'PageUp' ? -1 : 1;
			target = from.add(e.shiftKey ? { years: step } : { months: step });
		} else {
			const intoWeek = (new Date(Date.UTC(from.year, from.month - 1, from.day)).getUTCDay() - weekStartsOn + 7) % 7;
			target = from.add({ days: e.key === 'Home' ? -intoWeek : 6 - intoWeek });
		}
		placeholder = target;
		await tick();
		board
			?.querySelector<HTMLElement>(`[data-testid="date-calendar-day-${target.toString()}"]`)
			?.focus();
	}

	const picks = $derived(
		resolveQuicks(quick, { today: todayIso, min, max, years, label: (k) => messages.quickLabel(k) })
	);
	function chooseQuick(iso: string) {
		note = '';
		onselect(iso);
	}

	// Plate v2 metrics. The grid is seven equal COLUMNS with a fixed row height,
	// not seven squares: a 448px board reads as a calendar, a 260px one reads as
	// a keypad. `--cal-cell` is therefore a HEIGHT; the width comes from 1fr.
	const gridFontClass = $derived(cellPx === 44 ? 'text-lead' : 'text-body');
	const controlH = $derived(cellPx === 44 ? 'h-11' : 'h-9');
	/**
	 * The note line is reserved only where it can speak: in a month with a day
	 * the bounds exclude. A birth date opened 40 years back had an empty band
	 * of about 70 px under its last week, on the sheet and the popover.
	 * A month that has such a day keeps the reserve, so a refused tap never
	 * resizes the board under the finger.
	 */
	const monthHasBound = $derived.by(() => {
		const first = placeholder.set({ day: 1 }).toString();
		const last = endOfMonth(placeholder).toString();
		return Boolean((min && first < min) || (max && last > max));
	});
	const noteMin = $derived(
		cn(
			cellPx === 44 ? 'text-body' : 'text-meta',
			(monthHasBound || note !== '') && (cellPx === 44 ? 'min-h-6' : 'min-h-5')
		)
	);
	const sizeStyle = $derived(`--cal-cell: ${cellPx}px`);
</script>

{#snippet quickButtons()}
	{#each picks as pick (pick.key)}
		<button
			type="button"
			onclick={() => chooseQuick(pick.iso)}
			aria-pressed={pick.iso === value}
			data-slot="date-calendar-quick"
			data-testid="date-calendar-quick-{quickTestKey(pick.key)}"
			data-label={pick.label}
			class={cn(
				controlH,
				// The chosen one as in DateQuickPicks: deeper than its neighbours, its bolder
				// word's room kept by a hidden twin.
				'flex flex-col items-center justify-center rounded-full bg-secondary px-3.5 text-body font-medium text-ink-700 transition-colors hover:text-ink-900 duration-(--dur-fast) focus-visible:focus-ring press-scale forced-colors:border',
				"after:pointer-events-none after:invisible after:h-0 after:overflow-hidden after:font-semibold after:select-none after:content-[attr(data-label)_/_'']",
				'[--_on:color-mix(in_oklab,var(--au-selected-text)_80%,var(--ink-900))] aria-pressed:bg-[color-mix(in_oklab,var(--_on)_16%,transparent)] aria-pressed:font-semibold aria-pressed:text-(--_on)'
			)}
		>
			{pick.label}
		</button>
	{/each}
{/snippet}

<div
	class="flex w-full flex-col"
	bind:this={board}
	style={sizeStyle}
	data-testid="date-calendar"
	data-cell-size={cellPx}
>
	{#if quickPlace === 'head' && picks.length > 0}
		<div
			class={cn('flex flex-wrap items-center gap-2', cellPx === 44 ? 'mb-3' : 'mb-2.5')}
			data-slot="date-calendar-head"
		>
			{@render quickButtons()}
		</div>
	{/if}
	<Calendar.Root
		type="single"
		value={selected}
		bind:placeholder
		onValueChange={(v) => onValueChange(v as CalendarDate | undefined)}
		locale={aurora.locale}
		{weekStartsOn}
		weekdayFormat="short"
		fixedWeeks
		disableDaysOutsideMonth
		preventDeselect
		initialFocus
		isDateUnavailable={isUnavailable}
		calendarLabel={label ?? messages.pickerLabel}
		class="flex flex-col"
	>
		{#snippet children({ months, weekdays })}
			<!-- Narrower than 17rem (a sheet at 320 px) the row gives up its own air,
			     never a month's name: closer gaps, smaller chevrons, slimmer step
			     buttons whose target stays 44 px. -->
			<div class={cn('@container [contain-intrinsic-inline-size:18.25rem]', cellPx === 44 ? 'mb-3' : 'mb-2.5')}>
			<div class="flex items-center gap-2 @max-[17rem]:gap-1">
				<!--
					`child` on purpose: bits-ui sets its own English `aria-label`
					("Previous"/"Next") on the default button and wins over ours, so a
					German screen reader heard two English words in an otherwise German
					dialog. Owning the element keeps the label ours.
				-->
				<Calendar.PrevButton>
					{#snippet child({ props })}
						<button
							{...props}
							type="button"
							aria-label={messages.prevMonth}
							class={cn(
								controlH,
								'hit-area grid aspect-square flex-none place-items-center rounded-control border border-button-edge @max-[17rem]:aspect-auto @max-[17rem]:w-9 bg-card text-ink-700 transition-[color,background-color,border-color,scale] duration-(--dur-fast) press-scale [--press-scale:0.96] enabled:hover:bg-secondary focus-visible:focus-ring disabled:border-hairline disabled:cursor-not-allowed disabled:bg-transparent disabled:text-ink-300 forced-colors:disabled:text-[GrayText] forced-colors:disabled:border-[GrayText]'
							)}
						>
							<ChevronLeftIcon class="size-4 rtl:-scale-x-100" />
						</button>
					{/snippet}
				</Calendar.PrevButton>

				<!--
					Native selects on purpose: one tap opens the whole list,
					the keyboard jumps by typing ("19" → the 1990s), and a screen reader
					already knows the control. A decade grid would make 1974 five pages
					deep. The LIST is drawn by the OS, the CALENDAR stays Kit.
				-->
				<!--
					The UA arrow is drawn off (appearance-none) and the kit's Lucide
					chevron sits in its place with room of its own (the year select
					is as wide as "2026" needs, so the month keeps "September" whole
					in a 292 px calendar, with a margin for the 15 px classic scrollbar
					Windows and Linux take from a page). The year's width is four
					digits in its own font (4ch) plus its padding and border in rem,
					so a larger default text size or a wider fallback font widens the
					select with its text instead of clipping the year: the native arrow
					was a heavier glyph than the month chevrons beside it, and
					"September" ran into it at 768 (Atlas polish).
				-->
				<span class="relative flex min-w-0 flex-1">
					<Calendar.MonthSelect
						months={[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]}
						monthFormat="long"
						aria-label={messages.monthSelect}
						data-testid="date-calendar-month"
						class={cn(
							controlH,
							'w-full min-w-0 appearance-none rounded-control border border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] [&_option]:bg-popover pe-6 ps-2 @max-[17rem]:pe-5 text-body transition-[border-color] duration-(--dur-fast) hover:border-field-edge-hover font-bold text-ink-900 focus-visible:focus-ring'
						)}
					/>
					<ChevronDownIcon
						class="pointer-events-none absolute top-1/2 end-1.5 size-4 -translate-y-1/2 text-ink-500 @max-[17rem]:end-1 @max-[17rem]:size-3.5"
						aria-hidden="true"
					/>
				</span>
				<span class="relative flex flex-none">
					<Calendar.YearSelect
						years={yearItems}
						aria-label={messages.yearSelect}
						data-testid="date-calendar-year"
						class={cn(
							controlH,
							'w-[calc(4ch+2.25rem)] @max-[17rem]:w-[calc(4ch+2rem)] flex-none appearance-none rounded-control border border-field-edge bg-(--au-field-ground) [background-clip:var(--au-field-ground-clip)] [&_option]:bg-popover pe-6 ps-2 @max-[17rem]:pe-5 text-body transition-[border-color] duration-(--dur-fast) hover:border-field-edge-hover font-bold tabular-nums text-ink-900 focus-visible:focus-ring'
						)}
					/>
					<ChevronDownIcon
						class="pointer-events-none absolute top-1/2 end-1.5 size-4 -translate-y-1/2 text-ink-500 @max-[17rem]:end-1 @max-[17rem]:size-3.5"
						aria-hidden="true"
					/>
				</span>

				<!--
					`child` on purpose: bits-ui sets its own English `aria-label`
					("Previous"/"Next") on the default button and wins over ours, so a
					German screen reader heard two English words in an otherwise German
					dialog. Owning the element keeps the label ours.
				-->
				<Calendar.NextButton>
					{#snippet child({ props })}
						<button
							{...props}
							type="button"
							aria-label={messages.nextMonth}
							class={cn(
								controlH,
								'hit-area grid aspect-square flex-none place-items-center rounded-control border border-button-edge @max-[17rem]:aspect-auto @max-[17rem]:w-9 bg-card text-ink-700 transition-[color,background-color,border-color,scale] duration-(--dur-fast) press-scale [--press-scale:0.96] enabled:hover:bg-secondary focus-visible:focus-ring disabled:border-hairline disabled:cursor-not-allowed disabled:bg-transparent disabled:text-ink-300 forced-colors:disabled:text-[GrayText] forced-colors:disabled:border-[GrayText]'
							)}
						>
							<ChevronRightIcon class="size-4 rtl:-scale-x-100" />
						</button>
					{/snippet}
				</Calendar.NextButton>
			</div>
			</div>

			{#each months as month (month.value.toString())}
				<Calendar.Grid class="w-full border-collapse select-none">
					<Calendar.GridHead>
						<Calendar.GridRow class="grid grid-cols-7 gap-[2px]">
							{#each weekdays as weekday (weekday)}
								<Calendar.HeadCell
									class="pt-1 pb-1.5 text-center text-micro font-bold tracking-[0.04em] text-ink-500"
								>
									{weekday.slice(0, 2)}
								</Calendar.HeadCell>
							{/each}
						</Calendar.GridRow>
					</Calendar.GridHead>
					<Calendar.GridBody onpointerleave={marks ? () => (pointed = '') : undefined}>
						{#each month.weeks as week, weekIndex (weekIndex)}
							<Calendar.GridRow class="grid grid-cols-7 gap-[2px]">
								{#each week as date, column (date.toString())}
									<Calendar.Cell {date} month={month.value} class={cn('group relative p-0 text-center', bandClass(date.toString(), column))}>
										<Calendar.Day
											onclick={() => explain(date.toString())}
											onfocus={() => explain(date.toString())}
											onkeydown={(e: KeyboardEvent) => pageKey(e, date)}
											onpointerenter={marks
												? (e: PointerEvent) => {
														if (e.pointerType === 'mouse') pointed = isUnavailable(date) ? '' : date.toString();
													}
												: undefined}
											aria-describedby={month.value.month === date.month ? dayWords(date.toString()) : undefined}
											data-testid="date-calendar-day-{date.toString()}"
											data-cal-today={date.toString() === todayIso ? '' : undefined}
											aria-hidden={month.value.month !== date.month ? 'true' : undefined}
											tabindex={month.value.month !== date.month ? -1 : undefined}
											class={cn(
												'grid h-[var(--cal-cell)] w-full place-items-center rounded-control font-semibold tabular-nums transition-colors duration-(--dur-fast)',
												'border-[1.5px] border-transparent',
												'bg-transparent text-ink-900',
												gridFontClass,
												// S6: an all-outside sixth week used to render as a blank 76-88px band.
											// `fixedWeeks` stays (the board must not change height between
											// months), so the foreign days are SHOWN instead — quiet ink-300,
											// unreachable, and out of the accessibility tree entirely.
											'data-[outside-month]:pointer-events-none data-[outside-month]:text-ink-300 data-[outside-month]:font-normal',
												'data-unavailable:cursor-default data-unavailable:font-normal data-unavailable:text-ink-500',
												'not-data-unavailable:not-data-selected:hover:bg-secondary',
												'data-selected:border-primary-strong data-selected:bg-primary-strong data-selected:font-bold data-selected:text-primary-foreground',
												'data-cal-today:not-data-selected:border-ink-500',
												// Chosen and out of bounds: the fill keeps its figure. Chosen in the
												// neighbouring month: as quiet as the days around it.
												'data-selected:data-unavailable:text-primary-foreground',
												'data-selected:data-[outside-month]:border-transparent data-selected:data-[outside-month]:bg-transparent data-selected:data-[outside-month]:font-normal data-selected:data-[outside-month]:text-ink-300',
												'focus-visible:focus-ring',
												// Forced colours replace every fill and edge, and a transparent
												// border is still painted: all 42 days became identical boxes,
												// the selected day and today included. The day
												// opts out of forcing and names the system pair for each state:
												// Canvas edge at rest, CanvasText for today, Highlight for the
												// selection, GrayText for days that cannot be picked.
												'forced-colors:forced-color-adjust-none forced-colors:border-[Canvas] forced-colors:bg-[Canvas] forced-colors:text-[CanvasText]',
												'forced-colors:not-data-unavailable:hover:border-[Highlight] forced-colors:not-data-unavailable:not-data-selected:hover:bg-[Canvas]',
												'forced-colors:data-[outside-month]:text-[GrayText] forced-colors:data-unavailable:text-[GrayText]',
												'forced-colors:data-cal-today:not-data-selected:border-[CanvasText]',
												'forced-colors:data-selected:border-[Highlight] forced-colors:data-selected:bg-[Highlight] forced-colors:data-selected:text-[HighlightText]',
												'forced-colors:data-selected:data-unavailable:text-[HighlightText]',
												'forced-colors:data-selected:data-[outside-month]:border-[Canvas] forced-colors:data-selected:data-[outside-month]:bg-[Canvas] forced-colors:data-selected:data-[outside-month]:text-[GrayText]',
												month.value.month === date.month && dayClass(date.toString())
											)}
										/>
										{#if isUnavailable(date)}
											<span
												role="tooltip"
												class={cn(
													// Two lines rather than one long strip: `nowrap` ran a full
													// sentence off the board in the last columns and off the
													// viewport at the right edge.
													'pointer-events-none absolute top-full z-20 hidden w-max max-w-[200px] translate-y-1 rounded-inner bg-ink-900 px-2.5 py-1.5 text-meta leading-snug font-semibold text-background shadow-elev-3',
													// hover / focus-VISIBLE only. `focus-within` held it open
													// after a click, so hovering a second day showed two.
													'[@media(pointer:fine)]:group-hover:block [@media(pointer:fine)]:group-focus-visible:block',
													// Edge columns anchor INWARD, the rest centre. A centred
													// tooltip is far wider than its ~46px cell, so it overhangs on
													// BOTH sides: the right edge was caught first, and Monday hung
													// 64px past the left board edge for exactly the same reason.
													edgeAnchor(date) ?? 'left-1/2 -translate-x-1/2'
												)}
											>
												{boundSentence(date.toString())}
											</span>
										{/if}
									</Calendar.Cell>
								{/each}
							</Calendar.GridRow>
						{/each}
					</Calendar.GridBody>
				</Calendar.Grid>
			{/each}
		{/snippet}
	</Calendar.Root>

	{#if marks}
		<span id="{uid}-start" hidden>{marks.words.start}</span>
		<span id="{uid}-end" hidden>{marks.words.end}</span>
		<span id="{uid}-inside" hidden>{marks.words.inside}</span>
	{/if}

	<!--
		The note line. Its height is RESERVED, so speaking does not resize the
		calendar under the reader's finger. Empty until someone touches a day the
		bounds exclude, then it says exactly what the field would have said.
		`aria-live` because the day stays focusable — a keyboard user lands on it
		and hears the reason. On a mouse the same sentence also appears as a
		tooltip; on touch, where there is no hover, this line is the whole of it.
	-->
	<p
		class={cn(
			'flex items-start gap-1.5 font-semibold text-severity-critical-text',
			(monthHasBound || note !== '') && 'mt-2',
			noteMin
		)}
		data-testid="date-calendar-note"
		aria-live="polite"
	>
		{#if note !== ''}
			<CircleAlertIcon class="mt-0.5 size-3.5 flex-none" aria-hidden="true" />
			<span>{note}</span>
		{/if}
	</p>

	<!-- No chips and nothing to clear: no foot, so no empty band under the weeks. -->
	{#if (picks.length > 0 && quickPlace === 'foot') || value !== ''}
	<div class="mt-2.5 flex flex-wrap items-center gap-2" data-slot="date-calendar-foot">
		{#if quickPlace === 'foot'}{@render quickButtons()}{/if}
		{#if value !== ''}
			<button
				type="button"
				onclick={() => onselect('')}
				data-testid="date-calendar-clear"
				class={cn(
					controlH,
					'flex items-center rounded-full border border-button-edge bg-background px-3.5 text-body font-semibold text-ink-700 transition-colors duration-(--dur-fast) hover:bg-secondary hover:text-ink-900 focus-visible:focus-ring'
				)}
			>
				{messages.clearDate}
			</button>
		{/if}
	</div>
	{/if}
</div>

<script lang="ts" module>
	import type { Component } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { PeriodUnit } from "../../../engines/date/period.js";
	import type { Tone } from "../../../styles/tone.js";
	import type { Named, WithElementRef } from "../../../utils.js";
	import type { PopoverContentProps } from "../popover/index.js";
	import type { PeriodPickerMessages } from "./messages.js";
	import type { PeriodPickerLook } from "./period-picker-look.js";

	/** How a period stands: a tone, its word, and a glyph of its own where the tone's does not fit (a lock). */
	export interface PeriodStatus {
		tone: Tone;
		label: string;
		icon?: Component;
	}

	/** `fit` is as wide as its longest period, `fill` takes the row. */
	export type PeriodPickerLayout = "fit" | "fill";

	/** What the surface with the list takes: the Popover's own attributes and options. */
	export type PeriodPickerContentProps = Partial<Omit<PopoverContentProps, "children" | "child">>;

	export type PeriodPickerProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "aria-label" | "aria-labelledby">
	> &
		Named & {
			/** The period: `2026-03`, `2026-Q1` or `2026`. `null` shows the current one, or everything where there is an `allLabel`. */
			value?: string | null;
			/** Called with the new period after a person changed it; `null` for everything. Not with `getHref`, where the page sets `value`. */
			onValueChange?: (value: string | null) => void;
			/** Whether the list is shown. */
			open?: boolean;
			/** Called after the list opened or closed. */
			onOpenChange?: (open: boolean) => void;
			/** What one step is: `month` (default), `quarter` or `year`. */
			unit?: PeriodUnit;
			/** The first period on offer, in any unit; without it there is no start. */
			min?: string;
			/** The last period on offer, in any unit; without it the future is on offer too. */
			max?: string;
			/** How a period stands: a glyph in the control and in the list, its word read out and, where there is room, shown. */
			getStatus?: (period: string) => PeriodStatus | undefined;
			/** Whether a period is off; a string is the reason, which the list shows. */
			getDisabled?: (period: string) => boolean | string;
			/** Adds the choice of everything (`value` is `null`) under this name. */
			allLabel?: string;
			/** Makes the steps and the choices links; `null` asks for the address of everything. The page they load sets `value`; pass `pending` while it is on its way. */
			getHref?: (period: string | null) => string;
			/** `fit` (default) is as wide as the longest period of the unit; `fill` takes the row, with the steps at both ends. */
			layout?: PeriodPickerLayout;
			/** The name the period is sent under with a form, such as one that writes the address of the page. */
			name?: string;
			/** The id of the form it belongs to, when it stands outside of it. */
			form?: string;
			disabled?: boolean;
			/** The page for the new period is on its way: a spinner takes the chevron's place, the steps still work. With `getHref` the label waits for it too: when it ends without the asked period, the label goes back to `value`. */
			pending?: boolean;
			/** The period itself is not known yet: a placeholder at the size of the label. */
			loading?: boolean;
			/** Attributes and options of the surface that holds the list, such as `presentation`. */
			contentProps?: PeriodPickerContentProps;
			/** Overrides the component's own words. */
			messages?: Partial<PeriodPickerMessages>;
			/**
			 * Overrides {@link PERIOD_PICKER_LOOK} (the specimens show every look).
			 * @studio
			 */
			look?: PeriodPickerLook;
		};
</script>

<script lang="ts">
	/**
	 * @component
	 * PeriodPicker: the month, quarter or year a whole screen looks at. One
	 * control with a step back, the period and a step forward. It is as wide as
	 * the longest period of its unit, so a step never moves under the pointer.
	 * The label opens the jump: a year of months or quarters, or a list of years.
	 */
	import { DEV } from "esm-env";
	import { flushSync, tick, untrack } from "svelte";
	import ChevronDown from "@lucide/svelte/icons/chevron-down";
	import ChevronLeft from "@lucide/svelte/icons/chevron-left";
	import ChevronRight from "@lucide/svelte/icons/chevron-right";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import { announce } from "../../../a11y/announce.js";
	import {
		formatPeriod,
		parsePeriod,
		periodOf,
		periodRange,
		periodsOfYear,
		shiftPeriod,
	} from "../../../engines/date/period.js";
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { onFormReset } from "../_shared/form-reset.js";
	import { commonMessages } from "../_shared/common-messages.js";
	import { BUSY_DELAY_MS } from "../_shared/timing.js";
	import { toneIcon, toneVar } from "../_shared/tone.js";
	import { warnOnce } from "../dialog/context.js";
	import * as Popover from "../popover/index.js";
	import { Toggletip } from "../toggletip/index.js";
	import { periodPickerMessages } from "./messages.js";
	import { PERIOD_PICKER_LOOK } from "./period-picker-look.js";

	let {
		ref = $bindable(null),
		class: className,
		value = $bindable(null),
		onValueChange,
		open = $bindable(false),
		onOpenChange,
		unit = "month",
		min,
		max,
		getStatus,
		getDisabled,
		allLabel,
		getHref,
		layout = "fit",
		name: field,
		form,
		disabled = false,
		pending = false,
		loading = false,
		contentProps,
		messages,
		look = PERIOD_PICKER_LOOK,
		...rest
	}: PeriodPickerProps = $props();

	const uid = $props.id();
	const aurora = useAurora();
	const t = useMessages(periodPickerMessages, () => messages);
	const common = useMessages(commonMessages);

	// ── which period ────────────────────────────────────────────────────────
	/** `text` in this picker's unit: a month's quarter, a year's first or last month. */
	const inUnit = (text: string | null | undefined, edge: "start" | "end") =>
		text && parsePeriod(text) ? periodOf(periodRange(text)[edge], unit) : undefined;
	const yearOf = (period: string) => Number(period.slice(0, 4));

	const first = $derived(inUnit(min, "start"));
	const last = $derived(inUnit(max, "end"));
	const clamp = (period: string) =>
		first && period < first ? first : last && period > last ? last : period;
	/** Counts the times today was read again: a page left open overnight has a new one. */
	let clock = $state(0);
	const current = $derived.by(() => {
		void clock;
		return periodOf(aurora.today(), unit);
	});

	/** With links: the period that was asked for and that `value` does not name yet. */
	let requested = $state.raw<{ to: string | null; say: boolean } | null>(null);
	const at = $derived(requested ? requested.to : (value ?? null));
	const all = $derived(allLabel !== undefined && at === null);
	const shown = $derived(inUnit(at, "start") ?? clamp(current));

	if (DEV) {
		$effect(() => {
			if (value && !parsePeriod(value))
				warnOnce(`Aurora: PeriodPicker cannot read the value "${value}": write 2026-03, 2026-Q1 or 2026.`);
		});
	}

	const name = (period: string, form: "full" | "short" = "full") =>
		formatPeriod(period, aurora.locale, { form, quarter: t.quarter, quarterShort: t.quarterShort });
	const spoken = (period: string) => {
		const status = getStatus?.(period);
		return status ? t.withStatus({ period: name(period), status: status.label }) : name(period);
	};
	/** A choice's name says which one today is in; the control's own name does not. */
	const spokenChoice = (period: string) =>
		period === current ? t.withToday({ period: spoken(period), unit }) : spoken(period);
	const isOff = (period: string) => clamp(period) !== period || !!getDisabled?.(period);
	const reasonOf = (period: string) => {
		const off = getDisabled?.(period);
		return typeof off === "string" ? off : "";
	};

	const glyphOf = (s: PeriodStatus) => (s.icon ?? toneIcon[s.tone]) as Component<{ "aria-hidden"?: "true" }>;

	const label = $derived(all ? (allLabel ?? "") : name(shown));
	const spokenLabel = $derived(all ? (allLabel ?? "") : spoken(shown));
	const status = $derived(all ? undefined : getStatus?.(shown));
	/** Every label the control can come to in this year; the widest one sets the width. */
	const sizers = $derived([
		...periodsOfYear(yearOf(shown), unit).map((period) => name(period)),
		...(allLabel === undefined ? [] : [allLabel]),
	]);

	// ── the steps ───────────────────────────────────────────────────────────
	interface Step {
		way: "previous" | "next";
		to: string;
		off: boolean;
		reason: string;
	}
	const STEP_SLOT = { previous: "period-picker-previous", next: "period-picker-next" } as const;
	function stepOf(way: Step["way"]): Step {
		let to = shiftPeriod(shown, way === "previous" ? -1 : 1);
		// From outside the ends a step leads back in, not on.
		if (way === "previous" && last && to > last) to = last;
		if (way === "next" && first && to < first) to = first;
		const past = all || to === shown || clamp(to) !== to;
		const off = disabled || loading || past || isOff(to);
		const end = way === "previous" ? t.noEarlier : t.noLater;
		return { way, to, off, reason: !off || disabled || loading ? "" : past ? end : reasonOf(to) };
	}
	const previous = $derived(stepOf("previous"));
	const next = $derived(stepOf("next"));
	/** The step whose reason is shown. */
	let told = $state<Step["way"] | null>(null);
	const telling = (step: Step) => told === step.way && step.reason !== "";
	$effect.pre(() => {
		void shown;
		told = null;
	});

	/** Writes the value the user chose; false when the caller refused it. */
	function pick(to: string | null): boolean {
		const before = value;
		value = to; // a function binding may refuse: read it back
		if (value === before) return false;
		onValueChange?.(value);
		void tick().then(() => {
			for (const type of ["input", "change"]) standIn?.dispatchEvent(new Event(type, { bubbles: true }));
		});
		return true;
	}

	/** Carries the value into a form, when it has a `name`. */
	let standIn = $state<HTMLInputElement | null>(null);
	const initial = untrack(() => value);
	$effect(() => {
		const owner = standIn?.form;
		if (!owner) return;
		return onFormReset(
			owner,
			() => value,
			(before) => {
				// With links the address holds the period, and a reset does not change it.
				if (!getHref && value === before) value = initial;
			},
		);
	});

	/** A click that leaves the page to this tab: not one that opens another. */
	const plain = (e: MouseEvent) =>
		!e.defaultPrevented && e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey;

	/** Time for a router that took a click to set `pending`. */
	const SETTLE_MS = 100;
	/** Shows the period a link leads to until `value` names it. `say`: read it out then. */
	function request(e: MouseEvent, to: string | null, say: boolean) {
		// After the click: the browser and the router still read the pressed
		// link's address, and a step's address changes with the shown period.
		setTimeout(() => {
			const mine = (requested = { to, say });
			if (!e.defaultPrevented) return;
			// The page took the click: a router, which is then `pending`, or a
			// guard that keeps the person here.
			setTimeout(() => {
				if (requested === mine && !pending) requested = null;
			}, SETTLE_MS);
		});
	}
	let answered = untrack(() => value ?? null);
	let waited = untrack(() => pending);
	$effect(() => {
		const now = value ?? null;
		const waiting = pending;
		const asked = requested;
		untrack(() => {
			const moved = now !== answered;
			const ended = waited && !waiting;
			answered = now;
			waited = waiting;
			if (!asked) return;
			if ((inUnit(now, "start") ?? now) === asked.to) {
				requested = null;
				if (asked.say) announce(spokenLabel, { from: ref });
			} else if (ended || (moved && !waiting)) requested = null;
		});
	});

	function onStep(e: MouseEvent, way: Step["way"], tell: unknown) {
		if (at === null && !all) {
			clock += 1;
			// The browser follows the address the link has after this handler.
			if (getHref) flushSync();
		}
		const step = way === "previous" ? previous : next;
		if (step.off) {
			e.preventDefault();
			(tell as ((e: MouseEvent) => void) | undefined)?.(e);
			return;
		}
		if (getHref) {
			if (plain(e)) request(e, step.to, true);
			return;
		}
		// The focus stays on the step, so the new period is said. After a choice
		// in the list the focused label says it.
		if (pick(step.to) && value === step.to) announce(spokenLabel, { from: ref });
	}

	// ── waiting ─────────────────────────────────────────────────────────────
	let busy = $state(false);
	$effect(() => {
		if (!pending) return;
		const timer = setTimeout(() => (busy = true), BUSY_DELAY_MS);
		return () => {
			clearTimeout(timer);
			busy = false;
		};
	});

	// ── the jump ────────────────────────────────────────────────────────────
	const COLUMNS: Record<PeriodUnit, number> = { month: 3, quarter: 2, year: 1 };
	/** Rows PageUp and PageDown pass in the list of years: what is in view. */
	const YEAR_PAGE = 8;

	/** The period the keyboard is on; the list shows its year. */
	let active = $state(untrack(() => shown));
	/** Settled as the list opens, so the foot holds still while it closes. */
	let offerCurrent = $state(false);
	let note = $state("");
	let grid = $state<HTMLElement | null>(null);

	$effect.pre(() => {
		if (!open) return;
		untrack(() => {
			clock += 1;
			active = clamp(shown);
			offerCurrent = (all || current !== shown) && !isOff(current);
			note = "";
		});
	});

	/** `active` in the unit of now, should the unit change under it. */
	const cursor = $derived(inUnit(active, "start") ?? shown);
	const year = $derived(yearOf(cursor));
	/** Newest first: ten years back and one ahead where no end is named. */
	const years = $derived.by(() => {
		const to = last ? yearOf(last) : Math.min(9999, Math.max(yearOf(current), yearOf(shown)) + 1);
		const from = first ? yearOf(first) : Math.max(1, Math.min(yearOf(current), yearOf(shown), to) - 10);
		return Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => periodsOfYear(to - i, "year")[0]!);
	});
	const list = $derived(unit === "year" ? years : periodsOfYear(year, unit));
	const rows = $derived(
		Array.from({ length: Math.ceil(list.length / COLUMNS[unit]) }, (_, row) =>
			list.slice(row * COLUMNS[unit], (row + 1) * COLUMNS[unit]),
		),
	);

	const cellOf = (period: string) =>
		grid?.querySelector<HTMLElement>(`[data-period="${period}"]`) ?? null;

	function setOpen(to: boolean) {
		if (open === to) return;
		open = to; // a function binding may refuse: read it back
		if (open === to) onOpenChange?.(to);
	}
	function onTriggerKeydown(e: KeyboardEvent) {
		if (e.key !== "ArrowDown" || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		e.preventDefault();
		setOpen(true);
	}

	function choose(e: MouseEvent, to: string | null) {
		if (to !== null && isOff(to)) {
			e.preventDefault();
			note = reasonOf(to);
			if (note) announce(note, { from: grid });
			return;
		}
		if (getHref) {
			if (!plain(e)) return;
			request(e, to, false);
			setOpen(false);
			return;
		}
		pick(to);
		setOpen(false);
	}

	async function onGridKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
		if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
		const columns = COLUMNS[unit];
		const at = list.indexOf(cursor);
		let to: string | undefined;
		if (unit === "year") {
			const by = (
				{
					ArrowDown: 1,
					ArrowUp: -1,
					PageDown: YEAR_PAGE,
					PageUp: -YEAR_PAGE,
					Home: -list.length,
					End: list.length,
				} as Record<string, number | undefined>
			)[e.key];
			if (by === undefined) return;
			to = list[Math.min(Math.max(at + by, 0), list.length - 1)];
		} else {
			const forward = getComputedStyle(e.currentTarget).direction === "rtl" ? -1 : 1;
			const by = (
				{
					ArrowRight: forward,
					ArrowLeft: -forward,
					ArrowDown: columns,
					ArrowUp: -columns,
					PageDown: list.length,
					PageUp: -list.length,
					Home: -(at % columns),
					End: columns - 1 - (at % columns),
				} as Record<string, number | undefined>
			)[e.key];
			if (by === undefined) return;
			to = clamp(shiftPeriod(cursor, by));
		}
		e.preventDefault();
		if (to === undefined) return;
		active = to;
		await tick();
		cellOf(to)?.focus();
	}

	/** Whether the year `by` years on has nothing to offer. */
	const yearOff = (by: number) =>
		year + by < 1 ||
		year + by > 9999 ||
		(!!first && year + by < yearOf(first)) ||
		(!!last && year + by > yearOf(last));
	function turnYear(by: number) {
		if (yearOff(by)) return;
		active = clamp(shiftPeriod(cursor, by * list.length));
		note = "";
		announce(name(String(year).padStart(4, "0")), { from: grid });
	}

	// The list of years opens with the chosen one in the middle. The Popover
	// puts focus there without scrolling.
	$effect(() => {
		const box = grid;
		if (!box) return;
		untrack(() => {
			const scroller =
				unit === "year"
					? box.closest<HTMLElement>('[data-slot="popover-body"], [data-slot="sheet-body"]')
					: null;
			const cell = cellOf(cursor);
			if (!scroller || !cell) return;
			const view = scroller.getBoundingClientRect();
			const at = cell.getBoundingClientRect();
			scroller.scrollTop += at.top - view.top - (view.height - at.height) / 2;
		});
	});
</script>

{#snippet glyph(s: PeriodStatus)}
	{@const Glyph = glyphOf(s)}
	<Glyph aria-hidden="true" />
{/snippet}

{#snippet stepCell(step: Step)}
	{@const Icon = step.way === "previous" ? ChevronLeft : ChevronRight}
	{@const reasonId = step.reason ? `${uid}-${step.way}` : undefined}
	{@const text = step.way === "previous" ? t.previous({ unit }) : t.next({ unit })}
	<!-- The Toggletip shows the reason to a press; a step that leads on takes nothing from it but its place. -->
	<Toggletip
		class="contents"
		align="center"
		aria-label={text}
		bind:open={() => telling(step), (to) => (told = to && step.reason ? step.way : null)}
	>
		{#snippet child({ props })}
			{@const { onclick: tell, onkeydown, "aria-expanded": expanded, "aria-controls": controls, "data-state": _, ...anchor } = props}
			{@const attrs = {
				...anchor,
				"data-slot": STEP_SLOT[step.way],
				"aria-expanded": step.reason ? (expanded as boolean | undefined) : undefined,
				"aria-controls": step.reason ? (controls as string | undefined) : undefined,
				"aria-disabled": step.off ? ("true" as const) : undefined,
				"aria-describedby": reasonId,
				title: step.reason || undefined,
				onclick: (e: MouseEvent) => onStep(e, step.way, tell),
				onkeydown: step.reason ? (onkeydown as (e: KeyboardEvent) => void) : undefined,
			}}
			{#if getHref}
				<!-- Without an address it stays the same element, so focus stays on it at an end. -->
				<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
				<a
					{...attrs}
					class="cell step hit-area press-scale"
					href={step.off ? undefined : getHref(step.to)}
					role={step.off ? "link" : undefined}
					tabindex={step.off && !disabled ? 0 : undefined}><Icon aria-hidden="true" class="rtl:-scale-x-100" /></a
				>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			{:else}
				<button {...attrs} type="button" class="cell step hit-area press-scale" {disabled}
					><Icon aria-hidden="true" class="rtl:-scale-x-100" /></button
				>
			{/if}
		{/snippet}
		{step.reason}
	</Toggletip>
	{#if reasonId}<span id={reasonId} hidden>{step.reason}</span>{/if}
{/snippet}

{#snippet choiceBody(period: string)}
	{@const s = getStatus?.(period)}
	<span class="choice-name">{name(period, "short")}</span>
	{#if s}
		<span class="choice-status" style:--_tone={toneVar(s.tone, "dot")}>
			{#if unit === "year"}<span class="choice-word">{s.label}</span>{/if}
			{@render glyph(s)}
		</span>
	{/if}
{/snippet}

{#snippet choice(period: string)}
	{@const off = isOff(period)}
	{@const reason = off ? reasonOf(period) : ""}
	{@const selected = !all && period === shown}
	{@const attrs = {
		"data-slot": "period-picker-choice",
		"data-period": period,
		"data-selected": selected ? "" : undefined,
		"data-current": period === current ? "" : undefined,
		"aria-label": spokenChoice(period),
		"aria-current": selected ? ("true" as const) : undefined,
		"aria-describedby": reason ? `${uid}-${period}` : undefined,
		"aria-disabled": off ? ("true" as const) : undefined,
		onclick: (e: MouseEvent) => choose(e, period),
		onfocus: () => {
			active = period;
			note = reasonOf(period);
		},
	}}
	{#if getHref}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
		<a
			{...attrs}
			class="choice"
			href={off ? undefined : getHref(period)}
			role={off ? "link" : undefined}
			tabindex={period === cursor ? 0 : -1}>{@render choiceBody(period)}</a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<button {...attrs} type="button" class="choice" tabindex={period === cursor ? 0 : -1}>{@render choiceBody(period)}</button>
	{/if}
	{#if reason}<span id="{uid}-{period}" hidden>{reason}</span>{/if}
{/snippet}

{#snippet yearStep(by: -1 | 1)}
	{@const Icon = by < 0 ? ChevronLeft : ChevronRight}
	<button
		type="button"
		data-slot={by < 0 ? "period-picker-year-previous" : "period-picker-year-next"}
		class="year-step hit-area press-scale"
		aria-disabled={yearOff(by) ? "true" : undefined}
		aria-label={by < 0 ? t.previous({ unit: "year" }) : t.next({ unit: "year" })}
		onclick={() => turnYear(by)}><Icon aria-hidden="true" class="rtl:-scale-x-100" /></button
	>
{/snippet}

{#snippet footEntry(to: string | null, text: string, selected: boolean)}
	{#if getHref}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- the caller's href, base path included -->
		<a
			data-slot={to === null ? "period-picker-all" : "period-picker-current"}
			class="foot-entry"
			data-selected={selected ? "" : undefined}
			aria-current={selected ? "true" : undefined}
			href={getHref(to)}
			onclick={(e) => choose(e, to)}>{text}</a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<button
			type="button"
			data-slot={to === null ? "period-picker-all" : "period-picker-current"}
			class="foot-entry"
			data-selected={selected ? "" : undefined}
			aria-current={selected ? "true" : undefined}
			onclick={(e) => choose(e, to)}>{text}</button
		>
	{/if}
{/snippet}

{#snippet jump()}
	<Popover.Root bind:open {onOpenChange}>
		<Popover.Trigger disabled={disabled || loading} onkeydown={onTriggerKeydown}>
			{#snippet child({ props })}
				<button
					{...props}
					data-slot="period-picker-trigger"
					class="cell trigger hit-area"
					aria-label={loading ? common.loading : spokenLabel}
				>
					<!-- Room for the glyph in every period, so an open month is as wide as a closed one. -->
					{#if getStatus || layout === "fill"}
						<span data-slot="period-picker-status" class="status">
							{#if status && !loading}
								{@render glyph(status)}
								{#if look === "joined" && layout === "fill"}<span class="word">{status.label}</span>{/if}
							{/if}
						</span>
					{/if}
					<span class="text">
						<span data-slot="period-picker-label" class="label">
							{#each sizers as text, i (i)}<span class="sizer" aria-hidden="true">{text}</span>{/each}
							<span class="shown">{label}</span>
							{#if loading}<span class="wait" aria-hidden="true"></span>{/if}
						</span>
						<!-- Its line stays in a period without a status, so the row keeps its height. -->
						{#if look === "caption" && getStatus}<span class="caption">{(!loading && status?.label) || "\u00a0"}</span>{/if}
					</span>
					<span class="open-mark">
						{#if busy}
							<LoaderCircle aria-hidden="true" class="motion-safe:animate-spin motion-reduce:animate-pulse" />
						{:else}
							<ChevronDown aria-hidden="true" />
						{/if}
					</span>
				</button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content align="center" size={unit === "month" ? "md" : "sm"} initialFocus={() => cellOf(cursor)} {...contentProps}>
			<Popover.Header>
				<Popover.Title>{t.choose({ unit })}</Popover.Title>
			</Popover.Header>
			<Popover.Body class={unit === "year" ? "max-h-[calc(var(--au-option-h)*8.5)]" : undefined}>
				{#if unit !== "year"}
					<div class="year">
						{@render yearStep(-1)}
						<span id="{uid}-year" data-slot="period-picker-year">{name(String(year).padStart(4, "0"))}</span>
						{@render yearStep(1)}
					</div>
				{/if}
				<div
					bind:this={grid}
					data-slot="period-picker-grid"
					data-unit={unit}
					class="grid-box"
					role="grid"
					tabindex="-1"
					aria-label={unit === "year" ? t.choose({ unit }) : undefined}
					aria-labelledby={unit === "year" ? undefined : `${uid}-year`}
					onkeydown={onGridKeydown}
				>
					{#each rows as row (row[0])}
						<div class="grid-row" role="row">
							{#each row as period (period)}
								<div class="grid-cell" role="gridcell">{@render choice(period)}</div>
							{/each}
						</div>
					{/each}
				</div>
				{#if getDisabled}
					<!-- Its line is kept from the start: the reason moves nothing under the finger. -->
					<p data-slot="period-picker-note" class="note">{note}</p>
				{/if}
			</Popover.Body>
			{#if offerCurrent || allLabel !== undefined}
				<Popover.Footer>
					{#if allLabel !== undefined}{@render footEntry(null, allLabel, all)}{/if}
					{#if offerCurrent}{@render footEntry(current, t.current({ unit }), false)}{/if}
				</Popover.Footer>
			{/if}
		</Popover.Content>
	</Popover.Root>
{/snippet}

<!-- A page the browser takes back from its cache was left for the asked period, and shows its own again. -->
<svelte:window onpageshow={(e) => e.persisted && (requested = null)} />

<div
	bind:this={ref}
	role="group"
	data-slot="period-picker"
	data-unit={unit}
	data-layout={layout}
	data-look={look}
	data-pending={pending ? "" : undefined}
	data-loading={loading ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	aria-busy={pending || loading ? "true" : undefined}
	class={cn("period-picker", className)}
	{...rest}
>
	{#if look === "split"}
		{@render jump()}
		{@render stepCell(previous)}
		{@render stepCell(next)}
	{:else}
		{@render stepCell(previous)}
		{@render jump()}
		{@render stepCell(next)}
	{/if}
	{#if field}
		<input bind:this={standIn} type="hidden" data-slot="period-picker-stand-in" name={field} {form} disabled={disabled || loading} value={all ? "" : shown} />
	{/if}
</div>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* ── the frame: a neutral button that holds three cells ─────────────
		   Edge, ground and depth are the secondary Button's own roles, so what an
		   app picks for its buttons holds here. */
		.period-picker {
			--_ground: var(--au-button-secondary-ground, var(--au-surface-raised));
			--_hover: var(--au-button-secondary-ground-hover, color-mix(in oklch, var(--_ground), var(--au-ink-1) 6%));
			--_press: var(--au-button-secondary-ground-press, color-mix(in oklch, var(--_ground), var(--au-ink-1) 10%));
			--_row: var(--au-control-h-row);
			position: relative;
			display: inline-flex;
			align-items: stretch;
			box-sizing: border-box;
			max-inline-size: 100%;
			min-block-size: var(--_row);
			padding: 2px;
			border: 1px solid var(--au-button-edge);
			border-radius: var(--au-radius-control);
			background-color: var(--_ground);
			background-image: var(--au-button-secondary-face, none);
			background-origin: border-box;
			box-shadow: var(--au-button-secondary-elev, 0 0 #0000);
			color: var(--au-ink-1);
			font-size: 0.875rem;
			line-height: 1.25;
			vertical-align: middle;
		}
		.period-picker[data-layout="fill"] {
			display: flex;
			inline-size: 100%;
			container: period-picker / inline-size;
		}
		.period-picker[data-disabled] {
			border-color: var(--au-disabled-edge);
			background: var(--au-disabled-fill);
			box-shadow: none;
			color: var(--au-ink-3);
		}

		.cell {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			box-sizing: border-box;
			min-inline-size: 0;
			margin: 0;
			border: 0;
			border-radius: var(--au-radius-inner);
			background-color: transparent;
			color: inherit;
			font: inherit;
			text-decoration: none;
			user-select: none;
			-webkit-tap-highlight-color: transparent;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				color var(--dur-fast) var(--ease-out),
				scale var(--dur-fast) var(--ease-out);
		}
		/* The frame's own 3px at the outer end belong to the step: 44px in all under a finger. */
		.step {
			--press-scale: 0.96;
			flex: none;
			inline-size: calc(var(--_row) - 3px);
			color: var(--au-ink-2);
		}
		.trigger {
			flex: 0 1 auto;
			gap: 0.375rem;
			padding-block: 0.125rem;
			padding-inline: 0.5rem;
			font-weight: 500;
			font-variant-numeric: tabular-nums;
		}
		.cell :global(svg),
		.choice :global(svg),
		.year-step :global(svg) {
			display: block;
			flex: none;
			inline-size: 1rem;
			block-size: 1rem;
			stroke-width: 1.75;
		}
		.cell:not(:disabled, [aria-disabled="true"]) {
			cursor: pointer;
		}
		@media (hover: hover) {
			.cell:not(:disabled, [aria-disabled="true"]):hover {
				background-color: var(--_hover);
			}
		}
		.trigger[aria-expanded="true"] {
			background-color: var(--_hover);
		}
		.cell:not(:disabled, [aria-disabled="true"]):active {
			background-color: var(--_press);
		}
		.cell:is(:disabled, [aria-disabled="true"]) {
			cursor: default;
		}
		.step:is(:disabled, [aria-disabled="true"]) {
			color: var(--au-ink-4);
		}
		:is(.cell, .choice, .year-step, .foot-entry):focus-visible {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: -2px;
		}

		/* ── the label: as wide as the widest one ──────────────────────────
		   Every label of the year lies in one grid cell, unseen under the shown
		   one. Nothing is measured, so the server renders the final width. */
		.text {
			display: grid;
			min-inline-size: 0;
			justify-items: center;
		}
		.label {
			position: relative;
			display: grid;
			min-inline-size: 0;
			justify-items: center;
			align-items: center;
			text-align: center;
			text-wrap: balance;
		}
		.sizer,
		.shown {
			grid-area: 1 / 1;
			min-inline-size: 0;
			overflow-wrap: break-word;
		}
		.sizer {
			visibility: hidden;
			pointer-events: none;
		}
		.period-picker[data-loading] .shown {
			visibility: hidden;
		}
		.wait {
			position: absolute;
			inset-block: 0.25rem;
			inset-inline: 0;
			border-radius: var(--au-radius-inner);
			background-color: var(--au-skeleton);
		}
		.status,
		.open-mark {
			display: flex;
			flex: none;
			align-items: center;
			inline-size: 1rem;
			block-size: 1rem;
			color: var(--au-ink-2);
		}
		.open-mark {
			color: var(--au-ink-3);
		}
		.period-picker[data-disabled] :is(.status, .open-mark) {
			color: inherit;
		}
		.word {
			display: none;
		}
		.caption {
			/* Its own words must not widen the control from one period to the next. */
			inline-size: 0;
			min-inline-size: 100%;
			overflow: hidden;
			text-align: center;
			text-overflow: ellipsis;
			white-space: nowrap;
			color: var(--au-ink-2);
			font-size: 0.75rem;
			font-weight: 400;
		}

		/* ── fill: the steps at both ends, the label in the middle ─────────── */
		.period-picker[data-layout="fill"] .trigger {
			display: grid;
			flex: 1 1 0;
			grid-template-columns: minmax(1rem, 1fr) minmax(0, max-content) minmax(1rem, 1fr);
		}
		/* The word stands whole or not at all: one that does not fit beside its
		   glyph falls onto a second line, which is not shown. */
		.period-picker[data-layout="fill"] .status {
			flex-wrap: wrap;
			column-gap: 0.375rem;
			justify-content: end;
			inline-size: 100%;
			block-size: 1.25em;
			overflow: hidden;
			line-height: 1.25;
		}
		.period-picker[data-layout="fill"] .status > :global(svg) {
			block-size: 1.25em;
		}
		@container period-picker (width >= 16rem) {
			.word {
				display: block;
				white-space: nowrap;
			}
		}

		/* ── split: a bare label, two quiet steps ──────────────────────────── */
		.period-picker[data-look="split"] {
			gap: 0.125rem;
			padding: 0;
			border-color: transparent;
			background: none;
			box-shadow: none;
			--_ground: var(--au-surface);
			--_hover: color-mix(in oklch, var(--_ground), var(--au-ink-1) 6%);
			--_press: color-mix(in oklch, var(--_ground), var(--au-ink-1) 10%);
		}
		.period-picker[data-look="split"] .trigger {
			padding-inline-start: 0;
			font-size: 1.125rem;
			font-weight: 600;
			letter-spacing: -0.01em;
		}
		.period-picker[data-look="split"] .label {
			justify-items: start;
			text-align: start;
		}
		.period-picker[data-look="split"] .step {
			inline-size: var(--_row);
		}

		/* ── the jump ──────────────────────────────────────────────────────── */
		.year {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 0.5rem;
			color: var(--au-ink-1);
			font-size: 0.875rem;
			font-weight: 600;
			font-variant-numeric: tabular-nums;
		}
		.year-step {
			display: grid;
			flex: none;
			place-items: center;
			inline-size: var(--au-option-h);
			block-size: var(--au-option-h);
			padding: 0;
			border: 0;
			border-radius: var(--au-radius-control);
			background: transparent;
			color: var(--au-ink-2);
			--press-scale: 0.96;
			transition:
				background-color var(--dur-fast) var(--ease-out),
				scale var(--dur-fast) var(--ease-out);
		}
		.year-step[aria-disabled="true"] {
			color: var(--au-ink-4);
		}
		.grid-box,
		.grid-row {
			display: grid;
			gap: 0.25rem;
		}
		.grid-box:focus-visible {
			outline: none;
		}
		.grid-box[data-unit="month"] > .grid-row {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
		.grid-box[data-unit="quarter"] > .grid-row {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.grid-box[data-unit="year"] {
			gap: 0;
		}
		.grid-cell {
			display: grid;
			min-inline-size: 0;
		}
		/* The name in the middle of the cell, the glyph after it: a mark moves no name. */
		.choice {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
			align-items: center;
			column-gap: 0.25rem;
			box-sizing: border-box;
			inline-size: 100%;
			min-block-size: max(var(--au-option-h), 2.5rem);
			padding: 0.25rem;
			border: 0;
			border-radius: var(--au-radius-control);
			background: transparent;
			color: var(--au-ink-1);
			font: inherit;
			font-size: 0.875rem;
			font-weight: 500;
			font-variant-numeric: tabular-nums;
			text-align: start;
			text-decoration: none;
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		.choice-name {
			position: relative;
			grid-column: 2;
		}
		.choice-status {
			display: flex;
			grid-column: 3;
			align-items: center;
			gap: 0.375rem;
			min-inline-size: 0;
			color: var(--_tone);
		}
		.choice-status :global(svg) {
			inline-size: 0.875rem;
			block-size: 0.875rem;
		}
		.choice-word {
			min-inline-size: 0;
			overflow-wrap: anywhere;
			color: var(--au-ink-2);
			font-size: 0.8125rem;
			font-weight: 400;
		}
		.grid-box[data-unit="year"] .choice {
			grid-template-columns: auto minmax(0, 1fr);
			column-gap: 0.75rem;
			min-block-size: var(--au-option-h);
			padding-inline: 0.75rem;
		}
		.grid-box[data-unit="year"] .choice-name {
			grid-column: 1;
		}
		.grid-box[data-unit="year"] .choice-status {
			grid-column: 2;
			justify-content: end;
			text-align: end;
		}
		/* Where today is: a dot, never a ring, so it cannot be read as chosen. Drawn
		   with a border, which forced colours keep. */
		.choice[data-current] .choice-name::after {
			content: "";
			position: absolute;
			inset-block-start: calc(100% - 1px);
			inset-inline: 0;
			margin-inline: auto;
			box-sizing: border-box;
			inline-size: 4px;
			block-size: 4px;
			border: 2px solid var(--au-ink-3);
			border-radius: 9999px;
		}
		.foot-entry {
			flex: 1 1 0;
			box-sizing: border-box;
			min-block-size: var(--au-option-h);
			padding: 0.25rem 0.75rem;
			border: 0;
			border-radius: var(--au-radius-control);
			background: transparent;
			color: var(--au-ink-2);
			font: inherit;
			font-size: 0.875rem;
			font-weight: 500;
			line-height: 1.25;
			text-align: center;
			text-decoration: none;
			transition: background-color var(--dur-fast) var(--ease-out);
		}
		/* A link is not centred by itself, as a button's text is. */
		a.foot-entry {
			display: grid;
			place-items: center;
		}
		:is(.choice, .year-step, .foot-entry):not([aria-disabled="true"]) {
			cursor: pointer;
		}
		@media (hover: hover) {
			:is(.choice, .year-step, .foot-entry):not([aria-disabled="true"], [data-selected]):hover {
				background: var(--au-state-hover);
			}
		}
		:is(.choice, .year-step, .foot-entry):not([aria-disabled="true"], [data-selected]):active {
			background: var(--au-state-press);
		}
		.choice[aria-disabled="true"] {
			cursor: default;
			color: var(--au-ink-3);
			font-weight: 400;
		}
		:is(.choice, .foot-entry)[data-selected] {
			background: var(--au-selected-tint);
			color: var(--au-selected-text);
			font-weight: 600;
		}
		.note {
			margin: 0;
			min-block-size: 1.4em;
			color: var(--au-ink-2);
			font-size: 0.75rem;
			line-height: 1.4;
		}

		@media (forced-colors: active) {
			.period-picker[data-look="split"] {
				border-color: Canvas;
			}
			.period-picker[data-disabled],
			.step:is(:disabled, [aria-disabled="true"]),
			.year-step[aria-disabled="true"],
			.choice[aria-disabled="true"] {
				color: GrayText;
			}
			.choice-status {
				color: inherit;
			}
			:is(.choice, .foot-entry)[data-selected] {
				forced-color-adjust: none;
				background: Highlight;
				color: HighlightText;
				outline-color: HighlightText;
			}
			.choice[data-selected] :is(.choice-word, .choice-status) {
				color: HighlightText;
			}
			.choice[data-selected][data-current] .choice-name::after {
				border-color: HighlightText;
			}
		}
		/* On paper there is nothing to press: the period and its glyph stay. */
		@media print {
			.step,
			.open-mark {
				visibility: hidden;
			}
		}
	}
</style>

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

	/** `fit` is as wide as its longest period, `fill` takes the row, up to 30rem. */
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
			/** `fit` (default) is as wide as the longest period of the unit; `fill` takes the row, with the steps at both ends: up to 30rem, and in a `Field` or a `FieldGroup` as far as the other fields go. */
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
	import { QUICK_PILL } from "../_shared/quick-pill.js";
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

	/** About how many letters wide a text is; an ideograph counts for almost two. */
	const letters = (text: string) => [...text].reduce((n, c) => n + (c > "\u2e7f" ? 1.7 : 1), 0);
	/** What the longest label and the status word need: the word shows only where both fit. */
	const need = $derived(status ? Math.max(...sizers.map(letters)) + letters(status.label) : 0);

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
	let unwatch: (() => void) | undefined;
	$effect(() => () => unwatch?.());
	/** The page asks whether to leave it (unsaved input): nobody can tell the
	 * answer "stay", so the label goes back to `value` and is right if they do. */
	function watchLeaving() {
		unwatch?.();
		const onLeave = (e: BeforeUnloadEvent) => {
			// After every other listener has had its say, and after the dialog.
			setTimeout(() => {
				// The older way to ask: a text in `returnValue`.
				const asks = e.defaultPrevented || (typeof e.returnValue === "string" && e.returnValue !== "");
				if (asks) requested = null;
			});
		};
		window.addEventListener("beforeunload", onLeave);
		unwatch = () => window.removeEventListener("beforeunload", onLeave);
	}
	/** Shows the period a link leads to until `value` names it. `say`: read it out then. */
	function request(e: MouseEvent, to: string | null, say: boolean) {
		watchLeaving();
		// After the click: the browser and the router still read the pressed
		// link's address, and a step's address changes with the shown period.
		setTimeout(() => {
			const mine = (requested = { to, say });
			if (!e.defaultPrevented) return;
			unwatch?.();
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

	const OPTION = "var(--au-option-h)";
	/** The title, and the foot where there is one: what stands around the scrolling part. */
	const HEAD = "2.75rem";
	const foot = $derived(offerCurrent || allLabel !== undefined ? `(1.75rem + 1px + ${OPTION})` : "0px");
	/**
	 * What the surface never gets lower than: its own height with months or quarters, four of the
	 * years. Without it the surface would shrink into whatever room is left under the control, down
	 * to its title, and never open above. Half the window less the control: one side has that much.
	 */
	const least = $derived.by(() => {
		const end = foot === "0px" ? "1rem + 1px" : "0.25rem";
		const body =
			unit === "year"
				? `${Math.min(years.length, 4)} * ${OPTION}`
				: `${OPTION} + 0.75rem + ${rows.length} * max(${OPTION}, 2.5rem) + ${(rows.length - 1) * 0.25}rem` +
					(getDisabled ? " + 1.8rem" : "");
		return `min(${HEAD} + 0.25rem + ${body} + ${end} + ${foot}, 50dvh - 3rem)`;
	});
	/** The list of years ends in the middle of a row, so it shows that it goes on: eight and a half, or as many as there is room for. Never fewer than `least` keeps room for. */
	const yearRoom = $derived(
		`calc(0.25rem + ${OPTION} / 2 + clamp(4 * ${OPTION}, round(down, ` +
			`var(--bits-popover-content-available-height, 100dvh) - ${HEAD} - ${foot} - 0.25rem - ${OPTION} / 2, ${OPTION}), 8 * ${OPTION}))`,
	);

	const FOOT_ENTRY = `${QUICK_PILL} min-h-(--au-option-h) aria-[current=true]:bg-(--au-selected-tint) aria-[current=true]:text-(--au-selected-text) forced-colors:aria-[current=true]:border-2`;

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
			{@render glyph(s)}
			{#if unit === "year"}<span class="choice-word">{s.label}</span>{/if}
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
			class={FOOT_ENTRY}
			aria-current={selected ? "true" : undefined}
			href={getHref(to)}
			onclick={(e) => choose(e, to)}>{text}</a
		>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{:else}
		<button
			type="button"
			data-slot={to === null ? "period-picker-all" : "period-picker-current"}
			class={FOOT_ENTRY}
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
					<!-- The widest label with room for its marks, unseen: it sets the width. -->
					<span class="room" data-status={getStatus ? "" : undefined} aria-hidden="true">
						{#each sizers as text, i (i)}<span class="sizer">{text}</span>{/each}
					</span>
					<span class="named">
						<span data-slot="period-picker-label" class="label">
							<span class="shown">{label}</span>
							{#if loading}<span class="wait" aria-hidden="true"></span>{/if}
						</span>
						{#if status && !loading}
							<span data-slot="period-picker-status" class="status">
								{@render glyph(status)}
								{#if look === "joined" && layout === "fill"}<span class="word" style:--_letters={need}><span>{status.label}</span></span>{/if}
							</span>
						{/if}
						<span class="open-mark">
							{#if busy}
								<LoaderCircle aria-hidden="true" class="motion-safe:animate-spin motion-reduce:animate-pulse" />
							{:else}
								<ChevronDown aria-hidden="true" />
							{/if}
						</span>
					</span>
				</button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content
			align="center"
			size={unit === "month" ? "md" : "sm"}
			initialFocus={() => cellOf(cursor)}
			{...contentProps}
			class={cn("period-picker-list", contentProps?.class)}
			style="--_least: {least}; {contentProps?.style ?? ''}"
		>
			<Popover.Header>
				<Popover.Title>{t.choose({ unit })}</Popover.Title>
			</Popover.Header>
			<Popover.Body style={unit === "year" ? `max-block-size: ${yearRoom}` : undefined}>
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
					data-opens-at-choice={unit === "year" ? "" : undefined}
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
				<Popover.Footer class="flex-row flex-wrap justify-start">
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
			/* Its own width in a parent that stretches its children too. */
			inline-size: fit-content;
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
			/* In a wide page the two steps stay one control, within reach of each other. */
			max-inline-size: min(100%, 30rem);
			container: period-picker / inline-size;
		}
		/* In a form it ends where the fields above and below it end. */
		:global(:is([data-slot="field"], [data-slot="field-group"])) .period-picker[data-layout="fill"] {
			max-inline-size: 100%;
		}
		.period-picker[data-disabled] {
			border-color: var(--au-button-secondary-edge-off, var(--au-disabled-edge));
			background: var(--au-button-secondary-ground-off, var(--au-disabled-fill));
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
			/* Over the label's edge, so the 44px reach under a finger is whole. */
			z-index: 1;
			flex: none;
			/* Large text on a small screen: the steps give way first, down to 44px with the frame.
			   A row lower than that, under a mouse or in a compact density, keeps its own square. */
			inline-size: clamp(min(41px, var(--_row) - 3px), (100cqi - 10rem) / 2, var(--_row) - 3px);
			color: var(--au-ink-2);
		}
		.trigger {
			/* Where a caller sets a width, the label takes the rest and the steps stay at the ends. */
			display: grid;
			flex: 1 1 auto;
			grid-template-columns: minmax(0, 1fr);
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
		:is(.cell, .choice, .year-step):focus-visible {
			outline: 2px solid var(--au-focus-ring);
			outline-offset: -2px;
		}

		/* ── the label: as wide as the widest one ──────────────────────────
		   Every label of the year lies in one grid cell, unseen under the shown
		   one, with room for the chevron and a status. Nothing is measured, so the
		   server renders the final width. */
		.room,
		.named {
			grid-area: 1 / 1;
			min-inline-size: 0;
			--_mark: calc(1rem + 0.375rem);
		}
		.room {
			display: grid;
			align-items: center;
			padding-inline-end: var(--_mark);
			visibility: hidden;
			pointer-events: none;
		}
		.room[data-status] {
			padding-inline-end: calc(2 * var(--_mark));
		}
		/* The name, its status and the chevron are one group, in the middle. */
		.named {
			display: flex;
			align-items: center;
			justify-content: center;
			gap: 0.375rem;
		}
		.sizer,
		.label {
			min-inline-size: 0;
			overflow-wrap: break-word;
			text-align: center;
			text-wrap: balance;
		}
		.sizer {
			grid-area: 1 / 1;
		}
		.label {
			position: relative;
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
			color: var(--au-ink-2);
		}
		.open-mark {
			color: var(--au-ink-3);
		}
		.period-picker[data-disabled] .status {
			color: inherit;
		}
		/* Off or not known yet: the ink of the two steps beside it. */
		.trigger:disabled .open-mark {
			color: var(--au-ink-4);
		}
		.word {
			display: none;
		}

		/* ── fill: the steps at both ends, the label in the middle ─────────── */
		.period-picker[data-layout="fill"] {
			flex-wrap: wrap;
		}
		.period-picker[data-layout="fill"] .trigger {
			flex-basis: 0;
		}
		/* Too little room between two steps for "September" with its mark: the label takes the line,
		   the steps stand under it, and no name breaks inside a word.
		   Tab still goes back, label, on, as in the one line. */
		@container period-picker (width < 14rem) {
			/* Each line is a target of its own height: nothing beside it lends any. */
			.cell {
				min-block-size: var(--_row);
			}
			.period-picker[data-layout="fill"] .trigger {
				order: -1;
				flex-basis: 100%;
				padding-inline: 0.25rem;
			}
			.step {
				flex: 1 1 40%;
			}
		}
		/* The word stands whole or not at all, and the same in every month: it has
		   its width only where the longest label of the year fits beside it. The
		   letters are an estimate, a little wide. */
		@container period-picker (width >= 16rem) {
			.word {
				display: block;
				overflow: hidden;
				white-space: nowrap;
				max-inline-size: clamp(
					0px,
					(100cqi - 2 * var(--_row) - 4.125rem - var(--_letters) * 0.62em) * 999,
					100cqi
				);
			}
			.word > span {
				display: block;
				padding-inline-start: 0.375rem;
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
		.period-picker[data-look="split"] .named {
			justify-content: flex-start;
		}
		.period-picker[data-look="split"] .step {
			inline-size: clamp(min(44px, var(--_row)), (100cqi - 10rem) / 2, var(--_row));
		}

		/* Its name is set larger, so it gives way before a word would break. */
		@container period-picker (width < 16rem) {
			.period-picker[data-look="split"][data-layout="fill"] .trigger {
				font-size: 0.9375rem;
			}
		}

		/* ── the jump ──────────────────────────────────────────────────────── */
		:global(.period-picker-list[data-presentation="anchored"]) {
			min-block-size: var(--_least);
		}
		/* There a box of its own height bounds the list, not the window: enough for the four quarters. */
		:global([data-overlay-scope] .period-picker-list[data-presentation="anchored"]) {
			min-block-size: min(var(--_least), 15.75rem);
		}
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
		:is(.choice, .year-step):not([aria-disabled="true"]) {
			cursor: pointer;
		}
		@media (hover: hover) {
			:is(.choice, .year-step):not([aria-disabled="true"], [data-selected]):hover {
				background: var(--au-state-hover);
			}
		}
		:is(.choice, .year-step):not([aria-disabled="true"], [data-selected]):active {
			background: var(--au-state-press);
		}
		.choice[aria-disabled="true"] {
			cursor: default;
			color: var(--au-ink-3);
			font-weight: 400;
		}
		.choice[data-selected] {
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
			.choice[data-selected] {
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

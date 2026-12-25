<!-- @kit-internal: the times on offer inside TimeField's popover -->
<script lang="ts">
	/**
	 * The list of times: one listbox that holds the focus and names its active
	 * option, so a screen reader and the arrow keys go through it like a native
	 * select. The chosen time stands on the library's soft tint.
	 */
	import { onMount } from "svelte";
	import { cn } from "../../../utils.js";
	import * as Popover from "../popover/index.js";
	import { getPopoverSheetParts } from "../popover/context.js";
	import type { TimeOption } from "./time-options.js";

	let {
		options,
		value,
		at,
		label,
		title,
		nextDay,
		empty,
		show,
		length,
		onpick,
		ref = $bindable(null),
	}: {
		options: readonly TimeOption[];
		/** The chosen time, `HH:mm`, or "". */
		value: string;
		/** The option it opens at. */
		at: number;
		/** The listbox's name: the field's. */
		label: string;
		/** The sheet's heading. */
		title: string;
		/** The words for the day after the start. */
		nextDay: string;
		/** The sentence where there is no time to offer. */
		empty: string;
		show: (time: string) => string;
		/** The time after the start in words, or "". */
		length: (option: TimeOption) => string;
		onpick: (time: string) => void;
		ref?: HTMLElement | null;
	} = $props();

	const uid = $props.id();
	const docked = !!getPopoverSheetParts();
	// svelte-ignore state_referenced_locally
	let active = $state(at);
	/** The ring belongs to the keyboard, also right after opening; a pointer has its own place. */
	let byKey = $state(false);

	const optionEl = (i: number) => ref?.querySelector<HTMLElement>(`[data-index="${i}"]`) ?? null;

	function move(to: number) {
		if (!options.length) return;
		byKey = true;
		active = Math.max(0, Math.min(options.length - 1, to));
		optionEl(active)?.scrollIntoView({ block: "nearest" });
	}

	/** An hour on, as far as the list goes. */
	function hour(dir: 1 | -1) {
		const minutes = (o: TimeOption) => o.minutes ?? Number(o.time.slice(0, 2)) * 60 + Number(o.time.slice(3));
		const from = options[active];
		if (!from) return;
		const wanted = minutes(from) + dir * 60;
		const to = dir > 0 ? options.findIndex((o) => minutes(o) >= wanted) : options.findLastIndex((o) => minutes(o) <= wanted);
		move(to < 0 ? (dir > 0 ? options.length - 1 : 0) : to);
	}

	// Digits go to the time that begins with them: 9, 14, 1430.
	let typed = "";
	let typedAt = 0;
	function digits(key: string, now: number) {
		typed = now - typedAt > 900 ? key : typed + key;
		typedAt = now;
		const begins = (o: TimeOption) => {
			const plain = o.time.replace(":", "");
			return plain.startsWith(typed) || plain.replace(/^0/, "").startsWith(typed) || show(o.time).replace(/\D/g, "").startsWith(typed);
		};
		const to = options.findIndex(begins);
		if (to >= 0) move(to);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.metaKey || e.ctrlKey || e.altKey) return;
		if (e.key === "ArrowDown") move(active + 1);
		else if (e.key === "ArrowUp") move(active - 1);
		else if (e.key === "Home") move(0);
		else if (e.key === "End") move(options.length - 1);
		else if (e.key === "PageDown") hour(1);
		else if (e.key === "PageUp") hour(-1);
		else if (e.key === "Enter" || e.key === " ") {
			const it = options[active];
			if (it) onpick(it.time);
		} else if (/^\d$/.test(e.key)) digits(e.key, e.timeStamp);
		else return;
		e.preventDefault();
	}

	onMount(() => {
		// The surface gets its height a frame after it mounts.
		const place = () => {
			const el = optionEl(active);
			const box = el?.closest<HTMLElement>("[data-scroll-region]");
			if (!el || !box) return el?.scrollIntoView({ block: "center" });
			const from = el.getBoundingClientRect().top - box.getBoundingClientRect().top;
			box.scrollTop += from - (box.clientHeight - el.offsetHeight) / 2;
		};
		place();
		const frame = requestAnimationFrame(place);
		return () => cancelAnimationFrame(frame);
	});
</script>

{#if docked}
	<Popover.Header><Popover.Title>{title}</Popover.Title></Popover.Header>
{/if}
<Popover.Body class={docked ? undefined : "max-h-[calc(var(--au-option-h)*7.5+0.375rem)] p-1.5"}>
	{#if !options.length}
		<!-- The focus lands on the sentence, so it is read and Esc closes from here. -->
		<p bind:this={ref} tabindex="-1" data-slot="time-field-empty" class="px-2.5 py-2 text-body text-ink-700 outline-none">
			{empty}
		</p>
	{:else}
		<ul
			bind:this={ref}
			role="listbox"
			tabindex="0"
			aria-label={label}
			aria-activedescendant={options[active] ? `${uid}-${active}` : undefined}
			data-slot="time-field-list"
			data-opens-at-choice=""
			class="outline-none"
			onfocus={(e) => (byKey = e.currentTarget.matches(":focus-visible"))}
			{onkeydown}
		>
			{#each options as option, i (option.time)}
				{@const chosen = option.time === value}
				{@const long = length(option)}
				{#if option.nextDay && !options[i - 1]?.nextDay}
					<li
						role="presentation"
						aria-hidden="true"
						data-slot="time-field-next-day"
						class="px-2.5 pt-3 pb-1 text-meta font-medium text-ink-500 first-letter:uppercase first:pt-1"
					>
						{nextDay}
					</li>
				{/if}
				<!-- The listbox holds the focus and the keys; an option takes the pointer. -->
				<!-- svelte-ignore a11y_click_events_have_key_events -->
				<li
					id="{uid}-{i}"
					role="option"
					aria-selected={chosen}
					aria-label={[show(option.time), option.nextDay ? nextDay : "", long].filter(Boolean).join(", ")}
					data-index={i}
					data-active={i === active ? (byKey ? "key" : "pointer") : undefined}
					data-slot="time-field-option"
					class={cn(
						"time-option flex min-h-option cursor-default items-center justify-between gap-4 rounded-inner px-2.5 text-body tabular-nums select-none",
						chosen ? "font-semibold" : "text-ink-900 data-active:bg-muted",
						"data-[active=key]:focus-ring-inset",
						"forced-colors:data-active:bg-[Highlight] forced-colors:data-active:text-[HighlightText] forced-colors:data-active:forced-color-adjust-none"
					)}
					onclick={() => onpick(option.time)}
					onpointermove={() => {
						byKey = false;
						active = i;
					}}
				>
					<span dir="ltr">{show(option.time)}</span>
					{#if long}
						<span class={cn("text-meta font-normal", !chosen && "text-ink-500")}>{long}</span>
					{/if}
				</li>
			{/each}
		</ul>
	{/if}
</Popover.Body>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.time-option[aria-selected="true"] {
			background: var(--au-time-field-selected-surface, var(--au-selected-tint));
			color: var(--au-time-field-selected-ink, var(--au-selected-text));
		}
		/* The tint is gone there: a frame in the system's own colour marks the chosen time. */
		@media (forced-colors: active) {
			.time-option[aria-selected="true"] {
				outline: 2px solid Highlight;
				outline-offset: -2px;
			}
		}
	}
</style>

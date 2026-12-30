<script lang="ts" module>
	import type { Component, Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { HeadingLevel, WithElementRef } from "../../../utils.js";
	import type { DisclosureMessages } from "./messages.js";

	/** `plain` a line of text, `row` a full-width row, `card` a surface of its own. */
	export type DisclosureVariant = "plain" | "row" | "card";
	/** The side the chevron stands on. */
	export type DisclosureChevron = "end" | "start";

	export type DisclosureProps = WithElementRef<
		Omit<HTMLAttributes<HTMLDivElement>, "children" | "title">
	> & {
		open?: boolean;
		/** Called after the row opened or closed by a press, a jump into it or find-in-page; not when you set `open`. */
		onOpenChange?: (open: boolean) => void;
		/** Puts the title into a heading of this level, so the row is found among the page's headings. */
		headingLevel?: HeadingLevel;
		/** One quiet line under the title. */
		description?: string;
		/** An icon before the title. For anything else use `leading`. */
		icon?: Component;
		/**
		 * What stands before the title, such as an Avatar. Its column is 2rem
		 * wide; `--au-disclosure-leading-size` sets another width.
		 */
		leading?: Snippet;
		/** What the closed row already says at its end: a count, a sum, a status. It goes under the title where that would keep less than 11rem beside it (in `plain`, where the two do not fit on one line). Text only; it is part of the row's name. */
		trailing?: Snippet;
		/** Buttons, a menu or a link of the row. They stand beside the pressable part, not inside it. */
		actions?: Snippet;
		/**
		 * `plain` (default): text with a chevron, for help inside a page. `row`
		 * (default in a DisclosureGroup): full width. `card`: a surface, for one
		 * that stands alone; inside another card it is a well.
		 */
		variant?: DisclosureVariant;
		/** Where the chevron stands: `end` (default), or `start` for trees and dense lists. */
		chevron?: DisclosureChevron;
		/** Its key in the DisclosureGroup's `openKeys`. */
		key?: string;
		/** The row can be read and focused, but a press does not open it. A form check or an ErrorSummary link still does, when the field it is about is inside: a person has to see what holds the form back. */
		disabled?: boolean;
		/** Why it cannot be opened, shown under the title while `disabled`; a lock then takes the chevron's place. */
		reason?: string;
		/**
		 * Mounts the content on the first opening. Until then neither
		 * find-in-page nor a page without script can reach it; leave it off for
		 * form fields.
		 */
		lazy?: boolean;
		/** The content is on its way: a skeleton stands in its place. */
		loading?: boolean;
		/** Replaces the three skeleton lines, at the size the content will have. */
		skeleton?: Snippet;
		/** An operation on this row is running: a spinner takes the chevron's place. The row still opens and closes. */
		pending?: boolean;
		/** Whether a closed one prints its content; default `true`. */
		forceOpenInPrint?: boolean;
		/** Attributes of the pressable part, the `<summary>`. */
		summaryProps?: Omit<HTMLAttributes<HTMLElement>, "children">;
		/** Attributes of the box around the content. */
		contentProps?: Omit<HTMLAttributes<HTMLDivElement>, "children">;
		/** Overrides the component's own words. */
		messages?: Partial<DisclosureMessages>;
		/** What opens. */
		children: Snippet;
	} & (
			| {
					/** The row's text, and its name. */
					title: string;
					/** The title as marked-up text; it replaces `title`. */
					heading?: Snippet;
			  }
			| { title?: undefined; heading: Snippet }
		);
</script>

<script lang="ts">
	/**
	 * @component
	 * Disclosure: detail most people do not need at once, behind a row that
	 * already says enough. A native `<details>`: it opens before the script has
	 * loaded, and find-in-page opens it. With the chevron at the end, figures
	 * inside end under the sum in the row.
	 */
	import { flushSync, onDestroy, onMount, tick, untrack } from "svelte";
	import LoaderCircle from "@lucide/svelte/icons/loader-circle";
	import Lock from "@lucide/svelte/icons/lock";
	import { cn } from "../../../utils.js";
	import { useMessages } from "../_shared/aurora-context.js";
	import { openAtOnce, REVEAL_EVENT } from "../_shared/open-details.js";
	import { CARD_SURFACE } from "../card-class.js";
	import { ChevronSlide } from "../chevron-slide/index.js";
	import { Skeleton } from "../skeleton/index.js";
	import { joinDisclosureGroup, type DisclosureMember } from "./context.js";
	import { disclosureMessages } from "./messages.js";
	import "./disclosure.css";

	let {
		ref = $bindable(null),
		class: className,
		open = $bindable(false),
		onOpenChange,
		title,
		heading,
		headingLevel,
		description,
		icon: Icon,
		leading,
		trailing,
		actions,
		variant,
		chevron,
		key,
		disabled = false,
		reason,
		lazy = false,
		loading = false,
		skeleton,
		pending = false,
		forceOpenInPrint = true,
		summaryProps,
		contentProps,
		messages,
		children,
		...rest
	}: DisclosureProps = $props();

	/** No frame in a frame: a card inside a card or an overlay is a well. The hosts are those of the well's rule in disclosure.css. */
	const WELL =
		"in-[.shadow-elev-1,.shadow-elev-2,.shadow-elev-3,.shadow-elev-4,[data-slot=dialog-content],[data-slot=sheet-content],[data-slot=popover-content]]:rounded-control in-[.shadow-elev-1,.shadow-elev-2,.shadow-elev-3,.shadow-elev-4,[data-slot=dialog-content],[data-slot=sheet-content],[data-slot=popover-content]]:bg-(--au-quiet-ground) in-[.shadow-elev-1,.shadow-elev-2,.shadow-elev-3,.shadow-elev-4,[data-slot=dialog-content],[data-slot=sheet-content],[data-slot=popover-content]]:[box-shadow:var(--au-quiet-frame)]";

	const uid = $props.id();
	const t = useMessages(disclosureMessages, () => messages);
	const group = joinDisclosureGroup();

	const look = $derived(variant ?? group?.variant ?? "plain");
	const side = $derived(chevron ?? group?.chevron ?? "end");
	const shown = $derived(group?.holds(key ?? uid) ?? open);

	let details = $state<HTMLDetailsElement | null>(null);
	let summary = $state<HTMLElement | null>(null);
	let content = $state<HTMLElement | null>(null);

	/** What a person did to the server's row before the script arrived; it stands until it is handed on below. */
	let early = $state(
		typeof document !== "undefined"
			? (document.getElementById(`${uid}-details`) as HTMLDetailsElement | null)?.open
			: undefined,
	);
	let hydrated = $state(false);
	/** Lazy content stays mounted once it has been. */
	let seen = $state(false);
	const mounted = $derived(!lazy || seen || shown);

	const member: DisclosureMember = {
		key: () => key ?? uid,
		shown: () => shown,
		write: (next) => (open = next),
		report: () => onOpenChange?.(shown),
		summary: () => summary,
	};
	if (group) {
		onDestroy(group.add(member));
		untrack(() => {
			if (open && group.taken(member)) open = false;
		});
		$effect.pre(() => {
			// Runs when a caller opens this row, or makes the group a single one:
			// both are read every time, so neither change is missed.
			const single = group.single;
			if (shown || single) untrack(group.settle);
		});
	}

	/** A change a person makes; a function binding on `open` may refuse it. */
	function request(next: boolean, { hold = false, force = false } = {}) {
		if ((disabled && !force) || next === shown) return;
		if (group) return group.change(member, next, hold);
		open = next;
		if (shown === next) onOpenChange?.(shown);
	}

	/** The browser opened it by itself (find-in-page, a link into the content): take it over, or put it back. */
	function adopt() {
		if (!details || early !== undefined || details.open === shown) return;
		request(details.open);
		if (details.open === shown) return;
		rescueFocus();
		details.open = shown;
	}

	/** Before the content is hidden: the browser drops the focus of what it hides. */
	function rescueFocus() {
		if (!shown && content?.contains(document.activeElement)) summary?.focus({ preventScroll: true });
	}

	/** A jump lands inside: all of it is in place, the row that closes for it too, before the browser scrolls. */
	function reveal() {
		if (!details || shown) return;
		openAtOnce();
		request(true, { force: true });
		flushSync();
		details.open = shown;
	}

	$effect(() => {
		const el = details;
		el?.addEventListener(REVEAL_EVENT, reveal);
		return () => el?.removeEventListener(REVEAL_EVENT, reveal);
	});

	// Once every row of the group is there. From then on the script keeps one
	// open: the native name would close a row before its caller could refuse.
	onMount(() => {
		void tick().then(() => {
			const was = early;
			early = undefined;
			hydrated = true;
			if (was !== undefined) request(was);
			rescueFocus();
		});
	});

	$effect(() => {
		if (shown) seen = true;
	});

	$effect.pre(rescueFocus);

	function press(event: MouseEvent & { currentTarget: EventTarget & HTMLElement }) {
		summaryProps?.onclick?.(event);
		if (event.defaultPrevented) return;
		// A link in the title goes where it points.
		if (event.target instanceof Element && event.target.closest("a, button, input, select, textarea")) return;
		// The state opens it, not the browser: a refused change never shows.
		event.preventDefault();
		request(!shown, { hold: true });
	}

	/** The browser checks the form: it can only show a message on a field that is rendered. */
	function revealInvalid(event: Event) {
		if (shown) return;
		if (group?.single) {
			// Only one can open: the one with the field the browser goes to.
			const form = (event.target as HTMLInputElement).form;
			const first = [...(form?.elements ?? [])].find((el) => el.matches(":invalid:not(fieldset)"));
			if (first && first !== event.target) return;
		}
		reveal();
	}
</script>

<svelte:window
	onbeforeprint={() => {
		if (!mounted && forceOpenInPrint) flushSync(() => (seen = true));
	}}
/>

{#snippet words()}
	{#if heading}{@render heading()}{:else}{title}{/if}
{/snippet}

{#snippet mark()}
	<span data-slot="disclosure-chevron">
		{#if pending}
			<LoaderCircle aria-hidden="true" class="motion-safe:animate-spin motion-reduce:animate-pulse" />
			<span class="sr-only">{t.pending}</span>
		{:else if disabled && reason}
			<Lock aria-hidden="true" class="size-3.5" />
		{:else}
			<!-- Until the script is there only the native `open` turns it: a person may have closed the server's open row. -->
			<ChevronSlide dir={side === "start" ? "right" : "down"} open={hydrated && shown} />
		{/if}
	</span>
{/snippet}

<div
	bind:this={ref}
	data-slot="disclosure"
	data-state={shown ? "open" : "closed"}
	data-variant={look}
	data-chevron={side}
	data-leading={leading ? "custom" : Icon ? "icon" : undefined}
	data-actions={actions ? "" : undefined}
	data-disabled={disabled ? "" : undefined}
	data-pending={pending ? "" : undefined}
	data-print={forceOpenInPrint ? "open" : undefined}
	aria-busy={pending ? "true" : undefined}
	class={cn("disclosure", look === "card" && [CARD_SURFACE, WELL], className)}
	{...rest}
>
	<!-- `open` is spread, because Svelte then writes it only when it has changed. As a
	     plain attribute any other change of the row writes it again, and would close a
	     row the browser has just opened, before its `toggle` tells us of it. -->
	<details
		bind:this={details}
		id="{uid}-details"
		data-slot="disclosure-details"
		name={hydrated ? undefined : group?.name}
		{...{ open: early ?? shown }}
		ontoggle={adopt}
		oninvalidcapture={revealInvalid}
	>
		<summary
			{...summaryProps}
			bind:this={summary}
			data-slot="disclosure-summary"
			data-chevron-host
			aria-disabled={disabled ? "true" : undefined}
			onclick={press}
		>
			{#if side === "start"}{@render mark()}{/if}
			{#if leading}
				<span data-slot="disclosure-leading">{@render leading()}</span>
			{:else if Icon}
				<span data-slot="disclosure-leading"><Icon aria-hidden="true" /></span>
			{/if}
			<span data-slot="disclosure-line">
				<span data-slot="disclosure-text">
					{#if headingLevel}
						<svelte:element this={`h${headingLevel}`} data-slot="disclosure-title">{@render words()}</svelte:element>
					{:else}
						<span data-slot="disclosure-title">{@render words()}</span>
					{/if}
					{#if description}
						<span data-slot="disclosure-description">{description}</span>
					{/if}
					{#if disabled && reason}
						<span data-slot="disclosure-reason">{reason}</span>
					{/if}
				</span>
				{#if trailing}
					<span data-slot="disclosure-trailing">{@render trailing()}</span>
				{/if}
			</span>
			{#if side === "end"}{@render mark()}{/if}
		</summary>
		<div
			{...contentProps}
			bind:this={content}
			data-slot="disclosure-content"
			aria-busy={loading ? "true" : undefined}
		>
			{#if loading}
				{#if skeleton}
					{@render skeleton()}
					<span role="status" class="sr-only">{t.loading}</span>
				{:else}
					<Skeleton lines={3} label={t.loading} />
				{/if}
			{:else if mounted}
				{@render children()}
			{/if}
		</div>
	</details>
	{#if actions}
		<div data-slot="disclosure-actions" data-control-scope="row">{@render actions()}</div>
	{/if}
</div>

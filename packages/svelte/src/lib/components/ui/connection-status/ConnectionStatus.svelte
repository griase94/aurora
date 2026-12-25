<script lang="ts" module>
	import { tv, type VariantProps } from "tailwind-variants";

	/**
	 * The pill. Tokens only: the `--conn-offline-*` hooks default to the warn
	 * tone's parts (mark, tint, edge, on-tint), `--conn-online-*` to success.
	 * A brand theme can retune the hooks; nothing here names a colour. It
	 * arrives like every small floating thing (fade and .96, --dur-base), turns
	 * between offline and back in place (only the new glyph grows in) and leaves
	 * with a fade; under reduced motion it only fades.
	 */
	export const connectionPill = tv({
		// The size as a property: the class merge took `text-body` for a colour and
		// dropped it for the state's, and the pill stood at the page's 16px.
		base:
			"relative inline-flex h-7 max-w-full min-w-0 select-none items-center gap-1.5 rounded-full border px-2.5 [font-size:var(--text-body)] leading-none font-medium whitespace-nowrap [&_svg]:size-3.5 [&_svg]:shrink-0 " +
			"focus-visible:focus-ring " +
			// hit-area: 44px each way on any coarse pointer; the drawn pill stays 28px.
			"hit-area",
		variants: {
			state: {
				// The warn mark for the glyph, the warn tint and edge for the pill:
				// offline is a warning, never the brand hue. Under a pointer the edge
				// deepens: the text has no room for a deeper fill.
				offline:
					"cursor-pointer border-(--conn-offline-edge,var(--sev-warn-edge)) bg-(--conn-offline-bg,var(--sev-warn-tint)) text-(--conn-offline-fg,var(--sev-warn-on-tint)) transition-[background-color,border-color] duration-(--dur-fast) hover:border-(--conn-offline-mark,var(--sev-warn-accent)) hover:bg-(--conn-offline-hover,var(--conn-offline-bg,var(--sev-warn-tint))) [&_svg]:text-(--conn-offline-mark,currentColor)",
				// No animation on the pill itself: a finished one keeps its hold on
				// `opacity`, and the fade away would never show.
				back:
					"motion-safe:[&_svg]:animate-[conn-glyph-in_var(--dur-base)_var(--ease-out-expo)_both] " +
					"transition-opacity duration-(--dur-fast) ease-(--ease-exit) data-leaving:opacity-0 " +
					"border-(--conn-online-edge,var(--sev-success-edge)) bg-(--conn-online-bg,var(--positive-tint)) text-(--conn-online-fg,var(--sev-success-on-tint))",
			},
			/** Whether the offline pill arrives, or turns in place on a pill already there. */
			turned: { true: "", false: "" },
		},
		compoundVariants: [
			{
				state: "offline",
				turned: false,
				class:
					"motion-safe:animate-[conn-pill-in_var(--dur-base)_var(--ease-out-expo)_both] motion-reduce:animate-[conn-pill-fade_var(--dur-fast)_linear_both]",
			},
			{
				state: "offline",
				turned: true,
				class: "motion-safe:[&_svg]:animate-[conn-glyph-in_var(--dur-base)_var(--ease-out-expo)_both]",
			},
		],
		defaultVariants: { state: "offline", turned: false },
	});

	export type ConnectionPillState = NonNullable<VariantProps<typeof connectionPill>["state"]>;

	/** How long „Wieder online" stays before the pill leaves (ms). */
	export const RECONNECT_MS = 2000;
	/** How long the pill takes to fade away (ms). The CSS side is --dur-fast; keep the two equal. */
	export const LEAVE_MS = 150;
	/** How long the browser must stay offline before the pill shows (ms). */
	export const OFFLINE_SETTLE_MS = 1000;
</script>

<script lang="ts">
	import type { StatusMessages } from "../skeleton/messages.js";
	import { statusMessages } from "../skeleton/messages.js";
	import { useMessages } from "../_shared/aurora-context.js";
	/**
	 * ConnectionStatus — a compact offline indicator for a header slot
	 * (feedback family).
	 *
	 * Renders nothing while online. Offline, a warn-toned pill says „Offline";
	 * tap, click or Enter opens a popover with the full sentence. When the
	 * connection returns the pill turns into „Wieder online" for
	 * {@link RECONNECT_MS} and leaves. Each change is spoken once through the
	 * shared polite region (`$lib/a11y/announce`).
	 *
	 * It follows the browser (`./connection`) unless `online` is passed, which
	 * makes it a controlled display for anything that knows better (a sync
	 * engine, a test, a specimen). A flap shorter than {@link OFFLINE_SETTLE_MS}
	 * never shows.
	 *
	 * SSR-safe: the server and the hydrating client both render the empty
	 * state; the first client effect reads the real flag, so a page that loads
	 * offline shows the pill at once (no settle delay) without a hydration
	 * mismatch.
	 */
	import * as Popover from "../popover/index.js";
	import { loadPopoverSurface } from "../popover/load-surface.svelte.js";
	import { announce } from "../../../a11y/announce.js";
	import { returnFocus } from "../overlay/focus.js";
	import { cutTitle } from "../_shared/cut-title.js";
	import { connection } from "./connection.js";
	import { cn } from "../../../utils.js";
	import WifiOff from "@lucide/svelte/icons/wifi-off";
	import Wifi from "@lucide/svelte/icons/wifi";
	import { untrack } from "svelte";

	let {
		online,
		label: labelProp,
		message: messageProp,
		reconnectMessage: reconnectMessageProp,
		class: className,
		messages: ownMessages,
	}: {
		/** Controlled override. Omit to follow the browser. */
		online?: boolean;
		/** The pill's text while offline. */
		label?: string;
		/** The popover sentence while offline. */
		message?: string;
		/** The pill's text for the moment the connection returns. */
		reconnectMessage?: string;
		class?: string;
		/** Overrides of this instance's words (the status family). */
		messages?: Partial<StatusMessages>;
	} = $props();
	const t = useMessages(statusMessages, () => ownMessages);
	const label = $derived(labelProp ?? t.offline);
	const message = $derived(messageProp ?? t.offlineMessage);
	const reconnectMessage = $derived(reconnectMessageProp ?? t.backOnline);

	const isOnline = $derived(online ?? connection.online);

	// The details open when the connection is gone: their code comes before that.
	$effect(() => void loadPopoverSurface());

	// Server and hydration render "none"; the client decides in its first effect.
	let shown = $state<"none" | ConnectionPillState>("none");
	/** Offline again while the all-clear was up: the pill turns, it does not arrive. */
	let turned = $state(false);
	let firstRun = true;

	let root = $state<HTMLElement | null>(null);
	let details = $state<HTMLElement | null>(null);

	/**
	 * The pill and its details are about to go: focus on them goes to the page's
	 * fallback, as after an overlay whose trigger is gone, never to `body`.
	 */
	function handFocusOn() {
		const active = document.activeElement;
		if (active && (root?.contains(active) || details?.contains(active))) returnFocus(null, { preventScroll: true });
	}

	$effect(() => {
		const offline = !isOnline;
		const current = untrack(() => shown);
		if (firstRun) {
			firstRun = false;
			// Loaded offline: show at once, there is nothing to settle.
			if (offline) shown = "offline";
			return;
		}
		if (offline) {
			if (current === "offline") return;
			// Dropped again while „Wieder online" is still up: the pill is on
			// screen already, so it turns straight back instead of leaving for
			// a moment and returning a settle time later.
			if (current === "back") {
				turned = true;
				shown = "offline";
				return;
			}
			const t = setTimeout(() => {
				turned = false;
				shown = "offline";
			}, OFFLINE_SETTLE_MS);
			return () => clearTimeout(t);
		}
		if (current === "offline") {
			untrack(handFocusOn);
			shown = "back";
		}
	});

	/** The all-clear is fading out. */
	let leaving = $state(false);
	$effect(() => {
		if (shown !== "back") return;
		const leave = setTimeout(() => (leaving = true), RECONNECT_MS);
		const gone = setTimeout(() => (shown = "none"), RECONNECT_MS + LEAVE_MS);
		return () => {
			clearTimeout(leave);
			clearTimeout(gone);
			leaving = false;
		};
	});

	// Speak each state change once; leaving the all-clear is silent.
	$effect(() => {
		if (shown === "offline") announce(`${untrack(() => label)}. ${untrack(() => message)}`);
		else if (shown === "back") announce(untrack(() => reconnectMessage));
	});

	let open = $state(false);
	$effect(() => {
		if (shown !== "offline") open = false;
	});
</script>

<span bind:this={root} class={cn("inline-flex max-w-full items-center", className)} data-slot="connection-status" data-state={shown}>
	{#if shown === "offline"}
		<Popover.Root bind:open>
			<Popover.Trigger class={connectionPill({ state: "offline", turned })} aria-label={t.offlineDetails(label)}>
				<WifiOff aria-hidden="true" />
				<span class="min-w-0 truncate leading-normal" {@attach cutTitle(label)}>{label}</span>
			</Popover.Trigger>
			<!-- Two lines about the pill: they stay at it, and the code of a sheet, which a dead connection could not fetch, is not needed. -->
			<Popover.Content bind:ref={details} presentation="anchored" aria-label={label} class="w-(--conn-popover-width,18rem) text-body leading-relaxed text-ink-700 text-pretty" sideOffset={8} collisionPadding={12}>
				{message}
			</Popover.Content>
		</Popover.Root>
	{:else if shown === "back"}
		<span class={connectionPill({ state: "back" })} data-leaving={leaving ? "" : undefined} aria-hidden="true">
			<Wifi />
			<span class="min-w-0 truncate leading-normal">{reconnectMessage}</span>
		</span>
	{/if}
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		@keyframes -global-conn-pill-in {
			from {
				opacity: 0;
				scale: 0.96;
			}
		}
		@keyframes -global-conn-glyph-in {
			from {
				opacity: 0;
				scale: 0.25;
			}
		}
		@keyframes -global-conn-pill-fade {
			from {
				opacity: 0;
			}
		}
	}
</style>

<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { ControlSize } from "../_shared/control-size.js";
	import type { AuroraPlatform } from "../_shared/aurora-context.js";
	import type { KbdMessages } from "./messages.js";

	/** A key with a name of its own; any other string is a printable key shown as given. */
	export type KbdNamedKey =
		| "mod"
		| "command"
		| "control"
		| "shift"
		| "alt"
		| "option"
		| "enter"
		| "escape"
		| "tab"
		| "backspace"
		| "delete"
		| "space"
		| "arrowUp"
		| "arrowDown"
		| "arrowLeft"
		| "arrowRight"
		| "pageUp"
		| "pageDown"
		| "home"
		| "end";
	/** A named key, or any printable key rendered as given ("K", "/", "?"). */
	export type KbdKey = KbdNamedKey | (string & {});
	/** `cap` is a keycap, `plain` is text only, `inverse` is a cap on a dark surface. */
	export type KbdVariant = "cap" | "plain" | "inverse";
	/** The keyboard family a shortcut is drawn for. */
	export type KbdPlatform = AuroraPlatform;

	export type KbdProps = WithElementRef<
		Omit<HTMLAttributes<HTMLElement>, "children">
	> & {
		/**
		 * The keys of one combination, pressed together, in order. Leave it out
		 * and pass `children` for one literal key.
		 */
		keys?: KbdKey[];
		/** The scale of the cap: `sm` 20, `md` 24, `lg` 28, `xl` 36 px; default `md`. */
		size?: ControlSize;
		/**
		 * `cap` (default) is a keycap for prose and docs, `plain` is text only for
		 * a menu item's trailing shortcut, `inverse` is a cap on a dark surface
		 * such as a tooltip.
		 */
		variant?: KbdVariant;
		/**
		 * The keyboard family for `mod` and the joiner. Default: the Aurora
		 * context's platform, which a provider reads from the browser after mount.
		 */
		platform?: KbdPlatform;
		/** Overrides the key names. */
		messages?: Partial<KbdMessages>;
		/** One literal key, when `keys` is not given. */
		children?: Snippet;
	};
</script>

<script lang="ts">
	/**
	 * Kbd: a keyboard shortcut, one nested `<kbd>` per key. A symbol is
	 * hidden from assistive technology and its name is spoken once; a
	 * printable key is its own name. `mod` is Command on Apple and Control
	 * elsewhere, and the cap reserves room for either so nothing shifts.
	 */
	import { cn } from "../../../utils.js";
	import { useAurora, useMessages } from "../_shared/aurora-context.js";
	import { resolveControlSize } from "../_shared/control-size.js";
	import { kbdMessages } from "./messages.js";

	let {
		ref = $bindable(null),
		class: className,
		keys,
		size,
		variant = "cap",
		platform,
		messages,
		children,
		...rest
	}: KbdProps = $props();

	const t = useMessages(kbdMessages, () => messages);
	const aurora = useAurora();

	const apple = $derived((platform ?? aurora.platform) === "apple");
	const scale = $derived(resolveControlSize(size));

	/** The symbol a key shows, where it has a reliable one. */
	const SYMBOL: Partial<Record<KbdNamedKey, string>> = {
		command: "⌘",
		option: "⌥",
		control: "⌃",
		shift: "⇧",
		enter: "↵",
		tab: "⇥",
		backspace: "⌫",
		delete: "⌦",
		arrowUp: "↑",
		arrowDown: "↓",
		arrowLeft: "←",
		arrowRight: "→",
	};

	/** What one key draws: a symbol with a spoken name, or text that is its own name. */
	interface Part {
		key: string;
		/** Shown and hidden from assistive technology. */
		glyph?: string;
		/** Spoken, visually hidden. */
		name?: string;
		/** Shown and read as it is. */
		text?: string;
	}

	function part(key: string): Part {
		if (key === "mod")
			return apple
				? { key, glyph: SYMBOL.command, name: t.command }
				: { key, glyph: t.mod, name: t.control };
		if (!Object.hasOwn(kbdMessages.en, key)) return { key, text: key };
		const named = key as keyof KbdMessages;
		const symbol = SYMBOL[named as KbdNamedKey];
		return symbol
			? { key, glyph: symbol, name: t[named] }
			: { key, text: t[named] };
	}

	const parts = $derived((keys ?? []).map(part));

	/** Height, text and padding by size. */
	const SIZE: Record<ControlSize, string> = {
		sm: "[--kbd-h:1.25rem] text-micro",
		md: "[--kbd-h:1.5rem] text-meta",
		lg: "[--kbd-h:1.75rem] text-meta",
		xl: "[--kbd-h:2.25rem] text-body",
	};
	const CAP: Record<ControlSize, string> = {
		sm: "px-1.25 rounded-[0.25rem]",
		md: "px-1.5 rounded-inner",
		lg: "px-2 rounded-inner",
		xl: "px-2.5 rounded-inner",
	};
	const LOOK: Record<KbdVariant, string> = {
		cap: "bg-secondary text-ink-700 shadow-[inset_0_0_0_1px_var(--hairline),inset_0_-1px_0_color-mix(in_oklab,var(--ink-900)_14%,transparent)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
		plain: "text-ink-500",
		inverse:
			"text-[oklch(1_0_0/0.8)] shadow-[inset_0_0_0_1px_oklch(1_0_0/0.2)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
	};

	const keyClass = $derived(
		cn(
			"box-border inline-flex items-center justify-center font-medium whitespace-nowrap [font-feature-settings:'case'_1,'tnum'_1]",
			// `mod` is Ctrl or a symbol: the cap holds either, so a swap moves nothing.
			"data-[key=mod]:min-w-[max(1.75em,var(--kbd-h,0px))]",
			SIZE[scale],
			variant === "plain"
				? "gap-0.5 [--kbd-h:0px]"
				: cn("h-(--kbd-h) min-w-(--kbd-h)", CAP[scale]),
			LOOK[variant],
		),
	);
</script>

<kbd
	bind:this={ref}
	data-slot="kbd"
	data-variant={variant}
	data-size={scale}
	data-platform={apple ? "apple" : "other"}
	class={cn(
		"inline-flex items-center gap-0.5 align-middle whitespace-nowrap",
		className,
	)}
	{...rest}
>
	{#if keys}
		{#each parts as p, i (i)}
			{#if i > 0 && !apple}
				<span
					data-slot="kbd-joiner"
					aria-hidden="true"
					class={cn(
						"px-0.5 text-meta text-ink-500",
						variant === "inverse" && "text-[oklch(1_0_0/0.8)]",
					)}>+</span
				>
			{/if}
			<kbd data-slot="kbd-key" data-key={p.key} class={keyClass}>
				{#if p.glyph !== undefined}
					<span aria-hidden="true">{p.glyph}</span><span class="sr-only">{p.name}</span>
				{:else}
					{p.text}
				{/if}
			</kbd>
		{/each}
	{:else}
		<kbd data-slot="kbd-key" class={keyClass}>{@render children?.()}</kbd>
	{/if}
</kbd>

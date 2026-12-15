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
	 * printable key is its own name. `mod`, `command`, `control`, `option`
	 * and `alt` differ by platform: only the active form is in the DOM as text.
	 * The other form's width is held by an empty hidden span whose
	 * pseudo-element carries the text, so the box is the same on either
	 * platform, nothing shifts when the platform is read, and `textContent`
	 * holds one platform's text only.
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

	/** The space that keeps the spoken names of two keys apart. */
	const SPACE = " ";

	/** What one key draws on one keyboard family. */
	interface Form {
		/** Shown and hidden from assistive technology. */
		glyph?: string;
		/** Spoken, visually hidden; goes with `glyph`. */
		name?: string;
		/** Shown and read as it is. */
		text?: string;
	}

	/** One key: its form on each family; `dual` when they differ. */
	interface Part {
		key: string;
		apple: Form;
		other: Form;
		dual: boolean;
	}

	function part(key: string): Part {
		let apple: Form;
		let other: Form;
		if (key === "mod") {
			apple = { glyph: SYMBOL.command, name: t.command };
			other = { glyph: t.mod, name: t.control };
		} else if (key === "control") {
			apple = { glyph: SYMBOL.control, name: t.control };
			other = { glyph: t.mod, name: t.control };
		} else if (key === "command") {
			apple = { glyph: SYMBOL.command, name: t.command };
			other = { glyph: t.commandShort, name: t.command };
		} else if (key === "option" || key === "alt") {
			apple = { glyph: SYMBOL.option, name: t.option };
			other = { text: t.alt };
		} else if (!Object.hasOwn(kbdMessages.en, key)) {
			apple = other = { text: key };
		} else {
			const named = key as keyof KbdMessages;
			const symbol = SYMBOL[named as KbdNamedKey];
			apple = other = symbol
				? { glyph: symbol, name: t[named] }
				: { text: t[named] };
		}
		return { key, apple, other, dual: apple !== other };
	}

	/** What a form draws, the text a hidden twin reserves room for. */
	const shown = (f: Form) => f.glyph ?? f.text ?? "";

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
		// The lip is the scrim colour, which stays dark in both modes; it is listed first so it paints over the ring.
		cap: "bg-(--au-surface-sunken) text-(--au-ink-2) shadow-[inset_0_-1px_0_color-mix(in_oklab,var(--au-scrim)_70%,transparent),inset_0_0_0_1px_var(--au-edge-hairline)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
		plain: "text-(--au-ink-3)",
		inverse:
			"text-[color-mix(in_oklab,var(--au-primary-on)_80%,transparent)] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--au-primary-on)_20%,transparent)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
	};

	const keyClass = (dual: boolean) =>
		cn(
			"box-border inline-flex items-center justify-center font-medium whitespace-nowrap [font-feature-settings:'case'_1,'tnum'_1]",
			SIZE[scale],
			variant === "plain"
				? "gap-0.5 [--kbd-h:0px]"
				: cn("h-(--kbd-h) min-w-(--kbd-h)", CAP[scale]),
			LOOK[variant],
			dual && "inline-grid",
		);
</script>

<!-- `lead` puts a space in front of the spoken text, to keep the names of two keys apart. -->
{#snippet face(f: Form, lead: boolean)}
	{#if f.glyph !== undefined}
		<span aria-hidden="true">{f.glyph}</span><span class="sr-only whitespace-pre">{lead ? SPACE : ""}{f.name}</span>
	{:else}
		{#if lead}<span class="sr-only whitespace-pre">{SPACE}</span>{/if}{f.text}
	{/if}
{/snippet}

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
			{#if i > 0}
				<span
					data-slot="kbd-joiner"
					aria-hidden="true"
					class={cn(
						"px-0.5 text-meta text-(--au-ink-3) before:content-['+']",
						variant === "inverse" &&
							"text-[color-mix(in_oklab,var(--au-primary-on)_80%,transparent)]",
						apple && "invisible",
					)}></span>
			{/if}
			<kbd data-slot="kbd-key" data-key={p.key} class={keyClass(p.dual)}>
				{#if p.dual}
					{@const on = apple ? p.apple : p.other}
					{@const off = apple ? p.other : p.apple}
					<span
						data-form={apple ? "apple" : "other"}
						class="[grid-area:1/1] justify-self-center"
						>{@render face(on, i > 0)}</span
					>
					<span
						aria-hidden="true"
						data-reserve={shown(off)}
						class="[grid-area:1/1] before:invisible before:content-[attr(data-reserve)]"
					></span>
				{:else}
					{@render face(p.apple, i > 0)}
				{/if}
			</kbd>
		{/each}
	{:else}
		<kbd data-slot="kbd-key" class={keyClass(false)}>{@render children?.()}</kbd>
	{/if}
</kbd>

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
	/** `cap` is a keycap, `plain` is text only, `inverse` is a cap in the text colour around it. */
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
		 * a menu item's trailing shortcut, `inverse` is a cap in the text
		 * colour around it, for a tooltip or another coloured surface.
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
	 * While the platform is a guess that the browser may correct after mount,
	 * the other form's width is held by an empty hidden span whose
	 * pseudo-element carries the text, and an undrawn plus keeps its room, so
	 * nothing shifts. `textContent` holds one platform's text only.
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

	/**
	 * A guess is always `other`, so a first render on Apple was told so, by the
	 * app, a user agent, or a provider that has already read the browser.
	 */
	const startsOnApple = aurora.platform === "apple";
	const settled = $derived(platform !== undefined || startsOnApple);
	/** Apple writes a combination without a plus. */
	const joined = $derived(!(apple && settled));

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

	/** Text by size, for the keys and the plus between them. */
	const TEXT: Record<ControlSize, string> = {
		sm: "text-micro",
		md: "text-meta",
		lg: "text-meta",
		xl: "text-body",
	};
	/** Height and padding of a cap by size. */
	const CAP: Record<ControlSize, string> = {
		sm: "[--kbd-h:1.25rem] px-1.25",
		md: "[--kbd-h:1.5rem] px-1.5",
		lg: "[--kbd-h:1.75rem] px-2",
		xl: "[--kbd-h:2.25rem] px-2.5",
	};
	/** The text colour around it, at full strength: a lighter one would fall under 4.5:1 on a tint, where that text has little to spare. */
	const INVERSE_INK = "text-current";
	const LOOK: Record<KbdVariant, string> = {
		// The lip is a shadow in Light and a light edge in Dark, where a shadow would vanish in the card; it is listed first so it paints over the ring.
		cap: "bg-(--au-surface-sunken) text-(--au-ink-2) shadow-[inset_0_-1px_0_light-dark(color-mix(in_oklab,var(--au-scrim)_70%,transparent),color-mix(in_oklab,var(--au-ink-1)_30%,transparent)),inset_0_0_0_1px_var(--au-edge-hairline)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
		plain: "text-(--au-ink-3)",
		inverse:
			INVERSE_INK +
			" shadow-[inset_0_0_0_1px_color-mix(in_oklab,currentColor_24%,transparent)] forced-colors:border forced-colors:border-[CanvasText] forced-colors:shadow-none",
	};

	const keyClass = (reserves: boolean) =>
		cn(
			"box-border inline-flex items-center justify-center font-medium whitespace-nowrap [font-feature-settings:'case'_1,'tnum'_1]",
			TEXT[scale],
			variant === "plain"
				? "gap-0.5"
				: cn("h-(--kbd-h) min-w-(--kbd-h) rounded-inner", CAP[scale]),
			LOOK[variant],
			reserves && "inline-grid",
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
		"inline-flex items-center align-middle whitespace-nowrap",
		!joined && variant === "plain" ? "gap-px" : "gap-0.5",
		className,
	)}
	{...rest}
>
	{#if keys}
		{#each parts as p, i (i)}
			{@const on = apple ? p.apple : p.other}
			{@const reserves = p.dual && !settled}
			{#if i > 0 && joined}
				<span
					data-slot="kbd-joiner"
					aria-hidden="true"
					class={cn(
						"px-0.5 before:content-['+']",
						TEXT[scale],
						variant === "inverse" ? INVERSE_INK : "text-(--au-ink-3)",
						apple && "invisible",
					)}></span>
			{/if}
			<kbd data-slot="kbd-key" data-key={p.key} class={keyClass(reserves)}>
				{#if reserves}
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
					{@render face(on, i > 0)}
				{/if}
			</kbd>
		{/each}
	{:else}
		<kbd data-slot="kbd-key" class={keyClass(false)}>{@render children?.()}</kbd>
	{/if}
</kbd>

<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** The box: `sm` 2, `md` 2.5, `lg` 3 rem. */
	export type AvatarSize = "sm" | "md" | "lg";
	/** `circle` for a person, `rounded` for an organisation or a thing. */
	export type AvatarShape = "circle" | "rounded";
	/** A hue in degrees, or `neutral` for no hue. */
	export type AvatarHue = number | "neutral";

	export type AvatarProps = WithElementRef<
		Omit<HTMLAttributes<HTMLSpanElement>, "children">
	> & {
		/** The person's or the organisation's name, as it is shown: it gives the initials and the hue. */
		name: string;
		/** The picture's address. The initials show until it has loaded, and when it fails. */
		src?: string;
		/**
		 * Makes the avatar an image with this name, for a place where no name
		 * stands beside it. Left out or empty, it is decoration and hidden from
		 * assistive technology.
		 */
		alt?: string;
		/** The box: `sm` 2rem, `md` (default) 2.5rem, `lg` 3rem. The knob `--au-avatar-size` sets another one. */
		size?: AvatarSize;
		/** `circle` (default) for a person, `rounded` for an organisation or a thing. */
		shape?: AvatarShape;
		/**
		 * Replaces the hue the name gives: degrees on the colour wheel, or
		 * `neutral` for an archived or a system account.
		 */
		hue?: AvatarHue;
	};
</script>

<script lang="ts">
	/**
	 * @component
	 * Avatar: the picture or the initials beside a person's or an
	 * organisation's name. The name picks one of twelve hues, the same on the
	 * server and in the browser, and one formula turns it into a quiet tint
	 * with darker letters. The picture lies over the initials, so nothing moves
	 * or flashes while it loads. Decoration unless `alt` names it.
	 */
	import UserRound from "@lucide/svelte/icons/user-round";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { hueOf, initialsOf } from "./identity.js";

	let {
		ref = $bindable(null),
		class: className,
		name,
		src,
		alt,
		size = "md",
		shape = "circle",
		hue,
		...rest
	}: AvatarProps = $props();

	const aurora = useAurora();
	const initials = $derived(initialsOf(name, aurora.locale));
	const angle = $derived(hue === "neutral" ? undefined : (hue ?? hueOf(name)));

	/** How the last picture ended, and which one it was: a new `src` starts over. */
	let settled = $state.raw<{ src: string | null; as: "loaded" | "failed" }>();
	const picture = $derived(
		!src ? undefined : settled?.src === src ? settled.as : "loading",
	);

	let image = $state<HTMLImageElement | null>(null);

	function settle(img: HTMLImageElement, as: "loaded" | "failed") {
		// The late answer of a picture that has been replaced says nothing about this one.
		if (img !== image) return;
		settled = { src: img.getAttribute("src"), as };
	}

	// A picture that was there before hydration: Svelte replays its load event
	// through an inline handler, which a strict content security policy blocks.
	// A width of 0 is a failure or a drawing without a size of its own: decoding tells.
	$effect(() => {
		const img = image;
		if (!img?.complete) return;
		if (img.naturalWidth > 0) settle(img, "loaded");
		else
			img.decode?.().then(
				() => settle(img, "loaded"),
				() => settle(img, "failed"),
			);
	});
</script>

<span
	bind:this={ref}
	data-slot="avatar"
	data-size={size}
	data-shape={shape}
	data-state={picture}
	data-neutral={hue === "neutral" ? "" : undefined}
	role={alt ? "img" : undefined}
	aria-label={alt || undefined}
	aria-hidden={alt ? undefined : "true"}
	class={cn("avatar", className)}
	{...rest}
	style:--_hue={angle}
>
	{#if initials}
		<span data-slot="avatar-initials">{initials}</span>
	{:else}
		<span data-slot="avatar-icon"><UserRound aria-hidden="true" /></span>
	{/if}
	{#if src && picture !== "failed"}
		{#key src}
			<img
				bind:this={image}
				data-slot="avatar-image"
				{src}
				alt=""
				decoding="async"
				draggable="false"
				onload={(e) => settle(e.currentTarget as HTMLImageElement, "loaded")}
				onerror={(e) => settle(e.currentTarget as HTMLImageElement, "failed")}
			/>
		{/key}
	{/if}
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* One formula for every hue: the same lightness and chroma, so no name is
		   louder than another. The contrast guard reads the two lines from here. */
		.avatar {
			--_step: 2.5rem;
			--_size: var(--au-avatar-size, var(--_step));
			--_fill: light-dark(oklch(0.93 0.045 var(--_hue)), oklch(0.36 0.055 var(--_hue)));
			--_ink: light-dark(oklch(0.38 0.1 var(--_hue)), oklch(0.92 0.05 var(--_hue)));
			position: relative;
			display: inline-grid;
			flex: none;
			place-items: center;
			box-sizing: border-box;
			inline-size: var(--_size);
			block-size: var(--_size);
			vertical-align: middle;
			border-radius: var(--au-avatar-radius, 9999px);
			background: var(--au-avatar-fill, var(--_fill));
			color: var(--au-avatar-ink, var(--_ink));
			font-size: max(0.6875rem, var(--_size) * 0.38);
			font-weight: 600;
			font-variant-numeric: normal;
			letter-spacing: normal;
			line-height: 1;
			white-space: nowrap;
			/* A copied row says the name, not "AH" in front of it. */
			user-select: none;
			/* Printers drop fills, and Dark letters are too light for bare paper. */
			print-color-adjust: exact;
		}
		.avatar[data-size="sm"] {
			--_step: 2rem;
		}
		.avatar[data-size="lg"] {
			--_step: 3rem;
		}
		/* A quarter of the box, never rounder than the card it sits in. */
		.avatar[data-shape="rounded"] {
			border-radius: var(--au-avatar-radius, min(var(--au-radius-surface), var(--_size) * 0.25));
		}
		.avatar[data-neutral] {
			--_fill: var(--au-neutral-tint);
			--_ink: var(--au-neutral-on-tint);
		}
		/* Centred on the capitals, not on the line, where the browser can. */
		[data-slot="avatar-initials"] {
			text-box: trim-both cap alphabetic;
		}
		[data-slot="avatar-icon"] {
			display: grid;
		}
		[data-slot="avatar-icon"] > :global(svg) {
			inline-size: calc(var(--_size) * 0.55);
			block-size: calc(var(--_size) * 0.55);
		}
		[data-slot="avatar-image"] {
			position: absolute;
			inset: 0;
			inline-size: 100%;
			block-size: 100%;
			max-inline-size: none;
			border-radius: inherit;
			object-fit: cover;
		}
		/* A picture with clear parts shows the fill through them, not the letters. */
		.avatar[data-state="loaded"] > :is([data-slot="avatar-initials"], [data-slot="avatar-icon"]) {
			visibility: hidden;
		}
		/* The edge of a picture as pale as the page. */
		.avatar[data-state="loaded"]::after {
			content: "";
			position: absolute;
			inset: 0;
			border-radius: inherit;
			box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--au-ink-1) 8%, transparent);
			pointer-events: none;
		}
		@media (forced-colors: active) {
			.avatar {
				border: 1px solid CanvasText;
				background: Canvas;
				color: CanvasText;
			}
		}
	}
</style>

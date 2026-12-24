<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** `full` is the wordmark, `mark` the square mark, `auto` the wordmark that becomes the mark (or the monogram) when its slot is narrow. */
	export type BrandMarkVariant = "auto" | "full" | "mark";
	/** The height: `sm` 24, `md` 28, `lg` 40, `xl` 96 px. */
	export type BrandMarkSize = "sm" | "md" | "lg" | "xl";

	export type BrandMarkProps = WithElementRef<
		Omit<HTMLAttributes<HTMLSpanElement>, "children">
	> & {
		/**
		 * Which form of the logo: `full`, `mark`, or `auto` (default), which
		 * fills its slot and shows the mark when the slot is under 8rem wide. A
		 * logo without a mark shows the monogram there.
		 */
		variant?: BrandMarkVariant;
		/** The height: `sm` 24, `md` (default) 28, `lg` 40, `xl` 96 px. */
		size?: BrandMarkSize;
		/** Show the brand's name as text beside the logo; a brand without a logo always names itself unless `variant` is `mark`. */
		showName?: boolean;
	};

	/** A logo without intrinsic sizes is reported once per page load, in development. */
	let warned = false;
</script>

<script lang="ts">
	/**
	 * @component
	 * BrandMark: the app's brand from the Aurora context, as its logo, its
	 * square mark, or a monogram tile with the name when it has no logo. A
	 * Light and a Dark image are both in the page and the nearest mode scope
	 * shows one, in CSS, so the server's page is right before any script runs.
	 * A `[data-nav-ground="dark"]` element is dark until a nested mode scope.
	 */
	import { DEV } from "esm-env";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";

	let {
		ref = $bindable(null),
		class: className,
		variant = "auto",
		size = "md",
		showName = false,
		...rest
	}: BrandMarkProps = $props();

	const aurora = useAurora();
	const brand = $derived(aurora.brand);
	const logo = $derived(brand?.logo);
	const name = $derived(brand?.name ?? "");
	const alt = $derived(logo?.alt || name);
	const showsFull = $derived(variant !== "mark" || !logo?.mark);
	const showsMark = $derived(!!logo?.mark && variant !== "full");
	/** A narrow slot has no room for the wordmark: without a square mark the monogram stands in. */
	const showsMonogram = $derived(!!brand && !logo?.mark && (!logo || variant === "auto"));
	const named = $derived(showName || (!logo && variant !== "mark"));

	/** The first letter with its combining marks, in upper case. */
	const initial = $derived(
		(/^\P{M}\p{M}*/u.exec(name.trim())?.[0] ?? "").toLocaleUpperCase(aurora.locale),
	);

	$effect(() => {
		if (!DEV || warned || !logo) return;
		const unsized =
			showsFull && (logo.width === undefined || logo.height === undefined)
				? "logo has no width and height"
				: showsMark && (logo.markWidth === undefined || logo.markHeight === undefined)
					? "square mark has no markWidth and markHeight"
					: "";
		if (unsized) {
			warned = true;
			console.warn(
				`BrandMark: the brand's ${unsized}; it reserves its height only, so the page shifts when the image loads.`,
			);
		}
	});

	/** Every image carries the text: a hidden one is `display: none`, so only the visible one is read. A shown name speaks for all. */
	const imageAlt = $derived(named ? "" : alt);
</script>

<span
	bind:this={ref}
	data-slot="brand-mark"
	data-variant={variant}
	data-size={size}
	class={cn("brand-mark", className)}
	{...rest}
>
	{#if logo}
		{#if showsFull}
			<img
				data-slot="brand-mark-image"
				data-form="full"
				data-scheme="light"
				data-paired={logo.dark ? "" : undefined}
				src={logo.light}
				width={logo.width}
				height={logo.height}
				alt={imageAlt}
			/>
			{#if logo.dark}
				<img
					data-slot="brand-mark-image"
					data-form="full"
					data-scheme="dark"
					src={logo.dark}
					width={logo.width}
					height={logo.height}
					alt={imageAlt}
				/>
			{/if}
		{/if}
		{#if showsMark}
			<img
				data-slot="brand-mark-image"
				data-form="mark"
				src={logo.mark}
				width={logo.markWidth}
				height={logo.markHeight}
				alt={imageAlt}
			/>
		{/if}
	{/if}
	{#if showsMonogram}
		<span
			data-slot="brand-mark-monogram"
			data-form={logo ? "mark" : undefined}
			aria-hidden={named ? "true" : undefined}
			role={named ? undefined : "img"}
			aria-label={named ? undefined : alt}>{initial}</span
		>
	{/if}
	{#if named && name}
		<span data-slot="brand-mark-name">{name}</span>
	{/if}
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		/* Which image shows is inherited, so the nearest scope wins. A scope is
		   what the tokens take for one: the mode attribute alone repaints no
		   surface, so it does not change the logo either. `:where` gives every
		   rule the same weight and the order decides, as in the tokens. */
		:global(:where([data-aurora-brand], [data-theme])) {
			--_logo-light: block;
			--_logo-dark: none;
		}
		@media (prefers-color-scheme: dark) {
			:global(:where([data-aurora-brand], [data-theme]):where([data-aurora-mode="system"])) {
				--_logo-light: none;
				--_logo-dark: block;
			}
		}
		/* `.dark` counts without a scope attribute too: an app may set only the class. */
		:global(:where(.dark, [data-nav-ground="dark"])),
		:global(:where([data-aurora-brand], [data-theme]):where([data-aurora-mode="dark"])) {
			--_logo-light: none;
			--_logo-dark: block;
		}
		.brand-mark {
			--_h: 1.75rem;
			--_name: 1rem;
			--_tile: var(--au-radius-inner);
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			vertical-align: middle;
			min-inline-size: 0;
			min-block-size: var(--_h);
			color: var(--au-ink-1);
		}
		.brand-mark[data-size="sm"] {
			--_h: 1.5rem;
			--_name: 0.875rem;
		}
		.brand-mark[data-size="lg"] {
			--_h: 2.5rem;
			--_name: 1.25rem;
			--_tile: var(--au-radius-control);
			gap: 0.625rem;
		}
		.brand-mark[data-size="xl"] {
			--_h: 6rem;
			--_name: 2.5rem;
			--_tile: var(--au-radius-stage);
			gap: 1rem;
		}
		[data-slot="brand-mark-image"] {
			display: block;
			flex: none;
			inline-size: auto;
			block-size: var(--_h);
			max-inline-size: 100%;
			object-fit: contain;
		}
		[data-slot="brand-mark-image"][data-paired] {
			display: var(--_logo-light, block);
		}
		[data-slot="brand-mark-image"][data-scheme="dark"] {
			display: var(--_logo-dark, none);
		}
		[data-slot="brand-mark-monogram"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: var(--_h);
			block-size: var(--_h);
			border-radius: var(--_tile);
			background: var(--au-primary-tint);
			color: var(--au-primary-on-tint);
			font-size: calc(var(--_h) * 0.5);
			font-weight: 600;
			line-height: 1;
		}
		[data-slot="brand-mark-name"] {
			min-inline-size: 0;
			font-size: var(--_name);
			font-weight: 600;
			line-height: 1.2;
			/* It wraps between words only: a word longer than the slot ends in dots, never in the middle of itself. */
			overflow: hidden;
			text-overflow: ellipsis;
		}
		/* auto: the wordmark, and the mark when the slot is narrow. */
		.brand-mark[data-variant="auto"] {
			display: flex;
			position: relative;
			inline-size: 100%;
			/* A container is sized without its content: in a parent that hugs it, it would be 0 wide. */
			min-inline-size: var(--_h);
			container-type: inline-size;
		}
		.brand-mark[data-variant="auto"] [data-form="mark"] {
			display: none;
		}
		@container (inline-size < 8rem) {
			.brand-mark[data-variant="auto"] [data-form="full"] {
				display: none;
			}
			.brand-mark[data-variant="auto"] [data-form="mark"] {
				display: block;
			}
			.brand-mark[data-variant="auto"] [data-slot="brand-mark-monogram"] {
				display: inline-grid;
			}
			/* No room beside the mark: the name is read, not shown. */
			.brand-mark[data-variant="auto"] [data-slot="brand-mark-name"] {
				position: absolute;
				inline-size: 1px;
				block-size: 1px;
				margin: -1px;
				overflow: hidden;
				clip-path: inset(50%);
				white-space: nowrap;
			}
		}
		@media (forced-colors: active) {
			[data-slot="brand-mark-monogram"] {
				border: 1px solid CanvasText;
			}
		}
	}
</style>

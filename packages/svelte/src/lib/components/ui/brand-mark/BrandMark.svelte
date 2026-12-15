<script lang="ts" module>
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";

	/** `full` is the wordmark, `mark` the square mark, `auto` the wordmark that becomes the mark when its slot is narrow. */
	export type BrandMarkVariant = "auto" | "full" | "mark";
	/** The height: `sm` 24, `md` 28, `lg` 40, `xl` 96 px. */
	export type BrandMarkSize = "sm" | "md" | "lg" | "xl";

	export type BrandMarkProps = WithElementRef<
		Omit<HTMLAttributes<HTMLSpanElement>, "children">
	> & {
		/**
		 * Which form of the logo: `full`, `mark`, or `auto` (default), which
		 * fills its slot and shows the mark when the slot is under 8rem wide.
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
	 * Light and a Dark image are both in the page and the mode shows one; a
	 * `[data-nav-ground="dark"]` ancestor always shows the Dark one.
	 */
	import { DEV } from "esm-env";
	import { cn } from "../../../utils.js";
	import { useAurora } from "../_shared/aurora-context.js";
	import { darkSchemeOf } from "./scheme.js";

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
	const named = $derived(showName || (!logo && variant !== "mark"));

	/** Whether the Dark image is the one the scheme picks; read from the page after mount. */
	let measured = $state<boolean | null>(null);
	const darkShown = $derived(measured ?? aurora.mode === "dark");
	let darkImage = $state<HTMLImageElement | null>(null);

	$effect(() => {
		// A mode change re-renders the scope's attribute: read again after it.
		void aurora.mode;
		const img = darkImage;
		if (!img) return;
		const scheme = matchMedia("(prefers-color-scheme: dark)");
		// The scheme alone decides: `display` also changes with the slot width.
		const read = () => (measured = darkSchemeOf(img, scheme.matches));
		read();
		scheme.addEventListener("change", read);
		const watch = new MutationObserver(read);
		watch.observe(document.documentElement, {
			attributes: true,
			attributeFilter: ["class", "data-aurora-mode"],
		});
		return () => {
			scheme.removeEventListener("change", read);
			watch.disconnect();
		};
	});

	$effect(() => {
		if (!DEV || warned || !logo) return;
		if (logo.width === undefined || logo.height === undefined) {
			warned = true;
			console.warn(
				"BrandMark: the brand's logo has no width and height; it reserves its height only, so the page shifts when the image loads.",
			);
		}
	});

	/** The visible image speaks the name, the hidden one nothing; a shown name speaks for both. */
	const altFor = (dark: boolean) => (named || dark !== darkShown ? "" : alt);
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
				alt={logo.dark ? altFor(false) : named ? "" : alt}
			/>
			{#if logo.dark}
				<img
					bind:this={darkImage}
					data-slot="brand-mark-image"
					data-form="full"
					data-scheme="dark"
					src={logo.dark}
					width={logo.width}
					height={logo.height}
					alt={altFor(true)}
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
				alt={named ? "" : alt}
			/>
		{/if}
	{:else if brand}
		<span data-slot="brand-mark-monogram" aria-hidden={named ? "true" : undefined} role={named ? undefined : "img"} aria-label={named ? undefined : name}>{name.slice(0, 1)}</span>
	{/if}
	{#if named && name}
		<span data-slot="brand-mark-name">{name}</span>
	{/if}
</span>

<style>
	@layer properties, theme, base, aurora.tokens, aurora.base, aurora.components, components, utilities, aurora-states;

	@layer aurora.components {
		.brand-mark {
			--_h: 1.75rem;
			--_name: 1rem;
			display: inline-flex;
			align-items: center;
			gap: 0.5rem;
			vertical-align: middle;
			min-inline-size: 0;
			block-size: var(--_h);
			color: var(--au-ink-1);
		}
		.brand-mark[data-size="sm"] {
			--_h: 1.5rem;
			--_name: 0.875rem;
		}
		.brand-mark[data-size="lg"] {
			--_h: 2.5rem;
			--_name: 1.25rem;
			gap: 0.625rem;
		}
		.brand-mark[data-size="xl"] {
			--_h: 6rem;
			--_name: 2.5rem;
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
		[data-scheme="dark"] {
			display: none;
		}
		:global(:is(.dark, [data-aurora-mode="dark"], [data-nav-ground="dark"])) [data-paired][data-scheme="light"] {
			display: none;
		}
		:global(:is(.dark, [data-aurora-mode="dark"], [data-nav-ground="dark"])) [data-scheme="dark"] {
			display: block;
		}
		@media (prefers-color-scheme: dark) {
			:global([data-aurora-mode="system"]) [data-paired][data-scheme="light"] {
				display: none;
			}
			:global([data-aurora-mode="system"]) [data-scheme="dark"] {
				display: block;
			}
		}
		/* auto: the wordmark, and the mark when the slot is narrow. */
		.brand-mark[data-variant="auto"] {
			display: flex;
			inline-size: 100%;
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
		}
		[data-slot="brand-mark-monogram"] {
			display: inline-grid;
			flex: none;
			place-items: center;
			inline-size: var(--_h);
			block-size: var(--_h);
			border-radius: var(--au-radius-control);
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
			overflow-wrap: anywhere;
		}
		@media (forced-colors: active) {
			[data-slot="brand-mark-monogram"] {
				border: 1px solid CanvasText;
			}
		}
	}
</style>

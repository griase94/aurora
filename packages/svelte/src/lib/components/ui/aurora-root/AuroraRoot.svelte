<script lang="ts" module>
	import type { Snippet } from "svelte";
	import type { HTMLAttributes } from "svelte/elements";
	import type { WithElementRef } from "../../../utils.js";
	import type { AuroraContextInput } from "../_shared/aurora-context.js";

	// `dir` and `lang` are the context's: it writes them from the locale.
	type Root = Omit<HTMLAttributes<HTMLDivElement>, "children" | "dir" | "lang">;

	export type AuroraRootProps = WithElementRef<Root> &
		AuroraContextInput & {
			/** What the context is provided to. */
			children?: Snippet;
		};
</script>

<script lang="ts">
	/**
	 * AuroraRoot: the app's one root. It provides the context (the same input
	 * as `provideAurora`) and stamps what the page needs to match it on its own
	 * element: `lang` and `dir` from the locale, the brand's id as
	 * `data-aurora-brand`, and `data-aurora-density` and `data-aurora-mode`
	 * where this root or a provider above names them. Unnamed, density and mode
	 * stay off the element, so the ones on `<html>` reach the content.
	 *
	 * The colour scheme itself is the token layer's: `mode` repaints surfaces
	 * and ink on an element that carries a brand. Such an element starts its
	 * colours anew, so a root with a brand or a `data-theme` always stamps a mode
	 * (`system` unless named): name `mode` beside it.
	 *
	 * The attributes are in the server's HTML, so the first paint has the right
	 * words, direction, scheme and density. A nested AuroraRoot provides again
	 * and stamps its own subtree.
	 */
	import { cn } from "../../../utils.js";
	import { provideAurora } from "../_shared/aurora-context.js";
	import { namedInput } from "../_shared/aurora-context.svelte.js";
	import { formRhythmAttrs } from "../field-group/form-rhythm.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		locale,
		currency,
		timeZone,
		weekStart,
		today,
		now,
		router,
		dir,
		messages,
		brand,
		density,
		mode,
		emptyIllustration,
		hourCycle,
		durationStyle,
		switchThumbGlyph,
		segmentChip,
		themeColor,
		entityRowPhoneLayout,
		tabsVariant,
		choiceCardVariant,
		overlayActions,
		overlayScrollEdge,
		dateQuickAt,
		numberSteppers,
		fileFieldVariant,
		formRhythm,
		keepHint,
		toastFace,
		toastLifetimes,
		platform,
		userAgent,
		portal,
		...rest
	}: AuroraRootProps = $props();

	// `satisfies` names every setting: one that is a prop and never handed on would do nothing.
	const aurora = provideAurora(() => ({
		locale,
		currency,
		timeZone,
		weekStart,
		today,
		now,
		router,
		dir,
		messages,
		brand,
		density,
		mode,
		emptyIllustration,
		hourCycle,
		durationStyle,
		switchThumbGlyph,
		segmentChip,
		themeColor,
		entityRowPhoneLayout,
		tabsVariant,
		choiceCardVariant,
		overlayActions,
		overlayScrollEdge,
		dateQuickAt,
		numberSteppers,
		fileFieldVariant,
		formRhythm,
		keepHint,
		toastFace,
		toastLifetimes,
		platform,
		userAgent,
		portal,
	}) satisfies Record<keyof AuroraContextInput, unknown>);

	const brandId = $derived(aurora.brand?.id);
	// A brand or theme scope restates its colours for its own mode, so it cannot inherit one.
	const stampedMode = $derived(
		brandId || rest["data-theme"] ? aurora.mode : namedInput(aurora, "mode"),
	);
</script>

<div
	bind:this={ref}
	data-slot="aurora-root"
	lang={aurora.locale}
	dir={aurora.dir}
	data-aurora-density={namedInput(aurora, "density")}
	{...formRhythmAttrs(aurora.formRhythm)}
	data-aurora-mode={stampedMode}
	data-aurora-brand={brandId}
	class={cn(className)}
	{...rest}
>
	{@render children?.()}
</div>

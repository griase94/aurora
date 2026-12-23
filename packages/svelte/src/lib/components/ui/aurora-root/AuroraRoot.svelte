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
	 * element: `lang` and `dir` from the locale, `data-aurora-density`,
	 * `data-aurora-mode` and the brand's id as `data-aurora-brand`. The
	 * colour scheme itself is the token layer's: `mode` repaints surfaces and
	 * ink on an element that carries a brand, and an inner root restamps the
	 * brand it inherits, so name `mode` where a brand is in effect.
	 *
	 * The attributes are in the server's HTML, so the first paint has the right
	 * words, direction, scheme and density. A nested AuroraRoot provides again
	 * and stamps its own subtree.
	 */
	import { cn } from "../../../utils.js";
	import { provideAurora } from "../_shared/aurora-context.js";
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
		entityRowPhoneLayout,
		tabsVariant,
		dateQuickAt,
		formRhythm,
		toastLifetimes,
		platform,
		userAgent,
		portal,
		...rest
	}: AuroraRootProps = $props();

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
		entityRowPhoneLayout,
		tabsVariant,
		dateQuickAt,
		formRhythm,
		toastLifetimes,
		platform,
		userAgent,
		portal,
	}));
</script>

<div
	bind:this={ref}
	data-slot="aurora-root"
	lang={aurora.locale}
	dir={aurora.dir}
	data-aurora-density={aurora.density}
	{...formRhythmAttrs(aurora.formRhythm)}
	data-aurora-mode={aurora.mode}
	data-aurora-brand={aurora.brand?.id}
	class={cn(className)}
	{...rest}
>
	{@render children?.()}
</div>

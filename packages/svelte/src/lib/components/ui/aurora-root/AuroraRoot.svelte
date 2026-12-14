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
	 * `data-aurora-mode` with `color-scheme`, and the brand's id as
	 * `data-aurora-brand`.
	 *
	 * The attributes are in the server's HTML, so the first paint has the right
	 * words, direction, scheme and density. A nested AuroraRoot provides again
	 * and stamps its own subtree.
	 */
	import { cn } from "../../../utils.js";
	import { provideAurora } from "../_shared/aurora-context.js";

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
		platform,
		userAgent,
		portal,
	}));

	const scheme = $derived(
		aurora.mode === "system" ? "light dark" : aurora.mode,
	);
</script>

<div
	bind:this={ref}
	data-slot="aurora-root"
	lang={aurora.locale}
	dir={aurora.dir}
	data-aurora-density={aurora.density}
	data-aurora-mode={aurora.mode}
	data-aurora-brand={aurora.brand?.id}
	style:color-scheme={scheme}
	class={cn(className)}
	{...rest}
>
	{@render children?.()}
</div>

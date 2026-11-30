<!-- One generated brand on two panels, Light and Dark: `createBrand` makes
     it from the input, `applyBrand` puts it on each panel, so the kit parts
     inside re-theme and nothing outside changes. Below: what the contrast
     solver moved. -->
<script lang="ts">
	import { applyBrand, createBrand, type BrandInput } from "@aurora/tokens/brand";
	import { Button } from "@aurora/svelte/button";

	interface Props {
		input: BrandInput;
		/** The line above the panels: what this input shows. */
		title: string;
	}
	let { input, title }: Props = $props();

	const brand = $derived(createBrand(input));
	const moved = $derived(brand.diagnostics.filter((d) => d.level === "adjusted"));
	const advisories = $derived(brand.diagnostics.filter((d) => d.level === "advisory"));

	/** Puts the brand on a panel, and again when the input changes. */
	function wear(node: HTMLElement, mode: "light" | "dark") {
		$effect(() => applyBrand(node, brand, mode));
	}
</script>

<figure class="m-0 grid gap-3">
	<figcaption class="text-ink-700 text-body">
		<span class="text-ink-900 font-medium">{title}</span>
		<code class="text-meta ml-2">{JSON.stringify({ primary: input.primary, accent: input.accent, ground: input.ground })}</code>
	</figcaption>
	<div class="grid gap-3 sm:grid-cols-2">
		{#each ["light", "dark"] as const as mode (mode)}
			<div
				use:wear={mode}
				class={[
					"rounded-surface bg-wash text-ink-900 grid gap-3 p-4",
					mode === "dark" && "dark",
				]}
			>
				<div class="rounded-surface bg-card shadow-elev-1 grid gap-3 p-4">
					<p class="text-meta text-ink-500 m-0">{mode === "light" ? "Light" : "Dark"}</p>
					<p class="text-title-s m-0 font-semibold">Shift plan, week 47</p>
					<p class="text-body text-ink-700 m-0">
						Three shifts are open. <span class="text-primary-text font-medium">Assign them</span>
						before Friday.
					</p>
					<p class="m-0 flex flex-wrap items-center gap-2">
						<span class="bg-brand-tint text-brand-on-tint text-meta rounded-full px-2.5 py-1 font-medium">New</span>
						<span class="bg-severity-warn-tint text-severity-warn-on-tint text-meta rounded-full px-2.5 py-1 font-medium">2 open</span>
						<span class="bg-brand-vivid inline-block size-3 rounded-full" aria-hidden="true"></span>
						<span class="text-meta text-ink-500">identity mark</span>
					</p>
					<div class="flex flex-wrap gap-2">
						<Button>Publish plan</Button>
						<Button variant="secondary">Save draft</Button>
					</div>
				</div>
			</div>
		{/each}
	</div>
	{#if moved.length > 0 || advisories.length > 0}
		<ul class="text-meta text-ink-700 m-0 grid list-none gap-1 p-0">
			{#each moved as d (d.code + d.role + d.mode)}
				<li><span class="text-ink-900 font-medium">Adjusted.</span> {d.message}</li>
			{/each}
			{#each advisories as d (d.code + d.role + d.mode)}
				<li><span class="text-ink-900 font-medium">Note.</span> {d.message}</li>
			{/each}
		</ul>
	{:else}
		<p class="text-meta text-ink-500 m-0">The solver moved nothing: every pair held as assigned.</p>
	{/if}
</figure>

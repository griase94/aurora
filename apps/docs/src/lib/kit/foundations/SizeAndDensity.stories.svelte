<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { CONTROL_ROW_SCOPE, CONTROL_SIZES } from "@aurora/svelte/density";
	import DensityMapTable from "../handbuch/DensityMapTable.svelte";

	const { Story } = defineMeta({ title: "Foundations/Size and density" });

	const HEIGHT = {
		sm: "h-control-sm",
		md: "h-control-md",
		lg: "h-control-lg",
		xl: "h-control-xl",
	} as const;
</script>

<Story name="The ladder" exportName="Ladder" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-4">
			{#each CONTROL_SIZES as size (size)}
				<figure class="m-0 flex flex-col items-center gap-2">
					<span
						class="bg-muted text-ink-900 rounded-control inline-flex w-20 items-center justify-center text-body font-semibold {HEIGHT[size]}"
						data-size={size}>{size}</span
					>
					<figcaption class="text-meta text-ink-500"><code>h-control-{size}</code></figcaption>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="The row scope" exportName="RowScope" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-stack">
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">A form: md is the field height</figcaption>
				<div class="flex flex-wrap items-center gap-2">
					<span class="bg-muted rounded-control text-body inline-flex h-control-md items-center px-4">Name</span>
					<span class="bg-muted rounded-control text-body inline-flex h-control-md items-center px-4">Save</span>
				</div>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">A toolbar in the row scope: md is the row height</figcaption>
				<div class="flex flex-wrap items-center gap-2 {CONTROL_ROW_SCOPE.class}" {...CONTROL_ROW_SCOPE.attrs}>
					<span class="bg-muted rounded-control text-body inline-flex h-control-md items-center px-4">Filter</span>
					<span class="bg-muted rounded-control text-body inline-flex h-control-md items-center px-4">Export</span>
				</div>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="The density map" exportName="Map" tags={["!dev"]}>
	{#snippet template()}
		<DensityMapTable caption="Size and density tokens per density" />
	{/snippet}
</Story>

<Story name="Selected and current" exportName="SelectedCurrent" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-stack">
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">Selected: a filled chip with a check</figcaption>
				<div class="flex flex-wrap items-center gap-2">
					<span class="bg-selected text-on-selected rounded-control text-body inline-flex h-control-sm items-center gap-1.5 px-3 font-semibold" data-state="checked">
						<svg aria-hidden="true" viewBox="0 0 16 16" class="size-4" fill="none" stroke="currentColor" stroke-width="2.25" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 8.5l3 3 6-7" /></svg>
						Weekly
					</span>
					<span class="border-field-edge text-ink-700 rounded-control text-body inline-flex h-control-sm items-center border px-3" data-state="unchecked">Monthly</span>
				</div>
			</figure>
			<figure class="m-0 flex flex-col gap-2">
				<figcaption class="text-meta text-ink-500">Current: a soft ground with an underline</figcaption>
				<div class="border-hairline flex flex-wrap items-end gap-1 border-b">
					<span class="bg-current-fill text-current-ink text-body inline-flex h-control-sm items-center rounded-t-[var(--au-radius-control)] border-b-2 border-(--au-current-indicator) px-3 font-semibold" aria-current="page">Overview</span>
					<span class="text-ink-700 text-body inline-flex h-control-sm items-center border-b-2 border-transparent px-3">Members</span>
				</div>
			</figure>
		</div>
	{/snippet}
</Story>

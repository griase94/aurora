<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { ChevronSlide } from "./index.js";
	import ScrollRegion from "$kit/handbuch/ScrollRegion.svelte";
	import type { KitParameters } from "$kit/kit-parameters";

	// A decorative chevron that answers its host ([data-chevron-host]): hover or keyboard
	// focus nudges it 2px the way it points; `open` turns it into a disclosure
	// indicator and stops the nudge.
	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { ChevronSlide } from "@aurora/svelte/chevron-slide";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "The chevron that answers its host: it points, and nudges the way it points while the host is hovered or focused.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/chevron-slide/ChevronSlide.svelte",
		tokens: ["--dur-fast", "--ease-out"],
		related: ["Components/Actions/DrillLink", "Components/Actions/QuietAction"],
		guards: ["packages/svelte/src/lib/components/ui/chevron-slide/ChevronSlide.test.ts"],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/ChevronSlide",
		component: ChevronSlide,
		tags: ["status:unverified"],
		parameters: {
			kit,
			docs: {
				description: {
					component:
						"Decorative (aria-hidden) chevron. It reads one inherited property, `--chevron-nudge`: a host marked `data-chevron-host` sets it to 2px while hovered (hover-capable pointers) or keyboard-focused, and the `lift` utility sets it on its own. 2px along `dir`, `--dur-fast` (150ms) on `--ease-out`. `open` rotates it (right → down, down → up) as a disclosure indicator. `right` points to the inline end, so it mirrors under RTL. Sizes sm / md / lg. Reduced motion: no nudge, instant rotation.",
				},
			},
		},
		argTypes: {
			open: { control: "boolean" },
			dir: { control: "inline-radio", options: ["right", "down"] },
			size: { control: "inline-radio", options: ["sm", "md", "lg"] },
		},
	});
</script>

<script lang="ts">
	let openR = $state(false);
	let openD = $state(false);
	const hostClass =
		"inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-sm font-medium text-ink-900 hover:bg-muted focus-visible:focus-ring";
</script>

<Story name="Playground" args={{ open: false, dir: "right", size: "md" }}>
	{#snippet template(args)}
		<button type="button" data-chevron-host class={hostClass}>Alle Auslagen ansehen <ChevronSlide {...args} class="text-ink-500" /></button>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="Rest: in a quiet action" exportName="QuietAction">
	{#snippet template()}
		<a href="#auslagen" data-chevron-host class="{hostClass} text-primary-text" onclick={(e) => e.preventDefault()}>
			Alle Auslagen ansehen <ChevronSlide />
		</a>
	{/snippet}
</Story>

<Story name="Open: disclosure" exportName="Disclosure">
	{#snippet template()}
		<div class="flex max-w-sm flex-col gap-1">
			<button type="button" data-chevron-host class={hostClass} aria-expanded={openR} onclick={() => (openR = !openR)}>
				<ChevronSlide open={openR} class="text-ink-500" /> Details zur Erstattung
			</button>
			{#if openR}<p class="m-0 ps-9 text-sm text-ink-500">Überwiesen am 14.09.</p>{/if}
			<button type="button" data-chevron-host class="{hostClass} justify-between" aria-expanded={openD} onclick={() => (openD = !openD)}>
				Weitere Angaben <ChevronSlide dir="down" open={openD} class="text-ink-500" />
			</button>
			{#if openD}<p class="m-0 px-3 text-sm text-ink-500">Projekt, Sphäre und Notiz.</p>{/if}
		</div>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="All variants × states" exportName="Matrix">
	{#snippet template()}
		<div class="flex flex-col gap-6">
			{#each ["ltr", "rtl"] as const as d (d)}
				<!-- The title stands above the table in reading direction, so the RTL
				     note neither wraps to the table's width nor aligns to the right. -->
				<div class="flex flex-col gap-1">
				<p class="m-0 text-meta font-semibold text-ink-500">{d === "ltr" ? "LTR" : "RTL (right = inline end: mirrored, nudges the other way)"}</p>
				<!-- Scrolls sideways at 200 % text instead of pushing the page. -->
				<ScrollRegion label={d === "ltr" ? "Chevron matrix, left to right" : "Chevron matrix, right to left"} axis="x" specimen>
				<table dir={d} class="text-sm text-ink-700" style="border-collapse: separate; border-spacing: 24px 10px">
					<thead>
						<!-- Every head starts where its column's chevrons start. -->
						<tr class="text-meta text-ink-500 [&>th]:text-start [&>th]:font-medium">
							<th scope="col">dir · size</th><th scope="col">rest</th><th scope="col">host hovered</th><th scope="col">open</th>
						</tr>
					</thead>
					<tbody>
						{#each ["right", "down"] as const as dir (dir)}
							{#each ["sm", "md", "lg"] as const as size (size)}
								<tr>
									<th scope="row" class="font-medium" style="text-align: start">{dir} · {size}</th>
									<td><span data-chevron-host class="inline-flex"><ChevronSlide {dir} {size} /></span></td>
									<td><span data-chevron-host class="inline-flex" data-hovered><ChevronSlide {dir} {size} /></span></td>
									<td><span data-chevron-host class="inline-flex"><ChevronSlide {dir} {size} open /></span></td>
								</tr>
							{/each}
						{/each}
					</tbody>
				</table>
				</ScrollRegion>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

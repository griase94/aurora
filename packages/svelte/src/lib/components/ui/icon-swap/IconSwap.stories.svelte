<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { IconSwap } from "./index.js";
	import ScrollRegion from "$kit/handbuch/ScrollRegion.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Copy from "@lucide/svelte/icons/copy";
	import Check from "@lucide/svelte/icons/check";
	import Circle from "@lucide/svelte/icons/circle";
	import CircleCheck from "@lucide/svelte/icons/circle-check";

	// Two glyphs in one fixed cell, cross-faded (default) or drawn in (`draw`).
	// Every story below is live: click the host to swap.
	const kit: KitParameters = {
		status: "unverified",
		purpose: "Two glyphs in one fixed cell, so a swap never nudges the label beside it and never pops.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/icon-swap/IconSwap.svelte",
		tokens: ["--dur-swap", "--dur-draw", "--ease-out"],
		related: ["Components/Actions/CopyField", "Components/Actions/Button"],
		guards: ["packages/svelte/src/lib/components/ui/icon-swap/IconSwap.test.ts"],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/IconSwap",
		component: IconSwap,
		tags: ["status:unverified"],
		parameters: {
			kit,
			docs: {
				description: {
					component:
						"Swaps two glyphs inside one fixed 1×1 grid cell, so the label beside it never shifts and nothing pops. `crossfade` (default): opacity + scale 0.5 + 2px blur, 220ms. `draw`: glyph b's strokes draw in via stroke-dashoffset, 250ms. Reduced motion (or `instant`) swaps without transition. The inactive glyph is `aria-hidden` and `inert`; `label` is spoken through the shared polite region outside the host ($lib/a11y/announce), so a text button keeps its own name.",
				},
			},
		},
		argTypes: {
			swapped: { control: "boolean", description: "false shows `a`, true shows `b`." },
			draw: { control: "boolean", description: "b's strokes draw in instead of cross-fading." },
			size: { control: "select", options: ["inherit", "sm", "md", "lg"] },
			instant: { control: "boolean", description: "Force the reduced-motion path (stills, tests)." },
			label: { control: "text", description: "Spoken politely each time b appears, through the shared region outside the host." },
		},
	});

	const SIZES = ["sm", "md", "lg"] as const;
</script>

<script lang="ts">
	let copied = $state(false);
	let timer: ReturnType<typeof setTimeout> | undefined;
	function copy() {
		copied = true;
		clearTimeout(timer);
		timer = setTimeout(() => (copied = false), 1600);
	}
	let checked = $state(false);
</script>

<Story name="Playground" args={{ swapped: false, draw: false, size: "lg", instant: false, label: "Kopiert" }}>
	{#snippet template(args)}
		<IconSwap {...args}>
			{#snippet a()}<Copy />{/snippet}
			{#snippet b()}<Check class="text-severity-success-text" />{/snippet}
		</IconSwap>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="Crossfade: copy → check" exportName="Crossfade">
	{#snippet template()}
		<button
			type="button"
			onclick={copy}
			aria-label="IBAN kopieren"
			class="inline-flex min-h-11 items-center gap-2 rounded-control bg-card px-3 text-sm text-ink-900 shadow-elev-1 focus-visible:focus-ring"
		>
			<IconSwap swapped={copied} size="md" label="Kopiert">
				{#snippet a()}<Copy />{/snippet}
				{#snippet b()}<Check class="text-severity-success-text" />{/snippet}
			</IconSwap>
			<span class="text-id">DE02 7001 0080 0001 2345 67</span>
		</button>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="In a text button: the name stays" exportName="TextButton">
	{#snippet template()}
		<div class="flex flex-col items-start gap-2">
			<button
				type="button"
				onclick={copy}
				class="inline-flex min-h-11 items-center gap-2 rounded-control bg-card px-3 text-sm font-medium text-ink-900 shadow-elev-1 focus-visible:focus-ring"
			>
				<IconSwap swapped={copied} size="md" label="Kopiert">
					{#snippet a()}<Copy />{/snippet}
					{#snippet b()}<Check class="text-severity-success-text" />{/snippet}
				</IconSwap>
				Kopieren
			</button>
			<p class="m-0 max-w-[60ch] text-meta text-ink-500">
				Accessible name before and after the swap: „Kopieren“. „Kopiert“ is spoken once through the shared polite region at the end of the page.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Draw: success check" exportName="Draw">
	{#snippet template()}
		<button
			type="button"
			aria-pressed={checked}
			onclick={() => (checked = !checked)}
			class="inline-flex min-h-11 items-center gap-2 rounded-control bg-card px-3 text-sm text-ink-900 shadow-elev-1 focus-visible:focus-ring"
		>
			<IconSwap swapped={checked} draw size="lg">
				{#snippet a()}<Circle class="text-ink-500" />{/snippet}
				{#snippet b()}<CircleCheck class="text-severity-success-text" />{/snippet}
			</IconSwap>
			Beleg geprüft
		</button>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="All variants × states" exportName="Matrix">
	{#snippet template()}
		<ScrollRegion label="IconSwap variants and states" specimen>
		<table class="text-sm text-ink-700" style="border-collapse: separate; border-spacing: 24px 10px">
			<thead>
				<tr class="text-left text-xs text-ink-500">
					<th scope="col">variant</th>
					{#each SIZES as s (s)}<th scope="col" class="whitespace-nowrap">{s} · a</th><th scope="col" class="whitespace-nowrap">{s} · b</th>{/each}
				</tr>
			</thead>
			<tbody>
				{#each [false, true] as draw (draw)}
					<tr>
						<th scope="row" class="text-left font-medium">{draw ? "draw" : "crossfade"}</th>
						{#each SIZES as s (s)}
							{#each [false, true] as swapped (swapped)}
								<td>
									<IconSwap {swapped} {draw} size={s} instant>
										{#snippet a()}<Circle class="text-ink-500" />{/snippet}
										{#snippet b()}<CircleCheck class="text-severity-success-text" />{/snippet}
									</IconSwap>
								</td>
							{/each}
						{/each}
					</tr>
				{/each}
			</tbody>
		</table>
		</ScrollRegion>
	{/snippet}
</Story>

<Story tags={["!dev"]} name="Reduced motion (instant)" exportName="ReducedMotion" args={{ swapped: false, instant: true, size: "lg" }}>
	{#snippet template(args)}
		<p class="m-0 mb-3 text-sm text-ink-500">Toggle <code>swapped</code> in Controls: the glyph changes with no transition.</p>
		<IconSwap {...args}>
			{#snippet a()}<Copy />{/snippet}
			{#snippet b()}<Check class="text-severity-success-text" />{/snippet}
		</IconSwap>
	{/snippet}
</Story>

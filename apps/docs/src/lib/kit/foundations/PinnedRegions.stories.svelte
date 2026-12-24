<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { stuck } from "@aurora/svelte/actions";
	import { Button } from "@aurora/svelte/button";
	import { scrollEdge } from "@aurora/svelte/sticky-action-bar";
	import { LOOK_AXES } from "@aurora/tokens/tokens";

	const { Story } = defineMeta({ title: "Foundations/Pinned regions" });

	const VISITS = Array.from({ length: 40 }, (_, i) => ({ id: 1041 + i, what: "Boiler service", where: `Mill Road ${i + 2}` }));
	const MONTHS = [
		{ name: "October", visits: VISITS.slice(0, 8) },
		{ name: "September", visits: VISITS.slice(8, 16) },
		{ name: "August", visits: VISITS.slice(16, 24) },
	];
</script>

{#snippet scroller(edge: string)}
	<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
	<div data-edge-frame={edge} data-aurora-pinned={edge} class="h-96 min-w-0 overflow-y-auto rounded-surface bg-background shadow-elev-1 [--au-pinned-fill:var(--au-surface)]" tabindex="0" role="region" aria-label="Visits, {edge}">
		<div use:stuck data-bar="head" class="sticky top-0 z-10 flex min-h-14 items-center px-4 chrome-pinned pinned-fade-below">
			<h3 class="m-0 text-title-s font-semibold text-ink-900">data-aurora-pinned="{edge}"</h3>
		</div>
		{@render rows(VISITS.slice(0, 24))}
		<div use:scrollEdge data-bar="foot" class="sticky bottom-0 z-10 flex justify-end px-4 py-2 chrome-pinned pinned-fade-above">
			<Button>Plan a visit</Button>
		</div>
	</div>
{/snippet}

{#snippet rows(visits: typeof VISITS)}
	<ul data-rows class="m-0 flex list-none flex-col gap-3 p-0 px-4 pb-4">
		{#each visits as visit (visit.id)}
			<li class="rounded-xl bg-card p-4 text-body text-ink-700 shadow-elev-1"><span class="font-medium text-ink-900">Job {visit.id}</span>, {visit.what}, {visit.where}</li>
		{/each}
	</ul>
{/snippet}

<Story name="A bar and its fade" exportName="Fade" tags={["!dev"]}>
	{#snippet template()}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="h-96 max-w-2xl overflow-y-auto rounded-surface bg-background shadow-elev-1 [--au-pinned-fill:var(--au-surface)]" tabindex="0" role="region" aria-label="Visits, with a head and a foot">
			<div use:stuck class="sticky top-0 z-10 flex min-h-14 items-center px-4 chrome-pinned pinned-fade-below">
				<h3 class="m-0 text-title-s font-semibold text-ink-900">Visits</h3>
			</div>
			{@render rows(VISITS.slice(0, 24))}
			<div use:scrollEdge class="sticky bottom-0 z-10 flex justify-end px-4 py-2 chrome-pinned pinned-fade-above">
				<Button>Plan a visit</Button>
			</div>
		</div>
	{/snippet}
</Story>

<!-- Opens a little way down, so rows lie under both bars. -->
<Story
	name="Fade or line"
	exportName="Edge"
	tags={["!dev"]}
	play={async ({ canvasElement }) => {
		for (const frame of canvasElement.querySelectorAll<HTMLElement>("[data-edge-frame]")) frame.scrollTop = 210;
	}}
>
	{#snippet template()}
		<div class="grid w-full gap-6 md:grid-cols-2">
			{#each LOOK_AXES.pinned.presets as edge (edge)}{@render scroller(edge)}{/each}
		</div>
	{/snippet}
</Story>

<Story name="On a page with a gradient" exportName="Gradient" tags={["!dev"]} parameters={{ layout: "fullscreen" }}>
	{#snippet template(_args, ctx)}
		<!-- The page's own gradient fills the window and stands still; the bars name it as their fill. -->
		<div
			class={ctx.viewMode === "docs" ? "relative h-96 overflow-hidden rounded-surface" : "fixed inset-0"}
			style="background: var(--au-shell-ground) 0 0 / 100vw 100dvh fixed"
		>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div data-scroller class="absolute inset-0 overflow-y-auto [--au-pinned-fill:var(--au-shell-ground)]" tabindex="0" role="region" aria-label="Visits, on a gradient">
				<div class="mx-auto max-w-5xl">
					<div use:stuck data-bar="head" class="sticky top-0 z-10 flex min-h-14 items-center px-4 chrome-pinned pinned-fade-below">
						<h3 class="m-0 text-title-s font-semibold text-ink-900">Visits</h3>
					</div>
					{@render rows(VISITS)}
					<div use:scrollEdge data-bar="foot" class="sticky bottom-0 z-10 flex justify-end px-4 py-2 chrome-pinned pinned-fade-above">
						<Button>Plan a visit</Button>
					</div>
				</div>
			</div>
		</div>
	{/snippet}
</Story>

<Story name="A head under a bar" exportName="Stack" tags={["!dev"]}>
	{#snippet template()}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div data-scroller class="h-96 max-w-2xl overflow-y-auto rounded-surface bg-background shadow-elev-1 [--au-pinned-fill:var(--au-surface)]" tabindex="0" role="region" aria-label="Visits by month">
			<div use:stuck data-bar="title" class="sticky top-0 z-20 flex h-14 items-center px-4 chrome-pinned pinned-fade-below">
				<h3 class="m-0 text-title-s font-semibold text-ink-900">Visits</h3>
			</div>
			{#each MONTHS as month (month.name)}
				<section aria-label={month.name}>
					<div use:stuck data-pinned-under data-bar="month" class="sticky top-14 z-10 px-4 pb-2 chrome-pinned pinned-fade-below">
						<h4 class="m-0 text-body font-semibold text-ink-900">{month.name}</h4>
					</div>
					{@render rows(month.visits)}
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

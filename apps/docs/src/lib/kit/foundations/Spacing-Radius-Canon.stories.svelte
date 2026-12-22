<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Button } from "@aurora/svelte/button";
	import SlidersHorizontal from "@lucide/svelte/icons/sliders-horizontal";

	// MEASURED, and worth knowing before trying it: `id` in defineMeta does
	// NOTHING here. addon-svelte-csf 5.1.3's indexer reads only `title` from the
	// meta (dist/indexer/parser.js), so the story id is always derived from the
	// title — this page's docs entry is `foundations-spacing-radius-canon--docs`.
	// Link to it by that id; setting `id` will not change it.
	const { Story } = defineMeta({ title: "Foundations/Spacing, radius, canon" });

	/**
	 * The four radius roles plus full, painted from the role tokens
	 * (packages/svelte/src/lib/styles/foundations.css), and the nested helper.
	 */
	const RADII = [
		{ cls: "rounded-inner", token: "--radius-inner", px: "6", role: "chips, tags, a well inside a control" },
		{ cls: "rounded-control", token: "--radius-control", px: "10", role: "buttons, fields, pills, rows" },
		{ cls: "rounded-surface", token: "--radius-surface", px: "14", role: "cards, sheets, popovers, dialogs" },
		{ cls: "rounded-stage", token: "--radius-stage", px: "24", role: "the one public stage card" },
		{ cls: "rounded-full", token: "full", px: "full", role: "avatars, dots, counters" },
	];

	/** The vertical rhythm roles, tight to loose. */
	const SPACES = [
		{ token: "--space-stack-tight", cls: "gap-stack-tight", px: "8", role: "label to field, title to its meta" },
		{ token: "--space-stack", cls: "gap-stack", px: "16", role: "between fields, between cards" },
		{ token: "--space-stack-loose", cls: "gap-stack-loose", px: "24", role: "between groups inside a card" },
		{ token: "--space-section", cls: "gap-section", px: "48", role: "between page sections" },
	];
</script>

<Story name="Heights" exportName="Heights" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-wrap items-end gap-4">
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button size="md">Beitrag buchen</Button>
				<figcaption class="text-ink-500 text-xs"
					><code>cta</code> — flat h-11, 44 at every width</figcaption
				>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button size="md" data-control-scope="row">Neues Mitglied</Button>
				<figcaption class="text-ink-500 text-xs"
					><code>md</code> in a row scope — 44, 40 from md</figcaption
				>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button size="icon-toolbar" aria-label="Filter"
					><SlidersHorizontal class="icon-md" strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" /></Button
				>
				<figcaption class="text-ink-500 text-xs"
					><code>icon-toolbar</code> — 44 / 40 square</figcaption
				>
			</figure>
			<figure class="m-0 flex flex-col items-start gap-1">
				<Button size="sm">Mehr</Button>
				<figcaption class="text-ink-500 text-xs"><code>default</code> — h-8</figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Radii" exportName="Radii" tags={["!dev"]}>
	{#snippet template()}
		<ul class="radii m-0 grid list-none p-0">
			{#each RADII as r (r.cls)}
				<li class="flex flex-col items-start gap-1">
					<!-- A drawn edge (ink-300, >= 3:1) so the corner reads, not a
					     lavender fill at 1.1:1 on white. -->
					<span class="{r.cls} bg-brand-tint mb-1 inline-block size-16" style="box-shadow: inset 0 0 0 1px var(--ink-300)"></span>
					<code class="text-xs">{r.cls}</code>
					<span class="text-meta text-ink-500 tabular-nums">{r.px === "full" ? "full" : `${r.px} px`} · {r.role}</span>
				</li>
			{/each}
		</ul>
		<div class="mt-6 flex flex-wrap items-start gap-6">
			<figure class="m-0 flex flex-col gap-2">
				<div class="rounded-surface bg-secondary ring-hairline p-3 ring-1" style="--nest-outer: 14px; --nest-pad: 0.75rem">
					<div class="rounded-nested bg-card shadow-elev-1 h-12 w-full"></div>
				</div>
				<figcaption class="text-meta text-ink-500" style="max-width: 16rem">
					<code>rounded-nested</code>: outer minus padding <span class="whitespace-nowrap">(14&nbsp;−&nbsp;12&nbsp;=&nbsp;4,</span> never below&nbsp;4). Set
					<code>--nest-outer</code> and <code>--nest-pad</code> on the parent.
				</figcaption>
			</figure>
			<p class="text-meta text-ink-500 m-0" style="max-width: 20rem">
				The Tailwind names point at the roles: <code>rounded-sm</code> is inner, <code>rounded-lg</code> control,
				<code>rounded-xl</code> and <code>rounded-2xl</code> surface, <code>rounded-3xl</code> stage;
				<code>rounded-md</code> (8) is for nested corners only.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="Rhythm" exportName="Rhythm" tags={["!dev"]}>
	{#snippet template()}
		<div class="rhythm grid gap-8">
			<ul class="m-0 flex list-none flex-col gap-3 p-0">
				{#each SPACES as s (s.token)}
					<li class="grid items-center gap-3" style="grid-template-columns: 3.5rem minmax(0, 1fr)">
						<span class="bg-brand-tint h-4" style="width: var({s.token}); box-shadow: inset 0 0 0 1px var(--brand-edge)"></span>
						<span class="min-w-0">
							<code class="text-xs">{s.cls}</code>
							<span class="text-meta text-ink-500 tabular-nums"> · {s.px} px · {s.role}</span>
						</span>
					</li>
				{/each}
				<li class="text-meta text-ink-500">
					<code>p-inset-card</code> 16 on phones, 24 from sm · <code>px-gutter</code> the page side padding
				</li>
			</ul>
			<!-- A composed card: tight inside a group, stack between groups, loose before the action. -->
			<section class="bg-card rounded-surface shadow-elev-1 p-inset-card flex flex-col gap-stack-loose">
				<div class="flex flex-col gap-stack-tight">
					<h3 class="text-title-s text-ink-900 m-0 font-semibold">Beitrag 2026</h3>
					<p class="text-body text-ink-500 m-0">Fördermitglied · fällig am 1. März</p>
				</div>
				<div class="flex flex-col gap-stack">
					<div class="flex flex-col gap-stack-tight">
						<span class="text-kpi-label">Betrag</span>
						<span class="text-figure-s text-ink-900 font-semibold tabular-nums">60,00 €</span>
					</div>
					<div class="flex flex-col gap-stack-tight">
						<span class="text-kpi-label">Offen</span>
						<span class="text-lead text-ink-700 tabular-nums">0,00 €</span>
					</div>
				</div>
				<div data-control-scope="row"><Button size="md">Beleg ansehen</Button></div>
			</section>
		</div>
	{/snippet}
</Story>
<!-- Layout lives in this <style>, not in utilities: the preview only
     generates utilities the APP also uses (app.css's @source exclusions win
     over apps/docs/.storybook/preview.css), so a story-only utility renders nothing. -->
<style>
	/* A class or token name never breaks at its hyphen ("rounded-" / "2xl"). */
	code {
		white-space: nowrap;
	}
	.radii {
		max-width: 72ch;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 2rem 1.5rem;
	}
	@media (width >= 40rem) {
		.radii {
			grid-template-columns: repeat(5, minmax(0, 1fr));
		}
	}
	@media (width >= 64rem) {
		.rhythm {
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		}
	}
</style>

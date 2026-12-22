<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import ContrastTable from "../handbuch/ContrastTable.svelte";
	import TokenLadder from "../handbuch/TokenLadder.svelte";
	import InUse from "../handbuch/InUse.svelte";
	import { STRINGS } from "../handbuch/strings";
	import { TONES, toneIcon, toneVar } from "../../../../../../packages/svelte/src/lib/components/ui/_shared/tone";
	import { Button } from "@aurora/svelte/button";
	import { Input } from "@aurora/svelte/input";
	import { StatusPill } from "@aurora/svelte/status-pill";
	import { formatMoney } from "@aurora/svelte/money";

	const { Story } = defineMeta({ title: "Foundations/Color" });

	const TONE_LABEL = {
		neutral: "Entwurf",
		open: "Offen",
		info: "Korrektur",
		success: "Bezahlt",
		warn: "Überfällig",
		critical: "Abgelehnt",
		brand: "Neu",
	} as const;

	type Sphere = "ideeller" | "zweckbetrieb" | "vermoegen" | "wirtschaftlich";
	const SPHERES: Sphere[] = ["ideeller", "zweckbetrieb", "vermoegen", "wirtschaftlich"];

	/**
	 * The Sphären in use, from the kit's tokens alone: a badge (tint and
	 * AA-safe ink), a legend dot (the mark) and a bar per Sphäre on the
	 * dataviz track, with its amount and share. Written out as
	 * classes, because Tailwind only emits classes it can read. An
	 * application's own Sphäre badge and chart stay in its workshop.
	 */
	const SPHERE: Record<Sphere, { label: string; badge: string; mark: string }> = {
		ideeller: { label: "Ideeller Bereich", badge: "bg-sphere-ideeller-tint text-sphere-ideeller-ink", mark: "bg-sphere-ideeller" },
		vermoegen: { label: "Vermögensverwaltung", badge: "bg-sphere-vermoegen-tint text-sphere-vermoegen-ink", mark: "bg-sphere-vermoegen" },
		zweckbetrieb: { label: "Zweckbetrieb", badge: "bg-sphere-zweckbetrieb-tint text-sphere-zweckbetrieb-ink", mark: "bg-sphere-zweckbetrieb" },
		wirtschaftlich: {
			label: "Wirtschaftlicher Geschäftsbetrieb",
			badge: "bg-sphere-wirtschaftlich-tint text-sphere-wirtschaftlich-ink",
			mark: "bg-sphere-wirtschaftlich",
		},
	};

	/** A Verein year of Einnahmen, every Sphäre present, so each series shows. */
	const EINNAHMEN: { sphere: Sphere; cents: number }[] = [
		{ sphere: "ideeller", cents: 222_500 },
		{ sphere: "zweckbetrieb", cents: 61_200 },
		{ sphere: "wirtschaftlich", cents: 9_800 },
		{ sphere: "vermoegen", cents: 1_240 },
	];
	const EINNAHMEN_TOTAL = EINNAHMEN.reduce((sum, r) => sum + r.cents, 0);
	/** The Sphären's one order on every screen (the bars keep it, not the size). */
	const CANONICAL: Sphere[] = ["ideeller", "vermoegen", "zweckbetrieb", "wirtschaftlich"];
	const einnahmen = (sphere: Sphere) => EINNAHMEN.find((r) => r.sphere === sphere)?.cents ?? 0;
	/** Whole euros through the kit's money engine. */
	const eur = (cents: number) => formatMoney(cents, { whole: true });
	/** A share of the total in whole percent; a real amount never reads "0 %". */
	function share(cents: number): string {
		const pct = Math.round((cents / EINNAHMEN_TOTAL) * 100);
		return pct === 0 && cents > 0 ? "< 1 %" : `${pct} %`;
	}

	const THEMES = ["Light", "Dark"] as const;

	const ELEVATION = [
		{ token: "--elev-0", role: "flat: hairline only" },
		{ token: "--elev-1", role: "card at rest" },
		{ token: "--elev-2", role: "card on hover, raised row" },
		{ token: "--elev-3", role: "popover, menu, toast" },
		{ token: "--elev-4", role: "modal, sheet" },
	];
</script>

<Story name="Inks" exportName="Inks" tags={["!dev"]}>
	{#snippet template()}
		<TokenLadder
			prefixes={["--ink-", "--hairline", "--placeholder", "--field-edge", "--background", "--card", "--popover", "--secondary", "--muted", "--skeleton"]}
			caption="The ink ladder and the surfaces it stands on, the loading skeleton among them."
		/>
	{/snippet}
</Story>

<Story name="Brand" exportName="Brand" tags={["!dev"]}>
	{#snippet template()}
		<TokenLadder
			prefixes={["--brand-", "--primary", "--ring", "--highlight", "--selection", "--c-plum", "--c-duo", "--gradient-"]}
			caption="The vivid pink is identity; text and fills behind white wear the strong and text rungs."
		>
			<InUse specimen={brandInUse} />
		</TokenLadder>
	{/snippet}
</Story>

<Story name="Tones" exportName="Tones" tags={["!dev"]}>
	{#snippet template()}
		<InUse specimen={tonesInUse} />
	{/snippet}
</Story>

<Story name="Meanings" exportName="Severity" tags={["!dev"]}>
	{#snippet template()}
		<TokenLadder
			prefixes={["--sev-", "--positive", "--neutral-", "--open-", "--destructive"]}
			caption="Status tones: what something MEANS, never what it is. Each has a mark, a text, a tint, an on-tint ink and an edge."
		/>
	{/snippet}
</Story>

<Story name="Money" exportName="Money" tags={["!dev"]}>
	{#snippet template()}
		<TokenLadder
			prefixes={["--money-", "--type-", "--einnahme-", "--spende-", "--cta-", "--dataviz-paid", "--dataviz-deficit", "--tint-"]}
			caption="Money colours and chart colours: identities, not judgements. Tints follow one formula."
		/>
	{/snippet}
</Story>

<Story name="Sphären" exportName="Spheres" tags={["!dev"]}>
	{#snippet template()}
		<TokenLadder
			prefixes={["--sphere-"]}
			caption="The four tax Sphären, each with a mark, a tint and an AA-safe ink."
		>
			<InUse specimen={spheresInUse} />
		</TokenLadder>
	{/snippet}
</Story>

<Story name="Elevation" exportName="Elevation" tags={["!dev"]}>
	{#snippet template()}
		<!-- One ladder per theme, Light above Dark, each on the page ground the
		     tiles are meant for (the wash). From about 44rem the five rungs
		     stand in one row and each overlaps the one below it, so a rung's
		     edge, top highlight and drop fall on its lower neighbour: on the
		     near-black Dark page a drop alone barely shows, on a card it does.
		     Padded by the largest drop (elev-4) and clipped, so no shadow leaks
		     onto the page. -->
		<div class="elev-specimen">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					class="elev-panel bg-wash text-ink-900 rounded-surface"
					class:dark={theme === "Dark"}
				>
					<p class="text-ink-500 m-0 text-xs">{STRINGS.themes[theme]}</p>
					<ol class="elev-row">
						{#each ELEVATION as e, i (e.token)}
							<li class="elev-tile bg-card rounded-surface" style="box-shadow: var({e.token}); z-index: {i + 1}; --rung: {i}">
								<code class="text-xs" style="width: fit-content">{e.token}</code>
								<span class="text-ink-500 text-xs">{e.role}</span>
							</li>
						{/each}
					</ol>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Contrast Light" exportName="ContrastLight" tags={["!dev"]}>
	{#snippet template()}
		<ContrastTable mode="Light" />
	{/snippet}
</Story>

<Story name="Contrast Dark" exportName="ContrastDark" tags={["!dev"]}>
	{#snippet template()}
		<ContrastTable mode="Dark" />
	{/snippet}
</Story>

{#snippet brandInUse(theme: "Light" | "Dark")}
	<div class="flex flex-col gap-4">
		<div class="flex flex-wrap items-center gap-3">
			<Button size="md">Rechnung senden</Button>
			<Button variant="secondary">Abbrechen</Button>
			<span class="text-primary-text text-sm font-semibold">Alle Rechnungen</span>
			<span
				class="inline-flex min-h-6 items-center rounded-full px-2.5 text-xs font-semibold"
				style="background: var(--brand-tint); color: var(--brand-on-tint); box-shadow: inset 0 0 0 1px var(--brand-edge)"
				>Neu</span
			>
		</div>
		<!-- The pink focus ring, 2px outside the field. The preview cannot
		     focus a field on load, so the wrapper forces the focus-visible variant
		     (apps/docs/.storybook/preview.css). Focus with invalid needs the whole field
		     (edge, icon, message) and stands in Foundations/States. -->
		<figure class="m-0 flex flex-col gap-1">
			<div class="w-56" data-force-state="focus-visible">
				<Input id="brand-focus-{theme}" value="Beitrag 2026" aria-label="Verwendungszweck" />
			</div>
			<figcaption class="text-ink-500 text-xs">Focus (with invalid: Foundations/States)</figcaption>
		</figure>
		<p class="m-0 text-sm">
			Markier mal: <span style="background-color: var(--highlight)">Sommerfest 2026</span>
			<span class="text-ink-500 text-xs">(::selection)</span>
		</p>
	</div>
{/snippet}

{#snippet tonesInUse(_theme: "Light" | "Dark")}
	<div class="flex flex-col gap-3">
		<ul class="m-0 flex list-none flex-col gap-2 p-0">
			{#each TONES as tone (tone)}
				{@const Icon = toneIcon[tone]}
				<li class="flex flex-wrap items-center gap-3">
					<span
						class="inline-flex min-h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold"
						style="background: {toneVar(tone, 'tint')}; color: {toneVar(tone, 'onTint')}; box-shadow: inset 0 0 0 1px {toneVar(tone, 'edge')}"
					>
						<Icon class="icon-sm" strokeWidth={1.75} absoluteStrokeWidth aria-hidden="true" />
						{TONE_LABEL[tone]}
					</span>
					<span class="inline-block size-2 rounded-full" style="background: {toneVar(tone, 'dot')}" aria-hidden="true"></span>
					<span class="text-sm font-medium" style="color: {toneVar(tone, 'text')}">{tone}</span>
				</li>
			{/each}
		</ul>
		<!-- The info blue stands next to the Zweckbetrieb indigo in a real
		     row (a Korrektur on a Kursgebühr), so the pair is judged where it
		     meets, not only as two swatches. -->
		<div class="border-hairline flex flex-wrap items-center gap-2 border-t pt-3">
			<StatusPill tone="info">Korrektur</StatusPill>
			{@render sphereBadge("zweckbetrieb")}
			<StatusPill tone="success" dot>Bezahlt</StatusPill>
			{@render sphereBadge("ideeller")}
		</div>
	</div>
{/snippet}

{#snippet spheresInUse(_theme: "Light" | "Dark")}
	<div class="flex flex-col gap-4">
		<div class="flex flex-wrap items-center gap-2">
			{#each SPHERES as sphere (sphere)}
				{@render sphereBadge(sphere)}
			{/each}
		</div>
		<div class="flex flex-wrap items-center gap-x-4 gap-y-2">
			{#each SPHERES as sphere (sphere)}
				<span class="text-meta text-ink-700 inline-flex min-w-0 items-center gap-2">
					<span class="size-2.5 shrink-0 rounded-sm {SPHERE[sphere].mark}" aria-hidden="true"></span>
					<span class="truncate">{SPHERE[sphere].label}</span>
				</span>
			{/each}
		</div>
		<!-- One year's Einnahmen per Sphäre: the name, then the bar in the
		     Sphäre's mark on the dataviz track (its share of the total), with
		     the amount and the share at its end. The smallest Sphäre keeps a
		     sliver and its printed "< 1 %". -->
		<figure class="m-0 flex flex-col gap-3">
			<ul class="m-0 flex list-none flex-col gap-2.5 p-0">
				{#each CANONICAL as sphere (sphere)}
					{@const cents = einnahmen(sphere)}
					<li class="flex flex-col gap-1">
						<span class="text-meta text-ink-700">{SPHERE[sphere].label}</span>
						<span class="flex items-center gap-3">
							<span class="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-(--dataviz-track)">
								<span class="block h-full min-w-0.5 rounded-full {SPHERE[sphere].mark}" style="width: {(cents / EINNAHMEN_TOTAL) * 100}%"></span>
							</span>
							<span class="text-meta min-w-[7.5rem] shrink-0 text-right tabular-nums">
								<span class="text-ink-900 font-semibold">{eur(cents)}</span>
								<span class="text-ink-500 ml-1.5">{share(cents)}</span>
							</span>
						</span>
					</li>
				{/each}
			</ul>
			<figcaption class="text-meta text-ink-500">Einnahmen gesamt <span class="text-ink-900 font-semibold tabular-nums">{eur(EINNAHMEN_TOTAL)}</span></figcaption>
		</figure>
	</div>
{/snippet}

{#snippet sphereBadge(sphere: Sphere)}
	<span class="text-micro inline-flex w-fit shrink-0 items-center rounded-full px-2 py-0.5 font-semibold {SPHERE[sphere].badge}">{SPHERE[sphere].label}</span>
{/snippet}

<!-- A token or class name never breaks at its hyphen. Scoped CSS, not a
     utility: a story-only utility renders nothing in the preview. -->
<style>
	code {
		white-space: nowrap;
	}
	.elev-specimen {
		container-type: inline-size;
		display: grid;
		gap: 1rem;
		max-width: 81rem;
	}
	.elev-panel {
		display: flex;
		flex-direction: column;
		gap: 1.25rem;
		overflow: hidden;
		padding: 1.25rem 2rem 4rem;
	}
	.elev-row {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 2.5rem 1.25rem;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.elev-tile {
		position: relative;
		display: flex;
		flex-direction: column;
		justify-content: flex-end;
		gap: 0.125rem;
		min-height: 6rem;
		margin: 0;
		padding: 0.75rem;
	}
	@container (width >= 30rem) {
		.elev-row {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	/* One rising row: each rung overlaps the one below by 1.5rem and stands
	   0.75rem higher, so its edge, top highlight and drop show against both
	   its neighbour and the page. The text keeps clear of the overlap. */
	@container (width >= 44rem) {
		.elev-row {
			display: flex;
			align-items: flex-end;
			gap: 0;
			padding-block-start: 3rem;
		}
		.elev-tile {
			flex: 1 1 0;
			min-width: 0;
			padding-inline-end: 2.25rem;
			translate: 0 calc(var(--rung) * -0.75rem);
		}
		.elev-tile + .elev-tile {
			margin-inline-start: -1.5rem;
		}
	}
</style>

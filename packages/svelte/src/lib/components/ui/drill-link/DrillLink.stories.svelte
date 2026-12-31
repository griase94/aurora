<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import DrillLink from "./DrillLink.svelte";
	import { CARD_SURFACE, CARD_PAD } from "../card-class.js";
	import "./DrillLink.stories.css";
	import type { KitParameters } from "$kit/kit-parameters";

	/**
	 * DrillLink: the kit's one "label plus chevron" primitive (QuietAction is
	 * its preset). Three tones that differ at rest, a back form, three element
	 * forms (link, button, decorative span inside a row link), disclosure
	 * state and a fold. The chevron is ChevronSlide: it nudges 2px the way it
	 * points on hover and keyboard focus and stays still under reduced motion.
	 */
	const kit: KitParameters = {
		status: "unverified",
		purpose: "The kit's one label-plus-chevron primitive: a drill-in, a more link, a quiet way out of a row, or a back link.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/drill-link/DrillLink.svelte",
		tokens: ["--dur-fast", "--ink-500", "--ink-700"],
		related: ["Components/Actions/ChevronSlide", "Components/Actions/QuietAction"],
		guards: ["packages/svelte/src/lib/components/ui/drill-link/DrillLink.test.ts"],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/DrillLink",
		component: DrillLink,
		parameters: { kit },
		tags: ["status:unverified"],
		argTypes: {
			tone: { control: "inline-radio", options: ["accent", "ink", "quiet"] },
			back: { control: "boolean" },
			fold: { control: "boolean" },
			href: { control: "text" },
			children: { control: false },
		},
		args: { tone: "accent", back: false, fold: false, href: "#ausgaben" },
	});

	const TONES = ["accent", "ink", "quiet"] as const;
	const FORMS = ["Forward", "Back", "Pinned hover"] as const;
	const WHEN: Record<(typeof TONES)[number], string> = {
		accent: "The brand's link colour. One per card header.",
		ink: "Ink-700, chevron ink-500. The calm default in dense lists and rows; a whole-row host darkens it to ink-900.",
		quiet: "Ink-500. Back links and tertiary \"more\"; a whole-row host darkens it to ink-900.",
	};
</script>

<script lang="ts">
	let open = $state(false);
	let foldWidths = $state([0, 0]);
</script>

{#snippet label()}Alle Ausgaben{/snippet}

<Story name="Playground" exportName="Playground" args={{ children: label }} />

{#snippet matrix()}
	<!-- Sized by its own container, not the viewport: the Themes story halves the
	     width, so a viewport breakpoint squeezed the When column to one word a line.
	     Below 48rem each tone is a block with captioned forms and its note below. -->
	<div class="@container">
		<div class="grid gap-y-6 @3xl:grid-cols-[6rem_max-content_max-content_max-content_minmax(12rem,1fr)] @3xl:gap-x-10 @3xl:gap-y-5">
			<span class="@max-3xl:hidden"></span>
			{#each FORMS as form (form)}
				<span class="text-meta font-semibold text-ink-500 @max-3xl:hidden">{form}</span>
			{/each}
			<span class="text-meta font-semibold text-ink-500 @max-3xl:hidden">When</span>
			{#each TONES as tone (tone)}
				<div class="flex flex-wrap gap-x-8 gap-y-3 @3xl:contents">
					<code class="basis-full self-center text-xs text-ink-500">{tone}</code>
					{#each FORMS as form (form)}
						<div class="flex flex-col gap-1 self-center">
							<span class="text-meta text-ink-500 @3xl:hidden">{form}</span>
							{#if form === "Back"}
								<DrillLink href="#liste" {tone} back>Zurück zur Liste</DrillLink>
							{:else if form === "Pinned hover"}
								<!-- data-hovered pins the one hover cue, ChevronSlide's nudge. -->
								<DrillLink href="#ausgaben" {tone} data-hovered="">Alle Ausgaben</DrillLink>
							{:else}
								<DrillLink href="#ausgaben" {tone}>Alle Ausgaben</DrillLink>
							{/if}
						</div>
					{/each}
					<p class="max-w-[60ch] basis-full self-center text-meta text-ink-500">{WHEN[tone]}</p>
				</div>
			{/each}
		</div>
	</div>
{/snippet}

<Story name="Tones x direction" exportName="Tones" asChild>
	{@render matrix()}
</Story>

<!-- Tag and Nacht side by side, each on a card: the focus ring's 2px spacer is
     the card colour, so it never paints a halo of page ground on the card. -->
<Story name="Tag + Nacht" exportName="Themes" asChild>
	<div class="grid gap-4 lg:grid-cols-2">
		<div data-theme="aurora" class="bg-background p-4">
			<div class="{CARD_SURFACE} {CARD_PAD}">{@render matrix()}</div>
		</div>
		<div data-theme="aurora" class="dark bg-background p-4">
			<div class="{CARD_SURFACE} {CARD_PAD}">{@render matrix()}</div>
		</div>
	</div>
</Story>

<Story name="Long words" exportName="LongWords" asChild>
	<!-- A word longer than its column breaks at a syllable; the chevron stays. -->
	<div class="grid w-[min(100%,10rem)] grid-cols-1 gap-4" lang="de">
		<DrillLink href="#antrag">Aufwandsentschädigungsantrag</DrillLink>
		<DrillLink href="#zurueck" back tone="ink">Mitgliedschaftsbestätigungen</DrillLink>
		<DrillLink onclick={() => (open = !open)} {open} tone="ink">Rechnungsempfängeranschrift ändern</DrillLink>
	</div>
</Story>

<!-- The element follows the props: href → <a>, onclick → <button> with
     aria-expanded from `open`, neither → a decorative <span> inside a row that
     is itself the link (the row is the chevron host, so hovering the row
     nudges the chevron). -->
<Story name="Element forms" exportName="Forms" asChild>
	<div class="flex max-w-[560px] flex-col gap-6">
		<div class="{CARD_SURFACE} {CARD_PAD} flex flex-col gap-4">
			<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<span class="text-body min-w-0 text-ink-700 [overflow-wrap:anywhere]">Link</span>
				<DrillLink href="#ausgaben" tone="ink">Ansehen</DrillLink>
			</div>
			<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
				<span class="text-body min-w-0 text-ink-700 [overflow-wrap:anywhere]">Button, discloses (aria-expanded={open})</span>
				<DrillLink onclick={() => (open = !open)} {open} tone="ink">Details</DrillLink>
			</div>
			{#if open}
				<p class="text-sm text-ink-500">Beleg vom 12.09., eingereicht von Julia.</p>
			{/if}
		</div>
		<!-- The row is marked with the data-chevron-host hook (the legacy cs-host
		     class works too): hovering or focusing it nudges the chevron AND
		     darkens the decorative DrillLink's label and chevron. -->
		<p class="-mb-4 text-meta text-ink-500">A row that is itself the link (decorative DrillLink):</p>
		<a href="#row" data-chevron-host class="{CARD_SURFACE} flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 px-4 py-2 hover:bg-muted sm:px-6">
			<span class="min-w-0 text-sm font-medium text-ink-900">Auslage A-2026-031 · 48,20 €</span>
			<DrillLink tone="ink">Prüfen</DrillLink>
		</a>
		<p class="-mb-4 text-meta text-ink-500">The same row, hover pinned (data-hovered):</p>
		<a href="#row" data-chevron-host data-hovered class="{CARD_SURFACE} flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-1 bg-muted px-4 py-2 sm:px-6">
			<span class="min-w-0 text-sm font-medium text-ink-900">Auslage A-2026-031 · 48,20 €</span>
			<DrillLink tone="ink">Prüfen</DrillLink>
		</a>
	</div>
</Story>

<!-- fold: under a 520px container the label goes screen-reader-only and the
     chevron stands alone. The frames below are 600px and 360px containers,
     never wider than the column they stand in. -->
<Story name="Fold" exportName="Fold" asChild>
	<div class="flex flex-col gap-4">
		{#each [600, 360] as w, i (w)}
			<!-- The label reports the measured width: on a phone the 600px frame
			     is clamped to the column, and folds like the narrow one. -->
			<div class="@container max-w-full {CARD_SURFACE} {CARD_PAD}" style="width: {w}px" bind:clientWidth={foldWidths[i]}>
				<div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
					<DrillLink href="#uebersicht" tone="ink" fold back>Zur Übersicht</DrillLink>
					<span class="text-body min-w-0 text-ink-700 tabular-nums [overflow-wrap:anywhere]">{foldWidths[i] || w}px container</span>
					<DrillLink href="#werkstatt" tone="ink" fold>Zur Werkstatt</DrillLink>
				</div>
			</div>
		{/each}
	</div>
</Story>

<!-- In context: a detail page's back link above a card whose header drills in.
     The hit area overhangs the text, so the header keeps 44px of height. -->
<Story name="In context" exportName="InContext" asChild>
	<div class="flex max-w-[560px] flex-col gap-4">
		<DrillLink href="#transaktionen" tone="quiet" back>Transaktionen</DrillLink>
		<section class="{CARD_SURFACE} {CARD_PAD}">
			<header class="flex min-h-11 items-center justify-between gap-4">
				<h2 class="text-title-s font-semibold text-ink-900">Ausgaben im September</h2>
				<!-- A short link keeps its line; the title takes the wrap. -->
				<DrillLink href="#ausgaben" class="shrink-0">Alle Ausgaben</DrillLink>
			</header>
			<p class="text-sm text-ink-500">Sieben Belege, zwei davon warten noch auf die Freigabe.</p>
		</section>
	</div>
</Story>

<Story name="Reduced motion" exportName="ReducedMotion" asChild>
	<p class="mb-4 max-w-[60ch] text-sm text-ink-500">
		Emulate <code>prefers-reduced-motion: reduce</code> in the browser's rendering tools: the
		chevron no longer slides and colours switch without a fade; focus still shows its ring.
	</p>
	{@render matrix()}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex flex-col items-start gap-4">
			<DrillLink href="#liste" tone="quiet" back>العودة إلى القائمة</DrillLink>
			<DrillLink href="#ausgaben">كل المصروفات</DrillLink>
		</div>
	{/snippet}
</Story>

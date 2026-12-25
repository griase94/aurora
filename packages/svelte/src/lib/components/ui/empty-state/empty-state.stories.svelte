<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { EmptyState } from "./index.js";
	import { Button } from "../button/index.js";
	import UsersIcon from "@lucide/svelte/icons/users";
	import FileTextIcon from "@lucide/svelte/icons/file-text";
	import ReceiptIcon from "@lucide/svelte/icons/receipt-euro";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { STRINGS } from "$kit/handbuch/strings";
	import { sampleIllustrationOf } from "$kit/empty-state/sample-illustration";

	// The unions are hand-written on EmptyStateProps (empty-state.svelte), each
	// documented there.
	const VARIANTS = ["empty", "no-results"] as const;
	const SIZES = ["page", "inline"] as const;
	const CHARACTERS = ["illustration", "words", "tile"] as const;
	// The pictures a state passes through its own `illustration` prop: the
	// docs' neutral sample in two motifs.
	const MOTIFS = ["start", "document"] as const;
	const THEMES = ["Light", "Dark"] as const;

	const IMPORT_LINE = 'import { EmptyState } from "@aurora/svelte/empty-state";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"Give an empty surface dignity: say that nothing is here yet, and where the next step leads.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/empty-state/empty-state.svelte",
		anatomy: [
			{ n: 1, label: "Ground — none of its own: it sits on the card or the page", selector: '[data-slot="empty-state"]' },
			{ n: 2, label: "Picture — the character on a first-use page, a plain glyph when quiet", selector: '[data-slot="empty-state-icon"]' },
			{ n: 3, label: "Title — selectable heading level", selector: '[data-slot="empty-state-title"]' },
			{ n: 4, label: "One sentence about the next step", selector: '[data-slot="empty-state-description"]' },
			{ n: 5, label: "Action — where it also stands when the list is full", selector: '[data-slot="empty-state-cta"]' },
		],
		keymap: [],
		canon: [
			{ size: "page", classes: "gap-2 px-6 py-12, no fill; title text-title-s 600, sentence text-body ink-500, max 52ch", guard: "empty-state.test.ts" },
			{ size: "inline", classes: "gap-1 px-4 py-6, no fill; title text-body 500, sentence text-meta; no picture", guard: "empty-state.test.ts" },
			{ size: "surface=card", classes: "CARD_SURFACE (rounded-surface bg-card shadow-elev-1); forced-colors outline", guard: "empty-state.test.ts" },
		],
		tokens: ["--card", "--ink-900", "--ink-500", "--primary-text"],
		related: ["Components/Feedback/Callout", "Components/Feedback/ProblemFlag", "Components/Feedback/Checklist"],
		guards: [
			"packages/svelte/src/lib/components/ui/empty-state/empty-state.test.ts",
		],
		knownIssues: [],
		history: [
			{ date: "2026-05-20", ruling: "EmptyState is born as one of four design-system primitives." },
			{
				date: "2026-08-17",
				ruling:
					"One row, one emptiness, one tab, one card, one timeline. The well replaces the dashed box, the tone switch arrives, and only the brand tone keeps a disc.",
			},
			{ date: "2026-08-25", ruling: "ENDGAME — headingLevel arrives, because the outline otherwise jumped h1 → h3." },
			{
				date: "2026-10-26",
				ruling:
					"An `action` snippet (cta stays as an alias) and `variant` empty | no-results with its own reset. A first-use page wears the brand character, a line-art illustration in a pose, behind one constant (words | illustration | tile); no-results and inline stay quiet. The pink disc is gone.",
			},
			{
				date: "2026-11-02",
				ruling:
					"The owner picked the line-art illustration; the grey well read as almost invisible, so the muted well is gone. The state sits on the card it is in, or straight on the page; `surface=\"card\"` still lends a lone state the card surface, and `well` is a deprecated alias of `plain`.",
				ref: "packages/svelte/src/lib/components/ui/empty-state/empty-state.svelte",
			},
			{
				date: "2026-12-15",
				ruling:
					"A neutral public type: the picture is the application's `illustration` snippet, and `pose` is deprecated. `headingLevel` is a required choice (left out, it still renders an h3 until a cleanup release). Static content has no live region; `live` speaks a state that answers a search or a filter.",
				ref: "packages/svelte/src/lib/components/ui/empty-state/empty-state.svelte",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/EmptyState",
		component: EmptyState,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: SIZES, description: "EmptyStateSize — page owns a screen, inline a detail tab." },
			variant: { control: "inline-radio", options: VARIANTS, description: "empty (first use) or no-results (a filter hides everything)." },
			character: { control: "inline-radio", options: CHARACTERS, description: "Default: EMPTY_CHARACTER." },
			headingLevel: { control: "inline-radio", options: [1, 2, 3, 4], description: "Required: 2 directly under the page h1, 3 under a section h2." },
			live: { control: "boolean", description: "Speak the state politely when it answers a search or a filter. Default false: static content." },
			surface: { control: "inline-radio", options: ["plain", "card"], description: "plain (default) sits on what is under it; card lends a lone state on the page ground the card surface." },
			title: { control: "text" },
			description: { control: "text" },
		},
		args: {
			size: "page",
			variant: "empty",
			headingLevel: 3,
			live: false,
			title: "Noch keine Mitglieder",
			description: "Leg das erste Mitglied an – Beiträge, Erinnerungen und die Matrix bauen darauf auf.",
		},
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-lg">
			<EmptyState {...args}>
				{#snippet icon()}<UsersIcon />{/snippet}
				{#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
			</EmptyState>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an – Beiträge und Erinnerungen bauen darauf auf.">
						{#snippet icon()}<UsersIcon />{/snippet}
						{#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
					</EmptyState>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}
				<div class="w-full max-w-md">
					<EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an.">
						{#snippet icon()}<UsersIcon />{/snippet}
						{#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
					</EmptyState>
				</div>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- One specimen of the matrix. The inline action is the sm step, the same
     size as the no-results reset beside 13px copy (hit-area lends both the
     44px target on a coarse pointer). -->
{#snippet emptySpecimen(variant: string, size: string)}
	{#if variant === "empty"}
		<EmptyState headingLevel={3} size={size as never} title="Noch keine Mitglieder" description="Leg das erste Mitglied an.">
			{#snippet action()}{#if size === "page"}<Button size="cta">Mitglied anlegen</Button>{:else}<Button
						size="sm"
						variant="outline"
						class="hit-area">Mitglied anlegen</Button
					>{/if}{/snippet}
		</EmptyState>
	{:else}
		<EmptyState
			headingLevel={3}
			size={size as never}
			variant="no-results"
			description="Kein Mitglied passt zu diesem Filter."
			onReset={() => {}}
		/>
	{/if}
{/snippet}

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!-- From sm: the matrix, a variant per row and a size per column. Two
		     columns of cards do not fit a phone, so there each variant stacks
		     its two sizes under one label, full width, nothing under the fade. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-sm:hidden">
			<VariantMatrix variants={[...VARIANTS]} sizes={[...SIZES]}>
				{#snippet cell(variant, size)}
					<!-- Each card half of what is left beside the label, up to 22rem,
					     so the two columns fit an upright iPad without scrolling. -->
					<div class="w-[clamp(13rem,calc((100vw_-_13rem)/2),22rem)] max-w-full">{@render emptySpecimen(variant, size)}</div>
				{/snippet}
			</VariantMatrix>
		</div>
		<div class="sm:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-4 p-0">
						{#each VARIANTS as variant (variant)}
							{#each SIZES as size (size)}
								<li class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
									<code class="text-xs font-medium text-ink-700">{variant} · {size}</code>
									{@render emptySpecimen(variant, size)}
								</li>
							{/each}
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<!-- The three characters on the same first-use page. `illustration`
     ships (EMPTY_CHARACTER); the picture is the docs' neutral sample, the
     default the preview sets in the Aurora context as an app's root would. -->
<Story name="Characters" exportName="Characters" tags={["!dev"]}>
	{#snippet template()}
		<!-- A character per row, its two pictures side by side from sm and stacked
		     on a phone (nothing under a scroll fade). The two cells of a row
		     share their height, so they compare picture to picture; each row
		     is as tall as its own content, so the quiet `words` row is not
		     stretched to the picture rows. Top-aligned (justify-start):
		     centred, a two-line description lifted its title half a line
		     above its neighbour's. Option C's tile shows the list's own Lucide
		     icon: a receipt for the Auslage, a file for Belege. -->
		<div>
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid max-w-184 list-none gap-5 p-0">
						{#each CHARACTERS as character (character)}
							<li class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5" data-character-row={character}>
								<code class="text-xs font-medium text-ink-700">{character}</code>
								<div class="grid gap-3 sm:grid-cols-2">
									{#each MOTIFS as motif (motif)}
										<div class="grid min-w-0 grid-rows-[auto_1fr] gap-1">
											<code class="text-xs text-ink-500">{motif}</code>
											<EmptyState
												headingLevel={3}
												class="h-full justify-start"
												character={character as never}
												illustration={sampleIllustrationOf(motif)}
												title={motif === "document" ? "Noch keine Belege" : "Leg los mit deiner ersten Auslage"}
												description={motif === "document" ? "Belege landen hier, sobald du sie an Buchungen hängst." : "Beleg fotografieren, Betrag eintragen, fertig."}
											>
												{#snippet icon()}{#if motif === "document"}<FileTextIcon />{:else}<ReceiptIcon />{/if}{/snippet}
											</EmptyState>
										</div>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<!--
			An empty surface has no interaction state. What it has is two REASONS to
			be empty, and telling them apart is the whole point of `variant`:
			"nothing here yet" is an invitation, "no matches" is an answer.
		-->
		<StatesRow
			states={["ruhe"]}
			rule="empty is the first-use invitation with the character; no-results the quiet answer to a filter, with the way back. „No matches“ is not an achievement to celebrate."
			ruleSource="empty-state.svelte, EmptyStateVariant"
		>
			{#snippet specimen()}
				<div class="flex w-full flex-col gap-4">
					<EmptyState headingLevel={3} title="Noch keine Mitglieder" description="Leg das erste Mitglied an.">
						{#snippet action()}<Button size="cta">Mitglied anlegen</Button>{/snippet}
					</EmptyState>
					<EmptyState headingLevel={3} variant="no-results" description="Kein Mitglied passt zu diesem Filter." onReset={() => {}} />
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Surfaces" exportName="Surfaces" tags={["!dev"]}>
	{#snippet template()}
		<!--
			Same state, three grounds. The state has no fill of its own:
			inside a card it sits on the card, as the page's content on the page;
			alone on the wash, surface="card" lends it the card surface.
		-->
		<div class="grid w-full gap-4 md:grid-cols-3">
			<div class="rounded-surface bg-card p-4 shadow-elev-1">
				<EmptyState headingLevel={3} title="Noch keine Belege" description="surface=&quot;plain&quot; (default): on the card it sits in." />
			</div>
			<div class="bg-wash rounded-surface p-4">
				<EmptyState headingLevel={3} title="Noch keine Belege" description="surface=&quot;plain&quot;: the page's content, on the page." />
			</div>
			<div class="bg-wash rounded-surface p-4">
				<EmptyState headingLevel={3} surface="card" title="Noch keine Belege" description="surface=&quot;card&quot;: alone on the page ground." />
			</div>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The action stands where it also stands when the list is full. Someone landing here for the first time does not have to hunt for where to start."
			badWhy="A bare <p> in the middle. It says the same thing and gives the surface no shape, and a screen reader is not told, while filtering, that nothing is left: the EmptyState answering a filter takes `live`."
		>
			{#snippet good()}
				<div class="w-64">
					<EmptyState headingLevel={3} size="inline" variant="no-results" description="Kein Mitglied passt zu diesem Filter." onReset={() => {}} />
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-64 py-6 text-center">
					<p class="text-sm text-muted-foreground">Keine Treffer.</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- A compound and a search term longer than the column, and a label of forty
     characters. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		<div class="grid w-full max-w-lg grid-cols-[minmax(0,1fr)] gap-4">
			<EmptyState headingLevel={3} title="Zuwendungsbestätigungsformular" description="Noch kein Zuwendungsbestätigungsformular vorhanden.">
				{#snippet action()}<Button>Zuwendungsbestätigung erneut verschicken</Button>{/snippet}
			</EmptyState>
			<EmptyState
				headingLevel={3}
				size="inline"
				variant="no-results"
				description="Kein Treffer für „anna.huber.zuwendungsbestaetigung@verwaltung.example.org“."
				resetLabel="Zuwendungsbestätigung erneut verschicken"
				onReset={() => {}}
			/>
		</div>
	{/snippet}
</Story>

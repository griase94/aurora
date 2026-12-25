<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import {
		Callout,
		CALLOUT_ACTION,
		type CalloutAction,
		type CalloutContainer,
	} from "./index.js";
	import { CALLOUT_TILE_PLACE, type CalloutTilePlace } from "./tile-place.js";
	import { TONES as CORE_TONES, type Tone } from "../_shared/tone";
	import { Button } from "../button/index.js";
	import ClockIcon from "@lucide/svelte/icons/clock";
	import LockIcon from "@lucide/svelte/icons/lock";
	import LogOutIcon from "@lucide/svelte/icons/log-out";
	import WifiOffIcon from "@lucide/svelte/icons/wifi-off";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { STRINGS } from "$kit/handbuch/strings";

	// The core Tone vocabulary, in its order (styles/tone.ts). `crit` and `ok`
	// are deprecated aliases and are not shown.
	const TONES = [...CORE_TONES];
	const THEMES = ["Light", "Dark"] as const;
	/** One body line per tone for the matrix, in the product's voice. A date
	 *  and a count keep their number (no-break space: "1. März", "14 Tagen"). */
	const TONE_BODY: Record<Tone, string> = {
		neutral: "Noch kein Beleg hochgeladen.",
		open: "Julia schaut sich die Auslage bis Freitag an.",
		info: "Der Jahresbeitrag wird am 1.\u00a0März eingezogen.",
		success: "Alles erstattet, nix mehr offen.",
		warn: "Die Rechnung ist seit 14\u00a0Tagen fällig.",
		critical: "Ohne IBAN kann nichts erstattet werden.",
		brand: "Schön, dass du da bist.",
	};
	/** Product titles per tone: the row header names the tone, the callout speaks German. */
	const TONE_TITLE: Record<Tone, string> = {
		neutral: "Entwurf gespeichert",
		open: "In Prüfung",
		info: "Einzug im März",
		success: "Erstattet",
		warn: "Rechnung überfällig",
		critical: "IBAN fehlt",
		brand: "Servus!",
	};
	const CONTAINERS: CalloutContainer[] = ["tint", "tile", "edge"];
	const TILE_PLACES: CalloutTilePlace[] = ["lead", "middle"];
	/** How a secondary act is drawn, the shipped style first. */
	const ACTION_STYLES: CalloutAction[] = [
		CALLOUT_ACTION,
		...(["tinted", "ghost", "link", "outline"] as const).filter((a) => a !== CALLOUT_ACTION),
	];
	/** One way forward per tone, in the product's voice. */
	const TONE_ACT: Record<Tone, string> = {
		neutral: "Beleg hochladen",
		open: "Auslage ansehen",
		info: "Zum Kalender",
		success: "Zur Übersicht",
		warn: "Erinnerung schicken",
		critical: "IBAN eintragen",
		brand: "Los geht's",
	};
	const CONTAINER_TONES: Tone[] = ["open", "info", "warn", "critical", "neutral"];

	const IMPORT_LINE = 'import { Callout } from "@aurora/svelte/callout";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"Aurora's ONE inline notice: one container in a tone, its icon, a sentence, and, if wanted, a way forward.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/callout/Callout.svelte",
		anatomy: [
			{ n: 1, label: "Container: the tone's tint, one radius, flat", selector: '[data-slot="callout"]' },
			{ n: 2, label: "Glyph: the tone's own icon on its tile, centred on the text's first two lines", selector: '[data-slot="callout-icon"]' },
			{ n: 3, label: "Actions: their own row under the text (CALLOUT_ACTION)", selector: '[data-slot="callout-actions"]' },
		],
		keymap: [],
		canon: [
			{ size: "default", classes: "rounded-surface border px-4 py-3.5 gap-3, text-body, at most 65ch; tile size-8 centred on the text's first two lines (bare glyph size-5 on the first line); actions in their own row, indented by the glyph", guard: "status-kit.test.ts, callout.test.ts" },
			{ size: "compact", classes: "rounded-surface border py-2 ps-3 pe-2, text-body on one line, at least 10rem of it; actions that do not fit beside it stand under it, on its edge; glyph size-4", guard: "callout.test.ts" },
			{ size: "slim", classes: "rounded-surface border py-2.5 ps-3 pe-3.5, one paragraph; glyph size-4", guard: "callout.test.ts" },
			{ size: "stage", classes: "deprecated: the default shape (one radius at every density)", guard: "callout.test.ts" },
		],
		tokens: ["--card", "--ink-900", "--ink-700", "--sev-info-tile", "--neutral-tile", "--brand-tint-source"],
		related: ["Components/Feedback/EmptyState", "Components/Feedback/ProblemFlag", "Components/LockBanner", "Components/Feedback/ResultBalance", "Components/Status & identity/StatusPill"],
		guards: ["packages/svelte/src/lib/components/ui/status-kit.test.ts", "packages/svelte/src/lib/components/ui/callout/callout.test.ts"],
		knownIssues: [
			{
				date: "2026-10-26",
				what: "Density is still three booleans (`compact`, `slim`, `titleBreak`) where one `density` variant would say it; `slim` wins over `compact` by order. The October rework kept the API for its 24 callers and made every density share one radius and one type role.",
				where: "packages/svelte/src/lib/components/ui/callout/Callout.svelte",
			},
		],
		history: [
			{
				date: "2026-08-13",
				ruling:
					"LockBanner, StaleYearBanner and SphereOverrideBanner become one. Before: four radii, three paddings and a split between tokens and raw amber.",
			},
			{
				date: "2026-09-25",
				ruling:
					"The public pages need a quieter notice: `compact`, `slim`, `titleBreak` and `stage`.",
				ref: "Callout.svelte",
			},
			{
				date: "2026-10-26",
				ruling:
					"One container, never three nested boxes: the tone's tint with a bare icon (warn and critical keep their edge), each tone bringing its own icon, one radius (14) at every density, flat, no glow. Tones are the core Tone; `crit` and `ok` stay as aliases. The container's look is a prop, `CALLOUT_CONTAINER`.",
			},
			{
				date: "2026-11-02",
				ruling:
					"The owner picks the tile container: no edge on any tone, the icon tile centred on the text block, the actions in their own row under the text. A secondary act wears the tone's tile instead of the outline (CALLOUT_ACTION = tinted).",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/Callout",
		component: Callout,
		tags: ["status:stable"],
		parameters: { kit },
		argTypes: {
			tone: { control: "select", options: TONES, description: "A core Tone; each brings its own icon (none for neutral and open)." },
			container: { control: "inline-radio", options: CONTAINERS, description: "How the one container is drawn. Default: CALLOUT_CONTAINER." },
			actionStyle: { control: "inline-radio", options: ["tinted", "ghost", "link", "outline"], description: "How a secondary or ghost act in `actions` is drawn. Default: CALLOUT_ACTION." },
			title: { control: "text" },
			subtitle: { control: "text" },
			role: {
				control: "inline-radio",
				options: ["status", "alert", "note"],
				description:
					"Leave empty: warn and critical become alert, everything else status.",
			},
			compact: { control: "boolean", description: "One line. Never for warn/critical." },
			slim: { control: "boolean", description: "One paragraph, 16 px glyph. Wins over compact." },
			titleBreak: { control: "boolean", description: "Slim only: the bold lead-in on its own line." },
		},
		args: {
			// A review wait is open everywhere in the app („In Prüfung").
			tone: "open",
			title: "Julia prüft gerade drei Auslagen",
			subtitle: "Solange kannst du nichts daran ändern.",
			compact: false,
			slim: false,
			titleBreak: false,
		},
	});
</script>

<Story name="Playground" exportName="Playground" />

<!-- The four shapes one prop set can take. They are booleans today, not a
     variant (see Known gaps), so this story lists them by hand, each with the
     copy of a real caller. -->
<Story name="Densities" exportName="Densities">
	{#snippet template()}
		<div class="flex w-full max-w-lg flex-col gap-4">
			<figure class="m-0 flex flex-col gap-1">
				<Callout tone="warn" title="Drei Beiträge ohne Zahlungseingang" subtitle="Die Frist lief am 31. März ab." />
				<figcaption class="text-ink-500 text-xs"><code>default</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<Callout
					tone="warn"
					title="Keine Internetverbindung."
					subtitle="Dein Entwurf ist gespeichert. Sobald du wieder online bist, kannst du absenden."
				>
					{#snippet icon()}<WifiOffIcon />{/snippet}
				</Callout>
				<figcaption class="text-ink-500 text-xs"><code>default</code>, with the subject's own icon</figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<Callout compact tone="neutral" title="Du musst nichts tun." subtitle="Du kriegst eine Mail, sobald es weitergeht.">
					{#snippet icon()}<ClockIcon />{/snippet}
				</Callout>
				<figcaption class="text-ink-500 text-xs"><code>compact</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<Callout slim tone="info" title="Du bist abgemeldet." subtitle="Bis bald!">
					{#snippet icon()}<LogOutIcon />{/snippet}
				</Callout>
				<figcaption class="text-ink-500 text-xs"><code>slim</code></figcaption>
			</figure>
			<figure class="m-0 flex flex-col gap-1">
				<Callout
					slim
					titleBreak
					tone="warn"
					title="Noch kein Zugang mit dieser Adresse."
					subtitle="Probier eine andere Adresse."
				/>
				<figcaption class="text-ink-500 text-xs"><code>slim titleBreak</code></figcaption>
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<Callout tone="neutral" title="Buchungsjahr 2025 ist festgeschrieben." subtitle="Einträge aus diesem Jahr können nicht mehr geändert werden (GoBD).">
					{#snippet icon()}<LockIcon />{/snippet}
				</Callout>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="CALLOUT_CONTAINER / CALLOUT_ACTION">
			{#snippet specimen()}
				<Callout tone="warn" title="Drei Beiträge ohne Zahlungseingang" subtitle="Die Frist lief am 31. März ab.">
					{#snippet actions()}
						<Button variant="secondary" size="sm">Erinnerung schicken</Button>
					{/snippet}
				</Callout>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- Why the neutral row's text starts at the padding: the rule, said where
     the reader sees the difference. -->
{#snippet neutralCaption()}
	<p class="mt-1.5 text-meta text-pretty text-ink-500">
		Neutral carries no icon by rule, so its text starts at the padding. Pass an icon only to name a subject (a lock, a cloud).
	</p>
{/snippet}

<Story name="All variants" exportName="AllVariants" tags={["!dev", "visual"]}>
	{#snippet template()}
		<!-- From sm: the matrix, a tone per row. On a phone a 28rem banner beside
		     its label does not fit, so each tone stacks: label above, the callout
		     at the column's full width below, nothing under the scroll fade. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-sm:hidden">
			<VariantMatrix variants={TONES} sizes={[]}>
				{#snippet cell(tone)}
					<!-- A real callout has a title and a body line, at a banner's width,
					     and the tone's own icon (no icon passed). -->
					<div class="w-md max-w-full">
						<Callout tone={tone as Tone} title={TONE_TITLE[tone as Tone]} subtitle={TONE_BODY[tone as Tone]} />
						{#if tone === "neutral"}{@render neutralCaption()}{/if}
					</div>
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
						{#each TONES as t (t)}
							<li class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
								<code class="text-xs font-medium text-ink-700">{t}</code>
								<Callout tone={t} title={TONE_TITLE[t]} subtitle={TONE_BODY[t]} />
								{#if t === "neutral"}{@render neutralCaption()}{/if}
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<!-- Beside many lines the icon tile stands by the title; short notices look the
     same in either place. The knob shows the place it had before. -->
<Story
	name="Tall notice"
	exportName="TallNotice"
	args={{ tilePlace: CALLOUT_TILE_PLACE }}
	argTypes={{ tilePlace: { control: "inline-radio", options: TILE_PLACES } }}
>
	{#snippet template(args)}
		<div class="grid max-w-[34rem] gap-4">
			<Callout
				tone="info"
				title="Sent again on 14 March"
				tilePlace={args.tilePlace}
			>
				<p>Asked: Which project does the train ticket belong to, and who else travelled on it?</p>
				<p class="mt-2">
					Answered: It belongs to the spring workshop. Three of us went, and the group ticket was
					cheaper than three single ones. The booking shows all names. The seat reservation is on a
					second receipt, which is attached now as well, so the two add up to the amount claimed.
				</p>
			</Callout>
			<Callout tone="warn" title="Receipt missing" subtitle="Add it before Friday." tilePlace={args.tilePlace} />
			<Callout tone="success" title="Paid out" tilePlace={args.tilePlace} />
			<Callout
				compact
				tone="open"
				title="Not sent yet."
				subtitle="Two receipts are missing, and the bank details were changed after the last claim. Add the receipts and look over the bank details, then send the claim again: it keeps its number."
				tilePlace={args.tilePlace}
			/>
			<Callout compact tone="open" title="Not sent yet." tilePlace={args.tilePlace} />
		</div>
	{/snippet}
</Story>

<!-- The three ways to draw the one container,
     each tone in each. `tile` ships. -->
<Story name="Containers" exportName="Containers" tags={["!dev"]}>
	{#snippet template()}
		<!-- Open leads: it is the quiet tone whose edge the `tint` container
		     keeps, so the choice between the three shows best on it. From md
		     the three containers share the row, each a third of what is left
		     beside the label (up to 22rem), so the matrix fits an iPad without
		     scrolling. On a phone each tone stacks its three containers, named
		     under each, instead of hiding two of them behind the scroll fade. -->
		<!-- One root, visible at every width (the kit checks wait for it). -->
		<div>
		<div class="max-md:hidden">
			<VariantMatrix variants={CONTAINER_TONES} sizes={CONTAINERS}>
				{#snippet cell(tone, container)}
					<div style="width: clamp(11.5rem, calc((100vw - 14rem) / 3), 22rem)">
						<Callout
							tone={tone as Tone}
							container={container as CalloutContainer}
							title={TONE_TITLE[tone as Tone]}
							subtitle={TONE_BODY[tone as Tone]}
						/>
					</div>
				{/snippet}
			</VariantMatrix>
		</div>
		<div class="md:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-6 p-0">
						{#each CONTAINER_TONES as t (t)}
							<li class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1.5">
								<code class="text-xs font-medium text-ink-700">{t}</code>
								<!-- Each name hugs its callout (4px); the next container keeps 12px. -->
								<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
									{#each CONTAINERS as c (c)}
										<figure class="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
											<Callout tone={t} container={c} title={TONE_TITLE[t]} subtitle={TONE_BODY[t]} />
											<figcaption class="text-xs text-ink-500"><code>{c}</code></figcaption>
										</figure>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<!-- How a secondary act inside the callout is
     drawn, every tone in every style, in the shipped tile container. The
     shipped style leads. -->
<Story name="Action styles" exportName="ActionStyles" tags={["!dev"]}>
	{#snippet template()}
		<!-- One root, visible at every width (the kit checks wait for it). From
		     lg the four styles share a row beside the tone's name; below, each
		     tone stacks its four styles, named under each. -->
		<div>
		<div class="max-lg:hidden">
			<VariantMatrix variants={TONES} sizes={ACTION_STYLES}>
				{#snippet cell(tone, style)}
					<div style="width: clamp(13rem, calc((100vw - 16rem) / 4), 20rem)">
						<Callout tone={tone as Tone} actionStyle={style as CalloutAction} title={TONE_TITLE[tone as Tone]} subtitle={TONE_BODY[tone as Tone]}>
							{#snippet actions()}<Button variant="secondary" size="sm">{TONE_ACT[tone as Tone]}</Button>{/snippet}
						</Callout>
					</div>
				{/snippet}
			</VariantMatrix>
		</div>
		<div class="lg:hidden">
			{#each THEMES as theme (theme)}
				<div
					data-theme="aurora"
					data-kit-theme={theme}
					data-kit-bare
					class="mb-4 rounded-lg border border-hairline bg-card p-3 text-ink-900"
					class:dark={theme === "Dark"}
				>
					<p class="mb-2 text-xs text-ink-500">{STRINGS.themes[theme]}</p>
					<ul class="m-0 grid list-none grid-cols-[minmax(0,1fr)] gap-6 p-0 md:grid-cols-2">
						{#each TONES as t (t)}
							<li class="grid min-w-0 content-start grid-cols-[minmax(0,1fr)] gap-1.5">
								<code class="text-xs font-medium text-ink-700">{t}</code>
								<div class="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
									{#each ACTION_STYLES as a (a)}
										<figure class="m-0 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-1">
											<Callout tone={t} actionStyle={a} title={TONE_TITLE[t]} subtitle={TONE_BODY[t]}>
												{#snippet actions()}<Button variant="secondary" size="sm">{TONE_ACT[t]}</Button>{/snippet}
											</Callout>
											<figcaption class="text-xs text-ink-500"><code>{a}</code></figcaption>
										</figure>
									{/each}
								</div>
							</li>
						{/each}
					</ul>
				</div>
			{/each}
		</div>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev", "visual"]}>
	{#snippet template()}
		<!--
			A callout has no interaction state: it is a surface, not a control.
			What it has instead is three content shapes, and choosing between them
			is a question about CONTENT: title plus subtitle for two statements,
			free children for a sentence with a link in the middle of it, actions
			for a way forward.
		-->
		<StatesRow
			states={["ruhe"]}
			rule="resolvedRole = role ?? (ALERT_TONES.has(tone) ? 'alert' : 'status'): warn and critical interrupt, everything else is polite"
			ruleSource="Callout.svelte, resolvedRole; _shared/tone.ts, ALERT_TONES"
		>
			{#snippet specimen()}
				<div class="flex w-full flex-col gap-3">
					<Callout tone="open" title="Julia prüft gerade drei Auslagen" subtitle="Solange kannst du nichts daran ändern." />
					<Callout tone="warn" role="status">
						<strong>Ansicht: 2024</strong> – nicht das laufende Jahr
					</Callout>
					<Callout tone="success" title="Alles erstattet" />
					<Callout tone="critical" title="Keine IBAN hinterlegt" subtitle="Ohne IBAN kann nichts erstattet werden.">
						{#snippet actions()}<Button variant="secondary" size="sm">IBAN eintragen</Button>{/snippet}
					</Callout>
				</div>
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="The tone carries the weight: amber for something that needs attention, and the frame stays in the severity family."
			badWhy="Brand pink on a warning. warn and critical never borrow the brand: otherwise pink means „important“ one moment and „our colour“ the next, and the reader can no longer tell the two apart."
		>
			{#snippet good()}
				<Callout tone="warn" title="Drei Beiträge ohne Zahlungseingang" />
			{/snippet}
			{#snippet bad()}
				<Callout tone="brand" title="Drei Beiträge ohne Zahlungseingang" />
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<!-- One word of thirty letters and a label of forty characters, in every
     density, and the compact notice whose two actions do not fit beside it. -->
<Story name="Long words" exportName="LongWords">
	{#snippet template()}
		{#snippet long()}<Button variant="secondary" size="sm">Zuwendungsbestätigung erneut verschicken</Button>{/snippet}
		<div lang="de" class="flex w-full max-w-lg flex-col gap-4">
			<div data-testid="default"><Callout tone="info" title="Zuwendungsbestätigungsformular" subtitle="Das Zuwendungsbestätigungsformular fehlt." actions={long} /></div>
			<div data-testid="link"><Callout tone="info" actionStyle="link" title="Beleg fehlt" actions={long} /></div>
			<div data-testid="slim"><Callout slim tone="info" title="Zuwendungsbestätigungsformular." subtitle="Bitte prüfen." actions={long} /></div>
			<div data-testid="compact"><Callout compact tone="neutral" title="Zuwendungsbestätigungsformular." subtitle="Bitte prüfen." actions={long}>{#snippet icon()}<ClockIcon />{/snippet}</Callout></div>
			<div data-testid="compact-two">
				<Callout compact tone="info" title="Entwurf gefunden." subtitle="Er ist von gestern Abend.">
					{#snippet actions()}
						<Button variant="ghost" size="sm">Entwurf verwerfen</Button>
						<Button variant="secondary" size="sm">Wiederherstellen</Button>
					{/snippet}
				</Callout>
			</div>
			<div data-testid="compact-one">
				<Callout compact tone="info" title="Entwurf gefunden." subtitle="Er ist von gestern Abend.">
					{#snippet actions()}<Button variant="secondary" size="sm">Öffnen</Button>{/snippet}
				</Callout>
			</div>
		</div>
	{/snippet}
</Story>

<!-- No width of its own, so a wide screen shows what a page that caps nothing
     gets: the box as wide as its place, the words at a readable measure and
     the actions beside or under them. -->
<Story name="Full width" exportName="FullWidth">
	{#snippet template()}
		{#snippet two()}
			<Button variant="secondary" size="sm">Erinnerung schicken</Button>
			<Button variant="secondary" size="sm">Später erinnern</Button>
		{/snippet}
		{@const title = "Drei Beiträge ohne Zahlungseingang"}
		{@const subtitle = "Die Frist lief am 31.\u00a0März ab, und auf dem Vereinskonto ist seitdem nichts eingegangen. Schick eine Erinnerung, dann bekommen alle drei noch einmal die Bankverbindung und den offenen Betrag."}
		<div class="flex w-full flex-col gap-4">
			<div data-testid="wide-default"><Callout tone="warn" {title} {subtitle} actions={two} /></div>
			<div data-testid="wide-ghost"><Callout tone="info" actionStyle="ghost" {title} {subtitle} actions={two} /></div>
			<div data-testid="wide-slim"><Callout slim tone="info" title="{title}." {subtitle} actions={two} /></div>
			<div data-testid="wide-compact">
				<Callout compact tone="info" title="Entwurf gefunden." subtitle="Er ist von gestern Abend und enthält drei Auslagen mit zusammen 1.234.567,89&nbsp;€, zwei davon noch ohne Beleg.">
					{#snippet actions()}<Button variant="secondary" size="sm">Wiederherstellen</Button>{/snippet}
				</Callout>
			</div>
			<div data-testid="wide-compact-two"><Callout compact tone="warn" {title} {subtitle} actions={two} /></div>
		</div>
	{/snippet}
</Story>

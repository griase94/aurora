<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import FormGateLine from "./FormGateLine.svelte";
	import { Input } from "../input/index.js";
	import WifiOff from "@lucide/svelte/icons/wifi-off";

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { FormGateLine } from "@aurora/svelte/gate-line";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose: "A form's footer readout: what is still missing, said quietly; never red.",
		source: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte",
		lineage: "kit-original",
		anatomy: [
			{
				n: 1,
				label: "The line — role=status, aria-live=polite; data-ok carries the state, data-slot defaults to form-gate-line",
				selector: '[role="status"]',
			},
		],
		keymap: [],
		canon: [
			{
				size: "Line",
				classes: "meta (default): text-meta font-medium, the 14px icon on the first line; chip: rounded-(--field-radius) border px-3 py-2 text-meta font-semibold",
				guard: "FormGateLine.test.ts pins both grammars, byte for byte",
			},
		],
		tokens: ["--sev-warn-tint", "--sev-warn-edge", "--sev-warn-text", "--sev-success-tint", "--sev-success-edge", "--sev-success-text"],
		related: ["GateLine", "FormFooter", "StickyActionBar"],
		guards: ["packages/svelte/src/lib/components/ui/gate-line/GateLine.test.ts", "tests/unit/aurora-theme-contrast.test.ts"],
		history: [
			{
				date: "2026-10-26",
				ruling:
					"One gate grammar for every reason: the quiet meta line behind an hourglass ships; the amber chip is option B, one constant away.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte:197-199",
			},
			{
				date: "2026-09-01",
				ruling:
					"Amber, never red: nothing is wrong, it is just not there yet. Advisory: the CTA is never disabled for a missing field.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.stories.svelte",
			},
			{
				date: "2026-09-01",
				ruling:
					"Pulled out of EntryFormShell so the entry modal and the import sheet cannot drift into two different answers to the same question.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/FormGateLine.svelte:238",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Feedback/FormGateLine",
		component: FormGateLine,
		tags: ["status:stable"],
		parameters: {
			kit,
		},
		argTypes: { ok: { control: "boolean" }, text: { control: "text" } },
		args: { ok: false, text: "Fehlt noch: Kategorie" },
	});
</script>

<Story name="Playground" exportName="Playground" />

<Story name="All variants" exportName="AllVariants" asChild>
	<div class="flex max-w-md flex-col gap-3">
		<FormGateLine ok={false} text="Fehlt noch: Kategorie" />
		<FormGateLine ok={false} text="Angaben vollständig – aber es fehlt der Beleg." />
		<FormGateLine ok={true} text="Alles da – bereit zur Freigabe." />
	</div>
</Story>

<Story name="States" exportName="States" asChild>
	<div class="flex max-w-md flex-col gap-4">
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} text="Fehlt noch: Betrag, Kategorie" />
			<figcaption class="text-meta text-ink-500">Unsatisfied</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={true} text="Alles da – bereit zum Buchen." />
			<figcaption class="text-meta text-ink-500">Satisfied</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} wrong text="Stimmt&nbsp;noch&nbsp;nicht: IBAN." />
			<figcaption class="text-meta text-ink-500">
				Wrong (`wrong`): a value that cannot be right; the warn triangle in warn ink, the words stay quiet
			</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} wrong text="Fehlt noch: Betrag · Stimmt&nbsp;noch&nbsp;nicht: E‑Mail." />
			<figcaption class="text-meta text-ink-500">Missing and wrong at once: one line, the wrong mark</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine
				ok={true}
				caution
				text="Kleiner Tippfehler in der E‑Mail? Schau kurz drauf – sonst „Trotzdem anlegen“."
			/>
			<figcaption class="text-meta text-ink-500">
				Caution (`caution`): ready, but a soft stop held the first press; the action stays live
			</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine grammar="chip" ok={false} text="Fehlt noch: Betrag, Kategorie" />
			<figcaption class="text-meta text-ink-500">The chip grammar (option B)</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} icon={WifiOff} text="Gerade offline – dein Entwurf ist auf diesem Gerät gespeichert." />
			<figcaption class="text-meta text-ink-500">A state that is no gap names itself with its own glyph (`icon`)</figcaption>
		</figure>
	</div>
</Story>

<!-- The gaps as data: the line counts and names them, a name leads to its field. -->
<Story name="Gaps that jump" exportName="GapsThatJump" asChild>
	<form class="flex max-w-md flex-col gap-3" onsubmit={(e) => e.preventDefault()}>
		<Input id="gate-story-name" aria-label="Name" placeholder="Name" />
		<Input id="gate-story-iban" aria-label="IBAN" placeholder="IBAN" />
		<FormGateLine
			gaps={[
				{ label: "Name", target: "gate-story-name" },
				{ label: "IBAN", target: "gate-story-iban" },
			]}
		/>
	</form>
</Story>

<!-- The two marks a wrong value can wear in the meta grammar. -->
<Story name="Wrong mark" exportName="WrongMark" asChild>
	<div class="flex max-w-md flex-col gap-4">
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} wrong wrongMark="warn" text="Stimmt&nbsp;noch&nbsp;nicht: IBAN." />
			<figcaption class="text-meta text-ink-500">warn (shipped): the warn triangle</figcaption>
		</figure>
		<figure class="m-0 flex flex-col gap-1.5">
			<FormGateLine ok={false} wrong wrongMark="hourglass" text="Stimmt&nbsp;noch&nbsp;nicht: IBAN." />
			<figcaption class="text-meta text-ink-500">hourglass: one mark for missing and wrong</figcaption>
		</figure>
	</div>
</Story>

<!--
	The chapter blocks. `!dev` keeps them out of the sidebar; the MDX page pulls
	them in with <Canvas of={…}>. They stay in index.json so the axe check still
	sees them.
-->

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<FormGateLine ok={false} text="Fehlt noch: Kategorie" />
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<FormGateLine ok={false} text="Fehlt noch: Kategorie" />
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="Amber and named: the reader knows which field is meant, and the CTA beside it stays usable."
			badWhy="„Formular unvollständig“ names nothing, and in red it would also claim an error where there is none: something is only missing."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<FormGateLine ok={false} text="Fehlt noch: Kategorie" />
{/snippet}

{#snippet dodontBad()}
	<FormGateLine ok={false} text="Formular unvollständig" />
{/snippet}

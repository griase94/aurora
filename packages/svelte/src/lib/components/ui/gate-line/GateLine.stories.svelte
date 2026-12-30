<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";
	import { expect, fn, userEvent, within } from "storybook/test";
	import GateLine from "./GateLine.svelte";
	import FileText from "@lucide/svelte/icons/file-text";
	import { Textarea } from "../textarea/index.js";
	import Upload from "@lucide/svelte/icons/upload";
	import MessageSquareText from "@lucide/svelte/icons/message-square-text";

	const OPTIONS = [
		{ value: "beleg", label: "Beleg hochladen" },
		{ value: "verzicht", label: "Verzicht begründen" },
	];

	const switched = fn();

	/**
	 * Proof for every row of the keymap table: arrows move selection AND focus,
	 * both ends wrap, Home/End jump. `switched` is module-level, so each step
	 * asserts the LAST call rather than a count.
	 */
	async function proveArrowMoves({ canvasElement }: { canvasElement: HTMLElement }) {
		const canvas = within(canvasElement);
		const group = canvas.getByRole("radiogroup", { name: "Nachweis" });
		const options = within(group).getAllByRole("radio");
		await expect(options).toHaveLength(2);
		options[0]!.focus();
		await userEvent.keyboard("{ArrowRight}");
		await expect(switched).toHaveBeenLastCalledWith("verzicht");
		await expect(options[1]!).toHaveFocus();
		// → on the last option wraps to the first.
		await userEvent.keyboard("{ArrowRight}");
		await expect(switched).toHaveBeenLastCalledWith("beleg");
		await expect(options[0]!).toHaveFocus();
		// ← on the first option wraps to the last.
		await userEvent.keyboard("{ArrowLeft}");
		await expect(switched).toHaveBeenLastCalledWith("verzicht");
		await expect(options[1]!).toHaveFocus();
		// ↑ moves backwards too.
		await userEvent.keyboard("{ArrowUp}");
		await expect(switched).toHaveBeenLastCalledWith("beleg");
		await expect(options[0]!).toHaveFocus();
		await userEvent.keyboard("{End}");
		await expect(switched).toHaveBeenLastCalledWith("verzicht");
		await expect(options[1]!).toHaveFocus();
		await userEvent.keyboard("{Home}");
		await expect(switched).toHaveBeenLastCalledWith("beleg");
		await expect(options[0]!).toHaveFocus();
	}

	// The import line the page header block copies (`kit.importLine`).
	const IMPORT_LINE = 'import { GateLine } from "@aurora/svelte/gate-line";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "stable",
		purpose:
			"The receipt-or-reason gate: two ways through one obligation, one body, and a readout that names what is still missing.",
		source: "packages/svelte/src/lib/components/ui/gate-line/GateLine.svelte",
		lineage: "kit-original",
		anatomy: [
			{ n: 1, label: "The gate — framed card with a gradient, 14 px radius", selector: '[data-slot="gate-line"]' },
			{ n: 2, label: "The segment track — the shared SegmentedControl (variant gate); the keyboard lives there", selector: '[data-slot="segmented-control"]' },
			{ n: 3, label: "The body — the caller renders the branch for the current value", selector: '[data-slot="gate-line"] > div:last-child' },
			{ n: 4, label: "The readout — exactly ONE FormGateLine, never a copy of it", selector: '[data-slot="gate-readout"]' },
		],
		keymap: [
			{ keys: "→ / ↓", effect: "Selects the next option and takes focus with it (roving tabindex).", provenBy: "Keyboard" },
			{ keys: "← / ↑", effect: "The same, backwards; both ends wrap.", provenBy: "Keyboard" },
			{ keys: "Home / End", effect: "Jumps to the first or last option, focus included.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "Gate", classes: "overflow-hidden rounded-surface border border-border", guard: "GateLine.test.ts" },
			{
				size: "Segment",
				classes: "SegmentedControl variant=\"gate\" (its canon lives on that page)",
				guard: "no guard of its own — segmented-control.test.ts pins the gate segment's ink and single focus ring, not its height",
			},
			{
				size: "Readout",
				classes: "FormGateLine, grammar from gate-line/grammar.ts (meta line: text-meta font-medium)",
				guard: "GateLine.test.ts pins the grammar and the icon; FormGateLine.test.ts pins both grammars",
			},
		],
		tokens: [
			"--segment-chip-ground",
			"--card",
			"--secondary",
			"--border",
			"--ink-700",
			"--ink-500",
			"--segment-track-edge",
			"--selection",
			"--sev-warn",
			"--sev-warn-text",
			"--sev-warn-tint",
			"--type-einnahme",
		],
		related: ["FormGateLine", "SegmentedControl", "FieldGroup"],
		guards: [
			"packages/svelte/src/lib/components/ui/gate-line/GateLine.test.ts",
			"packages/svelte/src/lib/components/ui/segmented-control/segmented-control.test.ts",
			"tests/unit/radiogroup-canon.test.ts",
		],
		history: [
			{
				date: "2026-09-08",
				ruling:
					"The track is the shared SegmentedControl. Before, it was a hand-rolled radiogroup with no onkeydown and no tabindex: every option was its own tab stop and no arrow key did anything.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/GateLine.svelte:109",
			},
			{
				date: "2026-09-08",
				ruling:
					"One readout, not two: the copy in the same barrel had the same colours, 1 px less radius, 4 px more height and no state icon at all.",
				ref: "packages/svelte/src/lib/components/ui/gate-line/GateLine.svelte:133",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/GateLine",
		component: GateLine,
		tags: ["status:stable"],
		parameters: {
			kit,
		},
		argTypes: {
			label: { control: "text" },
			required: { control: "boolean" },
			pending: { control: "text" },
			value: { control: "inline-radio", options: ["beleg", "verzicht"] },
			options: { control: false },
			status: { control: false },
			body: { control: false },
		},
		args: {
			label: "Nachweis",
			required: true,
			pending: "Pflicht",
			value: "beleg",
			options: OPTIONS,
			onValueChange: fn(),
		},
	});
</script>

{#snippet gateBody(value: string)}
	{#if value === "beleg"}
		<!-- The pick target, drawn by the kit's own tokens (never the browser's
		     English „Choose File“ chrome); the native input stays for the
		     keyboard and the file dialog, visually hidden inside the label. -->
		<label
			class="flex min-h-11 cursor-pointer items-center gap-2 rounded-control border border-dashed border-field-edge bg-card px-3 py-2.5 text-body font-medium text-ink-700 hover:bg-[color-mix(in_oklch,var(--card),var(--ink-900)_6%)] has-focus-visible:focus-ring"
		>
			<Upload class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
			<span>Beleg auswählen <span class="text-meta font-normal text-ink-500">· PDF, JPG oder PNG</span></span>
			<input type="file" class="sr-only" accept=".pdf,.jpg,.jpeg,.png" />
		</label>
	{:else}
		<label class="flex flex-col gap-1.5 text-body font-medium text-ink-700">
			Warum gibt es keinen Beleg?
			<Textarea rows={3} placeholder="Zum Beispiel: Barkauf am Markt, kein Block dabei." />
		</label>
	{/if}
{/snippet}

{#snippet gateBodyFilled(value: string)}
	{#if value === "beleg"}
		<!-- A chosen file, as the satisfied state shows it. -->
		<div class="flex min-h-11 items-center gap-2 rounded-control border border-field-edge bg-card px-3 py-2.5 text-body text-ink-900">
			<FileText class="icon-md shrink-0 text-ink-500" aria-hidden="true" />
			<span class="min-w-0 truncate font-medium">quittung-maerz.pdf</span>
			<span class="text-meta shrink-0 tabular-nums text-ink-500">214 KB</span>
		</div>
	{:else}
		<!-- A written reason, as the satisfied state shows it. -->
		<label class="flex flex-col gap-1.5 text-body font-medium text-ink-700">
			Warum gibt es keinen Beleg?
			<Textarea rows={3} value="Barkauf am Pflanzenmarkt, der Stand hatte keinen Block dabei." />
		</label>
	{/if}
{/snippet}

{#snippet iconOptionsBody(value: string)}
	{@render gateBody(value)}
{/snippet}

<Story name="Playground" exportName="Playground" args={{ body: gateBody, status: { ok: false, text: "Fehlt noch: Beleg oder Begründung." } }}>
	{#snippet template(args)}
		<div class="max-w-xl"><GateLine {...args} /></div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" asChild>
	<div class="flex max-w-xl flex-col gap-6">
		<GateLine
			label="Nachweis"
			required
			pending="Pflicht"
			value="beleg"
			options={OPTIONS}
			onValueChange={fn()}
			body={gateBody}
			status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
		/>
		<GateLine
			label="Nachweis"
			value="verzicht"
			options={OPTIONS}
			onValueChange={fn()}
			body={gateBodyFilled}
			status={{ ok: true, text: "Begründung steht – alles da." }}
		/>
		<GateLine
			label="Nachweis"
			value="beleg"
			options={[
				{ value: "beleg", label: "Beleg hochladen", icon: uploadIcon },
				{ value: "verzicht", label: "Verzicht begründen", icon: talkIcon },
			]}
			onValueChange={fn()}
			body={iconOptionsBody}
		/>
	</div>
</Story>

{#snippet uploadIcon()}<Upload class="size-3.5" aria-hidden="true" />{/snippet}
{#snippet talkIcon()}<MessageSquareText class="size-3.5" aria-hidden="true" />{/snippet}

<Story name="States" exportName="States" asChild>
	<div class="flex max-w-xl flex-col gap-6">
		<div>
			<p class="text-meta mb-2 text-ink-500">Open: something is missing, said quietly (the shared gate grammar)</p>
			<GateLine
				label="Nachweis"
				required
				pending="Pflicht"
				value="beleg"
				options={OPTIONS}
				onValueChange={fn()}
				body={gateBody}
				status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
			/>
		</div>
		<div>
			<p class="text-meta mb-2 text-ink-500">Satisfied: green, and says so</p>
			<GateLine
				label="Nachweis"
				value="beleg"
				options={OPTIONS}
				onValueChange={fn()}
				body={gateBodyFilled}
				status={{ ok: true, text: "Beleg liegt bei – alles da." }}
			/>
		</div>
		<div>
			<p class="text-meta mb-2 text-ink-500">No readout: a gate with nothing to report shows no empty line</p>
			<GateLine label="Nachweis" value="beleg" options={OPTIONS} onValueChange={fn()} body={gateBody} />
		</div>
	</div>
</Story>

<!--
	The keyboard is the primitive's, not this component's, and that is the point of
	the ruling (2026-09-08). `GateLine.test.ts:44-111` pins the same rows in a unit
	test; this story's play() walks every keymap row, and it is where a reader can
	press the keys themselves.
-->
<Story
	name="Keyboard"
	exportName="Keyboard"
	play={proveArrowMoves}
	asChild
>
	<GateLine
		label="Nachweis"
		value="beleg"
		options={OPTIONS}
		onValueChange={switched}
		body={gateBody}
		status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
	/>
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
				<GateLine
					label="Nachweis"
					required
					pending="Pflicht"
					value="beleg"
					options={OPTIONS}
					onValueChange={fn()}
					body={gateBody}
					status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
				/>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy}>
			{#snippet specimen()}
				<GateLine
					label="Nachweis"
					required
					pending="Pflicht"
					value="beleg"
					options={OPTIONS}
					onValueChange={fn()}
					body={gateBody}
					status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
				/>
			{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The readout names what is missing, and both can be fixed right here: the gate's body holds the upload and the reason."
			badWhy="A readout that asks for something only someone else can give turns an instruction into a dead end: the reader cannot act on the sentence."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<GateLine
		label="Nachweis"
		required
		value="beleg"
		options={OPTIONS}
		onValueChange={fn()}
		body={gateBody}
		status={{ ok: false, text: "Fehlt noch: Beleg oder Begründung." }}
	/>
{/snippet}

{#snippet dodontBad()}
	<GateLine
		label="Nachweis"
		required
		value="beleg"
		options={OPTIONS}
		onValueChange={fn()}
		body={gateBody}
		status={{ ok: false, text: "Fehlt noch: Freigabe durch den Vorstand." }}
	/>
{/snippet}

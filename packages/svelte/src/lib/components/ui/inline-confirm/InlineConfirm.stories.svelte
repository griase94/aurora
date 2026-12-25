<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, fn } from "storybook/test";
	import InlineConfirm from "./InlineConfirm.svelte";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	/** Spy for the Keyboard story: proves WHICH press confirms, and how often. */
	const confirmed = fn();

	const IMPORT_LINE = 'import { InlineConfirm } from "@aurora/svelte/inline-confirm";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Confirm a destructive action inside a row: two gestures instead of a new surface.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.svelte",
		anatomy: [],
		keymap: [
			{ keys: "Esc", effect: "Disarms without passing the key on to a dialog around it.", provenBy: "Keyboard" },
			{ keys: "Enter / Space", effect: "Presses the button like a click: the first press arms, the second confirms. A held Enter counts once.", provenBy: "Keyboard" },
		],
		canon: [
			{
				size: "only",
				classes: "min-h-(--au-inline-confirm-h,var(--au-control-h-sm)) rounded-control px-(--au-inline-confirm-pad,0.75rem) text-action; 44 px tall under a coarse pointer, and hit-area gives a short label the width too",
				guard: "InlineConfirm.test.ts, apps/docs/tests/kit/target-size.spec.ts",
			},
		],
		tokens: ["--sev-critical", "--sev-critical-hover", "--sev-critical-text", "--ring"],
		related: ["Components/Overlays/ConfirmDialog", "Components/Overlays/Dialog", "Components/Actions/Button"],
		guards: ["packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.test.ts"],
		knownIssues: [],
		history: [
			{
				date: "2026-09-02",
				ruling:
					"The armed hover became the opaque --sev-critical-hover. The old alpha step (bg-severity-critical/90) lightened on the light card and dropped the white label from 4.83:1 to 4.35:1.",
				ref: "packages/svelte/src/lib/components/ui/inline-confirm/InlineConfirm.svelte:7",
			},
			{
				date: "2026-07-28",
				ruling: "Built as an L1 primitive for the member Beitrag popovers: Storno and Befreiung-Aufheben share one two-step gesture.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Actions/InlineConfirm",
		component: InlineConfirm,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			label: { control: "text", description: "Resting label, e.g. „Stornieren“." },
			confirmLabel: { control: "text", description: "Armed label. Default: the `confirm` family's `armed` (\"{label}?\" in English) with the label lower-cased." },
			disabled: { control: "boolean" },
		},
		args: { label: "Stornieren", disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<InlineConfirm {...args} onConfirm={() => {}} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<InlineConfirm label="Stornieren" onConfirm={() => {}} />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<!-- No numbered overlay: a single button with no data-slot. -->
		<div class="text-body flex flex-col gap-3 text-ink-700">
			<InlineConfirm label="Stornieren" onConfirm={() => {}} />
			<p>
				One button, two labels. <strong>data-armed</strong> is the only attribute that shows the
				armed state from outside; the label itself sits in an
				<strong>aria-live="polite"</strong> span so the change is announced.
			</p>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["default label", "custom label"]} sizes={[]}>
			{#snippet cell(v)}
				<InlineConfirm
					label="Stornieren"
					confirmLabel={v === "custom label" ? "Ja, Rechnung stornieren" : undefined}
					onConfirm={() => {}}
				/>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow states={["ruhe", "hover", "fokus", "gesperrt"]}>
			{#snippet specimen(state)}
				<InlineConfirm label="Stornieren" disabled={state === "gesperrt"} onConfirm={() => {}} />
			{/snippet}
		</StatesRow>
		<!-- Armed, in the row it acts on: the control at the row's end, the
		     consequence pinned to its edge. `data-pin-drain` stops the window
		     half-way for the still; the real control drains it and holds while
		     it is hovered. -->
		<figure class="m-0 mt-4 flex max-w-xl flex-col gap-2" data-pin-drain>
			<figcaption class="text-meta text-ink-500">Armed: the solid critical fill, the consequence linked, the window draining</figcaption>
			<div class="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 rounded-surface border border-hairline bg-card px-4 py-3">
				<div class="flex min-w-0 flex-col pt-1.5">
					<span class="text-body font-semibold text-ink-900">RE-2026-031 · Bäckerei Huber</span>
					<span class="text-meta text-ink-500 tabular-nums">240,00 € · verschickt am 12.10.</span>
				</div>
				<!-- ms-auto: a trailing row action stays at the row end when the row wraps. -->
				<div class="ms-auto">
					<InlineConfirm
						label="Stornieren"
						confirmLabel="Wirklich stornieren?"
						armed
						armedTimeout={600000}
						consequence="Die Rechnung bekommt eine Storno-Buchung."
						onConfirm={() => {}}
						data-testid="inline-confirm-armed"
					/>
				</div>
			</div>
		</figure>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const button = canvas.getByTestId("inline-confirm");
	await userEvent.click(button);
	if (button.getAttribute("data-armed") !== "true") {
		throw new Error("The first click must ARM, not confirm");
	}
	// Esc disarms without bubbling — a parent dialog must not close with it.
	await userEvent.keyboard("{Escape}");
	if (button.getAttribute("data-armed") === "true") {
		throw new Error("Escape must disarm");
	}
	// Enter is a click: the first press arms and confirms nothing, the second
	// press confirms once and disarms. Arming never confirms by itself.
	confirmed.mockClear();
	await userEvent.keyboard("{Enter}");
	await expect(button).toHaveAttribute("data-armed", "true");
	await expect(confirmed).not.toHaveBeenCalled();
	await userEvent.keyboard("{Enter}");
	await expect(confirmed).toHaveBeenCalledTimes(1);
	await expect(button).not.toHaveAttribute("data-armed");
	// Space behaves the same way.
	await userEvent.keyboard(" ");
	await expect(button).toHaveAttribute("data-armed", "true");
	await userEvent.keyboard(" ");
	await expect(confirmed).toHaveBeenCalledTimes(2);
}}>
	{#snippet template()}<InlineConfirm data-testid="inline-confirm" label="Stornieren" onConfirm={confirmed} />{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A reversible action inside a row: two gestures, no scrim, no focus change. The context of the row stays visible."
			badWhy="Something irreversible. An armed label has no room for a consequence sentence, and without one nobody knows what is about to disappear. That is what ConfirmDialog with its consequence and its lock is for."
		>
			{#snippet good()}<InlineConfirm label="Stornieren" onConfirm={() => {}} />{/snippet}
			{#snippet bad()}
				<InlineConfirm
					label="Pseudonymisieren"
					confirmLabel="Wirklich unwiderruflich pseudonymisieren?"
					onConfirm={() => {}}
				/>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-56 max-w-full flex-col items-end gap-4" lang="de">
			{#each [false, true] as armed (armed)}
				<InlineConfirm
					label="Mitgliedschaftsbestätigung zurückziehen"
					confirmLabel="Bestätigung wirklich zurückziehen?"
					consequence="Die Rechnungsempfängeranschrift wird gelöscht und die Bestätigung ungültig."
					{armed}
					onConfirm={() => {}}
				/>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex w-72 max-w-full flex-col items-end gap-4">
			{#each [false, true] as armed (armed)}
				<InlineConfirm
					label="إلغاء الفاتورة"
					confirmLabel="تأكيد الإلغاء؟"
					consequence="ستُسجَّل قيود عكسية للفاتورة."
					{armed}
					onConfirm={() => {}}
				/>
			{/each}
		</div>
	{/snippet}
</Story>

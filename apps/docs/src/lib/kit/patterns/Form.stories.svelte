<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { expect, waitFor, within } from "storybook/test";
	import type { KitParameters } from "../kit-parameters";
	import Stage from "../handbuch/Stage.svelte";
	import DoDont from "../handbuch/DoDont.svelte";
	import { Button } from "@aurora/svelte/button";
	import { GateReason } from "@aurora/svelte/gate-line";
	import FormEntry, { ALL, type Parts } from "./FormEntry.demo.svelte";
	import FormSections from "./FormSections.demo.svelte";

	const IMPORT_LINE = "The parts: PageShell · PageHeader · Fieldset · Field · FieldGroup · the field for each value · ErrorSummary · FormFooter";

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose:
			"The form: a 640 px lane, the field for each value at one pitch, every control as wide as its row, and a footer that says what is missing and leads to it.",
		lineage: "kit-original",
		source: "apps/docs/src/lib/kit/patterns/Form.stories.svelte",
		anatomy: [
			{ n: 1, label: "The lane: width=\"form\", 640 px reading width", selector: '[data-slot="page-shell-column"]' },
			{ n: 2, label: "The amount and its date: one pair, one figure size", selector: '[data-slot="hero-pair"]' },
			{ n: 3, label: "A field: label, control and one line under it", selector: '[data-slot="field"]' },
			{ n: 4, label: "The footer: what is missing, the way out, the submit", selector: '[data-slot="form-footer"]' },
		],
		keymap: [
			{ keys: "Tab", effect: "Walks the fields from top to bottom and ends on the submit.", provenBy: "States" },
			{ keys: "Enter on the waiting submit", effect: "Moves focus to the first gap and says under each field what it needs.", provenBy: "States" },
		],
		canon: [
			{ size: "Lane", classes: 'PageShell width="form": a 40rem cap', guard: "page-frame.spec.ts" },
			{ size: "Field", classes: "44 px at every width", guard: "tests/unit/control-height-canon.test.ts" },
			{ size: "Submit", classes: 'Button size="cta": 44 px, level with the fields', guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--card", "--hairline", "--ink-900", "--ink-500", "--au-form-row-gap"],
		related: ["Fieldset", "Field", "FieldGroup", "HeroPair", "MoneyField", "DateField", "ErrorSummary", "FormFooter", "PageShell"],
		guards: ["packages/svelte/src/lib/components/ui/FormFooter.gaps.test.ts", "tests/unit/control-height-canon.test.ts"],
		history: [
			{
				date: "2026-09-15",
				ruling:
					"A gap never disables the submit: a disabled button cannot explain itself, so it waits in the tab order and a press with a gap open focuses the gap.",
			},
			{
				date: "2026-09-15",
				ruling: "An amount is always positive; the sign is a glyph beside it, not a typed character, and it is stored in whole cents.",
			},
			{
				date: "2026-12-24",
				ruling:
					"Both forms are built from the library's own parts and really work: the footer's gaps, the sentences under the fields and the list after a refused press come from them, and every control ends on one of two lines, half or whole.",
			},
		],
		knownIssues: [],
	};

	const { Story } = defineMeta({
		title: "Patterns/Form",
		tags: ["status:unverified"],
		parameters: { kit },
		globals: { locale: "de" },
		argTypes: {
			parts: { control: "object", description: "Which fields the form carries." },
		},
		args: { parts: ALL },
	});
</script>

<Story name="Playground" exportName="Playground" parameters={{ layout: "fullscreen" }}>
	{#snippet template(args)}<FormEntry parts={(args as { parts: Parts }).parts ?? ALL} sticky />{/snippet}
</Story>

<Story name="Composition" exportName="Compose" args={{ parts: { title: false, category: false, note: false } }}>
	{#snippet template(args)}<FormEntry parts={(args as { parts: Parts }).parts ?? ALL} start="complete" />{/snippet}
</Story>

<!-- Two whole forms on one canvas: each sits in its own <section>, which stands
     in for the shell's <main> it has in the app. Bare, the two PageHeaders
     would be two banner landmarks. -->
<Story
	name="States"
	exportName="States"
	asChild
	play={async ({ canvasElement, step, userEvent }) => {
		const [open, complete] = [...canvasElement.querySelectorAll<HTMLElement>("section")];
		if (!open || !complete) throw new Error("two forms were expected");
		await step("the open form names its gap, the complete one none", async () => {
			await expect(within(open).getByTestId("form-footer-missing")).toHaveTextContent("Kategorie");
			await expect(within(complete).queryByTestId("form-footer-missing")).toBeNull();
			await expect(complete.querySelector('[aria-invalid="true"]')).toBeNull();
		});
		await step("Tab walks the fields from top to bottom and ends on the submit", async () => {
			const submit = within(complete).getByRole("button", { name: "Speichern" });
			let at: Element = complete.querySelector("form input")!;
			(at as HTMLElement).focus();
			for (let i = 0; i < 20 && at !== submit; i++) {
				await userEvent.tab();
				const next = document.activeElement!;
				await expect(Boolean(at.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
				at = next;
			}
			await expect(submit).toHaveFocus();
		});
		await step("a press with a gap open leads to the gap", async () => {
			const submit = within(open).getByRole("button", { name: "Speichern" });
			await expect(submit).not.toBeDisabled();
			submit.focus();
			await userEvent.keyboard("{Enter}");
			await waitFor(() => expect(within(open).getByLabelText("Kategorie")).toHaveFocus());
		});
	}}
>
	<div class="flex flex-col gap-12">
		<section>
			<p class="mb-4 text-meta text-ink-500">With a gap open: the footer names it, and a press on the submit goes there</p>
			<FormEntry start="gap" />
		</section>
		<section>
			<p class="mb-4 text-meta text-ink-500">Nothing missing: the submit is lit</p>
			<FormEntry start="complete" />
		</section>
	</div>
</Story>

<Story
	name="Refused submit"
	exportName="Refused"
	play={async ({ canvasElement, step }) => {
		const summary = await waitFor(() => {
			const el = canvasElement.querySelector<HTMLElement>('[data-slot="error-summary"]');
			if (!el) throw new Error("the refused form shows no list");
			return el;
		});
		const links = [...summary.querySelectorAll<HTMLAnchorElement>('[data-slot="error-summary-link"]')];
		await step("every gap is marked at its field and listed once", async () => {
			await expect(links.length).toBe(4);
			await expect(canvasElement.querySelectorAll('[aria-invalid="true"]').length).toBe(links.length);
		});
		await step("the list leads the form", async () => {
			const first = canvasElement.querySelector('[data-slot="hero-pair"]')!;
			await expect(Boolean(summary.compareDocumentPosition(first) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true);
		});
		await step("a row of the list puts focus on its field", async () => {
			links[2]?.click();
			await waitFor(() => expect(within(canvasElement).getByLabelText("Bezeichnung")).toHaveFocus());
		});
	}}
>
	{#snippet template()}<FormEntry start="refused" />{/snippet}
</Story>

<Story name="Long form" exportName="LongForm" parameters={{ layout: "fullscreen" }}>
	{#snippet template()}<FormSections />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<FormEntry start="gap" />{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			good={dodontGood}
			bad={dodontBad}
			goodWhy="The footer says what is missing and the submit beside it waits in reach: a press goes to the gap."
			badWhy="A disabled submit cannot explain itself: the reader sees a grey button and searches the whole screen for the reason."
		/>
	{/snippet}
</Story>

{#snippet dodontGood()}
	<div class="flex flex-col gap-3">
		<GateReason live={false}>Fehlt noch: Kategorie</GateReason>
		<div class="flex gap-2">
			<Button variant="outline">Abbrechen</Button>
			<Button gated>Speichern</Button>
		</div>
	</div>
{/snippet}

{#snippet dodontBad()}
	<div class="flex gap-2">
		<Button variant="outline">Abbrechen</Button>
		<Button disabled>Speichern</Button>
	</div>
{/snippet}

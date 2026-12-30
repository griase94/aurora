<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Checkbox, CheckboxRow } from "./index.js";
	import * as Field from "../field/index.js";
	import { Input } from "../input/index.js";
	import { RadioGroup } from "../radio-group/index.js";
	import { Switch } from "../switch/index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const SIZES = ["sm", "md", "lg", "xl"] as const;
	const TOUCH_HEIGHTS = ["coarse", "always"] as const;
	const WIDTHS = [320, 390, 768, 1280] as const;
	const ROW_ARGTYPES = {
		touchHeight: {
			control: "inline-radio",
			options: TOUCH_HEIGHTS,
			description: "When a row holds the 44 px control height: coarse = only under a coarse pointer, always = on every pointer.",
		},
		disabled: { control: "boolean" },
		label: { control: "text" },
		description: { control: "text" },
	} as const;

	const IMPORT_LINE = 'import { Checkbox, CheckboxRow } from "@aurora/svelte/checkbox";';

	const kit: KitParameters = {
		folder: "packages/svelte/src/lib/components/ui/checkbox",
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Select rows and sets: native behaviour under a kit surface.",
		lineage: "kit-original",
		// Four plain parts, named in the Anatomy story's prose.
		anatomy: [],
		keymap: [
			{ keys: "Space", effect: "Toggles. Comes from the native <input>, not from us.", provenBy: "Keyboard" },
			{ keys: "Tab", effect: "Reaches the input: it is sr-only, not display:none.", provenBy: "Keyboard" },
		],
		canon: [
			{ size: "sm", classes: "size-4, tick size-3", guard: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts" },
			{ size: "md", classes: "size-5, tick size-3.5", guard: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts" },
			{ size: "lg", classes: "size-6, tick size-4, text-lead", guard: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts" },
			{ size: "xl", classes: "size-8, tick size-5.5, text-title-s", guard: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts" },
		],
		tokens: ["--control-border", "--card", "--primary", "--primary-foreground", "--ring"],
		related: ["Components/Choice/RadioGroup", "Components/Choice/FilterChips", "Components/Choice/SegmentedControl", "Components/Feedback/Checklist"],
		guards: [
			"packages/svelte/src/lib/components/ui/checkbox/Checkbox.test.ts",
			"packages/svelte/src/lib/components/ui/checkbox/CheckboxRow.test.ts",
			"tests/unit/aurora-theme-contrast.test.ts",
		],
		knownIssues: [
			{
				kind: "note",
				date: "2026-09-15",
				what: "Checkbox emits data-slot on its parts (checkbox, checkbox-input, checkbox-box, checkbox-label, checkbox-description) and has no data-testid of its own. The input lies on the drawn box, so the parts take no numbered anatomy overlay. CheckboxRow adds checkbox-row (the frame), checkbox-row-input, checkbox-row-label and checkbox-row-description.",
				where: "packages/svelte/src/lib/components/ui/checkbox/Checkbox.svelte",
			},
			{
				date: "2026-09-29",
				what: "Single yes/no settings outside the forms still bypass the component: a raw <input type=\"checkbox\"> with accent-primary draws the UA box, so the --control-border reasoning in 07 does not reach them. The Auslage form and BelegUpload use it since the October form pass; the customer archive confirmation and the transaction fields remain, planned with the admin forms.",
				where: "the reference app's customer dialog",
			},
		],
		history: [
			{
				date: "2026-09-08",
				ruling:
					"The unchecked box is drawn with --control-border instead of --input. An unchecked checkbox is nothing but its border, so WCAG 1.4.11's 3:1 applies.",
			},
			{
				date: "2026-09-15",
				ruling:
					"contentClass gets a name, because the level below had none. Row classes on labelClass wrapped the box AND the body, and the Mitglieder card broke into three bands on a phone.",
			},
			{
				date: "2026-12-15",
				ruling:
					"A labelled checkbox list that must be easy to hit on a phone is the opt-in CheckboxRow in the same entry (#140). Checkbox keeps its API and its box-only 44 px hit area; touchHeight picks coarse pointers only or every pointer.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Choice/Checkbox",
		component: Checkbox,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			size: { control: "inline-radio", options: SIZES },
			disabled: { control: "boolean" },
			label: { control: "text", description: "Accessible name, when NO visible children text stands next to the box." },
		},
		args: { size: "md", disabled: false, label: "Marlene Haberl auswählen" },
	});
</script>

<script lang="ts">
	// Checkbox binds `checked`; one flag per story so two specimens on the docs
	// page cannot toggle each other.
	let playground = $state(false);
	let keyboard = $state(false);
	let described = $state(false);
	let stage = $state(true);
	let rowPlayground = $state(false);
	let rowList = $state([true, false, false, false]);
	let rowWidths = $state([true, false, false, false]);
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<Checkbox {...args} bind:checked={playground} />{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<Checkbox bind:checked={stage}>
					<span class="text-sm text-ink-900">Marlene Haberl</span>
				</Checkbox>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex flex-col gap-3 text-body text-ink-700">
			<Checkbox checked>
				<span class="text-sm text-ink-900">Marlene Haberl</span>
			</Checkbox>
			<ul class="m-0 list-none p-0">
				<li><strong>label</strong> — the wrapper; carries the cursor and, when disabled, the quieter ink</li>
				<li><strong>input</strong> — transparent over the whole label: semantics, keyboard, form</li>
				<li><strong>span</strong> — the drawn box, aria-hidden</li>
				<li><strong>span</strong> — the label BODY, reached through `labelProps`</li>
			</ul>
		</div>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<VariantMatrix variants={["without text", "with text"]} sizes={["sm", "md"]}>
			{#snippet cell(variant, size)}
				<!-- Each cell is a 44px row and a label with text is 44 tall, as in
				     ListHead and SelectionBar, so every tap target holds 44 at 390.
				     The name is a first name: beside the matrix's name column a full
				     name broke onto two lines at 390. -->
				<div class="flex min-h-11 items-center">
					{#if variant === "with text"}
						<Checkbox checked size={size as never} class="min-h-11">
							<span class="text-sm whitespace-nowrap text-ink-900">Marlene</span>
						</Checkbox>
					{:else}
						<Checkbox checked size={size as never} label="Marlene Haberl auswählen" />
					{/if}
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!-- Each label wraps: the box stands on the first line at every size. `sm` and
     `md` take the type around them, so the story names one. -->
<Story name="Sizes" exportName="Sizes" parameters={{ controls: { disable: true } }}>
	{#snippet template()}
		<div class="flex w-80 max-w-full flex-col items-start gap-5">
			{#each SIZES as size (size)}
				<Checkbox checked {size} class={{ "text-body": size === "sm", "text-lead": size === "md" }}>Send me the monthly newsletter and the invitations ({size})</Checkbox>
			{/each}
		</div>
	{/snippet}
</Story>

<Story
	name="Description"
	exportName="Description"
	argTypes={{ description: { control: "text" } }}
	args={{ description: "One email, three days before a payment is due." }}
>
	{#snippet template(args)}
		<div class="w-80 max-w-full">
			<Checkbox
				size={args.size}
				disabled={args.disabled}
				description={args.description}
				class="text-lead"
				bind:checked={described}>Reminders</Checkbox
			>
		</div>
	{/snippet}
</Story>

<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template()}
		<StatesRow
			states={["ruhe", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="Unchecked: `border-control-border` on the field's ground (`--au-field-ground`) at `--au-edges-mark-width` (1.5px), one step darker under the pointer; read-only: the same edge dashed. Checked: `border-primary bg-primary`. Mixed (`indeterminate`, some of a set): the same fill with a dash. Invalid and unchecked: `border-severity-critical-accent`. Forced colours: a `Highlight` box, a `HighlightText` tick and a double edge when invalid."
			ruleSource="Checkbox.svelte"
		>
			{#snippet specimen(state)}
				{#if state === "ungueltig" || state === "fokus-ungueltig"}
					<!-- Invalid marks only the open question: a checked box has
					     answered it, so it keeps the checked look. The same flex
					     wrapper as the other cells: a bare inline-flex box sat on a
					     text line's strut, 11px lower. -->
					<span class="flex items-center gap-4">
						<Checkbox checked={false} invalid label="Nicht bestätigt" />
					</span>
				{:else}
					<span class="flex items-center gap-4">
						<Checkbox checked={false} disabled={state === "gesperrt"} readonly={state === "lesen"} label="Nicht ausgewählt" />
						<Checkbox checked={false} indeterminate disabled={state === "gesperrt"} readonly={state === "lesen"} label="Teilweise ausgewählt" />
						<Checkbox checked disabled={state === "gesperrt"} readonly={state === "lesen"} label="Ausgewählt" />
					</span>
				{/if}
			{/snippet}
		</StatesRow>
	{/snippet}
</Story>

<!-- One look for the three marks of a form, beside a field. The knob is the
     look axis `edges`: it moves the field's edge and the marks' width. -->
<Story
	name="Form marks"
	exportName="FormMarks"
	argTypes={{ edges: { control: "inline-radio", options: ["quiet", "regular", "strong"], description: "`data-aurora-edges` on any part" } }}
	args={{ edges: "regular" }}
>
	{#snippet template(args, ctx)}
		<div class="flex w-96 max-w-full flex-col gap-8" data-aurora-edges={args.edges}>
			<Field.Root>
				<Field.Label>Email</Field.Label>
				<Input value="alex@example.com" />
			</Field.Root>
			<div class="flex flex-col">
				<CheckboxRow label="Send me the monthly newsletter" />
				<CheckboxRow
					checked
					label="I have read the statutes and agree that my membership renews every year until I cancel it"
				/>
				<CheckboxRow label="Reminders" description="One email, three days before a payment is due." />
				<CheckboxRow readonly label="Read-only, off" />
				<CheckboxRow readonly checked label="Read-only, on" />
				<CheckboxRow disabled label="Disabled" />
				<CheckboxRow invalid label="Invalid: an answer is needed" />
			</div>
			<RadioGroup
				label="Membership"
				items={[
					{ value: "monthly", label: "Monthly" },
					{ value: "yearly", label: "Yearly, paid in advance by direct debit from the account on file" },
				]}
				value="monthly"
				name="{ctx.id}-plan"
			/>
			<Switch checked>Show my name in the member list</Switch>
		</div>
	{/snippet}
</Story>

<Story name="Keyboard" exportName="Keyboard" play={async ({ canvas, userEvent }) => {
	const input = canvas.getByRole("checkbox", { name: "Marlene Haberl auswählen" });
	await userEvent.tab();
	if (document.activeElement !== input) {
		throw new Error("The visually hidden input must still be a tab stop — sr-only, not display:none");
	}
	const before = (input as HTMLInputElement).checked;
	await userEvent.keyboard(" ");
	if ((input as HTMLInputElement).checked === before) {
		throw new Error("Space must toggle the checkbox");
	}
}}>
	{#snippet template()}
		<Checkbox bind:checked={keyboard} label="Marlene Haberl auswählen" />
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template()}
		<div class="flex w-60 max-w-full flex-col" lang="de">
			<CheckboxRow checked label="Ich habe die Satzung gelesen und bin damit einverstanden, dass der Beitrag jedes Jahr eingezogen wird" />
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="A composite label gets its row classes in labelProps, the label BODY. Box and body then sit side by side, and the row stays a row."
			badWhy="The same classes on class wrap the box AND the body. The body never becomes a flex row: on a phone the row breaks into bands, with the checkbox floating against the middle of a stack."
		>
			{#snippet good()}
				<div class="w-60">
					<Checkbox checked labelProps={{ class: "flex flex-1 items-center justify-between gap-2" }}>
						<span class="text-sm font-medium text-ink-900">Marlene Haberl</span>
						<span class="text-xs tabular-nums text-ink-500">60,00 €</span>
					</Checkbox>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="w-60">
					<Checkbox checked class="flex flex-1 items-center justify-between gap-2">
						<span class="text-sm font-medium text-ink-900">Marlene Haberl</span>
						<span class="text-xs tabular-nums text-ink-500">60,00 €</span>
					</Checkbox>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

{#snippet rowList4(touchHeight: "coarse" | "always", checks: boolean[])}
	<div class="flex flex-col divide-y divide-hairline rounded-card bg-card">
		<CheckboxRow bind:checked={checks[0]} {touchHeight} label="Weekly digest" />
		<CheckboxRow bind:checked={checks[1]} {touchHeight} label="Product news" description="Release notes, at most once a month." />
		<CheckboxRow checked={false} {touchHeight} disabled label="Security alerts (managed by your admin)" />
		<CheckboxRow checked={false} {touchHeight} indeterminate label="All notifications" />
	</div>
{/snippet}

<Story
	name="Row playground"
	exportName="RowPlayground"
	argTypes={ROW_ARGTYPES}
	args={{ touchHeight: "coarse", disabled: false, label: "Weekly digest", description: "Sent on Mondays." }}
>
	{#snippet template(args)}
		<div class="w-80 max-w-full">
			<CheckboxRow
				bind:checked={rowPlayground}
				touchHeight={args.touchHeight}
				disabled={args.disabled}
				label={args.label}
				description={args.description || undefined}
			/>
		</div>
	{/snippet}
</Story>

<Story
	name="Row list"
	exportName="RowList"
	argTypes={{ touchHeight: ROW_ARGTYPES.touchHeight }}
	args={{ touchHeight: "coarse" }}
>
	{#snippet template(args)}
		<div class="w-80 max-w-full">{@render rowList4(args.touchHeight, rowList)}</div>
	{/snippet}
</Story>

<Story
	name="Row widths"
	exportName="RowWidths"
	argTypes={{ touchHeight: ROW_ARGTYPES.touchHeight }}
	args={{ touchHeight: "coarse" }}
>
	{#snippet template(args)}
		<div class="flex flex-col gap-6">
			{#each WIDTHS as width (width)}
				<div>
					<p class="mb-1 text-meta font-medium text-ink-500">{width} px</p>
					<div style:width="{width}px" class="max-w-full">{@render rowList4(args.touchHeight, rowWidths)}</div>
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Error" exportName="Error" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-80 max-w-full">
			<Field.Root error="Please accept the statutes to continue.">
				<Checkbox>I accept the statutes</Checkbox>
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="w-[13rem] max-w-full" lang="de">
			<CheckboxRow label="Rechnungsempfängeranschrift" />
		</div>
	{/snippet}
</Story>

<Story name="RTL" exportName="Rtl" tags={["!dev"]}>
	{#snippet template()}
		<div dir="rtl" lang="ar" class="flex w-80 max-w-full flex-col">
			<CheckboxRow checked label="أرسل لي النشرة الشهرية" description="رسالة واحدة في أول كل شهر." />
			<CheckboxRow label="ذكّرني قبل موعد الدفع" />
		</div>
	{/snippet}
</Story>

<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import * as Field from "./index.js";
	import { Input } from "../input/index.js";
	import { Textarea } from "../textarea/index.js";
	import { Select } from "../select/index.js";
	import { Checkbox } from "../checkbox/index.js";
	import { Combobox } from "../combobox/index.js";
	import { DateField } from "../date-field/index.js";
	import { EmailField } from "../email-field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import { IbanField } from "../iban-field/index.js";
	import { MoneyField } from "../money-field/index.js";
	import { NumberField } from "../number-field/index.js";
	import { PostcodeCity } from "../postcode-city/index.js";
	import { refusal } from "../smart-field/index.js";
	import { CARD_SURFACE } from "../card-class.js";
	import type { FieldWidth } from "../_shared/control-size.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import * as Field from "@aurora/svelte/field";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "unverified",
		purpose: "Wires one control to its label, description and error, on the server too.",
		lineage: "kit-original",
		source: "packages/svelte/src/lib/components/ui/field/FieldRoot.svelte",
		anatomy: [
			{ n: 1, label: "Root: a grid of label, control and line", selector: '[data-slot="field"]' },
			{ n: 2, label: "Label: a <label for>, or a named text for a control a label cannot name", selector: '[data-slot="field-label"]' },
			{ n: 3, label: "Line: the description, and the error in an always-mounted polite region", selector: '[data-slot="field-line"]' },
		],
		keymap: [],
		canon: [
			{ size: "only", classes: "label text-body font-medium; line text-meta; row gap 0.375rem; column gap 1rem", guard: "field.test.ts" },
		],
		tokens: ["--au-field-width"],
		related: ["Components/Fields/Fieldset", "Components/Fields/Label", "Components/Fields/Input"],
		guards: [
			"packages/svelte/src/lib/components/ui/field/field.test.ts",
			"packages/svelte/src/lib/components/ui/field/field.ssr.test.ts",
			"packages/svelte/src/lib/components/ui/field/field-refusal.test.ts",
		],
	};

	const READ_ONLY_LOOKS = ["boxed", "plain"] as const;

	/** `--au-field-ground` as shipped, one step up instead of down, and the card's own colour (how it was). */
	const GROUNDS = {
		recessed: undefined,
		raised: "rgb(255 255 255 / 0.07)",
		level: "var(--au-surface-raised)",
	} as const;
	const SURFACES = [
		{ name: "Page", class: "bg-background" },
		{ name: "Card", class: CARD_SURFACE },
		{ name: "Dialog", class: "bg-popover shadow-elev-3" },
	] as const;

	const digits = (ch: string) => (/\d/.test(ch) ? null : "A member number has digits only.");

	const { Story } = defineMeta({
		title: "Components/Fields/Field",
		component: Field.Root,
		tags: ["status:unverified"],
		parameters: { kit },
		argTypes: {
			orientation: { control: "inline-radio", options: ["vertical", "horizontal", "auto"] },
			width: { control: "inline-radio", options: ["xs", "sm", "md", "lg", "full"] },
			description: { control: "text" },
			error: { control: "text" },
		},
		args: {
			orientation: "vertical",
			width: "full",
			required: false,
			optional: false,
			disabled: false,
			description: "Shown on the bank statement.",
			error: "",
		},
	});
</script>

{#snippet amount(id: string, props: Record<string, unknown> = {})}
	<Field.Root for={id} name="purpose" description="Shown on the bank statement." {...props}>
		<Field.Label>Purpose</Field.Label>
		<Input placeholder="Membership fee 2026" />
	</Field.Root>
{/snippet}

<!-- One field of each kind; without `width` the knob on an ancestor decides. -->
{#snippet kinds(id: string, width?: FieldWidth)}
	<FieldGroup label="Name" for="{id}-name">
		{#snippet children({ describedBy, invalid })}
			<Input id="{id}-name" value="Ada Example" {width} aria-describedby={describedBy} aria-invalid={invalid} />
		{/snippet}
	</FieldGroup>
	{#each ["smart", "mask"] as const as engine (engine)}
		<FieldGroup label={engine === "smart" ? "Date" : "Date, mask engine"} for="{id}-date-{engine}">
			{#snippet children({ describedBy, invalid })}
				<DateField
					id="{id}-date-{engine}"
					name="date-{engine}"
					label="Date"
					{engine}
					value="2026-10-14"
					today="2026-10-14"
					{width}
					aria-describedby={describedBy}
					aria-invalid={invalid}
				/>
			{/snippet}
		</FieldGroup>
	{/each}
	<FieldGroup label="Amount" for="{id}-amount">
		{#snippet children({ describedBy, invalid })}
			<MoneyField id="{id}-amount" name="amount" cents={2460} currency="EUR" {width} {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup
		label="Email"
		for="{id}-email"
		error="Another account uses this address. Choose a different one, or sign in with it."
	>
		{#snippet children({ describedBy, invalid })}
			<EmailField id="{id}-email" name="email" value="ada@example.org" {width} {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<FieldGroup label="IBAN" for="{id}-iban">
		{#snippet children({ describedBy, invalid })}
			<IbanField id="{id}-iban" value="DE89370400440532013000" {width} {describedBy} {invalid} />
		{/snippet}
	</FieldGroup>
	<PostcodeCity idPrefix="{id}-place" postcode="80331" city="München" {width} />
{/snippet}

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}
		<div class="w-full max-w-xl">
			<Field.Root {...args} error={args.error || undefined}>
				<Field.Label>Purpose</Field.Label>
				<Input placeholder="Membership fee 2026" />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}
				<div class="flex w-72 max-w-full flex-col gap-4">
					{@render amount(`${ctx.id}-a`)}
					<Field.Root for="{ctx.id}-b" optional width="sm">
						<Field.Label>Reference</Field.Label>
						<Input />
					</Field.Root>
				</div>
			{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []}>
			{#snippet specimen()}<div class="w-72 max-w-full">{@render amount(`${ctx.id}-a`)}</div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<!-- Every state a Field carries itself; the control keeps its own look. -->
<Story name="States" exportName="States" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-4xl gap-6 sm:grid-cols-2">
			{@render amount(`${ctx.id}-rest`)}
			{@render amount(`${ctx.id}-optional`, { optional: true })}
			{@render amount(`${ctx.id}-required`, { required: true })}
			{@render amount(`${ctx.id}-disabled`, { disabled: true })}
			{@render amount(`${ctx.id}-readonly`, { readonly: true })}
			{@render amount(`${ctx.id}-error`, { error: "Enter what the payment is for." })}
			{@render amount(`${ctx.id}-keep`, {
				description: "Eight characters or more.",
				error: "Two characters short.",
				keepDescription: true,
			})}
			{@render amount(`${ctx.id}-long`, {
				description: undefined,
				error: [
					"The purpose is longer than the bank allows on one statement line, so it would be cut off.",
					"It also holds a character the bank does not accept.",
				],
			})}
			<Field.Root for="{ctx.id}-notes" description="Only the treasurer sees this.">
				<Field.Label>A label long enough to wrap onto a second line in a narrow column</Field.Label>
				<Textarea />
			</Field.Root>
			<Field.Root for="{ctx.id}-category" required>
				<Field.Label>Category</Field.Label>
				<Select>
					<option value="">Choose a category</option>
					<option value="fees">Fees</option>
				</Select>
			</Field.Root>
			<Field.Root for="{ctx.id}-receipt" description="By email, as a PDF.">
				<Checkbox>Send a receipt</Checkbox>
			</Field.Root>
			<Field.Root for="{ctx.id}-colour" labelable={false} description="A control a label cannot name: the label names it by id.">
				<Field.Label>Badge colour</Field.Label>
				<Field.Control>
					{#snippet children({ props })}
						<div role="radiogroup" class="flex gap-2" {...props}>
							<button type="button" role="radio" aria-checked="true" class="size-8 rounded-full bg-primary pointer-coarse:size-11" aria-label="Pink"></button>
							<button type="button" role="radio" aria-checked="false" tabindex={-1} class="size-8 rounded-full bg-ink-500 pointer-coarse:size-11" aria-label="Grey"></button>
						</div>
					{/snippet}
				</Field.Control>
			</Field.Root>
		</div>
	{/snippet}
</Story>

<!--
	The same fields on the three surfaces of a page. `ground` puts another colour in the token from
	the story only: "recessed" is the shipped one, "level" the card's own colour on every surface.
	The roles that read the token are set with it, because they are worked out on the brand's scope.
-->
<Story
	name="Grounds"
	exportName="Grounds"
	argTypes={{
		ground: {
			control: "inline-radio",
			options: Object.keys(GROUNDS),
			description: "What --au-field-ground holds. In Light all three are white.",
		},
	} as never}
	args={{ ground: "recessed" } as never}
	parameters={{ controls: { include: ["ground"] } }}
>
	{#snippet template(args, ctx)}
		{@const name = (args as unknown as { ground?: keyof typeof GROUNDS }).ground ?? "recessed"}
		{@const ground = GROUNDS[name]}
		{@const level = name === "level"}
		<div
			class="grid items-start gap-5 lg:grid-cols-3"
			data-testid="field-grounds"
			style:--au-field-ground={ground}
			style:--au-field-readonly-ground={ground}
			style:--au-field-hero-well={ground && (level ? "var(--au-surface-hero)" : `light-dark(var(--au-surface-hero), ${ground})`)}
			style:--au-field-ground-clip={level ? "border-box" : undefined}
			style:--au-field-disabled-ground={level ? "light-dark(var(--au-surface-sunken), var(--au-surface))" : undefined}
		>
			{#each SURFACES as surface (surface.name)}
				{@const id = `${ctx.id}-${surface.name.toLowerCase()}`}
				<section class={["flex flex-col gap-4 rounded-surface p-5", surface.class]} data-surface={surface.name}>
					<h3 class="text-title-s font-semibold text-ink-900">{surface.name}</h3>
					<Field.Root for="{id}-name">
						<Field.Label>Name</Field.Label>
						<Input value="Alex Example" />
					</Field.Root>
					<Field.Root for="{id}-kind">
						<Field.Label>Kind</Field.Label>
						<Select value="">
							<option value="" disabled>Choose a kind</option>
							<option value="fees">Fees</option>
						</Select>
					</Field.Root>
					<FieldGroup label="Amount" for="{id}-amount">
						{#snippet children({ describedBy, invalid })}
							<MoneyField id="{id}-amount" cents={125000} currency="EUR" size="hero" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
					<Field.Root for="{id}-number" readonly>
						<Field.Label>Number, read-only</Field.Label>
						<Input value="2026-014" />
					</Field.Root>
					<Field.Root for="{id}-off" disabled>
						<Field.Label>Reference, disabled</Field.Label>
						<Input value="March 2026" />
					</Field.Root>
					<div class="flex flex-col gap-3">
						<Checkbox id="{id}-copy">Send me a copy</Checkbox>
						<Checkbox id="{id}-terms" checked>I have read the terms</Checkbox>
						<Checkbox id="{id}-member" checked disabled>Active member, disabled</Checkbox>
					</div>
				</section>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Every field kind once, read-only, after one editable Input; each hero figure beside its editable one. -->
<Story
	name="Read-only"
	exportName="ReadOnly"
	argTypes={{
		look: {
			control: "inline-radio",
			options: [...READ_ONLY_LOOKS],
			description: "The value of data-aurora-readonly around the fields.",
		},
	} as never}
	args={{ look: "boxed" } as never}
	parameters={{ controls: { include: ["look"] } }}
>
	{#snippet template(args, ctx)}
		<div
			class="grid max-w-3xl items-start gap-6 sm:grid-cols-2"
			data-testid="field-readonly"
			data-aurora-readonly={(args as unknown as { look?: string }).look}
		>
			<Field.Root for="{ctx.id}-editable">
				<Field.Label>Editable input</Field.Label>
				<Input value="Membership fee 2026" />
			</Field.Root>
			<Field.Root for="{ctx.id}-input" readonly>
				<Field.Label>Input</Field.Label>
				<Input value="Membership fee 2026" />
			</Field.Root>
			<Field.Root for="{ctx.id}-textarea" readonly>
				<Field.Label>Textarea</Field.Label>
				<Textarea value="Paid at the counter." />
			</Field.Root>
			<Field.Root for="{ctx.id}-combobox" readonly>
				<Field.Label>Combobox</Field.Label>
				<Combobox options={[{ value: "fees", label: "Fees" }, { value: "rent", label: "Rent" }]} value={["fees"]} />
			</Field.Root>
			<Field.Root for="{ctx.id}-select" readonly>
				<Field.Label>Select</Field.Label>
				<Select value="fees"><option value="fees">Fees</option><option value="rent">Rent</option></Select>
			</Field.Root>
			<Field.Root for="{ctx.id}-number" readonly>
				<Field.Label>NumberField</Field.Label>
				<NumberField value={12} unit="kg" />
			</Field.Root>
			<FieldGroup label="EmailField" for="{ctx.id}-email">
				{#snippet children({ describedBy, invalid })}
					<EmailField id="{ctx.id}-email" value="alex@example.com" readonly {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="IbanField" for="{ctx.id}-iban">
				{#snippet children({ describedBy, invalid })}
					<IbanField id="{ctx.id}-iban" value="DE89370400440532013000" readonly {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			<FieldGroup label="MoneyField" for="{ctx.id}-money">
				{#snippet children({ describedBy, invalid })}
					<MoneyField id="{ctx.id}-money" cents={125000} currency="EUR" readonly {describedBy} {invalid} />
				{/snippet}
			</FieldGroup>
			{#each ["mask", "smart"] as const as engine (engine)}
				<FieldGroup label="DateField, {engine} engine" for="{ctx.id}-date-{engine}">
					{#snippet children({ describedBy, invalid })}
						<DateField
							id="{ctx.id}-date-{engine}"
							name="date-{engine}"
							value="2026-03-01"
							{engine}
							readonly
							aria-describedby={describedBy}
							aria-invalid={invalid}
						/>
					{/snippet}
				</FieldGroup>
			{/each}
			<div class="sm:col-span-2">
				<PostcodeCity idPrefix="{ctx.id}-address" postcode="80331" city="München" readonly />
			</div>
			{#each [false, true] as readonly (readonly)}
				{@const id = `${ctx.id}-money-hero${readonly ? "" : "-editable"}`}
				<FieldGroup label={readonly ? "MoneyField, hero" : "Editable amount, hero"} for={id}>
					{#snippet children({ describedBy, invalid })}
						<MoneyField {id} cents={125000} currency="EUR" size="hero" {readonly} {describedBy} {invalid} />
					{/snippet}
				</FieldGroup>
			{/each}
			{#each ["mask", "smart"] as const as engine (engine)}
				{#each [false, true] as readonly (readonly)}
					{@const name = `date-hero-${engine}${readonly ? "" : "-editable"}`}
					<FieldGroup
						label="{readonly ? 'DateField' : 'Editable date'}, hero, {engine} engine"
						for="{ctx.id}-{name}"
					>
						{#snippet children({ describedBy, invalid })}
							<DateField
								id="{ctx.id}-{name}"
								{name}
								value="2026-03-01"
								size="hero"
								heroAnatomy="figure"
								{engine}
								{readonly}
								aria-describedby={describedBy}
								aria-invalid={invalid}
							/>
						{/snippet}
					</FieldGroup>
				{/each}
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Orientation" exportName="Orientation" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-col gap-6">
			{#each [280, 600, 960] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-3" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px</figcaption>
					{#each ["vertical", "horizontal", "auto"] as const as o (o)}
						{@render amount(`${ctx.id}-${w}-${o}`, { orientation: o, description: `orientation="${o}"` })}
					{/each}
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Width presets" exportName="WidthPresets" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-2xl flex-col gap-4">
			{#each ["xs", "sm", "md", "lg", "full"] as const as w (w)}
				<Field.Root for="{ctx.id}-{w}" width={w} description={`width="${w}"`}>
					<Field.Label>Postcode</Field.Label>
					<Input />
				</Field.Root>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Smart field widths" exportName="SmartFieldWidths" tags={["!dev"]} globals={{ locale: "en" }}>
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-col gap-10">
			<figure class="m-0 flex w-[34rem] max-w-full flex-col gap-4" data-widths="prop">
				<figcaption class="text-meta text-ink-500">width="md" on each field</figcaption>
				{@render kinds(`${ctx.id}-prop`, "md")}
			</figure>
			<figure class="m-0 flex w-[34rem] max-w-full flex-col gap-4" data-widths="knob" style="--au-field-width: 20rem">
				<figcaption class="text-meta text-ink-500">--au-field-width: 20rem on the group</figcaption>
				{@render kinds(`${ctx.id}-knob`)}
			</figure>
			<figure class="m-0 flex w-[34rem] max-w-full flex-col gap-4" data-widths="least">
				<figcaption class="text-meta text-ink-500">width="xs": an IBAN keeps its groups whole</figcaption>
				{#each ["default", "hero"] as const as size (size)}
					<FieldGroup label={size === "hero" ? "IBAN, hero" : "IBAN"} for="{ctx.id}-least-{size}">
						{#snippet children({ describedBy, invalid })}
							<IbanField id="{ctx.id}-least-{size}" name="iban-{size}" value="DE89370400440532013000" {size} width="xs" {describedBy} {invalid} />
						{/snippet}
					</FieldGroup>
				{/each}
			</figure>
		</div>
	{/snippet}
</Story>

<Story name="Widths" exportName="Widths">
	{#snippet template(_args, ctx)}
		<div class="flex max-w-full flex-col gap-6">
			{#each [280, 360, 600, 960, 1400] as w (w)}
				<figure class="m-0 flex max-w-full flex-col gap-2" style="width: {w}px">
					<figcaption class="text-meta text-ink-500">{w}px</figcaption>
					<div data-fit-part="field">
						{@render amount(`${ctx.id}-${w}`, {
							orientation: "auto",
							optional: true,
							error: "Enter what the payment is for, as it should appear on the statement.",
						})}
					</div>
				</figure>
			{/each}
		</div>
	{/snippet}
</Story>

<Story name="Containers" exportName="Containers">
	{#snippet template(_args, ctx)}
		<div class="grid max-w-full gap-4 sm:grid-cols-[1fr_2fr]">
			{#each ["narrow", "wide"] as box (box)}
				<div class="min-w-0 rounded-surface border border-hairline bg-card p-4">
					{@render amount(`${ctx.id}-${box}`, { orientation: "horizontal", width: "md" })}
				</div>
			{/each}
		</div>
	{/snippet}
</Story>

<!-- Type a letter in the first, 30 in the second. -->
<Story name="Refused keys" exportName="RefusedKeys" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="grid max-w-2xl gap-6 sm:grid-cols-2">
			<Field.Root for="{ctx.id}-member" description="On the membership card.">
				<Field.Label>Member number</Field.Label>
				<Input inputmode="numeric" {@attach refusal(digits)} />
			</Field.Root>
			<Field.Root for="{ctx.id}-hours" description="At most 24 hours.">
				<Field.Label>Hours</Field.Label>
				<NumberField min={0} max={24} />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="More states" exportName="MoreStates" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<div class="form-rows flex w-64 max-w-full flex-col">
			<Field.Root for="{ctx.id}-wrap" description="Shown on the bank statement and in the yearly report that every member receives.">
				<Field.Label>Purpose</Field.Label>
				<Input value="Seeds for the community garden" />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<DoDont
			goodWhy="The Field wires the label, the description and the error to the control, in the server HTML too; the caller writes no id."
			badWhy="Hand-wired ids drift: one rename and the label names nothing, the error is never read."
		>
			{#snippet good()}
				<div class="w-64">{@render amount(`${ctx.id}-good`)}</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex w-64 flex-col gap-1.5">
					<label for="{ctx.id}-bad" class="text-body font-medium">Purpose</label>
					<Input id="{ctx.id}-bad" />
					<p class="text-meta text-ink-500">Shown on the bank statement.</p>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

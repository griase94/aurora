<script module lang="ts">
	import { defineMeta } from "@storybook/addon-svelte-csf";
	import { Input } from "./index.js";
	import type { KitParameters } from "$kit/kit-parameters";
	import Stage from "$kit/handbuch/Stage.svelte";
	import Anatomy from "$kit/handbuch/Anatomy.svelte";
	import VariantMatrix from "$kit/handbuch/VariantMatrix.svelte";
	import StatesRow from "$kit/handbuch/StatesRow.svelte";
	import MapPin from "@lucide/svelte/icons/map-pin";
	import * as Field from "../field/index.js";
	import { FieldGroup } from "../field-group/index.js";
	import DoDont from "$kit/handbuch/DoDont.svelte";

	const IMPORT_LINE = 'import { Input } from "@aurora/svelte/input";';

	const kit: KitParameters = {
		importLine: IMPORT_LINE,
		status: "gap",
		purpose: "The Kit text field: the ONE field baseline, on a single line.",
		lineage: "kit-modified",
		source: "packages/svelte/src/lib/components/ui/input/input.svelte",
		// Pinned on the element, not on `[data-slot="input"]`: the slot is a prop
		// default a caller may override (input.svelte:150), so the source holds no
		// literal `data-slot="input"` for the guard to check against.
		anatomy: [{ n: 1, label: "Field: the one <input>, wearing FIELD_CLASS", selector: "input" }],
		keymap: [],
		canon: [
			{ size: "only", classes: "h-11 min-h-11 (flat, NO md: step)", guard: "tests/unit/control-height-canon.test.ts" },
		],
		tokens: ["--field-edge", "--field-edge-hover", "--card", "--ring", "--sev-critical", "--input", "--placeholder", "--foreground"],
		related: ["Components/Fields/Textarea", "Components/Fields/Select", "Components/Fields/Combobox", "Components/Fields/FieldGroup", "Components/Fields/DateField"],
		guards: [
			"tests/unit/control-height-canon.test.ts",
			"packages/svelte/src/lib/components/ui/field-class/field-class.test.ts",
		],
		knownIssues: [
			{
				date: "2026-09-15",
				what: "No render test, and no guard reads the frame's states: control-height-canon.test.ts reads only the size table, and field-class.test.ts pins FIELD_CLASS, the constant. Rebuild FRAME (the disabled branch) and nothing turns red.",
				where: "packages/svelte/src/lib/components/ui/input/input.svelte:86",
			},
		],
		history: [
			{
				date: "2026-08-04",
				ruling:
					"ONE field baseline. Before it, this field inherited the shadcn default h-8 rounded-lg focus-visible:ring-3, and 33 callsites carried a 32px control that disagreed with FIELD_CLASS on height, radius, border token AND ring width.",
			},
		],
	};

	const { Story } = defineMeta({
		title: "Components/Fields/Input",
		component: Input,
		tags: ["status:gap"],
		parameters: { kit },
		argTypes: {
			type: {
				control: "select",
				options: ["text", "email", "tel", "url", "search", "password", "number"],
				description:
					"`date` is missing on purpose: a native date field is banned repo-wide, and a unit test holds the ban.",
			},
			placeholder: { control: "text" },
			disabled: { control: "boolean" },
			"aria-invalid": { control: "boolean" },
		},
		args: { type: "text", placeholder: "Beitrag 2026, Marlene Haberl", disabled: false },
	});
</script>

<Story name="Playground" exportName="Playground">
	{#snippet template(args)}<div class="w-72 max-w-full"><Input {...args} /></div>{/snippet}
</Story>

<Story name="Overview" exportName="Overview" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Stage storyId={ctx.id} kit={ctx.parameters.kit}>
			{#snippet specimen()}<div class="w-64"><Input placeholder="Beitrag 2026" /></div>{/snippet}
		</Stage>
	{/snippet}
</Story>

<Story name="Anatomy" exportName="Anatomy" tags={["!dev"]}>
	{#snippet template(_args, ctx)}
		<Anatomy parts={ctx.parameters.kit.anatomy ?? []} owningConstant="FIELD_CLASS">
			{#snippet specimen()}<div class="w-64"><Input placeholder="Beitrag 2026" /></div>{/snippet}
		</Anatomy>
	{/snippet}
</Story>

<Story name="All variants" exportName="AllVariants" tags={["!dev"]}>
	{#snippet template()}
		<!--
			An input has no variants, it has TYPES. The difference is not cosmetic:
			`type` decides the phone keyboard, the autofill and the browser's own
			validation, not the appearance. So the matrix shows types, and `date` is
			missing from it because it is banned repo-wide.
		-->
		<VariantMatrix variants={["text", "email", "tel", "search", "password"]} sizes={[]} stackOnPhone>
			{#snippet cell(type)}
				<!-- On a phone the type's name stands above its field, which takes the column. -->
				<div class="w-[min(16rem,100vw-12rem)] max-sm:w-full">
					<Input type={type as never} placeholder={type as string} />
				</div>
			{/snippet}
		</VariantMatrix>
	{/snippet}
</Story>

<!--
	`disabledGround`: "flat" (the shipped value: the quiet fill in Light, no ground
	in Dark), "fill" (the quiet fill in both) or "page" (the page's ground, a hole in
	a Dark card), drawn by overriding the token from the story only. The looks of a
	read-only field are on the Field page.
-->
<Story
	name="States"
	exportName="States"
	tags={["!dev"]}
	argTypes={{
		disabledGround: { control: "inline-radio", options: ["flat", "fill", "page"] },
	}}
	args={{ disabledGround: "flat" } as never}
>
	{#snippet template(args)}
		{@const knobs = args as unknown as { disabledGround?: string }}
		<div
			class="flex flex-col gap-6"
			data-disabled-ground={knobs.disabledGround}
			style:--au-field-disabled-ground={{ page: "var(--au-surface)", fill: "var(--au-surface-sunken)" }[knobs.disabledGround ?? ""]}
		>
		<!--
			Every state with a typed value, inside the FieldGroup a form gives it,
			so Invalid shows what the person meets: the red edge and the icon in
			the field, the sentence under it. Read-only keeps the box and the ink,
			with a quieter edge and a lock (a value to copy); Disabled is flat, with ink-500.
		-->
		<StatesRow
			states={["ruhe", "hover", "fokus", "ungueltig", "fokus-ungueltig", "gesperrt", "lesen"]}
			rule="Invalid draws the critical edge (`aria-invalid:border-severity-critical-accent`) and the icon inside the field; read-only keeps the box and the ink, with a quieter edge and a lock; disabled is flat, on the quiet fill in Light and on none in Dark, with `ink-500` (`FIELD_SURFACE`)."
			ruleSource="ui/field-class/index.ts, FIELD_SURFACE"
		>
			{#snippet specimen(state)}
				{@const invalid = state === "ungueltig" || state === "fokus-ungueltig"}
				<div class="w-56 max-w-full">
					<FieldGroup
						label="Verwendungszweck"
						for="input-state-{state}"
						error={invalid ? "Sag kurz, wofür das Geld war." : undefined}
					>
						{#snippet children({ describedBy })}
							<Input
								id="input-state-{state}"
								value={state === "ruhe" || state === "hover" ? "" : "Beitrag 2026"}
								placeholder="z. B. Beitrag 2026"
								disabled={state === "gesperrt"}
								readonly={state === "lesen"}
								aria-describedby={describedBy}
								aria-invalid={invalid ? "true" : undefined}
							/>
						{/snippet}
					</FieldGroup>
				</div>
			{/snippet}
		</StatesRow>
		<div class="grid gap-4 sm:grid-cols-3" data-testid="input-disabled-compare">
			<div class="flex flex-col gap-1"><span class="text-meta text-ink-500">enabled</span><Input value="Beitrag 2026" aria-label="enabled" /></div>
			<div class="flex flex-col gap-1"><span class="text-meta text-ink-500">disabled, filled</span><Input value="Beitrag 2026" disabled aria-label="disabled, filled" /></div>
			<div class="flex flex-col gap-1"><span class="text-meta text-ink-500">disabled, empty</span><Input placeholder="z. B. Beitrag 2026" disabled aria-label="disabled, empty" /></div>
		</div>
		<div class="form-rows grid max-w-md" data-testid="input-readonly-form">
			<FieldGroup label="Mitgliedsnummer" for="input-ro-nr">
				{#snippet children({ describedBy })}<Input id="input-ro-nr" value="M-0412" readonly aria-describedby={describedBy} />{/snippet}
			</FieldGroup>
			<FieldGroup label="Verwendungszweck" for="input-ro-zweck">
				{#snippet children({ describedBy })}<Input id="input-ro-zweck" value="Beitrag 2026" aria-describedby={describedBy} />{/snippet}
			</FieldGroup>
			<FieldGroup label="Eintritt" for="input-ro-eintritt">
				{#snippet children({ describedBy })}<Input id="input-ro-eintritt" value="01.03.2021" readonly aria-describedby={describedBy} />{/snippet}
			</FieldGroup>
		</div>
		</div>
	{/snippet}
</Story>

<!-- A column narrower than its values, as in a sheet's two columns or on a phone. -->
<Story name="Long content" exportName="LongContent" tags={["!dev"]}>
	{#snippet template()}
		<div class="form-rows flex w-56 max-w-full flex-col" data-testid="input-long">
			<Field.Root>
				<Field.Label>Straße und Hausnummer</Field.Label>
				<Input icon={MapPin} value="Ferdinand-Freiherr-von-Müller-Allee 128, Hinterhaus" />
			</Field.Root>
			<Field.Root error="Höchstens 35 Zeichen.">
				<Field.Label>Verwendungszweck</Field.Label>
				<Input value="Mitgliedsbeitrag 2026 für Annegret Hohenlohe" />
			</Field.Root>
			<Field.Root>
				<Field.Label>Gewicht</Field.Label>
				<Input value="1.250" inputmode="numeric">{#snippet trailing()}kg{/snippet}</Input>
			</Field.Root>
			<Field.Root readonly>
				<Field.Label>Empfänger</Field.Label>
				<Input value="Förderverein der Grundschule am Lindenplatz" />
			</Field.Root>
			<Field.Root disabled>
				<Field.Label>Konto</Field.Label>
				<Input value="Vereinskonto bei der Sparkasse am Lindenplatz" />
			</Field.Root>
			<Field.Root>
				<Field.Label>Suche</Field.Label>
				<Input type="search" placeholder="Name, Betrag oder Verwendungszweck" />
			</Field.Root>
		</div>
	{/snippet}
</Story>

<Story name="Do / Don't" exportName="DoDont" tags={["!dev"]}>
	{#snippet template()}
		<DoDont
			goodWhy="Field width follows the content type: a house number is short, a Verwendungszweck (payment reference) is long."
			badWhy="Every field the same width. It looks tidier and hides what belongs inside, and a twelve-character box for a two-digit number invites hesitation."
		>
			{#snippet good()}
				<div class="flex gap-2">
					<div class="w-16"><Input placeholder="Nr." /></div>
					<div class="flex-1"><Input placeholder="Straße" /></div>
				</div>
			{/snippet}
			{#snippet bad()}
				<div class="flex gap-2">
					<div class="flex-1"><Input placeholder="Nr." /></div>
					<div class="flex-1"><Input placeholder="Straße" /></div>
				</div>
			{/snippet}
		</DoDont>
	{/snippet}
</Story>

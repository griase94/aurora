<script lang="ts" module>
	export const KINDS = [
		"input",
		"number",
		"textarea",
		"combobox",
		"select",
		"email",
		"iban",
		"money",
		"money-hero",
		"date-smart",
		"date-smart-pair",
		"date-smart-hero",
		"date-mask",
		"date-mask-hero",
		"postcode",
	] as const;
	export type Kind = (typeof KINDS)[number];
</script>

<script lang="ts">
	// Test harness (not exported from the kit): one field of each kind, with the states a
	// caller sets on it.
	import { Combobox } from "../combobox/index.js";
	import { DateField } from "../date-field/index.js";
	import { EmailField } from "../email-field/index.js";
	import { IbanField } from "../iban-field/index.js";
	import { Input } from "../input/index.js";
	import { MoneyField } from "../money-field/index.js";
	import { NumberField } from "../number-field/index.js";
	import { PostcodeCity } from "../postcode-city/index.js";
	import { Select } from "../select/index.js";
	import { Textarea } from "../textarea/index.js";

	let {
		kind,
		readonly = true,
		invalid = false,
		disabled = false,
	}: { kind: Kind; readonly?: boolean; invalid?: boolean; disabled?: boolean } = $props();

	const flags = $derived({ readonly, disabled });
	const errors = $derived(invalid ? { postcode: "Check the postcode.", city: "Check the town." } : undefined);
</script>

{#if kind === "input"}
	<Input {...flags} {invalid} value="Fee" />
{:else if kind === "number"}
	<NumberField {...flags} {invalid} value={12} />
{:else if kind === "textarea"}
	<Textarea {...flags} {invalid} value="Fee" />
{:else if kind === "combobox"}
	<Combobox {...flags} aria-invalid={invalid} options={[{ value: "a", label: "Fees" }]} value={["a"]} />
{:else if kind === "select"}
	<Select {...flags} aria-invalid={invalid} value="a"><option value="a">Fees</option></Select>
{:else if kind === "email"}
	<EmailField id="f" {...flags} {invalid} value="alex@example.com" />
{:else if kind === "iban"}
	<IbanField id="f" {...flags} {invalid} value="DE89370400440532013000" />
{:else if kind === "money" || kind === "money-hero"}
	<MoneyField id="f" {...flags} {invalid} cents={1250} currency="EUR" size={kind === "money" ? "default" : "hero"} />
{:else if kind === "postcode"}
	<PostcodeCity idPrefix="f" {...flags} {errors} postcode="80331" city="München" />
{:else}
	<DateField
		id="f"
		name="f"
		{...flags}
		aria-invalid={invalid}
		value="2026-03-01"
		engine={kind.startsWith("date-smart") ? "smart" : "mask"}
		size={kind.endsWith("hero") ? "hero" : kind.endsWith("pair") ? "pair" : "field"}
		heroAnatomy="figure"
	/>
{/if}
